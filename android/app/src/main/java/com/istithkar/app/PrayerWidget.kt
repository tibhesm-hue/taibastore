package com.istithkar.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.widget.RemoteViews
import java.util.Calendar

class PrayerWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { refresh(c); Scheduler.schedule(c) }

    companion object {
        private val DAYS = arrayOf("الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت")
        fun refresh(c: Context) {
            val m = AppWidgetManager.getInstance(c)
            try { PrayerWidgetBig.refresh(c) } catch (e: Exception) {}
            val ids = m.getAppWidgetIds(ComponentName(c, PrayerWidget::class.java))
            if (ids.isEmpty()) return
            val rv = RemoteViews(c.packageName, R.layout.widget_prayer)
            rv.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, 1, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            val p = Prefs.load(c)
            if (p == null) { rv.setTextViewText(R.id.w_label, "افتح استذكار لتحديد موقعك"); rv.setTextViewText(R.id.w_sub, ""); rv.setTextViewText(R.id.w_date, ""); m.updateAppWidget(ids, rv); return }
            val now = System.currentTimeMillis()
            val tz = p.tz
            val d0 = PrayerCalc.dayTimes(now - Events.DAY, tz, p.wlat, p.wlng)
            val d1 = PrayerCalc.dayTimes(now, tz, p.wlat, p.wlng)
            val d2 = PrayerCalc.dayTimes(now + Events.DAY, tz, p.wlat, p.wlng)
            val ev = listOf("i" to d0["i"]!!, "f" to d1["f"]!!, "s" to d1["s"]!!, "d" to d1["d"]!!, "a" to d1["a"]!!, "m" to d1["m"]!!, "i" to d1["i"]!!, "f" to d2["f"]!!)
            var prev: Pair<String, Long>? = null; var nxt: Pair<String, Long>? = null
            for (e in ev) { if (e.second <= now) prev = e else { nxt = e; break } }
            var mode = "to"; var k = nxt!!.first; var at = nxt.second; var t = nxt.second
            if (prev != null) {
                /* 24 Dec owner («المعتبر عندنا مضى وقت… على طول يكتب مضى من الأذان»): لا «بقي على إقامة»؛ من الأذان يعدّ «مضى على أذان» 45 دقيقة. تنبيه الإقامة باقٍ */
                if (prev.first != "s" && now < prev.second + 2700000L) /* 25 Dec owner («وراك طمرت الشروق»): الشروق ليس أذاناً */ /* 12 Dec owner: «مضى على أذان» 45 دقيقة */ { mode = "since"; k = prev.first; at = prev.second; t = prev.second }
            }
            /* 15 Dec owner («بعد العشاء… بقي على منتصف الليل ثم بقي على الثلث الأخير»): بعد انتهاء «مضى على أذان العشاء» يعدّ إلى منتصف الليل ثم الثلث الأخير ثم الفجر */
            var stNight = 0L
            if (mode == "to" && prev != null && prev.first == "i") {
                val mg = if (now < d1["f"]!!) d0["m"]!! else d1["m"]!!; val fj = if (now < d1["f"]!!) d1["f"]!! else d2["f"]!!; val nl = fj - mg
                val hh = mg + nl / 2; val th = fj - nl / 3
                if (now < hh) { k = "h"; at = hh; t = hh; stNight = prev.second + 2700000L } else if (now < th) { k = "t"; at = th; t = th; stNight = hh }
            }
            val n = if (k == "d" && p.isFri(at)) "الجمعة" else Events.NM[k]!!
            rv.setTextViewText(R.id.w_label, (if (mode == "iq") "بقي على إقامة " else if (mode == "since") "مضى على أذان " else if (k == "h" || k == "t" || k == "s") "بقي على " else "بقي على أذان ") + n)
            val base = if (mode == "since") SystemClock.elapsedRealtime() - (now - t) else SystemClock.elapsedRealtime() + (t - now)
            rv.setChronometerCountDown(R.id.w_chr, mode != "since")
            rv.setChronometer(R.id.w_chr, base, null, true)
            val cal = Calendar.getInstance(); fun hm(ms: Long): String { val x = Calendar.getInstance(); x.timeInMillis = ms; return PrayerWidgetBig.ar("${x.get(Calendar.HOUR).let { if (it == 0) 12 else it }}:${String.format(java.util.Locale.US, "%02d", x.get(Calendar.MINUTE))}") }
            val st0 = when (mode) { "iq" -> at; "since" -> t; else -> if (stNight > 0L) stNight else (prev?.second ?: (t - 6 * 3600000L)) }
            val fr = if (mode == "since") 0.0 else if (t > st0) ((t - now).toDouble() / (t - st0)).coerceIn(0.0, 1.0) else 0.0
            rv.setProgressBar(R.id.w_pb, 1000, (fr * 1000).toInt(), false)
            rv.setViewVisibility(R.id.w_pb, if (p.wg.optInt("p", 1) == 1 && mode != "since") android.view.View.VISIBLE else android.view.View.GONE)
            Theme.apply(rv, Theme.of(p), R.id.w_bgi, R.id.w_bdi, intArrayOf(R.id.w_date, R.id.w_label, R.id.w_chr, R.id.w_sub), intArrayOf(), R.id.w_pb)
            val iqm = if (k == "h" || k == "t") 0 else p.iqAt(k, at)
            rv.setTextViewText(R.id.w_sub, (if (k == "h" || k == "t") "الوقت " else "الأذان ") + hm(at) + (if (iqm > 0 && mode != "to") " · الإقامة " + hm(at + iqm * 60000L) else ""))
            val h = try { Hj.today() } catch (e: Exception) { null }
            val hs = if (h != null) PrayerWidgetBig.ar("${h[2]}\u2009/\u2009${h[1]}\u2009/\u2009${h[0]} هـ") else ""
            rv.setTextViewText(R.id.w_date, DAYS[cal.get(Calendar.DAY_OF_WEEK) - 1] + " · " + hs)
            m.updateAppWidget(ids, rv)
        }
    }
}
