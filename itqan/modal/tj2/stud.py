# 13 Dec owner («نعم» على تجربة النموذج المجاني للحركات): يشغّل HisnLabs Tajweed v2 (Apache-2.0) على عينة من تسجيلات الطلاب المحفوظة.
# قراءة فقط: لا يغيّر أي بيانات. يكتب ملخصاً (بلا صوت ولا أسماء) في itqan/rec/tj2stud.json
import os, sys, json, wave, time, collections
import numpy as np, onnxruntime as ort
from faster_whisper.feature_extractor import FeatureExtractor
from quran_transcript import Aya
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, H)
import imam
TW = os.path.join(H, "..", "tw")
META = json.load(open(os.path.join(H, "..", "..", "rec", "m", "tj2", "config.json")))
so = ort.SessionOptions(); so.intra_op_num_threads = 2
S = ort.InferenceSession(os.path.join(H, "..", "..", "rec", "m", "tj2", "model-int8.onnx"), so, providers=["CPUExecutionProvider"])
FE = FeatureExtractor(feature_size=80)
LEAD = int(16000 * 0.4)


def hear1(x):
    a = np.concatenate([np.zeros(LEAD, np.float32), x, np.zeros(LEAD, np.float32)])
    mel = FE(a, padding=0); mel = mel[:, :min(3000, mel.shape[1] // 2 * 2)]
    lp = S.run(None, {"mel": mel[None].astype(np.float32), "riwaya": np.array([0], np.int64)})[0][0]
    ids, step = lp.argmax(-1), len(a) / 16000 / lp.shape[0]
    out, pr, tm, prev = [], [], [], 0
    for t, i in enumerate(ids):
        if i != prev and i != 0:
            out.append(META["phonemes"][i - 1]); pr.append(float(np.exp(lp[t, i]))); tm.append((t + 0.5) * step - LEAD / 16000)
        prev = i
    return out, pr, tm


def cuts(x, lo=14, hi=24):
    """يقطّع عند أهدأ نقطة بين 14 و24 ثانية حتى لا تُقطع كلمة"""
    P, s = [], 0
    while len(x) - s > hi * 16000:
        seg = x[s + lo * 16000:s + hi * 16000]
        w = 3200; e = np.array([float(np.mean(seg[i:i + w] ** 2)) for i in range(0, len(seg) - w, 800)])
        c = s + lo * 16000 + int(np.argmin(e)) * 800 + w // 2
        P.append((s, c)); s = c
    P.append((s, len(x))); return P


def hear(x):
    out, pr, tm = [], [], []
    for a, b in cuts(x):
        o, p, t = hear1(x[a:b]); out += o; pr += p; tm += [z + a / 16000 for z in t]
    tm.append((tm[-1] + 0.05) if tm else 0.0)
    return "".join(out), pr, tm


man = json.load(open(os.path.join(TW, "man.json"), encoding="utf-8"))
R, tot = [], collections.Counter()
for m in man:
    try:
        with wave.open(os.path.join(TW, m["f"])) as f:
            x = np.frombuffer(f.readframes(f.getnframes()), "<i2").astype(np.float32) / 32768
        t0 = time.time(); heard, pr, tm = hear(x); tm_model = time.time() - t0
        words, wk = [], []
        for ay in range(m["from"], m["to"] + 1):
            ws = Aya(m["surah"], ay).get().uthmani.split(" ")
            words += ws; wk += ["%d:%d:%d" % (m["surah"], ay, i + 1) for i in range(len(ws))]
        if len(words) > 160 or not heard:
            R.append({"id": m["id"], "skip": "long" if heard else "silent"}); continue
        t0 = time.time(); ref = imam.recited(words, heard); res = imam.listen(ref, heard, heard_probs=pr, heard_times=tm, min_prob=0.3, min_prob_jali=0.7, langs=("ar",)); tm_rule = time.time() - t0
        c = collections.Counter(); ex = []
        for w in res:
            for n in w["notes"]:
                r = n["rule"].split(":")[0]; c[r] += 1; tot[r] += 1
                if r in ("vowel", "letter", "dropped", "added"):
                    ex.append([wk[w["index"]], w["word"], r, n["msg"]["ar"]])
        missing = sum(1 for w in res if any(n["rule"] == "word" for n in w["notes"]))
        R.append({"id": m["id"], "sid": m["sid"], "pc": m.get("pc"), "s": m["surah"], "a": [m["from"], m["to"]], "sec": m["sec"], "words": len(words),
                  "qarib_ms": len(m.get("ms") or []), "missing": missing, "n": dict(c), "ex": ex[:40], "heard": heard[:300],
                  "t_model": round(tm_model, 2), "t_rule": round(tm_rule, 2)})
        print(m["id"], m["sec"], "s", dict(c), "model %.1fs rule %.1fs" % (tm_model, tm_rule), flush=True)
    except Exception as e:
        R.append({"id": m["id"], "err": repr(e)[:200]}); print("ERR", m["id"], repr(e)[:200], flush=True)
json.dump({"n": len(R), "tot": dict(tot), "items": R}, open(os.path.join(H, "..", "..", "rec", "tj2stud.json"), "w"), ensure_ascii=False, indent=0)
print("TOTAL", dict(tot))
