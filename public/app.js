'use strict';
const VER='4.1.0';
const report=(ctx,e)=>{if(e&&e.quiet)return;if(window.__report)window.__report(ctx,e);else console.error(ctx,e)};
const guard=(ctx,fn)=>function(){try{const r=fn.apply(this,arguments);if(r&&typeof r.then==='function')r.catch(e=>report(ctx,e));return r}catch(e){report(ctx,e)}};
let zp;const loadZip=()=>window.JSZip?Promise.resolve():zp||(zp=new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/jszip.min.js?v=3.10.1';s.onload=res;s.onerror=()=>{zp=null;rej(new Error('تعذر تحميل JSZip'))};document.head.appendChild(s)}));
const $=s=>document.querySelector(s),$$=s=>Array.prototype.slice.call(document.querySelectorAll(s));
const h=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const LS={get:(k,d)=>{try{const v=localStorage.getItem('him.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem('him.'+k,JSON.stringify(v))}catch(e){toast('تعذر الحفظ — الذاكرة ممتلئة')}}};
const SET=Object.assign({name:'',officeName:'',sceNo:'',phone:'',officeLogo:'',officeStamp:'',sound:true,theme:'light',stamp:true},LS.get('set',{}));delete SET.dUrl;delete SET.dKey;delete SET.dAuto;
let DEV_ID=LS.get('devId','');if(!DEV_ID){DEV_ID=Math.random().toString(36).slice(2,5).toUpperCase().replace(/[^A-Z0-9]/g,'X').padEnd(3,'X');LS.set('devId',DEV_ID)}
let LIB=LS.get('lib',{}),CNT=LS.get('cnt',{}),RCNT=LS.get('rcnt',{}),RECS=LS.get('recs',{}),DESCS=LS.get('descs',{});
const S={job:null,obs:[],th:new Map(),urls:new Map(),cur:{floor:'',room:''},pending:null,stream:null,track:null,caps:{},zoom:1,dz:true,torch:false,vw:null,target:'cap',soundTarget:null,sevFilter:'',discFilter:'',listView:'obs',readOpen:false,engOpen:false};
const HT=window.HTEMPLATES;
let DB;
let SEV=[],SEVL={};const sevInit=()=>{SEV=HS.get().severity.map(s=>[s.k,s.l]);SEVL=Object.fromEntries(SEV)};sevInit();HS.onChange(sevInit);
IC.pen='<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>';
IC.mic='<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>';
IC.doc='<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8M16 17H8M10 9H8"/>';
IC.rotate='<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>';
IC.table='<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>';
IC.upload='<path d="M12 15V3M7 8l5-5 5 5M5 21h14"/>';

const readRules=()=>HS.get().readRules||[];
const evalRead=rd=>HS.evalRead(rd);
const rk=(f,r)=>f+'\u0001'+r;
const isNaRoom=(f,r)=>!!(S.job&&(S.job.naRooms||[]).indexOf(rk(f,r))>=0);
const isDone=(f,r)=>!!(S.job&&((S.job.done||[]).indexOf(rk(f,r))>=0||isNaRoom(f,r)||S.obs.some(o=>o.floor===f&&o.room===r)));
const markDone=(f,r)=>{const j=S.job;if(!j)return;j.done=j.done||[];const k=rk(f,r);if(j.done.indexOf(k)<0)j.done.push(k);if(j.naRooms)j.naRooms=j.naRooms.filter(x=>x!==k)};
const toggleNaRoom=(f,r)=>{const j=S.job;if(!j)return false;j.naRooms=j.naRooms||[];const k=rk(f,r),i=j.naRooms.indexOf(k);if(i>=0){j.naRooms.splice(i,1);return false}j.naRooms.push(k);if(j.done)j.done=j.done.filter(x=>x!==k);return true};
const prog=()=>{const R=S.job?S.job.rooms:[];return [R.filter(r=>isDone(r.f,r.r)).length,R.length]};
const chkOk=(f,r)=>((S.job&&S.job.chk)||{})[rk(f,r)]||[];
const chkNa=(f,r)=>((S.job&&S.job.na)||{})[rk(f,r)]||[];
const chkState=(f,r,it)=>S.obs.some(o=>o.floor===f&&o.room===r&&o.category===it)?'obs':chkOk(f,r).indexOf(it)>=0?'ok':chkNa(f,r).indexOf(it)>=0?'na':'';
const chkCount=(f,r)=>{const L=roomCats(r);return [L.filter(it=>chkState(f,r,it)).length,L.length]};
const naRoomsList=()=>{if(!S.job)return[];return (S.job.rooms||[]).filter(r=>isNaRoom(r.f,r.r)).map(r=>`${r.f} › ${r.r}`)};
const naItemsList=()=>{if(!S.job||!S.job.na)return[];const out=[];Object.keys(S.job.na).forEach(k=>{const [f,r]=k.split('\u0001');(S.job.na[k]||[]).forEach(it=>out.push(`${f} › ${r}: ${it}`))});return out};
const fmtRead=rd=>rd&&rd.value!=null&&String(rd.value).trim()?`${rd.label||'قراءة'}: ${rd.value}${rd.unit?' '+rd.unit:''}`:'';
const isCustomObs=(cat,defect)=>!HS.obsOf(cat).some(x=>x.t===defect)||HS.allItems().indexOf(cat)<0;
const descOfObs=o=>o.description||DESCS[o.defect]||HS.descOf(o.defect)||'';
const savePending=()=>{const P=S.pending;if(S.job&&P&&!P.editId&&P.photos&&P.photos.length){LS.set('pending',{jobId:S.job.id,photos:P.photos.slice(),anOrig:P.anOrig||{},floor:P.floor||S.cur.floor,room:P.room||S.cur.room,cat:P.cat||null,note:P.note||''})}else{LS.set('pending',null)}};
let WL=null;const wake=async()=>{try{if(navigator.wakeLock&&!WL&&!document.hidden){WL=await navigator.wakeLock.request('screen');WL.addEventListener('release',()=>{WL=null})}}catch(e){}};

/* In-app dialogs */
function showDlg({title='',msg='',mode='confirm',val='',okText='موافق',cancelText='إلغاء',danger=false,placeholder=''}){
  return new Promise(res=>{
    const D=$('#dlg'),ti=$('#dlgTitle'),ms=$('#dlgMsg'),inp=$('#dlgIn'),ok=$('#dlgOk'),cn=$('#dlgCancel');
    ti.textContent=title;ms.textContent=msg;ms.hidden=!msg;
    inp.hidden=mode!=='prompt';inp.value=val||'';inp.placeholder=placeholder||'';
    ok.textContent=okText;ok.className='btn '+(danger?'danger':'pri');
    cn.textContent=cancelText;cn.hidden=mode==='alert';
    const cleanup=v=>{D.hidden=true;ok.onclick=null;cn.onclick=null;D.onclick=null;inp.onkeydown=null;document.removeEventListener('keydown',onKey);res(v)};
    const onKey=e=>{if(e.key==='Escape')cleanup(mode==='prompt'?null:false)};
    ok.onclick=()=>cleanup(mode==='prompt'?inp.value:true);
    cn.onclick=()=>cleanup(mode==='prompt'?null:false);
    D.onclick=e=>{if(e.target===D)cleanup(mode==='prompt'?null:false)};
    inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ok.click()}};
    document.addEventListener('keydown',onKey);
    D.hidden=false;
    if(mode==='prompt')setTimeout(()=>{inp.focus();inp.select()},30);
    else setTimeout(()=>ok.focus(),30);
  });
}
const uiConfirm=(msg,title='تأكيد',opts={})=>showDlg(Object.assign({title,msg,mode:'confirm'},opts));
const uiAlert=(msg,title='تنبيه')=>showDlg({title,msg,mode:'alert',okText:'حسناً'});
const uiPrompt=(title,val='',placeholder='')=>showDlg({title,mode:'prompt',val,placeholder,okText:'حفظ'});

/* IndexedDB */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('him',2);r.onupgradeneeded=e=>{const d=r.result;if(e.oldVersion<1){d.createObjectStore('jobs',{keyPath:'id'});d.createObjectStore('obs',{keyPath:'id'}).createIndex('job','jobId');d.createObjectStore('photos',{keyPath:'id'}).createIndex('job','jobId')}if(!d.objectStoreNames.contains('thumbs'))d.createObjectStore('thumbs',{keyPath:'id'}).createIndex('job','jobId')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>toast('أغلق النسخ الأخرى من التطبيق')});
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

function toast(m,ms=2200){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),ms)}
let AC;function beep(f=880,d=.08){if(!SET.sound)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended'&&AC.resume)AC.resume().catch(()=>{});const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.value=.12;o.connect(g);g.connect(AC.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.stop(AC.currentTime+d)}catch(e){}}
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};
function flash(){const f=$('#flash');f.classList.add('on');requestAnimationFrame(()=>requestAnimationFrame(()=>f.classList.remove('on')));beep(1200,.05);buzz(20)}
function okMark(){const m=$('#okMark');m.classList.add('on');setTimeout(()=>m.classList.remove('on'),450);beep(660,.06);setTimeout(()=>beep(990,.08),70);buzz(15)}
const today=()=>new Date().toISOString().slice(0,10);
const fmtT=d=>{try{return new Date(d).toLocaleString('ar-SA-u-ca-gregory-nu-latn',{dateStyle:'short',timeStyle:'short'})}catch(e){return d}};
const mb=b=>(b/1048576).toFixed(b>1e9?0:1)+' MB';
const theme=t=>{SET.theme=t;document.documentElement.dataset.theme=t};
const open_=id=>{$(id).hidden=false};const close_=id=>{$(id).hidden=true};

async function storage(){const el=$('#storage');if(!navigator.storage||!navigator.storage.estimate)return;try{const e=await navigator.storage.estimate(),p=e.quota?e.usage/e.quota:0;let pers=null;try{pers=navigator.storage.persisted?await navigator.storage.persisted():null}catch(_){}el.textContent=`التخزين: ${mb(e.usage||0)} من ${mb(e.quota||0)} (${(p*100).toFixed(1)}%)`+(pers===true?' · محمي من الحذف التلقائي ✓':pers===false?' · أرسل الفحص واحذف القديم عند الامتلاء':'');el.classList.toggle('warn',p>.8);if(p>.8)toast('⚠ التخزين تجاوز 80% — صدّر ZIP واحذف الفحوصات القديمة',3500)}catch(e){}}

/* Voice Dictation (Web Speech API, graceful fallback) */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let activeRec=null,activeBtn=null;
function stopSpeech(){if(activeRec){try{activeRec.stop()}catch(_){}}activeRec=null;if(activeBtn)activeBtn.classList.remove('live');activeBtn=null}
function toggleSpeech(btn,inp){
  if(!SR)return;
  if(activeBtn===btn){stopSpeech();return}
  stopSpeech();
  const r=new SR();r.lang='ar-SA';r.interimResults=false;r.maxAlternatives=1;
  activeRec=r;activeBtn=btn;btn.classList.add('live');toast('تحدث الآن…',1500);
  r.onresult=e=>{const txt=e.results&&e.results[0]&&e.results[0][0]?e.results[0][0].transcript.trim():'';if(txt){inp.value=(inp.value?inp.value.trim()+' ':'')+txt;inp.dispatchEvent(new Event('input'))}};
  r.onerror=()=>{stopSpeech();toast('تعذر سماع الصوت — حاول مرة أخرى')};
  r.onend=()=>stopSpeech();
  try{r.start()}catch(e){stopSpeech()}
}

/* Jobs */
async function openJob(id){await finishUndo();const j=await get('jobs',id);if(!j)return false;S.job=j;LS.set('lastJob',id);S.obs=(await byJob('obs',id)).sort(byCode);S.urls.forEach(u=>URL.revokeObjectURL(u));S.urls.clear();S.pending=null;
  S.th=new Map((await byJob('thumbs',id)).map(t=>[t.id,recBlob(t,'t')]));
  const savedPend=LS.get('pending',null);
  const keepPend=(savedPend&&savedPend.jobId===id&&Array.isArray(savedPend.photos)&&savedPend.photos.length)?savedPend:null;
  const pendIds=keepPend?keepPend.photos.concat(Object.values(keepPend.anOrig||{})):[];
  const used=new Set([].concat(...S.obs.map(o=>o.photos.concat(Object.values(o.orig||{}))),pendIds));
  for(const pid of used)if(!S.th.has(pid)){const r=await get('photos',pid);if(r)S.th.set(pid,recBlob(r,'t')||recBlob(r,''))}
  for(const pid of await keysByJob('photos',id))if(!used.has(pid))await delPhoto(pid);
  if(keepPend){
    const validPhotos=keepPend.photos.filter(pid=>S.th.has(pid));
    if(validPhotos.length){
      S.pending={photos:validPhotos,anOrig:keepPend.anOrig||{},floor:keepPend.floor||'',room:keepPend.room||'',cat:keepPend.cat||null,note:keepPend.note||''};
      toast(`تمت استعادة ${validPhotos.length} صورة غير محفوظة`,2600);
    }else LS.set('pending',null);
  }
  S.cur=Object.assign({floor:(j.rooms[0]||{}).f||'الأرضي',room:(j.rooms[0]||{}).r||'عام'},j.cur||{});refresh();return true}
const saveJob=()=>S.job&&put('jobs',plain(S.job));
const touch=()=>{if(S.job){S.job.changedAt=Date.now();return saveJob()}};
const unsent=()=>!!(S.job&&S.obs.length&&(S.job.changedAt||S.job.created||0)>Math.max(S.job.sentAt||0,S.job.zipAt||0));
function url(pid){if(!S.urls.has(pid)){const b=S.th.get(pid);if(!b)return'';S.urls.set(pid,URL.createObjectURL(b))}return S.urls.get(pid)}
async function fullUrl(pid){const k=pid+'f';if(!S.urls.has(k)){const b=recBlob(await get('photos',pid),'');if(!b)return url(pid);S.urls.set(k,URL.createObjectURL(b))}return S.urls.get(k)}

let setupType='فيلا',setupPkg=LS.get('lastPkg','ayen_basic'),setupCover='',newMode=false;
const jobNo=n=>'INSP-'+new Date().getFullYear()+'-'+DEV_ID+'-'+String(n).padStart(3,'0');
const pkgChips=()=>{const el=$('#pkgChips');if(!el||!HT)return;const L=HT.list();if(!L.some(t=>t.id===setupPkg)&&L[0])setupPkg=L[0].id;el.innerHTML=L.map(t=>`<button type="button" class="chip ${t.id===setupPkg?'on':''}" data-pkg="${h(t.id)}">${h(t.name)}</button>`).join('')};
function renderCoverPreview(){
  const img=$('#coverPrev'),clr=$('#coverClr');if(!img||!clr)return;
  if(setupCover){img.src=setupCover;img.hidden=false;clr.hidden=false}else{img.removeAttribute('src');img.hidden=true;clr.hidden=true}
}
function fillSetup(){const f=$('#setupForm'),j=newMode?null:S.job;f.reset();const v=j?Object.assign({},j.client,j.property,{jobNoIn:j.no||''}):{};setupType=j?j.property.type:'فيلا';setupPkg=j?(j.serviceType||'bait_alomoum'):LS.get('lastPkg','ayen_basic');setupCover=j&&j.property&&j.property.coverPhoto?j.property.coverPhoto:'';
  Object.keys(v).forEach(k=>{if(f.elements[k])f.elements[k].value=v[k]==null?'':v[k]});pkgChips();typeChips();renderCoverPreview();setupDir='ground';dirChips(!j);$('#jobNo').textContent=j?(j.no||'—'):jobNo(LS.get('jobNo',0)+1);
  $('#setupBtn').innerHTML=j?I('check')+'حفظ التعديلات':I('camera')+'ابدأ الفحص الآن';$('#jobSum').textContent=j?'بيانات الفحص الحالي':'فحص جديد';
  $('#jobMetaSub').textContent=j?(j.no||j.property.type)+' · '+(j.client.name||'بدون اسم'):'إعداد الفحص';
  $('#dRooms').hidden=!j}
let setupDir='ground';
const dirChips=on=>{$('#dirWrap').hidden=!on;$('#dirChips').innerHTML=[['ground','من الأرضي للأعلى'],['top','من الأعلى للأرضي']].map(x=>`<button type="button" class="chip ${x[0]===setupDir?'on':''}" data-dir="${h(x[0])}">${h(x[1])}</button>`).join('')};
const typeChips=()=>{$('#typeChips').innerHTML=TYPES.map(t=>`<button type="button" class="chip ${t===setupType?'on':''}" data-type="${h(t)}">${h(t)}</button>`).join('')};
function setupVals(){const f=$('#setupForm'),v=k=>f.elements[k]?f.elements[k].value.trim():'',p=(!newMode&&S.job)||{client:{},property:{}};
  const jno=v('jobNoIn');
  return {serviceType:setupPkg,no:jno||p.no||'',client:{name:v('name'),phone:v('phone')},property:{type:setupType,unitNo:v('unitNo'),building:v('building'),street:v('street'),city:v('city'),district:v('district'),age:v('age'),area:v('area'),floors:v('floors'),beds:v('beds'),baths:v('baths'),coverPhoto:setupCover||''},date:p.date||today()}}
function gen(p){const d=TDEF[p.type],n=(x,y)=>x===''||x==null?y:+x;return genRooms(p.type,n(p.floors,d[0]),n(p.beds,d[1]),n(p.baths,d[2]))}
async function submitSetup(e){e.preventDefault();const V=setupVals();LS.set('lastPkg',V.serviceType);
  if(!newMode&&S.job){const no=V.no||S.job.no;Object.assign(S.job,V,{no});await saveJob();refresh();toast('تم حفظ البيانات');close_('#jobp');return}
  const n=LS.get('jobNo',0)+1;LS.set('jobNo',n);const j=Object.assign({id:uid(),created:Date.now(),no:V.no||jobNo(n)},V,{rooms:setupDir==='top'?flipR(gen(V.property)):gen(V.property),seq:1});await put('jobs',j);newMode=false;await openJob(j.id);close_('#jobp');toast('بدأ الفحص — '+(j.client.name||j.property.type));camStart()}
async function openJobPanel(fresh){newMode=fresh||!S.job;fillSetup();$('#dJob').open=true;renderRooms();await renderJobs();renderSettings();renderLibUpdateBanner();await renderUnsentAlert();open_('#jobp')}
async function renderUnsentAlert(showToast){
  const el=$('#unsentAlert');
  const jobs=await all('jobs'),obs=await all('obs'),cnt={};
  obs.forEach(o=>cnt[o.jobId]=(cnt[o.jobId]||0)+1);
  const now=Date.now(),day=24*3600e3;
  const stale=jobs.filter(j=>(cnt[j.id]||0)>0&&(j.changedAt||j.created||0)>Math.max(j.sentAt||0,j.zipAt||0)&&(now-(j.changedAt||j.created||0))>day);
  if(el){
    if(stale.length){
      el.hidden=false;
      el.innerHTML=`${I('dot')}<span>لديك ${stale.length} فحص لم يُرسل أو يُنسخ احتياطياً منذ أكثر من 24 ساعة — يُنصح بالإرسال أو أخذ نسخة احتياطية الآن.</span>`;
    }else el.hidden=true;
  }
  if(showToast&&stale.length)toast(`⚠ لديك ${stale.length} فحص غير مُرسل منذ أكثر من 24 ساعة`,4200);
}
async function renderJobs(){const jobs=(await all('jobs')).sort((a,b)=>b.created-a.created),obs=await all('obs'),cnt={};obs.forEach(o=>cnt[o.jobId]=(cnt[o.jobId]||0)+1);
  $('#jobList').innerHTML=jobs.length?jobs.map(j=>`<div class="job ${S.job&&j.id===S.job.id?'cur':''}"><button class="jb" data-open="${h(j.id)}"><b>${h(j.client.name||'بدون اسم')}${S.job&&j.id===S.job.id?' (الحالي)':''}</b><small>${h(j.no||'')} · ${h(j.property.type)} · ${h(j.date)} · ${cnt[j.id]||0} ملاحظة</small></button><button class="ib" data-del="${h(j.id)}" aria-label="حذف">${I('trash')}</button></div>`).join(''):`<div class="empty">${I('folder')}<b>لا توجد فحوصات بعد</b></div>`;$('#jobList').insertAdjacentHTML('afterbegin',`<button class="btn pri" id="bNew">${I('plus')}فحص جديد</button>`);storage()}
