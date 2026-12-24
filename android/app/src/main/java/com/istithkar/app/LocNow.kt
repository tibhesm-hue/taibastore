package com.istithkar.app

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Geocoder
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import org.json.JSONObject
import java.util.Locale

/* 24 Dec owner («يتحدث على حسب المكان الموجود فيه بدون ما يضغط ضغطة»، «ما بي شيء يمنع جوجل»): عند فتح التطبيق (وهو ظاهر أمامه فقط، لا في الخلفية) يُؤخذ موقعه بصمت إن كان سمح بالموقع من قبل، وإن تغيّر مكانه يُحفظ (nl) وتُحدَّث الأداة والتنبيهات. لا يُطلب إذن هنا ولا تظهر رسائل، ولا يمسّ المدينة التي اختارها للأداة (wreal) */
object LocNow {
    private var busy = false
    private var last = 0L

    fun auto(app: Context, done: () -> Unit) {
        val now = System.currentTimeMillis()
        if (busy || now - last < 300000L) return
        if (app.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED && app.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return
        val lm = try { app.getSystemService(Context.LOCATION_SERVICE) as LocationManager } catch (e: Exception) { return }
        val provs = try { lm.getProviders(true).filter { it != LocationManager.PASSIVE_PROVIDER } } catch (e: Exception) { emptyList() }
        if (provs.isEmpty()) return
        busy = true; last = now
        val h = Handler(Looper.getMainLooper())
        var best: Location? = null
        for (p in provs) try { val l = lm.getLastKnownLocation(p); if (l != null && (best == null || l.time > best!!.time)) best = l } catch (e: SecurityException) {} catch (e: Exception) {}
        val b0 = best
        if (b0 != null && now - b0.time < 120000L) { save(app, b0, h, done); return }
        var fired = false
        var ls: LocationListener? = null
        fun end(l: Location?) {
            if (fired) return
            fired = true
            val x = ls; ls = null
            if (x != null) try { lm.removeUpdates(x) } catch (e: Exception) {}
            h.removeCallbacksAndMessages(null)
            if (l == null) { busy = false; return }
            save(app, l, h, done)
        }
        val l0 = object : LocationListener {
            override fun onLocationChanged(l: Location) { end(l) }
            @Deprecated("Deprecated in Java") override fun onStatusChanged(p: String?, s: Int, e: Bundle?) {}
            override fun onProviderEnabled(p: String) {}
            override fun onProviderDisabled(p: String) {}
        }
        ls = l0
        for (p in provs) try { lm.requestLocationUpdates(p, 0L, 0f, l0, Looper.getMainLooper()) } catch (e: SecurityException) {} catch (e: Exception) {}
        h.postDelayed({ end(null) }, 10000L)
    }

    private fun save(app: Context, l: Location, h: Handler, done: () -> Unit) {
        Thread {
            var wrote = false
            try {
                val p = Prefs.load(app)
                val r = FloatArray(1)
                if (p != null) Location.distanceBetween(p.lat, p.lng, l.latitude, l.longitude, r)
                /* لم يتحرك من مكانه (أقل من كيلو): لا يُغيَّر شيء، فيبقى اسم مدينته كما هو */
                if (p == null || r[0] >= 1000f) {
                    var name = ""
                    try {
                        @Suppress("DEPRECATION") val a = Geocoder(app, Locale("ar")).getFromLocation(l.latitude, l.longitude, 1)
                        if (a != null && a.isNotEmpty()) name = (a[0].locality ?: a[0].subAdminArea ?: a[0].adminArea ?: "").replace(Regex("^محافظة\\s*"), "").trim()
                    } catch (e: Exception) {}
                    if (name.isEmpty()) name = if (p != null && r[0] < 30000f && p.place.isNotBlank()) p.place else "موقعي"
                    app.getSharedPreferences("prayer", 0).edit().putString("nl", JSONObject().put("lat", Math.round(l.latitude * 10000.0) / 10000.0).put("lng", Math.round(l.longitude * 10000.0) / 10000.0).put("pl", name).put("at", System.currentTimeMillis()).toString()).apply()
                    Scheduler.schedule(app); PrayerWidget.refresh(app)
                    wrote = true
                }
            } catch (e: Exception) {}
            val w = wrote
            h.post { busy = false; if (w) try { done() } catch (e: Exception) {} }
        }.start()
    }
}
