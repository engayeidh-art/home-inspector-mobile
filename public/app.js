'use strict';
const VER='3.0.0';
const report=(ctx,e)=>{if(e&&e.quiet)return;if(window.__report)window.__report(ctx,e);else console.error(ctx,e)};
const guard=(ctx,fn)=>function(){try{const r=fn.apply(this,arguments);if(r&&typeof r.then==='function')r.catch(e=>report(ctx,e));return r}catch(e){report(ctx,e)}};
let zp;const loadZip=()=>window.JSZip?Promise.resolve():zp||(zp=new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/jszip.min.js?v=3.10.1';s.onload=res;s.onerror=()=>{zp=null;rej(new Error('تعذر تحميل JSZip'))};document.head.appendChild(s)}));
const $=s=>document.querySelector(s),$$=s=>Array.prototype.slice.call(document.querySelectorAll(s));
const h=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const LS={get:(k,d)=>{try{const v=localStorage.getItem('him.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem('him.'+k,JSON.stringify(v))}catch(e){toast('تعذر الحفظ — الذاكرة ممتلئة')}}};
const SET=Object.assign({name:'',sound:true,theme:'light',stamp:true},LS.get('set',{}));delete SET.dUrl;delete SET.dKey;delete SET.dAuto;
let LIB=LS.get('lib',{}),CNT=LS.get('cnt',{}),RCNT=LS.get('rcnt',{}),RECS=LS.get('recs',{});
const S={job:null,obs:[],th:new Map(),urls:new Map(),cur:{floor:'',room:''},pending:null,stream:null,track:null,caps:{},zoom:1,dz:true,torch:false,vw:null,target:'cap'};
let DB;
let SEV=[],SEVL={};const sevInit=()=>{SEV=HS.get().severity.map(s=>[s.k,s.l]);SEVL=Object.fromEntries(SEV)};sevInit();HS.onChange(sevInit);
IC.pen='<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>';
const rk=(f,r)=>f+'\u0001'+r;
const isDone=(f,r)=>!!(S.job&&((S.job.done||[]).indexOf(rk(f,r))>=0||S.obs.some(o=>o.floor===f&&o.room===r)));
const markDone=(f,r)=>{const j=S.job;if(!j)return;j.done=j.done||[];if(j.done.indexOf(rk(f,r))<0)j.done.push(rk(f,r))};
const prog=()=>{const R=S.job?S.job.rooms:[];return [R.filter(r=>isDone(r.f,r.r)).length,R.length]};
/* per-space checklist: item is checked when it has a note in this space or was marked «سليم» */
const chkOk=(f,r)=>((S.job&&S.job.chk)||{})[rk(f,r)]||[];
const chkState=(f,r,it)=>S.obs.some(o=>o.floor===f&&o.room===r&&o.category===it)?'obs':chkOk(f,r).indexOf(it)>=0?'ok':'';
const chkCount=(f,r)=>{const L=roomCats(r);return [L.filter(it=>chkState(f,r,it)).length,L.length]};
let WL=null;const wake=async()=>{try{if(navigator.wakeLock&&!WL&&!document.hidden){WL=await navigator.wakeLock.request('screen');WL.addEventListener('release',()=>{WL=null})}}catch(e){}};

/* IndexedDB — photos stored as ArrayBuffer (WebKit Blob-in-IDB is unreliable); thumbs in a separate store so full images load lazily */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('him',2);r.onupgradeneeded=e=>{const d=r.result,t=r.transaction;if(e.oldVersion<1){d.createObjectStore('jobs',{keyPath:'id'});d.createObjectStore('obs',{keyPath:'id'}).createIndex('job','jobId');d.createObjectStore('photos',{keyPath:'id'}).createIndex('job','jobId')}if(!d.objectStoreNames.contains('thumbs'))d.createObjectStore('thumbs',{keyPath:'id'}).createIndex('job','jobId')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>toast('أغلق النسخ الأخرى من التطبيق')});
const tx=(st,mode,fn)=>new Promise((res,rej)=>{const t=DB.transaction(st,mode),r=fn(t.objectStore(st));t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error||new Error('IDB error '+st));t.onabort=()=>rej(t.error||new Error('IDB abort '+st))});
const put=(st,v)=>tx(st,'readwrite',s=>s.put(v));
const get=(st,id)=>tx(st,'readonly',s=>s.get(id));
const del=(st,id)=>tx(st,'readwrite',s=>s.delete(id));
const all=st=>tx(st,'readonly',s=>s.getAll());
const byJob=(st,j)=>tx(st,'readonly',s=>s.index('job').getAll(j));
const keysByJob=(st,j)=>tx(st,'readonly',s=>s.index('job').getAllKeys(j));
const plain=o=>JSON.parse(JSON.stringify(o));
const byCode=(a,b)=>a.code.localeCompare(b.code,'en',{numeric:true});
const toBuf=b=>b.arrayBuffer?b.arrayBuffer():new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=()=>rej(f.error);f.readAsArrayBuffer(b)});
const recBlob=(r,k)=>!r?null:r[k+'buf']?new Blob([r[k+'buf']],{type:'image/jpeg'}):(r[k?'thumb':'blob']||r.blob||null);
const delPhoto=async id=>{await del('photos',id);await del('thumbs',id);S.th.delete(id)};

function toast(m,ms=1800){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),ms)}
let AC;function beep(f=880,d=.08){if(!SET.sound)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended'&&AC.resume)AC.resume().catch(()=>{});const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.value=.12;o.connect(g);g.connect(AC.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.stop(AC.currentTime+d)}catch(e){}}
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};
function flash(){const f=$('#flash');f.classList.add('on');requestAnimationFrame(()=>requestAnimationFrame(()=>f.classList.remove('on')));beep(1200,.05);buzz(20)}
function okMark(){const m=$('#okMark');m.classList.add('on');setTimeout(()=>m.classList.remove('on'),450);beep(660,.06);setTimeout(()=>beep(990,.08),70);buzz(15)}
const today=()=>new Date().toISOString().slice(0,10);
const fmtT=d=>{try{return new Date(d).toLocaleString('ar-SA-u-ca-gregory-nu-latn',{dateStyle:'short',timeStyle:'short'})}catch(e){return d}};
const mb=b=>(b/1048576).toFixed(b>1e9?0:1)+' MB';
const theme=t=>{SET.theme=t;document.documentElement.dataset.theme=t};
const open_=id=>{$(id).hidden=false};const close_=id=>{$(id).hidden=true};

async function storage(){const el=$('#storage');if(!navigator.storage||!navigator.storage.estimate)return;try{const e=await navigator.storage.estimate(),p=e.quota?e.usage/e.quota:0;let pers=null;try{pers=navigator.storage.persisted?await navigator.storage.persisted():null}catch(_){}el.textContent=`التخزين: ${mb(e.usage||0)} من ${mb(e.quota||0)} (${(p*100).toFixed(1)}%)`+(pers===true?' · محمي من الحذف التلقائي ✓':pers===false?' · المتصفح ممكن يمسحه لو امتلأ — أرسل الفحص بعد كل زيارة':'');el.classList.toggle('warn',p>.8);if(p>.8)toast('⚠ التخزين تجاوز 80% — صدّر ZIP واحذف الفحوصات القديمة',3500)}catch(e){}}

/* jobs */
async function openJob(id){await finishUndo();const j=await get('jobs',id);if(!j)return false;S.job=j;LS.set('lastJob',id);S.obs=(await byJob('obs',id)).sort(byCode);S.urls.forEach(u=>URL.revokeObjectURL(u));S.urls.clear();S.pending=null;
  S.th=new Map((await byJob('thumbs',id)).map(t=>[t.id,recBlob(t,'t')]));
  const used=new Set([].concat(...S.obs.map(o=>o.photos.concat(Object.values(o.orig||{})))));
  for(const pid of used)if(!S.th.has(pid)){const r=await get('photos',pid);if(r)S.th.set(pid,recBlob(r,'t')||recBlob(r,''))}
  for(const pid of await keysByJob('photos',id))if(!used.has(pid))await delPhoto(pid);
  S.cur=Object.assign({floor:(j.rooms[0]||{}).f||'الأرضي',room:(j.rooms[0]||{}).r||'عام'},j.cur||{});refresh();return true}
const saveJob=()=>S.job&&put('jobs',plain(S.job));
const touch=()=>{if(S.job){S.job.changedAt=Date.now();return saveJob()}};
const unsent=()=>!!(S.job&&S.obs.length&&(S.job.changedAt||S.job.created||0)>Math.max(S.job.sentAt||0,S.job.zipAt||0));
function url(pid){if(!S.urls.has(pid)){const b=S.th.get(pid);if(!b)return'';S.urls.set(pid,URL.createObjectURL(b))}return S.urls.get(pid)}
async function fullUrl(pid){const k=pid+'f';if(!S.urls.has(k)){const b=recBlob(await get('photos',pid),'');if(!b)return url(pid);S.urls.set(k,URL.createObjectURL(b))}return S.urls.get(k)}

