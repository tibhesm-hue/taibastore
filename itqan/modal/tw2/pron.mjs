// 14 Dec owner («ليش ما يلقط الا القليل»): «وضع النطق» في Tilawa 2.4 حذر في الحركات والحروف؛ نجرّب عتبات أخفّ
// ونقيس: كم يلتقط عند الطلاب (ومع فحص الخادم)، وكم ينبّه خطأً على تلاوة القرّاء المتقنين. قراءة فقط.
import { createTilawa, readWav } from "@tilawa/core/node";
import fs from "node:fs";
const MAN = JSON.parse(fs.readFileSync("man.json", "utf8"));
const REC = JSON.parse(fs.readFileSync("rec.json", "utf8"));
const CL = ["short_vowel", "consonant_h_ha", "consonant_ain_hamza", "consonant_sad_sin", "consonant_dad_dal", "consonant_ta_ta", "consonant_qaf_kaf", "consonant_dhal_zay", "consonant_tha_sin"];
const CFG = {
  def: {},
  s3: { slipNeed: 3 },
  s3c6: { slipNeed: 3, minConf: 0.6 },
  s2c5: { slipNeed: 2, minConf: 0.5, agreeShare: 0.3 },
  s1c4: { slipNeed: 1, minConf: 0.4, agreeShare: 0.2 },
};
const t = await createTilawa({ tier: "lite", telemetry: false });
const out = {};
async function run(f, surah, from, to, pc) {
  const { samples, sampleRate } = await readWav(f);
  const s = t.startMemorization({ surah, fromAyah: from, toAyah: to }, { confirm: { after: "next-word" }, pronunciation: { classes: CL, ...pc } });
  const ev = new Map(); s.subscribe((e) => { if (e.type === "checker") ev.set(e.id, e); });
  const step = Math.round(sampleRate * 0.3);
  for (let i = 0; i < samples.length; i += step) await s.pushAudio(samples.subarray(i, i + step), sampleRate);
  await s.end();
  return [...ev.values()].filter((e) => CL.includes(e.errorClass) && (e.state === "confirmed" || e.state === "uncertain"))
    .map((e) => ({ k: `${e.location.surah}:${e.location.ayah}:${e.location.word}`, c: e.errorClass, st: e.state, x: e.expected, o: e.observed, cf: +(e.confidence || 0).toFixed(2) }));
}
for (const [name, pc] of Object.entries(CFG)) {
  const R = { st: [], rc: [] };
  for (const m of MAN) { try { R.st.push({ f: m.f, L: await run(m.f, m.surah, m.from, m.to, pc) }); } catch (e) { console.log("ERR", m.f, String(e).slice(0, 150)); } }
  for (const m of REC) { try { R.rc.push({ f: m.f, L: await run(m.f, m.surah, m.from, m.to, pc) }); } catch (e) { console.log("ERR", m.f, String(e).slice(0, 150)); } }
  let sc = 0, su = 0, rc = 0, ru = 0, agree = 0, srvN = 0;
  for (const x of R.st) { const m = MAN.find((z) => z.f === x.f); const srv = new Set(m.srv); srvN += srv.size;
    const cw = new Set(x.L.filter((l) => l.st === "confirmed" && l.c === "short_vowel").map((l) => l.k)); sc += x.L.filter((l) => l.st === "confirmed").length; su += x.L.filter((l) => l.st === "uncertain").length;
    for (const k of cw) if (srv.has(k)) agree++; }
  for (const x of R.rc) { rc += x.L.filter((l) => l.st === "confirmed").length; ru += x.L.filter((l) => l.st === "uncertain").length; }
  console.log("CFG", name, JSON.stringify(pc), "students confirmed", sc, "uncertain", su, "harakat agree with server", agree, "/ server", srvN, "| reciters confirmed", rc, "uncertain", ru);
  out[name] = R;
}
fs.writeFileSync("pron.json", JSON.stringify(out));
