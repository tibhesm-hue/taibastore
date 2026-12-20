package com.istithkar.app

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build

/* 20 Dec owner: مخرج صوت المكالمة، سماعة الأذن أو مكبّر الصوت */
object Spk {
    fun set(c: Context, on: Boolean) {
        try {
            val am = androidx.core.content.ContextCompat.getSystemService(c, AudioManager::class.java) ?: return
            if (Build.VERSION.SDK_INT >= 31) {
                if (on) {
                    val d = am.availableCommunicationDevices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
                    if (d != null) am.setCommunicationDevice(d)
                } else am.clearCommunicationDevice()
            }
            @Suppress("DEPRECATION")
            am.isSpeakerphoneOn = on
        } catch (e: Throwable) {}
    }
}
