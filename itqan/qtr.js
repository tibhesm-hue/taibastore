/* 27 Dec owner («ما أبي شيء خارج المجمع»، «خلي الناس يستفيدون منه مرة جميعا، وتأكد من… ترجمات القرآن ومعاني القرآن»): ترجمات معاني القرآن آية آية.
   قرار المالك (27 Dec، «نعم، وابدا اول بالمجمع»): موقع المجمع ينشر ترجماته كتباً مصوّرة ومنصة مطوّريه نص القرآن فقط، فلا نصّ لترجماته آية آية. فاعتُمدت «موسوعة القرآن الكريم» QuranEnc.com بنصها كما هو مع ذكر المصدر ورقم الإصدار.
   القائمة الأولى MJ: ترجمات مترجموها هم أنفسهم من نشر لهم المجمع (قوبلت الأسماء بصفحة المجمع)، وتُنسخ أولاً. لا يُكتب للناس أنها طبعة المجمع، لأن المصدر لا ينص على ذلك وبعضها روجع بعدها. القائمة الثانية OT: لغات ليس لمترجم المجمع فيها نسخة في الموسوعة، ترجمة واحدة لكل لغة.
   وما يُعتمد يُؤخذ كما هو ويُحفظ في مخزن استذكار نفسه، ولا تُقبل سورة إلا إذا طابق عدد آياتها وترتيبها المصحف (6236 آية في 114 سورة)، ولا تظهر ترجمة لأحد حتى تكتمل سورها كلها، وتبقى للمالك وحده حتى يفتحها. الخادم لا يغيّر حرفاً من النص */
