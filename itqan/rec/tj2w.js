/* 14 Dec owner («ودي إنهن جميع»، «ما بيأثر على سرعة الجوال؟»): «تجويد ٢» في خيط منفصل (Worker) حتى لا تتجمّد الصفحة أثناء القراءة */
/* 14 Dec owner («وتجويد… مثل ما سويت التلاوة»): ملفات «تجويد ٢»؛ 15 Dec owner («حملها من نفس التطبيق مثل الحزمة»): صارت داخل التطبيق نفسه (rec/m/tj2) لا من الخادم */var TJB=new URL("m/tj2/",self.location.href).href;importScripts(TJB+"ort/ort.wasm.min.js?v=1");
var MEL=null,SES=null,LD=null,PHC={};
var PH=["ء","ب","ت","ث","ج","ح","خ","د","ذ","ر","ز","س","ش","ص","ض","ط","ظ","ع","غ","ف","ق","ك","ل","م","ن","ه","و","ي","ا","ۦ","ۥ","َ","ُ","ِ","۪","ـ","ٲ","ڇ","ں","۾","ۜ","ؙ"];
var LNG="اۦۥ",LNM={"ا":"ـا","ۦ":"ـي","ۥ":"ـو"},HAR="َُِ",CONS="ءبتثجحخدذرزسشصضطظعغفقكلمنهوي",VN={"َ":"فتحة","ُ":"ضمة","ِ":"كسرة"},THR=0.7,ONSET=3;

var SES=null;
/* ---- لوغاريتم طيف ميل كما في Whisper (80 حزمة، نافذة 400، قفزة 160) ---- */
var CS=null,SN=null,WIN=null;
function melInit(){if(CS)return;CS=new Float32Array(201*400);SN=new Float32Array(201*400);for(var k=0;k<201;k++)for(var n=0;n<400;n++){var a=2*Math.PI*k*n/400;CS[k*400+n]=Math.cos(a);SN[k*400+n]=Math.sin(a)}WIN=new Float32Array(400);for(var i=0;i<400;i++)WIN[i]=0.5-0.5*Math.cos(2*Math.PI*i/400)}
function logMel(x){melInit();var L=x.length,P=new Float32Array(L+400);for(var i=0;i<L;i++)P[i+200]=x[i];for(i=0;i<200;i++){P[199-i]=x[Math.min(L-1,i+1)];P[L+200+i]=x[Math.max(0,L-2-i)]}
 var T=Math.floor(L/160);T-=T%2;T=Math.min(3000,T);var out=new Float32Array(80*T),fr=new Float32Array(400),pw=new Float32Array(201),mx=-1e9;
 for(var t=0;t<T;t++){var o=t*160;for(i=0;i<400;i++)fr[i]=P[o+i]*WIN[i];
  for(var k=0;k<201;k++){var re=0,im=0,b=k*400;for(i=0;i<400;i++){re+=fr[i]*CS[b+i];im-=fr[i]*SN[b+i]}pw[k]=re*re+im*im}
  for(var m=0;m<80;m++){var R=MEL[m],s0=R[0],W=R[1],v=0;for(i=0;i<W.length;i++)v+=W[i]*pw[s0+i];v=Math.log10(Math.max(v,1e-10));out[m*T+t]=v;if(v>mx)mx=v}}
 for(i=0;i<out.length;i++)out[i]=(Math.max(out[i],mx-8)+4)/4;return {d:out,T:T}}
/* ---- السماع: مقطع ≤ 25 ثانية ---- */
async function hear1(x){var LEAD=6400,a=new Float32Array(x.length+2*LEAD);a.set(x,LEAD);var M=logMel(a);
 var r=await SES.run({mel:new ort.Tensor("float32",M.d,[1,80,M.T]),riwaya:new ort.Tensor("int64",BigInt64Array.from([0n]),[1])});var lp=r[Object.keys(r)[0]],F=lp.dims[1],V=lp.dims[2],d=lp.data,step=a.length/16000/F,o=[],p=[],prev=0;
 for(var t=0;t<F;t++){var bi=0,bv=-1e9;for(var c=0;c<V;c++){var z=d[t*V+c];if(z>bv){bv=z;bi=c}}if(bi!==prev&&bi!==0){o.push(PH[bi-1]);p.push(Math.exp(bv))}prev=bi}return {o:o,p:p}}
