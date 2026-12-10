package com.istithkar.app

import java.time.LocalDate
import java.time.ZoneOffset
import java.time.chrono.HijrahDate
import java.time.temporal.ChronoField
import kotlin.math.abs
import kotlin.math.floor

/** أوقات أم القرى: نفس حساب الصفحة والخادم تماماً. */
object PrayerCalc {
    private const val R = Math.PI / 180
    private fun sin(d: Double) = Math.sin(d * R)
    private fun cos(d: Double) = Math.cos(d * R)
    private fun tan(d: Double) = Math.tan(d * R)
    private fun asin(x: Double) = Math.asin(x) / R
    private fun acos(x: Double) = Math.acos(x) / R
    private fun atan2(y: Double, x: Double) = Math.atan2(y, x) / R
    private fun acot(x: Double) = Math.atan(1 / x) / R
    private fun fx(a: Double, b: Double): Double { val v = a - b * floor(a / b); return if (v < 0) v + b else v }

    private class Sun(val d: Double, val eq: Double)
    private fun sun(jd: Double): Sun {
        val dd = jd - 2451545
        val g = fx(357.529 + 0.98560028 * dd, 360.0)
        val q = fx(280.459 + 0.98564736 * dd, 360.0)
        val l = fx(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360.0)
        val e = 23.439 - 0.00000036 * dd
        val ra = atan2(cos(e) * sin(l), cos(l)) / 15
        return Sun(asin(sin(e) * sin(l)), q / 15 - fx(ra, 24.0))
    }

    /** يرجع ساعات الفجر والشروق والظهر والعصر والمغرب (قبل تعديل المنطقة الزمنية). */
    private fun raw(y0: Int, mo0: Int, da: Int, lat: Double, lng: Double): DoubleArray {
        var y = y0; var mo = mo0
        if (mo <= 2) { y--; mo += 12 }
        val a = floor(y / 100.0)
        val b = 2 - a + floor(a / 4)
        val jd = floor(365.25 * (y + 4716)) + floor(30.6001 * (mo + 1)) + da + b - 1524.5 - lng / (15 * 24)
        fun mid(t: Double) = fx(12 - sun(jd + t).eq, 24.0)
        fun ang(an: Double, t: Double, ccw: Boolean): Double {
            val s = sun(jd + t); val z = mid(t)
            val v = acos((-sin(an) - sin(s.d) * sin(lat)) / (cos(s.d) * cos(lat))) / 15
            return if (ccw) z - v else z + v
        }
        fun asr(t: Double): Double { val s = sun(jd + t); return ang(-acot(1 + tan(abs(lat - s.d))), t, false) }
        var t = doubleArrayOf(5.0, 6.0, 12.0, 13.0, 18.0)
        repeat(2) {
            t = doubleArrayOf(ang(18.5, t[0] / 24, true), ang(0.833, t[1] / 24, true), mid(t[2] / 24), asr(t[3] / 24), ang(0.833, t[4] / 24, false))
        }
        return t
    }

    /** أوقات يوم محلي كاملة بالمللي ثانية: f s d a m i */
    fun dayTimes(ms: Long, tzHours: Double, lat: Double, lng: Double): Map<String, Long> {
        val tzMs = (tzHours * 3600000).toLong()
        val ld = java.time.Instant.ofEpochMilli(ms + tzMs).atZone(ZoneOffset.UTC).toLocalDate()
        val y = ld.year; val mo = ld.monthValue; val da = ld.dayOfMonth
        val ram = try { HijrahDate.from(LocalDate.of(y, mo, da)).get(ChronoField.MONTH_OF_YEAR) == 9 } catch (e: Exception) { false }
        val t = raw(y, mo, da, lat, lng)
        val base = LocalDate.of(y, mo, da).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli() - tzMs
        val keys = listOf("f", "s", "d", "a", "m")
        val o = HashMap<String, Long>()
        for (i in keys.indices) o[keys[i]] = base + Math.round((t[i] + tzHours - lng / 15) * 60) * 60000L
        o["d"] = o["d"]!! + 60000L
        o["i"] = o["m"]!! + (if (ram) 120 else 90) * 60000L
        return o
    }
}
