// قياس: كم من وقت تحليل Tilawa في النموذج نفسه (ONNX) وكم في بقية الحساب (JS)، بالخلفيتين: الأصلية (node) وwasm (مثل المتصفح)
import { readFileSync } from "node:fs";
import { join } from "node:path";
const D = join(process.cwd(), "node_modules/@tilawa/core/dist/");
const { createTilawaWith } = await import(D + "tilawa.js");
const { fetchModel } = await import(D + "runtime/models.js");
const { fsStorage } = await import(D + "runtime/node.js");
const { ortBackend } = await import(D + "runtime/ort.js");
const { MODEL_REGISTRY } = await import(D + "registry.js");
const pcm = new Float32Array(readFileSync(process.argv[2]).buffer.slice(0));
const audioSec = pcm.length / 16000;
async function run(kind, threads) {
  const ort = kind === "native" ? await import("onnxruntime-node") : await import("onnxruntime-web");
  if (kind !== "native") { ort.env.wasm.numThreads = threads; }
  let mt = 0, mn = 0;
  const plat = {
    autoTier: () => "lite",
    async loadModel(o, ctx) {
      const { tier, bytes } = await fetchModel({ tier: ctx.tier, registry: ctx.registry, storage: fsStorage("/tmp/twcache"), fetch: ctx.fetch, onProgress: () => {} });
      const b = await ortBackend(ort, bytes, kind, kind === "native" ? { executionProviders: ["cpu"], intraOpNumThreads: threads } : { executionProviders: ["wasm"] });
      const run0 = b.run.bind(b); b.run = async (f) => { const t = performance.now(); const r = await run0(f); mt += performance.now() - t; mn++; return r };
      const model = { manifest: tier.manifest, backend: b, supported: tier.supported };
      return { model, info: { id: tier.id, version: tier.version, tier: tier.tier, backend: kind } };
    },
    async loadReference(_o, ctx, ref) { return JSON.parse(readFileSync(D + "../assets/" + ref.path.split("/").pop(), "utf8")) },
    async listen() { throw new Error("no mic") },
    telemetry: () => ({ platform: "node", app: "prof", store: { get: () => null, set: () => {} } }),
  };
  const t = await createTilawaWith(plat, { tier: "lite", telemetry: false });
  mt = 0; mn = 0;
  const s = t.startMemorization({ surah: 36, fromAyah: 1, toAyah: 8 }, { confirm: { after: "next-word" } });
  let pos = 0; s.subscribe(e => { if (e.type === "position") pos++ });
  const t0 = performance.now(); const step = 4800;
  for (let i = 0; i < pcm.length; i += step) await s.pushAudio(pcm.subarray(i, Math.min(pcm.length, i + step)), 16000);
  await s.end(); const tot = performance.now() - t0;
  console.log(`${kind} threads=${threads}: audio=${audioSec.toFixed(1)}s total=${(tot/1000).toFixed(2)}s rtf=${(tot/1000/audioSec).toFixed(3)} model=${(mt/1000).toFixed(2)}s (${(100*mt/tot).toFixed(0)}%) runs=${mn} js=${((tot-mt)/1000).toFixed(2)}s positions=${pos} mistakes=${(s.mistakes()||[]).length}`);
}
for (const [k, th] of [["native", 1], ["native", 4], ["wasm", 1]]) { try { await run(k, th) } catch (e) { console.log(k, th, "ERR", e && e.message) } }
// المسار المرجعي لنفس المقطع: مواضع Tilawa بالمحرك الأصلي للمقارنة مع host.mjs
{ const ort = await import("onnxruntime-node"); const plat = { autoTier: () => "lite", async loadModel(o, ctx) { const { tier, bytes } = await fetchModel({ tier: ctx.tier, registry: ctx.registry, storage: fsStorage("/tmp/twcache"), fetch: ctx.fetch, onProgress: () => {} }); const b = await ortBackend(ort, bytes, "n", { executionProviders: ["cpu"], intraOpNumThreads: 1 }); return { model: { manifest: tier.manifest, backend: b, supported: tier.supported }, info: { id: tier.id, version: tier.version, tier: tier.tier, backend: "n" } } }, async loadReference(_o, ctx, ref) { return JSON.parse(readFileSync(D + "../assets/" + ref.path.split("/").pop(), "utf8")) }, async listen() {}, telemetry: () => ({ platform: "node", app: "p", store: { get: () => null, set: () => {} } }) };
  const t = await createTilawaWith(plat, { tier: "lite", telemetry: false }); const s = t.startMemorization({ surah: 36, fromAyah: 1, toAyah: 8 }, { confirm: { after: "next-word" } }); const pos = []; s.subscribe(e => { if (e.type === "position" && e.observed && e.observed[0]) pos.push(e.observed[0].word.ayah + ":" + e.observed[0].word.word) });
  for (let i = 0; i < pcm.length; i += 4800) await s.pushAudio(pcm.subarray(i, Math.min(pcm.length, i + 4800)), 16000); await s.end(); console.log("REFPOS " + pos.join(",")) }
