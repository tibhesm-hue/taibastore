package com.istithkar.app

object Events {
    const val DAY = 86400000L
    val NM = mapOf("f" to "الفجر", "s" to "الشروق", "d" to "الظهر", "a" to "العصر", "m" to "المغرب", "i" to "العشاء")

    /** type: a أذان، q إقامة، p قبل الأذان، n ليل، r تحديث الودجت فقط */
    class Ev(val t: Long, val type: String, val title: String, val body: String)

    fun list(p: Prefs, now: Long): List<Ev> {
        val out = ArrayList<Ev>()
        for (d in -1..2) {
            val T = PrayerCalc.dayTimes(now + d * DAY, p.tz, p.lat, p.lng)
            for (k in listOf("f", "s", "d", "a", "m", "i")) {
                val n = NM[k]!!
                if (p.isOn(k)) {
                    if (k == "s") out.add(Ev(T[k]!! + p.offMin("s") * 60000L, "n", "الشروق الآن", ""))
                    else out.add(Ev(T[k]!!, "a_$k", "حان وقت صلاة $n", "حيّ على الصلاة"))
                }
                if (k != "s") {
                    val iqm = p.iqMin(k)
                    if (p.iqOn(k) && iqm > 0) out.add(Ev(T[k]!! + iqm * 60000L, "q_$k", "إقامة صلاة $n", "قد قامت الصلاة"))
                    val pr = p.preMin(k)
                    if (pr > 0) out.add(Ev(T[k]!! - pr * 60000L, "p", "اقترب وقت صلاة $n", "بقي $pr دقيقة على الأذان"))
                    // نقاط تغيّر الودجت: بعد الإقامة وبعد ساعة من الأذان
                    if (iqm > 0) out.add(Ev(T[k]!! + iqm * 60000L, "r", "", ""))
                    out.add(Ev(T[k]!!, "r", "", ""))
                    out.add(Ev(T[k]!! + 3600000L, "r", "", ""))
                }
            }
            val T2 = PrayerCalc.dayTimes(now + (d + 1) * DAY, p.tz, p.lat, p.lng)
            val nl = T2["f"]!! - T["m"]!!
            if (p.isOn("h")) out.add(Ev(T["m"]!! + nl / 2 + p.offMin("h") * 60000L, "n", "منتصف الليل الآن", "انتصف الليل؛ وقت للذكر والقيام"))
            if (p.isOn("t")) out.add(Ev(T2["f"]!! - nl / 3 + p.offMin("t") * 60000L, "n", "دخل الثلث الأخير من الليل", "وقت النزول الإلهي والدعاء"))
        }
        return out.sortedBy { it.t }
    }
}
