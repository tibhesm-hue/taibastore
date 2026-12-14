// 14 Dec: فحص العمل بلا نت على الموقع الحي: يفتح استذكار (يسجّل sw.js)، ثم صفحة التسجيل حتى يجهز Tilawa و«تجويد ٢»، ثم يقطع النت ويعيد فتحها ويتأكد أنهما يعملان
import {chromium} from "playwright";
const B="https://tibhesm-hue.github.io/taibastore/itqan/";
const R=B+"rec/?v="+Math.floor(Date.now()/120000)+"#n=%D8%AA%D8%AC%D8%B1%D8%A8%D8%A9&s=m&t=%D8%A7%D9%84%D8%A5%D8%AE%D9%84%D8%A7%D8%B5&c=1&rs=5&r=112:1-4&gq=1&ts=1&w=x";
const ctx=await chromium.launchPersistentContext("/tmp/prof",{args:["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"],permissions:["microphone"]});
const p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));p.on("console",m=>{if(m.type()==="error")errs.push("c:"+m.text().slice(0,160))});
const st=async()=>p.evaluate(()=>{const h=document.getElementById("hmst"),g=document.getElementById("gowt");const t=(h&&h.textContent||"")+" | "+(g&&g.textContent||"");let b=null;try{b=localStorage.getItem("twbok")}catch(e){}return {t:t.slice(0,80),bok:b,ok:!!b,fail:/تعذّر|فشل/.test(t),sw:!!(navigator.serviceWorker&&navigator.serviceWorker.controller)}}).catch(e=>({err:e.message}));
const waitTw=async(lim)=>{const t0=Date.now();while(Date.now()-t0<lim){const s=await st();if(s.ok||s.fail)return s;await p.waitForTimeout(2000)}return await st()};
const tj=async()=>p.evaluate(async()=>{try{if(!window.TJ2){await new Promise((res,rej)=>{const sc=document.createElement("script");sc.src="tj2lib.js?v=5";sc.onload=res;sc.onerror=()=>rej(new Error("lib"));document.head.appendChild(sc)})}const x=new Float32Array(16000*3);for(let i=0;i<x.length;i++)x[i]=Math.sin(i/7)*0.05;const t=Date.now();const r=await window.TJ2.runPCM(x,[{s:112,f:1,t:1}]);return "ok ms="+(Date.now()-t)+" n="+r.n}catch(e){return "ERR "+(e&&e.message||e)}});
const twt=async()=>p.evaluate(async()=>{try{const t=Date.now();const m=await import(new URL("lib/tw-web-2.4.0.js",location.href).href);const tw=await m.createTilawa({tier:"full",assetBase:"https://itqan.w-f-almateq.workers.dev/tw/v3/",telemetry:false});return "ok ms="+(Date.now()-t)+" "+(tw&&tw.capabilities?JSON.stringify(tw.capabilities).slice(0,60):typeof tw)}catch(e){return "ERR "+(e&&e.message||e)}});
await p.goto(B+"index.html",{waitUntil:"load"});await p.waitForTimeout(8000);
await p.goto(R,{waitUntil:"load"});console.log("OFF online1",JSON.stringify(await waitTw(300000)));console.log("OFF tj2 online",await tj());console.log("OFF tilawa online",await twt());
await p.waitForTimeout(15000);
await p.goto(B+"index.html",{waitUntil:"load"});await p.waitForTimeout(3000);
await p.evaluate(()=>{try{localStorage.removeItem("twbok")}catch(e){}});await ctx.setOffline(true);
try{await p.goto(R.replace(/v=\d+/,"v="+(Math.floor(Date.now()/120000))),{waitUntil:"load",timeout:60000})}catch(e){console.log("OFF nav",e.message.slice(0,120))}
console.log("OFF offline",JSON.stringify(await waitTw(120000)));console.log("OFF tj2 offline",await tj());console.log("OFF tilawa offline",await twt());
console.log("OFF errs",errs.slice(0,8).join(" || "));await ctx.close();
