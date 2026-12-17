/* 14 Dec owner («حزمة استذكار… إلزامية للي بيكرر… قفل مع مخرج»): حزمة واحدة تنزل أول دخول وتُحفظ في الجوال (صفحة التسجيل وملفاتها، «تجويد ٢» ونصوص السور، ونموذج Tilawa)، فتعمل القراءة والتصحيح بعدها بلا نت.
   التسجيل مقفل حتى تكتمل، مع مخرج: بعد 3 دقائق يفتح ويكمل التنزيل في الخلفية. وإذا نزلت حزمة جديدة (PV أكبر) تكمل بالخلفية والتسجيل يبقى مفتوحاً بالقديمة */
/* 17 Dec owner («لازم تشوف عن مشاكل الحزمة مشاكلها كثيرة») — فحص سجل الأجهزة والكود، وما ثبت عولج هنا:
   1) فحص الملفات كان يسأل الجوال عن كل ملف وحده (نحو 1700 سؤال في كل فتح)؛ الآن تُقرأ قائمة المحفوظ مرة واحدة.
   2) «مكتملة» كانت تُكتب من علامة محفوظة لا من الملفات نفسها؛ الآن يُتحقق من نموذج التصحيح نفسه في الجوال، والناقص ينزل بالخلفية.
   3) «إعادة تحميل الحزمة» كانت تحذف نموذج التصحيح ولا تعيده إذا كان مفتوحاً في الصفحة، وتحذف الملف قبل وصول بديله؛ الآن القديم يبقى حتى يصل الجديد، والنموذج لا يُحذف ما دام سليماً.
   4) كل ملف كان ينتظر 0.4 ثانية بعد وصوله (نحو دقيقة ضائعة في كل تنزيل)؛ أُلغي الانتظار.
   5) تعثّر الخادم المؤقت (503) كان يُفشل الحزمة كلها؛ الآن يُعاد الملف 3 مرات، والطلب المعلّق يُقطع ويُعاد.
   6) صفحتان مفتوحتان كانتا تنزّلان الحزمة معاً؛ الآن واحدة تنزّل والأخرى تنتظرها.
   7) سطر «persist» كان يُسجَّل في كل فتح؛ الآن مرة لكل جهاز */
