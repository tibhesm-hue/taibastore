import com.istithkar.app.Ort
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.LinkedBlockingQueue
fun main(a: Array<String>) {
    val man = JSONObject(java.io.File(a[0]).readText()).getJSONArray("tiers").getJSONObject(0)
    val m = man.getJSONObject("manifest")
    val q = LinkedBlockingQueue<String>()
    val req = JSONObject().put("url", "https://tilawa.dev/v3/" + man.getString("base") + m.getString("file")).put("key", man.getString("id") + "/" + m.getString("file")).put("bytes", m.getLong("bytes")).put("sha256", m.getString("sha256")).put("threads", 1)
    Ort.load(android.content.Context(), req.toString(), { p -> println("prog " + p) }) { q.put(it) }
    val lr = JSONObject(q.take()); println("load " + lr); val h = lr.getInt("h")
    val win = m.getInt("window"); val mels = m.getJSONObject("fbank").getInt("mels")
    val states = m.getJSONArray("states")
    val rnd = java.util.Random(1); val t0 = System.currentTimeMillis()
    for (it in 0 until 900) {
        val f = JSONArray()
        val bb = java.nio.ByteBuffer.allocate(win * mels * 4).order(java.nio.ByteOrder.LITTLE_ENDIAN); repeat(win * mels) { bb.putFloat((rnd.nextGaussian() * 2 - 10).toFloat()) }
        f.put(JSONObject().put("name", "x").put("type", "float32").put("dims", JSONArray(listOf(1, win, mels))).put("b64", java.util.Base64.getEncoder().encodeToString(bb.array())))
        for (i in 0 until states.length()) { val s = states.getJSONObject(i); val o = JSONObject().put("name", s.getString("name")).put("type", s.getString("dtype")).put("dims", s.getJSONArray("shape")); if (it == 0) o.put("z", 1) else o.put("keep", 1); f.put(o) }
        Ort.run(JSONObject().put("h", h).put("f", f).toString()) { q.put(it) }
        val r = JSONObject(q.take()); if (r.has("err")) { println("ERR at $it: " + r); return }
        if (it % 150 == 0) { println("rss " + java.io.File("/proc/self/status").readLines().first { l -> l.startsWith("VmRSS") }) }
        if (it % 150 == 0) { val o = r.getJSONArray("o"); var keep = 0; var lp = ""; for (k in 0 until o.length()) { val x = o.getJSONObject(k); if (x.optInt("keep") == 1) keep++ else if (x.getString("name") == "log_probs") lp = x.getJSONArray("dims").toString() }; println("run $it ok outs=${o.length()} keep=$keep log_probs=$lp") }
    }
    println("900 runs ms=" + (System.currentTimeMillis() - t0)); Ort.release(h); Thread.sleep(500); System.exit(0)
}
