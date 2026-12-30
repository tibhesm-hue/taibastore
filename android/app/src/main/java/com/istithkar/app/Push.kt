package com.istithkar.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat

/* 17 Dec owner («نعم سو كل شيء»): تنبيهات الخادم عبر فايربيس — رنين المكالمة مثل اتصال الجوال، ورسائل القروبات */
object Push {
    @Volatile var visible = false
    private const val CALL_CH = "itq_call"; private const val MSG_CH = "itq_msg"
    fun tok(c: Context): String = c.getSharedPreferences("fcm", 0).getString("t", "") ?: ""
    fun saveTok(c: Context, t: String) { c.getSharedPreferences("fcm", 0).edit().putString("t", t).apply(); MainActivity.onTok(t) }
    private fun nm(c: Context) = androidx.core.content.ContextCompat.getSystemService(c, NotificationManager::class.java)!!
    private fun chans(c: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val m = nm(c)
        if (m.getNotificationChannel(CALL_CH) == null) {
            val ch = NotificationChannel(CALL_CH, "المكالمات", NotificationManager.IMPORTANCE_HIGH)
            ch.enableVibration(true); ch.vibrationPattern = longArrayOf(0, 700, 300, 700, 300, 700)
            ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            ch.lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
            m.createNotificationChannel(ch)
        }
        if (m.getNotificationChannel(MSG_CH)?.name?.toString() != "رسائل المجموعات") { /* 30 Dec: التسمية «مجموعة»؛ إعادة الإنشاء بنفس الرمز تغيّر الاسم فقط ولا تمسّ اختيار المستخدم */
            val ch = NotificationChannel(MSG_CH, "رسائل المجموعات", NotificationManager.IMPORTANCE_HIGH)
            ch.enableVibration(true); ch.vibrationPattern = longArrayOf(0, 300, 120, 300)
            m.createNotificationChannel(ch)
        }
    }
    private fun open(c: Context, u: String, rq: Int): PendingIntent {
        val i = Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        val go = u.removePrefix("#go=").replace(Regex("[^a-zA-Z0-9:_-]"), ""); if (go.isNotEmpty()) i.putExtra("go", go)
        return PendingIntent.getActivity(c, rq, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    fun call(c: Context, t: String, b: String, u: String) {
        if (visible) return /* التطبيق مفتوح: الصفحة نفسها ترنّ وتعرض شاشة الاتصال */
        chans(c)
        val pi = open(c, u, 4001)
        val n = NotificationCompat.Builder(c, CALL_CH).setSmallIcon(R.drawable.ic_stat).setContentTitle(t).setContentText(b)
            .setPriority(NotificationCompat.PRIORITY_MAX).setCategory(NotificationCompat.CATEGORY_CALL).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pi).setFullScreenIntent(pi, true).addAction(0, "📞 رد", pi).setAutoCancel(true).setOngoing(true).setTimeoutAfter(50000L)
        if (Build.VERSION.SDK_INT < 26) { n.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), android.media.AudioManager.STREAM_RING); n.setVibrate(longArrayOf(0, 700, 300, 700, 300, 700)) }
        val nf = n.build(); nf.flags = nf.flags or android.app.Notification.FLAG_INSISTENT
        try { nm(c).notify("itqcall", 4001, nf) } catch (e: SecurityException) {}
    }
    fun cancelCall(c: Context) { try { nm(c).cancel("itqcall", 4001) } catch (e: Throwable) {} }
    fun msg(c: Context, t: String, b: String, g: String, u: String) {
        if (visible) return
        chans(c)
        val n = NotificationCompat.Builder(c, MSG_CH).setSmallIcon(R.drawable.ic_stat).setContentTitle(t).setContentText(b).setStyle(NotificationCompat.BigTextStyle().bigText(b))
            .setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_MESSAGE).setAutoCancel(true).setContentIntent(open(c, u, g.hashCode()))
        if (Build.VERSION.SDK_INT < 26) n.setVibrate(longArrayOf(0, 300, 120, 300)).setDefaults(NotificationCompat.DEFAULT_SOUND)
        try { nm(c).notify(g.take(60), 4002, n.build()) } catch (e: SecurityException) {}
    }
}
