package com.istithkar.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/* 17 Dec owner («الصوت يقطع إذا طلعت من البرنامج… ولا تطلع أيقونة… كيف أقطعه؟»): أثناء المكالمة خدمة ظاهرة بالميكروفون، فيبقى الصوت خارج البرنامج، وإشعار ثابت «مكالمة جارية» فيه «إنهاء المكالمة» */
class CallService : Service() {
    private var wl: android.os.PowerManager.WakeLock? = null
    override fun onBind(i: Intent?): IBinder? = null
    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (i?.action == "hang") { MainActivity.hangJs(); stop(); return START_NOT_STICKY }
        val nm = i?.getStringExtra("nm") ?: "مكالمة"
        val m = androidx.core.content.ContextCompat.getSystemService(this, NotificationManager::class.java)!!
        if (Build.VERSION.SDK_INT >= 26 && m.getNotificationChannel("itq_oncall") == null) {
            val ch = NotificationChannel("itq_oncall", "مكالمة جارية", NotificationManager.IMPORTANCE_LOW); ch.setSound(null, null); ch.enableVibration(false); m.createNotificationChannel(ch)
        }
        val open = PendingIntent.getActivity(this, 4101, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val hang = PendingIntent.getService(this, 4102, Intent(this, CallService::class.java).setAction("hang"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(this, "itq_oncall").setSmallIcon(R.drawable.ic_stat).setContentTitle("📞 مكالمة جارية · " + nm).setContentText("اضغط للرجوع إلى المكالمة")
            .setOngoing(true).setCategory(NotificationCompat.CATEGORY_CALL).setUsesChronometer(true).setWhen(System.currentTimeMillis()).setContentIntent(open)
            .addAction(0, "🔴 إنهاء المكالمة", hang).setPriority(NotificationCompat.PRIORITY_LOW).build()
        try {
            if (Build.VERSION.SDK_INT >= 30) startForeground(4100, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE) else startForeground(4100, n)
        } catch (e: Throwable) { stopSelf(); return START_NOT_STICKY }
        if (wl == null) try { wl = (getSystemService(Context.POWER_SERVICE) as android.os.PowerManager).newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "istithkar:call").apply { acquire(3 * 3600 * 1000L) } } catch (e: Throwable) {}
        return START_NOT_STICKY
    }
    private fun stop() { try { wl?.release() } catch (e: Throwable) {}; wl = null; if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE) else @Suppress("DEPRECATION") stopForeground(true); stopSelf() }
    override fun onDestroy() { try { wl?.release() } catch (e: Throwable) {}; wl = null; super.onDestroy() }
    companion object {
        fun on(c: Context, nm: String) { if (BuildConfig.STORE) return; try { val i = Intent(c, CallService::class.java).putExtra("nm", nm); if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i) } catch (e: Throwable) {} }
        fun off(c: Context) { try { c.stopService(Intent(c, CallService::class.java)) } catch (e: Throwable) {} }
    }
}