let setupType='فيلا',newMode=false;
const jobNo=n=>'HIM-'+new Date().getFullYear()+'-'+String(n).padStart(3,'0');
function fillSetup(){const f=$('#setupForm'),j=newMode?null:S.job;f.reset();const v=j?Object.assign({},j.client,j.property):{};setupType=j?j.property.type:'فيلا';
  Object.keys(v).forEach(k=>{if(f.elements[k])f.elements[k].value=v[k]==null?'':v[k]});typeChips();setupDir='ground';dirChips(!j);$('#jobNo').textContent=j?(j.no||'—'):jobNo(LS.get('jobNo',0)+1);
  $('#setupBtn').innerHTML=j?I('check')+'حفظ':I('camera')+'ابدأ الفحص';$('#jobSum').textContent=j?'بيانات الفحص':'فحص جديد';$('#dRooms').hidden=!j}
let setupDir='ground';
const dirChips=on=>{$('#dirWrap').hidden=!on;$('#dirChips').innerHTML=[['ground','من الأرضي للأعلى'],['top','من الأعلى للأرضي']].map(x=>`<button type="button" class="chip ${x[0]===setupDir?'on':''}" data-dir="${x[0]}">${x[1]}</button>`).join('')};
const typeChips=()=>{$('#typeChips').innerHTML=TYPES.map(t=>`<button type="button" class="chip ${t===setupType?'on':''}" data-type="${t}">${t}</button>`).join('')};
function setupVals(){const f=$('#setupForm'),v=k=>f.elements[k]?f.elements[k].value.trim():'',p=(!newMode&&S.job)||{client:{},property:{}},pp=p.property;
  return {client:{name:v('name'),phone:v('phone')},property:{type:setupType,city:v('city'),district:v('district'),age:v('age'),area:v('area'),floors:v('floors'),beds:v('beds'),baths:v('baths')},date:p.date||today(),inspector:p.inspector||SET.name||''}}
function gen(p){const d=TDEF[p.type],n=(x,y)=>x===''||x==null?y:+x;return genRooms(p.type,n(p.floors,d[0]),n(p.beds,d[1]),n(p.baths,d[2]))}
async function submitSetup(e){e.preventDefault();const V=setupVals();
  if(!newMode&&S.job){Object.assign(S.job,V);await saveJob();refresh();toast('تم الحفظ');close_('#jobp');return}
  const n=LS.get('jobNo',0)+1;LS.set('jobNo',n);const j=Object.assign({id:uid(),created:Date.now(),no:jobNo(n)},V,{rooms:setupDir==='top'?flipR(gen(V.property)):gen(V.property),seq:1});await put('jobs',j);newMode=false;await openJob(j.id);close_('#jobp');toast('بدأ الفحص — '+(j.client.name||j.property.type));camStart()}
async function openJobPanel(fresh){newMode=fresh||!S.job;fillSetup();$('#dJob').open=true;renderRooms();await renderJobs();renderSettings();open_('#jobp')}
async function renderJobs(){const jobs=(await all('jobs')).sort((a,b)=>b.created-a.created),obs=await all('obs'),cnt={};obs.forEach(o=>cnt[o.jobId]=(cnt[o.jobId]||0)+1);
  $('#jobList').innerHTML=jobs.length?jobs.map(j=>`<div class="job ${S.job&&j.id===S.job.id?'cur':''}"><button class="jb" data-open="${j.id}"><b>${h(j.client.name||'بدون اسم')}</b><small>${h(j.no||'')} · ${h(j.property.type)} · ${h(j.date)} · ${cnt[j.id]||0} ملاحظة</small></button><button class="ib" data-del="${j.id}" aria-label="حذف">${I('trash')}</button></div>`).join(''):`<div class="empty">${I('folder')}<b>لا توجد فحوصات بعد</b></div>`;$('#jobList').insertAdjacentHTML('afterbegin',`<button class="btn pri" id="bNew">${I('plus')}فحص جديد</button>`);storage()}
async function jobsClick(e){if(e.target.closest('#bNew')){newMode=true;fillSetup();$('#dJob').open=true;$('#jobp .sbody').scrollTop=0;return}const b=e.target.closest('[data-open],[data-del]');if(!b)return;const d=b.dataset;
  if(d.del){if(!confirm('حذف الفحص وكل صوره نهائياً؟'))return;for(const o of await byJob('obs',d.del))await del('obs',o.id);for(const k of await keysByJob('photos',d.del))await delPhoto(k);for(const k of await keysByJob('thumbs',d.del))await del('thumbs',k);await del('jobs',d.del);if(S.job&&S.job.id===d.del){S.job=null;S.obs=[];refresh();openJobPanel(true);return}renderJobs();return}
  await openJob(d.open);close_('#jobp');toast(S.job.client.name||'تم فتح الفحص')}

function floors(){if(!S.job)return[];const fs=[];S.job.rooms.forEach(r=>fs.includes(r.f)||fs.push(r.f));S.obs.forEach(o=>fs.includes(o.floor)||fs.push(o.floor));return fs}
function renderRooms(){if(!S.job){$('#roomList').innerHTML='';return}const R=S.job.rooms;$('#roomList').innerHTML=floors().map(f=>`<div class="fl"><div class="flh"><b>${h(f)}</b><button class="ib" data-delfl="${h(f)}" aria-label="حذف الدور">${I('trash')}</button></div>${R.map((r,i)=>r.f===f?`<div class="rm"><span data-ren="${i}">${h(r.r)}</span><button class="ib" data-up="${i}" aria-label="أعلى">${I('up')}</button><button class="ib" data-delrm="${i}" aria-label="حذف">${I('x')}</button></div>`:'').join('')}<div class="addr"><input placeholder="إضافة غرفة…" data-in="${h(f)}"><button class="btn" data-addrm="${h(f)}" aria-label="إضافة">${I('plus')}</button></div></div>`).join('')+`<button class="btn sm ghost" id="flipFl">⇅ عكس ترتيب الأدوار (ابدأ من الأعلى أو الأرضي)</button><div class="addr"><input placeholder="إضافة دور…" id="newFl"><button class="btn" id="addFl">${I('plus')}دور</button></div>`}
function roomsClick(e){const t=e.target.closest('[data-ren],[data-up],[data-delrm],[data-addrm],[data-delfl],#addFl,#flipFl');if(!t)return;const R=S.job.rooms,d=t.dataset;
  if(d.ren){const n=prompt('اسم الغرفة',R[d.ren].r);if(n)R[d.ren].r=n.trim()}
  else if(d.up){const i=+d.up;let k=i-1;while(k>=0&&R[k].f!==R[i].f)k--;if(k>=0){const x=R[k];R[k]=R[i];R[i]=x}}
  else if(d.delrm)R.splice(+d.delrm,1);
  else if(d.addrm){const n=t.previousElementSibling.value.trim();if(!n)return;let last=-1;R.forEach((r,i)=>{if(r.f===d.addrm)last=i});R.splice(last<0?R.length:last+1,0,{f:d.addrm,r:n})}
  else if(d.delfl){if(!confirm('حذف الدور وغرفه؟'))return;S.job.rooms=R.filter(r=>r.f!==d.delfl)}
  else if(t.id==='addFl'){const n=$('#newFl').value.trim();if(n)R.push({f:n,r:'عام'})}
  else if(t.id==='flipFl'){S.job.rooms=flipR(R);toast('انعكس ترتيب الأدوار')}
  saveJob();renderRooms();refresh()}

/* popup */
function pick(title,opts,cur,addLabel){return new Promise(res=>{$('#pTitle').textContent=title;$('#pList').innerHTML=opts.map(o=>typeof o==='object'&&o.grp?`<div class="grp">${h(o.grp)}</div>`:`<button data-v="${h(o.v!=null?o.v:o)}" class="${(o.v!=null?o.v:o)===cur?'on':''}">${h(o.l||o)}</button>`).join('');
  $('#pExtra').innerHTML=addLabel?`<div class="addr"><input id="pIn" placeholder="${h(addLabel)}"><button class="btn pri" id="pAdd" aria-label="إضافة">${I('check')}</button></div>`:'';
  const P=$('#pop'),done=v=>{P.hidden=true;P.onclick=null;res(v)};P.hidden=false;
  P.onclick=e=>{if(e.target===P||e.target.closest('#pClose'))return done(null);const b=e.target.closest('[data-v]');if(b)return done(b.dataset.v);if(e.target.closest('#pAdd')){const v=$('#pIn').value.trim();if(v)done({add:v})}};
  const pi=$('#pIn');if(pi)pi.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#pAdd').click()}}})}

/* camera screen */
function refresh(){const j=S.job;if(j)j.cur=S.cur;const inRoom=S.obs.filter(o=>o.floor===S.cur.floor&&o.room===S.cur.room).length,pg=j?prog():[0,0];
  $('#locTxt').innerHTML=j?`${h(S.cur.floor)} › <b>${h(S.cur.room)}</b><em>${inRoom} ملاحظة · ${pg[0]}/${pg[1]} غرفة</em>`:'ابدأ فحصاً جديداً';$('#galN').textContent=S.obs.length||'';const pb=$('#pBar');if(pb)pb.style.width=(pg[1]?pg[0]*100/pg[1]:0)+'%';const ck=$('#chkN');if(ck){const c=j?chkCount(S.cur.floor,S.cur.room):[0,0];ck.textContent=c[1]?c[0]+'/'+c[1]:''}$('#bList').classList.toggle('unsent',unsent());strip()}
function strip(){const P=S.pending,n=P?P.photos.length:0,ed=!!(P&&P.editId),st=$('#strip');st.hidden=!n&&!ed;$('#bDone').disabled=!n&&!ed;$('#doneN').textContent=n||'';
  if(n||ed)st.innerHTML=(ed?`<span class="stag">${h(P.code)}</span>`:'')+P.photos.map((id,i)=>`<div class="th"><img src="${url(id)}" data-vi="${i}" alt=""><button class="x" data-rmph="${id}" aria-label="إزالة">${I('x')}</button><button class="pn" data-anno="${id}" aria-label="تحديد على الصورة">${I('pen')}</button></div>`).join('')+`<button class="clr" id="stClr" aria-label="تجاهل الكل">${I('trash')}</button>`}
function camMsg(e){const n=e&&e.name;$('#noCamT').textContent=n==='NotAllowedError'?'تم رفض إذن الكاميرا':n==='NotFoundError'?'لا توجد كاميرا':'الكاميرا المباشرة غير متاحة';
  $('#noCamS').textContent=n==='NotAllowedError'?'اسمح بالكاميرا من الإعدادات › Safari › الكاميرا، أو استخدم كاميرا الجهاز':!window.isSecureContext?'يلزم فتح الموقع عبر https':'يمكنك استخدام كاميرا الجهاز';$('#noCam').hidden=false}
let camBusy=false;
async function camStart(){if(S.stream||camBusy)return;if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){camMsg();return}camBusy=true;
  try{let s;try{s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}},audio:false})}catch(e){if(e.name==='NotAllowedError')throw e;s=await navigator.mediaDevices.getUserMedia({video:true,audio:false})}
    S.stream=s;const v=$('#vid');v.muted=true;v.setAttribute('playsinline','');v.setAttribute('muted','');v.srcObject=s;try{await v.play()}catch(e){}
    S.track=s.getVideoTracks()[0];S.caps=(S.track.getCapabilities&&S.track.getCapabilities())||{};
    $('#cTorch').hidden=!S.caps.torch;S.dz=!S.caps.zoom;const z=$('#cZoom');if(S.caps.zoom){z.min=S.caps.zoom.min||1;z.max=Math.min(S.caps.zoom.max||5,10);z.step=S.caps.zoom.step||.1}else{z.min=1;z.max=5;z.step=.1}setZoom(1);$('#noCam').hidden=true;wake();
    S.track.onended=()=>{S.stream=null;S.track=null}}
  catch(e){S.stream=null;camMsg(e)}finally{camBusy=false}}
