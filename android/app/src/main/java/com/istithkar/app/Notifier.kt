package com.istithkar.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat

object Notifier {
    private val CH = mapOf("a" to "أذان الصلاة", "q" to "إقامة الصلاة", "p" to "قبل الأذان", "n" to "الشروق ونصف الليل والثلث الأخير")
    fun channels(c: Context) {
        val m = c.getSystemService(NotificationManager::class.java)
        for ((id, name) in CH) {
            if (m.getNotificationChannel("itq_$id") == null) {
                val ch = NotificationChannel("itq_$id", name, NotificationManager.IMPORTANCE_HIGH)
                ch.enableVibration(true); ch.vibrationPattern = longArrayOf(0, 300, 120, 300)
                m.createNotificationChannel(ch)
            }
        }
    }
    fun show(c: Context, type: String, title: String, body: String, id: Int) {
        channels(c)
        val pi = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(c, "itq_$type").setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true).setContentIntent(pi).setCategory(NotificationCompat.CATEGORY_REMINDER).build()
        try { c.getSystemService(NotificationManager::class.java).notify(id, n) } catch (e: SecurityException) {}
    }
}
