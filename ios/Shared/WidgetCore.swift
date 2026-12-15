import SwiftUI

func ar(_ s: String) -> String {
    String(s.map { c -> Character in if let v = c.wholeNumberValue, c.isASCII { return Character(UnicodeScalar(0x0660 + v)!) }; return c })
}

/// حالة أداة أوقات الصلاة: نقل من PrayerWidgetBig.kt (العدّاد، الإقامة، «مضى على أذان»، منتصف الليل والثلث الأخير)
struct WState {
    var ok = false
    var label = "افتح استذكار لتحديد موقعك"
    var sub = ""
    var mode = "to"
    var target = Date()
    var since = Date()
    var hl = ""
    var cells: [(n: String, t: String, e: String, k: String)] = []
    var place = "", day = "", hijri = "", greg = "", night = "", extra = ""
    var fraction = 0.0
    var showCd = true, showDt = true, showRow = true, showNt = true, showPb = true
    var gold = true
    var cm = Color(hex: "#A8802F"), cl = Color(hex: "#F6E7B8"), cd = Color(hex: "#3B2A08")

    static let DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]
    static let ICO = ["f": "🌙", "s": "🌅", "d": "☀️", "a": "🌤️", "m": "🌇", "i": "🌃"]
    static let KEYS = ["f", "s", "d", "a", "m", "i"]

    private static func ms(_ d: Date) -> Int64 { Int64((d.timeIntervalSince1970 * 1000).rounded()) }
    private static func date(_ m: Int64) -> Date { Date(timeIntervalSince1970: Double(m) / 1000) }
    static func hm(_ m: Int64) -> String {
        let c = Calendar.current.dateComponents([.hour, .minute], from: date(m))
        var h = (c.hour ?? 0) % 12; if h == 0 { h = 12 }
        return ar("\(h):" + String(format: "%02d", c.minute ?? 0))
    }

    static func make(_ pp: Prefs?, _ nowDate: Date) -> WState {
        var s = WState()
        guard let p = pp else { return s }
        let now = ms(nowDate), tz = p.tz, DAY = Events.DAY
        let cal = Calendar.current
        let fri = cal.component(.weekday, from: nowDate) == 6
        let d0 = PrayerCalc.dayTimes(now - DAY, tz, p.lat, p.lng)
        let d1 = PrayerCalc.dayTimes(now, tz, p.lat, p.lng)
        let d2 = PrayerCalc.dayTimes(now + DAY, tz, p.lat, p.lng)
        let ev: [(String, Int64)] = [("i", d0["i"]!), ("f", d1["f"]!), ("d", d1["d"]!), ("a", d1["a"]!), ("m", d1["m"]!), ("i", d1["i"]!), ("f", d2["f"]!)]
        var prev: (String, Int64)? = nil, nxt: (String, Int64)? = nil
        for e in ev { if e.1 <= now { prev = e } else { nxt = e; break } }
        guard let nx = nxt else { return s }
        var mode = "to", k = nx.0, t = nx.1
        if let pv = prev {
            let iq = p.iqAt(pv.0, pv.1)
            if iq > 0 && p.iqOn(pv.0) && now < pv.1 + Int64(iq) * 60000 { mode = "iq"; k = pv.0; t = pv.1 + Int64(iq) * 60000 }
            else if now < pv.1 + 2700000 { mode = "since"; k = pv.0; t = pv.1 }
        }
        var stNight: Int64 = 0
        if mode == "to", let pv = prev, pv.0 == "i" {
            let mg0 = now < d1["f"]! ? d0["m"]! : d1["m"]!, fj0 = now < d1["f"]! ? d1["f"]! : d2["f"]!, nl0 = fj0 - mg0
            let hh = mg0 + nl0 / 2, th = fj0 - nl0 / 3
            if now < hh { k = "h"; t = hh; stNight = pv.1 + 2700000 } else if now < th { k = "t"; t = th; stNight = hh }
        }
        func nm(_ key: String) -> String { (key == "d" && fri) ? "الجمعة" : Events.NM[key]! }
        let kn = k == "h" ? "منتصف الليل" : (k == "t" ? "الثلث الأخير" : nm(k))
        s.ok = true
        s.label = (mode == "iq" ? "بقي على إقامة " : (mode == "since" ? "مضى على أذان " : ((k == "h" || k == "t") ? "بقي على " : "بقي على أذان "))) + kn
        s.mode = mode
        s.target = date(t)
        s.since = date(t)
        let iqm = (k == "h" || k == "t") ? 0 : p.iqAt(k, t)
        s.sub = ((k == "h" || k == "t") ? "الوقت " : "الأذان ") + hm(t) + ((iqm > 0 && mode != "to") ? " · الإقامة " + hm(t + Int64(iqm) * 60000) : "")
        // التاريخ
        var h = Calendar(identifier: .islamicUmmAlQura)
        h.timeZone = TimeZone.current
        let hc = h.dateComponents([.year, .month, .day], from: nowDate)
        s.hijri = ar("\(hc.day ?? 0)\u{2009}/\u{2009}\(hc.month ?? 0)\u{2009}/\u{2009}\(hc.year ?? 0) هـ")
        let gc = cal.dateComponents([.year, .month, .day, .weekday], from: nowDate)
        s.day = DAYS[(gc.weekday ?? 1) - 1]
        s.greg = ar("\(gc.day ?? 0)\u{2009}/\u{2009}\(gc.month ?? 0)\u{2009}/\u{2009}\(gc.year ?? 0) م")
        s.place = p.place.isEmpty ? "" : "📍 " + p.place
        // المظهر
        if let m = p.th["m"] as? String, !m.isEmpty {
            s.gold = false; s.cm = Color(hex: m)
            s.cl = Color(hex: (p.th["l"] as? String) ?? "#F6E7B8"); s.cd = Color(hex: (p.th["d"] as? String) ?? "#3B2A08")
        }
        s.hl = (k == "h" || k == "t") ? "" : (mode != "to" ? k : nx.0)
        for key in KEYS { s.cells.append((nm(key), hm(d1[key]!), ICO[key]!, key)) }
        let mg = now < d1["f"]! ? d0["m"]! : d1["m"]!, fj = now < d1["f"]! ? d1["f"]! : d2["f"]!, n = fj - mg
        s.night = "نصف الليل \(hm(mg + n / 2))   ·   الثلث الأخير \(hm(fj - n / 3))"
        // التقدّم
        let st0: Int64 = mode == "iq" ? (t - Int64(p.iqMin(k)) * 60000) : (stNight > 0 ? stNight : (prev?.1 ?? (t - 6 * 3600000)))
        if mode == "since" { s.fraction = min(1, max(0, 1.0 - Double(now - t) / 2700000.0)) }
        else if t > st0 { s.fraction = min(1, max(0, Double(t - now) / Double(t - st0))) }
        s.showCd = p.wgOn("c"); s.showDt = p.wgOn("d"); s.showRow = p.wgOn("t"); s.showNt = p.wgOn("n")
        s.showPb = p.wgOn("c") && p.wgOn("p")
        var ex = [String]()
        if p.wgOn("z") {
            if now >= d1["f"]! && now < d1["d"]! { ex.append("📿 وقت أذكار الصباح") } else if now >= d1["a"]! && now < d1["i"]! { ex.append("📿 وقت أذكار المساء") }
        }
        if p.wgOn("w") && !p.ws.trimmingCharacters(in: .whitespaces).isEmpty { ex.append(p.ws) }
        s.extra = ex.joined(separator: "   ·   ")
        return s
    }

    /// لحظات يتغيّر عندها ما تعرضه الأداة (مع تحديث كل ١٠ دقائق لشريط التقدّم)
    static func instants(_ p: Prefs, _ now: Date) -> [Date] {
        let n = ms(now), tz = p.tz, DAY = Events.DAY
        var set = Set<Int64>()
        for d in -1...1 {
            let T = PrayerCalc.dayTimes(n + Int64(d) * DAY, tz, p.lat, p.lng)
            let T2 = PrayerCalc.dayTimes(n + Int64(d + 1) * DAY, tz, p.lat, p.lng)
            for k in ["f", "d", "a", "m", "i"] {
                set.insert(T[k]!); set.insert(T[k]! + 2700000)
                let iq = p.iqAt(k, T[k]!); if iq > 0 { set.insert(T[k]! + Int64(iq) * 60000) }
            }
            let nl = T2["f"]! - T["m"]!
            set.insert(T["m"]! + nl / 2); set.insert(T2["f"]! - nl / 3); set.insert(T2["f"]!)
        }
        let q = n - n % 600000
        for z in 1...18 { set.insert(q + Int64(z) * 600000) }
        return set.filter { $0 > n + 1000 && $0 < n + 20 * 3600000 }.sorted().prefix(48).map { date($0) }
    }
}

