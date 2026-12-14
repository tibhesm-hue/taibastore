// 14 Dec: يشغّل «تجويد ٢» (نفس كود الجوال tj2w.js) على تسجيلات تجربة المالك، ويطبع ما سمعه في كل كلمة — قراءة فقط
import fs from "fs"; import vm from "vm"; import path from "path"; import {execFileSync} from "child_process"; import {createRequire} from "module";
const require=createRequire(import.meta.url); const NO=require("onnxruntime-node");
const REC=path.resolve("../../rec/")+"/";
const ort={env:{wasm:{}},Tensor:NO.Tensor,InferenceSession:{create:(p)=>NO.InferenceSession.create(p.replace("file://",""))}};
const ctx={ort,console,Math,Date,Promise,setTimeout,Float32Array,Int32Array,Uint16Array,BigInt64Array,Array,Object,String,JSON,BigInt,
 importScripts(){},self:{location:{href:"file://"+REC+"tj2w.js"},postMessage(){}},
 fetch:async(u)=>{const f=u.replace("file://","").replace(/\?.*$/,"");const p=f.startsWith("/")?f:REC+f;const t=fs.readFileSync(p,"utf8");return {json:async()=>JSON.parse(t)}}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(REC+"tj2w.js","utf8"),ctx);
const M=JSON.parse(fs.readFileSync("ownman.json","utf8"));
for(const c of M){const b=execFileSync("ffmpeg",["-loglevel","error","-i",c.f,"-f","f32le","-ar","16000","-ac","1","-"],{maxBuffer:1<<28});
 const x=new Float32Array(b.buffer,b.byteOffset,b.length/4);
 ctx.__x=x;ctx.__G=[{s:c.surah,f:c.from,t:c.to}];
 const r=await vm.runInContext(`(async function(){await load();var h=await hear(__x),R=await refSegs(__G),J=judge(R,h),map=align(R.E,h.o),L=[];
  for(var w=0;w<R.words.length;w++){var e="",g="",pp=[];for(var i=0;i<R.E.length;i++)if(R.w[i]===w){e+=R.E[i];var j=map[i];g+=(j>=0?h.o[j]:"_");pp.push(j>=0?Math.round(h.p[j]*100):0)}L.push(R.ay[w]+":"+R.words[w]+" E="+e+" H="+g+" p="+pp.join(",")+(J.heardW[w]?"":" (غير مسموعة)"))}
  return {L:L,notes:J.notes.map(function(n){return R.ay[n.w]+":"+R.words[n.w]+" "+n.t})}})()`,ctx);
 console.log("TJ2OWN",c.f,c.r||"");for(const l of r.L)console.log("TJW",l);console.log("TJN",r.notes.join(" | "));}
