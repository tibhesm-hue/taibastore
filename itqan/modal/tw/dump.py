# 10 Dec: يكتب فاتحة المالك المحفوظة ملف wav لاختبار Tilawa
import modal, wave
v = modal.Dict.from_name("itq-zipdump").get("owner_fatiha")
w = wave.open("owner.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(v["pcm"]); w.close()
print("owner.wav", len(v["pcm"]) / 32000, "s")
