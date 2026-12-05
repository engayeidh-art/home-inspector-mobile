// Home Inspector Mobile v4.0.0 worker (static PWA + temporary mobile→desktop handoff on D1). Same handoff API as HID.
// Static files live in public/; run `node build-worker.mjs` to produce worker.bundle.js with all of public/ embedded in F.

const F=/*__F__*/{};
const dec=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
const decText=b=>new TextDecoder().decode(dec(b));
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const ALPHA='23456789ABCDEFGHJKMNPQRSTUVWXYZ',TTL=48*3600e3,MAXPART=1024*1024,MAXSIZE=200*1024*1024,MAXPARTS=260,MAX_SESSIONS=50,MAX_TOTAL_BYTES=500*1024*1024;
const rnd=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return Array.from(a,x=>ALPHA[x%ALPHA.length]).join('')};
const clean=c=>String(c||'').toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
const safeEq=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||!a.length||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
let ready=false;
async function schema(db){if(ready)return;await db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS handoff(code TEXT PRIMARY KEY, ukey TEXT NOT NULL, name TEXT, size INTEGER, parts INTEGER, meta TEXT, complete INTEGER DEFAULT 0, created INTEGER, expires INTEGER)"),
  db.prepare("CREATE TABLE IF NOT EXISTS handoff_parts(code TEXT NOT NULL, i INTEGER NOT NULL, data BLOB, PRIMARY KEY(code,i))")]);ready=true}
async function sweep(db){if(!db)return;await schema(db);const now=Date.now();const old=(await db.prepare("SELECT code FROM handoff WHERE expires<?1").bind(now).all()).results||[];
  for(const r of old)await db.batch([db.prepare("DELETE FROM handoff_parts WHERE code=?1").bind(r.code),db.prepare("DELETE FROM handoff WHERE code=?1").bind(r.code)])}
