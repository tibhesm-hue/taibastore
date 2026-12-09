# 9 Dec: «تحقّق» بدل «إملاء»: بما أن النص المطلوب معروف، لا نطلب من النموذج أن يكتب ما سمع ثم نقارن،
# بل نأخذ احتمالاته لكل لحظة ونسأل: هل الحرف المطلوب (بحركته) مسموع هنا؟ وهل سُمع غيره بوضوح أقوى؟
# محاذاة مقيّدة بالنص مع جواز ترك وحدات (كلمة متروكة) وجواز كلام زائد (إعادة، استعاذة، تردد).
import numpy as np
import zipalign as za

NEG = -1e18


def load_tokens(path):
    tok = {}
    for ln in open(path, encoding="utf-8"):
        p = ln.rstrip("\n").rsplit(" ", 1)
        if len(p) == 2:
            tok[int(p[1])] = p[0]
    n = max(tok) + 1
    toks = [tok.get(i, "") for i in range(n)]
    blank = toks.index("<blank>") if "<blank>" in toks else 0
    return toks, blank


def build_acc(exp, toks, blank, loose=None):
    """لكل وحدة مطلوبة: أرقام الوحدات المقبولة (تسامح طول المد والتشديد؛ وآخر الآية يُقبل بأي حركة)."""
    loose = loose or set()
    by_nt, by_c = {}, {}
    for i, t in enumerate(toks):
        if i == blank or not t or t.startswith("<"):
            continue
        by_nt.setdefault(za.nt(t), []).append(i)
        by_c.setdefault(t[0], []).append(i)
    acc = []
    for k, e in enumerate(exp):
        ids = set(by_nt.get(za.nt(e), []))
        if k in loose and e:
            ids |= set(by_c.get(e[0], []))
        acc.append(np.array(sorted(ids), dtype=np.int64))
    return acc


def emis(L, acc):
    T = L.shape[0]
    E = np.full((T, len(acc)), -50.0, dtype=np.float32)
    for k, a in enumerate(acc):
        if len(a):
            E[:, k] = L[:, a].max(axis=1)
    return E