const MJ=["english_hilali_khan","urdu_junagarhi","indonesian_complex","turkish_shahin","hindi_omari","chinese_makin","hausa_gummi","portuguese_nasr","german_bubenheim","japanese_saeedsato","tamil_baqavi","malayalam_kunhi","telugu_muhammad","kannada_hamza","kurdish_bamoki","azeri_musayev","kyrgyz_hakimov","afar_hamza","lingala_zakaria"];
const OT=["bengali_rwwad","french_rashid","persian_ih","spanish_garcia","swahili_rwwad","pashto_rwwad","somali_yacob","uzbek_rwwad","tajik_arifi","uyghur_saleh","tagalog_rwwad","vietnamese_rwwad","thai_rwwad","khmer_rwwad","amharic_sadiq","yoruba_mikail","oromo_rwwad","fulani_rwwad","albanian_rwwad","bosnian_rwwad","serbian_rwwad","croatian_rwwad","macedonian_group","romanian_project","dutch_center","swedish_rwwad","lithuanian_rwwad","georgian_rwwad","gujarati_omari","assamese_rafeeq","punjabi_arif","sinhalese_mahir","bisayan_rwwad","maguindanao_rwwad","ankobambara_dayyan","kinyarwanda_assoc","ikirundi_gehiti","moore_rwwad","asante_harun"];
const ALLOW=[...MJ,...OT];
const EMP={};/* ترجمة فيها آيات بلا نص لا تُعرض حتى تُراجع؛ إن تبيّن أن المصدر دمجها قصداً كُتب عددها هنا */
const SUB="من موسوعة القرآن الكريم QuranEnc.com وموسوعة الأحاديث HadeethEnc.com، بنصها كما هو";
const API="https://quranenc.com/api/v1/";
export const AYC=[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const allow=()=>globalThis.__QT_ALLOW||ALLOW,isK=x=>allow().includes(String((x&&x.key)||""));
const SG=()=>allow().join(),okE=(k,e)=>+e<=(EMP[k]||0);
const te=s=>new TextEncoder().encode(s);
const lgDB=env=>Object.values(env||{}).find(v=>v&&typeof v.prepare==="function"&&typeof v.batch==="function");
let RDY=false;
async function init(DB){if(RDY)return;await DB.batch([DB.prepare("CREATE TABLE IF NOT EXISTS itqt (k TEXT, s INTEGER, v TEXT, n INTEGER, e INTEGER, b INTEGER, at INTEGER, PRIMARY KEY (k,s))")]);RDY=true}
const mget=async(DB,k)=>{const r=await DB.prepare("SELECT v FROM itmeta WHERE k=?").bind(k).first();return r?r.v:null};
const mset=(DB,k,v)=>DB.prepare("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)").bind(k,v).run();
const pj=s=>{try{return JSON.parse(s||"null")}catch(z){return null}};
const jf=async u=>{const r=await fetch(u,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error("http "+r.status);return r.json()};
/* قائمة الترجمات من المصدر، ولا يبقى منها إلا ما نصّ وصفه على أن مجمع الملك فهد نشره؛ تُحدَّث مرة في اليوم، وإذا تعذّر المصدر بقيت القائمة المحفوظة */
async function listGet(DB,force){if(!allow().length)return null;let L=pj(await mget(DB,"qtr|list"));if(L&&L.list)L.list=L.list.filter(x=>allow().includes(x.k));if(L&&L.list&&!force&&L.sg===SG()&&Date.now()-L.at<864e5)return L;
  const g=+(await mget(DB,"qtr|try"))||0;if(!force&&Date.now()-g<(L&&L.list?600000:90000))return L;await mset(DB,"qtr|try",String(Date.now()));
  try{const A=(await jf(API+"translations/list?localization=ar")).translations||[],E=(await jf(API+"translations/list?localization=en")).translations||[],EN={},out=[];for(const x of E)EN[x.key]=x;
    for(const x of A){const ds=String(x.description||""),t=String(x.title||""),k=String(x.key||""),l=String(x.language_iso_code||"").toLowerCase(),e=EN[k]||{};if(!isK(x))continue;if(!/^[a-z0-9_]{3,60}$/.test(k)||!/^[a-z]{2,3}([-_][a-z0-9]{2,8})?$/.test(l)||l==="ar")continue;
      out.push({k,l,d:x.direction==="rtl"?"rtl":"ltr",v:String(x.version||"").replace(/[^0-9A-Za-z._-]/g,"").slice(0,20)||"0",u:+x.last_update||0,t:t.slice(0,160),ds:ds.slice(0,700),te:String(e.title||"").slice(0,160),de:String(e.description||"").slice(0,700)})}
    if(out.length){out.sort((x,y)=>allow().indexOf(x.k)-allow().indexOf(y.k));L={at:Date.now(),sg:SG(),miss:allow().filter(k=>!out.some(x=>x.k===k)),n:A.length,list:out};await mset(DB,"qtr|list",JSON.stringify(L));await mset(DB,"qtr|err","")}else await mset(DB,"qtr|err",JSON.stringify({at:Date.now(),m:"empty list of "+A.length}))
  }catch(z){try{await mset(DB,"qtr|err",JSON.stringify({at:Date.now(),m:String(z&&z.message||z).slice(0,160)}))}catch(y){}}
  return L}
/* الإصدار الذي يُعرض: آخر إصدار اكتمل نسخه وفُحص. فإذا أصدر المصدر نسخة أحدث بقيت السابقة ظاهرة حتى تكتمل الجديدة */
async function effs(DB,k){const M={},R=(await (k?DB.prepare("SELECT k,v,COUNT(*) c,SUM(n) n,SUM(e) e,MAX(at) at FROM itqt WHERE k=? GROUP BY k,v").bind(k):DB.prepare("SELECT k,v,COUNT(*) c,SUM(n) n,SUM(e) e,MAX(at) at FROM itqt GROUP BY k,v")).all()).results||[];for(const r of R)(M[r.k]=M[r.k]||[]).push(r);
  return T=>{const A=M[T.k]||[],f=A.filter(r=>+r.c>=114&&+r.n===6236&&okE(T.k,r.e)),cur=A.find(r=>r.v===T.v)||{c:0},b=f.find(r=>r.v===T.v)||f.sort((x,y)=>y.at-x.at)[0];return {T:b?{...T,v:b.v}:T,f:b?1:0,c:+cur.c,e:+cur.e||0}}}
/* سورة من مخزن استذكار؛ وإن لم تكن فيه تُجلب من المصدر وتُفحص ثم تُحفظ كما هي */
async function suraGet(DB,AU,T,s,src){const key="qt/"+T.k+"/"+T.v+"/"+s+".json";if(AU){const o=await AU.get(key);if(o)return await o.text()}if(!src||!AU)return null;
  const j=await jf(API+"translation/sura/"+T.k+"/"+s),R=j&&Array.isArray(j.result)?j.result:null;if(!R||R.length!==AYC[s-1])throw new Error("count "+(R?R.length:"none")+"/"+AYC[s-1]);
  const a=[];let e=0;for(let i=0;i<R.length;i++){const x=R[i]||{};if(+x.sura!==s||+x.aya!==i+1)throw new Error("order at "+(i+1));const t=typeof x.translation==="string"?x.translation:"";if(!t.trim())e++;a.push([t,typeof x.footnotes==="string"?x.footnotes:""])}
  if(e===R.length)throw new Error("all empty");
  const body=JSON.stringify({k:T.k,v:T.v,s,a});await AU.put(key,body,{httpMetadata:{contentType:"application/json"}});
  await DB.prepare("INSERT OR REPLACE INTO itqt (k,s,v,n,e,b,at) VALUES (?,?,?,?,?,?,?)").bind(T.k,s,T.v,R.length,e,body.length,Date.now()).run();return body}
/* 27 Dec owner («الأذكار… شوف ابحث من الكتب… لا تترجم من عندك»، «بجميع اللغات»، «نعم»): ترجمة الأذكار من موسوعة الأحاديث النبوية المترجمة HadeethEnc.com بنصها (تأذن بالنسخ والنشر مع ذكر المصدر وبلا تغيير). كل رقم هنا حديث قوبل نصه العربي في الموسوعة بذكره في «أذكاري» (27 Dec)، وما لم يوجد له حديث أو اختلف لفظه بقي عربياً. الخريطة نفسها (الذكر ← رقم الحديث) في index.html داخل qtui */
const HAPI="https://hadeethenc.com/api/v1/",HID=[3006,3008,3037,3095,3096,3100,3103,3104,3105,3150,3185,3285,3504,3719,3762,4177,4201,4560,5271,5377,5378,5475,5485,5490,5503,5507,5508,5516,5844,5879,5882,6034,6076,6082,6093,6203,6272,6274,6335,8294,10046,10635,10905,10921,10924,10945,10947,10948,10950,11300,58120,65086,65092,65101,65102,65103,65104,65725,65905,65911,65913,65928,65955,65997,66086,66257,66387];
let HRDY=false;
async function hinit(DB){if(HRDY)return;await DB.batch([DB.prepare("CREATE TABLE IF NOT EXISTS ithd (id INTEGER, l TEXT, j TEXT, at INTEGER, PRIMARY KEY (id,l))")]);HRDY=true}
const hS=x=>typeof x==="string"?x:"";
async function hdOne(DB,id,l){const r=await fetch(HAPI+"hadeeths/one/?id="+id+"&language="+l,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(15000)});if(r.status===404){await DB.prepare("INSERT OR REPLACE INTO ithd (id,l,j,at) VALUES (?,?,'',?)").bind(id,l,Date.now()).run();return}
  if(!r.ok)throw new Error("http "+r.status);const x=await r.json();if(+x.id!==id||!hS(x.hadeeth).trim())throw new Error("bad "+id);
  /* النص كما جاء حرفياً؛ وفي العربي تُحفظ معه لغاته */const o={i:hS(x.hadeeth_intro),h:x.hadeeth,a:hS(x.attribution),g:hS(x.grade)};if(l==="ar")o.L=(Array.isArray(x.translations)?x.translations:[]).filter(y=>/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(y)&&y!=="ar");
  await DB.prepare("INSERT OR REPLACE INTO ithd (id,l,j,at) VALUES (?,?,?,?)").bind(id,l,JSON.stringify(o),Date.now()).run()}
/* 27 Dec owner («حديث اليوم… ليش ما يترجم على حسب اللغة» ← «نعم لجميع اللغات»): بطاقة «حديث اليوم» لغير العربي. كل بطاقة تُطابَق بنصها العربي مع حديث في موسوعة HadeethEnc، ويُنسخ منها الحديث وشرحه بنصهما بلا تغيير ولا ترجمة من عندنا. وما لم يُطابَق يأخذ يومها حديثاً آخر من المطابَقة */
const CARDS=["https://istithkar.pages.dev/hd/cards.json","https://tibhesm-hue.github.io/taibastore/itqan/hd/cards.json"],HCL=/^(en|ur|id|tr|fr|es|ru|fa|hi|bn|zh|ms|sw|ha|pt|de)$/;
export const hcNorm=s=>String(s||"").replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/صلي الله عليه وسلم|ﷺ|رضي الله عنهما|رضي الله عنها|رضي الله عنه/g," ").replace(/[^\u0621-\u064A]+/g," ").trim().split(" ").filter(Boolean);
const tri=w=>{const o=new Set();for(let i=0;i+2<w.length;i++)o.add(w[i]+" "+w[i+1]+" "+w[i+2]);if(w.length===2)o.add(w.join(" "));return o};
export function hcIndex(cards){const ix=new Map(),n={};for(const c of cards){const t=tri(hcNorm(c.key+" "+(c.rest||"")));n[c.id]=t.size;for(const g of t){let a=ix.get(g);if(!a)ix.set(g,a=[]);a.push(c.id)}}return {ix,n}}
/* يضيف إلى M أقوى حديث لكل بطاقة: ثلاث كلمات متتالية مشتركة على الأقل ثلاث مرات، تغطي 60٪ من الأقصر */
export function hcMatch(I,title,hid,M){const t=tri(hcNorm(title));if(!t.size)return;const hit=new Map();for(const g of t)for(const id of I.ix.get(g)||[])hit.set(id,(hit.get(id)||0)+1);
  for(const [id,m] of hit){const min=Math.min(t.size,I.n[id]),r=m/min;if(!((m>=3&&r>=0.6)||(min<3&&min>=1&&m===min&&t.size===I.n[id])))continue;const sc=m*r;if(!M[id]||sc>M[id][1])M[id]=[hid,Math.round(sc*100)/100]}}