async function api(r,env,p){const db=env.HANDOFF;if(!db)return J({ok:false,error:'handoff storage not configured'},503);await schema(db);
  const seg=p.replace(/^\/api\/handoff\/?/,'').split('/').filter(Boolean),m=r.method;
  const secret=env.HANDOFF_SECRET||'';
  const hasSecret=secret&&safeEq(r.headers.get('x-handoff-token')||'',secret);
  if(seg[0]==='status')return J({ok:true,ttl_hours:TTL/3600e3,max_mb:MAXSIZE/1048576,auth_required:!!secret});
  if(!seg.length&&m==='POST'){
    if(secret&&!hasSecret)return J({ok:false,error:'unauthorized'},401);
    let b;try{b=await r.json()}catch(e){return J({ok:false,error:'bad json'},400)}
    const size=+b.size,parts=+b.parts;if(!(Number.isFinite(size)&&size>0&&size<=MAXSIZE&&Number.isInteger(parts)&&parts>0&&parts<=MAXPARTS))return J({ok:false,error:'الملف أكبر من المسموح ('+MAXSIZE/1048576+' MB)'},413);
    await sweep(db);
    const st=await db.prepare("SELECT COUNT(*) n, COALESCE(SUM(size),0) s FROM handoff").first();
    if((st&&st.n||0)>=MAX_SESSIONS)return J({ok:false,error:'الخادم ممتلئ مؤقتاً — استخدم ملف ZIP'},507);
    if(((st&&st.s)||0)+size>MAX_TOTAL_BYTES)return J({ok:false,error:'سعة النقل المؤقتة ممتلئة — استخدم ملف ZIP'},507);
    const code=rnd(10),key=rnd(24),now=Date.now();
    await db.prepare("INSERT INTO handoff(code,ukey,name,size,parts,meta,complete,created,expires) VALUES(?1,?2,?3,?4,?5,?6,0,?7,?8)").bind(code,key,String(b.name||'him.zip').slice(0,160),size,parts,JSON.stringify(b.meta||{}).slice(0,4000),now,now+TTL).run();
    return J({ok:true,code,key,expires:now+TTL})}
  const code=clean(seg[0]);const row=await db.prepare("SELECT * FROM handoff WHERE code=?1").bind(code).first();
  if(!row||row.expires<Date.now())return J({ok:false,error:'not found'},404);
  const own=safeEq(r.headers.get('x-key')||'',row.ukey||'');
  if(seg.length===1&&m==='GET')return J({ok:true,name:row.name,size:row.size,parts:row.parts,complete:!!row.complete,expires:row.expires,meta:JSON.parse(row.meta||'{}')});
  if(seg.length===1&&m==='DELETE'){if(!own&&!hasSecret)return J({ok:false,error:'forbidden'},403);await db.batch([db.prepare("DELETE FROM handoff_parts WHERE code=?1").bind(code),db.prepare("DELETE FROM handoff WHERE code=?1").bind(code)]);return J({ok:true})}
  if(seg[1]==='done'&&m==='POST'){if(!own)return J({ok:false,error:'forbidden'},403);const n=(await db.prepare("SELECT COUNT(*) n, COALESCE(SUM(LENGTH(data)),0) s FROM handoff_parts WHERE code=?1").bind(code).first());
    if(n.n!==row.parts||n.s!==row.size)return J({ok:false,error:'incomplete',have:n.n,bytes:n.s},409);await db.prepare("UPDATE handoff SET complete=1 WHERE code=?1").bind(code).run();return J({ok:true})}
  const i=+seg[1];if(!(Number.isInteger(i)&&i>=0&&i<row.parts))return J({ok:false,error:'bad part'},400);
  if(m==='PUT'){if(!own)return J({ok:false,error:'forbidden'},403);if(row.complete)return J({ok:false,error:'already complete'},409);const buf=await r.arrayBuffer();if(!buf.byteLength||buf.byteLength>MAXPART)return J({ok:false,error:'bad size'},413);
    await db.prepare("INSERT OR REPLACE INTO handoff_parts(code,i,data) VALUES(?1,?2,?3)").bind(code,i,buf).run();return J({ok:true,i})}
  if(m==='GET'){if(!row.complete)return J({ok:false,error:'incomplete'},409);const pr=await db.prepare("SELECT data FROM handoff_parts WHERE code=?1 AND i=?2").bind(code,i).first();if(!pr)return J({ok:false,error:'missing'},404);
    const body=pr.data instanceof ArrayBuffer||ArrayBuffer.isView(pr.data)?pr.data:new Uint8Array(pr.data);return new Response(body,{headers:{'content-type':'application/octet-stream','cache-control':'no-store'}})}
  return J({ok:false,error:'method'},405)}

function serveConfig(env){
  let cfg={};
  if(F['/config.js']){
    try{const raw=decText(F['/config.js'][1]);const m=raw.match(/window\.HI_CFG\s*=\s*(\{[\s\S]*?\})\s*;/);if(m)cfg=JSON.parse(m[1])}catch(_e){}
  }
  if(env&&env.DESK_URL)cfg.desk=env.DESK_URL;
  return new Response('window.HI_CFG='+JSON.stringify(cfg)+';\n',{headers:{'content-type':'application/javascript; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff'}});
}

export default{
  async fetch(r,env){let p=new URL(r.url).pathname;
    if(p.startsWith('/api/handoff')){try{return await api(r,env,p)}catch(e){return J({ok:false,error:String(e&&e.message||e).slice(0,200)},500)}}
    if(p==='/config.js')return serveConfig(env);
    if(p.endsWith('/'))p+='index.html';let f=F[p];
    if(!f){if(/\.[a-z0-9]{2,5}$/i.test(p)&&p!=='/index.html')return new Response('Not found',{status:404,headers:{'cache-control':'no-store'}});f=F['/index.html']}
    const img=f[0].startsWith('image/');return new Response(dec(f[1]),{headers:{'content-type':f[0],'cache-control':img?'public, max-age=86400':'no-cache','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}})},
  async scheduled(_ev,env){try{await sweep(env.HANDOFF)}catch(_e){}}
};
