# 9 Dec: تقييم النموذج الصغير على تسجيلات الطلاب المحفوظة (نسخ التدريب tr/)، مقارنةً بحكم «قريب» المخزَّن.
# قراءة فقط: لا يغيّر أي بيانات. الصوت يُحوَّل على مشغّل GitHub ثم يُحلَّل على Modal.
import modal

R = "Muno459/zipformer_p-quran"


def dl():
    import os
    from huggingface_hub import hf_hub_download as d
    for f in ["quran_phoneme_zipformer.int8.onnx", "ordered_quran_phonemes.json", "tokens.txt"]:
        d(R, f, token=os.environ["HF_TOKEN"])


image = (modal.Image.debian_slim(python_version="3.11").apt_install("ffmpeg")
         .pip_install("huggingface_hub", "sherpa-onnx", "numpy<2", "rapidfuzz")
         .run_function(dl, secrets=[modal.Secret.from_name("itq-hf")])
         .add_local_python_source("zipalign"))
app = modal.App("itq-zipstud", image=image)
G = {}
TEMPOS = (1.0, 0.9, 0.8, 0.7, 0.6, 0.5)


def setup():
    if G:
        return
    import os, json, sherpa_onnx
    from huggingface_hub import hf_hub_download as d
    import zipalign as za
    T = os.environ["HF_TOKEN"]
    tf = d(R, "tokens.txt", token=T)
    G["rec"] = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(
        tokens=tf, model=d(R, "quran_phoneme_zipformer.int8.onnx", token=T), num_threads=4, sample_rate=16000,
        feature_dim=80, decoding_method="greedy_search", provider="cpu")
    G["units"] = za.load_units(tf)
    oq = json.load(open(d(R, "ordered_quran_phonemes.json", token=T), encoding="utf-8"))
    keys = list(oq.keys())
    full, offs = "", []
    for k in keys:
        t = za.norm(oq[k]["aya_text"])
        offs.append((len(full), len(full) + len(t)))
        full += t + " "
    G.update(oq=oq, keys=keys, full=full, offs=offs)


