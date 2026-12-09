// 10 Dec owner («اضبطها مع قراءة سعود الشريم»): معايرة وضع النطق في Tilawa — كم تنبيهاً خاطئاً على قراءات صحيحة بكل ضبط
import { createTilawa, readWav } from "@tilawa/core/node";
const tilawa = await createTilawa({ tier: "lite", telemetry: false });
const CF = {
  def: true,
  t7: { slipNeed: 2.5, minConf: 0.6 },
  s15: { slipNeed: 1.5, minConf: 0.5 },
  s1: { slipNeed: 1, minConf: 0.4, agreeShare: 0.2 },
  m35: { slipNeed: 2.5, minConf: 0.6, maddShort: 0.35 },
  m25: { slipNeed: 2.5, minConf: 0.6, maddShort: 0.25 },
};
const out = {};
for (const f of process.argv.slice(2)) {
  const { samples, sampleRate } = await readWav(f);
  for (const [name, pr] of Object.entries(CF)) {
    const s = tilawa.startMemorization({ surah: 1, fromAyah: 1, toAyah: 7 }, { confirm: { after: "next-word" }, pronunciation: pr });
    const ev = [];
    s.subscribe((e) => { if (e.type === "checker" && (e.state === "confirmed" || e.state === "uncertain")) ev.push(`${e.state[0]}:${e.errorClass}@${e.location.ayah}:${e.location.word} ${e.expected ?? ""}>${e.observed ?? ""} c${Math.round(e.confidence * 100)}`); });
    const step = Math.round(sampleRate * 0.3);
    for (let i = 0; i < samples.length; i += step) await s.pushAudio(samples.subarray(i, i + step), sampleRate);
    await s.end();
    const conf = ev.filter((x) => x.startsWith("c:"));
    console.log(`${f} [${name}] confirmed=${conf.length}`);
    for (const x of ev) console.log("   ", x);
    (out[f] ??= {})[name] = conf.length;
  }
}
console.log(JSON.stringify(out));
await tilawa.dispose();
