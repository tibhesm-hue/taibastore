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

        /* 25 Dec owner («يصير لونين ويتناقص»، «بقي لا تصغرها»): قطعة من الشريط تبدأ عند a وتنتهي عند b من عرضه؛
           ما قبل done ذهبي وكتابته غامقة، وما بعده غامق وكتابته فاتحة */
        private class Band(val aspect: Float, val done: Float, val gold: Int, val dark: Int, val light: Int)
        private fun font(c: Context): Typeface = face ?: (if (Build.VERSION.SDK_INT >= 26) c.resources.getFont(R.font.naskh_bold) else Typeface.DEFAULT_BOLD).also { face = it }
        private fun piece(bd: Band, a: Float, b: Float, text: String, pt: Paint, x: (Float, String) -> Float, y: Float, text2: String? = null, y2: Float = 0f): Bitmap {
            val w = Math.round(100f * bd.aspect * (b - a)).coerceAtLeast(10)
            val o = Bitmap.createBitmap(w, 100, Bitmap.Config.ARGB_8888); val cv = Canvas(o)
            val cut = w * ((bd.done - a) / (b - a)).coerceIn(0f, 1f)
            val bg = Paint()
            for (left in booleanArrayOf(true, false)) {
                cv.save()
                if (left) cv.clipRect(0f, 0f, cut, 100f) else cv.clipRect(cut, 0f, w.toFloat(), 100f)
                bg.color = if (left) bd.gold else bd.dark; cv.drawRect(0f, 0f, w.toFloat(), 100f, bg)
                pt.color = if (left) bd.dark else bd.light; cv.drawText(text, x(w.toFloat(), text), y, pt)
                if (text2 != null) cv.drawText(text2, x(w.toFloat(), text2), y2, pt)
                cv.restore()
            }
            return o
        }
        private const val CUT_S = 0.48f
        private const val SLICES = 32
        private val GL = intArrayOf(R.id.gl0, R.id.gl1, R.id.gl2, R.id.gl3, R.id.gl4, R.id.gl5, R.id.gl6, R.id.gl7, R.id.gl8, R.id.gl9, R.id.gl10, R.id.gl11, R.id.gl12, R.id.gl13, R.id.gl14, R.id.gl15, R.id.gl16, R.id.gl17, R.id.gl18, R.id.gl19, R.id.gl20, R.id.gl21, R.id.gl22, R.id.gl23, R.id.gl24, R.id.gl25, R.id.gl26, R.id.gl27, R.id.gl28, R.id.gl29, R.id.gl30, R.id.gl31)
        private val GS = intArrayOf(R.id.gs0, R.id.gs1, R.id.gs2, R.id.gs3, R.id.gs4, R.id.gs5, R.id.gs6, R.id.gs7, R.id.gs8, R.id.gs9, R.id.gs10, R.id.gs11, R.id.gs12, R.id.gs13, R.id.gs14, R.id.gs15, R.id.gs16, R.id.gs17, R.id.gs18, R.id.gs19, R.id.gs20, R.id.gs21, R.id.gs22, R.id.gs23, R.id.gs24, R.id.gs25, R.id.gs26, R.id.gs27, R.id.gs28, R.id.gs29, R.id.gs30, R.id.gs31)
        /* عدّاد النظام يكتب علامة السالب قبل الموعد، وخط «wspacer» يجعلها عريضة والأرقام بلا عرض؛ يُتحقق أن لغة الجوال تكتب العلامة فعلاً */
        private fun sysBar(): Boolean = Build.VERSION.SDK_INT >= 26 && try {
            val r = android.content.res.Resources.getSystem(); val id = r.getIdentifier("negative_duration", "string", "android")
            id != 0 && r.getString(id, "0").any { it in "-\u2212\u2010\u2011\u2012\u2013\u2014\u2015\uFE63\uFF0D" }
        } catch (e: Exception) { false }

        /* 26 Dec owner («إذا كبر ما يجي منمط»): الحروف بنسبتها الأصلية دائماً؛ إن ضاق العرض وزادت الأداة طولاً انقسمت العبارة سطرين */
        private fun words(c: Context, bd: Band, a: Float, text: String): Bitmap {
            val pt = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG); pt.typeface = font(c); pt.textSize = 62f
            val room = 100f * bd.aspect * (1f - a) - 16f
            val right = { w: Float, s: String -> w - 8f - pt.measureText(s) }
            val one = minOf(62f, 62f * room / pt.measureText(text))
            val w = text.split(' ')
            if (one < 40f && w.size > 1) {
                var l1 = text; var l2 = ""; var best = Float.MAX_VALUE
                for (i in 1 until w.size) {
                    val x = w.subList(0, i).joinToString(" "); val y = w.subList(i, w.size).joinToString(" ")
                    val m = maxOf(pt.measureText(x), pt.measureText(y))
                    if (m < best) { best = m; l1 = x; l2 = y }
                }
                val two = minOf(36f, 62f * room / best)
                if (two > one) {
                    pt.textSize = two; val fm = pt.fontMetrics; val mid = -(fm.ascent + fm.descent) / 2f
                    return piece(bd, a, 1f, l1, pt, right, 28f + mid, l2, 72f + mid)
                }
            }
            pt.textSize = one; val fm = pt.fontMetrics
            return piece(bd, a, 1f, text, pt, right, 50f - (fm.ascent + fm.descent) / 2f)
        }

        /* نسبة عرض الشريط إلى ارتفاعه على هذا الجوال، حتى لا تنمطّ الحروف */
        private fun aspect(m: AppWidgetManager, id: Int, weights: Float): Float {
            val o = m.getAppWidgetOptions(id)
            val w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH); val h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
            return if (w <= 0 || h <= 6) 9f else (w / ((h - 6) * 2.7f / weights)).coerceIn(2f, 16f)
        }

        /* 25 Dec owner («نعم»): في «مضى» خانة الصلاة بلونين مثل الشريط: الذهبي من اليسار بقدر ما مضى، والكتابة تنعكس عنده */
        private fun twoCell(c: Context, wDp: Float, hDp: Float, done: Float, gold: Int, dark: Int, light: Int, name: String, time: String): Bitmap {
            val k = 3f
            val w = Math.round(wDp * k).coerceAtLeast(30); val h = Math.round(hDp * k).coerceAtLeast(30)
            val o = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); val cv = Canvas(o)
            val shape = android.graphics.Path(); val r = 12f * k
            shape.addRoundRect(android.graphics.RectF(0f, 0f, w.toFloat(), h.toFloat()), floatArrayOf(0f, 0f, 0f, 0f, r, r, r, r), android.graphics.Path.Direction.CW)
            cv.clipPath(shape)
            val cut = w * done.coerceIn(0f, 1f)
            val top = 2f * k; val room = h - 3f * k
            val bg = Paint(); val bp = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
            fun fit(b: Bitmap, y: Float, bh: Float) {
                val sc = minOf(w / b.width.toFloat(), bh / b.height)
                val dw = b.width * sc; val dh = b.height * sc; val x0 = (w - dw) / 2f; val y0 = y + (bh - dh) / 2f
                cv.drawBitmap(b, null, android.graphics.RectF(x0, y0, x0 + dw, y0 + dh), bp)
            }
            for (left in booleanArrayOf(true, false)) {
                cv.save()
                if (left) cv.clipRect(0f, 0f, cut, h.toFloat()) else cv.clipRect(cut, 0f, w.toFloat(), h.toFloat())
                bg.color = if (left) gold else dark; cv.drawRect(0f, 0f, w.toFloat(), h.toFloat(), bg)
                val col = if (left) dark else light
                fit(txt(c, name, col), top, room / 2.2f); fit(txt(c, time, col), top + room / 2.2f, room * 1.2f / 2.2f)
                cv.restore()
            }
            return o
        }

        /* الاسم فوق وقيمته تحته بخط أكبر، في صورة واحدة بلا فراغ */
        private fun stack(c: Context, name: String, value: String, color: Int): Bitmap {
            val a = txt(c, name, color, 54f); val b = txt(c, value, color, 74f); val cut = 14
            val o = Bitmap.createBitmap(maxOf(a.width, b.width), a.height + b.height - cut, Bitmap.Config.ARGB_8888)
            val cv = Canvas(o)
            cv.drawBitmap(a, (o.width - a.width) / 2f, 0f, null)
            cv.drawBitmap(b, (o.width - b.width) / 2f, (a.height - cut).toFloat(), null)
            return o
        }

        /* 25 Dec owner («خلها مثل الكبسولة خلفية ملونة على حسب البرد»، «نعم»): الحرارة أيقونة ورقم أبيض، ولون الكبسولة حسب الدرجة */
        private fun gauge(c: Context, wt: String, night: Boolean): Bitmap {
            val v = wt.substringBefore(' ').map { if (it in '\u0660'..'\u0669') ('0' + (it - '\u0660')) else it }.joinToString("")
            val d = wt.substringAfter(' ', "")
            val t = v.filter { it.isDigit() || it == '-' }.toIntOrNull() ?: 0
            val e = if (d.contains("عاصفة")) "⛈️" else if (d.contains("مطر") || d.contains("رذاذ")) "🌧️" else if (d.contains("ثلج")) "❄️" else if (d.contains("ضباب")) "🌫️" else if (d.contains("غائم")) "⛅" else if (night) "🌙" else "☀️"
            return txt(c, "$e $v", -1, 72f)
        }

        /* سطر تنبيه «زادي»: الوقت واسم البند يميناً و«افتح» يساراً */
        private fun remind(c: Context, time: String, name: String, open: String, color: Int): Bitmap {
            val a = txt(c, "⏰ $time", color, 56f); val b = txt(c, if (name.length > 28) name.take(27) + "…" else name, color, 56f); val g = txt(c, open, color, 48f)
            val w = maxOf(1000, a.width + b.width + g.width + 90); val h = maxOf(a.height, b.height)
            val o = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); val cv = Canvas(o)
            cv.drawBitmap(a, (w - a.width - 20).toFloat(), 0f, null)
            cv.drawBitmap(b, (w - a.width - b.width - 40).toFloat(), 0f, null)
            cv.drawBitmap(g, 20f, (h - g.height) / 2f, null)
            return o
        }

        /* 12 Dec owner («حط أكثر من مقاس»): عريضة 5×2 مثل المتوسطة، وطويلة 4×5 مثل الكبيرة، وشريط 4×1 بالعدّاد فقط */
        /* 1 Jan: إن تعذّر رسم أداة بالشريط الجديد رُسمت بالطريقة السابقة، ولا يوقف تعذّرُ أداةٍ غيرَها */
        private fun safe(c: Context, cls: Class<*>, mid: Boolean, strip: Boolean = false) { try { draw(c, cls, mid, strip) } catch (e: Exception) { try { draw(c, cls, mid, strip, false) } catch (e2: Exception) {} } }
        fun refresh(c: Context) { safe(c, PrayerWidgetBig::class.java, false); safe(c, PrayerWidgetMid::class.java, true); safe(c, PrayerWidgetWide::class.java, true); safe(c, PrayerWidgetTall::class.java, false); safe(c, PrayerWidgetStrip::class.java, true, true) }
        fun draw(c: Context, cls: Class<*>, mid: Boolean, strip: Boolean = false, sys: Boolean = true) {
            val m = AppWidgetManager.getInstance(c)
            val ids = m.getAppWidgetIds(ComponentName(c, cls))
            if (ids.isEmpty()) return
            val rv = RemoteViews(c.packageName, R.layout.widget_prayer_big)
            rv.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, 2, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            val p = Prefs.load(c)
            if (p == null) { rv.setImageViewBitmap(R.id.b_label, words(c, Band(9f, 0f, 0, 0xFF3A2B0E.toInt(), -1), 0f, "افتح استذكار لتحديد موقعك")); m.updateAppWidget(ids, rv); return }
            val now = System.currentTimeMillis(); val tz = p.tz
            val cal = Calendar.getInstance(); val fri = cal.get(Calendar.DAY_OF_WEEK) == Calendar.FRIDAY
            val d0 = PrayerCalc.dayTimes(now - Events.DAY, tz, p.wlat, p.wlng)
            val d1 = PrayerCalc.dayTimes(now, tz, p.wlat, p.wlng)
            val d2 = PrayerCalc.dayTimes(now + Events.DAY, tz, p.wlat, p.wlng)
            val ev = listOf("i" to d0["i"]!!, "f" to d1["f"]!!, "s" to d1["s"]!!, "d" to d1["d"]!!, "a" to d1["a"]!!, "m" to d1["m"]!!, "i" to d1["i"]!!, "f" to d2["f"]!!)
            var prev: Pair<String, Long>? = null; var nxt: Pair<String, Long>? = null
            for (e in ev) { if (e.second <= now) prev = e else { nxt = e; break } }
            var mode = "to"; var k = nxt!!.first; var t = nxt.second
            if (prev != null) {
                /* 24 Dec owner («المعتبر عندنا مضى وقت… على طول يكتب مضى من الأذان»): لا «بقي على إقامة»؛ من الأذان يعدّ «مضى على أذان» 45 دقيقة. تنبيه الإقامة باقٍ */
                if (prev.first != "s" && now < prev.second + 2700000L) /* 25 Dec owner («وراك طمرت الشروق»): الشروق ليس أذاناً */ { mode = "since"; k = prev.first; t = prev.second }
            }
            /* 15 Dec owner: بعد «مضى على أذان العشاء» يعدّ إلى منتصف الليل ثم الثلث الأخير ثم الفجر */
            var stNight = 0L
            if (mode == "to" && prev != null && prev.first == "i") {
                val mg0 = if (now < d1["f"]!!) d0["m"]!! else d1["m"]!!; val fj0 = if (now < d1["f"]!!) d1["f"]!! else d2["f"]!!; val nl0 = fj0 - mg0
                val hh = mg0 + nl0 / 2; val th = fj0 - nl0 / 3
                if (now < hh) { k = "h"; t = hh; stNight = prev.second + 2700000L } else if (now < th) { k = "t"; t = th; stNight = hh }
            }
            val nm = { key: String -> if (key == "d" && fri) "الجمعة" else Events.NM[key]!! }
            val title = (if (mode == "iq") "بقي على إقامة " else if (mode == "since") "مضى على أذان " else if (k == "h" || k == "t" || k == "s") "بقي على " else "بقي على أذان ") + nm(k)
            /* الخط والنصوص تتحدّث كل دقيقة */
            val span = if (mode == "since") now - t else t - now
            /* العدّاد يتحرك من نفسه؛ التحديث كل دقيقة للشريط والعبارة */
            val wait = if (mode == "since") 60000L - span % 60000L else (span % 60000L).let { if (it == 0L) 60000L else it }
            tick(c, now + wait + 200L)
            val h = try { Hj.today() } catch (e: Exception) { null }
            val hs = if (h != null) "${h[2]}\u2009/\u2009${h[1]}\u2009/\u2009${h[0]} هـ" else ""
            val place = p.wpl.ifBlank { "" }
            /* أرقام عربية موحّدة في الأداة كلها */
            val hs2 = if (h != null) ar("${h[2]}\u2009/\u2009${h[1]}\u2009/\u2009${h[0]} هـ") else ""
            rv.setViewVisibility(R.id.b_city, if (place.isNotEmpty()) android.view.View.VISIBLE else android.view.View.GONE)
            /* 20 Dec owner: لمسة المدينة تعيد الأداة لموقعه الحقيقي؛ و25 Dec («ابنه»): الحرارة كبسولة تحت المدينة لا مربع في الصف السفلي */
            /* 24 Dec owner: لمسة المدينة تحدّث الموقع الحقيقي في مكانها (LocTap) بلا فتح البرنامج */
            rv.setOnClickPendingIntent(R.id.b_city, PendingIntent.getActivity(c, 4, Intent(c, LocTap::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            val wt = try { Weather.text(c, p.wlat, p.wlng) } catch (e: Exception) { "" }
            /* 24 Dec owner: تصميم استذكار — التاريخ الهجري كبير وتحته اليوم والميلادي */
            /* 24 Dec owner («الخميس و15 رجب لازم يصير واضحات مرة، والميلادي تحته»): اسم اليوم ويوم الشهر الهجري بخط كبير */
            val HM = arrayOf("محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة")
            val dayName = DAYS[cal.get(Calendar.DAY_OF_WEEK) - 1]
            val hDate = if (h != null && h[1] in 1..12) dayName + " " + ar("${h[2]}") + " " + HM[h[1] - 1] else dayName
            val gDate = ar("${cal.get(Calendar.DAY_OF_MONTH)}\u2009/\u2009${cal.get(Calendar.MONTH) + 1}\u2009/\u2009${cal.get(Calendar.YEAR)} م")
            val T = Theme.of(p)
            Theme.apply(rv, T, R.id.w_bgi, R.id.w_bdi, intArrayOf(), intArrayOf(), 0, R.drawable.wbig_bg)
            val green = 0xFF3B2A08.toInt() /* 24 Dec owner («خلّ الخط أوضح»): حبر أغمق وأثقل خط */; val yellow = 0xFFF6DC8E.toInt(); val white = 0xFFFFFFFF.toInt()
            val dark = if (T.gold) green else T.d
            val accent = if (T.gold) yellow else white
            /* لون البرنامج المختار يبقى: الرأس بفاتحه والبطاقة بغامقه */
            rv.setInt(R.id.b_hbg, "setColorFilter", if (T.gold) 0 else T.l)
            rv.setImageViewBitmap(R.id.b_d3, txt(c, hDate, dark)); rv.setImageViewBitmap(R.id.b_d2, txt(c, gDate, dark))
            if (place.isNotEmpty()) rv.setImageViewBitmap(R.id.b_d1, txt(c, place, dark))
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
            /* 24 Dec owner («ابنه»): لكلٍّ منهما مربع؛ والمعدود إليه غامق */
            listOf(Triple(R.id.b_night, "h", "منتصف الليل" to hm(mg + n / 2)), Triple(R.id.b_third, "t", "الثلث الأخير" to hm(fj - n / 3))).forEach { (id, key, v) ->
                val sel = k == key
                rv.setInt(id, "setBackgroundResource", if (sel) R.drawable.wbox_d else R.drawable.wbox_w)
                /* 25 Dec owner («لون الايموج ما يوافق لون المختار»): المربع المحدد يأخذ غامق اللون المختار */
                if (Build.VERSION.SDK_INT >= 31) try { rv.setColorStateList(id, "setBackgroundTintList", if (sel) ColorStateList.valueOf(dark) else null) } catch (e: Throwable) {}
                rv.setImageViewBitmap(id, stack(c, v.first, v.second, if (sel) accent else dark))
            }
            if (wt.isNotEmpty()) {
                rv.setImageViewBitmap(R.id.b_tmp, gauge(c, wt, now < d1["s"]!! || now >= d1["m"]!!))
                val deg = wt.substringBefore(' ').mapNotNull { if (it in '\u0660'..'\u0669') '0' + (it - '\u0660') else if (it.isDigit() || it == '-') it else null }.joinToString("").toIntOrNull() ?: 0
                rv.setInt(R.id.b_tmp, "setBackgroundResource", if (deg <= 10) R.drawable.wpill_t0 else if (deg <= 18) R.drawable.wpill_t1 else if (deg <= 28) R.drawable.wpill_t2 else if (deg <= 38) R.drawable.wpill_t3 else R.drawable.wpill_t4)
            }
            /* 11 Dec owner («ماذا تعرض الأداة؟»): ما يختاره في المزيد */
            val wg = p.wg; fun on(k: String) = wg.optInt(k, 1) == 1
            val G = android.view.View.GONE; val Vv = android.view.View.VISIBLE
            rv.setViewVisibility(R.id.b_cd, if (on("c")) Vv else G)
            rv.setViewVisibility(R.id.b_dt, if (on("d") && !strip) Vv else G)
            rv.setViewVisibility(R.id.b_row, if (on("t") && !strip) Vv else G)
            rv.setViewVisibility(R.id.b_nt, if (!strip && (on("n") || (on("w") && p.ws.isNotBlank()))) Vv else G)
            rv.setViewVisibility(R.id.b_night, if (on("n")) Vv else G)
            rv.setViewVisibility(R.id.b_third, if (on("n")) Vv else G)
            rv.setViewVisibility(R.id.b_tmp, if (on("d") && wt.isNotEmpty()) Vv else G)
            /* 11 Dec owner («خط تحت… ينقص كم باقي على الأذان»): شريط يقصر كلما قرب الأذان */
            val st0 = if (mode == "iq") (t - p.iqMin(k) * 60000L) else if (stNight > 0L) stNight else (prev?.second ?: (t - 6 * 3600000L))
            val fr = if (mode == "since") ((now - t).toDouble() / 2700000.0).coerceIn(0.0, 1.0) else if (t > st0) ((t - now).toDouble() / (t - st0)).coerceIn(0.0, 1.0) else 0.0
            /* الشريط: الذهبي يزحف مكان الغامق بقدر ما مضى */
            var weights = 2.7f
            /* سطر الأذكار وسطور «زادي» تأخذ من الارتفاع أيضاً فتُحسب */
            if (!strip && on("z") && ((now >= d1["f"]!! && now < d1["d"]!!) || (now >= d1["a"]!! && now < d1["i"]!!))) weights += 0.9f
            if (!strip) {
                val nm0 = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
                val st = p.wsd.isNotBlank() && p.wsd != "${cal.get(Calendar.YEAR)}-${cal.get(Calendar.MONTH) + 1}-${cal.get(Calendar.DAY_OF_MONTH)}"
                weights += minOf(3, (0 until p.zr.length()).mapNotNull { p.zr.optJSONObject(it) }.count { it.optInt("m", 1440) <= nm0 && !(it.optBoolean("ok") && !st) }).toFloat()
            }
            if (on("d") && !strip) weights += 3f
            if (on("t") && !strip) weights += 3.1f
            if (!strip && (on("n") || (on("w") && p.ws.isNotBlank()))) weights += 1.8f
            val passed = if (!on("p")) 0f else if (mode == "since") fr.toFloat() else (1.0 - fr).toFloat()
            val bd = Band(aspect(m, ids[0], weights), passed, if (T.gold) 0xFFE2B446.toInt() else T.l, dark, if (T.gold) 0xFFFFF0BE.toInt() else white)
            /* 1 Jan owner («شريط التناقص غير متوافق»): الشريط كان ينتظر تنبيه الدقيقة من التطبيق فيتأخر؛ الآن يكشفه عدّاد النظام قطعةً قطعة في وقتها، والتطبيق يضبط المواعيد فقط */
            val el = android.os.SystemClock.elapsedRealtime()
            val a0 = if (mode == "since") t else st0
            val len = if (mode == "since") 2700000L else (t - st0)
            val at = { done: Float -> el + (a0 + (done.toDouble() * len).toLong() - now) }
            val none = { _: Float, _: String -> 0f }
            rv.setChronometerCountDown(R.id.b_clk, mode != "since")
            rv.setChronometer(R.id.b_clk, if (mode == "since") el - (now - t) else el + (t - now), null, true)
            if (on("p") && sys && sysBar()) {
                val dk = Band(bd.aspect, 0f, bd.gold, bd.dark, bd.light); val gl = Band(bd.aspect, 1f, bd.gold, bd.dark, bd.light)
                rv.setImageViewBitmap(R.id.b_chr, piece(dk, 0f, CUT_S, "", Paint(), none, 0f)); rv.setTextColor(R.id.b_clk, bd.light)
                rv.setImageViewBitmap(R.id.b_chr2, piece(gl, 0f, CUT_S, "", Paint(), none, 0f)); rv.setTextColor(R.id.b_clk2, bd.dark)
                rv.setChronometerCountDown(R.id.b_clk2, mode != "since")
                rv.setChronometer(R.id.b_clk2, if (mode == "since") el - (now - t) else el + (t - now), null, true)
                rv.setChronometer(R.id.b_gsp, at(CUT_S / 2f), null, true)
                rv.setViewVisibility(R.id.b_gov, Vv)
                rv.setImageViewBitmap(R.id.b_label, words(c, dk, CUT_S, title))
                val g = words(c, gl, CUT_S, title)
                for (i in 0 until SLICES) { rv.setImageViewBitmap(GL[i], g); rv.setChronometer(GS[i], at(CUT_S + (1f - CUT_S) * (i + 0.5f) / SLICES), null, true) }
                rv.setViewVisibility(R.id.b_sl, Vv)
            } else {
                /* الأجهزة التي لا تدعم ذلك: خلفية العدّاد لون واحد (الأكثر) والشريط يرسمه التطبيق كما كان */
                val gd = bd.done >= CUT_S / 2f
                rv.setImageViewBitmap(R.id.b_chr, piece(Band(bd.aspect, if (gd) 1f else 0f, bd.gold, bd.dark, bd.light), 0f, CUT_S, "", Paint(), none, 0f))
                rv.setTextColor(R.id.b_clk, if (gd) bd.dark else bd.light)
                rv.setImageViewBitmap(R.id.b_label, words(c, bd, CUT_S, title))
                rv.setViewVisibility(R.id.b_gov, G); rv.setViewVisibility(R.id.b_sl, G)
            }
            /* خانة الصلاة التي يُعدّ منها «مضى» */
            val two = if (mode == "since" && on("p")) KEYS.indexOf(hl) else -1
            for (j in 0 until 6) {
                val inner = if (j == two) android.view.View.INVISIBLE else Vv
                rv.setViewVisibility(NV[j], inner); rv.setViewVisibility(TV[j], inner)
            }
            if (two >= 0) {
                val o = m.getAppWidgetOptions(ids[0])
                val ww = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH); val wh = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
                val cw = if (ww > 0) ww / 6f else 58f
                val ch = if (wh > 6) (wh - 6) * 3.1f / weights else 44f
                rv.setInt(HV[two], "setColorFilter", 0)
                rv.setImageViewBitmap(HV[two], twoCell(c, cw, ch, passed, bd.gold, dark, accent, nm(hl), hm(d1[hl]!!)))
            }
            val ex = ArrayList<String>()
            if (on("z")) { if (now >= d1["f"]!! && now < d1["d"]!!) ex.add("📿 وقت أذكار الصباح") else if (now >= d1["a"]!! && now < d1["i"]!!) ex.add("📿 وقت أذكار المساء") }
            if (ex.isNotEmpty()) rv.setImageViewBitmap(R.id.b_extra, txt(c, ex.joinToString("   ·   "), dark))
            rv.setViewVisibility(R.id.b_extra, if (ex.isEmpty() || strip) G else Vv)
            /* 25 Dec owner: لمس سطر الأذكار وحده يفتح أذكار وقته؛ بقية الأداة تفتح التطبيق كما كان */
            if (ex.isNotEmpty()) rv.setOnClickPendingIntent(R.id.b_extra, PendingIntent.getActivity(c, 51, Intent(c, MainActivity::class.java).putExtra("go", if (now < d1["d"]!!) "az:s" else "az:e"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            /* 24 Dec owner («سطر التنبيهات ورد ولا ما ورد»): سطر الوِرد. ما أرسلته الصفحة أمس لا يُعرض على أنه تمّ اليوم */
            val dayNow = "${cal.get(Calendar.YEAR)}-${cal.get(Calendar.MONTH) + 1}-${cal.get(Calendar.DAY_OF_MONTH)}"
            val stale = p.wsd.isNotBlank() && p.wsd != dayNow
            val done = !stale && p.ws.startsWith("✅")
            val status = if (done) "تمّ ✓" else if (!stale && p.ws.contains("وِردان")) "بقي وِردان" else if (!stale && p.ws.contains("أوراد")) p.ws.removePrefix("📖 ").removeSuffix(" اليوم").replace("بقي عليك", "بقي") else "لم يُقرأ بعد"
            /* 25 Dec owner: الوِرد مربع في صف الليل: أخضر تمّ، أحمر لا */
            rv.setInt(R.id.b_wv, "setBackgroundResource", if (done) R.drawable.wbox_g else R.drawable.wbox_r)
            rv.setImageViewBitmap(R.id.b_wv, stack(c, "وِرد اليوم", if (done) "✓ تمّ" else "✕ $status", -1))
            rv.setViewVisibility(R.id.b_wv, if (on("w") && p.ws.isNotBlank()) Vv else G)
            /* 25 Dec owner («تطلع تحت… تنبيهين… وإذا ضغط عليها يروح لنفس الذكر»): سطر لكل بند جاء وقته من «زادي» ولم يتمّ؛ «تمّ» أمس لا يُحسب اليوم */
            val nowM = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
            val due = (0 until p.zr.length()).mapNotNull { p.zr.optJSONObject(it) }.filter { it.optInt("m", 1440) <= nowM && !(it.optBoolean("ok") && !stale) }.sortedBy { it.optInt("m") }
            listOf(R.id.b_z0, R.id.b_z1, R.id.b_z2).forEachIndexed { i, id ->
                val o = if (strip) null else due.getOrNull(i)
                rv.setViewVisibility(id, if (o == null) G else Vv)
                if (o != null) {
                    val mm = o.optInt("m"); val hh = mm / 60
                    val tm = "${if (hh % 12 == 0) 12 else hh % 12}:${String.format(java.util.Locale.US, "%02d", mm % 60)}"
                    rv.setImageViewBitmap(id, remind(c, tm, o.optString("t"), if (i == 2 && due.size > 3) "+${due.size - 3}" else "افتح ←", dark))
                    rv.setOnClickPendingIntent(id, PendingIntent.getActivity(c, 60 + i, Intent(c, MainActivity::class.java).putExtra("go", o.optString("go")), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
                }
            }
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
