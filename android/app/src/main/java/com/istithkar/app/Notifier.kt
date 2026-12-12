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
    /* 12 Dec owner («نعم عدل»): قنوات الإشعارات من أندرويد 8؛ في الأجهزة الأقدم تُعطى النغمة والاهتزاز للإشعار نفسه */
    private val O = android.os.Build.VERSION.SDK_INT >= 26
    private fun old(c: Context, b: NotificationCompat.Builder, id: String?, loud: Boolean): NotificationCompat.Builder {
        if (O) return b
        if (loud) { (if (id == null) null else curUri(c, id))?.let { b.setSound(it, android.media.AudioManager.STREAM_ALARM) }; b.setVibrate(longArrayOf(0, 300, 120, 300)) }
        return b
    }
    /* 10 Dec owner («كل صلاة لها تنبيه خاص… والإقامة لها تنبيه»): قناة مستقلة لأذان كل صلاة ولإقامتها، فلكل واحدة نغمتها؛ والفجر افتراضياً بنغمة المنبّه القوية */
    private val PN = linkedMapOf("f" to "الفجر", "d" to "الظهر", "a" to "العصر", "m" to "المغرب", "i" to "العشاء")
    private val CH: Map<String, String> by lazy {
        val m = LinkedHashMap<String, String>()
        for ((k, v) in PN) m["a_$k"] = "أذان $v"
        for ((k, v) in PN) m["q_$k"] = "إقامة $v"
        m["p"] = "اقترب وقت الأذان"; m["h"] = "نصف الليل"; m["t"] = "الثلث الأخير من الليل"; m["s"] = "الشروق"; m["jb"] = "التبكير للجمعة"; m["pj"] = "استعد لصلاة الجمعة"; m["n"] = "تذكير الجمعة"; m
    }
    /* 10 Dec owner («كيف أختار النغمة» — جوال هونر لا يُظهر خيار الصوت في إعدادات القناة): النغمة تُختار من داخل التطبيق، وتُحفظ، وتُنشأ القناة من جديد بالنغمة المختارة */
    private fun sp(c: Context) = c.getSharedPreferences("tones", 0)
    fun cid(c: Context, id: String): String { val v = sp(c).getInt("v_$id", 0); return if (v == 0) "itq_$id" else "itq_${id}_$v" }
    fun setTone(c: Context, id: String, uri: String?) {
        val m = androidx.core.content.ContextCompat.getSystemService(c, NotificationManager::class.java)!!
        if (O) try { m.deleteNotificationChannel(cid(c, id)) } catch (e: Exception) {}
        val v = sp(c).getInt("v_$id", 0) + 1
        sp(c).edit().putInt("v_$id", v).putString("u_$id", uri ?: "-").apply()
        channels(c)
    }
    /* 12 Dec owner («هذه نغمات… حطهن كنغمة افتراضية ويقدر يغير بالجوال»): نغمات صوتية من التطبيق هي الافتراضية، ومن اختار نغمة بنفسه تبقى نغمته */
    fun defRaw(id: String): String? = when {
        id.startsWith("a_") -> "tn_adhan"; id.startsWith("q_") -> "tn_iqama"
        id == "p" -> "tn_near"; id == "s" -> "tn_sunrise"; id == "jb" || id == "pj" -> "tn_jumua"; id == "h" -> "tn_half"; id == "t" -> "tn_third"; else -> null
    }
    fun defUri(c: Context, id: String): android.net.Uri? = defRaw(id)?.let { android.net.Uri.parse("android.resource://${c.packageName}/raw/$it") }
    /* 12 Dec owner («حط اسم النغمة… ويسمعها»): اسم النغمة الحالية، وتشغيلها للسماع */
    fun defName(id: String): String? = when (defRaw(id)) {
        "tn_adhan" -> "حان وقت الصلاة"; "tn_iqama" -> "استعد للصلاة"; "tn_near" -> "اقترب وقت الأذان"
        "tn_half" -> "حان وقت نصف الليل"; "tn_sunrise" -> "حان وقت الشروق"; "tn_jumua" -> "استعد لصلاة الجمعة"; "tn_third" -> "حان وقت ثلث الليل الأخير"; else -> null
    }
    /* 12 Dec owner («ما أقدر أحطها… الافتراضي»): قائمة نغمات بعض الجوالات (هونر) لا تُظهر «الافتراضي»؛ فنغمات التطبيق تُختار من داخله */
    val RAW = linkedMapOf("tn_adhan" to "حان وقت الصلاة", "tn_iqama" to "استعد للصلاة", "tn_near" to "اقترب وقت الأذان", "tn_sunrise" to "حان وقت الشروق", "tn_half" to "حان وقت نصف الليل", "tn_third" to "حان وقت ثلث الليل الأخير", "tn_jumua" to "استعد لصلاة الجمعة")
    fun rawUri(c: Context, r: String): android.net.Uri = android.net.Uri.parse("android.resource://${c.packageName}/raw/$r")
    fun setApp(c: Context, id: String, r: String) { if (!RAW.containsKey(r)) return; if (r == defRaw(id)) resetTone(c, id) else setTone(c, id, rawUri(c, r).toString()) }
    fun curRaw(c: Context, id: String): String { val u = curUri(c, id)?.toString() ?: return ""; val p = "android.resource://${c.packageName}/raw/"; return if (u.startsWith(p)) u.removePrefix(p) else "" }
    fun curUri(c: Context, id: String): android.net.Uri? {
        val u = sp(c).getString("u_$id", null)
        return when (u) { null -> defUri(c, id) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION); "-" -> null; else -> android.net.Uri.parse(u) }
    }
    fun toneName(c: Context, id: String): String {
        if (sp(c).getString("u_$id", null) == null && defRaw(id) == null) return "نغمة الجوال"
        val u = curUri(c, id) ?: return "بلا صوت"
        if (u == defUri(c, id)) return defName(id) ?: "نغمة الجوال"
        RAW[curRaw(c, id)]?.let { return it }
        return try { RingtoneManager.getRingtone(c, u)?.getTitle(c) ?: "نغمة مختارة" } catch (e: Exception) { "نغمة مختارة" }
    }
    /* 12 Dec owner («أحط استمع ما يستمع»): الجوال كان على الاهتزاز فلا يُسمع صوت التنبيهات؛ السماع صار بصوت الوسائط، ويُخبَر إن كانت النغمة بلا صوت أو صوت الوسائط مكتوماً */
    private var mp: android.media.MediaPlayer? = null
    fun playRaw(c: Context, r: String) { if (RAW.containsKey(r)) playU(c, rawUri(c, r)) }
    fun play(c: Context, id: String) = playU(c, curUri(c, id))
    private fun playU(c: Context, u: android.net.Uri?) {
        try { mp?.release() } catch (e: Exception) {}; mp = null
        if (u == null) { android.widget.Toast.makeText(c, "هذه النغمة بلا صوت؛ اضغط «تغيير» واختر نغمة", android.widget.Toast.LENGTH_LONG).show(); return }
        val am = androidx.core.content.ContextCompat.getSystemService(c, android.media.AudioManager::class.java)!!
        if (am.getStreamVolume(android.media.AudioManager.STREAM_MUSIC) == 0) android.widget.Toast.makeText(c, "صوت الوسائط مكتوم؛ ارفعه من أزرار الصوت", android.widget.Toast.LENGTH_LONG).show()
        try {
            val p = android.media.MediaPlayer()
            p.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            p.setDataSource(c, u)
            p.setOnCompletionListener { try { it.release() } catch (e: Exception) {}; if (mp === it) mp = null }
            p.prepare(); p.start(); mp = p
        } catch (e: Exception) { android.widget.Toast.makeText(c, "تعذّر تشغيل النغمة", android.widget.Toast.LENGTH_SHORT).show() }
    }
    private fun migrate(c: Context, m: NotificationManager) {
        if (sp(c).getInt("dv", 0) >= 1) return
        val e = sp(c).edit()
        for (id in CH.keys) if (defRaw(id) != null && sp(c).getString("u_$id", null) == null) {
            if (O) try { m.deleteNotificationChannel(cid(c, id)) } catch (x: Exception) {}
            e.putInt("v_$id", sp(c).getInt("v_$id", 0) + 1)
        }
        e.putInt("dv", 1).commit()
    }
    /* 12 Dec owner («ليش ما حطيت لها النغمة؟»): «بلا صوت» القديمة جاءت من قائمة نغمات بعض الجوالات (هونر) التي ترجع فارغة، فتُعاد مرة واحدة إلى نغمة التطبيق */
    private fun migrate2(c: Context, m: NotificationManager) {
        if (sp(c).getInt("dv", 0) >= 2) return
        for (id in CH.keys) if (sp(c).getString("u_$id", null) == "-") resetTone(c, id, false)
        sp(c).edit().putInt("dv", 2).commit()
    }
    private fun migrate3(c: Context, m: NotificationManager) {
        if (sp(c).getInt("dv", 0) >= 3) return
        val e = sp(c).edit()
        for (id in CH.keys) { if (O) try { m.deleteNotificationChannel(cid(c, id)) } catch (x: Exception) {}; e.putInt("v_$id", sp(c).getInt("v_$id", 0) + 1) }
        e.putInt("dv", 3).commit()
    }
    /* التنبيه الهادئ: بلا صوت ولا نافذة، في قائمة الإشعارات وشاشة القفل، والضغط يفتح الشيء نفسه */
    private fun quiet(c: Context, go: String, exp: Long, title: String, body: String) {
        val m = androidx.core.content.ContextCompat.getSystemService(c, NotificationManager::class.java)!!
        if (O && m.getNotificationChannel("itq_z") == null) {
            val ch = NotificationChannel("itq_z", "الأذكار والورد (هادئ)", NotificationManager.IMPORTANCE_LOW)
            ch.setSound(null, null); ch.enableVibration(false); ch.lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
            m.createNotificationChannel(ch)
        }
        val it = Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("go", go)
        val pi = PendingIntent.getActivity(c, go.hashCode(), it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = old(c, NotificationCompat.Builder(c, "itq_z"), null, false).setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setContentText(body).setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_LOW).setAutoCancel(true).setContentIntent(pi).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setTimeoutAfter(exp * 60000L).build()
        try { m.notify(go, 2000, n) } catch (e: SecurityException) {}
    }
    private fun custom(c: Context, i: String, title: String, body: String) {
        val m = androidx.core.content.ContextCompat.getSystemService(c, NotificationManager::class.java)!!
        val chId = cid(c, i)
        if (O && m.getNotificationChannel(chId) == null) {
            val ch = NotificationChannel(chId, title, NotificationManager.IMPORTANCE_HIGH)
            ch.enableVibration(true); ch.vibrationPattern = longArrayOf(0, 300, 120, 300)
            val a = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
            val u = curUri(c, i); if (u == null) ch.setSound(null, null) else ch.setSound(u, a)
            m.createNotificationChannel(ch)
        }
        val pi = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = old(c, NotificationCompat.Builder(c, chId), i, true).setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true).setContentIntent(pi).setCategory(NotificationCompat.CATEGORY_REMINDER).setTimeoutAfter(30 * 60000L).build()
        try { m.notify(i, 3000, n) } catch (e: SecurityException) {}
    }
    fun clearGo(c: Context, pre: String) {
        val m = androidx.core.content.ContextCompat.getSystemService(c, NotificationManager::class.java)!!
        try { for (s in m.activeNotifications) if (s.tag != null && s.tag.startsWith(pre)) m.cancel(s.tag, s.id) } catch (e: Throwable) {}
    }
    fun resetTone(c: Context, id: String, mk: Boolean = true) {
        val m = androidx.core.content.ContextCompat.getSystemService(c, NotificationManager::class.java)!!
        if (O) try { m.deleteNotificationChannel(cid(c, id)) } catch (e: Exception) {}
        val v = sp(c).getInt("v_$id", 0) + 1
        sp(c).edit().putInt("v_$id", v).remove("u_$id").commit()
        if (mk) channels(c)
    }
    fun isDef(c: Context, id: String): Boolean = sp(c).getString("u_$id", null).let { it == null || (defUri(c, id)?.toString() == it) }
    fun channels(c: Context) {
        val m = androidx.core.content.ContextCompat.getSystemService(c, NotificationManager::class.java)!!
        migrate(c, m); migrate2(c, m); migrate3(c, m)
        if (!O) return
        for ((id, name) in CH) {
            val chId = cid(c, id)
            m.getNotificationChannel(chId)?.let { if (it.name != name) { it.name = name; m.createNotificationChannel(it) } }
            if (m.getNotificationChannel(chId) == null) {
                val ch = NotificationChannel(chId, name, NotificationManager.IMPORTANCE_HIGH)
                ch.enableVibration(true); ch.vibrationPattern = longArrayOf(0, 300, 120, 300)
                val u = sp(c).getString("u_$id", null)
                /* 12 Dec owner («تسمع لو كان الجوال على الاهتزاز… نعم»): كل التنبيهات بصوت المنبّه */val alarm = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
                if (u == "-") ch.setSound(null, null)
                else if (u != null) ch.setSound(android.net.Uri.parse(u), alarm)
                else defUri(c, id)?.let { ch.setSound(it, alarm) }
                m.createNotificationChannel(ch)
            }
        }
        for (old in listOf("itq_a", "itq_q")) if (m.getNotificationChannel(old) != null) m.deleteNotificationChannel(old)
    }
    fun show(c: Context, type: String, title: String, body: String, id: Int) {
        if (type.startsWith("c|")) { val q = type.split("|"); val i = q.getOrElse(1) { "" }; if (q.getOrElse(2) { "0" } == "1") { quiet(c, "cu:$i", 120L, title, body); return }; custom(c, i, title, body); return }
        if (type.startsWith("z|")) { val q = type.split("|"); quiet(c, q.getOrElse(1) { "" }, q.getOrElse(2) { "180" }.toLongOrNull() ?: 180L, title, body); return }
        channels(c)
        val pi = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = old(c, NotificationCompat.Builder(c, cid(c, type)), type, true).setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true).setContentIntent(pi).setCategory(NotificationCompat.CATEGORY_REMINDER)
            /* 11 Dec owner («الإشعارات… مؤذن السعودية لها فترة وقت وتروح»): كل تنبيه يختفي وحده بعد مدته */
            .setTimeoutAfter(when { type.startsWith("a_") -> 30; type.startsWith("q_") -> 15; type == "p" || type == "pj" -> 20; else -> 60 } * 60000L).build()
        /* 11 Dec owner («إذا جاء إشعار عقبه يختفي اللي قبله على طول، مثل الأذان والإقامة»): التنبيه الجديد يشيل ما قبله */
        try { val nm = androidx.core.content.ContextCompat.getSystemService(c, NotificationManager::class.java)!!; nm.notify(1, n) } catch (e: SecurityException) {}
    }
}
