/* 12 Dec owner («2»: تسريع النموذج داخل الجهاز): نموذج المتابعة (Tilawa) يعمل هنا في مسار جانبي للأجهزة البطيئة، حتى لا تتجمّد الصفحة ولا يتوقف المكرفون أثناء التحليل */
var T=null,S={},A=0,C=0,L=0;
/* 13 Dec owner («انقله»): على تطبيق الأندرويد الجديد يعمل النموذج بمحرّك الأندرويد (أسرع من محرّك المتصفح بنحو الضعف): هذا المسار يشغّل Tilawa embedded، ويطلب كل تحليل من التطبيق عن طريق الصفحة. حالة النموذج تبقى في التطبيق */
var HQ={},HN=0,KEEP=new WeakSet(),ST={};
function hostCall(fn,args){return new Promise(function(res,rej){var id="h"+(++HN);HQ[id]=function(r){var j;try{j=JSON.parse(r)}catch(e){rej(new Error("bad reply"));return}if(j&&j.err)rej(new Error(j.err));else res(j)};P({c:"host",id:id,fn:fn,args:args})})}
function b64(buf){var u=new Uint8Array(buf),s="",i;for(i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}
function unb64(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer}
function allZero(buf){var u=new Uint32Array(buf.byteLength>>2);for(var i=0;i<u.length;i++)if(u[i])return false;return true}
/* 13 Dec («يتأخر»): قياس أين يذهب الوقت: تشغيل النموذج في الأندرويد (nm) وعمل الأندرويد كله (nk) والذهاب والعودة من الصفحة (rt) */var NR=0,NM=0,NK=0,RT=0,WL=0,WN=0,WM=0;(function(){var t=Date.now();setInterval(function(){var n=Date.now(),l=Math.max(0,n-t-250);t=n;WL+=l;WN++;if(l>WM)WM=l},250)})();
function BN(){var t=Date.now(),a=new Float32Array(4096),x=0;for(var k=0;k<300;k++){for(var i=0;i<4096;i++){a[i]=a[i]*0.5+i*0.25;x+=a[i]}}return (Date.now()-t)+(x>0?0:1)}
var HOST={platform:"android",app:"istithkar",backend:"onnxruntime-android",
 loadModel:function(f){return hostCall("ortLoad",JSON.stringify(f)).then(function(j){return j.h})},
 run:function(h,feeds){var f=feeds.map(function(t){var o={name:t.name,type:t.type,dims:t.dims};if(KEEP.has(t.data))o.keep=1;else if(t.name!=="x"&&allZero(t.data))o.z=1;else o.b64=b64(t.data);return o});
  var t0=Date.now();NR++;return hostCall("ortRun",JSON.stringify({h:h,f:f})).then(function(j){NM+=j.nms||0;NK+=j.tms||0;RT+=Date.now()-t0;return j.o.map(function(t){if(t.keep){var ab=new ArrayBuffer(0);KEEP.add(ab);return {name:t.name,type:t.type,dims:t.dims,data:ab}}return {name:t.name,type:t.type,dims:t.dims,data:unb64(t.b64)}})})},
 release:function(h){P({c:"host",id:"r",fn:"ortRelease",args:h});return null},
 loadText:function(f){return caches.open("tw-ref").then(function(c){return c.match(f.url).then(function(m){return m||fetch(f.url).then(function(r){if(!r.ok)throw new Error("ref http "+r.status);return c.put(f.url,r.clone()).then(function(){return r})})})}).catch(function(){return fetch(f.url)}).then(function(r){return r.text()})}};
function nativeInit(d){return fetch(d.lib).then(function(r){if(!r.ok)throw new Error("lib http "+r.status);return r.text()}).then(function(tx){(0,eval)(tx+"\n;self.Tilawa=Tilawa;");P({c:"imp",ms:0});return self.Tilawa.create({tier:"lite",telemetry:false,threads:d.threads||1},HOST)})}
function P(m){try{self.postMessage(m)}catch(e){try{self.postMessage(JSON.parse(JSON.stringify(m)))}catch(z){}}}
self.onmessage=function(ev){var d=ev.data||{};
  if(d.c==="hostr"){var f=HQ[d.id];delete HQ[d.id];if(f)f(d.res);return}
  if(d.c==="init"&&d.native){var t1=Date.now();nativeInit(d).then(function(t){T=t;P({c:"ready",bn:BN(),ms:Date.now()-t1,coi:0,hc:(self.navigator&&navigator.hardwareConcurrency)||0,nat:1})},function(e){P({c:"fail",m:"native "+String(e&&e.message)})});return}
  if(d.c==="init"){var t0=Date.now();import("https://esm.sh/@tilawa/core@2.3.0/web?deps=onnxruntime-web@1.30.0").then(function(m){P({c:"imp",ms:Date.now()-t0});return m.createTilawa({tier:"lite",telemetry:false,threads:self.crossOriginIsolated?Math.max(1,Math.min(4,((self.navigator&&navigator.hardwareConcurrency)||2)-1)):1,onProgress:function(p){P({c:"prog",f:(p&&p.fraction)||0})}})}).then(function(t){T=t;P({c:"ready",ms:Date.now()-t0,coi:self.crossOriginIsolated?1:0,hc:(self.navigator&&navigator.hardwareConcurrency)||0})},function(e){P({c:"fail",m:String(e&&e.message)})});return}
  if(d.c==="start"){NR=NM=NK=RT=WL=WN=WM=0;try{var s=d.P?T.startMemorization(d.P,d.o):T.startFreeRecitation();S[d.id]={s:s,q:Promise.resolve()};var cp=s.capabilities;P({c:"caps",id:d.id,cp:{modelVersion:cp&&cp.modelVersion,supported:cp&&cp.supported}});s.subscribe(function(e){P({c:"ev",id:d.id,e:e})})}catch(e){P({c:"err",id:d.id,m:"start "+(e&&e.message)})}return}
  var x=S[d.id];if(!x)return;
  if(d.c==="push"){x.q=x.q.then(function(){if(x.dead){P({c:"pd",id:d.id,n:0});return}var t=Date.now();return Promise.resolve(x.s.pushAudio(d.a,16000)).then(function(){A+=d.a.length;C+=Date.now()-t;P({c:"pd",id:d.id,n:d.a.length});if(Date.now()-L>10000){L=Date.now();P({c:"st",a:Math.round(A/1600)/10,ms:C,nr:NR,nm:NM,nk:NK,rt:RT,wl:Math.round(WL/Math.max(1,WN)),wm:WM})}})}).catch(function(e){P({c:"err",id:d.id,m:"push "+(e&&e.message)})});return}
  /* 12 Dec: بعد «تم» لا يُكمَل تحليل الصوت المتأخر (كان يشغل الجهاز دقائق بعد المرة ويبطئ المرة التالية) */if(d.c==="end"){x.dead=1;x.q=x.q.then(function(){return x.s.end()}).then(function(){var m=[];try{m=x.s.mistakes()||[]}catch(z){}P({c:"st",a:Math.round(A/1600)/10,ms:C});P({c:"ended",id:d.id,m:m});delete S[d.id]},function(e){P({c:"ended",id:d.id,m:[],er:String(e&&e.message)});delete S[d.id]})}
};