async function hcInit(DB){await DB.batch([DB.prepare("CREATE TABLE IF NOT EXISTS ithc (id INTEGER, l TEXT, j TEXT, at INTEGER, PRIMARY KEY (id,l))")])}
async function hcCards(){for(const u of CARDS){try{const j=await jf(u);if(j&&Array.isArray(j.cards)&&j.cards.length)return j.cards}catch(z){}}throw new Error("cards")}
/* المطابقة على دفعات من فهرس الموسوعة، وتُعاد كل ثلاثين يوماً مع بقاء السابقة حتى تكتمل */
async function hcCron(DB,t0){let S=pj(await mget(DB,"hdc|st"));if(S&&S.done&&Date.now()-S.done<30*864e5)return;if(!S||S.done)S={i:0,p:1,M:{}};
  try{const I=hcIndex(await hcCards()),R=await jf(HAPI+"categories/roots/?language=ar");let n=0;
    while(S.i<R.length&&n<4&&Date.now()-t0<22000){const j=await jf(HAPI+"hadeeths/list/?language=ar&category_id="+encodeURIComponent(R[S.i].id)+"&page="+S.p+"&per_page=150"),D=(j&&j.data)||[];for(const x of D)if(+x.id)hcMatch(I,x.title,+x.id,S.M);n++;
      if(!D.length||S.p>=(+((j.meta||{}).last_page)||1)){S.i++;S.p=1}else S.p++}
    if(R.length&&S.i>=R.length){const M={};for(const k in S.M)M[k]=S.M[k][0];if(Object.keys(M).length>=60){await mset(DB,"hdc|map",JSON.stringify(M));S={done:Date.now()}}else S={i:0,p:1,M:{}}}
    await mset(DB,"hdc|st",JSON.stringify(S))}catch(z){await mset(DB,"hdc|err",JSON.stringify({at:Date.now(),m:String(z&&z.message||z).slice(0,80)}))}}
