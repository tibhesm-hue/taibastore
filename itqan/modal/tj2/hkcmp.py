# 13 Dec owner («انت افحص… من القراءات السابقة»): يقارن نموذج الحركات المجاني (داخل الجوال) بفحص الحركات الحالي على الخادم
# على تسجيلات الطلاب المحفوظة التي فحصها الخادم. قراءة فقط: لا يغيّر أي بيانات.
import os, sys, json, re, glob, random, subprocess, urllib.request, urllib.parse, collections, time
import numpy as np, onnxruntime as ort, Levenshtein
from faster_whisper.feature_extractor import FeatureExtractor
from rapidfuzz import fuzz
from quran_transcript import Aya
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import imam
REC = os.path.join(H, "..", "..", "rec")
META = json.load(open(os.path.join(REC, "m", "tj2", "config.json")))
so = ort.SessionOptions(); so.intra_op_num_threads = 2
S = ort.InferenceSession(os.path.join(REC, "m", "tj2", "model-int8.onnx"), so, providers=["CPUExecutionProvider"])
FE = FeatureExtractor(feature_size=80); LEAD = 6400
HARR = re.compile("[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")
def nrm(t):
    t = HARR.sub("", t); t = re.sub("[إأآٱ]", "ا", t).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return re.sub(r"\s+", " ", re.sub(r"[^ء-ي ]", " ", t)).strip()

