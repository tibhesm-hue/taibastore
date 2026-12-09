# 9 Dec: فحص نموذج Zipformer القرآني (بث حي): أي ملفات فيه وكيف يُستعمل. لا يمسّ الخادم الحالي.
import modal

image = modal.Image.debian_slim(python_version="3.11").pip_install("huggingface_hub")
app = modal.App("itq-zipprobe", image=image)
REPOS = ["Muno459/zipformer_p-quran", "Muno459/zipformer_p-arabic-v2", "Quran-Lab/zipformer_p-arabic-v3"]


@app.function(secrets=[modal.Secret.from_name("itq-hf")], timeout=300)
def probe():
    import os
    from huggingface_hub import HfApi, hf_hub_download
    api = HfApi(token=os.environ["HF_TOKEN"])
    try:
        print("whoami:", api.whoami().get("name"))
    except Exception as e:
        print("whoami fail", str(e)[:200])
    for r in REPOS:
        print("=== ", r)
        try:
            for f in api.list_repo_tree(r, recursive=True):
                print("  ", getattr(f, "path", f), getattr(f, "size", ""))
        except Exception as e:
            print("  list fail:", str(e)[:200])
            continue
        try:
            p = hf_hub_download(r, "README.md", token=os.environ["HF_TOKEN"])
            t = open(p, encoding="utf-8").read()
            print("  README chars:", len(t))
            print(t[:6000])
        except Exception as e:
            print("  readme fail:", str(e)[:200])


@app.local_entrypoint()
def main():
    probe.remote()
