import sys, time, numpy as np, onnxruntime as ort
p = sys.argv[1]
for th in (1, 2, 4, 8):
    so = ort.SessionOptions(); so.intra_op_num_threads = th; so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    s = ort.InferenceSession(p, so, providers=["CPUExecutionProvider"])
    f = {}
    for i in s.get_inputs():
        shp = [d if isinstance(d, int) else 1 for d in i.shape]
        f[i.name] = np.zeros(shp, dtype=np.int64 if "int64" in i.type else np.float32)
    rng = np.random.default_rng(1); xs = f["x"].shape; outs = [o.name for o in s.get_outputs()]
    ts = []
    for k in range(60):
        f["x"] = (rng.standard_normal(xs) * 2 - 10).astype(np.float32)
        t = time.perf_counter(); r = dict(zip(outs, s.run(None, f))); ts.append(time.perf_counter() - t)
        f["S"] = r["new_S"]
        for n in list(f):
            if n not in ("x", "S") and "new_" + n in r: f[n] = r["new_" + n]
    print(f"threads={th} ms/run median={np.median(ts[10:])*1000:.1f}", flush=True)
