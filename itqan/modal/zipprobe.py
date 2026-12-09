# 9 Dec: فحص نموذج Zipformer القرآني (بث حي): طريقة الاستخدام. قراءة فقط، لا يمسّ الخادم الحالي.
import modal

image = modal.Image.debian_slim(python_version="3.11").pip_install("huggingface_hub")
app = modal.App("itq-zipprobe", image=image)
R = "Muno459/zipformer_p-quran"


@app.function(secrets=[modal.Secret.from_name("itq-hf")], timeout=300)
def probe():
    import os, json
    from huggingface_hub import hf_hub_download as d
    T = os.environ["HF_TOKEN"]
    t = open(d(R, "README.md", token=T), encoding="utf-8").read()
    print("##README-PART2##")
    print(t[6000:])
    for f in ["config.json", "tokens.txt", "phoneme_units.json"]:
        s = open(d(R, f, token=T), encoding="utf-8").read()
        print("##", f, len(s)); print(s[:1500])
    j = json.load(open(d(R, "quran_text2phoneme.json", token=T), encoding="utf-8"))
    print("##text2phoneme type", type(j).__name__, len(j))
    it = list(j.items())[:2] if isinstance(j, dict) else j[:2]
    print(json.dumps(it, ensure_ascii=False)[:1200])
    print("##export script")
    print(open(d(R, "scripts/export_quran_streaming_onnx.py", token=T), encoding="utf-8").read()[:4500])


@app.local_entrypoint()
def main():
    probe.remote()
