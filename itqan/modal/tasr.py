# 7 Dec owner («نعم»): تجربة نموذج ترتيل المنشور (tarteel-ai/whisper-base-ar-quran) على معالج عادي بلا كرت شاشة
# الهدف: معرفة دقته وسرعته على قراءات الطلاب قبل استئجار خادم. يعمل لجوال المالك فقط.
import os
import modal

MODEL = "tarteel-ai/whisper-base-ar-quran"
BASE = "openai/whisper-base"


def dl():
    from huggingface_hub import snapshot_download
    snapshot_download(MODEL)
    snapshot_download(BASE, allow_patterns=["*.json", "*.txt"])


image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install(
        "torch==2.4.1", "transformers==4.46.3",
        "huggingface_hub", "fastapi[standard]", "soundfile", "numpy<2",
        extra_index_url="https://download.pytorch.org/whl/cpu",
    )
    .run_function(dl)
)
app = modal.App("itq-tasr", image=image)


# 7 Dec (ت6): بحث أوسع (5 احتمالات بدل 1) لرفع الدقة بعد أن أعطى 16–26% على قراءة المالك
# 7 Dec: حاوية واحدة تحمل النموذج وتستقبل الطلب (كان اثنتين فيتضاعف البدء البارد: 76 ثانية على جوال المالك)، وتبقى 5 دقائق بعد آخر طلب
@app.cls(cpu=4.0, memory=4096, scaledown_window=300, timeout=180,
         secrets=[modal.Secret.from_name("itq-qasr")])
class W:
    @modal.enter()
    def load(self):
        import torch
        from transformers import WhisperForConditionalGeneration, WhisperProcessor
        torch.set_num_threads(4)
        try:
            self.proc = WhisperProcessor.from_pretrained(MODEL)
        except Exception as e:
            print("proc from base", e)
            self.proc = WhisperProcessor.from_pretrained(BASE)
        self.m = WhisperForConditionalGeneration.from_pretrained(MODEL).eval()

    def go(self, a, sr):
        import time
        import numpy as np
        import torch
        t0 = time.time()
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
            with torch.no_grad():
                try:
                    ids = self.m.generate(f, language="ar", task="transcribe", max_new_tokens=220, num_beams=5, no_repeat_ngram_size=0)
                except Exception:
                    ids = self.m.generate(f, max_new_tokens=220, num_beams=5)
            outs += self.proc.batch_decode(ids, skip_special_tokens=True)
        return {"text": " ".join(t.strip() for t in outs).strip(),
                "cpu_ms": int((time.time() - t0) * 1000), "sec": round(len(a) / 16000, 1)}

    @modal.asgi_app()
    def web(self):
        import io
        import numpy as np
        import soundfile as sf
        from fastapi import FastAPI, Request
        from fastapi.responses import JSONResponse
        from starlette.concurrency import run_in_threadpool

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
            out = await run_in_threadpool(self.go, a.astype(np.float32), int(sr))
            out["ms"] = out["cpu_ms"]
            return out

        return api
