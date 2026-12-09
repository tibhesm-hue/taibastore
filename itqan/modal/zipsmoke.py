# 9 Dec: اختبار طرفي لخادم التتبّع التجريبي: يبثّ تلاوة العفاسي قطعاً ويعرض النتيجة
import subprocess, urllib.request, json, time, sys
U = "https://amalmateq1--itq-zip-z-web.us-east.modal.run"
T = "itqzip-7c41e9a0b3d85f26"


def pcm(ay):
    open("/tmp/a.mp3", "wb").write(urllib.request.urlopen("https://everyayah.com/data/Alafasy_128kbps/%s.mp3" % ay, timeout=60).read())
    return subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/a.mp3", "-ar", "16000", "-ac", "1", "-f", "s16le", "-"], capture_output=True, check=True).stdout


def post(path, data, ct="application/octet-stream"):
    r = urllib.request.Request(U + path, data=data, headers={"content-type": ct}, method="POST")
    return json.loads(urllib.request.urlopen(r, timeout=300).read())


def run(title, ay_exp, audio):
    print("=====", title)
    t0 = time.time()
    s = post("/start?t=" + T, json.dumps({"ay": ay_exp}).encode(), "application/json")
    print("start %.1fs" % (time.time() - t0), s["words"], "tokens", s["ntok"])
    sid = s["sid"]; step = 16000 * 2 // 2  # 0.5s
    lat = []; o = None
    for i in range(0, len(audio), step):
        t1 = time.time()
        o = post("/step?sid=%s&t=%s" % (sid, T), audio[i:i + step])
        lat.append(time.time() - t1)
    o = post("/step?sid=%s&t=%s&fin=1" % (sid, T), b"")
    print("calls", len(lat), "avg %.0f ms, max %.0f ms (شامل الشبكة)" % (1000 * sum(lat) / len(lat), 1000 * max(lat)))
    print("heard:", o["heard"])
    print("words:", list(zip(s["words"], o["w"])))
    print("errs :", o["errs"][:12])


run("صحيح: الإخلاص ١-٢", ["قل هو الله احد", "الله الصمد"], pcm("112001") + pcm("112002"))
run("خطأ: المتوقع ١-٢ والمقروء ٢ فقط", ["قل هو الله احد", "الله الصمد"], pcm("112002"))
run("الملك ١", ["تبارك الذي بيده الملك وهو على كل شيء قدير"], pcm("067001"))
