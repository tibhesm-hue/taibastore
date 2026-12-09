# 9 Dec: خادم تجريبي لتتبّع التلاوة الحي بالنموذج القرآني الصغير (Zipformer، ONNX int8) على معالج Modal.
# يستقبل الصوت قطعاً قصيرة ويحفظ حالة البث في الذاكرة، ويقارن الحروف والحركات بالنص المرجعي. لا يمسّ الخادم الحالي.
import modal

R = "Muno459/zipformer_p-quran"
TEST_TOKEN = "itqzip-7c41e9a0b3d85f26"


def dl():
    import os
    from huggingface_hub import hf_hub_download as d
    for f in ["quran_phoneme_zipformer.int8.onnx", "tokens.txt", "quran_text2phoneme.json"]:
        d(R, f, token=os.environ["HF_TOKEN"])


image = (modal.Image.debian_slim(python_version="3.11")
         .pip_install("huggingface_hub", "sherpa-onnx", "numpy<2", "fastapi[standard]", "rapidfuzz")
         .run_function(dl, secrets=[modal.Secret.from_name("itq-hf")])
         .add_local_python_source("zipalign"))
app = modal.App("itq-zip", image=image)


@app.cls(cpu=2.0, memory=4096, scaledown_window=300, max_containers=1, timeout=600,
         secrets=[modal.Secret.from_name("itq-hf")])
@modal.concurrent(max_inputs=8)
class Z:
    @modal.enter()
    def load(self):
        import os, json, time
        import sherpa_onnx
        from huggingface_hub import hf_hub_download as d
        import zipalign as za
        T = os.environ["HF_TOKEN"]
        onnx = d(R, "quran_phoneme_zipformer.int8.onnx", token=T)
        toks = d(R, "tokens.txt", token=T)
        self.t2p = json.load(open(d(R, "quran_text2phoneme.json", token=T), encoding="utf-8"))
        self.idx = {}
        for k in self.t2p:
            self.idx.setdefault(za.norm(k), k)
        self.units = za.load_units(toks)
        self.rec = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(
            tokens=toks, model=onnx, num_threads=2, sample_rate=16000, feature_dim=80,
            decoding_method="greedy_search", provider="cpu")
        self.S = {}
        self.za = za
        self.time = time

    @modal.asgi_app()
    def web(self):
        import numpy as np
        from fastapi import FastAPI, Request
        from fastapi.middleware.cors import CORSMiddleware
        from fastapi.responses import JSONResponse
        za = self.za
        api = FastAPI()
        api.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

        def bad(t):
            return JSONResponse({"error": t}, status_code=403)

        @api.post("/start")
        async def start(request: Request, t: str = ""):
            if t != TEST_TOKEN:
                return bad("key")
            body = await request.json()
            keys = []
            for a in body.get("ay", []):
                k = self.idx.get(za.norm(a))
                if not k:
                    from rapidfuzz import process, fuzz
                    m = process.extractOne(za.norm(a), list(self.idx.keys()), scorer=fuzz.ratio)
                    k = self.idx[m[0]] if m and m[1] > 85 else None
                if not k:
                    return JSONResponse({"error": "ayah not found: " + a[:30]}, status_code=404)
                keys.append(k)
            words = []
            for k in keys:
                words += k.split()
            exp = []
            for k in keys:
                exp += za.tokenize(self.t2p[k].replace(" ", ""), self.units)
            bounds = za.word_bounds(words, exp)
            now = self.time.time()
            for s in [s for s, v in self.S.items() if now - v["t"] > 900]:
                del self.S[s]
            sid = "s%d" % int(now * 1000)
            self.S[sid] = {"t": now, "stream": self.rec.create_stream(), "exp": exp, "bounds": bounds, "n": 0, "pcm": bytearray(), "words": words}
            return {"sid": sid, "words": words, "ntok": len(exp)}

        @api.post("/step")
        async def step(request: Request, sid: str = "", t: str = "", fin: int = 0):
            if t != TEST_TOKEN:
                return bad("key")
            s = self.S.get(sid)
            if not s:
                return JSONResponse({"error": "no session"}, status_code=404)
            t0 = self.time.time()
            raw = await request.body()
            if raw:
                a = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
                s["stream"].accept_waveform(16000, a)
                s["n"] += len(a)
                s["pcm"].extend(raw)
            if fin:
                s["stream"].accept_waveform(16000, np.zeros(6000, dtype=np.float32))
                s["stream"].input_finished()
            while self.rec.is_ready(s["stream"]):
                self.rec.decode_stream(s["stream"])
            r = self.rec.get_result(s["stream"])
            toks = list(getattr(r, "tokens", [])) if not isinstance(r, str) else za.tokenize(r, self.units)
            s["t"] = self.time.time()
            out = za.judge(s["exp"], toks, s["bounds"])
            out["heard"] = "".join(toks)
            out["sec"] = round(s["n"] / 16000, 1)
            out["ms"] = int((self.time.time() - t0) * 1000)
            try:
                if s["n"] and (fin or s["n"] % 3 == 0 or True):
                    await modal.Dict.from_name("itq-zipdump", create_if_missing=True).put.aio(
                        "last", {"sid": sid, "pcm": bytes(s["pcm"]), "exp": s["exp"], "bounds": s["bounds"], "words": s["words"], "heard": toks})
            except Exception:
                pass
            return out

        return api


