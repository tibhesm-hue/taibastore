# 9 Dec: تجربة «التحقّق من النص المعروف» (محاذاة مقيّدة على احتمالات النموذج) مقابل الطريقة الحالية (إملاء ثم مقارنة)،
# على فاتحة المالك المحفوظة وعلى عينة تسجيلات الطلاب. قراءة فقط.
import modal

import os as _os

# 9 Dec: النموذج قابل للتبديل من متغيّرات التشغيل، حتى تُعاد التجربة نفسها على نموذج أحدث فور فتح الوصول إليه
R = _os.environ.get("ZREPO") or "Muno459/zipformer_p-quran"
ONNX = _os.environ.get("ZONNX") or "quran_phoneme_zipformer.int8.onnx"


def dl():
    import os
    from huggingface_hub import hf_hub_download as d
    for f in [os.environ["ZONNX"], "ordered_quran_phonemes.json", "tokens.txt"]:
        d(os.environ["ZREPO"], f, token=os.environ["HF_TOKEN"])


image = (modal.Image.debian_slim(python_version="3.11").apt_install("ffmpeg")
         .pip_install("huggingface_hub", "sherpa-onnx", "numpy<2", "rapidfuzz", "onnxruntime", "kaldi-native-fbank")
         .env({"ZREPO": R, "ZONNX": ONNX})
         .run_function(dl, secrets=[modal.Secret.from_name("itq-hf")])
         .add_local_python_source("zipalign", "zipver"))
app = modal.App("itq-zipgop", image=image)
G = {}
TEMPOS = (1.0, 0.8, 0.6)
GRID = [(1.0, 4.0, 3.0, 0), (1.5, 4.5, 3.0, 1), (2.0, 6.0, 3.0, 1)]


