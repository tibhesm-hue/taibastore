/* 10 Dec owner («نعم وخل التنبيه يختار من الجوال»): تنبيهات الصلاة من الخادم — الأذان والإقامة و«اقترب» تصل والجوال مقفل، بصوت التنبيه الذي يختاره المستخدم من إعدادات جواله (لا صوت خاص من البرنامج).
   الجهاز يسجّل اشتراكه وموقعه وإعداداته في جدول itpush، ومؤقّت كل دقيقة يحسب أوقات أم القرى ويرسل (Web Push مشفّر RFC 8291 + VAPID). مفتاح VAPID يُولَّد أول مرة ويُحفظ في D1. */
const te=s=>new TextEncoder().encode(s);
const cat=(...a)=>{let n=0;a.forEach(x=>n+=x.length);const o=new Uint8Array(n);let i=0;a.forEach(x=>{o.set(x,i);i+=x.length});return o};
const b64u=b=>{const u=new Uint8Array(b);let s="";for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
const ub64=s=>{s=String(s).replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";const r=atob(s),u=new Uint8Array(r.length);for(let i=0;i<r.length;i++)u[i]=r.charCodeAt(i);return u};
const SUB="https://tibhesm-hue.github.io/taibastore/itqan/";
const OKEP=/^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//;
const lgDB=env=>Object.values(env||{}).find(v=>v&&typeof v.prepare==="function"&&typeof v.batch==="function");
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"};
const J=(o,s)=>new Response(JSON.stringify(o),{status:s||200,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
let READY=false;
async function init(DB){if(READY)return;await DB.batch([DB.prepare("CREATE TABLE IF NOT EXISTS itpush(h TEXT PRIMARY KEY,ep TEXT,p TEXT,a TEXT,lat REAL,lng REAL,tz REAL,st TEXT,ts INTEGER)"),DB.prepare("CREATE TABLE IF NOT EXISTS itpkv(k TEXT PRIMARY KEY,v TEXT)")]);READY=true}
async function vap(DB){let r=await DB.prepare("SELECT v FROM itpkv WHERE k='vapid'").first();if(!r){const kp=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);const prv=await crypto.subtle.exportKey("jwk",kp.privateKey),pub=b64u(await crypto.subtle.exportKey("raw",kp.publicKey));await DB.prepare("INSERT OR IGNORE INTO itpkv(k,v) VALUES('vapid',?)").bind(JSON.stringify({prv,pub})).run();r=await DB.prepare("SELECT v FROM itpkv WHERE k='vapid'").first()}return JSON.parse(r.v)}
async function jwt(j,aud){const h=b64u(te(JSON.stringify({typ:"JWT",alg:"ES256"}))),p=b64u(te(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+43200,sub:SUB}))),k=await crypto.subtle.importKey("jwk",j.prv,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]),s=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},k,te(h+"."+p));return h+"."+p+"."+b64u(s)}
/* تشفير الحمولة aes128gcm (RFC 8291)؛ fix لاختبار القيم الثابتة فقط */
export async function enc(ua,auth,text,fix){const ap=(fix&&fix.kp)||await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);const apub=new Uint8Array(await crypto.subtle.exportKey("raw",ap.publicKey));const uk=await crypto.subtle.importKey("raw",ua,{name:"ECDH",namedCurve:"P-256"},false,[]);const sec=new Uint8Array(await crypto.subtle.deriveBits({name:"ECDH",public:uk},ap.privateKey,256));const salt=(fix&&fix.salt)||crypto.getRandomValues(new Uint8Array(16));
  const hk=async(ikm,sl,info,len)=>{const k=await crypto.subtle.importKey("raw",ikm,"HKDF",false,["deriveBits"]);return new Uint8Array(await crypto.subtle.deriveBits({name:"HKDF",hash:"SHA-256",salt:sl,info},k,len*8))};
  const ikm=await hk(sec,auth,cat(te("WebPush: info\0"),ua,apub),32),cek=await hk(ikm,salt,te("Content-Encoding: aes128gcm\0"),16),nonce=await hk(ikm,salt,te("Content-Encoding: nonce\0"),12);
  const ck=await crypto.subtle.importKey("raw",cek,"AES-GCM",false,["encrypt"]),ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv:nonce},ck,cat(te(text),new Uint8Array([2]))));
  const hd=new Uint8Array(21);hd.set(salt,0);new DataView(hd.buffer).setUint32(16,4096);hd[20]=65;return cat(hd,apub,ct)}
