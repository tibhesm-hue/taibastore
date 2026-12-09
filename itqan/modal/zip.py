# 9 Dec: خادم تجريبي لتتبّع التلاوة الحي بالنموذج القرآني الصغير (Zipformer، ONNX int8) على معالج Modal.
# يستقبل الصوت قطعاً قصيرة ويحفظ حالة البث في الذاكرة، ويقارن الحروف والحركات بالنص المرجعي. لا يمسّ الخادم الحالي.
import modal

R = "Muno459/zipformer_p-quran"
TEST_TOKEN = "itqzip-7c41e9a0b3d85f26"
SLOW = (0.9, 0.8, 0.7, 0.6, 0.5)


def _stretch(x, tp):
    import subprocess, numpy as np
    p = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", "16000", "-ac", "1", "-i", "-", "-af", "atempo=%.2f" % tp,
                        "-f", "f32le", "-ar", "16000", "-ac", "1", "-"], input=x.astype(np.float32).tobytes(), capture_output=True)
    return np.frombuffer(p.stdout, dtype=np.float32)


def dl():
    import os
    from huggingface_hub import hf_hub_download as d
    for f in ["quran_phoneme_zipformer.int8.onnx", "tokens.txt", "quran_text2phoneme.json", "ordered_quran_phonemes.json"]:
        d(R, f, token=os.environ["HF_TOKEN"])


image = (modal.Image.debian_slim(python_version="3.11").apt_install("ffmpeg")
         .pip_install("huggingface_hub", "sherpa-onnx", "numpy<2", "fastapi[standard]", "rapidfuzz")
         .run_function(dl, secrets=[modal.Secret.from_name("itq-hf")])
         .add_local_python_source("zipalign"))
app = modal.App("itq-zip", image=image)


@app.cls(cpu=4.0, memory=4096, scaledown_window=300, max_containers=1, timeout=600,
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
        self.oq = json.load(open(d(R, "ordered_quran_phonemes.json", token=T), encoding="utf-8"))
        self.idx = {}
        for k in self.t2p:
            self.idx.setdefault(za.norm(k), k)
        self.units = za.load_units(toks)
        self.rec = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(
            tokens=toks, model=onnx, num_threads=4, sample_rate=16000, feature_dim=80,
            decoding_method="greedy_search", provider="cpu")
        self.S = {}
        self.za = za
        self.time = time

    def slow(self, s, fin):
        import numpy as np
        za = self.za
        try:
            pend = np.frombuffer(bytes(s["pcm"][s["pos"] * 2:]), dtype=np.int16).astype(np.float32) / 32768.0
            while len(pend) >= 64000 or (fin and len(pend) > 800):
                if fin and len(pend) < 96000:
                    cut = len(pend)
                else:
                    seg = pend[48000:64000]
                    fr = (seg[:15680].reshape(-1, 320) ** 2).sum(axis=1)
                    cut = 48000 + int(fr.argmin()) * 320 + 160
                blk = pend[:cut]
                for tp in SLOW:
                    y = _stretch(blk, tp)
                    st = s["slow"][tp]
                    st.accept_waveform(16000, y)
                    if fin and cut == len(pend):
                        st.accept_waveform(16000, np.zeros(6000, dtype=np.float32)); st.input_finished()
                    while self.rec.is_ready(st):
                        self.rec.decode_stream(st)
                    rr = self.rec.get_result(st)
                    s["stok"][tp] = list(getattr(rr, "tokens", [])) if not isinstance(rr, str) else za.tokenize(rr, self.units)
                s["pos"] += cut
                pend = pend[cut:]
        except Exception as e:
            s["slowerr"] = str(e)[:120]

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
            wc = []
            if body.get("ref"):
                # 9 Dec: مراجع الآيات (سورة:آية) من صفحة التسجيل: حدود الكلمات دقيقة من القائمة الصوتية لكل كلمة
                words, exp, bounds, loose = [], [], [], []
                for rf in body["ref"][:300]:
                    o = self.oq.get(str(rf))
                    if not o:
                        return JSONResponse({"error": "ayah not found: " + str(rf)[:12]}, status_code=404)
                    tw = o["aya_text"].split()
                    pl = o["aya_phonemes_list"]
                    for i, ph in enumerate(pl):
                        exp += za.tokenize(ph, self.units)
                        bounds.append(len(exp)); words.append(tw[i] if i < len(tw) else "")
                    loose.append(len(exp) - 1); wc.append(len(pl))
            else:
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
                exp, loose = [], []
                for k in keys:
                    exp += za.tokenize(self.t2p[k].replace(" ", ""), self.units)
                    loose.append(len(exp) - 1)
                bounds = za.word_bounds(words, exp)
            now = self.time.time()
            for s in [s for s, v in self.S.items() if now - v["t"] > 900]:
                del self.S[s]
            sid = "s%d" % int(now * 1000)
            self.S[sid] = {"t": now, "stream": self.rec.create_stream(), "exp": exp, "bounds": bounds, "n": 0, "pcm": bytearray(), "words": words,
                           "loose": set(loose), "pos": 0, "slow": {t: self.rec.create_stream() for t in SLOW}, "stok": {t: [] for t in SLOW}}
            return {"sid": sid, "words": words, "ntok": len(exp), "wc": wc}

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
            # 9 Dec: السماعات المُبطَّأة تعمل في الخلفية حتى لا تؤخّر التتبّع الحي؛ وعند الإنهاء يُنتظر اكتمالها
            import asyncio
            if fin:
                if s.get("task"):
                    try:
                        await s["task"]
                    except Exception:
                        pass
                await asyncio.to_thread(self.slow, s, True)
            elif (not s.get("task") or s["task"].done()) and s["n"] - s["pos"] >= 64000:
                s["task"] = asyncio.create_task(asyncio.to_thread(self.slow, s, False))
            out = za.judge_multi(s["exp"], [toks] + [s["stok"][tp] for tp in SLOW], s["bounds"], 3, s["loose"])
            out["heard"] = "".join(toks)
            out["sec"] = round(s["n"] / 16000, 1)
            out["slow"] = round(s["pos"] / 16000, 1)
            if s.get("slowerr"):
                out["slowerr"] = s["slowerr"]
            out["ms"] = int((self.time.time() - t0) * 1000)
            s["k"] = s.get("k", 0) + 1
            try:
                if s["n"] and (fin or s["k"] % 12 == 0):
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
