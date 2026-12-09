# 9 Dec: تجارب ضبط على آخر تسجيل محفوظ: إبطاء الصوت قبل النموذج وغيره. تشغيل مؤقت لا يمسّ الخادم.
import modal

R = "Muno459/zipformer_p-quran"


def dl():
    import os
    from huggingface_hub import hf_hub_download as d
    for f in ["quran_phoneme_zipformer.int8.onnx", "quran_phoneme_zipformer.onnx", "ordered_quran_phonemes.json", "tokens.txt"]:
        d(R, f, token=os.environ["HF_TOKEN"])


image = (modal.Image.debian_slim(python_version="3.11").apt_install("ffmpeg")
         .pip_install("huggingface_hub", "sherpa-onnx", "numpy<2")
         .run_function(dl, secrets=[modal.Secret.from_name("itq-hf")])
         .add_local_python_source("zipalign"))
app = modal.App("itq-zipexp", image=image)


@app.function(secrets=[modal.Secret.from_name("itq-hf")], cpu=4.0, memory=4096, timeout=900)
def exp():
    import os, subprocess, numpy as np, sherpa_onnx
    from huggingface_hub import hf_hub_download as d
    import zipalign as za
    v = modal.Dict.from_name("itq-zipdump").get("last")
    T = os.environ["HF_TOKEN"]
    onnx = d(R, "quran_phoneme_zipformer.int8.onnx", token=T)
    tf = d(R, "tokens.txt", token=T)
    rec = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(tokens=tf, model=onnx, num_threads=4, sample_rate=16000,
                                                         feature_dim=80, decoding_method="greedy_search", provider="cpu")
    units = za.load_units(tf)
    a = np.frombuffer(v["pcm"], dtype=np.int16).astype(np.float32) / 32768.0
    exp, bounds, words = v["exp"], v["bounds"], v["words"]
    out = ["ثوانٍ %.1f، وحدات متوقعة %d، كلمات %d" % (len(a) / 16000, len(exp), len(words))]

    def ff(x, flt):
        p = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", "16000", "-ac", "1", "-i", "-", "-af", flt,
                            "-f", "f32le", "-ar", "16000", "-ac", "1", "-"], input=x.astype(np.float32).tobytes(), capture_output=True)
        return np.frombuffer(p.stdout, dtype=np.float32)

    def run(x):
        s = rec.create_stream()
        for i in range(0, len(x), 8000):
            s.accept_waveform(16000, np.ascontiguousarray(x[i:i + 8000], dtype=np.float32))
            while rec.is_ready(s):
                rec.decode_stream(s)
        s.accept_waveform(16000, np.zeros(8000, dtype=np.float32)); s.input_finished()
        while rec.is_ready(s):
            rec.decode_stream(s)
        r = rec.get_result(s)
        return list(getattr(r, "tokens", [])) if not isinstance(r, str) else za.tokenize(r, units)

    def rs(x, f):
        n = int(len(x) / f)
        return np.interp(np.arange(n) * f, np.arange(len(x)), x).astype(np.float32)

    import json, time
    from huggingface_hub import hf_hub_download as hd
    try:
        oq = json.load(open(d(R, "ordered_quran_phonemes.json", token=T), encoding="utf-8"))
        out.append("ordered: %s %d | %s" % (type(oq).__name__, len(oq), json.dumps(oq[:2] if isinstance(oq, list) else list(oq.items())[:2], ensure_ascii=False)[:500]))
    except Exception as e:
        out.append("ordered: %s" % e)
    for rr in ("Muno459/fastconformer-quran-streaming", "Muno459/zipformer_p-arabic-v2"):
        try:
            out.append("## %s\n%s" % (rr, open(hd(rr, "README.md", token=T), encoding="utf-8").read()[:1800]))
        except Exception as e:
            out.append("## %s: %s" % (rr, e))
    rec8 = rec
    rec32 = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(tokens=tf, model=d(R, "quran_phoneme_zipformer.onnx", token=T), num_threads=4,
                                                           sample_rate=16000, feature_dim=80, decoding_method="greedy_search", provider="cpu")

    def chunked(x, t):
        o, ctx, step = [], 3200, 8000
        for i in range(0, len(x), step):
            c0 = max(0, i - ctx)
            y = ff(x[c0:i + step], "atempo=%.2f" % t)
            o.append(y[int((i - c0) / t):])
        return np.concatenate(o)
    import random
    ALLH = {}
    for mn, rc in (("int8", rec8), ("fp32", rec32)):
        rec = rc
        ALLH[mn] = {}
        for t in (1.0, 0.9, 0.8, 0.7, 0.6, 0.5, "c0.8", "c0.7"):
            x = a if t == 1.0 else (chunked(a, float(t[1:])) if isinstance(t, str) else ff(a, "atempo=%.2f" % t))
            t0 = time.time(); ALLH[mn][t] = run(x)
            out.append("%s %s: %.1f ثانية معالجة، %d وحدة" % (mn, t, time.time() - t0, len(ALLH[mn][t])))
    HAR = "\u064e\u064f\u0650"
    SW = {"س": "ص", "ص": "س", "ت": "ط", "ط": "ت", "ذ": "ز", "ز": "ذ", "ه": "ح", "ح": "ه", "ق": "ك", "ك": "ق", "د": "ض", "ض": "د", "ث": "س", "ظ": "ذ", "ع": "ء", "ء": "ع"}
    random.seed(7)
    inj = []
    for k in random.sample(range(len(exp)), min(60, len(exp))):
        u = exp[k]
        if u[-1] in HAR:
            inj.append((k, u[:-1] + random.choice([h for h in HAR if h != u[-1]]), "حركة"))
        if u[0] in SW:
            inj.append((k, SW[u[0]] * (2 if len(u) > 1 and u[1] == u[0] else 1) + u[(2 if len(u) > 1 and u[1] == u[0] else 1):], "حرف"))

    def wof(k):
        for wi, b in enumerate(bounds):
            if k < b:
                return wi
        return len(bounds) - 1

    POL = [("الأصل وحده", [1.0], 1), ("0.8 وحده", [0.8], 1), ("0.8 مقطّع وحده", ["c0.8"], 1), ("1+0.8", [1.0, 0.8], 2), ("1+0.8 مقطّع", [1.0, "c0.8"], 2),
           ("1+0.8+0.6", [1.0, 0.8, 0.6], 2), ("1+0.8مقطّع+0.6", [1.0, "c0.8", 0.6], 2), ("1+c0.8+c0.7", [1.0, "c0.8", "c0.7"], 2), ("خمسة (باثنين)", [0.9, 0.8, 0.7, 0.6, 0.5], 2)]
    for mn in ALLH:
      Hs = ALLH[mn]
      out.append("######## " + mn)
      for name, ts, need in POL:
        if True:
          hs = [Hs[t] for t in ts]
          j = za.judge_multi(exp, hs, bounds, need)
          w = j["w"]
          det = {"حركة": [0, 0], "حرف": [0, 0]}
          for k, nu, kind in inj:
              e2 = list(exp); e2[k] = nu
              w2 = za.judge_multi(e2, hs, bounds, need)["w"]
              det[kind][1] += 1
              if w2[wof(k)] != "g" and w[wof(k)] == "g":
                  det[kind][0] += 1
              elif w[wof(k)] != "g":
                  det[kind][1] -= 1
          out.append("== %s: خضراء %d برتقالية %d حمراء %d | كشف خطأ الحركة %d/%d، كشف خطأ الحرف %d/%d" %
                     (name, w.count("g"), w.count("o"), w.count("r"), det["حركة"][0], det["حركة"][1], det["حرف"][0], det["حرف"][1]))
          out.append("   " + " ".join("%s:%s>%s" % (words[e["w"]], e["exp"], e["got"]) for e in j["errs"][:14]))
    out.append("المتوقع: " + "".join(exp))
    return "\n".join(out)


@app.local_entrypoint()
def main():
    print(exp.remote())