function camStop(){if(S.stream)S.stream.getTracks().forEach(t=>t.stop());S.stream=null;S.track=null;S.torch=false;$('#cTorch').classList.remove('on')}
async function setZoom(z){z=Math.max(+$('#cZoom').min,Math.min(+$('#cZoom').max,+z));S.zoom=z;$('#cZoom').value=z;$('#c1x').textContent=(Math.round(z*10)/10)+'x';const v=$('#vid');
  if(!S.dz&&S.track){try{await S.track.applyConstraints({advanced:[{zoom:z}]});v.style.transform='';return}catch(e){S.dz=true}}v.style.transform=z>1?`scale(${z})`:''}
async function torch(){if(!S.track)return;S.torch=!S.torch;try{await S.track.applyConstraints({advanced:[{torch:S.torch}]})}catch(e){S.torch=false}$('#cTorch').classList.toggle('on',S.torch)}
const CV=document.createElement('canvas');
function draw(src,sx,sy,sw,sh,max,q){const k=Math.min(1,max/Math.max(sw,sh));CV.width=Math.max(1,Math.round(sw*k));CV.height=Math.max(1,Math.round(sh*k));const x=CV.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,sx,sy,sw,sh,0,0,CV.width,CV.height);
  return new Promise((res,rej)=>{const fb=()=>{try{const d=atob(CV.toDataURL('image/jpeg',q).split(',')[1]),a=new Uint8Array(d.length);for(let i=0;i<d.length;i++)a[i]=d.charCodeAt(i);res(new Blob([a],{type:'image/jpeg'}))}catch(e){rej(e)}};if(CV.toBlob)CV.toBlob(b=>b?res(b):fb(),'image/jpeg',q);else fb()})}
async function jpegs(src,sx,sy,sw,sh){const blob=await draw(src,sx,sy,sw,sh,1600,.8),thumb=await draw(src,sx,sy,sw,sh,480,.7);CV.width=CV.height=1;return {blob,thumb}}
async function grab(){const v=$('#vid'),w=v.videoWidth,hh=v.videoHeight;if(!w)return null;const z=S.dz?S.zoom:1,sw=w/z,sh=hh/z;return jpegs(v,(w-sw)/2,(hh-sh)/2,sw,sh)}
async function blobPhoto(b){const u=URL.createObjectURL(b),im=new Image();try{await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error('image decode'));im.src=u});return await jpegs(im,0,0,im.naturalWidth,im.naturalHeight)}finally{URL.revokeObjectURL(u)}}
const needJob=()=>{if(S.job)return false;openJobPanel(true);toast('أدخل بيانات الفحص أولاً');return true};
let shooting=false;
async function shoot(){if(needJob())return;if(!S.stream||!$('#vid').videoWidth){S.target='cap';$('#fCam').click();return}if(shooting)return;shooting=true;flash();try{const p=await grab();if(p)await addShot(p)}finally{shooting=false}}
const isQuota=e=>e&&(e.name==='QuotaExceededError'||/quota|space/i.test(e.message||''));
async function storePhoto(p){const id=uid(),jobId=S.job.id;try{await put('photos',{id,jobId,buf:await toBuf(p.blob)});await put('thumbs',{id,jobId,tbuf:await toBuf(p.thumb)})}catch(e){await del('photos',id).catch(()=>{});if(isQuota(e)){toast('⚠ ذاكرة الجهاز ممتلئة — أرسل الفحص للكمبيوتر واحذف الفحوصات القديمة',5000);throw Object.assign(new Error('storage full'),{quiet:true})}throw e}S.th.set(id,p.thumb);return id}
async function addShot(p){const id=await storePhoto(p);if(!S.pending)S.pending={photos:[],cat:null,note:''};S.pending.photos.push(id);strip()}
async function discard(){if(!S.pending)return;if(S.pending.editId)return cancelEdit();for(const id of S.pending.photos)await delPhoto(id);S.pending=null;strip()}
async function rmPending(id){const P=S.pending;P.photos=P.photos.filter(x=>x!==id);if(!(P.editId&&P.orig.indexOf(id)>=0))await delPhoto(id);if(!P.photos.length&&!P.editId)S.pending=null;strip()}
const nextCode=()=>'DEF-'+String(S.job.seq).padStart(2,'0');
/* walking flow: top-down order, rooms/floors added in walking order, jump to last recorded room, recents */
const flipR=R=>{const fs=[];R.forEach(r=>fs.includes(r.f)||fs.push(r.f));const isEx=f=>f==='الخارج'||f===SITE(),ex=fs.filter(isEx),rest=fs.filter(f=>!isEx(f)).reverse();return [].concat(...rest.concat(ex).map(f=>R.filter(r=>r.f===f)))};
const lastRec=()=>{let b=null;S.obs.forEach(o=>{if(!b||(o.taken_at||'')>(b.taken_at||''))b=o});return b};
function insRoom(f,name){const R=S.job.rooms;let i=R.findIndex(r=>r.f===S.cur.floor&&r.r===S.cur.room);if(i<0||R[i].f!==f){i=-1;R.forEach((r,k)=>{if(r.f===f)i=k})}R.splice(i+1,0,{f,r:name});S.cur.floor=f;S.cur.room=name}
function insFloor(name){const R=S.job.rooms;let i=-1;R.forEach((r,k)=>{if(r.f===S.cur.floor)i=k});R.splice(i<0?R.length:i+1,0,{f:name,r:'عام'});S.cur.floor=name;S.cur.room='عام'}
const recents=room=>{const seen=new Set(),out=[],ok=roomCats(room||S.cur.room);S.obs.slice().sort((a,b)=>(b.taken_at||'').localeCompare(a.taken_at||'')).forEach(o=>{const k=o.category+'|'+o.defect;if(!o.defect||seen.has(k)||out.length>=4||ok.indexOf(o.category)<0)return;seen.add(k);out.push({c:o.category,d:o.defect,s:o.severity||''})});
  const kc=CNT||{},kk=roomKind(room||S.cur.room);cats(room||S.cur.room).some(c=>{if(out.length>=6)return true;const L=defs(c),t=L[0];if(!t||seen.has(c+'|'+t))return false;const r=kc[kk+'|'+c]||{};if(out.length>=4&&!Object.keys(r).length)return false;seen.add(c+'|'+t);out.push({c,d:t,s:autoSev(c,t),q:1});return false});return out};
async function preflight(){const P=S.pending;if(P&&!P.editId&&P.photos.length){toast('فيه صور ما انحفظت — اضغط «تم» واختر العنوان',3500);return false}
  const R=S.job.rooms.filter(r=>!isDone(r.f,r.r));if(!R.length||(S.pf&&S.pf.n===S.obs.length&&Date.now()-S.pf.t<12e4))return true;
  const ok=confirm(`باقي ${R.length} غرفة ما انفحصت:\n`+R.slice(0,8).map(r=>r.f+' › '+r.r).join('\n')+(R.length>8?'\n…':'')+'\n\nترسل على أي حال؟');if(ok)S.pf={n:S.obs.length,t:Date.now()};return ok}
