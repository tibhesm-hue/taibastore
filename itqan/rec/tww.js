/* 12 Dec owner («2»: تسريع النموذج داخل الجهاز): نموذج المتابعة (Tilawa) يعمل هنا في مسار جانبي للأجهزة البطيئة، حتى لا تتجمّد الصفحة ولا يتوقف المكرفون أثناء التحليل */
var T=null,S={},A=0,C=0,L=0;
function P(m){try{self.postMessage(m)}catch(e){try{self.postMessage(JSON.parse(JSON.stringify(m)))}catch(z){}}}
self.onmessage=function(ev){var d=ev.data||{};
  if(d.c==="init"){var t0=Date.now();import("https://esm.sh/@tilawa/core@2.3.0/web?deps=onnxruntime-web@1.30.0").then(function(m){P({c:"imp",ms:Date.now()-t0});return m.createTilawa({tier:"lite",telemetry:false,threads:self.crossOriginIsolated?Math.max(1,Math.min(4,((self.navigator&&navigator.hardwareConcurrency)||2)-1)):1,onProgress:function(p){P({c:"prog",f:(p&&p.fraction)||0})}})}).then(function(t){T=t;P({c:"ready",ms:Date.now()-t0,coi:self.crossOriginIsolated?1:0,hc:(self.navigator&&navigator.hardwareConcurrency)||0})},function(e){P({c:"fail",m:String(e&&e.message)})});return}
  if(d.c==="start"){try{var s=d.P?T.startMemorization(d.P,d.o):T.startFreeRecitation();S[d.id]={s:s,q:Promise.resolve()};var cp=s.capabilities;P({c:"caps",id:d.id,cp:{modelVersion:cp&&cp.modelVersion,supported:cp&&cp.supported}});s.subscribe(function(e){P({c:"ev",id:d.id,e:e})})}catch(e){P({c:"err",id:d.id,m:"start "+(e&&e.message)})}return}
  var x=S[d.id];if(!x)return;
  if(d.c==="push"){x.q=x.q.then(function(){var t=Date.now();return Promise.resolve(x.s.pushAudio(d.a,16000)).then(function(){A+=d.a.length;C+=Date.now()-t;P({c:"pd",id:d.id,n:d.a.length});if(Date.now()-L>10000){L=Date.now();P({c:"st",a:Math.round(A/1600)/10,ms:C})}})}).catch(function(e){P({c:"err",id:d.id,m:"push "+(e&&e.message)})});return}
  if(d.c==="end"){x.q=x.q.then(function(){return x.s.end()}).then(function(){var m=[];try{m=x.s.mistakes()||[]}catch(z){}P({c:"st",a:Math.round(A/1600)/10,ms:C});P({c:"ended",id:d.id,m:m});delete S[d.id]},function(e){P({c:"ended",id:d.id,m:[],er:String(e&&e.message)});delete S[d.id]})}
};