(function(){var PV=3,KEY="itqpkg2",B=(document.currentScript&&document.currentScript.src||"").replace(/pkg\.js.*$/,""),TJB=B+"rec/m/tj2/";
function st(){try{var s=JSON.parse(localStorage.getItem(KEY)||"null");if(!s&&localStorage.getItem("itqpkg1")){s={v:1,t:+localStorage.getItem("itqpkg1")};localStorage.setItem(KEY,JSON.stringify(s))}return s}catch(e){return null}}
function sset(o){try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}}
function done(){var s=st();return !!(s&&s.v>=1)}function fresh(){var s=st();return !!(s&&s.v>=PV)}
function lg(m){try{fetch("https://itqan.w-f-almateq.workers.dev/?it=uperr&k=taj-48132d5dec65",{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify({e:"a@b.co",sid:"pkg",d:"",step:"pkg",msg:String(m).slice(0,118),on:1,ua:String(navigator.userAgent||"").slice(0,90),tj:0})}).catch(function(){})}catch(e){}}
function files(){var F=[[B+"rec/",.3],[B+"rec/index.html",.3],[B+"pkg.js?v=11",.01],[B+"rec/tww.js?v=17",.02],[B+"rec/tj2lib.js?v=8",.01],[B+"rec/tj2w.js?v=8",.01],[B+"rec/mp4mux.js",.05],[B+"fx.js",.01],[B+"rec/lib/tw-web-2.4.0.js",.6,10000],[B+"rec/lib/tilawa-embedded-2.3.0-p5.js",.6],[B+"rec/tw/v3/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.mjs",.03,20000],[B+"rec/tw/v3/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.wasm",28,28000000],[B+"rec/tw/v3/reference/ref-v3.json",8.5,8000000],[TJB+"ort/ort.wasm.min.js?v=1",.1,10000],[TJB+"ort/ort-wasm-simd-threaded.mjs",.03],[TJB+"ort/ort-wasm-simd-threaded.wasm",11,11000000],[TJB+"mel.json?v=1",.01,1000],[TJB+"model-web.onnx?v=1",26,26000000]];for(var q=1;q<=114;q++)F.push([TJB+"ph/"+("00"+q).slice(-3)+".json?v=2",.03]);/* 15 Dec owner («قطعت النت ولا يقدر يدخل»): نصوص السور كلها ضمن الحزمة، فتُفتح أي سورة بلا نت حتى لو لم تُفتح من قبل */F.push([B+"rec/q.json",1.3,1000000]);for(var q2=1;q2<=114;q2++)F.push([B+"rec/q/"+q2+".json",.015]);/* وصفحات المصحف وخطوطه، فتظهر صفحة المصحف في التسجيل بلا نت */F.push([B+"rec/mo/vp.json?v=2",.06,10000],[B+"rec/om.woff2",.1,1000],[B+"rec/hafs.woff2",.1,1000],[B+"rec/qf/QCF_BSML.woff2",.05,1000]);for(var m2=1;m2<=604;m2++)F.push([B+"rec/mo/"+("00"+m2).slice(-3)+".json?v=2",.008]);return F}
/* ملفات لا تُحفظ من هنا (الصفحة نفسها يحفظها عامل الخدمة في مخزن الصفحات) */
function isPage(u){var k=String(u).split("?")[0];return /\/$/.test(k)||/\/rec\/index\.html$/.test(k)||/\/pkg\.js$/.test(k)}
var S={run:0,p:0,err:0,pr:null,el:null,ok:0,upd:0},T0K="itqpkgT",PK="itqpkgP";
function t0(){try{var t=+sessionStorage.getItem(T0K)||0;if(!t){t=Date.now();sessionStorage.setItem(T0K,String(t))}return t}catch(e){return S.t0||(S.t0=Date.now())}}
function draw(){var el=S.el;if(!el)return;var d=done(),f=fresh(),h="";
 var box=function(red,inner){return '<div style="background:#FFF8E6;border:1.5px solid '+(red?"#B3261E":"#A8802F")+';border-radius:14px;padding:12px;margin:10px 0;text-align:right;direction:rtl"><div style="font-weight:800;font-size:16px;color:#3B2A08">📦 حزمة استذكار</div>'+inner+'</div>'},mu='<div style="color:#5F5E5A;font-size:13px">',btn=function(t){return '<div style="text-align:center;margin-top:10px"><button data-pkgb="1" style="background:#E8D08E;border:1.5px solid #A8802F;border-radius:12px;padding:9px 22px;font-weight:800;color:#3A2A08;font-family:inherit;font-size:15px;box-shadow:0 2px 0 #A8802F">'+t+'</button></div>'};
 if(S.run){var pc=Math.max(1,Math.min(99,Math.round(S.p*100)));h=box(0,mu+'تنزل مرة واحدة، وبعدها تقرأ ويصحّح لك بلا نت</div><div style="height:10px;background:#F1E4BD;border-radius:6px;overflow:hidden;margin:8px 0 4px"><i style="display:block;height:100%;width:'+pc+'%;background:#A8802F"></i></div>'+mu+'ينزّل… '+pc+'٪ · أبقِ البرنامج مفتوحاً</div>')}
 else if(!S.ok&&!S.err&&d&&f&&S.opts&&S.opts.keep){/* 14 Dec owner («وراك ما تحطها فوق ثابتة» ثم «أخاف شريط يضايق القراءة»): سطر صغير رمادي أعلى صفحة القراءة، بلا مربع *//* 17 Dec: السطر يكتب «مكتملة» بعد فحص الملفات نفسها؛ وإن كان فيها ناقص ينزل الآن كتب «تكمل بالخلفية» */h='<div data-pkgt="1" style="text-align:center;color:#8A8778;font-size:12px;margin:4px 0 0;direction:rtl">📦 حزمة استذكار '+(S.fill&&S.miss?'تكمل بالخلفية…':'مكتملة')+'</div>'+(S.open?'<div style="text-align:center;margin:6px 0 2px"><button data-pkgb="1" style="background:#E8D08E;border:1.5px solid #A8802F;border-radius:12px;padding:8px 20px;font-weight:800;color:#3A2A08;font-family:inherit;font-size:14px;box-shadow:0 2px 0 #A8802F">إعادة تحميل الحزمة</button></div>':'')}
 else if(S.ok){h='<div style="text-align:center;font-weight:800;color:#8A6414;font-size:14px;margin:8px 0;direction:rtl">✅ حزمة استذكار مكتملة · تقرأ بلا نت</div>'}
 else if(d&&!f){h=box(1,mu+'في حزمة جديدة (النسخة '+PV+')</div>'+btn("حدّث الحزمة")+mu.replace('">','text-align:center;margin-top:6px">')+'القديمة تبقى تعمل حتى تكتمل الجديدة</div>')}
 else if(S.err&&(!d||S.ferr)){h=box(1,mu+'توقف التنزيل عند '+Math.min(99,Math.round(S.p*100))+'٪ — شغّل النت ليكمل</div>'+btn("أكمل التنزيل"))}
 el.innerHTML=h;var b=el.querySelector("[data-pkgb]");if(b)b.onclick=function(){/* 14 Dec owner («وحط إعادة تحميل… يضغط عليها» ← «نعم ابنه»): إعادة التحميل تجلب كل ملف من جديد؛ ولا تبدأ بلا نت */var fc=!!S.open;if(fc&&navigator.onLine===false)return;S.open=0;S.force=fc;run(S.opts||{})};var tg=el.querySelector("[data-pkgt]");if(tg)tg.onclick=function(){S.open=!S.open;draw()}}
/* ===== أين يُحفظ كل ملف (نفس أماكن عامل الخدمة sw.js) ===== */
function tgt(u){var x=new URL(u,location.href);if(x.origin!==location.origin)return ["itq-ext",x.href];return [/\/itqan\/rec\/(lib|m|q|tw)\//.test(x.pathname)?"itq-dev":"itq-off1",x.origin+x.pathname]}
/* قائمة المحفوظ في الجوال، تُقرأ مرة واحدة: 1 = في المخزن العام، 2 = في مخزن المتابعة */
function snap(){if(!window.caches)return Promise.resolve(null);
 return Promise.all(["itq-off1","itq-dev"].map(function(n){return caches.has(n).then(function(h){return h?caches.open(n).then(function(c){return c.keys()}):[]}).catch(function(){return []})}))
  .then(function(A){var M={};A.forEach(function(K,i){K.forEach(function(r){try{var x=new URL(r.url),k=x.origin+x.pathname;M[k]=(M[k]||0)|(i?2:1)}catch(e){}})});return M},function(){return null})}
function inSnap(M,u){if(!M)return true;try{var t=tgt(u),v=M[t[1]]|0;if(!v)return false;/* ملفات المتابعة يقرؤها عامل الخدمة من المخزنين؛ والبقية من المخزن العام وحده */return t[0]==="itq-dev"?true:!!(v&1)}catch(e){return true}}
function drop(u){try{if(!window.caches)return Promise.resolve();var k=String(u).split("?")[0];return Promise.all(["itq-ext","itq-dev","itq-off1"].map(function(n){return caches.open(n).then(function(c){return Promise.all([c.delete(u),c.delete(k)])})})).catch(function(){})}catch(e){return Promise.resolve()}}
/* 14 Dec (فحص سجل جوال s09: الحزمة «مكتملة» وملفات «تجويد ٢» غير محفوظة): ملفات «تجويد ٢» القديمة من الخادم الخارجي تُحذف */
function dropOld(){try{if(!window.caches)return Promise.resolve();return caches.has("itq-ext").then(function(h){if(!h)return;return caches.open("itq-ext").then(function(c){return c.keys().then(function(K){return Promise.all(K.filter(function(r){return /workers\.dev\/tj\//.test(r.url)}).map(function(r){return c.delete(r)}))})})}).catch(function(){})}catch(e){return Promise.resolve()}}
/* ===== جلب ملف واحد: يُعاد 3 مرات عند انقطاع الشبكة أو تعثّر الخادم (5xx/429)، والطلب المعلّق يُقطع ===== */
function gf(u,n,big){var ac=null,tm=0,o={};try{if(typeof AbortController!=="undefined"){ac=new AbortController();o.signal=ac.signal;/* مهلة سخية: ثلاثة أرباع دقيقة للملف الصغير، وللكبير بحساب 20 كيلوبايت في الثانية */tm=setTimeout(function(){try{ac.abort()}catch(e){}},big?Math.max(120000,big/20):45000)}}catch(e){}
 var again=function(e,ms){/* بلا نت: لا إعادة (تكمل من نفسها حين يرجع النت) */if(n>=2||navigator.onLine===false){if(e)throw e;return null}return new Promise(function(z){setTimeout(z,ms*(n+1))}).then(function(){return gf(u,n+1,big)})};
 return fetch(u,o).then(function(r){clearTimeout(tm);if((r.status>=500||r.status===429)&&n<2){try{r.body&&r.body.cancel()}catch(e){}return again(null,2000)}return r},function(e){clearTimeout(tm);return again(e||new Error("net"),1500)})}
/* ===== حفظ الملف والتحقق من حجمه. الناتج: حجمه المحفوظ (بايت)، أو -1 إن لم يُحفظ =====
   17 Dec: عامل الخدمة يحفظ الملف قبل أن يسلّمه للصفحة، فلا انتظار؛ وإن لم يحفظه (فتح أول بلا عامل خدمة) تحفظه الحزمة بنفسها في نفس المكان */
function keep(u,r){try{if(!window.caches||isPage(u))return r.arrayBuffer().then(function(ab){return ab.byteLength});var t=tgt(u);
  return caches.open(t[0]).then(function(c){return c.match(t[1]).then(function(h){if(h){try{r.body&&r.body.cancel()}catch(e){}return h}return c.put(t[1],r).then(function(){S.kp=(S.kp||0)+1;return c.match(t[1])},function(){/* تعذّر الحفظ في الجوال (امتلاء المساحة غالباً) */return 0})}).then(function(h){return h===0?-2:h?h.blob().then(function(b){return b.size}):-1})}).catch(function(){return -1})}catch(e){return Promise.resolve(-1)}}
function sizeOk(f,n){return n>=100&&!(f[2]&&n<f[2])}
/* يجلب ملفاً ويحفظه. force: يُبقي النسخة القديمة حتى تصل الجديدة سليمة. والملف الذي يصل ناقص الحجم (ردّ معطوب من الخادم) يُعاد مرتين قبل أن يُعدّ متعثراً */
function getOne(f,force,n){n=n||0;return getOne1(f,force).then(function(r){if(r.bad&&/^size \d/.test(r.bad)&&n<2)return new Promise(function(z){setTimeout(z,2500*(n+1))}).then(function(){return getOne(f,force,n+1)});return r})}
function getOne1(f,force){var u=f[0],big=(f[2]||0)>=1000000?f[2]:0;
 if(isPage(u))return gf(u,0,0).then(function(r){if(!r||!r.ok)return {bad:((r&&r.status)||"net")+" "+u.slice(-34)};return r.arrayBuffer().then(function(){return {}})},function(e){return {bad:String(e&&e.message).slice(0,24)+" "+u.slice(-34)}});
 var old=null,t=null;try{t=tgt(u)}catch(e){}
 var pre=(force&&window.caches&&t)?caches.open(t[0]).then(function(c){return c.match(t[1])}).then(function(h){old=h||null;return drop(u)}).catch(function(){}):Promise.resolve();
 var back=function(){/* النسخة القديمة ترجع إن لم تصل الجديدة */if(!old||!window.caches||!t)return Promise.resolve();return caches.open(t[0]).then(function(c){return c.put(t[1],old)}).catch(function(){})};
 return pre.then(function(){return gf(u,0,big)}).then(function(r){if(!r||!r.ok){return back().then(function(){return {bad:((r&&r.status)||"net")+" "+u.slice(-34)}})}
   return keep(u,r).then(function(n){if(!sizeOk(f,n)){return drop(u).then(back).then(function(){return {bad:"size "+n+" "+u.slice(-34)}})}return {}})},
  function(e){return back().then(function(){return {bad:String(e&&e.message).slice(0,24)+" "+u.slice(-34)}})})}
/* ===== نموذج التصحيح (Tilawa): هل هو محفوظ فعلاً؟ =====
   متصفح الجوال والآيفون: النموذج في مخزن Tilawa (tilawa-models) بحجمه الكامل. تطبيق الأندرويد: النموذج في ملفات التطبيق نفسه ولا يُرى من هنا، فيُعتمد على علامة الحزمة */
var TWM={full:["tilawa-v3-full-c16-l256-int8",68114094],lite:["tilawa-v3-lite-c16-l256-int8",24869045]};
function twInfo(o){try{var i=o&&o.twInfo&&o.twInfo();if(i&&TWM[i.tier])return i}catch(e){}return null}
function twHas(tier){try{if(!window.caches||!TWM[tier])return Promise.resolve(true);var m=TWM[tier];
  var sz=function(cn,key,min){return caches.has(cn).then(function(h){if(!h)return false;return caches.open(cn).then(function(c){return c.match(key)}).then(function(r){if(!r)return false;/* الحجم من ترويسة الملف المحفوظ، بلا قراءته (68 ميجا) في كل فتح */var n=+((r.headers&&r.headers.get("content-length"))||0);return n>0?n>=min:true})}).catch(function(){return false})};
  return Promise.all([sz("tilawa-models","https://tilawa.models/"+m[0]+"@1/model.onnx",m[1]),sz("itq-dev",B+"rec/tw/v3/models/"+m[0]+"/1/model.onnx",m[1])]).then(function(a){return !!(a[0]||a[1])})}catch(e){return Promise.resolve(true)}}
/* هل يلزم تنزيل نموذج التصحيح الآن؟ */
function twNeed(o){var s0=st()||{},i=twInfo(o);if(!o||!o.tw)return Promise.resolve(false);if(s0.tw!==1)return Promise.resolve(true);if(!i)return Promise.resolve(false);if(s0.twT&&s0.twT!==i.tier)return Promise.resolve(true);if(i.nat)return Promise.resolve(false);return twHas(i.tier).then(function(h){return !h})}
function twMark(o){try{var s1=st()||{},i=twInfo(o);s1.tw=1;if(i)s1.twT=i.tier;sset(s1)}catch(e){}}
/* يضمن وجود نموذج التصحيح. متصفح الجوال والآيفون من البرنامج الرئيسي (twDirect): ينزل ملف النموذج نفسه ويُحفظ كأي ملف، بلا تشغيل المحرّك في الصفحة (كان يُشغَّل النموذج كاملاً في ذاكرة الصفحة لمجرد حفظه). وفي صفحة التسجيل ينتظر محرّك الصفحة نفسه، ثم يتحقق أن النموذج صار محفوظاً فعلاً. وتطبيق الأندرويد: يحمّله محرّك التطبيق */
function twFile(tier){var m=TWM[tier];return [B+"rec/tw/v3/models/"+m[0]+"/1/model.onnx",0,m[1]]}
function twGet(o,pg){var i=twInfo(o);pg=pg||function(){};/* شبكة أمان: محرّك لا يرد أبداً لا يُبقي الحزمة «تنزّل» إلى الأبد (20 دقيقة) */var tw1=function(){return new Promise(function(res,rej){var t=setTimeout(function(){rej(new Error("tw timeout"))},1200000);o.tw(pg).then(function(h){clearTimeout(t);res(h)},function(e){clearTimeout(t);rej(e)})})};
 var direct=function(){return getOne(twFile(i.tier),false).then(function(r){if(r.bad)throw new Error(r.bad);pg(1);return "web"})};
 if(i&&!i.nat){if(o.twDirect)return twHas(i.tier).then(function(h){if(h){pg(1);return "kept"}return direct()});
  var sure=function(h){return twHas(i.tier).then(function(ok){return ok?h:direct().then(function(){return h})})};
  /* متصفح لا يقدر يشغّل المحرّك (قديم): ملف النموذج ينزل ويُحفظ والحزمة تكتمل، ولا يبقى مربع «توقف التنزيل» يعود في كل فتح */
  return tw1().then(sure,function(){return sure("noeng")})}
 return tw1()}
/* ===== صفحة واحدة تنزّل والأخرى تنتظرها (قفل المتصفح إن وُجد)؛ وإن توقف تقدّم الأخرى 25 ثانية تكمل هذه بنفسها ===== */
function shareP(){try{var n=Date.now();if(n-(S.spt||0)<1000)return;S.spt=n;localStorage.setItem(PK,JSON.stringify({t:n,p:S.p}))}catch(e){}}
function withLock(fn){var L=null;try{L=navigator.locks&&navigator.locks.request?navigator.locks:null}catch(e){}if(!L)return fn();
 return new Promise(function(res){var started=0,go=function(){if(started)return null;started=1;clearInterval(iv);var p;try{p=fn()}catch(e){p=Promise.reject(e)}res(p);return p};
  var lastP=-1,lastT=Date.now(),iv=setInterval(function(){if(started){clearInterval(iv);return}var o=null;try{o=JSON.parse(localStorage.getItem(PK)||"null")}catch(e){}var p=o&&Date.now()-o.t<25000?+o.p||0:-2;if(p!==lastP){lastP=p;lastT=Date.now();if(p>S.p){S.p=p;draw()}}if(p===-2||Date.now()-lastT>25000)go()},1500);
  try{L.request("itqpkg-run",function(){var p=go();return p?Promise.resolve(p).then(function(){},function(){}):null}).catch(function(){go()})}catch(e){go()}})}
/* ===== التنزيل الكامل (أول مرة، أو حزمة جديدة، أو «إعادة تحميل») ===== */
function run(o){o=o||{};S.opts=o;if(S.run)return S.pr;var FC=!!S.force;S.force=0;S.run=1;S.err=0;S.ferr=0;S.ok=0;S.p=0;t0();draw();
 S.pr=withLock(function(){return run1(o,FC)}).then(function(ok){return ok},function(){S.run=0;S.err=1;draw();return false});
 return S.pr}
function run1(o,FC){var F=files(),tot=0,got=0,bad=0,bf="",i=0,twW=o.tw?(o.twW||40):0,twP=0,ts=Date.now(),sk=0;S.kp=0;F.forEach(function(f){tot+=f[1]});tot+=twW;
 var up=function(){S.p=(got+twW*twP)/tot;shareP();draw()};up();
 return Promise.all([FC?Promise.resolve({}):snap(),dropOld()]).then(function(a){var M=a[0];
  function one(){if(i>=F.length)return Promise.resolve();var f=F[i++];if(!FC&&!isPage(f[0])&&M&&inSnap(M,f[0])){got+=f[1];sk++;if(sk%40===0)up();return one()}
   return getOne(f,FC).then(function(r){if(r.bad){bad++;bf=bf||r.bad}else{got+=f[1]}up()}).then(one)}
  var W=[];for(var k=0;k<6;k++)W.push(one());return Promise.all(W)})
 .then(function(){up();if(!o.tw)return "none";/* 17 Dec: تعثّر ملف صغير لا يمنع تنزيل نموذج التصحيح (كان يُترك النموذج كله حتى المحاولة التالية) */if(bad&&navigator.onLine===false)return "skip";
  /* «إعادة تحميل»: نموذج التصحيح لا يُحذف؛ يُتحقق من حجمه، وينزل من جديد إن كان ناقصاً فقط */
  return twNeed(o).then(function(need){var s0=st()||{};if(!need&&s0.tw===1&&fresh()){twP=1;up();return "kept"}
   return twGet(o,function(p){twP=Math.max(twP,Math.min(1,+p||0));up()}).then(function(h){twP=1;up();return h},function(e){bad++;return "twfail "+String(e&&e.message).slice(0,30)})})})
 .then(function(how){S.run=0;if(!bad){var o0=st()||{},n1={v:PV,t:Date.now(),tw:(o.tw&&how&&how!=="none")?1:(o0.tw||0)};var ti=twInfo(o);if(n1.tw&&ti)n1.twT=ti.tier;else if(o0.twT)n1.twT=o0.twT;sset(n1);S.ok=1;S.p=1;setTimeout(function(){S.ok=0;draw()},8000)}else{S.err=1;S.ferr=FC}
  try{localStorage.removeItem(PK)}catch(e){}
  lg((FC?"force ":"")+(bad?"part bad="+bad+" ["+bf+"]":"done v"+PV)+" tw="+how+" "+Math.round((Date.now()-ts)/1000)+"s ctl="+((navigator.serviceWorker&&navigator.serviceWorker.controller)?1:0)+" kp="+(S.kp||0)+" sk="+sk);draw();try{o.onEnd&&o.onEnd(!bad)}catch(e){}return !bad})}
/* القفل: صحيح = التسجيل مقفل الآن. المخرج: 3 دقائق من أول ظهور للحزمة في هذه الجلسة */
function gate(){if(done())return false;var w=Date.now()-t0();if(w>180000){if(!S.byp){S.byp=1;lg("gate bypass "+Math.round(w/1000)+"s p="+Math.round(S.p*100))}return false}if(!S.run)run(S.opts||{});try{S.el&&S.el.scrollIntoView({block:"center",behavior:"smooth"});navigator.vibrate&&navigator.vibrate(60)}catch(e){}return true}
function mount(el,o){S.el=el;S.opts=o||{};if(!fresh()){if(!done()||navigator.onLine!==false)run(S.opts);else draw()}else draw();
 /* 14 Dec (سجل s07: «Could not load the model» بلا نت والحزمة «مكتملة») و16 Dec owner («ليش كل يوم يتحمل… المفروض الحزمة ثابتة ما تنحذف»): لا يُعاد تنزيل الحزمة كلها؛ تُفحص ملفاتها في الجوال بعد أن تهدأ الصفحة، والناقص وحده ينزل بالخلفية بلا شريط ولا قفل */
 try{clearTimeout(S.ft);S.ft=setTimeout(function(){try{if(done()&&!S.run&&!S.fill)fill(S.opts)}catch(e){}},o&&o.fillIn!=null?o.fillIn:3500)}catch(e){}}
/* ===== الفحص الخفيف: الناقص وحده ينزل ===== */
function fill(o){o=o||{};if(S.fill||S.run||navigator.onLine===false)return;if(Date.now()-(S.fat||0)<60000)return;S.fill=1;S.miss=0;S.fat=Date.now();
 var F=files().filter(function(f){return !isPage(f[0])});
 Promise.all([snap(),twNeed(o).catch(function(){return false})]).then(function(a){var M=a[0],needTw=!!a[1],miss=F.filter(function(f){return !inSnap(M,f[0])});
  if(!miss.length&&!needTw)return;S.miss=miss.length+(needTw?1:0);draw();
  lg("fill miss="+miss.length+" tw="+(needTw?1:0)+" ["+miss.slice(0,3).map(function(f){return f[0].split("?")[0].split("/").slice(-2).join("/").slice(0,24)}).join(",")+"]");
  var j=0,bad=0,one=function(){if(j>=miss.length)return Promise.resolve();var f=miss[j++];return getOne(f,false).then(function(r){if(r.bad)bad++}).then(one)};
  return Promise.all([one(),one(),one()]).then(function(){if(needTw&&o.tw&&!bad)return twGet(o).then(function(){twMark(o)},function(){bad++})}).then(function(){lg("fill end bad="+bad)})})
 .catch(function(){}).then(function(){S.fill=0;S.miss=0;draw()})}
/* 16 Dec owner: تخزين دائم — يُطلب من الجوال ألا يمسح ملفات الحزمة من نفسه. 17 Dec: يُطلب مرة في اليوم ويُسجَّل جوابه مرة لكل جهاز (كان يُسجَّل في كل فتح) */
try{if(navigator.storage&&navigator.storage.persist&&Date.now()-(+localStorage.getItem("itqper")||0)>864e5){localStorage.setItem("itqper",String(Date.now()));navigator.storage.persisted().then(function(p){if(p)return;return navigator.storage.persist().then(function(ok){var v=ok?"1":"0";if(localStorage.getItem("itqperL")!==v){localStorage.setItem("itqperL",v);lg("persist "+v)}})}).catch(function(){})}}catch(e){}
/* 15 Dec owner («اذا فتح النت يتحمل كل شيء بالخلفية»): انقطع التنزيل أو بقي ناقصاً ثم رجع النت: يكمل من نفسه بلا ضغط زر */try{addEventListener("online",function(){setTimeout(function(){try{if(S.el&&!S.run)mount(S.el,S.opts)}catch(e){}},2500)})}catch(e){}
/* 17 Dec (فحص الكود): في تطبيق الأندرويد، كل فتح لصفحة التسجيل يحمّل نموذج التصحيح (68 ميجا) في ذاكرة الجهاز بجلسة جديدة، والجلسة السابقة لا تُفرَّغ إلا إذا طلبت الصفحة ذلك، والصفحة لم تكن تطلبه عند الخروج؛ فتتراكم الجلسات مع كل فتح حتى يغلق النظام التطبيق في الأجهزة القليلة الذاكرة. هنا سجل أرقام الجلسات المفتوحة في جلسة التطبيق: تُفرَّغ جلسة الصفحة عند الخروج منها، وما بقي من صفحة سابقة يُفرَّغ عند فتح التالية. (في المتصفح والآيفون لا يوجد محرّك الأندرويد فلا يعمل شيء من هذا) */
var NK="itqnath",NH=[];function nreg(){try{var L=JSON.parse(sessionStorage.getItem(NK)||"[]");return Array.isArray(L)?L:[]}catch(e){return []}}function nset(L){try{sessionStorage.setItem(NK,JSON.stringify(L.slice(-30)))}catch(e){}}
window.ITQNAT={keep:function(h){h=+h;if(!(h>0))return;NH.push(h);var L=nreg();if(L.indexOf(h)<0)L.push(h);nset(L)},gone:function(h){h=+h;NH=NH.filter(function(x){return x!==h});nset(nreg().filter(function(x){return x!==h}))},free:function(all){try{var A=window.AndroidPrayer;if(!A||!A.ortRelease)return 0;var L=all?nreg():NH.slice(),n=0;L.forEach(function(h){try{A.ortRelease(+h);n++}catch(e){}});if(all){nset([]);NH=[]}else{var R=nreg().filter(function(x){return L.indexOf(x)<0});nset(R);NH=[]}return n}catch(e){return 0}},list:function(){return nreg()}};
window.ITQPKG={done:done,fresh:fresh,run:run,gate:gate,mount:mount,fill:fill,twHas:twHas,snap:snap,lg:lg,state:S,PV:PV}})();
