import Foundation

/// أوقات أم القرى: نفس حساب الصفحة وتطبيق أندرويد تماماً (نقل حرفي من PrayerCalc.kt).
enum PrayerCalc {
    private static let R = Double.pi / 180
    private static func dsin(_ d: Double) -> Double { Foundation.sin(d * R) }
    private static func dcos(_ d: Double) -> Double { Foundation.cos(d * R) }
    private static func dtan(_ d: Double) -> Double { Foundation.tan(d * R) }
    private static func dasin(_ x: Double) -> Double { Foundation.asin(x) / R }
    private static func dacos(_ x: Double) -> Double { Foundation.acos(x) / R }
    private static func datan2(_ y: Double, _ x: Double) -> Double { Foundation.atan2(y, x) / R }
    private static func dacot(_ x: Double) -> Double { Foundation.atan(1 / x) / R }
    private static func fx(_ a: Double, _ b: Double) -> Double { let v = a - b * floor(a / b); return v < 0 ? v + b : v }

    private struct Sun { let d: Double; let eq: Double }
    private static func sun(_ jd: Double) -> Sun {
        let dd = jd - 2451545
        let g = fx(357.529 + 0.98560028 * dd, 360)
        let q = fx(280.459 + 0.98564736 * dd, 360)
        let l = fx(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g), 360)
        let e = 23.439 - 0.00000036 * dd
        let ra = datan2(dcos(e) * dsin(l), dcos(l)) / 15
        return Sun(d: dasin(dsin(e) * dsin(l)), eq: q / 15 - fx(ra, 24))
    }

    private static func raw(_ y0: Int, _ mo0: Int, _ da: Int, _ lat: Double, _ lng: Double) -> [Double] {
        var y = y0, mo = mo0
        if mo <= 2 { y -= 1; mo += 12 }
        let a = floor(Double(y) / 100.0)
        let b = 2 - a + floor(a / 4)
        let jd = floor(365.25 * Double(y + 4716)) + floor(30.6001 * Double(mo + 1)) + Double(da) + b - 1524.5 - lng / (15 * 24)
        func mid(_ t: Double) -> Double { fx(12 - sun(jd + t).eq, 24) }
        func ang(_ an: Double, _ t: Double, _ ccw: Bool) -> Double {
            let s = sun(jd + t); let z = mid(t)
            let v = dacos((-dsin(an) - dsin(s.d) * dsin(lat)) / (dcos(s.d) * dcos(lat))) / 15
            return ccw ? z - v : z + v
        }
        func asr(_ t: Double) -> Double { let s = sun(jd + t); return ang(-dacot(1 + dtan(abs(lat - s.d))), t, false) }
        var t: [Double] = [5, 6, 12, 13, 18]
        for _ in 0..<2 {
            t = [ang(18.5, t[0] / 24, true), ang(0.833, t[1] / 24, true), mid(t[2] / 24), asr(t[3] / 24), ang(0.833, t[4] / 24, false)]
        }
        return t
    }

    private static var utc: Calendar = { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "UTC")!; return c }()
    private static func utcMidnight(_ y: Int, _ m: Int, _ d: Int) -> Int64 {
        let dt = utc.date(from: DateComponents(year: y, month: m, day: d))!
        return Int64((dt.timeIntervalSince1970 * 1000).rounded())
    }
    private static func isRamadan(_ y: Int, _ m: Int, _ d: Int) -> Bool {
        guard let dt = utc.date(from: DateComponents(year: y, month: m, day: d, hour: 12)) else { return false }
        var h = Calendar(identifier: .islamicUmmAlQura); h.timeZone = TimeZone(identifier: "UTC")!
        return h.component(.month, from: dt) == 9
    }

    /// أوقات يوم محلي كاملة بالمللي ثانية: f s d a m i
    static func dayTimes(_ ms: Int64, _ tzHours: Double, _ lat: Double, _ lng: Double) -> [String: Int64] {
        let tzMs = Int64(tzHours * 3600000)
        let dt = Date(timeIntervalSince1970: Double(ms + tzMs) / 1000)
        let c = utc.dateComponents([.year, .month, .day], from: dt)
        let y = c.year!, mo = c.month!, da = c.day!
        let ram = isRamadan(y, mo, da)
        let t = raw(y, mo, da, lat, lng)
        let base = utcMidnight(y, mo, da) - tzMs
        let keys = ["f", "s", "d", "a", "m"]
        var o = [String: Int64]()
        for i in 0..<keys.count { o[keys[i]] = base + Int64(floor((t[i] + tzHours - lng / 15) * 60 + 0.5)) * 60000 }
        o["d"] = o["d"]! + 60000
        o["i"] = o["m"]! + Int64(ram ? 120 : 90) * 60000
        return o
    }
}

/// إعدادات الصلاة القادمة من الصفحة (تُحفظ لتعمل التنبيهات والتطبيق مغلق).
struct Prefs {
    let lat: Double, lng: Double
    let on: [String: Any], qn: [String: Any], iq: [String: Any], pre: [String: Any], off: [String: Any], fr: [String: Any]
    let wd: [[String: Any]]
    var place = "", ws = ""
    var wg: [String: Any] = [:], th: [String: Any] = [:]

