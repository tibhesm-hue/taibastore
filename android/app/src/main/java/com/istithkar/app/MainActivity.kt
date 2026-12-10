package com.istithkar.app

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.*
import androidx.core.app.ActivityCompat

class MainActivity : Activity() {
    private lateinit var web: WebView
    private val URL = "https://tibhesm-hue.github.io/taibastore/itqan/"

    inner class Bridge {
        @JavascriptInterface fun sync(json: String) { Prefs.save(this@MainActivity, json); Scheduler.schedule(this@MainActivity); PrayerWidget.refresh(this@MainActivity) }
        @JavascriptInterface fun openSound() { runOnUiThread { startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)) } }
        @JavascriptInterface fun test() { Notifier.show(this@MainActivity, "a_d", "تنبيه تجريبي", "هذا صوت تنبيه الأذان في جوالك", 999) }
        @JavascriptInterface fun openTone(ch: String) { runOnUiThread { Notifier.channels(this@MainActivity); try { startActivity(Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName).putExtra(Settings.EXTRA_CHANNEL_ID, "itq_" + ch.replace(Regex("[^a-z_]"), ""))) } catch (e: Exception) { startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)) } } }
    }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        Notifier.channels(this)
        val need = ArrayList<String>()
        for (p in listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.RECORD_AUDIO)) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) need.add(p)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.POST_NOTIFICATIONS)
        if (need.isNotEmpty()) ActivityCompat.requestPermissions(this, need.toTypedArray(), 1)
        web = WebView(this)
        setContentView(web)
        val s = web.settings
        s.javaScriptEnabled = true; s.domStorageEnabled = true; s.mediaPlaybackRequiresUserGesture = false; s.setGeolocationEnabled(true); s.textZoom = 100 /* 10 Dec owner («الكتابة كبيرة»): لا يكبّر الخط مع تكبير خط الجوال */
        s.userAgentString = s.userAgentString + " IstithkarApp"
        web.addJavascriptInterface(Bridge(), "AndroidPrayer")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                val u = r.url.toString()
                if (u.startsWith("https://tibhesm-hue.github.io") || u.contains("accounts.google.com") || u.contains("workers.dev")) return false
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u))); return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(r: PermissionRequest) { runOnUiThread { r.grant(r.resources) } }
            override fun onGeolocationPermissionsShowPrompt(o: String, cb: GeolocationPermissions.Callback) { cb.invoke(o, true, false) }
        }
        web.loadUrl(URL)
        if (need.isEmpty()) askExact()
        Scheduler.schedule(this)
    }

    /* 10 Dec owner («في مشكلة بصلاتي»): نافذة المنبّهات الدقيقة كانت تفتح فوق طلب إذن الموقع فيضيع؛ الآن بعد الإذن، وتُعاد الصفحة لتأخذ الموقع */
    private fun askExact() {
        if (Build.VERSION.SDK_INT >= 31 && !getSystemService(AlarmManager::class.java).canScheduleExactAlarms()) {
            try { startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName"))) } catch (e: Exception) {}
        }
    }

    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, res: IntArray) {
        super.onRequestPermissionsResult(code, perms, res)
        if (perms.indices.any { (perms[it] == Manifest.permission.ACCESS_FINE_LOCATION || perms[it] == Manifest.permission.ACCESS_COARSE_LOCATION) && res[it] == PackageManager.PERMISSION_GRANTED }) web.reload()
        askExact()
    }

    override fun onResume() { super.onResume(); Scheduler.schedule(this); PrayerWidget.refresh(this) }
    @Deprecated("back") override fun onBackPressed() { if (web.canGoBack()) web.goBack() else super.onBackPressed() }
}
