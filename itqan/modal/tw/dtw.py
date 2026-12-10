# 10 Dec owner («نعم جرب»): هل تكشف المقارنة الصوتية المباشرة بقراءة الشريم أخطاء الحركات؟
# لكل كلمة: مسافة DTW (MFCC) بين القارئ والشريم. نقارن: المالك صحيحاً، المالك بأخطاء متعمّدة (رب، نعبد، المغضوب)، العفاسي.
import json, sys, numpy as np, librosa
def feats(f):
    y, sr = librosa.load(f, sr=16000)
    m = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13, hop_length=160, n_fft=400)
    m = np.vstack([m, librosa.feature.delta(m)])
    m = (m - m.mean(1, keepdims=True)) / (m.std(1, keepdims=True) + 1e-6)
    return m, json.load(open(f + ".spans.json"))
def seg(m, s):
    if s["t0"] is None: return None
    a, b = int(s["t0"] * 100), int(s["t1"] * 100) + 1
    x = m[:, max(0, a - 3):b + 3]
    return x if x.shape[1] >= 4 else None
def dist(x, y):
    if x is None or y is None: return None
    D, wp = librosa.sequence.dtw(X=x, Y=y, metric="cosine")
    return float(D[-1, -1] / len(wp))
ref = feats(sys.argv[1]); others = [(f, feats(f)) for f in sys.argv[2:]]
print("word | " + " | ".join(f[:22] for f, _ in others))
cols = [[] for _ in others]
for i, s in enumerate(ref[1]):
    x = seg(ref[0], s); row = []
    for c, (f, (m, sp)) in enumerate(others):
        d = dist(x, seg(m, sp[i])); row.append(d); cols[c].append(d)
    print(f'{s["a"]}:{s["j"]} {s["w"]} | ' + " | ".join("  -  " if d is None else "%.3f" % d for d in row))
for c, (f, _) in enumerate(others):
    v = [d for d in cols[c] if d is not None]
    print(f, "n=%d mean=%.3f sd=%.3f" % (len(v), np.mean(v), np.std(v)))
    r = sorted([(d, i) for i, d in enumerate(cols[c]) if d is not None], reverse=True)
    print("   rank(worst first):", " ".join(f'{ref[1][i]["a"]}:{ref[1][i]["j"]}' for d, i in r))