function nextRoom(){if(needJob())return;const R=S.job.rooms;if(!R.length)return;markDone(S.cur.floor,S.cur.room);const i=R.findIndex(r=>r.f===S.cur.floor&&r.r===S.cur.room);let n=null,all=false;
  for(let k=1;k<=R.length;k++){const c=R[(i+k+R.length)%R.length];if(!isDone(c.f,c.r)){n=c;break}}if(!n){all=true;n=R[(i+1+R.length)%R.length]}
  S.cur.floor=n.f;S.cur.room=n.r;refresh();saveJob();toast(all?'✓ كل الغرف تم فحصها — '+n.r:`${n.f} › ${n.r}`,all?2600:1800);buzz(10)}
async function locPick(){if(needJob())return;const opts=[];floors().forEach(f=>{const rs=S.job.rooms.filter(r=>r.f===f);if(rs.length){opts.push({grp:f});rs.forEach(r=>{const c=S.obs.filter(o=>o.floor===f&&o.room===r.r).length;opts.push({v:f+'\u0001'+r.r,l:(isDone(f,r.r)?'✓ ':'')+r.r+(c?' ('+c+')':'')})})}});
  const lr=lastRec();if(lr&&(lr.floor!==S.cur.floor||lr.room!==S.cur.room))opts.unshift({v:'@last',l:'↩ آخر غرفة سجلت فيها: '+lr.floor+' › '+lr.room});opts.push({v:'@floor',l:'＋ دور جديد'});
  const sug=HS.spacesOf(S.cur.floor).filter(x=>!/\(مرقمة\)/.test(x)&&!S.job.rooms.some(r=>r.f===S.cur.floor&&r.r===x));if(sug.length){opts.push({grp:'إضافة فراغ في '+S.cur.floor});sug.forEach(x=>opts.push({v:'@add\u0001'+x,l:'＋ '+x}))}
  const v=await pick('الموقع',opts,S.cur.floor+'\u0001'+S.cur.room,'غرفة جديدة بعد الحالية في '+S.cur.floor+'…');
  if(v&&v.add)insRoom(S.cur.floor,v.add);else if(typeof v==='string'&&v.indexOf('@add\u0001')===0)insRoom(S.cur.floor,v.split('\u0001')[1]);else if(v==='@last'){S.cur.floor=lr.floor;S.cur.room=lr.room}else if(v==='@floor'){const fs=floors(),n=await pick('دور جديد',HS.get().levels.filter(l=>fs.indexOf(l)<0),null,'اسم دور آخر…');const nm=n&&(n.add||n);if(nm){insFloor(nm);const s1=HS.spacesOf(nm).filter(x=>!/\(مرقمة\)/.test(x));if(s1.length){S.job.rooms=S.job.rooms.filter(r=>!(r.f===nm&&r.r==='عام'));let i=S.job.rooms.length;S.job.rooms.forEach((r,k)=>{if(r.f===S.cur.floor)i=k+1});S.job.rooms.splice(i,0,...s1.map(r=>({f:nm,r})));S.cur.room=s1[0]}}}else if(v){const a=v.split('\u0001');S.cur.floor=a[0];S.cur.room=a[1]}refresh();saveJob()}

/* per-space checklist: ✓ has a note · سليم = checked without notes · tap to toggle سليم */
async function chkOpen(){if(needJob())return;const f=S.cur.floor,r=S.cur.room;for(;;){const L=roomCats(r),c=chkCount(f,r);
  const opts=L.map(it=>{const st=chkState(f,r,it);return {v:it,l:(st==='obs'?'● ':st==='ok'?'✓ ':'○ ')+it+(st==='obs'?' — فيه ملاحظة':st==='ok'?' — سليم':'')}});
  const v=await pick(`قائمة التحقق — ${r} (${c[0]}/${c[1]})`,[{grp:'اضغط البند لتعليمه «سليم» — ○ ما انفحص'}].concat(opts),null);if(!v)break;
  if(chkState(f,r,v)==='obs'){toast('هذا البند فيه ملاحظة');continue}const j=S.job;j.chk=j.chk||{};const k=rk(f,r),A=j.chk[k]=j.chk[k]||[],i=A.indexOf(v);if(i>=0)A.splice(i,1);else A.push(v);await touch();refresh()}
  const c=chkCount(f,r);if(c[1]&&c[0]===c[1]&&!isDone(f,r)){markDone(f,r);await saveJob();refresh();toast('✓ اكتمل فحص '+r)}}
/* capture sheet — one sheet for new and existing notes: photos › floor › room › category › title */
const kindOf=()=>roomKind(S.pending?S.pending.room:S.cur.room);
function cats(room){const k=RCNT[roomKind(room)]||{},base=roomCats(room);return base.slice().sort((x,y)=>(k[y]||0)-(k[x]||0)||base.indexOf(x)-base.indexOf(y))}
const obsT=cat=>{const b=HS.obsOf(cat).map(x=>x.t),x=(LIB[cat]||[]).filter(t=>b.indexOf(t)<0);return b.concat(x)};
function defs(cat){const base=obsT(cat),c=CNT[cat]||{},r=CNT[kindOf()+'|'+cat]||{};return base.slice().sort((x,y)=>(r[y]||0)-(r[x]||0)||(c[y]||0)-(c[x]||0)||base.indexOf(x)-base.indexOf(y))}
function openSheet(){const P=S.pending;if(!P)return;if(!P.editId){P.floor=S.cur.floor;P.room=S.cur.room}$('#sNote').value='';$('#sDetail').value=P.note||'';close_('#list');open_('#sheet');renderSheet()}
function openEdit(id){const o=S.obs.find(x=>x.id===id);if(!o)return;if(S.pending&&!S.pending.editId&&S.pending.photos.length)return toast('احفظ الصور الحالية أولاً');
  if(S.pending&&S.pending.editId)cancelEdit();S.pending={editId:o.id,code:o.code,orig:o.photos.slice(),anOrig:Object.assign({},o.orig||{}),photos:o.photos.slice(),cat:o.category,defect:o.defect,sev:o.severity||'',note:o.note||'',floor:o.floor,room:o.room};openSheet()}
function renderSheet(){const P=S.pending,ed=!!P.editId,ch=(a,on,v)=>`<button class="chip ${on?'on':''}" data-${a}="${h(v)}">${h(v)}</button>`;
  $('#sCode').textContent=ed?P.code:nextCode();$('#sDel').hidden=!ed;
  $('#sThumbs').innerHTML=P.photos.map((id,i)=>`<div class="th"><img src="${url(id)}" data-vi="${i}" alt=""><button class="x" data-rmph="${id}" aria-label="إزالة">${I('x')}</button><button class="pn" data-anno="${id}" aria-label="تحديد على الصورة">${I('pen')}</button></div>`).join('')+`<button class="addph" data-addph="1">${I('plus')}<span>صورة</span></button>`;
  const fl=floors();$('#sFloors').hidden=fl.length<2;$('#sFloors').innerHTML=fl.map(f=>ch('fl',f===P.floor,f)).join('');
  const rs=S.job.rooms.filter(r=>r.f===P.floor).map(r=>r.r);if(P.room&&rs.indexOf(P.room)<0)rs.unshift(P.room);
  $('#sRooms').innerHTML=rs.map(r=>ch('rm',r===P.room,r)).join('')+`<button class="chip add" data-rm="">+ غرفة</button>`;
  $('#sCats').className=P.cat?'chips':'cgrid';
  $('#sCats').innerHTML=P.cat?`<button class="chip on back" data-cat="">${I('back')}${h(P.cat)}</button>`:cats(P.room).map(c=>`<button class="cbtn" data-cat="${h(c)}">${h(c)}</button>`).join('')+`<button class="cbtn more" data-catx="1">＋ بند آخر</button>`;
  $('#sDefs').hidden=$('#sNoteRow').hidden=!P.cat;
  $('#sSev').hidden=$('#sDetail').hidden=!P.cat;
  const rc=(!P.cat&&!ed)?recents(P.room):[];S.rc=rc;$('#sRecent').hidden=!rc.length;$('#sRecent').innerHTML=rc.length?'<span class="sevl">بضغطة</span>'+rc.map((r,i)=>`<button class="chip rc" data-rc="${i}">${h(r.d)}<small>${h(r.c)}</small></button>`).join(''):'';$('#sSev').innerHTML='<span class="sevl">الخطورة</span>'+SEV.map(s=>`<button class="chip sv ${s[0]}${P.sev===s[0]?' on':''}" data-sev="${s[0]}">${s[1]}</button>`).join('');
  let L=P.cat?defs(P.cat):[];if(P.cat&&P.defect&&L.indexOf(P.defect)<0)L=[P.defect].concat(L);
  $('#sDefs').innerHTML=L.map(d=>`<button class="tbtn ${d===P.defect?'on':''}" data-def="${h(d)}">${h(d)}${d===P.defect?I('check'):''}</button>`).join('');
  setTimeout(()=>['#sFloors','#sRooms'].forEach(s=>{const c=$(s+' .on');if(c&&c.scrollIntoView)c.scrollIntoView({inline:'center',block:'nearest'})}),0)}
