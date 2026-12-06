/* HIM v3 — lists come from HSCHEMA (schema.js, editable JSON); this file keeps property types, room generation and icons */
const HS=window.HSCHEMA;
const TYPES=['فيلا','بنتهاوس','تاون هاوس','شقة','دوبلكس','عمارة'];
const TDEF={'فيلا':[2,5,5],'بنتهاوس':[1,3,3],'تاون هاوس':[2,3,3],'شقة':[1,3,2],'دوبلكس':[2,4,4],'عمارة':[4,0,0]};
const FN=['الأرضي','الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن'];
const DISC='هذا التقرير مبني على فحص بصري غير إتلافي للأجزاء الظاهرة والمتاحة من العقار وقت الفحص.';
/* level roles by position in schema levels: 0 basement, 1 ground, 2 first, 3 annex, 4 roof, 5 site */
const LVL=i=>{const L=HS.get().levels;return L[i]||L[Math.min(i,L.length-1)]};
const SITE=()=>LVL(5);
/* expand «… (مرقمة)» spaces into numbered rooms */
function expand(sp,cnt){const m=/^(.*?)\s*\(مرقمة\)\s*$/.exec(sp);if(!m)return [sp];const b=m[1].trim(),base=/غرف النوم/.test(b)?'غرفة نوم':/دورات المياه/.test(b)?'دورة مياه':b;return Array.from({length:Math.max(0,cnt)},(_,i)=>base+' '+(i+1))}
function genRooms(type,fl,beds,baths){
  const R=[],a=(f,...rs)=>rs.forEach(r=>R.push({f,r})),n=(p,k,s=1)=>Array.from({length:Math.max(0,k-s+1)},(_,i)=>`${p} ${i+s}`);
  fl=Math.max(1,fl|0);
  if(type==='شقة'){a('الشقة','مدخل','صالة','مجلس','مطبخ',...n('غرفة نوم',beds),...n('دورة مياه',baths),'غرفة خادمة','غسيل','بلكونة');return R}
  if(type==='عمارة'){const up=FN.slice(1,fl);a(LVL(1),'مدخل العمارة','الدرج','مصعد','غرفة الكهرباء','مواقف','خزان أرضي');(up.length?up:['الأول']).forEach(f=>a('الدور '+f,'ممر الدور','شقة 1','شقة 2'));a(LVL(4),'سطح المبنى','الخزان العلوي','غرفة المصعد');return R}
  const villa=type==='فيلا',sp=HS.spacesOf;
  const up=fl>=2,hasMaster=sp(LVL(2)).some(x=>/الرئيسية/.test(x));
  let ground=sp(LVL(1)).filter(x=>villa||!/مجلس النساء/.test(x));
  if(!up){ground=ground.filter(x=>!/الدرج/.test(x));ground=ground.concat(sp(LVL(2)).filter(x=>!/الصالة العلوية|الممرات|الدرج/.test(x)))}
  const bedN=Math.max(0,beds-(hasMaster?1:0)),bathN=Math.max(1,baths-1);
  const ex=L=>[].concat(...L.map(x=>/غرف النوم/.test(x)?expand(x,bedN):/دورات المياه/.test(x)?expand(x,bathN):[x]));
  a(LVL(1),...ex(ground));
  if(up)a(LVL(2),...ex(sp(LVL(2))));
  if(villa&&up||fl>=3)a(LVL(3),...sp(LVL(3)));
  a(LVL(4),...sp(LVL(4)));a(SITE(),...sp(SITE()));
  return R}
/* space → items (context filter) and kind key for usage counts */
const roomKind=r=>HS.kindOf(r).k;
const roomCats=r=>HS.itemsFor(r);
const SEVOK=['high','medium','low','ok'];
const IC={send:'<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',wifi:'<path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5v.5"/>',dot:'<circle cx="12" cy="12" r="4" fill="currentColor"/>',copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',menu:'<path d="M4 7h16M4 12h16M4 17h10"/>',next:'<path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/>',camera:'<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6H7l1.6-2h6.8L17 6h1.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.6"/>',
torch:'<path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z"/>',image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="M21 15l-5-5L5 21"/>',vol:'<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',mute:'<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>',
list:'<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',check:'<path d="M20 6L9 17l-5-5"/>',x:'<path d="M18 6L6 18M6 6l12 12"/>',trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>',plus:'<path d="M12 5v14M5 12h14"/>',
zip:'<path d="M3 4h18v4H3zM5 8v12h14V8M10 12h4"/>',moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
pin:'<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',down:'<path d="M6 9l6 6 6-6"/>',up:'<path d="M12 19V5M5 12l7-7 7 7"/>',import:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',sliders:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
merge:'<path d="M7 3v6a5 5 0 0 0 5 5h0a5 5 0 0 1 5 5v2M17 3v6a5 5 0 0 1-5 5"/>',sort:'<path d="M3 6h11M3 12h8M3 18h5M17 4v16M14 17l3 3 3-3"/>',edit:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',select:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12l3 3 5-6"/>',
split:'<path d="M16 3h5v5M8 3H3v5M21 3l-7 7M3 3l7 7M12 14v7"/>',back:'<path d="M9 18l6-6-6-6"/>',folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
chev:'<path d="M15 18l-6-6 6-6"/>',logo:'<path d="M3 11.2L12 4l9 7.2" stroke-width="2.2"/><path d="M5.5 10v9.5h13V10"/><path d="M9 14.5l2.2 2.2L15.5 12" stroke-width="2.4"/>'};
const I=(n,c='')=>`<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]||''}</svg>`;
