# 6 Dec owner («أبي الحل الكامل للحركات»): نموذج القرآن الكبير (whisper-large-v3-turbo مضبوط على التلاوة)
# يعمل على كرت شاشة عند Modal، ويرجع النص بالتشكيل. لا يُشغَّل إلا عند الطلب، وينطفئ بعد دقيقتين بلا استخدام.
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


@app.cls(gpu="T4", scaledown_window=120, timeout=180,
         secrets=[modal.Secret.from_name("itq-qasr")])
class Q:
    @modal.enter()
    def load(self):
        import torch
        from transformers import pipeline, GenerationConfig
        self.p = pipeline("automatic-speech-recognition", model=MODEL,
                          torch_dtype=torch.float16, device="cuda:0")
        try:
            g = GenerationConfig.from_pretrained(BASE)
            self.p.model.generation_config = g
        except Exception as e:
            print("gen config", e)

    @modal.method()
    def go(self, raw: bytes, sr: int):
        import numpy as np
        a = np.frombuffer(raw, dtype=np.float32)
        x = {"raw": a, "sampling_rate": sr}
        kw = {"chunk_length_s": 30, "batch_size": 4}
        try:
            r = self.p(x, generate_kwargs={"language": "arabic", "task": "transcribe"}, **kw)
        except Exception as e:
            print("lang fail", e)
            r = self.p({"raw": a, "sampling_rate": sr}, **kw)
        return {"text": (r or {}).get("text", "")}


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