function setLoc(f,r){const P=S.pending;P.floor=f;P.room=r;if(!P.editId){S.cur.floor=f;S.cur.room=r;refresh();saveJob()}if(P.cat&&!P.editId&&roomCats(r).indexOf(P.cat)<0)P.cat=null}
async function sheetClick(e){const P=S.pending;if(!P)return;const an=e.target.closest('[data-anno]');if(an)return annoOpen(an.dataset.anno);const vi=e.target.closest('[data-vi]');if(vi)return viewPending(+vi.dataset.vi);
  const x=e.target.closest('[data-rmph]');if(x){await rmPending(x.dataset.rmph);if(S.pending)renderSheet();else close_('#sheet');return}
  if(e.target.closest('[data-addph]'))return addMore();
  if(e.target.closest('[data-catx]')){const o=[];HS.get().disciplines.forEach(dd=>{o.push({grp:dd.n});dd.items.forEach(i=>o.push(i))});const v=await pick('كل البنود',o,null,'بند غير موجود…');const c=v&&(v.add||v);if(c){P.cat=c;renderSheet()}return}
  const t=e.target.closest('[data-fl],[data-rm],[data-cat],[data-def],[data-sev],[data-rc]');if(!t)return;const d=t.dataset;
  if(d.fl!=null){const r=S.job.rooms.find(r=>r.f===d.fl);setLoc(d.fl,r?r.r:'عام');renderSheet()}
  else if(d.rm!=null){let r=d.rm;if(!r){const v=await pick('غرفة جديدة — '+P.floor,HS.spacesOf(P.floor).filter(x=>!/\(مرقمة\)/.test(x)&&!S.job.rooms.some(q=>q.f===P.floor&&q.r===x)),null,'اسم الغرفة…');r=v&&(v.add||v);if(!r)return;S.job.rooms.push({f:P.floor,r});saveJob()}setLoc(P.floor,r);renderSheet()}
  else if(d.cat!=null){P.cat=d.cat||null;buzz(8);renderSheet()}
  else if(d.rc!=null){const r=(S.rc||[])[+d.rc];if(!r)return;P.cat=r.c;if(!P.sev)P.sev=r.s||'';return saveObs(r.d)}
  else if(d.sev!=null){P.sev=P.sev===d.sev?'':d.sev;buzz(8);renderSheet()}
  else if(d.def!=null)return saveObs(d.def)}
function addMore(){close_('#sheet');close_('#list');strip();camStart();toast('صوّر ثم اضغط «تم»')}
function closeSheet(){close_('#sheet');if(S.pending&&S.pending.editId)cancelEdit()}
async function cancelEdit(){const P=S.pending;if(!P||!P.editId)return;S.pending=null;strip();for(const id of P.photos)if(P.orig.indexOf(id)<0)await delPhoto(id)}
async function delObs(){const P=S.pending;if(!P||!P.editId||!confirm(`حذف ${P.code} نهائياً؟`))return;S.pending=null;S.obs=S.obs.filter(x=>x.id!==P.editId);close_('#sheet');strip();refresh();
  await del('obs',P.editId);for(const id of new Set(P.orig.concat(P.photos)))await delPhoto(id);await touch();refresh();toast('تم الحذف')}
function learn(cat,t){const L=LIB[cat]||[];if(L.indexOf(t)<0&&!HS.obsOf(cat).some(x=>x.t===t)){L.push(t);LIB[cat]=L;LS.set('lib',LIB)}}
function autofill(o){const ov=RECS[o.defect],dn=HS.discOf(o.category),d=HS.disc(dn),e=HS.obsOf(o.category).find(x=>x.t===o.defect);o.recommendation=(ov&&ov.r)||HS.recOf(o.defect,o.category)||'';o.trade=(ov&&ov.t)||(d&&d.trade)||'';o.discipline=dn;o.action=(e&&e.a)||o.action||'';return o}
const autoSev=(cat,t)=>{const e=HS.obsOf(cat).find(x=>x.t===t);return e&&SEVL[e.s]?e.s:''};
const bump=(m,k,v)=>{m[k]=m[k]||{};m[k][v]=(m[k][v]||0)+1};
let saving=false;
const origFor=(ids,m)=>{const o={};Object.keys(m||{}).forEach(k=>{if(ids.indexOf(k)>=0)o[k]=m[k]});return o};
async function saveObs(defect){const P=S.pending;if(!P||!P.cat||saving)return;if(!P.editId&&!P.photos.length)return;
  if(!defect){defect=$('#sNote').value.trim();if(!defect)return toast('اختر عنواناً أو اكتبه');learn(P.cat,defect)}if(!P.sev)P.sev=autoSev(P.cat,defect);saving=true;
  try{let u;
    if(P.editId){const i=S.obs.findIndex(x=>x.id===P.editId),old=S.obs[i],o=Object.assign(plain(old),{floor:P.floor,room:P.room,category:P.cat,severity:P.sev||'',defect,note:$('#sDetail').value.trim(),photos:P.photos.slice(),orig:origFor(P.photos,Object.assign({},old.orig||{},P.anOrig||{}))});
      if(old.defect!==o.defect||old.category!==o.category)autofill(o);await put('obs',o);S.obs[i]=o;
      const keep=Object.values(o.orig||{}),removed=old.photos.concat(Object.values(old.orig||{})).filter(x=>o.photos.indexOf(x)<0&&keep.indexOf(x)<0),added=o.photos.filter(x=>old.photos.indexOf(x)<0);
      u={commit:async()=>{for(const id of removed)await delPhoto(id)},revert:async()=>{await put('obs',old);const k=S.obs.findIndex(x=>x.id===old.id);if(k>=0)S.obs[k]=old;for(const id of added)await delPhoto(id)}}}
    else{const seq=S.job.seq,o=autofill({id:uid(),jobId:S.job.id,code:nextCode(),floor:P.floor,room:P.room,category:P.cat,severity:P.sev||'',defect,note:$('#sDetail').value.trim(),readings:{},photos:P.photos.slice(),orig:origFor(P.photos,P.anOrig),taken_at:new Date().toISOString()});
      await put('obs',o);S.obs.push(o);S.job.seq++;await saveJob();
      u={revert:async()=>{await del('obs',o.id);S.obs=S.obs.filter(x=>x.id!==o.id);if(S.job.seq===seq+1){S.job.seq=seq;await saveJob()}
        if(S.pending&&S.pending.editId){for(const id of o.photos)await delPhoto(id)}else{S.pending=S.pending||{photos:[],cat:null};S.pending.photos=o.photos.concat(S.pending.photos)}}}}
    bump(RCNT,roomKind(P.room),P.cat);LS.set('rcnt',RCNT);bump(CNT,P.cat,defect);bump(CNT,roomKind(P.room)+'|'+P.cat,defect);LS.set('cnt',CNT);
    S.pending=null;await touch();close_('#sheet');refresh();okMark();showUndo(u);if(S.obs.length%10===0)storage()}finally{saving=false}}
/* undo (3 s) */
let UN=null;
function showUndo(u){finishUndo();UN=u;$('#undo').classList.add('on');u.t=setTimeout(finishUndo,3000)}
async function finishUndo(){const u=UN;if(!u)return;UN=null;clearTimeout(u.t);$('#undo').classList.remove('on');if(u.commit)await u.commit()}
async function doUndo(){const u=UN;if(!u)return;UN=null;clearTimeout(u.t);$('#undo').classList.remove('on');await u.revert();await touch();refresh();if(!$('#list').hidden)renderList();toast('تم التراجع')}

/* observation list */
function roomOrder(){const m=new Map();S.job.rooms.forEach((r,i)=>m.set(r.f+'\u0001'+r.r,i));const fs=floors();return o=>{const k=m.get(o.floor+'\u0001'+o.room);return [fs.indexOf(o.floor),k==null?999:k]}}
function sortedObs(){const k=roomOrder();return S.obs.slice().sort((a,b)=>{const x=k(a),y=k(b);return x[0]-y[0]||x[1]-y[1]||a.room.localeCompare(b.room)||byCode(a,b)})}
function syncInfo(){const j=S.job,el=$('#syncInfo');if(!el||!j)return;const last=Math.max(j.sentAt||0,j.zipAt||0);
  el.className='syncinfo '+(unsent()?'warn':'ok');el.innerHTML=!S.obs.length?'':unsent()?`${I('dot')}<span>${last?'فيه تعديلات بعد آخر إرسال ('+h(fmtT(last))+')':'ما انرسل للكمبيوتر بعد'} — اضغط «إرسال للكمبيوتر»</span>`:`${I('check')}<span>انرسل ${j.sentCode?'برمز <b class="code">'+h(HANDOFF.fmt(j.sentCode))+'</b> ':''}${h(fmtT(last))}</span>`}
function openList(){if(needJob())return;const q=$('#gSearch');if(q)q.value='';renderList();open_('#list')}
function renderList(){syncInfo();const q=(($('#gSearch')||{}).value||'').trim(),L=sortedObs().filter(o=>!q||[o.code,o.floor,o.room,o.category,o.defect,o.note,SEVL[o.severity]].join(' ').indexOf(q)>=0),n={};L.forEach(o=>{const k=o.floor+'\u0001'+o.room;n[k]=(n[k]||0)+1});let g='';$('#gInfo').textContent=S.obs.length+' · '+prog()[0]+'/'+prog()[1]+' غرفة';
  $('#gList').innerHTML=L.length?L.map(o=>{const k=o.floor+'\u0001'+o.room,hd=k!==g?`<div class="lgh">${h(o.floor)} › <b>${h(o.room)}</b><span>${n[k]}</span></div>`:'';g=k;
    return hd+`<div class="ocard" data-id="${o.id}"><div class="tw"><img src="${o.photos[0]?url(o.photos[0]):''}" alt="" data-view="${o.id}">${o.photos.length?`<span class="n">${o.photos.length}</span>`:''}</div><div class="cb"><div class="tt">${SEVL[o.severity]?`<i class="sevd ${o.severity}"></i>`:''}${h(o.defect||o.category)}</div><div class="mt"><b class="code">${o.code}</b> · ${h(o.category)}${o.note?' · '+h(o.note):''}</div></div><span class="chev">${I('chev')}</span></div>`}).join(''):`<div class="empty">${I('camera')}<b>${q?'لا نتائج للبحث':'لا توجد ملاحظات بعد'}</b><span>صوّر ثم اضغط «تم» واختر العنوان</span></div>`}
