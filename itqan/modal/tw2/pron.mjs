// 14 Dec owner («ابي تشوف لي مثلا تلاوة… تبع الحركات»): Tilawa 2.4 فيه «وضع النطق» (الحركات والحروف) غير مفعّل عندنا.
// يُجرَّب هنا على تسجيلات الطلاب المحفوظة (مقارنةً بفحص الخادم) وعلى تلاوات قرّاء متقنين (لعدّ التنبيهات الخاطئة). قراءة فقط.
import { createTilawa, readWav } from "@tilawa/core/node";
import fs from "node:fs";
const out = { students: [], reciters: [] };
const MAN = JSON.parse(fs.readFileSync("man.json", "utf8"));
const REC = JSON.parse(fs.readFileSync("rec.json", "utf8"));
async function run(t, f, surah, from, to) {
  const { samples, sampleRate } = await readWav(f);
  const s = t.startMemorization({ surah, fromAyah: from, toAyah: to }, { confirm: { after: "next-word" }, pronunciation: true });
  const ev = new Map(); const heard = new Set();
  s.subscribe((e) => {
    if (e.type === "position" && e.state === "locked" && e.observed && e.observed[0]) { const w = e.observed[0].word; heard.add(`${w.surah}:${w.ayah}:${w.word}`); }
    if (e.type === "checker") ev.set(e.id, e);
  });
  const step = Math.round(sampleRate * 0.3); const t0 = Date.now();
  for (let i = 0; i < samples.length; i += step) await s.pushAudio(samples.subarray(i, i + step), sampleRate);
  await s.end();
  const L = [...ev.values()].filter((e) => e.state === "confirmed" || e.state === "uncertain").map((e) => ({ k: `${e.location.surah}:${e.location.ayah}:${e.location.word}`, c: e.errorClass, st: e.state, x: e.expected, o: e.observed, cf: +(e.confidence || 0).toFixed(2) }));
  return { L, heard: [...heard], sec: +(samples.length / sampleRate).toFixed(1), ms: Date.now() - t0 };
}
for (const tier of ["lite", "full"]) {
  const t = await createTilawa({ tier, telemetry: false });
  for (const m of MAN) { try { const r = await run(t, m.f, m.surah, m.from, m.to); out.students.push({ tier, f: m.f, sid: m.sid, s: m.surah, a: [m.from, m.to], ...r }); console.log(tier, m.f, m.sid, r.sec, "s", r.L.filter((x) => x.st === "confirmed").map((x) => x.c + "@" + x.k).join(" ")); } catch (e) { console.log("ERR", m.f, String(e).slice(0, 200)); } }
  for (const m of REC) { try { const r = await run(t, m.f, m.surah, m.from, m.to); out.reciters.push({ tier, f: m.f, s: m.surah, a: [m.from, m.to], ...r }); console.log(tier, "REC", m.f, r.sec, "s", r.L.filter((x) => x.st === "confirmed").map((x) => x.c + "@" + x.k).join(" ")); } catch (e) { console.log("ERR", m.f, String(e).slice(0, 200)); } }
  await t.dispose();
}
fs.writeFileSync("pron.json", JSON.stringify(out));
