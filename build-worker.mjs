// node build-worker.mjs  →  worker.bundle.js (worker.js + every file under public/ as base64 in F)
import {readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import {join,extname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.md':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json'};
const root=fileURLToPath(new URL('./public/',import.meta.url)),F={};
const walk=d=>readdirSync(d).forEach(n=>{
  if(n.startsWith('.'))return;
  const p=join(d,n);
  const rel='/'+relative(root,p).split('\\').join('/');
  if(rel==='/assets/aistudio'||rel.startsWith('/assets/aistudio/'))return;
  if(statSync(p).isDirectory())return walk(p);
  F[rel]=[MIME[extname(n).toLowerCase()]||'application/octet-stream',readFileSync(p).toString('base64')];
});
walk(root);
const src=readFileSync(new URL('./worker.js',import.meta.url),'utf8');
if(!src.includes('/*__F__*/{}'))throw new Error('F marker missing in worker.js');
writeFileSync(new URL('./worker.bundle.js',import.meta.url),src.replace('/*__F__*/{}',JSON.stringify(F)));
console.log('worker.bundle.js:',Object.keys(F).length,'files');
