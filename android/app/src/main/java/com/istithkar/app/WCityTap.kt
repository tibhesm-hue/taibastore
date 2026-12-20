package com.istithkar.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/* 20 Dec owner («ابي اذا ضغطت المدينة يطلع موقعي»): لمسة اسم المدينة في الأداة ترجعها لموقعه الحقيقي حتى يختار مدينة أخرى في التطبيق */
class WCityTap : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        c.getSharedPreferences("prayer", 0).edit().putLong("wreal", System.currentTimeMillis()).apply()
        PrayerWidget.refresh(c)
    }
}
