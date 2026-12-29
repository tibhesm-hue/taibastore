/* 28 Dec owner: ترجمة شاشة التكرار والتسجيل لغير العربية. على العربية لا يعمل منها شيء.
   مطابقة النص كاملاً فقط، ونص القرآن لا يُمس (مناطق المصحف + أي نص برسم المصحف أو كثيف التشكيل). */
(function(){try{
var LS=window.localStorage,lang=LS.getItem("itqLang")||"ar";if(lang==="ar")return;
var ZS=".mvpg,.mvbs,.mvhd,.mvw,.mvln,#hlv,[data-noi18n],[style*='Amiri Quran'],[style*='font-family:serif']",AR=/[\u0621-\u064A]/,
 QM=/[\u0670\u0671\u06D6-\u06ED\uFC00-\uFDFF\uFD3E\uFD3F]/,ATTR=["placeholder","title","aria-label","alt"],X={},PT=[],LTR=true,CSS="";
function jget(k){try{return JSON.parse(LS.getItem(k)||"null")}catch(e){return null}}
function add(p){if(!p)return;for(var k in (p.x||{}))X[k]=p.x[k];(p.p||[]).forEach(function(a){try{PT.push([new RegExp(a[0]),a[1]])}catch(e){}})}
function quran(s){if(QM.test(s))return true;var h=(s.match(/[\u064B-\u0652]/g)||[]).length,l=(s.match(/[\u0621-\u064A]/g)||[]).length;return l>3&&h/l>0.45}
function core(k){var v=X[k];if(typeof v==="string")return v;
 if(/[0-9٠-٩]/.test(k)){var N=[],tp=k.replace(/[0-9٠-٩]+(?:[.:,\/٫][0-9٠-٩]+)*/g,function(m){N.push(m);return "{"+(N.length-1)+"}"});v=X[tp];if(typeof v==="string")return v.replace(/\{(\d+)\}/g,function(_,i){return N[+i]!=null?N[+i]:""})}
 for(var i=0;i<PT.length;i++){var m=PT[i][0].exec(k);if(m)return PT[i][1].replace(/\{t?(\d)\}/g,function(a,g){var s=m[+g]||"";var t=a.charAt(1)==="t"?tr(s):null;return t==null?s:t})}
 return null}
function tr(s){if(!s||s.length>600||!AR.test(s)||quran(s))return null;var k=s.replace(/\s+/g," ").trim(),v=core(k);
 if(v==null){var m=/^([^\u0621-\u064AA-Za-z0-9٠-٩]*)([\s\S]*?)([^\u0621-\u0652A-Za-z0-9٠-٩»"')\]]*)$/.exec(k);if(m&&(m[1]||m[3])&&m[2]&&m[2]!==k){var c=core(m[2]);if(c!=null)v=m[1]+c+m[3]}}
 return v}
function zone(e){var t=e.tagName;return t==="SCRIPT"||t==="STYLE"||t==="TEXTAREA"||t==="CANVAS"||t==="svg"||(e.matches&&e.matches(ZS))}
function inZone(e){for(;e&&e.nodeType===1;e=e.parentNode)if(zone(e))return 1;return 0}
var DONE=typeof WeakMap==="function"?new WeakMap():{get:function(){},set:function(){}},ADN=typeof WeakMap==="function"?new WeakMap():{get:function(){},set:function(){}};
function tn(n){var s=n.nodeValue;if(!s||!AR.test(s))return;if(DONE.get(n)===s)return;var v=tr(s);if(v!=null&&v!==s){var m=/^(\s*)[\s\S]*?(\s*)$/.exec(s),o=m[1]+v+m[2];DONE.set(n,o);n.nodeValue=o}}
function el(e){for(var i=0;i<ATTR.length;i++){var s=e.getAttribute(ATTR[i]);if(s&&AR.test(s)){var d=ADN.get(e);if(d&&d[ATTR[i]]===s)continue;var v=tr(s);if(v!=null&&v!==s){if(!d){d={};ADN.set(e,d)}d[ATTR[i]]=v;e.setAttribute(ATTR[i],v)}}}}
function walk(r){if(r.nodeType===3){if(r.parentNode&&!inZone(r.parentNode))tn(r);return}if(r.nodeType!==1||inZone(r))return;el(r);
 var w=document.createTreeWalker(r,5,{acceptNode:function(n){return n.nodeType===1&&zone(n)?2:1}}),n;while((n=w.nextNode())){if(n.nodeType===3)tn(n);else el(n)}}
var started=0;
function start(rp){if(started)return;started=1;var main=jget("itqLP_"+lang);if(main)add({x:main.x});add(rp);LTR=((rp&&rp.d)||(main&&main.d)||"ltr")!=="rtl";
 var de=document.documentElement;de.setAttribute("lang",lang);if(LTR){var st=document.createElement("style");st.textContent="body{direction:ltr}.mvpg,.mvbs,.mvhd,.mvln,#hlv{direction:rtl}";(document.head||de).appendChild(st);de.setAttribute("dir","ltr")}
 var oa=window.alert,oc=window.confirm;window.alert=function(m){var v=tr(String(m));return oa.call(window,v==null?m:v)};window.confirm=function(m){var v=tr(String(m));return oc.call(window,v==null?m:v)};
 function boot(){walk(document.body||de)}
 new MutationObserver(function(L){for(var i=0;i<L.length;i++){var m=L[i];try{if(m.type==="characterData"){if(m.target.parentNode&&!inZone(m.target.parentNode))tn(m.target)}else if(m.type==="attributes"){if(!inZone(m.target))el(m.target)}else for(var j=0;j<m.addedNodes.length;j++){var a=m.addedNodes[j];if(a.isConnected!==false)walk(a)}}catch(e){}}}).observe(de,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR});
 if(document.body)boot();document.addEventListener("DOMContentLoaded",boot)}
var key="itqLPR_"+lang,have=jget(key);if(have)start(have);
fetch("lang/"+encodeURIComponent(lang)+".json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(p){if(!p||!p.x)return;try{LS.setItem(key,JSON.stringify(p))}catch(e){}start(p)}).catch(function(){try{if(!started&&jget("itqLP_"+lang))start(null)}catch(e){}});
}catch(e){}})();
