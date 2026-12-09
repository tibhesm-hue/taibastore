# 9 Dec: تجربة «التحقّق من النص المعروف» (محاذاة مقيّدة على احتمالات النموذج) مقابل الطريقة الحالية (إملاء ثم مقارنة)،
# على فاتحة المالك المحفوظة وعلى عينة تسجيلات الطلاب. قراءة فقط.
import modal

R = "Muno459/zipformer_p-quran"


def dl():
    import os
    from huggingface_hub import hf_hub_download as d
    for f in ["quran_phoneme_zipformer.int8.onnx", "ordered_quran_phonemes.json", "tokens.txt"]:
        d(R, f, token=os.environ["HF_TOKEN"])


image = (modal.Image.debian_slim(python_version="3.11").apt_install("ffmpeg")
         .pip_install("huggingface_hub", "sherpa-onnx", "numpy<2", "rapidfuzz", "onnxruntime", "kaldi-native-fbank")
         .run_function(dl, secrets=[modal.Secret.from_name("itq-hf")])
         .add_local_python_source("zipalign", "zipver"))
app = modal.App("itq-zipgop", image=image)
G = {}
TEMPOS = (1.0, 0.8, 0.6)
GRID = [(pd, 2.0, m) for pd in (2.0, 3.0, 4.0) for m in (1.0, 2.0, 3.0)]


def setup():
    if G:
        return
    import os, json, sherpa_onnx
    from huggingface_hub import hf_hub_download as d
    import zipalign as za, zipver as zv
    T = os.environ["HF_TOKEN"]
    tf = d(R, "tokens.txt", token=T)
    onnx = d(R, "quran_phoneme_zipformer.int8.onnx", token=T)
    G["rec"] = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(tokens=tf, model=onnx, num_threads=4, sample_rate=16000, feature_dim=80,
                                                              decoding_method="greedy_search", provider="cpu")
    G["post"] = zv.Post(onnx, 4)
    G["toks"], G["blank"] = zv.load_tokens(tf)
    G["units"] = za.load_units(tf)
    oq = json.load(open(d(R, "ordered_quran_phonemes.json", token=T), encoding="utf-8"))
    keys = list(oq.keys())
    full, offs = "", []
    for k in keys:
        t = za.norm(oq[k]["aya_text"])
        offs.append((len(full), len(full) + len(t)))
        full += t + " "
    G.update(oq=oq, keys=keys, full=full, offs=offs)


def ff(x, flt):
    import subprocess, numpy as np
    p = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", "16000", "-ac", "1", "-i", "-", "-af", flt,
                        "-f", "f32le", "-ar", "16000", "-ac", "1", "-"], input=x.astype(np.float32).tobytes(), capture_output=True)
    return np.frombuffer(p.stdout, dtype=np.float32)


def greedy(x):
    import numpy as np, zipalign as za
    rec = G["rec"]
    s = rec.create_stream()
    s.accept_waveform(16000, x); s.accept_waveform(16000, np.zeros(8000, dtype=np.float32)); s.input_finished()
    while rec.is_ready(s):
        rec.decode_stream(s)
    r = rec.get_result(s)
    return list(getattr(r, "tokens", [])) if not isinstance(r, str) else za.tokenize(r, G["units"])


def build(ay):
    import zipalign as za
    exp, bounds, wkey, loose, own = [], [], [], set(), []
    for i in ay:
        k = G["keys"][i]
        an = k.split(":")[1]
        for wi, ph in enumerate(G["oq"][k]["aya_phonemes_list"]):
            exp += za.tokenize(ph, G["units"])
            bounds.append(len(exp)); wkey.append(an + ":" + str(wi)); own.append(i)
        loose.add(len(exp) - 1)
    return exp, bounds, wkey, loose, own