    static func oi(_ d: [String: Any], _ k: String, _ def: Int = 0) -> Int {
        if let v = d[k] as? NSNumber { return v.intValue }
        if let s = d[k] as? String, let i = Int(s) { return i }
        return def
    }
    static func has(_ d: [String: Any], _ k: String) -> Bool { if let v = d[k], !(v is NSNull) { return true }; return false }

    func isOn(_ k: String) -> Bool { Prefs.oi(on, k) == 1 }
    func iqOn(_ k: String) -> Bool { Prefs.has(qn, k) ? Prefs.oi(qn, k) == 1 : isOn(k) }
    func iqMin(_ k: String) -> Int { Prefs.oi(iq, k) }
    func preMin(_ k: String) -> Int { Prefs.oi(pre, k) }
    func offMin(_ k: String) -> Int { Prefs.oi(off, k) }
    func iqAt(_ k: String, _ at: Int64) -> Int { (k == "d" && isFri(at)) ? 0 : iqMin(k) }
    func wgOn(_ k: String) -> Bool { Prefs.oi(wg, k, 1) == 1 }
    func isFri(_ ms: Int64) -> Bool { Calendar.current.component(.weekday, from: Date(timeIntervalSince1970: Double(ms) / 1000)) == 6 }
    func frAdhan() -> Bool { Prefs.has(fr, "a") ? Prefs.oi(fr, "a") == 1 : isOn("d") }
    func frPre() -> Int { Prefs.has(fr, "r") ? (Prefs.oi(fr, "r") == 1 ? Prefs.oi(fr, "rm", 15) : 0) : preMin("d") }
    var tz: Double { Double(TimeZone.current.secondsFromGMT()) / 3600 }

    static func parse(_ s: String) -> Prefs? {
        guard let d = s.data(using: .utf8), let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return nil }
        guard let lat = (j["lat"] as? NSNumber)?.doubleValue, let lng = (j["lng"] as? NSNumber)?.doubleValue else { return nil }
        func o(_ k: String) -> [String: Any] { (j[k] as? [String: Any]) ?? [:] }
        var p = Prefs(lat: lat, lng: lng, on: o("on"), qn: o("qn"), iq: o("iq"), pre: o("pre"), off: o("of"), fr: o("fr"), wd: (j["wd"] as? [[String: Any]]) ?? [])
        p.place = (j["pl"] as? String) ?? ""; p.ws = (j["ws"] as? String) ?? ""
        p.wg = o("wg"); p.th = o("th")
        return p
    }
    /// مجموعة التطبيق المشتركة بين التطبيق والأداة
    static let group = "group.com.istithkar.app"
    static func save(_ json: String) {
        UserDefaults.standard.set(json, forKey: "prayer")
        UserDefaults(suiteName: group)?.set(json, forKey: "prayer")
    }
    static func load() -> Prefs? {
        let s = UserDefaults(suiteName: group)?.string(forKey: "prayer") ?? UserDefaults.standard.string(forKey: "prayer")
        return s.flatMap { parse($0) }
    }
}

/// قائمة التنبيهات: نقل من Events.kt (بدون تحديث الأداة والصمت التلقائي اللذين لا يدعمهما iOS)
enum Events {
    static let DAY: Int64 = 86400000
    static let NM = ["f": "الفجر", "s": "الشروق", "d": "الظهر", "a": "العصر", "m": "المغرب", "i": "العشاء"]
    struct Ev { let t: Int64; let type: String; let title: String; let body: String }

    static func mins(_ n: Int) -> String {
        if n == 1 { return "دقيقة" }; if n == 2 { return "دقيقتان" }; if (3...10).contains(n) { return "\(n) دقائق" }; return "\(n) دقيقة"
    }

