# 10 Dec owner («طبق عليهم كلهم»): نُقل ما جُرّب في مربع التجربة (ت8) إلى صفحة الطلاب rec/index.html مرة واحدة. لا يُشغَّل مرة ثانية.
# (كان: يولّد صفحة تجربة المالك rec/try.html من صفحة التسجيل الحقيقية)
# مع استبدال محرّك المتابعة الحية بنموذج Tilawa المفتوح داخل متصفح الجوال (10 Dec). صفحة الطلاب نفسها لا تُمسّ.
import io
s = io.open("index.html", encoding="utf8").read()


def rep(a, b, n=1):
    global s
    assert s.count(a) >= 1, a[:60]
    s = s.replace(a, b, n)


rep('var HMS=(function(){', 'var HMS=true||(function(){')
rep('HMB.push(out);HMN+=out.length;', 'HMB.push(out);ZQ.push(out);HMN+=out.length;')
rep('try{fetch(HMU,{method:"POST",body:wav16(new Float32Array(16000))}).catch(function(){})}catch(e){}HMIV=setInterval(hmTick,1000);hmPaint();hmSt("تشتغل (قريب)… اقرأ");',
    'zStart();HMIV=setInterval(function(){zTick(0)},300);hmPaint();hmSt("يجهّز النموذج داخل الجوال…");')
