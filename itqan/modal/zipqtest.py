# 9 Dec: تجربة تشغيل نموذج Zipformer القرآني (بث حي، ONNX int8) على معالج Modal: صحة الإخراج وسرعته. لا يمسّ الخادم الحالي.
import modal

image = (modal.Image.debian_slim(python_version="3.11").apt_install("ffmpeg")
         .pip_install("huggingface_hub", "sherpa-onnx", "numpy<2", "soundfile", "rapidfuzz"))
app = modal.App("itq-zipqtest", image=image)
R = "Muno459/zipformer_p-quran"
AY = ["067001", "067002", "112001", "112002"]


@app.function(secrets=[modal.Secret.from_name("itq-hf")], timeout=900, cpu=2.0, memory=4096)
def test():
    import os, json, time, subprocess, urllib.request
    import numpy as np, soundfile as sf, sherpa_onnx
    from huggingface_hub import hf_hub_download as d
    from rapidfuzz import process, fuzz
    T = os.environ["HF_TOKEN"]
    onnx = d(R, "quran_phoneme_zipformer.int8.onnx", token=T)
    toks = d(R, "tokens.txt", token=T)
    t2p = json.load(open(d(R, "quran_text2phoneme.json", token=T), encoding="utf-8"))
    p2t = {v: k for k, v in t2p.items()}
    print("sherpa", getattr(sherpa_onnx, "__version__", "?"))
    t0 = time.time()
    rec = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(
        tokens=toks, model=onnx, num_threads=2, sample_rate=16000, feature_dim=80,
        decoding_method="greedy_search", provider="cpu")
    print("load s", round(time.time() - t0, 2))
    for ay in AY:
        url = "https://everyayah.com/data/Alafasy_128kbps/%s.mp3" % ay
        try:
            open("/tmp/a.mp3", "wb").write(urllib.request.urlopen(url, timeout=60).read())
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/a.mp3", "-ar", "16000", "-ac", "1", "/tmp/a.wav"], check=True)
        except Exception as e:
            print(ay, "audio fail", str(e)[:100]); continue
        a, sr = sf.read("/tmp/a.wav", dtype="float32")
        s = rec.create_stream()
        step = 1600  # 100ms
        lat = []; last = ""
        for i in range(0, len(a), step):
            t1 = time.time()
            s.accept_waveform(16000, a[i:i + step])
            while rec.is_ready(s):
                rec.decode_stream(s)
            lat.append(time.time() - t1)
            r = rec.get_result(s)
            last = r if isinstance(r, str) else getattr(r, "text", str(r))
        s.accept_waveform(16000, np.zeros(8000, dtype=np.float32))
        s.input_finished()
        while rec.is_ready(s):
            rec.decode_stream(s)
        r = rec.get_result(s)
        last = r if isinstance(r, str) else getattr(r, "text", str(r))
        m = process.extractOne(last, list(p2t.keys()), scorer=fuzz.ratio)
        print("==", ay, "audio %.1fs" % (len(a) / 16000), "max chunk ms %.0f" % (1000 * max(lat)), "avg ms %.0f" % (1000 * sum(lat) / len(lat)))
        print("  heard :", last)
        print("  nearest:", p2t[m[0]], "| score", round(m[1], 1))
        print("  canon :", m[0])


@app.local_entrypoint()
def main():
    test.remote()
