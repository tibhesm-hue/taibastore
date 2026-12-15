import WidgetKit
import SwiftUI

struct Entry: TimelineEntry { let date: Date; let st: WState }

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date(), st: WState.make(Prefs.load(), Date())) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(placeholder(in: context)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let p = Prefs.load(); let now = Date()
        var dates = [now]
        if let p = p { dates += WState.instants(p, now) }
        let entries = dates.map { Entry(date: $0, st: WState.make(p, $0)) }
        completion(Timeline(entries: entries, policy: .after((dates.last ?? now).addingTimeInterval(1800))))
    }
}

struct WidgetRoot: View {
    @Environment(\.widgetFamily) var family
    let e: Entry
    var body: some View {
        PrayerWidgetView(st: e.st, date: e.date, family: family == .systemSmall ? 0 : (family == .systemMedium ? 1 : 2), inWidget: true)
            .modifier(Bg())
    }
}

struct Bg: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 17.0, *) { content.containerBackground(for: .widget) { Color.clear } } else { content }
    }
}

struct IstithkarPrayer: Widget {
    var body: some WidgetConfiguration {
        let c = StaticConfiguration(kind: "IstithkarPrayer", provider: Provider()) { WidgetRoot(e: $0) }
            .configurationDisplayName("أوقات الصلاة")
            .description("العدّاد وأوقات الصلوات ونصف الليل والثلث الأخير")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
        if #available(iOS 17.0, *) { return c.contentMarginsDisabled() } else { return c }
    }
}

@main struct IstithkarWidgets: WidgetBundle { var body: some Widget { IstithkarPrayer() } }