rep('function hmStop(){if(!HMRUN&&!HMON)return;', 'function hmStop(){if(!HMRUN&&!HMON)return;try{zTick(1)}catch(z){}')
Z = r'''
/* 10 Dec owner («ثبت لي اللي تقول حقت الجوال… يصير مجاني»): محرّك المتابعة في صفحة التجربة = Tilawa v3 lite (مفتوح، رخصة CC BY 4.0)
   يعمل داخل متصفح الجوال نفسه: لا خادم ولا تكلفة. يُنزَّل النموذج (25 ميجا) مرة ويُحفظ في الجوال. Tilawa (tilawa.dev) */
var ZDBG=false,ZQ=[],TWP=null,TWS=null,TWK={},TWE={},TWN=0,TWT0=0;
function twLoad(){if(TWP)return TWP;var t0=Date.now();TWP=import("https://esm.sh/@tilawa/core@2.3.0/web?deps=onnxruntime-web@1.30.0").then(function(m){return m.createTilawa({tier:"lite",telemetry:false,onProgress:function(p){try{if(!HMRUN&&p&&p.fraction<1)hmSt("ينزّل النموذج داخل الجوال… "+Math.round(100*p.fraction)+"٪")}catch(e){}}})}).then(function(t){try{UPR("z","tilawa ready "+(Date.now()-t0)+"ms")}catch(e){}return t},function(e){TWP=null;try{UPR("zerr","tilawa load "+(e&&e.message))}catch(z){}throw e});return TWP}
try{twLoad().catch(function(){})}catch(e){}
function zStart(){ZQ=[];TWS=null;TWK={};TWE={};TWN=0;TWT0=Date.now();var W=[];HME.forEach(function(e,i){if(e[1]){TWK[e[0]]=i;W.push(e[0].split(":").map(Number))}});if(!W.length)return;
 var a=W[0],b=W[W.length-1],P=a[0]===b[0]?{surah:a[0],fromAyah:a[1],toAyah:b[1]}:null;
 twLoad().then(function(t){if(!HMRUN)return;TWS=P?t.startMemorization(P,{confirm:{after:"next-word"}}):t.startFreeRecitation();try{var cp=TWS.capabilities;UPR("zcap",(cp&&cp.modelVersion)+" sup="+(cp&&cp.supported||[]).join(","))}catch(z){}TWS.subscribe(zEv);hmSt((ZDBG?"ت9 · ":"")+"تشتغل… اقرأ");try{UPR("z","tilawa start "+JSON.stringify(P))}catch(e){}})
  .catch(function(e){hmSt("تعذّر تحميل النموذج: "+(e&&e.message))})}
function zTick(fin){var s=TWS;if(!s){if(fin)ZQ=[];return}var n=0,i;for(i=0;i<ZQ.length;i++)n+=ZQ[i].length;if(n){var a=new Float32Array(n),p=0;for(i=0;i<ZQ.length;i++){a.set(ZQ[i],p);p+=ZQ[i].length}ZQ=[];try{s.pushAudio(a,16000)}catch(e){}}
 if(fin){TWS=null;try{s.end().then(function(){var m=s.mistakes()||[];var B={},PR={};m.forEach(function(x){var k=zKey(x.location);if(TWK[k]==null)return;if(PRC[x.errorClass])PR[k]=x.errorClass;else B[k]=1});Object.keys(HMPR).forEach(function(k){if(!PR[k])PR[k]=HMPR[k]});Object.keys(HMUNC).forEach(function(k){if(TWK[k]!=null&&HMERR[k])B[k]=1});window.__TWR={t:Date.now(),n:Object.keys(TWK).length,reach:Object.keys(TWK).filter(function(k){return TWK[k]<HMP}).length,bad:B,pr:PR,E:HME};try{var L=T[T.length-1];if(L&&L.pc!=null&&!L.tw){twMerge(L);put();wst()}}catch(e){try{UPR("zerr","end "+(e&&e.message))}catch(z){}}try{UPR("z","tilawa end n="+TWN+" mistakes="+m.length+" "+m.map(function(x){return x.errorClass+"@"+x.location.ayah+":"+x.location.word}).join(","))}catch(e){}})}catch(e){}}}
/* 10 Dec owner («ابنه»): أخطاء الحروف من نص نموذج الحركات القرآني: كلمة كتبها بحرف ساكن مختلف عن المصحف (مثل «إياه» مكان «إياك») */
function twLetters(it){var out=[];try{var HT=it.hkt||it.qt;if(!HT||!REXP)return out;var E=[],EA=[];REXP.forEach(function(a,ai){a.split(/\s+/).forEach(function(w){var k=nrm(w);if(k){E.push(k);EA.push(RLAB[ai])}})});var H=String(HT).split(/\s+/).map(nrm).filter(function(x){return x}),h=lcs(E,H),V="اويى";
 for(var i=0;i<E.length;i++){if(!h[i])continue;var a=E[i],b=H[h.mi[i]];if(a===b||a.length!==b.length)continue;var d=0,ok=true;for(var c=0;c<a.length;c++)if(a[c]!==b[c]){d++;if(V.indexOf(a[c])>=0||V.indexOf(b[c])>=0)ok=false}if(d===1&&ok)out.push({a:EA[i],w:a,got:b})}}catch(e){}return out}
function twMerge(it){try{if(!it||it.pc==null)return;try{UPR("zm","in pc="+it.pc+" tw="+(it.tw?1:0)+" twr="+(window.__TWR?(window.__TWR.used?"used":"ok"):"none")+" hk="+(it.hke?it.hke.length:"-")+" hkt="+(it.hkt?1:0))}catch(z){}/* 10 Dec owner («طبق عليهم كلهم»): إذا فقد Tilawa القارئ (سمع أقل من 70٪ من الكلمات، كبعض الأطفال) تبقى نسبة «قريب» */if(!it.tw&&window.__TWR&&!window.__TWR.used&&Date.now()-window.__TWR.t<180000){window.__TWR.used=1;if(window.__TWR.reach!=null&&window.__TWR.reach<0.7*window.__TWR.n){try{UPR("z","lost reach="+window.__TWR.reach+"/"+window.__TWR.n)}catch(z){}}else it.tw=window.__TWR}if(!it.tw)return;if(it.pcm!==it.pc)it.pcq=it.pc;var R=it.tw,N=Math.max(1,R.n),nb=Object.keys(R.bad).length,nh=0;
 var seen={};Object.keys(R.bad).forEach(function(k){var q=k.split(":"),E=R.E&&R.E.filter(function(x){return x[0]===k})[0];if(E)seen[q[1]+"|"+E[1]]=1});
 (it.hke||[]).forEach(function(e){var z=e.a+"|"+nrm(e.w);if(!seen[z]){seen[z]=1;nh++}});var LT=twLetters(it),nl=0;LT.forEach(function(e){var z=e.a+"|"+e.w;if(!seen[z]){seen[z]=1;nl++}});it.twl=LT;
 
 var pc=Math.max(0,Math.round(100*(N-nb-nh-nl)/N));it.pc=pc;it.pcm=pc;try{if(!ZDBG)hmSt("النسبة "+pc+"٪");else hmSt("ت9 · النسبة "+pc+"٪ (كلمات "+nb+" من Tilawa، حركات "+nh+" وحروف "+nl+" من النموذج القرآني، من "+N+" كلمة؛ «قريب» احتياطي "+it.pcq+"٪)"+(LT.length?" · "+LT.map(function(e){return "«"+e.got+"» مكان «"+e.w+"»"}).join("، "):""))}catch(e){}try{UPR("z","merge pc="+pc+" q="+it.pcq+" w="+nb+" l="+nl+" h="+nh+" n="+N)}catch(e){}}catch(e){try{UPR("zerr","merge "+(e&&e.message))}catch(z){}}}
/* 10 Dec owner («ابنها» ت8): بعد «تم» تبقى علامات Tilawa نفسها على المصحف (أحمر = كلمة، خط = نطق)، لا علامات «قريب» والنموذج القرآني */
function twState(it){var ST={},R=it.tw;R.E.forEach(function(e){if(e[1])ST[e[0]]="ok"});var HK=(it.hke||[]).map(function(e){return e.a+"|"+nrm(e.w)}).concat((it.twl||[]).map(function(e){return e.a+"|"+e.w}));R.E.forEach(function(e){if(e[1]&&HK.indexOf(e[0].split(":")[1]+"|"+nrm(String(e[2]).replace(/[ۖ-ۭ]/g,"").replace(/\s*[٠-٩0-9]+$/,"")))>=0)ST[e[0]]="hk"});Object.keys(R.bad||{}).forEach(function(k){ST[k]="bad"});return ST}
/* 10 Dec owner («اي نعم» ت8): تسجيل المالك في مربع التجربة يُعلَّم (LIST ownrTRY1) فيحفظ الخادم آخر 40 منه لاختبار فحص الحركات؛ صفحة الطلاب لا تضع العلامة */
function owWav(d){var n=d.length,b=new ArrayBuffer(60+n*2),v=new DataView(b),w=function(o,t){for(var i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};w(0,"RIFF");v.setUint32(4,52+n*2,true);w(8,"WAVE");w(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,"LIST");v.setUint32(40,8,true);w(44,"ownrTRY1");w(52,"data");v.setUint32(56,n*2,true);for(var i=0;i<n;i++){var x=Math.max(-1,Math.min(1,d[i]));v.setInt16(60+i*2,x<0?x*32768:x*32767,true)}return new Blob([b],{type:"audio/wav"})}
function zKey(w){return w?w.surah+":"+w.ayah+":"+w.word:""}
var TWC={wrong_word:"كلمة خاطئة",omitted_word:"كلمة متروكة",added_word:"كلمة زائدة",skipped_passage:"مقطع متروك",short_vowel:"حركة",missing_shadda:"شدّة",madd_natural:"مدّ",consonant_h_ha:"ح/هـ",ain_hamza:"ع/ء",sad_sin:"ص/س",dad_dal:"ض/د",ta_ta:"ط/ت",qaf_kaf:"ق/ك",dhal_zay:"ذ/ز",tha_sin:"ث/س",tafkheem:"تفخيم",ghunna:"غنّة",qalqalah:"قلقلة"};
var PRC={short_vowel:1,missing_shadda:1,madd_natural:1,consonant_h_ha:1,ain_hamza:1,sad_sin:1,dad_dal:1,ta_ta:1,qaf_kaf:1,dhal_zay:1,tha_sin:1,tafkheem:1,ghunna:1,qalqalah:1};
var HMPR={},HMSK={},HMUNC={};
function zW(k){try{return HME[TWK[k]][2].replace(/[ۖ-ۭ]/g,"").replace(/\s*[٠-٩0-9]+$/,"").trim()}catch(e){return k}}
function zEv(e){if(!HMRUN||!HME)return;TWN++;
 if(e.type!=="position"&&e.type!=="checker"){try{UPR("zt",e.type)}catch(z){}}
 if(e.type==="position"&&e.observed&&e.observed[0]){var ok0=zKey(e.observed[0].word),i=TWK[ok0];if(i!=null&&HMSK[ok0]){delete HMSK[ok0];delete HMERR[ok0];delete HMUNC[ok0]}
  /* 10 Dec owner («ابنه» ت8): قفز الموضع فوق كلمة لم يُسمع لها موضع = «لم تُسمع» برتقالية تُخصم (Tilawa وحده لا يلتقط ترك كلمة قصيرة مثل «رب») */
  if(i!=null&&HMP>0&&i>HMP){var sk=[];for(var x=HMP;x<i;x++){var kx=HME[x]&&HME[x][1]?HME[x][0]:null;if(kx&&!HMERR[kx]){HMERR[kx]=1;HMUNC[kx]=1;HMSK[kx]=1;hmEL(kx,"«"+zW(kx)+"»: لم تُسمع");sk.push("«"+zW(kx)+"»")}}if(sk.length){hmAlert(sk.join(" "));try{UPR("zsk",sk.length+" before "+ok0)}catch(z){}}}
  if(i!=null&&i+1>HMP){HMP=i+1;while(HMP<HME.length&&!HME[HMP][1])HMP++}
  hmPaint();hmSt("كُشف "+Object.keys(TWK).filter(function(k){return TWK[k]<HMP}).length+" من "+Object.keys(TWK).length)}
 else if(e.type==="checker"){var k=zKey(e.location);if(TWK[k]==null)return;
  try{UPR("zc",e.state+" "+e.errorClass+" "+k+" c="+Math.round((e.confidence||0)*100))}catch(z){}
  if(PRC[e.errorClass]){if(e.state==="confirmed"){HMPR[k]=e.errorClass;hmEL(k,"«"+zW(k)+"»: "+(TWC[e.errorClass]||e.errorClass));if(!TWE[e.id]){TWE[e.id]=1;hmAlert("«"+zW(k)+"» "+(TWC[e.errorClass]||""))}hmPaint()}else if(e.state==="resolved"&&HMPR[k]){delete HMPR[k];hmPaint()}return}
  if(e.state==="confirmed"){HMERR[k]=1;delete HMUNC[k];var wd=HME[TWK[k]][2].replace(/[ۖ-ۭ]/g,"").replace(/\s*[٠-٩0-9]+$/,"").trim();hmEL(k,"«"+wd+"»: "+(TWC[e.errorClass]||e.errorClass));if(!TWE[e.id]){TWE[e.id]=1;hmAlert("«"+wd+"»")}hmPaint()}
  else if(e.state==="uncertain"&&HMERR[k]){HMUNC[k]=1;hmPaint()}
  else if(e.state==="resolved"&&HMERR[k]){delete HMERR[k];delete HMUNC[k];hmPaint()}}}
function hmStart(){'''
rep('\nfunction hmStart(){', Z)
rep('s.classList.toggle("mve",HMON&&!!HMERR[k]);', 's.classList.toggle("mve",HMON&&!!HMERR[k]);s.classList.toggle("mvu",HMON&&!!HMERR[k]&&!!HMUNC[k]);s.classList.toggle("mvp",HMON&&!!HMPR[k]);')
rep('.mvh{', '.mvu{color:#854F0B!important;background:#FAEEDA!important}\n.mvp{border-bottom:3px solid #BA7517;line-height:1.5}\n.mvh{')
rep('HMST=hmNewSt();HMERR={};', 'HMST=hmNewSt();HMERR={};HMUNC={};HMPR={};HMSK={};')
rep('function mvState(it){', 'function mvState(it){if(it&&it.tw&&it.tw.E)return twState(it);')
rep('var sig=(it?T.indexOf(it)+":"', 'var sig=(it?(it.tw?"tw"+it.pc+":":"")+T.indexOf(it)+":"')
rep('try{has=(it.hke&&it.hke.length)||', 'try{has=(it.tw&&(Object.keys(it.tw.bad||{}).length||Object.keys(it.tw.pr||{}).length))||(it.hke&&it.hke.length)||')
rep('VER="ن172"', 'VER="ن173"')
# 10 Dec owner («ابنه»): نسبة واحدة = الكلمات السليمة عند Tilawa بعد خصم كلمات أخطاء الحركات (والكلمة لا تُخصم مرتين). في التجربة فقط.
rep('it.pc=cM.pc;it.ms=cM.ms;wst();if(QMON)', 'it.pc=cM.pc;it.ms=cM.ms;twMerge(it);wst();if(QMON)')
rep('it.hkt=String(j.text||"").slice(0,800);', 'it.hkt=String(j.text||"").slice(0,800);twMerge(it);')
rep('it.hke=hq.errs;it.hk=hkHtml(hq);', 'it.hke=hq.errs;it.hk=hkHtml(hq);twMerge(it);')
rep('it.pc=cM2.pc;it.ms=cM2.ms;', 'it.pc=cM2.pc;it.ms=cM2.ms;twMerge(it);')
io.open("index.html", "w", encoding="utf8").write(s)
print("ok", len(s))
