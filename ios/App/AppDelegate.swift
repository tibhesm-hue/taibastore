import UIKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        if CommandLine.arguments.contains("-itqSelfTest") { Notifier.selfTest() }
        if CommandLine.arguments.contains("-itqRender") { Notifier.renderTest() }
        let uc = UNUserNotificationCenter.current()
        uc.delegate = self
        uc.requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in Notifier.schedule() }
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = WebViewController()
        w.makeKeyAndVisible()
        window = w
        return true
    }

    func applicationDidBecomeActive(_ application: UIApplication) { Notifier.schedule() }

    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler h: @escaping (UNNotificationPresentationOptions) -> Void) {
        h([.banner, .list, .sound])
    }

    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler h: @escaping () -> Void) {
        if let go = r.notification.request.content.userInfo["go"] as? String { WebViewController.shared?.go(go) }
        h()
    }
}
