# تلاوات القرّاء المتقنين المحفوظة في الموقع (أسماء ملفاتها: سورة-من-إلى) لعدّ تنبيهات النطق الخاطئة على قراءة صحيحة
import os, glob, json, subprocess, random
H = os.path.dirname(os.path.abspath(__file__)); L = []
fs_ = sorted(glob.glob(os.path.join(H, "..", "..", "audio", "*.mp3"))); random.seed(3); random.shuffle(fs_)
for f in fs_:
    b = os.path.basename(f)[:-4]
    if "_" in b: continue
    s, a, z = map(int, b.split("-"))
    if z - a > 8: continue
    o = "r_" + b + ".wav"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f, "-ar", "16000", "-ac", "1", os.path.join(H, o)], check=True)
    L.append({"f": o, "surah": s, "from": a, "to": z})
    if len(L) >= 25: break
json.dump(L, open(os.path.join(H, "rec.json"), "w")); print("reciter clips", len(L))
