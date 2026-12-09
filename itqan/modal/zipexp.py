# 9 Dec: تجارب ضبط على آخر تسجيل محفوظ: إبطاء الصوت قبل النموذج وغيره. تشغيل مؤقت لا يمسّ الخادم.
import modal

R = "Muno459/zipformer_p-quran"


def dl():
    import os
    from huggingface_hub import hf_hub_download as d
    for f in ["quran_phoneme_zipformer.int8.onnx", "tokens.txt"]:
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

    from huggingface_hub import list_repo_files, HfApi
    try:
        out.append("ملفات المستودع: " + ", ".join(list_repo_files(R, token=T)))
        out.append("نماذج المؤلف: " + ", ".join(m.id for m in HfApi().list_models(author="Muno459", token=T)))
    except Exception as e:
        out.append("تعذّر السرد: %s" % e)
    import random
    Hs = {1.0: run(a)}
    for t in (0.9, 0.8, 0.7, 0.6, 0.5):
        Hs[t] = run(ff(a, "atempo=%.2f" % t))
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

    POL = [("الأصل وحده", [1.0], 1), ("0.8 وحده", [0.8], 1), ("0.6 وحده", [0.6], 1),
           ("مجمّع 1+0.8+0.6 (مخالفة باثنين)", [1.0, 0.8, 0.6], 2), ("مجمّع 0.8+0.6 (باثنين)", [0.8, 0.6], 2),
           ("مجمّع خمسة (باثنين)", [0.9, 0.8, 0.7, 0.6, 0.5], 2), ("مجمّع خمسة (بثلاثة)", [0.9, 0.8, 0.7, 0.6, 0.5], 3),
           ("مجمّع ستة (بثلاثة)", [1.0, 0.9, 0.8, 0.7, 0.6, 0.5], 3)]
    for name, ts, need in POL:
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
