package com.istithkar.app

import android.content.Context
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/* 20 Dec owner: درجة الحرارة في الأداة — من خدمة Open-Meteo المجانية؛ تُحفظ آخر قراءة وتُجدَّد كل نصف ساعة، وإذا انقطع النت تبقى آخر درجة */
object Weather {
    private const val F = "wthr"
    private val busy = java.util.concurrent.atomic.AtomicBoolean(false)
    private fun key(lat: Double, lng: Double) = String.format(java.util.Locale.US, "%.1f,%.1f", lat, lng)
    private fun desc(code: Int): String = when (code) {
        0 -> "صافٍ"; 1, 2 -> "غائم جزئياً"; 3 -> "غائم"; 45, 48 -> "ضباب"
        in 51..57 -> "رذاذ"; in 61..67 -> "مطر"; in 71..77 -> "ثلج"; in 80..82 -> "زخات مطر"
        in 95..99 -> "عاصفة رعدية"; else -> ""
    }
    fun text(c: Context, lat: Double, lng: Double): String {
        val app = c.applicationContext
        val sp = app.getSharedPreferences(F, 0); val k = key(lat, lng); val now = System.currentTimeMillis()
        val txt = sp.getString("t:$k", "") ?: ""
        val stale = now - sp.getLong("g:$k", 0L) > 30 * 60000L
        if (stale && now - sp.getLong("a:$k", 0L) > 5 * 60000L && busy.compareAndSet(false, true)) {
            sp.edit().putLong("a:$k", now).apply()
            Thread {
                try {
                    val u = URL("https://api.open-meteo.com/v1/forecast?latitude=" + String.format(java.util.Locale.US, "%.3f", lat) + "&longitude=" + String.format(java.util.Locale.US, "%.3f", lng) + "&current=temperature_2m,weather_code&timezone=auto")
                    val h = u.openConnection() as HttpURLConnection
                    h.connectTimeout = 8000; h.readTimeout = 8000
                    val cur = JSONObject(h.inputStream.bufferedReader().readText()).getJSONObject("current")
                    val t = Math.round(cur.getDouble("temperature_2m")).toInt()
                    val d = desc(cur.optInt("weather_code", -1))
                    val s = PrayerWidgetBig.ar("$t°") + (if (d.isNotEmpty()) " $d" else "")
                    sp.edit().putString("t:$k", s).putLong("g:$k", System.currentTimeMillis()).apply()
                    PrayerWidget.refresh(app)
                } catch (e: Exception) { } finally { busy.set(false) }
            }.start()
        }
        return txt
    }
}
