# 6 Dec owner («أبي الحل الكامل للحركات»): نموذج القرآن الكبير (whisper-large-v3-turbo مضبوط على التلاوة)
# يعمل على كرت شاشة عند Modal، ويرجع النص بالتشكيل. لا يُشغَّل إلا عند الطلب، وينطفئ بعد 15 ثانية بلا استخدام.
import os
import modal

MODEL = "naazimsnh02/whisper-large-v3-turbo-ar-quran"
BASE = "openai/whisper-large-v3-turbo"


def dl():
    from huggingface_hub import snapshot_download
    snapshot_download(MODEL)
    snapshot_download(BASE, allow_patterns=["*.json", "*.txt"])


image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install(
        "torch==2.4.1", "transformers==4.46.3", "accelerate==1.1.1",
        "huggingface_hub", "fastapi[standard]", "soundfile", "numpy<2",
    )
    .run_function(dl)
)
app = modal.App("itq-qasr", image=image)


# 13 Dec owner («نعم»): الكرت ينطفئ بعد 15 ثانية بلا استخدام (كان دقيقتين، وأكثر الصرف كان انتظاراً)
@app.cls(gpu="T4", scaledown_window=15, timeout=180,
         secrets=[modal.Secret.from_name("itq-qasr")])
class Q:
    @modal.enter()
    def load(self):
        import torch
        from transformers import WhisperForConditionalGeneration, WhisperProcessor, GenerationConfig
        self.proc = WhisperProcessor.from_pretrained(BASE)
        self.m = WhisperForConditionalGeneration.from_pretrained(MODEL, torch_dtype=torch.float16).to("cuda:0").eval()
        try:
            self.m.generation_config = GenerationConfig.from_pretrained(BASE)
        except Exception as e:
            print("gen config", e)

    @modal.method()
    def go(self, raw: bytes, sr: int):
        import numpy as np
        import torch
        a = np.frombuffer(raw, dtype=np.float32)
        if sr != 16000:
            n = int(len(a) * 16000 / sr)
            a = np.interp(np.linspace(0, len(a) - 1, max(n, 1)), np.arange(len(a)), a).astype(np.float32)
        step = 16000 * 28
        parts = [a[i:i + step] for i in range(0, max(len(a), 1), step)]
        parts = [x for x in parts if len(x) > 1600] or [np.zeros(16000, dtype=np.float32)]
        outs = []
        for i in range(0, len(parts), 4):
            ch = parts[i:i + 4]
            f = self.proc.feature_extractor(ch, sampling_rate=16000, return_tensors="pt").input_features
            f = f.to("cuda:0", dtype=torch.float16)
            with torch.no_grad():
                ids = self.m.generate(f, language="ar", task="transcribe", max_new_tokens=220, num_beams=1)
            outs += self.proc.batch_decode(ids, skip_special_tokens=True)
        return {"text": " ".join(t.strip() for t in outs).strip()}


@app.function(secrets=[modal.Secret.from_name("itq-qasr")], timeout=180)
@modal.asgi_app()
def web():
    import io
    import time
    import numpy as np
    import soundfile as sf
    from fastapi import FastAPI, Request
    from fastapi.responses import JSONResponse

    api = FastAPI()

    @api.post("/run")
    async def run(request: Request):
        if request.headers.get("x-key", "") != os.environ.get("QKEY", "-"):
            return JSONResponse({"error": "key"}, status_code=403)
        b = await request.body()
        if len(b) > 12_000_000:
            return JSONResponse({"error": "big"}, status_code=413)
        # 10 Dec owner («ابنه» ت8): تسجيلات المالك من مربع التجربة فقط (عليها علامة ownrTRY1 لا تضعها صفحة الطلاب) تُحفظ آخر 40 لاختبار فحص الحركات
        if len(b) > 52 and b[36:40] == b"LIST" and b[44:52] == b"ownrTRY1":
            try:
                D = modal.Dict.from_name("itq-own", create_if_missing=True)
                await D.put.aio(str(int(time.time() * 1000)), b)
                ks = sorted([k async for k in D.keys.aio()])
                for k in ks[:-40]:
                    await D.pop.aio(k)
            except Exception:
                pass
        try:
            a, sr = sf.read(io.BytesIO(b), dtype="float32")
        except Exception as e:
            return JSONResponse({"error": "audio " + str(e)[:80]}, status_code=400)
        if a.ndim > 1:
            a = a.mean(axis=1)
        t0 = time.time()
        out = Q().go.remote(a.astype(np.float32).tobytes(), int(sr))
        out["ms"] = int((time.time() - t0) * 1000)
        return out

    return api
