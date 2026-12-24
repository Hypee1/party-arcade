import { createReviewer } from './giudice.ts';
import { gemini } from '../scripts/quiz/gemini.ts';
import deck from '../src/data/quiz/mazzo.json' with { type: 'json' };

// L'identità proviene dalla piattaforma di hosting privata, mai dal corpo della richiesta.
const encoder = new TextEncoder();
const digest = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('');
const json = (data,status=200) => Response.json(data,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
const credentialsKey = env => crypto.subtle.importKey('raw',Uint8Array.from(atob(env.SETTINGS_KEY), x=>x.charCodeAt(0)), 'AES-GCM', false,['encrypt','decrypt']);
const address = (user,iv) => ({name:'AES-GCM',iv,additionalData:encoder.encode(user)});
const reviewers = new Map();
const session = () => crypto.randomUUID();
const maxReviews = 60;

// Conferma il limite giornaliero anche su istanze diverse e dopo i riavvii.
async function reserve(bucket, user, count, kind) {
  const name = 'usage/'+user+'/'+kind+'-'+new Date().toISOString().slice(0,10);
  for (let n=0; n<4; n++) {
    const old = await bucket.get(name);
    const used = old ? Number(await old.text()) : 0;
    if (!Number.isSafeInteger(used) || used >= count) return false;
    const ok = await bucket.put(name, String(used+1), {onlyIf:old ? {etagMatches:old.etag} : {etagDoesNotMatch:'*'}});
    if (ok) return true;
  }
  return false;
}
async function smallBody(request) {
  if (!request.body) return '';
  const reader = request.body.getReader(), chunks=[];
  let size=0;
  while (true) {
    const {value,done}=await reader.read();
    if (done) break;
    size+=value.byteLength;
    if(size>1000){ await reader.cancel(); return null; }
    chunks.push(...value);
  }
  return new TextDecoder().decode(new Uint8Array(chunks));
}
export async function privateAPI(request, env, provider=gemini) {
  const user = request.headers.get('oai-authenticated-user-id');
  if (!user) return json({error:'accesso'},401);
  const url = new URL(request.url), path = url.pathname;
  if (!['/api/answer-review','/api/gemini'].includes(path)) return json({},404);
  if (!env.BUCKET || !env.SETTINGS_KEY) return json({error:'server'},503);
  const owner=await digest(user), key='settings/'+owner+'.bin';
  if (request.method==='GET' && path==='/api/gemini') {
    const file=await env.BUCKET.head(key);
    return json({ready:!!file,model:file?.customMetadata?.model || '',limit:maxReviews});
  }
  if (request.method!=='POST' || request.headers.get('origin')!==url.origin ||
      request.headers.get('x-party-arcade')!=='1' || !request.headers.get('content-type')?.startsWith('application/json')) return json({},403);
  const raw=await smallBody(request);
  if (!raw) return json({},413);
  let data;
  try { data=JSON.parse(raw); } catch { return json({},400); }
  if (path==='/api/gemini') {
    if(data?.action==='remove') {
      await env.BUCKET.delete(key); reviewers.delete(owner); return json({ready:false});
    }
    const {apiKey,model,consent}=data??{};
    if (consent!==true || typeof apiKey!=='string' || !/^[\w.-]{20,300}$/.test(apiKey) ||
        typeof model!=='string' || !/^gemini-[a-z0-9.-]{2,64}$/.test(model)) return json({error:'format'},400);
    if (!await reserve(env.BUCKET,owner,12,'settings')) return json({},429);
    try {
      await provider(apiKey,model).check();
    } catch { return json({error:'provider'},422); }
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const box=await crypto.subtle.encrypt(address(owner,iv),await credentialsKey(env),encoder.encode(JSON.stringify({apiKey,model})));
    const bytes=new Uint8Array(12+box.byteLength);
    bytes.set(iv);bytes.set(new Uint8Array(box),12);
    await env.BUCKET.put(key,bytes,{customMetadata:{model}});
    reviewers.delete(owner);
    return json({ready:true,model,limit:maxReviews});
  }
  const file=await env.BUCKET.get(key);
  if(!file) return json({error:'disattivato'},503);
  let current=reviewers.get(owner);
  if(!current || current.etag!==file.etag) {
    const bytes=new Uint8Array(await file.arrayBuffer());
    const clear=await crypto.subtle.decrypt(address(owner,bytes.slice(0,12)),await credentialsKey(env),bytes.slice(12));
    const {apiKey,model}=JSON.parse(new TextDecoder().decode(clear));
    const token=session(), client=provider(apiKey,model);
    const review=createReviewer({enabled:true,deck,fullVersion:typeof __PA_FULL_DECK__==='string'?__PA_FULL_DECK__:undefined,tokens:[token],timeout:5300,budget:maxReviews,
      call:async (ask,signal)=>{
        if(!await reserve(env.BUCKET,owner,maxReviews,'reviews'))throw new Error('limite');
        return client.call(ask,signal);
      }});
    current={review,token,etag:file.etag};
    if(reviewers.size>=8)reviewers.clear();
    reviewers.set(owner,current);
  } else await file.body?.cancel();
  return current.review(new Request(url,{method:'POST',headers:{authorization:'Bearer '+current.token},body:raw}));
}