function listClick(e){const v=e.target.closest('[data-view]');if(v){const o=S.obs.find(x=>x.id===v.dataset.view);if(o&&o.photos.length)return viewer(o.photos,0)}const c=e.target.closest('.ocard');if(c)openEdit(c.dataset.id)}

/* viewer */
function viewer(ids,start,onDel){start=start||0;S.vw={ids,onDel,i:start};const T=$('#vTrack');T.innerHTML=ids.map(id=>`<img src="${url(id)}" data-pid="${id}" alt="">`).join('');$('#vDots').innerHTML=ids.length>1?ids.map(()=>'<i></i>').join(''):'';$('#vDel').hidden=!onDel;$('#vDraw').hidden=false;open_('#viewer');
  T.style.scrollBehavior='auto';T.scrollLeft=start*T.clientWidth;T.style.scrollBehavior='';vIdx(start);
  $$('#vTrack img').forEach(im=>fullUrl(im.dataset.pid).then(u=>{if(u)im.src=u}).catch(()=>{}))}
function origOf(pid){const P=S.pending;if(P&&P.anOrig&&P.anOrig[pid])return {P,o:P.anOrig[pid]};const o=S.obs.find(x=>x.orig&&x.orig[pid]);return o?{obs:o,o:o.orig[pid]}:null}
async function vOrig(){const v=S.vw;if(!v)return;const pid=v.ids[v.i],x=origOf(pid);if(!x||!confirm('ترجع الصورة الأصلية بدون التحديد؟'))return;
  if(x.P){const P=x.P,i=P.photos.indexOf(pid);P.photos[i]=x.o;delete P.anOrig[pid];if(!(P.editId&&P.orig.indexOf(pid)>=0))await delPhoto(pid);strip();if(!$('#sheet').hidden)renderSheet();viewer(P.photos,i,v.onDel)}
  else{const o=x.obs,k=o.photos.indexOf(pid);o.photos[k]=x.o;delete o.orig[pid];await put('obs',plain(o));await delPhoto(pid);touch();viewer(o.photos,k,v.onDel);if(!$('#list').hidden)renderList();refresh()}toast('رجعت الصورة الأصلية')}
function vIdx(i){const T=$('#vTrack'),n=S.vw.ids.length;if(i==null)i=Math.round(T.scrollLeft/(T.clientWidth||1));i=Math.max(0,Math.min(n-1,i));S.vw.i=i;const vo=$('#vOrig');if(vo)vo.hidden=!origOf(S.vw.ids[i]);$('#vCount').textContent=`${i+1}/${n}`;$$('#vDots i').forEach((d,k)=>d.classList.toggle('on',k===i))}
async function vDel(){const v=S.vw;if(!v||!v.onDel||!confirm('حذف هذه الصورة؟'))return;const ids=await v.onDel(v.i);if(!ids.length)return vClose();viewer(ids,Math.min(v.i,ids.length-1),v.onDel)}
const vClose=()=>{close_('#viewer');S.vw=null};
const viewPending=i=>viewer(S.pending.photos,i,async k=>{await rmPending(S.pending.photos[k]);if(S.pending&&!$('#sheet').hidden)renderSheet();if(!S.pending)close_('#sheet');return S.pending?S.pending.photos:[]});

/* annotate photo: pen / arrow / circle / box, colours, undo — works on unsaved photos and on saved notes */
let AN=null;const ACOL={r:'#FF2D2D',y:'#FFD400',w:'#FFFFFF',b:'#2D7CFF'};
async function annoOpen(pid){const v=S.vw;pid=typeof pid==='string'?pid:(v&&v.ids[v.i]);if(!pid)return;const b=recBlob(await get('photos',pid),'');if(!b)return toast('الصورة غير متاحة');
  const u=URL.createObjectURL(b),im=new Image();await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error('image decode'));im.src=u});
  const cv=$('#aCv');cv.width=im.naturalWidth;cv.height=im.naturalHeight;AN={pid,im,u,strokes:[],cur:null,tool:'oval',col:'r',lw:Math.max(5,Math.round(Math.max(cv.width,cv.height)/160))};annoUI();annoDraw();open_('#anno')}
function annoShape(x,s,lw){const c=ACOL[s.c]||ACOL.r,p=s.p,a=p[0],b=p[p.length-1];x.strokeStyle=x.fillStyle=c;x.lineWidth=lw;x.lineCap=x.lineJoin='round';x.beginPath();
  if(s.t==='pen'){x.moveTo(a[0],a[1]);p.forEach(q=>x.lineTo(q[0],q[1]));if(p.length===1)x.lineTo(a[0]+.1,a[1]);x.stroke()}
  else if(s.t==='box'){x.strokeRect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]))}
  else if(s.t==='oval'){x.ellipse((a[0]+b[0])/2,(a[1]+b[1])/2,Math.abs(b[0]-a[0])/2||1,Math.abs(b[1]-a[1])/2||1,0,0,Math.PI*2);x.stroke()}
  else if(s.t==='arrow'){const g=Math.atan2(b[1]-a[1],b[0]-a[0]),hl=lw*4.5;x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke();x.beginPath();x.moveTo(b[0],b[1]);x.lineTo(b[0]-hl*Math.cos(g-.4),b[1]-hl*Math.sin(g-.4));x.lineTo(b[0]-hl*Math.cos(g+.4),b[1]-hl*Math.sin(g+.4));x.closePath();x.fill()}}
function annoDraw(){const cv=$('#aCv'),x=cv.getContext('2d');x.drawImage(AN.im,0,0);x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=AN.lw/2;AN.strokes.concat(AN.cur?[AN.cur]:[]).forEach(s=>annoShape(x,s,AN.lw));x.shadowBlur=0}
function annoUI(){if(!AN)return;$$('#anno [data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===AN.tool));$$('#anno [data-col]').forEach(b=>b.classList.toggle('on',b.dataset.col===AN.col))}
function annoPt(e){const cv=$('#aCv'),r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]}
function annoClose(){if(AN)URL.revokeObjectURL(AN.u);AN=null;close_('#anno')}
async function annoSave(){if(!AN)return;if(!AN.strokes.length)return annoClose();annoDraw();const cv=$('#aCv'),p=await jpegs(cv,0,0,cv.width,cv.height),nid=await storePhoto(p),old=AN.pid,P=S.pending;annoClose();
  const i=P?P.photos.indexOf(old):-1;
  /* keep the original: the drawn copy replaces it in the note, the original stays on the phone (↺ الأصل in the viewer) */
  if(i>=0){P.photos[i]=nid;P.anOrig=P.anOrig||{};const src=P.anOrig[old];P.anOrig[nid]=src||old;if(src){delete P.anOrig[old];if(!(P.editId&&P.orig.indexOf(old)>=0))await delPhoto(old)}strip();if(!$('#sheet').hidden)renderSheet();if(S.vw)viewer(P.photos,i,S.vw.onDel);toast('تم حفظ التحديد على الصورة');return}
  const o=S.obs.find(x=>x.photos.indexOf(old)>=0);if(!o){await delPhoto(nid);return}
  const k=o.photos.indexOf(old);o.photos[k]=nid;o.orig=o.orig||{};const src=o.orig[old];o.orig[nid]=src||old;if(src)delete o.orig[old];await put('obs',plain(o));if(src)await delPhoto(old);touch();if(S.vw)viewer(o.photos,k,S.vw.onDel);if(!$('#list').hidden)renderList();refresh();toast('تم حفظ التحديد على الصورة')}
function annoBind(){const cv=$('#aCv');let raf=0;const rd=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(AN)annoDraw()})};
  cv.addEventListener('pointerdown',e=>{if(!AN)return;e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}AN.cur={t:AN.tool,c:AN.col,p:[annoPt(e)]};rd()});
  cv.addEventListener('pointermove',e=>{if(!AN||!AN.cur)return;const q=annoPt(e);if(AN.cur.t==='pen')AN.cur.p.push(q);else AN.cur.p[1]=q;rd()});
  const up=()=>{if(AN&&AN.cur){const s=AN.cur;if(s.t==='pen'||s.p.length>1)AN.strokes.push(s);AN.cur=null;rd()}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  $('#anno').addEventListener('click',e=>{if(!AN)return;const t=e.target.closest('[data-tool]'),c=e.target.closest('[data-col]');if(t)AN.tool=t.dataset.tool;if(c)AN.col=c.dataset.col;if(t||c)annoUI()})}


