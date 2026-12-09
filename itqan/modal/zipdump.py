# 9 Dec: يقرأ تقرير تحليل آخر تسجيل حُفظ من صفحة التجربة (يعمل على Modal)
import modal
print(modal.Function.from_name("itq-zip", "analyze").remote())
