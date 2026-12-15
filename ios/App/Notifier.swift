import Foundation
import UserNotifications
import SwiftUI

/// التنبيهات المحلية للصلاة: تُجدول القادمة منها (حدّ iOS ٦٤ تنبيهاً) عند كل فتح للتطبيق وعند كل تحديث للإعدادات من الصفحة.
enum Notifier {
    static func nowMs() -> Int64 { Int64((Date().timeIntervalSince1970 * 1000).rounded()) }

    static func sound(_ ty: String) -> UNNotificationSound? {
        if ty.hasPrefix("a_") { return UNNotificationSound(named: UNNotificationSoundName("tn_adhan.wav")) }
        if ty.hasPrefix("q_") { return UNNotificationSound(named: UNNotificationSoundName("tn_iqama.wav")) }
        switch ty {
        case "p": return UNNotificationSound(named: UNNotificationSoundName("tn_near.wav"))
        case "s": return UNNotificationSound(named: UNNotificationSoundName("tn_sunrise.wav"))
        case "jb", "pj": return UNNotificationSound(named: UNNotificationSoundName("tn_jumua.wav"))
        case "h": return UNNotificationSound(named: UNNotificationSoundName("tn_half.wav"))
        case "t": return UNNotificationSound(named: UNNotificationSoundName("tn_third.wav"))
        default: break
        }
        if ty == "n" || ty.hasPrefix("c|") { return .default }
        return nil   // التنبيهات الهادئة (الأوراد والأذكار)
    }

    static func schedule() {
        guard let p = Prefs.load() else { return }
        let now = nowMs()
        /// حدّ iOS ٦٤ تنبيهاً: بعد ٤٨ ساعة تُترك التنبيهات الهادئة ليمتدّ تنبيه الأذان والإقامة أياماً أكثر إن لم يُفتح التطبيق
        let evs = Events.list(p, now).filter { $0.t > now + 2000 && (sound($0.type) != nil || $0.t < now + 48 * 3600000) }.prefix(62)
        let c = UNUserNotificationCenter.current()
        c.removeAllPendingNotificationRequests()
        for e in evs {
            let ct = UNMutableNotificationContent()
            ct.title = e.title; ct.body = e.body
            ct.sound = sound(e.type)
            if e.type.hasPrefix("z|") { let a = e.type.split(separator: "|"); if a.count > 1 { ct.userInfo = ["go": String(a[1])] } }
            let tr = UNTimeIntervalNotificationTrigger(timeInterval: max(1, Double(e.t - now) / 1000), repeats: false)
            c.add(UNNotificationRequest(identifier: "itq-\(e.t)-\(e.type)", content: ct, trigger: tr))
        }
    }

    static func test() {
        let ct = UNMutableNotificationContent()
        ct.title = "تنبيه تجريبي"; ct.body = "هذا صوت تنبيه الأذان في جوالك"
        ct.sound = UNNotificationSound(named: UNNotificationSoundName("tn_adhan.wav"))
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "itq-test", content: ct, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 2, repeats: false)))
    }

    /// فحص ذاتي (يُشغَّل من سطر الأوامر فقط): يطبع أوقات الصلاة والتنبيهات القادمة لمقارنتها بالصفحة
    static func selfTest() {
        let json = "{\"lat\":26.2995,\"lng\":44.795,\"on\":{\"f\":1,\"d\":1,\"a\":1,\"m\":1,\"i\":1,\"h\":1,\"t\":1,\"s\":1},\"iq\":{\"f\":25,\"d\":20,\"a\":20,\"m\":5,\"i\":20},\"pre\":{\"f\":10},\"fr\":{\"k\":1,\"b\":1},\"wd\":[{\"i\":\"azs\",\"k\":\"f\",\"m\":30,\"n\":\"أذكار الصباح\"}]}"
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd HH:mm"; f.timeZone = TimeZone(identifier: "Asia/Riyadh")
        guard let p = Prefs.parse(json) else { print("SELFTEST parse-failed"); return }
        let base: Int64 = 1797282000000   // 2026-12-15 00:00 بتوقيت الرياض
        let T = PrayerCalc.dayTimes(base + 12 * 3600000, 3, p.lat, p.lng)
        for k in ["f", "s", "d", "a", "m", "i"] { print("SELFTEST time \(k) \(f.string(from: Date(timeIntervalSince1970: Double(T[k]!) / 1000)))") }
        for e in Events.list(p, base).filter({ $0.t > base }).prefix(14) { print("SELFTEST ev \(f.string(from: Date(timeIntervalSince1970: Double(e.t) / 1000))) \(e.type) \(e.title)") }
        fflush(stdout)
    }

    static let testJSON = "{\"lat\":26.2995,\"lng\":44.795,\"pl\":\"الزلفي\",\"on\":{\"f\":1,\"d\":1,\"a\":1,\"m\":1,\"i\":1},\"iq\":{\"f\":25,\"d\":20,\"a\":20,\"m\":5,\"i\":20},\"ws\":\"بقي عليك ورد واحد اليوم\",\"wg\":{\"w\":1}}"

    /// يرسم الأداة صوراً في مجلد المستندات للتحقق من شكلها (سطر الأوامر فقط)
    static func renderTest() {
        guard let p = Prefs.parse(testJSON) else { print("RENDER parse-failed"); return }
        let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        Task { @MainActor in renderWidgetPreviews(p, to: dir); print("RENDER done \(dir.path)"); fflush(stdout) }
    }
}
