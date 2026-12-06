const C='him-v4.1.0';
const NET_TIMEOUT_MS=3000;
const A=[
  './',
  'index.html',
  'styles.css?v=4.1.0',
  'app.js?v=4.1.0',
  'xlsx.js?v=4.1.0',
  'pdf.js?v=4.1.0',
  'schema.js?v=4.1.0',
  'templates.js?v=4.1.0',
  'ayen-templates.json',
  'ayen-mapping.json',
  'data.js?v=4.1.0',
  'handoff.js?v=4.1.0',
  'config.js',
  'vendor/jszip.min.js?v=3.10.1',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
];

function fetchWithTimeout(req,opts,ms){
  const ctrl=new AbortController();
  const tid=setTimeout(()=>ctrl.abort(),ms||NET_TIMEOUT_MS);
  const init=Object.assign({},opts,{signal:ctrl.signal});
  return fetch(req,init).finally(()=>clearTimeout(tid));
}

self.addEventListener('install',e=>e.waitUntil(
  caches.open(C).then(async c=>{
    for(const u of A){
      const r=await fetch(new Request(u,{cache:'reload'}));
      if(!r.ok)throw new Error('Precache failed ('+r.status+'): '+u);
      await c.put(u,r);
    }
  }).then(()=>self.skipWaiting())
));

self.addEventListener('activate',e=>e.waitUntil(
  caches.keys()
    .then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x))))
    .then(()=>self.clients.claim())
));

self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
  const net=r.mode==='navigate'||/\.(html|js|css|json)$/.test(u.pathname)||u.pathname.endsWith('/');
  if(net){
    e.respondWith(
      fetchWithTimeout(r.mode==='navigate'?r.url:r,{cache:'no-cache'},NET_TIMEOUT_MS)
        .then(res=>{
          if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));}
          return res;
        })
        .catch(()=>caches.match(r,{ignoreSearch:r.mode==='navigate'})
          .then(h=>h||caches.match(r,{ignoreSearch:true}))
          .then(h=>h||(r.mode==='navigate'?caches.match('index.html'):Response.error())))
    );
  }else{
    e.respondWith(
      caches.match(r).then(h=>h||fetchWithTimeout(r,{},NET_TIMEOUT_MS).then(res=>{
        if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));}
        return res;
      }))
    );
  }
});