def setup():
    if G:
        return
    import os, json, sherpa_onnx
    from huggingface_hub import hf_hub_download as d
    import zipalign as za, zipver as zv
    T = os.environ["HF_TOKEN"]
    RR = os.environ["ZREPO"]
    tf = d(RR, "tokens.txt", token=T)
    onnx = d(RR, os.environ["ZONNX"], token=T)
    G["rec"] = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(tokens=tf, model=onnx, num_threads=4, sample_rate=16000, feature_dim=80,
                                                              decoding_method="greedy_search", provider="cpu")
    G["post"] = zv.Post(onnx, 4)
    G["toks"], G["blank"] = zv.load_tokens(tf)
    G["units"] = za.load_units(tf)
    oq = json.load(open(d(RR, "ordered_quran_phonemes.json", token=T), encoding="utf-8"))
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
    import os, time, random, numpy as np
    import zipalign as za, zipver as zv
    setup()
    v = modal.Dict.from_name("itq-zipdump").get("owner_fatiha")
    a = np.frombuffer(v["pcm"], dtype=np.int16).astype(np.float32) / 32768.0
    ay = [G["keys"].index("1:%d" % i) for i in range(1, 8)]
    exp, bounds, wkey, loose, _ = build(ay)
    toks, blank, post = G["toks"], G["blank"], G["post"]
    out = ["النموذج: %s / %s" % (os.environ.get("ZREPO"), os.environ.get("ZONNX")), "meta T=%s shift=%s | مدخلات %d مخرجات %s.. | مفردات %d blank=%d" % (post.T, post.shift, len(post.ins), post.outs[:2], len(toks), blank)]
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
    for pd, pi, m, sb in GRID:
        test("تحقّق ترك=%.1f زائد=%.1f فرق=%.0f أخت=%d، سماعة واحدة" % (pd, pi, m, sb), lambda e: zv.vjudge([Ls[1.0]], e, bounds, toks, blank, loose, pd, pi, m, 1, False, None, bool(sb)))
        test("تحقّق ترك=%.1f زائد=%.1f فرق=%.0f أخت=%d، ثلاث سماعات" % (pd, pi, m, sb), lambda e: zv.vjudge([Ls[t] for t in TEMPOS], e, bounds, toks, blank, loose, pd, pi, m, 2, False, None, bool(sb)))
    ayw = [G["keys"].index("2:%d" % i) for i in range(2, 6)]
    ew, bw, _, lw, _ = build(ayw)
    for nm_, fn in (("حالية×3", lambda: za.judge_multi(ew, [Hs[t] for t in TEMPOS], bw, 2, lw)),
                    ("تحقّق 1.5/4.5 أخت ×1", lambda: zv.vjudge([Ls[1.0]], ew, bw, toks, blank, lw, 1.5, 4.5, 3.0, 1, False, None, True)),
                    ("تحقّق 1.5/4.5 أخت ×3", lambda: zv.vjudge([Ls[t] for t in TEMPOS], ew, bw, toks, blank, lw, 1.5, 4.5, 3.0, 2, False, None, True)),
                    ("تحقّق 1.0/4.0 ×3", lambda: zv.vjudge([Ls[t] for t in TEMPOS], ew, bw, toks, blank, lw, 1.0, 4.0, 3.0, 2, False, None, False))):
        ww = fn()["w"]
        out.append("ضابط المالك (الفاتحة مقابل البقرة 2-5) %s: أخضر %d برتقالي %d أحمر %d معلّق %d من %d" % (nm_, ww.count("g"), ww.count("o"), ww.count("r"), ww.count("p"), len(ww)))
    L1 = Ls[1.0]; nb = np.delete(L1, blank, axis=1).max(axis=1); sp = nb > np.log(0.2)
    out.append("ثقة النموذج على صوت المالك: متوسط أعلى احتمال في إطارات الكلام %.2f، نسبة إطارات الكلام %.2f" % (float(np.exp(nb[sp]).mean()), float(sp.mean())))
    j = zv.vjudge([Ls[t] for t in TEMPOS], exp, bounds, toks, blank, loose, 1.5, 4.5, 3.0, 2, False, None, True)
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
    for pd, pi, m, sb in GRID:
        nm = "تحقّق %.1f/%.1f/%d/%d" % (pd, pi, m, sb)
        out["pol"][nm + " ×1"] = tally(zv.vjudge([Ls[1.0]], exp, bounds, toks, blank, loose, pd, pi, m, 1, True, acc, bool(sb))["w"])
        out["pol"][nm + " ×3"] = tally(zv.vjudge([Ls[t] for t in TEMPOS], exp, bounds, toks, blank, loose, pd, pi, m, 2, True, acc, bool(sb))["w"])
    for pd, pi, m, sb in GRID:
        nm = "تحقّق %.1f/%.1f/%d/%d" % (pd, pi, m, sb)
        out["pol"][nm + " ×3 صارم"] = tally(zv.vjudge([Ls[t] for t in TEMPOS], exp, bounds, toks, blank, loose, pd, pi, m, 2, True, acc, bool(sb), 0.25)["w"])
    # ضابط: نفس الصوت مقابل نص خاطئ (آيات أخرى بعيدة) — كل أخضر هنا قبول زائف
    sh = 25 if ay0[-1] + 27 < len(keys) else -25 - len(ay0)
    ayc = [i + sh for i in ay0]
    ec, bc, wkc, loc, _ = build(ayc)
    def tl(w):
        c = {"g": 0, "o": 0, "r": 0, "p": 0}
        for x in w:
            c[x] += 1
        return c
    out["ctl"] = {"حالية×3": tl(za.judge_multi(ec, [Hs[t] for t in TEMPOS], bc, 2, loc)["w"])}
    ayr = list(range(max(0, ayc[0] - 2), min(len(keys) - 1, ayc[-1] + 2) + 1))
    er, br, wkr, lor, ownr = build(ayr)
    inc = [o in set(ayc) for o in ownr]
    accr = zv.build_acc(er, toks, blank, lor)
    for pd, pi, m, sb in GRID:
        nm = "تحقّق %.1f/%.1f/%d/%d" % (pd, pi, m, sb)
        for tag, hs, nd, md in ((" ×1", [Ls[1.0]], 1, 0.5), (" ×3", [Ls[t] for t in TEMPOS], 2, 0.5), (" ×3 صارم", [Ls[t] for t in TEMPOS], 2, 0.25)):
            w = zv.vjudge(hs, er, br, toks, blank, lor, pd, pi, m, nd, True, accr, bool(sb), md)["w"]
            out["ctl"][nm + tag] = tl([x for i, x in enumerate(w) if inc[i]])
    out["dbg"] = ["".join(e0)[:110], "".join(Hs[1.0])[:110], (meta.get("ht") or "")[:70]]
    # تركيب أخطاء الوحدات (الإملاء الحر، سماعة واحدة) داخل النطاق: مطابِق/مخالِف/غير مسموع/زائد
    E1 = [za.nt(x) for x in e0]; H1 = [za.nt(x) for x in Hs[1.0]]
    end, ops = za.align(E1, H1, lo0) if H1 else (0, [])
    ok = sum(1 for o in ops[:end] if o and o[0] == "ok"); sb_ = sum(1 for o in ops[:end] if o and o[0] == "sub"); dl = sum(1 for o in ops[:end] if o and o[0] == "del")
    out["unit"] = [ok, sb_, dl, max(0, len(H1) - ok - sb_), end, len(E1)]
    # ثقة النموذج: متوسط أعلى احتمال غير الصمت في الإطارات التي فيها كلام
    L1 = Ls[1.0]
    if L1.shape[0]:
        nb = np.delete(L1, blank, axis=1).max(axis=1)
        sp = nb > np.log(0.2)
        out["conf"] = [float(np.exp(nb[sp]).mean()) if sp.any() else 0.0, float(sp.mean())]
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
        T = {}; UT = [0] * 6; CF = []; CT = {}; DB = []
        for r in stud.starmap(items):
            if r.get("skip"):
                print("تخطّي", r["id"], r["skip"]); continue
            o = r["pol"]
            a, b = o["حالية×3"], o["تحقّق 1.5/4.5/3/1 ×3"]
            U = r.get("unit") or [0] * 6
            for i_, x_ in enumerate(U):
                UT[i_] += x_
            CF.append(r.get("conf") or [0, 0])
            print("%s | قريب %s%% | %ss | %s | حالية ص%s | تحقّق ص%s خ%s" % (r["id"], r["pc"], r["sec"], r["rng"], [a["ok"][c] for c in "gorp"], [b["ok"][c] for c in "gorp"], [b["ms"][c] for c in "gorp"]))
            for n, c in (r.get("ctl") or {}).items():
                t = CT.setdefault(n, {"g": 0, "o": 0, "r": 0, "p": 0})
                for x in "gorp":
                    t[x] += c[x]
            if len(DB) < 4 and r.get("dbg"):
                DB.append((r["id"], r["pc"], r["dbg"]))
            for n in o:
                t = T.setdefault(n, {"ok": {"g": 0, "o": 0, "r": 0, "p": 0}, "ms": {"g": 0, "o": 0, "r": 0, "p": 0}})
                for x in ("ok", "ms"):
                    for c in "gorp":
                        t[x][c] += o[n][x][c]
        for i_, pc_, d_ in DB:
            print("مثال %s (قريب %s%%)\n  المتوقع: %s\n  المسموع: %s\n  نص الخادم الكبير: %s" % (i_, pc_, d_[0], d_[1], d_[2]))
        print("==== الضابط (نص خاطئ عمداً): أخضر/برتقالي/أحمر/معلّق — الأخضر هنا قبول زائف")
        for n, t in CT.items():
            sc = max(1, sum(t.values()))
            print("ضابط %s: %d%%/%d%%/%d%%/%d%% (من %d)" % ((n,) + tuple(round(100 * t[c] / sc) for c in "gorp") + (sc,)))
        tot = max(1, UT[4])
        print("تركيب الوحدات (إملاء حر، سماعة واحدة): مطابِق %d%% مخالِف %d%% غير مسموع %d%% | زائد %d%% | وصل %d%% من النص" % (100 * UT[0] / tot, 100 * UT[1] / tot, 100 * UT[2] / tot, 100 * UT[3] / tot, 100 * UT[4] / max(1, UT[5])))
        if CF:
            print("ثقة النموذج على الطلاب: متوسط أعلى احتمال في إطارات الكلام %.2f، نسبة إطارات الكلام %.2f" % (sum(c[0] for c in CF) / len(CF), sum(c[1] for c in CF) / len(CF)))
        print("==== المجموع: ص = كلمات عدّها «قريب» صحيحة، خ = عدّها ناقصة؛ الترتيب أخضر/برتقالي/أحمر/معلّق")
        for n, t in T.items():
            so = max(1, sum(t["ok"].values())); sm = max(1, sum(t["ms"].values()))
            print("%s: ص %d%%/%d%%/%d%%/%d%% (من %d) | خ %d%%/%d%%/%d%%/%d%% (من %d)" % ((n,) + tuple(round(100 * t["ok"][c] / so) for c in "gorp") + (so,) + tuple(round(100 * t["ms"][c] / sm) for c in "gorp") + (sm,)))