async function jobsClick(e){if(e.target.closest('#bNew')){newMode=true;fillSetup();$('#dJob').open=true;$('#jobp .sbody').scrollTop=0;return}const b=e.target.closest('[data-open],[data-del]');if(!b)return;const d=b.dataset;
  if(d.del){if(!(await uiConfirm('سيتم حذف هذا الفحص وجميع صوره وملاحظاته نهائياً من الجهاز.','حذف الفحص؟',{okText:'حذف نهائي',danger:true})))return;for(const o of await byJob('obs',d.del))await del('obs',o.id);for(const k of await keysByJob('photos',d.del))await delPhoto(k);for(const k of await keysByJob('thumbs',d.del))await del('thumbs',k);await del('jobs',d.del);const sp=LS.get('pending',null);if(sp&&sp.jobId===d.del)LS.set('pending',null);if(S.job&&S.job.id===d.del){S.job=null;S.obs=[];S.pending=null;refresh();openJobPanel(true);return}renderJobs();renderUnsentAlert();return}
  await openJob(d.open);close_('#jobp');toast(S.job.client.name||'تم فتح الفحص')}

function floors(){if(!S.job)return[];const fs=[];S.job.rooms.forEach(r=>fs.includes(r.f)||fs.push(r.f));S.obs.forEach(o=>fs.includes(o.floor)||fs.push(o.floor));return fs}
function renderRooms(){if(!S.job){$('#roomList').innerHTML='';return}const R=S.job.rooms;$('#roomList').innerHTML=floors().map(f=>`<div class="fl"><div class="flh"><b>${h(f)}</b><button class="ib" data-delfl="${h(f)}" aria-label="حذف الدور">${I('trash')}</button></div>${R.map((r,i)=>r.f===f?`<div class="rm"><span data-ren="${i}">${h(r.r)}</span><button class="ib" data-up="${i}" aria-label="أعلى">${I('up')}</button><button class="ib" data-delrm="${i}" aria-label="حذف">${I('x')}</button></div>`:'').join('')}<div class="addr"><input placeholder="إضافة غرفة…" data-in="${h(f)}"><button class="btn" data-addrm="${h(f)}" aria-label="إضافة">${I('plus')}</button></div></div>`).join('')+`<button class="btn sm ghost" id="flipFl">⇅ عكس ترتيب الأدوار</button><div class="addr"><input placeholder="إضافة دور…" id="newFl"><button class="btn" id="addFl">${I('plus')}دور</button></div>`}
async function roomsClick(e){const t=e.target.closest('[data-ren],[data-up],[data-delrm],[data-addrm],[data-delfl],#addFl,#flipFl');if(!t)return;const R=S.job.rooms,d=t.dataset;
  if(d.ren){const n=await uiPrompt('تعديل اسم الغرفة',R[d.ren].r);if(n&&n.trim())R[d.ren].r=n.trim();else return}
  else if(d.up){const i=+d.up;let k=i-1;while(k>=0&&R[k].f!==R[i].f)k--;if(k>=0){const x=R[k];R[k]=R[i];R[i]=x}}
  else if(d.delrm)R.splice(+d.delrm,1);
  else if(d.addrm){const n=t.previousElementSibling.value.trim();if(!n)return;let last=-1;R.forEach((r,i)=>{if(r.f===d.addrm)last=i});R.splice(last<0?R.length:last+1,0,{f:d.addrm,r:n})}
  else if(d.delfl){if(!(await uiConfirm(`حذف "${d.delfl}" وكل غرفه من القائمة؟`,'حذف الدور؟',{okText:'حذف',danger:true})))return;S.job.rooms=R.filter(r=>r.f!==d.delfl)}
  else if(t.id==='addFl'){const n=$('#newFl').value.trim();if(n)R.push({f:n,r:'عام'})}
  else if(t.id==='flipFl'){S.job.rooms=flipR(R);toast('انعكس ترتيب الأدوار')}
  saveJob();renderRooms();refresh()}

/* Popup */
function pick(title,opts,cur,addLabel){return new Promise(res=>{$('#pTitle').textContent=title;$('#pList').innerHTML=opts.map(o=>typeof o==='object'&&o.grp?`<div class="grp">${h(o.grp)}</div>`:`<button data-v="${h(o.v!=null?o.v:o)}" class="${(o.v!=null?o.v:o)===cur?'on':''}">${h(o.l||o)}</button>`).join('');
  $('#pExtra').innerHTML=addLabel?`<div class="addr"><input id="pIn" placeholder="${h(addLabel)}"><button class="btn pri" id="pAdd" aria-label="إضافة">${I('check')}</button></div>`:'';
  const P=$('#pop'),done=v=>{P.hidden=true;P.onclick=null;res(v)};P.hidden=false;
  P.onclick=e=>{if(e.target===P||e.target.closest('#pClose'))return done(null);const b=e.target.closest('[data-v]');if(b)return done(b.dataset.v);if(e.target.closest('#pAdd')){const v=$('#pIn').value.trim();if(v)done({add:v})}};
  const pi=$('#pIn');if(pi)pi.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#pAdd').click()}}})}

/* Camera Screen */
function refresh(){const j=S.job;if(j)j.cur=S.cur;const inRoom=S.obs.filter(o=>o.floor===S.cur.floor&&o.room===S.cur.room).length,pg=j?prog():[0,0];
  $('#locTxt').innerHTML=j?`${h(S.cur.floor)} › <b>${h(S.cur.room)}</b><em>${inRoom} ملاحظة · ${pg[0]}/${pg[1]}</em>`:'ابدأ فحصاً جديداً';
  $('#galN').textContent=S.obs.length||'';
  const pb=$('#pBar');if(pb)pb.style.width=(pg[1]?pg[0]*100/pg[1]:0)+'%';
  const ck=$('#chkN');if(ck){const c=j?chkCount(S.cur.floor,S.cur.room):[0,0];ck.textContent=c[1]?c[0]+'/'+c[1]:''}
  const pkgB=$('#pkgBtn'),pkgT=$('#pkgTxt'),pkgM=$('#pkgMiss'),scBtn=$('#bSoundCam');
  if(pkgB&&HT){
    pkgB.hidden=!j;
    if(j){
      const tid=j.serviceType||'bait_alomoum',tpl=HT.get(tid);
      if(pkgT)pkgT.textContent=tpl?tpl.name:tid;
      const req=HT.isPhotoRequired(tid),miss=req?HT.missingPhotoItems(j,S.obs).length:0;
      if(pkgM){pkgM.hidden=!req||!miss;pkgM.textContent=miss?`📷 ${miss}`:''}
      if(scBtn)scBtn.hidden=!req;
    }else if(scBtn)scBtn.hidden=true;
  }
  $('#bList').classList.toggle('unsent',unsent());
  strip()}

function strip(){const P=S.pending,n=P?P.photos.length:0,ed=!!(P&&P.editId),st=$('#strip'),bd=$('#bDone');
  st.hidden=!n&&!ed;
  bd.classList.toggle('has-photos',n>0||ed);
  $('#doneN').textContent=n||'';
  $('#doneLbl').textContent=n||ed?'تم':'تدوين';
  if(n||ed)st.innerHTML=(ed?`<span class="code">${h(P.code)}</span>`:'')+P.photos.map((id,i)=>`<div class="th"><img src="${h(url(id))}" data-vi="${i}" alt="صورة ${i+1}"><button class="x" data-rmph="${h(id)}" aria-label="إزالة">${I('x')}</button><button class="pn" data-anno="${h(id)}" aria-label="تحديد على الصورة">${I('pen')}</button></div>`).join('')+`<button class="clr" id="stClr" aria-label="تجاهل الكل">${I('trash')}</button>`}

function camMsg(e){const n=e&&e.name;$('#noCamT').textContent=n==='NotAllowedError'?'تم رفض إذن الكاميرا':n==='NotFoundError'?'لا توجد كاميرا مباشرة':'الكاميرا المباشرة غير متاحة';
  $('#noCamS').textContent=n==='NotAllowedError'?'اسمح بالكاميرا من إعدادات المتصفح، أو التقط بكاميرا الجهاز / الألبوم':!window.isSecureContext?'يلزم فتح الموقع عبر HTTPS لتشغيل البث المباشر — يمكنك استخدام كاميرا الجهاز أو الألبوم':'يمكنك التقاط الصور بكاميرا الجهاز، الاستيراد من الألبوم، أو تدوين الملاحظات مباشرة';$('#noCam').hidden=false}
let camBusy=false;
async function camStart(){if(S.stream||camBusy)return;if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){camMsg();return}camBusy=true;
  try{let s;try{s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}},audio:false})}catch(e){if(e.name==='NotAllowedError')throw e;s=await navigator.mediaDevices.getUserMedia({video:true,audio:false})}
    S.stream=s;const v=$('#vid');v.muted=true;v.setAttribute('playsinline','');v.setAttribute('muted','');v.srcObject=s;try{await v.play()}catch(e){}
    S.track=s.getVideoTracks()[0];S.caps=(S.track.getCapabilities&&S.track.getCapabilities())||{};
    $('#cTorch').hidden=!S.caps.torch;S.dz=!S.caps.zoom;const z=$('#cZoom');if(S.caps.zoom){z.min=S.caps.zoom.min||1;z.max=Math.min(S.caps.zoom.max||5,10);z.step=S.caps.zoom.step||.1}else{z.min=1;z.max=5;z.step=.1}setZoom(1);$('#noCam').hidden=true;wake();
    S.track.onended=()=>{S.stream=null;S.track=null}}
  catch(e){S.stream=null;camMsg(e)}finally{camBusy=false}}
function camStop(){if(S.stream)S.stream.getTracks().forEach(t=>t.stop());S.stream=null;S.track=null;S.torch=false;$('#cTorch').classList.remove('on')}
async function setZoom(z){z=Math.max(+$('#cZoom').min,Math.min(+$('#cZoom').max,+z));S.zoom=z;$('#cZoom').value=z;const zr=Math.round(z*10)/10;$('#c1x').textContent=zr+'x';
  $$('#zPill .zb').forEach(b=>b.classList.toggle('on',Math.abs(+b.dataset.z-zr)<0.05));
  $('#c1x').hidden=Math.abs(zr-1)<0.05||Math.abs(zr-2)<0.05;
  const v=$('#vid');
  if(!S.dz&&S.track){try{await S.track.applyConstraints({advanced:[{zoom:z}]});v.style.transform='';return}catch(e){S.dz=true}}v.style.transform=z>1?`scale(${z})`:''}
async function torch(){if(!S.track)return;S.torch=!S.torch;try{await S.track.applyConstraints({advanced:[{torch:S.torch}]})}catch(e){S.torch=false}$('#cTorch').classList.toggle('on',S.torch)}
const CV=document.createElement('canvas');
function draw(src,sx,sy,sw,sh,max,q){const k=Math.min(1,max/Math.max(sw,sh));CV.width=Math.max(1,Math.round(sw*k));CV.height=Math.max(1,Math.round(sh*k));const x=CV.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,sx,sy,sw,sh,0,0,CV.width,CV.height);
  return new Promise((res,rej)=>{const fb=()=>{try{const d=atob(CV.toDataURL('image/jpeg',q).split(',')[1]),a=new Uint8Array(d.length);for(let i=0;i<d.length;i++)a[i]=d.charCodeAt(i);res(new Blob([a],{type:'image/jpeg'}))}catch(e){rej(e)}};if(CV.toBlob)CV.toBlob(b=>b?res(b):fb(),'image/jpeg',q);else fb()})}
async function jpegs(src,sx,sy,sw,sh){const blob=await draw(src,sx,sy,sw,sh,1600,.8),thumb=await draw(src,sx,sy,sw,sh,480,.7);CV.width=CV.height=1;return {blob,thumb}}
async function grab(){const v=$('#vid'),w=v.videoWidth,hh=v.videoHeight;if(!w)return null;const z=S.dz?S.zoom:1,sw=w/z,sh=hh/z;return jpegs(v,(w-sw)/2,(hh-sh)/2,sw,sh)}
async function blobPhoto(b){const u=URL.createObjectURL(b),im=new Image();try{await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error('image decode'));im.src=u});return await jpegs(im,0,0,im.naturalWidth,im.naturalHeight)}finally{URL.revokeObjectURL(u)}}
const needJob=()=>{if(S.job)return false;openJobPanel(true);toast('اختر نوع العقار واضغط ابدأ الفحص');return true};
let shooting=false;
async function shoot(){if(needJob())return;if(!S.stream||!$('#vid').videoWidth){S.target='cap';$('#fCam').click();return}if(shooting)return;shooting=true;flash();try{const p=await grab();if(p)await addShot(p)}finally{shooting=false}}
const isQuota=e=>e&&(e.name==='QuotaExceededError'||/quota|space/i.test(e.message||''));
async function storePhoto(p){const id=uid(),jobId=S.job.id;try{await put('photos',{id,jobId,buf:await toBuf(p.blob)});await put('thumbs',{id,jobId,tbuf:await toBuf(p.thumb)})}catch(e){await del('photos',id).catch(()=>{});if(isQuota(e)){toast('⚠ ذاكرة الجهاز ممتلئة — أرسل الفحص للكمبيوتر واحذف الفحوصات القديمة',5000);throw Object.assign(new Error('storage full'),{quiet:true})}throw e}S.th.set(id,p.thumb);return id}
async function addShot(p){
  const id=await storePhoto(p);
  if(S.soundTarget&&S.job){
    const tid=S.soundTarget;S.soundTarget=null;
    S.job.soundPhotos=S.job.soundPhotos||{};
    S.job.soundPhotos[tid]=S.job.soundPhotos[tid]||[];
    S.job.soundPhotos[tid].push(id);
    if(S.job.naTemplateItems&&S.job.naTemplateItems[tid])delete S.job.naTemplateItems[tid];
    await touch();refresh();okMark();
    const it=HT&&HT.flatItemsOf(S.job.serviceType||'bait_alomoum').find(x=>x.id===tid);
    toast(`✓ سليم + صورة: ${(it&&it.name)||tid}`);
    if(!$('#tplSheet').hidden)renderTplSheet();
    return;
  }
  if(!S.pending)S.pending={photos:[],cat:null,note:''};
  S.pending.photos.push(id);savePending();strip();
}
async function discard(){if(!S.pending)return;if(S.pending.editId)return cancelEdit();for(const id of S.pending.photos)await delPhoto(id);S.pending=null;savePending();strip()}
async function rmPending(id){const P=S.pending;P.photos=P.photos.filter(x=>x!==id);if(!(P.editId&&P.orig.indexOf(id)>=0))await delPhoto(id);if(!P.photos.length&&!P.editId)S.pending=null;savePending();strip()}
const nextCode=()=>'DEF-'+String(S.job.seq).padStart(2,'0');

/* Walking flow */
const flipR=R=>{const fs=[];R.forEach(r=>fs.includes(r.f)||fs.push(r.f));const isEx=f=>f==='الخارج'||f===SITE(),ex=fs.filter(isEx),rest=fs.filter(f=>!isEx(f)).reverse();return [].concat(...rest.concat(ex).map(f=>R.filter(r=>r.f===f)))};
const lastRec=()=>{let b=null;S.obs.forEach(o=>{if(!b||(o.taken_at||'')>(b.taken_at||''))b=o});return b};
function insRoom(f,name){const R=S.job.rooms;let i=R.findIndex(r=>r.f===S.cur.floor&&r.r===S.cur.room);if(i<0||R[i].f!==f){i=-1;R.forEach((r,k)=>{if(r.f===f)i=k})}R.splice(i+1,0,{f,r:name});S.cur.floor=f;S.cur.room=name}
function insFloor(name){const R=S.job.rooms;let i=-1;R.forEach((r,k)=>{if(r.f===S.cur.floor)i=k});R.splice(i<0?R.length:i+1,0,{f:name,r:'عام'});S.cur.floor=name;S.cur.room='عام'}
const recents=room=>{const seen=new Set(),out=[],ok=roomCats(room||S.cur.room);S.obs.slice().sort((a,b)=>(b.taken_at||'').localeCompare(a.taken_at||'')).forEach(o=>{const k=o.category+'|'+o.defect;if(!o.defect||seen.has(k)||out.length>=4||ok.indexOf(o.category)<0)return;seen.add(k);out.push({c:o.category,d:o.defect,s:o.severity||''})});
  const kc=CNT||{},kk=roomKind(room||S.cur.room);cats(room||S.cur.room).some(c=>{if(out.length>=6)return true;const L=defs(c),t=L[0];if(!t||seen.has(c+'|'+t))return false;const r=kc[kk+'|'+c]||{};if(out.length>=4&&!Object.keys(r).length)return false;seen.add(c+'|'+t);out.push({c,d:t,s:autoSev(c,t),q:1});return false});return out};

async function preflight(){const P=S.pending;if(P&&!P.editId&&P.photos.length){toast('فيه صور غير محفوظة — اضغط «تم» لاختيار البند والملاحظة',3500);return false}
  const R=S.job.rooms.filter(r=>!isDone(r.f,r.r));if(!R.length||(S.pf&&S.pf.n===S.obs.length&&Date.now()-S.pf.t<12e4))return true;
  const ok=await uiConfirm(`باقي ${R.length} غرفة لم تُفحص:\n`+R.slice(0,6).map(r=>'• '+r.f+' › '+r.r).join('\n')+(R.length>6?'\n…':'')+'\n\nهل تريد الإرسال على أي حال؟','تأكيد الإرسال',{okText:'إرسال الآن',cancelText:'مراجعة الغرف'});if(ok)S.pf={n:S.obs.length,t:Date.now()};return ok}

function nextRoom(){if(needJob())return;const R=S.job.rooms;if(!R.length)return;markDone(S.cur.floor,S.cur.room);const i=R.findIndex(r=>r.f===S.cur.floor&&r.r===S.cur.room);let n=null,allDone=false;
  for(let k=1;k<=R.length;k++){const c=R[(i+k+R.length)%R.length];if(!isDone(c.f,c.r)){n=c;break}}if(!n){allDone=true;n=R[(i+1+R.length)%R.length]}
  S.cur.floor=n.f;S.cur.room=n.r;refresh();saveJob();toast(allDone?'✓ اكتملت جميع الغرف — '+n.r:`${n.f} › ${n.r}`,allDone?2600:1800);buzz(10)}

