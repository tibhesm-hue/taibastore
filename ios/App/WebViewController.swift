import UIKit
import WebKit
import AVFoundation

/// يفتح استذكار نفسه (الصفحة الحية) داخل إطار التطبيق؛ كل تحديث للصفحة يصل التطبيق دون إعادة نشر.
final class WebViewController: UIViewController, WKUIDelegate, WKNavigationDelegate {
    static let host = "tibhesm-hue.github.io"
    static let home = URL(string: "https://tibhesm-hue.github.io/taibastore/itqan/")!
    private var web: WKWebView!

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.96, green: 0.95, blue: 0.93, alpha: 1)
        try? AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetooth])
        try? AVAudioSession.sharedInstance().setActive(true)

        let c = WKWebViewConfiguration()
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.applicationNameForUserAgent = "IstithkarIOS"
        c.limitsNavigationsToAppBoundDomains = true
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
