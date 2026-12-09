# 9 Dec: يجلب عينة من نسخ التدريب المحفوظة (tr/) ويحوّلها إلى صوت خام 16k. قراءة فقط.
import os, json, random, subprocess, urllib.request, urllib.parse


def fetch(N=48, seed=11, per_sid=6):
    tok = os.environ["CF_TOKEN"]
    API = "https://api.cloudflare.com/client/v4"

    def get(path, raw=False):
        rq = urllib.request.Request(API + path, headers={"Authorization": "Bearer " + tok})
        b = urllib.request.urlopen(rq, timeout=120).read()
        return b if raw else json.loads(b)

    acc = get("/accounts")["result"][0]["id"]
    B = "/accounts/%s/r2/buckets/itqan-audio/objects" % acc
    ks, cur = [], None
    while True:
        j = get(B + "?prefix=tr/&per_page=1000" + ("&cursor=" + urllib.parse.quote(cur) if cur else ""))
        ks += [o["key"] for o in j["result"] if o["key"].endswith(".json")]
        cur = (j.get("result_info") or {}).get("cursor")
        if not cur or not j["result"]:
            break
    random.seed(seed)
    random.shuffle(ks)
    per, items, seen = {}, [], set()
    for k in ks:
        if len(items) >= N:
            break
        sid = k.split("/")[1]
        if per.get(sid, 0) >= per_sid:
            continue
        try:
            J = json.loads(get(B + "/" + urllib.parse.quote(k, safe=""), raw=True))
        except Exception:
            continue
        it = [x for x in J.get("it", []) if 10 <= (x.get("du") or 0) <= 80 and (x.get("pc") or 0) >= 55 and x.get("ht")]
        if not it:
            continue
        x = random.choice(it)
        sig = (sid, k.split("/")[2], x.get("du"), x.get("pc"), x["l"])
        if sig in seen:
            continue
        seen.add(sig)
        try:
            au = get(B + "/" + urllib.parse.quote(k[:-5] + ".a", safe=""), raw=True)[x["o"]:x["o"] + x["l"]]
            p = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "-", "-f", "s16le", "-ar", "16000", "-ac", "1", "-"], input=au, capture_output=True)
        except Exception:
            continue
        if len(p.stdout) < 16000 * 2 * 8:
            continue
        per[sid] = per.get(sid, 0) + 1
        items.append(({"id": "%s/%s#%d" % (sid, k.split("/")[2], x["o"]), "sid": sid, "pc": x.get("pc"), "ms": x.get("ms"), "ht": x.get("ht"),
                       "k": k[:-5], "o": x["o"], "l": x["l"], "mt": J.get("mt")}, p.stdout))
    return items, per
