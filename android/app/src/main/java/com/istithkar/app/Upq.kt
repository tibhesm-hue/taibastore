package com.istithkar.app

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/* 26 Dec owner («يحفظ بلا نت، وإذا فتح النت على طول تروح للمعلم»): التسجيل المكتمل الذي لم يُرسل
   تحفظه الصفحة هنا، ويرسله الجوال أول ما يتوفر النت ولو كان التطبيق مقفلاً */
object Upq {
    private const val JOB = 4101
    private const val HOST = "https://itqan.w-f-almateq.workers.dev/"
    private fun dir(c: Context) = File(c.filesDir, "upq").apply { mkdirs() }
    private fun name(k: String) = k.replace(Regex("[^A-Za-z0-9_-]"), "_").take(90)
    private fun prefs(c: Context) = c.getSharedPreferences("upq", 0)

    @Synchronized fun begin(c: Context, k: String): Boolean = try {
        File(dir(c), name(k) + ".tmp").delete(); true
    } catch (e: Exception) { false }

    @Synchronized fun add(c: Context, k: String, b64: String): Boolean = try {
        File(dir(c), name(k) + ".tmp").appendBytes(android.util.Base64.decode(b64, android.util.Base64.DEFAULT)); true
    } catch (e: Exception) { false }

    @Synchronized fun commit(c: Context, k: String, url: String): Boolean = try {
        val tmp = File(dir(c), name(k) + ".tmp")
        val f = File(dir(c), name(k) + ".bin")
        f.delete()
        if (!url.startsWith(HOST) || !tmp.renameTo(f)) false
        else {
            prefs(c).edit().putString(k, JSONObject().put("u", url).put("at", System.currentTimeMillis()).toString()).commit()
            schedule(c); true
        }
    } catch (e: Exception) { false }

    @Synchronized fun drop(c: Context, k: String) {
        File(dir(c), name(k) + ".bin").delete()
        prefs(c).edit().remove(k).commit()
    }

    /* ما أرسله الجوال في الخلفية، لتعلّمه الصفحة «تم» وتحذف نسخته */
    @Synchronized fun done(c: Context): String {
        val a = JSONArray()
        for ((k, v) in prefs(c).all) try {
            val o = JSONObject(v as String)
            if (o.has("ts")) a.put(JSONObject().put("k", k).put("ts", o.getString("ts")))
        } catch (e: Exception) {}
        return a.toString()
    }

    @Synchronized fun pending(c: Context): List<Pair<String, String>> {
        val out = ArrayList<Pair<String, String>>()
        for ((k, v) in prefs(c).all) try {
            val o = JSONObject(v as String)
            if (o.has("ts")) continue
            if (System.currentTimeMillis() - o.getLong("at") > 14L * 86400000L) { drop(c, k); continue }
            out.add(Pair(k, o.getString("u")))
        } catch (e: Exception) {}
        return out
    }

    @Synchronized private fun sent(c: Context, k: String, ts: String) {
        File(dir(c), name(k) + ".bin").delete()
        prefs(c).edit().putString(k, JSONObject().put("ts", ts).toString()).commit()
    }

    fun schedule(c: Context) {
        try {
            val js = c.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
            /* المهلة تترك للصفحة المفتوحة أن ترسل هي أولاً فلا يتكرر الإرسال */
            js.schedule(JobInfo.Builder(JOB, ComponentName(c, UploadJob::class.java))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setMinimumLatency(200000L)
                .setPersisted(true)
                .setBackoffCriteria(60000L, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
                .build())
        } catch (e: Throwable) {}
    }

    /* true = بقي شيء لم يُرسل لانقطاع النت أو تعذّر الخادم */
    fun flush(c: Context): Boolean {
        var again = false
        for ((k, u) in pending(c)) {
            val f = File(dir(c), name(k) + ".bin")
            if (!f.exists()) { drop(c, k); continue }
            try {
                val h = URL(u).openConnection() as HttpURLConnection
                h.requestMethod = "POST"; h.doOutput = true
                h.connectTimeout = 30000; h.readTimeout = 120000
                h.setRequestProperty("Origin", "https://tibhesm-hue.github.io")
                h.setRequestProperty("Content-Type", "application/octet-stream")
                h.setFixedLengthStreamingMode(f.length())
                h.outputStream.use { o -> f.inputStream().use { it.copyTo(o) } }
                if (h.responseCode >= 500) { again = true; continue }
                val r = JSONObject((if (h.responseCode < 400) h.inputStream else h.errorStream).bufferedReader().readText())
                /* رفض الخادم: تبقى التسجيلات في الصفحة وتعالجه هي */
                if (r.optBoolean("ok")) sent(c, k, r.optJSONArray("ts")?.toString() ?: "") else drop(c, k)
            } catch (e: Exception) { again = true }
        }
        return again
    }
}

class UploadJob : JobService() {
    override fun onStartJob(p: JobParameters): Boolean {
        Thread { val again = Upq.flush(applicationContext); jobFinished(p, again) }.start()
        return true
    }
    override fun onStopJob(p: JobParameters): Boolean = true
}