async function send(V,row,obj){const aud=new URL(row.ep).origin,body=await enc(ub64(row.p),ub64(row.a),JSON.stringify(obj));const r=await fetch(row.ep,{method:"POST",headers:{"Content-Encoding":"aes128gcm","Content-Type":"application/octet-stream",TTL:"1800",Urgency:"high",Authorization:"vapid t="+await jwt(V,aud)+", k="+V.pub},body});return r.status}
/* أوقات أم القرى: الفجر 18.5°، العصر بالظل مثله، العشاء بعد المغرب 90 دقيقة (120 في رمضان) — نفس حساب الصفحة */
const R=Math.PI/180,sin=d=>Math.sin(d*R),cos=d=>Math.cos(d*R),tan=d=>Math.tan(d*R),asin=x=>Math.asin(x)/R,acos=x=>Math.acos(x)/R,atan2=(y,x)=>Math.atan2(y,x)/R,acot=x=>Math.atan(1/x)/R,fx=(a,b)=>{a=a-b*Math.floor(a/b);return a<0?a+b:a};
function sun(jd){const D=jd-2451545,g=fx(357.529+0.98560028*D,360),q=fx(280.459+0.98564736*D,360),L=fx(q+1.915*sin(g)+0.02*sin(2*g),360),e=23.439-0.00000036*D,RA=atan2(cos(e)*sin(L),cos(L))/15;return{d:asin(sin(e)*sin(L)),eq:q/15-fx(RA,24)}}
export function times(y,mo,da,tz,lat,lng,ram){if(mo<=2){y--;mo+=12}const A=Math.floor(y/100),B=2-A+Math.floor(A/4),jd=Math.floor(365.25*(y+4716))+Math.floor(30.6001*(mo+1))+da+B-1524.5-lng/(15*24);
  const mid=t=>fx(12-sun(jd+t).eq,24),ang=(a,t,ccw)=>{const s=sun(jd+t),Z=mid(t),V=acos((-sin(a)-sin(s.d)*sin(lat))/(cos(s.d)*cos(lat)))/15;return Z+(ccw?-V:V)},asr=t=>{const s=sun(jd+t);return ang(-acot(1+tan(Math.abs(lat-s.d))),t)};
  let t={f:5,s:6,d:12,a:13,m:18};const it=()=>{t={f:ang(18.5,t.f/24,1),s:ang(0.833,t.s/24,1),d:mid(t.d/24),a:asr(t.a/24),m:ang(0.833,t.m/24)}};it();it();
  return t}
const DAYMS=864e5;
export function dayTimes(ms,tz,lat,lng){const L=new Date(ms+tz*36e5),y=L.getUTCFullYear(),mo=L.getUTCMonth()+1,da=L.getUTCDate();let ram=false;try{ram=new Intl.DateTimeFormat("en-u-ca-islamic-umalqura",{month:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(y,mo-1,da,12)))==="9"}catch(e){}
  const t=times(y,mo,da,tz,lat,lng),base=Date.UTC(y,mo-1,da)-tz*36e5,o={};["f","s","d","a","m"].forEach(k=>{o[k]=base+Math.round((t[k]+tz-lng/15)*60)*60000});o.d+=60000;o.i=o.m+(ram?120:90)*60000;return o}
const NM={f:"الفجر",s:"الشروق",d:"الظهر",a:"العصر",m:"المغرب",i:"العشاء"};
/* أحداث الجهاز بين lo و hi */
export function events(row,lo,hi){const st=JSON.parse(row.st||"{}"),on=st.on||{},qn=st.qn||{},of=st.of||{},iq=st.iq||{},pp=st.pre,out=[];const PRE=k=>typeof pp==="object"&&pp?(+pp[k]||0):(+pp||0);for(let d=-1;d<=1;d++){const T=dayTimes(hi+d*DAYMS,row.tz,row.lat,row.lng);["f","s","d","a","m","i"].forEach(k=>{const n=NM[k],pre=PRE(k),ev=[];if(on[k])ev.push([T[k]+(k==="s"?(+of.s||0)*60000:0),"a",k==="s"?"الشروق الآن":"حان وقت صلاة "+n,k==="s"?"":"حيّ على الصلاة"]);if(k!=="s"&&(qn[k]==null?on[k]:qn[k])&&iq[k])ev.push([T[k]+iq[k]*60000,"q","إقامة صلاة "+n,"قد قامت الصلاة"]);if(k!=="s"&&pre)ev.push([T[k]-pre*60000,"p","اقترب وقت صلاة "+n,"بقي "+pre+" دقيقة على الأذان"]);ev.forEach(v=>{if(v[0]>lo&&v[0]<=hi)out.push({t:v[2],b:v[3],g:"itqpr"+k+v[1]+v[0]})})});const T2=dayTimes(hi+(d+1)*DAYMS,row.tz,row.lat,row.lng),nl=T2.f-T.m;[["h",T.m+nl/2,"منتصف الليل الآن","انتصف الليل؛ وقت للذكر والقيام"],["t",T2.f-nl/3,"دخل الثلث الأخير من الليل","وقت النزول الإلهي والدعاء"]].forEach(v=>{const tt=v[1]+(+of[v[0]]||0)*60000;if(on[v[0]]&&tt>lo&&tt<=hi)out.push({t:v[2],b:v[3],g:"itqpr"+v[0]+tt})})}
  (st.wd||[]).forEach(w=>{for(let d=-1;d<=1;d++){const tz=+row.tz||0,L=hi+d*DAYMS+tz*3600e3,mid=Math.floor(L/DAYMS)*DAYMS-tz*3600e3,dw=new Date(mid+tz*3600e3).getUTCDay();if(w.d&&w.d.length&&w.d.indexOf(dw)<0)continue;let t;if(w.k){if(!row.lat&&!row.lng)continue;const T=dayTimes(mid+12*3600e3,row.tz,row.lat,row.lng);t=T[w.k]+w.m*60000}else t=mid+w.m*60000;if(t>lo&&t<=hi)out.push({t:"حان وقت وِردك",b:w.n||"وِردي",g:"itqwd"+w.i+t})}});
  const seen={};return out.filter(x=>seen[x.g]?false:(seen[x.g]=1))}
