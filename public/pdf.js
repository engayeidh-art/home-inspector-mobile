/* HIM Client-Side Multi-Page Arabic PDF Generator (zero external deps, 100% offline).
   Streams one A4 canvas at a time into JPEG bytes to stay mobile-RAM safe, renders ALL observation photos
   with clean multi-page pagination, office identity/logo, N/A items, and a formal engineer sign-off block. */
(function(){
'use strict';

const A4_W=1240,A4_H=1754,PT_W=595.28,PT_H=841.89,M=64,CW=A4_W-M*2,BOTTOM_PAD=76;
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
    if(cv.toBlob)cv.toBlob(done,'image/jpeg',0.82);
    else{
      try{
        const b64=cv.toDataURL('image/jpeg',0.82).split(',')[1];
        const bin=atob(b64),u8=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
        res(u8);
      }catch(e){rej(e)}
    }
  });
}

function pdfEsc(s){
  return String(s||'').replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
}

function buildPdfBlob(jpegPages){
  const parts=[],offsets=[];
  let pos=0;
  const pushBytes=u8=>{parts.push(u8);pos+=u8.length};
  const pushStr=s=>pushBytes(enc.encode(s));

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const n=jpegPages.length;
  // Object layout: 1=Catalog, 2=Pages, 3=Helvetica Font, then per page i (base=4+i*3): +0=Page, +1=Contents, +2=Image
  const kids=[];
  for(let i=0;i<n;i++)kids.push(`${4+i*3} 0 R`);

  const startObj=id=>{offsets[id]=pos;pushStr(`${id} 0 obj\n`)};
  const endObj=()=>pushStr('\nendobj\n');

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  startObj(2);
  pushStr(`<< /Type /Pages /Kids [ ${kids.join(' ')} ] /Count ${n} >>`);
  endObj();

  startObj(3);
  pushStr('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  endObj();

  for(let i=0;i<n;i++){
    const pgId=4+i*3,cntId=pgId+1,imgId=pgId+2;
    const img=jpegPages[i];
    const lbl=`Page ${i+1} / ${n}`;
    const lblX=Math.max(20,(PT_W-lbl.length*4.6)/2).toFixed(2);
    const streamCmd=`q ${PT_W.toFixed(2)} 0 0 ${PT_H.toFixed(2)} 0 0 cm /Im0 Do Q\nBT /F1 9 Tf 0.42 0.42 0.44 rg ${lblX} 16 Td (${pdfEsc(lbl)}) Tj ET`;

    startObj(pgId);
    pushStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PT_W.toFixed(2)} ${PT_H.toFixed(2)}] /Resources << /XObject << /Im0 ${imgId} 0 R >> /Font << /F1 3 0 R >> >> /Contents ${cntId} 0 R >>`);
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

  const totalObjs=3+n*3;
  const xrefPos=pos;
  pushStr(`xref\n0 ${totalObjs+1}\n0000000000 65535 f \n`);
  for(let id=1;id<=totalObjs;id++){
    pushStr(String(offsets[id]).padStart(10,'0')+' 00000 n \n');
  }
  pushStr(`trailer\n<< /Size ${totalObjs+1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}

async function renderReportPdf({
  job,obs,prog,intro,legal,inspector,office,naRooms,naItems,
  sevLabel,fmtRead,evalRead,descOf,sbcOf,getPhotoUrl,onProgress
}){
  const jpegs=[];
  let cv=null,ctx=null,y=0;
  const off=office||{};
  const headerBrand=off.name?`${off.name} — ${job.no||'HIM'}`:`تقرير الفحص العقاري — ${job.no||'HIM'}`;

  // Flush the active canvas into compact JPEG bytes and immediately free its ~9 MB pixel buffer
  const flushPage=async()=>{
    if(!cv)return;
    jpegs.push(await canvasToJpegBytes(cv));
    cv.width=1;cv.height=1;
    cv=null;ctx=null;
  };

  const newPage=async()=>{
    await flushPage();
    cv=document.createElement('canvas');
    cv.width=A4_W;cv.height=A4_H;
    ctx=cv.getContext('2d');
    ctx.fillStyle='#FFFFFF';
    ctx.fillRect(0,0,A4_W,A4_H);
    // Top accent bar
    ctx.fillStyle='#007AFF';
    ctx.fillRect(0,0,A4_W,10);
    ctx.save();
    ctx.font=`600 18px ${FONT}`;ctx.fillStyle='#6C6C70';ctx.direction='rtl';ctx.textAlign='right';ctx.textBaseline='top';
    ctx.fillText(headerBrand,A4_W-M,26);
    ctx.textAlign='left';ctx.direction='ltr';
    ctx.fillText(job.date||'',M,26);
    ctx.restore();
    ctx.strokeStyle='#E5E5EA';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(M,58);ctx.lineTo(A4_W-M,58);ctx.stroke();
    y=80;
  };

  const ensureSpace=async need=>{
    if(!cv||y+need>A4_H-BOTTOM_PAD)await newPage();
  };

  await newPage();

  // Office logo (optional)
  const logoImg=off.logoDataUrl?await loadImg(off.logoDataUrl):null;
  const hasOfficeMeta=Boolean(off.name||off.sceNo);
  const coverH=hasOfficeMeta?252:212;
  const textMaxW=logoImg?CW-220:CW-48;

  // Cover Banner Card
  roundRect(ctx,M,y,CW,coverH,16,'#F2F2F7','#D1D5DB');
  if(logoImg){
    const lx=M+20,ly=y+20,lw=168,lh=116;
    roundRect(ctx,lx,ly,lw,lh,12,'#FFFFFF','#E5E5EA');
    const sc=Math.min((lw-16)/logoImg.width,(lh-16)/logoImg.height);
    const dw=logoImg.width*sc,dh=logoImg.height*sc;
    ctx.drawImage(logoImg,lx+(lw-dw)/2,ly+(lh-dh)/2,dw,dh);
  }
  let cyCover=y+20;
  if(off.name){
    drawRtlLines(ctx,[off.name],A4_W-M-24,cyCover,28,'#007AFF',`700 22px ${FONT}`);
    cyCover+=32;
  }
  drawRtlLines(ctx,['تقرير الفحص العقاري الميداني'],A4_W-M-24,cyCover,38,'#000000',`700 32px ${FONT}`);
  cyCover+=48;
  const metaRows=[
    `رقم الفحص: ${job.no||'—'}   ·   نوع العقار: ${job.property.type||'—'}   ·   التاريخ: ${job.date||'—'}`,
    `العميل: ${job.client.name||'—'}   ·   الموقع: ${[job.property.city,job.property.district].filter(Boolean).join(' - ')||'—'}`,
    `المفتش: ${inspector||'—'}${off.sceNo?'   ·   عضوية هيئة المهندسين: '+off.sceNo:''}`,
    `الغرف المفحوصة: ${prog[0]} من ${prog[1]}${(naRooms&&naRooms.length)?'   ·   فراغات غير متاحة: '+naRooms.length:''}`
  ];
  ctx.font=`500 20px ${FONT}`;
  const metaWrapped=[];
  for(const mr of metaRows)metaWrapped.push(...wrap(ctx,mr,textMaxW));
  drawRtlLines(ctx,metaWrapped.slice(0,4),A4_W-M-24,cyCover,32,'#3C3C43',`500 20px ${FONT}`);
  y+=coverH+18;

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
  await ensureSpace(introH);
  roundRect(ctx,M,y,CW,introH,12,'#F9FAFB','#E5E5EA');
  drawRtlLines(ctx,introLns,A4_W-M-20,y+14,30,'#3C3C43',`400 20px ${FONT}`);
  y+=introH+22;

  // Section heading
  await ensureSpace(50);
  drawRtlLines(ctx,[`الملاحظات المرصودة (${obs.length})`],A4_W-M,y,34,'#000000',`700 25px ${FONT}`);
  y+=44;

  // Observations — render ALL photos without any cap, paginating photo rows cleanly across pages
  const pw=(CW-56)/2,ph=224,rowStep=ph+12;
  for(let oi=0;oi<obs.length;oi++){
    const o=obs[oi];
    if(onProgress)onProgress((oi+1)/(obs.length+2));
    const sLabel=sevLabel(o.severity)||'';
    const sevCol=o.severity==='high'?'#FF3B30':o.severity==='medium'?'#FF9500':o.severity==='low'?'#34C759':'#6C6C70';
    const dn=o.discipline||'',sbc=o.sbc||(sbcOf?sbcOf(dn,o.defect):'')||'';
    const headTxt=`${o.code}  ·  ${o.floor} › ${o.room}  ·  ${o.category}${sbc?' ('+sbc+')':''}${sLabel?'  ['+sLabel+']':''}`;
    const titleTxt=`${o.defect||o.category}${o.note?' — '+o.note:''}`;
    const rd=fmtRead(o.readings),ev=rd?evalRead(o.readings):null;
    const desc=descOf(o);

    ctx.font=`700 22px ${FONT}`;const titleLns=wrap(ctx,titleTxt,CW-44);
    ctx.font=`400 19px ${FONT}`;
    const descLns=desc?wrap(ctx,'الوصف الهندسي: '+desc,CW-44):[];
    const rdTxt=rd?('قراءة القياس: '+rd+(ev?' — '+ev.text+(ev.source?' ('+ev.source+')':''):'')):'';
    const rdLns=rdTxt?wrap(ctx,rdTxt,CW-44):[];
    const recTxt=o.recommendation?('التوصية: '+o.recommendation+(o.action?' ['+o.action+']':'')+(o.trade?' ('+o.trade+')':'')):'';
    const recLns=recTxt?wrap(ctx,recTxt,CW-44):[];

    // Load ALL photos of this observation sequentially to avoid spiking memory
    const photos=Array.isArray(o.photos)?o.photos:[];
    const textH=24+30+titleLns.length*30+(descLns.length?descLns.length*27+6:0)+(rdLns.length?rdLns.length*27+6:0)+(recLns.length?recLns.length*27+6:0)+18;
    const minFirstCardH=textH+(photos.length?ph+20:0);
    await ensureSpace(Math.min(minFirstCardH,A4_H-BOTTOM_PAD-90));

    // Calculate how many photo rows fit on the current page below the text
    const availH=(A4_H-BOTTOM_PAD)-y-textH;
    const totalRows=Math.ceil(photos.length/2);
    let firstRows=0;
    if(totalRows>0){
      firstRows=Math.max(1,Math.min(totalRows,Math.floor((availH-8)/rowStep)));
    }
    const firstImgH=firstRows?(firstRows*ph+(firstRows-1)*12+12):0;
    const firstCardH=textH+firstImgH;

    roundRect(ctx,M,y,CW,firstCardH,14,'#FFFFFF','#D1D5DB');
    ctx.fillStyle=sevCol;
    ctx.fillRect(A4_W-M-8,y+10,8,firstCardH-20);

    let cy=y+18;
    drawRtlLines(ctx,[headTxt],A4_W-M-24,cy,28,sevCol,`700 18px ${FONT}`);
    cy+=32;
    cy=drawRtlLines(ctx,titleLns,A4_W-M-24,cy,30,'#000000',`700 22px ${FONT}`);
    if(descLns.length){cy+=4;cy=drawRtlLines(ctx,descLns,A4_W-M-24,cy,27,'#3C3C43',`400 19px ${FONT}`)}
    if(rdLns.length){cy+=4;cy=drawRtlLines(ctx,rdLns,A4_W-M-24,cy,27,'#0062CC',`600 19px ${FONT}`)}
    if(recLns.length){cy+=4;cy=drawRtlLines(ctx,recLns,A4_W-M-24,cy,27,'#111827',`500 19px ${FONT}`)}

    const drawPhotoRow=async(rowIdx,baseY)=>{
      const start=rowIdx*2;
      for(let col=0;col<2;col++){
        const pid=photos[start+col];
        if(!pid)continue;
        const u=await getPhotoUrl(pid);
        const im=u?await loadImg(u):null;
        const ix=A4_W-M-24-pw*(col+1)-col*12;
        roundRect(ctx,ix,baseY,pw,ph,10,'#F2F2F7','#E5E5EA');
        if(im&&im.width&&im.height){
          const sc=Math.min(pw/im.width,ph/im.height);
          const dw=im.width*sc,dh=im.height*sc;
          ctx.drawImage(im,ix+(pw-dw)/2,baseY+(ph-dh)/2,dw,dh);
        }
      }
    };

    if(firstRows>0){
      cy+=10;
      for(let r=0;r<firstRows;r++){
        await drawPhotoRow(r,cy+r*rowStep);
      }
    }
    y+=firstCardH+16;

    // Continuation cards for observations with more photo rows (never drops a single photo!)
    let nextRow=firstRows;
    while(nextRow<totalRows){
      await newPage();
      const maxContRows=Math.max(1,Math.floor(((A4_H-BOTTOM_PAD)-y-70)/rowStep));
      const chunkRows=Math.min(totalRows-nextRow,maxContRows);
      const contH=56+chunkRows*ph+(chunkRows-1)*12+20;
      roundRect(ctx,M,y,CW,contH,14,'#FFFFFF','#D1D5DB');
      ctx.fillStyle=sevCol;
      ctx.fillRect(A4_W-M-8,y+10,8,contH-20);
      drawRtlLines(ctx,[`تابع الملاحظة ${o.code} — صور إضافية (${nextRow*2+1}–${Math.min(photos.length,(nextRow+chunkRows)*2)} من ${photos.length})`],A4_W-M-24,y+16,28,sevCol,`700 18px ${FONT}`);
      let ccy=y+52;
      for(let r=0;r<chunkRows;r++){
        await drawPhotoRow(nextRow+r,ccy+r*rowStep);
      }
      y+=contH+16;
      nextRow+=chunkRows;
    }
  }

  // N/A ("تعذّر الفحص / غير مشغّل") Summary Block
  const naR=Array.isArray(naRooms)?naRooms:[];
  const naI=Array.isArray(naItems)?naItems:[];
  if(naR.length||naI.length){
    ctx.font=`400 18px ${FONT}`;
    const naLines=[];
    if(naR.length)naLines.push(...wrap(ctx,'فراغات لم يتسنَّ فحصها / مقفلة: '+naR.join('، '),CW-44));
    if(naI.length)naLines.push(...wrap(ctx,'بنود غير متاحة أو غير مشغّلة وقت الزيارة: '+naI.join('، '),CW-44));
    const naH=56+naLines.length*26+14;
    await ensureSpace(naH);
    roundRect(ctx,M,y,CW,naH,12,'#FFFBEB','#FDE68A');
    drawRtlLines(ctx,['فراغات وبنود تعذّر فحصها أو غير مشغّلة وقت الزيارة'],A4_W-M-20,y+14,28,'#92400E',`700 20px ${FONT}`);
    drawRtlLines(ctx,naLines,A4_W-M-20,y+48,26,'#78350F',`400 18px ${FONT}`);
    y+=naH+18;
  }

  // Legal Footer Block
  ctx.font=`400 17px ${FONT}`;
  const legalLns=wrap(ctx,legal,CW-40);
  const legalH=54+legalLns.length*24+12;
  await ensureSpace(legalH);
  roundRect(ctx,M,y,CW,legalH,12,'#F2F2F7','#E5E5EA');
  drawRtlLines(ctx,['نطاق الفحص وإخلاء المسؤولية'],A4_W-M-20,y+14,28,'#000000',`700 20px ${FONT}`);
  drawRtlLines(ctx,legalLns,A4_W-M-20,y+46,24,'#6C6C70',`400 17px ${FONT}`);
  y+=legalH+18;

  // Formal Sign-Off & Stamp Block
  const signH=172;
  await ensureSpace(signH);
  roundRect(ctx,M,y,CW,signH,12,'#FFFFFF','#D1D5DB');
  drawRtlLines(ctx,['اعتماد المهندس الفاحص'],A4_W-M-20,y+14,28,'#000000',`700 20px ${FONT}`);
  const signRows=[
    `المكتب / الجهة: ${off.name||'—'}`,
    `اسم الفاحص: ${inspector||'—'}`,
    `عضوية الهيئة السعودية للمهندسين: ${off.sceNo||'—'}`,
    `تاريخ الفحص: ${job.date||'—'}`
  ];
  drawRtlLines(ctx,signRows,A4_W-M-20,y+48,28,'#3C3C43',`500 18px ${FONT}`);
  // Left signature/stamp box
  const sx=M+24,sy=y+20,sw=340,sh=132;
  roundRect(ctx,sx,sy,sw,sh,10,'#F9FAFB','#D1D5DB');
  ctx.save();
  ctx.font=`600 17px ${FONT}`;ctx.fillStyle='#8E8E93';ctx.direction='rtl';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('التوقيع والختم الرسمي',sx+sw/2,sy+sh/2);
  ctx.restore();

  await flushPage();
  if(onProgress)onProgress(1);
  return buildPdfBlob(jpegs);
}

window.PDF_IO={renderReportPdf};
})();
