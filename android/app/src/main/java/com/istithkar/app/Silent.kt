package com.istithkar.app

import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager

/* 11 Dec owner («يخلي الجوال صامت مدة محددة ثم يرجعه»): يحفظ وضع الجوال قبل الصلاة ويرجعه كما كان */
object Silent {
    private fun sp(c: Context) = c.getSharedPreferences("silent", 0)
    fun granted(c: Context) = androidx.core.content.ContextCompat.getSystemService(c, NotificationManager::class.java)!!.isNotificationPolicyAccessGranted
    fun on(c: Context, md: String) {
        if (!granted(c)) return
        val am = androidx.core.content.ContextCompat.getSystemService(c, AudioManager::class.java)!!
        if (!sp(c).getBoolean("act", false)) sp(c).edit().putInt("prev", am.ringerMode).putBoolean("act", true).apply()
        try { am.ringerMode = if (md == "v") AudioManager.RINGER_MODE_VIBRATE else AudioManager.RINGER_MODE_SILENT } catch (e: Exception) {}
    }
    fun off(c: Context) {
        if (!sp(c).getBoolean("act", false)) return
        val am = androidx.core.content.ContextCompat.getSystemService(c, AudioManager::class.java)!!
        try { if (granted(c)) am.ringerMode = sp(c).getInt("prev", AudioManager.RINGER_MODE_NORMAL) } catch (e: Exception) {}
        sp(c).edit().putBoolean("act", false).apply()
    }
}