extension Color {
    init(hex: String) {
        var s = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
        if s.count == 3 { s = s.map { "\($0)\($0)" }.joined() }
        var v: UInt64 = 0; Scanner(string: s).scanHexInt64(&v)
        self.init(red: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255)
    }
}

struct PrayerWidgetView: View {
    let st: WState
    let date: Date
    let family: Int   // 0 صغيرة، 1 متوسطة، 2 كبيرة
    var inWidget = false

    var body: some View {
        ZStack {
            background
            if !st.ok {
                Text(st.label).font(.system(size: 15, weight: .bold)).foregroundColor(st.cd).multilineTextAlignment(.center).padding()
            } else if family == 0 { small } else { full }
        }
        .environment(\.layoutDirection, .rightToLeft)
        .environment(\.locale, Locale(identifier: "ar"))
    }

    @ViewBuilder private var background: some View {
        if inWidget {
            // داخل الأداة: الشكل يتبع زوايا النظام نفسها
            if st.gold {
                ContainerRelativeShape().fill(LinearGradient(colors: [Color(hex: "#FFF6DC"), Color(hex: "#EBD08A")], startPoint: .top, endPoint: .bottom))
                    .overlay(ContainerRelativeShape().strokeBorder(Color(hex: "#C9A227"), lineWidth: 1.5))
            } else {
                ContainerRelativeShape().fill(st.cl).overlay(ContainerRelativeShape().strokeBorder(st.cm, lineWidth: 1.5))
            }
        } else if st.gold {
            RoundedRectangle(cornerRadius: 22).fill(LinearGradient(colors: [Color(hex: "#FFF6DC"), Color(hex: "#EBD08A")], startPoint: .top, endPoint: .bottom))
                .overlay(RoundedRectangle(cornerRadius: 22).stroke(Color(hex: "#C9A227"), lineWidth: 1.5))
        } else {
            RoundedRectangle(cornerRadius: 22).fill(st.cl).overlay(RoundedRectangle(cornerRadius: 22).stroke(st.cm, lineWidth: 1.5))
        }
    }

