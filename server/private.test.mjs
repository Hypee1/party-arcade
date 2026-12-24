import {it, expect, vi} from 'vitest';
import {privateAPI} from './private.mjs';
import deck from '../src/data/quiz/mazzo.json' with {type:'json'};

function harness() {
  const box=new Map();
  const env={ SETTINGS_KEY: btoa('z'.repeat(32)), BUCKET:{
    head:async k=>box.get(k), get:async k=>box.get(k),
    delete:async k=>box.delete(k), put:async(k,v,o)=>{
      if(o.onlyIf?.etagMatches && o.onlyIf.etagMatches!==box.get(k).etag)return null;
      if(o.onlyIf?.etagDoesNotMatch && box.has(k))return null;
      const item={etag:crypto.randomUUID(),customMetadata:o.customMetadata,text:async()=>v,arrayBuffer:async()=>v.buffer,bytes:v};
      box.set(k,item);return item;
    }
  }};
  const call=vi.fn(async()=>({verdict:'plausible_new',reason:'Pertinente.',canonicalId:null}));
  const check=vi.fn(async()=>{});
  const provider=()=>({call,check});
  const request=(body,who='a',path='gemini',origin='https://quiz.test')=>privateAPI(new Request('https://quiz.test/api/'+path,{
    method:body?'POST':'GET',headers:{origin,'x-party-arcade':'1','content-type':'application/json','oai-authenticated-user-id':who},
    body:body?JSON.stringify(body):undefined}),env,provider);
  return {request,call,check,box};
}
const config={apiKey:'mock-test-not-a-google-key-1234567',model:'gemini-test',consent:true};
const query={input:'le tende della camera',questionId:'mezzanotte-aprire',version:deck.version,attemptId:'s1'};
it('chiave cifrata, confinata al proprietario e rimovibile', async()=>{
  const {request,call,box}=harness();
  expect((await request(config,'')).status).toBe(401);
  expect((await request(config,'a','gemini','https://altro.test')).status).toBe(403);
  expect((await request({...config,consent:false})).status).toBe(400);
  const saved=await request(config);
  expect(saved.status).toBe(200);
  expect(await saved.text()).not.toContain(config.apiKey);
  const record=[...box.values()].find(x=>x.bytes instanceof Uint8Array);
  expect(new TextDecoder().decode(record.bytes)).not.toContain(config.apiKey);
  expect(await (await request()).json()).toMatchObject({ready:true});
  expect(await (await request(null,'b')).json()).toMatchObject({ready:false});
  expect((await request(query,'b','answer-review')).status).toBe(503);
  expect((await request({...query,input:'frigorifero'},'a','answer-review')).status).toBe(200);
  expect(call).not.toHaveBeenCalled();
  expect((await request(query,'a','answer-review')).status).toBe(200);
  expect((await request(query,'a','answer-review')).status).toBe(200);
  expect(call).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(call.mock.calls)).not.toContain(config.apiKey);
  await request({action:'remove'});
  expect((await request(query,'a','answer-review')).status).toBe(503);
});
it('non salva se Google non conferma il modello',async()=>{
  const {request,check}=harness();
  check.mockRejectedValueOnce(Error('accesso'));
  expect((await request(config)).status).toBe(422);
  expect(await (await request()).json()).toMatchObject({ready:false});
});
