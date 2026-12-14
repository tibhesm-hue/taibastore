// محاكاة مسار «محرّك الأندرويد» محلياً: كود HOST من tww.js + محاكاة Ort.kt (keep/rid/packed) بـ onnxruntime-node
import { readFileSync } from "node:fs";
import * as ort from "onnxruntime-node";
const REPO = process.env.REPO || "../../";
const LIB = process.env.LIB || "tilawa-embedded-2.3.0-p4.js";
const hs = {}; let nh = 0;
async function ortLoad(req) { const o = JSON.parse(req); const r = await fetch(o.url); if (!r.ok) throw new Error("model http " + r.status); const buf = new Uint8Array(await r.arrayBuffer()); console.log("model", o.url, buf.length);
  const s = await ort.InferenceSession.create(buf, { executionProviders: ["cpu"], intraOpNumThreads: 1, graphOptimizationLevel: "all" }); hs[++nh] = { s, res: new Map(), nr: 0 }; return JSON.stringify({ h: nh }) }
async function ortRun(req) { const o = JSON.parse(req), h = hs[o.h]; const feeds = {};
  let rid = -1, hasKeep = false; for (const t of o.f) if (t.keep === 1) { hasKeep = true; rid = t.rid ?? -1; break }
  const src = rid >= 0 ? h.res.get(rid) : hasKeep ? [...h.res.values()].pop() : null; if (rid >= 0 && !src) throw new Error("no kept rid " + rid);
  for (const t of o.f) { const n = t.dims.reduce((a, b) => a * b, 1);
    if (t.keep === 1 && src && src.st[t.name]) { feeds[t.name] = src.st[t.name]; continue }
    const A = t.type === "int64" ? BigInt64Array : Float32Array; const data = t.b64 ? new A(new Uint8Array(Buffer.from(t.b64, "base64")).buffer) : new A(n);
    feeds[t.name] = new ort.Tensor(t.type, data, t.dims) }
  const r = await h.s.run(feeds);
  if (src) for (const [k, v] of h.res) if (v === src) h.res.delete(k);
  const kk = { st: {} }, nrid = ++h.nr; h.res.set(nrid, kk); while (h.res.size > 8) h.res.delete(h.res.keys().next().value);
  const out = [];
  for (const [name, v] of Object.entries(r)) {
    if (name.startsWith("new_")) { kk.st[name.slice(4)] = new ort.Tensor(v.type, v.data.slice(), v.dims); out.push({ name, type: v.type, dims: v.dims, keep: 1, rid: nrid }) }
    else out.push({ name, type: v.type, dims: v.dims, b64: Buffer.from(v.data.buffer, v.data.byteOffset, v.data.byteLength).toString("base64") }) }
  return JSON.stringify({ o: out, nms: 0, tms: 0 }) }
const src = readFileSync(REPO + "itqan/rec/tww.js", "utf8");
const P = () => {}; globalThis.self = globalThis;
const hostPart = src.slice(src.indexOf("var HQ={}"), src.indexOf("function nativeInit"));
let HOST; { const hostCall = async (fn, args) => { const r = fn === "ortLoad" ? await ortLoad(args) : await ortRun(args); const j = JSON.parse(r); if (j.err) throw new Error(j.err); return j };
  const f = new Function("P", "hostCall0", hostPart.replace("function hostCall(fn,args){", "function hostCall(fn,args){return hostCall0(fn,args);") + ";return HOST;"); HOST = f(P, hostCall); }
HOST.loadText = async f => { const n = f.url.split("/").pop().split("?")[0]; if (process.env.V) console.log("loadText", f.url); let tx = (await (await fetch(f.url)).text());
  if (+process.env.MUT && n.startsWith("ref-")) { const J = JSON.parse(tx); const [SU0] = (process.env.RNG || "36:1:8").split(":").map(Number); let nm = 0;
    for (const A of J.ayahs) if (A.s === SU0) { const p = [...A.p]; const g = [...A.aux.gem]; const M = +process.env.MUT;
      // محاكاة أخطاء القارئ: نغيّر المرجع (حركة قصيرة كل M حرف علة، وشدّة زائدة كل M ساكن) فيبدو القارئ الصحيح مخطئاً
      let v = 0, c = 0; for (let i = 0; i < p.length; i++) { if ("aiu".includes(p[i])) { if (++v % M === 0) { p[i] = p[i] === "a" ? "u" : "a"; nm++ } } else if (p[i] !== "|" && !"AIU~".includes(p[i])) { if (++c % (M * 2) === 0 && g[i] === "0") { g[i] = "1"; nm++ } } }
      A.p = p.join(""); A.aux.gem = g.join("") }
    console.log("MUT changes=" + nm); tx = JSON.stringify(J) }
  return tx };