/* Fast Location Switcher Sheet */
function renderLocSheet(){
  const lr=lastRec();
  let qHtml='';
  if(lr&&(lr.floor!==S.cur.floor||lr.room!==S.cur.room)){
    qHtml+=`<button type="button" class="loc-row loc-sug" data-loc-last="1"><span>↩ العودة لآخر غرفة سجلت فيها</span><span class="loc-meta">${h(lr.floor)} › ${h(lr.room)}</span></button>`;
  }
  $('#locQuick').innerHTML=qHtml;

  let html='';
  floors().forEach(f=>{
    const rs=S.job.rooms.filter(r=>r.f===f);
    if(rs.length){
      html+=`<div class="loc-grp">${h(f)}</div>`;
      rs.forEach(r=>{
        const on=f===S.cur.floor&&r.r===S.cur.room;
        const c=S.obs.filter(o=>o.floor===f&&o.room===r.r).length;
        const na=isNaRoom(f,r.r);
        const dn=isDone(f,r.r);
        const meta=[c?c+' ملاحظة':'',na?'غير متاح':dn?'✓ تم':''].filter(Boolean).join(' · ');
        html+=`<button type="button" class="loc-row ${on?'on':''}" data-loc-f="${h(f)}" data-loc-r="${h(r.r)}"><span>${h(r.r)}</span><span class="loc-meta">${h(meta||'لم يُفحص')}</span></button>`;
      });
    }
  });
  const sug=HS.spacesOf(S.cur.floor).filter(x=>!/\(مرقمة\)/.test(x)&&!S.job.rooms.some(r=>r.f===S.cur.floor&&r.r===x));
  if(sug.length){
    html+=`<div class="loc-grp">إضافة سريعة في ${h(S.cur.floor)}</div>`;
    sug.forEach(x=>{html+=`<button type="button" class="loc-row loc-sug" data-loc-add="${h(x)}"><span>＋ ${h(x)}</span><span class="loc-meta">إضافة والانتقال</span></button>`});
  }
  html+=`<button type="button" class="btn sm ghost" data-loc-newfl="1" style="margin-top:8px">${I('plus')}إضافة دور جديد</button>`;
  $('#locBody').innerHTML=html;
  $('#locNewIn').placeholder=`غرفة جديدة في ${S.cur.floor}…`;
  $('#locNewIn').value='';
}
function locPick(){if(needJob())return;renderLocSheet();open_('#locSheet')}
async function locSheetClick(e){
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='locClose')return close_('#locSheet');
  if(b.id==='locNewAdd'){
    const nm=$('#locNewIn').value.trim();if(!nm)return;
    insRoom(S.cur.floor,nm);refresh();saveJob();close_('#locSheet');toast(`${S.cur.floor} › ${nm}`);return;
  }
  const d=b.dataset;
  if(d.locLast){const lr=lastRec();if(lr){S.cur.floor=lr.floor;S.cur.room=lr.room}}
  else if(d.locAdd){insRoom(S.cur.floor,d.locAdd)}
  else if(d.locF!=null){S.cur.floor=d.locF;S.cur.room=d.locR}
  else if(d.locNewfl){
    const fs=floors(),n=await pick('دور جديد',HS.get().levels.filter(l=>fs.indexOf(l)<0),null,'اسم دور آخر…');
    const nm=n&&(n.add||n);if(!nm)return;
    insFloor(nm);
    const s1=HS.spacesOf(nm).filter(x=>!/\(مرقمة\)/.test(x));
    if(s1.length){S.job.rooms=S.job.rooms.filter(r=>!(r.f===nm&&r.r==='عام'));let i=S.job.rooms.length;S.job.rooms.forEach((r,k)=>{if(r.f===S.cur.floor)i=k+1});S.job.rooms.splice(i,0,...s1.map(r=>({f:nm,r})));S.cur.room=s1[0]}
  }else return;
  refresh();saveJob();close_('#locSheet');
}

/* Single-tap Room Checklist Sheet (cycles: unchecked -> ok -> N/A -> unchecked) */
function renderChk(){
  if(!S.job)return;
  const f=S.cur.floor,r=S.cur.room,L=roomCats(r),c=chkCount(f,r);
  $('#chkTitle').textContent=`قائمة التحقق — ${r}`;
  $('#chkSub').textContent=`${f} · مكتمل ${c[0]} من ${c[1]} بند`;
  $('#chkProgBar').style.width=(c[1]?Math.round(c[0]*100/c[1]):0)+'%';
  $('#chkList').innerHTML=L.map(it=>{
    const st=chkState(f,r,it);
    const obsN=st==='obs'?S.obs.filter(o=>o.floor===f&&o.room===r&&o.category===it).length:0;
    const lbl=st==='obs'?`${obsN} ملاحظة`:st==='ok'?'سليم ✓':st==='na'?'غير متاح / غير مشغّل':'لم يُفحص';
    const cls=st==='ok'?'is-ok':st==='obs'?'is-obs':st==='na'?'is-na':'';
    return `<button type="button" class="chk-row ${cls}" data-chkit="${h(it)}"><span>${h(it)}</span><span class="chk-state">${lbl}</span></button>`;
  }).join('');
  $('#chkAllOk').disabled=c[0]>=c[1];
}
function chkOpen(){if(needJob())return;renderChk();open_('#chkSheet')}
async function chkSheetClick(e){
  const b=e.target.closest('button');if(!b)return;
  const f=S.cur.floor,r=S.cur.room;
  if(b.id==='chkClose')return close_('#chkSheet');
  if(b.id==='chkNextRm'){close_('#chkSheet');return nextRoom()}
  if(b.id==='chkAllOk'){
    const j=S.job;j.chk=j.chk||{};const k=rk(f,r),A=j.chk[k]=j.chk[k]||[];
    roomCats(r).forEach(it=>{if(chkState(f,r,it)==='')A.push(it)});
    markDone(f,r);await touch();refresh();renderChk();toast('✓ تم تعليم جميع البنود المتبقية سليم');return;
  }
  const it=b.dataset.chkit;if(!it)return;
  const curSt=chkState(f,r,it);
  if(curSt==='obs')return toast('هذا البند مرصودة عليه ملاحظة في الغرفة');
  const j=S.job;j.chk=j.chk||{};j.na=j.na||{};
  const k=rk(f,r),A=j.chk[k]=j.chk[k]||[],N=j.na[k]=j.na[k]||[];
  if(curSt===''){A.push(it)}
  else if(curSt==='ok'){const i=A.indexOf(it);if(i>=0)A.splice(i,1);if(N.indexOf(it)<0)N.push(it)}
  else if(curSt==='na'){const i=N.indexOf(it);if(i>=0)N.splice(i,1)}
  const c=chkCount(f,r);if(c[1]&&c[0]===c[1]&&!isDone(f,r))markDone(f,r);
  await touch();refresh();renderChk();buzz(8);
}

/* Capture Sheet */
const kindOf=()=>roomKind(S.pending?S.pending.room:S.cur.room);
function cats(room){const k=RCNT[roomKind(room)]||{},base=roomCats(room);return base.slice().sort((x,y)=>(k[y]||0)-(k[x]||0)||base.indexOf(x)-base.indexOf(y))}
const obsT=cat=>{const b=HS.obsOf(cat).map(x=>x.t),x=(LIB[cat]||[]).filter(t=>b.indexOf(t)<0);return b.concat(x)};
function defs(cat){const base=obsT(cat),c=CNT[cat]||{},r=CNT[kindOf()+'|'+cat]||{};return base.slice().sort((x,y)=>(r[y]||0)-(r[x]||0)||(c[y]||0)-(c[x]||0)||base.indexOf(x)-base.indexOf(y))}

function updateReadHint(){
  const ev=evalRead({label:$('#sReadLbl').value,value:$('#sReadVal').value,unit:$('#sReadUnit').value});
  const el=$('#sReadHint');if(!el)return;
  if(!ev){el.textContent='';el.className='read-hint';return}
  el.textContent=ev.text+(ev.source?' ('+ev.source+')':'');el.className='read-hint'+(ev.cls?' '+ev.cls:'');
}

function openDone(){
  if(needJob())return;
  if(!S.pending)S.pending={photos:[],cat:null,note:'',readings:null};
  openSheet();
}
function openSheet(){
  const P=S.pending;if(!P)return;
  if(!P.editId){P.floor=S.cur.floor;P.room=S.cur.room}
  S.discFilter='';
  $('#sNote').value='';$('#sDetail').value=P.note||'';$('#sCatSearch').value='';
  const rd=P.readings||{};
  $('#sReadLbl').value=rd.label||'';$('#sReadVal').value=rd.value||'';$('#sReadUnit').value=rd.unit||'';
  S.readOpen=!!(rd&&rd.value);
  $('#sDesc').value=P.desc||'';delete $('#sDesc').dataset.dirty;
  $('#sRec').value=P.rec||'';delete $('#sRec').dataset.dirty;
  S.engOpen=!!(P.editId&&(P.desc||P.rec||P.act));
  updateReadHint();
  close_('#list');open_('#sheet');renderSheet();
}
function openEdit(id){
  const o=S.obs.find(x=>x.id===id);if(!o)return;
  if(S.pending&&!S.pending.editId&&S.pending.photos.length)return toast('احفظ الصور الحالية أولاً');
  if(S.pending&&S.pending.editId)cancelEdit();
  S.pending={editId:o.id,code:o.code,orig:o.photos.slice(),anOrig:Object.assign({},o.orig||{}),photos:o.photos.slice(),cat:o.category,defect:o.defect,sev:o.severity||'',note:o.note||'',act:o.action||'',desc:o.description||DESCS[o.defect]||HS.descOf(o.defect)||'',rec:o.recommendation||(RECS[o.defect]&&RECS[o.defect].r)||HS.recOf(o.defect,o.category)||'',readings:o.readings&&o.readings.value?Object.assign({},o.readings):null,floor:o.floor,room:o.room};
  openSheet();
}

function renderSheet(){const P=S.pending,ed=!!P.editId,ch=(a,on,v)=>`<button class="chip ${on?'on':''}" data-${a}="${h(v)}">${h(v)}</button>`;
  $('#sCode').textContent=ed?P.code:nextCode();
  $('#sLocLabel').textContent=`${P.floor} › ${P.room}`;
  $('#sDel').hidden=!ed;
  $('#sThumbs').innerHTML=P.photos.map((id,i)=>`<div class="th"><img src="${h(url(id))}" data-vi="${i}" alt="صورة ${i+1}"><button class="x" data-rmph="${h(id)}" aria-label="إزالة">${I('x')}</button><button class="pn" data-anno="${h(id)}" aria-label="تحديد على الصورة">${I('pen')}</button></div>`).join('')+`<button class="addph" data-addph="1">${I('plus')}<span>صورة</span></button>`;
  const fl=floors();$('#sFloors').hidden=fl.length<2;$('#sFloors').innerHTML=fl.map(f=>ch('fl',f===P.floor,f)).join('');
  const rs=S.job.rooms.filter(r=>r.f===P.floor).map(r=>r.r);if(P.room&&rs.indexOf(P.room)<0)rs.unshift(P.room);
  $('#sRooms').innerHTML=rs.map(r=>ch('rm',r===P.room,r)).join('')+`<button class="chip add" data-rm="">+ غرفة</button>`;

  const lr=(!P.cat&&!ed)?lastRec():null;
  const rep=$('#sRepeat');
  if(lr&&lr.defect){
    rep.hidden=false;
    rep.innerHTML=`<button type="button" class="repeat-btn" data-repeat="1"><span>↻ تكرار آخر ملاحظة: ${h(lr.defect)}</span><small>${h(lr.category)}</small></button>`;
  }else rep.hidden=true;

  const rc=(!P.cat&&!ed)?recents(P.room):[];S.rc=rc;$('#sRecent').hidden=!rc.length;
  $('#sRecent').innerHTML=rc.length?'<span class="sevl">بضغطة</span>'+rc.map((r,i)=>`<button class="chip rc" data-rc="${i}">${h(r.d)}<small>${h(r.c)}</small></button>`).join(''):'';

  $('#sCatLbl').textContent=P.cat?'البند المحدد':'اختر البند';
  const catQ=($('#sCatSearch').value||'').trim();
  $('#sCatSearch').hidden=!!P.cat;
  $('#sCats').className=P.cat?'chips':'cgrid';
  const dt=$('#sDiscTabs'),qh=$('#sQuickHits');
  if(P.cat){
    if(dt)dt.hidden=true;
    if(qh){qh.hidden=true;qh.innerHTML=''}
    $('#sCats').innerHTML=`<button class="chip on back" data-cat="">${I('back')}${h(P.cat)}</button>`;
  }else{
    const baseList=cats(P.room);
    const roomDiscs=HS.discNames().filter(dn=>baseList.some(c=>HS.discOf(c)===dn));
    if(S.discFilter&&roomDiscs.indexOf(S.discFilter)<0)S.discFilter='';
    if(dt){
      dt.hidden=roomDiscs.length<2||!!catQ;
      dt.innerHTML=`<button type="button" class="chip${!S.discFilter?' on':''}" data-discf="">الكل (${baseList.length})</button>`+roomDiscs.map(dn=>`<button type="button" class="chip${S.discFilter===dn?' on':''}" data-discf="${h(dn)}">${h(dn)}</button>`).join('');
    }
    const list=baseList.filter(c=>(!S.discFilter||HS.discOf(c)===S.discFilter)&&(!catQ||HS.norm(c).indexOf(HS.norm(catQ))>=0));
    $('#sCats').innerHTML=list.map(c=>{
      const st=chkState(P.floor,P.room,c);
      const cls=st==='obs'?' has-obs':st==='ok'?' is-ok':'';
      const mk=st==='obs'?'<span class="cmk" aria-label="مرصود">●</span>':st==='ok'?'<span class="cmk" aria-label="سليم">✓</span>':st==='na'?'<span class="cmk" aria-label="غير متاح">—</span>':'';
      return `<button class="cbtn${cls}" data-cat="${h(c)}">${mk}${h(c)}</button>`;
    }).join('')+`<button class="cbtn more" data-catx="1">＋ كل البنود (36)</button>`;
    if(qh){
      const hits=catQ.length>=2&&HS.searchObs?HS.searchObs(catQ,P.room).slice(0,8):[];
      qh.hidden=!hits.length;
      qh.innerHTML=hits.map(x=>{
        const sTxt=x.s&&SEVL[x.s]?`<span class="qhit-badge ${h(x.s)}">${h(SEVL[x.s])}</span>`:'';
        return `<button type="button" class="qhit" data-qcat="${h(x.cat)}" data-qdef="${h(x.t)}" data-qsev="${h(x.s||'')}"><div><div class="qhit-t">${h(x.t)}</div><div class="qhit-m"><span>${h(x.cat)}</span>${x.c?`<span class="tbtn-code">${h(x.c)}</span>`:''}${x.sbc?`<span class="tbtn-sbc">${h(x.sbc)}</span>`:''}</div></div>${sTxt}</button>`;
      }).join('');
    }
  }

  $('#sDefs').hidden=$('#sNoteRow').hidden=!P.cat;
  $('#sEvalCard').hidden=!P.cat;
  const canQuickSave=!!(P.cat&&(ed||P.defect));
  $('#sSaveTop').hidden=!canQuickSave;
  $('#sSaveBar').hidden=!canQuickSave;
  if(canQuickSave)$('#sSaveEdit').innerHTML=I('check')+(ed?'حفظ التعديلات':'حفظ الملاحظة');
  $('#sReadBox').hidden=!P.cat||!S.readOpen;
  $('#sReadToggle').classList.toggle('on',S.readOpen);
  $('#sEngBox').hidden=!P.cat||!S.engOpen;
  $('#sEngToggle').classList.toggle('on',S.engOpen||!!($('#sDesc').value.trim()||$('#sRec').value.trim()||P.act));
  const rRules=readRules();
  $('#sReadPresets').innerHTML=rRules.map((p,i)=>`<button type="button" class="chip" data-rpre="${i}">${h(p.label)} (${h(p.unit)})</button>`).join('');
  $('#sActChips').innerHTML=(HS.get().actions||[]).map(a=>`<button type="button" class="chip${P.act===a?' on':''}" data-act="${h(a)}">${h(a)}</button>`).join('');
  if(P.cat){
    const sbc=HS.sbcOf(HS.discOf(P.cat),P.defect||'');
    $('#sDesc').placeholder=sbc?`الوصف الهندسي الفني (مرجع ${sbc})…`:'الوصف الهندسي الفني (يُعبّأ تلقائياً أو من Excel)…';
    $('#sRec').placeholder=HS.recOf(P.defect||'',P.cat)||'التوصية الهندسية (تُعبّأ تلقائياً أو من Excel)…';
  }

  $('#sSev').innerHTML=SEV.map(s=>`<button type="button" class="sv-seg ${h(s[0])}${P.sev===s[0]?' on':''}" data-sev="${h(s[0])}">${h(s[1])}</button>`).join('');

  let L=P.cat?defs(P.cat):[];if(P.cat&&P.defect&&L.indexOf(P.defect)<0)L=[P.defect].concat(L);
  $('#sDefs').innerHTML=L.map(d=>{
    const e=HS.obsOf(P.cat).find(x=>x.t===d)||{};
    const s=e.s||autoSev(P.cat,d);
    const sTxt=s&&SEVL[s]?`<span class="tsev ${h(s)}">${h(SEVL[s])}</span>`:'';
    const cBadge=e.c?`<span class="tbtn-code">${h(e.c)}</span>`:'';
    const sbcBadge=e.sbc?`<span class="tbtn-sbc">${h(e.sbc)}</span>`:'';
    return `<button class="tbtn ${d===P.defect?'on':''}" data-def="${h(d)}"><span class="tbtn-main">${cBadge}<span>${h(d)}</span>${sbcBadge}</span>${d===P.defect?I('check'):sTxt}</button>`;
  }).join('');

  setTimeout(()=>['#sFloors','#sRooms'].forEach(s=>{const c=$(s+' .on');if(c&&c.scrollIntoView)c.scrollIntoView({inline:'center',block:'nearest'})}),0)}

