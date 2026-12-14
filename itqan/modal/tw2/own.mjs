// 14 Dec owner («وتلاوة ضبط؟» ← «نعم»): هل يلتقط Tilawa 2.4 (وضع النطق) أخطاء الحركات في تسجيلات تجربة المالك نفسها؟ بعدة درجات، و«الكامل» أيضاً
import { createTilawa, readWav } from "@tilawa/core/node";
import fs from "node:fs";
const M = JSON.parse(fs.readFileSync("ownman.json", "utf8")); const out = [];
const CFG = { def: true, light: { slipNeed: 1, minConf: 0.4, agreeShare: 0.2 }, max: { slipNeed: 0.3, minConf: 0, agreeShare: 0 } };
for (const tier of ["lite", "full"]) {
  const t = await createTilawa({ tier, telemetry: false });
  for (const [cn, pc] of Object.entries(CFG)) for (const m of M) {
    const { samples, sampleRate } = await readWav(m.f);
    const s = t.startMemorization({ surah: m.surah, fromAyah: m.from, toAyah: m.to }, { confirm: { after: "next-word" }, pronunciation: pc === true ? true : pc });
    const ev = new Map(); s.subscribe((e) => { if (e.type === "checker") ev.set(e.id, e); });
    const step = Math.round(sampleRate * 0.3); for (let i = 0; i < samples.length; i += step) await s.pushAudio(samples.subarray(i, i + step), sampleRate); await s.end();
    const L = [...ev.values()].filter((e) => e.state !== "resolved").map((e) => `${e.state[0]}:${e.errorClass}@${e.location.ayah}:${e.location.word} ${e.expected || ""}>${e.observed || ""} ${(+(e.confidence || 0)).toFixed(2)}`);
    out.push({ tier, cn, f: m.f, tj: m.tj, L }); console.log("OWN", tier, cn, m.f, "|", L.join(" ; ") || "—", "|| tj2:", m.tj.slice(0, 200));
  }
  await t.dispose();
}
fs.writeFileSync("own.json", JSON.stringify(out));
