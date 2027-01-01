package com.istithkar.app

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.content.Intent
import android.content.pm.PackageManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.*
import androidx.core.app.ActivityCompat

class MainActivity : Activity() {
    companion object {
        @Volatile private var cur: MainActivity? = null
        fun hangJs() { val a = cur ?: return; a.runOnUiThread { try { a.web.evaluateJavascript("window.ITQCL&&ITQCL.hang&&ITQCL.hang()", null) } catch (e: Throwable) {} } }
        fun onTok(t: String) { val a = cur ?: return; a.runOnUiThread { try { a.web.evaluateJavascript("window.__fcmTok&&__fcmTok(" + org.json.JSONObject.quote(t) + ")", null) } catch (e: Throwable) {} } }
    }
    private lateinit var web: WebView
    private fun ortCb(id: String, res: String) { runOnUiThread { try { web.evaluateJavascript("window.__ortCb&&__ortCb(" + org.json.JSONObject.quote(id) + "," + org.json.JSONObject.quote(res) + ")", null) } catch (e: Throwable) {} } }
    private val URL = "https://tibhesm-hue.github.io/taibastore/itqan/"

    inner class Bridge {
        /* 13 Dec owner («انقله»): نموذج المتابعة الحية بمحرّك الأندرويد (Ort.kt)؛ النتيجة ترجع للصفحة بـ __ortCb */
        /* 17 Dec owner: رمز الجهاز من فايربيس، تسجّله الصفحة في الخادم ليصل رنين الاتصال والرسائل والتطبيق مقفل */
        @JavascriptInterface fun fcmTok(): String = Push.tok(this@MainActivity)
        /* 17 Dec owner: المكالمة تبقى شغّالة خارج البرنامج، مع إشعار ثابت فيه «إنهاء المكالمة» */
        @JavascriptInterface fun callOn(nm: String) { CallService.on(this@MainActivity, nm.take(40)) }
        @JavascriptInterface fun callOff() { CallService.off(this@MainActivity); runOnUiThread { Spk.set(this@MainActivity, false) } }
        /* 20 Dec owner: زر «سماعة» في المكالمة يبدّل مخرج الصوت بين سماعة الأذن ومكبّر الصوت */
        @JavascriptInterface fun spk(on: Boolean) { runOnUiThread { Spk.set(this@MainActivity, on) } }
        @JavascriptInterface fun ortOk(): Boolean = true
        /* 26 Dec owner («اضفه حتى بالبرنامج»): إرسال التسجيلات من الخلفية (Upq.kt) */
        @JavascriptInterface fun upBegin(k: String): Boolean = Upq.begin(this@MainActivity, k)
        @JavascriptInterface fun upAdd(k: String, b64: String): Boolean = Upq.add(this@MainActivity, k, b64)
        @JavascriptInterface fun upCommit(k: String, url: String): Boolean = Upq.commit(this@MainActivity, k, url)
        @JavascriptInterface fun upDrop(k: String) { Upq.drop(this@MainActivity, k) }
        @JavascriptInterface fun upDone(): String = Upq.done(this@MainActivity)
        @JavascriptInterface fun ortMulti(): Boolean = true
        @JavascriptInterface fun wx(lat: Double, lng: Double): String = try { Weather.text(this@MainActivity, lat, lng) } catch (e: Exception) { "" }
        @JavascriptInterface fun appVer(): Long = Updater.cur(this@MainActivity)
        @JavascriptInterface fun lastCrash(): String { val p = getSharedPreferences("crash", 0); val c = p.getString("c", "") ?: ""; if (c.isNotEmpty()) p.edit().remove("c").apply(); return c }
        @JavascriptInterface fun ortLoad(id: String, req: String) { Ort.load(this@MainActivity, req, { p -> runOnUiThread { try { web.evaluateJavascript("window.__ortProg&&__ortProg(" + org.json.JSONObject.quote(p) + ")", null) } catch (e: Throwable) {} } }) { ortCb(id, it) } }
        @JavascriptInterface fun ortRun(id: String, req: String) { Ort.run(req) { ortCb(id, it) } }
        @JavascriptInterface fun ortRelease(h: Int) { Ort.release(h) }
        /* 24 Dec owner: الصفحة تأخذ الموقع الذي حدّثته الأداة فيتطابق الاثنان */
        @JavascriptInterface fun nloc(): String = try { getSharedPreferences("prayer", 0).getString("nl", "") ?: "" } catch (e: Exception) { "" }
        @JavascriptInterface fun sync(json: String) { Prefs.save(this@MainActivity, json); Scheduler.schedule(this@MainActivity); PrayerWidget.refresh(this@MainActivity) }
        @JavascriptInterface fun openSound() { runOnUiThread { startActivity((if (Build.VERSION.SDK_INT >= 26) Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS) else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + packageName))).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)) } }
        /* 12 Dec owner: الشاشة تبقى مضاءة ما دام المصحف ظاهراً */
        @JavascriptInterface fun keepOn(on: Boolean) { runOnUiThread { if (on) window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) } }
        @JavascriptInterface fun firedLog(): String = getSharedPreferences("flog", 0).getString("l", "[]") ?: "[]"
        @JavascriptInterface fun test() { Notifier.show(this@MainActivity, "a_d", "تنبيه تجريبي", "هذا صوت تنبيه الأذان في جوالك", 999) }
        /* 10 Dec owner («تعذّر إرسال الصورة… هذا بالتطبيق»): متصفح التطبيق لا يدعم مشاركة الصور، فتُشارك صورة الإنجاز من التطبيق نفسه إلى الواتساب */
        @JavascriptInterface fun shareImage(b64: String, name: String): Boolean {
            return try {
                val bytes = android.util.Base64.decode(b64.substringAfter(","), android.util.Base64.DEFAULT)
                val dir = java.io.File(cacheDir, "share"); dir.mkdirs()
                val f = java.io.File(dir, name.replace(Regex("[^A-Za-z0-9._-]"), "").ifEmpty { "injaz.png" })
                f.writeBytes(bytes)
                val uri = androidx.core.content.FileProvider.getUriForFile(this@MainActivity, "com.istithkar.app.share", f)
                val i = Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                runOnUiThread { startActivity(Intent.createChooser(i, "مشاركة").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }
                true
            } catch (e: Exception) { false }
        }
        /* 12 Dec owner («إرسال للحالة وعلى طول يرسل للحالة»): صورة «حديث اليوم» تفتح في الواتساب مباشرة (الواتساب لا يسمح بالنشر في الحالة دون اختيار «حالتي») */
        /* 13 Dec owner («يقدر يشارك الذكر»): مشاركة نص الذكر بقائمة المشاركة في الجوال */
        @JavascriptInterface fun shareText(t: String): Boolean {
            return try { runOnUiThread { startActivity(android.content.Intent.createChooser(android.content.Intent(android.content.Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(android.content.Intent.EXTRA_TEXT, t) }, "مشاركة")) }; true } catch (e: Throwable) { false }
        }
        @JavascriptInterface fun shareWa(b64: String, name: String): Boolean {
            return try {
                val bytes = android.util.Base64.decode(b64.substringAfter(","), android.util.Base64.DEFAULT)
                val dir = java.io.File(cacheDir, "share"); dir.mkdirs()
                val f = java.io.File(dir, name.replace(Regex("[^A-Za-z0-9._-]"), "").ifEmpty { "hadith.png" })
                f.writeBytes(bytes)
                val uri = androidx.core.content.FileProvider.getUriForFile(this@MainActivity, "com.istithkar.app.share", f)
                val base = Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                val pk = listOf("com.whatsapp", "com.whatsapp.w4b").firstOrNull { try { packageManager.getPackageInfo(it, 0); true } catch (e: Exception) { false } }
                runOnUiThread { if (pk != null) startActivity(Intent(base).setPackage(pk)) else startActivity(Intent.createChooser(base, "أرسل حديث اليوم").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }
                true
            } catch (e: Exception) { false }
        }
        /* 11 Dec owner («المزيد ← أضف الأداة للشاشة»): يطلب الجوال إضافة أداة أوقات الصلاة للشاشة الرئيسية مباشرة */
        @JavascriptInterface fun pinWidget(kind: String): String {
            val m = android.appwidget.AppWidgetManager.getInstance(this@MainActivity)
            val cn = android.content.ComponentName(this@MainActivity, when (kind) { "small" -> PrayerWidget::class.java; "mid" -> PrayerWidgetMid::class.java; "wide" -> PrayerWidgetWide::class.java; "tall" -> PrayerWidgetTall::class.java; "strip" -> PrayerWidgetStrip::class.java; else -> PrayerWidgetBig::class.java })
            if (m.getAppWidgetIds(cn).isNotEmpty()) return "has"
            if (Build.VERSION.SDK_INT < 26 || !m.isRequestPinAppWidgetSupported) return "no"
            runOnUiThread { m.requestPinAppWidget(cn, null, null) }
            return "ok"
        }
        @JavascriptInterface fun dnd(): String = if (Silent.granted(this@MainActivity)) "1" else "0"
        @JavascriptInterface fun openDnd() { runOnUiThread { try { startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)) } catch (e: Exception) {} } }
        @JavascriptInterface fun upd(): String = if (Updater.has(this@MainActivity)) "1|" + Updater.state + "|" + Updater.pct else "0|" + Updater.state
        @JavascriptInterface fun doUpd() { Updater.start(this@MainActivity) }
        @JavascriptInterface fun toneName(ch: String): String = Notifier.toneName(this@MainActivity, ch.replace(Regex("[^a-z_]"), ""))
        @JavascriptInterface fun toneDef(ch: String): Boolean = Notifier.isDef(this@MainActivity, ch.replace(Regex("[^a-z_]"), ""))
        @JavascriptInterface fun resetTone(ch: String) { runOnUiThread { Notifier.resetTone(this@MainActivity, ch.replace(Regex("[^a-z_]"), "")); try { web.evaluateJavascript("window.onToneSet&&window.onToneSet()", null) } catch (e: Exception) {} } }
        @JavascriptInterface fun clearGo(pre: String) { Notifier.clearGo(this@MainActivity, pre.replace(Regex("[^a-zA-Z0-9:_-]"), "")) }
        @JavascriptInterface fun appTones(ch: String): String { val id = ch.replace(Regex("[^a-z_]"), ""); val cur = Notifier.curRaw(this@MainActivity, id); return org.json.JSONArray(Notifier.RAW.map { org.json.JSONArray(listOf(it.key, it.value, if (it.key == cur) 1 else 0, if (it.key == Notifier.defRaw(id)) 1 else 0)) }).toString() }
        @JavascriptInterface fun setAppTone(ch: String, r: String) { runOnUiThread { Notifier.setApp(this@MainActivity, ch.replace(Regex("[^a-z_]"), ""), r.replace(Regex("[^a-z_]"), "")); android.widget.Toast.makeText(this@MainActivity, "تم حفظ النغمة", android.widget.Toast.LENGTH_SHORT).show(); try { web.evaluateJavascript("window.onToneSet&&window.onToneSet()", null) } catch (e: Exception) {} } }
        @JavascriptInterface fun playRaw(r: String) { runOnUiThread { Notifier.playRaw(this@MainActivity, r.replace(Regex("[^a-z_]"), "")) } }
        @JavascriptInterface fun playTone(ch: String) { runOnUiThread { Notifier.play(this@MainActivity, ch.replace(Regex("[^a-z_]"), "")) } }
        @JavascriptInterface fun openTone(ch: String) { runOnUiThread { pickTone(ch.replace(Regex("[^a-z_]"), "")) } }
        /* 11 Dec owner («التدوير خله تلقائي داخل الآيات حتى لو ما حط تدوير تلقائي»): داخل المصحف يتبع حساس الجوال ولو كان التدوير مقفلاً */
        @JavascriptInterface fun autoRotate(on: Boolean) { runOnUiThread { requestedOrientation = if (on) android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR else android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED; bars(!on) } }
    }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        /* 13 Dec owner («كل شوي يطلع من التطبيق»): أي انهيار في كود التطبيق يُحفظ نصّه، ويُرسل للسجل في الفتح التالي (lastCrash) */
        val prev = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { t, e -> try { getSharedPreferences("crash", 0).edit().putString("c", (t.name + " " + android.util.Log.getStackTraceString(e)).take(1500)).commit() } catch (x: Throwable) {}; prev?.uncaughtException(t, e) }
        Notifier.channels(this)
        cur = this
        App.init(this)
        try { com.google.firebase.messaging.FirebaseMessaging.getInstance().token.addOnSuccessListener { t -> if (!t.isNullOrEmpty()) Push.saveTok(this, t) } } catch (e: Throwable) {}
        val need = ArrayList<String>()
        /* 24 Dec owner («نعم»): الموقع لا يُطلب عند فتح التطبيق، بل حين تحتاجه شاشة «صلاتي» (onGeolocationPermissionsShowPrompt) */
        for (p in listOf(Manifest.permission.RECORD_AUDIO)) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) need.add(p)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.POST_NOTIFICATIONS)
        if (need.isNotEmpty()) ActivityCompat.requestPermissions(this, need.toTypedArray(), 1)
        web = WebView(this)
        /* 1 Jan owner («حل المشكله»، صورة أم عبدالرحمن: أزرار الجوال فوق شريط التسجيل): نسخة المتجر تمدّ الصفحة تحت شريط الساعة وأزرار الجوال (أندرويد 15 فما فوق)، فكان زر «تم» يقع تحت زر الرجوع. الصفحة الآن داخل إطار يحجز مكان الشريطين ولوحة المفاتيح، ولا يتغير شيء حيث لا تمتد الصفحة تحتهما */
        val box = android.widget.FrameLayout(this); box.setBackgroundColor(0xFF8A6414.toInt())
        box.addView(web, android.widget.FrameLayout.LayoutParams(android.widget.FrameLayout.LayoutParams.MATCH_PARENT, android.widget.FrameLayout.LayoutParams.MATCH_PARENT))
        setContentView(box)
        androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(box) { v, ins ->
            val b = ins.getInsets(androidx.core.view.WindowInsetsCompat.Type.systemBars() or androidx.core.view.WindowInsetsCompat.Type.displayCutout() or androidx.core.view.WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom); androidx.core.view.WindowInsetsCompat.CONSUMED
        }
        val s = web.settings
        s.javaScriptEnabled = true; s.domStorageEnabled = true; s.mediaPlaybackRequiresUserGesture = false; s.setGeolocationEnabled(true); s.textZoom = 100 /* 10 Dec owner («الكتابة كبيرة»): لا يكبّر الخط مع تكبير خط الجوال */
        s.userAgentString = s.userAgentString + " IstithkarApp"
        web.addJavascriptInterface(Bridge(), "AndroidPrayer")
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(v: WebView, u: String) { pendingGo?.let { goJs(it) }; pendingGo = null }
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                val u = r.url.toString()
                if (u.startsWith("https://tibhesm-hue.github.io") || u.contains("accounts.google.com") || u.contains("workers.dev")) return false
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u))); return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(r: PermissionRequest) { runOnUiThread {
                /* 20 Dec owner («تعذّر تشغيل الميكروفون» في التسميع المباشر): كان يعطي الصفحة الإذن ولو كان إذن الميكروفون في الجوال غير مفعّل؛ الآن يطلبه من الجوال أولاً */
                if (r.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { micReq = r; ActivityCompat.requestPermissions(this@MainActivity, arrayOf(Manifest.permission.RECORD_AUDIO), 7) }
                else r.grant(r.resources) } }
            override fun onGeolocationPermissionsShowPrompt(o: String, cb: GeolocationPermissions.Callback) { runOnUiThread {
                if (!o.startsWith("https://tibhesm-hue.github.io")) cb.invoke(o, false, false)
                else if (hasLoc()) cb.invoke(o, true, false)
                else { val first = geoCbs.isEmpty(); geoCbs.add(Pair(o, cb))
                    if (first) ActivityCompat.requestPermissions(this@MainActivity, arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), 8) } } }
            /* 19 Dec owner (المشبك في المحادثة): بدون هذا لا يفتح أي زر «اختيار ملف» داخل التطبيق */
            override fun onShowFileChooser(w: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null); fileCb = cb
                return try { startActivityForResult(p.createIntent(), 78); true } catch (e: Exception) { fileCb = null; cb.onReceiveValue(null); false }
            }
        }
        pendingGo = intent?.getStringExtra("go")
        intent?.removeExtra("go") /* لا يتكرر الفتح على الذكر نفسه إذا أعاد النظام إنشاء الشاشة */
        web.loadUrl(URL)
        if (need.isEmpty()) askExact()
        Scheduler.schedule(this)
        if (Upq.pending(this).isNotEmpty()) Upq.schedule(this)
    }

    /* 12 Dec owner («إذا ضغطه يروح للتطبيق على طول للتنبيه نفسه»): التنبيه الهادئ يفتح الورد أو الذكر نفسه */
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private var pendingGo: String? = null
    private var micReq: PermissionRequest? = null
    private val geoCbs = ArrayList<Pair<String, GeolocationPermissions.Callback>>()
    private fun hasLoc() = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
    private fun goJs(go: String) {
        val s = go.replace(Regex("[^a-zA-Z0-9:_-]"), "")
        try { web.evaluateJavascript("(function f(n){if(window.itqGo)itqGo('$s');else if(n<60)setTimeout(function(){f(n+1)},250)})(0)", null) } catch (e: Exception) {}
    }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); i.getStringExtra("go")?.let { goJs(it) } }
    private var toneFor: String? = null
    private fun pickTone(id: String) {
        toneFor = id
        val i = Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALL)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "اختر النغمة")
            .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
        /* «الافتراضي» في القائمة هو نغمة التطبيق نفسها، فيرجع إليها من أراد */
        Notifier.defUri(this, id)?.let { i.putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, it) }
        getSharedPreferences("tones", 0).getString("u_$id", null).let { u -> val cur = if (u == null) Notifier.defUri(this, id) else if (u == "-") null else Uri.parse(u); i.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, cur) }
        try { startActivityForResult(i, 77) } catch (e: Exception) {
            startActivity((if (Build.VERSION.SDK_INT >= 26) Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS) else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + packageName))).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
        }
    }
    @Deprecated("result") override fun onActivityResult(req: Int, res: Int, data: Intent?) {
        super.onActivityResult(req, res, data)
        if (req == 78) { val cb = fileCb; fileCb = null; cb?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data)); return }
        val id = toneFor ?: return
        if (req != 77 || res != RESULT_OK || data == null) return
        @Suppress("DEPRECATION") val u: Uri? = data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
        /* قائمة بعض الجوالات ترجع فارغة بلا اختيار؛ فلا تُجعل «بلا صوت»، وتبقى النغمة كما هي */
        if (u == null) return
        Notifier.setTone(this, id, u.toString())
        android.widget.Toast.makeText(this, "تم حفظ النغمة", android.widget.Toast.LENGTH_SHORT).show()
        try { web.evaluateJavascript("window.onToneSet&&window.onToneSet()", null) } catch (e: Exception) {}
    }

    /* 10 Dec owner («في مشكلة بصلاتي»): نافذة المنبّهات الدقيقة كانت تفتح فوق طلب إذن الموقع فيضيع؛ الآن بعد الإذن، وتُعاد الصفحة لتأخذ الموقع */
    private fun askExact() {
        if (Build.VERSION.SDK_INT >= 31 && !getSystemService(AlarmManager::class.java).canScheduleExactAlarms()) {
            try { startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName"))) } catch (e: Exception) {}
        }
    }

    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, res: IntArray) {
        super.onRequestPermissionsResult(code, perms, res)
        if (code == 7) { val r = micReq; micReq = null
            val ok = res.isNotEmpty() && res[0] == PackageManager.PERMISSION_GRANTED
            if (ok) r?.grant(r.resources) else { r?.deny()
                /* رفضه سابقاً نهائياً: يفتح صفحة أذونات استذكار ليفعّل الميكروفون */
                if (!shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)) try { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + packageName))) } catch (e: Exception) {} }
            return }
        if (code == 8) { val ok = hasLoc(); val l = ArrayList(geoCbs); geoCbs.clear(); l.forEach { it.second.invoke(it.first, ok, false) }; return }
        askExact()
    }

    override fun onPause() { super.onPause(); Push.visible = false }
    override fun onDestroy() { if (cur === this) cur = null; CallService.off(this); super.onDestroy() }
    override fun onResume() { super.onResume(); Push.visible = true; Push.cancelCall(this); Scheduler.schedule(this); PrayerWidget.refresh(this); Updater.check(this)
        /* 24 Dec owner: الموقع يتحدّث من نفسه عند فتح التطبيق إن كان سمح به، والصفحة تعتمده وتعيد رسم «صلاتي» إن كانت مفتوحة */
        try { LocNow.auto(applicationContext) { try { web.evaluateJavascript("try{var P=window.ITQPR;if(P){P.appSync();if(document.querySelector('[data-pr]'))P.draw()}}catch(e){}", null) } catch (e: Exception) {} } } catch (e: Exception) {} }
    @Deprecated("back") override fun onBackPressed() { if (web.canGoBack()) web.goBack() else super.onBackPressed() }

    /* 11 Dec owner («الأزرار ما راحت»): داخل المصحف تختفي أزرار الجوال (الرجوع والرئيسية) وشريط الحالة، وتظهر مؤقتاً إذا سحب من الحافة */
    private fun bars(show: Boolean) {
        val c = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
        if (Build.VERSION.SDK_INT >= 28) window.attributes = window.attributes.also { it.layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
        /* 11 Dec owner (شريط أسود فوق المصحف): الصفحة تمتد مكان شريط الساعة بعد إخفائه */
        androidx.core.view.WindowCompat.setDecorFitsSystemWindows(window, show)
        if (show) c.show(androidx.core.view.WindowInsetsCompat.Type.systemBars())
        else { c.systemBarsBehavior = androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE; c.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars()) }
    }
}