/* 16 Dec owner (قروب الحلقة): تنبيه رسالة لعدة اشتراكات؛ يرجع الاشتراكات المنتهية لتُحذف */
export async function pushTo(DB,rows,obj){await init(DB);const V=await vap(DB),dead=[];await Promise.all((rows||[]).slice(0,120).map(async r=>{try{const s=await send(V,r,obj);if(s===404||s===410)dead.push(r.ep)}catch(e){}}));return dead}
export const PR={
  async fetch(req,env){const u=new URL(req.url),a=u.searchParams.get("it");if(u.pathname.startsWith("/au/"))return auRoute(req,env,u);if(a!=="pkey"&&a!=="psub"&&a!=="punsub")return null;if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});const DB=lgDB(env);if(!DB)return J({ok:false},500);
    try{await init(DB);if(a==="pkey")return J({ok:true,pub:(await vap(DB)).pub});if(req.method!=="POST")return J({ok:false},405);const txt=await req.text();if(txt.length>6000)return J({ok:false},413);let o={};try{o=JSON.parse(txt)}catch(e){}
      const ep=o.sub&&o.sub.endpoint||o.endpoint||"";if(!OKEP.test(ep))return J({ok:false,m:"ep"},400);const h=b64u(await crypto.subtle.digest("SHA-256",te(ep)));
      if(a==="punsub"){await DB.prepare("DELETE FROM itpush WHERE h=?").bind(h).run();return J({ok:true})}
      const kk=o.sub&&o.sub.keys||{};if(!kk.p256dh||!kk.auth)return J({ok:false,m:"keys"},400);const lat=+o.lat,lng=+o.lng,tz=+o.tz;if(!(Math.abs(lat)<=90&&Math.abs(lng)<=180&&Math.abs(tz)<=14))return J({ok:false,m:"loc"},400);
      const cl=x=>{const r={};"fsdamiht".split("").forEach(k=>{if(x&&x[k]!=null&&isFinite(+x[k]))r[k]=+x[k]});return r},cp=x=>typeof x==="object"&&x?(()=>{const r=cl(x);Object.keys(r).forEach(k=>r[k]=Math.max(0,Math.min(30,r[k])));return r})():Math.max(0,Math.min(30,+x||0)),of0=cl(o.of),of1={};Object.keys(of0).forEach(k=>of1[k]=Math.max(-180,Math.min(180,of0[k])));/* 10 Dec owner («وِردي»): تنبيهات الأوراد: وقت ثابت بالدقيقة أو بعد صلاة بدقائق، وأيام الأسبوع */const wd=(Array.isArray(o.wd)?o.wd:[]).slice(0,12).map(x=>({i:String(x&&x.i||"").slice(0,12),n:String(x&&x.n||"").slice(0,40),k:/^[fami]$/.test(x&&x.k)?x.k:"",m:Math.max(0,Math.min(1439,Math.round(+(x&&x.m)||0))),d:(Array.isArray(x&&x.d)?x.d:[]).map(Number).filter(v=>v>=0&&v<=6)})).filter(x=>x.i),st=JSON.stringify({on:cl(o.on),qn:cl(o.qn),iq:cl(o.iq),pre:cp(o.pre),of:of1,wd});
      await DB.prepare("INSERT INTO itpush(h,ep,p,a,lat,lng,tz,st,ts) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(h) DO UPDATE SET p=excluded.p,a=excluded.a,lat=excluded.lat,lng=excluded.lng,tz=excluded.tz,st=excluded.st,ts=excluded.ts").bind(h,ep,kk.p256dh,kk.auth,lat,lng,tz,st,Date.now()).run();
      return J({ok:true})}catch(e){return J({ok:false,m:String(e&&e.message||e).slice(0,160)},500)}},
  async cron(env){const DB=lgDB(env);if(!DB)return;await init(DB);const now=Date.now(),g=await DB.prepare("SELECT v FROM itpkv WHERE k='lc'").first();let lo=g?+g.v:now-60000;if(now-lo>600000||lo>now)lo=now-60000;
    await DB.prepare("INSERT INTO itpkv(k,v) VALUES('lc',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(now)).run();
    const rows=(await DB.prepare("SELECT * FROM itpush").all()).results||[];if(!rows.length)return;const V=await vap(DB),dead=[];
    for(let i=0;i<rows.length;i+=20)await Promise.all(rows.slice(i,i+20).map(async row=>{try{const ev=events(row,lo,now);for(const e of ev){const s=await send(V,row,e);if(s===404||s===410){dead.push(row.h);break}}}catch(e){}}));
    if(dead.length)await DB.batch(dead.map(h=>DB.prepare("DELETE FROM itpush WHERE h=?").bind(h)));
    /* اشتراك لم يتجدد منذ 120 يوماً يُحذف */await DB.prepare("DELETE FROM itpush WHERE ts<?").bind(now-120*DAYMS).run()}
};

