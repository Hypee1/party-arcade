// Server Node 24, un solo processo. La build statica continua a funzionare da sola.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createReviewer } from './giudice.ts';
import { gemini } from '../scripts/quiz/gemini.ts';
import { main, full } from '../scripts/quiz/carica.mjs';

const env = process.env;
const port = Number(env.PORT || 8787), host = env.HOST || '127.0.0.1';
const origin = env.REVIEW_ORIGIN || 'http://127.0.0.1:' + port;
const budget = Number(env.REVIEW_BUDGET || 60);
const token = env.REVIEW_TOKEN || '';
if (!Number.isInteger(budget) || budget < 1 || !/^pa_[a-zA-Z0-9_-]{32,100}$/.test(token) || !env.GEMINI_API_KEY || !env.GEMINI_MODEL)
  throw new Error('Configurazione incompleta. Controlla .env.server e la guida in docs/avvio.md.');
if (new URL(origin).origin !== origin || (!origin.startsWith('https://') && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)))
  throw new Error('Specifica una sola origine HTTPS, senza percorso.');
const provider = gemini(env.GEMINI_API_KEY, env.GEMINI_MODEL);
await provider.check();
const review = createReviewer({ enabled:true, tokens:[token], origin, deck:main, fullVersion:full.version, call:provider.call, budget, timeout:5500 });
const base = fileURLToPath(new URL('../dist', import.meta.url));
const types = {'.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon'};
const api = '/api/answer-review';
const server = createServer(async (req, res) => {
  const end = (status) => { res.writeHead(status); res.end(); };
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === api) {
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1000) return end(413);
        chunks.push(chunk);
      }
      const result = await review(new Request('http://localhost' + api, {
        method:req.method, headers:req.headers, ...(req.method === 'POST' && {body:Buffer.concat(chunks)})
      }));
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    if (!['GET','HEAD'].includes(req.method)) return end(405);
    const file = resolve(base, path === '/' ? 'index.html' : '.' + decodeURIComponent(path));
    const mime = types[extname(file)];
    if (!file.startsWith(base + sep) || !mime) return end(404);
    const content = await readFile(file);
    res.writeHead(200, {'content-type':mime, 'cache-control':'no-cache','x-content-type-options':'nosniff','referrer-policy':'no-referrer'});
    res.end(req.method === 'GET' ? content : undefined);
  } catch { end(404); }
});
server.requestTimeout = 10000;
server.listen(port, host, () => console.log('Party Arcade in ascolto su ' + host + ':' + port));
