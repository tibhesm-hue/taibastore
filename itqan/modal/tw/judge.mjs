// 10 Dec: يختار ١٠ مواضع اختلف فيها «قريب» وTilawa على تسجيلات الطلاب، لمربع «احكم بينهما» عند المالك (مراجع فقط، بلا صوت)
import { createTilawa, readWav } from "@tilawa/core/node";
import fs from "node:fs";
const man = JSON.parse(fs.readFileSync("man.json", "utf8"));
const TXT = JSON.parse(fs.readFileSync("txt.json", "utf8"));
const tilawa = await createTilawa({ tier: "lite", telemetry: false });
const A = [], B = [];
for (const m of man) {
  const { samples, sampleRate } = await readWav(m.f);
  const s = tilawa.startMemorization({ surah: m.surah, fromAyah: m.from, toAyah: m.to }, { confirm: { after: "next-word" } });
  const tpos = {}; const flagT = {};
  s.subscribe((e) => {
    if (e.type === "position" && e.observed[0] && e.state === "locked") { const w = e.observed[0].word; const k = `${w.surah}:${w.ayah}:${w.word}`; if (!(k in tpos)) tpos[k] = e.timeMs; }
    if (e.type === "checker" && e.state === "confirmed") { const w = e.location; flagT[`${w.surah}:${w.ayah}:${w.word}|${e.errorClass}`] = e.timeMs; }
  });
  const step = Math.round(sampleRate * 0.3);
  for (let i = 0; i < samples.length; i += step) await s.pushAudio(samples.subarray(i, i + step), sampleRate);
  await s.end();
  const flags = new Map(); for (const x of s.mistakes()) flags.set(`${x.location.surah}:${x.location.ayah}:${x.location.word}`, x.errorClass);
  const qbad = new Set(m.ms);
  const sec = samples.length / sampleRate;
  const base = { id: `${m.k}|${m.o}|${m.l}|0`, mt: m.mt, sid: m.sid };
  for (const k of qbad) {
    if (flags.has(k) || !(k in tpos) || !TXT[k]) continue;
    A.push({ ...base, k, w: TXT[k], t: +(tpos[k] / 1000).toFixed(1), q: 0, tw: 1 });
  }
  for (const [k, c] of flags) {
    const a = +k.split(":")[1]; if (a < m.from || a > m.to || qbad.has(k) || !TXT[k]) continue;
    const ft = Object.entries(flagT).find(([kk]) => kk.startsWith(k + "|"));
    const t = (k in tpos) ? tpos[k] / 1000 : (ft ? ft[1] / 1000 : null); if (t == null || t > sec) continue;
    B.push({ ...base, k, w: TXT[k], t: +t.toFixed(1), q: 1, tw: 0, c });
  }
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (L, n) => { const out = [], used = {}; const S = [...L].sort(() => rnd() - 0.5);
  for (const x of S) { if (out.length >= n) break; if ((used[x.sid] || 0) >= 2) continue; used[x.sid] = (used[x.sid] || 0) + 1; out.push(x); } return out; };
const sel = [...pick(A, 6), ...pick(B, 4)].sort(() => rnd() - 0.5);
// سياق: كلمتان قبل وبعد
for (const x of sel) { const [s, a, w] = x.k.split(":").map(Number); x.pre = [w - 2, w - 1].filter((i) => i > 0).map((i) => TXT[`${s}:${a}:${i}`]).filter(Boolean).join(" "); x.post = [w + 1, w + 2].map((i) => TXT[`${s}:${a}:${i}`]).filter(Boolean).join(" "); }
console.log("A", A.length, "B", B.length, "selected", sel.length);
console.log(JSON.stringify(sel.map((x) => [x.sid, x.k, x.w, x.t, x.q, x.tw])));
fs.writeFileSync("judge.json", JSON.stringify({ v: 1, made: "2026-12-10", items: sel }));
await tilawa.dispose();