function cuts(x){var P=[],s=0,lo=14,hi=24;while(x.length-s>hi*16000){var b0=s+lo*16000,n=(hi-lo)*16000,best=1e9,bi=0;for(var i=0;i+3200<n;i+=800){var e=0;for(var j=0;j<3200;j+=8){var v=x[b0+i+j];e+=v*v}if(e<best){best=e;bi=i}}var c=b0+bi+1600;P.push([s,c]);s=c}P.push([s,x.length]);return P}
async function hear(x,say){var C=cuts(x),o=[],p=[],st=[];for(var i=0;i<C.length;i++){if(say)say(i+1,C.length);st.push(o.length);var h=await hear1(x.subarray(C[i][0],C[i][1]));o=o.concat(h.o);p=p.concat(h.p);await new Promise(function(r){setTimeout(r,0)})}return {o:o,p:p,st:st}}
/* ---- المطابقة: المتوقَّع مقابل المسموع ---- */
function align(E,H){var n=E.length,m=H.length,W=m+1,D=new Uint16Array((n+1)*W),i,j;for(j=0;j<=m;j++)D[j]=j;for(i=1;i<=n;i++){D[i*W]=i;var e=E[i-1];for(j=1;j<=m;j++){var c=D[(i-1)*W+j-1]+(e===H[j-1]?0:1),u=D[(i-1)*W+j]+1,l=D[i*W+j-1]+1;D[i*W+j]=c<u?(c<l?c:l):(u<l?u:l)}}
 var map=new Int32Array(n).fill(-1);i=n;j=m;while(i>0&&j>0){var v=D[i*W+j];if(v===D[(i-1)*W+j-1]+(E[i-1]===H[j-1]?0:1)){map[i-1]=j-1;i--;j--}else if(v===D[(i-1)*W+j]+1)i--;else j--}return map}
function judge(R,h){/* R: {E:[], w:[كلمة لكل رمز], ae:{آخر رمز في الآية}} */var E=R.E,H=h.o,P=h.p,map=align(E,H),nw=R.words.length,tot=new Int32Array(nw),ok=new Int32Array(nw),notes=[],onset={};h.st.forEach(function(s){for(var k=0;k<ONSET;k++)onset[s+k]=1});
 /* 14 Dec owner («ولا الضالون… ما خطأها»؛ «المد لا تفعل»): طول المدّ لا يُحسب في «هل سُمعت الكلمة» — كان «الضالّين» بمدّه الطويل يُعدّ غير مسموع فلا يُفحص */for(var i=0;i<E.length;i++){if(i>0&&LNG.indexOf(E[i])>=0&&E[i-1]===E[i])continue;tot[R.w[i]]++;if(map[i]>=0&&H[map[i]]===E[i])ok[R.w[i]]++}
 var heardW=[];for(var w=0;w<nw;w++)heardW[w]=tot[w]>0&&ok[w]>=0.5*tot[w];
 function sure(j){for(var k=j-1;k<=j+1;k++)if(k>=0&&k<P.length&&P[k]<THR)return false;return true}
 for(i=0;i<E.length;i++){var j=map[i];if(j<0||H[j]===E[i])continue;var w=R.w[i];if(!heardW[w])continue;var e=E[i],g=H[j];if(!sure(j))continue;
  /* 14 Dec owner («قلت ولا الضالون… ما خطأها»): حرف المدّ المبدّل (ياء مكان واو أو ألف) خطأ حركة أيضاً، ولو في آخر الآية */if(LNG.indexOf(e)>=0&&LNG.indexOf(g)>=0){notes.push({w:w,k:"v",t:"قلتَ «"+LNM[g]+"» بدل «"+LNM[e]+"»"})}else if(HAR.indexOf(e)>=0&&HAR.indexOf(g)>=0){if(i>0&&map[i-1]>=0&&H[map[i-1]]===E[i-1])notes.push({w:w,k:"v",t:"الحركة: "+VN[g]+" بدل "+VN[e]})}
  else if(CONS.indexOf(e)>=0&&CONS.indexOf(g)>=0){if(i<ONSET||onset[j]||R.end[i])continue;var nb=(i>0&&map[i-1]>=0&&H[map[i-1]]===E[i-1])||(i+1<E.length&&map[i+1]>=0&&H[map[i+1]]===E[i+1]);if(nb)notes.push({w:w,k:"l",t:"نطقتَ «"+g+"» بدل «"+e+"»"})}}
 return {notes:notes,heardW:heardW}}
var PHC={};
async function ref(su,a1,a2){var k=("00"+su).slice(-3);if(!PHC[k])PHC[k]=await (await fetch(TJB+"ph/"+k+".json?v=2")).json();var J=PHC[k],E=[],w=[],end=[],words=[],ay=[];for(var a=a1;a<=a2;a++){var X=J[a];if(!X)continue;var ph=Array.from(X[0]),sp=X[1],b0=E.length,w0=words.length;for(var q=0;q<X[2].length;q++){words.push(X[2][q]);ay.push(q===X[2].length-1?a:0)}for(var i=0;i<ph.length;i++){var wi=0;for(q=0;q<sp.length/2;q++)if(i>=sp[2*q]&&i<sp[2*q+1]){wi=q;break}else if(i>=sp[2*q+1])wi=q;E.push(ph[i]);w.push(w0+wi);end.push(i>=ph.length-3?1:0)}}return {E:E,w:w,end:end,words:words,ay:ay}}


