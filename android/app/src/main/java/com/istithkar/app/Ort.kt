package com.istithkar.app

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
    private class P(val off: Int, val n: Int)
    /* 13 Dec owner («ابي الخطأ يقراه زين»): قد تعمل جلستان معاً على نفس النموذج (القراءة ومصحّح الإعادة بعد تنبيه السرعة)؛
       فحالة النموذج تُحفظ لكل سلسلة برقمها (rid) لا حالة واحدة مشتركة، حتى لا تختلط الجلستان */
    private class K(val r: OrtSession.Result) { val st = HashMap<String, OnnxTensor>(); var S: OnnxTensor? = null }
    private class H(val s: OrtSession) { val res = LinkedHashMap<Int, K>(); var nr = 0; var xb: ByteBuffer? = null
        var pk: LinkedHashMap<String, P>? = null; var pkDims = HashMap<String, JSONArray>(); var total = 0 }
    /* 13 Dec: محاكي أندرويد 7 أثبت سبب الخروج: «JNI ERROR local reference table overflow (max=512)» داخل مكتبة ORT،
       لأن النموذج له 75 مدخلاً و84 مخرجاً. النسخة المجموعة (tools/twpack) تجمع حالاته الـ73 في مدخل واحد S ومخرج واحد new_S
       بنفس الحساب تماماً (الفرق 0)، فتصير 3 مدخلات و12 مخرجاً. الصفحة لا تتغير: نفرّق الأسماء هنا. */
    private const val LITE_SHA = "532f6195f75e4801ce4f99797de891debc5dc6bde27d9cfc4d9a8ab87409533a"
    private const val PK_URL = "https://tibhesm-hue.github.io/taibastore/itqan/rec/m/tw/lite-packed.onnx"
    private const val PK_SHA = "87ce02cdb9eaecba7d855d7b42631de1e2a61e274d11e5e3161ec585021fca4e"
    private const val PK_BYTES = 24886376L
    private val hs = HashMap<Int, H>()
    private var nh = 0

    fun load(c: Context, req: String, prog: (String) -> Unit, cb: (String) -> Unit) = ex.execute {
        cb(try {
            val o = JSONObject(req)
            if (o.optString("sha256").lowercase() == LITE_SHA) o.put("url", PK_URL).put("key", "lite-packed-1.onnx").put("bytes", PK_BYTES).put("sha256", PK_SHA)
            prog("start")
            val f = fetch(c, o.getString("url"), o.getString("key"), o.optLong("bytes"), o.optString("sha256"), prog)
            prog("session")
            val e = env ?: OrtEnvironment.getEnvironment().also { env = it }
            val so = OrtSession.SessionOptions()
            so.setIntraOpNumThreads(maxOf(1, o.optInt("threads", 1)))
            so.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
            val s = e.createSession(f.path, so)
            val hh = H(s)
            s.metadata.customMetadata["istithkar_pack"]?.let { js ->
                val pj = JSONObject(js); hh.total = pj.getInt("total"); val m = LinkedHashMap<String, P>(); val a = pj.getJSONArray("pack")
                for (i in 0 until a.length()) { val q = a.getJSONObject(i); m[q.getString("name")] = P(q.getInt("off"), q.getInt("n")); hh.pkDims[q.getString("name")] = q.getJSONArray("dims") }
                hh.pk = m }
            val h = ++nh; hs[h] = hh; prog("ready")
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

    /* 13 Dec («كل شوي يطلع من التطبيق»): كانت حالة النموذج (2.5 ميجا) تُنسخ في كل قطعة (3 مرات في الثانية) فتمتلئ ذاكرة الجهاز القديم
       ويغلقه النظام بعد نحو 20 ثانية. الآن لا نسخ: مخرجات القطعة نفسها تُدخل في القطعة التالية، وتُغلق بعدها؛ ومدخل الصوت في ذاكرة ثابتة واحدة */
    private fun run0(o: JSONObject): String {
        val t00 = System.nanoTime()
        val h = hs[o.getInt("h")] ?: throw Exception("no session")
        val e = env!!
        val fs = o.getJSONArray("f")
        val made = ArrayList<OnnxTensor>()
        val feeds = HashMap<String, OnnxTensor>()
        val pk = h.pk
        var rid = -1; var hasKeep = false
        for (i in 0 until fs.length()) { val t = fs.getJSONObject(i); if (t.optInt("keep") == 1) { hasKeep = true; rid = t.optInt("rid", -1); break } }
        // بلا rid (صفحة قديمة): آخر حالة كما كان سابقاً؛ وبداية سلسلة جديدة (أصفار) لا تمسّ حالات الجلسات الأخرى
        val src: K? = if (rid >= 0) h.res[rid] else if (hasKeep) h.res.values.lastOrNull() else null
        if (rid >= 0 && src == null) throw Exception("no kept rid $rid")
        if (pk != null) {
            // حالات مجموعة: إن كانت كلها «محفوظة» نمرر new_S السابق كما هو بلا نسخ؛ وإلا نبني S من القطع
            var allKeep = src?.S != null; val parts = ArrayList<JSONObject>()
            for (i in 0 until fs.length()) { val t = fs.getJSONObject(i); if (pk.containsKey(t.getString("name"))) { parts.add(t); if (t.optInt("keep") != 1) allKeep = false } }
            if (allKeep) feeds["S"] = src!!.S!!
            else {
                val bb = ByteBuffer.allocateDirect(h.total * 4).order(ByteOrder.nativeOrder()); val fb = bb.asFloatBuffer()
                val prevS = src?.S?.floatBuffer
                for (t in parts) { val p = pk[t.getString("name")]!!
                    if (t.has("b64")) { val src = ByteBuffer.wrap(Base64.decode(t.getString("b64"), Base64.NO_WRAP)).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer(); fb.position(p.off); fb.put(src) }
                    else if (t.optInt("keep") == 1 && prevS != null) { prevS.position(p.off); prevS.limit(p.off + p.n); fb.position(p.off); fb.put(prevS); prevS.clear() } }
                fb.rewind(); val ten = OnnxTensor.createTensor(e, fb, longArrayOf(h.total.toLong())); made.add(ten); feeds["S"] = ten
            }
        }
        for (i in 0 until fs.length()) {
            val t = fs.getJSONObject(i); val name = t.getString("name")
            if (pk != null && pk.containsKey(name)) continue
            val dj = t.getJSONArray("dims"); val dims = LongArray(dj.length()) { dj.getLong(it) }
            val n = dims.fold(1L) { a, b -> a * b }.toInt()
            val isLong = t.getString("type") == "int64"
            val kept = if (t.optInt("keep") == 1) src?.st?.get(name) else null
            if (kept != null) { feeds[name] = kept; continue }
            val ten: OnnxTensor
            if (t.has("b64")) {
                val raw = Base64.decode(t.getString("b64"), Base64.NO_WRAP)
                if (name == "x" && !isLong) {
                    var xb = h.xb; if (xb == null || xb.capacity() != raw.size) { xb = ByteBuffer.allocateDirect(raw.size).order(ByteOrder.nativeOrder()); h.xb = xb }
                    xb!!.clear(); val fb = xb.asFloatBuffer(); fb.put(ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer()); fb.rewind()
                    ten = OnnxTensor.createTensor(e, fb, dims)
                } else {
                    val bb = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN)
                    ten = if (isLong) OnnxTensor.createTensor(e, bb.asLongBuffer(), dims) else OnnxTensor.createTensor(e, bb.asFloatBuffer(), dims)
                }
            } else {
                val bb = ByteBuffer.allocateDirect(n * (if (isLong) 8 else 4)).order(ByteOrder.nativeOrder())
                ten = if (isLong) OnnxTensor.createTensor(e, bb.asLongBuffer(), dims) else OnnxTensor.createTensor(e, bb.asFloatBuffer(), dims)
            }
            made.add(ten); feeds[name] = ten
        }
        val out = JSONArray()
        val tr = System.nanoTime()
        val r = h.s.run(feeds)
        val nms = (System.nanoTime() - tr) / 1000000
        made.forEach { it.close() }
        if (src != null) { h.res.values.remove(src); try { src.r.close() } catch (x: Throwable) {} }
        val kk = K(r); val nrid = ++h.nr; h.res[nrid] = kk
        while (h.res.size > 8) { val f = h.res.keys.first(); try { h.res.remove(f)?.r?.close() } catch (x: Throwable) {} }
        for (kv in r) {
            val name = kv.key; val v = kv.value as OnnxTensor
            val shape = v.info.shape; val ds = JSONArray(); shape.forEach { ds.put(it) }
            val isLong = v.info.type == OnnxJavaType.INT64
            val ty = if (isLong) "int64" else "float32"
            if (name == "new_S" && pk != null) {
                kk.S = v
                for ((sn, _) in pk) out.put(JSONObject().put("name", "new_$sn").put("type", "float32").put("dims", h.pkDims[sn]).put("keep", 1).put("rid", nrid))
            } else if (name.startsWith("new_")) {
                kk.st[name.removePrefix("new_")] = v
                out.put(JSONObject().put("name", name).put("type", ty).put("dims", ds).put("keep", 1).put("rid", nrid))
            } else {
                val bb = ByteBuffer.allocate(shape.fold(1L) { a, b -> a * b }.toInt() * (if (isLong) 8 else 4)).order(ByteOrder.LITTLE_ENDIAN)
                if (isLong) bb.asLongBuffer().put(v.longBuffer) else bb.asFloatBuffer().put(v.floatBuffer)
                out.put(JSONObject().put("name", name).put("type", ty).put("dims", ds).put("b64", Base64.encodeToString(bb.array(), Base64.NO_WRAP)))
            }
        }
        return JSONObject().put("o", out).put("nms", nms).put("tms", (System.nanoTime() - t00) / 1000000).toString()
    }

    fun release(hid: Int) = ex.execute { hs.remove(hid)?.let { h -> h.res.values.forEach { try { it.r.close() } catch (x: Throwable) {} }; h.res.clear(); h.s.close() } }
}
