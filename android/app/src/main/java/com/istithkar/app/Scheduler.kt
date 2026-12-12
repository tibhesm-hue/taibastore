package com.istithkar.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

object Scheduler {
    /* 12 Dec: canScheduleExactAlarms من أندرويد 12، وsetExactAndAllowWhileIdle من 6؛ الأجهزة الأقدم كانت تتعطل عندها */
    private fun canExact(am: AlarmManager) = if (android.os.Build.VERSION.SDK_INT >= 31) am.canScheduleExactAlarms() else true
    private fun soft(am: AlarmManager, t: Long, pi: PendingIntent) { if (android.os.Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi) else am.set(AlarmManager.RTC_WAKEUP, t, pi) }
    private fun exact(am: AlarmManager, t: Long, pi: PendingIntent) { if (android.os.Build.VERSION.SDK_INT >= 23) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi) else am.setExact(AlarmManager.RTC_WAKEUP, t, pi) }
    /** يضبط المنبّه التالي فقط؛ وعند وقوعه يُضبط الذي بعده. */
    fun schedule(c: Context) {
        val p = Prefs.load(c) ?: return
        val now = System.currentTimeMillis()
        val all = Events.list(p, now)
        val next = all.firstOrNull { it.t > now + 500 } ?: return
        val am = androidx.core.content.ContextCompat.getSystemService(c, AlarmManager::class.java)!!
        val pi = PendingIntent.getBroadcast(c, 77, Intent(c, AlarmReceiver::class.java).putExtra("t", next.t), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        /* 12 Dec owner («حاط قبل بـ5 ونبه قبل بـ3»): الجوال يؤخّر المنبّهات العادية وقت توفير الطاقة (كان التأخير دقيقة ونصف)؛ التنبيهات الحقيقية تُضبط منبّهاً دقيقاً لا يؤخّره الجوال، وتحديث الأداة وحده يبقى عادياً */
        val real = all.any { it.t == next.t && it.type != "r" }
        try {
            if (real && canExact(am)) {
                val show = PendingIntent.getActivity(c, 78, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
                am.setAlarmClock(AlarmManager.AlarmClockInfo(next.t, show), pi)
            } else if (canExact(am)) exact(am, next.t, pi)
            else soft(am, next.t, pi)
        } catch (e: SecurityException) { soft(am, next.t, pi) }
    }
    fun exactAt(c: Context, t: Long) {
        val am = androidx.core.content.ContextCompat.getSystemService(c, AlarmManager::class.java)!!
        val pi = PendingIntent.getBroadcast(c, 77, Intent(c, AlarmReceiver::class.java).putExtra("t", t), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        try {
            if (canExact(am)) am.setAlarmClock(AlarmManager.AlarmClockInfo(t, PendingIntent.getActivity(c, 78, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)), pi)
            else soft(am, t, pi)
        } catch (e: SecurityException) { soft(am, t, pi) }
    }
    fun fire(c: Context, t: Long) {
        val p = Prefs.load(c) ?: return
        val L = Events.list(p, t).filter { it.t == t && it.type != "r" }
        /* 12 Dec owner («كيف حان وقت الصلاة وبقي عليها وقت… شف المشكلة لا تخمن»): سجل بكل تنبيه أطلقه التطبيق (وقته المحدد ووقت إطلاقه الفعلي ونوعه) ليُفحص بدقة */
        try {
            val sp = c.getSharedPreferences("flog", 0); val a = org.json.JSONArray(sp.getString("l", "[]"))
            val now = System.currentTimeMillis()
            if (L.isEmpty()) a.put(org.json.JSONObject().put("at", now).put("t", t).put("ty", "none").put("ti", ""))
            L.forEach { a.put(org.json.JSONObject().put("at", now).put("t", it.t).put("ty", it.type).put("ti", it.title).put("tz", p.tz).put("la", p.lat).put("ln", p.lng)) }
            val b = org.json.JSONArray(); for (i in maxOf(0, a.length() - 40) until a.length()) b.put(a.get(i))
            sp.edit().putString("l", b.toString()).apply()
        } catch (e: Exception) {}
        L.filter { !it.type.startsWith("s_") }.forEach { Notifier.show(c, it.type, it.title, it.body, (it.t / 1000).toInt()) }
        L.filter { it.type == "s_off" }.forEach { Silent.off(c) }
        L.filter { it.type == "s_on" }.forEach { Silent.on(c, it.title) }
    }
}
