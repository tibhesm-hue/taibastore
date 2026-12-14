# 14 Dec: يجلب تسجيلات تجربة «اللجنة» عند المالك (own/lj/) ويحوّلها إلى wav لتشغيل Tilawa عليها. قراءة فقط.
import os, json, urllib.request, urllib.parse, subprocess
tok = os.environ["CF_TOKEN"]; API = "https://api.cloudflare.com/client/v4"
def get(path, raw=False):
    rq = urllib.request.Request(API + path, headers={"Authorization": "Bearer " + tok})
    b = urllib.request.urlopen(rq, timeout=120).read(); return b if raw else json.loads(b)
acc = get("/accounts")["result"][0]["id"]; B = "/accounts/%s/r2/buckets/itqan-audio/objects" % acc
ks = sorted(o["key"] for o in get(B + "?prefix=own/lj/&per_page=1000")["result"] if o["key"].endswith(".json"))[-int(os.environ.get("N", "6")):]
H = os.path.dirname(os.path.abspath(__file__)); M = []
for k in ks:
    m = json.loads(get(B + "/" + urllib.parse.quote(k, safe=""), raw=True)); au = get(B + "/" + urllib.parse.quote(k[:-5] + ".a", safe=""), raw=True)
    f = "o_" + k.split("/")[-1][:-5] + ".wav"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", "-", "-ar", "16000", "-ac", "1", os.path.join(H, f)], input=au, check=True)
    s, rg = m["r"].split(",")[0].split(":"); a1, a2 = (rg.split("-") + [rg])[:2]
    M.append({"f": f, "surah": int(s), "from": int(a1), "to": int(a2), "tj": m.get("tj", ""), "k": k})
json.dump(M, open(os.path.join(H, "ownman.json"), "w"), ensure_ascii=False); print("own clips", len(M))
