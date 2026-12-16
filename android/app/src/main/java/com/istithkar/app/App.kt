package com.istithkar.app

import android.app.Application
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions

/* 17 Dec owner («نعم سو كل شيء»): فايربيس يبدأ مع التطبيق (حتى والتطبيق مقفل) ليستقبل رنين الاتصال ورسائل القروب */
class App : Application() {
    override fun onCreate() {
        super.onCreate()
        init(this)
    }
    companion object {
        fun init(c: android.content.Context) {
            try {
                if (FirebaseApp.getApps(c).isEmpty()) FirebaseApp.initializeApp(c, FirebaseOptions.Builder()
                    .setApiKey("AIzaSyDzoD-i6TUcQ3Datp7-Tsk3E2fmfYx_vo0")
                    .setApplicationId("1:955767232071:android:759baa9237a852a7ad8362")
                    .setProjectId("istithkar-81f20")
                    .setGcmSenderId("955767232071")
                    .build())
            } catch (e: Throwable) {}
        }
    }
}
