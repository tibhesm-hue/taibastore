package com.istithkar.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/* 11 Dec owner («ليش ما في تحديث؟ كل شوي أنسخ الرابط وأحدث وأثبت»): التطبيق يتحقق بنفسه من النسخة الجديدة ويحدّث من داخله */
object Updater {
    private const val BASE = "https://github.com/tibhesm-hue/taibastore/releases/download/android-latest/"
    @Volatile var latest = 0; @Volatile var state = ""; @Volatile var pct = 0
    private var last = 0L
    fun cur(a: Activity): Long = try { val pi = a.packageManager.getPackageInfo(a.packageName, 0); if (Build.VERSION.SDK_INT >= 28) pi.longVersionCode else @Suppress("DEPRECATION") pi.versionCode.toLong() } catch (e: Exception) { 0L }
    fun check(a: Activity) {
        if (BuildConfig.STORE) return
        val now = System.currentTimeMillis(); if (now - last < 2 * 60000L) return; last = now /* 20 Dec owner (نزلت نسخة جديدة وقال التطبيق «على آخر نسخة»): كان يفحص مرة كل نصف ساعة فقط؛ صار كل دقيقتين عند الفتح */
        Thread {
            try {
                val c = URL(BASE + "ver.json").openConnection() as HttpURLConnection
                c.instanceFollowRedirects = true; c.connectTimeout = 8000; c.readTimeout = 8000; c.useCaches = false
                val t = c.inputStream.bufferedReader().readText()
                latest = Regex("\\d+").find(t)?.value?.toInt() ?: 0
            } catch (e: Exception) {}
        }.start()
    }
    fun has(a: Activity) = !BuildConfig.STORE && latest > 0 && latest > cur(a)
    fun start(a: Activity) {
        if (BuildConfig.STORE) return
        if (state == "dl") return
        if (Build.VERSION.SDK_INT >= 26 && !a.packageManager.canRequestPackageInstalls()) {
            state = "perm"; a.runOnUiThread { try { a.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.packageName))) } catch (e: Exception) {} }; return
        }
        state = "dl"; pct = 0
        Thread {
            try {
                val dir = File(a.cacheDir, "apk"); dir.mkdirs(); val f = File(dir, "istithkar.apk")
                val c = URL(BASE + "istithkar.apk").openConnection() as HttpURLConnection
                c.instanceFollowRedirects = true; c.connectTimeout = 15000; c.readTimeout = 30000
                val total = c.contentLength.toLong()
                c.inputStream.use { inp -> f.outputStream().use { out -> val buf = ByteArray(65536); var n: Int; var got = 0L
                    while (inp.read(buf).also { n = it } > 0) { out.write(buf, 0, n); got += n; if (total > 0) pct = (got * 100 / total).toInt() } } }
                state = "ok"
                val uri = androidx.core.content.FileProvider.getUriForFile(a, "com.istithkar.app.share", f)
                val i = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                a.runOnUiThread { a.startActivity(i) }
            } catch (e: Exception) { state = "err" }
        }.start()
    }
}