/* 15 Dec owner («حل المشكلة»: الاستماع بلا نت): صوت الآيات يمرّ عن طريق خادم استذكار ويُحفظ في مخزنه (au/القارئ/السورةوالآية.mp3)؛ أول طلب يُجلب من مصدر التلاوات ثم يبقى في المخزن */
const AUH={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, HEAD, OPTIONS","Access-Control-Allow-Headers":"Range, Content-Type","Access-Control-Expose-Headers":"Content-Length, Content-Range, Accept-Ranges, X-Itq","Accept-Ranges":"bytes","Cache-Control":"public, max-age=31536000, immutable","Content-Type":"audio/mpeg"};
async function auRoute(req,env,u){
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:AUH});
  if(req.method!=="GET"&&req.method!=="HEAD")return new Response("method",{status:405,headers:AUH});
  const m=/^\/au\/([A-Za-z0-9_\-]{3,60}kbps)\/(\d{6})\.mp3$/.exec(u.pathname);
  if(!m||!env.AU)return new Response("not found",{status:404,headers:{"Access-Control-Allow-Origin":"*"}});
  const su=+m[2].slice(0,3),ay=+m[2].slice(3);if(su<1||su>114||ay>286)return new Response("not found",{status:404,headers:{"Access-Control-Allow-Origin":"*"}});
  const key="au/"+m[1]+"/"+m[2]+".mp3";let buf=null,src="r2";
  const o=await env.AU.get(key);
  if(o)buf=await o.arrayBuffer();
  else{src="up";for(const b of ["https://everyayah.com/data/","https://mirrors.quranicaudio.com/everyayah/"]){try{const r=await fetch(b+m[1]+"/"+m[2]+".mp3",{cf:{cacheTtl:86400}});if(!r.ok)continue;const x=await r.arrayBuffer();const h=new Uint8Array(x.slice(0,3));/* ملف mp3 فعلاً (ID3 أو إطار صوت) لا صفحة خطأ */if(x.byteLength<800||!((h[0]===0x49&&h[1]===0x44&&h[2]===0x33)||(h[0]===0xFF&&(h[1]&0xE0)===0xE0)))continue;buf=x;break}catch(e){}}
    if(!buf)return new Response("upstream",{status:502,headers:{"Access-Control-Allow-Origin":"*"}});
    try{await env.AU.put(key,buf,{httpMetadata:{contentType:"audio/mpeg"}})}catch(e){}}
  const T=buf.byteLength,H=Object.assign({},AUH,{"X-Itq":src}),rg=/^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range")||"");
  if(rg&&(rg[1]!==""||rg[2]!=="")){let s=rg[1]===""?Math.max(0,T-(+rg[2])):+rg[1],e=(rg[1]===""||rg[2]==="")?T-1:Math.min(+rg[2],T-1);if(s>=T||s>e)return new Response(null,{status:416,headers:Object.assign(H,{"Content-Range":"bytes */"+T})});
    H["Content-Range"]="bytes "+s+"-"+e+"/"+T;H["Content-Length"]=String(e-s+1);return new Response(req.method==="HEAD"?null:buf.slice(s,e+1),{status:206,headers:H})}
  H["Content-Length"]=String(T);return new Response(req.method==="HEAD"?null:buf,{status:200,headers:H})}
