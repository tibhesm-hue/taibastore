/* 14 Dec owner («حزمة استذكار… إلزامية للي بيكرر… قفل مع مخرج»): حزمة واحدة تنزل أول دخول وتُحفظ في الجوال (صفحة التسجيل وملفاتها، «تجويد ٢» ونصوص السور، ونموذج Tilawa)، فتعمل القراءة والتصحيح بعدها بلا نت.
   التسجيل مقفل حتى تكتمل، مع مخرج: بعد 3 دقائق يفتح ويكمل التنزيل في الخلفية. وإذا نزلت حزمة جديدة (PV أكبر) يظهر زر «حدّث الحزمة» والتسجيل يبقى مفتوحاً بالقديمة */
(function(){var PV=1,KEY="itqpkg2",B=(document.currentScript&&document.currentScript.src||"").replace(/pkg\.js.*$/,""),TJB="https://itqan.w-f-almateq.workers.dev/tj/";
function st(){try{var s=JSON.parse(localStorage.getItem(KEY)||"null");if(!s&&localStorage.getItem("itqpkg1")){s={v:1,t:+localStorage.getItem("itqpkg1")};localStorage.setItem(KEY,JSON.stringify(s))}return s}catch(e){return null}}
function done(){var s=st();return !!(s&&s.v>=1)}function fresh(){var s=st();return !!(s&&s.v>=PV)}
function lg(m){try{fetch("https://itqan.w-f-almateq.workers.dev/?it=uperr&k=taj-48132d5dec65",{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify({e:"a@b.co",sid:"pkg",d:"",step:"pkg",msg:String(m).slice(0,118),on:1,ua:String(navigator.userAgent||"").slice(0,90),tj:0})}).catch(function(){})}catch(e){}}
function files(){var F=[[B+"rec/",.3],[B+"rec/index.html",.3],[B+"pkg.js?v=1",.01],[B+"rec/tww.js?v=17",.02],[B+"rec/tj2lib.js?v=5",.01],[B+"rec/tj2w.js?v=5",.01],[B+"rec/mp4mux.js",.05],[B+"fx.js",.01],[B+"rec/lib/tw-web-2.4.0.js",.6],[B+"rec/lib/tilawa-embedded-2.3.0-p5.js",.6],[TJB+"ort/ort.wasm.min.js?v=1",.1],[TJB+"ort/ort-wasm-simd-threaded.mjs",.03],[TJB+"ort/ort-wasm-simd-threaded.wasm",11],[TJB+"mel.json?v=1",.01],[TJB+"model-web.onnx?v=1",26]];for(var q=1;q<=114;q++)F.push([TJB+"ph/"+("00"+q).slice(-3)+".json?v=2",.03]);return F}
var S={run:0,p:0,err:0,pr:null,el:null,ok:0,upd:0},T0K="itqpkgT";
function t0(){try{var t=+sessionStorage.getItem(T0K)||0;if(!t){t=Date.now();sessionStorage.setItem(T0K,String(t))}return t}catch(e){return S.t0||(S.t0=Date.now())}}
function draw(){var el=S.el;if(!el)return;var d=done(),f=fresh(),h="";
 var box=function(red,inner){return '<div style="background:#FFF8E6;border:1.5px solid '+(red?"#B3261E":"#A8802F")+';border-radius:14px;padding:12px;margin:10px 0;text-align:right;direction:rtl"><div style="font-weight:800;font-size:16px;color:#3B2A08">📦 حزمة استذكار</div>'+inner+'</div>'},mu='<div style="color:#5F5E5A;font-size:13px">',btn=function(t){return '<div style="text-align:center;margin-top:10px"><button data-pkgb="1" style="background:#E8D08E;border:1.5px solid #A8802F;border-radius:12px;padding:9px 22px;font-weight:800;color:#3A2A08;font-family:inherit;font-size:15px">'+t+'</button></div>'};
 if(S.run){var pc=Math.max(1,Math.min(99,Math.round(S.p*100)));h=box(0,mu+'تنزل مرة واحدة، وبعدها تقرأ ويصحّح لك بلا نت</div><div style="height:10px;background:#F1E4BD;border-radius:6px;overflow:hidden;margin:8px 0 4px"><i style="display:block;height:100%;width:'+pc+'%;background:#A8802F"></i></div>'+mu+'ينزّل… '+pc+'٪ · أبقِ البرنامج مفتوحاً</div>')}
 else if(S.ok){h='<div style="text-align:center;font-weight:800;color:#8A6414;font-size:14px;margin:8px 0;direction:rtl">✅ حزمة استذكار مكتملة · تقرأ بلا نت</div>'}
 else if(d&&!f){h=box(1,mu+'في حزمة جديدة (النسخة '+PV+')</div>'+btn("حدّث الحزمة")+mu.replace('">','text-align:center;margin-top:6px">')+'القديمة تبقى تعمل حتى تكتمل الجديدة</div>')}
 else if(!d&&S.err){h=box(1,mu+'توقف التنزيل عند '+Math.round(S.p*100)+'٪ — شغّل النت ليكمل</div>'+btn("أكمل التنزيل"))}
 el.innerHTML=h;var b=el.querySelector("[data-pkgb]");if(b)b.onclick=function(){run(S.opts||{})}}
function run(o){o=o||{};S.opts=o;if(S.run)return S.pr;S.run=1;S.err=0;S.ok=0;t0();var F=files(),tot=0,got=0,bad=0,i=0,twW=o.tw?(o.twW||40):0,twP=0,ts=Date.now();F.forEach(function(f){tot+=f[1]});tot+=twW;
 var up=function(){S.p=(got+twW*twP)/tot;draw()};up();
 function one(){if(i>=F.length)return Promise.resolve();var f=F[i++];return fetch(f[0]).then(function(r){if(!r.ok)bad++;return r.arrayBuffer()}).then(function(){got+=f[1];up()},function(){bad++}).then(one)}
 var W=[];for(var k=0;k<4;k++)W.push(one());
 S.pr=Promise.all(W).then(function(){if(!o.tw||bad)return bad?"skip":"none";return o.tw(function(p){twP=Math.max(twP,Math.min(1,+p||0));up()}).then(function(h){twP=1;up();return h},function(e){bad++;return "twfail "+String(e&&e.message).slice(0,30)})})
  .then(function(how){S.run=0;if(!bad){try{localStorage.setItem(KEY,JSON.stringify({v:PV,t:Date.now()}))}catch(e){}S.ok=1;S.p=1;setTimeout(function(){S.ok=0;draw()},8000)}else S.err=1;lg((bad?"part bad="+bad:"done v"+PV)+" tw="+how+" "+Math.round((Date.now()-ts)/1000)+"s");draw();try{o.onEnd&&o.onEnd(!bad)}catch(e){}return !bad});
 return S.pr}
/* القفل: صحيح = التسجيل مقفل الآن. المخرج: 3 دقائق من أول ظهور للحزمة في هذه الجلسة */
function gate(){if(done())return false;var w=Date.now()-t0();if(w>180000){if(!S.byp){S.byp=1;lg("gate bypass "+Math.round(w/1000)+"s p="+Math.round(S.p*100))}return false}if(!S.run)run(S.opts||{});try{S.el&&S.el.scrollIntoView({block:"center",behavior:"smooth"});navigator.vibrate&&navigator.vibrate(60)}catch(e){}return true}
function mount(el,o){S.el=el;S.opts=o||{};if(!fresh()){if(!done())run(S.opts);else draw()}}
window.ITQPKG={done:done,fresh:fresh,run:run,gate:gate,mount:mount,state:S,PV:PV}})();
