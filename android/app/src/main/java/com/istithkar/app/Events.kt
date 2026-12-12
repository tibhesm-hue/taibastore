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
            /* 11 Dec owner («تنبيه الجمعة»): الكهف والتبكير وساعة الإجابة والصلاة على النبي */
            val cal = java.util.Calendar.getInstance().apply { timeInMillis = T["d"]!! }
            val dow = cal.get(java.util.Calendar.DAY_OF_WEEK); val isFri = dow == java.util.Calendar.FRIDAY
            fun at(h: Int): Long = java.util.Calendar.getInstance().apply { timeInMillis = T["d"]!!; set(java.util.Calendar.HOUR_OF_DAY, h); set(java.util.Calendar.MINUTE, 0); set(java.util.Calendar.SECOND, 0); set(java.util.Calendar.MILLISECOND, 0) }.timeInMillis
            if (isFri) {
                if (p.fr.optInt("k", 0) == 1) out.add(Ev(at(9), "n", "📖 سورة الكهف", "يوم الجمعة؛ لا تنسَ قراءة سورة الكهف"))
                if (p.fr.optInt("b", 0) == 1) out.add(Ev(T["d"]!! - 3600000L, "n", "⏰ التبكير للجمعة", "بقيت ساعة على أذان الجمعة؛ بكّر إليها"))
                if (p.fr.optInt("s", 0) == 1) out.add(Ev(T["m"]!! - 3600000L, "n", "🤲 ساعة الإجابة", "آخر ساعة من يوم الجمعة؛ أكثر من الدعاء"))
                if (p.fr.optInt("p", 0) == 1) out.add(Ev(at(10), "n", "ﷺ الصلاة على النبي", "أكثروا من الصلاة عليّ يوم الجمعة"))
            }
            if (dow == java.util.Calendar.THURSDAY && p.fr.optInt("p", 0) == 1) out.add(Ev(T["m"]!! + 1800000L, "n", "ﷺ ليلة الجمعة", "أكثروا من الصلاة على النبي ﷺ"))
            /* 11 Dec owner («يخلي الجوال صامت مدة محددة ثم يرجعه»): */
            if (p.sl.optInt("on", 0) == 1) {
                val dd = p.sl.optJSONObject("d") ?: org.json.JSONObject(); val xx = p.sl.optJSONObject("x") ?: org.json.JSONObject()
                for (k in listOf("f", "d", "a", "m", "i")) {
                    val kk = if (k == "d" && isFri) "j" else k
                    if (xx.optInt(kk, 1) != 1) continue
                    val iqm = p.iqMin(k)
                    val st = T[k]!! + (if (p.sl.optString("fr", "q") == "q" && iqm > 0) iqm * 60000L else 0L)
                    val du = dd.optInt(kk, if (kk == "j") 60 else 25).coerceIn(5, 180) * 60000L
                    out.add(Ev(st, "s_on", p.sl.optString("md", "s"), "")); out.add(Ev(st + du, "s_off", "", ""))
                }
            }
            val T2 = PrayerCalc.dayTimes(now + (d + 1) * DAY, p.tz, p.lat, p.lng)
            val nl = T2["f"]!! - T["m"]!!
            if (p.isOn("h")) out.add(Ev(T["m"]!! + nl / 2 + p.offMin("h") * 60000L, "h", "منتصف الليل الآن", "انتصف الليل؛ وقت للذكر والقيام"))
            if (p.isOn("t")) out.add(Ev(T2["f"]!! - nl / 3 + p.offMin("t") * 60000L, "t", "دخل الثلث الأخير من الليل", "وقت النزول الإلهي والدعاء"))
        }
        /* تحديث الشريط في الأداة كل 10 دقائق */
        val q = now - now % 600000L
        for (z in 1..300) out.add(Ev(q + z * 600000L, "r", "", ""))
        return out.sortedBy { it.t }
    }
}