    static func list(_ p: Prefs, _ now: Int64) -> [Ev] {
        var out = [Ev]()
        let cal = Calendar.current
        func date(_ ms: Int64) -> Date { Date(timeIntervalSince1970: Double(ms) / 1000) }
        func ms(_ d: Date) -> Int64 { Int64((d.timeIntervalSince1970 * 1000).rounded()) }
        for d in -1...2 {
            let T = PrayerCalc.dayTimes(now + Int64(d) * DAY, p.tz, p.lat, p.lng)
            for k in ["f", "s", "d", "a", "m", "i"] {
                let n = NM[k]!
                if k == "d" && p.isFri(T[k]!) {
                    if p.frAdhan() { out.append(Ev(t: T[k]!, type: "a_d", title: "حان وقت صلاة الجمعة", body: "حيّ على الصلاة")) }
                    let pj = p.frPre()
                    if pj > 0 { out.append(Ev(t: T[k]! - Int64(pj) * 60000, type: "pj", title: "استعد لصلاة الجمعة", body: "بقي " + mins(pj) + " على أذان الجمعة")) }
                    continue
                }
                if p.isOn(k) {
                    if k == "s" { out.append(Ev(t: T[k]! + Int64(p.offMin("s")) * 60000, type: "s", title: "الشروق الآن", body: "")) }
                    else { out.append(Ev(t: T[k]!, type: "a_\(k)", title: "حان وقت صلاة \(n)", body: "حيّ على الصلاة")) }
                }
                if k != "s" {
                    let iqm = p.iqMin(k)
                    if p.iqOn(k) && iqm > 0 { out.append(Ev(t: T[k]! + Int64(iqm) * 60000, type: "q_\(k)", title: "إقامة صلاة \(n)", body: "قد قامت الصلاة")) }
                    let pr = p.preMin(k)
                    if pr > 0 { out.append(Ev(t: T[k]! - Int64(pr) * 60000, type: "p", title: "اقترب وقت أذان \(n)", body: "بقي " + mins(pr) + " على الأذان")) }
                }
            }
            let dow = cal.component(.weekday, from: date(T["d"]!))   // الأحد=1 … الجمعة=6 … السبت=7
            let isFri = dow == 6
            func at(_ h: Int) -> Int64 { ms(cal.date(bySettingHour: h, minute: 0, second: 0, of: date(T["d"]!))!) }
            if isFri {
                if Prefs.oi(p.fr, "k") == 1 { out.append(Ev(t: at(9), type: "n", title: "📖 سورة الكهف", body: "يوم الجمعة؛ لا تنسَ قراءة سورة الكهف")) }
                if Prefs.oi(p.fr, "b") == 1 { out.append(Ev(t: T["d"]! - 3600000, type: "jb", title: "⏰ التبكير للجمعة", body: "بقيت ساعة على أذان الجمعة؛ بكّر إليها")) }
                if Prefs.oi(p.fr, "s") == 1 { out.append(Ev(t: T["m"]! - 3600000, type: "n", title: "🤲 ساعة الإجابة", body: "آخر ساعة من يوم الجمعة؛ أكثر من الدعاء")) }
                if Prefs.oi(p.fr, "p") == 1 { out.append(Ev(t: at(10), type: "n", title: "ﷺ الصلاة على النبي", body: "أكثروا من الصلاة عليّ يوم الجمعة")) }
            }
            if dow == 5 && Prefs.oi(p.fr, "p") == 1 { out.append(Ev(t: T["m"]! + 1800000, type: "n", title: "ﷺ ليلة الجمعة", body: "أكثروا من الصلاة على النبي ﷺ")) }
            let T2 = PrayerCalc.dayTimes(now + Int64(d + 1) * DAY, p.tz, p.lat, p.lng)
            let nl = T2["f"]! - T["m"]!
            if p.isOn("h") { out.append(Ev(t: T["m"]! + nl / 2 + Int64(p.offMin("h")) * 60000, type: "h", title: "منتصف الليل الآن", body: "انتصف الليل؛ وقت للذكر والقيام")) }
            if p.isOn("t") { out.append(Ev(t: T2["f"]! - nl / 3 + Int64(p.offMin("t")) * 60000, type: "t", title: "دخل الثلث الأخير من الليل", body: "وقت النزول الإلهي والدعاء")) }
            // تنبيهات الأوراد والأذكار والتنبيهات الخاصة
            let c0 = cal.startOfDay(for: date(T["d"]!))
            let c0ms = ms(c0)
            let dw = cal.component(.weekday, from: c0) - 1
            for w in p.wd {
                let i = (w["i"] as? String) ?? ""; if i.isEmpty { continue }
                let k = (w["k"] as? String) ?? ""; let m = Prefs.oi(w, "m")
                if let dd = w["d"] as? [Any], dd.count > 0 {
                    var ok = false
                    for z in dd { if let nz = z as? NSNumber, nz.intValue == dw { ok = true } }
                    if !ok { continue }
                }
                let t: Int64 = (!k.isEmpty && T[k] != nil) ? T[k]! + Int64(m) * 60000 : c0ms + Int64(m) * 60000
                let name = (w["n"] as? String) ?? ""
                if i.hasPrefix("cu") { out.append(Ev(t: t, type: "c|\(i)|\(Prefs.oi(w, "q"))", title: "⏰ " + name, body: "تنبيهك")); continue }
                let az = i.hasPrefix("az")
                let comps = cal.dateComponents([.year, .month, .day], from: c0)
                let dk = "\(comps.year!)-\(comps.month!)-\(comps.day!)"
                let b = (w["b"] as? String) ?? ""
                let hs = az && ((w["dd"] as? String) ?? "") == dk && !b.isEmpty
                let go = (hs && ((w["g"] as? String) ?? "") == "hs") ? "hs" : (az ? "az:" + String(i.dropFirst(2)) : "wd:\(i)")
                out.append(Ev(t: t, type: "z|\(go)|0", title: az ? name : "📖 حان وقت وِردك", body: hs ? b : (az ? "اضغط لتفتحها" : name)))
            }
        }
        return out.sorted { $0.t < $1.t }
    }
}
