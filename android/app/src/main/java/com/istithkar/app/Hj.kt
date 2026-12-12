package com.istithkar.app

import android.os.Build
import java.util.Calendar
import java.util.TimeZone

/* 12 Dec owner («نعم عدل»): التاريخ الهجري يعمل على الأجهزة القديمة (أندرويد 5 فما فوق): أم القرى في 8+، وتقويم ICU في 7، وحساب جدولي في الأقدم */
object Hj {
    fun of(y: Int, m: Int, d: Int): IntArray? {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                val h = java.time.chrono.HijrahDate.from(java.time.LocalDate.of(y, m, d))
                return intArrayOf(h.get(java.time.temporal.ChronoField.YEAR), h.get(java.time.temporal.ChronoField.MONTH_OF_YEAR), h.get(java.time.temporal.ChronoField.DAY_OF_MONTH))
            }
            if (Build.VERSION.SDK_INT >= 24) {
                val g = android.icu.util.GregorianCalendar(android.icu.util.TimeZone.getTimeZone("UTC")); g.clear(); g.set(y, m - 1, d, 12, 0)
                val ic = android.icu.util.IslamicCalendar(android.icu.util.TimeZone.getTimeZone("UTC")); ic.calculationType = android.icu.util.IslamicCalendar.CalculationType.ISLAMIC_UMALQURA
                ic.timeInMillis = g.timeInMillis
                return intArrayOf(ic.get(android.icu.util.Calendar.YEAR), ic.get(android.icu.util.Calendar.MONTH) + 1, ic.get(android.icu.util.Calendar.DAY_OF_MONTH))
            }
        } catch (e: Throwable) {}
        return tab(y, m, d)
    }
    fun today(): IntArray? { val c = Calendar.getInstance(); return of(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH)) }
    private fun tab(y: Int, m: Int, d: Int): IntArray {
        val a = (14 - m) / 12; val yy = y + 4800 - a; val mm = m + 12 * a - 3
        val jd = d + (153 * mm + 2) / 5 + 365 * yy + yy / 4 - yy / 100 + yy / 400 - 32045
        var l = jd - 1948440 + 10632; val n = (l - 1) / 10631; l = l - 10631 * n + 354
        val j = ((10985 - l) / 5316) * ((50 * l) / 17719) + (l / 5670) * ((43 * l) / 15238)
        l = l - ((30 - j) / 15) * ((17719 * j) / 50) - (j / 16) * ((15238 * j) / 43) + 29
        val hm = (24 * l) / 709; val hd = l - (709 * hm) / 24; val hy = 30 * n + j - 30
        return intArrayOf(hy, hm, hd)
    }
    fun utcMidnight(y: Int, m: Int, d: Int): Long { val c = Calendar.getInstance(TimeZone.getTimeZone("UTC")); c.clear(); c.set(y, m - 1, d); return c.timeInMillis }
}