(0, eval)(readFileSync(REPO + "itqan/rec/lib/" + LIB, "utf8") + "\n;globalThis.Tilawa=Tilawa;");
globalThis.__TWK = +(process.env.TWK || 3); globalThis.__TWPIPE = +(process.env.PIPE ?? 1);
let pcm = new Float32Array(readFileSync(process.argv[2]).buffer.slice(0));
if (process.env.CUT) { // محاكاة ترك كلمات: نحذف مقاطع من الصوت "بداية:مدة,..." بالثواني
  const cuts = process.env.CUT.split(",").map(x => x.split(":").map(Number)).sort((a, b) => a[0] - b[0]); const parts = []; let p = 0;
  for (const [st, du] of cuts) { parts.push(pcm.subarray(p, Math.floor(st * 16000))); p = Math.floor((st + du) * 16000) } parts.push(pcm.subarray(p));
  const n = parts.reduce((q, x) => q + x.length, 0); const o = new Float32Array(n); let k = 0; for (const x of parts) { o.set(x, k); k += x.length } pcm = o }
if (+process.env.GAIN) { const g = +process.env.GAIN; pcm = pcm.map(v => Math.max(-0.98, Math.min(0.98, v * g))) }
const [SU, A1, A2] = (process.env.RNG || "36:1:8").split(":").map(Number);
const TWPC = ["short_vowel","missing_shadda","consonant_h_ha","consonant_ain_hamza","consonant_sad_sin","consonant_dad_dal","consonant_ta_ta","consonant_qaf_kaf","consonant_dhal_zay","consonant_tha_sin"], TWPT = { slipNeed: 0.3, minConf: 0, agreeShare: 0 };
const opt = +process.env.PRON ? { confirm: { after: "next-word" }, pronunciation: Object.assign({ classes: TWPC }, TWPT) } : { confirm: { after: "next-word" } };
const t = await Tilawa.create({ tier: process.env.TIER || "full", assetBase: "https://itqan.w-f-almateq.workers.dev/tw/v3/", telemetry: false, threads: 1 }, HOST);
const s = t.startMemorization({ surah: SU, fromAyah: A1, toAyah: A2 }, opt);
const pos = []; let at = 0, lastPosT = 0; const chk = [];
s.subscribe(e => { if (e.type === "position" && e.observed && e.observed[0]) { const w = e.observed[0].word; pos.push((w.surah || "") + ":" + w.ayah + ":" + w.word + "@" + at.toFixed(1)); lastPosT = at } else if (e.type === "checker") chk.push(e.state[0] + ":" + e.errorClass + "@" + e.location.ayah + ":" + e.location.word) });
const RT = +process.env.RT || 0; // محاكاة الزمن الحقيقي: قطعة 0.3 ثانية كل RT ملّي ثانية، بلا انتظار (طابور كما في العامل)
let q = Promise.resolve(); const errs = [];
for (let i = 0; i < pcm.length; i += 4800) { const a = pcm.subarray(i, Math.min(pcm.length, i + 4800)); const ti = i / 16000;
  const job = () => { at = ti; return Promise.resolve(s.pushAudio(a, 16000)).catch(e => { errs.push("push@" + ti.toFixed(1) + " " + e.message) }) };
  if (RT) { q = q.then(job); await new Promise(r => setTimeout(r, RT)) } else await job() }
await q; let endErr = ""; try { await s.end() } catch (e) { endErr = e.message }
console.log("LIB=" + LIB + " K=" + globalThis.__TWK + " PIPE=" + globalThis.__TWPIPE + " PRON=" + (+process.env.PRON || 0) + " RT=" + RT + " audio=" + (pcm.length / 16000).toFixed(1) + "s");
console.log("positions=" + pos.length + " lastPosAt=" + lastPosT.toFixed(1) + "s last=" + pos[pos.length - 1]);
console.log("FE n=" + (globalThis.__twFEn || 0) + " :: " + (globalThis.__twFE || "-"));
console.log("pushErrs=" + errs.length + " " + errs.slice(0, 3).join(" | ") + " endErr=" + endErr);
console.log("checker=" + chk.length + " " + chk.join(" "));
if (process.env.V) console.log("POS " + pos.join(","));
process.exit(0);
