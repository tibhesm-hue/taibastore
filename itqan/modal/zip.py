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
            self.S[sid] = {"t": now, "stream": self.rec.create_stream(), "exp": exp, "bounds": bounds, "n": 0}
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
            return out

        return api
