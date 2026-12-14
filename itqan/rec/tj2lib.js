/* 14 Dec: واجهة «تجويد ٢» في الصفحة؛ العمل كله في tj2w.js (خيط منفصل) */
(function(){var W=null,N=0,P={};function wk(){if(!W){W=new Worker("tj2w.js?v=6");W.onmessage=function(e){var d=e.data,f=P[d.id];delete P[d.id];if(f)d.err?f[1](new Error(d.err)):f[0](d.r)}}return W}
function runPCM(x,G){return new Promise(function(ok,no){var id=++N;P[id]=[ok,no];var c=new Float32Array(x);wk().postMessage({id:id,x:c,G:G},[c.buffer])})}
async function blob16(b){var ab=await b.arrayBuffer(),AC=new (window.AudioContext||window.webkitAudioContext)(),buf=await AC.decodeAudioData(ab);try{AC.close()}catch(e){}var OC=new OfflineAudioContext(1,Math.ceil(buf.duration*16000),16000),src=OC.createBufferSource();src.buffer=buf;src.connect(OC.destination);src.start();return (await OC.startRendering()).getChannelData(0)}
function sBeg(){wk().postMessage({c:"sb"})}function sPush(x){var c=new Float32Array(x);wk().postMessage({c:"sp",x:c},[c.buffer])}function sFin(G,n){return new Promise(function(ok,no){var id=++N;P[id]=[ok,no];wk().postMessage({c:"sf",id:id,G:G,n:n})})}
window.TJ2={sBeg:sBeg,sPush:sPush,sFin:sFin,runPCM:runPCM,run:async function(b,G){return runPCM(await blob16(b),G)}}})();
