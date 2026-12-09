# 10 Dec: يجهّز عينة من تسجيلات الطلاب المحفوظة (نسخ التدريب، قراءة فقط) لاختبار Tilawa: ملفات wav + موضع القراءة + حكم «قريب»
import sys, os, json, re, glob, wave
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import studfetch
from rapidfuzz import fuzz

HAR = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")


def nrm(t):
    t = HAR.sub("", t)
    t = re.sub("[إأآٱ]", "ا", t).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    t = re.sub(r"[^ء-ي ]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


W = []  # (key, normalized word)
seen = set()
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), "../../rec/mp/*.json"))):
    for L in json.load(open(f, encoding="utf-8")):
        if not isinstance(L, list) or len(L) < 4 or not L[3]:
            continue
        for w in L[3]:
            k = w[0]
            if k in seen:
                continue
            x = nrm(re.sub(r"\s*[٠-٩0-9]+$", "", str(w[1] or "")))
            if x:
                seen.add(k); W.append((k, x))
W.sort(key=lambda z: tuple(map(int, z[0].split(":"))))
full, offs = "", []
for k, x in W:
    offs.append(len(full)); full += x + " "
print("مصحف: كلمات", len(W))

items, per = studfetch.fetch(int(os.environ.get("N", "60")), 11, 8)
man = []
for i, (meta, pcm) in enumerate(items):
    q = nrm(meta.get("ht") or "")
    for pre in ("بسم الله الرحمن الرحيم", "بالسم الله الرحمن الرحيم"):
        if q.startswith(pre) and len(q) > 60:
            q = q[len(pre):].strip()
    if len(q) < 25:
        continue
    al = fuzz.partial_ratio_alignment(q, full)
    if not al or al.score < 60:
        continue
    ks = [W[j][0] for j in range(len(W)) if al.dest_start <= offs[j] < al.dest_end]
    if not ks:
        continue
    sur = max(set(k.split(":")[0] for k in ks), key=lambda s: sum(1 for k in ks if k.startswith(s + ":")))
    ay = sorted(set(int(k.split(":")[1]) for k in ks if k.split(":")[0] == sur))
    fn = "s%02d.wav" % i
    w = wave.open(fn, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(pcm); w.close()
    # «قريب»: ms = «آية:رقم الكلمة من صفر» للكلمات التي حكم أنها ناقصة/خاطئة
    ms = ["%s:%s:%d" % (sur, m.split(":")[0], int(m.split(":")[1]) + 1) for m in (meta.get("ms") or []) if ":" in m]
    man.append({"f": fn, "id": meta["id"], "sid": meta["sid"], "pc": meta.get("pc"), "surah": int(sur), "from": ay[0], "to": ay[-1],
                "sec": round(len(pcm) / 32000, 1), "ms": ms, "score": round(al.score),
                "k": meta["k"], "o": meta["o"], "l": meta["l"], "mt": meta.get("mt")})
json.dump(man, open("man.json", "w"), ensure_ascii=False)
print("مقاطع جاهزة", len(man), "من", len(items), "طلاب", len(set(m["sid"] for m in man)))

# نص كل كلمة (بمفتاح سورة:آية:كلمة) لعرضها في «احكم بينهما»
TXT = {}
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), "../../rec/mp/*.json"))):
    for L in json.load(open(f, encoding="utf-8")):
        if isinstance(L, list) and len(L) > 3 and L[3]:
            for w in L[3]:
                TXT[w[0]] = re.sub(r"\s*[٠-٩0-9]+$", "", str(w[2] if len(w) > 2 and w[2] else w[1]))
json.dump(TXT, open("txt.json", "w"), ensure_ascii=False)