function setLoc(f,r){const P=S.pending;P.floor=f;P.room=r;if(!P.editId){S.cur.floor=f;S.cur.room=r;savePending();refresh();saveJob()}if(P.cat&&!P.editId&&roomCats(r).indexOf(P.cat)<0)P.cat=null}
async function sheetClick(e){const P=S.pending;if(!P)return;const an=e.target.closest('[data-anno]');if(an)return annoOpen(an.dataset.anno);const vi=e.target.closest('[data-vi]');if(vi)return viewPending(+vi.dataset.vi);
  const x=e.target.closest('[data-rmph]');if(x){await rmPending(x.dataset.rmph);if(S.pending)renderSheet();else close_('#sheet');return}
  if(e.target.closest('[data-addph]'))return addMore();
  if(e.target.closest('[data-repeat]')){const lr=lastRec();if(!lr)return;P.cat=lr.category;if(!P.sev)P.sev=lr.severity||'';if(lr.note)$('#sDetail').value=lr.note;return saveObs(lr.defect)}
  if(e.target.closest('[data-rpre]')){const p=readRules()[+e.target.closest('[data-rpre]').dataset.rpre];if(p){$('#sReadLbl').value=p.label;$('#sReadUnit').value=p.unit;updateReadHint();$('#sReadVal').focus()}return}
  if(e.target.closest('[data-act]')){const a=e.target.closest('[data-act]').dataset.act;P.act=P.act===a?'':a;buzz(8);renderSheet();return}
  const df=e.target.closest('[data-discf]');if(df){S.discFilter=df.dataset.discf||'';buzz(8);renderSheet();return}
  const qh=e.target.closest('[data-qcat]');if(qh){P.cat=qh.dataset.qcat;if(!P.sev&&qh.dataset.qsev)P.sev=qh.dataset.qsev;return saveObs(qh.dataset.qdef)}
  if(e.target.closest('[data-catx]')){const o=[];HS.get().disciplines.forEach(dd=>{o.push({grp:dd.n});dd.items.forEach(i=>o.push(i))});const v=await pick('كل البنود',o,null,'بند مستحدث جديد…');const c=v&&(v.add||v);if(c){if(P._prevCat&&c!==P._prevCat&&obsT(c).indexOf(P.defect)<0)P.defect='';P.cat=c;savePending();renderSheet()}return}
  const t=e.target.closest('[data-fl],[data-rm],[data-cat],[data-def],[data-sev],[data-rc]');if(!t)return;const d=t.dataset;
  if(d.fl!=null){const r=S.job.rooms.find(r=>r.f===d.fl);setLoc(d.fl,r?r.r:'عام');renderSheet()}
  else if(d.rm!=null){let r=d.rm;if(!r){const v=await pick('غرفة جديدة — '+P.floor,HS.spacesOf(P.floor).filter(x=>!/\(مرقمة\)/.test(x)&&!S.job.rooms.some(q=>q.f===P.floor&&q.r===x)),null,'اسم الغرفة…');r=v&&(v.add||v);if(!r)return;S.job.rooms.push({f:P.floor,r});saveJob()}setLoc(P.floor,r);renderSheet()}
  else if(d.cat!=null){if(!d.cat){P._prevCat=P.cat;P.cat=null}else{if(P._prevCat&&d.cat!==P._prevCat&&obsT(d.cat).indexOf(P.defect)<0)P.defect='';P.cat=d.cat}savePending();buzz(8);renderSheet()}
  else if(d.rc!=null){const r=(S.rc||[])[+d.rc];if(!r)return;P.cat=r.c;if(!P.sev)P.sev=r.s||'';return saveObs(r.d)}
  else if(d.sev!=null){P.sev=P.sev===d.sev?'':d.sev;buzz(8);renderSheet()}
  else if(d.def!=null)return saveObs(d.def)}

function addMore(){stopSpeech();close_('#sheet');close_('#list');strip();camStart();toast('التقط الصورة ثم اضغط «تم»')}
function closeSheet(){stopSpeech();close_('#sheet');if(S.pending){if(S.pending.editId)cancelEdit();else if(!S.pending.photos.length){S.pending=null;savePending();strip()}}}
async function cancelEdit(){const P=S.pending;if(!P||!P.editId)return;S.pending=null;strip();for(const id of P.photos)if(P.orig.indexOf(id)<0)await delPhoto(id)}
async function delObs(){const P=S.pending;if(!P||!P.editId||!(await uiConfirm(`هل تريد حذف الملاحظة ${P.code} وصورها نهائياً؟`,'حذف الملاحظة؟',{okText:'حذف',danger:true})))return;S.pending=null;S.obs=S.obs.filter(x=>x.id!==P.editId);close_('#sheet');strip();refresh();
  await del('obs',P.editId);for(const id of new Set(P.orig.concat(P.photos)))await delPhoto(id);await touch();refresh();toast('تم حذف الملاحظة')}
function learn(cat,t){const L=LIB[cat]||[];if(L.indexOf(t)<0&&!HS.obsOf(cat).some(x=>x.t===t)){L.push(t);LIB[cat]=L;LS.set('lib',LIB)}}
function autofill(o){
  const ov=RECS[o.defect],dn=HS.discOf(o.category)||o.discipline||'مستحدثات الميدان',d=HS.disc(dn),e=HS.obsOf(o.category).find(x=>x.t===o.defect);
  o.description=DESCS[o.defect]||HS.descOf(o.defect,o.category)||o.description||'';
  o.recommendation=(ov&&ov.r)||HS.recOf(o.defect,o.category)||o.recommendation||'';
  o.trade=(ov&&ov.t)||(d&&d.trade)||o.trade||'';
  o.discipline=dn;
  o.sbc=HS.sbcOf(dn,o.defect,o.category)||'';
  o.action=(e&&e.a)||o.action||'';
  return o;
}
const autoSev=(cat,t)=>{const e=HS.obsOf(cat).find(x=>x.t===t);return e&&SEVL[e.s]?e.s:''};
const bump=(m,k,v)=>{m[k]=m[k]||{};m[k][v]=(m[k][v]||0)+1};
let saving=false;
const origFor=(ids,m)=>{const o={};Object.keys(m||{}).forEach(k=>{if(ids.indexOf(k)>=0)o[k]=m[k]});return o};
const readPayload=()=>{const val=$('#sReadVal').value.trim();if(!val)return {};return {label:$('#sReadLbl').value.trim()||'قراءة',value:val,unit:$('#sReadUnit').value.trim()}};

async function saveObs(defect){const P=S.pending;if(!P||!P.cat||saving)return;
  stopSpeech();
  if(!defect){
    const typed=$('#sNote').value.trim();
    if(typed){defect=typed;learn(P.cat,defect)}
    else if(P.defect){defect=P.defect}
    else return toast('اختر عنوان الملاحظة أو اكتبه بالأسفل');
  }
  if(!P.sev)P.sev=autoSev(P.cat,defect);saving=true;
  const rd=readPayload(),descEl=$('#sDesc'),recEl=$('#sRec'),descIn=descEl.value.trim(),recIn=recEl.value.trim();
  try{let u;
    if(P.editId){const i=S.obs.findIndex(x=>x.id===P.editId),old=S.obs[i],o=Object.assign(plain(old),{floor:P.floor,room:P.room,category:P.cat,severity:P.sev||'',defect,noteCode:(HS.codeOf&&HS.codeOf(P.cat,defect))||old.noteCode||'',note:$('#sDetail').value.trim(),readings:rd,photos:P.photos.slice(),orig:origFor(P.photos,Object.assign({},old.orig||{},P.anOrig||{}))});
      if(old.defect!==o.defect||old.category!==o.category)autofill(o);
      if(P.act)o.action=P.act;
      if(descEl.dataset.dirty||descIn)o.description=descIn;
      if(recEl.dataset.dirty||recIn)o.recommendation=recIn;
      await put('obs',o);S.obs[i]=o;
      const keep=Object.values(o.orig||{}),removed=old.photos.concat(Object.values(old.orig||{})).filter(x=>o.photos.indexOf(x)<0&&keep.indexOf(x)<0),added=o.photos.filter(x=>old.photos.indexOf(x)<0);
      u={commit:async()=>{for(const id of removed)await delPhoto(id)},revert:async()=>{await put('obs',old);const k=S.obs.findIndex(x=>x.id===old.id);if(k>=0)S.obs[k]=old;for(const id of added)await delPhoto(id)}}}
    else{const seq=S.job.seq,o=autofill({id:uid(),jobId:S.job.id,code:nextCode(),floor:P.floor,room:P.room,category:P.cat,severity:P.sev||'',defect,noteCode:(HS.codeOf&&HS.codeOf(P.cat,defect))||'',ayenItemByTemplate:{},note:$('#sDetail').value.trim(),readings:rd,photos:P.photos.slice(),orig:origFor(P.photos,P.anOrig),taken_at:new Date().toISOString()});
      if(P.act)o.action=P.act;
      if(descIn)o.description=descIn;
      if(recIn)o.recommendation=recIn;
      await put('obs',o);S.obs.push(o);S.job.seq++;await saveJob();
      u={revert:async()=>{await del('obs',o.id);S.obs=S.obs.filter(x=>x.id!==o.id);if(S.job.seq===seq+1){S.job.seq=seq;await saveJob()}
        if(S.pending&&S.pending.editId){for(const id of o.photos)await delPhoto(id)}else{S.pending=S.pending||{photos:[],cat:null};S.pending.photos=o.photos.concat(S.pending.photos);savePending()}}}}
    bump(RCNT,roomKind(P.room),P.cat);LS.set('rcnt',RCNT);bump(CNT,P.cat,defect);bump(CNT,roomKind(P.room)+'|'+P.cat,defect);LS.set('cnt',CNT);
    S.pending=null;savePending();await touch();close_('#sheet');refresh();okMark();showUndo(u);if(S.obs.length%10===0)storage()}finally{saving=false}}

/* Undo (3.5s) */
let UN=null;
function showUndo(u){finishUndo();UN=u;$('#undo').classList.add('on');u.t=setTimeout(finishUndo,3500)}
async function finishUndo(){const u=UN;if(!u)return;UN=null;clearTimeout(u.t);$('#undo').classList.remove('on');if(u.commit)await u.commit()}
async function doUndo(){const u=UN;if(!u)return;UN=null;clearTimeout(u.t);$('#undo').classList.remove('on');await u.revert();await touch();refresh();if(!$('#list').hidden){if(S.listView==='eng')renderEngSummary();else if(S.listView==='rooms')renderRoomsMatrix();else renderList()}toast('تم التراجع')}

/* Observation List, Room Status Matrix & Engineering Summary */
function roomOrder(){const m=new Map();S.job.rooms.forEach((r,i)=>m.set(r.f+'\u0001'+r.r,i));const fs=floors();return o=>{const k=m.get(o.floor+'\u0001'+o.room);return [fs.indexOf(o.floor),k==null?999:k]}}
function sortedObs(){const k=roomOrder();return S.obs.slice().sort((a,b)=>{const x=k(a),y=k(b);return x[0]-y[0]||x[1]-y[1]||a.room.localeCompare(b.room)||byCode(a,b)})}
function syncInfo(){const j=S.job,el=$('#syncInfo');if(!el||!j)return;const last=Math.max(j.sentAt||0,j.zipAt||0);
  el.className='syncinfo '+(unsent()?'warn':'ok');el.innerHTML=!S.obs.length?'':unsent()?`${I('dot')}<span>${last?'يوجد تعديلات بعد آخر إرسال ('+h(fmtT(last))+')':'لم يُرسل للكمبيوتر بعد'} — اضغط «إرسال»</span>`:`${I('check')}<span>أُرسل ${j.sentCode?'برمز <b class="code">'+h(HANDOFF.fmt(j.sentCode))+'</b> ':''}${h(fmtT(last))}</span>`}

function setListView(v){
  S.listView=v;
  $$('#gViewTabs .seg').forEach(b=>{const on=b.dataset.gview===v;b.classList.toggle('on',on);b.setAttribute('aria-selected',on?'true':'false')});
  $('#gObsView').hidden=v!=='obs';
  $('#gRoomsView').hidden=v!=='rooms';
  $('#gEngView').hidden=v!=='eng';
  if(v==='rooms')renderRoomsMatrix();else if(v==='eng')renderEngSummary();else renderList();
}

function renderEngSummary(){
  if(!S.job)return;
  const L=sortedObs(),pg=prog(),tot=L.length;
  $('#gInfo').textContent=`${tot} ملاحظة · ${pg[0]}/${pg[1]} غرفة`;
  const cHigh=L.filter(o=>o.severity==='high').length;
  const pct=pg[1]?Math.round(pg[0]*100/pg[1]):0;
  const customObs=L.filter(o=>isCustomObs(o.category,o.defect));
  const missingDoc=L.filter(o=>!descOfObs(o)||!o.recommendation).length;
  const critList=L.filter(o=>o.severity==='high'&&/إنشائ|سلام|كهرب/.test(o.discipline||HS.discOf(o.category)||''));
  const badReads=L.map(o=>({o,ev:evalRead(o.readings)})).filter(x=>x.ev&&x.ev.cls==='warn');

  const byDisc=new Map();
  HS.discNames().forEach(n=>byDisc.set(n,{n,tot:0,high:0,med:0,low:0,sbcs:new Set()}));
  L.forEach(o=>{
    const dn=o.discipline||HS.discOf(o.category)||'مستحدثات الميدان';
    if(!byDisc.has(dn))byDisc.set(dn,{n:dn,tot:0,high:0,med:0,low:0,sbcs:new Set()});
    const d=byDisc.get(dn);d.tot++;
    const code=o.sbc||HS.sbcOf(dn,o.defect)||'';
    if(code)d.sbcs.add(code);
    if(o.severity==='high')d.high++;else if(o.severity==='medium')d.med++;else if(o.severity==='low')d.low++;
  });
  const activeDiscs=[...byDisc.values()].filter(d=>d.tot>0).sort((a,b)=>b.tot-a.tot);

  let out=`<div class="eng-card">
    <h3>مؤشرات الحالة الهندسية</h3>
    <div class="eng-kpis">
      <div class="eng-kpi"><span>إجمالي العيوب</span><b class="tnum">${tot}</b></div>
      <div class="eng-kpi"><span>خطورة عالية</span><b class="tnum" style="color:var(--danger)">${cHigh}</b></div>
      <div class="eng-kpi"><span>تغطية الفحص</span><b class="tnum" style="color:var(--ok)">${pct}%</b></div>
    </div>
    ${critList.length?`<div class="eng-alert">⚠ تنبيه سلامة وإنشاء: رُصدت ${critList.length} ملاحظات عالية الخطورة في (${critList.slice(0,4).map(o=>h(o.code+': '+o.defect)).join(' · ')})${critList.length>4?' …':''} — تستلزم معالجة عاجلة.</div>`:''}
    ${badReads.length?`<div class="eng-alert">⚡ قياسات خارج النطاق (${badReads.length}): ${badReads.slice(0,3).map(x=>h(x.o.code+' — '+fmtRead(x.o.readings))).join(' · ')}</div>`:''}
  </div>`;

  out+=`<div class="eng-card">
    <h3>توزيع التخصصات ومراجع الكود المرتبطة بالعيوب</h3>
    ${activeDiscs.length?activeDiscs.map(d=>{
      const w=tot?Math.round(d.tot*100/tot):0;
      const sbcList=[...d.sbcs].slice(0,3).join(' · ');
      return `<div class="eng-disc-row">
        <div class="eng-disc-top"><b>${h(d.n)} ${sbcList?`<small class="code">(${h(sbcList)})</small>`:''}</b><span class="tnum"><b>${d.tot}</b> (${w}%)</span></div>
        <div class="eng-bar"><i style="width:${w}%"></i></div>
        <div class="eng-disc-sub">عالية: ${d.high} · متوسطة: ${d.med} · منخفضة: ${d.low}</div>
      </div>`;
    }).join(''):'<p class="muted" style="margin:0">لا توجد ملاحظات مسجلة بعد لعرض التحليل الهندسي.</p>'}
  </div>`;

  out+=`<div class="eng-card">
    <h3>المستحدثات وجاهزية Excel</h3>
    <div class="eng-disc-sub">بنود/ملاحظات مستحدثة بالميدان: <b class="tnum">${customObs.length}</b> · ملاحظات ينقصها وصف أو توصية: <b class="tnum">${missingDoc}</b></div>
    <p class="muted" style="margin:0">يمكنك تصدير جدول Excel الآن؛ جميع البنود المستحدثة بالأسفل مستخرجة وثابتة، فقط عبّئ الوصف والتوصية وأعد رفعه.</p>
    <div class="row2">
      <button type="button" class="btn sm pri" data-eng-xlsx="exp">${I('table')}تصدير Excel</button>
      <button type="button" class="btn sm" data-eng-xlsx="imp">${I('upload')}رفع Excel</button>
    </div>
  </div>`;

  $('#gEngBody').innerHTML=out;
}

function renderRoomsMatrix(){
  if(!S.job)return;
  const pg=prog();
  $('#gInfo').textContent=`${S.obs.length} ملاحظة · ${pg[0]}/${pg[1]} غرفة`;
  $('#gRoomsBody').innerHTML=floors().map(f=>{
    const rs=S.job.rooms.filter(r=>r.f===f);
    if(!rs.length)return '';
    const doneInF=rs.filter(r=>isDone(f,r.r)).length;
    return `<div class="rm-floor"><div class="rm-fhead"><span>${h(f)}</span><span class="tnum">${doneInF}/${rs.length}</span></div>`+
      rs.map(r=>{
        const obsN=S.obs.filter(o=>o.floor===f&&o.room===r.r).length;
        const na=isNaRoom(f,r.r);
        const dn=isDone(f,r.r);
        const stCls=obsN?'obs':na?'na':dn?'ok':'';
        const stTxt=obsN?`${obsN} ملاحظة`:na?'غير متاح':dn?'سليم ✓':'لم يُفحص';
        const btns=!obsN?(!dn?`<button type="button" class="rm-okbtn" data-rmok-f="${h(f)}" data-rmok-r="${h(r.r)}">سليم ✓</button><button type="button" class="rm-nabtn" data-rmna-f="${h(f)}" data-rmna-r="${h(r.r)}">غير متاح</button>`:na?`<button type="button" class="rm-nabtn" data-rmna-f="${h(f)}" data-rmna-r="${h(r.r)}">إلغاء</button>`:''):'';
        return `<div class="rm-item"><button type="button" class="rm-go" data-rmgo-f="${h(f)}" data-rmgo-r="${h(r.r)}"><b>${h(r.r)}</b><span class="rm-st ${stCls}">${stTxt}</span></button>${btns}</div>`;
      }).join('')+`</div>`;
  }).join('');
}

async function roomsMatrixClick(e){
  const okB=e.target.closest('[data-rmok-f]');
  if(okB){
    const f=okB.dataset.rmokF,r=okB.dataset.rmokR;
    markDone(f,r);await touch();refresh();renderRoomsMatrix();toast(`✓ تم تعليم ${r} سليم`);return;
  }
  const naB=e.target.closest('[data-rmna-f]');
  if(naB){
    const f=naB.dataset.rmnaF,r=naB.dataset.rmnaR;
    const isNowNa=toggleNaRoom(f,r);await touch();refresh();renderRoomsMatrix();toast(isNowNa?`تم تعليم ${r} غير متاح`:`أُعيدت ${r} لقائمة الفحص`);return;
  }
  const goB=e.target.closest('[data-rmgo-f]');
  if(goB){
    S.cur.floor=goB.dataset.rmgoF;S.cur.room=goB.dataset.rmgoR;
    await saveJob();refresh();close_('#list');toast(`${S.cur.floor} › ${S.cur.room}`);
  }
}

