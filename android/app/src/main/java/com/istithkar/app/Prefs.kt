package com.istithkar.app

import android.content.Context
import org.json.JSONObject
import java.util.TimeZone

/** إعدادات الصلاة القادمة من الصفحة (تُحفظ هنا لتعمل التنبيهات والتطبيق مغلق). */
class Prefs(val lat: Double, val lng: Double, val place: String, val on: JSONObject, val qn: JSONObject, val iq: JSONObject, val pre: JSONObject, val off: JSONObject, val fr: JSONObject = JSONObject(), val sl: JSONObject = JSONObject(), val wg: JSONObject = JSONObject(), val ws: String = "", val th: JSONObject = JSONObject(), val wd: org.json.JSONArray = org.json.JSONArray(), val vl: JSONObject? = null, val wr: Long = 0L, val wsd: String = "", val zr: org.json.JSONArray = org.json.JSONArray()) {
    /* 20 Dec owner: الأداة تتبع المدينة التي اختارها في استذكار (vl)، والتنبيهات تبقى على الموقع الحقيقي؛ ولمسة المدينة في الأداة تعيدها لموقعه (wr) حتى يختار مدينة أخرى */
    private val uv: Boolean get() = vl != null && vl.has("lat") && vl.optLong("at", 0L) > wr
    val wlat: Double get() = if (uv) vl!!.optDouble("lat", lat) else lat
    val wlng: Double get() = if (uv) vl!!.optDouble("lng", lng) else lng
    val wpl: String get() = if (uv) vl!!.optString("n", place) else place
    fun isOn(k: String) = on.optInt(k, 0) == 1
    fun iqOn(k: String): Boolean = if (qn.has(k) && !qn.isNull(k)) qn.optInt(k, 0) == 1 else isOn(k)
    fun iqMin(k: String) = iq.optInt(k, 0)
    fun preMin(k: String) = pre.optInt(k, 0)
    /* 12 Dec owner («الجمعة… ما فيه إقامة… استعد لصلاة الجمعة… حان وقت صلاة الجمعة»): ضبط الجمعة مستقل عن الظهر */
    fun isFri(ms: Long): Boolean = java.util.Calendar.getInstance().apply { timeInMillis = ms }.get(java.util.Calendar.DAY_OF_WEEK) == java.util.Calendar.FRIDAY
    fun iqAt(k: String, at: Long): Int = if (k == "d" && isFri(at)) 0 else iqMin(k)
    fun frAdhan(): Boolean = if (fr.has("a")) fr.optInt("a", 0) == 1 else isOn("d")
    fun frPre(): Int = if (fr.has("r")) (if (fr.optInt("r", 0) == 1) fr.optInt("rm", 15) else 0) else preMin("d")
    fun offMin(k: String) = off.optInt(k, 0)
    val tz: Double get() = TimeZone.getDefault().getOffset(System.currentTimeMillis()) / 3600000.0

    companion object {
        private const val F = "prayer"
        fun save(c: Context, json: String) { c.getSharedPreferences(F, 0).edit().putString("j", json).apply() }
        fun load(c: Context): Prefs? {
            val s = c.getSharedPreferences(F, 0).getString("j", null) ?: return null
            return try {
                val j = JSONObject(s)
                if (!j.has("lat") || j.isNull("lat")) return null
                /* 24 Dec owner: موقع أخذته الأداة بلمسة المدينة (nl) يُعتمد ما دام أحدث من موقع الصفحة (lt) */
                var la = j.getDouble("lat"); var ln = j.getDouble("lng"); var pl = j.optString("pl", "")
                try { val ns = c.getSharedPreferences(F, 0).getString("nl", null); if (ns != null) { val n = JSONObject(ns); if (n.has("lat") && n.optLong("at", 0L) > j.optLong("lt", 0L)) { la = n.getDouble("lat"); ln = n.getDouble("lng"); val np = n.optString("pl", ""); if (np.isNotBlank()) pl = np } } } catch (e: Exception) {}
                Prefs(la, ln, pl, j.optJSONObject("on") ?: JSONObject(), j.optJSONObject("qn") ?: JSONObject(), j.optJSONObject("iq") ?: JSONObject(), j.optJSONObject("pre") ?: JSONObject(), j.optJSONObject("of") ?: JSONObject(), j.optJSONObject("fr") ?: JSONObject(), j.optJSONObject("sl") ?: JSONObject(), j.optJSONObject("wg") ?: JSONObject(), j.optString("ws", ""), j.optJSONObject("th") ?: JSONObject(), j.optJSONArray("wd") ?: org.json.JSONArray(), j.optJSONObject("vl"), c.getSharedPreferences(F, 0).getLong("wreal", 0L), j.optString("wsd", ""), j.optJSONArray("zr") ?: org.json.JSONArray())
            } catch (e: Exception) { null }
        }
    }
}
