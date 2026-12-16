import UIKit
import WebKit
import WidgetKit
import AVFoundation
import AudioToolbox

/// يفتح استذكار نفسه (الصفحة الحية) داخل إطار التطبيق؛ كل تحديث للصفحة يصل التطبيق دون إعادة نشر.
final class WebViewController: UIViewController, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    static weak var shared: WebViewController?
    private var pendingGo: String?
    static let host = "tibhesm-hue.github.io"
    static let home = URL(string: "https://tibhesm-hue.github.io/taibastore/itqan/")!
    private var web: WKWebView!

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.96, green: 0.95, blue: 0.93, alpha: 1)
        try? AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetooth])

        let c = WKWebViewConfiguration()
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.applicationNameForUserAgent = "IstithkarIOS"
        c.limitsNavigationsToAppBoundDomains = true
        c.userContentController.add(self, name: "ios")
        c.userContentController.addUserScript(WKUserScript(source: WebViewController.shim, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        WebViewController.shared = self
        web = WKWebView(frame: .zero, configuration: c)
        web.translatesAutoresizingMaskIntoConstraints = false
        web.uiDelegate = self
        web.navigationDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false
        web.backgroundColor = view.backgroundColor
        web.scrollView.backgroundColor = view.backgroundColor
        view.addSubview(web)
        let g = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: g.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
        web.load(URLRequest(url: WebViewController.home))
    }

    /// جسر بسيط بين الصفحة والتطبيق: يحمل أسماء دوال أندرويد نفسها فتعمل الصفحة بلا تعديل (ما لا يدعمه iOS لا يُعرَّف فتخفيه الصفحة)
    static let shim = """
    (function(){function P(m,a){try{webkit.messageHandlers.ios.postMessage({m:m,a:a})}catch(e){}}
    window.AndroidPrayer={sync:function(j){P("sync",String(j))},keepOn:function(b){P("keepOn",!!b)},autoRotate:function(){},clearGo:function(){},
    shareText:function(t){P("shareText",String(t));return true},shareImage:function(b,n){P("shareImage",String(b));return true},shareWa:function(b,n){P("shareImage",String(b));return true},
    test:function(){P("test",1)}};
    /* الاهتزاز (رنين المكالمة وتنبيه الخطأ): صفحات الآيفون لا تملك دالة الاهتزاز، فيقوم بها التطبيق نفسه */
    try{if(!navigator.vibrate)navigator.vibrate=function(p){var ms=Array.isArray(p)?(+p[0]||0):(+p||0);if(ms>0)P("vib",ms);return true}}catch(e){}})();
    """

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let b = message.body as? [String: Any], let m = b["m"] as? String else { return }
        switch m {
        case "sync": if let j = b["a"] as? String { Prefs.save(j); Notifier.schedule(); WidgetCenter.shared.reloadAllTimelines() }
        case "keepOn": UIApplication.shared.isIdleTimerDisabled = (b["a"] as? Bool) ?? false
        case "test": Notifier.test()
        case "vib":
            let ms = (b["a"] as? Double) ?? Double((b["a"] as? Int) ?? 0)
            if ms >= 300 { AudioServicesPlaySystemSound(kSystemSoundID_Vibrate) } else if ms > 0 { UIImpactFeedbackGenerator(style: .medium).impactOccurred() }
        case "shareText": if let t = b["a"] as? String { share([t]) }
        case "shareImage":
            if let s = b["a"] as? String, let r = s.range(of: ","), let d = Data(base64Encoded: String(s[r.upperBound...])), let im = UIImage(data: d) { share([im]) }
        default: break
        }
    }

    private func share(_ items: [Any]) {
        let v = UIActivityViewController(activityItems: items, applicationActivities: nil)
        v.popoverPresentationController?.sourceView = view
        v.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(v, animated: true)
    }

    /// فتح الورد أو الذكر عند الضغط على تنبيهه
    func go(_ raw: String) {
        let s = raw.filter { $0.isLetter && $0.isASCII || $0.isNumber || ":_-".contains($0) }
        pendingGo = s
        runGo()
    }
    private func runGo() {
        guard let s = pendingGo, web != nil else { return }
        web.evaluateJavaScript("(function f(n){if(window.itqGo){itqGo('\(s)');return 1}else if(n<60)setTimeout(function(){f(n+1)},250)})(0)") { _, _ in }
        pendingGo = nil
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { runGo() }

    private func isOurs(_ u: URL?) -> Bool {
        guard let u = u else { return false }
        if u.scheme == "about" || u.scheme == "blob" || u.scheme == "data" { return true }
        return u.host == WebViewController.host
    }

    // الميكروفون: يُمنح لصفحة استذكار وحدها
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.host == WebViewController.host ? .grant : .deny)
    }

    // أي رابط خارج استذكار (واتساب وغيره) يفتح في تطبيقه أو في المتصفح
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if navigationAction.targetFrame?.isMainFrame == false { decisionHandler(.allow); return }
        if isOurs(navigationAction.request.url) { decisionHandler(.allow); return }
        if let u = navigationAction.request.url { UIApplication.shared.open(u) }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = navigationAction.request.url {
            if isOurs(u) { webView.load(navigationAction.request) } else { UIApplication.shared.open(u) }
        }
        return nil
    }

    // لا اتصال عند الفتح: شاشة واضحة بزر إعادة المحاولة بدل صفحة بيضاء
    private func showOffline() {
        let h = "<meta name=viewport content='width=device-width,initial-scale=1'><body style='font-family:-apple-system;background:#f5f2ec;color:#3b2a08;text-align:center;padding-top:30vh;direction:rtl'><h2>لا يوجد اتصال بالإنترنت</h2><p>تأكد من الاتصال ثم أعد المحاولة</p><a href='https://tibhesm-hue.github.io/taibastore/itqan/' style='display:inline-block;margin-top:16px;padding:12px 28px;border-radius:12px;background:#f6e7b8;border:1.5px solid #a8802f;color:#3b2a08;font-weight:bold;text-decoration:none'>إعادة المحاولة</a></body>"
        web.loadHTMLString(h, baseURL: WebViewController.home)
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code == NSURLErrorCancelled { return }
        showOffline()
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "حسناً", style: .default) { _ in completionHandler() })
        present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "موافق", style: .default) { _ in completionHandler(true) })
        a.addAction(UIAlertAction(title: "إلغاء", style: .cancel) { _ in completionHandler(false) })
        present(a, animated: true)
    }
}