/* حديث واحد بلغة واحدة: من المخزن، وإلا يُنسخ من المصدر كما هو ويُحفظ */
async function hcOne(DB,hid,l){const r=await DB.prepare("SELECT j,at FROM ithc WHERE id=? AND l=?").bind(hid,l).first();if(r&&Date.now()-r.at<30*864e5)return pj(r.j);
  let res;try{res=await fetch(HAPI+"hadeeths/one/?id="+hid+"&language="+l,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)})}catch(z){return r?pj(r.j):null}
  let o=null;if(res.ok){const x=await res.json();if(+x.id===hid&&hS(x.hadeeth).trim())o={i:hS(x.hadeeth_intro),h:x.hadeeth,a:hS(x.attribution),g:hS(x.grade),e:hS(x.explanation)}}else if(res.status!==404)return r?pj(r.j):null;
  await DB.prepare("INSERT OR REPLACE INTO ithc (id,l,j,at) VALUES (?,?,?,?)").bind(hid,l,o?JSON.stringify(o):"",Date.now()).run();return o}
/* لكل بطاقة مطلوبة: حديثها المطابق، وإلا حديث من المطابَقة بترتيب ثابت؛ ولا يُقبل إلا صحيح أو حسن وله شرح بتلك اللغة */
async function hcPack(DB,l,ids){await hcInit(DB);const M=pj(await mget(DB,"hdc|map"));if(!M)return null;const pool=[...new Set(Object.values(M))].sort((a,b)=>a-b),o={};if(!pool.length)return null;
  let tries=0;for(const id of ids){const c=[];if(M[id])c.push(M[id]);for(let k=0;k<5;k++)c.push(pool[(id*7+k*31)%pool.length]);
    for(const hid of c){if(++tries>48)return o;const ar=await hcOne(DB,hid,"ar");if(!ar||!/صحيح|حسن/.test(ar.g)||/ضعيف|موضوع/.test(ar.g))continue;const x=await hcOne(DB,hid,l);if(!x||!x.e.trim())continue;o[id]=[x.i,x.h,x.a,x.g,x.e,hid];break}}
  return o}
