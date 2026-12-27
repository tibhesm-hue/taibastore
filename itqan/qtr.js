/* 27 Dec owner («ما أبي شيء خارج المجمع»، «خلي الناس يستفيدون منه مرة جميعا، وتأكد من… ترجمات القرآن ومعاني القرآن»): ترجمات معاني القرآن آية آية.
   قرار المالك (27 Dec، «نعم، وابدا اول بالمجمع»): موقع المجمع ينشر ترجماته كتباً مصوّرة ومنصة مطوّريه نص القرآن فقط، فلا نصّ لترجماته آية آية. فاعتُمدت «موسوعة القرآن الكريم» QuranEnc.com بنصها كما هو مع ذكر المصدر ورقم الإصدار.
   القائمة الأولى MJ: ترجمات مترجموها هم أنفسهم من نشر لهم المجمع (قوبلت الأسماء بصفحة المجمع)، وتُنسخ أولاً. لا يُكتب للناس أنها طبعة المجمع، لأن المصدر لا ينص على ذلك وبعضها روجع بعدها. القائمة الثانية OT: لغات ليس لمترجم المجمع فيها نسخة في الموسوعة، ترجمة واحدة لكل لغة.
   وما يُعتمد يُؤخذ كما هو ويُحفظ في مخزن استذكار نفسه، ولا تُقبل سورة إلا إذا طابق عدد آياتها وترتيبها المصحف (6236 آية في 114 سورة)، ولا تظهر ترجمة لأحد حتى تكتمل سورها كلها، وتبقى للمالك وحده حتى يفتحها. الخادم لا يغيّر حرفاً من النص */
const MJ=["english_hilali_khan","urdu_junagarhi","indonesian_complex","turkish_shahin","hindi_omari","chinese_makin","hausa_gummi","portuguese_nasr","german_bubenheim","japanese_saeedsato","tamil_baqavi","malayalam_kunhi","telugu_muhammad","kannada_hamza","kurdish_bamoki","azeri_musayev","kyrgyz_hakimov","afar_hamza","lingala_zakaria"];
const OT=["bengali_rwwad","french_rashid","persian_ih","spanish_garcia","swahili_rwwad","pashto_rwwad","somali_yacob","uzbek_rwwad","tajik_arifi","uyghur_saleh","tagalog_rwwad","vietnamese_rwwad","thai_rwwad","khmer_rwwad","amharic_sadiq","yoruba_mikail","oromo_rwwad","fulani_rwwad","albanian_rwwad","bosnian_rwwad","serbian_rwwad","croatian_rwwad","macedonian_group","romanian_project","dutch_center","swedish_rwwad","lithuanian_rwwad","georgian_rwwad","gujarati_omari","assamese_rafeeq","punjabi_arif","sinhalese_mahir","bisayan_rwwad","maguindanao_rwwad","ankobambara_dayyan","kinyarwanda_assoc","ikirundi_gehiti","moore_rwwad","asante_harun"];
const ALLOW=[...MJ,...OT];
const EMP={};/* ترجمة فيها آيات بلا نص لا تُعرض حتى تُراجع؛ إن تبيّن أن المصدر دمجها قصداً كُتب عددها هنا */
const SUB="من موسوعة القرآن الكريم QuranEnc.com، بنصها كما هو";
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
  const pub=(await mget(DB,"qtr|pub"))==="1";
  if(a==="qtp"){/* المالك وحده يفتح الترجمات للناس أو يقفلها */if(!own)return json({ok:false,err:"perm"});await mset(DB,"qtr|pub",o.set?"1":"0");return json({ok:true,pub:o.set?1:0})}
  const L=await listGet(DB,false),list=(L&&L.list)||[];
  if(a==="qtl"){if(!pub&&!own)return json({ok:true,pub:0,list:[]});const ef=await effs(DB);
    const out=[];for(const T0 of list){const x=ef(T0),T=x.T;if(!x.f&&!own)continue;out.push({k:T.k,l:T.l,d:T.d,v:T.v,t:T.t,te:T.te,ds:T.ds,de:T.de,c:x.c,e:own?x.e:undefined,f:x.f})}
    return json({ok:true,pub:pub?1:0,own:own?1:0,src:"QuranEnc.com",sub:SUB,list:out,er:own?(pj(await mget(DB,"qtr|err"))||null):undefined})}
  if(a==="qts"){if(!pub&&!own)return json({ok:false,err:"off"});const T0=list.filter(x=>x.k===String(o.k||""))[0];if(!T0)return json({ok:false,err:"none"});
    const x=(await effs(DB,T0.k))(T0),T=x.T;if(!own&&!x.f)return json({ok:false,err:"none"});/* لغير المالك: الترجمة المكتملة المفحوصة فقط */
    const S=(Array.isArray(o.s)?o.s:[o.s]).map(x=>+x).filter(x=>Number.isInteger(x)&&x>=1&&x<=114).slice(0,12);if(!S.length)return json({ok:false,err:"bad"});
    const dy=new Date().toISOString().slice(0,10),ip=(await H("qtip|"+(req.headers.get("CF-Connecting-IP")||"x"))).slice(0,20),ck="qtc|"+dy+"|"+ip,c0=+(await mget(DB,ck))||0;if(c0>=1500)return json({ok:false,err:"many"});
    await DB.prepare("INSERT INTO itmeta (k,v) VALUES (?,'1') ON CONFLICT(k) DO UPDATE SET v=CAST(CAST(v AS INTEGER)+1 AS TEXT)").bind(ck).run();if(c0===0){try{await DB.prepare("DELETE FROM itmeta WHERE k>='qtc|' AND k<?").bind("qtc|"+new Date(Date.now()-2*864e5).toISOString().slice(0,10)).run()}catch(z){}}
    const B=[];for(const s of S){let b=null;try{b=await suraGet(DB,AU,T,s,1)}catch(z){return json({ok:false,err:"src",s,m:String(z&&z.message||z).slice(0,60)})}if(!b)return json({ok:false,err:"src",s});B.push(b)}
    return new Response('{"ok":true,"k":'+JSON.stringify(T.k)+',"v":'+JSON.stringify(T.v)+',"r":['+B.join(",")+']}',{headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}})}
  return json({ok:false,err:"op"})}