@app.function(secrets=[modal.Secret.from_name("itq-hf")], cpu=4.0, memory=4096, timeout=900, max_containers=6)
def ev(meta, pcm):
    import subprocess, numpy as np
    from rapidfuzz import fuzz
    import zipalign as za
    setup()
    rec, units, oq, keys = G["rec"], G["units"], G["oq"], G["keys"]
    a = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
    q = za.norm(meta.get("ht") or "")
    bas = "بسم الله الرحمن الرحيم"
    for pre in (bas, "بالسم الله الرحمن الرحيم"):
        if q.startswith(pre) and len(q) > 60:
            q = q[len(pre):].strip()
    if len(q) < 25:
        return {"id": meta["id"], "skip": "نص قصير"}
    al = fuzz.partial_ratio_alignment(q, G["full"])
    if al is None or al.score < 55:
        return {"id": meta["id"], "skip": "لم يُعرف الموضع (%.0f)" % (al.score if al else 0)}
    ay = [i for i, (s, e) in enumerate(G["offs"]) if min(e, al.dest_end) - max(s, al.dest_start) >= 0.5 * (e - s)]
    if not ay:
        return {"id": meta["id"], "skip": "لا آيات"}
    def ff(x, flt):
        p = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", "16000", "-ac", "1", "-i", "-", "-af", flt,
                            "-f", "f32le", "-ar", "16000", "-ac", "1", "-"], input=x.astype(np.float32).tobytes(), capture_output=True)
        return np.frombuffer(p.stdout, dtype=np.float32)

    def run(x):
        s = rec.create_stream()
        for i in range(0, len(x), 16000):
            s.accept_waveform(16000, np.ascontiguousarray(x[i:i + 16000], dtype=np.float32))
            while rec.is_ready(s):
                rec.decode_stream(s)
        s.accept_waveform(16000, np.zeros(8000, dtype=np.float32)); s.input_finished()
        while rec.is_ready(s):
            rec.decode_stream(s)
        r = rec.get_result(s)
        return list(getattr(r, "tokens", [])) if not isinstance(r, str) else za.tokenize(r, units)

    Hs = {t: run(a if t == 1.0 else ff(a, "atempo=%.2f" % t)) for t in TEMPOS}
    # تحديد الآيات المقروءة فعلاً من سماع النموذج نفسه (بحث صوتي داخل نطاق حول الموضع التقريبي)
    lo_, hi_ = max(0, ay[0] - 8), min(len(keys) - 1, ay[-1] + 10)
    cm = {}
    def ch(u):
        u = za.nt(u)
        if u not in cm:
            cm[u] = chr(0xE000 + len(cm))
        return cm[u]
    Es, aoff = "", []
    for i in range(lo_, hi_ + 1):
        t = "".join(ch(u) for ph in oq[keys[i]]["aya_phonemes_list"] for u in za.tokenize(ph, units))
        aoff.append((len(Es), len(Es) + len(t))); Es += t
    hb = max(Hs.values(), key=len)
    Hstr = "".join(ch(u) for u in hb)
    ay0 = list(ay)
    if 20 < len(Hstr) < len(Es):
        al2 = fuzz.partial_ratio_alignment(Hstr, Es)
        ay2 = [lo_ + i for i, (s_, e_) in enumerate(aoff) if min(e_, al2.dest_end) - max(s_, al2.dest_start) >= 0.6 * (e_ - s_)]
        if ay2:
            ay = ay2
    exp, bounds, wkey, loose = [], [], [], set()
    for i in ay:
        k = keys[i]
        an = k.split(":")[1]
        for wi, ph in enumerate(oq[k]["aya_phonemes_list"]):
            exp += za.tokenize(ph, units)
            bounds.append(len(exp)); wkey.append(an + ":" + str(wi))
        loose.add(len(exp) - 1)

    miss = set(meta.get("ms") or [])
    POL = {"أصل": ([1.0], 1, None), "أصل+مرن": ([1.0], 1, loose), "ثلاثة": ([1.0, 0.8, 0.6], 2, loose), "خمسة": ([0.9, 0.8, 0.7, 0.6, 0.5], 2, loose),
           "ستة": ([1.0, 0.9, 0.8, 0.7, 0.6, 0.5], 2, loose), "ستة٣": ([1.0, 0.9, 0.8, 0.7, 0.6, 0.5], 3, loose)}
    out = {"id": meta["id"], "sid": meta["sid"], "pc": meta.get("pc"), "sec": round(len(a) / 16000, 1), "nw": len(bounds), "nu": len(exp),
           "rng": keys[ay[0]] + "-" + keys[ay[-1]], "score": round(al.score), "lps": round(len(q.replace(" ", "")) / max(1, len(a) / 16000), 1),
           "heard1": len(Hs[1.0]), "rng0": keys[ay0[0]] + "-" + keys[ay0[-1]], "pol": {}}
    for name, (ts, need, lo) in POL.items():
        w = za.judge_multi(exp, [Hs[t] for t in ts], bounds, need, lo)["w"]
        c = {"ok": {"g": 0, "o": 0, "r": 0, "p": 0}, "ms": {"g": 0, "o": 0, "r": 0, "p": 0}}
        for i, x in enumerate(w):
            c["ms" if wkey[i] in miss else "ok"][x] += 1
        out["pol"][name] = c
    return out