export async function hdCron(env){const DB=lgDB(env);if(!DB||!allow().length)return;await hinit(DB);
  if(!(await mget(DB,"hdt|names"))){const A=await jf(HAPI+"languages"),N={};for(const x of Array.isArray(A)?A:[])if(x&&x.code)N[x.code]=String(x.native||"").slice(0,40);if(Object.keys(N).length>5)await mset(DB,"hdt|names",JSON.stringify(N))}
  const R=(await DB.prepare("SELECT id,l,at,CASE WHEN l='ar' THEN j ELSE '' END j FROM ithd").all()).results||[],have=new Map(R.map(r=>[r.id+"|"+r.l,+r.at])),todo=[];
  for(const id of HID)if(!have.has(id+"|ar"))todo.push([id,"ar"]);
  if(!todo.length)for(const r of R)if(r.l==="ar"&&HID.includes(+r.id))for(const l of ((pj(r.j)||{}).L||[]))if(!have.has(r.id+"|"+l))todo.push([+r.id,l]);
  if(!todo.length){/* تحديث هادئ مع المصدر كل ثلاثين يوماً */const old=Date.now()-30*864e5;for(const r of R)if(+r.at<old&&HID.includes(+r.id)&&todo.length<8)todo.push([+r.id,r.l])}
  /* لغات واجهة البرنامج الجاهزة تُجلب أذكارها أولاً */const PR=['ur','id','tr','en'],pr=l=>{const i=PR.indexOf(l);return i<0?PR.length:i};todo.sort((a,b)=>pr(a[1])-pr(b[1]));
  const T0=Date.now(),Q=todo.slice(0,32),t0=Date.now();let er="";await Promise.all([0,1,2].map(async()=>{while(Q.length&&Date.now()-t0<24000){const x=Q.shift();try{await hdOne(DB,x[0],x[1])}catch(z){er=x.join("|")+" "+String(z&&z.message||z).slice(0,60);if(/http (429|5)/.test(er))return}}}));
  if(er)await mset(DB,"hdt|err",JSON.stringify({at:Date.now(),m:er}));
  if(Date.now()-T0<15000)await hcCron(DB,T0)}
