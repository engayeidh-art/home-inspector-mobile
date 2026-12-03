/* Mobile → desktop handoff over the tool's own Worker (D1, temporary, deleted after receipt or 48 h). No account, no password:
   the one-time code (10 chars, ~50 bits) is the key. Falls back to ZIP when offline or when the server has no storage. */
(function(){
const PART=900*1024,ALPHA='23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function authHeaders(extra){
  const h=Object.assign({},extra||{});
  const tok=window.HI_CFG&&window.HI_CFG.handoffToken;
  if(tok)h['x-handoff-token']=String(tok);
  return h;
}
async function req(url,opt,tries){tries=tries||3;let last;for(let i=0;i<tries;i++){try{const r=await fetch(url,Object.assign({cache:'no-store'},opt||{}));if(r.status>=500&&i<tries-1){last=new Error('HTTP '+r.status);await sleep(600*(i+1));continue}return r}catch(e){last=e;await sleep(600*(i+1))}}throw last||new Error('network')}
const fmt=c=>String(c||'').toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/(.{1,5})/g,'$1-').replace(/-$/,'');
const clean=c=>String(c||'').toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
async function status(){try{const r=await req('api/handoff/status',{},1);if(!r.ok)return {ok:false};return await r.json()}catch(e){return {ok:false,offline:true}}}
/* send(blob,{name,meta,onProgress}) → {code,expires,key} */
async function send(blob,o){o=o||{};const parts=Math.max(1,Math.ceil(blob.size/PART));
  let r=await req('api/handoff',{method:'POST',headers:authHeaders({'content-type':'application/json'}),body:JSON.stringify({name:o.name||'him.zip',size:blob.size,parts,meta:o.meta||{}})});
  if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||('HTTP '+r.status));const s=await r.json();
  for(let i=0;i<parts;i++){const chunk=blob.slice(i*PART,Math.min(blob.size,(i+1)*PART));
    r=await req(`api/handoff/${s.code}/${i}`,{method:'PUT',headers:{'x-key':s.key,'content-type':'application/octet-stream'},body:chunk},4);
    if(!r.ok)throw new Error('رفع الجزء '+(i+1)+' فشل ('+r.status+')');if(o.onProgress)o.onProgress((i+1)/parts)}
  r=await req(`api/handoff/${s.code}/done`,{method:'POST',headers:{'x-key':s.key}});if(!r.ok)throw new Error('ما اكتمل الإرسال ('+r.status+')');
  return {code:s.code,expires:s.expires,key:s.key}}
/* receive(code,{onProgress}) → {blob,name,meta,code} */
async function receive(code,o){o=o||{};code=clean(code);if(code.length<8)throw new Error('الرمز ناقص');
  let r=await req('api/handoff/'+code);if(r.status===404)throw new Error('الرمز غير صحيح أو انتهت صلاحيته');if(!r.ok)throw new Error('HTTP '+r.status);
  const m=await r.json();if(!m.complete)throw new Error('الإرسال من الجوال ما اكتمل بعد');const bufs=[];
  for(let i=0;i<m.parts;i++){r=await req(`api/handoff/${code}/${i}`,{},4);if(!r.ok)throw new Error('تنزيل الجزء '+(i+1)+' فشل');bufs.push(await r.arrayBuffer());if(o.onProgress)o.onProgress((i+1)/m.parts)}
  const blob=new Blob(bufs,{type:'application/zip'});if(blob.size!==m.size)throw new Error('الملف وصل ناقص — جرّب مرة ثانية');return {blob,name:m.name,meta:m.meta||{},code}}
async function remove(code,key){try{await req('api/handoff/'+clean(code),{method:'DELETE',headers:authHeaders(key?{'x-key':key}:{})},2)}catch(e){}}
window.HANDOFF={send,receive,remove,status,fmt,clean,ALPHA};
})();
