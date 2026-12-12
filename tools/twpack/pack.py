"""13 Dec («تأكد وحل المشكلة»): محاكي أندرويد 7 أثبت سبب خروج التطبيق:
JNI ERROR local reference table overflow (max=512) داخل OrtSession.run — النموذج له نحو 75 مدخلاً و75 مخرجاً،
ومكتبة ORT تصنع لكل مخرج عدة مراجع، وأندرويد 7 حدّه 512 فيُغلق التطبيق.
العلاج: نجمع حالات النموذج العشرية في مدخل واحد S ومخرج واحد new_S (نفس الحساب تماماً)، فيصير عدد المدخلات والمخرجات قليلاً.
الاستخدام: python pack.py in.onnx out.onnx"""
import json, sys
import numpy as np
import onnx
from onnx import helper, numpy_helper, TensorProto

src, dst = sys.argv[1], sys.argv[2]
m = onnx.load(src)
g = m.graph
inits = {i.name for i in g.initializer}
ins = [i for i in g.input if i.name not in inits]
outs = {o.name: o for o in g.output}


def dims(v):
    d = [x.dim_value for x in v.type.tensor_type.shape.dim]
    assert all(x > 0 for x in d), (v.name, d)
    return d


pack = []
off = 0
for i in ins:
    if i.name == "x" or i.type.tensor_type.elem_type != TensorProto.FLOAT:
        continue
    o = outs.get("new_" + i.name)
    if o is None or o.type.tensor_type.elem_type != TensorProto.FLOAT:
        continue
    d = dims(i)
    assert dims(o) == d, i.name
    n = int(np.prod(d))
    pack.append({"name": i.name, "dims": d, "off": off, "n": n})
    off += n
assert pack
total = off
names = {p["name"] for p in pack}

nodes = []
newinit = []
# المدخل: S ← تقطيع ← إعادة تشكيل بأسماء الحالات الأصلية
newinit.append(numpy_helper.from_array(np.array([p["n"] for p in pack], dtype=np.int64), "__pk_split"))
parts = ["__pk_p_" + p["name"] for p in pack]
nodes.append(helper.make_node("Split", ["S", "__pk_split"], parts, axis=0))
for p, pn in zip(pack, parts):
    sn = "__pk_s_" + p["name"]
    newinit.append(numpy_helper.from_array(np.array(p["dims"], dtype=np.int64), sn))
    nodes.append(helper.make_node("Reshape", [pn, sn], [p["name"]]))
# المخرج: الحالات الجديدة ← تسطيح ← دمج في new_S
flat = []
neg1 = "__pk_neg1"
newinit.append(numpy_helper.from_array(np.array([-1], dtype=np.int64), neg1))
for p in pack:
    fn = "__pk_f_" + p["name"]
    nodes.append(helper.make_node("Reshape", ["new_" + p["name"], neg1], [fn]))
    flat.append(fn)
nodes.append(helper.make_node("Concat", flat, ["new_S"], axis=0))

nin = 1 + len(pack)  # عقد المدخل أولاً ثم عقد النموذج ثم عقد المخرج
old = list(g.node)
del g.node[:]
g.node.extend(nodes[:nin] + old + nodes[nin:])
g.initializer.extend(newinit)
keep_in = [i for i in g.input if i.name not in names]
del g.input[:]
g.input.extend(keep_in[:1] + [helper.make_tensor_value_info("S", TensorProto.FLOAT, [total])] + keep_in[1:])
keep_out = [o for o in g.output if not (o.name.startswith("new_") and o.name[4:] in names)]
del g.output[:]
g.output.extend(keep_out + [helper.make_tensor_value_info("new_S", TensorProto.FLOAT, [total])])
meta = m.metadata_props.add()
meta.key = "istithkar_pack"
meta.value = json.dumps({"total": total, "pack": pack}, separators=(",", ":"))
onnx.checker.check_model(m)
onnx.save(m, dst)

# تحقق: النموذج المجموع يعطي نفس النتائج تماماً لعدة قطع متتالية
import onnxruntime as ort
a = ort.InferenceSession(src, providers=["CPUExecutionProvider"])
b = ort.InferenceSession(dst, providers=["CPUExecutionProvider"])
rng = np.random.default_rng(1)
fa, fb = {}, {}
for i in a.get_inputs():
    if i.name == "x":
        continue
    shp = [d if isinstance(d, int) else 1 for d in i.shape]
    z = np.zeros(shp, dtype=np.int64 if "int64" in i.type else np.float32)
    fa[i.name] = z
    if i.name not in names:
        fb[i.name] = z
fb["S"] = np.zeros([total], np.float32)
xs = a.get_inputs()[[i.name for i in a.get_inputs()].index("x")].shape
mx = 0.0
for step in range(6):
    x = (rng.standard_normal(xs) * 2 - 10).astype(np.float32)
    fa["x"] = x
    fb["x"] = x
    ra = dict(zip([o.name for o in a.get_outputs()], a.run(None, fa)))
    rb = dict(zip([o.name for o in b.get_outputs()], b.run(None, fb)))
    for k, v in rb.items():
        if k == "new_S":
            continue
        mx = max(mx, float(np.max(np.abs(ra[k].astype(np.float64) - v.astype(np.float64)))) if v.size else 0.0)
    for k in list(fa):
        if k != "x" and ("new_" + k) in ra:
            fa[k] = ra["new_" + k]
    for k in list(fb):
        if k not in ("x", "S") and ("new_" + k) in rb:
            fb[k] = rb["new_" + k]
    fb["S"] = rb["new_S"]
print(json.dumps({"inputs_before": len(a.get_inputs()), "outputs_before": len(a.get_outputs()),
                  "inputs_after": len(b.get_inputs()), "outputs_after": len(b.get_outputs()),
                  "packed": len(pack), "total": total, "max_diff": mx}))
assert mx < 1e-4, mx
