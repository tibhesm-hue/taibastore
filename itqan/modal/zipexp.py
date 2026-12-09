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

    V = [("كما هو", a)]
    for t in (0.9, 0.8, 0.7, 0.6, 0.5):
        V.append(("إبطاء مع حفظ الطبقة %.1f" % t, ff(a, "atempo=%.2f" % t)))
    for t in (0.9, 0.8, 0.7):
        V.append(("إبطاء بتخفيض الطبقة %.1f" % t, rs(a, t)))
    V.append(("تنقية 80-7000", ff(a, "highpass=f=80,lowpass=f=7000")))
    V.append(("تسوية الجهارة", ff(a, "dynaudnorm=f=200:g=15")))
    V.append(("تسوية+إبطاء 0.7", ff(a, "dynaudnorm=f=200:g=15,atempo=0.7")))
    V.append(("rubberband 0.7", ff(a, "rubberband=tempo=0.7")))
    for name, x in V:
        if not len(x):
            out.append("== %s: فشل" % name); continue
        h = run(x)
        j = za.judge(exp, h, bounds)
        E = [za.nt(q) for q in exp]; H = [za.nt(q) for q in h]
        end, ops = za.align(E, H)
        ok = sum(1 for o in ops if o and o[0] == "ok")
        w = j["w"]
        out.append("== %s: مطابقة %d/%d وحدة (سُمع %d) | خضراء %d برتقالية %d حمراء %d معلّقة %d" %
                   (name, ok, len(exp), len(h), w.count("g"), w.count("o"), w.count("r"), w.count("p")))
        out.append("   " + "".join(h))
    out.append("المتوقع: " + "".join(exp))
    return "\n".join(out)


@app.local_entrypoint()
def main():
    print(exp.remote())