/* export (him-1, V30) / import (him-1 + V10) */
/* export copy of a photo: stamp (date · level › space · code) + compress — the original on the phone stays untouched */
async function exportPhoto(d,o,k){const big=(d.byteLength||d.size||0)>450*1024;if(SET.stamp===false&&!big)return d;
  const b=d instanceof Blob?d:new Blob([d],{type:'image/jpeg'}),u=URL.createObjectURL(b),im=new Image();
  try{await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error('decode'));im.src=u});
    const W=im.naturalWidth,H=im.naturalHeight,kk=Math.min(1,1600/Math.max(W,H)),cv=document.createElement('canvas');cv.width=Math.round(W*kk);cv.height=Math.round(H*kk);const x=cv.getContext('2d');x.drawImage(im,0,0,cv.width,cv.height);
    if(SET.stamp!==false){const fs=Math.max(14,Math.round(cv.width/48)),pad=Math.round(fs*.55),t=[(o.taken_at||'').slice(0,10),o.floor+' › '+o.room,o.code+(o.photos.length>1?' ('+k+')':'')].filter(Boolean).join('  ·  ');
      x.font=`600 ${fs}px "Segoe UI",Tahoma,Arial,sans-serif`;x.direction='rtl';x.textBaseline='middle';const tw=Math.min(cv.width-2*pad,x.measureText(t).width+2*pad),bh=fs+2*pad;
      x.fillStyle='rgba(0,0,0,.55)';x.fillRect(cv.width-tw-pad,cv.height-bh-pad,tw,bh);x.fillStyle='#fff';x.textAlign='right';x.fillText(t,cv.width-2*pad,cv.height-pad-bh/2,cv.width-4*pad)}
    const out=await new Promise(res=>cv.toBlob(res,'image/jpeg',.78));cv.width=cv.height=1;return out||d}
  catch(e){return d}finally{URL.revokeObjectURL(u)}}
async function buildZip(){await loadZip();const j=S.job,z=new JSZip(),items=[];
  for(const o of sortedObs()){const ph=o.photos.length?o.photos:[null];for(let i=0;i<ph.length;i++){const pid=ph[i],file=pid?`photos/${o.code}_${i+1}.jpg`:'';if(pid){const r=await get('photos',pid);const d=r&&(r.buf||r.blob);if(d)z.file(file,await exportPhoto(d,o,i+1),{createFolders:false,binary:true})}
    items.push({file,drive_url:'',floor:o.floor,location:o.room,sort_tag:o.category,field_note:[o.defect,o.note].filter(Boolean).join(' '),code:o.code,severity:o.severity||'',defect:o.defect||'',recommendation:o.recommendation||'',trade:o.trade||'',readings:o.readings||{},taken_at:o.taken_at,group_id:o.id,
      item:o.category||'',discipline:o.discipline||HS.discOf(o.category)||'',action:o.action||''})}}
  z.file('field-data.json',JSON.stringify({schema:'him-1',app:'HIM '+VER,job_no:j.no||'',client:j.client,property:j.property,rooms_done:j.rooms.filter(r=>isDone(r.f,r.r)).map(r=>({floor:r.f,room:r.r,notes:S.obs.filter(o=>o.floor===r.f&&o.room===r.r).length,checked_ok:chkOk(r.f,r.r)})),inspector:j.inspector||SET.name,exported_at:new Date().toISOString(),drive_folder:'',items},null,2));
  const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
  z.file('report.csv','\ufeff'+[['الرمز','الدور','الغرفة','التخصص','البند','الملاحظة','الخطورة','نوع الإجراء','التوصية','الجهة','عدد الصور','الوقت'].map(q).join(',')].concat(sortedObs().map(o=>[o.code,o.floor,o.room,o.discipline||HS.discOf(o.category),o.category,[o.defect,o.note].filter(Boolean).join(' '),SEVL[o.severity]||'',o.action||'',o.recommendation||'',o.trade||'',o.photos.length,fmtT(o.taken_at)].map(q).join(','))).join('\r\n'));return z.generateAsync({type:'blob',compression:'STORE',mimeType:'application/zip'})}
async function shareFile(blob,name){let f=null;try{f=new File([blob],name,{type:blob.type})}catch(e){}if(f&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:name});return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
async function exportZip(){if(!S.obs.length)return toast('لا توجد ملاحظات');if(!(await preflight()))return;toast('جارٍ تجهيز ZIP…');const b=await buildZip();await shareFile(b,zipName());S.job.zipAt=Date.now();await saveJob();refresh();syncInfo()}
const zipName=()=>`${S.job.no?S.job.no+'_':'HIM_'}${(S.job.client.name||'job').replace(/[\\/:*?"<>|\s]+/g,'_')}_${S.job.date}.zip`;
/* handoff to desktop */
let sending=false;
function handUI(html){$('#hBody').innerHTML=html;open_('#hand')}
async function sendDesk(){if(!S.obs.length)return toast('لا توجد ملاحظات');if(sending)return;if(!(await preflight()))return;
  if(!navigator.onLine){handUI(`<div class="hmsg warn">${I('wifi')}<b>ما فيه اتصال</b><span>صدّر ZIP واحفظه بدرايف، أو أرسل لما يرجع النت. بياناتك محفوظة على الجوال.</span></div><button class="btn pri big" id="hZip">${I('zip')}تنزيل ZIP</button>`);return}
  sending=true;handUI(`<div class="hmsg">${I('send')}<b>جارٍ تجهيز الفحص…</b><span id="hTxt">${S.obs.length} ملاحظة</span></div><div class="hbar"><i id="hBar"></i></div>`);
  try{const blob=await buildZip();$('#hTxt').textContent=`رفع ${mb(blob.size)}…`;
    const r=await HANDOFF.send(blob,{name:zipName(),meta:{job_no:S.job.no||'',client:S.job.client.name||'',items:S.obs.length,app:'HIM '+VER},onProgress:f=>{const b=$('#hBar');if(b)b.style.width=Math.round(f*100)+'%';const t=$('#hTxt');if(t)t.textContent=`رفع ${Math.round(f*100)}% من ${mb(blob.size)}`}});
    S.job.sentAt=Date.now();S.job.sentCode=r.code;await saveJob();refresh();syncInfo();
    const desk=(window.HI_CFG&&HI_CFG.desk)||'',link=desk?desk.replace(/\/?$/,'/')+'?h='+r.code:'';
    handUI(`<div class="hmsg ok">${I('check')}<b>جاهز على الكمبيوتر</b><span>افتح أداة المكتب واضغط «استلام من الجوال» واكتب الرمز:</span></div><div class="hcode code" id="hCode">${h(HANDOFF.fmt(r.code))}</div><div class="row2"><button class="btn" id="hCopy">${I('copy')}نسخ الرمز</button>${link?`<button class="btn pri" id="hShare" data-link="${h(link)}">${I('send')}مشاركة الرابط</button>`:''}</div><p class="hnote">الرمز يشتغل مرة وحدة وينحذف من السيرفر بعد الاستلام أو بعد 48 ساعة. الفحص يبقى محفوظ على جوالك.</p>`)}
  catch(e){report('handoff',e);handUI(`<div class="hmsg warn">${I('wifi')}<b>ما ضبط الإرسال</b><span>${h(e.message||e)} — بياناتك محفوظة على الجوال. جرّب مرة ثانية أو نزّل ZIP.</span></div><div class="row2"><button class="btn pri" id="hRetry">إعادة المحاولة</button><button class="btn" id="hZip">${I('zip')}تنزيل ZIP</button></div>`)}
  finally{sending=false}}
async function handClick(e){const b=e.target.closest('button');if(!b)return;if(b.id==='hRetry')return sendDesk();if(b.id==='hZip'){close_('#hand');return exportZip()}
  if(b.id==='hCopy'){const c=$('#hCode').textContent;try{await navigator.clipboard.writeText(c);toast('تم نسخ الرمز')}catch(_){toast(c)}return}
  if(b.id==='hShare'){const l=b.dataset.link;try{if(navigator.share){await navigator.share({title:'فحص '+(S.job.client.name||''),text:'افتح على الكمبيوتر:',url:l});return}}catch(err){if(err.name==='AbortError')return}try{await navigator.clipboard.writeText(l);toast('تم نسخ الرابط')}catch(_){toast(l)}}}
