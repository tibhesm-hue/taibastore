# 10 Dec owner («خلى النسبة 70… من 69 وتحت يوقف المقطع… كله أحمر بدل برتقالي… أقل من 70 لا تحط نسبة»): تُطبَّق مرة واحدة على صفحة الطلاب rec/index.html
import io
s = io.open("index.html", encoding="utf8").read()


def R(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, (c, a[:70])
    s = s.replace(a, b)


# حدّ القبول 70: من 70 وفوق تُحتسب، ومن 69 وتحت تُحذف (كان 60)
R('else if(pc<=60)st="🔁"', 'else if(pc<70)st="🔁"')
R('}else if(pc<=60){x2.font="54px sans-serif"', '}else if(pc<70){x2.font="54px sans-serif"')
R('var key="n";if(it.pc>60){', 'var key="n";if(it.pc>=70){')
R('L.pc==null||L.pc>60)return;', 'L.pc==null||L.pc>=70)return;')
R('المرة التي تُرفض (60% فما دون) تُراجَع برأي ثانٍ من نموذج القرآن قبل حذفها؛ فإن قبلها النموذج (فوق 60%)', 'المرة التي تُرفض (69% فما دون؛ كان 60 وصار 70 في 10 Dec) تُراجَع برأي ثانٍ من نموذج القرآن قبل حذفها؛ فإن قبلها النموذج (70% فأكثر)')
R('if(!QMON&&it.pc<=60&&HKON&&REXP&&it.b)', 'if(!QMON&&it.pc<70&&HKON&&REXP&&it.b)')
R('if(c2.pc>60){it.pc=c2.pc;', 'if(c2.pc>=70){it.pc=c2.pc;')
R('pc>70?"#F2C200":pc>60?"#E8772E":"#C0392B"', 'pc>70?"#F2C200":pc>=70?"#E8772E":"#C0392B"')
R('C.pc>=60?"#BA7517":"#C0392B"', 'C.pc>=70?"#BA7517":"#C0392B"')
R('pc>=60?"#BA7517":"#C0392B"', 'pc>=70?"#BA7517":"#C0392B"')
# أقل من 70: لا تُعرض نسبة، أحمر فقط
R("""'+st+'</div><div style="font-size:12px;opacity:.9">'+pc+'%</div>')""", """'+st+'</div>'+(pc<70?'':'<div style="font-size:12px;opacity:.9">'+pc+'%</div>'))""")
R("""ما كانت مضبوطة ('+it.pc+'%)</b>""", """ما كانت مضبوطة</b>""")
R("""<div class="num" dir="ltr">'+C.pc+'%</div>""", """<div class="num" dir="ltr">'+(C.pc<70?'🔁':C.pc+'%')+'</div>""")
R("""<div class="num" dir="ltr">'+pc+'%</div>""", """<div class="num" dir="ltr">'+(pc<70?'🔁':pc+'%')+'</div>""")
R('msg+="<br>تطابق القراءة: "+c.pc+"%";', 'if(c.pc>=70)msg+="<br>تطابق القراءة: "+c.pc+"%";')
R('x2.font="28px sans-serif";x2.fillText(pc+"%",W/2,H-12)', 'x2.font="28px sans-serif";if(pc>=70)x2.fillText(pc+"%",W/2,H-12)')
R('try{if(!ZDBG)hmSt("النسبة "+pc+"٪");', 'try{if(!ZDBG)hmSt(pc<70?"أعد القراءة":"النسبة "+pc+"٪");')
# كل العلامات أحمر بدل البرتقالي
R('.mvu{color:#854F0B!important;background:#FAEEDA!important}', '.mvu{color:#A32D2D!important;background:#FCEBEB!important}')
R('.mvp{border-bottom:3px solid #BA7517;line-height:1.5}', '.mvp{border-bottom:3px solid #C0392B;line-height:1.5}')
R('.mvh{border-bottom:3px solid #BA7517;line-height:1.5}', '.mvh{border-bottom:3px solid #C0392B;line-height:1.5}')
R('<div style="font-weight:700;color:#854F0B;font-size:17px">الحركات: ', '<div style="font-weight:700;color:#A32D2D;font-size:17px">الحركات: ')
R('<div style="background:#FAEEDA;border-radius:8px;padding:10px 12px;margin-top:8px"><div style="font-size:22px;line-height:1.9">', '<div style="background:#FCEBEB;border-radius:8px;padding:10px 12px;margin-top:8px"><div style="font-size:22px;line-height:1.9">')
io.open("index.html", "w", encoding="utf8").write(s)
print("ok")
