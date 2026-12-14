package com.istithkar.app

object Events {
    const val DAY = 86400000L
    val NM = mapOf("f" to "الفجر", "s" to "الشروق", "d" to "الظهر", "a" to "العصر", "m" to "المغرب", "i" to "العشاء", "h" to "منتصف الليل", "t" to "الثلث الأخير من الليل")

    /** type: a أذان، q إقامة، p قبل الأذان، n ليل، r تحديث الودجت فقط */
    class Ev(val t: Long, val type: String, val title: String, val body: String)

    /* 12 Dec: «5 دقائق» لا «5 دقيقة» */
    fun mins(n: Int): String = when { n == 1 -> "دقيقة"; n == 2 -> "دقيقتان"; n in 3..10 -> "$n دقائق"; else -> "$n دقيقة" }
    fun list(p: Prefs, now: Long): List<Ev> {
        val out = ArrayList<Ev>()
        for (d in -1..2) {
            val T = PrayerCalc.dayTimes(now + d * DAY, p.tz, p.lat, p.lng)
            for (k in listOf("f", "s", "d", "a", "m", "i")) {
                val n = NM[k]!!
                /* 12 Dec owner: يوم الجمعة: «استعد لصلاة الجمعة» قبل الأذان بنغمته، و«حان وقت صلاة الجمعة»، ولا إقامة (وقت الخطبة) */
                if (k == "d" && p.isFri(T[k]!!)) {
                    if (p.frAdhan()) out.add(Ev(T[k]!!, "a_d", "حان وقت صلاة الجمعة", "حيّ على الصلاة"))
                    val pj = p.frPre()
                    if (pj > 0) out.add(Ev(T[k]!! - pj * 60000L, "pj", "استعد لصلاة الجمعة", "بقي " + mins(pj) + " على أذان الجمعة"))
                    out.add(Ev(T[k]!!, "r", "", "")); out.add(Ev(T[k]!! + 2700000L, "r", "", ""))
                    continue
                }
                if (p.isOn(k)) {
                    if (k == "s") out.add(Ev(T[k]!! + p.offMin("s") * 60000L, "s", "الشروق الآن", ""))
                    else out.add(Ev(T[k]!!, "a_$k", "حان وقت صلاة $n", "حيّ على الصلاة"))
                }
                if (k != "s") {
                    val iqm = p.iqMin(k)
                    if (p.iqOn(k) && iqm > 0) out.add(Ev(T[k]!! + iqm * 60000L, "q_$k", "إقامة صلاة $n", "قد قامت الصلاة"))
                    val pr = p.preMin(k)
                    if (pr > 0) out.add(Ev(T[k]!! - pr * 60000L, "p", "اقترب وقت أذان $n", "بقي " + mins(pr) + " على الأذان"))
                    // نقاط تغيّر الودجت: بعد الإقامة وبعد ساعة من الأذان
                    if (iqm > 0) out.add(Ev(T[k]!! + iqm * 60000L, "r", "", ""))
                    out.add(Ev(T[k]!!, "r", "", ""))
                    out.add(Ev(T[k]!! + 2700000L, "r", "", ""))
                }
            }
            /* 11 Dec owner («تنبيه الجمعة»): الكهف والتبكير وساعة الإجابة والصلاة على النبي */
            val cal = java.util.Calendar.getInstance().apply { timeInMillis = T["d"]!! }
            val dow = cal.get(java.util.Calendar.DAY_OF_WEEK); val isFri = dow == java.util.Calendar.FRIDAY
            fun at(h: Int): Long = java.util.Calendar.getInstance().apply { timeInMillis = T["d"]!!; set(java.util.Calendar.HOUR_OF_DAY, h); set(java.util.Calendar.MINUTE, 0); set(java.util.Calendar.SECOND, 0); set(java.util.Calendar.MILLISECOND, 0) }.timeInMillis
            if (isFri) {
                if (p.fr.optInt("k", 0) == 1) out.add(Ev(at(9), "n", "📖 سورة الكهف", "يوم الجمعة؛ لا تنسَ قراءة سورة الكهف"))
                if (p.fr.optInt("b", 0) == 1) out.add(Ev(T["d"]!! - 3600000L, "jb", "⏰ التبكير للجمعة", "بقيت ساعة على أذان الجمعة؛ بكّر إليها"))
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
            /* 15 Dec owner: عدّاد الودجت يتبدّل عند منتصف الليل وعند الثلث الأخير (بلا تنبيه) */
            out.add(Ev(T["m"]!! + nl / 2, "r", "", "")); out.add(Ev(T2["f"]!! - nl / 3, "r", "", ""))
            if (p.isOn("h")) out.add(Ev(T["m"]!! + nl / 2 + p.offMin("h") * 60000L, "h", "منتصف الليل الآن", "انتصف الليل؛ وقت للذكر والقيام"))
            if (p.isOn("t")) out.add(Ev(T2["f"]!! - nl / 3 + p.offMin("t") * 60000L, "t", "دخل الثلث الأخير من الليل", "وقت النزول الإلهي والدعاء"))
            /* 12 Dec owner («تنبيه الورد اليومي والأذكار… ما يصير مزعج… إذا ضغطه يروح للتنبيه نفسه»): تنبيهات هادئة للأوراد وأذكار الصباح والمساء والنوم */
            val c0 = java.util.Calendar.getInstance().apply { timeInMillis = T["d"]!!; set(java.util.Calendar.HOUR_OF_DAY, 0); set(java.util.Calendar.MINUTE, 0); set(java.util.Calendar.SECOND, 0); set(java.util.Calendar.MILLISECOND, 0) }
            val dw = c0.get(java.util.Calendar.DAY_OF_WEEK) - 1
            for (x in 0 until p.wd.length()) {
                val w = p.wd.optJSONObject(x) ?: continue
                val i = w.optString("i", ""); if (i.isEmpty()) continue
                val k = w.optString("k", ""); val m = w.optInt("m", 0)
                val dd = w.optJSONArray("d")
                if (dd != null && dd.length() > 0) { var ok = false; for (z in 0 until dd.length()) if (dd.optInt(z, -1) == dw) ok = true; if (!ok) continue }
                val t = if (k.isNotEmpty() && T[k] != null) T[k]!! + m * 60000L else c0.timeInMillis + m * 60000L
                /* 12 Dec owner («إضافة تنبيه»): تنبيهات المستخدم بنغمتها أو هادئة */
                if (i.startsWith("cu")) { out.add(Ev(t, "c|$i|" + w.optInt("q", 0), "⏰ " + w.optString("n"), "تنبيهك")); continue }
                val az = i.startsWith("az")
                val exp = when (i) { "azs" -> ((T["d"]!! - t) / 60000L).coerceAtLeast(30); "aze" -> ((T["m"]!! - t) / 60000L).coerceAtLeast(30); else -> 180L }
                /* 12 Dec owner («تنبيه الليل… ما بقي عليك»): تنبيه أذكار النوم يذكر ما بقي من حصاد ذلك اليوم، ويفتح الحصاد */
                val dk = "" + c0.get(java.util.Calendar.YEAR) + "-" + (c0.get(java.util.Calendar.MONTH) + 1) + "-" + c0.get(java.util.Calendar.DAY_OF_MONTH)
                val hs = az && w.optString("dd") == dk && w.optString("b").isNotEmpty()
                val go = if (hs && w.optString("g") == "hs") "hs" else if (az) "az:" + i.substring(2) else "wd:$i"
                out.add(Ev(t, "z|$go|$exp", if (az) w.optString("n") else "📖 حان وقت وِردك", if (hs) w.optString("b") else if (az) "اضغط لتفتحها" else w.optString("n")))
            }
        }
        /* تحديث الشريط في الأداة كل 10 دقائق */
        val q = now - now % 600000L
        for (z in 1..300) out.add(Ev(q + z * 600000L, "r", "", ""))
        return out.sortedBy { it.t }
    }
}
