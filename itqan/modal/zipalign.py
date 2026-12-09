# 9 Dec: مقارنة الحروف والحركات (وحدات صوتية) بين ما سمعه النموذج والنص المرجعي للآيات المطلوبة.
import re

_DIA = re.compile("[ً-ٰٟۖ-ۭـ]")


def norm(s):
    s = _DIA.sub("", s)
    s = re.sub("[أإآٱ]", "ا", s)
    s = s.replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"\s+", " ", s).strip()


def load_units(path):
    u = []
    for ln in open(path, encoding="utf-8"):
        p = ln.rstrip("\n").rsplit(" ", 1)
        if len(p) == 2 and p[0] != "<blank>":
            u.append(p[0])
    return sorted(set(u), key=lambda x: -len(x))


def tokenize(s, units):
    out, i = [], 0
    while i < len(s):
        for u in units:
            if s.startswith(u, i):
                out.append(u); i += len(u); break
        else:
            out.append(s[i]); i += 1
    return out


def word_bounds(words, exp):
    """نهاية كل كلمة (فهرس الوحدة) تقريباً بنسبة أطوال الحروف، لأن الإدغام يدمج كلمات النطق."""
    w = [max(1, len(norm(x))) for x in words]
    tot = float(sum(w)); n = len(exp); acc = 0; b = []
    for x in w:
        acc += x
        b.append(int(round(acc / tot * n)))
    b[-1] = n
    return b


def align(E, H, loose=None):
    """loose: فهارس وحدات آخر الآية؛ تُقبل بأي حركة لأن القارئ قد يصل الآية بما بعدها."""
    if loose:
        E = list(E); H0 = H; L = set(loose)
        def eq(i, j):
            return E[i] == H[j] or (i in L and H[j][:1] == E[i][:1])
    else:
        def eq(i, j):
            return E[i] == H[j]
    n, m = len(E), len(H)
    INF = 10 ** 9
    D = [[INF] * (m + 1) for _ in range(n + 1)]
    D[0][0] = 0
    for i in range(n + 1):
        for j in range(m + 1):
            if i == 0 and j == 0:
                continue
            c = INF
            if i and j:
                c = D[i - 1][j - 1] + (0 if eq(i - 1, j - 1) else 1)
            if i:
                c = min(c, D[i - 1][j] + 1)
            if j:
                c = min(c, D[i][j - 1] + 1)
            D[i][j] = c
    end = min(range(n + 1), key=lambda i: (D[i][m], -i))
    ops = [None] * n
    i, j = end, m
    while i > 0 or j > 0:
        if i and j and D[i][j] == D[i - 1][j - 1] + (0 if eq(i - 1, j - 1) else 1):
            ops[i - 1] = ("ok", None) if eq(i - 1, j - 1) else ("sub", H[j - 1]); i -= 1; j -= 1
        elif i and D[i][j] == D[i - 1][j] + 1:
            ops[i - 1] = ("del", None); i -= 1
        else:
            j -= 1
    return end, ops


def nt(x):
    """المدّ يُتسامح في طوله: تُختصر تكرارات ۦ ۥ ا إلى اثنتين.
    والحرف المشدّد (مكرّر) يُعدّ مطابقاً للمفرد، لأن النموذج لا يفرّق بينهما في القراءة السريعة؛ فحص التشديد على الخادم الدقيق."""
    M = set("\u06E6\u06E5\u0627")
    if len(x) > 2 and set(x) <= M:
        return x[0] * 2
    if len(x) >= 2 and x[0] == x[1] and x[0] not in M:
        return x[1:]
    return x


def judge(E, H, bounds):
    E0 = E
    E = [nt(x) for x in E]
    H = [nt(x) for x in H]
    if not H:
        return {"w": ["p"] * len(bounds), "errs": [], "end": 0}
    end, ops = align(E, H)
    w, errs, start = [], [], 0
    for wi, b in enumerate(bounds):
        if start >= end:
            w.append("p"); start = b; continue
        span = range(start, min(b, end))
        n = max(1, len(span))
        sub = [k for k in span if ops[k] and ops[k][0] == "sub"]
        dele = [k for k in span if ops[k] and ops[k][0] == "del"]
        ok = n - len(sub) - len(dele)
        if b > end + 1 and end - start < 0.6 * (b - start):
            w.append("p")  # الكلمة لم تكتمل بعد
        elif not sub and not dele:
            w.append("g")
        elif not sub and ok >= 1 and len(dele) / n <= 0.5:
            w.append("g")  # نقص يسير في السماع بلا مخالفة: لا يُعدّ خطأ
        elif not sub:
            w.append("o")  # لم تُسمع بوضوح (لا يعني خطأً)
            for k in dele:
                errs.append({"w": wi, "exp": E0[k], "got": "—"})
        else:
            w.append("o" if len(sub) / n < 0.34 else "r")
            for k in sub:
                errs.append({"w": wi, "exp": E0[k], "got": ops[k][1]})
        start = b
    return {"w": w, "errs": errs, "end": end}


def judge_multi(E, Hs, bounds, need=2, loose=None):
    """حكم مجمَّع من عدة سماعات للصوت نفسه (سرعات مختلفة): الوحدة صحيحة إن طابقت في أي سماع،
    ومخالِفة فقط إن خالفت في سماعين فأكثر ولم تطابق في أي سماع؛ وإلا فهي «لم تُسمع»."""
    E0 = E
    E = [nt(x) for x in E]
    n = len(E)
    R = []
    for H in Hs:
        H = [nt(x) for x in H]
        if H:
            R.append(align(E, H, loose))
    if not R:
        return {"w": ["p"] * len(bounds), "errs": [], "end": 0}
    end = max(e for e, _ in R)
    ops = []
    for k in range(n):
        o = [r[1][k] for r in R if r[1][k]]
        if any(x[0] == "ok" for x in o):
            ops.append(("ok", None))
        else:
            sb = [x[1] for x in o if x[0] == "sub"]
            if len(sb) >= min(need, len(R)):
                ops.append(("sub", max(set(sb), key=sb.count)))
            else:
                ops.append(("del", None) if k < end else None)
    return classify(E0, ops, end, bounds)


def classify(E0, ops, end, bounds):
    w, errs, start = [], [], 0
    for wi, b in enumerate(bounds):
        if start >= end:
            w.append("p"); start = b; continue
        span = range(start, min(b, end))
        n = max(1, len(span))
        sub = [k for k in span if ops[k] and ops[k][0] == "sub"]
        dele = [k for k in span if ops[k] and ops[k][0] == "del"]
        ok = n - len(sub) - len(dele)
        if b > end + 1 and end - start < 0.6 * (b - start):
            w.append("p")
        elif not sub and not dele:
            w.append("g")
        elif not sub and ok >= 1 and len(dele) / n <= 0.5:
            w.append("g")
        elif not sub:
            w.append("o")
            for k in dele:
                errs.append({"w": wi, "exp": E0[k], "got": "—"})
        else:
            w.append("o" if len(sub) / n < 0.34 else "r")
            for k in sub:
                errs.append({"w": wi, "exp": E0[k], "got": ops[k][1]})
        start = b
    return {"w": w, "errs": errs, "end": end}
