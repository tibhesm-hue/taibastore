package com.istithkar.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import android.widget.RemoteViews
import java.util.Calendar

/* 11 Dec owner («أبي ويدجت كذا… المدينة والتاريخ والعدّاد والصلوات الست ونصف الليل والثلث الأخير»): أداة أوقات الصلاة الكبيرة بألوان استذكار */
class PrayerWidgetBig : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { refresh(c); Scheduler.schedule(c) }

    override fun onReceive(c: Context, i: Intent) { if (i.action == TICK) { try { refresh(c) } catch (e: Exception) {} } else super.onReceive(c, i) }

    companion object {
        private const val TICK = "com.istithkar.app.WTICK"
        /* تنبيه بلا إيقاظ الجوال: إن كانت الشاشة مطفأة وصل عند فتحها */
        private fun tick(c: Context, at: Long) {
            val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val pi = PendingIntent.getBroadcast(c, 91, Intent(c, PrayerWidgetBig::class.java).setAction(TICK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            try { if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExact(AlarmManager.RTC, at, pi) else am.set(AlarmManager.RTC, at, pi) } catch (e: Exception) {}
        }
        private val DAYS = arrayOf("الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت")
        private val KEYS = arrayOf("f", "s", "d", "a", "m", "i")
        private val NV = intArrayOf(R.id.n0, R.id.n1, R.id.n2, R.id.n3, R.id.n4, R.id.n5)
        private val TV = intArrayOf(R.id.t0, R.id.t1, R.id.t2, R.id.t3, R.id.t4, R.id.t5)
        private val HV = intArrayOf(R.id.h0, R.id.h1, R.id.h2, R.id.h3, R.id.h4, R.id.h5)
        private val AR = java.util.Locale("ar")
        fun ar(s: String): String = s /* 24 Dec owner: أرقام 0-9 في كل الأدوات */
        private fun hm(ms: Long): String { val x = Calendar.getInstance(); x.timeInMillis = ms; return ar("${x.get(Calendar.HOUR).let { if (it == 0) 12 else it }}:${String.format(java.util.Locale.US, "%02d", x.get(Calendar.MINUTE))}") }

        /* 24 Dec owner («اذا غيرت ما تغير كامل»): أندرويد لا يحمّل خط التطبيق داخل أدوات الشاشة الرئيسية، فتُرسم النصوص صوراً بخط النسخ (العدّاد المتحرك وحده بخط الجوال) */
        private var face: Typeface? = null
        private fun txt(c: Context, text: String, color: Int, size: Float = 60f): Bitmap {
            /* 24 Dec owner («خله أرقام انجليزية»): كل ما يُرسم في الأداة بأرقام 0-9 */
            val s = text.map { if (it in '\u0660'..'\u0669') ('0' + (it - '\u0660')) else it }.joinToString("")
            val f = face ?: (if (Build.VERSION.SDK_INT >= 26) c.resources.getFont(R.font.naskh_bold) else Typeface.DEFAULT_BOLD).also { face = it }
            val pt = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG); pt.typeface = f; pt.textSize = size; pt.color = color
            val fm = pt.fontMetrics
            val b = Bitmap.createBitmap(Math.ceil(pt.measureText(s).toDouble()).toInt() + 8, Math.ceil((fm.descent - fm.ascent).toDouble()).toInt(), Bitmap.Config.ARGB_8888)
            Canvas(b).drawText(s, 4f, -fm.ascent, pt)
            return b
        }

        /* نصف الليل والثلث الأخير في صورة واحدة، والمعدود إليه بخلفية غامقة */
        private fun night(c: Context, half: String, third: String, key: String, dark: Int, accent: Int): Bitmap {
            if (key != "h" && key != "t") return txt(c, "$half   ·   $third", dark)
            val parts = listOf(txt(c, half, if (key == "h") accent else dark), txt(c, third, if (key == "t") accent else dark))
            val pad = 18; val gap = 46; val h = parts.maxOf { it.height }
            val o = Bitmap.createBitmap(parts.sumOf { it.width } + pad * 4 + gap, h, Bitmap.Config.ARGB_8888)
            val cv = Canvas(o); val bg = Paint(Paint.ANTI_ALIAS_FLAG); bg.color = dark
            var right = o.width.toFloat()
            parts.forEachIndexed { i, b ->
                val left = right - b.width - pad * 2
                if (key == (if (i == 0) "h" else "t")) cv.drawRoundRect(left, 0f, right, h.toFloat(), 20f, 20f, bg)
                cv.drawBitmap(b, left + pad, 0f, null)
                right = left - gap
            }
            return o
        }

        /* fitEnd يُنزل الصورة العريضة لأسفل المربع؛ تُزاد ارتفاعاً بفراغ متساوٍ حتى تتوسّط مع العدّاد */
        private fun mid(b: Bitmap, ratio: Float): Bitmap {
            val h = Math.ceil((b.width / ratio).toDouble()).toInt()
            if (h <= b.height) return b
            val o = Bitmap.createBitmap(b.width, h, Bitmap.Config.ARGB_8888)
            Canvas(o).drawBitmap(b, 0f, (h - b.height) / 2f, null)
            return o
        }

        /* 12 Dec owner («حط أكثر من مقاس»): عريضة 5×2 مثل المتوسطة، وطويلة 4×5 مثل الكبيرة، وشريط 4×1 بالعدّاد فقط */
        fun refresh(c: Context) { draw(c, PrayerWidgetBig::class.java, false); draw(c, PrayerWidgetMid::class.java, true); draw(c, PrayerWidgetWide::class.java, true); draw(c, PrayerWidgetTall::class.java, false); draw(c, PrayerWidgetStrip::class.java, true, true) }
        fun draw(c: Context, cls: Class<*>, mid: Boolean, strip: Boolean = false) {
            val m = AppWidgetManager.getInstance(c)
            val ids = m.getAppWidgetIds(ComponentName(c, cls))
            if (ids.isEmpty()) return
            val rv = RemoteViews(c.packageName, R.layout.widget_prayer_big)
            rv.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, 2, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            val p = Prefs.load(c)
            if (p == null) { rv.setImageViewBitmap(R.id.b_label, txt(c, "افتح استذكار لتحديد موقعك", -1)); m.updateAppWidget(ids, rv); return }
            val now = System.currentTimeMillis(); val tz = p.tz
            val cal = Calendar.getInstance(); val fri = cal.get(Calendar.DAY_OF_WEEK) == Calendar.FRIDAY
            val d0 = PrayerCalc.dayTimes(now - Events.DAY, tz, p.wlat, p.wlng)
            val d1 = PrayerCalc.dayTimes(now, tz, p.wlat, p.wlng)
            val d2 = PrayerCalc.dayTimes(now + Events.DAY, tz, p.wlat, p.wlng)
            val ev = listOf("i" to d0["i"]!!, "f" to d1["f"]!!, "d" to d1["d"]!!, "a" to d1["a"]!!, "m" to d1["m"]!!, "i" to d1["i"]!!, "f" to d2["f"]!!)
            var prev: Pair<String, Long>? = null; var nxt: Pair<String, Long>? = null
            for (e in ev) { if (e.second <= now) prev = e else { nxt = e; break } }
            var mode = "to"; var k = nxt!!.first; var t = nxt.second
            if (prev != null) {
                /* 24 Dec owner («المعتبر عندنا مضى وقت… على طول يكتب مضى من الأذان»): لا «بقي على إقامة»؛ من الأذان يعدّ «مضى على أذان» 45 دقيقة. تنبيه الإقامة باقٍ */
                if (now < prev.second + 2700000L) { mode = "since"; k = prev.first; t = prev.second }
            }
            /* 15 Dec owner: بعد «مضى على أذان العشاء» يعدّ إلى منتصف الليل ثم الثلث الأخير ثم الفجر */
            var stNight = 0L
            if (mode == "to" && prev != null && prev.first == "i") {
                val mg0 = if (now < d1["f"]!!) d0["m"]!! else d1["m"]!!; val fj0 = if (now < d1["f"]!!) d1["f"]!! else d2["f"]!!; val nl0 = fj0 - mg0
                val hh = mg0 + nl0 / 2; val th = fj0 - nl0 / 3
                if (now < hh) { k = "h"; t = hh; stNight = prev.second + 2700000L } else if (now < th) { k = "t"; t = th; stNight = hh }
            }
            val nm = { key: String -> if (key == "d" && fri) "الجمعة" else Events.NM[key]!! }
            rv.setImageViewBitmap(R.id.b_label, mid(txt(c, (if (mode == "iq") "بقي على إقامة " else if (mode == "since") "مضى على أذان " else if (k == "h" || k == "t") "بقي على " else "بقي على أذان ") + nm(k), -1), 2.4f))
            /* 24 Dec owner («الرقم ما تعدل»): عدّاد أندرويد المتحرك يكتب بأرقام لغة الجوال؛ فصار يُرسم ساعات:دقائق ويتحدّث كل دقيقة */
            val span = if (mode == "since") now - t else t - now
            val mins = if (mode == "since") span / 60000L else (span + 59999L) / 60000L
            val cnt = "${mins / 60}:${String.format(java.util.Locale.US, "%02d", mins % 60)}"
            val wait = if (mode == "since") 60000L - span % 60000L else (span % 60000L).let { if (it == 0L) 60000L else it }
            tick(c, now + wait + 200L)
            val h = try { Hj.today() } catch (e: Exception) { null }
            val hs = if (h != null) "${h[2]}\u2009/\u2009${h[1]}\u2009/\u2009${h[0]} هـ" else ""
            val place = p.wpl.ifBlank { "" }
            /* أرقام عربية موحّدة في الأداة كلها */
            val hs2 = if (h != null) ar("${h[2]}\u2009/\u2009${h[1]}\u2009/\u2009${h[0]} هـ") else ""
            rv.setViewVisibility(R.id.b_city, if (place.isNotEmpty()) android.view.View.VISIBLE else android.view.View.GONE)
            /* 20 Dec owner: لمسة المدينة تعيد الأداة لموقعه الحقيقي؛ والحرارة فوق المدينة */
            /* 24 Dec owner: لمسة المدينة تحدّث الموقع الحقيقي في مكانها (LocTap) بلا فتح البرنامج */
            rv.setOnClickPendingIntent(R.id.b_city, PendingIntent.getActivity(c, 4, Intent(c, LocTap::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            val wt = try { Weather.text(c, p.wlat, p.wlng) } catch (e: Exception) { "" }
            rv.setViewVisibility(R.id.b_tmp, if (wt.isNotEmpty()) android.view.View.VISIBLE else android.view.View.GONE)
            /* 24 Dec owner: تصميم استذكار — التاريخ الهجري كبير وتحته اليوم والميلادي */
            /* 24 Dec owner («الخميس و15 رجب لازم يصير واضحات مرة، والميلادي تحته»): اسم اليوم ويوم الشهر الهجري بخط كبير */
            val HM = arrayOf("محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة")
            val dayName = DAYS[cal.get(Calendar.DAY_OF_WEEK) - 1]
            val hDate = if (h != null && h[1] in 1..12) dayName + " " + ar("${h[2]}") + " " + HM[h[1] - 1] else dayName
            val gDate = ar("${cal.get(Calendar.DAY_OF_MONTH)}\u2009/\u2009${cal.get(Calendar.MONTH) + 1}\u2009/\u2009${cal.get(Calendar.YEAR)} م")
            val T = Theme.of(p)
            Theme.apply(rv, T, R.id.w_bgi, R.id.w_bdi, intArrayOf(), intArrayOf(), R.id.b_pb, R.drawable.wbig_bg)
            val green = 0xFF05180E.toInt() /* 24 Dec owner («خلّ الخط أوضح»): حبر أغمق وأثقل خط */; val yellow = 0xFFF2C94C.toInt(); val white = 0xFFFFFFFF.toInt()
            val dark = if (T.gold) green else T.d
            val accent = if (T.gold) yellow else white
            /* لون البرنامج المختار يبقى: الرأس بفاتحه والبطاقة بغامقه */
            rv.setInt(R.id.b_hbg, "setColorFilter", if (T.gold) 0 else T.l)
            rv.setInt(R.id.b_cbg, "setColorFilter", if (T.gold) 0 else T.d)
            rv.setImageViewBitmap(R.id.b_d3, txt(c, hDate, dark)); rv.setImageViewBitmap(R.id.b_d2, txt(c, gDate, dark))
            if (place.isNotEmpty()) rv.setImageViewBitmap(R.id.b_d1, txt(c, place, dark))
            if (wt.isNotEmpty()) rv.setImageViewBitmap(R.id.b_tmp, txt(c, wt, dark))
            rv.setImageViewBitmap(R.id.b_chr, txt(c, cnt, accent, 160f))
            if (Build.VERSION.SDK_INT >= 31) try { rv.setColorStateList(R.id.b_pb, "setProgressTintList", ColorStateList.valueOf(accent)) } catch (e: Throwable) {}
            val hl = if (k == "h" || k == "t") "" else if (mode != "to") k else nxt.first
            for (j in 0 until 6) {
                val key = KEYS[j]; val on = key == hl
                /* 24 Dec owner («ابنه»): وقت الصلاة القادمة ملتصق بالمستطيل الذي فوقه، والبقية متلاصقة */
                rv.setImageViewResource(HV[j], if (on) R.drawable.wcell_on else R.drawable.wcell_off)
                rv.setInt(HV[j], "setColorFilter", if (on && !T.gold) dark else 0)
                val col = if (on) accent else dark
                rv.setImageViewBitmap(NV[j], txt(c, nm(key), col)); rv.setImageViewBitmap(TV[j], txt(c, hm(d1[key]!!), col))
            }
            /* نصف الليل والثلث الأخير: بين مغرب الليلة وفجر الغد */
            val mg = if (now < d1["f"]!!) d0["m"]!! else d1["m"]!!; val fj = if (now < d1["f"]!!) d1["f"]!! else d2["f"]!!; val n = fj - mg
            /* 24 Dec owner («ابنه»): ما يعدّ إليه الشريط (نصف الليل أو الثلث الأخير) هو المظلَّل */
            rv.setImageViewBitmap(R.id.b_night, night(c, "نصف الليل ${hm(mg + n / 2)}", "الثلث الأخير ${hm(fj - n / 3)}", k, dark, accent))
            /* 11 Dec owner («ماذا تعرض الأداة؟»): ما يختاره في المزيد */
            val wg = p.wg; fun on(k: String) = wg.optInt(k, 1) == 1
            val G = android.view.View.GONE; val Vv = android.view.View.VISIBLE
            rv.setViewVisibility(R.id.b_cd, if (on("c")) Vv else G)
            rv.setViewVisibility(R.id.b_dt, if (on("d") && !strip) Vv else G)
            rv.setViewVisibility(R.id.b_row, if (on("t") && !strip) Vv else G)
            rv.setViewVisibility(R.id.b_tmp, if (on("d") && wt.isNotEmpty()) Vv else G)
            rv.setViewVisibility(R.id.b_night, if (on("n")) Vv else G)
            rv.setViewVisibility(R.id.b_nt, if (!strip && (on("n") || (on("d") && wt.isNotEmpty()))) Vv else G)
            /* 11 Dec owner («خط تحت… ينقص كم باقي على الأذان»): شريط يقصر كلما قرب الأذان */
            val st0 = if (mode == "iq") (t - p.iqMin(k) * 60000L) else if (stNight > 0L) stNight else (prev?.second ?: (t - 6 * 3600000L))
            val fr = if (mode == "since") (1.0 - (now - t).toDouble() / 2700000.0).coerceIn(0.0, 1.0) else if (t > st0) ((t - now).toDouble() / (t - st0)).coerceIn(0.0, 1.0) else 0.0
            rv.setProgressBar(R.id.b_pb, 1000, (fr * 1000).toInt(), false)
            rv.setViewVisibility(R.id.b_pb, if (on("c") && on("p")) Vv else G)
            val ex = ArrayList<String>()
            if (on("z")) { if (now >= d1["f"]!! && now < d1["d"]!!) ex.add("📿 وقت أذكار الصباح") else if (now >= d1["a"]!! && now < d1["i"]!!) ex.add("📿 وقت أذكار المساء") }
            if (ex.isNotEmpty()) rv.setImageViewBitmap(R.id.b_extra, txt(c, ex.joinToString("   ·   "), dark))
            rv.setViewVisibility(R.id.b_extra, if (ex.isEmpty() || strip) G else Vv)
            /* 24 Dec owner («سطر التنبيهات ورد ولا ما ورد»): سطر الوِرد. ما أرسلته الصفحة أمس لا يُعرض على أنه تمّ اليوم */
            val dayNow = "${cal.get(Calendar.YEAR)}-${cal.get(Calendar.MONTH) + 1}-${cal.get(Calendar.DAY_OF_MONTH)}"
            val stale = p.wsd.isNotBlank() && p.wsd != dayNow
            val done = !stale && p.ws.startsWith("✅")
            val status = if (done) "تمّ ✓" else if (!stale && p.ws.contains("وِردان")) "بقي وِردان" else if (!stale && p.ws.contains("أوراد")) p.ws.removePrefix("📖 ").removeSuffix(" اليوم").replace("بقي عليك", "بقي") else "لم يُقرأ بعد"
            val sc = if (done) 0xFF1E8E4E.toInt() else 0xFFC0392B.toInt()
            rv.setImageViewBitmap(R.id.b_wl, txt(c, "وِرد اليوم", dark)); rv.setImageViewBitmap(R.id.b_ws, txt(c, status, sc))
            rv.setInt(R.id.b_dot, "setColorFilter", sc)
            rv.setViewVisibility(R.id.b_wrd, if (on("w") && p.ws.isNotBlank() && !strip) Vv else G)
            m.updateAppWidget(ids, rv)
        }
    }
}
class PrayerWidgetWide : AppWidgetProvider() { override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { PrayerWidgetBig.refresh(c); Scheduler.schedule(c) } }
class PrayerWidgetTall : AppWidgetProvider() { override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { PrayerWidgetBig.refresh(c); Scheduler.schedule(c) } }
class PrayerWidgetStrip : AppWidgetProvider() { override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { PrayerWidgetBig.refresh(c); Scheduler.schedule(c) } }
class PrayerWidgetMid : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { PrayerWidgetBig.refresh(c); Scheduler.schedule(c) }
}
