// 10 Dec: اختبار Tilawa v3 lite على فاتحة المالك وعلى العفاسي، بنفس طريقة صفحة التجربة (دفعات صغيرة متتالية)
import { createTilawa, readWav } from "@tilawa/core/node";
const t0 = Date.now();
const tilawa = await createTilawa({ tier: "lite", telemetry: false });
console.log("load ms", Date.now() - t0);
for (const f of process.argv.slice(2)) {
  const { samples, sampleRate } = await readWav(f);
  const s = tilawa.startMemorization({ surah: 1, fromAyah: 1, toAyah: 7 }, { confirm: { after: "next-word" } });
  const seen = new Set(); const conf = [];
  s.subscribe((e) => {
    if (e.type === "position" && e.observed[0]) { const w = e.observed[0].word; seen.add(`${w.ayah}:${w.word}`); }
    if (e.type === "checker" && e.state === "confirmed") conf.push(`${e.errorClass}@${e.location.ayah}:${e.location.word}`);
  });
  const t1 = Date.now();
  const step = Math.round(sampleRate * 0.3);
  for (let i = 0; i < samples.length; i += step) await s.pushAudio(samples.subarray(i, i + step), sampleRate);
  await s.end();
  console.log(f, "sec", (samples.length / sampleRate).toFixed(1), "proc ms", Date.now() - t1, "words reached", seen.size, "/29 confirmed", conf.join(",") || "none", "mistakes()", s.mistakes().length);
}
await tilawa.dispose();
