package com.istithkar.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import androidx.core.app.NotificationCompat

object Notifier {
    /* 10 Dec owner («كل صلاة لها تنبيه خاص… والإقامة لها تنبيه»): قناة مستقلة لأذان كل صلاة ولإقامتها، فلكل واحدة نغمتها؛ والفجر افتراضياً بنغمة المنبّه القوية */
    private val PN = linkedMapOf("f" to "الفجر", "d" to "الظهر", "a" to "العصر", "m" to "المغرب", "i" to "العشاء")
    private val CH: Map<String, String> by lazy {
        val m = LinkedHashMap<String, String>()
        for ((k, v) in PN) m["a_$k"] = "أذان $v"
        for ((k, v) in PN) m["q_$k"] = "إقامة $v"
        m["p"] = "قبل الأذان"; m["n"] = "الشروق ونصف الليل والثلث الأخير"; m
    }
    fun channels(c: Context) {
        val m = c.getSystemService(NotificationManager::class.java)
        for ((id, name) in CH) {
            if (m.getNotificationChannel("itq_$id") == null) {
                val ch = NotificationChannel("itq_$id", name, NotificationManager.IMPORTANCE_HIGH)
                ch.enableVibration(true); ch.vibrationPattern = longArrayOf(0, 300, 120, 300)
                if (id == "a_f") ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                m.createNotificationChannel(ch)
            }
        }
        for (old in listOf("itq_a", "itq_q")) if (m.getNotificationChannel(old) != null) m.deleteNotificationChannel(old)
    }
    fun show(c: Context, type: String, title: String, body: String, id: Int) {
        channels(c)
        val pi = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(c, "itq_$type").setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true).setContentIntent(pi).setCategory(NotificationCompat.CATEGORY_REMINDER).build()
        try { c.getSystemService(NotificationManager::class.java).notify(id, n) } catch (e: SecurityException) {}
    }
}
