# 9 Dec: فحص النماذج البديلة (النسخة المقاومة للضجيج، وTajweedFormer) على آخر تسجيل. قراءة فقط.
import modal

image = (modal.Image.debian_slim(python_version="3.11").apt_install("ffmpeg")
         .pip_install("huggingface_hub", "sherpa-onnx", "numpy<2").add_local_python_source("zipalign"))
app = modal.App("itq-zipexp2", image=image)


@app.function(secrets=[modal.Secret.from_name("itq-hf")], cpu=4.0, memory=4096, timeout=900)
def exp():
    import os, subprocess, numpy as np, sherpa_onnx
    from huggingface_hub import hf_hub_download as d, list_repo_files
    import zipalign as za
    T = os.environ["HF_TOKEN"]
    out = []
    for rr in ("Muno459/zipformer_p-arabic-v2", "Muno459/zipformer_p-arabic", "Quran-Lab/tajweedformer-v4", "Muno459/fastconformer-quran"):
        try:
            fs = list_repo_files(rr, token=T)
            out.append("## %s ملفات: %s" % (rr, ", ".join(fs)))
        except Exception as e:
            out.append("## %s: تعذّر السرد %s" % (rr, str(e)[:150]))
        try:
            t = open(d(rr, "README.md", token=T), encoding="utf-8").read()
            i = t.find("\n# ")
            out.append(t[max(0, i):i + 3500])
        except Exception as e:
            out.append("   README: %s" % str(e)[:150])
    v = modal.Dict.from_name("itq-zipdump").get("last")
    a = np.frombuffer(v["pcm"], dtype=np.int16).astype(np.float32) / 32768.0
    exp_, bounds = v["exp"], v["bounds"]

    def ff(x, flt):
        p = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", "16000", "-ac", "1", "-i", "-", "-af", flt,
                            "-f", "f32le", "-ar", "16000", "-ac", "1", "-"], input=x.astype(np.float32).tobytes(), capture_output=True)
        return np.frombuffer(p.stdout, dtype=np.float32)

    for rr in ("Muno459/zipformer_p-quran", "Muno459/zipformer_p-arabic-v2", "Muno459/zipformer_p-arabic"):
        try:
            fs = list_repo_files(rr, token=T)
            on = [f for f in fs if f.endswith(".onnx")]
            tk = [f for f in fs if f.endswith("tokens.txt")]
            for o in on:
                try:
                    tf = d(rr, tk[0], token=T)
                    rec = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(tokens=tf, model=d(rr, o, token=T), num_threads=4, sample_rate=16000,
                                                                         feature_dim=80, decoding_method="greedy_search", provider="cpu")
                    units = za.load_units(tf)
                    Hs = {}
                    for t in (1.0, 0.8, 0.6):
                        x = a if t == 1.0 else ff(a, "atempo=%.2f" % t)
                        s = rec.create_stream()
                        s.accept_waveform(16000, x); s.accept_waveform(16000, np.zeros(8000, dtype=np.float32)); s.input_finished()
                        while rec.is_ready(s):
                            rec.decode_stream(s)
                        r = rec.get_result(s)
                        Hs[t] = list(getattr(r, "tokens", [])) if not isinstance(r, str) else za.tokenize(r, units)
                    w1 = za.judge(exp_, Hs[1.0], bounds)["w"]; w3 = za.judge_multi(exp_, list(Hs.values()), bounds, 2)["w"]
                    out.append("== %s / %s: وحده خضراء %d برتقالية %d حمراء %d | مجمّع ثلاثة خضراء %d برتقالية %d حمراء %d" % (
                        rr, o, w1.count("g"), w1.count("o"), w1.count("r"), w3.count("g"), w3.count("o"), w3.count("r")))
                    out.append("   " + "".join(Hs[1.0])[:400])
                except Exception as e:
                    out.append("== %s / %s: فشل %s" % (rr, o, str(e)[:200]))
        except Exception as e:
            out.append("== %s: %s" % (rr, str(e)[:200]))
    return "\n".join(out)


@app.local_entrypoint()
def main():
    print(exp.remote())