function openList(){if(needJob())return;const q=$('#gSearch');if(q)q.value='';S.sevFilter='';$$('#gSevFilter .seg').forEach(b=>b.classList.toggle('on',b.dataset.fsev===''));setListView('obs');open_('#list')}
function renderList(){syncInfo();
  const q=(($('#gSearch')||{}).value||'').trim(),sf=S.sevFilter||'';
  const allObs=sortedObs();
  const cHigh=allObs.filter(o=>o.severity==='high').length,cMed=allObs.filter(o=>o.severity==='medium').length,cLow=allObs.filter(o=>o.severity==='low').length;
  const stBar=$('#gStats');
  if(allObs.length){
    stBar.hidden=false;
    stBar.innerHTML=`<span>الإجمالي <b>${allObs.length}</b></span><span aria-hidden="true">·</span><span class="st-high">عالية <b>${cHigh}</b></span><span aria-hidden="true">·</span><span class="st-med">متوسطة <b>${cMed}</b></span><span aria-hidden="true">·</span><span class="st-low">منخفضة <b>${cLow}</b></span>`;
  }else stBar.hidden=true;

  const L=allObs.filter(o=>(!sf||o.severity===sf)&&(!q||[o.code,o.floor,o.room,o.category,o.defect,o.note,descOfObs(o),o.recommendation,fmtRead(o.readings),SEVL[o.severity]].join(' ').indexOf(q)>=0));
  const n={};L.forEach(o=>{const k=o.floor+'\u0001'+o.room;n[k]=(n[k]||0)+1});let g='';
  const pg=prog();
  $('#gInfo').textContent=`${S.obs.length} ملاحظة · ${pg[0]}/${pg[1]} غرفة`;
  $('#gList').innerHTML=L.length?L.map(o=>{const k=o.floor+'\u0001'+o.room,hd=k!==g?`<div class="lgh">${h(o.floor)} › <b>${h(o.room)}</b><span>${n[k]}</span></div>`:'';g=k;
    const thumb=o.photos[0]?`<div class="tw"><img src="${h(url(o.photos[0]))}" referrerpolicy="no-referrer" alt="${h(o.code)}" data-view="${h(o.id)}">${o.photos.length>1?`<span class="n">${o.photos.length}</span>`:''}</div>`:`<div class="tw no-img">${I('edit')}</div>`;
    const sevTxt=SEVL[o.severity]?`<span class="sev-txt ${h(o.severity)}">${h(SEVL[o.severity])}</span> · `:'';
    const rdTxt=fmtRead(o.readings);
    return hd+`<div class="ocard" data-id="${h(o.id)}">${thumb}<div class="cb"><div class="tt">${h(o.defect||o.category)}</div><div class="mt"><b class="code">${h(o.code)}</b> · ${sevTxt}${h(o.category)}${rdTxt?' · '+h(rdTxt):''}${o.note?' · '+h(o.note):''}</div></div><span class="chev">${I('chev')}</span></div>`}).join(''):`<div class="empty">${I('camera')}<b>${q||sf?'لا توجد نتائج مطابقة':'لا توجد ملاحظات بعد'}</b><span>${q||sf?'جرّب تغيير الفلتر أو البحث':'صوّر العيب أو اضغط «تدوين» لاختيار البند'}</span></div>`}
function listClick(e){const v=e.target.closest('[data-view]');if(v){const o=S.obs.find(x=>x.id===v.dataset.view);if(o&&o.photos.length)return viewer(o.photos,0)}const c=e.target.closest('.ocard');if(c)openEdit(c.dataset.id)}

/* Excel (.xlsx) Round-Trip: Site Observations & Master Catalog */
function mergeCatalogUpdates(entries){
  if(!entries.length)return 0;
  const C=JSON.parse(JSON.stringify(HS.get()));
  C.obs=C.obs||{};C.recs=C.recs||{};C.descs=C.descs||{};
  let changed=0;
  const ensureItem=(item,discName,trade)=>{
    if(!item)return;
    let d=C.disciplines.find(x=>x.items.indexOf(item)>=0);
    if(!d){
      const targetDisc=discName||HS.discOf(item)||'مستحدثات الميدان';
      d=C.disciplines.find(x=>x.n===targetDisc);
      if(!d){d={n:targetDisc,trade:trade||'مختص',rec:'',items:[]};C.disciplines.push(d)}
      d.items.push(item);
      const inK=C.kinds.find(k=>!k.m)||C.kinds[C.kinds.length-1];
      if(inK&&inK.items.indexOf(item)<0)inK.items.push(item);
      changed++;
    }
  };
  for(const e of entries){
    const item=(e.item||'').trim(),defect=(e.defect||'').trim();
    if(!item||!defect)continue;
    ensureItem(item,e.disc,e.trade);
    const L=C.obs[item]=C.obs[item]||[];
    const sevK=e.sev?HS.sevKey(e.sev):'';
    const act=(e.act||'').trim();
    const idx=L.findIndex(x=>(Array.isArray(x)?x[0]:x)===defect);
    if(idx<0){
      L.push([defect,sevK||'medium',act||'إصلاح']);
      changed++;
    }else if(sevK||act){
      const cur=Array.isArray(L[idx])?L[idx]:[L[idx],'',''];
      if((sevK&&cur[1]!==sevK)||(act&&cur[2]!==act)){
        L[idx]=[defect,sevK||cur[1]||'',act||cur[2]||''];
        changed++;
      }
    }
    if(e.desc&&C.descs[defect]!==e.desc){C.descs[defect]=e.desc;DESCS[defect]=e.desc;changed++}
    if(e.rec&&C.recs[defect]!==e.rec){C.recs[defect]=e.rec;RECS[defect]=Object.assign({},RECS[defect],{r:e.rec,t:e.trade||(RECS[defect]&&RECS[defect].t)||''});changed++}
    else if(e.trade&&RECS[defect]){RECS[defect].t=e.trade}
  }
  if(changed){
    LS.set('descs',DESCS);LS.set('recs',RECS);
    const errs=HS.set(C);if(errs.length)toast(errs[0],3500);
    schemaInfo();
  }
  return changed;
}

const findCol=(hdr,pats)=>{const nh=hdr.map(x=>HS.norm(x));for(const p of pats){const i=nh.findIndex(x=>x.indexOf(HS.norm(p))>=0);if(i>=0)return i}return -1};

async function exportJobXlsx(){
  if(needJob())return;
  if(!S.obs.length)return toast('لا توجد ملاحظات لتصديرها إلى Excel');
  toast('جارٍ إنشاء جدول Excel…',1500);
  await loadZip();
  const L=sortedObs();
  const rows1=L.map(o=>{
    const dn=o.discipline||HS.discOf(o.category)||'مستحدثات الميدان';
    const sbc=o.sbc||HS.sbcOf(dn,o.defect)||'';
    const src=isCustomObs(o.category,o.defect)?'مستحدث ميدانياً':'أساسي';
    return [
      o.code,o.floor,o.room,dn,o.category,o.defect,src,
      descOfObs(o),o.recommendation||'',SEVL[o.severity]||'',o.action||'',o.trade||'',
      fmtRead(o.readings),sbc,o.note||'',String(o.photos.length)
    ];
  });
  const uniq=new Map();
  L.forEach(o=>{
    const k=o.category+'\u0001'+o.defect;
    if(!uniq.has(k)){
      const dn=o.discipline||HS.discOf(o.category)||'مستحدثات الميدان';
      uniq.set(k,[dn,o.category,o.defect,isCustomObs(o.category,o.defect)?'مستحدث ميدانياً':'أساسي',SEVL[o.severity]||'',o.action||'',o.trade||'',descOfObs(o),o.recommendation||'']);
    }
  });
  const blob=await window.XLSX_IO.write([
    {name:'ملاحظات الموقع',headers:['الكود','الدور','الغرفة','التخصص','البند','الملاحظة','المصدر','الوصف الهندسي','التوصية الهندسية','الخطورة','نوع الإجراء','الجهة المنفذة','القراءة الهندسية','مرجع الكود (SBC)','التفصيل الميداني','عدد الصور'],rows:rows1,editCols:[7,8,9,10,11,14]},
    {name:'بنود ومستحدثة الموقع',headers:['التخصص','البند','الملاحظة','المصدر','الخطورة','نوع الإجراء','الجهة المنفذة','الوصف الهندسي','التوصية الهندسية'],rows:[...uniq.values()],editCols:[4,5,6,7,8]}
  ]);
  const fname=`${S.job.no||'HIM'}_observations_${S.job.date}.xlsx`;
  await shareFile(blob,fname);
  toast('✓ تم تصدير جدول Excel — عبّئ الوصف والتوصية وأعد رفعه');
}

async function importJobXlsx(f){
  if(needJob())return;
  toast('جارٍ قراءة ملف Excel…',1500);
  await loadZip();
  let sheets;try{sheets=await window.XLSX_IO.read(f)}catch(e){return toast('تعذر قراءة الملف — تأكد أن الصيغة XLSX أو CSV')}
  if(!sheets||!sheets.length)return toast('الملف فارغ');

  const shCat=sheets.find(s=>/بنود|مستحدث|بنك/.test(s.name))||(sheets.length>1?sheets[1]:null);
  const catMap=new Map(),catEntries=[];
  if(shCat&&shCat.rows.length>1){
    const hd=shCat.rows[0];
    const iDisc=findCol(hd,['التخصص']),iItem=findCol(hd,['البند']),iDef=findCol(hd,['الملاحظة','العيب']),iSev=findCol(hd,['الخطورة']),iAct=findCol(hd,['الاجراء','الإجراء']),iTr=findCol(hd,['الجهة','المنفذة']),iDesc=findCol(hd,['الوصف']),iRec=findCol(hd,['التوصية']);
    for(let r=1;r<shCat.rows.length;r++){
      const row=shCat.rows[r];
      const item=iItem>=0?String(row[iItem]||'').trim():'',defect=iDef>=0?String(row[iDef]||'').trim():'';
      if(!item||!defect)continue;
      const entry={disc:iDisc>=0?String(row[iDisc]||'').trim():'',item,defect,sev:iSev>=0?String(row[iSev]||'').trim():'',act:iAct>=0?String(row[iAct]||'').trim():'',trade:iTr>=0?String(row[iTr]||'').trim():'',desc:iDesc>=0?String(row[iDesc]||'').trim():'',rec:iRec>=0?String(row[iRec]||'').trim():''};
      catMap.set(item+'\u0001'+defect,entry);
      catEntries.push(entry);
    }
  }

  const shMain=sheets.find(s=>/ملاحظات الموقع/.test(s.name))||sheets[0];
  if(!shMain||shMain.rows.length<2)return toast('لم يتم العثور على صفوف ملاحظات بالملف');
  const hd=shMain.rows[0];
  const iCode=findCol(hd,['الكود','الرمز']),iFl=findCol(hd,['الدور','المستوى']),iRm=findCol(hd,['الغرفة','الفراغ']),iDisc=findCol(hd,['التخصص']),iItem=findCol(hd,['البند']),iDef=findCol(hd,['الملاحظة','العيب']),iDesc=findCol(hd,['الوصف']),iRec=findCol(hd,['التوصية']),iSev=findCol(hd,['الخطورة']),iAct=findCol(hd,['الاجراء','الإجراء']),iTr=findCol(hd,['الجهة','المنفذة']),iNote=findCol(hd,['التفصيل','تفصيل']),iSbc=findCol(hd,['مرجع الكود','SBC']);
  if(iDef<0&&iDesc<0&&iRec<0)return toast('أعمدة الجدول غير مطابقة لقالب التطبيق');

  let updated=0,added=0;
  for(let r=1;r<shMain.rows.length;r++){
    const row=shMain.rows[r];
    const code=iCode>=0?String(row[iCode]||'').trim():'';
    const item=iItem>=0?String(row[iItem]||'').trim():'';
    const defect=iDef>=0?String(row[iDef]||'').trim():'';
    const catHit=catMap.get(item+'\u0001'+defect);
    const desc=((iDesc>=0?String(row[iDesc]||'').trim():'')||(catHit&&catHit.desc)||'').trim();
    const rec=((iRec>=0?String(row[iRec]||'').trim():'')||(catHit&&catHit.rec)||'').trim();
    const sevRaw=((iSev>=0?String(row[iSev]||'').trim():'')||(catHit&&catHit.sev)||'').trim();
    const act=((iAct>=0?String(row[iAct]||'').trim():'')||(catHit&&catHit.act)||'').trim();
    const trade=((iTr>=0?String(row[iTr]||'').trim():'')||(catHit&&catHit.trade)||'').trim();
    const note=iNote>=0?String(row[iNote]||'').trim():'';
    const disc=iDisc>=0?String(row[iDisc]||'').trim():'';
    const sbc=iSbc>=0?String(row[iSbc]||'').trim():'';

    let o=code?S.obs.find(x=>x.code.toUpperCase()===code.toUpperCase()):null;
    if(o){
      let dirty=false;
      if(desc&&o.description!==desc){o.description=desc;dirty=true}
      if(rec&&o.recommendation!==rec){o.recommendation=rec;dirty=true}
      const sk=sevRaw?HS.sevKey(sevRaw):'';
      if(sk&&o.severity!==sk){o.severity=sk;dirty=true}
      if(act&&o.action!==act){o.action=act;dirty=true}
      if(trade&&o.trade!==trade){o.trade=trade;dirty=true}
      if(iNote>=0&&o.note!==note){o.note=note;dirty=true}
      if(sbc&&o.sbc!==sbc){o.sbc=sbc;dirty=true}
      if(dirty){await put('obs',plain(o));updated++}
      if(o.defect&&(desc||rec))catEntries.push({disc:o.discipline||disc,item:o.category,defect:o.defect,sev:o.severity,act:o.action,trade:o.trade,desc,rec});
    }else if(defect&&item){
      const fl=iFl>=0&&String(row[iFl]||'').trim()?String(row[iFl]).trim():S.cur.floor;
      const rm=iRm>=0&&String(row[iRm]||'').trim()?String(row[iRm]).trim():S.cur.room;
      const newO=autofill({id:uid(),jobId:S.job.id,code:code||nextCode(),floor:fl,room:rm,category:item,severity:sevRaw?HS.sevKey(sevRaw):autoSev(item,defect),defect,note,description:desc,recommendation:rec,action:act,trade,sbc,readings:{},photos:[],orig:{},taken_at:new Date().toISOString()});
      if(desc)newO.description=desc;if(rec)newO.recommendation=rec;if(sbc)newO.sbc=sbc;
      if(!code)S.job.seq++;
      await put('obs',newO);S.obs.push(newO);added++;
      catEntries.push({disc:newO.discipline||disc,item,defect,sev:newO.severity,act:newO.action,trade:newO.trade,desc,rec});
    }
  }
  let catUpdated=0;
  if(catEntries.length){
    const alsoGlobal=await uiConfirm('هل تريد أيضاً اعتماد الأوصاف والتوصيات والخطورة الجديدة كافتراضي في بنك التطبيق لكل الفحوصات القادمة؟\n(اضغط «هذا الفحص فقط» لإبقاء البنك العام كما هو بدون تعديل)','تحديث بنك الملاحظات العام؟',{okText:'تحديث البنك العام',cancelText:'هذا الفحص فقط'});
    if(alsoGlobal)catUpdated=mergeCatalogUpdates(catEntries);
  }
  if(added)await saveJob();
  await touch();refresh();
  if(!$('#list').hidden){if(S.listView==='eng')renderEngSummary();else if(S.listView==='rooms')renderRoomsMatrix();else renderList()}
  toast(`✓ تم التحديث: ${updated} ملاحظة${added?' · إضافة '+added:''}${catUpdated?' · تحديث البنك العام':''}`,3400);
}

async function exportSchemaXlsx(){
  toast('جارٍ تجهيز بنك الملاحظات الشامل…',1500);
  await loadZip();
  const C=HS.get(),seen=new Set(),rows=[];
  const pushRow=(disc,item,defect,src,sevK,act,trade,desc,rec)=>{
    const key=item+'\u0001'+defect;
    if(seen.has(key))return;seen.add(key);
    rows.push([disc||HS.discOf(item)||'مستحدثات الميدان',item,defect,src,SEVL[sevK]||sevK||'',act||'',trade||'',desc||DESCS[defect]||HS.descOf(defect)||'',rec||(RECS[defect]&&RECS[defect].r)||HS.recOf(defect,item)||'']);
  };
  C.disciplines.forEach(d=>{
    d.items.forEach(it=>{
      (C.obs[it]||[]).forEach(x=>{
        const t=Array.isArray(x)?x[0]:x,s=Array.isArray(x)?x[1]:'',a=Array.isArray(x)?x[2]:'';
        pushRow(d.n,it,t,'أساسي',s,a,d.trade);
      });
    });
  });
  Object.keys(LIB||{}).forEach(it=>{
    const dn=HS.discOf(it)||'مستحدثات الميدان',d=HS.disc(dn);
    (LIB[it]||[]).forEach(t=>pushRow(dn,it,t,'مستحدث ميدانياً','','',d?d.trade:''));
  });
  const allObs=await all('obs');
  allObs.forEach(o=>{
    if(!o.category||!o.defect)return;
    const dn=o.discipline||HS.discOf(o.category)||'مستحدثات الميدان';
    pushRow(dn,o.category,o.defect,'مستحدث ميدانياً',o.severity||'',o.action||'',o.trade||'',o.description||'',o.recommendation||'');
  });
  const blob=await window.XLSX_IO.write([{
    name:'بنك الملاحظات والأوصاف',
    headers:['التخصص','البند','الملاحظة','المصدر','الخطورة','نوع الإجراء','الجهة المنفذة','الوصف الهندسي','التوصية الهندسية'],
    rows,
    editCols:[4,5,6,7,8]
  }]);
  await shareFile(blob,`HIM_catalog_${today()}.xlsx`);
  toast(`✓ تم تصدير ${rows.length} بند وملاحظة (شاملة المستحدثات)`);
}

async function importSchemaXlsx(f){
  toast('جارٍ استيراد بنك الملاحظات…',1500);
  await loadZip();
  let sheets;try{sheets=await window.XLSX_IO.read(f)}catch(e){return toast('تعذر قراءة ملف Excel')}
  if(!sheets||!sheets.length)return toast('الملف فارغ');
  const sh=sheets[0];if(!sh.rows||sh.rows.length<2)return toast('لا توجد بيانات بالملف');
  const hd=sh.rows[0];
  const iDisc=findCol(hd,['التخصص']),iItem=findCol(hd,['البند']),iDef=findCol(hd,['الملاحظة','العيب']),iSev=findCol(hd,['الخطورة']),iAct=findCol(hd,['الاجراء','الإجراء']),iTr=findCol(hd,['الجهة','المنفذة']),iDesc=findCol(hd,['الوصف']),iRec=findCol(hd,['التوصية']);
  if(iItem<0||iDef<0)return toast('يجب أن يحتوي الملف على عمود «البند» وعمود «الملاحظة»');
  const entries=[];
  for(let r=1;r<sh.rows.length;r++){
    const row=sh.rows[r],item=String(row[iItem]||'').trim(),defect=String(row[iDef]||'').trim();
    if(!item||!defect)continue;
    entries.push({disc:iDisc>=0?String(row[iDisc]||'').trim():'',item,defect,sev:iSev>=0?String(row[iSev]||'').trim():'',act:iAct>=0?String(row[iAct]||'').trim():'',trade:iTr>=0?String(row[iTr]||'').trim():'',desc:iDesc>=0?String(row[iDesc]||'').trim():'',rec:iRec>=0?String(row[iRec]||'').trim():''});
  }
  if(!entries.length)return toast('لم يتم العثور على صفوف صالحة');
  if(!(await uiConfirm(`سيتم تحديث وتثبيت ${entries.length} بند وملاحظة مع أوصافها وتوصياتها في التطبيق (مع حفظ نسخة احتياطية تلقائية).`,'استيراد بنك Excel',{okText:'اعتماد التحديث'})))return;
  const ch=mergeCatalogUpdates(entries);
  refresh();toast(`✓ تم تحديث البنك الهندسي (${ch} تحديث)`);
}

