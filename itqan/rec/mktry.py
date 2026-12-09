# 9 Dec: يولّد صفحة تجربة المالك rec/try.html من صفحة التسجيل الحقيقية rec/index.html (نسخة طبق الأصل)
# مع استبدال محرّك المتابعة الحية بالنموذج القرآني الصغير (خادم Modal). صفحة الطلاب نفسها لا تُمسّ.
import io
s = io.open("index.html", encoding="utf8").read()


def rep(a, b, n=1):
    global s
    assert s.count(a) >= 1, a[:60]
    s = s.replace(a, b, n)


rep('var HMS=(function(){', 'var HMS=true||(function(){')
rep('HMB.push(out);HMN+=out.length;', 'HMB.push(out);ZQ.push(out);HMN+=out.length;')
rep('try{fetch(HMU,{method:"POST",body:wav16(new Float32Array(16000))}).catch(function(){})}catch(e){}HMIV=setInterval(hmTick,1000);hmPaint();hmSt("تشتغل (قريب)… اقرأ");',
    'zStart();HMIV=setInterval(function(){zTick(0)},500);hmPaint();hmSt("يجهّز النموذج الصغير…");')
rep('function hmStop(){if(!HMRUN&&!HMON)return;', 'function hmStop(){if(!HMRUN&&!HMON)return;try{zTick(1)}catch(z){}')
Z = r'''
/* 9 Dec owner («حط لي مربع التجربة كأني أقرأ حقيقة»): محرّك المتابعة في صفحة التجربة = النموذج القرآني الصغير بست سماعات */
var ZU="https://amalmateq1--itq-zip-z-web.us-east.modal.run",ZT="itqzip-7c41e9a0b3d85f26",ZQ=[],ZSID=null,ZB=0,ZM=[],ZAL={},ZW=[];
/* إيقاظ الخادم عند فتح الصفحة حتى يكون جاهزاً قبل بدء القراءة (أول تشغيل بعد خمول يأخذ ثوانيَ) */
var ZN=0,ZER=0,ZT0=Date.now();try{fetch(ZU+"/start?t="+ZT,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({ref:["1:1"]})}).then(function(){try{UPR("z","warm "+(Date.now()-ZT0)+"ms")}catch(e){}}).catch(function(e){try{UPR("zerr","warm "+(e&&e.message))}catch(z){}})}catch(e){}
function zStart(){ZQ=[];ZSID=null;ZB=0;ZM=[];ZAL={};ZW=[];ZN=0;ZER=0;var zt=Date.now(),R=[],per={};HME.forEach(function(e,i){if(!e[1])return;var q=e[0].split(":"),a=q[0]+":"+q[1];if(!per[a]){per[a]=[];R.push(a)}per[a].push(i)});
 fetch(ZU+"/start?t="+ZT,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({ref:R})}).then(function(r){return r.json()}).then(function(j){if(j.error){hmSt("تعذّر: "+j.error);try{UPR("zerr","start "+j.error)}catch(e){}return}try{UPR("z","start ok "+(Date.now()-zt)+"ms w="+j.words.length)}catch(e){}
  var m=[];R.forEach(function(a,ai){var n=j.wc[ai],L=per[a];for(var k=0;k<n;k++)m.push(L[Math.min(L.length-1,Math.floor(k*L.length/n))])});ZM=m;ZW=j.words;ZSID=j.sid;hmSt("تشتغل… اقرأ")}).catch(function(e){hmSt("تعذّر الاتصال بالنموذج الصغير: "+(e&&e.message));try{UPR("zerr","startnet "+(e&&e.message))}catch(z){}})}
function zTick(fin){if(!ZSID){if(fin)try{UPR("zerr","fin without session q="+ZQ.length)}catch(e){}return}if(ZB&&!fin)return;var n=0,i;for(i=0;i<ZQ.length;i++)n+=ZQ[i].length;if(!fin&&n<4000)return;var a=new Float32Array(n),p=0;for(i=0;i<ZQ.length;i++){a.set(ZQ[i],p);p+=ZQ[i].length}ZQ=[];
 var o=new Int16Array(n);for(i=0;i<n;i++){var v=Math.max(-1,Math.min(1,a[i]));o[i]=v<0?v*32768:v*32767}var sid=ZSID,t0=Date.now();if(fin)ZSID=null;else ZB=1;
 fetch(ZU+"/step?sid="+sid+"&t="+ZT+(fin?"&fin=1":""),{method:"POST",body:o.buffer}).then(function(r){return r.json()}).then(function(j){ZB=0;if(j.error){ZER++;try{UPR("zerr","step "+j.error)}catch(e){}return}ZN++;if(fin){try{UPR("z","fin n="+ZN+" er="+ZER+" w="+j.w.join("").replace(/p+$/,"")+" slow="+j.slow)}catch(e){}return}if(!HMRUN)return;try{zApply(j,Date.now()-t0)}catch(e){try{UPR("zerr","apply "+(e&&e.message))}catch(z){}}}).catch(function(e){ZB=0;ZER++;try{UPR("zerr","stepnet "+(e&&e.message))}catch(z){}})}
function zApply(j,dt){var E=HME,mx=-1,RD={},MS={};if(!E)return;j.w.forEach(function(c,i){var h=ZM[i];if(h==null)return;if(c!=="p"&&h>mx)mx=h;if(c==="r")RD[h]=1});
 (j.errs||[]).forEach(function(x){if(x.got==="—")return;var h=ZM[x.w];if(h==null)return;(MS[h]=MS[h]||[]).push("سُمع «"+x.got+"» والمتوقع «"+x.exp+"»")});
 if(mx+1>HMP)HMP=mx+1;while(HMP<E.length&&!E[HMP][1])HMP++;
 HMERR={};HMEL=[];HMEK={};var nw=[];Object.keys(MS).forEach(function(h){var wd=E[h][2].replace(/[ۖ-ۭ]/g,"").replace(/\s*[٠-٩0-9]+$/,"").trim();if(RD[h]){HMERR[E[h][0]]=1;if(!ZAL[h]){ZAL[h]=1;nw.push("«"+wd+"»")}}hmEL(E[h][0],(RD[h]?"":"راجع ")+"«"+wd+"»: "+MS[h].join("، "))});
 if(!HMEL.length){try{var oe=document.getElementById("hmel");if(oe)oe.innerHTML=""}catch(e){}}
 if(nw.length)hmAlert(nw.join(" "));hmPaint();hmSt("كُشف "+HMP+" من "+E.length+" · رد الخادم "+Math.round(dt/100)/10+"ث")}
function hmStart(){'''
rep('\nfunction hmStart(){', Z)
rep('VER="ن172"', 'VER="ن172 · تجربة"')
io.open("try.html", "w", encoding="utf8").write(s)
print("ok", len(s))
