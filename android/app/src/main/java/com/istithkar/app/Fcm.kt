package com.istithkar.app

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/* 17 Dec owner: رسالة من خادم استذكار عبر فايربيس: مكالمة (c=1) ترنّ بنغمة الاتصال، ورسالة قروب تنبيه عادي */
class Fcm : FirebaseMessagingService() {
    override fun onNewToken(t: String) { Push.saveTok(this, t) }
    override fun onMessageReceived(m: RemoteMessage) {
        val d = m.data
        val t = d["t"] ?: "استذكار"; val b = d["b"] ?: ""; val g = d["g"] ?: "itqch"; val u = d["u"] ?: ""
        if (d["c"] == "1") Push.call(this, t, b, u) else Push.msg(this, t, b, g, u)
    }
}