/* لغات الأذكار الجاهزة، وحزمة لغة واحدة */
async function hdLangs(DB){await hinit(DB);const N=pj(await mget(DB,"hdt|names"))||{},W={},G={};/* لا تظهر لغة حتى يُجلب كل ما لها من الأحاديث */for(const r of (await DB.prepare("SELECT id,j FROM ithd WHERE l='ar'").all()).results||[])if(HID.includes(+r.id))for(const l of ((pj(r.j)||{}).L||[]))W[l]=(W[l]||0)+1;for(const r of (await DB.prepare("SELECT l,COUNT(*) c FROM ithd GROUP BY l").all()).results||[])G[r.l]=+r.c;if((G.ar||0)<HID.length)return [];return ((await DB.prepare("SELECT l,COUNT(*) c,MAX(at) v FROM ithd WHERE l<>'ar' AND j<>'' GROUP BY l").all()).results||[]).filter(r=>+r.c>=10&&G[r.l]>=(W[r.l]||0)).map(r=>({l:r.l,n:N[r.l]||r.l,c:+r.c,v:+r.v}))}
async function hdPack(DB,l){await hinit(DB);const o={};let v=0;for(const r of (await DB.prepare("SELECT id,j,at FROM ithd WHERE l=? AND j<>''").bind(l).all()).results||[]){const x=pj(r.j);if(x&&HID.includes(+r.id)){o[r.id]=[x.i,x.h,x.a,x.g];v=Math.max(v,+r.at)}}return {l,v,o}}
/* مؤقّت الدقيقة: يكمل نسخ الترجمات الناقصة قليلاً قليلاً (بلطف على المصدر)، حتى تكون كلها جاهزة ومفحوصة قبل أن تُعرض */
export async function qtCron(env){const DB=lgDB(env),AU=env&&env.AU;if(!DB||!AU)return;await init(DB);const L=await listGet(DB,false);if(!L||!L.list||!L.list.length)return;
  const done={};for(const r of (await DB.prepare("SELECT k,v,COUNT(*) c FROM itqt GROUP BY k,v").all()).results||[])done[r.k+"|"+r.v]=r.c;
  const t0=Date.now();let n=0;
  for(const T of L.list){if((done[T.k+"|"+T.v]||0)>=114)continue;
    const have=new Set(((await DB.prepare("SELECT s FROM itqt WHERE k=? AND v=?").bind(T.k,T.v).all()).results||[]).map(x=>+x.s)),bad=pj(await mget(DB,"qtr|bad|"+T.k))||{};let ch=0;
    for(let s=1;s<=114;s++){if(have.has(s))continue;if(bad[s]&&Date.now()-bad[s].at<6*3600e3)continue;if(n>=30||Date.now()-t0>24000){if(ch)await mset(DB,"qtr|bad|"+T.k,JSON.stringify(bad));return}
      try{await suraGet(DB,AU,T,s,1);if(bad[s]){delete bad[s];ch=1}}catch(z){bad[s]={at:Date.now(),m:String(z&&z.message||z).slice(0,60)};ch=1}n++}
    if(ch)await mset(DB,"qtr|bad|"+T.k,JSON.stringify(bad))}}