@app.function(secrets=[modal.Secret.from_name("itq-hf")], cpu=4.0, memory=4096, timeout=1500)
def owner():
    import time, random, numpy as np
    import zipalign as za, zipver as zv
    setup()
    v = modal.Dict.from_name("itq-zipdump").get("owner_fatiha")
    a = np.frombuffer(v["pcm"], dtype=np.int16).astype(np.float32) / 32768.0
    ay = [G["keys"].index("1:%d" % i) for i in range(1, 8)]
    exp, bounds, wkey, loose, _ = build(ay)
    toks, blank, post = G["toks"], G["blank"], G["post"]
    out = ["meta T=%s shift=%s | مدخلات %d مخرجات %s.. | مفردات %d blank=%d" % (post.T, post.shift, len(post.ins), post.outs[:2], len(toks), blank)]
    Ls, Hs = {}, {}
    for t in TEMPOS:
        x = a if t == 1.0 else ff(a, "atempo=%.2f" % t)
        t0 = time.time(); Ls[t] = post.logprobs(x); dt = time.time() - t0
        g = Ls[t].argmax(axis=1); gd = [toks[c] for i, c in enumerate(g) if c != blank and (i == 0 or g[i - 1] != c)]
        Hs[t] = greedy(x)
        out.append("سرعة %.1f: إطارات %d في %.1fث | إملاء مباشر %d وحدة، إملاء المشغّل %d، متطابقان: %s" % (t, len(Ls[t]), dt, len(gd), len(Hs[t]), gd == Hs[t]))
    HAR = "َُِ"
    SW = {"س": "ص", "ص": "س", "ت": "ط", "ط": "ت", "ذ": "ز", "ز": "ذ", "ه": "ح", "ح": "ه", "ق": "ك", "ك": "ق", "د": "ض", "ض": "د", "ث": "س", "ظ": "ذ", "ع": "ء", "ء": "ع"}
    random.seed(7)
    inj = []
    for k in random.sample(range(len(exp)), min(70, len(exp))):
        u = exp[k]
        if k in loose:
            continue
        if u[-1] in HAR:
            inj.append((k, u[:-1] + random.choice([h for h in HAR if h != u[-1]]), "حركة"))
        if u[0] in SW:
            d2 = 2 if len(u) > 1 and u[1] == u[0] else 1
            inj.append((k, SW[u[0]] * d2 + u[d2:], "حرف"))

    def wof(k):
        for wi, b in enumerate(bounds):
            if k < b:
                return wi
        return len(bounds) - 1

    def test(name, fn):
        w = fn(exp)["w"]
        det = {"حركة": [0, 0], "حرف": [0, 0]}
        for k, nu, kind in inj:
            if w[wof(k)] != "g":
                continue
            e2 = list(exp); e2[k] = nu
            det[kind][1] += 1
            if fn(e2)["w"][wof(k)] != "g":
                det[kind][0] += 1
        out.append("%s: أخضر %d برتقالي %d أحمر %d معلّق %d | كشف الحركة %d/%d، كشف الحرف %d/%d" % (
            name, w.count("g"), w.count("o"), w.count("r"), w.count("p"), det["حركة"][0], det["حركة"][1], det["حرف"][0], det["حرف"][1]))
        return w

    test("الطريقة الحالية، سماعة واحدة", lambda e: za.judge_multi(e, [Hs[1.0]], bounds, 1, loose))
    test("الطريقة الحالية، ثلاث سماعات", lambda e: za.judge_multi(e, [Hs[t] for t in TEMPOS], bounds, 2, loose))
    for pd, pi, m in GRID:
        test("تحقّق ترك=%.0f فرق=%.0f، سماعة واحدة" % (pd, m), lambda e: zv.vjudge([Ls[1.0]], e, bounds, toks, blank, loose, pd, pi, m, 1))
        w = test("تحقّق ترك=%.0f فرق=%.0f، ثلاث سماعات" % (pd, m), lambda e: zv.vjudge([Ls[t] for t in TEMPOS], e, bounds, toks, blank, loose, pd, pi, m, 2))
    j = zv.vjudge([Ls[t] for t in TEMPOS], exp, bounds, toks, blank, loose, 3.0, 2.0, 2.0, 2)
    out.append("تفصيل (3،2): " + " ".join("%s[%s]" % (v["words"][i] if i < len(v["words"]) else i, c) for i, c in enumerate(j["w"]) if c != "g") + " " + str(j["errs"][:10]))
    return "\n".join(out)