/* Instant Field Report Preview & Standalone HTML/PDF Export */
const blobToDataUrl=b=>new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=()=>rej(fr.error);fr.readAsDataURL(b)});
async function buildReportMarkup(embedDataUrls){
  const j=S.job,L=sortedObs(),pg=prog(),naR=naRoomsList(),naI=naItemsList();
  const cHigh=L.filter(o=>o.severity==='high').length,cMed=L.filter(o=>o.severity==='medium').length,cLow=L.filter(o=>o.severity==='low').length;
  const obsHtml=[];
  for(const o of L){
    const imgs=[];
    for(const pid of o.photos){
      let src='';
      if(embedDataUrls){const r=await get('photos',pid);const b=recBlob(r,'');if(b)src=await blobToDataUrl(b)}
      else src=await fullUrl(pid);
      if(src)imgs.push(`<img src="${h(src)}" referrerpolicy="no-referrer" alt="${h(o.code)}">`);
    }
    const rd=fmtRead(o.readings),ev=evalRead(o.readings),desc=descOfObs(o),dn=o.discipline||HS.discOf(o.category)||'',sbc=o.sbc||HS.sbcOf(dn,o.defect)||'';
    obsHtml.push(`<div class="rep-obs">
      <div class="rep-obs-h"><b class="code">${h(o.code)}</b><span>${h(o.floor)} › ${h(o.room)}</span><span>· ${h(o.category)}</span>${sbc?`<span class="code">(${h(sbc)})</span>`:''}${SEVL[o.severity]?`<span class="sev-txt ${h(o.severity)}">· ${h(SEVL[o.severity])}</span>`:''}</div>
      <div><b>${h(o.defect)}</b>${o.note?' — '+h(o.note):''}</div>
      ${desc?`<div class="rep-obs-sub"><b>الوصف الهندسي:</b> ${h(desc)}</div>`:''}
      ${rd?`<div class="rep-obs-sub"><b>قراءة القياس:</b> ${h(rd)}${ev?' — '+h(ev.text)+(ev.source?' ('+h(ev.source)+')':''):''}</div>`:''}
      ${o.recommendation?`<div class="rep-obs-sub"><b>التوصية:</b> ${h(o.recommendation)}${o.action?' ['+h(o.action)+']':''}${o.trade?' ('+h(o.trade)+')':''}</div>`:''}
      ${imgs.length?`<div class="rep-photos">${imgs.join('')}</div>`:''}
    </div>`);
  }
  const brandHtml=(SET.officeName||SET.officeLogo)?`<div class="rep-brand"><div>${SET.officeName?`<b>${h(SET.officeName)}</b>`:''}${SET.sceNo?`<div class="rep-obs-sub">عضوية الهيئة السعودية للمهندسين: <span class="code">${h(SET.sceNo)}</span></div>`:''}</div>${SET.officeLogo?`<img class="rep-logo" src="${h(SET.officeLogo)}" alt="شعار المكتب">`:''}</div>`:'';
  const meta=[
    ['رقم الفحص',j.no||'—'],['نوع العقار',j.property.type],['العميل',j.client.name||'—'],['تاريخ الفحص',j.date],
    ['الموقع',[j.property.city,j.property.district].filter(Boolean).join(' - ')||'—'],['المفتش',j.inspector||SET.name||'—'],
    ['الغرف المفحوصة',`${pg[0]} من ${pg[1]}`],['الملاحظات',`${L.length} (عالية: ${cHigh} · متوسطة: ${cMed} · منخفضة: ${cLow})`]
  ];
  const naHtml=(naR.length||naI.length)?`<div class="rep-card"><h3>فراغات وبنود تعذّر فحصها أو غير مشغّلة</h3>${naR.length?`<div class="rep-obs-sub"><b>فراغات غير متاحة:</b> ${h(naR.join('، '))}</div>`:''}${naI.length?`<div class="rep-obs-sub"><b>بنود غير متاحة / غير مشغّلة:</b> ${h(naI.join('، '))}</div>`:''}</div>`:'';
  const signHtml=`<div class="rep-card"><h3>اعتماد المهندس الفاحص</h3><div class="rep-sign"><div class="rep-obs-sub"><div><b>المكتب / الجهة:</b> ${h(SET.officeName||'—')}</div><div><b>المفتش:</b> ${h(j.inspector||SET.name||'—')}</div><div><b>عضوية هيئة المهندسين:</b> ${h(SET.sceNo||'—')}</div><div><b>التاريخ:</b> ${h(j.date||'—')}</div></div><div class="rep-stamp">التوقيع والختم الرسمي</div></div></div>`;
  return `<div class="rep-card">${brandHtml}<h2>تقرير الفحص العقاري الميداني</h2><p class="rep-obs-sub">${h(HS.get().intro)}</p>
    <div class="rep-meta">${meta.map(m=>`<div><span>${h(m[0])}</span><b>${h(m[1])}</b></div>`).join('')}</div></div>
    <div class="rep-card"><h3>الملاحظات المرصودة (${L.length})</h3>${obsHtml.length?obsHtml.join(''):'<p class="rep-obs-sub">لا توجد ملاحظات مسجلة.</p>'}</div>
    ${naHtml}
    <div class="rep-card"><h3>نطاق الفحص وإخلاء المسؤولية</h3><div class="rep-legal">${h(HS.get().legal)}</div></div>
    ${signHtml}`;
}
async function openReport(){
  if(needJob())return;
  toast('جارٍ تجهيز التقرير…',1500);
  $('#repSub').textContent=(S.job.no||'')+' · '+(S.job.client.name||S.job.property.type);
  $('#repBody').innerHTML=await buildReportMarkup(false);
  open_('#repSheet');
}
async function exportReportHtml(){
  toast('جارٍ تجهيز ملف التقرير…');
  const body=await buildReportMarkup(true);
  const doc=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تقرير الفحص — ${h(S.job.no||S.job.client.name||'HIM')}</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,sans-serif;background:#f2f2f7;color:#000;margin:0;padding:20px;line-height:1.6}.wrap{max-width:820px;margin:0 auto;display:flex;flex-direction:column;gap:16px}.rep-card{background:#fff;border-radius:14px;padding:18px;box-shadow:0 1px 2px rgba(0,0,0,.05)}.rep-card h2{margin:0 0 6px;font-size:20px}.rep-card h3{margin:0 0 10px;font-size:16px;border-bottom:1px solid rgba(60,60,67,.16);padding-bottom:6px}.rep-brand{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid rgba(60,60,67,.16)}.rep-brand b{font-size:16px;color:#007aff}.rep-logo{max-height:56px;max-width:160px;object-fit:contain;border-radius:8px;border:1px solid rgba(60,60,67,.16);padding:4px}.rep-meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px 16px;font-size:14px}.rep-meta div{display:flex;flex-direction:column}.rep-meta span{font-size:12px;color:#6c6c70;font-weight:700}.rep-obs{display:flex;flex-direction:column;gap:8px;padding:12px 0;border-top:1px solid rgba(60,60,67,.16)}.rep-obs:first-of-type{border-top:0}.rep-obs-h{display:flex;flex-wrap:wrap;gap:8px;font-size:15px;font-weight:700}.code{color:#007aff;direction:ltr;unicode-bidi:isolate}.sev-txt.high{color:#ff3b30}.sev-txt.medium{color:#ff9500}.sev-txt.low{color:#34c759}.rep-obs-sub{font-size:13.5px;color:#3c3c43}.rep-photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px}.rep-photos img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;border:1px solid rgba(60,60,67,.16)}.rep-legal{font-size:12.5px;color:#6c6c70;white-space:pre-line}.rep-sign{display:grid;grid-template-columns:1fr 1fr;gap:12px}.rep-stamp{border:1.5px dashed #d1d5db;border-radius:10px;min-height:90px;display:flex;align-items:center;justify-content:center;color:#6c6c70;font-weight:700}@media print{body{background:#fff;padding:0}.rep-card{border:1px solid #d1d5db;box-shadow:none;break-inside:auto}.rep-obs{break-inside:avoid}}</style></head><body><div class="wrap">${body}</div></body></html>`;
  const fname=`${S.job.no||'HIM'}_report_${S.job.date}.html`;
  await shareFile(new Blob([doc],{type:'text/html;charset=utf-8'}),fname);
}
async function exportReportPdf(){
  if(needJob())return;
  if(!window.PDF_IO)return toast('وحدة PDF غير محملة');
  toast('جارٍ إنشاء ملف PDF…',3000);
  const pdf=await window.PDF_IO.renderReportPdf({
    job:S.job,obs:sortedObs(),prog:prog(),intro:HS.get().intro,legal:HS.get().legal,
    inspector:S.job.inspector||SET.name||'—',
    office:{name:SET.officeName||'',sceNo:SET.sceNo||'',logoDataUrl:SET.officeLogo||''},
    naRooms:naRoomsList(),naItems:naItemsList(),
    sevLabel:k=>SEVL[k]||'',fmtRead,evalRead,
    descOf:descOfObs,sbcOf:(dn,def)=>HS.sbcOf(dn,def),getPhotoUrl:fullUrl
  });
  const fname=`${S.job.no||'HIM'}_report_${S.job.date}.pdf`;
  await shareFile(pdf,fname);
  toast('✓ تم إنشاء ملف PDF');
}
function printReport(){
  let printed=false;
  const onPrint=()=>{printed=true};
  window.addEventListener('afterprint',onPrint,{once:true});
  try{window.print()}catch(_){}
  setTimeout(()=>{
    window.removeEventListener('afterprint',onPrint);
    if(!printed)toast('إذا منع المتصفح نافذة الطباعة هنا، اضغط «حفظ PDF» أو «HTML»',3600);
  },650);
}

/* Viewer & Rotate 90° */
function viewer(ids,start,onDel){start=start||0;S.vw={ids,onDel,i:start};const T=$('#vTrack');T.innerHTML=ids.map(id=>`<img src="${url(id)}" referrerpolicy="no-referrer" data-pid="${id}" alt="صورة الملاحظة">`).join('');$('#vDots').innerHTML=ids.length>1?ids.map(()=>'<i></i>').join(''):'';$('#vDel').hidden=!onDel;$('#vDraw').hidden=false;$('#vRotate').hidden=false;open_('#viewer');
  T.style.scrollBehavior='auto';T.scrollLeft=start*T.clientWidth;T.style.scrollBehavior='';vIdx(start);
  $$('#vTrack img').forEach(im=>fullUrl(im.dataset.pid).then(u=>{if(u)im.src=u}).catch(()=>{}))}
function origOf(pid){const P=S.pending;if(P&&P.anOrig&&P.anOrig[pid])return {P,o:P.anOrig[pid]};const o=S.obs.find(x=>x.orig&&x.orig[pid]);return o?{obs:o,o:o.orig[pid]}:null}
async function vOrig(){const v=S.vw;if(!v)return;const pid=v.ids[v.i],x=origOf(pid);if(!x||!(await uiConfirm('استعادة الصورة الأصلية قبل الرسم والتدوير؟','إرجاع الأصل',{okText:'إرجاع الأصل'})))return;
  if(x.P){const P=x.P,i=P.photos.indexOf(pid);P.photos[i]=x.o;delete P.anOrig[pid];if(!(P.editId&&P.orig.indexOf(pid)>=0))await delPhoto(pid);strip();if(!$('#sheet').hidden)renderSheet();viewer(P.photos,i,v.onDel)}
  else{const o=x.obs,k=o.photos.indexOf(pid);o.photos[k]=x.o;delete o.orig[pid];await put('obs',plain(o));await delPhoto(pid);touch();viewer(o.photos,k,v.onDel);if(!$('#list').hidden)renderList();refresh()}toast('رجعت الصورة الأصلية')}
async function replaceEditedPhoto(old,nid){
  const P=S.pending,i=P?P.photos.indexOf(old):-1;
  if(i>=0){P.photos[i]=nid;P.anOrig=P.anOrig||{};const src=P.anOrig[old];P.anOrig[nid]=src||old;if(src){delete P.anOrig[old];if(!(P.editId&&P.orig.indexOf(old)>=0))await delPhoto(old)}strip();if(!$('#sheet').hidden)renderSheet();if(S.vw)viewer(P.photos,i,S.vw.onDel);return}
  const o=S.obs.find(x=>x.photos.indexOf(old)>=0);if(!o){await delPhoto(nid);return}
  const k=o.photos.indexOf(old);o.photos[k]=nid;o.orig=o.orig||{};const src=o.orig[old];o.orig[nid]=src||old;if(src)delete o.orig[old];await put('obs',plain(o));if(src)await delPhoto(old);touch();if(S.vw)viewer(o.photos,k,S.vw.onDel);if(!$('#list').hidden)renderList();refresh();
}
async function vRotate(){
  const v=S.vw;if(!v)return;const pid=v.ids[v.i];
  const b=recBlob(await get('photos',pid),'');if(!b)return toast('الصورة غير متاحة');
  const u=URL.createObjectURL(b),im=new Image();
  try{
    await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error('decode'));im.src=u});
    const cv=document.createElement('canvas');cv.width=im.naturalHeight;cv.height=im.naturalWidth;
    const x=cv.getContext('2d');x.translate(cv.width/2,cv.height/2);x.rotate(Math.PI/2);x.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2);
    const p=await jpegs(cv,0,0,cv.width,cv.height);cv.width=cv.height=1;
    const nid=await storePhoto(p);await replaceEditedPhoto(pid,nid);toast('تم تدوير الصورة 90°');
  }finally{URL.revokeObjectURL(u)}
}
function vIdx(i){const T=$('#vTrack'),n=S.vw.ids.length;if(i==null)i=Math.round(T.scrollLeft/(T.clientWidth||1));i=Math.max(0,Math.min(n-1,i));S.vw.i=i;const vo=$('#vOrig');if(vo)vo.hidden=!origOf(S.vw.ids[i]);$('#vCount').textContent=`${i+1}/${n}`;$$('#vDots i').forEach((d,k)=>d.classList.toggle('on',k===i))}
async function vDel(){const v=S.vw;if(!v||!v.onDel||!(await uiConfirm('حذف هذه الصورة؟','حذف صورة',{okText:'حذف',danger:true})))return;const ids=await v.onDel(v.i);if(!ids.length)return vClose();viewer(ids,Math.min(v.i,ids.length-1),v.onDel)}
const vClose=()=>{close_('#viewer');S.vw=null};
const viewPending=i=>viewer(S.pending.photos,i,async k=>{await rmPending(S.pending.photos[k]);if(S.pending&&!$('#sheet').hidden)renderSheet();if(!S.pending)close_('#sheet');return S.pending?S.pending.photos:[]});

/* Annotate Photo */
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
async function annoSave(){if(!AN)return;if(!AN.strokes.length)return annoClose();annoDraw();const cv=$('#aCv'),p=await jpegs(cv,0,0,cv.width,cv.height),nid=await storePhoto(p),old=AN.pid;annoClose();await replaceEditedPhoto(old,nid);toast('تم حفظ التحديد على الصورة')}
function annoBind(){const cv=$('#aCv');let raf=0;const rd=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(AN)annoDraw()})};
  cv.addEventListener('pointerdown',e=>{if(!AN)return;e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}AN.cur={t:AN.tool,c:AN.col,p:[annoPt(e)]};rd()});
  cv.addEventListener('pointermove',e=>{if(!AN||!AN.cur)return;const q=annoPt(e);if(AN.cur.t==='pen')AN.cur.p.push(q);else AN.cur.p[1]=q;rd()});
  const up=()=>{if(AN&&AN.cur){const s=AN.cur;if(s.t==='pen'||s.p.length>1)AN.strokes.push(s);AN.cur=null;rd()}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  $('#anno').addEventListener('click',e=>{if(!AN)return;const t=e.target.closest('[data-tool]'),c=e.target.closest('[data-col]');if(t)AN.tool=t.dataset.tool;if(c)AN.col=c.dataset.col;if(t||c)annoUI()})}

/* Export (him-1) & Import */
const MAX_IMPORT_BYTES=250*1024*1024;
async function exportPhoto(d,o,k,alreadyStamped){
  const big=(d.byteLength||d.size||0)>450*1024;
  const doStamp=SET.stamp!==false&&!alreadyStamped;
  if(!doStamp&&!big)return d;
  const b=d instanceof Blob?d:new Blob([d],{type:'image/jpeg'}),u=URL.createObjectURL(b),im=new Image();
  try{await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error('decode'));im.src=u});
    const W=im.naturalWidth,H=im.naturalHeight,kk=Math.min(1,1600/Math.max(W,H)),cv=document.createElement('canvas');cv.width=Math.round(W*kk);cv.height=Math.round(H*kk);const x=cv.getContext('2d');x.drawImage(im,0,0,cv.width,cv.height);
    if(doStamp){const fs=Math.max(14,Math.round(cv.width/48)),pad=Math.round(fs*.55),t=[(o.taken_at||'').slice(0,10),o.floor+' › '+o.room,o.code+(o.photos.length>1?' ('+k+')':'')].filter(Boolean).join('  ·  ');
      x.font=`600 ${fs}px "Segoe UI",Tahoma,Arial,sans-serif`;x.direction='rtl';x.textBaseline='middle';const tw=Math.min(cv.width-2*pad,x.measureText(t).width+2*pad),bh=fs+2*pad;
      x.fillStyle='rgba(0,0,0,.55)';x.fillRect(cv.width-tw-pad,cv.height-bh-pad,tw,bh);x.fillStyle='#fff';x.textAlign='right';x.fillText(t,cv.width-2*pad,cv.height-pad-bh/2,cv.width-4*pad)}
    const out=await new Promise(res=>cv.toBlob(res,'image/jpeg',.78));cv.width=cv.height=1;return out||d}
  catch(e){return d}finally{URL.revokeObjectURL(u)}}

