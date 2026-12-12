package com.istithkar.app.old

import ai.onnxruntime.OnnxJavaType
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.security.MessageDigest
import java.util.concurrent.Executors

/* 13 Dec owner («انقله» — نموذج المتابعة الحية بمحرّك الأندرويد بدل محرّك المتصفح):
   الصفحة (Tilawa embedded) تطلب من هنا تحميل النموذج وتشغيله. النموذج يُنزَّل مرة ويُحفظ في الجهاز ويُتحقق منه (sha256).
   حالة النموذج بين القطع (نحو 2.5 ميجا) تبقى هنا ولا تعبر إلى الصفحة؛ تعبر فقط مدخلات القطعة ومخرجاتها الصغيرة.
   كل شيء في خيط واحد بالخلفية، والنتيجة ترجع للصفحة عن طريق cb. */
object Ort {
    private val ex = Executors.newSingleThreadExecutor()
    private var env: OrtEnvironment? = null
    private class H(val s: OrtSession) { val st = HashMap<String, OnnxTensor>() }
    private val hs = HashMap<Int, H>()
    private var nh = 0

    fun load(c: Context, req: String, prog: (String) -> Unit, cb: (String) -> Unit) = ex.execute {
        cb(try {
            val o = JSONObject(req)
            prog("start")
            val f = fetch(c, o.getString("url"), o.getString("key"), o.optLong("bytes"), o.optString("sha256"), prog)
            prog("session")
            val e = env ?: OrtEnvironment.getEnvironment().also { env = it }
            val so = OrtSession.SessionOptions()
            so.setIntraOpNumThreads(maxOf(1, o.optInt("threads", 1)))
            so.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
            val s = e.createSession(f.path, so)
            val h = ++nh; hs[h] = H(s); prog("ready")
            JSONObject().put("h", h).toString()
        } catch (t: Throwable) { JSONObject().put("err", t.toString().take(200)).toString() })
    }

    private fun fetch(c: Context, url: String, key: String, bytes: Long, sha: String, prog: (String) -> Unit): File {
        val dir = File(c.filesDir, "tw"); dir.mkdirs()
        val f = File(dir, key.replace(Regex("[^A-Za-z0-9._-]"), "_"))
        val ok = File(dir, f.name + ".ok")
        if (f.exists() && ok.exists() && (bytes <= 0 || f.length() == bytes)) { prog("cached"); return f }
        prog("dl 0")
        val tmp = File(dir, f.name + ".part")
        val cn = URL(url).openConnection() as HttpURLConnection
        cn.instanceFollowRedirects = true; cn.connectTimeout = 20000; cn.readTimeout = 60000
        if (cn.responseCode != 200) throw Exception("http " + cn.responseCode)
        val total = if (bytes > 0) bytes else cn.contentLength.toLong(); var got = 0L; var lp = 0
        val md = MessageDigest.getInstance("SHA-256")
        cn.inputStream.use { i -> tmp.outputStream().use { o -> val b = ByteArray(1 shl 16); var n: Int
            while (i.read(b).also { n = it } > 0) { o.write(b, 0, n); md.update(b, 0, n); got += n; if (total > 0) { val p = (got * 100 / total).toInt(); if (p >= lp + 5) { lp = p; prog("dl $p") } } } } }
        val hex = md.digest().joinToString("") { "%02x".format(it) }
        if (sha.isNotEmpty() && hex != sha.lowercase()) { tmp.delete(); throw Exception("sha") }
        if (!tmp.renameTo(f)) throw Exception("rename")
        ok.writeText("1"); return f
    }

    fun run(req: String, cb: (String) -> Unit) = ex.execute {
        cb(try { run0(JSONObject(req)) } catch (t: Throwable) { JSONObject().put("err", t.toString().take(200)).toString() })
    }

    private fun run0(o: JSONObject): String {
        val h = hs[o.getInt("h")] ?: throw Exception("no session")
        val e = env!!
        val fs = o.getJSONArray("f")
        val made = ArrayList<OnnxTensor>()
        val feeds = HashMap<String, OnnxTensor>()
        for (i in 0 until fs.length()) {
            val t = fs.getJSONObject(i); val name = t.getString("name")
            val dj = t.getJSONArray("dims"); val dims = LongArray(dj.length()) { dj.getLong(it) }
            val n = dims.fold(1L) { a, b -> a * b }.toInt()
            val kept = if (t.optInt("keep") == 1) h.st[name] else null
            if (kept != null) { feeds[name] = kept; continue }
            val bb: ByteBuffer = if (t.has("b64")) ByteBuffer.wrap(Base64.decode(t.getString("b64"), Base64.NO_WRAP)).order(ByteOrder.LITTLE_ENDIAN)
                else ByteBuffer.allocate(n * (if (t.getString("type") == "int64") 8 else 4)).order(ByteOrder.LITTLE_ENDIAN)
            val ten = if (t.getString("type") == "int64") OnnxTensor.createTensor(e, bb.asLongBuffer(), dims) else OnnxTensor.createTensor(e, bb.asFloatBuffer(), dims)
            made.add(ten); feeds[name] = ten
        }
        val out = JSONArray()
        val r = h.s.run(feeds)
        try {
            for (kv in r) {
                val name = kv.key; val v = kv.value as OnnxTensor
                val shape = v.info.shape; val ds = JSONArray(); shape.forEach { ds.put(it) }
                val isLong = v.info.type == OnnxJavaType.INT64
                val ty = if (isLong) "int64" else "float32"
                if (name.startsWith("new_")) {
                    val sn = name.removePrefix("new_")
                    val copy = if (isLong) OnnxTensor.createTensor(e, v.longBuffer, shape) else OnnxTensor.createTensor(e, v.floatBuffer, shape)
                    h.st.put(sn, copy)?.let { old -> if (!made.contains(old)) old.close() }
                    out.put(JSONObject().put("name", name).put("type", ty).put("dims", ds).put("keep", 1))
                } else {
                    val bb = ByteBuffer.allocate(shape.fold(1L) { a, b -> a * b }.toInt() * (if (isLong) 8 else 4)).order(ByteOrder.LITTLE_ENDIAN)
                    if (isLong) bb.asLongBuffer().put(v.longBuffer) else bb.asFloatBuffer().put(v.floatBuffer)
                    out.put(JSONObject().put("name", name).put("type", ty).put("dims", ds).put("b64", Base64.encodeToString(bb.array(), Base64.NO_WRAP)))
                }
            }
        } finally { r.close(); made.forEach { if (!h.st.containsValue(it)) it.close() } }
        return JSONObject().put("o", out).toString()
    }

    fun release(hid: Int) = ex.execute { hs.remove(hid)?.let { h -> h.st.values.forEach { it.close() }; h.s.close() } }
}
