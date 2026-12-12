package com.istithkar.app

import android.content.Context
import org.json.JSONObject
import java.util.TimeZone

/** إعدادات الصلاة القادمة من الصفحة (تُحفظ هنا لتعمل التنبيهات والتطبيق مغلق). */
class Prefs(val lat: Double, val lng: Double, val place: String, val on: JSONObject, val qn: JSONObject, val iq: JSONObject, val pre: JSONObject, val off: JSONObject, val fr: JSONObject = JSONObject(), val sl: JSONObject = JSONObject(), val wg: JSONObject = JSONObject(), val ws: String = "", val th: JSONObject = JSONObject(), val wd: org.json.JSONArray = org.json.JSONArray()) {
    fun isOn(k: String) = on.optInt(k, 0) == 1
    fun iqOn(k: String): Boolean = if (qn.has(k) && !qn.isNull(k)) qn.optInt(k, 0) == 1 else isOn(k)
    fun iqMin(k: String) = iq.optInt(k, 0)
    fun preMin(k: String) = pre.optInt(k, 0)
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
                Prefs(j.getDouble("lat"), j.getDouble("lng"), j.optString("pl", ""), j.optJSONObject("on") ?: JSONObject(), j.optJSONObject("qn") ?: JSONObject(), j.optJSONObject("iq") ?: JSONObject(), j.optJSONObject("pre") ?: JSONObject(), j.optJSONObject("of") ?: JSONObject(), j.optJSONObject("fr") ?: JSONObject(), j.optJSONObject("sl") ?: JSONObject(), j.optJSONObject("wg") ?: JSONObject(), j.optString("ws", ""), j.optJSONObject("th") ?: JSONObject(), j.optJSONArray("wd") ?: org.json.JSONArray())
            } catch (e: Exception) { null }
        }
    }
}