@app.function(secrets=[modal.Secret.from_name("itq-hf")], cpu=2.0, memory=4096, timeout=600)
def analyze():
    """يعيد تحليل آخر تسجيل حُفظ من صفحة التجربة بعدة طرق ويعيد تقريراً نصياً."""
    import os, numpy as np, sherpa_onnx
    from huggingface_hub import hf_hub_download as d
    import zipalign as za
    v = modal.Dict.from_name("itq-zipdump", create_if_missing=True).get("last")
    if not v:
        return "لا يوجد تسجيل محفوظ"
    T = os.environ["HF_TOKEN"]
    onnx = d(R, "quran_phoneme_zipformer.int8.onnx", token=T)
    toks_f = d(R, "tokens.txt", token=T)
    rec = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(
        tokens=toks_f, model=onnx, num_threads=2, sample_rate=16000, feature_dim=80,
        decoding_method="greedy_search", provider="cpu")
    a = np.frombuffer(v["pcm"], dtype=np.int16).astype(np.float32) / 32768.0
    out = ["ثوانٍ %.1f، RMS %.4f، ذروة %.3f" % (len(a) / 16000, float(np.sqrt((a ** 2).mean())), float(np.abs(a).max()))]
    for q in (0.5, 0.9, 0.99):
        out.append("نسبة %.2f من القيمة المطلقة: %.4f" % (q, float(np.quantile(np.abs(a), q))))
    exp, bounds = v["exp"], v["bounds"]
    za_units = za.load_units(toks_f)
    out.append("المتوقع: " + " ".join(exp))
    out.append("حُفظ من الخادم حيّاً: " + " ".join(v["heard"]))

    def run(x, chunk):
        s = rec.create_stream()
        r = None
        for i in range(0, len(x), chunk):
            s.accept_waveform(16000, np.ascontiguousarray(x[i:i + chunk], dtype=np.float32))
            while rec.is_ready(s):
                rec.decode_stream(s)
            r = rec.get_result(s)
        s.accept_waveform(16000, np.zeros(6000, dtype=np.float32))
        s.input_finished()
        while rec.is_ready(s):
            rec.decode_stream(s)
        r = rec.get_result(s)
        t = list(getattr(r, "tokens", [])) if not isinstance(r, str) else za.tokenize(r, za_units)
        out.append("   (نوع النتيجة %s، عدد الوحدات %d)" % (type(r).__name__, len(t)))
        return t

    pk = float(np.abs(a).max()) or 1.0
    var = [("كما هو، قطع ١ث", a, 16000), ("قطع ٠٫١ث", a, 1600),
           ("تضخيم الذروة إلى ٠٫٩", np.clip(a * (0.9 / pk), -1, 1), 16000),
           ("تضخيم ×٤", np.clip(a * 4, -1, 1), 16000)]
    for name, x, ch in var:
        h = run(x, ch)
        j = za.judge(exp, h, bounds)
        w = j["w"]
        out.append("== %s: خضراء %d برتقالية %d حمراء %d معلّقة %d" % (name, w.count("g"), w.count("o"), w.count("r"), w.count("p")))
        out.append("   سمع: " + " ".join(h))
        for e in j["errs"][:10]:
            out.append("   %s" % (e,))
    return "\n".join(out)
