# 9 Dec: اختبار كامل للخادم المنشور بصوت المالك المحفوظ (الفاتحة): يعيد إرساله قطعاً كما يفعل الجوال ويطبع الألوان.
import json, time, urllib.request
import modal

U = "https://amalmateq1--itq-zip-z-web.us-east.modal.run"
T = "itqzip-7c41e9a0b3d85f26"
AY = ["بسم الله الرحمن الرحيم", "الحمد لله رب العالمين", "الرحمن الرحيم", "مالك يوم الدين", "اياك نعبد واياك نستعين", "اهدنا الصراط المستقيم",
      "صراط الذين انعمت عليهم غير المغضوب عليهم ولا الضالين"]
D = modal.Dict.from_name("itq-zipdump")
v = D.get("owner_fatiha")
if not v:
    v = D.get("last")
    if len(v["words"]) == 29:
        D.put("owner_fatiha", v)
pcm = v["pcm"]


def post(path, body, ct="application/octet-stream"):
    rq = urllib.request.Request(U + path, data=body, headers={"content-type": ct}, method="POST")
    return json.loads(urllib.request.urlopen(rq, timeout=180).read())


j = post("/start?t=" + T, json.dumps({"ref": ["1:%d" % i for i in range(1, 8)]}).encode(), "application/json")
sid, words = j["sid"], j["words"]
print("كلمات", len(words), "ثوانٍ", len(pcm) / 32000)
step = 16000  # نصف ثانية
t0 = time.time(); mx = 0
for i in range(0, len(pcm), step):
    last = i + step >= len(pcm)
    t1 = time.time()
    r = post("/step?sid=%s&t=%s%s" % (sid, T, "&fin=1" if last else ""), pcm[i:i + step])
    mx = max(mx, time.time() - t1)
    if (i // step) % 6 == 5 or last:
        w = r["w"]
        print("%.1fs: أخضر %d برتقالي %d أحمر %d رمادي %d | خادم %dms، مُبطَّأ %s %s" % (r["sec"], w.count("g"), w.count("o"), w.count("r"), w.count("p"), r["ms"], r.get("slow"), r.get("slowerr", "")))
print("المدة الكلية %.1fs، أطول خطوة %.1fs" % (time.time() - t0, mx))
print(" ".join("%s[%s]" % (words[i], c) for i, c in enumerate(r["w"])))
print(r["errs"])