@app.function(secrets=[modal.Secret.from_name("itq-hf")], cpu=4.0, memory=6144, timeout=1500, max_containers=8)
def stud(meta, pcm):
    import numpy as np
    from rapidfuzz import fuzz
    import zipalign as za, zipver as zv
    setup()
    keys, toks, blank, post = G["keys"], G["toks"], G["blank"], G["post"]
    a = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
    q = za.norm(meta.get("ht") or "")
    for pre in ("بسم الله الرحمن الرحيم", "بالسم الله الرحمن الرحيم"):
        if q.startswith(pre) and len(q) > 60:
            q = q[len(pre):].strip()
    if len(q) < 25:
        return {"id": meta["id"], "skip": "نص قصير"}
    al = fuzz.partial_ratio_alignment(q, G["full"])
    if al is None or al.score < 55:
        return {"id": meta["id"], "skip": "لم يُعرف الموضع"}
    ay0 = [i for i, (s, e) in enumerate(G["offs"]) if min(e, al.dest_end) - max(s, al.dest_start) >= 0.5 * (e - s)]
    if not ay0:
        return {"id": meta["id"], "skip": "لا آيات"}
    ay = list(range(max(0, ay0[0] - 2), min(len(keys) - 1, ay0[-1] + 2) + 1))
    exp, bounds, wkey, loose, own = build(ay)
    inr = [o in set(ay0) for o in own]
    Ls, Hs = {}, {}
    for t in TEMPOS:
        x = a if t == 1.0 else ff(a, "atempo=%.2f" % t)
        Ls[t] = post.logprobs(x); Hs[t] = greedy(x)
    acc = zv.build_acc(exp, toks, blank, loose)
    miss = set(meta.get("ms") or [])

    def tally(w):
        c = {"ok": {"g": 0, "o": 0, "r": 0, "p": 0}, "ms": {"g": 0, "o": 0, "r": 0, "p": 0}}
        for i, x in enumerate(w):
            if inr[i]:
                c["ms" if wkey[i] in miss else "ok"][x] += 1
        return c

    e0, b0, wk0, lo0, _ = build(ay0)
    w0 = za.judge_multi(e0, [Hs[t] for t in TEMPOS], b0, 2, lo0)["w"]
    c0 = {"ok": {"g": 0, "o": 0, "r": 0, "p": 0}, "ms": {"g": 0, "o": 0, "r": 0, "p": 0}}
    for i, x in enumerate(w0):
        c0["ms" if wk0[i] in miss else "ok"][x] += 1
    out = {"id": meta["id"], "sid": meta["sid"], "pc": meta.get("pc"), "sec": round(len(a) / 16000, 1), "rng": keys[ay0[0]] + "-" + keys[ay0[-1]],
           "pol": {"حالية×3": c0}}
    for pd, pi, m in GRID:
        out["pol"]["تحقّق %d/%d ×1" % (pd, m)] = tally(zv.vjudge([Ls[1.0]], exp, bounds, toks, blank, loose, pd, pi, m, 1, True, acc)["w"])
        out["pol"]["تحقّق %d/%d ×3" % (pd, m)] = tally(zv.vjudge([Ls[t] for t in TEMPOS], exp, bounds, toks, blank, loose, pd, pi, m, 2, True, acc)["w"])
    return out


@app.local_entrypoint()
def main(part: str = "owner"):
    import os
    if part in ("owner", "both"):
        print(owner.remote())
    if part in ("stud", "both"):
        import studfetch
        items, per = studfetch.fetch(int(os.environ.get("N", "48")))
        print("عدد المقاطع:", len(items), "طلاب:", len(per))
        T = {}
        for r in stud.starmap(items):
            if r.get("skip"):
                print("تخطّي", r["id"], r["skip"]); continue
            o = r["pol"]
            a, b = o["حالية×3"], o["تحقّق 3/2 ×3"]
            print("%s | قريب %s%% | %ss | %s | حالية ص%s | تحقّق ص%s خ%s" % (r["id"], r["pc"], r["sec"], r["rng"], [a["ok"][c] for c in "gorp"], [b["ok"][c] for c in "gorp"], [b["ms"][c] for c in "gorp"]))
            for n in o:
                t = T.setdefault(n, {"ok": {"g": 0, "o": 0, "r": 0, "p": 0}, "ms": {"g": 0, "o": 0, "r": 0, "p": 0}})
                for x in ("ok", "ms"):
                    for c in "gorp":
                        t[x][c] += o[n][x][c]
        print("==== المجموع: ص = كلمات عدّها «قريب» صحيحة، خ = عدّها ناقصة؛ الترتيب أخضر/برتقالي/أحمر/معلّق")
        for n, t in T.items():
            so = max(1, sum(t["ok"].values())); sm = max(1, sum(t["ms"].values()))
            print("%s: ص %d%%/%d%%/%d%%/%d%% (من %d) | خ %d%%/%d%%/%d%%/%d%% (من %d)" % ((n,) + tuple(round(100 * t["ok"][c] / so) for c in "gorp") + (so,) + tuple(round(100 * t["ms"][c] / sm) for c in "gorp") + (sm,)))
