// اختبار مسار «محرّك الأندرويد»: نفس كود tww.js (HOST) مع محاكاة لـ Ort.kt بـ onnxruntime-node وبنفس البروتوكول (keep / z / b64)
import { readFileSync } from "node:fs";
import * as ort from "onnxruntime-node";
import { join } from "node:path";
const D = join(process.cwd(), "node_modules/@tilawa/core/dist/");
const { fetchModel } = await import(D + "runtime/models.js");
const { fsStorage } = await import(D + "runtime/node.js");
const { MODEL_REGISTRY } = await import(D + "registry.js");
// ---- محاكاة Ort.kt
const hs = {}; let nh = 0;
async function ortLoad(req) { const o = JSON.parse(req); const tier = MODEL_REGISTRY.tiers.find(t => t.tier === "lite");
  const { bytes } = await fetchModel({ tier: "lite", registry: { ...MODEL_REGISTRY, tiers: MODEL_REGISTRY.tiers.map(t => ({ ...t, base: "https://tilawa.dev/v3/" + t.base })) }, storage: fsStorage("/tmp/twcache"), onProgress: () => {} });
  if (!o.url.endsWith("model.onnx")) throw new Error("url " + o.url);
  const s = await ort.InferenceSession.create(bytes, { executionProviders: ["cpu"], intraOpNumThreads: o.threads || 1, graphOptimizationLevel: "all" }); hs[++nh] = { s, st: {} }; return JSON.stringify({ h: nh }) }
let bytesIn = 0, bytesOut = 0;
let runMs = 0; async function ortRun(req) { const tq = performance.now(); try { return await ortRun0(req) } finally { runMs += performance.now() - tq } }
async function ortRun0(req) { bytesIn += req.length; const o = JSON.parse(req), h = hs[o.h]; const feeds = {};
  for (const t of o.f) { const n = t.dims.reduce((a, b) => a * b, 1);
    if (t.keep) { if (!h.st[t.name]) throw new Error("no kept " + t.name); feeds[t.name] = h.st[t.name]; continue }
    const A = t.type === "int64" ? BigInt64Array : Float32Array;
    const data = t.b64 ? new A(new Uint8Array(Buffer.from(t.b64, "base64")).buffer) : new A(n);
    if (data.length !== n) throw new Error("len " + t.name + " " + data.length + "!=" + n);
    feeds[t.name] = new ort.Tensor(t.type, data, t.dims) }
  const r = await h.s.run(feeds); const out = []; if (+process.env.DELAY) await new Promise(q => setTimeout(q, +process.env.DELAY));
  for (const [name, v] of Object.entries(r)) { if (name.startsWith("new_")) { h.st[name.slice(4)] = new ort.Tensor(v.type, v.data.slice(), v.dims); out.push({ name, type: v.type, dims: v.dims, keep: 1 }) }
    else out.push({ name, type: v.type, dims: v.dims, b64: Buffer.from(v.data.buffer, v.data.byteOffset, v.data.byteLength).toString("base64") }) }
  const s = JSON.stringify({ o: out }); bytesOut += s.length; return s }
// ---- كود العامل نفسه (من tww.js)
const src = readFileSync("../../itqan/rec/tww.js", "utf8");
const P = () => {}; globalThis.self = globalThis;
const hostPart = src.slice(src.indexOf("var HQ={}"), src.indexOf("function nativeInit"));
let HOST; { const hostCall = async (fn, args) => { const r = fn === "ortLoad" ? await ortLoad(args) : await ortRun(args); const j = JSON.parse(r); if (j.err) throw new Error(j.err); return j };
  const f = new Function("P", "hostCall0", hostPart.replace("function hostCall(fn,args){", "function hostCall(fn,args){return hostCall0(fn,args);") + ";return HOST;"); HOST = f(P, hostCall); }
HOST.loadText = async f => (await fetch(f.url)).text();
(0, eval)(readFileSync("tilawa-embedded-2.3.0.js", "utf8") + "\n;globalThis.Tilawa=Tilawa;");
globalThis.__TWK = +(process.env.TWK || 1); globalThis.__TWPIPE = +(process.env.PIPE || 0);
const pcm = new Float32Array(readFileSync(process.argv[2]).buffer.slice(0));
// 13 Dec owner («ابي الخطأ يقراه زين»): هل يحكم مصحّح يبدأ من منتصف آية (إعادة بعد تنبيه السرعة) حكماً صحيحاً على الكلمات المعادة؟
const t = await Tilawa.create({ tier: "lite", telemetry: false, threads: 1 }, HOST);
async function runS(P, audio, off) {
  const s = t.startMemorization(P, { confirm: { after: "next-word" } }); const pos = []; let at = 0;
  s.subscribe(e => { if (e.type === "position" && e.observed && e.observed[0]) { const w = e.observed[0].word; pos.push({ k: w.ayah + ":" + w.word, t: at }) } });
  for (let i = 0; i < audio.length; i += 4800) { at = i / 16000 + off; await s.pushAudio(audio.subarray(i, Math.min(audio.length, i + 4800)), 16000) }
  await s.end();
  return { pos, m: (s.mistakes() || []).map(x => x.errorClass + "@" + x.location.ayah + ":" + x.location.word + " c=" + Math.round((x.confidence ?? 0) * 100)) };
}
const A = await runS({ surah: 36, fromAyah: 1, toAyah: 8 }, pcm, 0);
console.log("FULL mistakes=[" + A.m.join(" ") + "] pos=" + A.pos.map(x => x.k + "@" + x.t.toFixed(1)).join(","));
for (const target of ["3:2", "4:3", "5:3", "6:4", "7:5", "8:3"]) {
  const p = A.pos.find(x => x.k === target); if (!p) { console.log("CUT", target, "nopos"); continue }
  for (const back of [0.6, 1.5]) {
    const cutT = Math.max(0, p.t - back); const ay = +target.split(":")[0];
    const B = await runS({ surah: 36, fromAyah: ay, toAyah: 8 }, pcm.subarray(Math.floor(cutT * 16000)), cutT);
    console.log("CUT " + target + " back=" + back + " at=" + cutT.toFixed(1) + " mistakes=[" + B.m.join(" ") + "] first=" + B.pos.slice(0, 4).map(x => x.k).join(","));
  }
}
{ const pb = new Float32Array(readFileSync("b.raw").buffer.slice(0));
  const F = await runS({ surah: 36, fromAyah: 1, toAyah: 8 }, pb, 0); console.log("GAPFULL mistakes=[" + F.m.join(" ") + "]");
  for (const c of [7.5, 8.4]) { const G = await runS({ surah: 36, fromAyah: 3, toAyah: 8 }, pb.subarray(Math.floor(c * 16000)), c); console.log("GAPCUT at=" + c + " mistakes=[" + G.m.join(" ") + "]") } }
process.exit(0);
