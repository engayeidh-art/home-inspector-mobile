/* HIM Native OOXML (.xlsx) + CSV reader/writer (uses JSZip + browser DOMParser, zero external deps).
   Produces true right-to-left Arabic Excel workbooks with frozen headers, styled columns, and full round-trip import. */
(function(){
'use strict';
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colName=n=>{let s='';n++;while(n>0){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s};
const colIndex=ref=>{const m=/^([A-Z]+)/i.exec(ref||'');if(!m)return 0;let n=0;const s=m[1].toUpperCase();for(let i=0;i<s.length;i++)n=n*26+(s.charCodeAt(i)-64);return n-1};

function stylesXml(){
return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="11"/><name val="Arial"/><color rgb="FF0F172A"/></font>
    <font><b/><sz val="11"/><name val="Arial"/><color rgb="FFFFFFFF"/></font>
    <font><sz val="11"/><name val="Arial"/><color rgb="FF475569"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0A3D62"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F7"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD1D5DB"/></left>
      <right style="thin"><color rgb="FFD1D5DB"/></right>
      <top style="thin"><color rgb="FFD1D5DB"/></top>
      <bottom style="thin"><color rgb="FFD1D5DB"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1" applyBorder="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyAlignment="1" applyBorder="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyAlignment="1" applyBorder="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1" applyBorder="1"><alignment horizontal="right" vertical="top" wrapText="1" readingOrder="2"/></xf>
  </cellXfs>
</styleSheet>`;
}

function sheetXml(sh){
  const headers=sh.headers||[],rows=sh.rows||[],editCols=new Set(sh.editCols||[]);
  const widths=headers.map((hd,i)=>{
    let w=String(hd||'').length+4;
    for(let r=0;r<Math.min(rows.length,80);r++){
      const v=String((rows[r]&&rows[r][i])||'');
      w=Math.max(w,Math.min(46,v.split('\n')[0].length+3));
    }
    if(editCols.has(i))w=Math.max(w,34);
    return Math.max(12,Math.min(48,w));
  });
  const colsXml=widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('');
  const allRows=[headers].concat(rows);
  const rowsXml=allRows.map((row,rIdx)=>{
    const rNum=rIdx+1;
    const isHdr=rIdx===0;
    const ht=isHdr?' ht="28" customHeight="1"':'';
    const cells=headers.map((_,cIdx)=>{
      const ref=colName(cIdx)+rNum;
      const val=row[cIdx]==null?'':String(row[cIdx]);
      const st=isHdr?1:(editCols.size?(editCols.has(cIdx)?3:2):0);
      return `<c r="${ref}" t="inlineStr" s="${st}"><is><t xml:space="preserve">${esc(val)}</t></is></c>`;
    }).join('');
    return `<row r="${rNum}"${ht}>${cells}</row>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView rightToLeft="${sh.rtl===false?0:1}" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="22"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;
}

async function write(sheets){
  if(!window.JSZip)throw new Error('JSZip not loaded');
  const z=new window.JSZip();
  const sheetOverrides=sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  z.file('[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheetOverrides}
</Types>`);
  z.file('_rels/.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`);
  const wbSheets=sheets.map((s,i)=>`<sheet name="${esc(String(s.name||'Sheet'+(i+1)).slice(0,31))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('');
  z.file('xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${wbSheets}</sheets>
</workbook>`);
  const wbRels=sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+
    `<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;
  z.file('xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels}</Relationships>`);
  z.file('xl/styles.xml',stylesXml());
  sheets.forEach((s,i)=>z.file(`xl/worksheets/sheet${i+1}.xml`,sheetXml(s)));
  return z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

function parseCsv(text){
  text=String(text||'').replace(/^\ufeff/,'');
  const rows=[];let row=[],cur='',inQ=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i],nx=text[i+1];
    if(inQ){
      if(ch==='"'&&nx==='"'){cur+='"';i++}
      else if(ch==='"')inQ=false;
      else cur+=ch;
    }else{
      if(ch==='"')inQ=true;
      else if(ch===','){row.push(cur);cur=''}
      else if(ch==='\r'&&nx==='\n'){row.push(cur);rows.push(row);row=[];cur='';i++}
      else if(ch==='\n'||ch==='\r'){row.push(cur);rows.push(row);row=[];cur=''}
      else cur+=ch;
    }
  }
  if(cur.length||row.length){row.push(cur);rows.push(row)}
  return [{name:'CSV',rows:rows.filter(r=>r.some(c=>String(c).trim()!==''))}];
}

function xmlDoc(str){return new DOMParser().parseFromString(str,'application/xml')}

async function read(file){
  const name=String(file.name||'');
  if(/\.(csv|tsv|txt)$/i.test(name))return parseCsv(await file.text());
  if(!window.JSZip)throw new Error('JSZip not loaded');
  const z=await window.JSZip.loadAsync(file);
  const sst=[];
  const ssFile=z.file('xl/sharedStrings.xml');
  if(ssFile){
    const doc=xmlDoc(await ssFile.async('string'));
    const sis=doc.getElementsByTagName('si');
    for(let i=0;i<sis.length;i++){
      const ts=sis[i].getElementsByTagName('t');
      let txt='';for(let k=0;k<ts.length;k++)txt+=ts[k].textContent||'';
      sst.push(txt);
    }
  }
  const relMap={};
  const relFile=z.file('xl/_rels/workbook.xml.rels');
  if(relFile){
    const doc=xmlDoc(await relFile.async('string'));
    const rels=doc.getElementsByTagName('Relationship');
    for(let i=0;i<rels.length;i++){
      const id=rels[i].getAttribute('Id'),tgt=rels[i].getAttribute('Target')||'';
      relMap[id]=tgt.startsWith('/')?tgt.slice(1):(tgt.startsWith('xl/')?tgt:'xl/'+tgt);
    }
  }
  const sheetEntries=[];
  const wbFile=z.file('xl/workbook.xml');
  if(wbFile){
    const doc=xmlDoc(await wbFile.async('string'));
    const shs=doc.getElementsByTagName('sheet');
    for(let i=0;i<shs.length;i++){
      const sName=shs[i].getAttribute('name')||('Sheet'+(i+1));
      const rid=shs[i].getAttribute('r:id')||shs[i].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
      const path=relMap[rid]||`xl/worksheets/sheet${i+1}.xml`;
      sheetEntries.push({name:sName,path});
    }
  }
  if(!sheetEntries.length){
    z.file(/^xl\/worksheets\/sheet\d+\.xml$/).forEach((f,i)=>sheetEntries.push({name:'Sheet'+(i+1),path:f.name}));
  }
  const out=[];
  for(const ent of sheetEntries){
    const sf=z.file(ent.path);if(!sf)continue;
    const doc=xmlDoc(await sf.async('string'));
    const rowEls=doc.getElementsByTagName('row');
    const rows=[];
    for(let r=0;r<rowEls.length;r++){
      const rowArr=[];
      const cells=rowEls[r].getElementsByTagName('c');
      let seqCol=0;
      for(let c=0;c<cells.length;c++){
        const ce=cells[c],ref=ce.getAttribute('r'),tp=ce.getAttribute('t')||'';
        const ci=ref?colIndex(ref):seqCol;seqCol=ci+1;
        let val='';
        if(tp==='s'){
          const v=ce.getElementsByTagName('v')[0];
          val=v?(sst[+v.textContent]||''):'';
        }else if(tp==='inlineStr'){
          const ts=ce.getElementsByTagName('t');
          for(let k=0;k<ts.length;k++)val+=ts[k].textContent||'';
        }else{
          const v=ce.getElementsByTagName('v')[0];
          val=v?(v.textContent||''):'';
        }
        rowArr[ci]=val;
      }
      if(rowArr.some(v=>String(v||'').trim()!==''))rows.push(rowArr);
    }
    out.push({name:ent.name,rows});
  }
  return out;
}

window.XLSX_IO={write,read};
})();
