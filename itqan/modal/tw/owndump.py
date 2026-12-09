# 10 Dec: يكتب تسجيلات المالك المحفوظة من مربع التجربة (itq-own) ملفات wav
import modal
D = modal.Dict.from_name("itq-own", create_if_missing=True)
ks = sorted(D.keys())
print("own n=", len(ks), ks[-6:])
for k in ks[-8:]:
    open("own_%s.wav" % k, "wb").write(D.get(k))