def valign(L, E, blank, P_del=3.0, P_ins=2.0, free_start=False):
    """يعيد حالة المسار لكل إطار: الحالة الفردية 2k+1 = الوحدة k، والزوجية = صمت/كلام زائد."""
    T, K = E.shape
    S = 2 * K + 1
    lb = L[:, blank]
    Lnb = L.copy()
    Lnb[:, blank] = -1e9
    gmax = Lnb.max(axis=1)
    eb = np.maximum(lb, gmax - P_ins)
    ar = np.arange(S)
    half = ar // 2
    pen_in = P_del * ((ar + 1) // 2)
    pen_out = P_del * half
    em = np.empty(S, dtype=np.float64)
    em[0::2] = eb[0]
    em[1::2] = E[0]
    old = em - (0.0 if free_start else 1.0) * pen_out
    bp = np.zeros((T, S), dtype=np.int32)
    bp[0] = ar
    for t in range(1, T):
        A = old + pen_in
        pm = np.maximum.accumulate(A)
        pidx = np.maximum.accumulate(np.where(A >= pm, ar, -1))
        cand = np.empty(S)
        cand[0] = NEG
        cand[1:] = pm[:-1] - pen_out[1:]
        take = cand > old
        best = np.where(take, cand, old)
        b = ar.copy()
        b[1:] = np.where(take[1:], pidx[:-1], ar[1:])
        bp[t] = b
        em[0::2] = eb[t]
        em[1::2] = E[t]
        old = best + em
    s = int(old.argmax())
    path = np.empty(T, dtype=np.int32)
    for t in range(T - 1, -1, -1):
        path[t] = s
        s = bp[t, s]
    return path, gmax, Lnb.argmax(axis=1), lb


def vops(L, exp, acc, toks, blank, P_del=3.0, P_ins=2.0, M=2.0, free_start=False, E=None, sib=False, floor=-1.9):
    """حكم كل وحدة: ok مسموعة، sub سُمع غيرها أقوى منها، del لم تُسمع. ويعيد أول وآخر ما وصل إليه القارئ."""
    K = len(exp)
    if E is None:
        E = emis(L, acc)
    if L.shape[0] == 0 or K == 0:
        return [None] * K, 0, 0
    path, gmax, garg, lb = valign(L, E, blank, P_del, P_ins, free_start)
    uf = [[] for _ in range(K)]
    for t, s in enumerate(path):
        if s & 1:
            uf[s >> 1].append(t)
    reached = [k for k in range(K) if uf[k]]
    if not reached:
        return [None] * K, 0, 0
    first, last = reached[0], reached[-1]
    ops = [None] * K
    for k in range(first, last + 1):
        if uf[k]:
            fr = uf[k]
            e = E[fr, k]
            i = int(np.argmax(e))
            row = L[fr[i]].copy()
            row[acc[k]] = -1e9
            row[blank] = -1e9
            c = int(row.argmax())
            ops[k] = ("sub", toks[c]) if row[c] - e[i] > M else ("ok", None)
        else:
            ops[k] = ("del", None)
    # وحدات متروكة وبينها كلام واضح غير المطلوب = قيل شيء آخر مكانها
    k = first
    while k <= last:
        if ops[k][0] != "del":
            k += 1
            continue
        k2 = k
        while k2 + 1 <= last and ops[k2 + 1][0] == "del":
            k2 += 1
        t0 = uf[k - 1][-1] + 1 if k - 1 >= first and uf[k - 1] else 0
        t1 = uf[k2 + 1][0] if k2 + 1 <= last and uf[k2 + 1] else L.shape[0]
        if sib:
            # اختبار «الأخت»: الوحدة المطلوبة لم تُسمع، فهل سُمع في موضعها غيرها (حركة أخرى أو حرف آخر) أوضح منها بفارق؟
            for kk in range(k, k2 + 1):
                if t1 <= t0:
                    break
                es = float(E[t0:t1, kk].max())
                g = L[t0:t1].copy()
                g[:, blank] = -1e9
                g[:, acc[kk]] = -1e9
                for nb in (k - 1, k2 + 1, kk - 1, kk + 1):
                    if first <= nb <= last and nb != kk:
                        g[:, acc[nb]] = -1e9
                c = int(g.max(axis=0).argmax())
                cs = float(g[:, c].max())
                if cs - es > M and cs > floor:
                    ops[kk] = ("sub", toks[c])
        else:
            G = [toks[int(garg[t])] for t in range(t0, t1) if not (path[t] & 1) and gmax[t] - P_ins > lb[t] and gmax[t] > -0.7]
            for j, kk in enumerate(range(k, k2 + 1)):
                if j < len(G):
                    ops[kk] = ("sub", G[j])
        k = k2 + 1
    return ops, first, last + 1


def vjudge(Ls, exp, bounds, toks, blank, loose=None, P_del=3.0, P_ins=2.0, M=2.0, need=2, free_start=False, accs=None, sib=False, maxdel=0.5):
    """يجمع الحكم من سماعة أو أكثر (سرعات مختلفة): صحيحة إن صحّت في أي سماعة، ومخالفة إن خالفت في need سماعات ولم تصح في أي واحدة."""
    acc = accs or build_acc(exp, toks, blank, loose)
    K = len(exp)
    R = [vops(L, exp, acc, toks, blank, P_del, P_ins, M, free_start, None, sib) for L in Ls if L is not None and L.shape[0]]
    R = [r for r in R if r[2] > r[1]]
    if not R:
        return {"w": ["p"] * len(bounds), "errs": [], "first": 0, "end": 0}
    first = min(r[1] for r in R)
    end = max(r[2] for r in R)
    ops = [None] * K
    for k in range(first, end):
        o = [r[0][k] for r in R if r[0][k]]
        if any(x[0] == "ok" for x in o):
            ops[k] = ("ok", None)
        else:
            sb = [x[1] for x in o if x[0] == "sub"]
            ops[k] = ("sub", max(set(sb), key=sb.count)) if len(sb) >= min(need, len(R)) else ("del", None)
    w, errs, start = [], [], 0
    for wi, b in enumerate(bounds):
        lo, hi = max(start, first), min(b, end)
        n = b - start
        if hi <= lo or (hi - lo) < 0.6 * n and (b > end or start < first):
            w.append("p")
            start = b
            continue
        span = range(lo, hi)
        sub = [k for k in span if ops[k][0] == "sub"]
        dele = [k for k in span if ops[k][0] == "del"]
        m = max(1, len(span))
        ok = m - len(sub) - len(dele)
        if not sub and (not dele or (ok >= 1 and len(dele) / m <= maxdel)):
            w.append("g")
        elif not sub:
            w.append("o")
            errs += [{"w": wi, "exp": exp[k], "got": "—"} for k in dele]
        else:
            w.append("o" if len(sub) / m < 0.34 else "r")
            errs += [{"w": wi, "exp": exp[k], "got": ops[k][1]} for k in sub]
        start = b
    return {"w": w, "errs": errs, "first": first, "end": end}


class Post:
    """يشغّل نموذج Zipformer المتدفق مباشرة ليأخذ الاحتمالات لكل إطار (لا يتيحها المشغّل الجاهز)."""

    def __init__(self, onnx_path, threads=4):
        import onnxruntime as ort
        so = ort.SessionOptions()
        so.intra_op_num_threads = threads
        so.inter_op_num_threads = 1
        self.sess = ort.InferenceSession(onnx_path, sess_options=so, providers=["CPUExecutionProvider"])
        meta = self.sess.get_modelmeta().custom_metadata_map
        self.meta = meta
        self.T = int(meta["T"])
        self.shift = int(meta["decode_chunk_len"])
        self.ins = self.sess.get_inputs()
        self.outs = [o.name for o in self.sess.get_outputs()]
        self.snames = [i.name for i in self.ins if i.name != "x"]
        on = set(self.outs)
        self.map = {n: ("new_" + n) for n in self.snames} if all(("new_" + n) in on for n in self.snames) else dict(zip(self.snames, self.outs[1:]))

    def states(self):
        st = {}
        for i in self.ins:
            if i.name == "x":
                continue
            shape = [d if isinstance(d, int) and d > 0 else 1 for d in i.shape]
            st[i.name] = np.zeros(shape, dtype=np.int64 if "int64" in i.type else np.float32)
        return st

    def feats(self, wav):
        import kaldi_native_fbank as knf
        o = knf.FbankOptions()
        o.frame_opts.dither = 0
        o.frame_opts.snip_edges = False
        o.frame_opts.samp_freq = 16000
        o.mel_opts.num_bins = 80
        o.mel_opts.high_freq = -400
        fb = knf.OnlineFbank(o)
        fb.accept_waveform(16000, np.concatenate([wav, np.zeros(9600, dtype=np.float32)]).tolist())
        fb.input_finished()
        return np.stack([fb.get_frame(i) for i in range(fb.num_frames_ready)]).astype(np.float32)

    def logprobs(self, wav):
        F = self.feats(wav)
        st = self.states()
        out, i = [], 0
        while i + self.T <= len(F):
            feed = {"x": F[i:i + self.T][None]}
            feed.update(st)
            res = dict(zip(self.outs, self.sess.run(self.outs, feed)))
            out.append(res[self.outs[0]][0])
            for n in self.snames:
                st[n] = res[self.map[n]]
            i += self.shift
        if not out:
            return np.zeros((0, 1), dtype=np.float32)
        L = np.concatenate(out).astype(np.float64)
        if abs(float(np.exp(L[0]).sum()) - 1.0) > 0.05:
            L = L - np.log(np.exp(L - L.max(axis=1, keepdims=True)).sum(axis=1, keepdims=True)) - L.max(axis=1, keepdims=True)
        return L
