package com.istithkar.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

object Scheduler {
    /** يضبط المنبّه التالي فقط؛ وعند وقوعه يُضبط الذي بعده. */
    fun schedule(c: Context) {
        val p = Prefs.load(c) ?: return
        val now = System.currentTimeMillis()
        val next = Events.list(p, now).firstOrNull { it.t > now + 500 } ?: return
        val am = c.getSystemService(AlarmManager::class.java)
        val pi = PendingIntent.getBroadcast(c, 77, Intent(c, AlarmReceiver::class.java).putExtra("t", next.t), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        try {
            if (am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.t, pi)
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.t, pi)
        } catch (e: SecurityException) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.t, pi) }
    }
    fun fire(c: Context, t: Long) {
        val p = Prefs.load(c) ?: return
        val L = Events.list(p, t).filter { it.t == t && it.type != "r" }
        L.filter { !it.type.startsWith("s_") }.forEach { Notifier.show(c, it.type, it.title, it.body, (it.t / 1000).toInt()) }
        L.filter { it.type == "s_off" }.forEach { Silent.off(c) }
        L.filter { it.type == "s_on" }.forEach { Silent.on(c, it.title) }
    }
}
