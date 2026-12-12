package com.istithkar.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val t = i.getLongExtra("t", 0)
        /* 12 Dec owner («ونبه حان وقت الصلاة قبل بـ1… التنبيهات مضطربة»): السجل أثبت أن جوال هونر يُطلق المنبّه أحياناً قبل وقته بنصف دقيقة ثم يُطلقه مرة ثانية في وقته؛ فإن جاء مبكراً لا يُنبَّه، ويُضبط من جديد على وقته بالضبط */
        if (t > 0 && System.currentTimeMillis() < t - 1500) { Scheduler.exactAt(c, t); return }
        if (t > 0) Scheduler.fire(c, t)
        PrayerWidget.refresh(c)
        Scheduler.schedule(c)
    }
}
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { PrayerWidget.refresh(c); Scheduler.schedule(c) }
}
