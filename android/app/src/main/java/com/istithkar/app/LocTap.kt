package com.istithkar.app

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.location.Geocoder
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import org.json.JSONObject
import java.util.Locale

/* 24 Dec owner («أبي مجرد ما يضغط على المدينة يتحدث… ليش يدخلني يرجعني للبرنامج؟»): لمسة المدينة في الأداة تحدّث موقعه الحقيقي في مكانها: شاشة شفافة بلا واجهة تأخذ الموقع وتحفظه (nl) وتحدّث الأداة والتنبيهات ثم تُغلق نفسها، بلا فتح البرنامج. الموقع لا يُؤخذ والتطبيق في الخلفية (يحتاج إذناً خاصاً)، فلذلك شاشة شفافة لا مستقبِل */
class LocTap : Activity() {
    private var done = false
    private val h = Handler(Looper.getMainLooper())
    private var ls: LocationListener? = null

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        if (has()) go() else requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), 9)
    }
    private fun has() = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
    private fun say(s: String) { try { Toast.makeText(applicationContext, s, Toast.LENGTH_SHORT).show() } catch (e: Exception) {} }
    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, res: IntArray) {
        super.onRequestPermissionsResult(code, perms, res)
        if (has()) go() else { say("اسمح بالموقع لتحديث المدينة"); finish() }
    }
    private fun go() {
        val lm = getSystemService(LOCATION_SERVICE) as LocationManager
        val provs = try { lm.getProviders(true).filter { it != LocationManager.PASSIVE_PROVIDER } } catch (e: Exception) { emptyList() }
        if (provs.isEmpty()) { say("شغّل الموقع في الجوال ثم اضغط المدينة"); finish(); return }
        var best: Location? = null
        for (p in provs) try { val l = lm.getLastKnownLocation(p); if (l != null && (best == null || l.time > best!!.time)) best = l } catch (e: SecurityException) {} catch (e: Exception) {}
        val b0 = best
        if (b0 != null && System.currentTimeMillis() - b0.time < 120000L) { fin(b0); return }
        say("جارٍ تحديث موقعك…")
        val l0 = object : LocationListener {
            override fun onLocationChanged(l: Location) { fin(l) }
            @Deprecated("Deprecated in Java") override fun onStatusChanged(p: String?, s: Int, e: Bundle?) {}
            override fun onProviderEnabled(p: String) {}
            override fun onProviderDisabled(p: String) {}
        }
        ls = l0
        for (p in provs) try { lm.requestLocationUpdates(p, 0L, 0f, l0, Looper.getMainLooper()) } catch (e: SecurityException) {} catch (e: Exception) {}
        h.postDelayed({ fin(b0) }, 10000L)
    }
    private fun stop() { val l = ls; ls = null; if (l != null) try { (getSystemService(LOCATION_SERVICE) as LocationManager).removeUpdates(l) } catch (e: Exception) {} }
    private fun fin(l: Location?) {
        if (done) return
        done = true; stop(); h.removeCallbacksAndMessages(null)
        if (l == null) { say("تعذّر تحديد الموقع، حاول مرة ثانية"); finish(); return }
        val app = applicationContext
        Thread {
            var name = ""
            try {
                @Suppress("DEPRECATION") val a = Geocoder(app, Locale("ar")).getFromLocation(l.latitude, l.longitude, 1)
                if (a != null && a.isNotEmpty()) name = (a[0].locality ?: a[0].subAdminArea ?: a[0].adminArea ?: "").replace(Regex("^محافظة\\s*"), "").trim()
            } catch (e: Exception) {}
            try {
                val sp = app.getSharedPreferences("prayer", 0)
                if (name.isEmpty()) {
                    /* بلا اسم من الجوال (بلا نت): يبقى الاسم السابق إن كان المكان قريباً منه، وإلا «موقعي» */
                    val p = Prefs.load(app); val r = FloatArray(1)
                    if (p != null) { Location.distanceBetween(p.lat, p.lng, l.latitude, l.longitude, r); name = if (r[0] < 30000f && p.place.isNotBlank()) p.place else "موقعي" } else name = "موقعي"
                }
                val now = System.currentTimeMillis()
                sp.edit().putString("nl", JSONObject().put("lat", Math.round(l.latitude * 10000.0) / 10000.0).put("lng", Math.round(l.longitude * 10000.0) / 10000.0).put("pl", name).put("at", now).toString()).putLong("wreal", now).apply()
                Scheduler.schedule(app); PrayerWidget.refresh(app)
            } catch (e: Exception) {}
            val nm = name
            runOnUiThread { say("تم تحديث موقعك: $nm"); finish() }
        }.start()
    }
    override fun onDestroy() { stop(); h.removeCallbacksAndMessages(null); super.onDestroy() }
}
