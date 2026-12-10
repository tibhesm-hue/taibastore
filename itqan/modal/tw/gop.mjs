// 10 Dec owner («أبي تلاوة هو اللي يصحح الحركات زين»): فحص حركات/حروف خاص بنا على مخرجات نموذج Tilawa الخام (GOP)
// لكل حركة قصيرة وكل حرف: هل يفسّر الصوتُ الكلمةَ بحركة/حرف آخر أفضل من المكتوب؟ الفرق (LLR) يُطبع لكل موضع.
import { createTilawa, readWav } from "@tilawa/core/node";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ref = JSON.parse(readFileSync(require.resolve("@tilawa/core/assets/ref-v3.json"), "utf8"));
const TOK = ref.inventory.compact_tokens; // index+1 = id ; 0 = blank
const ID = {}; [...TOK].forEach((c, i) => (ID[c] = i + 1));
const NV = 39;
const tilawa = await createTilawa({ tier: process.env.TIER || "lite", telemetry: false, recordEvidence: true });
const AY = ref.ayahs.filter((a) => a.s === 1);
// كلمات الفاتحة بصيغتها الصوتية (المقطع من p بين الحدود)
const W = [];
for (const a of AY) a.p.split("|").forEach((p, j) => W.push({ a: a.a, j: j + 1, w: a.w[j], p }));
const VOW = ["a", "i", "u"];
const PAIRS = { "ق": "كء", "ك": "قه", "ص": "سز", "س": "صثز", "ض": "دظذ", "د": "ضت", "ط": "ت", "ت": "طد", "ح": "هع", "ه": "حء", "ع": "ءح", "ء": "عه", "ذ": "زظد", "ز": "ذس", "ث": "سذ", "ظ": "ذضز" };
function lse(a, b) { return a === -Infinity ? b : b === -Infinity ? a : Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b))); }
function ctcLL(L, f0, f1, s) { // log P(s | frames f0..f1) CTC forward
  const ids = [...s].map((c) => ID[c]); const S = 2 * ids.length + 1; let al = new Array(S).fill(-Infinity);
  const lab = (k) => (k % 2 ? ids[(k - 1) / 2] : 0);
  al[0] = L[f0][0]; if (S > 1) al[1] = L[f0][lab(1)];
  for (let t = f0 + 1; t <= f1; t++) { const nx = new Array(S).fill(-Infinity);
    for (let k = 0; k < S; k++) { let v = al[k]; if (k > 0) v = lse(v, al[k - 1]); if (k > 1 && k % 2 && lab(k) !== lab(k - 2)) v = lse(v, al[k - 2]); nx[k] = v + L[t][lab(k)]; }
    al = nx; }
  return lse(al[S - 1], S > 1 ? al[S - 2] : -Infinity);
}
function viterbiSpans(L, words) { // محاذاة قسرية للنص كله؛ يرجع لكل كلمة [أول إطار، آخر إطار]
  const seq = [], wof = []; words.forEach((w, wi) => { if (wi) { seq.push(ID["|"]); wof.push(-1); } for (const c of w.p) { seq.push(ID[c]); wof.push(wi); } });
  const S = 2 * seq.length + 1, T = L.length; const lab = (k) => (k % 2 ? seq[(k - 1) / 2] : 0);
  const skipOK = (k) => k % 2 && (lab(k) !== lab(k - 2) || false);
  let dp = new Float64Array(S).fill(-Infinity); const bp = [];
  dp[0] = L[0][0]; dp[1] = L[0][lab(1)];
  for (let t = 1; t < T; t++) { const nx = new Float64Array(S).fill(-Infinity), b = new Int32Array(S);
    for (let k = 0; k < S; k++) { let best = dp[k], bi = k;
      if (k > 0 && dp[k - 1] > best) { best = dp[k - 1]; bi = k - 1; }
      if (k > 1 && (skipOK(k) || (k % 2 && seq[(k - 3) / 2] === ID["|"])) && dp[k - 2] > best) { best = dp[k - 2]; bi = k - 2; }
      // يسمح بتخطي رمز الحد «|» كاملاً
      if (k % 2 && k > 3 && seq[(k - 3) / 2] === ID["|"] && dp[k - 4] > best) { best = dp[k - 4]; bi = k - 4; }
      nx[k] = best + L[t][lab(k)]; b[k] = bi; }
    bp.push(b); dp = nx; }
  let k = dp[S - 1] > dp[S - 2] ? S - 1 : S - 2; const span = words.map(() => [Infinity, -Infinity]);
  for (let t = T - 1; t >= 0; t--) { if (k % 2) { const wi = wof[(k - 1) / 2]; if (wi >= 0) { span[wi][0] = Math.min(span[wi][0], t); span[wi][1] = Math.max(span[wi][1], t); } } if (t > 0) k = bp[t - 1][k]; }
  return span;
}
for (const f of process.argv.slice(2)) {
  const { samples, sampleRate } = await readWav(f);
  const s = tilawa.startMemorization({ surah: 1, fromAyah: 1, toAyah: 7 }, { confirm: { after: "next-word" } });
  const step = Math.round(sampleRate * 0.3);
  for (let i = 0; i < samples.length; i += step) await s.pushAudio(samples.subarray(i, i + step), sampleRate);
  await s.end();
  const ev = s.evidence(); let T = 0;
  for (const e of ev) if (e.posteriors) T = Math.max(T, e.posteriors.startFrame + e.posteriors.nFrames);
  const FL = Math.log(1e-4); const L = Array.from({ length: T }, () => new Float64Array(NV).fill(FL));
  for (const e of ev) { const P = e.posteriors; if (!P) continue; for (let r = 0; r < P.nFrames; r++) for (let j = 0; j < P.k; j++) { const id = P.ids[r * P.k + j], pr = P.probs[r * P.k + j]; if (id < NV) L[P.startFrame + r][id] = Math.log(Math.max(pr, 1e-6)); } }
  const greedy = []; for (let t = 0; t < T; t++) { let bi = 0; for (let j = 1; j < NV; j++) if (L[t][j] > L[t][bi]) bi = j; if (bi && (t === 0 || greedy.at(-1)?.t !== t - 1 || greedy.at(-1)?.id !== bi)) greedy.push({ t, id: bi }); }
  console.log(`== ${f} frames=${T} chunks=${ev.length} greedy: ${greedy.map((g) => TOK[g.id - 1]).join("")}`);
  const span = viterbiSpans(L, W);
  if (process.env.SPANS) { const spf = samples.length / sampleRate / T; writeFileSync(f + ".spans.json", JSON.stringify(W.map((w, wi) => ({ a: w.a, j: w.j, w: w.w, t0: isFinite(span[wi][0]) ? span[wi][0] * spf : null, t1: isFinite(span[wi][0]) ? (span[wi][1] + 1) * spf : null })))); continue; }
  W.forEach((w, wi) => {
    let [f0, f1] = span[wi]; if (!isFinite(f0)) { console.log(`  ${w.a}:${w.j} ${w.w} NO-SPAN`); return; }
    f0 = Math.max(0, f0 - 2); f1 = Math.min(T - 1, f1 + 2);
    const base = ctcLL(L, f0, f1, w.p); const out = [];
    [...w.p].forEach((c, ci) => {
      const alts = VOW.includes(c) ? VOW.filter((v) => v !== c).concat([""]) : PAIRS[c] ? [...PAIRS[c]] : [];
      let best = -Infinity, ba = "";
      for (const a of alts) { const v = w.p.slice(0, ci) + a + w.p.slice(ci + 1); if (!v) continue; const ll = ctcLL(L, f0, f1, v); if (ll > best) { best = ll; ba = a || "∅"; } }
      if (alts.length) out.push(`${ci}${c}>${ba}:${(best - base).toFixed(1)}`);
    });
    const hs = greedy.filter((g) => g.t >= f0 && g.t <= f1).map((g) => TOK[g.id - 1]).join("");
    console.log(`  ${w.a}:${w.j} ${w.w} exp=${w.p} heard=${hs} | ${out.join(" ")}`);
  });
}
await tilawa.dispose();
