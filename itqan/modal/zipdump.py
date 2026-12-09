# 9 Dec: يطبع معلومات آخر تسجيل وصل خادم التجربة (للتشخيص)
import modal, datetime
v = modal.Dict.from_name("itq-zipdump").get("last")
ts = int(v["sid"][1:]) / 1000
print("آخر جلسة:", datetime.datetime.utcfromtimestamp(ts + 3 * 3600).strftime("%H:%M:%S"), "كلمات", len(v["words"]), "ثوانٍ", len(v["pcm"]) / 32000, "سُمع", len(v["heard"]), v["words"][:4])