function load(){if(LD)return LD;LD=(async function(){ort.env.wasm.wasmPaths=TJB+"ort/";ort.env.wasm.numThreads=1;MEL=await (await fetch(TJB+"mel.json?v=1")).json();SES=await ort.InferenceSession.create(TJB+"model-web.onnx?v=1",{executionProviders:["wasm"]});return true})();return LD}
async function refSegs(G){var E=[],w=[],end=[],words=[],ay=[],su=[];for(var g=0;g<G.length;g++){var k=("00"+G[g].s).slice(-3);if(!PHC[k])PHC[k]=await (await fetch(TJB+"ph/"+k+".json?v=2")).json();var J=PHC[k];for(var a=G[g].f;a<=G[g].t;a++){var X=J[a];if(!X)continue;var ph=Array.from(X[0]),sp=X[1],w0=words.length;for(var q=0;q<X[2].length;q++){words.push(X[2][q]);ay.push(a);su.push(G[g].s)}for(var i=0;i<ph.length;i++){var wi=0;for(q=0;q<sp.length/2;q++)if(i>=sp[2*q]&&i<sp[2*q+1]){wi=q;break}else if(i>=sp[2*q+1])wi=q;E.push(ph[i]);w.push(w0+wi);end.push(i>=ph.length-3?1:0)}}}return {E:E,w:w,end:end,words:words,ay:ay,su:su}}

var Q=Promise.resolve();
/* 14 Dec owner («يشتغل الفحص لكن ما يظهر إلا بعد ما ينتهي»): الفحص الكامل يجري أثناء القراءة على نفس الأجزاء (14–24 ثانية) وبنفس الطريقة، فالنتيجة هي نفسها؛ ولا يُعرض شيء إلا بعد «تم» */
var SB=null;function sGrow(n){if(SB.x.length>=n)return;var c=Math.max(n,SB.x.length*2),y=new Float32Array(c);y.set(SB.x.subarray(0,SB.len));SB.x=y}
async function sStep(fin){var lo=14,hi=24;while(SB.len-SB.s>hi*16000){var x=SB.x,s=SB.s,b0=s+lo*16000,n=(hi-lo)*16000,best=1e9,bi=0;for(var i=0;i+3200<n;i+=800){var e=0;for(var j=0;j<3200;j+=8){var v=x[b0+i+j];e+=v*v}if(e<best){best=e;bi=i}}var c=b0+bi+1600;await load();SB.st.push(SB.o.length);var h=await hear1(SB.x.subarray(s,c));SB.o=SB.o.concat(h.o);SB.p=SB.p.concat(h.p);SB.s=c}
 if(fin){await load();SB.st.push(SB.o.length);var h2=await hear1(SB.x.subarray(SB.s,SB.len));SB.o=SB.o.concat(h2.o);SB.p=SB.p.concat(h2.p);SB.s=SB.len}}
self.onmessage=function(ev){var d=ev.data;
 if(d.c==="sb"){Q=Q.then(function(){SB={x:new Float32Array(16000*60),len:0,s:0,o:[],p:[],st:[]}});return}
 if(d.c==="sp"){Q=Q.then(async function(){if(!SB)return;sGrow(SB.len+d.x.length);SB.x.set(d.x,SB.len);SB.len+=d.x.length;try{await sStep(false)}catch(e){SB.bad=String(e&&e.message||e)}});return}
 if(d.c==="sf"){Q=Q.then(async function(){try{if(!SB||SB.len!==d.n||SB.bad)throw new Error("nostream "+(SB?SB.len+"/"+d.n+(SB.bad?" "+SB.bad:""):"none"));var t0=Date.now();await sStep(true);var h={o:SB.o,p:SB.p,st:SB.st},R=await refSegs(d.G),J=judge(R,h),out=[];J.notes.forEach(function(n){out.push({s:R.su[n.w],a:R.ay[n.w],w:R.words[n.w],k:n.k,t:n.t})});var heard=0;J.heardW.forEach(function(v){if(v)heard++});SB=null;self.postMessage({id:d.id,r:{notes:out,heard:heard,n:R.words.length,ms:Date.now()-t0,sec:Math.round(d.n/16000),st:1}})}catch(e){SB=null;self.postMessage({id:d.id,err:String(e&&e.message||e)})}});return}
 Q=Q.then(async function(){try{await load();var t0=Date.now(),h=await hear(d.x),R=await refSegs(d.G),J=judge(R,h),out=[];J.notes.forEach(function(n){out.push({s:R.su[n.w],a:R.ay[n.w],w:R.words[n.w],k:n.k,t:n.t})});var heard=0;J.heardW.forEach(function(v){if(v)heard++});self.postMessage({id:d.id,r:{notes:out,heard:heard,n:R.words.length,ms:Date.now()-t0,sec:Math.round(d.x.length/16000)}})}catch(e){self.postMessage({id:d.id,err:String(e&&e.message||e)})}})};