async function buildZip(targetJob,targetObs){
  await loadZip();
  const j=targetJob||S.job;
  const obsList=targetObs?targetObs.slice().sort(byCode):sortedObs();
  const z=new JSZip(),items=[];
  const jDone=j.done||[],jNaR=j.naRooms||[],jChk=j.chk||{},jNa=j.na||{};
  const roomIsNa=(f,r)=>jNaR.indexOf(rk(f,r))>=0;
  const roomIsDone=(f,r)=>jDone.indexOf(rk(f,r))>=0||roomIsNa(f,r)||obsList.some(o=>o.floor===f&&o.room===r);
  for(const o of obsList){
    const dn=o.discipline||HS.discOf(o.category)||'',sbc=o.sbc||HS.sbcOf(dn,o.defect)||'',desc=descOfObs(o),ph=o.photos.length?o.photos:[null];
    for(let i=0;i<ph.length;i++){
      const pid=ph[i],file=pid?`photos/${o.code}_${i+1}.jpg`:'';
      if(pid){const r=await get('photos',pid);const d=r&&(r.buf||r.blob);if(d)z.file(file,await exportPhoto(d,o,i+1,!!o.stamped),{createFolders:false,binary:true})}
      items.push({file,drive_url:'',floor:o.floor,location:o.room,sort_tag:o.category,field_note:[o.defect,o.note].filter(Boolean).join(' '),code:o.code,note_code:o.noteCode||(HS.codeOf&&HS.codeOf(o.category,o.defect))||'',ayen_item_by_template:o.ayenItemByTemplate||{},severity:o.severity||'',defect:o.defect||'',description:desc,recommendation:o.recommendation||'',trade:o.trade||'',readings:o.readings||{},taken_at:o.taken_at,group_id:o.id,
        item:o.category||'',discipline:dn,sbc,action:o.action||''});
    }
  }
  // Sound item photos & cover photo (additive for Ayen export on desk)
  const soundItems=[];
  const tid=j.serviceType||'bait_alomoum';
  if(HT&&j.soundPhotos){
    for(const it of HT.flatItemsOf(tid)){
      const phs=j.soundPhotos[it.id];
      if(!Array.isArray(phs)||!phs.length)continue;
      const files=[];
      for(let k=0;k<phs.length;k++){
        const r=await get('photos',phs[k]);const d=r&&(r.buf||r.blob);
        if(d){const fn=`photos/sound_${it.id}_${k+1}.jpg`;z.file(fn,d,{createFolders:false,binary:true});files.push(fn)}
      }
      if(files.length)soundItems.push({item_id:it.id,item_name:it.name,section:it.section,status:'لا توجد ملاحظة ظاهرة',photos:files});
    }
  }
  let coverFile='';
  if(j.property&&j.property.coverPhoto&&j.property.coverPhoto.startsWith('data:image')){
    const b64=j.property.coverPhoto.split(',')[1];
    if(b64){coverFile='photos/cover.jpg';z.file(coverFile,b64,{base64:true})}
  }
  const roomsDone=(j.rooms||[]).filter(r=>roomIsDone(r.f,r.r)).map(r=>({
    floor:r.f,room:r.r,status:roomIsNa(r.f,r.r)?'na':'done',
    notes:obsList.filter(o=>o.floor===r.f&&o.room===r.r).length,
    checked_ok:jChk[rk(r.f,r.r)]||[],na_items:jNa[rk(r.f,r.r)]||[]
  }));
  const propOut=Object.assign({},j.property||{});delete propOut.coverPhoto;if(coverFile)propOut.cover_photo=coverFile;
  z.file('field-data.json',JSON.stringify({schema:'him-1',app:'HIM '+VER,job_id:j.id,job_no:j.no||'',service_type:tid,photos_stamped:SET.stamp!==false,office:{name:SET.officeName||'',sceNo:SET.sceNo||'',phone:SET.phone||'',logo:SET.officeLogo||'',stamp:SET.officeStamp||''},client:j.client,property:propOut,rooms_done:roomsDone,sound_items:soundItems,na_template_items:j.naTemplateItems||{},inspector:SET.name||'',exported_at:new Date().toISOString(),drive_folder:'',items},null,2));
  const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
  z.file('report.csv','\ufeff'+[['الرمز','الدور','الغرفة','التخصص','البند','الملاحظة','الوصف الهندسي','التوصية','القراءة','الخطورة','نوع الإجراء','الجهة','مرجع الكود','عدد الصور','الوقت'].map(q).join(',')].concat(obsList.map(o=>{const dn=o.discipline||HS.discOf(o.category)||'';return [o.code,o.floor,o.room,dn,o.category,[o.defect,o.note].filter(Boolean).join(' '),descOfObs(o),o.recommendation||'',fmtRead(o.readings),SEVL[o.severity]||'',o.action||'',o.trade||'',o.sbc||HS.sbcOf(dn,o.defect)||'',o.photos.length,fmtT(o.taken_at)].map(q).join(',')})).join('\r\n'));
  return z.generateAsync({type:'blob',compression:'STORE',mimeType:'application/zip'});
}

async function exportAllJobs(){
  const jobs=await all('jobs');
  if(!jobs.length)return toast('لا توجد فحوصات محفوظة للنسخ الاحتياطي');
  toast(`جارٍ تجهيز نسخة احتياطية لـ ${jobs.length} فحص…`,3500);
  await loadZip();
  const root=new JSZip(),summary=[];
  for(const j of jobs){
    const jObs=await byJob('obs',j.id);
    const zBlob=await buildZip(j,jObs);
    const fn=`${(j.no||j.id).replace(/[\\/:*?"<>|\s]+/g,'_')}_${j.date||today()}.zip`;
    root.file('jobs/'+fn,zBlob,{binary:true});
    summary.push({id:j.id,no:j.no||'',client:(j.client&&j.client.name)||'',date:j.date||'',observations:jObs.length,file:'jobs/'+fn});
  }
  root.file('hschema.json',JSON.stringify(HS.get(),null,1));
  root.file('backup-manifest.json',JSON.stringify({app:'HIM '+VER,exported_at:new Date().toISOString(),jobs:summary},null,2));
  const out=await root.generateAsync({type:'blob',compression:'STORE',mimeType:'application/zip'});
  await shareFile(out,`HIM_backup_all_${today()}.zip`);
  for(const j of jobs){j.zipAt=Date.now();await put('jobs',plain(j))}
  if(S.job){S.job.zipAt=Date.now();refresh();syncInfo()}
  await renderUnsentAlert();
  toast(`✓ تم حفظ النسخة الاحتياطية (${jobs.length} فحص)`);
}

async function shareFile(blob,name){let f=null;try{f=new File([blob],name,{type:blob.type})}catch(e){}if(f&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:name});return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
async function exportZip(){if(!S.obs.length)return toast('لا توجد ملاحظات للتصدير');if(!(await preflight()))return;toast('جارٍ تجهيز ملف ZIP…');const b=await buildZip();await shareFile(b,zipName());S.job.zipAt=Date.now();await saveJob();refresh();syncInfo();renderUnsentAlert()}
const zipName=()=>`${S.job.no?S.job.no+'_':'HIM_'}${(S.job.client.name||'job').replace(/[\\/:*?"<>|\s]+/g,'_')}_${S.job.date}.zip`;

/* Handoff to Desktop */
let sending=false;
function handUI(html){$('#hBody').innerHTML=html;open_('#hand')}
async function sendDesk(){if(!S.obs.length)return toast('لا توجد ملاحظات للإرسال');if(sending)return;if(!(await preflight()))return;
  if(!navigator.onLine){handUI(`<div class="hmsg warn">${I('wifi')}<b>لا يوجد اتصال بالإنترنت</b><span>صدّر ملف ZIP واحفظه، أو أرسل عند عودة الاتصال. بياناتك محفوظة بأمان على الجوال.</span></div><button class="btn pri big" id="hZip">${I('zip')}تنزيل ZIP</button>`);return}
  sending=true;handUI(`<div class="hmsg">${I('send')}<b>جارٍ تجهيز الفحص…</b><span id="hTxt">${S.obs.length} ملاحظة</span></div><div class="hbar"><i id="hBar"></i></div>`);
  try{const blob=await buildZip();$('#hTxt').textContent=`رفع ${mb(blob.size)}…`;
    const r=await HANDOFF.send(blob,{name:zipName(),meta:{job_no:S.job.no||'',client:S.job.client.name||'',items:S.obs.length,app:'HIM '+VER},onProgress:f=>{const b=$('#hBar');if(b)b.style.width=Math.round(f*100)+'%';const t=$('#hTxt');if(t)t.textContent=`جارٍ الرفع ${Math.round(f*100)}% من ${mb(blob.size)}`}});
    S.job.sentAt=Date.now();S.job.sentCode=r.code;await saveJob();refresh();syncInfo();renderUnsentAlert();
    const desk=(window.HI_CFG&&HI_CFG.desk)||'',link=desk?desk.replace(/\/?$/,'/')+'?h='+r.code:'';
    handUI(`<div class="hmsg ok">${I('check')}<b>جاهز للاستلام على الكمبيوتر</b><span>افتح أداة المكتب واضغط «استلام من الجوال» وأدخل الرمز:</span></div><div class="hcode code" id="hCode">${h(HANDOFF.fmt(r.code))}</div><div class="row2"><button class="btn" id="hCopy">${I('copy')}نسخ الرمز</button>${link?`<button class="btn pri" id="hShare" data-link="${h(link)}">${I('send')}مشاركة الرابط</button>`:''}</div><p class="hnote">الرمز يعمل لمرة واحدة ويُحذف بعد الاستلام أو بعد 48 ساعة. الفحص يبقى محفوظاً على جوالك.</p>`)}
  catch(e){report('handoff',e);handUI(`<div class="hmsg warn">${I('wifi')}<b>تعذر الإرسال</b><span>${h(e.message||e)} — بياناتك محفوظة على الجوال.</span></div><div class="row2"><button class="btn pri" id="hRetry">إعادة المحاولة</button><button class="btn" id="hZip">${I('zip')}تنزيل ZIP</button></div>`)}
  finally{sending=false}}
async function handClick(e){const b=e.target.closest('button');if(!b)return;if(b.id==='hRetry')return sendDesk();if(b.id==='hZip'){close_('#hand');return exportZip()}
  if(b.id==='hCopy'){const c=$('#hCode').textContent;try{await navigator.clipboard.writeText(c);toast('تم نسخ الرمز')}catch(_){toast(c)}return}
  if(b.id==='hShare'){const l=b.dataset.link;try{if(navigator.share){await navigator.share({title:'فحص '+(S.job.client.name||''),text:'افتح على الكمبيوتر:',url:l});return}}catch(err){if(err.name==='AbortError')return}try{await navigator.clipboard.writeText(l);toast('تم نسخ الرابط')}catch(_){toast(l)}}}

async function importFile(f){
  if(f&&f.size>MAX_IMPORT_BYTES)return toast('حجم الملف يتجاوز الحد المسموح (250 MB)');
  toast('جارٍ الاستيراد…');let data,zip=null;try{await loadZip()}catch(e){return report('import',e)}
  try{if(/\.json$/i.test(f.name)||/json/.test(f.type))data=JSON.parse(await f.text());else{zip=await JSZip.loadAsync(f);const jf=zip.file(/(^|\/)field-data\.json$/i)[0]||zip.file(/\.json$/i)[0];if(!jf)throw 0;data=JSON.parse(await jf.async('string'))}}catch(e){return toast('ملف غير صالح')}
  if(data&&!Array.isArray(data)&&data.disciplines&&!data.items)return schemaImport(new File([JSON.stringify(data)],'hschema.json'));
  const items=Array.isArray(data)?data:(data.items||data.observations||data.data||[]),him=data.schema==='him-1';
  let targetId=uid(),replacing=false;
  if(data.job_id){
    const existing=await get('jobs',data.job_id);
    if(existing){
      const upd=await uiConfirm(`يوجد فحص مطابق على هذا الجهاز (${existing.no||existing.client.name||'بدون اسم'}).\nهل تريد تحديث الفحص الحالي أم استيراده كنسخة جديدة؟`,'فحص موجود مسبقاً',{okText:'تحديث الحالي',cancelText:'نسخة جديدة'});
      if(upd){
        targetId=existing.id;replacing=true;
        for(const oldO of await byJob('obs',targetId))await del('obs',oldO.id);
        for(const k of await keysByJob('photos',targetId))await delPhoto(k);
        for(const k of await keysByJob('thumbs',targetId))await del('thumbs',k);
      }
    }else targetId=data.job_id;
  }
  const pr=Object.assign({type:'فيلا'},data.property||{}),j={id:targetId,created:Date.now(),client:Object.assign({name:'مستورد',phone:''},data.client||{}),property:pr,no:data.job_no||'',date:(data.exported_at||'').slice(0,10)||today(),inspector:data.inspector||SET.name,rooms:[],done:[],naRooms:[],chk:{},na:{},seq:1};
  // Restore rooms_done, checked_ok, and N/A rooms/items cleanly
  if(Array.isArray(data.rooms_done)){
    data.rooms_done.forEach(rd=>{
      const fl=rd.floor||'الأرضي',rm=rd.room||'عام',k=rk(fl,rm);
      if(!j.rooms.some(r=>r.f===fl&&r.r===rm))j.rooms.push({f:fl,r:rm});
      if(rd.status==='na'){if(j.naRooms.indexOf(k)<0)j.naRooms.push(k)}
      else if(j.done.indexOf(k)<0)j.done.push(k);
      if(Array.isArray(rd.checked_ok)&&rd.checked_ok.length)j.chk[k]=rd.checked_ok.slice();
      if(Array.isArray(rd.na_items)&&rd.na_items.length)j.na[k]=rd.na_items.slice();
    });
  }
  S.job=j;const G=new Map();let n=0;
  const photosStamped=!!data.photos_stamped;
  for(const it of items){const floor=it.floor||'الأرضي',room=it.location||it.room||'عام',key=it.group_id||it.code||('i'+n++);
    if(!j.rooms.some(r=>r.f===floor&&r.r===room))j.rooms.push({f:floor,r:room});
    let o=G.get(key);if(!o){const defect=it.defect||'',fn=it.field_note!=null?it.field_note:(it.note||'');o={id:uid(),jobId:j.id,code:it.code||'',floor,room,category:it.sort_tag||it.tag||'عام',severity:SEVOK.indexOf(it.severity)>=0?it.severity:'',defect,note:defect&&fn.indexOf(defect)===0?fn.slice(defect.length).trim():fn,description:it.description||'',readings:it.readings||{},photos:[],stamped:photosStamped,taken_at:it.taken_at||new Date().toISOString()};
      if(it.recommendation||it.trade){o.recommendation=it.recommendation||'';o.trade=it.trade||'';o.discipline=it.discipline||HS.discOf(o.category);o.sbc=it.sbc||HS.sbcOf(o.discipline,o.defect);o.action=it.action||'';if(!o.description)o.description=descOfObs(o)}else autofill(o);G.set(key,o)}
    const fname=it.file||it.filename||it.photo||it.image;if(zip&&fname){const base=fname.split('/').pop(),zf=zip.file(fname)||zip.file(new RegExp('(^|/)'+base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$'))[0];
      if(zf){try{o.photos.push(await storePhoto(await blobPhoto(new Blob([await zf.async('arraybuffer')],{type:'image/jpeg'}))))}catch(e){}}}}
  let mx=0;const obs=[...G.values()];obs.forEach(o=>{const m=/(\d+)$/.exec(o.code);if(m)mx=Math.max(mx,+m[1])});obs.forEach(o=>{if(!o.code)o.code='DEF-'+String(++mx).padStart(2,'0')});j.seq=mx+1;
  if(!j.rooms.length)j.rooms=genRooms(pr.type,2,3,3);await put('jobs',j);for(const o of obs)await put('obs',o);
  await openJob(j.id);close_('#jobp');toast(`${replacing?'تم تحديث الفحص':'تم استيراد'} (${obs.length} ملاحظة)${him?'':' (V10)'}`);openList()}

/* Settings, Office Branding & Lists */
function renderLogoPreview(){
  const img=$('#logoPrev'),clr=$('#logoClr');
  if(img&&clr){
    if(SET.officeLogo){img.src=SET.officeLogo;img.hidden=false;clr.hidden=false}
    else{img.removeAttribute('src');img.hidden=true;clr.hidden=true}
  }
  const st=$('#stampPrev'),sc=$('#stampClr');
  if(st&&sc){
    if(SET.officeStamp){st.src=SET.officeStamp;st.hidden=false;sc.hidden=false}
    else{st.removeAttribute('src');st.hidden=true;sc.hidden=true}
  }
}
async function handleBrandFile(f,key,msg){
  if(!f)return;
  const u=URL.createObjectURL(f),im=new Image();
  try{
    await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error('decode'));im.src=u});
    const max=480,k=Math.min(1,max/Math.max(im.naturalWidth||1,im.naturalHeight||1));
    const cv=document.createElement('canvas');
    cv.width=Math.max(1,Math.round(im.naturalWidth*k));cv.height=Math.max(1,Math.round(im.naturalHeight*k));
    cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
    const dataUrl=cv.toDataURL('image/png');
    cv.width=cv.height=1;
    if(key==='cover'){setupCover=dataUrl;renderCoverPreview();toast('✓ تم حفظ صورة الواجهة');return}
    SET[key]=dataUrl;
    LS.set('set',SET);renderLogoPreview();toast(msg||'✓ تم الحفظ');
  }catch(_){toast('تعذر قراءة الصورة')}finally{URL.revokeObjectURL(u)}
}
function renderTplPhotoToggles(){
  const el=$('#tplPhotoToggles');if(!el||!HT)return;
  el.innerHTML=HT.list().filter(t=>t.photoRequiredConfigurable!==false).map(t=>`<label class="chk"><span>${h(t.name)}</span><input type="checkbox" data-tplreq="${h(t.id)}"${t.photoRequiredPerItem?' checked':''}></label>`).join('');
}
function renderSettings(){const f=$('#setForm');f.elements.officeName.value=SET.officeName||'';f.elements.name.value=SET.name||'';f.elements.sceNo.value=SET.sceNo||'';if(f.elements.phone)f.elements.phone.value=SET.phone||'';f.elements.sound.checked=!!SET.sound;f.elements.stamp.checked=SET.stamp!==false;renderLogoPreview();renderTplPhotoToggles();schemaInfo()}
function saveSettings(e){e.preventDefault();const f=e.target;SET.officeName=f.elements.officeName.value.trim();SET.name=f.elements.name.value.trim();SET.sceNo=f.elements.sceNo.value.trim();if(f.elements.phone)SET.phone=f.elements.phone.value.trim();SET.sound=f.elements.sound.checked;SET.stamp=f.elements.stamp.checked;LS.set('set',SET);toast('تم حفظ ملف الفاحص والإعدادات')}
function renderLibUpdateBanner(){
  const el=$('#libUpdBanner');if(!el||!HS.hasPendingUpdate)return;
  if(!HS.hasPendingUpdate()){el.hidden=true;return}
  el.hidden=false;
  el.innerHTML=`${I('dot')}<span style="flex:1">يتوفر تحديث للمكتبة الرسمية (163 ملاحظة). لن يتم استبدال قوائمك المخصصة تلقائياً.</span><button type="button" class="btn sm pri" id="bLibUpd">مراجعة ودمج</button>`;
}
async function handleLibUpdate(){
  const d=HS.getUpdateDiff?HS.getUpdateDiff():[];
  const msg=d.length?`التغييرات (${d.length}):\n`+d.slice(0,8).join('\n')+(d.length>8?'\n…':''):'تحديث المكتبة الرسمية (163 ملاحظة).';
  const merge=await uiConfirm(msg+'\n\nسيتم حفظ نسخة احتياطية من قائمتك الحالية تلقائياً قبل الدمج.','تحديث مكتبة الملاحظات؟',{okText:'حفظ نسخة ودمج',cancelText:'الإبقاء على قائمتي'});
  if(merge){HS.applyOfficialUpdate();schemaInfo();refresh();toast('✓ تم دمج المكتبة الرسمية (مع نسخة احتياطية)')}
  else{HS.dismissOfficialUpdate();toast('تم الإبقاء على قائمتك الحالية')}
  renderLibUpdateBanner();
}
function renderTplSheet(){
  if(!S.job||!HT)return;
  const tid=S.job.serviceType||'bait_alomoum',tpl=HT.get(tid);
  $('#tplTitle').textContent=tpl?tpl.name:'القالب';
  const req=HT.isPhotoRequired(tid),missList=HT.missingPhotoItems(S.job,S.obs);
  $('#tplSub').textContent=req?(missList.length?`بنود بلا صور: ${missList.length}`:'جميع البنود موثقة بالصور ✓'):'الصور اختيارية للبنود السليمة';
  $('#tplSwitchChips').innerHTML=HT.list().map(t=>`<button type="button" class="chip${t.id===tid?' on':''}" data-swpkg="${h(t.id)}">${h(t.name)}</button>`).join('');
  const warn=$('#tplWarn');
  if(warn){
    const revN=S.obs.filter(o=>HT.mapObs(o,tid).needsReview).length;
    warn.hidden=!revN;
    if(revN)warn.innerHTML=`${I('dot')}<span>${revN} ملاحظة مصنفة تحت «أخرى» وتحتاج مراجعة</span>`;
  }
  const secs=HT.sectionsOf(tid),soundPh=S.job.soundPhotos||{},naMap=S.job.naTemplateItems||{};
  $('#tplList').innerHTML=secs.map(s=>`<div class="tpl-sec-h">${h(s.name)}</div>`+(s.items||[]).map(it=>{
    const obsCount=S.obs.filter(o=>HT.mapObs(o,tid).itemId===it.id).length;
    const obsWithPh=S.obs.some(o=>HT.mapObs(o,tid).itemId===it.id&&o.photos&&o.photos.length);
    const sPhN=(soundPh[it.id]||[]).length;
    const naR=naMap[it.id]||'';
    const hasPh=obsWithPh||sPhN>0;
    const badge=naR?`<span class="tpl-badge na">غير جاهز: ${h(naR)}</span>`:obsCount?`<span class="tpl-badge ok">${obsCount} ملاحظة${hasPh?' 📷':''}</span>`:sPhN?`<span class="tpl-badge ok">سليم 📷 (${sPhN})</span>`:req?`<span class="tpl-badge miss">ناقص 📷</span>`:`<span class="tpl-badge na">بلا ملاحظة</span>`;
    return `<div class="tpl-row"><div class="tpl-row-main"><b>${h(it.name)}</b><small>${badge}</small></div><div class="tpl-row-act">${!it.isOther?`<button type="button" class="btn sm pri" data-sndcam="${h(it.id)}">${I('camera')}سليم+صورة</button><button type="button" class="btn sm ghost" data-tplna="${h(it.id)}">غير جاهز</button>`:''}</div></div>`;
  }).join('')).join('');
}
async function switchServiceType(newTid){
  if(!S.job||!HT||S.job.serviceType===newTid)return;
  const tpl=HT.get(newTid);if(!tpl)return;
  const pv=HT.previewSwitch(S.obs,newTid);
  const ok=await uiConfirm(`سيتم نقل ${pv.total} ملاحظة إلى «${tpl.name}»${pv.reviewCount?`، منها ${pv.reviewCount} تحتاج مراجعة`:''}.\nسيتم حفظ نسخة احتياطية تلقائية قبل التبديل ولا تُفقد أي نصوص أو صور.`,'تغيير نوع الخدمة؟',{okText:'تبديل القالب'});
  if(!ok)return;
  LS.set('jobBak.'+S.job.id,{at:Date.now(),job:plain(S.job),obs:plain(S.obs)});
  S.job.serviceType=newTid;LS.set('lastPkg',newTid);
  await touch();refresh();renderTplSheet();toast(`✓ تم التبديل إلى ${tpl.name}`);
}
function openTplSheet(){if(needJob())return;renderTplSheet();open_('#tplSheet')}
function schemaInfo(){const C=HS.get(),el=$('#schInfo');if(el)el.textContent=`${C.levels.length} مستويات · ${C.disciplines.length} تخصصات · ${HS.allItems().length} بند`+(localStorage.getItem('hschema')?' · معدّلة':' · الافتراضية')}
async function schemaImport(f){let o;try{o=HS.parseReply(await f.text())}catch(e){return toast(e.message,3500)}const E=HS.validate(o);if(E.length)return uiAlert(E.slice(0,8).join('\n'),'الملف فيه أخطاء');
  const nw=Object.assign(JSON.parse(JSON.stringify(HS.DEF)),o),D=HS.diff(HS.get(),nw);if(!D.length)return toast('نفس الإعدادات الحالية');
  if(!(await uiConfirm('التغييرات:\n'+D.slice(0,12).join('\n')+(D.length>12?'\n…':'')+'\n\nاعتماد القوائم الجديدة؟ (تُحفظ نسخة من الحالية تلقائياً)','تحديث قوائم الفحص',{okText:'اعتماد'})))return;
  const E2=HS.set(o);if(E2.length)return uiAlert(E2.join('\n'),'تعذر الحفظ');schemaInfo();refresh();toast('✓ تم تحديث القوائم')}
