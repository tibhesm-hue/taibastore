# 9 Dec: اختبار سرعة القرّاء: يقيس سرعة عدّة قرّاء على الآيات نفسها ثم يبثّ كلاً منهم (وتسريعاً صناعياً للعفاسي) على خادم التتبّع التجريبي
import subprocess, urllib.request, json, time
U = "https://amalmateq1--itq-zip-z-web.us-east.modal.run"
T = "itqzip-7c41e9a0b3d85f26"
REC = ["Alafasy_128kbps", "Husary_128kbps", "Abdul_Basit_Murattal_192kbps", "Hani_Rifai_192kbps", "Muhammad_Jibreel_128kbps",
       "Hudhaify_128kbps", "Ibrahim_Akhdar_32kbps", "Ali_Jaber_64kbps", "Abdurrahmaan_As-Sudais_192kbps", "Saood_ash-Shuraym_128kbps",
       "Maher_AlMuaiqly_128kbps", "Minshawy_Murattal_128kbps", "Ahmed_ibn_Ali_al_Ajamy_128kbps", "Nasser_Alqatami_128kbps",
       "Yasser_Ad-Dussary_128kbps", "Mohammad_al_Tablaway_128kbps", "Abu_Bakr_Ash-Shaatree_128kbps", "Muhsin_Al_Qasim_192kbps",
       "Salaah_AbdulRahman_Bukhatir_128kbps", "Karim_Mansoori_40kbps", "Fares_Abbad_64kbps", "Ayman_Sowaid_64kbps"]
SETS = [("112001", "112002", "112003", "112004"), ("067001", "067002")]
TXT = {"112001": "قل هو الله احد", "112002": "الله الصمد", "112003": "لم يلد ولم يولد", "112004": "ولم يكن له كفوا احد",
       "067001": "تبارك الذي بيده الملك وهو على كل شيء قدير",
       "067002": "الذي خلق الموت والحياة ليبلوكم ايكم احسن عملا وهو العزيز الغفور"}


def get(r, ay):
    try:
        open("/tmp/a.mp3", "wb").write(urllib.request.urlopen("https://everyayah.com/data/%s/%s.mp3" % (r, ay), timeout=60).read())
    except Exception as e:
        return None
    return "/tmp/a.mp3"


def pcm(path, tempo=1.0):
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", path] + (["-filter:a", "atempo=%s" % tempo] if tempo != 1.0 else []) + ["-ar", "16000", "-ac", "1", "-f", "s16le", "-"]
    return subprocess.run(cmd, capture_output=True, check=True).stdout


def post(path, data, ct="application/octet-stream"):
    rq = urllib.request.Request(U + path, data=data, headers={"content-type": ct}, method="POST")
    return json.loads(urllib.request.urlopen(rq, timeout=300).read())


def run(ays, audio):
    s = post("/start?t=" + T, json.dumps({"ay": [TXT[a] for a in ays]}).encode(), "application/json")
    sid = s["sid"]; step = 16000; o = None
    for i in range(0, len(audio), step):
        o = post("/step?sid=%s&t=%s" % (sid, T), audio[i:i + step])
    o = post("/step?sid=%s&t=%s&fin=1" % (sid, T), b"")
    return s, o


def speed(r):
    tot_sec = 0; tot_l = 0
    for ays in SETS:
        for a in ays:
            p = get(r, a)
            if not p:
                return None
            tot_sec += len(pcm(p)) / 32000; tot_l += len(TXT[a].replace(" ", ""))
    return tot_l / tot_sec


def test(title, r, tempo):
    print("=====", title)
    for ays in SETS:
        audio = b""
        for a in ays:
            audio += pcm(get(r, a), tempo)
        s, o = run(ays, audio)
        w = o["w"]
        print(" ", ays[0], "ثوانٍ %.1f" % (len(audio) / 32000), "كلمات", len(w), "خضراء", w.count("g"), "برتقالية", w.count("o"), "حمراء", w.count("r"), "معلّقة", w.count("p"))
        for e in o["errs"][:6]:
            print("     ", e)


for t in ("1.0", "2.0", "2.5,2.0", "2.0,2.0,1.2"):
    pass

import functools
def pcm(path, tempo=1.0):
    chain = []
    t = float(tempo)
    while t > 2.0:
        chain.append("atempo=2.0"); t /= 2.0
    if t != 1.0:
        chain.append("atempo=%.4f" % t)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", path] + (["-filter:a", ",".join(chain)] if chain else []) + ["-ar", "16000", "-ac", "1", "-f", "s16le", "-"]
    return subprocess.run(cmd, capture_output=True, check=True).stdout


for t in (2.0, 2.5, 3.0, 4.0):
    test("الشريم (الأسرع) مسرَّعاً ×%s" % t, "Saood_ash-Shuraym_128kbps", t)
test("العفاسي ×3", "Alafasy_128kbps", 3.0)
