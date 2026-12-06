/* HTEMPLATES — Data-driven service packages & 163-note mapping (offline-first, zero hardcoded item lists) */
(function(){
'use strict';
const CFG_KEY='him.tplCfg',CUSTOM_KEY='him.tplCustom';
const ls={
  get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
};

let TPLS=[],MAP={byCode:{},lists:{}},LOADED=false,LOAD_P=null;

function applyOverrides(){
  const cfg=ls.get(CFG_KEY,{});
  const custom=ls.get(CUSTOM_KEY,[]);
  const all=TPLS.concat(Array.isArray(custom)?custom:[]);
  return all.map(t=>{
    const o=Object.assign({},t);
    if(cfg[o.id]){
      if(typeof cfg[o.id].photoRequiredPerItem==='boolean')o.photoRequiredPerItem=cfg[o.id].photoRequiredPerItem;
    }
    return o;
  });
}

async function init(injectedTpls,injectedMap){
  if(injectedTpls){TPLS=injectedTpls;MAP=injectedMap||{byCode:{},lists:{}};LOADED=true;return}
  if(LOADED)return;
  if(LOAD_P)return LOAD_P;
  LOAD_P=(async()=>{
    try{
      const [tr,mr]=await Promise.all([fetch('ayen-templates.json'),fetch('ayen-mapping.json')]);
      if(tr.ok)TPLS=await tr.json();
      if(mr.ok)MAP=await mr.json();
      LOADED=true;
    }catch(e){
      console.warn('HTEMPLATES load fallback',e);
    }
  })();
  return LOAD_P;
}

function list(){return applyOverrides()}
function get(id){const L=list();return L.find(t=>t.id===id)||L.find(t=>t.id==='bait_alomoum')||L[0]||null}
function sectionsOf(id){
  const t=get(id);if(!t)return [];
  if(t.sharedItemsWith){const parent=get(t.sharedItemsWith);if(parent&&Array.isArray(parent.sections))return parent.sections}
  return Array.isArray(t.sections)?t.sections:[];
}
function flatItemsOf(id){
  const out=[];
  sectionsOf(id).forEach(s=>(s.items||[]).forEach(it=>out.push(Object.assign({section:s.name},it))));
  return out;
}
function isPhotoRequired(id){const t=get(id);return !!(t&&t.photoRequiredPerItem)}
function setPhotoRequired(id,val){
  const t=get(id);if(!t||t.photoRequiredConfigurable===false)return false;
  const cfg=ls.get(CFG_KEY,{});cfg[id]=Object.assign({},cfg[id],{photoRequiredPerItem:!!val});
  return ls.set(CFG_KEY,cfg);
}

function istilamRoute(obs,fallbackName){
  const rm=String((obs&&(obs.room||obs.location))||'');
  const fl=String((obs&&obs.floor)||'');
  const cat=String((obs&&(obs.category||obs.item))||'');
  const isBath=/دورة|دورات|حمام/.test(rm);
  const isRoof=/سطح/.test(rm)||/سطح/.test(fl);
  const isExt=/فناء|حوش|واجه|سور|مواقف|كراج|بلكون|شرف|خارج/.test(rm)||/الموقع العام/.test(fl);

  if(cat==='الجدران')return isBath?'حوائط دورات المياه':isRoof?'حوائط السطح':isExt?'الحوائط الخارجية':'الحوائط الداخلية';
  if(cat==='الأسقف')return isBath?'أسقف دورات المياه':'الأسقف الداخلية';
  if(cat==='البلاط')return isBath?'أرضيات دورات المياه':isRoof?'أرضيات السطح':isExt?'الأرضيات الخارجية':'الأرضيات الداخلية';
  if(cat==='الوزرات')return (isExt||isRoof)?'النعلات الخارجية':'النعلات الداخلية';
  if(cat==='الأبواب الداخلية')return isBath?'أبواب دورات المياه':(isExt||isRoof)?'الأبواب الخارجية':'الأبواب الداخلية';
  if(cat==='الإنارة')return (isExt||isRoof)?'الإنارة الخارجية':'الإنارة الداخلية';
  if(cat==='لوحة التوزيع والقواطع')return /مدخل|قبو|خدمات|كهرباء/.test(rm)?'لوحة الكهرباء الرئيسية':'لوحات الكهرباء الفرعية';
  if(cat==='الخزانات والمضخة')return isRoof?'مضخة الخزان العلوي':'مضخة الخزان الأرضي';
  return fallbackName;
}

function mapKeyFor(tplId){
  if(tplId==='ayen_basic')return 'ayen_basic';
  if(tplId==='ayen_detailed')return 'ayen_detailed';
  if(tplId==='istilam_1'||tplId==='istilam_2')return 'istilam';
  return null;
}

function findOtherItem(tplId,prefSec){
  const secs=sectionsOf(tplId);
  const norm=s=>String(s||'').trim();
  if(prefSec){
    const s=secs.find(x=>norm(x.name)===norm(prefSec));
    const it=s&&(s.items||[]).find(i=>i.isOther);
    if(it)return Object.assign({section:s.name},it);
  }
  for(const s of secs){
    const it=(s.items||[]).find(i=>i.isOther);
    if(it)return Object.assign({section:s.name},it);
  }
  const first=flatItemsOf(tplId)[0];
  return first||null;
}

function mapObs(obs,tplId){
  const tid=tplId||'bait_alomoum';
  const items=flatItemsOf(tid);
  if(!items.length)return {itemId:'',itemName:obs.category||'',section:'',needsReview:false};

  const manualId=obs&&obs.ayenItemByTemplate&&obs.ayenItemByTemplate[tid];
  if(manualId){
    const hit=items.find(i=>i.id===manualId);
    if(hit)return {itemId:hit.id,itemName:hit.name,section:hit.section,needsReview:!!hit.isOther,manual:true};
  }

  if(tid==='bait_alomoum'){
    const hit=items.find(i=>i.name===obs.category);
    if(hit)return {itemId:hit.id,itemName:hit.name,section:hit.section,needsReview:false};
    return {itemId:'',itemName:obs.category||'',section:'',needsReview:false};
  }

  const mk=mapKeyFor(tid);
  const code=obs.noteCode||(window.HSCHEMA&&window.HSCHEMA.codeOf?window.HSCHEMA.codeOf(obs.category,obs.defect):'');
  const entry=code&&MAP.byCode?MAP.byCode[code]:null;
  if(entry&&mk&&entry[mk]){
    const m=entry[mk];
    let targetName=m.item;
    if(mk==='istilam'&&m.route)targetName=istilamRoute(obs,m.item);
    const hit=items.find(i=>i.name===targetName&&(!m.sec||i.section===m.sec))||items.find(i=>i.name===targetName);
    if(hit){
      const rev=!!hit.isOther||m.conf==='أخرى'||m.conf==='غير مؤكد';
      return {itemId:hit.id,itemName:hit.name,section:hit.section,needsReview:rev};
    }
  }

  const oth=findOtherItem(tid,entry&&mk&&entry[mk]&&entry[mk].sec);
  return {itemId:oth?oth.id:'',itemName:oth?oth.name:'أخرى',section:oth?oth.section:'',needsReview:true};
}

function previewSwitch(obsList,newTplId){
  let reviewCount=0;
  (obsList||[]).forEach(o=>{
    const m=mapObs(o,newTplId);
    if(m.needsReview)reviewCount++;
  });
  return {total:(obsList||[]).length,reviewCount};
}

function missingPhotoItems(job,obsList){
  const tid=(job&&job.serviceType)||'bait_alomoum';
  if(!isPhotoRequired(tid))return [];
  const items=flatItemsOf(tid);
  const soundPh=(job&&job.soundPhotos)||{};
  const naMap=(job&&job.naTemplateItems)||{};
  const missing=[];
  for(const it of items){
    if(it.isOther)continue;
    if(naMap[it.id])continue;
    const hasSoundPh=Array.isArray(soundPh[it.id])&&soundPh[it.id].length>0;
    const hasObsPh=(obsList||[]).some(o=>{
      const m=mapObs(o,tid);
      return m.itemId===it.id&&Array.isArray(o.photos)&&o.photos.length>0;
    });
    if(!hasSoundPh&&!hasObsPh)missing.push(it);
  }
  return missing;
}

function lists(){return MAP.lists||{}}

window.HTEMPLATES={init,list,get,sectionsOf,flatItemsOf,isPhotoRequired,setPhotoRequired,mapObs,previewSwitch,missingPhotoItems,lists};
})();
