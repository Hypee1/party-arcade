import { privateAPI } from './private.mjs';
// Il pacchetto contiene solo la build pubblica del gioco. Non legge file di progetto a runtime.
import assets from '../.cloud-assets.json' with {type:'json'};
export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    if (path.startsWith('/api/')) {
      try { return await privateAPI(request,env); }
      catch { return Response.json({error:'indisponibile'},{status:503,headers:{'cache-control':'no-store'}}); }
    }
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405});
    const route=path==='/'?'/index.html':path;
    if (!Object.hasOwn(assets,route)) return new Response(null,{status:404});
    const [mime,body]=assets[route];
    const headers={'content-type':mime,'cache-control':route.startsWith('/assets/')?'private, max-age=31536000, immutable':'no-cache',
      'referrer-policy':'no-referrer','x-content-type-options':'nosniff',
      'content-security-policy':"default-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'"};
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(body),x=>x.charCodeAt(0)),{headers});
  }
};
