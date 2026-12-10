package com.istithkar.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val t = i.getLongExtra("t", 0)
        if (t > 0) Scheduler.fire(c, t)
        PrayerWidget.refresh(c)
        Scheduler.schedule(c)
    }
}
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { PrayerWidget.refresh(c); Scheduler.schedule(c) }
}
