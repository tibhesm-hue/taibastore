package com.istithkar.app

import android.content.res.ColorStateList
import android.os.Build
import android.widget.RemoteViews

/* 11 Dec owner («إذا حطيت لون أخضر ليش ما يطلع أخضر الويدجت؟»): الأداة تأخذ لون البرنامج المختار */
object Theme {
    class T(val gold: Boolean, val m: Int, val l: Int, val d: Int)
    private fun c(s: String?, def: Int): Int = try { if (s.isNullOrBlank()) def else android.graphics.Color.parseColor(s) } catch (e: Exception) { def }
    fun of(p: Prefs): T {
        val j = p.th
        if (j.length() == 0 || j.optString("m").isBlank()) return T(true, 0xFFA8802F.toInt(), 0xFFF6E7B8.toInt(), 0xFF3B2A08.toInt())
        return T(false, c(j.optString("m"), 0xFFA8802F.toInt()), c(j.optString("l"), 0xFFF6E7B8.toInt()), c(j.optString("d"), 0xFF3B2A08.toInt()))
    }
    /* 12 Dec owner («حطيت أحمر وتغيّر… لكن لما أرجع له أو أحط لون ثاني ما يجي»): الجوال يُبقي على الأداة ما وُضع فيها من قبل، فيُعاد كل شيء صراحة في كل تحديث، ومنه الرجوع للذهبي */
    fun apply(rv: RemoteViews, t: T, bg: Int, bd: Int, texts: IntArray, soft: IntArray, pb: Int, orig: Int = R.drawable.widget_bg) {
        if (!t.gold) {
            rv.setImageViewResource(bg, R.drawable.wshape_fill); rv.setInt(bg, "setColorFilter", t.l)
            rv.setViewVisibility(bd, android.view.View.VISIBLE); rv.setInt(bd, "setColorFilter", t.m)
        } else {
            rv.setImageViewResource(bg, orig); rv.setInt(bg, "setColorFilter", 0)
            rv.setViewVisibility(bd, android.view.View.GONE)
        }
        if (pb != 0 && Build.VERSION.SDK_INT >= 31) try { rv.setColorStateList(pb, "setProgressTintList", ColorStateList.valueOf(t.m)) } catch (e: Throwable) {}
        for (id in texts) rv.setTextColor(id, t.d)
        for (id in soft) rv.setTextColor(id, t.d)
    }
}
