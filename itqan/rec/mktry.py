# 10 Dec: صفحة تجربة المالك rec/try.html = صفحة الطلاب rec/index.html (وفيها Tilawa منذ ن173) مع: رقم نسخة التجربة،
# وسطر تشخيص مفصّل، وحفظ تسجيل المالك (علامة ownrTRY1) لاختبار الحركات. صفحة الطلاب لا تُمسّ.
import io
s = io.open("index.html", encoding="utf8").read()


def rep(a, b, n=1):
    global s
    assert s.count(a) >= 1, a[:60]
    s = s.replace(a, b, n)


rep('VER="ن174"', 'VER="تجربة ت10"')
rep('var ZDBG=false,', 'var ZDBG=true,')
rep('body:wav16(p),signal:ac.signal', 'body:owWav(p),signal:ac.signal')
io.open("try.html", "w", encoding="utf8").write(s)
print("ok", len(s))