    private var counter: some View {
        Group {
            if st.mode == "since" { Text(timerInterval: st.since...st.since.addingTimeInterval(2700), pauseTime: nil, countsDown: false, showsHours: true) }
            else { Text(timerInterval: date...max(st.target, date.addingTimeInterval(1)), pauseTime: nil, countsDown: true, showsHours: true) }
        }
        .monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
    }

    private var small: some View {
        VStack(spacing: 4) {
            Text(st.label).font(.system(size: 13, weight: .bold)).lineLimit(2).minimumScaleFactor(0.7).multilineTextAlignment(.center)
            counter.font(.system(size: 30, weight: .bold))
            Text(st.sub).font(.system(size: 11, weight: .bold)).lineLimit(1).minimumScaleFactor(0.6)
            if st.showPb && st.mode != "since" { bar }
        }.foregroundColor(st.cd).padding(12)
    }

    private var bar: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(st.cd.opacity(0.15))
                Capsule().fill(st.gold ? Color(hex: "#A8802F") : st.cm).frame(width: max(4, g.size.width * CGFloat(st.fraction)))
            }
        }.frame(height: 6)
    }

    private var full: some View {
        VStack(spacing: family == 2 ? 10 : 6) {
            HStack(alignment: .top, spacing: 10) {
                if st.showCd {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(st.label).font(.system(size: family == 2 ? 16 : 14, weight: .bold)).lineLimit(1).minimumScaleFactor(0.6)
                        counter.font(.system(size: family == 2 ? 44 : 34, weight: .bold))
                        if st.showPb { bar }
                    }.frame(maxWidth: .infinity, alignment: .leading)
                }
                if st.showDt {
                    VStack(alignment: .leading, spacing: 1) {
                        if !st.place.isEmpty { Text(st.place) }
                        Text(st.day); Text(st.hijri); Text(st.greg)
                    }.font(.system(size: family == 2 ? 14 : 12, weight: .bold)).lineLimit(1).minimumScaleFactor(0.6).frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            if family == 2 { Spacer(minLength: 0) }
            if st.showRow {
                HStack(spacing: 2) {
                    ForEach(0..<st.cells.count, id: \.self) { i in
                        let c = st.cells[i]; let on = c.k == st.hl
                        VStack(spacing: 1) {
                            Text(c.e).font(.system(size: family == 2 ? 20 : 15))
                            Text(c.n).font(.system(size: family == 2 ? 13 : 11, weight: .bold)).lineLimit(1).minimumScaleFactor(0.6)
                            Text(c.t).font(.system(size: family == 2 ? 15 : 12, weight: .bold)).lineLimit(1).minimumScaleFactor(0.6)
                        }
                        .foregroundColor(on ? .white : st.cd)
                        .frame(maxWidth: .infinity).padding(.vertical, 4)
                        .background(RoundedRectangle(cornerRadius: 12).fill(on ? (st.gold ? Color(hex: "#A8802F") : st.cm) : Color.clear))
                    }
                }
            }
            if family == 2 { Spacer(minLength: 0) }
            if st.showNt { Text(st.night).font(.system(size: family == 2 ? 14 : 12, weight: .bold)).lineLimit(1).minimumScaleFactor(0.6) }
            if family == 2 { Spacer(minLength: 0) }
            if family == 2 && !st.extra.isEmpty { Text(st.extra).font(.system(size: 14, weight: .bold)).lineLimit(2).minimumScaleFactor(0.7).multilineTextAlignment(.center) }
            if family == 2 { Spacer(minLength: 0) }
        }.foregroundColor(st.cd).padding(.horizontal, 12).padding(.vertical, 10)
    }
}

#if canImport(UIKit)
import UIKit
/// يرسم الأداة صوراً للتحقق (من سطر الأوامر فقط)
@MainActor func renderWidgetPreviews(_ p: Prefs, to dir: URL) {
    let now = Date(); let st = WState.make(p, now)
    let sizes: [(String, Int, CGSize)] = [("small", 0, CGSize(width: 158, height: 158)), ("medium", 1, CGSize(width: 338, height: 158)), ("large", 2, CGSize(width: 338, height: 354))]
    for (nme, fam, sz) in sizes {
        let r = ImageRenderer(content: PrayerWidgetView(st: st, date: now, family: fam).frame(width: sz.width, height: sz.height).background(Color(white: 0.12)))
        r.scale = 3
        if let d = r.uiImage?.pngData() { try? d.write(to: dir.appendingPathComponent("w_\(nme).png")) }
    }
}
#endif
