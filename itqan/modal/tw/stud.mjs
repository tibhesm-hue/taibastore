// 10 Dec: Tilawa v3 lite على تسجيلات الطلاب، مقارنةً بحكم «قريب» كلمة كلمة (قراءة فقط)
import { createTilawa, readWav } from "@tilawa/core/node";
import fs from "node:fs";
const man = JSON.parse(fs.readFileSync("man.json", "utf8"));
const tilawa = await createTilawa({ tier: process.env.TIER || "lite", telemetry: false });
const T = { words: 0, reached: 0, qOk: 0, qBad: 0, twFlagOnQOk: 0, twFlagOnQBad: 0, twFlags: 0, clips: 0, clean: 0, cleanFlag: 0 };
const cls = {};
for (const m of man) {
  const { samples, sampleRate } = await readWav(m.f);
  const s = tilawa.startMemorization({ surah: m.surah, fromAyah: m.from, toAyah: m.to }, { confirm: { after: "next-word" } });
  const reached = new Set(); const flags = new Map();
  s.subscribe((e) => {
    if (e.type === "position" && e.observed[0]) { const w = e.observed[0].word; reached.add(`${w.surah}:${w.ayah}:${w.word}`); }
  });
  const step = Math.round(sampleRate * 0.3);
  for (let i = 0; i < samples.length; i += step) await s.pushAudio(samples.subarray(i, i + step), sampleRate);
  await s.end();
  for (const x of s.mistakes()) { const k = `${x.location.surah}:${x.location.ayah}:${x.location.word}`; flags.set(k, x.errorClass); cls[x.errorClass] = (cls[x.errorClass] || 0) + 1; }
  // الكلمات في النطاق = من أول كلمة إلى آخر كلمة وصلها التتبّع (حتى لا يُحسب ما لم يُقرأ من آخر الآية)
  const keys = [...reached].filter((k) => k.startsWith(m.surah + ":"));
  const qbad = new Set(m.ms);
  let n = 0, qo = 0, qb = 0, fo = 0, fb = 0;
  const all = new Set([...keys, ...qbad, ...flags.keys()]);
  for (const k of all) {
    const a = +k.split(":")[1]; if (a < m.from || a > m.to) continue;
    n++;
    const tf = flags.has(k);
    if (qbad.has(k)) { qb++; if (tf) fb++; } else { qo++; if (tf) fo++; }
  }
  T.words += n; T.qOk += qo; T.qBad += qb; T.twFlagOnQOk += fo; T.twFlagOnQBad += fb; T.twFlags += flags.size; T.clips++;
  if (m.pc >= 95) { T.clean++; if (flags.size) T.cleanFlag++; }
  console.log(`${m.id} | ${m.surah}:${m.from}-${m.to} | ${m.sec}s | قريب ${m.pc}% (${qb} ناقصة) | Tilawa وصل ${reached.size} كلمة، أخطاء ${flags.size}: ${[...flags].map(([k, c]) => c + "@" + k.split(":").slice(1).join(":")).join(",")} | اتفاق على أخطاء قريب ${fb}/${qb}`);
}
console.log("==== المجموع", JSON.stringify(T), JSON.stringify(cls));
console.log(`كلمات صححها «قريب»: ${T.qOk}، حكم عليها Tilawa بالخطأ: ${T.twFlagOnQOk} (${(100 * T.twFlagOnQOk / Math.max(1, T.qOk)).toFixed(1)}%)`);
console.log(`كلمات خطّأها «قريب»: ${T.qBad}، خطّأها Tilawa أيضاً: ${T.twFlagOnQBad} (${(100 * T.twFlagOnQBad / Math.max(1, T.qBad)).toFixed(1)}%)`);
console.log(`مقاطع نسبة «قريب» فيها 95% فأكثر: ${T.clean}، أعطى فيها Tilawa خطأً واحداً على الأقل: ${T.cleanFlag}`);
await tilawa.dispose();