@app.local_entrypoint()
def main():
    import os, json, random, subprocess, urllib.request, urllib.parse
    tok = os.environ["CF_TOKEN"]
    API = "https://api.cloudflare.com/client/v4"

    def get(path, raw=False):
        rq = urllib.request.Request(API + path, headers={"Authorization": "Bearer " + tok})
        b = urllib.request.urlopen(rq, timeout=120).read()
        return b if raw else json.loads(b)

    acc = get("/accounts")["result"][0]["id"]
    B = "/accounts/%s/r2/buckets/itqan-audio/objects" % acc
    ks, cur = [], None
    while True:
        j = get(B + "?prefix=tr/&per_page=1000" + ("&cursor=" + urllib.parse.quote(cur) if cur else ""))
        ks += [o["key"] for o in j["result"] if o["key"].endswith(".json")]
        cur = (j.get("result_info") or {}).get("cursor")
        if not cur or not j["result"]:
            break
    random.seed(11); random.shuffle(ks)
    per, items, seen = {}, [], set()
    N = int(os.environ.get("N", "48"))
    for k in ks:
        if len(items) >= N:
            break
        sid = k.split("/")[1]
        if per.get(sid, 0) >= 6:
            continue
        try:
            J = json.loads(get(B + "/" + urllib.parse.quote(k, safe=""), raw=True))
        except Exception:
            continue
        it = [x for x in J.get("it", []) if 10 <= (x.get("du") or 0) <= 80 and (x.get("pc") or 0) >= 55 and x.get("ht")]
        if not it:
            continue
        x = random.choice(it)
        if (k, x["o"]) in seen:
            continue
        seen.add((k, x["o"]))
        try:
            au = get(B + "/" + urllib.parse.quote(k[:-5] + ".a", safe=""), raw=True)[x["o"]:x["o"] + x["l"]]
            p = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "-", "-f", "s16le", "-ar", "16000", "-ac", "1", "-"], input=au, capture_output=True)
        except Exception:
            continue
        if len(p.stdout) < 16000 * 2 * 8:
            continue
        per[sid] = per.get(sid, 0) + 1
        items.append(({"id": "%s#%d" % (k.split("/")[1] + "/" + k.split("/")[2], x["o"]), "sid": sid, "pc": x.get("pc"), "ms": x.get("ms"), "ht": x.get("ht")}, p.stdout))
    print("عدد المقاطع:", len(items), "طلاب:", len(per))
    res = list(ev.starmap(items))
    T = {}
    for r in res:
        if r.get("skip"):
            print("تخطّي", r["id"], r["skip"]); continue
        o = r["pol"]
        print("%s | قريب %s%% | %ss | %s حرف/ث | %s (%s) | كلمات %d، سُمع %d/%d | " % (r["id"], r["pc"], r["sec"], r["lps"], r["rng0"] + ">" + r["rng"], r["score"], r["nw"], r["heard1"], r["nu"]) +
              " ؛ ".join("%s ص[%d/%d/%d/%d] خ[%d/%d/%d/%d]" % ((n,) + tuple(o[n]["ok"][c] for c in "gorp") + tuple(o[n]["ms"][c] for c in "gorp")) for n in o))
        for n in o:
            t = T.setdefault(n, {"ok": {"g": 0, "o": 0, "r": 0, "p": 0}, "ms": {"g": 0, "o": 0, "r": 0, "p": 0}})
            for a in ("ok", "ms"):
                for c in "gorp":
                    t[a][c] += o[n][a][c]
    print("==== المجموع (ص = كلمات عدّها «قريب» صحيحة، خ = كلمات عدّها ناقصة) بالترتيب أخضر/برتقالي/أحمر/معلّق")
    for n, t in T.items():
        so = max(1, sum(t["ok"].values())); sm = max(1, sum(t["ms"].values()))
        print("%s: ص أخضر %.0f%% برتقالي %.0f%% أحمر %.0f%% معلّق %.0f%% (من %d) | خ أخضر %.0f%% برتقالي %.0f%% أحمر %.0f%% معلّق %.0f%% (من %d)" % (
            n, 100 * t["ok"]["g"] / so, 100 * t["ok"]["o"] / so, 100 * t["ok"]["r"] / so, 100 * t["ok"]["p"] / so, so,
            100 * t["ms"]["g"] / sm, 100 * t["ms"]["o"] / sm, 100 * t["ms"]["r"] / sm, 100 * t["ms"]["p"] / sm, sm))
