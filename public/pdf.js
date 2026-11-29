/* HIM Client-Side Multi-Page Arabic PDF Generator (zero external deps, 100% offline).
   Renders crisp RTL A4 canvases (with native Arabic shaping + photos) and packages them into a standard PDF 1.4 binary. */
(function(){
'use strict';

const A4_W=1240,A4_H=1754,PT_W=595.28,PT_H=841.89,M=64,CW=A4_W-M*2;
const FONT='"SF Pro Arabic","SF Pro Text","Geeza Pro","Segoe UI",Tahoma,Arial,sans-serif';
const enc=new TextEncoder();

function roundRect(ctx,x,y,w,h,r,fill,stroke){
  ctx.beginPath();
  ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}
}

function wrap(ctx,text,maxW){
  const paras=String(text||'').split(/\r?\n/),out=[];
  for(const p of paras){
    if(!p.trim()){out.push('');continue}
    const words=p.split(/\s+/);
    let line='';
    for(const w of words){
      const test=line?line+' '+w:w;
      if(ctx.measureText(test).width<=maxW){line=test}
      else{
        if(line)out.push(line);
        if(ctx.measureText(w).width<=maxW){line=w}
        else{
          let part='';
          for(const ch of w){
            if(ctx.measureText(part+ch).width>maxW){out.push(part);part=ch}
            else part+=ch;
          }
          line=part;
        }
      }
    }
    if(line)out.push(line);
  }
  return out;
}

function drawRtlLines(ctx,lines,xRight,yStart,lh,color,font){
  ctx.save();
  ctx.font=font;ctx.fillStyle=color;ctx.direction='rtl';ctx.textAlign='right';ctx.textBaseline='top';
  let y=yStart;
  for(const ln of lines){
    if(ln)ctx.fillText(ln,xRight,y);
    y+=lh;
  }
  ctx.restore();
  return y;
}

function loadImg(src){
  return new Promise(res=>{
    if(!src)return res(null);
    const im=new Image();
    im.onload=()=>res(im);
    im.onerror=()=>res(null);
    im.src=src;
  });
}

function canvasToJpegBytes(cv){
  return new Promise((res,rej)=>{
    const done=blob=>{
      if(!blob)return rej(new Error('JPEG encode failed'));
      blob.arrayBuffer().then(ab=>res(new Uint8Array(ab)),rej);
    };
    if(cv.toBlob)cv.toBlob(done,'image/jpeg',0.84);
    else{
      try{
        const b64=cv.toDataURL('image/jpeg',0.84).split(',')[1];
        const bin=atob(b64),u8=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
        res(u8);
      }catch(e){rej(e)}
    }
  });
}

function buildPdfBlob(jpegPages){
  const parts=[],offsets=[];
  let pos=0;
  const pushBytes=u8=>{parts.push(u8);pos+=u8.length};
  const pushStr=s=>pushBytes(enc.encode(s));

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const n=jpegPages.length;
  // Object layout: 1=Catalog, 2=Pages, then per page i (base=3+i*3): +0=Page, +1=Contents, +2=Image
  const kids=[];
  for(let i=0;i<n;i++)kids.push(`${3+i*3} 0 R`);

  const startObj=id=>{offsets[id]=pos;pushStr(`${id} 0 obj\n`)};
  const endObj=()=>pushStr('\nendobj\n');

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  startObj(2);
  pushStr(`<< /Type /Pages /Kids [ ${kids.join(' ')} ] /Count ${n} >>`);
  endObj();

  for(let i=0;i<n;i++){
    const pgId=3+i*3,cntId=pgId+1,imgId=pgId+2;
    const img=jpegPages[i];
    const streamCmd=`q ${PT_W.toFixed(2)} 0 0 ${PT_H.toFixed(2)} 0 0 cm /Im0 Do Q`;

    startObj(pgId);
    pushStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PT_W.toFixed(2)} ${PT_H.toFixed(2)}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>`);
    endObj();

    startObj(cntId);
    pushStr(`<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}\nendstream`);
    endObj();

    startObj(imgId);
    pushStr(`<< /Type /XObject /Subtype /Image /Width ${A4_W} /Height ${A4_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`);
    pushBytes(img);
    pushStr('\nendstream');
    endObj();
  }

  const totalObjs=2+n*3;
  const xrefPos=pos;
  pushStr(`xref\n0 ${totalObjs+1}\n0000000000 65535 f \n`);
  for(let id=1;id<=totalObjs;id++){
    pushStr(String(offsets[id]).padStart(10,'0')+' 00000 n \n');
  }
  pushStr(`trailer\n<< /Size ${totalObjs+1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}

async function renderReportPdf({job,obs,prog,intro,legal,inspector,sevLabel,fmtRead,evalRead,descOf,sbcOf,getPhotoUrl}){
  const pages=[];
  let cv=null,ctx=null,y=0;

  const newPage=()=>{
    cv=document.createElement('canvas');
    cv.width=A4_W;cv.height=A4_H;
    ctx=cv.getContext('2d');
    ctx.fillStyle='#FFFFFF';
    ctx.fillRect(0,0,A4_W,A4_H);
    // Top thin header stripe
    ctx.fillStyle='#007AFF';
    ctx.fillRect(0,0,A4_W,10);
    ctx.save();
    ctx.font=`600 18px ${FONT}`;ctx.fillStyle='#6C6C70';ctx.direction='rtl';ctx.textAlign='right';ctx.textBaseline='top';
    ctx.fillText(`تقرير الفحص العقاري — ${job.no||'HIM'}`,A4_W-M,26);
    ctx.textAlign='left';ctx.direction='ltr';
    ctx.fillText(job.date||'',M,26);
    ctx.restore();
    ctx.strokeStyle='#E5E5EA';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(M,58);ctx.lineTo(A4_W-M,58);ctx.stroke();
    y=80;
    pages.push({cv,ctx});
  };

  const ensureSpace=need=>{
    if(!cv||y+need>A4_H-72)newPage();
  };

  newPage();

  // Cover Banner Card
  roundRect(ctx,M,y,CW,210,16,'#F2F2F7','#D1D5DB');
  drawRtlLines(ctx,['تقرير الفحص العقاري الميداني'],A4_W-M-24,y+22,38,'#000000',`700 32px ${FONT}`);
  const metaRows=[
    `رقم الفحص: ${job.no||'—'}   ·   نوع العقار: ${job.property.type||'—'}   ·   التاريخ: ${job.date||'—'}`,
    `العميل: ${job.client.name||'—'}   ·   الموقع: ${[job.property.city,job.property.district].filter(Boolean).join(' - ')||'—'}`,
    `المفتش: ${inspector||'—'}   ·   الغرف المفحوصة: ${prog[0]} من ${prog[1]}`
  ];
  drawRtlLines(ctx,metaRows,A4_W-M-24,y+76,34,'#3C3C43',`500 21px ${FONT}`);
  y+=228;

  // KPI strip
  const cHigh=obs.filter(o=>o.severity==='high').length;
  const cMed=obs.filter(o=>o.severity==='medium').length;
  const cLow=obs.filter(o=>o.severity==='low').length;
  const kpis=[
    ['إجمالي الملاحظات',String(obs.length),'#007AFF'],
    ['خطورة عالية',String(cHigh),'#FF3B30'],
    ['خطورة متوسطة',String(cMed),'#FF9500'],
    ['خطورة منخفضة',String(cLow),'#34C759']
  ];
  const kw=(CW-36)/4;
  kpis.forEach((k,idx)=>{
    const kx=A4_W-M-(idx+1)*kw-idx*12;
    roundRect(ctx,kx,y,kw,86,12,'#FFFFFF','#E5E5EA');
    ctx.save();ctx.direction='rtl';ctx.textAlign='center';ctx.textBaseline='top';
    ctx.font=`600 18px ${FONT}`;ctx.fillStyle='#6C6C70';ctx.fillText(k[0],kx+kw/2,y+14);
    ctx.font=`700 30px ${FONT}`;ctx.fillStyle=k[2];ctx.fillText(k[1],kx+kw/2,y+42);
    ctx.restore();
  });
  y+=108;

  // Intro
  ctx.font=`400 20px ${FONT}`;
  const introLns=wrap(ctx,intro,CW-40);
  const introH=introLns.length*30+24;
  ensureSpace(introH);
  roundRect(ctx,M,y,CW,introH,12,'#F9FAFB','#E5E5EA');
  drawRtlLines(ctx,introLns,A4_W-M-20,y+14,30,'#3C3C43',`400 20px ${FONT}`);
  y+=introH+22;

  // Section heading
  ensureSpace(50);
  drawRtlLines(ctx,[`الملاحظات المرصودة (${obs.length})`],A4_W-M,y,34,'#000000',`700 25px ${FONT}`);
  y+=44;

  // Observations
  for(const o of obs){
    const sLabel=sevLabel(o.severity)||'';
    const sevCol=o.severity==='high'?'#FF3B30':o.severity==='medium'?'#FF9500':o.severity==='low'?'#34C759':'#6C6C70';
    const dn=o.discipline||'',sbc=o.sbc||sbcOf(dn)||'';
    const headTxt=`${o.code}  ·  ${o.floor} › ${o.room}  ·  ${o.category}${sbc?' ('+sbc+')':''}${sLabel?'  ['+sLabel+']':''}`;
    const titleTxt=`${o.defect||o.category}${o.note?' — '+o.note:''}`;
    const rd=fmtRead(o.readings),ev=rd?evalRead(o.readings):null;
    const desc=descOf(o);

    ctx.font=`700 22px ${FONT}`;const titleLns=wrap(ctx,titleTxt,CW-44);
    ctx.font=`400 19px ${FONT}`;
    const descLns=desc?wrap(ctx,'الوصف الهندسي: '+desc,CW-44):[];
    const rdLns=rd?wrap(ctx,'قراءة القياس: '+rd+(ev?' — '+ev.text:''),CW-44):[];
    const recTxt=o.recommendation?('التوصية: '+o.recommendation+(o.action?' ['+o.action+']':'')+(o.trade?' ('+o.trade+')':'')):'';
    const recLns=recTxt?wrap(ctx,recTxt,CW-44):[];

    const phUrls=[];
    for(let i=0;i<Math.min(o.photos.length,4);i++){
      const u=await getPhotoUrl(o.photos[i]);
      if(u)phUrls.push(u);
    }
    const imgs=(await Promise.all(phUrls.map(loadImg))).filter(Boolean);
    const imgRows=imgs.length?Math.ceil(imgs.length/2):0;
    const imgH=imgRows?imgRows*230+(imgRows-1)*12+12:0;

    const cardH=24+30+titleLns.length*30+(descLns.length?descLns.length*27+6:0)+(rdLns.length?rdLns.length*27+6:0)+(recLns.length?recLns.length*27+6:0)+imgH+22;
    ensureSpace(Math.min(cardH,A4_H-160));

    roundRect(ctx,M,y,CW,cardH,14,'#FFFFFF','#D1D5DB');
    // Left/Right accent bar on right edge for RTL severity
    ctx.fillStyle=sevCol;
    ctx.fillRect(A4_W-M-8,y+10,8,cardH-20);

    let cy=y+18;
    drawRtlLines(ctx,[headTxt],A4_W-M-24,cy,28,sevCol,`700 18px ${FONT}`);
    cy+=32;
    cy=drawRtlLines(ctx,titleLns,A4_W-M-24,cy,30,'#000000',`700 22px ${FONT}`);
    if(descLns.length){cy+=4;cy=drawRtlLines(ctx,descLns,A4_W-M-24,cy,27,'#3C3C43',`400 19px ${FONT}`)}
    if(rdLns.length){cy+=4;cy=drawRtlLines(ctx,rdLns,A4_W-M-24,cy,27,'#0062CC',`600 19px ${FONT}`)}
    if(recLns.length){cy+=4;cy=drawRtlLines(ctx,recLns,A4_W-M-24,cy,27,'#111827',`500 19px ${FONT}`)}

    if(imgs.length){
      cy+=12;
      const pw=(CW-56)/2,ph=224;
      for(let i=0;i<imgs.length;i++){
        const col=i%2,row=Math.floor(i/2);
        const ix=A4_W-M-24-pw*(col+1)-col*12,iy=cy+row*(ph+12);
        const im=imgs[i],sc=Math.min(pw/im.width,ph/im.height);
        const dw=im.width*sc,dh=im.height*sc;
        roundRect(ctx,ix,iy,pw,ph,10,'#F2F2F7','#E5E5EA');
        ctx.drawImage(im,ix+(pw-dw)/2,iy+(ph-dh)/2,dw,dh);
      }
    }
    y+=cardH+16;
  }

  // Legal Footer Block
  ctx.font=`400 17px ${FONT}`;
  const legalLns=wrap(ctx,legal,CW-40);
  const legalH=54+legalLns.length*24;
  ensureSpace(legalH);
  roundRect(ctx,M,y,CW,legalH,12,'#F2F2F7','#E5E5EA');
  drawRtlLines(ctx,['نطاق الفحص وإخلاء المسؤولية'],A4_W-M-20,y+14,28,'#000000',`700 20px ${FONT}`);
  drawRtlLines(ctx,legalLns,A4_W-M-20,y+46,24,'#6C6C70',`400 17px ${FONT}`);

  // Add page numbers & encode JPEGs
  const total=pages.length;
  const jpegs=[];
  for(let i=0;i<total;i++){
    const c=pages[i].ctx;
    c.save();
    c.font=`500 17px ${FONT}`;c.fillStyle='#6C6C70';c.direction='rtl';c.textAlign='center';c.textBaseline='bottom';
    c.fillText(`صفحة ${i+1} من ${total}`,A4_W/2,A4_H-24);
    c.restore();
    jpegs.push(await canvasToJpegBytes(pages[i].cv));
  }
  return buildPdfBlob(jpegs);
}

window.PDF_IO={renderReportPdf};
})();
