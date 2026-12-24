import { full } from './quiz/carica.mjs';
import { build } from 'vite';
import { existsSync, readFileSync, readdirSync, writeFileSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import { extname } from 'node:path';
// Una seconda destinazione di build. GH Pages usa ancora npm run build e non riceve mai il Worker.
process.env.VITE_PRIVATE_SITE='true';
await build();
const mime={'.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon'};
const assets={};
for(const file of readdirSync('dist',{recursive:true,withFileTypes:true})){
  if(!file.isFile())continue;
  const path=file.parentPath+'/'+file.name;
  const type=mime[extname(path)];
  if(!type)throw Error('Tipo da gestire '+path);
  assets[path.slice(4)]=[type,readFileSync(path).toString('base64')];
}
if(!assets['/index.html'])throw Error('Build client assente');
writeFileSync('.cloud-assets.json',JSON.stringify(assets));
try {
  rmSync('dist',{recursive:true,force:true});
  await build({configFile:false,publicDir:false,define:{'__PA_FULL_DECK__':JSON.stringify(full.version)},build:{outDir:'dist/server',ssr:'server/worker.mjs',minify:true,rolldownOptions:{output:{entryFileNames:'index.js',codeSplitting:false}}}});
  if (existsSync('.openai/hosting.json')) {
    mkdirSync('dist/.openai',{recursive:true});
    copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
  }
} finally { rmSync('.cloud-assets.json',{force:true}); }