def hear1(x):
    a = np.concatenate([np.zeros(LEAD, np.float32), x, np.zeros(LEAD, np.float32)])
    mel = FE(a, padding=0); mel = mel[:, :min(3000, mel.shape[1] // 2 * 2)]
    lp = S.run(None, {"mel": mel[None].astype(np.float32), "riwaya": np.array([0], np.int64)})[0][0]
    ids = lp.argmax(-1); out, pr, prev = [], [], 0
    for t, i in enumerate(ids):
        if i != prev and i != 0: out.append(META["phonemes"][i - 1]); pr.append(float(np.exp(lp[t, i])))
        prev = i
    return out, pr
def cuts(x, lo=14, hi=24):
    P, s = [], 0
    while len(x) - s > hi * 16000:
        seg = x[s + lo * 16000:s + hi * 16000]; w = 3200
        e = np.array([float(np.mean(seg[i:i + w] ** 2)) for i in range(0, len(seg) - w, 800)])
        c = s + lo * 16000 + int(np.argmin(e)) * 800 + w // 2; P.append((s, c)); s = c
    P.append((s, len(x))); return P
def hear(x):
    o, p, st = [], [], []
    for a, b in cuts(x):
        st.append(len(o)); oo, pp = hear1(x[a:b]); o += oo; p += pp
    return o, p, st

HAR = "َُِ"; CONS = "ءبتثجحخدذرزسشصضطظعغفقكلمنهوي"
def judge(E, ew, end, Hh, P, st, nw, thr=0.7):
    """نفس منطق صفحة التجربة: الحركة تُعلَّم إذا كان النموذج متأكداً 70٪ والحرف الذي قبلها مسموعاً صحيحاً"""
    mp = [-1] * len(E)
    for op, i, j in Levenshtein.editops(E, Hh): pass
    # مطابقة مباشرة من opcodes
    for tag, i1, i2, j1, j2 in Levenshtein.opcodes(E, Hh):
        if tag in ("equal", "replace") and i2 - i1 == j2 - j1:
            for k in range(i2 - i1): mp[i1 + k] = j1 + k
    tot = [0] * nw; ok = [0] * nw
    for i in range(len(E)):
        tot[ew[i]] += 1
        if mp[i] >= 0 and Hh[mp[i]] == E[i]: ok[ew[i]] += 1
    heardW = [tot[w] > 0 and ok[w] >= 0.5 * tot[w] for w in range(nw)]
    on = set(s + k for s in st for k in range(3))
    def sure(j): return all(P[k] >= thr for k in range(max(0, j - 1), min(len(P), j + 2)))
    V, L = collections.defaultdict(list), collections.defaultdict(list)
    for i in range(len(E)):
        j = mp[i]
        if j < 0 or Hh[j] == E[i]: continue
        w = ew[i]
        if not heardW[w] or not sure(j): continue
        e, g = E[i], Hh[j]
        if e in HAR and g in HAR:
            if i > 0 and mp[i - 1] >= 0 and Hh[mp[i - 1]] == E[i - 1]: V[w].append((e, g))
        elif e in CONS and g in CONS and not (i < 3 or j in on or end[i]):
            L[w].append((e, g))
    return V, L, heardW

# ---- مصحف الكلمات لتحديد الموضع ----
W = []; seen = set()
for f in sorted(glob.glob(os.path.join(REC, "mp", "*.json"))):
    for Lx in json.load(open(f, encoding="utf-8")):
        if isinstance(Lx, list) and len(Lx) > 3 and Lx[3]:
            for w in Lx[3]:
                if w[0] in seen: continue
                x = nrm(re.sub(r"\s*[٠-٩0-9]+$", "", str(w[1] or "")))
                if x: seen.add(w[0]); W.append((w[0], x))
W.sort(key=lambda z: tuple(map(int, z[0].split(":"))))
FULL, OFF = "", []
for k, x in W: OFF.append(len(FULL)); FULL += x + " "

# ---- جلب التسجيلات التي فحصها الخادم ----
tok = os.environ["CF_TOKEN"]; API = "https://api.cloudflare.com/client/v4"
def get(path, raw=False):
    rq = urllib.request.Request(API + path, headers={"Authorization": "Bearer " + tok})
    b = urllib.request.urlopen(rq, timeout=120).read(); return b if raw else json.loads(b)
acc = get("/accounts")["result"][0]["id"]; B = "/accounts/%s/r2/buckets/itqan-audio/objects" % acc
ks, cur = [], None
while True:
    j = get(B + "?prefix=tr/&per_page=1000" + ("&cursor=" + urllib.parse.quote(cur) if cur else ""))
    ks += [o["key"] for o in j["result"] if o["key"].endswith(".json")]
    cur = (j.get("result_info") or {}).get("cursor")
    if not cur or not j["result"]: break
random.seed(7); random.shuffle(ks)
NMAX = int(os.environ.get("N", "90")); PER = 12
per = collections.Counter(); R = []; TW2 = []; t0 = time.time(); WHY = collections.Counter(); DUP = set()
ks = [k for k in ks if k.split("/")[2] >= "2026-12-06"] or ks
print("keys", len(ks), flush=True)
for k in ks:
    if len(R) >= NMAX or time.time() - t0 > 1500: break
    sid = k.split("/")[1]
    if per[sid] >= PER: continue
    try: J = json.loads(get(B + "/" + urllib.parse.quote(k, safe=""), raw=True))
    except Exception as e: WHY["json " + repr(e)[:40]] += 1; continue
    WHY["seen"] += 1
    if WHY["seen"] % 40 == 0: print(dict(WHY), flush=True)
    its = [x for x in J.get("it", []) if "hk" in x and x.get("ht") and 8 <= (x.get("du") or 0) <= 90]
    if not its: WHY["no-hk"] += 1; continue
    x = max(its, key=lambda z: len(z.get("hk") or []))
    sg = (sid, x.get("du"), x.get("pc"), x.get("l"))
    if sg in DUP: WHY["dup"] += 1; continue
    DUP.add(sg)
    q = nrm(x["ht"])
    for pre in ("بسم الله الرحمن الرحيم", "بالسم الله الرحمن الرحيم"):
        if q.startswith(pre) and len(q) > 60: q = q[len(pre):].strip()
    if len(q) < 25: WHY["short"] += 1; continue
    al = fuzz.partial_ratio_alignment(q, FULL)
    if not al or al.score < 65: WHY["align %d" % (al.score // 10 * 10 if al else 0)] += 1; continue
    kk = [W[i][0] for i in range(len(W)) if al.dest_start <= OFF[i] < al.dest_end]
    if not kk: continue
    sur = max(set(z.split(":")[0] for z in kk), key=lambda s: sum(1 for z in kk if z.startswith(s + ":")))
    ays = sorted(set(int(z.split(":")[1]) for z in kk if z.split(":")[0] == sur)); a1, a2 = ays[0], ays[-1]
    if a2 - a1 > 25: WHY["span"] += 1; continue
    try:
        au = get(B + "/" + urllib.parse.quote(k[:-5] + ".a", safe=""), raw=True)[x["o"]:x["o"] + x["l"]]
        pc = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "-", "-f", "s16le", "-ar", "16000", "-ac", "1", "-"], input=au, capture_output=True).stdout
    except Exception as e: WHY["au " + repr(e)[:40]] += 1; continue
    if len(pc) < 16000 * 2 * 6: WHY["pcm"] += 1; continue
    xa = np.frombuffer(pc, "<i2").astype(np.float32) / 32768
    words, wk, E, ew, end = [], [], [], [], []
    for ay in range(a1, a2 + 1):
        ws = Aya(int(sur), ay).get().uthmani.split(" ")
        r = imam.expected(ws); ph = r.phonemes; sp = r.spans; w0 = len(words)
        words += ws; wk += ["%d:%d" % (ay, i) for i in range(len(ws))]
        for i, c in enumerate(ph):
            wi = next((q2 for q2, (s_, e_) in enumerate(sp) if s_ <= i < e_), None)
            if wi is None: wi = max([q2 for q2, (s_, e_) in enumerate(sp) if e_ <= i] or [0])
            E.append(c); ew.append(w0 + wi); end.append(i >= len(ph) - 3)
    o, p, st = hear(xa); Hh = "".join(o)
    V, L, heardW = judge("".join(E), ew, end, Hh, p, st, len(words))
    # فحص الخادم: [آية، كلمة، المتوقَّع، المسموع، الحرف]
    srv = collections.defaultdict(list)
    for h in (x.get("hk") or []):
        try:
            ay = int(h[0]); hw = nrm(h[1])
            cand = [i for i in range(len(words)) if wk[i].split(":")[0] == str(ay) and nrm(words[i]) == hw]
            if cand: srv[cand[0]].append((h[2], h[3], h[4]))
            else: srv[("?", ay, h[1])].append(1)
        except Exception: pass
    per[sid] += 1
    # نسخة للـTilawa: الصوت والموضع وأخطاء الخادم بمفتاح سورة:آية:كلمة(من 1)
    import wave as _wv
    os.makedirs(os.path.join(H, "..", "tw2"), exist_ok=True); fn = "c%03d.wav" % len(R)
    _w = _wv.open(os.path.join(H, "..", "tw2", fn), "wb"); _w.setnchannels(1); _w.setsampwidth(2); _w.setframerate(16000); _w.writeframes(pc); _w.close()
    TW2.append({"f": fn, "sid": sid, "surah": int(sur), "from": a1, "to": a2, "srv": sorted(set("%s:%s:%d" % (sur, wk[w].split(":")[0], int(wk[w].split(":")[1]) + 1) for w in srv if isinstance(w, int))),
                "heardTj": [("%s:%s:%d" % (sur, wk[w].split(":")[0], int(wk[w].split(":")[1]) + 1)) for w in range(len(words)) if heardW[w]],
                "tj": sorted(set("%s:%s:%d" % (sur, wk[w].split(":")[0], int(wk[w].split(":")[1]) + 1) for w in V)), "key": k + "#" + str(x["o"]),
                "words": {"%s:%s:%d" % (sur, wk[w].split(":")[0], int(wk[w].split(":")[1]) + 1): words[w] for w in range(len(words))}})
    R.append({"sid": sid, "s": int(sur), "a": [a1, a2], "sec": round(len(xa) / 16000, 1), "pc": x.get("pc"), "nw": len(words),
              "heard": sum(heardW), "srv": len([z for z in srv if isinstance(z, int)]), "srv_unmapped": len([z for z in srv if not isinstance(z, int)]),
              "tj": len(V), "both": len([w for w in V if w in srv]), "tjL": len(L),
              "srv_w": [[wk[w], words[w], srv[w]] for w in srv if isinstance(w, int)][:30],
              "tj_w": [[wk[w], words[w], V[w]] for w in V][:30],
              "k": k, "o": x["o"]})
    print(sid, sur, a1, a2, "sec", R[-1]["sec"], "srv", R[-1]["srv"], "tj", R[-1]["tj"], "both", R[-1]["both"], flush=True)
tot = collections.Counter()
for r in R:
    for f in ("nw", "heard", "srv", "tj", "both", "tjL", "srv_unmapped"): tot[f] += r[f]
json.dump({"n": len(R), "tot": dict(tot), "items": R}, open(os.path.join(REC, "tj2hk.json"), "w"), ensure_ascii=False, indent=0)
print("TOTAL", dict(tot), dict(WHY))
json.dump(TW2, open(os.path.join(H, "..", "tw2", "man.json"), "w"), ensure_ascii=False)