async function importFile(f){toast('جارٍ الاستيراد…');let data,zip=null;try{await loadZip()}catch(e){return report('import',e)}
  try{if(/\.json$/i.test(f.name)||/json/.test(f.type))data=JSON.parse(await f.text());else{zip=await JSZip.loadAsync(f);const jf=zip.file(/(^|\/)field-data\.json$/i)[0]||zip.file(/\.json$/i)[0];if(!jf)throw 0;data=JSON.parse(await jf.async('string'))}}catch(e){return toast('ملف غير صالح')}
  if(data&&!Array.isArray(data)&&data.disciplines&&!data.items)return schemaImport(new File([JSON.stringify(data)],'hschema.json'));
  const items=Array.isArray(data)?data:(data.items||data.observations||data.data||[]),him=data.schema==='him-1';
  const pr=Object.assign({type:'فيلا'},data.property||{}),j={id:uid(),created:Date.now(),client:Object.assign({name:'مستورد',phone:''},data.client||{}),property:pr,no:data.job_no||'',date:(data.exported_at||'').slice(0,10)||today(),inspector:data.inspector||SET.name,rooms:[],seq:1};
  S.job=j;const G=new Map();let n=0;
  for(const it of items){const floor=it.floor||'الأرضي',room=it.location||it.room||'عام',key=it.group_id||it.code||('i'+n++);
    if(!j.rooms.some(r=>r.f===floor&&r.r===room))j.rooms.push({f:floor,r:room});
    let o=G.get(key);if(!o){const defect=it.defect||'',fn=it.field_note!=null?it.field_note:(it.note||'');o={id:uid(),jobId:j.id,code:it.code||'',floor,room,category:it.sort_tag||it.tag||'عام',severity:SEVOK.indexOf(it.severity)>=0?it.severity:'',defect,note:defect&&fn.indexOf(defect)===0?fn.slice(defect.length).trim():fn,readings:it.readings||{},photos:[],taken_at:it.taken_at||new Date().toISOString()};
      if(it.recommendation||it.trade){o.recommendation=it.recommendation||'';o.trade=it.trade||'';o.discipline=it.discipline||HS.discOf(o.category);o.action=it.action||''}else autofill(o);G.set(key,o)}
    const fname=it.file||it.filename||it.photo||it.image;if(zip&&fname){const base=fname.split('/').pop(),zf=zip.file(fname)||zip.file(new RegExp('(^|/)'+base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$'))[0];
      if(zf){try{o.photos.push(await storePhoto(await blobPhoto(new Blob([await zf.async('arraybuffer')],{type:'image/jpeg'}))))}catch(e){}}}}
  let mx=0;const obs=[...G.values()];obs.forEach(o=>{const m=/(\d+)$/.exec(o.code);if(m)mx=Math.max(mx,+m[1])});obs.forEach(o=>{if(!o.code)o.code='DEF-'+String(++mx).padStart(2,'0')});j.seq=mx+1;
  if(!j.rooms.length)j.rooms=genRooms(pr.type,2,3,3);await put('jobs',j);for(const o of obs)await put('obs',o);
  await openJob(j.id);close_('#jobp');toast(`تم استيراد ${obs.length} ملاحظة${him?'':' (V10)'}`);openList()}

/* settings */
function renderSettings(){const f=$('#setForm');f.elements.name.value=SET.name||'';f.elements.sound.checked=!!SET.sound;f.elements.stamp.checked=SET.stamp!==false;schemaInfo()}
function saveSettings(e){e.preventDefault();const f=e.target;SET.name=f.elements.name.value.trim();SET.sound=f.elements.sound.checked;SET.stamp=f.elements.stamp.checked;LS.set('set',SET);toast('تم الحفظ')}
/* lists (HSCHEMA) — same JSON as the desk «الإعدادات المتقدمة» */
function schemaInfo(){const C=HS.get(),el=$('#schInfo');if(el)el.textContent=`${C.levels.length} مستويات · ${C.disciplines.length} تخصصات · ${HS.allItems().length} بند`+(localStorage.getItem('hschema')?' · معدّلة':' · الافتراضية')}
async function schemaImport(f){let o;try{o=HS.parseReply(await f.text())}catch(e){return toast(e.message,3500)}const E=HS.validate(o);if(E.length)return alert('الملف فيه أخطاء:\n'+E.slice(0,8).join('\n'));
  const nw=Object.assign(JSON.parse(JSON.stringify(HS.DEF)),o),D=HS.diff(HS.get(),nw);if(!D.length)return toast('نفس الإعدادات الحالية');
  if(!confirm('التغييرات:\n'+D.slice(0,15).join('\n')+(D.length>15?'\n…':'')+'\n\nاعتماد؟ (تنحفظ نسخة من الحالية تلقائياً)'))return;const E2=HS.set(o);if(E2.length)return alert(E2.join('\n'));schemaInfo();refresh();toast('✓ تم تحديث القوائم')}
function schemaExport(){const b=new Blob([JSON.stringify(HS.get(),null,1)],{type:'application/json'});shareFile(b,'hschema.json')}

/* wiring */
function bind(){const on=(s,ev,fn,ctx)=>{const el=$(s);if(el)el.addEventListener(ev,guard(ctx||(s+' '+ev),fn))};
  $$('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('.sheet').hidden=true));
  on('#bJob','click',()=>openJobPanel(false));on('#bTheme','click',()=>{theme(SET.theme==='dark'?'light':'dark');LS.set('set',SET)});
  on('#bImport','click',()=>$('#fImport').click());on('#fImport','change',e=>{const f=e.target.files[0];e.target.value='';if(f)importFile(f)});
  on('#jobList','click',jobsClick,'jobs');on('#typeChips','click',e=>{const b=e.target.closest('[data-type]');if(b){setupType=b.dataset.type;typeChips()}});
  on('#setupForm','submit',submitSetup);on('#dirChips','click',e=>{const b=e.target.closest('[data-dir]');if(b){setupDir=b.dataset.dir;dirChips(true)}});on('#roomList','click',roomsClick);on('#roomList','keydown',e=>{if(e.key==='Enter'&&e.target.dataset.in!=null){e.preventDefault();e.target.nextElementSibling.click()}});
  on('#chLoc','click',locPick);on('#cNext','click',nextRoom);on('#shutter','click',shoot,'capture');on('#bDone','click',openSheet);on('#bList','click',openList,'list');
  on('#camRetry','click',e=>{e.stopPropagation();camStart()});on('#camNative','click',e=>{e.stopPropagation();if(needJob())return;S.target='cap';$('#fCam').click()});
  on('#strip','click',e=>{const an=e.target.closest('[data-anno]');if(an)return annoOpen(an.dataset.anno);const vi=e.target.closest('[data-vi]');if(vi)return viewPending(+vi.dataset.vi);const b=e.target.closest('[data-rmph]');if(b)rmPending(b.dataset.rmph);else if(e.target.closest('#stClr')&&confirm('تجاهل الصور غير المحفوظة؟'))discard()});
  on('#cTorch','click',torch);on('#c1x','click',()=>setZoom(1));
  on('#cPick','click',()=>{if(needJob())return;S.target='cap';$('#fPick').click()});
  const onFiles=async e=>{const fs=[].slice.call(e.target.files);e.target.value='';let ok=0;for(const f of fs){try{await addShot(await blobPhoto(f));ok++}catch(err){toast('تعذر قراءة الصورة')}}if(ok>1)toast(`أضيفت ${ok} صور`)};
  on('#fCam','change',onFiles);on('#fPick','change',onFiles);
  let pz=null,pinched=false;const vw=$('#vwrap'),dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  vw.addEventListener('touchstart',e=>{if(e.touches.length===2){pz={d:dist(e.touches),z:S.zoom};pinched=true}else if(e.touches.length===1&&!pz)pinched=false},{passive:true});
  vw.addEventListener('touchmove',e=>{if(pz&&e.touches.length===2)setZoom(pz.z*dist(e.touches)/pz.d)},{passive:true});vw.addEventListener('touchend',e=>{if(!e.touches.length)pz=null});
  vw.addEventListener('click',guard('capture(tap)',e=>{if(pinched||e.target.closest('.vtools,.nocam button,#okMark'))return;return shoot()}));
  on('#sheet','click',e=>{if(e.target.id==='sheet')closeSheet();else return sheetClick(e)},'sheet');on('#sBack','click',closeSheet);on('#sDel','click',delObs,'delete');on('#bUndo','click',doUndo,'undo');on('#sSave','click',()=>saveObs(''),'save');
  on('#sNote','keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveObs('')}});
  on('#gList','click',listClick);on('#gSearch','input',renderList,'search');
  on('#vClose','click',vClose);on('#vDraw','click',annoOpen,'anno');on('#aUndo','click',()=>{if(AN){AN.strokes.pop();annoDraw()}});on('#aCancel','click',annoClose);on('#aSave','click',annoSave,'anno-save');annoBind();on('#vDel','click',vDel);let vt;on('#vTrack','scroll',()=>{cancelAnimationFrame(vt);vt=requestAnimationFrame(()=>S.vw&&vIdx())});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.vw)vClose()});
  on('#rZip','click',exportZip,'export');on('#schImp','click',()=>$('#fSchema').click());on('#fSchema','change',e=>{const f=e.target.files[0];e.target.value='';if(f)return schemaImport(f)},'schema-import');on('#schExp','click',schemaExport,'schema-export');on('#schReset','click',()=>{if(!confirm('ترجع القوائم الافتراضية؟ (تنحفظ نسخة من الحالية)'))return;HS.reset();schemaInfo();refresh();toast('رجعت القوائم الافتراضية')});
  on('#cChk','click',chkOpen,'checklist');on('#vOrig','click',vOrig,'orig');on('#rSend','click',sendDesk,'handoff');on('#hBody','click',handClick,'handoff-ui');on('#hClose','click',()=>close_('#hand'));
  on('#setForm','submit',saveSettings);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)camStop();else if(S.job)camStart()});
}
async function init(){theme(SET.theme);$$('i[data-i]').forEach(e=>e.outerHTML=I(e.dataset.i));bind();
  try{DB=await idb()}catch(e){report('db-open (التصفح الخاص؟)',e);return}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  const last=LS.get('lastJob',null);if(!(last&&await openJob(last))){const jobs=await all('jobs');if(jobs.length)await openJob(jobs.sort((a,b)=>b.created-a.created)[0].id);else{refresh();openJobPanel(true)}}
  if(S.job)camStart();
  if('serviceWorker' in navigator&&location.protocol!=='file:'){const had=!!navigator.serviceWorker.controller;let reloaded=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!reloaded&&!S.pending){reloaded=true;location.reload()}});
    navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update&&r.update()).catch(()=>{})}}
window.HIM={S,buildZip,openJob,importFile,viewer,loadZip,sendDesk,unsent,VER};
init().catch(e=>report('init',e));