function schemaExport(){const b=new Blob([JSON.stringify(HS.get(),null,1)],{type:'application/json'});shareFile(b,'hschema.json')}

/* PWA Install Prompt (Chrome/Edge + iOS Safari guide) */
let deferredInstall=null;
const isStandalone=()=>window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
const isIosSafari=()=>/iphone|ipad|ipod/i.test(navigator.userAgent||'')&&/safari/i.test(navigator.userAgent||'')&&!/crios|fxios/i.test(navigator.userAgent||'');
function updateInstallBtn(){
  const btn=$('#bInstall');if(!btn)return;
  if(isStandalone()){btn.hidden=true;return}
  btn.hidden=!(deferredInstall||isIosSafari());
}
async function handleInstallClick(){
  if(deferredInstall){
    deferredInstall.prompt();
    const res=await deferredInstall.userChoice.catch(()=>({outcome:'dismissed'}));
    if(res&&res.outcome==='accepted'){deferredInstall=null;updateInstallBtn();toast('✓ تم تثبيت التطبيق على جهازك')}
    return;
  }
  if(isIosSafari()){
    await uiAlert('لتثبيت التطبيق على الآيفون والعمل بدون إنترنت:\n1. اضغط زر المشاركة (⬆) أسفل متصفح Safari.\n2. اختر «إضافة إلى الشاشة الرئيسية».\n3. اضغط «إضافة» بالأعلى.','تثبيت التطبيق على iOS');
  }
}

/* Wiring */
function bind(){const on=(s,ev,fn,ctx)=>{const el=$(s);if(el)el.addEventListener(ev,guard(ctx||(s+' '+ev),fn))};
  $$('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('.sheet').hidden=true));
  on('#bJob','click',()=>openJobPanel(false));on('#bTheme','click',()=>{theme(SET.theme==='dark'?'light':'dark');LS.set('set',SET)});
  on('#bImport','click',()=>$('#fImport').click());on('#fImport','change',e=>{const f=e.target.files[0];e.target.value='';if(f)importFile(f)});
  on('#bExportAll','click',exportAllJobs,'backup-all');
  on('#logoPick','click',()=>$('#fLogo').click());
  on('#fLogo','change',e=>{const f=e.target.files[0];e.target.value='';if(f)handleBrandFile(f,'officeLogo','✓ تم حفظ شعار المكتب')},'logo-upload');
  on('#logoClr','click',()=>{SET.officeLogo='';LS.set('set',SET);renderLogoPreview();toast('تمت إزالة الشعار')});
  on('#stampPick','click',()=>$('#fStamp').click());
  on('#fStamp','change',e=>{const f=e.target.files[0];e.target.value='';if(f)handleBrandFile(f,'officeStamp','✓ تم حفظ الختم')},'stamp-upload');
  on('#stampClr','click',()=>{SET.officeStamp='';LS.set('set',SET);renderLogoPreview();toast('تمت إزالة الختم')});
  on('#coverCam','click',()=>{const fc=$('#fCover');if(fc){fc.setAttribute('capture','environment');fc.click()}});
  on('#coverPick','click',()=>{const fc=$('#fCover');if(fc){fc.removeAttribute('capture');fc.click()}});
  on('#fCover','change',e=>{const f=e.target.files[0];e.target.value='';if(f)handleBrandFile(f,'cover')},'cover-upload');
  on('#coverClr','click',()=>{setupCover='';renderCoverPreview();toast('تمت إزالة صورة الواجهة')});
  on('#pkgChips','click',e=>{const b=e.target.closest('[data-pkg]');if(b){setupPkg=b.dataset.pkg;pkgChips()}});
  on('#pkgBtn','click',openTplSheet);
  on('#bSoundCam','click',openTplSheet);
  on('#tplClose','click',()=>close_('#tplSheet'));
  on('#tplSheet','click',async e=>{
    if(e.target.id==='tplSheet')return close_('#tplSheet');
    const sw=e.target.closest('[data-swpkg]');if(sw)return switchServiceType(sw.dataset.swpkg);
    const sc=e.target.closest('[data-sndcam]');if(sc){
      S.soundTarget=sc.dataset.sndcam;close_('#tplSheet');camStart();
      toast('التقط الصورة الآن لحفظ البند سليماً');
      if(!S.stream||!$('#vid').videoWidth)$('#fCam').click();
      return;
    }
    const na=e.target.closest('[data-tplna]');if(na&&HT&&S.job){
      const tid=na.dataset.tplna,reasons=(HT.lists().naReasons)||['مغلق / مقفل','لا توجد كهرباء','لا توجد مياه','أعمال جارية','تعذر الوصول'];
      const r=await pick('سبب عدم الجاهزية',reasons,null);
      if(r){S.job.naTemplateItems=S.job.naTemplateItems||{};S.job.naTemplateItems[tid]=r;await touch();refresh();renderTplSheet();toast('تم التعليم: غير جاهز للقياس')}
    }
  });
  on('#tplPhotoToggles','change',e=>{const id=e.target.dataset.tplreq;if(id&&HT){HT.setPhotoRequired(id,e.target.checked);refresh();toast('تم تحديث إعداد إلزام الصورة')}});
  on('#libUpdBanner','click',e=>{if(e.target.closest('#bLibUpd'))handleLibUpdate()});
  on('#bInstall','click',handleInstallClick,'pwa-install');
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;updateInstallBtn()});
  window.addEventListener('appinstalled',()=>{deferredInstall=null;updateInstallBtn()});
  updateInstallBtn();

  on('#jobList','click',jobsClick,'jobs');on('#typeChips','click',e=>{const b=e.target.closest('[data-type]');if(b){setupType=b.dataset.type;typeChips()}});
  on('#setupForm','submit',submitSetup);on('#dirChips','click',e=>{const b=e.target.closest('[data-dir]');if(b){setupDir=b.dataset.dir;dirChips(true)}});
  on('#roomList','click',roomsClick);on('#roomList','keydown',e=>{if(e.key==='Enter'&&e.target.dataset.in!=null){e.preventDefault();e.target.nextElementSibling.click()}});
  on('#chLoc','click',locPick);on('#cNext','click',nextRoom);on('#shutter','click',shoot,'capture');on('#bDone','click',openDone,'done');on('#bList','click',openList,'list');
  on('#camRetry','click',e=>{e.stopPropagation();camStart()});
  on('#camNative','click',e=>{e.stopPropagation();if(needJob())return;S.target='cap';$('#fCam').click()});
  on('#camPickAlt','click',e=>{e.stopPropagation();if(needJob())return;S.target='cap';$('#fPick').click()});
  on('#strip','click',async e=>{const an=e.target.closest('[data-anno]');if(an)return annoOpen(an.dataset.anno);const vi=e.target.closest('[data-vi]');if(vi)return viewPending(+vi.dataset.vi);const b=e.target.closest('[data-rmph]');if(b)rmPending(b.dataset.rmph);else if(e.target.closest('#stClr')){if(await uiConfirm('هل تريد تجاهل الصور الملتقطة غير المحفوظة؟','تجاهل الصور',{okText:'تجاهل',danger:true}))discard()}});
  on('#cTorch','click',torch);on('#c1x','click',()=>setZoom(1));
  on('#zPill','click',e=>{const b=e.target.closest('[data-z]');if(b){e.stopPropagation();setZoom(+b.dataset.z)}});
  on('#cPick','click',()=>{if(needJob())return;S.target='cap';$('#fPick').click()});
  const onFiles=async e=>{const fs=[].slice.call(e.target.files);e.target.value='';let ok=0;for(const f of fs){try{await addShot(await blobPhoto(f));ok++}catch(err){toast('تعذر قراءة الصورة')}}if(ok>1)toast(`أضيفت ${ok} صور`)};
  on('#fCam','change',onFiles);on('#fPick','change',onFiles);
  let pz=null,pinched=false;const vw=$('#vwrap'),dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  vw.addEventListener('touchstart',e=>{if(e.touches.length===2){pz={d:dist(e.touches),z:S.zoom};pinched=true}else if(e.touches.length===1&&!pz)pinched=false},{passive:true});
  vw.addEventListener('touchmove',e=>{if(pz&&e.touches.length===2)setZoom(pz.z*dist(e.touches)/pz.d)},{passive:true});vw.addEventListener('touchend',e=>{if(!e.touches.length)pz=null});
  vw.addEventListener('click',guard('capture(tap)',e=>{if(pinched||e.target.closest('.vtools,.nocam button,#okMark'))return;return shoot()}));
  on('#sheet','click',e=>{if(e.target.id==='sheet')closeSheet();else return sheetClick(e)},'sheet');
  on('#sBack','click',closeSheet);on('#sDel','click',delObs,'delete');on('#bUndo','click',doUndo,'undo');on('#sSave','click',()=>saveObs(''),'save');on('#sSaveTop','click',()=>saveObs(''),'save-top');on('#sSaveEdit','click',()=>saveObs(''),'save-edit');
  on('#sNote','keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveObs('')}});
  on('#sCatSearch','input',renderSheet,'cat-search');
  on('#sReadToggle','click',()=>{S.readOpen=!S.readOpen;$('#sReadBox').hidden=!S.readOpen;$('#sReadToggle').classList.toggle('on',S.readOpen);if(S.readOpen)$('#sReadVal').focus()});
  on('#sEngToggle','click',()=>{S.engOpen=!S.engOpen;$('#sEngBox').hidden=!S.engOpen;$('#sEngToggle').classList.toggle('on',S.engOpen);if(S.engOpen)$('#sDesc').focus()});
  on('#sReadLbl','input',updateReadHint);on('#sReadVal','input',updateReadHint);
  on('#sDesc','input',e=>{e.target.dataset.dirty='1'});
  on('#sRec','input',e=>{e.target.dataset.dirty='1'});

  if(SR){
    $('#sDetailMic').hidden=false;$('#sNoteMic').hidden=false;
    on('#sDetailMic','click',()=>toggleSpeech($('#sDetailMic'),$('#sDetail')),'mic-detail');
    on('#sNoteMic','click',()=>toggleSpeech($('#sNoteMic'),$('#sNote')),'mic-note');
  }

  on('#gViewTabs','click',e=>{const b=e.target.closest('[data-gview]');if(b)setListView(b.dataset.gview)});
  on('#gRoomsBody','click',roomsMatrixClick,'rooms-matrix');
  on('#gEngBody','click',e=>{const b=e.target.closest('[data-eng-xlsx]');if(!b)return;if(b.dataset.engXlsx==='exp')return exportJobXlsx();if(b.dataset.engXlsx==='imp')return $('#fXlsx').click()},'eng-xlsx');
  on('#gList','click',listClick);on('#gSearch','input',renderList,'search');
  on('#gSevFilter','click',e=>{const b=e.target.closest('[data-fsev]');if(!b)return;S.sevFilter=b.dataset.fsev;$$('#gSevFilter .seg').forEach(x=>x.classList.toggle('on',x===b));renderList()});
  on('#rXlsxExp','click',exportJobXlsx,'xlsx-job-exp');on('#rXlsxImp','click',()=>$('#fXlsx').click());on('#fXlsx','change',e=>{const f=e.target.files[0];e.target.value='';if(f)return importJobXlsx(f)},'xlsx-job-imp');
  on('#schXlsxExp','click',exportSchemaXlsx,'xlsx-sch-exp');on('#schXlsxImp','click',()=>$('#fSchXlsx').click());on('#fSchXlsx','change',e=>{const f=e.target.files[0];e.target.value='';if(f)return importSchemaXlsx(f)},'xlsx-sch-imp');
  on('#rReport','click',openReport,'report');on('#repClose','click',()=>close_('#repSheet'));
  on('#repPdf','click',exportReportPdf,'report-pdf');on('#repPrint','click',printReport,'report-print');on('#repHtml','click',exportReportHtml,'report-html');
  on('#chkSheet','click',e=>{if(e.target.id==='chkSheet')close_('#chkSheet');else return chkSheetClick(e)},'checklist');
  on('#locSheet','click',e=>{if(e.target.id==='locSheet')close_('#locSheet');else return locSheetClick(e)},'loc-switch');
  on('#locNewIn','keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#locNewAdd').click()}});
  on('#vClose','click',vClose);on('#vRotate','click',vRotate,'rotate');on('#vDraw','click',annoOpen,'anno');
  on('#aUndo','click',()=>{if(AN){AN.strokes.pop();annoDraw()}});
  on('#aClear','click',()=>{if(AN){AN.strokes=[];annoDraw()}});
  on('#aCancel','click',annoClose);on('#aSave','click',annoSave,'anno-save');annoBind();on('#vDel','click',vDel);
  let vt;on('#vTrack','scroll',()=>{cancelAnimationFrame(vt);vt=requestAnimationFrame(()=>S.vw&&vIdx())});

  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(!$('#anno').hidden)return annoClose();
      if(!$('#viewer').hidden)return vClose();
      if(!$('#repSheet').hidden)return close_('#repSheet');
      if(!$('#chkSheet').hidden)return close_('#chkSheet');
      if(!$('#locSheet').hidden)return close_('#locSheet');
      if(!$('#sheet').hidden)return closeSheet();
      if(!$('#hand').hidden)return close_('#hand');
      if(!$('#list').hidden)return close_('#list');
      if(!$('#jobp').hidden)return close_('#jobp');
    }
  });
  window.addEventListener('beforeunload',e=>{if(S.pending&&S.pending.photos.length&&!S.pending.editId){e.preventDefault();e.returnValue=''}});

  on('#rZip','click',exportZip,'export');on('#schImp','click',()=>$('#fSchema').click());on('#fSchema','change',e=>{const f=e.target.files[0];e.target.value='';if(f)return schemaImport(f)},'schema-import');on('#schExp','click',schemaExport,'schema-export');
  on('#schReset','click',async()=>{if(!(await uiConfirm('ترجع القوائم الافتراضية؟ (تُحفظ نسخة من الحالية تلقائياً)','استعادة الافتراضي',{okText:'استعادة'})))return;HS.reset();schemaInfo();refresh();toast('رجعت القوائم الافتراضية')});
  on('#cChk','click',chkOpen,'checklist');on('#vOrig','click',vOrig,'orig');on('#rSend','click',sendDesk,'handoff');on('#hBody','click',handClick,'handoff-ui');on('#hClose','click',()=>close_('#hand'));
  on('#setForm','submit',saveSettings);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)camStop();else if(S.job)camStart()});
}
async function init(){theme(SET.theme);$$('i[data-i]').forEach(e=>e.outerHTML=I(e.dataset.i));if(HT)await HT.init();bind();
  try{DB=await idb()}catch(e){report('db-open (التصفح الخاص؟)',e);return}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  const last=LS.get('lastJob',null);if(!(last&&await openJob(last))){const jobs=await all('jobs');if(jobs.length)await openJob(jobs.sort((a,b)=>b.created-a.created)[0].id);else{refresh();openJobPanel(true)}}
  if(S.job)camStart();
  renderUnsentAlert(true).catch(()=>{});
  if('serviceWorker' in navigator&&location.protocol!=='file:'){const had=!!navigator.serviceWorker.controller;let reloaded=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!reloaded&&!S.pending){reloaded=true;location.reload()}});
    navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update&&r.update()).catch(()=>{})}}
window.HIM={S,buildZip,exportAllJobs,openJob,importFile,exportJobXlsx,importJobXlsx,exportSchemaXlsx,importSchemaXlsx,exportReportPdf,viewer,loadZip,sendDesk,unsent,VER};
init().catch(e=>report('init',e));