export async function QT(X){const {a,o,req,DB,env,SUP,json,cors,ses}=X,AU=env&&env.AU;await init(DB);
  const H=async s=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",te(s)))].map(x=>x.toString(16).padStart(2,"0")).join("");
  const e=String(o.e||"").trim().toLowerCase().slice(0,120);let own=false;
  if(e&&o.h&&SUP.includes(e)){try{const r=await DB.prepare("SELECT h FROM itq WHERE e=?").bind(e).first(),hh=await H("itq|"+String(o.h));if(r&&r.h&&(r.h===hh||(await ses(e,hh))))own=true}catch(z){}}
  const pub=(await mget(DB,"qtr|pub"))!=="0";/* مفتوحة للناس بعد اعتماد المالك (27 Dec «نعم»، «خلي الناس يستفيدون منه»)، ولا يظهر منها إلا ما اكتمل نسخه وفُحص؛ والمالك يقفلها من «المزيد» */
  if(a==="qtp"){/* المالك وحده يفتح الترجمات للناس أو يقفلها */if(!own)return json({ok:false,err:"perm"});await mset(DB,"qtr|pub",o.set?"1":"0");return json({ok:true,pub:o.set?1:0})}
  const L=await listGet(DB,false),list=(L&&L.list)||[];
  if(a==="qtl"&&o.hc){/* حديث اليوم بلغة المستخدم لأيام محددة */const l=String(o.hc);if((!pub&&!own)||!HCL.test(l))return json({ok:false,err:"off"});const ids=(Array.isArray(o.ids)?o.ids:[]).map(x=>+x).filter(x=>Number.isInteger(x)&&x>0&&x<100000).slice(0,8);const P=ids.length?await hcPack(DB,l,ids):null;return json(P?{ok:true,l,o:P}:{ok:false,err:"wait"})}
  if(a==="qtl"&&o.hd){/* حزمة ترجمة الأذكار للغة واحدة */const l=String(o.hd);if((!pub&&!own)||!/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(l))return json({ok:false,err:"off"});return json({ok:true,...(await hdPack(DB,l))})}
  if(a==="qtl"){if(!pub&&!own)return json({ok:true,pub:0,list:[]});const ef=await effs(DB);
    const out=[];for(const T0 of list){const x=ef(T0),T=x.T;if(!x.f&&!own)continue;out.push({k:T.k,l:T.l,d:T.d,v:T.v,t:T.t,te:T.te,ds:T.ds,de:T.de,c:x.c,e:own?x.e:undefined,f:x.f})}
    return json({ok:true,pub:pub?1:0,own:own?1:0,src:"QuranEnc.com",sub:SUB,list:out,hd:await hdLangs(DB),er:own?(pj(await mget(DB,"qtr|err"))||null):undefined})}
  if(a==="qts"){if(!pub&&!own)return json({ok:false,err:"off"});const T0=list.filter(x=>x.k===String(o.k||""))[0];if(!T0)return json({ok:false,err:"none"});
    const x=(await effs(DB,T0.k))(T0),T=x.T;if(!own&&!x.f)return json({ok:false,err:"none"});/* لغير المالك: الترجمة المكتملة المفحوصة فقط */
    const S=(Array.isArray(o.s)?o.s:[o.s]).map(x=>+x).filter(x=>Number.isInteger(x)&&x>=1&&x<=114).slice(0,12);if(!S.length)return json({ok:false,err:"bad"});
    const dy=new Date().toISOString().slice(0,10),ip=(await H("qtip|"+(req.headers.get("CF-Connecting-IP")||"x"))).slice(0,20),ck="qtc|"+dy+"|"+ip,c0=+(await mget(DB,ck))||0;if(c0>=1500)return json({ok:false,err:"many"});
    await DB.prepare("INSERT INTO itmeta (k,v) VALUES (?,'1') ON CONFLICT(k) DO UPDATE SET v=CAST(CAST(v AS INTEGER)+1 AS TEXT)").bind(ck).run();if(c0===0){try{await DB.prepare("DELETE FROM itmeta WHERE k>='qtc|' AND k<?").bind("qtc|"+new Date(Date.now()-2*864e5).toISOString().slice(0,10)).run()}catch(z){}}
    const B=[];for(const s of S){let b=null;try{b=await suraGet(DB,AU,T,s,1)}catch(z){return json({ok:false,err:"src",s,m:String(z&&z.message||z).slice(0,60)})}if(!b)return json({ok:false,err:"src",s});B.push(b)}
    return new Response('{"ok":true,"k":'+JSON.stringify(T.k)+',"v":'+JSON.stringify(T.v)+',"r":['+B.join(",")+']}',{headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}})}
  return json({ok:false,err:"op"})}
