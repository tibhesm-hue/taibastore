package com.istithkar.app

import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

/* 13 Dec owner («تأكد وحل المشكلة»): اختبار محرّك الأندرويد على نظام أندرويد حقيقي (محاكي أندرويد 7): 1200 تحليل متتالي بنفس طريقة الصفحة، مع قياس الذاكرة */
@RunWith(AndroidJUnit4::class)
class OrtMemTest {
    private fun rss(): String = try { java.io.File("/proc/self/status").readLines().first { it.startsWith("VmRSS") }.replace(Regex("\\s+"), " ") } catch (e: Throwable) { "?" }
    @Test fun a_new() = runMany("NEW", false)
    /* 13 Dec: جلستان معاً (القراءة ومصحّح الإعادة) على نفس النموذج: نتائج الأولى يجب أن تطابق تشغيلها وحدها */
    @Test fun c_multi() {
        val c = InstrumentationRegistry.getInstrumentation().targetContext
        val reg = JSONObject(InstrumentationRegistry.getInstrumentation().context.assets.open("models-v3.json").bufferedReader().readText()).getJSONArray("tiers").getJSONObject(0)
        val m = reg.getJSONObject("manifest"); val q = LinkedBlockingQueue<String>()
        val req = JSONObject().put("url", "https://tilawa.dev/v3/" + reg.getString("base") + m.getString("file")).put("key", reg.getString("id") + "/" + m.getString("file")).put("bytes", m.getLong("bytes")).put("sha256", m.getString("sha256")).put("threads", 2)
        Ort.load(c, req.toString(), { }) { q.put(it) }
        val h = JSONObject(q.poll(600, TimeUnit.SECONDS)!!).getInt("h")
        val win = m.getInt("window"); val mels = m.getJSONObject("fbank").getInt("mels"); val states = m.getJSONArray("states")
        fun xs(seed: Long, n: Int): List<String> { val r = java.util.Random(seed); return List(n) { val bb = java.nio.ByteBuffer.allocate(win * mels * 4).order(java.nio.ByteOrder.LITTLE_ENDIAN); repeat(win * mels) { bb.putFloat((r.nextGaussian() * 2 - 10).toFloat()) }; android.util.Base64.encodeToString(bb.array(), android.util.Base64.NO_WRAP) } }
        fun step(x: String, rid: Int): JSONObject { val f = JSONArray(); f.put(JSONObject().put("name", "x").put("type", "float32").put("dims", JSONArray(listOf(1, win, mels))).put("b64", x))
            for (i in 0 until states.length()) { val s = states.getJSONObject(i); val o = JSONObject().put("name", s.getString("name")).put("type", s.getString("dtype")).put("dims", s.getJSONArray("shape")); if (rid < 0) o.put("z", 1) else o.put("keep", 1).put("rid", rid); f.put(o) }
            Ort.run(JSONObject().put("h", h).put("f", f).toString()) { q.put(it) }; val r = JSONObject(q.poll(60, TimeUnit.SECONDS)!!); assertTrue("err $r", !r.has("err")); return r }
        fun lp(r: JSONObject): String { val o = r.getJSONArray("o"); for (i in 0 until o.length()) if (o.getJSONObject(i).getString("name") == "log_probs") return o.getJSONObject(i).getString("b64"); return "" }
        fun rid(r: JSONObject): Int { val o = r.getJSONArray("o"); for (i in 0 until o.length()) if (o.getJSONObject(i).has("rid")) return o.getJSONObject(i).getInt("rid"); return -1 }
        val A = xs(7, 60); val B = xs(9, 40)
        val alone = ArrayList<String>(); var ra = -1; for (x in A) { val r = step(x, ra); alone.add(lp(r)); ra = rid(r) }
        val mixed = ArrayList<String>(); ra = -1; var rb = -1; var bi = 0
        for ((i, x) in A.withIndex()) { val r = step(x, ra); mixed.add(lp(r)); ra = rid(r); if (i >= 10 && bi < B.size) { val rr = step(B[bi++], rb); rb = rid(rr) } }
        var same = 0; for (i in A.indices) if (alone[i] == mixed[i]) same++
        Log.i("ORTT", "MULTI same=$same/${A.size}")
        assertTrue("multi mismatch $same", same == A.size)
        Ort.release(h)
    }
    // النسخة القديمة بالنموذج غير المجموع تنهار في أندرويد 7 (ثبت في المحاكي)، فلا نختبرها
    private fun runMany(tag: String, old: Boolean) {
        val c = InstrumentationRegistry.getInstrumentation().targetContext
        val reg = JSONObject(InstrumentationRegistry.getInstrumentation().context.assets.open("models-v3.json").bufferedReader().readText()).getJSONArray("tiers").getJSONObject(0)
        val m = reg.getJSONObject("manifest")
        val q = LinkedBlockingQueue<String>()
        val req = JSONObject().put("url", "https://tilawa.dev/v3/" + reg.getString("base") + m.getString("file")).put("key", reg.getString("id") + "/" + m.getString("file")).put("bytes", m.getLong("bytes")).put("sha256", m.getString("sha256")).put("threads", 1)
        (if (old) { p: String, cb: (String) -> Unit -> com.istithkar.app.old.Ort.load(c, req.toString(), { x -> if (!x.startsWith("dl ") || x.endsWith("0")) Log.i("ORTT", "$tag prog $x") }, cb) } else { p: String, cb: (String) -> Unit -> Ort.load(c, req.toString(), { x -> if (!x.startsWith("dl ") || x.endsWith("0")) Log.i("ORTT", "$tag prog $x") }, cb) })("", { q.put(it) })
        if (false) Ort.load(c, req.toString(), { p -> if (!p.startsWith("dl ") || p.endsWith("0")) Log.i("ORTT", "$tag prog $p") }) { q.put(it) }
        val lr = JSONObject(q.poll(600, TimeUnit.SECONDS)!!); Log.i("ORTT", "$tag load $lr"); val h = lr.getInt("h")
        val win = m.getInt("window"); val mels = m.getJSONObject("fbank").getInt("mels"); val states = m.getJSONArray("states")
        val rnd = java.util.Random(1); val t0 = System.currentTimeMillis()
        Log.i("ORTT", "$tag start " + rss() + " java=" + (Runtime.getRuntime().totalMemory() / 1048576) + "MB native=" + (android.os.Debug.getNativeHeapAllocatedSize() / 1048576) + "MB")
        for (it in 0 until 1200) {
            val f = JSONArray()
            val bb = java.nio.ByteBuffer.allocate(win * mels * 4).order(java.nio.ByteOrder.LITTLE_ENDIAN); repeat(win * mels) { bb.putFloat((rnd.nextGaussian() * 2 - 10).toFloat()) }
            f.put(JSONObject().put("name", "x").put("type", "float32").put("dims", JSONArray(listOf(1, win, mels))).put("b64", android.util.Base64.encodeToString(bb.array(), android.util.Base64.NO_WRAP)))
            for (i in 0 until states.length()) { val s = states.getJSONObject(i); val o = JSONObject().put("name", s.getString("name")).put("type", s.getString("dtype")).put("dims", s.getJSONArray("shape")); if (it == 0) o.put("z", 1) else o.put("keep", 1); f.put(o) }
            val rq = JSONObject().put("h", h).put("f", f).toString(); if (old) com.istithkar.app.old.Ort.run(rq) { q.put(it) } else Ort.run(rq) { q.put(it) }
            val r = JSONObject(q.poll(60, TimeUnit.SECONDS)!!)
            assertTrue("run $it: $r", !r.has("err"))
            if (it % 200 == 0 || it == 1199) Log.i("ORTT", "$tag run $it " + rss() + " java=" + (Runtime.getRuntime().totalMemory() / 1048576) + "MB native=" + (android.os.Debug.getNativeHeapAllocatedSize() / 1048576) + "MB ms=" + (System.currentTimeMillis() - t0))
        }
        if (old) com.istithkar.app.old.Ort.release(h) else Ort.release(h); Thread.sleep(500); Log.i("ORTT", "$tag done " + rss())
    }
}
