/* نقاط البيع داخل الدفتر: زر «نقاط البيع» في شريط الأقسام، وبطاقة مبيعات نقاط البيع اللحظية تحت بطاقة المبيعات (للمالك) */
(function () {
  var BRN = { shop: "فرع المبيعات", del: "فرع التوصيل" };
  function fmtNo(n) { n = +n; if (!n) return ""; return n >= 100000 ? "ABCDEGHIJKLMNOPQSTUVWXYZ".charAt(Math.floor(n / 100000) - 1) + (n % 100000) : String(n); }
  function f2(x) { return (Math.round((+x || 0) * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function tab() {
    var w = document.querySelector("nav.tabs .wrap"); if (!w || document.getElementById("posTab")) return;
    var b = document.createElement("button"); b.type = "button"; b.id = "posTab"; b.setAttribute("aria-selected", "false");
    b.innerHTML = '<span class="i">🖥️</span>نقاط البيع';
    b.addEventListener("click", function () { location.href = "/pos/"; });
    var c = w.querySelector('[data-go="close"]'); if (c && c.nextSibling) w.insertBefore(b, c.nextSibling); else w.appendChild(b);
  }
  var POSV = { show: false };
  var card = null, busy = false, last = 0;
  /* owner 26 Nov («ابنه»): «نقاط البيع» merged into «المبيعات» — its card shows under the sales card whenever المبيعات is open, and its red counter sits on المبيعات */
  function posInSales() { try { return typeof S !== "undefined" && !!S.owner && S.tab === "home" && !JX && !!document.querySelector('#sxV [data-sxv="h|sales"]:not(.ghost)'); } catch (e) { return false; } }
  function sales() {
    var sg = document.getElementById("sgCard"); if (!sg) return;
    if (!card) {
      card = document.createElement("div"); card.className = "card"; card.id = "posSgCard"; card.hidden = true;
      card.innerHTML = '<div id="posSgBody"></div>';
      sg.parentNode.insertBefore(card, sg.nextSibling);
    }
    var vis = POSV.show || posInSales(); card.hidden = !vis;
    if (vis && !busy && Date.now() - last > 4000) load();
  }
  function load() {
    busy = true; last = Date.now();
    fetch("/api/pos/day", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) return;
      var box = function (k) { var s = j.sum[k] || { n: 0, total: 0, cash: 0, card: 0 }; return '<div style="flex:1;min-width:0;background:var(--brand-soft,#eef6f1);border-radius:12px;padding:10px"><div class="small muted">' + BRN[k] + '</div><div style="font-size:1.35em;font-weight:800;color:var(--brand,#0e5a3c)">' + f2(s.total) + '</div><div class="small muted">' + s.n + ' فاتورة' + (s.rn ? ' · ' + s.rn + ' مرتجع' : '') + '</div><div class="small muted">نقدي ' + f2(s.cash) + ' · شبكة ' + f2(s.card) + '</div></div>'; };
      var inv = (j.inv || []).slice(0, 8).map(function (d) { return '<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid var(--line,#e5e7eb);font-size:.92em' + (d.kind === 'ret' ? ';color:#b91c1c' : '') + '"><span>' + (d.kind === 'ret' ? 'مرتجع ' + fmtNo(d.no) + ' عن ' + fmtNo(d.refNo) : fmtNo(d.no)) + ' · ' + esc(d.u) + ' · ' + (d.br === "del" ? "التوصيل" : "المبيعات") + ' · ' + String(d.t || "").slice(0, 5) + ' · ' + (d.mode === "cash" ? "نقدي" : d.mode === "card" ? "شبكة" : "نقدي + شبكة") + '</span><b>' + f2(d.total) + '</b></div>'; }).join("");
      /* owner 26 Nov: the two branches (with cash / card) sit inside the sales card under its title; the «آخر الفواتير» list is dropped (the sales card already covers it) */
      /* 26 Nov: the branch boxes are drawn by svDraw (period + branch aware) */
      document.getElementById("posSgBody").innerHTML = "";
      /* owner 26 Nov («وردية أحمد وينها»): a shift opened yesterday and still open shows too (the server lists one day only) */
      /* owner 26 Nov («كلها تعرض الورديات المفتوحة سواء اليوم او قبل سنة»): every shift still open, however old, plus today's closed ones */
      var openQ = (typeof S !== "undefined" && S.db) ? S.db.collection("posshift").where("st", "==", "open").get().then(function (sn) { return sn.docs.map(function (d) { return Object.assign({}, d.data(), { id: d.id }); }); }).catch(function () { return []; }) : Promise.resolve([]);
      Promise.all([fetch("/api/pos/shifts", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }), openQ]).then(function (R) {
        var s = R[0]; if (!s || !s.ok) return; var seen = {}; s.shifts = (s.shifts || []).concat(R[1]).filter(function (h) { if (!h || seen[h.id]) return false; seen[h.id] = 1; return h.day === j.day || h.st !== "closed"; }).sort(function (x, y) { return (y.openAt || 0) - (x.openAt || 0); }); var el = document.getElementById("posSgSh"); if (!el) { el = document.createElement("div"); el.id = "posSgSh"; document.getElementById("posSgBody").appendChild(el); }
        var hm = function (x) { var d = new Date(x); return d.toTimeString().slice(0, 5); }, col = function (v) { return Math.abs(v) < 0.01 ? "color:#15803d" : "color:#b91c1c"; };
        el.innerHTML = '<div style="font-weight:700;margin:12px 0 4px">ورديات اليوم</div>' + (s.shifts.length ? s.shifts.map(function (h) {
          var top = '<div style="display:flex;justify-content:space-between;gap:8px"><b>' + esc(h.u) + ' · ' + (h.br === "del" ? "التوصيل" : "المبيعات") + '</b><span class="small muted">' + (h.day && h.day !== j.day ? h.day.split("-").reverse().map(Number).slice(0, 2).join("/") + " · " : "") + hm(h.openAt) + (h.closeAt ? ' – ' + hm(h.closeAt) : ' · مفتوحة') + '</span></div>';
          if (h.st !== "closed") return '<div style="padding:6px 0;border-bottom:1px solid var(--line,#e5e7eb)">' + top + '<div class="small muted">العهدة ' + f2(h.float) + '</div></div>';
          if (!h.counted) return '<div style="padding:6px 0;border-bottom:1px solid var(--line,#e5e7eb)">' + top + '<div class="small">العهدة ' + f2(h.float) + ' · ' + h.exp.n + ' فاتورة' + (h.exp.rn ? ' · ' + h.exp.rn + ' مرتجع' : '') + ' · مبيعات ' + f2(h.exp.sales) + '</div><div class="small muted">الإقفال والموازنة من الجوال في «الإقفالات»</div></div>';
          return '<div style="padding:6px 0;border-bottom:1px solid var(--line,#e5e7eb)">' + top + '<div class="small" style="display:flex;justify-content:space-between"><span>العهدة ' + f2(h.float) + ' · ' + h.exp.n + ' فاتورة' + (h.exp.rn ? ' · ' + h.exp.rn + ' مرتجع' : '') + '</span></div>'
            + '<div class="small" style="display:flex;justify-content:space-between"><span>النقد: متوقع ' + f2(h.exp.cash) + ' · معدود ' + f2(h.counted.cash) + '</span><b style="' + col(h.diff.cash) + '">' + (h.diff.cash > 0 ? "+" : "") + f2(h.diff.cash) + '</b></div>'
            + '<div class="small" style="display:flex;justify-content:space-between"><span>الشبكة: متوقع ' + f2(h.exp.card) + ' · مكتوب ' + f2(h.counted.card) + '</span><b style="' + col(h.diff.card) + '">' + (h.diff.card > 0 ? "+" : "") + f2(h.diff.card) + '</b></div></div>';
        }).join("") : '<p class="small muted">لا توجد ورديات اليوم</p>');
      }).catch(function () { });
    }).catch(function () { }).then(function () { busy = false; });
  }

  /* «📒 الدفتر»: زر ثالث في «تصفح المبيعات» يعرض فواتير نقاط البيع (المالك) */
  /* owner 26 Nov («خله المبيعات التوصيل، سمارت الان نبي نوقفه»): the sales browser shows only the POS invoices, as two tabs المبيعات / التوصيل; the Smart Life views are gone */
  var PB = { on: false, per: "new", open: null, data: null, at: 0, busy: false, br: "shop" };
  function ymd(d) { return d.toISOString().slice(0, 10); }
  function pbDays() { var t = new Date(Date.now() + 3 * 3600e3), y = new Date(t.getTime() - 864e5); return PB.per === "today" ? [ymd(t)] : PB.per === "yest" ? [ymd(y)] : [ymd(t), ymd(y)]; }
  function pbLoad() {
    if (PB.busy) return; PB.busy = true;
    var ds = pbDays();
    Promise.all(ds.map(function (d) { return fetch("/api/pos/day?full=1&d=" + d, { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).catch(function () { return null; }); }))
      .then(function (A) { if (ds.join() !== pbDays().join()) { PB.at = 0; return; } var L = []; A.forEach(function (j) { if (j && j.ok) L = L.concat(j.inv || []); }); L.sort(function (a, b) { return b.at - a.at; }); PB.data = L; PB.at = Date.now(); pbRender(); })
      .then(function () { PB.busy = false; }, function () { PB.busy = false; });
  }
  function pbTm(d) { var h = +String(d.t).slice(0, 2), m = String(d.t).slice(3, 5), today = ymd(new Date(Date.now() + 3 * 3600e3)); return (h % 12 || 12) + ":" + m + (h < 12 ? " ص" : " م") + (d.day !== today ? " · " + d.day.split("-").reverse().map(function (x) { return +x; }).join("/") : ""); }
  function pbRender() {
    var box = document.getElementById("sbIn"); if (!box || !PB.on) return;
    var L = PB.data ? PB.data.filter(function (d) { return d.br === PB.br; }) : null; if (L && PB.per === "new") L = L.slice(0, 60); var md = function (m) { return m === "cash" ? "نقدي" : m === "card" ? "شبكة" : m === "tr" ? "تحويل" : m === "aj" ? "آجل" : "نقدي+شبكة"; };
    var list = !L ? '<p class="empty">⏳ يحمّل…</p>' : !L.length ? '<p class="empty">ما فيه فواتير نقاط بيع في هذي الفترة.</p>' : '<ul class="list">' + L.map(function (d, i) {
      var ret = d.kind === "ret", key = d.day + "|" + d.br + "|" + (ret ? "r" : "s") + d.no, open = PB.open === key, n = (d.lines || []).length;
      var det = open ? '<div style="width:100%;margin-top:6px;border-top:1px dashed var(--line);padding-top:6px">' + (d.lines || []).map(function (l) { return '<div class="small" style="display:flex;justify-content:space-between;gap:8px;padding:2px 0"><span>' + esc(l[1]) + ' <span class="muted">× ' + Math.abs(l[3]) + '</span></span><span style="white-space:nowrap">' + f2(l[2]) + ' = <b>' + f2(l[4]) + '</b></span></div>'; }).join("") + '<div class="small" style="margin-top:4px">' + (ret ? "مرتجع رقم " + fmtNo(d.no) + " عن فاتورة " + fmtNo(d.refNo) : "فاتورة رقم " + fmtNo(d.no)) + " · نقدي " + f2(d.cash) + " · شبكة " + f2(d.card) + (d.tr ? " · تحويل " + f2(d.tr) : "") + (d.aj ? " · آجل " + f2(d.aj) : "") + (d.vat ? " · الضريبة " + f2(d.vat) : "") + '</div></div>' : "";
      return '<li data-posi="' + esc(key) + '" style="flex-wrap:wrap;cursor:pointer' + (ret ? ';color:var(--err-fg,#b91c1c)' : '') + '"><div class="main" style="flex:1;min-width:0"><b>' + pbTm(d) + '</b><span class="small muted" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(String(d.u || "").replace(/ (مبيعات|توصيل)$/, "")) + " · " + n + " صنف · " + (ret ? "مرتجع عن " + fmtNo(d.refNo) : md(d.mode)) + '</span></div><span class="amt" style="font-weight:700;flex:0 0 auto;white-space:nowrap;align-self:center">' + f2(d.total) + '</span>' + det + '</li>';
    }).join("") + '</ul>';
    var sum = L && L.length ? L.reduce(function (a, x) { return a + (+x.total || 0); }, 0) : 0, cnt = L ? L.filter(function (x) { return x.kind !== "ret"; }).length : 0;
    box.innerHTML = '<div data-posview style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0">آخر المبيعات</h3><button class="btn sm ghost" type="button" data-sbx>✕</button></div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0"><div class="irq" style="margin:0"><button type="button" data-posbr="shop" aria-pressed="' + (PB.br === "shop") + '">المبيعات</button><button type="button" data-posbr="del" aria-pressed="' + (PB.br === "del") + '">التوصيل</button></div><div class="irq" style="margin:0">' + [["new", "🆕 الأحدث"], ["today", "اليوم"], ["yest", "أمس"]].map(function (a) { return '<button type="button" data-posper="' + a[0] + '" aria-pressed="' + (PB.per === a[0]) + '">' + a[1] + '</button>'; }).join("") + '</div></div>'
      + list + (L && L.length ? '<p class="small muted" style="text-align:center">' + cnt + " فاتورة · المجموع بعد المرتجع " + f2(sum) + " · اضغط على الفاتورة لتشوف أصنافها</p>" : "");
  }
  function pbTab() {
    if (PB.on) return; var box = document.getElementById("sbIn"); if (!box) return;
    var del = box.querySelector('[data-sba="del"]'); if (!del || box.querySelector("[data-posb]")) return;
    var b = document.createElement("button"); b.type = "button"; b.setAttribute("data-posb", ""); b.setAttribute("aria-pressed", "false"); b.textContent = "📒 الدفتر";
    del.parentNode.insertBefore(b, del.nextSibling);
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest("[data-posb]")) { PB.on = true; PB.data = null; pbRender(); pbLoad(); return; }
    if (t.closest("[data-sba]") || t.closest("[data-sbx]")) { PB.on = false; return; }
    if (!PB.on) return;
    var bb = t.closest("[data-posbr]"); if (bb) { PB.br = bb.getAttribute("data-posbr"); PB.open = null; pbRender(); return; }
    var pe = t.closest("[data-posper]"); if (pe) { PB.per = pe.getAttribute("data-posper"); PB.data = null; PB.open = null; pbRender(); pbLoad(); return; }
    var li = t.closest("[data-posi]"); if (li) { var k = li.getAttribute("data-posi"); PB.open = PB.open === k ? null : k; pbRender(); }
  }, true);
  setInterval(function () {
    var box = document.getElementById("sbIn"), vis = box && box.offsetParent !== null;
    if (!vis) { PB.on = false; return; }
    if (!PB.on) { PB.on = true; PB.data = null; pbRender(); pbLoad(); return; }
    if (!box.querySelector("[data-posview]")) pbRender(); if (Date.now() - PB.at > 5000) pbLoad();
  }, 400);

  /* owner 26 Nov («فوق مبيعات اليوم وبجنبها عدد الفواتير، تحت فرع المبيعات وفرع التوصيل، والرسم تحت الكل، والدفتر شيلها»):
     the sales card reads the POS for the chosen period and branch; the Smart Life numbers, the users list and the «الدفتر» option are gone */
  var SV = { busy: false, at: 0, key: "", data: null, hr: null, hk: "", hy: null, tap: -1 };
  function svRange() { try { var pr = document.querySelector('#sgPer [aria-pressed="true"]'), p = pr && pr.getAttribute("data-p"), old = S.sgP, R; if (p && p !== (old || "today")) { S.sgP = p; try { R = sgRange(); } finally { S.sgP = old; } } else R = sgRange(); return { f: R.f, t: R.t }; } catch (e) { var d = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); return { f: d, t: d }; } }
  function svAcc() { var a = (typeof S !== "undefined" && S.sgAcc) || "all"; return a === "s" ? "shop" : a === "d" ? "del" : "all"; }
  function svSetAcc(k) { var a = k === "shop" ? "s" : k === "del" ? "d" : "all"; var b = document.querySelector('#sgAcc [data-a="' + a + '"]'); if (b) b.click(); }
  function svDm(d) { return d.split("-").reverse().map(function (x) { return +x; }).slice(0, 2).join("/"); }
  function svBox(t, v, s, k, on) { return '<div' + (k ? ' data-svbr="' + k + '"' : '') + ' style="min-width:0;border-radius:14px;padding:10px 12px;background:' + (on ? "#3C3489;color:#fff" : "#efede6") + (k ? ";cursor:pointer" : "") + '"><div class="small" style="opacity:.75">' + t + '</div><div style="font-size:' + (String(v).length > 11 ? "1.05em" : String(v).length > 9 ? "1.25em" : "1.45em") + ';font-weight:800;direction:ltr;text-align:right;white-space:nowrap;overflow:hidden">' + v + '</div>' + (s ? '<div class="small" style="opacity:.75">' + s + '</div>' : '') + '</div>'; }
  /* owner 27 Nov: Smart Life's sales (everything it pulled, up to its last invoice) count too — for each day+branch the POS has no record of, take Smart Life's net figure; where the POS has the day, the POS wins (no double count) */
  function svSmart(j, R) {
    var X = { s: { t: 0, n: 0 }, d: { t: 0, n: 0 }, any: false, day: {} }; try {
      var SG = (typeof S !== "undefined" && S.sgDays) || {}, SL = (typeof S !== "undefined" && S.sgLast) || null; Object.keys(SG).forEach(function (k) {
        if (!/^\d{4}-\d\d-\d\d$/.test(k) || k < R.f || k > R.t) return; var x = SG[k] || {}, dbr = (j && j.dbr) || {};
        [["s", "shop"], ["d", "del"]].forEach(function (p) { var v = x[p[0]]; if (!Array.isArray(v) || dbr[k + "|" + p[1]]) return; var lv = SL && SL[p[0]] ? String(SL[p[0]]).slice(0, 10) : ""; if (!lv || k > lv || Math.abs(+v[0] || 0) > 60000) return; var t = (+v[0] || 0) + (+v[1] || 0), n = +v[3] || 0; if (!t && !n) return; X[p[0]].t += t; X[p[0]].n += n; if (p[0] === "d") { X.d.f = (X.d.f || 0) + (+x.f || 0); X.d.fn = (X.d.fn || 0) + (+x.fn || 0); } X.any = true; var D = X.day[k] || (X.day[k] = { s: 0, d: 0 }); D[p[0]] += t; });
      });
    } catch (e) { } return X;
  }

  /* owner 4 Dec: home sales cards — each figure with its percentage against yesterday at the same time (today) / yesterday / the previous period; yesterday's full day beside it; delivery fees in their own card; payment squares, and the «تحويل» square opens the period's transfer receipts */
  function svYsum(list, cut) {
    var z = function () { return { total: 0, n: 0, cash: 0, card: 0, tr: 0, aj: 0, f: 0, fn: 0 }; }, o = { all: z(), shop: z(), del: z() };
    (list || []).forEach(function (d) {
      if (cut && String(d.t || "") > cut) return;
      [o.all, o[d.br] || (o[d.br] = z())].forEach(function (s) {
        s.total += +d.total || 0; s.cash += +d.cash || 0; s.card += +d.card || 0; s.tr += +d.tr || 0; s.aj += +d.aj || 0;
        if (d.kind === "ret") { if (+d.fee > 0) s.f -= +d.fee; } else { s.n++; if (d.dlv && +d.dlv.fee > 0) { s.f += +d.dlv.fee; s.fn++; } }
      });
    });
    return o;
  }
  function svPct(c, p, on) { p = +p || 0; if (!(p > 0)) return ""; var x = Math.round(((+c || 0) - p) / p * 1000) / 10, dn = x < 0; return '<b style="color:' + (on ? (dn ? "#ffb4a8" : "#a5e8a8") : (dn ? "#b03a2e" : "#2e7d32")) + ';direction:ltr;unicode-bidi:isolate">' + (dn ? "▼ " : "▲ ") + Math.abs(x) + "%</b>"; }
  function svCard(t, v, pc, subs, k, on, wide, gold) {
    return '<div' + (k ? ' data-svbr="' + k + '"' : '') + ' style="min-width:0;border-radius:18px;padding:12px 14px;background:' + (on ? "#3C3489;color:#fff" : "#efede6") + (k ? ";cursor:pointer" : "") + (wide ? ";grid-column:1/-1" : "") + '"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><span class="small" style="' + (gold && !on ? "color:#a8821a;font-weight:700" : "opacity:.8") + '">' + t + '</span><span class="small">' + pc + '</span></div><div style="font-size:1.45em;font-weight:800;line-height:1.35;direction:ltr;text-align:right;white-space:nowrap;overflow:hidden' + (gold && !on ? ";color:#a8821a" : "") + '">' + v + '</div>' + subs.filter(Boolean).map(function (x) { return '<div class="small" style="opacity:.8">' + x + '</div>'; }).join("") + '</div>';
  }
  function svPay(t, v, pc, k, on) {
    var s = String(v).length > 9 ? ".8em" : ".95em";
    return '<div' + (k ? ' data-' + k + '="1"' : '') + ' style="min-width:0;border-radius:16px;padding:9px 2px;text-align:center;background:' + (on ? "#3C3489;color:#fff" : "#efede6") + (k ? ";cursor:pointer" : "") + '"><div class="small" style="opacity:.8">' + t + '</div><div style="font-size:' + s + ';font-weight:800;direction:ltr;white-space:nowrap;overflow:hidden">' + v + '</div><div class="small" style="min-height:1.3em;font-size:11px">' + pc + '</div></div>';
  }
  function svHome(a, sh, dl, A, one, dys, CM, lb) {
    var key = A, c = CM ? (CM.cut[key] || {}) : null, fu = CM && CM.full ? (CM.full[key] || {}) : null, dA = function (o) { return one ? "" : "متوسط يومي " + f2((o.total || 0) / dys) + " · " + Math.round((o.n || 0) / dys) + " فاتورة"; };
    var cmp = function (cc, ff, fld) { if (!cc) return []; return [lb + " " + f2(cc[fld || "total"]), ff ? "أمس كامل " + f2(ff[fld || "total"]) : ""]; };
    var out = svCard(one ? (svDm(svRange().f) === svDm(new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)) ? "مبيعات اليوم" : "مبيعات " + svDm(svRange().f)) : "المبيعات", f2(a.total), c ? svPct(a.total, c.total) : "", [(a.n || 0) + " فاتورة" + (a.n ? " · متوسط الفاتورة " + f2(a.total / a.n) : ""), one ? "" : dA(a)].concat(c ? cmp(c, fu) : []), "", false, true);
    [["shop", sh], ["del", dl]].forEach(function (p) {
      var cc = CM ? (CM.cut[p[0]] || {}) : null, ff = CM && CM.full ? (CM.full[p[0]] || {}) : null, on = A === p[0];
      out += svCard(BRN[p[0]], f2(p[1].total), cc ? svPct(p[1].total, cc.total, on) : "", [(p[1].n || 0) + " فاتورة" + (p[1].rn ? " · " + p[1].rn + " مرتجع" : ""), dA(p[1])].concat(cc ? cmp(cc, ff) : []), p[0], on, false);
    });
    if (A !== "shop" && dl.f > 0) { var cd = CM ? (CM.cut.del || {}) : null, fd = CM && CM.full ? (CM.full.del || {}) : null;
      out += svCard("رسوم التوصيل", f2(dl.f), cd ? svPct(dl.f, cd.f) : "", [(dl.fn || 0) + " طلب · ضمن مبيعات التوصيل", cd ? lb + " " + f2(cd.f) + (fd ? " · أمس كامل " + f2(fd.f) + " · " + (fd.fn || 0) + " طلب" : "") : ""], "", false, true, true); }
    out += '<div style="grid-column:1/-1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">'
      + svPay("نقدي", f2(a.cash), c ? svPct(a.cash, c.cash, SV.po === "cash") : "", "svpm=\"cash\" data-x", SV.po === "cash") + svPay("شبكة", f2(a.card), c ? svPct(a.card, c.card, SV.po === "card") : "", "svpm=\"card\" data-x", SV.po === "card")
      + svPay("تحويل", f2(a.tr || 0), c ? svPct(a.tr || 0, c.tr, SV.xo) : "", "svx", !!SV.xo) + svPay("آجل", f2(a.aj || 0), c ? svPct(a.aj || 0, c.aj, SV.po === "aj") : "", "svpm=\"aj\" data-x", SV.po === "aj") + '</div>';
    return out;
  }
  function svX12(t) { t = String(t || ""); if (t.length < 5) return ""; var x = +t.slice(0, 2); return (x % 12 || 12) + ":" + t.slice(3, 5) + (x < 12 ? " ص" : " م"); }
  function svXHtml(R, one) {
    if (!SV.xo) return "";
    if (!SV.xl || SV.xk !== R.f + "|" + R.t) return '<p class="empty">⏳ يحمّل…</p>';
    var L = SV.xl, tot = 0; L.forEach(function (x) { tot += +x.amt || 0; });
    var h = '<div class="small muted" style="margin:10px 0 0">' + (L.length ? "التحويلات " + L.length + " · " + f2(tot) : "ما فيه تحويلات") + '</div>';
    L.forEach(function (x) {
      var big = SV.xi === x.id, w = (x.warn || []).concat(x.mis ? ["المبلغ لا يطابق الفاتورة"] : []);
      h += '<div style="background:#fff;border:1.5px solid #e0ddd4;border-radius:18px;padding:10px;margin-top:8px">'
        + '<img data-svxi="' + esc(x.id) + '" loading="lazy" src="/api/pos/xfimg?id=' + esc(x.id) + '" onerror="this.style.display=\'none\'" style="width:100%;' + (big ? "" : "height:70px;object-fit:cover;") + 'border-radius:12px;background:#efede6;display:block;margin-bottom:8px;cursor:pointer">'
        + '<div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:1.35em;direction:ltr">' + f2(x.amt) + '</b><span class="small muted">' + (one ? "" : svDm(x.day) + " · ") + svX12(x.t) + (x.inv ? " · فاتورة " + esc(x.inv) : " · بلا فاتورة") + '</span></div>'
        + '<div style="font-size:15px;font-weight:700;margin-top:2px">' + esc(x.sender || "الاسم غير مقروء") + '</div>'
        + '<div class="small muted" style="margin-top:2px">إلى ' + esc(x.receiver || "—") + (x.bank ? " · " + esc(x.bank) : "") + (x.u ? " · " + esc(x.u) : "") + (x.cust ? " · العميل " + esc(x.cust) : "") + '</div>'
        + (w.length ? '<div class="small" style="color:#b03a2e;margin-top:3px">' + w.map(esc).join(" · ") + '</div>' : '') + '</div>';
    });
    return h;
  }
  /* owner 6 Dec: tapping نقدي / شبكة / آجل opens that method's invoices for the same period and branch under the squares (like تحويل) */
  function svPHtml(R, one, A) {
    if (!SV.po) return "";
    var k = SV.po + "|" + R.f + "|" + R.t + "|" + A;
    if (!SV.pl || SV.pk !== k) return '<p class="empty">⏳ يحمّل…</p>';
    var L = SV.pl, tot = 0, nm = { cash: "النقدي", card: "الشبكة", aj: "الآجل" }[SV.po]; L.forEach(function (x) { tot += +x.amt || 0; });
    var h = '<div class="small muted" style="margin:10px 0 0">' + (L.length ? "فواتير " + nm + " " + L.length + " · " + f2(tot) : "ما فيه فواتير " + nm) + '</div>';
    L.forEach(function (x) {
      var top = SV.po === "aj" ? esc(x.cust || "—") : (x.ret ? "مرتجع " + esc(x.no) : "فاتورة " + esc(x.no));
      var sub = (SV.po === "aj" ? (x.ret ? "مرتجع " : "فاتورة ") + esc(x.no) + " · " : "") + (one ? "" : svDm(x.day) + " · ") + svX12(x.t) + (x.u ? " · " + esc(x.u) : "") + (x.part ? " · جزء من " + f2(x.total) : "");
      h += '<div style="background:#fff;border:1.5px solid #e0ddd4;border-radius:18px;padding:9px 12px;margin-top:6px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + top + '</b><b style="font-size:15px;direction:ltr;white-space:nowrap' + (x.amt < 0 ? ";color:#b03a2e" : "") + '">' + f2(x.amt) + '</b></div><div class="small muted" style="margin-top:2px">' + sub + '</div></div>';
    });
    return h;
  }
  function svPLoad() {
    var R = svRange(), A = svAcc(), m = SV.po, k = m + "|" + R.f + "|" + R.t + "|" + A; if (!m || SV.pb) return; SV.pb = true; svDraw();
    fetch("/api/pos/paylist?m=" + m + "&br=" + A + "&f=" + R.f + "&t=" + R.t, { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { SV.pl = j.list || []; SV.pk = k; } }).catch(function () { }).then(function () { SV.pb = false; svDraw(); });
  }
  function svXLoad() {
    var R = svRange(), k = R.f + "|" + R.t; if (SV.xb) return; SV.xb = true;
    fetch("/api/pos/xflist?f=" + R.f + "&t=" + R.t, { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { SV.xl = j.list || []; SV.xk = k; } }).catch(function () { }).then(function () { SV.xb = false; svDraw(); });
  }
  function svDraw() {
    var pb = document.getElementById("posBr"); if (!pb) return; var j = SV.data, A = svAcc(), R = svRange(), one = R.f === R.t, td = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
    if (!j) { if (!pb.__h) pb.innerHTML = '<p class="empty">⏳ يحمّل…</p>'; return; }
    var z = { n: 0, total: 0, cash: 0, card: 0, rn: 0, ret: 0 }, a = A === "all" ? j.all : (j.br[A] || z), sh = j.br.shop || z, dl = j.br.del || z;
    var XS = svSmart(j, R); if (XS.any) { sh = Object.assign({}, sh, { total: (sh.total || 0) + XS.s.t, n: (sh.n || 0) + XS.s.n }); dl = Object.assign({}, dl, { total: (dl.total || 0) + XS.d.t, n: (dl.n || 0) + XS.d.n, f: (dl.f || 0) + (XS.d.f || 0), fn: (dl.fn || 0) + (XS.d.fn || 0) }); a = A === "all" ? Object.assign({}, j.all, { total: (j.all.total || 0) + XS.s.t + XS.d.t, n: (j.all.n || 0) + XS.s.n + XS.d.n }) : (A === "shop" ? sh : dl); }
    var dys = Math.max(1, Math.floor((Date.parse(R.t < td ? R.t : td) - Date.parse(R.f)) / 864e5) + 1), dA = function (o) { return one ? "" : "<br>متوسط يومي " + f2((o.total || 0) / dys) + " · " + Math.round((o.n || 0) / dys) + " فاتورة"; };
    var lbl = one ? (R.f === td ? "مبيعات اليوم" : "مبيعات " + svDm(R.f)) : "المبيعات";
    var CM = null, lbCut = "";
    if (one && SV.hy && SV.hyk === R.f) { var isT = R.f === td, nt = new Date(Date.now() + 3 * 3600e3).toISOString().slice(11, 19); CM = { cut: svYsum(SV.hy, isT ? nt : ""), full: isT ? svYsum(SV.hy, "") : null }; lbCut = isT ? "أمس لنفس الساعة" : "اليوم السابق"; }
    else if (!one && SV.pv && SV.pvk === SV.key && SV.pv.all) { CM = { cut: { all: SV.pv.all, shop: (SV.pv.br && SV.pv.br.shop) || {}, del: (SV.pv.br && SV.pv.br.del) || {} }, full: null }; lbCut = "الفترة السابقة"; }
    if (SV.xo && SV.xk !== R.f + "|" + R.t && !SV.xb) svXLoad();
    if (SV.po && SV.pk !== SV.po + "|" + R.f + "|" + R.t + "|" + A && !SV.pb) svPLoad();
    var h = '<div class="small muted" style="margin:0 0 6px">' + svDm(R.f) + (one ? "" : " – " + svDm(R.t)) + (XS.any ? " · يشمل سمارت لايف قبل التحويل" : "") + ' · محدّث ' + (function (t) { var d = new Date(t), h = d.getHours(); return (h % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0") + ":" + String(d.getSeconds()).padStart(2, "0") + (h < 12 ? " ص" : " م"); })(SV.got || Date.now()) + '</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'
      + svHome(a, sh, dl, A, one, dys, CM, lbCut) + '</div>' + svXHtml(R, one) + svPHtml(R, one, A)
      + '<a class="btn sm ghost" href="/pos/" style="display:block;margin-top:8px;text-align:center">فتح نقاط البيع</a>';
    if (pb.__h !== h) { pb.innerHTML = h; pb.__h = h; }
    svChart();
  }
  function svChart() {
    var c = document.getElementById("sgCard"), dc = document.getElementById("dayChart"); if (!c || !dc) return;
    var el = document.getElementById("posChart"); if (!el) { el = document.createElement("div"); el.id = "posChart"; el.style.marginTop = "10px"; dc.parentNode.insertBefore(el, dc.nextSibling); }
    var j = SV.data, A = svAcc(), R = svRange(), one = R.f === R.t, bars = [];
    if (one) { if (!SV.hr || SV.hk !== R.f) { el.innerHTML = ""; return; }
      var H = []; for (var i = 0; i < 24; i++) H.push({ l: (i % 12 || 12) + (i < 12 ? "ص" : "م"), s: 0, d: 0 });
      SV.hr.forEach(function (x) { var k = +String(x.t || "").slice(0, 2); if (!(k >= 0 && k < 24)) return; if (x.br === "del") H[k].d += +x.total || 0; else H[k].s += +x.total || 0; });
      /* owner 27 Nov: yesterday beside today, hour by hour (gray bar), like the old chart */
      var YOK = !!(SV.hy && SV.hyk === R.f); if (YOK) { H.forEach(function (x) { x.y = 0; }); SV.hy.forEach(function (x) { var k = +String(x.t || "").slice(0, 2); if (!(k >= 0 && k < 24)) return; if (A === "shop" && x.br === "del") return; if (A === "del" && x.br !== "del") return; H[k].y += +x.total || 0; }); }
      var lo = 24, hi = -1; H.forEach(function (x, i) { if (x.s || x.d || x.y) { lo = Math.min(lo, i); hi = Math.max(hi, i); } }); if (hi < 0) { el.innerHTML = '<p class="small muted" style="text-align:center">ما فيه مبيعات</p>'; return; }
      bars = H.slice(lo, hi + 1);
    } else { if (!j || !j.dbr) { el.innerHTML = ""; return; }
      var PRV = svPrev(R), PV = (SV.pv && SV.pvk === SV.key && SV.pv.dbr) ? SV.pv : null, PXS = PV ? svSmart(PV, PRV) : { day: {} }, XS = svSmart(j, R), D = {}, d = new Date(R.f + "T12:00:00"), e = new Date(R.t + "T12:00:00"), n = 0;
      var keys = Object.keys(j.days || {}).concat(Object.keys(XS.day)).sort(); if (keys.length && keys[0] > R.f) d = new Date(keys[0] + "T12:00:00");
      var span = Math.round((e - d) / 864e5) + 1, mon = span > 62;
      for (; d <= e && n < 800; d = new Date(d.getTime() + 864e5), n++) { var iso = d.toISOString().slice(0, 10), k = mon ? iso.slice(0, 7) : iso; if (!D[k]) { D[k] = { l: mon ? (+iso.slice(5, 7)) + "/" + iso.slice(2, 4) : svDm(iso), s: 0, d: 0 }; bars.push(D[k]); } var s1 = j.dbr[iso + "|shop"], d1 = j.dbr[iso + "|del"]; if (s1) D[k].s += s1.total; if (d1) D[k].d += d1.total; var sm = XS.day[iso]; if (sm) { D[k].s += sm.s; D[k].d += sm.d; }
        if (PV) { if (D[k].y === undefined) D[k].y = 0; var pi = svPrevDay(iso, PRV); if (pi) { var ps = PV.dbr[pi + "|shop"], pd = PV.dbr[pi + "|del"], pm = PXS.day[pi], ys = (ps ? ps.total : 0) + (pm ? pm.s : 0), yd = (pd ? pd.total : 0) + (pm ? pm.d : 0); D[k].y += A === "shop" ? ys : A === "del" ? yd : ys + yd; } } }
    }
    if (A === "shop") bars.forEach(function (x) { x.d = 0; }); if (A === "del") bars.forEach(function (x) { x.s = 0; });
    var mx = Math.max.apply(null, bars.map(function (x) { return Math.max(x.s + x.d, x.y || 0); }).concat([1])), Hh = 150, W = Math.max(6, Math.min(34, Math.floor((((el && el.clientWidth) || 340) - 30) / Math.max(1, bars.length)))), wd = Math.max(bars.length * W, 40), LK = W >= 22 ? 1 : Math.ceil(22 / W);
    var nB = bars.length, hasY = bars.some(function (x) { return x.y !== undefined; }), BW = hasY ? Math.max(2, Math.min(10, Math.floor((W - 4) / 2))) : Math.max(3, Math.min(W - 12, W - 4)), g = bars.map(function (x, i0) { var i = nB - 1 - i0; var hs = x.s / mx * Hh, hd = x.d / mx * Hh, hy = (x.y || 0) / mx * Hh, X = i * W + (W >= 16 ? 4 : 1), on = SV.tap === i0, op = (on || SV.tap < 0 ? 1 : .45); return '<g data-svbar="' + i0 + '" style="cursor:pointer"><rect x="' + (i * W) + '" y="0" width="' + W + '" height="' + (Hh + 30) + '" fill="transparent"/>' + (hy ? '<rect x="' + (X + BW + 1) + '" y="' + (Hh - hy) + '" width="' + BW + '" height="' + hy + '" rx="2" fill="#9a998f" opacity="' + (op * .55) + '"/>' : '') + (hs ? '<rect x="' + X + '" y="' + (Hh - hs) + '" width="' + BW + '" height="' + hs + '" rx="3" fill="#3C3489" opacity="' + op + '"/>' : '') + (hd ? '<rect x="' + X + '" y="' + (Hh - hs - hd) + '" width="' + BW + '" height="' + hd + '" rx="3" fill="#c9a227" opacity="' + op + '"/>' : '') + '<text x="' + (i * W + W / 2) + '" y="' + (Hh + 16) + '" font-size="10" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" fill="#6b6a64">' + (i0 % LK ? '' : x.l) + '</text></g>'; }).join("");
    var yTot = "";
    if (hasY && one) { var nowH = new Date(Date.now() + 3 * 3600e3).getUTCHours(), isTd = R.f === ymd(new Date(Date.now() + 3 * 3600e3)), tT = 0, yT = 0, yAll = 0; H.forEach(function (x, i) { tT += x.s + x.d; yAll += x.y || 0; if (!isTd || i <= nowH) yT += x.y || 0; }); var pc = yT > 0 ? Math.round((tT - yT) / yT * 1000) / 10 : null; yTot = '<div class="small" style="margin:0 0 4px"><b>اليوم ' + f2(tT) + '</b> · أمس ' + (isTd ? 'لنفس الساعة ' : '') + f2(yT) + (pc !== null ? ' <b style="color:' + (pc < 0 ? '#c0392b' : '#2e7d32') + '">' + (pc < 0 ? '▼ ' : '▲ ') + Math.abs(pc) + '%</b>' : '') + (isTd ? ' · أمس كامل ' + f2(yAll) : '') + '</div>'; }
    if (hasY && !one) { var cT = 0, pT = 0; bars.forEach(function (x) { cT += x.s + x.d; pT += x.y || 0; }); var PRx = svPrev(R), pc2 = pT > 0 ? Math.round((cT - pT) / pT * 1000) / 10 : null; yTot = '<div class="small" style="margin:0 0 4px"><b>' + svDm(R.f) + '–' + svDm(R.t) + ': ' + f2(cT) + '</b> · السابقة (' + svDm(PRx.f) + '–' + svDm(PRx.t) + ') ' + f2(pT) + (pc2 !== null ? ' <b style="color:' + (pc2 < 0 ? '#c0392b' : '#2e7d32') + '">' + (pc2 < 0 ? '▼ ' : '▲ ') + Math.abs(pc2) + '%</b>' : '') + '</div>'; }
    yTot = "";
    var t = SV.tap >= 0 && bars[SV.tap] ? bars[SV.tap] : null;
    var cap = t ? '<b>' + t.l + '</b> · ' + f2(t.s + t.d) + (t.y !== undefined ? (one ? ' · أمس ' : ' · السابقة ') + f2(t.y) : '') + (A === "all" ? ' <span class="muted">(المبيعات ' + f2(t.s) + ' · التوصيل ' + f2(t.d) + ')</span>' : '') : (A === "all" ? '<i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#3C3489;vertical-align:middle"></i> المبيعات &nbsp; <i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#c9a227;vertical-align:middle"></i> التوصيل' : '') + (hasY && !t ? ' &nbsp; <i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#9a998f;opacity:.6;vertical-align:middle"></i> ' + (one ? 'أمس' : 'الفترة السابقة') : '');
    var h = yTot + '<div class="small" style="margin:0 0 4px;min-height:1.4em">' + cap + '</div><div class="scroll-x" style="overflow:hidden"><svg viewBox="-14 0 ' + (wd + 28) + ' ' + (Hh + 24) + '" width="' + (wd + 28) + '" height="' + (Hh + 24) + '" direction="ltr" style="display:block">' + g + '</svg></div>';
    if (el.__h !== h) { el.innerHTML = h; el.__h = h; var sx = el.querySelector(".scroll-x"); if (sx && SV.sk !== SV.key) { SV.sk = SV.key; sx.scrollLeft = -1e6; } }
  }
  document.addEventListener("click", function (e) {
    var xb = e.target.closest && e.target.closest("[data-svx]"); if (xb) { SV.xo = !SV.xo; SV.po = ""; if (SV.xo) svXLoad(); else svDraw(); return; }
    var pm = e.target.closest && e.target.closest("[data-svpm]"); if (pm) { var mk = pm.getAttribute("data-svpm"); SV.po = SV.po === mk ? "" : mk; SV.xo = false; if (SV.po) svPLoad(); else svDraw(); return; }
    var xi = e.target.closest && e.target.closest("[data-svxi]"); if (xi) { var xid = xi.getAttribute("data-svxi"); SV.xi = SV.xi === xid ? null : xid; svDraw(); return; }
    var b = e.target.closest && e.target.closest("[data-svbr]"); if (b) { var k = b.getAttribute("data-svbr"); svSetAcc(svAcc() === k ? "all" : k); SV.tap = -1; setTimeout(svDraw, 50); return; }
    var g = e.target.closest && e.target.closest("[data-svbar]"); if (g) { var i = +g.getAttribute("data-svbar"); SV.tap = SV.tap === i ? -1 : i; svChart(); }
  }, true);
  /* owner 27 Nov: a period is compared with the one before it — week with last week, month with last month (to the same day), year with last year */
  function svPrev(R) { var f = new Date(R.f + "T12:00:00"), t = new Date(R.t + "T12:00:00"), L = Math.round((t - f) / 864e5) + 1, pf, pt, md = "d";
    if (R.f.slice(5) === "01-01" && L > 31) { md = "y"; pf = (+R.f.slice(0, 4) - 1) + R.f.slice(4); pt = (+R.t.slice(0, 4) - 1) + R.t.slice(4); }
    else if (R.f.slice(8) === "01" && L <= 31) { md = "m"; var y = +R.f.slice(0, 4), m = +R.f.slice(5, 7) - 1; if (m < 1) { m = 12; y--; } var mm = String(m).padStart(2, "0"), last = new Date(Date.UTC(y, m, 0)).getUTCDate(); pf = y + "-" + mm + "-01"; pt = y + "-" + mm + "-" + String(Math.min(+R.t.slice(8), last)).padStart(2, "0"); }
    else { pf = ymd(new Date(f.getTime() - L * 864e5)); pt = ymd(new Date(t.getTime() - L * 864e5)); }
    { var dpt = new Date(pt + "T12:00:00"); if (isNaN(dpt) || dpt.toISOString().slice(0, 10) !== pt) pt = pt.slice(0, 8) + "28"; }
    return { f: pf, t: pt, L: L, md: md }; }
  function svPrevDay(iso, P) { if (P.md === "y") { var r = (+iso.slice(0, 4) - 1) + iso.slice(4); var dy = new Date(r + "T12:00:00"); return !isNaN(dy) && dy.toISOString().slice(0, 10) === r ? r : null; } if (P.md === "m") { var y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1; if (m < 1) { m = 12; y--; } var r2 = y + "-" + String(m).padStart(2, "0") + iso.slice(7); var dy2 = new Date(r2 + "T12:00:00"); return !isNaN(dy2) && dy2.toISOString().slice(0, 10) === r2 ? r2 : null; } return ymd(new Date(new Date(iso + "T12:00:00").getTime() - P.L * 864e5)); }
  function svLoad() {
    var R = svRange(), k = R.f + "|" + R.t; if (SV.busy) return; if (k === SV.key && Date.now() - SV.at < 15000) return;
    if (k !== SV.key) { SV.data = null; SV.tap = -1; } SV.key = k; SV.busy = true; SV.at = Date.now(); svDraw();
    var P = [fetch("/api/pos/range?f=" + R.f + "&t=" + R.t, { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); })];
    if (R.f === R.t) { P.push(fetch("/api/pos/day?full=1&d=" + R.f, { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); })); P.push(fetch("/api/pos/day?full=1&d=" + ymd(new Date(new Date(R.f + "T12:00:00").getTime() - 864e5)), { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); })); }
    else { var PR0 = svPrev(R); P.push(null, null, fetch("/api/pos/range?f=" + PR0.f + "&t=" + PR0.t, { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); })); }
    Promise.all(P).then(function (A) { if (SV.key !== k) return; if (A[0] && A[0].ok) { SV.data = A[0]; SV.got = Date.now(); } if (A[1] && A[1].ok) { SV.hr = A[1].inv || []; SV.hk = R.f; } if (A[2] && A[2].ok) { SV.hy = A[2].inv || []; SV.hyk = R.f; } if (A[3] && A[3].ok) { SV.pv = A[3]; SV.pvk = k; } svDraw(); if (SV.xo) svXLoad(); }).catch(function () { }).then(function () { SV.busy = false; });
  }
  function svTick() {
    var c = document.getElementById("sgCard"); if (!c || c.offsetParent === null || !((typeof S !== "undefined" && S.owner) || document.documentElement.classList.contains("ownV"))) return;
    var pb = document.getElementById("posBr"); if (!pb) { pb = document.createElement("div"); pb.id = "posBr"; pb.style.margin = "8px 0"; } /* owner 26 Nov («أمس وتصفح المبيعات، السطرين هذه حطهم فوق»): the numbers sit under the period and browse rows */
    var sb = document.getElementById("sbOpen"), row = sb; while (row && row.parentElement !== c) row = row.parentElement; if (row) { if (row.nextElementSibling !== pb) row.parentNode.insertBefore(pb, row.nextSibling); } else if (pb.parentNode !== c) c.insertBefore(pb, c.children[1] || null);
    ["sgSum", "dayCap", "dayChart", "sgAtL", "sgNow", "sgUser"].forEach(function (id) { var x = document.getElementById(id); if (x && x.style.display !== "none") x.style.display = "none"; });
    [].forEach.call(c.querySelectorAll("option,#sgAcc button"), function (o) { var t = o.textContent; if (/المحل/.test(t) && !/فرع/.test(t)) o.textContent = "فرع المبيعات"; else if (/^\W*التوصيل$/.test(t.trim())) o.textContent = "فرع التوصيل"; if (o.value === "pos") o.remove(); });
    svLoad();
  }

  /* price-link stats: counted by the server itself (visits on /p/ + orders that reach the POS) */
  var PLX = { key: "", at: 0, busy: false, data: null };
  function plxDays(n) { var a = [], t = new Date(Date.now() + 3 * 3600e3); for (var i = n - 1; i >= 0; i--) a.push(ymd(new Date(t.getTime() - i * 864e5))); return a; }
  function dm(k) { return k.split("-").slice(1).reverse().map(function (x) { return +x; }).join("/"); }
  function plxBox() {
    var c = document.getElementById("plCard"); if (!c) return null; var b = document.getElementById("plNew");
    if (!b) { b = document.createElement("div"); b.id = "plNew"; var cu = document.getElementById("plCust"); if (cu) cu.parentNode.insertBefore(b, cu.nextSibling); else c.appendChild(b); }
    [].forEach.call(c.children, function (x) { if (x.tagName !== "H2" && x.id !== "plPer" && x.id !== "plCust" && x.id !== "plNew" && x.style.display !== "none") x.style.display = "none"; });
    return b;
  }
  /* owner 27 Nov: link-orders the cashiers never invoiced (older than 12 hours) — red counter on «طلبات الرابط», and here each one with the invoice that fits it */
  var PLU = { n: 0, at: 0, busy: false, list: [], ok2: "" };
  window.plUnCnt = function () { return PLU.n; };
  function pluLoad(force) {
    if (PLU.busy || !document.body.classList.contains("sxOwn") || (!force && Date.now() - PLU.at < 60000)) return; PLU.busy = true;
    fetch("/api/pos/orders/stale", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { PLU.list = j.orders || []; PLU.n = PLU.list.length; PLU.at = Date.now(); try { plxDraw(); } catch (e) { } } }).catch(function () { }).then(function () { PLU.busy = false; });
  }
  function pluHtml() {
    if (!PLU.list.length) return "";
    var tm = function (t) { var x = +String(t).slice(0, 2); return (x % 12 || 12) + ":" + String(t).slice(3, 5) + (x < 12 ? " ص" : " م"); };
    var bs = "display:block;width:100%;padding:10px;border-radius:12px;font-weight:700;font-size:14px;margin-top:6px;cursor:pointer;";
    return '<div style="border:2px solid #dc2626;border-radius:14px;padding:10px;margin:0 0 12px"><h3 style="margin:0 0 4px;font-size:15px;color:#b91c1c">طلبات لم تُفوتر <span style="background:#dc2626;color:#fff;border-radius:999px;padding:0 8px">' + PLU.n + '</span></h3><p class="small muted" style="margin:0 0 6px">مضى عليها أكثر من 12 ساعة، فاختفت من شاشة الكاشير.</p>'
      + PLU.list.map(function (o) {
        var c = o.cand, k = PLU.ok2 === o.id;
        return '<div style="border-top:1px solid var(--line,#e5e7eb);padding:8px 0;font-size:13px"><b>طلب ' + esc(o.ono) + ' · ' + dm(o.day) + ' ' + tm(o.t) + ' · ' + f2(o.sub) + '</b><br><span class="small muted">' + (o.items || []).length + ' صنف · ' + (o.st === "taken" ? "فتحه " + esc(o.u) + " وما فوتره" : "ما فتحه أحد") + (o.misInv ? " · فُتح وحُفظت بدله فاتورة " + fmtNo(o.misInv) + " لا تشبهه" : "") + '</span>'
          + '<div class="small" style="margin-top:4px">' + (o.items || []).slice(0, 8).map(function (x) { return esc(x[0]) + " × " + x[1]; }).join("، ") + ((o.items || []).length > 8 ? "…" : "") + '</div>'
          + (c ? '<button type="button" data-plu="link" data-id="' + esc(o.id) + '" data-day="' + esc(c.day) + '" data-cid="' + esc(c.cid) + '" style="' + bs + 'background:#0f5c43;color:#fff;border:0">اربطه بفاتورة ' + fmtNo(c.no) + ' · ' + f2(c.total) + ' · ' + tm(c.t) + ' · ' + esc(c.u) + '</button>' : '<div class="small" style="color:#b91c1c;margin-top:4px">ما لقيت فاتورة تشبهه</div>')
          + '<button type="button" data-plu="close" data-id="' + esc(o.id) + '" style="' + bs + 'background:#fff;color:#b91c1c;border:2px solid #dc2626">' + (k ? "اضغط مرة ثانية للتأكيد" : "أقفله بلا فاتورة") + '</button></div>';
      }).join("") + '</div>';
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-plu]"); if (!b) return;
    var id = b.dataset.id, act = b.dataset.plu;
    if (act === "close" && PLU.ok2 !== id) { PLU.ok2 = id; plxDraw(); setTimeout(function () { if (PLU.ok2 === id) { PLU.ok2 = ""; plxDraw(); } }, 4000); return; }
    PLU.ok2 = ""; b.disabled = true; b.textContent = "⏳";
    fetch("/api/pos/orders/fix", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: id, act: act, day: b.dataset.day, cid: b.dataset.cid }) }).then(function (r) { return r.json(); }).catch(function () { }).then(function () { pluLoad(true); });
  });
  function plxDraw() {
    var b = plxBox(), j = PLX.data; if (!b || !j) return; var R = PLX.r, T = { v: 0, vo: 0, o: 0, dl: 0, pk: 0, s: 0, sn: 0 }, old = false;
    Object.keys(j.days).forEach(function (k) { if (k < R[0] || k > R[1]) return; var d = j.days[k]; T.v += d.v; T.vo += d.vo; T.o += d.o; T.dl += d.dl; T.pk += d.pk; T.s += d.s; if (d.old) old = true; else T.sn += d.o; });
    var no = Math.max(0, T.v - T.vo), pc = T.v ? Math.round(T.vo / T.v * 1000) / 10 : 0;
    var K = function (big, lbl, sub, col) { return '<div style="background:#f4f3ee;border-radius:10px;padding:8px 10px"><div style="font-size:12px;color:#666">' + lbl + '</div><b style="display:block;font-size:20px;line-height:1.4' + (col ? ';color:' + col : '') + '">' + big + '</b>' + (sub ? '<div style="font-size:11px;color:#666">' + sub + '</div>' : '') + '</div>'; };
    var h = pluHtml() + '<div class="grid2">' + K(T.v, "دخلوا الرابط", "كل جوال يُحسب مرة باليوم")
      + K(T.o, "طلبوا", "توصيل " + T.dl + " · استلام " + T.pk, "#0f5c43")
      + K(no, "دخلوا وما طلبوا", T.v ? "من كل 100 زائر طلب " + pc : "", "#b91c1c")
      + K(f2(T.s) + " ر", "مجموع الطلبات", T.sn ? "متوسط الطلب " + f2(T.s / T.sn) + " ر" : "") + '</div>';
    if (old) h += '<p class="small" style="margin:6px 0 0;color:#666">الزوار ومبالغ الطلبات تُحسب من 24/11؛ قبلها عدد الطلبات فقط.</p>';
    var AR = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"], D7 = plxDays(7).reverse();
    h += '<h3 style="margin:12px 0 4px;font-size:15px">آخر 7 أيام</h3><table style="width:100%;border-collapse:collapse;font-size:13px"><tr style="color:#666"><td>اليوم</td><td style="text-align:center">دخلوا</td><td style="text-align:center">طلبوا</td><td style="text-align:center">ما طلبوا</td></tr>'
      + D7.map(function (k) { var d = j.days[k] || { v: 0, vo: 0, o: 0 }, z = new Date(k + "T12:00:00"); return '<tr style="border-top:1px solid var(--line,#e5e7eb)"><td style="padding:5px 0">' + AR[z.getDay()] + ' ' + dm(k) + '</td><td style="text-align:center">' + (d.old ? "—" : d.v) + '</td><td style="text-align:center;color:#0f5c43;font-weight:700">' + d.o + '</td><td style="text-align:center;color:#b91c1c">' + (d.old ? "—" : Math.max(0, d.v - d.vo)) + '</td></tr>'; }).join("") + '</table>';
    var ST = function (o) { return o.st === "done" ? '<span style="color:#15803d">انتهى' + (o.u ? " · " + esc(o.u) : "") + '</span>' : o.st === "taken" ? '<span style="color:#1d4ed8">عند الكاشير ' + esc(o.u) + '</span>' : o.st === "closed" ? '<span style="color:#666">أُقفل بلا فاتورة</span>' : '<span style="color:#c2410c">جديد</span>'; };
    var tm = function (t) { var x = +String(t).slice(0, 2); return (x % 12 || 12) + ":" + String(t).slice(3, 5) + (x < 12 ? " ص" : " م"); };
    h += '<h3 style="margin:12px 0 4px;font-size:15px">طلبات اليوم <span class="small muted">(' + j.list.length + ')</span></h3>'
      + (j.list.length ? j.list.map(function (o) { return '<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--line,#e5e7eb);font-size:13px"><span>طلب ' + esc(o.ono) + ' · ' + tm(o.t) + ' · ' + (o.dist === "pickup" ? "استلام" : "توصيل") + ' · ' + o.n + ' صنف<br>' + ST(o) + '</span><b style="white-space:nowrap">' + f2((+o.sub || 0) + (+o.fee || 0)) + '</b></div>'; }).join("") : '<p class="small muted" style="margin:4px 0">ما وصل طلب من الرابط اليوم.</p>');
    h += '<p class="small muted" style="margin:8px 0 0">لحظي · يتحدث كل 20 ثانية</p>';
    if (b.__h !== h) { b.innerHTML = h; b.__h = h; }
  }
  function plxTick() {
    var c = document.getElementById("plCard"); if (!c || c.hidden || !c.offsetParent) return; plxBox();
    var r; try { r = plRange(); } catch (e) { r = null; } if (!r || !r[0]) { var t = ymd(new Date(Date.now() + 3 * 3600e3)); r = [t, t]; }
    var d7 = plxDays(7)[0], tod = plxDays(1)[0], f = r[0] < d7 ? r[0] : d7, t2 = r[1] > tod ? r[1] : tod, k = f + "|" + t2;
    PLX.r = r; if (PLX.data && PLX.key === k) plxDraw();
    if (PLX.busy || (PLX.key === k && Date.now() - PLX.at < 20000)) return; PLX.busy = true;
    fetch("/api/pos/plstats?f=" + f + "&t=" + t2, { credentials: "same-origin", cache: "no-store" }).then(function (x) { return x.json(); }).then(function (j) { if (j && j.ok) { PLX.data = j; PLX.key = k; PLX.at = Date.now(); plxDraw(); } }).catch(function () { }).then(function () { PLX.busy = false; });
  }

  /* stocktake card (الجرد) in the reports, owner only */
  var JDX = { show: false, at: 0, busy: false, data: null, tab: "c", ok2: 0 };
  function jcView() { var v = document.getElementById("jcView"); if (!v) { var H = document.getElementById("tab-home"); if (!H) return null; v = document.createElement("div"); v.id = "jcView"; H.parentNode.insertBefore(v, H); }
    /* owner 3 Dec («الجرد ليش تحط الشاشة كاملة»): عند المالك تبقى مربعات الأقسام فوق والجرد تحتها مثل باقي الأيقونات */
    try { if (document.body.classList.contains("sxOwn")) { var sv = document.getElementById("sxV"); if (sv && sv.parentNode) { var anc = document.getElementById("sxX"); if (!(anc && anc.parentNode === sv.parentNode)) anc = sv; if (v.previousElementSibling !== anc || v.parentNode !== anc.parentNode) anc.after(v); } } } catch (e) { }
    return v; }
  /* owner 29 Dec («أبي أحاسب العمال ليش نقص من الرف»): the counter never sees the system number; a count that differs is asked for twice, then a reason; the owner decides in «فروقات الجرد» */
  var JDW = ["انكسر أو تلف", "انسحب إكسبير", "دخل بضاعة ما تسجلت", "الجرد الأول غلط", "ما أدري"], JDD = { d: null, at: 0, busy: false, chg: "", all: false, n: 0, nAt: 0 };
  function jdOwn() { return typeof S !== "undefined" && !!S.owner; }
  window.jdWhyHTML = function (id, name) { return '<div data-jdwid="' + esc(id) + '" style="margin-top:10px;padding:12px;border:2px solid #b45309!important;border-radius:14px;background:#fff"><b style="font-size:17px">ليش فيه فرق؟</b>' + (name ? '<div class="small muted" style="margin-top:2px">' + esc(name) + "</div>" : "") + "<div>" + JDW.map(function (w) { return '<button type="button" class="btn sm ghost" data-jdw="' + esc(w) + '" style="margin:6px 0 0 6px;padding:10px 12px">' + w + "</button>"; }).join("") + '</div><div class="small" data-jdwe style="color:#b91c1c;margin-top:4px"></div></div>'; };
  window.JD_AGAIN = "العدد ما يطابق النظام. عدّه مرة ثانية في كل الرفوف والمستودع، ثم اكتبه هنا واضغط حفظ وينحفظ";
  /* owner 29 Dec: much less than what came lately: asked once whether the store room was counted */
  window.jdWhHTML = function (j) { var d = new Date(+j.at + 3 * 36e5); return '<div style="margin:0 0 10px;padding:12px;border:2px solid #b45309!important;border-radius:14px;background:#fff"><b style="font-size:16px">وصل منه ' + esc(j.q) + " يوم " + d.getUTCDate() + "/" + (d.getUTCMonth() + 1) + '، عدّيت المستودع؟</b><div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="btn sm" data-jdwh="1" style="flex:1;padding:11px 4px">نعم، هذا الكل</button><button type="button" class="btn sm ghost" data-jdwh="0" style="flex:1;padding:11px 4px">لا، بعدّه</button></div></div>'; };
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-jdw]"); if (!b) return; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    var w = b.closest("[data-jdwid]"), id = w.getAttribute("data-jdwid"), X = (typeof S !== "undefined" && S.xId) || {}, B = w.querySelectorAll("button"), er = w.querySelector("[data-jdwe]"); B.forEach(function (x) { x.disabled = true; }); b.classList.remove("ghost");
    fetch(jcQ("/api/jard/why"), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: id, why: b.getAttribute("data-jdw"), emp: X.emp }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; w.remove(); JDD.nAt = 0; window.dispatchEvent(new CustomEvent("jdwhy", { detail: id })); }).catch(function () { B.forEach(function (x) { x.disabled = false; }); b.classList.add("ghost"); er.textContent = "ما انحفظ، جرّب مرة ثانية"; });
  }, true);
  function jddDay(t) { var d = new Date(+t + 108e5); return d.getUTCDate() + "/" + (d.getUTCMonth() + 1); }
  function jddTm(t) { var d = new Date(+t + 108e5), h = d.getUTCHours(); return jddDay(t) + " الساعة " + (h % 12 || 12) + ":" + String(d.getUTCMinutes()).padStart(2, "0") + (h < 12 ? " ص" : " م"); }
  function jddN(v) { return Math.round(v * 1000) / 1000; }
  function jddCell(l, v, c) { return '<div style="flex:1 1 0;min-width:0;text-align:center;background:#f6f5f1;border-radius:10px;padding:6px 2px"><div class="small muted">' + l + '</div><div style="font-weight:800;font-size:16px;color:' + (c || "#222") + '">' + v + "</div></div>"; }
  function jddBase(b) { if (!b || !b.at) return ""; var inv = b.src === "auto" || b.src === "x"; return (inv ? "المسجّل بعد آخر فاتورة " : "جرد ") + b.q + " يوم " + jddDay(b.at) + (!inv && b.by ? " (" + esc(b.by) + ")" : "") + (b.arr ? "، دخل " + b.arr : "") + (b.adj ? "، " + (b.adj < 0 ? "انسحب " + -b.adj : "رجع " + b.adj) : "") + "، بيع " + b.sold; }
  function jddRow(x) {
    var neg = x.d < 0, L = function (a, b) { return b ? '<div><span class="muted">' + a + "</span> " + b + "</div>" : ""; }, bt = function (a, t, st) { return '<button type="button" class="btn sm' + (a === "ok" ? "" : " ghost") + '" data-jddo="' + a + '" data-id="' + esc(x.id) + '" style="flex:1;padding:10px 4px' + (st || "") + '">' + t + "</button>"; };
    return '<div data-jddr="' + esc(x.id) + '" style="margin-top:12px;padding:12px;border:2px solid #cfc8b4!important;border-radius:14px;background:#fff"><b style="font-size:17px">' + esc(x.name) + '</b><div style="display:flex;gap:6px;margin-top:8px">' + jddCell("المفروض", x.sys < 0 ? "0" : jddN(x.sys)) + jddCell("لقى", jddN(x.got)) + jddCell(neg ? "ناقص" : "زايد", jddN(Math.abs(x.d)), neg ? "#b71c1c" : "#1565c0") + jddCell("القيمة", x.p ? Math.round(x.val * 100) / 100 + " ر" : "—") + '</div><div class="small" style="margin-top:8px;line-height:1.9">'
      + L("الحساب:", jddBase(x.base)) + (x.sys < 0 ? L("تنبيه:", "انباع أكثر من المسجّل بـ" + jddN(-x.sys)) : "") + L("عدّه:", "<b>" + esc(x.by) + "</b> " + jddTm(x.at)) + (x.first != null ? L("أول عدّ:", x.first) : "") + (x.hist || []).map(function (h) { return L("قبلها:", "لقى " + h.got + " — " + esc(h.by) + " " + jddTm(h.at) + (h.why ? " (" + esc(h.why) + ")" : "")); }).join("")
      + L("السبب:", x.inc ? '<b style="color:#b71c1c">ما كمّل العدّ</b>' : x.why ? "<b>" + esc(x.why) + "</b>" : '<b style="color:#b71c1c">ما كتب السبب</b>') + L("ورديات بين العدّتين:", (x.duty || []).map(function (d) { return esc(d[0]) + " " + d[1]; }).join("، ")) + "</div>"
      + (JDD.chg === x.id ? '<div class="small" style="margin-top:8px;font-weight:700">على مين؟</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">' + JDD.d.emps.map(function (n) { return '<button type="button" class="btn sm ghost" data-jddo="charge" data-emp="' + esc(n) + '" data-id="' + esc(x.id) + '" style="padding:10px 12px">' + esc(n) + "</button>"; }).join("") + '<button type="button" class="btn sm ghost" data-jddo="x" data-id="' + esc(x.id) + '" style="padding:10px 12px">رجوع</button></div>'
        : '<div style="display:flex;gap:6px;margin-top:8px">' + bt("ok", "أقبل السبب") + (neg && !x.inc ? bt("pick", "أحاسب عليه", ";color:#b71c1c") : "") + bt("re", "يعاد العدّ") + "</div>") + "</div>";
  }
  function jddDraw() {
    var v = jcView(); if (!v || !jdOwn()) return; var c = document.getElementById("jddCard"); if (!c) { c = document.createElement("div"); c.className = "card"; c.id = "jddCard"; }
    if (v.firstChild !== c) v.insertBefore(c, v.firstChild); c.hidden = !JDX.show; var j = JDD.d; if (!j) { c.innerHTML = '<h2 style="margin:0">فروقات الجرد</h2><p class="small muted">يحمّل…</p>'; c.__h = ""; return; }
    var small = function (x, t, b) { return '<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line,#e5e7eb)"><span style="flex:1;min-width:0"><b>' + esc(x.name) + '</b><br><span class="small muted">' + t + "</span></span>" + (b || "") + "</div>"; };
    var res = function (x) { var q = (x.d < 0 ? "ناقص " : "زايد ") + jddN(Math.abs(x.d)); return x.st === "charge" ? q + " — على " + esc(x.emp) + " " + x.val + " ر" : x.st === "match" ? "طابق بعد إعادة العدّ — " + esc(x.by) : x.st === "own" ? q + " — عدّيته أنت " + x.own : q + " — قبلت السبب" + (x.why ? ": " + esc(x.why) : ""); };
    var h = '<h2 style="margin:0">فروقات الجرد</h2><div style="display:flex;gap:6px;margin-top:8px">' + jddCell("تنتظرك", j.open.length, j.open.length ? "#b71c1c" : "") + jddCell("ناقص الشهر", j.less + " حبة", j.less ? "#b71c1c" : "") + jddCell("زايد الشهر", j.more + " حبة") + "</div>"
      + j.chg.map(function (z) { return '<div class="small" style="margin-top:6px;font-weight:700;color:#b71c1c">على ' + esc(z[0]) + " هذا الشهر: " + z[1] + " صنف · " + z[2] + " ر</div>"; }).join("")
      + (j.open.length ? j.open.slice(0, JDD.cap || 20).map(jddRow).join("") + (j.open.length > (JDD.cap || 20) ? '<button type="button" class="btn ghost" data-jddo="more" style="display:block;width:100%;margin-top:10px;padding:12px">المزيد (' + (j.open.length - (JDD.cap || 20)) + ")</button>" : "") : '<p class="small muted" style="margin:10px 0 0">ما فيه فروقات تنتظرك.</p>')
      + (j.re.length ? '<h3 style="margin:14px 0 2px;font-size:15px">ينتظر العامل يعيد عدّه (' + j.re.length + ")</h3>" + j.re.map(function (x) { return small(x, "لقى " + jddN(x.got) + " — " + esc(x.by) + " " + jddTm(x.at)); }).join("") : "")
      + (j.done.length ? '<button type="button" class="btn ghost" data-jddo="all" style="display:block;width:100%;margin-top:12px;padding:12px">' + (JDD.all ? "إخفاء المنتهي" : "المنتهي (" + j.done.length + ")") + "</button>" + (JDD.all ? j.done.map(function (x) { return small(x, res(x) + " · " + jddDay(x.endAt || x.at), x.st === "ok" || x.st === "charge" ? '<button type="button" class="btn sm ghost" data-jddo="open" data-id="' + esc(x.id) + '">تراجع</button>' : ""); }).join("") : "") : "");
    if (c.__h !== h) { c.innerHTML = h; c.__h = h; }
  }
  /* owner 29 Dec: links that need his approval, and goods that came on an invoice but have no barcode, so they never entered the stock */
  var BCL = { d: null, at: 0, open: false, busy: false };
  function bclDraw() {
    var v = jcView(), a = document.getElementById("jddCard"); if (!v || !a || !jdOwn()) return; var c = document.getElementById("bclCard"); if (!c) { c = document.createElement("div"); c.className = "card"; c.id = "bclCard"; }
    if (a.nextSibling !== c) v.insertBefore(c, a.nextSibling); c.hidden = !JDX.show; var j = BCL.d; if (!j) { c.innerHTML = '<h2 style="margin:0">بضاعة ما دخلت المخزون</h2><p class="small muted">يحمّل…</p>'; c.__h = ""; return; }
    var g = {}, O = []; j.left.forEach(function (x) { if (!g[x.inv]) { g[x.inv] = []; O.push(x.inv); } g[x.inv].push(x); });
    var side = function (t, z) { return '<div style="flex:1 1 0;min-width:0;padding:8px;border:1px solid #e5e2d8;border-radius:12px"><div class="small muted">' + t + "</div>" + (window.shPhoto && z.ph ? window.shPhoto(z.ph, "110px") : "") + (z.n ? '<b style="display:block;margin-top:4px">' + esc(z.n) + "</b>" : "") + '<div class="small" dir="ltr" style="text-align:right">' + esc(z.c) + "</div>" + (z.p ? '<div class="small">سعره ' + z.p + " ر</div>" : "") + (z.left != null ? '<div class="small">الباقي ' + z.left + "</div>" : "") + "</div>"; };
    var h = (j.al || []).map(function (x) { return '<div style="margin-bottom:12px;padding:12px;border:2px solid #b45309!important;border-radius:14px;background:#fff"><b style="font-size:17px">تغيير باركود يحتاج موافقتك</b><div class="small" style="margin-top:4px">' + esc(x.by) + " " + jddTm(x.at) + (x.nw ? " مسح العبوة وطلع باركودها جديد، ويقول هي نفس الصنف." : " مسح العبوة وطلع باركودها مسجّل لصنف ثاني، ويقول هي نفس الصنف.") + '</div><div style="display:flex;gap:6px;margin-top:8px">' + side("الصنف", x.a) + side(x.nw ? "باركود العبوة" : "العبوة مسجّلة باسم", x.b) + '</div><div class="small" style="margin-top:8px;line-height:1.8">إذا وافقت يصيرون صنف واحد بمخزون واحد' + (x.nw ? "، والباركود الجديد يبيع بسعر " + x.a.p + " ر." : (x.a.left != null && x.b.left != null ? "، والباقي " + Math.round((x.a.left + x.b.left) * 1000) / 1000 : "") + ". الأسعار ما تتغيّر" + (x.a.p !== x.b.p ? '، <b style="color:#b71c1c">وسعرهم مختلف الحين</b>' : "") + ".") + '</div><div style="display:flex;gap:6px;margin-top:8px"><button type="button" class="btn sm" data-bcl="yes" data-id="' + esc(x.id) + '" style="flex:1;padding:10px 4px">نفس الصنف، وافق</button><button type="button" class="btn sm ghost" data-bcl="no" data-id="' + esc(x.id) + '" style="flex:1;padding:10px 4px;color:#b71c1c">لا، غلط</button></div></div>'; }).join("") + j.ask.map(function (x) { return '<div style="margin-bottom:12px;padding:12px;border:2px solid #b45309!important;border-radius:14px;background:#fff"><b style="font-size:17px">ربط يحتاج موافقتك</b><div class="small" style="line-height:1.9;margin-top:4px"><div><span class="muted">في الفاتورة:</span> <b>' + esc(x.ln) + "</b>" + (x.lc ? " — تكلفته " + Math.round(x.lc * 100) / 100 + " ر" : "") + '</div><div><span class="muted">الباركود مسجّل باسم:</span> <b>' + esc(x.pn) + "</b> — تكلفته " + Math.round(x.pc * 100) / 100 + " ر وسعره " + x.pp + ' ر</div><div dir="ltr" style="text-align:right">' + esc(x.code) + "</div><div>" + esc(x.by) + " " + jddTm(x.at) + (x.s ? " — " + esc(x.s) : "") + '</div></div><div style="display:flex;gap:6px;margin-top:8px"><button type="button" class="btn sm" data-bcl="yes" data-id="' + esc(x.id) + '" style="flex:1;padding:10px 4px">نفس الصنف، اربطه</button><button type="button" class="btn sm ghost" data-bcl="no" data-id="' + esc(x.id) + '" style="flex:1;padding:10px 4px;color:#b71c1c">لا، غلط</button></div></div>'; }).join("")
      + '<h2 style="margin:0">بضاعة ما دخلت المخزون</h2><p class="small muted" style="margin:4px 0 0">' + (j.left.length ? "وصلت بفواتير وما انمسح باركودها: " + j.left.length + " صنف في " + O.length + " فاتورة." : "كل البضاعة مربوطة.") + "</p>"
      + (j.left.length ? '<button type="button" class="btn ghost" data-bcl="t" style="display:block;width:100%;margin-top:10px;padding:12px">' + (BCL.open ? "إخفاء" : "عرض القائمة") + "</button>" : "")
      + (BCL.open ? O.map(function (id) { var L = g[id], f = L[0]; return '<div style="margin-top:12px;padding:12px;border:2px solid #cfc8b4!important;border-radius:14px;background:#fff"><div style="display:flex;gap:8px;align-items:center"><div style="flex:1;min-width:0"><b>' + esc(f.s || "فاتورة") + '</b><div class="small muted">' + jddDay(f.at) + " — " + esc(f.by) + '</div></div><button type="button" class="btn sm" data-bcl="open" data-id="' + esc(id) + '">افتح الفاتورة</button></div>' + L.map(function (x) { return '<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-top:1px solid var(--line,#e5e7eb);margin-top:6px"><span style="flex:1;min-width:0">' + esc(x.n) + '</span><b>' + x.q + '</b><button type="button" class="btn sm ghost" data-bcl="x" data-id="' + esc(id) + '" data-i="' + x.i + '">ما نبيعه</button></div>'; }).join("") + "</div>"; }).join("") : "");
    if (c.__h !== h) { c.innerHTML = h; c.__h = h; }
  }
  function bclLoad() { if (BCL.busy || !jdOwn()) return; BCL.busy = true; BCL.at = Date.now(); fetch("/api/bcl", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { BCL.d = j; bclDraw(); } }).catch(function () { }).then(function () { BCL.busy = false; }); }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-bcl]"); if (!b) return; var a = b.getAttribute("data-bcl"), id = b.getAttribute("data-id");
    if (a === "t") { BCL.open = !BCL.open; bclDraw(); return; } if (a === "open") { if (typeof slOpen === "function") slOpen(id); return; }
    b.disabled = true; fetch(a === "x" ? "/api/bcl/no" : "/api/bcl/ans", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(a === "x" ? { inv: id, i: +b.getAttribute("data-i") } : { id: id, yes: a === "yes" ? 1 : 0 }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; if (a === "x") BCL.d.left = BCL.d.left.filter(function (x) { return !(x.inv === id && x.i === +b.getAttribute("data-i")); }); else { BCL.d.ask = BCL.d.ask.filter(function (x) { return x.id !== id; }); BCL.d.al = (BCL.d.al || []).filter(function (x) { return x.id !== id; }); } JDD.nAt = 0; bclDraw(); }).catch(function () { b.disabled = false; alert("ما انحفظ، جرّب مرة ثانية"); });
  });
  function jddLoad() { if (JDD.busy || !jdOwn()) return; JDD.busy = true; JDD.at = Date.now(); fetch("/api/jard/diffs", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { JDD.d = j; jddDraw(); bclDraw(); } }).catch(function () { }).then(function () { JDD.busy = false; }); }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-jddo]"); if (!b) return; var a = b.getAttribute("data-jddo"), id = b.getAttribute("data-id");
    if (a === "all") { JDD.all = !JDD.all; jddDraw(); return; } if (a === "more") { JDD.cap = (JDD.cap || 20) + 20; jddDraw(); return; } if (a === "pick") { JDD.chg = id; jddDraw(); return; } if (a === "x") { JDD.chg = ""; jddDraw(); return; }
    JDD.nAt = 0; var P = b.parentNode.querySelectorAll("button"); P.forEach(function (x) { x.disabled = true; });
    fetch("/api/jard/diff", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: id, act: a, emp: b.getAttribute("data-emp") || "" }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) { alert(j && j.err === "newer" ? "فيه فرق أحدث لنفس الصنف" : "ما انحفظ، جرّب مرة ثانية"); P.forEach(function (x) { x.disabled = false; }); return; } JDD.chg = ""; JDD.busy = false; jddLoad(); }).catch(function () { P.forEach(function (x) { x.disabled = false; }); alert("تعذّر الاتصال، جرّب مرة ثانية"); });
  });
  /* the red counter on «الجرد»: differences waiting (owner) / items to count again or explain (staff) */
  (function () { var st = document.createElement("style"); st.textContent = "[data-jdn]{position:relative!important;overflow:visible!important}[data-jdn]::after{content:attr(data-jdn);position:absolute;top:-6px;inset-inline-end:-4px;background:#d32f2f;color:#fff;border-radius:20px;padding:0 7px;font-size:12px;font-weight:800;line-height:1.6}"; document.head.appendChild(st);
    setInterval(function () {
      if (document.hidden || typeof S === "undefined" || !S.db) return;
      if (Date.now() - JDD.nAt > 12e4) { JDD.nAt = Date.now(); fetch(jcQ("/api/jard/todo"), { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) JDD.n = j.n; }).catch(function () { }); }
      document.querySelectorAll('[data-jdgo],[data-jcsq],[data-jcgo],[data-sx3$="|jard"],[data-sx3$="nbx-jc"]').forEach(function (x) { var v = JDD.n ? String(JDD.n) : ""; if ((x.getAttribute("data-jdn") || "") !== v) { if (v) x.setAttribute("data-jdn", v); else x.removeAttribute("data-jdn"); } });
      var c = document.getElementById("jddCard"); if (c && c.hidden !== !JDX.show) c.hidden = !JDX.show; c = document.getElementById("bclCard"); if (c && c.hidden !== !JDX.show) c.hidden = !JDX.show; if (JDX.show && jdOwn() && Date.now() - JDD.at > 6e4) jddLoad();
    }, 1000); })();
  function jdxBox() {
    var v = jcView(); if (!v) return null; var c = document.getElementById("jdxCard");
    if (!c) { c = document.createElement("div"); c.className = "card"; c.id = "jdxCard"; c.hidden = true; v.appendChild(c); }
    return c;
  }
  function jdxDraw() {
    var c = jdxBox(), j = JDX.data; if (!c || !j) return; c.hidden = !JDX.show;
    var K = function (t, v, col) { return '<div style="background:#f4f3ee;border-radius:10px;padding:8px 10px"><div style="font-size:12px;color:#666">' + t + '</div><b style="display:block;font-size:20px;line-height:1.4' + (col ? ';color:' + col : '') + '">' + v + '</b></div>'; };
    var h = '<h2>📦 متابعة الجرد</h2>';
    if (!j.cur) { c.innerHTML = h + '<p class="small muted">ما فيه جرد للحين. يبدأ الجرد أول ما يضغط الكاشير «📋 الجرد» في تبويب الكاشير ويجرد أول صنف.</p>'; return; }
    var R = j.rows || [], cnt = R.filter(function (x) { return !x.nw; }), nw = R.filter(function (x) { return x.nw; }), rn = R.filter(function (x) { return x.rn; }), us = {};
    R.forEach(function (x) { for (var u in (x.by || {})) us[u] = (us[u] || 0) + 1; });
    var open = j.cur.st === "open", dd = dm(j.cur.day || ymd(new Date(j.cur.at + 3 * 3600e3)));
    var sd = new Date(j.cur.at), sh = sd.getHours();
    var last = null; R.forEach(function (x) { if (x.at && (!last || x.at > last.at)) last = x; });
    var T12 = function (a) { var d = new Date(a), hh = d.getHours(); return (hh % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0") + (hh < 12 ? " ص" : " م"); };
    var ago = function (ms) { var m = Math.max(0, Math.floor(ms / 60000)); if (m < 1) return "أقل من دقيقة"; if (m < 60) return m + " د"; var hr = Math.floor(m / 60); return hr < 24 ? hr + " س" : Math.floor(hr / 24) + " يوم"; };
    var live = open && last && Date.now() - last.at < 5 * 60000;
    h += '<div style="display:flex;justify-content:space-between;margin:4px 0;font-size:15px"><span style="color:#1d4ed8;font-weight:700">بدأ الجرد</span><b style="color:#1d4ed8">' + sd.getDate() + "/" + (sd.getMonth() + 1) + " · " + T12(j.cur.at) + '</b></div>';
    if (open) h += '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;font-weight:700;font-size:17px;margin:2px 0;color:' + (live ? "#15803d" : "#b91c1c") + '"><span style="width:12px;height:12px;border-radius:50%;background:' + (live ? "#16a34a" : "#dc2626") + '"></span>' + (live ? "الآن يجرد" : "متوقف") + (last ? " · آخر صنف قبل " + ago(Date.now() - last.at) : "") + '</div>';
    else h += '<div style="padding:6px 0;font-weight:700;margin:2px 0;color:#555">آخر جرد معتمد</div>';
    if (last) h += '<div style="display:flex;justify-content:space-between;margin:4px 0 8px;font-size:15px"><span>آخر صنف انجرد</span><b>' + T12(last.at) + (last.u ? " · " + esc(last.u) : "") + '</b></div>';
    h += '<div class="grid2">' + K("جرد " + dd + (open ? " — شغّال" : " — معتمد"), cnt.length.toLocaleString("en-US") + " / " + (j.total || 0).toLocaleString("en-US"), "#15803d")
      + K("باقي ما انجرد", (j.missN || 0).toLocaleString("en-US"), "#b91c1c") + K("غير مسجلة", nw.length, "#c2410c")
      + '<div style="background:#f4f3ee;border-radius:10px;padding:8px 10px"><div style="font-size:12px;color:#666">العمال</div><b style="display:block;font-size:14px;line-height:1.6">' + (Object.keys(us).map(function (u, i) { return '<span style="color:' + ["#15803d", "#7c3aed", "#0369a1", "#c2410c", "#be185d"][i % 5] + '">' + esc(u) + " " + us[u] + '</span>'; }).join(" · ") || "—") + '</b></div></div>';
    var T = [["c", "انجرد"], ["m", "ما انجرد"], ["n", "غير مسجلة"], ["r", "أسماء معدّلة"]];
    h += '<div class="irq" style="margin:10px 0 6px">' + T.map(function (t) { return '<button type="button" data-jdt="' + t[0] + '" aria-pressed="' + (JDX.tab === t[0]) + '">' + t[1] + '</button>'; }).join("") + '</div>';
    var tm = function (a) { var d = new Date(a), hh = d.getHours(); return (hh % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0") + (hh < 12 ? " ص" : " م"); };
    var row = function (a, b, sub) { return '<div style="display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--line,#e5e7eb);font-size:14px"><span>' + a + (sub ? '<br><span class="small muted">' + sub + '</span>' : '') + '</span><b style="white-space:nowrap">' + b + '</b></div>'; };
    var L = JDX.tab === "c" ? cnt.map(function (x) { return row(esc(x.rn || x.name), x.q, esc(x.u || "") + " · " + tm(x.at)); })
      : JDX.tab === "m" ? (j.miss || []).slice(0, 300).map(function (x) { return row(esc(x[1]), '<span class="small muted" dir="ltr">' + esc(x[0]) + '</span>'); })
      : JDX.tab === "n" ? nw.map(function (x) { return row(esc(x.name), x.q, '<span dir="ltr">' + esc(x.code) + '</span> · ' + esc(x.u || "")); })
      : rn.map(function (x) { return row(esc(x.old) + ' ← <b>' + esc(x.rn) + '</b>', x.q, esc(x.u || "")); });
    h += '<div style="max-height:420px;overflow:auto">' + (L.length ? L.join("") : '<p class="small muted">ما فيه شيء هنا.</p>') + (JDX.tab === "m" && (j.missN || 0) > 300 ? '<p class="small muted">يظهر أول 300 من ' + j.missN + '</p>' : '') + '</div>';
    if (open) h += '<button type="button" class="btn" id="jdxOk" style="width:100%;margin-top:10px">' + (JDX.ok2 && Date.now() - JDX.ok2 < 4000 ? "اضغط مرة ثانية للتأكيد" : "أقفل الجرد") + '</button>';
    else h += '<p class="small muted" style="margin-top:8px">اعتُمد' + (j.cur.applied != null ? " · صار رصيد " + j.cur.applied + " صنف في المخزون" : "") + '. الجرد الجاي يبدأ مع أول صنف يجرده الكاشير.</p>';
    if (c.__h !== h) { c.innerHTML = h; c.__h = h; }
  }
  function jdxLoad(force) {
    if (JDX.busy || (!force && Date.now() - JDX.at < 30000)) return; JDX.busy = true;
    var t0 = Date.now(); fetch("/api/jard/rep", { credentials: "same-origin", cache: "no-store" }).then(function (x) { if (!x.ok) jdFail("rep", x.status, "", t0); return x.json(); }).then(function (j) { if (j && j.ok) { JDX.data = j; JDX.at = Date.now(); try { jdxDraw(); } catch (e) { jdFail("repdraw", 0, e && e.stack || e, t0); } } else jdFail("rep", -1, JSON.stringify(j || null).slice(0, 150), t0); }).catch(function (e) { jdFail("rep", 0, String(e && e.message || e), t0); }).then(function () { JDX.busy = false; });
  }
  function jdxTick() { var h = document.getElementById("tab-home"); if (!h || h.hidden) return; jdxBox(); if (JDX.show) jdxLoad(false); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-jdt]"); if (t) { JDX.tab = t.dataset.jdt; jdxDraw(); return; }
    if (e.target.closest && e.target.closest("#jdxOk")) {
      if (!(JDX.ok2 && Date.now() - JDX.ok2 < 4000)) { JDX.ok2 = Date.now(); jdxDraw(); setTimeout(jdxDraw, 4100); return; }
      JDX.ok2 = 0; var b = document.getElementById("jdxOk"); if (b) { b.disabled = true; b.textContent = "⏳ يعتمد…"; }
      fetch("/api/jard/close", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" }).then(function (x) { return x.json(); }).then(function () { jdxLoad(true); }).catch(function () { jdxLoad(true); });
    }
  });

  /* cashier tab: «📋 الجرد» — scan with the phone camera (or type), write the count, save */
  var JC = { on: false, c: null, set: false, mine: [], cam: null, zx: null, t: null, busy: false };
  /* 29 Nov: the new phone's page dies inside the stocktake; each step leaves a mark on the phone so the step it died at is known after the reload (diagnosis only) */
  var JM = [];
  function jm(x) { try { JM.push([x, Date.now()]); if (JM.length > 14) JM.shift(); localStorage.setItem("jcm", JSON.stringify(JM)); } catch (e) { } }
  (function () { var p = null; try { p = localStorage.getItem("jcm"); localStorage.removeItem("jcm"); } catch (e) { } if (!p) return; var n = 0, tm = setInterval(function () { n++; try { if (typeof S !== "undefined" && S.db && typeof diag === "function") { clearInterval(tm); var a = JSON.parse(p), t1 = a.length ? a[a.length - 1][1] : 0; try { if (a.length && /^det/.test(a[a.length - 1][0])) localStorage.setItem("jcNoBd", "1"); } catch (e) { } diag({ stage: "jcm", gap: Date.now() - t1, m: a.map(function (x) { return x[0] + "@" + (x[1] - t1); }).join(" ") }); } } catch (e) { clearInterval(tm); } if (n > 40) clearInterval(tm); }, 1000); })();
  addEventListener("pagehide", function () { jm("pagehide"); });
  /* which script holds the page: every frame blocked for more than 1.5 s is reported with the scripts that ran in it (diagnosis only) */
  try { var LF = 0; new PerformanceObserver(function (l) { l.getEntries().forEach(function (f) { try { if (f.duration < 1500 || LF > 25) return; LF++; var sc = (f.scripts || []).slice().sort(function (a, b) { return b.duration - a.duration; }).slice(0, 4).map(function (x) { return Math.round(x.duration) + "ms " + (x.invokerType || "") + " " + String(x.invoker || "").slice(-50) + " fn=" + (x.sourceFunctionName || "") + " @" + String(x.sourceURL || "").split("/").pop().slice(0, 30) + ":" + (x.sourceCharPosition || 0) + " lay=" + Math.round(x.forcedStyleAndLayoutDuration || 0); }); var o = { stage: "loaf", ms: Math.round(f.duration), blk: Math.round(f.blockingDuration || 0), ren: Math.round(f.renderStart ? f.startTime + f.duration - f.renderStart : 0), sty: Math.round(f.styleAndLayoutStart ? f.startTime + f.duration - f.styleAndLayoutStart : 0), jc: JC.on ? 1 : 0, cam: JC.cam ? 1 : 0, sc: sc.join(" || ") }; jm("loaf" + o.ms + (sc[0] ? "[" + sc[0].slice(0, 90) + "]" : "")); if (typeof diag === "function" && typeof S !== "undefined" && S.db) diag(o); } catch (e) { } }); }).observe({ type: "long-animation-frame", buffered: true }); } catch (e) { }
  function jcWho() { var w = ""; try { w = (typeof curCashier === "function" && curCashier()) || ""; } catch (e) { } return w || (document.body.classList.contains("sxOwn") ? "المالك" : ""); }
  function jcQ(p) { return p + (p.indexOf("?") < 0 ? "?" : "&") + "who=" + encodeURIComponent(jcWho()); }
  function jcGet(p) { var t0 = Date.now(); return fetch(jcQ(p), { credentials: "same-origin", cache: "no-store" }).then(function (r) { if (!r.ok) jdFail(p, r.status, "", t0); return r.json(); }).catch(function (e) { jdFail(p, 0, String(e && e.message || e), t0); throw e; }); }
  /* temporary (12 Dec): why الجرد stays empty on the owner's phone */ function jdFail(u, st, er, t0) { try { diag({ stage: "jdfail", u: u, st: st, er: String(er || "").slice(0, 200), ms: Date.now() - t0, on: navigator.onLine }); } catch (e) { } }
  var JCW = (function () { function w(parts) { var sr = 22050, n = 0; parts.forEach(function (p) { n += Math.round(p[1] * sr); }); var b = new DataView(new ArrayBuffer(44 + n * 2)), s = function (o, t) { for (var i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); }; s(0, "RIFF"); b.setUint32(4, 36 + n * 2, true); s(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, sr, true); b.setUint32(28, sr * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, "data"); b.setUint32(40, n * 2, true); var o = 44; parts.forEach(function (p) { var m = Math.round(p[1] * sr); for (var i = 0; i < m; i++) { var v = p[0] ? (Math.sin(2 * Math.PI * p[0] * i / sr) > 0 ? 0.6 : -0.6) : 0; b.setInt16(o, v * 32767, true); o += 2; } }); var u = new Uint8Array(b.buffer), str = ""; for (var i = 0; i < u.length; i++) str += String.fromCharCode(u[i]); return "data:audio/wav;base64," + btoa(str); } return { ok: w([[1050, .12]]), bad: w([[380, .22], [0, .08], [380, .22], [0, .08], [260, .5]]) }; })();
  /* owner 29 Nov: «امسح» in تعديل الأسعار reads the barcode live like الجرد (camera inside the page, ZXing), not the phone's photo app */
  window.liveScan = function (host, onCode) {
    if (!host) return; if (host.__ls) { host.__ls(); return; }
    host.innerHTML = '<div style="position:relative;border-radius:12px;overflow:hidden;background:#000;margin:8px 0"><video playsinline muted style="width:100%;max-height:240px;object-fit:cover;display:block"></video><div style="position:absolute;left:12%;right:12%;top:50%;height:2px;background:#ef4444"></div></div><div class="small" style="font-weight:700"></div>';
    var v = host.querySelector("video"), st = host.querySelector(".small"), cam = null, done = false, rd = null, cv = null, cx = null, t0 = Date.now();
    var stop = function () { done = true; host.__ls = null; try { if (cam) cam.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } try { v.srcObject = null; if (cv) { cv.width = 0; cv.height = 0; } } catch (e) { } cam = null; cv = null; cx = null; host.innerHTML = ""; };
    host.__ls = stop; st.textContent = "⏳ يفتح الكاميرا…";
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }).then(function (s0) {
      if (done) { s0.getTracks().forEach(function (t) { t.stop(); }); return; }
      cam = s0; v.srcObject = s0; v.play();
      try { var tr = s0.getVideoTracks()[0], cp = tr.getCapabilities ? tr.getCapabilities() : {}; if (cp.focusMode && cp.focusMode.indexOf("continuous") >= 0) tr.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(function () { }); } catch (e) { }
      loadZX().then(function () { rd = new ZXing.MultiFormatReader(); }).catch(function () { st.textContent = "تعذّر تحميل قارئ الباركود — اكتب الرقم"; });
      st.textContent = "📷 وجّه الكاميرا على الباركود — يقرأ لوحده";
      var loop = function () {
        if (done || !cam) return; if (!document.contains(v)) { stop(); return; }
        if (Date.now() - t0 > 45000) { stop(); return; }
        var W = v.videoWidth, H = v.videoHeight;
        if (W && rd) { try { var cw = Math.round(W * 0.8), ch = Math.round(H * 0.4), k = Math.min(1, 640 / cw), ow = Math.round(cw * k), oh = Math.round(ch * k); if (!cv) { cv = document.createElement("canvas"); cx = cv.getContext("2d", { willReadFrequently: true }); } cv.width = ow; cv.height = oh; cx.drawImage(v, Math.round((W - cw) / 2), Math.round((H - ch) / 2), cw, ch, 0, 0, ow, oh);
          var d = cx.getImageData(0, 0, ow, oh).data, L = new Uint8ClampedArray(ow * oh); for (var i = 0, j = 0; i < L.length; i++, j += 4) L[i] = (d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000;
          var code = ""; try { code = rd.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.RGBLuminanceSource(L, ow, oh)))).getText(); } catch (e) { }
          code = String(code || "").replace(/\s/g, ""); if (code) { stop(); try { jcBeep(true); } catch (e) { } try { onCode(code); } catch (e) { } return; } } catch (e) { } }
        setTimeout(loop, 250);
      };
      loop();
    }).catch(function () { stop(); });
    return stop;
  };
  function jcBeep(ok) { try { var a = new Audio(ok ? JCW.ok : JCW.bad); a.play().catch(function () { }); } catch (e) { } try { if (!ok && navigator.vibrate) navigator.vibrate([200, 80, 200]); } catch (e) { } }
  function jcBtnInject() {
    var M = document.getElementById("cwMenu"); if (!M) return;
    var T = document.getElementById("tab-close"); if (T && T.dataset.cw && T.dataset.cw !== "menu") return;
    var ob = M.querySelector("[data-jcgo]"); if (ob) ob.remove();
    if (false) { var sk = M.querySelectorAll('[data-cwgo="sk"]'), last = sk[sk.length - 1]; var b = document.createElement("button"); b.type = "button"; b.className = "btn ghost"; b.setAttribute("data-jcgo", "1"); b.setAttribute("style", last ? (last.getAttribute("style") || "") : "display:block;width:100%;padding:16px 12px;margin:8px 0;border-radius:14px;font-size:1.15em;font-weight:800;text-align:center"); b.textContent = "📋 الجرد"; if (last) last.parentNode.insertBefore(b, last.nextSibling); else M.appendChild(b); }
  }
  function jcBox() { var v = jcView(); if (!v) return null; var b = document.getElementById("jcBox"); if (!b) { b = document.createElement("div"); b.id = "jcBox"; b.hidden = true; v.insertBefore(b, v.firstChild); } else if (b.parentNode !== v) v.insertBefore(b, v.firstChild); return b; }
  function jcOpen() {
    var b = jcBox(); if (!b) return; jm("open"); JC.on = true; try { localStorage.setItem("jcOn", JSON.stringify({ at: Date.now(), who: jcWho() })); } catch (e) { } document.body.classList.add("jcFull"); b.hidden = false; try { window.scrollTo({ top: 0 }); } catch (e) { } if (document.body.classList.contains("sxOwn")) { JDX.show = true; var jc = jdxBox(); if (jc) jc.hidden = false; jdxLoad(true); jddDraw(); jddLoad(); bclDraw(); bclLoad(); }
    var BS = 'display:block;width:100%;padding:14px 12px;margin:8px 0;border-radius:14px;font-size:1.1em;font-weight:800;text-align:center';
    b.innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">الجرد</h2><button type="button" class="btn sm ghost" data-jcback>رجوع</button></div>'
      + '<div class="small muted" id="jcProg" style="margin:6px 0 8px"></div>'
      + '<div style="display:flex;gap:8px"><button type="button" class="btn" data-jccam style="' + BS + ';flex:2">امسح بالكاميرا</button></div>'
      + '<div id="jcCamW" hidden style="position:relative;border-radius:12px;overflow:hidden;background:#000;margin-bottom:8px"><video id="jcVid" playsinline muted style="width:100%;max-height:260px;object-fit:cover;display:block"></video><div style="position:absolute;left:12%;right:12%;top:45%;height:2px;background:#ef4444"></div></div>'
      + '<div style="display:flex;gap:6px"><input type="text" id="jcIn" placeholder="أو اكتب الباركود أو اسم الصنف" style="flex:1;min-width:0"><button type="button" class="btn sm" data-jcfind>بحث</button></div>'
      + '<div id="jcList"></div><div id="jcWarn" hidden style="margin-top:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:10px;padding:8px 10px"></div>'
      + '<div id="jcCur" hidden style="margin-top:10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:10px">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div style="flex:1;min-width:0"><b id="jcName" style="font-size:1.2em;display:block"></b><input type="text" id="jcNameIn" placeholder="اكتب اسم الصنف" hidden style="width:100%"><div class="small muted" id="jcCode" dir="ltr" style="text-align:right"></div></div>'
      + '<button type="button" data-jcren style="flex:none;background:none;border:0;padding:4px 0;color:var(--brand,#2f5d4a);font-weight:700;font-size:.9em;cursor:pointer">تعديل الاسم</button></div>'
      + '<div id="jcPh" hidden style="margin-top:8px"></div>'
      + '<div id="jcPW" hidden><div class="small" style="margin-top:8px">سعر البيع</div><input type="text" id="jcP" inputmode="decimal" style="width:100%;font-size:1.3em;font-weight:800;text-align:center"></div>'
      + '<div class="small" id="jcQL" style="margin-top:8px">العدد الموجود على الرف</div><input type="text" id="jcN" inputmode="decimal" style="width:100%;font-size:1.6em;font-weight:800;text-align:center">'
      + '<button type="button" class="btn" data-jcsave style="' + BS + '">احفظ</button></div>'
      + '<div id="jcNop"></div><h3 style="margin:14px 0 4px;font-size:15px">اللي جردته <span id="jcMineN"></span> <span class="small muted">(اضغط الصنف لتصحيح عدده)</span></h3><div id="jcMine"></div></div>';
    jcLoad();
  }
  function jcClose() { jm("close"); try { localStorage.removeItem("jcOn"); } catch (e) { } jcCamStop(); JC.on = false; JC.c = null; document.body.classList.remove("jcFull"); var b = document.getElementById("jcBox"); if (b) b.hidden = true; JDX.show = false; var jc = document.getElementById("jdxCard"); if (jc) jc.hidden = true; }
  function jcShow(code, name, isNew, set, q, needP) {
    jm("show");
    JC.c = { c: code, n: name || "", nw: !!isNew, np: !!(isNew || needP) }; JC.set = !!set; try { document.getElementById("jcPW").hidden = !JC.c.np; document.getElementById("jcP").value = ""; } catch (e) { } JC.cid = null; jcCamStop();
    var g = function (id) { return document.getElementById(id); };
    g("jcList").innerHTML = ""; g("jcCur").hidden = false; g("jcName").textContent = name || ""; g("jcName").hidden = !!isNew; g("jcNameIn").hidden = !isNew; g("jcNameIn").value = isNew ? "" : (name || ""); g("jcCode").textContent = code;
    document.querySelector("[data-jcren]").hidden = !!isNew; g("jcN").value = set && q != null ? q : ""; g("jcQL").textContent = set ? "العدد الصحيح (يستبدل اللي قبله)" : "العدد الموجود على الرف (ينضاف على اللي قبله)";
    jcKind(isNew ? "" : null);
    if (isNew) { g("jcWarn").innerHTML = "باركود <b dir=ltr>" + esc(code) + "</b> غير مسجل — اختر: حبة أو جملة"; g("jcWarn").hidden = false; jcBeep(false); }
    else { g("jcWarn").hidden = true; jcBeep(true); setTimeout(function () { g("jcN").focus(); }, 50); }
    g("jcCur").scrollIntoView({ block: "center", behavior: "smooth" });
    jcPhCheck(code, name);
  }
  /* owner 30 Nov: an item with no photo cannot be counted until the counter photographs it */
  /* owner 9 Dec: a new barcode is a piece or a wholesale pack — the cashier says which. A piece is added as before; a wholesale pack is never typed: he gives the piece barcode and the number of pieces, and it takes the piece item's name ×N. A pack whose piece is not registered goes to the owner */
  function jcKind(k) {
    var C = document.getElementById("jcCur"); if (!C) return; var W = document.getElementById("jcKindW"), F = document.getElementById("jcWsW");
    if (!document.getElementById("jcKSt")) { var st = document.createElement("style"); st.id = "jcKSt"; st.textContent = "#jcCur.jcK0 #jcNameIn,#jcCur.jcK0 #jcPW,#jcCur.jcK0 #jcQL,#jcCur.jcK0 #jcN,#jcCur.jcK0 [data-jcsave],#jcCur.jcK0 #jcPh,#jcCur.jcKc #jcNameIn,#jcCur.jcKc #jcPW,#jcCur.jcKc #jcQL,#jcCur.jcKc #jcN,#jcCur.jcKc [data-jcsave],#jcCur.jcKc #jcPh{display:none!important}"; document.head.appendChild(st); }
    C.classList.remove("jcK0", "jcKc"); JC.kind = k;
    if (k === null) { if (W) W.hidden = true; if (F) F.hidden = true; return; }
    var bs = "flex:1;padding:12px 6px;border-radius:12px;font-weight:800;font-size:1.05em";
    if (!W) { W = document.createElement("div"); W.id = "jcKindW"; W.style.cssText = "display:flex;gap:8px;margin-bottom:8px"; C.insertBefore(W, C.firstChild); }
    W.hidden = false; W.innerHTML = '<button type="button" class="btn' + (k === "p" ? "" : " ghost") + '" data-jck="p" style="' + bs + '">حبة</button><button type="button" class="btn' + (k === "c" ? "" : " ghost") + '" data-jck="c" style="' + bs + '">جملة</button>';
    if (!F) { F = document.createElement("div"); F.id = "jcWsW"; var is = "padding:10px 6px;font-size:1em;border-radius:10px;min-width:0"; F.innerHTML = '<div class="small">باركود الحبة اللي داخل الجملة</div><div style="display:flex;gap:6px;margin-top:4px"><input type="text" id="jcWsP" inputmode="numeric" dir="ltr" placeholder="باركود الحبة" style="flex:1;' + is + '"><input type="text" id="jcWsN" inputmode="decimal" placeholder="العدد" style="flex:none;width:64px;text-align:center;font-weight:800;' + is + '"><button type="button" class="btn" data-jcwc style="flex:none;padding:10px 10px;border-radius:10px;font-weight:700">الكاميرا</button></div><button type="button" class="btn" data-jcws style="width:100%;margin-top:8px;padding:12px;border-radius:12px;font-weight:800">اربط بالحبة</button><div class="small" id="jcWsS" style="margin-top:4px;color:#b91c1c"></div>'; W.parentNode.insertBefore(F, W.nextSibling); }
    F.hidden = k !== "c"; if (k === "") C.classList.add("jcK0"); else if (k === "c") { C.classList.add("jcKc"); var a = document.getElementById("jcWsP"); if (a) { a.value = ""; document.getElementById("jcWsN").value = ""; document.getElementById("jcWsS").textContent = ""; } } else { var ni = document.getElementById("jcNameIn"); if (ni) ni.focus(); }
  }
  function jcWsSend() {
    var dg = function (v) { return String(v || "").trim().replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/[٫,]/g, "."); }, S0 = document.getElementById("jcWsS"), c0 = JC.c && JC.c.c; if (!c0 || JC.wsBusy) return;
    var pc = dg(document.getElementById("jcWsP").value).replace(/\s/g, ""), n = +dg(document.getElementById("jcWsN").value); if (!pc) { S0.textContent = "اكتب أو امسح باركود الحبة"; return; } if (!(n > 1)) { S0.textContent = "اكتب عدد الحبات (أكثر من 1)"; return; }
    JC.wsBusy = 1; S0.textContent = ""; var post = function (u, b) { return fetch(jcQ(u), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }); };
    post("/api/jard/car", { pc: pc, cc: c0, n: n }).then(function (j) {
      if (!JC.c || JC.c.c !== c0) return;
      if (j && j.ok) { var P = document.getElementById("jcProg"); if (P) P.innerHTML = '<b style="color:#15803d">✓ انربطت الجملة بالحبة (×' + esc(n) + ')</b>'; jcBeep(true); document.getElementById("jcIn").value = pc; jcFind(pc); return; }
      if (j && j.err === "pc") { return post("/api/jard/carreq", { cc: c0, pc: pc, n: n }).then(function (k) { if (k && k.ok) { var P2 = document.getElementById("jcProg"); if (P2) P2.innerHTML = '<b style="color:#9a3412">باركود الحبة غير مسجل — انرسلت للمالك للاعتماد</b>'; document.getElementById("jcCur").hidden = true; document.getElementById("jcWarn").hidden = true; JC.c = null; } else S0.textContent = "ما انرسل، جرّب مرة ثانية"; }); }
      S0.textContent = { same: "هذا نفس الباركود", n: "اكتب عدد الحبات (أكثر من 1)", ispc: "هذا الباركود صنف حبة له جملة مربوطة", bc: "الباركود غير صحيح", nf: "صنف الحبة ما له سعر — سجّل سعره أولاً" }[j && j.err] || (j && j.err === "used" ? "مربوط بصنف آخر: " + (j.name || "") : "ما انحفظ، جرّب مرة ثانية");
    }).catch(function () { S0.textContent = "تعذّر الاتصال، جرّب مرة ثانية"; }).then(function () { JC.wsBusy = 0; });
  }
  function jcPhUi(need, id) {
    var g = function (id2) { return document.getElementById(id2); }, B = g("jcPh"); if (!B) return; JC.needPh = !!need;
    if (need) { B.hidden = false; B.innerHTML = '<div style="background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;border-radius:10px;padding:8px"><b>الصنف بلا صورة، صوّره أولاً</b><button type="button" class="btn" data-jcph style="display:block;width:100%;margin-top:6px;padding:14px 12px;border-radius:12px;font-size:1.1em;font-weight:800;text-align:center">صوّر الصنف</button><div class="small" id="jcPhS" style="margin-top:4px"></div></div>'; }
    else if (id) { B.hidden = false; B.innerHTML = '<div style="display:flex;gap:10px;align-items:center"><img src="/_blob/' + esc(id) + '" style="width:56px;height:56px;object-fit:contain;border-radius:8px;border:1px solid var(--line,#e5e7eb);background:#fff"><div><b style="color:#15803d">تمت إضافة الصورة</b><br><button type="button" class="btn sm ghost" data-jcph>إعادة التصوير</button></div></div>'; }
    else { B.hidden = true; B.innerHTML = ""; }
    var sb = document.querySelector("[data-jcsave]"), ni = g("jcN"); if (sb) { sb.disabled = !!need; sb.textContent = need ? "احفظ (يُفتح بعد الصورة)" : "احفظ"; } if (ni) ni.disabled = !!need;
  }
  /* owner 9 Dec: an item that was already counted says so and shows its count — opened again (scan, search or the list) the box holds the recorded count and what he types replaces it */
  function jcPrev(c) {
    var g = function (id) { return document.getElementById(id); }, B = g("jcPrev"), L = g("jcQL"), N = g("jcN"), SB = document.querySelector("[data-jcsave]"), A = g("jcAR"); if (!L) return;
    JC.cnt = c || null;
    if (c && c.hide && !c.fresh) { JC.cnt = null; JC.set = true; if (B) { B.hidden = true; B.innerHTML = ""; } if (A) A.hidden = true; if (SB) SB.hidden = false; L.innerHTML = (c.at ? '<b style="display:block;color:#15803d;margin-bottom:4px">✓ مجرود من قبل' + (c.by && c.by[0] ? ": " + esc(c.by[0]) : "") + " يوم " + jddDay(c.at) + "</b>" : "") + "إذا تبي تعيد عدّه، اكتب المجموع في كل الرفوف والمستودع"; return; }
    if (!c) { if (B) { B.hidden = true; B.innerHTML = ""; } if (A) A.hidden = true; if (SB) SB.hidden = false; return; }
    if (!B) { B = document.createElement("div"); B.id = "jcPrev"; B.style.cssText = "margin-top:10px;color:#9a3412;font-weight:700"; L.parentNode.insertBefore(B, L); }
    if (!A && SB) { A = document.createElement("div"); A.id = "jcAR"; A.style.cssText = "display:flex;gap:8px;margin-top:10px"; var bs = "flex:1;padding:12px 6px;border-radius:12px;font-weight:800;font-size:1.05em;text-align:center";
      A.innerHTML = '<button type="button" class="btn" data-jcadd style="' + bs + '">أضف على العدد<span class="small" id="jcAddP" style="display:block;font-weight:400"></span></button><button type="button" class="btn ghost" data-jcrep style="' + bs + '">استبدل العدد<span class="small" id="jcRepP" style="display:block;font-weight:400"></span></button>'; SB.parentNode.insertBefore(A, SB); }
    if (c.hide) { JC.rem = null; B.hidden = false; B.textContent = "عدّيت هذا الصنف قبل شوي"; if (N) N.value = ""; L.textContent = "اكتب العدد ثم اختر"; if (SB) SB.hidden = true; if (A) A.hidden = false; return; }
    var d = new Date(c.at + 3 * 36e5), h = d.getUTCHours(), tm = (h % 12 || 12) + ":" + String(d.getUTCMinutes()).padStart(2, "0") + (h < 12 ? " ص" : " م"), dm = String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0");
    var sold = +c.sold || 0, rem = Math.max(0, Math.round((c.left != null ? c.left : c.q - sold) * 1000) / 1000); JC.rem = rem;
    B.hidden = false; B.innerHTML = (c.inv ? "المسجّل بعد الفاتورة " : "جرد ") + esc(c.q) + (c.in ? " · دخل " + esc(c.in) : "") + (c.adj < 0 ? " · انسحب " + esc(-c.adj) : "") + " · بيع " + esc(sold) + " · الباقي " + esc(rem) + " <span class=\"small muted\" style=\"font-weight:400\">— " + esc((c.by || []).join("، ")) + " · " + dm + " · " + tm + "</span>";
    if (N) N.value = ""; L.textContent = "اكتب العدد ثم اختر"; if (SB) SB.hidden = true; if (A) A.hidden = false; jcARp();
  }
  function jcARp() { try { if (!JC.cnt || JC.cnt.hide) return; var N = document.getElementById("jcN"), v = String(N.value || "").trim().replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/[٫,]/g, "."), ok = v !== "" && !isNaN(+v) && +v >= 0, a = document.getElementById("jcAddP"), r = document.getElementById("jcRepP"); if (a) a.textContent = ok && +v > 0 ? "يصير " + Math.round((JC.rem + +v) * 1000) / 1000 : ""; if (r) r.textContent = ok ? "يصير " + +v : ""; } catch (e) { } }
  document.addEventListener("input", function (e) { if (e.target && e.target.id === "jcN") jcARp(); });
  /* owner 9 Dec: the wholesale barcode of a piece item — scanned with the camera, with the number of pieces it holds */
  function jcCar(L) {
    var H = document.getElementById("jcCur"), B = document.getElementById("jcCar"); if (!H) return;
    if (!L) { JC.car = null; JC.carOpen = false; if (B) { B.hidden = true; B.innerHTML = ""; } return; }
    if (!B) { B = document.createElement("div"); B.id = "jcCar"; B.style.cssText = "margin-top:12px;border-top:1px solid var(--line,#e5e7eb);padding-top:8px"; H.appendChild(B); }
    JC.car = L; var own = document.body.classList.contains("sxOwn"), is = "padding:10px 6px;font-size:1em;border-radius:10px;min-width:0", op = !!JC.carOpen;
    /* owner 9 Dec («الشاشة فيها مربعات كثيرة»): the wholesale part is one folded line; it opens when pressed */
    var h = '<button type="button" data-jcct style="display:flex;justify-content:space-between;align-items:center;width:100%;background:none;border:0;padding:6px 0;font-weight:700;font-size:1em;color:inherit;cursor:pointer"><span>باركود الجملة</span><span class="small muted" style="font-weight:400">' + (L.length ? L.length + " مربوط" : "غير مربوط") + " " + (op ? "⌄" : "‹") + '</span></button>';
    if (op) h += L.map(function (x, i) { return '<div style="display:flex;gap:8px;align-items:center;padding:6px 0"><span style="flex:1;min-width:0"><span dir="ltr">' + esc(x.cc) + '</span>' + (x.name ? ' <span class="small muted">' + esc(x.name) + '</span>' : '') + '</span><b style="flex:none">= ' + esc(x.n) + ' حبة</b>' + (own ? '<button type="button" class="btn sm ghost danger" data-jccd="' + i + '">حذف</button>' : '') + '</div>'; }).join("")
      + '<div style="display:flex;gap:6px;margin-top:6px"><input type="text" id="jcCarC" inputmode="numeric" dir="ltr" placeholder="باركود الجملة" style="flex:1;' + is + '"><input type="text" id="jcCarN" inputmode="decimal" placeholder="العدد" style="flex:none;width:64px;text-align:center;font-weight:800;' + is + '"><button type="button" class="btn" data-jccc style="flex:none;padding:10px 10px;border-radius:10px;font-weight:700">الكاميرا</button></div>'
      + '<button type="button" class="btn ghost" data-jccs style="width:100%;margin-top:8px;padding:12px;border-radius:12px;font-weight:800">اربط الباركود</button><div class="small" id="jcCarS" style="margin-top:4px;color:#b91c1c"></div>';
    B.hidden = false; B.innerHTML = h;
  }
  function jcCarSend(body) {
    var S0 = document.getElementById("jcCarS"), c0 = JC.c && JC.c.c; if (!c0 || JC.carBusy) return; JC.carBusy = 1; if (S0) S0.textContent = "";
    fetch(jcQ("/api/jard/car"), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).then(function (j) {
      if (!JC.c || JC.c.c !== c0) return;
      if (j && j.ok) { jcCar(j.car || []); jcBeep(true); return; }
      if (j && j.err === "nf" && j.name) { var W = document.getElementById("jcCarPW"), bt = document.querySelector("[data-jccs]"); if (!W && bt) { W = document.createElement("div"); W.id = "jcCarPW"; W.style.cssText = "display:flex;gap:6px;margin-top:6px;align-items:center"; W.innerHTML = '<span class="small" style="flex:1">سعر بيع الجملة</span><input type="text" id="jcCarP" inputmode="decimal" style="width:90px;text-align:center;font-weight:800;padding:10px 8px;font-size:1.05em;border-radius:10px;min-width:0">'; bt.parentNode.insertBefore(W, bt); } var pi = document.getElementById("jcCarP"); if (pi) { if (!pi.value && j.sp > 0) pi.value = j.sp; pi.focus(); } var S9 = document.getElementById("jcCarS"); if (S9) { S9.style.color = "#9a3412"; S9.textContent = "باركود جديد — يتسجّل باسم «" + j.name + "». تأكد من سعر بيعه ثم اضغط «اربط الباركود»"; } return; }
      var m = { bc: "الباركود غير صحيح", nf: "باركود الجملة غير مسجل في الأصناف — سجّل الصنف أولاً", same: "هذا باركود الحبة نفسه", n: "اكتب عدد الحبات (أكثر من 1)", ispc: "هذا الباركود صنف حبة له جملة مربوطة", auth: "الحذف للمالك فقط" }[j && j.err] || (j && j.err === "used" ? "مربوط بصنف آخر: " + (j.name || "") : "ما انحفظ، جرّب مرة ثانية");
      var S1 = document.getElementById("jcCarS"); if (S1) S1.textContent = m;
    }).catch(function () { var S2 = document.getElementById("jcCarS"); if (S2) S2.textContent = "تعذّر الاتصال، جرّب مرة ثانية"; }).then(function () { JC.carBusy = 0; });
  }
  function jcPhCheck(code, name) {
    JC.needPh = false; jcPhUi(false); var c0 = code; jcPrev(null); jcCar(null);
    jcGet("/api/jard/ph?v=2&code=" + encodeURIComponent(code) + "&name=" + encodeURIComponent(name || "")).then(function (j) { if (!JC.c || JC.c.c !== c0) return; if (j && j.ok && !j.has) jcPhUi(true); if (j && j.ok && !JC.c.nw) jcCar(j.car || []); if (j && j.ok && j.cnt && !JC.c.nw) { jcPrev(j.cnt); if (JC.needPh) { var n9 = document.getElementById("jcN"); if (n9) n9.disabled = true; } } }).catch(function () { });
  }
  function jcPhShot(f) {
    if (!f || !JC.c) return; var code = JC.c.c, nm = JC.c.n || "", S2 = document.getElementById("jcPhS"); if (S2) S2.textContent = "⏳ ترتفع الصورة…";
    var url = URL.createObjectURL(f), im = new Image();
    im.onerror = function () { if (S2) S2.textContent = "ما قدرت أفتح الصورة — صوّر مرة ثانية"; };
    im.onload = function () {
      var k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      c.toBlob(function (b) {
        if (!b) { if (S2) S2.textContent = "ما انرفعت الصورة — صوّر مرة ثانية"; return; }
        fetch(jcQ("/api/jard/photo?code=" + encodeURIComponent(code) + "&name=" + encodeURIComponent(nm)), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "image/jpeg" }, body: b }).then(function (r) { return r.json(); }).then(function (j) {
          if (!JC.c || JC.c.c !== code) return;
          if (j && j.ok) { jcPhUi(false, j.id); var ni = document.getElementById("jcN"); if (ni) ni.focus(); } else { jcPhUi(true); var S3 = document.getElementById("jcPhS"); if (S3) S3.textContent = "ما انرفعت الصورة — حاول مرة ثانية"; }
        }).catch(function () { var S3 = document.getElementById("jcPhS"); if (S3) S3.textContent = "تعذّر الاتصال — حاول مرة ثانية"; });
      }, "image/jpeg", 0.82);
    };
    im.src = url;
  }
  window.addEventListener("jdwhy", function (e) { if (JC.whyId === e.detail) JC.whyId = null; if (JC.on) jcLoad(); });
  function jcFind(t) {
    jm("find"); if (JC.whyId) { var W9 = document.getElementById("jcWhy"); if (W9 && W9.firstChild) { W9.scrollIntoView({ block: "center" }); return; } JC.whyId = null; }
    t = String(t || "").trim().replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 1776; }); if (!t) return; var L = document.getElementById("jcList");
    /* owner 24 Nov: a full barcode that is not in the catalogue is a new item; part of a barcode lists the matches (never a wrong «new item») */
    if (/^\d{4,}$/.test(t)) { jcGet("/api/jard/find?code=" + encodeURIComponent(t)).then(function (j) { if (!j.ok) return; if (j.hit) { jcShow(j.hit[0], j.hit[1], false); if (j.ws) { var wr = document.getElementById("jcWarn"); if (wr) { wr.innerHTML = "هذا باركود جملة (×" + esc(j.ws.n) + ") — الجرد على الحبة: اكتب عدد <b>الحبات</b> (الكرتون = " + esc(j.ws.n) + " حبة)"; wr.hidden = false; } } return; }
        jcGet("/api/jard/find?q=" + encodeURIComponent(t)).then(function (k) { var A = (k && k.list) || []; JC.hits = A;
          if (A.length === 1 && t.length < 8) { jcShow(A[0][0], A[0][1], false); return; }
          if (A.length && t.length < 8) { L.innerHTML = A.map(function (x, i) { return '<div data-jch="' + i + '" style="padding:10px 4px;border-bottom:1px solid var(--line,#e5e7eb);cursor:pointer">' + esc(x[1]) + ' <span class="small muted" dir="ltr">' + esc(x[0]) + '</span></div>'; }).join(""); return; }
          if (t.length >= 8) jcShow(t, "", true); else L.innerHTML = '<p class="small muted">ما لقيت صنف بهالرقم — اكتب الباركود كامل أو اسم الصنف</p>'; }); }).catch(function () { L.innerHTML = '<p class="small" style="color:#b91c1c">تعذّر الاتصال</p>'; }); return; }
    jcGet("/api/jard/find?q=" + encodeURIComponent(t)).then(function (j) { var A = (j && j.list) || []; JC.hits = A;
      L.innerHTML = A.length ? A.map(function (x, i) { return '<div data-jch="' + i + '" style="padding:10px 4px;border-bottom:1px solid var(--line,#e5e7eb);cursor:pointer">' + esc(x[1]) + ' <span class="small muted" dir="ltr">' + esc(x[0]) + '</span></div>'; }).join("") : '<p class="small muted">ما لقيت صنف بهالاسم</p>'; }).catch(function () { });
  }
  function jcCamStop() { try { if (JC.zx) JC.zx.reset(); } catch (e) { } JC.zx = null; if (JC.cam) { jm("camStop"); JC.cam.getTracks().forEach(function (t) { t.stop(); }); JC.cam = null; } var w = document.getElementById("jcCamW"); if (w) w.hidden = true; }
  function loadZX() {
    if (window.ZXing) return Promise.resolve();
    if (window.__zxp) return window.__zxp;
    var U = ["https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js", "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js"];
    window.__zxp = new Promise(function (ok, no) {
      var i = 0, nx = function () { if (i >= U.length) { window.__zxp = null; no(); return; } var sc = document.createElement("script"); sc.src = U[i++]; sc.onload = function () { window.ZXing ? ok() : nx(); }; sc.onerror = nx; document.head.appendChild(sc); }; nx();
    });
    return window.__zxp;
  }
  /* owner 24 Nov: live video reading failed on the shop phones — take a photo instead and read it (phone reader, then ZXing, then the server reads the printed digits) */
  function jcSt(t) { var e = document.getElementById("jcCamS"); if (!e) { var cw = document.getElementById("jcCamW"); if (!cw) return; e = document.createElement("div"); e.id = "jcCamS"; e.style.cssText = "margin:0 0 8px;font-weight:700"; cw.parentNode.insertBefore(e, cw.nextSibling); } e.textContent = t; }
  /* owner 24 Nov: «يقرأ دايركت» — live camera, no photo/confirm step. Each frame: phone reader, then ZXing on a sharp centre crop; every 3 s a frame goes to the server which reads the printed digits */
  function jcCam() {
    if (JC.cam) { jcCamStop(); jcSt(""); return; }
    var w = document.getElementById("jcCamW"), v = document.getElementById("jcVid"); w.hidden = false; jcSt("⏳ يفتح الكاميرا…"); jm("camAsk"); var nd = 0;
    var done = false, busyS = false, lastS = 0, t0 = Date.now(), bd = null, rd = null;
    var hit = function (code) { code = String(code || "").replace(/\s/g, ""); if (!code || done) return; done = true; jm("hit"); jcCamStop(); jcSt(""); if (JC.camFor === "ws") { JC.camFor = null; var wi = document.getElementById("jcWsP"); if (wi) { wi.value = code; jcBeep(true); var wn = document.getElementById("jcWsN"); if (wn) { wn.scrollIntoView({ block: "center" }); wn.focus(); } return; } } if (JC.camFor === "car") { JC.camFor = null; var ci = document.getElementById("jcCarC"); if (ci) { ci.value = code; jcBeep(true); var cn = document.getElementById("jcCarN"); if (cn) { cn.scrollIntoView({ block: "center" }); cn.focus(); } return; } } document.getElementById("jcIn").value = code; jcFind(code); };
    /* owner 29 Nov: «الباركود يكفي انه يقرا الرقم» — the live scan only reads the barcode number: the phone's own barcode reader on the video (no frame copies, no image sent to the server). The old loop (full-HD frames, ZXing ×2 and an upload every 3 s, 5 times a second) froze the new 4 GB phone. ZXing stays only for a phone without a barcode reader, on a small crop. */
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }).then(function (st0) {
      JC.cam = st0; jm("camOk"); v.srcObject = st0; v.play();
      try { var tr = st0.getVideoTracks()[0], cp = tr.getCapabilities ? tr.getCapabilities() : {}; if (cp.focusMode && cp.focusMode.indexOf("continuous") >= 0) tr.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(function () { }); } catch (e) { }
      try { var ts = st0.getVideoTracks()[0].getSettings(); jm("res" + ts.width + "x" + ts.height); } catch (e) { }
      /* 29 Nov: on the new phone (محمد اليمني) the page died inside the phone's own barcode reader (marks: camOk → det1 → dead, 13:56). A phone where that happened reads with ZXing instead */
      /* 14:03 the same death on the 8 GB phone too (det1 → hit → camStop → find → dead), both on Chrome 158: the phone reader is not used on the live video on any phone */ var noBd = true;
      jm(noBd ? "useZX" : "useBD");
      if (!noBd && "BarcodeDetector" in window) { try { bd = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf"] }); } catch (e) { try { bd = new BarcodeDetector(); } catch (e2) { } } }
      if (!bd) loadZX().then(function () { rd = new ZXing.MultiFormatReader(); }).catch(function () { });
      jcSt("📷 وجّه الكاميرا على الباركود — يقرأ لوحده");
      var cv = null, cx = null;
      var loop = function () {
        if (done || !JC.cam) return;
        if (Date.now() - t0 > 45000) { jcCamStop(); jcSt("ما انقرأ — اضغط الكاميرا مرة ثانية أو اكتب الرقم اللي تحت الباركود"); return; }
        var W = v.videoWidth, H = v.videoHeight; if (!W) { setTimeout(loop, 200); return; }
        if (bd) { nd++; if (nd === 1 || nd % 8 === 0) jm("det" + nd); bd.detect(v).then(function (r) { if (r && r[0] && r[0].rawValue) hit(r[0].rawValue); }).catch(function () { }).then(function () { setTimeout(loop, 250); }); return; }
        if (rd) {
          nd++; if (nd === 1 || nd % 8 === 0) jm("zx" + nd);
          try {
            var cw = Math.round(W * 0.8), ch = Math.round(H * 0.4), k = Math.min(1, 640 / cw), ow = Math.round(cw * k), oh = Math.round(ch * k);
            if (!cv) { cv = document.createElement("canvas"); cx = cv.getContext("2d", { willReadFrequently: true }); }
            if (nd === 1) jm("zxDraw"); cv.width = ow; cv.height = oh; cx.drawImage(v, Math.round((W - cw) / 2), Math.round((H - ch) / 2), cw, ch, 0, 0, ow, oh);
            if (nd === 1) jm("zxGet"); var d = cx.getImageData(0, 0, ow, oh).data; if (nd === 1) jm("zxGot"); var L = new Uint8ClampedArray(ow * oh); for (var i = 0, j = 0; i < L.length; i++, j += 4) L[i] = (d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000;
            try { hit(rd.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.RGBLuminanceSource(L, ow, oh)))).getText()); } catch (e) { }
            if (nd === 1) jm("zxDone");
          } catch (e) { }
        }
        setTimeout(loop, 250);
      };
      loop();
    }).catch(function () { jcCamStop(); jcSt("ما سمحت للكاميرا — اسمح لها من إعدادات المتصفح، أو اكتب الرقم"); });
  }
  function jcRead(f) {
    jcSt("⏳ يقرأ الباركود…");
    var done = false, hit = function (code) { code = String(code || "").replace(/\s/g, ""); if (!code || done) return; done = true; jcSt(""); document.getElementById("jcIn").value = code; jcFind(code); };
    var url = URL.createObjectURL(f), img = new Image();
    img.onerror = function () { jcSt("ما قدرت أفتح الصورة — صوّر مرة ثانية"); };
    img.onload = function () {
      var W = img.naturalWidth, H = img.naturalHeight, cv = function (mx) { var k = Math.min(1, mx / Math.max(W, H)), c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(H * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c; };
      var server = function () {
        if (done) return; jcSt("⏳ يقرأ الرقم من الصورة…");
        var c = cv(1400), b64 = c.toDataURL("image/jpeg", 0.85).split(",")[1];
        fetch(jcQ("/api/jard/read"), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ b64: b64 }) }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok && j.code && j.code.length >= 6) hit(j.code); else if (!done) jcSt("ما انقرأ — قرّب الباركود وصوّر مرة ثانية، أو اكتب الرقم اللي تحته"); }).catch(function () { if (!done) jcSt("ما انقرأ — تأكد من الإنترنت أو اكتب الرقم اللي تحت الباركود"); });
      };
      var zx = function () {
        if (done) return;
        loadZX().then(function () {
          var h = new Map(); h.set(ZXing.DecodeHintType.TRY_HARDER, true);
          var rd = new ZXing.MultiFormatReader(); rd.setHints(h);
          var sizes = [1600, 1000, 2400];
          for (var i = 0; i < sizes.length && !done; i++) {
            var c = cv(sizes[i]), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, L = new Uint8ClampedArray(c.width * c.height);
            for (var p = 0, q = 0; p < L.length; p++, q += 4) L[p] = (d[q] * 299 + d[q + 1] * 587 + d[q + 2] * 114) / 1000;
            var src = new ZXing.RGBLuminanceSource(L, c.width, c.height);
            var tries = [src]; try { tries.push(src.rotateCounterClockwise()); } catch (e) { }
            for (var t = 0; t < tries.length && !done; t++) { try { hit(rd.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(tries[t]))).getText()); } catch (e) { } }
          }
          server();
        }).catch(server);
      };
      if ("BarcodeDetector" in window) { try { new BarcodeDetector().detect(img).then(function (r) { if (r && r[0] && r[0].rawValue) hit(r[0].rawValue); else zx(); }).catch(zx); } catch (e) { zx(); } } else zx();
    };
    img.src = url;
  }
  function jcSave(mode) {
    if (!JC.c || JC.busy) return; if (JC.cnt && !mode) return; if (mode) JC.set = mode === "rep"; JC.addr = mode === "add" ? 1 : 0; var g = function (id) { return document.getElementById(id); };
    if (JC.needPh) { alert("الصنف بلا صورة، صوّره أولاً"); return; }
    var v = String(g("jcN").value || "").trim().replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/[٫,]/g, ".");
    if (v === "" || isNaN(+v) || +v < 0 || (+v === 0 && !JC.set)) { g("jcN").focus(); return; }
    if (!JC.cid) JC.cid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    var nm = !g("jcNameIn").hidden ? g("jcNameIn").value.trim() : ""; if (JC.c.nw && !nm) { g("jcNameIn").focus(); return; }
    var pv = 0; if (JC.c.np) { pv = +String(g("jcP").value || "").trim().replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/[٫,]/g, "."); if (!(pv > 0) && !JC.c.nw) { g("jcP").focus(); return; } if (!(pv > 0)) pv = 0; }
    jm("save"); JC.busy = true; var sb = document.querySelector("[data-jcsave]"); sb.disabled = true; sb.textContent = "⏳ يحفظ…";
    fetch(jcQ("/api/jard/count"), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ v: 2, wv: 1, wh: JC.c.wh || 0, code: JC.c.c, q: +v, set: JC.set, addr: JC.addr || 0, cid: JC.cid, emp: ((typeof S !== "undefined" && S.xId) || {}).emp, pw: ((typeof S !== "undefined" && S.xId) || {}).pw, p: pv, name: nm && nm !== JC.c.n ? nm : (JC.set ? JC.c.n : "") }) }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.ok) { jm("saved"); JC.cid = null; jcBeep(true); jm("beeped"); g("jcCur").hidden = true; g("jcWarn").hidden = true; g("jcIn").value = ""; JC.c = null; g("jcProg").innerHTML = '<b style="color:#15803d">✓ ' + esc(j.row.rn || j.row.name) + ' · المجموع ' + j.row.q + '</b>'; if (j.why) { JC.whyId = j.why; var WB = document.getElementById("jcWhy"); if (!WB) { WB = document.createElement("div"); WB.id = "jcWhy"; g("jcCur").parentNode.insertBefore(WB, g("jcCur")); } WB.innerHTML = window.jdWhyHTML(j.why, j.row.rn || j.row.name); WB.scrollIntoView({ block: "center" }); } jcLoad(true); }
      else if (j.err === "wh") { jcBeep(false); JC.whm = mode; g("jcWarn").innerHTML = window.jdWhHTML(j); g("jcWarn").hidden = false; g("jcWarn").scrollIntoView({ block: "center" }); }
      else if (j.err === "again") { JC.cid = null; JC.set = true; JC.cnt = null; jcBeep(false); g("jcWarn").innerHTML = "<b>" + window.JD_AGAIN + "</b>"; g("jcWarn").hidden = false; g("jcN").value = ""; g("jcQL").textContent = "كم المجموع في كل الرفوف والمستودع؟"; if (g("jcPrev")) g("jcPrev").hidden = true; if (g("jcAR")) g("jcAR").hidden = true; sb.hidden = false; g("jcN").focus(); }
      else if (j.err === "who") alert("اختر اسمك من «مو أنت؟ غيّر» وحط رقمك السري");
      else if (j.err === "photo") { jcPhUi(true); alert("الصنف بلا صورة، صوّره أولاً"); }
      else if (j.err === "price") { g("jcPW").hidden = false; g("jcP").focus(); alert("اكتب سعر البيع"); } else alert(j.err === "name" ? "اكتب اسم الصنف" : "ما انحفظ، جرّب مرة ثانية");
    }).catch(function () { alert("تعذّر الاتصال، جرّب مرة ثانية"); }).then(function () { JC.busy = false; sb.disabled = !!JC.needPh; sb.textContent = JC.needPh ? "احفظ (يُفتح بعد الصورة)" : "احفظ"; });
  }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-jdwh]"); if (!b || b.closest("#jcWarn") || b.closest("[data-shrow]") || typeof S === "undefined" || !S.skEd || !S.skEd.whq) return; var y = b.getAttribute("data-jdwh") === "1", k = S.skEd.k; S.skEd.whq = null; if (y) S.skEd.wh = 1; else S.skEd.n = null; cwRender(); if (y) setTimeout(function () { var q = document.querySelector('[data-skok="' + k + '"]'); if (q) q.click(); }, 30); });
  function jcMineDraw() { var M = document.getElementById("jcMine"); if (!M || !JC.mineRow) return; var L = JC.mine || [], cap = JC.cap || 10; M.innerHTML = L.length ? L.slice(0, cap).map(JC.mineRow).join("") + (L.length > cap ? '<button type="button" class="btn ghost" data-jcmore style="display:block;width:100%;margin-top:8px;padding:12px;border-radius:12px;font-weight:700">المزيد (' + (L.length - cap) + ')</button>' : '') : '<p class="small muted">لسا ما جردت شي</p>'; }
  function jcLoad(keepMsg) {
    jcGet("/api/jard").then(function (j) { if (!j.ok) return; var n = j.n || 0, T = j.total || 0, pc = T ? Math.min(100, Math.round(n / T * 100)) : 0, P = document.getElementById("jcProg");
      var line = j.cur ? "انجرد " + n.toLocaleString("en-US") + " من " + T.toLocaleString("en-US") + " صنف (" + pc + "%)" + (j.nw ? " · غير مسجلة " + j.nw : "") : "الجرد يبدأ مع أول صنف تجرده";
      if (P) P.innerHTML = (keepMsg ? P.innerHTML + "<br>" : "") + line;
      jm("list" + ((j.mine || []).length)); JC.mine = j.mine || []; var tm = function (a) { var d = new Date(a), h = d.getHours(); return (h % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0") + (h < 12 ? " ص" : " م"); };
      /* owner 29 Nov: no separate red block on top — an unpriced new item is red in its own place in the list (by the time it was counted) */
      JC.nop = []; var NB = document.getElementById("jcNop"), TD = (j.todo || []).filter(function (x) { return x.id !== JC.whyId; }); if (NB) NB.innerHTML = TD.some(function (x) { return x.t === "re"; }) ? '<h3 style="margin:14px 0 4px;font-size:15px;color:#b71c1c">المالك طلب إعادة عدّها</h3>' + TD.filter(function (x) { return x.t === "re"; }).map(function (x) { return '<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line,#e5e7eb)"><b style="flex:1;min-width:0">' + esc(x.name) + '</b><button type="button" class="btn sm" data-jcre="' + esc(x.code) + '" data-n="' + esc(x.name) + '">عدّه</button></div>'; }).join("") : ""; var NG = TD.filter(function (x) { return x.t === "neg"; }); if (NB && NG.length) NB.insertAdjacentHTML("beforeend", '<h3 style="margin:14px 0 4px;font-size:15px;color:#b71c1c">عددها غلط، عدّها من الرف والمستودع (' + NG.length + ")</h3>" + NG.slice(0, JC.ngC || 5).map(function (x) { return '<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line,#e5e7eb)"><b style="flex:1;min-width:0">' + esc(x.name) + '</b><button type="button" class="btn sm" data-jcre="' + esc(x.code) + '" data-n="' + esc(x.name) + '">عدّه</button></div>'; }).join("") + (NG.length > (JC.ngC || 5) ? '<button type="button" class="btn ghost" data-jcng style="display:block;width:100%;margin-top:8px;padding:10px;border-radius:12px;font-weight:700">المزيد (' + (NG.length - (JC.ngC || 5)) + ")</button>" : "")); if (NB) TD.forEach(function (x) { if (x.t === "why") NB.insertAdjacentHTML("beforeend", window.jdWhyHTML(x.id, x.name)); });
      var npN = JC.mine.filter(function (x) { return x.nw && !(x.p > 0); }).length;
      var MN = document.getElementById("jcMineN"); if (MN) MN.innerHTML = (JC.mine.length ? "(" + JC.mine.length + ")" : "") + (npN ? ' <span style="color:#b91c1c">· بدون سعر ' + npN + '</span>' : "");
      /* owner 9 Dec: the list shows the last 10; «المزيد» adds ten more */ JC.mineRow = function (x, i) { return '<div data-jcm="' + i + '" style="display:flex;justify-content:space-between;gap:8px;padding:9px 2px;border-bottom:1px solid var(--line,#e5e7eb);cursor:pointer' + (x.nw && !(x.p > 0) ? ';background:#fee2e2;color:#7f1d1d;border:1px solid #fca5a5;border-radius:8px;margin:4px 0;padding:9px 6px' : '') + '"><span>' + esc(x.rn || x.name) + (x.nw ? ' <span class="small" style="color:#c2410c">جديد</span>' : '') + (x.rn ? ' <span class="small" style="color:#1d4ed8">اسم معدّل</span>' : '') + '</span><span><b>' + (x.q == null ? "" : x.q) + '</b> <span class="small muted">' + (x.q == null ? "✓ " + jddDay(x.at) : tm(x.at)) + '</span></span></div>'; }; JC.tm = tm; jcMineDraw();
    }).catch(function (e) { jdFail("load", 0, e && e.stack || e, Date.now()); });
  }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t.closest) return;
    
    
    if (t.closest("[data-jcph]")) { var fi2 = document.getElementById("jcPhF"); if (!fi2) { fi2 = document.createElement("input"); fi2.type = "file"; fi2.accept = "image/*"; fi2.setAttribute("capture", "environment"); fi2.id = "jcPhF"; fi2.style.display = "none"; fi2.addEventListener("change", function () { var f = fi2.files && fi2.files[0]; fi2.value = ""; if (f) jcPhShot(f); }); document.body.appendChild(fi2); } fi2.click(); return; }
    if (t.closest("[data-jcback]")) { jcClose(); return; }
    var re9 = t.closest("[data-jcre]"); if (re9) { jcShow(re9.getAttribute("data-jcre"), re9.getAttribute("data-n"), false); return; }
    if (t.closest("[data-jccam]")) { JC.camFor = null; jcCam(); return; } if (t.closest("[data-jcphoto]")) { /* owner 29 Nov: every barcode read is live like «امسح بالكاميرا» */ if (!JC.cam) jcCam(); return; jcCamStop(); var fi = document.getElementById("jcFile"); if (!fi) { fi = document.createElement("input"); fi.type = "file"; fi.accept = "image/*"; fi.setAttribute("capture", "environment"); fi.id = "jcFile"; fi.style.display = "none"; document.body.appendChild(fi); fi.addEventListener("change", function () { var f = fi.files && fi.files[0]; fi.value = ""; if (f) jcRead(f); }); } fi.click(); return; }
    if (t.closest("[data-jcfind]")) { jcFind(document.getElementById("jcIn").value); return; }
    if (t.closest("[data-jcsave]")) { jcSave(); return; }
    var kb = t.closest("[data-jck]"); if (kb) { jcKind(kb.dataset.jck); return; }
    if (t.closest("[data-jcwc]")) { JC.camFor = "ws"; if (!JC.cam) jcCam(); try { document.getElementById("jcCamW").scrollIntoView({ block: "center" }); } catch (e8) { } return; }
    if (t.closest("[data-jcws]")) { jcWsSend(); return; }
    if (t.closest("[data-jcmore]")) { JC.cap = (JC.cap || 10) + 10; jcMineDraw(); return; }
    if (t.closest("[data-jcct]")) { JC.carOpen = !JC.carOpen; jcCar(JC.car || []); return; }
    if (t.closest("[data-jccc]")) { JC.camFor = "car"; if (!JC.cam) jcCam(); try { document.getElementById("jcCamW").scrollIntoView({ block: "center" }); } catch (e9) { } return; }
    if (t.closest("[data-jccs]")) { var dg = function (v) { return String(v || "").trim().replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/[٫,]/g, "."); }; jcCarSend({ pc: JC.c && JC.c.c, cc: dg(document.getElementById("jcCarC").value).replace(/\s/g, ""), n: +dg(document.getElementById("jcCarN").value), p: document.getElementById("jcCarP") ? +dg(document.getElementById("jcCarP").value) : 0 }); return; }
    var cd = t.closest("[data-jccd]"); if (cd) { var pr = (JC.car || [])[+cd.dataset.jccd]; if (pr && confirm("حذف ربط باركود الجملة " + pr.cc + "؟")) jcCarSend({ pc: JC.c && JC.c.c, cc: pr.cc, del: 1 }); return; }
    if (t.closest("[data-jcng]")) { JC.ngC = (JC.ngC || 5) + 20; jcLoad(true); return; }
    if (t.closest("#jcWarn [data-jdwh]")) { document.getElementById("jcWarn").hidden = true; document.getElementById("jcWarn").innerHTML = ""; if (t.closest("[data-jdwh]").getAttribute("data-jdwh") === "1") { if (JC.c) { JC.c.wh = 1; jcSave(JC.whm); } } else { document.getElementById("jcN").value = ""; document.getElementById("jcN").focus(); } return; }
    if (t.closest("[data-jcadd]")) { jcSave("add"); return; } if (t.closest("[data-jcrep]")) { jcSave("rep"); return; }
    if (t.closest("[data-jcren]")) { var a = document.getElementById("jcName"), b = document.getElementById("jcNameIn"); a.hidden = true; b.hidden = false; b.focus(); t.closest("[data-jcren]").hidden = true; return; }
    var h = t.closest("[data-jch]"); if (h) { var x = JC.hits[+h.dataset.jch]; jcShow(x[0], x[1], false); return; }
    var np = t.closest("[data-jcnp]"); if (np) { var z = JC.nop[+np.dataset.jcnp]; jcShow(z.code, z.rn || z.name, false, true, z.q, true); setTimeout(function () { try { document.getElementById("jcP").focus(); } catch (e) { } }, 120); return; }
    var m = t.closest("[data-jcm]"); if (m) { var y = JC.mine[+m.dataset.jcm]; jcShow(y.code, y.rn || y.name, false, true, y.q, !!(y.nw && !(y.p > 0))); return; }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || !e.target || !e.target.id) return;
    if (e.target.id === "jcIn") { e.preventDefault(); jcFind(e.target.value); } else if (e.target.id === "jcN") { e.preventDefault(); jcSave(); } else if (e.target.id === "jcNameIn") { e.preventDefault(); document.getElementById("jcN").focus(); }
  });
  /* owner 29 Nov: a reload while in الجرد comes back to الجرد, not to the first page (same cashier only, within 6 hours) */
  var JR = { done: false, n: 0 };
  function jcResume() {
    if (JR.done) return; if (JC.on) { JR.done = true; return; }
    if (typeof S === "undefined" || !S.db || !document.getElementById("jcNavB")) return;
    var f = null; try { f = JSON.parse(localStorage.getItem("jcOn") || "null"); } catch (e) { }
    if (!f || !(Date.now() - (+f.at || 0) < 6 * 3600e3)) { JR.done = true; return; }
    var w = jcWho(); JR.n++;
    if (f.who && w !== f.who) { if (w || JR.n > 25) JR.done = true; return; }
    JR.done = true; jcOpen();
  }
  function jcTick() { jcBtnInject(); try { jcResume(); } catch (e) { } }

  /* owner 24 Nov: «الجرد» and «نقاط البيع» are squares in the same top bar as المبيعات/الدرج/…, and open their card under it */
  var JXST = document.createElement("style");
  JXST.textContent = "body.jcFull nav.tabs button[aria-selected=true]:not(#jcNavB){color:var(--muted)!important;background:none!important}body.jcFull #jcNavB{color:var(--brand)!important;background:var(--brand-soft)!important}#jcView{display:none}body.jcFull #jcView{display:block}body.jcFull section[data-tab]{display:none!important}body.jcFull #sxV button:not([data-jcsq]),body.jcFull #sxX button:not([data-jcsq]){background:#efede6!important;color:#222!important}body.jcFull #sxV [data-jcsq],body.jcFull #sxX [data-jcsq]{background:#3c3489!important;color:#fff!important}body.jcFull.sxOwn section[data-tab]:not([hidden]){display:block!important}body.jcFull.sxOwn section[data-tab]:not([hidden])>:not(#sxV):not(#sxX):not(#jcView){display:none!important}body.jcFull [data-jcback]{display:none!important}body.jxOn #tab-home>:not(#sxV):not(#jdxCard):not(#posSgCard):not(#jcBox):not(#ztCard){display:none!important}#ztCard{display:none}body.jxZ #ztCard{display:block}body.jxZ #tab-home>#posSgCard,body.jxZ #tab-home>#jdxCard{display:none!important}body.jcOn [data-jcback]{display:none!important}body.jxJ #tab-home>#posSgCard{display:none!important}body.jxP #tab-home>#jdxCard{display:none!important}";
  document.head.appendChild(JXST);
  var JX = "";
  function jxSet(k) {
    JX = k; JDX.show = k === "j"; POSV.show = k === "p";
    document.body.classList.toggle("jxOn", !!k); document.body.classList.toggle("jxJ", k === "j"); document.body.classList.toggle("jxP", k === "p"); document.body.classList.toggle("jxZ", k === "z"); if (k === "z") { try { ztLoad(); } catch (e) { } }
    try { jdxBox();  } catch (e) { }
    try { sales(); } catch (e) { }
  }
  function jxTiles() {
    var v = document.getElementById("sxV");
    if (!v || !document.body.classList.contains("sxOwn")) return;
    if (typeof S !== "undefined" && S.tab !== "home" && JX) jxSet("");
    if (typeof S !== "undefined" && S.tab !== "home") { var zz = v.querySelector("[data-jx]"); if (zz) zz.remove(); return; }
    var oldP = v.querySelector('[data-jx="p"]'); if (oldP) oldP.remove();
    [["z", "الربط مع الهيئة"]].forEach(function (t) {
      var b = v.querySelector('[data-jx="' + t[0] + '"]');
      if (!b) { b = document.createElement("button"); b.type = "button"; b.dataset.jx = t[0]; b.textContent = t[1]; }
      var anc = t[0] === "j" ? v.querySelector('[data-sxv="c|sk"]') : null; if (anc) { if (anc.nextSibling !== b) anc.parentNode.insertBefore(b, anc.nextSibling); } else if (b.parentNode !== v) v.appendChild(b);
      var cls = "btn sm" + (JX === t[0] ? "" : " ghost"); if (b.className !== cls) b.className = cls;
    });
    [].forEach.call(v.querySelectorAll("[data-sxv]"), function (b) { if (JX && !b.classList.contains("ghost")) b.classList.add("ghost"); });
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-jx]");
    if (t) { var k = t.dataset.jx; try { if (S.tab !== "home") go("home"); } catch (x) { } jxSet(JX === k ? "" : k); jxTiles(); try { window.scrollTo({ top: 0 }); } catch (x) { } return; }
    if (JX && e.target.closest && (e.target.closest("[data-sxv]") || e.target.closest("nav.tabs"))) jxSet("");
  }, true);
  setInterval(function () { try { jxTiles(); } catch (e) { } }, 300);
  /* 3 Dec: when the owner's squares row is rebuilt (every return to the home tab) the two extra squares (الربط مع الهيئة / الجرد) used to come back 0.2–0.5 s later and in a different order, so the row jumped and he tapped the wrong square. They are put back in the same instant, in a fixed order (before the screen is painted). */
  function sqEnsure() {
    try {
      var v = document.getElementById("sxV"); if (!v || !document.body.classList.contains("sxOwn")) return;
      if (typeof S !== "undefined" && S.tab !== "home") { var o1 = v.querySelector("[data-jcsq]"); if (o1) o1.remove(); var o2 = v.querySelector("[data-jx]"); if (o2) o2.remove(); return; }
      jxTiles();
      var z = v.querySelector('[data-jx="z"]'), j = v.querySelector("[data-jcsq]");
      if (!j && document.getElementById("jcNavB")) { j = document.createElement("button"); j.type = "button"; j.className = "btn sm ghost"; j.dataset.jcsq = "1"; j.textContent = "الجرد"; v.appendChild(j); }
      if (z && j && z.compareDocumentPosition(j) & 2) v.insertBefore(z, j);
    } catch (e) { }
  }
  function sqArm() {
    try {
      var v = document.getElementById("sxV"); if (!v) return;
      if (!v.__sq) { v.__sq = 1; new MutationObserver(sqEnsure).observe(v, { childList: true }); }
      var h = v.parentNode; if (h && !h.__sq) { h.__sq = 1; new MutationObserver(function () { sqArm(); sqEnsure(); }).observe(h, { childList: true }); }
    } catch (e) { }
  }
  setInterval(sqArm, 400); sqArm();
  /* owner 3 Dec: «خصومات الشركات» and «تعديل الأسعار» opened as full-screen panels that hid the squares row; they now sit under the row inside the page, and tapping a square or a bottom tab closes them */
  var PANX = document.createElement("style"); PANX.textContent = "body.panU #cdcV,body.panU #slpBox{left:0!important;right:0!important;top:var(--panT,0px)!important;bottom:var(--panB,0px)!important}body.panU #slpBox{background:var(--bg,#f3f5f2)!important;padding:8px 10px!important;z-index:30!important}body.panU #cdcV{z-index:30!important;padding-top:6px!important}body.panC #sxV button:not([data-sxv=\"x|dsc\"]),body.panC #sxX button:not([data-sxv=\"x|dsc\"]){background:#efede6!important;color:#222!important}body.panC #sxV [data-sxv=\"x|dsc\"]{background:#3c3489!important;color:#fff!important}body.panS #sxV button:not([data-sxv=\"q|sl\"]),body.panS #sxX button:not([data-sxv=\"q|sl\"]){background:#efede6!important;color:#222!important}body.panS #sxV [data-sxv=\"q|sl\"]{background:#3c3489!important;color:#fff!important}"; document.head.appendChild(PANX);
  function panVis(id) { var e = document.getElementById(id); return !!e && !e.hidden && getComputedStyle(e).display !== "none"; }
  function panFit() {
    try {
      var on = typeof S !== "undefined" && S.owner && (panVis("cdcV") || panVis("slpBox")), row = document.getElementById("sxV"), nav = document.querySelector("nav.tabs");
      if (on && row && row.getClientRects().length) {
        var r = row.getBoundingClientRect(); if (r.bottom < 20 || r.top < 0) { try { window.scrollTo(0, 0); } catch (e) { } r = row.getBoundingClientRect(); }
        var n = nav ? nav.getBoundingClientRect() : null, ds = document.documentElement.style;
        ds.setProperty("--panT", Math.round(r.bottom + 6) + "px"); ds.setProperty("--panB", (n ? Math.max(0, Math.round(innerHeight - n.top)) : 0) + "px"); document.body.classList.add("panU"); document.body.classList.toggle("panC", panVis("cdcV")); document.body.classList.toggle("panS", !panVis("cdcV") && panVis("slpBox"));
      } else { document.body.classList.remove("panU"); document.body.classList.remove("panC"); document.body.classList.remove("panS"); }
    } catch (e) { }
  }
  setInterval(panFit, 250);
  document.addEventListener("click", function (e) {
    try {
      if (!document.body.classList.contains("panU")) return; var t = e.target; if (!(t.closest && (t.closest("#sxV") || t.closest("nav.tabs")))) return;
      if (panVis("cdcV")) { var c = document.querySelector('#cdcV [data-cdc="close"]'); if (c) c.click(); }
      if (panVis("slpBox") && typeof slClose === "function" && !(typeof slStay === "function" && slStay())) slClose();
    } catch (x) { }
  }, true);


  /* owner 24 Nov: «الربط مع الهيئة» — the shop branch's ZATCA (Fatoora phase 2) link: a test on ZATCA's test portal, then the real link with the OTP; owner only */
  var ZT = { d: null, busy: false, at: 0 };
  var ZTS = { csid: "طلب الشهادة", doc388: "فاتورة مبسطة", doc381: "إشعار دائن (مرتجع)", doc383: "إشعار مدين", pcsid: "شهادة الإنتاج" };
  function ztLoad() {
    if (ZT.busy) return;
    fetch("/api/zatca/status", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { ZT.d = j; ZT.at = Date.now(); ztDraw(); } }).catch(function () { });
  }
  function ztErrs(r) { if (!r || r.ok) return 0; var n = 0; (r.log || []).forEach(function (x) { n += (x.err && x.err.length) || (x.status && x.status !== 200 && x.status !== 202 ? 1 : 0); }); return n || 1; }
  function ztRes(r, ttl) {
    if (!r) return '<div class="small muted" style="margin-top:8px">' + ttl + ': لم تُجرَّب بعد</div>';
    var d = new Date(r.at), when = d.getDate() + "/" + (d.getMonth() + 1) + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    var h = '<div style="margin-top:10px;border-top:1px solid var(--line,#e5e7eb);padding-top:8px"><b>' + ttl + " · " + when + ' · <span style="color:' + (r.run ? "#b45309" : r.ok ? "#15803d" : "#c2410c") + '">' + (r.run ? "جارية…" : r.ok ? "نجحت" : "لم تنجح") + "</span></b>";
    (r.log || []).forEach(function (x) {
      var good = (x.status === 200 || x.status === 202) && !(x.err && x.err.length);
      h += '<div class="small" style="margin-top:6px"><b style="color:' + (good ? "#15803d" : "#c2410c") + '">' + (good ? "✓ " : "✗ ") + (ZTS[x.s] || x.s) + "</b>" + (x.rep ? " · " + esc(x.rep) : "") + (good ? "" : " · رمز " + x.status) + "</div>";
      (x.err || []).forEach(function (m) { h += '<div class="small" style="color:#c2410c">' + esc(m.code || "") + " " + esc(m.message || "") + "</div>"; });
      (x.warn || []).forEach(function (m) { h += '<div class="small muted">تنبيه: ' + esc(m.code || "") + " " + esc(m.message || "") + "</div>"; });
      if (!good && x.t) h += '<div class="small muted" style="direction:ltr;text-align:left;word-break:break-all">' + esc(String(x.t).slice(0, 300)) + "</div>";
    });
    return h + "</div>";
  }
  var ZL = { d: null, f: "all", at: 0, o: "" };
  function ztList() { fetch("/api/zatca/list", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { ZL.d = j; ZL.at = Date.now(); ztDraw(); } }).catch(function () { }); }
  function ztKind(x) { return x.st === "err" ? "e" : x.st === "ok" || x.st === "warn" ? "o" : "p"; }
  function ztListH() {
    var d = ZL.d; if (!d) return '<div class="small muted" style="margin:8px 0">جاري تحميل قائمة الفواتير…</div>';
    var it = d.items || [], n = { o: 0, p: 0, e: 0 }; it.forEach(function (x) { n[ztKind(x)]++; }); if (d.cnt) n = d.cnt;
    var col = { o: "#15803d", p: "#b45309", e: "#c2410c" }, nm = { o: "وصلت", p: "معلّقة", e: "مرفوضة" };
    var bs = "padding:10px 4px;border-radius:12px;font-size:15px;border:1px solid var(--line,#e5e7eb);background:none";
    var h = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0">' + ["o", "p", "e"].map(function (k) { return '<button type="button" data-zlf="' + k + '" style="' + bs + (ZL.f === k ? ";border:2px solid " + col[k] : "") + '"><b style="color:' + col[k] + ';font-size:20px">' + n[k] + '</b><div class="small">' + nm[k] + "</div></button>"; }).join("") + "</div>" +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin:2px 0 6px"><span class="small muted">' + (ZL.f === "all" ? "كل الفواتير" : "المعروض: " + nm[ZL.f]) + (ZL.f !== "all" ? ' · <a href="#" data-zlf="all">الكل</a>' : "") + '</span><button type="button" class="btn sm ghost" data-zlr="1" aria-label="تحديث" style="font-size:22px;line-height:1;padding:6px 14px">&#8635;</button></div>';
    var rows = it.filter(function (x) { return ZL.f === "all" || ztKind(x) === ZL.f; });
    if (!rows.length) return h + '<div class="small muted" style="padding:8px 0">لا توجد فواتير.</div>';
    return h + rows.slice(0, 60).map(function (x) {
      var k = ztKind(x), id = x.day + "|" + x.no + "|" + x.ret, no = (x.ret ? "R" : "") + fmtNo(x.no), op = ZL.o === id;
      return '<div data-zlo="' + esc(id) + '" style="border-top:1px solid var(--line,#e5e7eb);padding:8px 0"><div style="display:flex;justify-content:space-between;gap:8px"><b style="direction:ltr">' + esc(no) + '</b><b style="color:' + col[k] + '">' + (x.st === "warn" ? "وصلت (تنبيه)" : nm[k]) + '</b></div><div class="small muted">' + esc(x.day.slice(8) + "/" + x.day.slice(5, 7)) + " " + esc(x.t) + " · " + x.tot + " ريال</div>" +
        (op ? '<div class="small" style="margin-top:4px">تسلسل الهيئة: ' + x.icv + (x.ret && x.ref ? " · عن فاتورة " + esc(fmtNo(x.ref)) : "") + (x.rt ? " · أُرسلت " + new Date(x.rt).getHours() + ":" + String(new Date(x.rt).getMinutes()).padStart(2, "0") : "") + ((x.m || []).length ? '<div style="color:' + col[k] + ';direction:ltr;text-align:left">' + esc(x.m.join(" | ")) + "</div>" : "") + "</div>" : "") + "</div>";
    }).join("");
  }
  function ztDraw() {
    var home = document.getElementById("tab-home"); if (!home) return;
    var c = document.getElementById("ztCard"); if (!c) { c = document.createElement("div"); c.id = "ztCard"; c.className = "card"; home.appendChild(c); }
    var j = ZT.d || {}, t = j.test, p = j.prod, S2 = j.seller || {};
    var rl = j.relay, rOn = rl && j.now - rl.at < 120000, run = (t && t.run) || (p && p.run);
    var rh = rOn ? '<div class="small" style="margin:4px 0 8px">الاتصال بالهيئة: <b style="color:#15803d">' + (rl.v === "page" ? "من الدفتر على الجهاز المفتوح" : "من كمبيوتر المحل") + "</b></div>" : '<div style="margin-bottom:8px"></div>';
    var st = j.linked ? '<b style="color:#15803d">مربوط بالهيئة</b>' : t && t.ok ? "التجربة نجحت — جاهز للربط الفعلي" : "غير مربوط";
    var bx = "display:block;width:100%;padding:16px 8px;border-radius:14px;font-size:16px";
    var h = '<h3 style="margin:0 0 4px">مبيعات — نقاط البيع</h3><div class="small muted">' + esc(S2.name || "") + " · " + esc(S2.vat || "") + "<br>" + esc((S2.bld || "") + " " + (S2.street || "") + "، " + (S2.dist || "") + "، " + (S2.city || "") + " " + (S2.zip || "")) + '</div><div style="margin:8px 0 0">الحالة: ' + st + "</div>" + rh +
      (j.linked ? ztListH() : "") +
      (j.linked ? '<div class="small" style="margin:0 0 8px">فواتير موقّعة: <b>' + (j.signed || 0) + '</b> · بانتظار الإرسال للهيئة: <b style="color:' + (j.pend ? "#b45309" : "#15803d") + '">' + (j.pend || 0) + "</b></div>" : "") +
      ((j.errs || []).length ? '<div style="border:2px solid #c2410c;border-radius:14px;padding:10px;margin:0 0 10px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="color:#c2410c">فواتير رفضتها الهيئة (' + j.errs.length + ')</b><button type="button" class="btn sm ghost" data-zterr="1">شفتها</button></div>' + j.errs.slice(-10).reverse().map(function (e) { return '<div class="small" style="margin-top:6px"><b>' + esc(e.no) + "</b> · " + esc(e.day) + '<div class="muted" style="direction:ltr;text-align:left">' + esc((e.m || []).join(" | ")) + "</div></div>"; }).join("") + "</div>" : "") +
      (j.relayReq ? '<div style="border:2px solid #c2410c;border-radius:14px;padding:10px;margin:0 0 10px"><b>جهاز يطلب أن يكون وسيط الهيئة</b><div class="small muted" style="margin:4px 0 8px">' + (/Windows/.test(j.relayReq.ua) ? "كمبيوتر ويندوز" : "جهاز") + " · " + (/Chrome/.test(j.relayReq.ua) ? "كروم" : "متصفح") + " · " + new Date(j.relayReq.at).getHours() + ":" + String(new Date(j.relayReq.at).getMinutes()).padStart(2, "0") + '</div><button type="button" class="btn" data-ztok="1" style="display:block;width:100%;padding:14px;border-radius:14px;font-size:16px">اعتماده (كمبيوتر المحل)</button></div>' : "") +
      (run ? '<div style="padding:14px;text-align:center"><b>' + (rOn ? "جاري الإرسال للهيئة عن طريق الوسيط…" : "بانتظار كمبيوتر المحل — يكون شغّال وكروم مفتوح") + "</b></div>" : ZT.busy ? '<div style="padding:14px;text-align:center"><b>جاري الاتصال بالهيئة…</b></div>' :
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn ghost" data-zt="test" style="' + bx + '">تجربة الربط</button><button type="button" class="btn' + (t && t.ok ? "" : " ghost") + '" data-zt="prod" style="' + bx + '">الربط الفعلي</button></div>' +
      (t && t.ok && !j.linked ? '<input id="ztOtp" inputmode="numeric" maxlength="6" placeholder="رمز OTP من بوابة فاتورة (6 أرقام)" style="width:100%;margin-top:8px;padding:12px;font-size:16px;text-align:center">' : "")) +
      '<div id="ztMsg" class="small" style="color:#c2410c;margin-top:6px"></div>' + ztRes(t, "التجربة") + (p ? ztRes(p, "الربط الفعلي") : "");
    if (c.__h !== h) { var ov = document.getElementById("ztOtp"); var keep = ov ? ov.value : ""; c.innerHTML = h; c.__h = h; var nv = document.getElementById("ztOtp"); if (nv && keep) nv.value = keep; }
    var n = j.relayReq ? 1 : j.linked ? (j.errs || []).length : ztErrs(p && !p.ok ? p : t);
    pvBadge(document.querySelector('[data-jx="z"]'), n);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-zt]"); if (!b || ZT.busy) return;
    var m = document.getElementById("ztMsg"), k = b.dataset.zt, body = {};
    if (k === "prod") {
      var t = ZT.d && ZT.d.test; if (!t || !t.ok) { if (m) m.textContent = "اضغط «تجربة الربط» أولاً، ولما تنجح يتفعّل الربط الفعلي."; return; }
      var o = document.getElementById("ztOtp"), v = o ? o.value.replace(/\D/g, "") : ""; if (v.length !== 6) { if (m) m.textContent = "اكتب رمز OTP من بوابة فاتورة (6 أرقام)."; if (o) o.focus(); return; }
      body.otp = v;
    }
    ZT.busy = true; ztDraw();
    fetch(k === "prod" ? "/api/zatca/onboard" : "/api/zatca/test", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).catch(function () { return null; })
      .then(function (j) { ZT.busy = false; if (!j || !j.ok) { ztLoad(); setTimeout(function () { var mm = document.getElementById("ztMsg"); if (mm) mm.textContent = "ما تم الاتصال، حاول مرة ثانية."; }, 400); return; } ztLoad(); });
  });
  /* owner 24 Nov: the ledger page itself tries to be the relay — it takes the queued ZATCA request and sends it from this phone/browser (Saudi internet); if the browser blocks it, ZATCA's answer is replaced by the reason */
  var ZR = { busy: false };
  function ztRelay() {
    if (ZR.busy) return; ZR.busy = true;
    fetch("/api/zrelay/next?v=page", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.job) return;
      var job = j.job;
      return fetch(job.url, { method: "POST", headers: job.headers, body: job.body, mode: "cors", credentials: "omit" })
        .then(function (z) { return z.text().then(function (t) { return { status: z.status, text: t }; }); })
        .catch(function (e) { return { status: 0, text: "المتصفح منع الاتصال بالهيئة من داخل الصفحة: " + (e && e.message || e) }; })
        .then(function (o) { return fetch("/api/zrelay/done?v=page", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: job.id, status: o.status, text: String(o.text).slice(0, 20000) }) }); })
        .then(function () { ZT.at = 0; });
    }).catch(function () { }).then(function () { ZR.busy = false; });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-ztok]"); if (!b) return; b.disabled = true;
    fetch("/api/zatca/approve", { method: "POST", credentials: "same-origin" }).then(function () { ZT.at = 0; ztLoad(); }).catch(function () { b.disabled = false; });
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-zterr]"); if (!b) return; b.disabled = true;
    fetch("/api/zatca/errseen", { method: "POST", credentials: "same-origin" }).then(function () { ZT.at = 0; ztLoad(); }).catch(function () { b.disabled = false; });
  });
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-zlf],[data-zlr],[data-zlo]"); if (!t) return; e.preventDefault();
    if (t.dataset.zlf) { ZL.f = ZL.f === t.dataset.zlf ? "all" : t.dataset.zlf; ztDraw(); }
    else if (t.dataset.zlr) { ZT.at = 0; ztLoad(); ztList(); }
    else if (t.dataset.zlo) { ZL.o = ZL.o === t.dataset.zlo ? "" : t.dataset.zlo; ztDraw(); }
  });
  function ztTick() { if (!document.body.classList.contains("sxOwn")) return; if (ZT.d && ZT.d.linked && Date.now() - ZL.at > (document.body.classList.contains("jxZ") ? 30000 : 120000)) ztList(); var d = ZT.d, run = d && ((d.test && d.test.run) || (d.prod && d.prod.run)); if (Date.now() - ZT.at > (run && document.body.classList.contains("jxZ") ? 5000 : 60000)) ztLoad(); }

  /* owner 24 Nov: «الجرد» in the bottom bar, between «الكاشير» and «نقاط البيع» */
  function jcNav() {
    var w = document.querySelector("nav.tabs .wrap"), pt = document.getElementById("posTab"); if (!w || !pt) return;
    var b = document.getElementById("jcNavB");
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "jcNavB"; b.setAttribute("role", "tab"); b.innerHTML = '<span class="i">📋</span>الجرد';
      b.addEventListener("click", function (e) { e.stopPropagation(); if (JC.on) return; jcOpen(); jcLoad();       }); }
    if (pt.previousSibling !== b) w.insertBefore(b, pt);
    /* owner 24 Nov: the ledger's own tab code keeps re-marking its tab every 0.7 s; fighting it made the bar flicker — the Jard highlight is done in CSS instead */
    if (b.getAttribute("aria-selected") !== "false") b.setAttribute("aria-selected", "false");
    if (!w.__jc) { w.__jc = 1; w.addEventListener("click", function (e) { var x = e.target.closest && e.target.closest("button"); if (x && x.id !== "jcNavB" && JC.on) jcClose(); }, true); }
  }

  /* owner 24 Nov: items taken off a sale before it was saved (line deleted, quantity lowered, basket emptied) — red counter on «نقاط البيع», list inside its card, «شفته» clears one */
  var PV = { at: 0, d: null, e: null, busy: false };
  function pvLoad() {
    if (PV.busy || !document.body.classList.contains("sxOwn")) return; PV.busy = true;
    fetch("/api/pos/itemlog", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) PV.e = j; }).catch(function () { }).then(function () { return fetch("/api/pos/voids", { credentials: "same-origin", cache: "no-store" }); }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { PV.d = j; pvDraw(); } }).catch(function () { }).then(function () { PV.busy = false; PV.at = Date.now(); });
  }
  function pvBadge(el, n) {
    if (!el) return; var b = el.querySelector(".pvB");
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("b"); b.className = "pvB"; b.style.cssText = "position:absolute;top:2px;inset-inline-end:6px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#c2410c;color:#fff;font-size:12px;line-height:20px;text-align:center"; if (getComputedStyle(el).position === "static") el.style.position = "relative"; el.appendChild(b); }
    if (b.textContent !== String(n)) b.textContent = n;
  }
  /* owner 2 Dec: follow-up card for cashier price/name edits, same look as «متابعة الجرد» — start of today's edits, live status (now editing / stopped, 5 minutes), last edit and who, colored tiles */
  function plHtml() {
    var L = ((PV.e && PV.e.list) || []).filter(function (x) { return (x.k === "price" || x.k === "name") && x.at; }); if (!L.length) return "";
    var td = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), T = L.filter(function (x) { return x.day === td; });
    var last = L.reduce(function (m, x) { return x.at > m.at ? x : m; }, L[0]), t12 = function (a) { var d = new Date(a + 3 * 3600e3), h = d.getUTCHours(); return (h % 12 || 12) + ":" + String(d.getUTCMinutes()).padStart(2, "0") + (h < 12 ? " ص" : " م"); };
    var ago = function (ms) { var m = Math.floor(ms / 60000); if (m < 1) return "أقل من دقيقة"; if (m < 60) return m + " د"; var h = Math.floor(m / 60); return h < 24 ? h + " س" : Math.floor(h / 24) + " يوم"; };
    var live = Date.now() - last.at < 5 * 60000, row = function (a, b, c) { return '<div style="display:flex;justify-content:space-between;margin:4px 0;font-size:15px"><span' + (c ? ' style="color:' + c + ';font-weight:700"' : "") + ">" + a + "</span><b" + (c ? ' style="color:' + c + '"' : "") + ">" + b + "</b></div>"; };
    var h = '<div style="border:1px solid var(--line,#e5e7eb);border-radius:18px;padding:14px;margin:0 0 12px"><h3 style="margin:0 0 8px">💲 متابعة تعديل الأسعار</h3>';
    if (T.length) { var st = T.reduce(function (m, x) { return x.at < m ? x.at : m; }, T[0].at), sd = new Date(st + 3 * 3600e3); h += row("بدأ تعديل الأسعار", sd.getUTCDate() + "/" + (sd.getUTCMonth() + 1) + " · " + t12(st), "#1d4ed8"); }
    h += '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;font-weight:700;font-size:17px;color:' + (live ? "#15803d" : "#b91c1c") + '"><span style="width:12px;height:12px;border-radius:50%;background:' + (live ? "#16a34a" : "#dc2626") + '"></span>' + (live ? "الآن يعدّل" : "متوقف") + " · آخر تعديل قبل " + ago(Date.now() - last.at) + "</div>";
    h += row("آخر تعديل", t12(last.at) + " · " + esc(last.u || ""));
    if (T.length) {
      var np = T.filter(function (x) { return x.k === "price"; }).length, nn = T.length - np, us = {}; T.forEach(function (x) { us[x.u] = (us[x.u] || 0) + 1; });
      var K = function (t, v, c) { return '<div style="background:#f4f3ee;border-radius:10px;padding:8px 10px"><div class="small muted">' + t + '</div><b style="font-size:20px;display:block;color:' + c + '">' + v + "</b></div>"; };
      h += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">' + K("تعديلات اليوم", T.length, "#15803d") + K("أسعار", np, "#1d4ed8") + K("أسماء", nn, "#7c3aed")
        + '<div style="background:#f4f3ee;border-radius:10px;padding:8px 10px"><div class="small muted">العمال</div><b style="font-size:14px;line-height:1.6;display:block">' + Object.keys(us).map(function (u, i) { return '<span style="color:' + ["#15803d", "#7c3aed", "#0369a1", "#c2410c", "#be185d"][i % 5] + '">' + esc(u) + " " + us[u] + "</span>"; }).join(" · ") + "</b></div></div>";
    }
    return h + "</div>";
  }
  function pvDraw() {
    var j = PV.d; if (!j) return; var n = j.unseen || 0;
    /* owner 26 Nov («وش علاقتها بالمبيعات»): cashier item edits (price / name / new item) live in «الأسعار» with their own counter; «المبيعات» keeps only the items taken off a sale */
    pvBadge(document.getElementById("posTab"), n); pvBadge(document.querySelector('#sxV [data-sxv="h|sales"]'), n);
    pvBadge(document.querySelector('#sxV [data-sxv="h|prices"]'), (PV.e && PV.e.unseen) || 0);
    var pz = document.getElementById("pzCard"); if (pz) { var pl = document.getElementById("plBox"); if (!pl) { pl = document.createElement("div"); pl.id = "plBox"; } if (pl.parentNode !== pz) pz.insertBefore(pl, pz.firstChild); var plh = plHtml(); if (pl.__h !== plh) { pl.innerHTML = plh; pl.__h = plh; } var ib = document.getElementById("ilBox"); if (!ib) { ib = document.createElement("div"); ib.id = "ilBox"; } if (ib.parentNode !== pz) pz.insertBefore(ib, pz.firstChild); var ih = ilHtml(); if (ib.__h !== ih) { ib.innerHTML = ih; ib.__h = ih; } }
    var card = document.getElementById("posSgCard"); if (!card) return;
    var box = document.getElementById("pvBox"); if (!box) { box = document.createElement("div"); box.id = "pvBox"; card.insertBefore(box, card.firstChild); }
    var L = (j.list || []).filter(function (x) { return !x.seen; }).slice(0, 40), K = { del: "حذف صنف من فاتورة", dec: "نقّص كمية صنف من فاتورة", clr: "حذف فاتورة", xw: "إيصال تحويل فيه ملاحظات", pay: "تعديل طريقة دفع فاتورة", xs: "تبديل ناقص" };
    var h = !L.length ? "" : '<div style="border:2px solid #c2410c;border-radius:14px;padding:10px;margin:0 0 12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px"><b style="color:#c2410c">' + (L.some(function (x) { return x.kind === "xs"; }) ? "تنبيهات" : "حذوفات قبل الحفظ") + ' (' + L.length + ')</b><button type="button" class="btn sm ghost" data-pvall="1">شفتها كلها</button></div>' +
      L.map(function (x) { var d = x.day.split("-"), dd = (+d[2]) + "/" + (+d[1]); return '<div style="padding:8px 2px;border-top:1px solid var(--line,#e5e7eb)"><div style="display:flex;justify-content:space-between;gap:8px"><b>' + esc(x.u) + " · " + (K[x.kind] || "حذف") + '</b><b style="color:#c2410c">' + Number(x.amt).toFixed(2) + '</b></div><div class="small muted">' + dd + " · " + String(x.t || "").slice(0, 5) + " · " + (x.br === "del" ? "التوصيل" : "المبيعات") + '</div><div class="small">' + x.lines.map(function (l) { return esc(l[1]) + " × " + l[3]; }).join("، ") + '</div><button type="button" class="btn sm ghost" data-pvseen="' + esc(x.id) + '" style="margin-top:6px">شفته</button></div>'; }).join("") + "</div>";
    if (box.__h !== h) { box.innerHTML = h; box.__h = h; }
  }
  /* owner 25 Nov: item edits made by cashiers from the POS (name / price / new item) — applied at once; here the owner sees who changed what, as a red counter */
  function ilHtml() {
    var L = ((PV.e && PV.e.list) || []).filter(function (x) { return !x.seen; }).slice(0, 40); if (!L.length) return "";
    var K = { price: "تغيير سعر", name: "تغيير اسم", "new": "صنف جديد" };
    return '<div style="border:2px solid #c2410c;border-radius:14px;padding:10px;margin:0 0 12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px"><b style="color:#c2410c">تعديلات الأصناف من الكاشير (' + L.length + ')</b><button type="button" class="btn sm ghost" data-ilall="1">شفتها كلها</button></div>' +
      L.map(function (x) {
        var d = String(x.day || "").split("-"), dd = (+d[2]) + "/" + (+d[1]);
        var ch = x.k === "price" ? esc(x.n0) + ": " + Number(x.p0).toFixed(2) + " ← <b>" + Number(x.p1).toFixed(2) + "</b>" : x.k === "name" ? esc(x.n0) + " ← <b>" + esc(x.n1) + "</b>" : "<b>" + esc(x.n1) + "</b> · " + Number(x.p1).toFixed(2) + (x.ws ? ' · <b style="color:#c2410c">جملة ×' + esc(x.ws.n) + " بدون حبة مسجلة (" + esc(x.ws.pc) + ")</b>" : " · تكلفته تُضاف");
        return '<div style="padding:8px 2px;border-top:1px solid var(--line,#e5e7eb)"><div style="display:flex;justify-content:space-between;gap:8px"><b>' + esc(x.u) + " · " + (K[x.k] || "") + '</b><span style="display:flex;gap:6px">' + (x.k === "new" ? '<button type="button" class="btn sm ghost danger" data-ilundo="' + esc(x.id) + '">أرجعه</button>' : "") + '<button type="button" class="btn sm ghost" data-ilseen="' + esc(x.id) + '">شفته</button></span></div><div class="small muted">' + dd + " · " + String(x.t || "").slice(0, 5) + " · " + (x.br === "del" ? "التوصيل" : "المبيعات") + " · " + esc(x.code) + '</div><div class="small">' + ch + "</div></div>";
      }).join("") + "</div>";
  }
  document.addEventListener("click", function (e) {
    var ub = e.target.closest && e.target.closest("[data-ilundo]"); if (ub) { if (!confirm("ترجّع هذا الصنف؟ ينشال من نقاط البيع")) return; ub.disabled = true; fetch("/api/pos/itemlog/undo", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: ub.dataset.ilundo }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) { ub.disabled = false; alert(j && j.err === "notnew" ? "الصنف مسجل من قبل، ما ينشال من هنا" : "ما تم، جرّب مرة ثانية"); return; } PV.at = 0; pvLoad(); }).catch(function () { ub.disabled = false; }); return; }
    var b = e.target.closest && e.target.closest("[data-ilseen],[data-ilall]"); if (!b) return;
    var body = b.dataset.ilall ? { all: 1 } : { id: b.dataset.ilseen }; b.disabled = true;
    fetch("/api/pos/itemlog/seen", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function () { PV.at = 0; pvLoad(); }).catch(function () { b.disabled = false; });
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-pvseen],[data-pvall]"); if (!b) return;
    var body = b.dataset.pvall ? { all: 1 } : { id: b.dataset.pvseen }; b.disabled = true;
    fetch("/api/pos/voids/seen", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function () { PV.at = 0; pvLoad(); }).catch(function () { b.disabled = false; });
  });
  function pvTick() { if (Date.now() - PV.at > 30000) pvLoad(); else pvDraw(); }

  /* owner 30 Nov («ابن الان»): the cashier's bottom bar = الدرج | الأصناف | الموردون والمصروفات | المزيد. The top squares of the cashier screen (sxCl) are split by group:
     الدرج = الدرج، الموازنات، السندات، عملاء التوصيل · الأصناف = الجرد، تعديل الأسعار، الأسعار، الصلاحية، المخزون، الملصقات · الموردون والمصروفات = الموردون، المصروف، خصومات الشركات · المزيد = المكافآت + نقاط البيع.
     The ledger asks «أنت مين؟» once when it opens; فوزي and محمد اليمني work on المبيعات only (no branch question). Staff only — the owner's screen is untouched. */
  var NB = { g: "D", who: 0, sel: 0, css: null }, SALES_ONLY = ["فوزي", "محمد اليمني"];
  var NBH = { D: ["xp", "sk", "as", "ib", "exp", "sup", "dsc", "nbx-jc", "nbx-sl", "nbx-lb", "nbx-sh", "nbx-pr"], I: ["drw", "mon", "rcpt", "dc", "exp", "sup", "dsc"], V: ["drw", "mon", "rcpt", "dc", "xp", "sk", "as", "ib", "nbx-jc", "nbx-sl", "nbx-lb", "nbx-sh", "nbx-pr"] }; /* owner 9 Dec (redundant squares go): «باركود داخلي» was shown in all three sections; it is an items tool, so it stays under الأصناف only */
  function nbStaff() { try { return typeof S !== "undefined" && !S.owner && !!S.permsReady && !!S.me; } catch (e) { return false; } }
  function nbCss() {
    if (NB.css) return; NB.css = document.createElement("style");
    var c = 'body.nbOn nav.tabs #posTab,body.nbOn nav.tabs #jcNavB,body.nbOn nav.tabs [data-go="rew"]{display:none!important}'
      + 'body.nbI nav.tabs [data-go="close"][aria-selected=true],body.nbV nav.tabs [data-go="close"][aria-selected=true]{color:var(--muted)!important;background:none!important}'
      + 'body.nbI nav.tabs #itNavB,body.nbV nav.tabs #vNavB,body.nbM nav.tabs #moreNavB{color:var(--brand)!important;background:var(--brand-soft)!important}'
      + 'body.nbOn #cwMenu [data-lbopen],body.nbOn #cwMenu [data-cwsl]{display:none!important}#cwMenu>[data-k=x]{display:none!important}'
      + '#moreBox{display:none}body.nbM #moreBox{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}#moreBox button{min-height:68px;border-radius:14px;font-size:15px;font-weight:800;position:relative}';
    ["D", "I", "V"].forEach(function (g) { c += NBH[g].map(function (k) { return 'body.nb' + g + ' #sxCl [data-sx3="sxCl|' + k + '"]'; }).join(",") + '{display:none!important}'; });
    NB.css.textContent = c; document.head.appendChild(NB.css);
  }
  function nbBtn(id, ico, txt, after, w) {
    var b = document.getElementById(id);
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = id; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", "false"); b.style.position = "relative"; b.innerHTML = '<span class="i">' + ico + '</span>' + txt; b.__new = 1; }
    if (after) { if (after.nextSibling !== b) after.parentNode.insertBefore(b, after.nextSibling); } else if (b.parentNode !== w || w.lastChild !== b) w.appendChild(b);
    return b;
  }
  function nbGo(g) { NB.g = g; nbBody(); }
  function nbBody() { var c = document.body.classList; ["D", "I", "V", "M"].forEach(function (x) { c.toggle("nb" + x, NB.g === x); }); }
  function nbNav() {
    var on = nbStaff(), cl = document.body.classList; cl.toggle("nbOn", on);
    var w = document.querySelector("nav.tabs .wrap"), c = w && w.querySelector('[data-go="close"]'); if (!w || !c) return;
    if (!on) { ["itNavB", "vNavB", "moreNavB"].forEach(function (i) { var e = document.getElementById(i); if (e) e.hidden = true; }); return; }
    var tn = c.lastChild; if (tn && tn.nodeType === 3 && tn.nodeValue !== "الدرج") tn.nodeValue = "الدرج";
    var it = nbBtn("itNavB", "📦", "الأصناف", c, w), vb = nbBtn("vNavB", "🚚", "الموردون والمصروفات", it, w), mo = nbBtn("moreNavB", "➕", "المزيد", null, w);
    [it, vb, mo].forEach(function (b) { b.hidden = false; });
    if (it.__new) { it.__new = 0;
      it.addEventListener("click", function () { nbGo("I"); try { if (S.tab !== "close") go("close"); } catch (e) { } setTimeout(function () { var t = document.querySelector('#sxCl [data-sx3="sxCl|xp"]'); if (t) t.click(); }, 150); try { window.scrollTo({ top: 0 }); } catch (e) { } }); }
    if (vb.__new) { vb.__new = 0; vb.addEventListener("click", function () { nbGo("V"); try { go("supexp"); window.scrollTo({ top: 0 }); } catch (e) { } }); }
    if (mo.__new) { mo.__new = 0; mo.addEventListener("click", function () { nbGo("M"); try { go("rew"); window.scrollTo({ top: 0 }); } catch (e) { } }); }
    if (!w.__nb) { w.__nb = 1; w.addEventListener("click", function (e) { var x = e.target.closest && e.target.closest("button"); if (x && x.getAttribute("data-go") === "close") { nbGo("D");
      /* 9 Dec: from «الأصناف» (الصلاحية، المخزون، الأسعار، باركود داخلي) a tap on «الدرج» did nothing — that screen stayed open, so the bar went back to «الأصناف» by itself and the cashier refreshed the page to get out (diag bbx). The drawer's own square is opened, the way «الأصناف» opens الصلاحية */
      try { var cw0 = (document.getElementById("tab-close") || {}).dataset; cw0 = cw0 && cw0.cw; if (S.tab === "close" && (cw0 === "xp" || cw0 === "sk" || cw0 === "as" || cw0 === "ib")) { var d0 = document.querySelector('#sxCl [data-sx3="sxCl|drw"]'); if (d0) d0.click(); nbGo("D"); try { window.scrollTo({ top: 0 }); } catch (z) { } } } catch (z) { } } }, true); }
    /* the group follows where the cashier really is */
    try {
      if (S.tab === "rew") { if (NB.g !== "M") nbGo("M"); }
      else if (S.tab === "exp" || S.tab === "sup") { if (NB.g !== "V") nbGo("V"); }
      else if (S.tab === "close") { var cw = (document.getElementById("tab-close") || {}).dataset; cw = cw && cw.cw; if (cw === "xp" || cw === "sk" || cw === "as" || cw === "ib") { if (NB.g !== "I") nbGo("I"); } else if (NB.g === "M" || (NB.g === "V" && S.tab === "close" && !window.__nbVk)) nbGo("D"); }
      else if (NB.g === "M") nbGo("D");
    } catch (e) { }
    nbBody();
    /* 9 Dec: the three counts behind the «الأصناف» badge are refreshed every 5 s, not on every tick — the expiry count walks all 1,759 expiry records (it was run every second, and 7 times a second while the page starts) */
    if (!(Date.now() - (NB.cAt || 0) < 5000)) { var n1 = 0, n2 = 0, n3 = 0, okN = 0; tk("nb.xp", function () { n1 = cwXpList().length || 0; okN++; }); tk("nb.sk", function () { n2 = skWarnN() || 0; okN++; }); tk("nb.lb", function () { n3 = lbCount() || 0; okN++; }); NB.cN = okN === 3 ? n1 + n2 + n3 : 0; if (okN === 3) NB.cAt = Date.now(); }
    pvBadge(it, NB.cN || 0);
  }
  function nbMore() {
    var R = document.getElementById("tab-rew"); if (!R || document.getElementById("moreBox")) return;
    var d = document.createElement("div"); d.id = "moreBox";
    d.innerHTML = '<button type="button" class="btn" data-more="rew">🎁 المكافآت</button><button type="button" class="btn ghost" data-more="pos">🖥️ نقاط البيع</button>';
    R.insertBefore(d, R.firstChild);
    d.addEventListener("click", function (e) { var x = e.target.closest && e.target.closest("[data-more]"); if (x && x.dataset.more === "pos") location.href = "/pos/"; });
  }
  /* extra squares on the cashier screen: الجرد، تعديل الأسعار، الملصقات (الأصناف) */
  function nbTiles() {
    var cl = document.getElementById("sxCl"); if (!cl || !nbStaff()) return;
    var ref = cl.querySelector(".btn"); if (!ref) return;
    [["xw", "مستودع الإكسبير"], ["lb", "الملصقات"], ["sl", "تعديل الأسعار"], ["jc", "الجرد"]].forEach(function (x) {
      var e = cl.querySelector('[data-nbx="' + x[0] + '"]');
      if (x[0] === "sl" && !(typeof can === "function" && can("close"))) { if (e) e.remove(); return; }
      if (!e) { e = document.createElement("button"); e.type = "button"; e.className = ref.className.replace(/\b(on|cur|sel|f)\b/g, "").trim(); e.setAttribute("data-nbx", x[0]); e.setAttribute("data-sx3", "sxCl|nbx-" + x[0]); e.textContent = x[1]; cl.insertBefore(e, cl.firstChild); }
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-nbx]"); if (!b) return; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    var k = b.getAttribute("data-nbx");
    try { if (k === "jc") { if (!JC.on) { jcOpen(); jcLoad(); } } else if (k === "lb") lbOpen(); else if (k === "sl") document.getElementById("slListBtn").click(); else if (k === "xw") { if (typeof xStoreGo === "function") xStoreGo(); } } catch (x) { }
  }, true);
  function nbMenu() {
    var M = document.getElementById("cwMenu"); if (!M) return;
    var cu = ""; try { cu = curCashier(); } catch (e) { }
    var so = SALES_ONLY.indexOf(cu) >= 0;
    for (var i = 0; i < M.children.length; i++) { var el = M.children[i], k = (so && (el.matches("[data-cwsh]") || (el.tagName === "H2" && (el.textContent || "").indexOf("أي درج") >= 0))) ? "x" : ""; if ((el.getAttribute("data-k") || "") !== k) { if (k) el.setAttribute("data-k", k); else el.removeAttribute("data-k"); } }
    if (!M.__nbmo && window.MutationObserver) { M.__nbmo = 1; new MutationObserver(function () { try { nbMenu(); } catch (e) { } }).observe(M, { childList: true }); }
  }
  function nbWho() {
    if (NB.who || typeof S === "undefined") return;
    if (S.owner || !S.db || !S.permsReady || !S.me || !S.settings || !(S.settings.cashiers || []).length) return;
    if (typeof whoAmI !== "function" || typeof whoNames !== "function") return;
    NB.who = 1; try { var asked = 0; try { asked = +sessionStorage.getItem('who-at') > 0 } catch (x) { } /* owner 3 Dec: asked once when the app is opened, not again on every reload */ if (!asked && whoNames().length >= 2) whoAmI(true); } catch (e) { }
  }
  function nbSales() {
    if (typeof S === "undefined" || S.owner || !S.me || NB.sel > Date.now() - 3000) return;
    var cu = "", sh = ""; try { cu = curCashier(); sh = curShift(); } catch (e) { return; }
    if (SALES_ONLY.indexOf(cu) < 0 || sh === "مبيعات") return;
    NB.sel = Date.now(); try { fwSel("cShift", "مبيعات"); cwRender(); } catch (e) { }
  }
  function tick() { try { tab(); } catch (e) { } try { sales(); } catch (e) { } try { svTick(); } catch (e) { } try { plxTick(); } catch (e) { } try { (function () { pluLoad(false); })(); } catch (e) { } try { jdxTick(); } catch (e) { } try { jcTick(); } catch (e) { } try { jcNav(); } catch (e) { } try { pvTick(); } catch (e) { } try { ztTick(); } catch (e) { } try { nbCss(); } catch (e) { } try { nbNav(); } catch (e) { } try { nbMore(); } catch (e) { } try { nbTiles(); } catch (e) { } try { nbMenu(); } catch (e) { } try { nbWho(); } catch (e) { } try { nbSales(); } catch (e) { } }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tick); else tick();
  setInterval(tick, 1000); tick(); var tk0 = setInterval(tick, 150); setTimeout(function () { clearInterval(tk0); }, 8000);
  /* 2 Dec: taking a photo no longer leaves the page. The phone's own camera app (file input with capture) makes Android restart the web app, so the open invoice screen and the photo were lost («الجوال ما يحفظ»). Every capture input now opens the camera INSIDE the page, like the barcode scanner, and hands the photo back to the same input; if the camera can't open, the native way is used as before. */
  (function () {
    var ST = null, SKIP = false;
    function stop() { if (ST) { try { ST.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } ST = null; } var o = document.getElementById("ccOv"); if (o) o.remove(); }
    function open(inp) {
      /* invoices / documents keep full detail (small print); only product photos use the lighter size */ var DOC = !(inp.hasAttribute("data-asph") || inp.id === "jcPhF" || inp.id === "jdPhF");
      var o = document.createElement("div"); o.id = "ccOv"; o.style.cssText = "position:fixed;inset:0;z-index:100000;background:#000;display:flex;flex-direction:column";
      o.innerHTML = '<video id="ccV" playsinline muted autoplay style="flex:1;min-height:0;width:100%;object-fit:cover;background:#000"></video><div style="display:flex;gap:10px;padding:12px;background:#000"><button type="button" id="ccX" class="btn ghost" style="flex:1;font-size:18px">إلغاء</button><button type="button" id="ccS" class="btn" style="flex:2;font-size:20px;font-weight:800">📸 التقط</button></div>';
      document.body.appendChild(o);
      navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: DOC ? 1920 : 1280 }, height: { ideal: DOC ? 1080 : 720 } }, audio: false }).then(function (s) {
        ST = s; var v = document.getElementById("ccV"); if (!v) { stop(); return; } v.srcObject = s; v.play().catch(function () { });
        document.getElementById("ccX").onclick = stop;
        document.getElementById("ccS").onclick = function () {
          var w = v.videoWidth, h = v.videoHeight; if (!w || !h) return; var k = Math.min(1, (DOC ? 1800 : 1280) / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
          c.toBlob(function (b) { try { c.width = 0; c.height = 0; v.srcObject = null; } catch (e) { } if (!b) return; try { var f = new File([b], "photo-" + Date.now() + ".jpg", { type: "image/jpeg" }), dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; stop(); jm("ccOk"); inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) { stop(); SKIP = true; inp.click(); SKIP = false; } }, "image/jpeg", DOC ? 0.9 : 0.86);
        };
      }).catch(function () { stop(); SKIP = true; inp.click(); SKIP = false; });
    }
    document.addEventListener("click", function (e) {
      var t = e.target; if (SKIP || !t || t.tagName !== "INPUT" || t.type !== "file" || !t.hasAttribute("capture") || !/image/.test(t.accept || "image")) return;
      if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) || typeof DataTransfer === "undefined") return;
      /* barcode step of the invoice wizard: read it LIVE (like the stocktake) instead of photo + heavy decode, which froze the page ~16 s on this phone and made it restart */
      if (t.hasAttribute("data-slpbc") && window.liveScan && document.querySelector("[data-wzbcin]")) {
        e.preventDefault(); e.stopPropagation(); jm("lsOpen");
        var ov = document.getElementById("lsOv"); if (ov) ov.remove();
        ov = document.createElement("div"); ov.id = "lsOv"; ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:#000;display:flex;flex-direction:column;justify-content:center;padding:12px";
        ov.innerHTML = '<div id="lsH" style="color:#fff"></div><button type="button" id="lsX" class="btn ghost" style="margin-top:14px;font-size:18px">إلغاء</button>';
        document.body.appendChild(ov);
        var stp = window.liveScan(document.getElementById("lsH"), function (code) {
          jm("lsOk"); var o2 = document.getElementById("lsOv"); if (o2) o2.remove();
          var i = document.querySelector("[data-wzbcin]"), b = document.querySelector('[data-wz^="bctype:"]');
          if (i && b) { i.value = code; b.click(); }
        });
        document.getElementById("lsX").onclick = function () { try { if (stp) stp(); } catch (x) { } var o3 = document.getElementById("lsOv"); if (o3) o3.remove(); };
        return;
      }
      jm("ccOpen"); e.preventDefault(); e.stopPropagation(); open(t);
    }, true);
  })();
})();

/* owner 28 Dec («ابنه»): «النواقص» في الأصناف — كل مندوب ونواقصه، والعامل يتأكد من الرف ويكتب السبب فيصير الصنف «مجرود»، وإرسال الطلب للمندوب صورة وتحتها كتابة */
(function () {
  var D = null, open = false, sup = "", pick = false, CATS = ["كماليات", "مواد غذائية", "حلويات"], FD = { t: "", q: "", r: [] }, ft = 0, ed = "", at = 0, busy = false, Q = {}, X = {}, rp = "", F = { qty: "", why: "" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(s) { return String(s == null ? "" : s).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/٫/g, ".").replace(/[^0-9.]/g, ""); }
  function say(t) { try { toast(t); } catch (e) { alert(t); } }
  /* owner 29 Dec («ما نطلبه الحين» ثم «ليش ما يكون بالجميع»): an item left out of the order is kept in the ledger, so every phone sees it, until the list is sent; then it comes back for the next order */
  var XP = 0, XT = 0, E = {}, pe = "", PF = { c: "", s: "" }, qt = {};
  /* owner 31 Dec («كيف عدد الاصناف ولا هي موجودة كلها»): a long order arrived cut (228 items, the message ended inside item 56): the phone cuts a shared text at about 4,000 bytes. A long message now goes in parts, each well under that; the next part waits for one tap */
  function shParts(text) {
    var bytes = function (t) { try { return new TextEncoder().encode(t).length; } catch (e) { return unescape(encodeURIComponent(t)).length; } }, LIM = 3000;
    if (bytes(text) <= LIM) return [text];
    var L = text.split("\n"), head = L[0], P = [], cur = [];
    L.slice(1).forEach(function (l) { if (cur.length && bytes(cur.concat(l).join("\n")) > LIM - 160) { P.push(cur); cur = []; } cur.push(l); }); if (cur.length) P.push(cur);
    return P.map(function (c, i) { return head + "\n(الرسالة " + (i + 1) + " من " + P.length + ")\n" + c.join("\n"); });
  }
  /* owner 31 Dec («ملف واحد»): a long order goes as one PDF file — every item, in pages — with a short line of text. Pages are drawn here (Arabic needs no font file that way) and put in the file as pictures. A phone that cannot share a file gets the messages in parts as before */
  function shPdf(text) {
    var L = text.split("\n"), title = L[0].replace(/[:،]\s*$/, ""), cnt = L[1] && /^عدد/.test(L[1]) ? L[1] : "", rows = L.slice(cnt ? 2 : 1).filter(function (l) { return l.trim(); }).map(function (l) { var m = /^(\d+)- ([\s\S]*) : ([^:]*)$/.exec(l); return m ? [m[1], m[2].trim(), m[3].trim()] : ["", l, ""]; });
    var W = 1240, H = 1754, M = 60, FS = 28, LH = 38, F = "'Noto Sans Arabic','Noto Naskh Arabic',Tahoma,Arial,sans-serif", cv = document.createElement("canvas"); cv.width = W; cv.height = H; var g = cv.getContext("2d"); g.direction = "rtl";
    var qW = 450, nW = 70, nameW = W - 2 * M - qW - nW - 30, font = function (b) { g.font = (b ? "700 " : "400 ") + FS + "px " + F; };
    var wrap = function (t, w) { font(1); var ws = String(t).split(/\s+/), out = [], cur = ""; ws.forEach(function (x) { var y = cur ? cur + " " + x : x; if (cur && g.measureText(y).width > w) { out.push(cur); cur = x; } else cur = y; }); if (cur) out.push(cur); return out.length ? out : [""]; };
    var R = rows.map(function (r) { var a = wrap(r[1], nameW), b = wrap(r[2], qW - 20); return { n: r[0], a: a, b: b, h: Math.max(a.length, b.length) * LH + 8 }; });
    var top = 170, bot = H - 70, pages = [[]], y = top; R.forEach(function (r) { if (y + r.h > bot && pages[pages.length - 1].length) { pages.push([]); y = top; } pages[pages.length - 1].push(r); y += r.h; });
    var jpg = pages.map(function (P, pi) {
      g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.fillStyle = "#1f6f54"; g.fillRect(0, 0, W, 120); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "right"; g.font = "700 36px " + F; g.fillText(title, W - M, 44); g.font = "400 26px " + F; g.fillText(cnt, W - M, 92); g.textAlign = "left"; g.fillText("صفحة " + (pi + 1) + " من " + pages.length, M, 92);
      var yy = top; P.forEach(function (r, i) { if (i % 2 === 0) { g.fillStyle = "#f3f6f4"; g.fillRect(M - 10, yy, W - 2 * M + 20, r.h); } g.fillStyle = "#222"; g.textAlign = "right"; g.font = "400 " + FS + "px " + F; g.fillStyle = "#777"; g.fillText(r.n, W - M, yy + 4 + LH / 2); g.fillStyle = "#111"; font(1); r.a.forEach(function (t, k) { g.fillText(t, W - M - nW, yy + 4 + LH / 2 + k * LH); }); g.fillStyle = "#1f6f54"; g.textAlign = "left"; r.b.forEach(function (t, k) { g.fillText(t, M, yy + 4 + LH / 2 + k * LH); }); yy += r.h; });
      var d = atob(cv.toDataURL("image/jpeg", 0.72).split(",")[1]), u = new Uint8Array(d.length); for (var i = 0; i < d.length; i++) u[i] = d.charCodeAt(i); return u;
    });
    var parts = [], off = [], len = 0, put = function (x) { var u = typeof x === "string" ? new Uint8Array(x.split("").map(function (c) { return c.charCodeAt(0) & 255; })) : x; parts.push(u); len += u.length; }, obj = function (n, body) { off[n] = len; put(n + " 0 obj\n" + body + "\nendobj\n"); };
    put("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"); var n = jpg.length, kids = []; for (var i = 0; i < n; i++) kids.push((3 + i * 3) + " 0 R");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>"); obj(2, "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + n + " >>");
    jpg.forEach(function (u, i) { var p = 3 + i * 3, c = "q 595 0 0 842 0 0 cm /Im0 Do Q"; obj(p, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 " + (p + 2) + " 0 R >> >> /Contents " + (p + 1) + " 0 R >>"); obj(p + 1, "<< /Length " + c.length + " >>\nstream\n" + c + "\nendstream"); off[p + 2] = len; put((p + 2) + " 0 obj\n<< /Type /XObject /Subtype /Image /Width " + W + " /Height " + H + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + u.length + " >>\nstream\n"); put(u); put("\nendstream\nendobj\n"); });
    var total = 3 + n * 3, xr = len, x = "xref\n0 " + total + "\n0000000000 65535 f \n"; for (var k = 1; k < total; k++) x += ("0000000000" + off[k]).slice(-10) + " 00000 n \n"; put(x + "trailer\n<< /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xr + "\n%%EOF\n");
    return { blob: new Blob(parts, { type: "application/pdf" }), pages: n, items: rows.length, note: title + (cnt ? " — " + cnt : "") };
  }
  window.shPdf = shPdf;
  function shareLong(text) {
    /* owner 31 Dec («ابي اي طلبية تكون بي دي اف نفس هذي»): every order, short or long, goes as the PDF file; text is only for a phone that cannot share a file */
    try { var f = shPdf(text), file = new File([f.blob], "طلبية أسواق طيبة.pdf", { type: "application/pdf" }); if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: f.note + " — في الملف المرفق" }); } catch (e) { }
    var P = shParts(text); if (P.length < 2) return navigator.share({ text: text });
    return shareParts(P);
  }
  function shareParts(P) {
    return new Promise(function (ok, no) {
      var i = 0, ov = document.createElement("div"); ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.82);display:none;flex-direction:column;justify-content:center;gap:14px;padding:18px";
      document.body.appendChild(ov);
      var end = function (f, v) { if (ov.parentNode) ov.remove(); f(v); };
      var ask = function () { ov.style.display = "flex"; ov.innerHTML = '<div style="background:#fff;color:#222;border-radius:16px;padding:18px;text-align:center;font-weight:700;font-size:18px;line-height:1.8">انرسلت الرسالة ' + i + " من " + P.length + '<br><span style="font-weight:400;font-size:15px">الطلبية طويلة فتنرسل على ' + P.length + ' رسائل، كلها لنفس المحادثة</span></div><button type="button" class="btn" data-shnx="1" style="height:58px;font-size:19px;font-weight:800;background:#1f9d55;border-color:#1f9d55;color:#fff">أرسل الرسالة ' + (i + 1) + " من " + P.length + '</button><button type="button" class="btn ghost" data-shnx="0" style="height:46px;font-size:16px;background:#fff">إلغاء الباقي</button>'; };
      var go = function () { ov.style.display = "none"; navigator.share({ text: P[i] }).then(function () { i++; if (i >= P.length) end(ok); else ask(); }).catch(function (e) { if (i === 0) end(no, e); else ask(); }); };
      ov.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-shnx]"); if (!b) return; e.preventDefault(); e.stopPropagation(); if (b.getAttribute("data-shnx") === "1") go(); else { say("ما اكتملت الطلبية — انرسل " + i + " من " + P.length + " فقط، وما تسجلت كمرسلة"); end(no, new Error("part")); } }, true);
      go();
    });
  }
  function nk(c) { return String(c == null ? "" : c).replace(/\D/g, "").replace(/^0+/, ""); }
  function setSkip(j) { X = {}; ((j && j.skip) || []).forEach(function (k) { X[k] = 1; }); E = (j && j.qe) || {}; }
  function me0() { return (S.xId || {}).emp || ""; }
  function shared(path, body, undo) {
    XP++; XT = Date.now(); body.emp = me0();
    fetch(path, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (j) { XP--; XT = Date.now(); if (!j || !j.ok) { undo(); redraw(); return say("ما انحفظ — تأكد من النت"); } if (!XP && j.skip) { setSkip(j); if (!typing()) redraw(); } });
  }
  function typing() { var a = document.activeElement; return !!(a && a.tagName === "INPUT" && a.type !== "checkbox" && a.closest && a.closest("#shBox")); }
  /* owner 30 Dec: an item listed with its rep and in a Qassim group is ticked in each list on its own */
  function repOf(x) { return (x.sl || []).filter(function (z) { return CATS.indexOf(z) < 0 && z !== "رمضان" && z !== "فريش"; })[0] || ""; }
  function xk(x, s) { var k = nk(x.c); return CATS.indexOf(s) >= 0 && repOf(x) ? k + "@q" : k; }
  function skipMany(K, on) { if (!K.length) return; var was = {}; K.forEach(function (k) { was[k] = X[k]; if (on) X[k] = 1; else delete X[k]; }); shared("/api/short/skip", { codes: K, on: on }, function () { K.forEach(function (k) { if (was[k]) X[k] = 1; else delete X[k]; }); }); }
  function pickBar() {
    var L = ofSup(sup); if (L.length < 2) return "";
    var inN = L.filter(function (x) { return !X[xk(x, sup)]; }).length, bt = 'type="button" style="height:44px;padding:0 12px;border-radius:10px;font-family:inherit;font-weight:700;font-size:14px;';
    var h = '<div style="margin-top:10px;padding:10px;border-radius:12px;background:#fffdf6;border:1px solid #e0c36a!important"><div style="display:flex;gap:6px;align-items:center"><b style="flex:1;min-width:0">في الطلب ' + inN + " من " + L.length + '</b><button ' + bt + 'background:#1f6f54;color:#fff;border:0" data-shall="1">حدد الكل</button><button ' + bt + 'background:#fff;color:#b3261e;border:1px solid #b3261e!important" data-shall="0">شيل الكل</button></div>';
    if (CATS.indexOf(sup) >= 0) {
      var G = {}; L.forEach(function (x) { var r = repOf(x) || "بدون مندوب"; (G[r] = G[r] || []).push(x); });
      var N = Object.keys(G).sort(function (a, b) { return (a === "بدون مندوب" ? -1 : b === "بدون مندوب" ? 1 : G[b].length - G[a].length); });
      if (N.length > 1) h += '<div class="small muted" style="margin-top:8px">اضغط المندوب: تحدد أصنافه أو تشيلها من طلب ' + esc(sup) + '</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' + N.map(function (r) { var n = G[r].length, on = G[r].filter(function (x) { return !X[xk(x, sup)]; }).length, st = on === n ? "background:#1f6f54;color:#fff;border:1px solid #1f6f54!important" : on ? "background:#e6f2ec;color:#1f6f54;border:1px solid #1f6f54!important" : "background:#fff;color:#777;border:1px solid #ccc!important"; return '<button ' + bt + st + '" data-shgrp="' + esc(r) + '">' + (on === n ? "✓ " : "") + esc(nm(r)) + " " + on + "/" + n + "</button>"; }).join("") + "</div>";
    }
    return h + "</div>";
  }
  function skipPost(c, on) { var k = /@q$/.test(String(c)) ? nk(c) + "@q" : nk(c); if (on) X[k] = 1; else delete X[k]; shared("/api/short/skip", { code: k, on: on }, function () { if (on) delete X[k]; else X[k] = 1; }); }
  /* the system sets the quantity; a person's change is kept for every phone until the order is sent. An emptied box gives it back to the system */
  function qtyPost(c, v) { var k = nk(c), old = E[k]; if (v == null) delete E[k]; else E[k] = { q: v, by: me0() || (S.owner ? "المالك" : "الكاشير"), at: Date.now() }; delete Q[c]; shared("/api/short/qty", { code: k, q: v }, function () { if (old) E[k] = old; else delete E[k]; }); }
  /* the owner has no staff record (S.me is null for him), so waiting for S.me hid the square from him */
  function ready() { try { return typeof S !== "undefined" && (!!S.owner || !!S.me); } catch (e) { return false; } }
  /* owner 28 Dec («بشاشة الأصناف حطها»): a square among the item squares (cashier: الأصناف · owner: his top squares); its card opens under the squares */
  function cont() { var v = document.getElementById("sxV"), c = document.getElementById("sxCl"); if (S.owner) { var a = document.getElementById("sxApv"); return S.tab === "apv" && a && a.offsetParent ? a : null; } if (c && c.offsetParent) return c; return v && v.offsetParent ? v : null; }
  /* owner 29 Dec («يجي عندي فقط اللي غير عن طريق النواقص»): what the workers corrected, until he marks it seen */
  /* owner 30 Dec («ينبهني ان هذا حاطه فريش ومو بفريش»): items whose «فريش» mark the system doubts; his answer is kept and the item is not asked about again */
  var FRQ = { open: false };
  function frqHtml() {
    var L = (D && D.frq) || []; if (!S.owner || !L.length) return "";
    var h = '<button type="button" class="btn ghost" data-shfrq="open" style="display:block;width:100%;margin-bottom:10px;padding:12px;font-weight:700">فريش يحتاج تأكيدك <span style="background:#d32f2f;color:#fff;border-radius:20px;padding:0 8px;font-size:13px">' + L.length + "</span></button>";
    if (!FRQ.open) return h;
    var bt = 'type="button" class="btn sm ghost" style="padding:10px 12px"';
    return h + L.slice(0, 60).map(function (x) { return '<div style="display:flex;gap:6px;align-items:center;padding:8px 0;border-bottom:1px solid #e5e7eb"><div style="flex:1;min-width:0"><b>' + esc(x.n) + '</b><div>العامل حطه: <b>' + (x.f ? "فريش" : "مو فريش") + '</b></div><div class="small muted">' + esc(x.s || "") + (x.why === "mix" ? " · مرة فريش ومرة لا" : " · المورد ما يجيب فريش") + "</div></div><button " + bt + ' data-shfrq="1" data-shc="' + esc(x.c) + '">فريش</button><button ' + bt + ' data-shfrq="0" data-shc="' + esc(x.c) + '">مو فريش</button></div>'; }).join("") + '<div style="height:10px"></div>';
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-shfrq]"); if (!b) return; e.preventDefault(); e.stopPropagation();
    var a = b.getAttribute("data-shfrq"); if (a === "open") { FRQ.open = !FRQ.open; redraw(); return; }
    var c = b.getAttribute("data-shc"); b.disabled = true;
    fetch("/api/short/cat", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: c, fr: a === "1" }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; if (D && D.frq) D.frq = D.frq.filter(function (x) { return x.c !== c; }); redraw(); load(); }).catch(function () { b.disabled = false; say("ما انحفظ — جرّب مرة ثانية"); });
  }, true);
  var FX = { items: [], open: false };
  function fxLoad() { if (typeof S === "undefined" || !S.owner) return; fetch("/api/short/fixes", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { FX.items = j.items; square(); draw(); } }).catch(function () { }); }
  function fxHtml() {
    if (!S.owner || !FX.items.length) return "";
    var n = function (v) { return v == null ? "؟" : Math.round(v * 1000) / 1000; }, at = function (t) { var d = new Date(+t + 108e5), h = d.getUTCHours(); return d.getUTCDate() + "/" + (d.getUTCMonth() + 1) + " " + (h % 12 || 12) + ":" + String(d.getUTCMinutes()).padStart(2, "0") + (h < 12 ? " ص" : " م"); };
    var h = '<button type="button" class="btn ghost" data-shfx="open" style="display:block;width:100%;margin-bottom:10px;padding:12px;font-weight:700">عدّلوها العمال <span style="background:#d32f2f;color:#fff;border-radius:20px;padding:0 8px;font-size:13px">' + FX.items.length + "</span></button>";
    if (!FX.open) return h;
    return h + FX.items.slice(0, 60).map(function (x) { return '<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid #e5e7eb"><div style="flex:1;min-width:0"><b>' + esc(x.name) + '</b><div>كان <b>' + n(x.from) + "</b> صار <b>" + n(x.to) + '</b></div><div class="small muted">' + esc(x.by) + " · " + at(x.at) + '</div></div><button type="button" class="btn sm ghost" data-shfx="' + esc(x.id) + '" style="padding:10px 12px">شفته</button></div>'; }).join("") + '<button type="button" class="btn" data-shfx="all" style="display:block;width:100%;margin:8px 0 12px;padding:12px">شفتها كلها</button>';
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-shfx]"); if (!b) return; e.preventDefault(); e.stopPropagation();
    var a = b.getAttribute("data-shfx"); if (a === "open") { FX.open = !FX.open; redraw(); return; }
    var upto = FX.items.length ? FX.items[0].at : Date.now(); b.disabled = true;
    fetch("/api/short/fixes", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(a === "all" ? { all: 1, upto: upto } : { id: a }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; FX.items = a === "all" ? [] : FX.items.filter(function (x) { return x.id !== a; }); redraw(); }).catch(function () { b.disabled = false; say("ما انحفظ — جرّب مرة ثانية"); });
  }, true);
  function square() {
    var c = cont(); if (!c) return null;
    var e = c.querySelector("[data-shsq]");
    if (!e) { var ref = c.querySelector(".btn"); e = document.createElement("button"); e.type = "button"; e.className = (ref ? ref.className.replace(/\b(on|cur|sel|f)\b/g, "") : "btn").trim(); if (!/ghost/.test(e.className)) e.className += " ghost"; e.setAttribute("data-shsq", "1"); if (!S.owner) e.setAttribute("data-sx3", "sxCl|nbx-sh"); e.style.position = "relative"; c.appendChild(e); }
    var n = todo(), h = "النواقص" + (n ? '<span style="position:absolute;top:-6px;inset-inline-end:-4px;background:#d32f2f;color:#fff;border-radius:20px;padding:0 7px;font-size:12px;font-weight:800">' + n + "</span>" : "");
    if (e.__h !== h) { e.innerHTML = h; e.__h = h; }
    e.style.outline = open ? "2px solid #b8860b" : "";
    return e;
  }
  function box() {
    var el = document.getElementById("shBox"), c = cont();
    if (!c || (c.id === "sxCl" && !document.body.classList.contains("nbI"))) { if (el) el.style.display = "none"; return null; }
    if (!el) { el = document.createElement("div"); el.id = "shBox"; }
    if (c.nextSibling !== el) c.parentNode.insertBefore(el, c.nextSibling);
    el.style.display = "";
    return el;
  }
  function cached() { if (D) return; try { D = JSON.parse(localStorage.getItem("daftar-short9") || "null"); if (D && !OL && Array.isArray(D.ord)) OL = D.ord; if (D && !XT) setSkip(D); } catch (e) { } }
  function load() { cached(); if (busy) return; busy = true; at = Date.now(); fxLoad(); var t1 = at; fetch("/api/short", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { busy = false; if (j && j.ok) { D = j; if (Array.isArray(j.ord) && t1 > OM) { OL = j.ord; OA = Date.now(); } if (!XP && XT < t1) setSkip(j); try { localStorage.setItem("daftar-short9", JSON.stringify(j)); } catch (e) { } square(); draw(); } }).catch(function () { busy = false; }); }
  window.shRL = function () { cached(); return D && D.rl; };
  /* while the list is open the ticks of the other phones arrive within half a minute */
  setInterval(function () { if (open && !document.hidden && D && !busy && !XP && Date.now() - at > 30000 && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "")) load(); }, 5000);
  function stale() { return !D || Date.now() - at > 180000; }
  function todo() { return D ? D.items.filter(function (x) { return !x.chk; }).length : 0; }
  /* owner 28 Dec: an item bought from two reps shows under both until it is ordered from one; then it leaves the other. A recently ordered line is not sent again unless a number is typed */
  function ofSup(s) { return D.items.filter(function (x) { return x.sl.indexOf(s) >= 0 && (!x.o || x.o.s === s); }); }
  function sysq(x) { return x.o ? "" : up(x, x.q || ""); }
  function want(x) { var e = E[nk(x.c)]; return Q[x.c] != null ? Q[x.c] : e ? up(x, e.q) : sysq(x); }
  /* owner 29 Dec («أبيها بالكرتون أو بالشد. مثلا 2 كرتون 11 حبة»): the order is shown, typed and sent in cartons, packs and pieces; it is kept in pieces */
  function sizes(p) { return (p[0] ? "الكرتون " + p[0] : "") + (p[0] && p[1] ? "، " : "") + (p[1] ? "الشد " + p[1] : ""); }
  var HALF = "نصف كرتون";
  function units(x) { var p = x.pk || [], u = []; if (p[0]) u.push([p[0], "كرتون"]); /* owner 29 Dec: «حط كرتون نصف كرتون» */ if (p[0] && p[0] > 1 && p[0] % 2 === 0) u.push([p[0] / 2, HALF]); else if (p[1]) u.push([p[1], "شد"]); if (!u.length) u.push([1, "حبة"]); return u; }
  /* owner 29 Dec («لا تحط حبة، اجبر الحبات بالكرتون»): loose pieces are raised to a full pack or carton; pieces are used only when no size is known */
  function up(x, q) { if (q === "" || q == null) return q; var u = units(x), m = u[u.length - 1][0]; return Math.ceil((+q || 0) / m) * m; }
  function split(x, q) { q = Math.round(+q || 0); return units(x).map(function (u) { var n = Math.floor(q / u[0]); q -= n * u[0]; return [n, u[1], u[0]]; }); }
  function words(x, q, bare) { var L = split(x, q).filter(function (a) { return a[0] > 0; }), p = x.pk || []; return L.map(function (a, i) { return a[1] === HALF ? (i ? "نصف" : HALF) : a[0] + " " + a[1]; }).join(" و") + (x.pk && !bare ? " (" + sizes(p) + ")" : ""); }
  function qbox(x, q) {
    var e = String(q) === "", one = !x.pk;
    return '<div data-shqb="' + esc(x.c) + '" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' + split(x, q).map(function (a) { if (a[1] === HALF) { var on = !e && a[0] > 0; return '<span><input type="hidden" data-shu="' + a[2] + '" value="' + (on ? 1 : "") + '"><button type="button" data-shhalf="1" aria-pressed="' + on + '" style="height:42px;padding:0 14px;border-radius:10px;font-weight:700;font-size:15px;border:2px solid #1f6f54;' + (on ? "background:#1f6f54;color:#fff" : "background:#fff;color:#1f6f54") + '">' + (on ? "✓ " : "+ ") + HALF + "</button></span>"; } return '<label style="display:flex;gap:5px;align-items:center"><input inputmode="numeric" data-shu="' + a[2] + '" value="' + (e || (!a[0] && !one) ? "" : a[0]) + '" placeholder="0" aria-label="' + a[1] + '" style="width:' + (one ? 84 : 58) + 'px;height:42px;text-align:center;font-size:18px;font-weight:700;border:2px solid #1f6f54;border-radius:10px;background:#fff"><span style="font-weight:700">' + a[1] + "</span></label>"; }).join("") + "</div>";
  }
  function day(t) { var d = new Date(t); return d.getDate() + "/" + (d.getMonth() + 1); }
  function cell(l, v, c) { return '<div style="flex:1 1 0;min-width:0;text-align:center;background:#f6f5f1;border-radius:10px;padding:6px 2px"><div class="small muted">' + l + '</div><div style="font-weight:800;font-size:16px;color:' + (c || "#222") + '">' + v + "</div></div>"; }
  function line(l, v, c) { return '<div style="display:flex;gap:8px;align-items:baseline;margin-top:3px"><span class="small muted" style="flex:0 0 62px">' + l + '</span><span class="small" style="flex:1;min-width:0;color:' + (c || "#222") + '">' + v + "</span></div>"; }
  function nm(n) { return /فتافيت/.test(n) ? "فتافيت" : /المعتق/.test(n) ? "المعتق" : /^بدر العالمية/.test(n) ? "البدر" : String(n || "").replace(/ (لل|ل)(مواد الغذائية|مواد الغذائيه|تسويق|تجارة|تجاره)$/, ""); }
  /* owner 29 Dec: everyone who brought the item, then its rep when he has not brought it himself */
  function srcs(x) {
    var L = x.src || [], b = L.filter(function (s) { return s[3] === "b" || s[3] === "h"; })[0], P = L.filter(function (s) { return s !== b; });
    var h = P.slice(0, 5).map(function (s, i) { return line(i ? "" : "جابه", "<b>" + esc(nm(s[0])) + "</b>" + (s[2] ? " (القصيم)" : " (مندوب)") + (s[1] ? " " + day(s[1]) : "")); }).join("");
    return (h || line("جابه", "ما له فاتورة مسجلة")) + (b ? line("مندوبه", "<b>" + esc(b[0]) + "</b>" + (b[3] === "b" ? " — يجيب نفس الماركة" : ""), "#1565c0") : "");
  }
  function pkSrc(x) { var a = x.pks || []; return a[0] === "hand" ? "عدّلها " + esc(a[1]) : a[0] === "staff" ? "كتبها " + esc(a[1] || "الموظف") + (a[2] ? " " + day(a[2]) : "") + " من الفاتورة" : a[0] === "till" ? "من باركود الجملة" : a[0] === "name" ? "من اسم الصنف" : ""; }
  /* owner 29 Dec («حط الصورة وكذلك خله يقدر يغير الصورة، وحطه مكان الباركود… الباركود يقدر يتأكد إنه هذا هو ولا لا»): photo and barcode on top of the card; the photo changes at once, a barcode only with the owner's approval */
  var NE = { c: "", t: "" }, PN = {}, PB = "", BZ = "", BC = { c: "", st: "", t: "" };
  window.shPhoto = function (p, h) { if (!p) return ""; var f = "display:block;width:100%;height:" + h + ";background:#fff;border:1px solid #e5e2d8;border-radius:12px"; return p.u ? '<img loading="lazy" decoding="async" alt="صورة الصنف" src="/_blob/' + esc(p.u) + '" style="' + f + ';object-fit:contain">' : '<span role="img" aria-label="صورة الصنف" style="' + f + ';display:flex;justify-content:center;overflow:hidden"><span style="height:100%;aspect-ratio:1;background:url(/_blob/' + esc(p.z) + ") no-repeat;background-size:500% 500%;background-position:" + (p.i % 5 * 25) + "% " + (Math.floor(p.i / 5) * 25) + '%"></span></span>'; };
  function top(x) {
    var k = nk(x.c), p = PN[k] || x.ph, big = BZ === x.c, b = 'type="button" class="btn sm ghost" style="flex:1 1 0;min-width:0;padding:11px 4px"', chk = x.bk;
    var h = '<div style="margin-top:2px">' + (NE.c === x.c ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0"><input data-shnt="1" value="' + esc(NE.t) + '" maxlength="80" aria-label="اسم الصنف" style="flex:1 0 100%;box-sizing:border-box;min-width:0;height:42px;font-size:16px;border:1px solid #999;border-radius:10px;padding:0 10px"><button type="button" class="btn sm" style="flex:1;padding:11px 4px" data-shnok="' + esc(x.c) + '">حفظ</button><button type="button" class="btn sm ghost" style="flex:1;padding:11px 4px" data-shne="' + esc(x.c) + '">إلغاء</button></div>' : '<button type="button" data-shne="' + esc(x.c) + '" style="background:none;border:0;padding:6px 36px;color:var(--brand,#2f5d4a);font-weight:700;font-size:.9em;font-family:inherit;cursor:pointer">تعديل الاسم</button>') + (p ? '<div data-shz="' + esc(x.c) + '" style="cursor:zoom-in">' + window.shPhoto(p, big ? "min(92vw,460px)" : "170px") + "</div>" : '<div class="small muted" style="padding:14px;text-align:center;border:1px dashed #b9b29c;border-radius:12px">ما له صورة</div>')
      + '<div dir="ltr" style="text-align:center;font-weight:700;font-size:16px;letter-spacing:1px;margin-top:6px">' + esc((chk && chk.c) || x.c) + "</div>"
      + (x.bw ? '<div class="small" style="text-align:center;color:#b45309">باركود جديد ينتظر المالك: <span dir="ltr">' + esc(x.bw) + "</span></div>" : chk ? '<div class="small" style="text-align:center;color:#2e7d32">✓ الباركود صحيح — ' + esc(chk.by) + " " + day(chk.at) + "</div>" : "")
      + '<div style="display:flex;gap:6px;margin-top:6px"><button ' + b + ' data-shph="' + esc(x.c) + '"' + (PB === x.c ? " disabled" : "") + ">" + (PB === x.c ? "ترتفع الصورة…" : p ? "غيّر الصورة" : "صوّر الصنف") + "</button><button " + b + ' data-shbc="' + esc(x.c) + '">تأكد من الباركود</button></div>';
    if (BC.c === x.c) h += bcBox(x);
    return h + "</div>";
  }
  function bcBox(x) {
    var w = function (col, t, sub, ex) { return '<div style="margin-top:8px;padding:12px;border:2px solid ' + col + '!important;border-radius:14px;background:#fff"><b style="font-size:16px;color:' + col + '">' + t + '</b><div class="small" style="margin-top:4px;line-height:1.8">' + sub + "</div>" + (ex || "") + "</div>"; };
    var b = function (a, t, g) { return '<button type="button" class="btn sm' + (g ? " ghost" : "") + '" data-shba="' + a + '" style="flex:1 1 0;min-width:0;padding:11px 4px">' + t + "</button>"; }, two = function (z) { return '<div style="display:flex;gap:6px;margin-top:10px">' + z + "</div>"; }, r = BC.r || {}, code = '<div dir="ltr" style="text-align:right">' + esc(BC.t) + "</div>";
    if (BC.st === "busy") return '<div class="small muted" style="margin-top:8px">لحظة…</div>';
    if (BC.st === "in") return '<div style="margin-top:8px;padding:8px;background:#f5f5f5;border-radius:10px"><div class="small">امسح العبوة بالكاميرا، أو اكتب رقم الباركود:</div><div style="display:flex;gap:6px;margin-top:6px"><input inputmode="numeric" data-shbt="1" value="' + esc(BC.t) + '" aria-label="رقم الباركود" dir="ltr" style="flex:1;min-width:0;height:42px;text-align:center;font-size:16px;border:1px solid #999;border-radius:10px"><button type="button" class="btn sm" data-shba="go">تأكد</button><button type="button" class="btn sm ghost" data-shba="cam">الكاميرا</button></div></div>';
    if (BC.st === "ok") return w("#1b7a3d", "✓ الباركود صحيح", r.r === "car" ? "هذا باركود الكرتون لنفس الصنف (" + esc(r.n) + " حبة)." : "العبوة هي نفس الصنف.");
    if (BC.st === "other") return w("#b71c1c", r.car ? "هذا باركود كرتون صنف ثاني" : "هذا باركود صنف ثاني", "العبوة اللي مسحتها مسجّلة باسم:", '<div style="display:flex;gap:10px;align-items:center;margin-top:6px">' + (r.ph ? '<div style="flex:0 0 84px">' + window.shPhoto(r.ph, "92px") + "</div>" : "") + '<div style="min-width:0"><b>' + esc(r.n) + '</b><div dir="ltr" style="text-align:right">' + esc(BC.t) + "</div></div></div>" + two(b("cam", "غلطت، أمسح ثاني", 1) + (r.car ? "" : b("ask", "الباركود المسجّل غلط"))));
    if (BC.st === "new") return w("#b45309", "باركود جديد مو مسجّل", code + "هل العبوة هي «" + esc(x.n) + "»؟", two(b("ask", "نعم، نفس الصنف") + b("x", "لا", 1)));
    if (BC.st === "open") return w("#b45309", "انرسل للمالك", "ما يتغيّر الباركود إلا بعد موافقته.");
    if (BC.st === "no") return w("#b71c1c", "المالك رفضه", "قال هذا الباركود مو لنفس الصنف.");
    if (BC.st === "done") return w("#1b7a3d", "✓ انربط الباركود", "صار الباركودين صنف واحد: مخزون واحد ومبيعات واحدة.");
    return "";
  }
  function bcSend(ask) {
    var c = BC.c, t = BC.t, r0 = BC.r; BC = { c: c, st: "busy", t: t, r: r0 }; redraw();
    fetch(ask ? "/api/short/bcask" : "/api/short/bc", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: c, scan: t, emp: me0() }) }).then(function (r) { return r.json(); }).then(function (j) {
      if (BC.c !== c) return; if (!j || !j.ok) { BC = { c: c, st: "in", t: t }; redraw(); return say(j && j.err === "bc" ? "رقم الباركود غير صحيح" : j && j.err === "car" ? "هذا باركود كرتون، ما ينربط بالحبة" : "ما انحفظ — جرّب مرة ثانية"); }
      var x = D.items.find(function (i) { return i.c === c; }) || {};
      if (ask) { BC = { c: c, st: j.done || j.r === "ok" ? "done" : j.st === "no" ? "no" : "open", t: t }; if (BC.st === "open") x.bw = t; if (BC.st === "done") load(); }
      else { BC = { c: c, st: j.r === "car" ? "ok" : j.r, t: t, r: j }; if (j.r === "ok") x.bk = { c: j.c, by: j.by, at: Date.now() }; }
      redraw();
    }).catch(function () { if (BC.c !== c) return; BC = { c: c, st: "in", t: t }; redraw(); say("تعذّر الاتصال — تأكد من النت"); });
  }
  function bcCam() {
    BC.st = "in"; redraw(); if (!window.liveScan || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return;
    var c = BC.c, ov = document.getElementById("lsOv"); if (ov) ov.remove(); ov = document.createElement("div"); ov.id = "lsOv"; ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:#000;display:flex;flex-direction:column;justify-content:center;padding:12px";
    ov.innerHTML = '<div id="lsH" style="color:#fff"></div><button type="button" id="lsX" class="btn ghost" style="margin-top:14px;font-size:18px">إلغاء</button>'; document.body.appendChild(ov);
    var gone = function () { clearInterval(tm); if (ov.parentNode) ov.remove(); }, stp = window.liveScan(document.getElementById("lsH"), function (code) { gone(); if (BC.c !== c) return; BC.t = num(code) || String(code); bcSend(0); });
    /* the reader closes itself when the camera is refused or after 45 seconds: back to typing the number */
    var tm = setInterval(function () { var h = document.getElementById("lsH"); if (!h || !h.firstChild) gone(); }, 700);
    document.getElementById("lsX").onclick = function () { try { if (stp) stp(); } catch (e) { } gone(); };
  }
  function phShot(c, f) {
    var x = D && D.items.find(function (i) { return i.c === c; }); if (!x || !f) return; PB = c; redraw();
    var fail = function () { PB = ""; redraw(); say("ما انحفظت الصورة — صوّر مرة ثانية"); }, u = URL.createObjectURL(f), im = new Image(); im.onerror = fail;
    im.onload = function () {
      var z = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * z); cv.height = Math.round(im.naturalHeight * z); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
      cv.toBlob(function (b) { if (!b) return fail(); fetch("/api/jard/photo?who=" + encodeURIComponent(me0() || (S.owner ? "المالك" : "")) + "&code=" + encodeURIComponent(c) + "&name=" + encodeURIComponent(x.n), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "image/jpeg" }, body: b }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) return fail(); PB = ""; PN[nk(c)] = { u: j.id }; redraw(); say("✓ تغيّرت الصورة"); }).catch(fail); }, "image/jpeg", 0.82);
    };
    im.src = u;
  }
  function row(x) {
    var q = want(x), k = nk(x.c), out = X[xk(x, sup)], e = E[k], neg = x.st === "neg", b = 'type="button" class="btn sm ghost" style="flex:1 1 0;min-width:0;padding:9px 4px"';
    var h = '<div data-shrow="' + esc(x.c) + '" style="margin-top:14px;padding:12px;border:2px solid #cfc8b4!important;border-radius:14px;background:#fff"><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-shx="' + esc(xk(x, sup)) + '"' + (out ? "" : " checked") + ' aria-label="مع الطلب" style="width:26px;height:26px;flex:0 0 26px;margin:0"><b style="flex:1;min-width:0;font-size:17px">' + esc(x.n) + "</b></label>";
    if (out) h += '<div class="small" style="margin-top:4px;color:#b71c1c">مو مع هذي الطلبية</div>';
    h += top(x) + '<div><div style="display:flex;gap:6px;margin-top:8px' + (out ? ";opacity:.45" : "") + '">' + (x.hid ? "" : cell("الباقي", neg ? "؟" : x.left <= 0 ? "خلص" : x.left, neg || x.left <= 0 ? "#b71c1c" : "")) + cell("يبيع بالشهر", x.m) + (x.hid ? "" : cell("يكفي", neg ? "؟" : x.left <= 0 ? "0 يوم" : x.days != null ? x.days + " يوم" : x.m ? Math.floor(x.left / x.m * 30) + " يوم" : "—")) + "</div>";
    if (neg) h += '<div class="small" style="margin-top:6px;color:#b71c1c">' + (x.hid ? "عدّ الرف أول عشان يطلع كم تطلب." : "باع أكثر من المسجّل، فالنظام ما يعرف الباقي. عدّ الرف ويطلع لك العدد.") + "</div>";
    if (x.chk) h += '<div class="small" style="margin-top:6px;color:#2e7d32">✓ عدّه ' + esc(x.by) + " " + day(x.at) + "</div>";
    if (x.rm) h += '<div class="small" style="margin-top:6px;color:#6a1b9a">' + (x.rx ? "منها " + x.rx + " حبة لرمضان" : "صنف رمضان") + (x.rh ? " — باع رمضان الماضي " + x.rh : "") + "</div>";
    h += '<div style="margin-top:8px;padding:8px 10px;border-radius:12px;background:#eef6f1' + (out && pe !== x.c ? ";opacity:.45" : "") + '"><div style="font-weight:800;margin-bottom:6px">اطلب</div>' + qbox(x, q) + (e ? '<div class="small" style="margin-top:6px;color:#b45309">عدّلها ' + esc(e.by) + ". النظام: " + (sysq(x) === "" ? "بدون عدد" : esc(words(x, sysq(x), 1))) + ' <button type="button" class="btn sm ghost" data-shqr="' + esc(x.c) + '" style="padding:4px 10px">رجّع عدد النظام</button></div>' : "");
    h += '<div style="display:flex;gap:8px;align-items:center;margin-top:6px"><span class="small muted" style="flex:1;min-width:0">' + (x.pk ? "<b>" + sizes(x.pk) + " حبة</b> — " + pkSrc(x) : "ما نعرف كم حبة في الكرتون") + '</span><button type="button" class="btn sm ghost" data-shpe="' + esc(x.c) + '" style="padding:6px 10px">' + (x.pk ? "عدّل الكرتون" : "حدّد الكرتون") + "</button></div>";
    if (pe === x.c) h += '<div style="margin-top:6px;padding:8px;background:#fff;border-radius:10px"><div class="small">كم حبة في الكرتون؟ وكم في الشد؟ (اترك الشد فاضي إذا ما له شد)</div><div style="display:flex;gap:8px;align-items:center;margin-top:6px"><input inputmode="numeric" data-shpc="1" value="' + esc(PF.c) + '" placeholder="الكرتون" aria-label="الكرتون" style="width:78px;height:42px;text-align:center;font-size:16px;border:1px solid #999;border-radius:10px"><input inputmode="numeric" data-shps="1" value="' + esc(PF.s) + '" placeholder="الشد" aria-label="الشد" style="width:78px;height:42px;text-align:center;font-size:16px;border:1px solid #999;border-radius:10px"><button type="button" class="btn sm" data-shpok="' + esc(x.c) + '">حفظ</button></div></div>';
    h += "</div>";
    if (x.o) h += line("انطلب", esc(words(x, x.o.q, 1)) + " يوم " + day(x.o.at), "#1565c0");
    h += srcs(x) + (x.late ? line("", esc(nm(x.late)) + " ما جا من " + x.lateD + " يوم", "#8a6d00") : "") + "</div>";
    if (ed === x.c) {
h += F.whyId ? window.jdWhyHTML(F.whyId) : '<div style="margin-top:8px;padding:8px;background:#f5f5f5;border-radius:10px">' + (F.again ? '<b style="display:block;margin-bottom:6px;color:#b71c1c">' + window.JD_AGAIN + "</b>" : "") + (F.whq ? window.jdWhHTML(F.whq) : "") + '<div style="display:' + (F.whq ? "none" : "flex") + ';gap:6px;align-items:center"><span class="small">كم المجموع في الرفوف والمستودع؟</span><input inputmode="decimal" data-shn="1" value="' + esc(F.qty) + '" style="width:90px;height:40px;text-align:center;font-size:18px;border:2px solid #888;border-radius:8px"><button type="button" class="btn sm" data-shok="' + esc(x.c) + '">حفظ</button></div>' + (S.owner && (x.qas || x.both || x.nf || x.alt) ? '<div class="small" style="margin-top:8px">القسم:</div>' + CATS.map(function (c) { return '<button type="button" class="btn sm' + (x.cat === c ? "" : " ghost") + '" data-shic="' + esc(c) + '" data-shc="' + esc(x.c) + '" style="margin:2px 0 2px 4px">' + c + "</button>"; }).join("") : "") + "</div>";
    }
    h += '<div style="display:flex;gap:6px;margin-top:8px"><button ' + b + ' data-shed="' + esc(x.c) + '">عدّ الرف</button>' + (S.owner ? "<button " + b + ' data-shrp="' + esc(x.c) + '">غيّر المندوب</button>' : "") + (S.owner && out ? "<button " + b + ' data-shoff="' + esc(x.c) + '">ما نطلبه خلاص</button>' : "") + "</div>";
    if (S.owner && rp === x.c) h += '<div style="max-height:180px;overflow:auto;margin-top:6px;padding:6px;background:#f5f5f5;border-radius:10px">' + (D.reps || []).concat(["مندوب أولكر", "مندوب كيت كات"]).map(function (s) { return '<button type="button" class="btn sm ghost" data-shrs="' + esc(s) + '" data-shc="' + esc(x.c) + '" style="margin:3px 0 0 4px">' + esc(s) + "</button>"; }).join("") + "</div>";
    return h + "</div>";
  }
  /* owner 29 Dec («الجهاز يقارن… نكمل من محل ثاني»): the sent lists. The paper a shop answers with (quote or invoice, PDF or photo) is read, held against what was asked, and only what is missing goes to the next shop, until nothing is left */
  var ONW = "", OM = 0, OL = null, OA = 0, OB = 0, OV = null, OP = {}, OX = {}, OT = null, ON = "", OQ = "", OE = "", OG = "";
  function oload(f) { if (OB || (!f && Date.now() - OA < 60000)) return; OB = 1; OA = Date.now(); fetch("/api/short/ord", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw new Error("bad " + JSON.stringify(j).slice(0, 80)); OL = j.L; if (!typing()) redraw(); ocheck(); }).catch(function (e) { try { diag({ stage: "ordGet", err: String(e && e.message || e).slice(0, 160) }); } catch (x) { } if (f === 2) say("ما تحمّلت الطلبية — تأكد من النت"); }).then(function () { OB = 0; }); }
  function opost(b, ok, wl) { b.emp = me0(); return fetch("/api/short/ord", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; OM = Date.now(); OL = (OL || []).map(function (o) { return o.id === j.o.id ? j.o : o; }); if (wl) j.o.last = j.sh; if (ok) ok(j.o); redraw(); return j.o; }).catch(function () { say("ما انحفظ — تأكد من النت"); redraw(); return null; }); }
  function oget() { return OV && (OL || []).filter(function (o) { return o.id === OV.id; })[0]; }
  function oask(o, s) { if (s.ask) return s.ask; var m = {}; o.it.forEach(function (x) { m[x.k] = x.q; }); return m; }
  function osum(L) { var m = {}; (L || []).forEach(function (l) { if (l.k) m[l.k] = (m[l.k] || 0) + (l.pcs || 0); }); return m; }
  function ohave(o, s) { if (!s.p) return {}; var m = s.p.all ? Object.assign({}, oask(o, s)) : osum(s.p.L); for (var k in s.ed || {}) m[k] = s.ed[k]; return m; }
  function omin(x) { var u = units(x); return u[u.length - 1][0]; }
  function olack(x, q, got) { var r = Math.round((q - got) * 1000) / 1000; return r > 0 && r >= omin(x) * 0.5 ? r : 0; }
  /* owner 29 Dec («أكثر من عرض… نطلب أكثر من مندوب… يقارن السعر إذا صار أكثر من ورقة»): one order, any number of quotes. The first shop is only a guess until a paper comes (olos) */
  function ofs(o) { return o.sh.filter(function (s) { return s.p; }); }
  function olos(o, s) { return !s.p && !s.w && !s.ask; }
  function owt(o) { return o.sh.filter(function (s) { return !s.p && !olos(o, s); }); }
  function orem(o) { var got = {}; o.sh.forEach(function (s) { var m = s.p ? ohave(o, s) : s.ask || {}; for (var k in m) got[k] = (got[k] || 0) + m[k]; }); return o.it.map(function (x) { return { x: x, r: olack(x, x.q, got[x.k] || 0) }; }).filter(function (y) { return y.r > 0; }); }
  /* prices are compared for the same piece and with VAT: a paper's own totals tell whether its line prices hold the tax */
  function ofac(p) { if (p.__f) return p.__f; var R = [], S0 = 0; p.L.forEach(function (l) { var b = l.q * l.p; if (l.t > 0 && b > 0) R.push(l.t / b); S0 += l.t > 0 ? l.t : b; }); R.sort(function (a, b) { return a - b; }); var m = R.length ? R[Math.floor(R.length / 2)] : 0, f = { t: 1, p: 1, q: 0 }, a = p.amt && S0 ? p.amt / S0 : 0; if (m > 1.1 && m < 1.2) f = { t: 1, p: 1.15, q: 0 }; else if (Math.abs(a - 1.15) < 0.04 || (Math.abs(a - 1) >= 0.03 && p.vi === false)) f = { t: 1.15, p: 1.15, q: 0 }; else if (Math.abs(a - 1) >= 0.03 && p.vi !== true) f.q = 1; Object.defineProperty(p, "__f", { value: f, enumerable: false }); return f; }
  function opr(o, s) { var m = {}, h = ohave(o, s), f = s.p && s.p.L.length ? ofac(s.p) : null; if (f) s.p.L.forEach(function (l) { if (!l.k || !(l.pcs > 0)) return; var c = l.t > 0 ? l.t * f.t : l.q * l.p * f.p, z = m[l.k] = m[l.k] || { c: 0, n: 0, rv: 0, l: l.n }; z.c += c; z.n += l.pcs; if (l.rv) z.rv = 1; }); var R = {}; for (var k in h) if (h[k] > 0) R[k] = { h: h[k], u: m[k] && m[k].c > 0 ? m[k].c / m[k].n : 0, rv: m[k] ? m[k].rv : 0, l: m[k] ? m[k].l : "" }; for (k in R) { var la = olast(o, { k: k }); if (la && R[k].u > 0 && (R[k].u < la.u * 0.5 || R[k].u > la.u * 2)) R[k].rv = 1; } return R; }
  /* every item goes to the cheapest shop that has it (or the one picked by hand); what it cannot cover goes to the next one. What was already sent to a shop stays with it */
  function omn(o) { return o.mn == null ? 50 : +o.mn || 0; }
  function oplan(o) {
    var F = ofs(o), P = F.map(function (s) { return opr(o, s); }), R = { P: P, F: F, m: {}, c: {}, best: {}, low: {}, multi: [], one: [], none: [], drop: [] }, I = []; F.forEach(function (s) { R.low[s.id] = 0; });
    o.it.forEach(function (x) {
      var C = []; F.forEach(function (s, i) { var z = P[i][x.k]; if (z) C.push({ s: s, z: z }); }); var pk = (o.pick || {})[x.k], V = function (c) { return (pk === c.s.id ? 0 : 10) + (c.z.u > 0 ? c.z.rv ? 2 : 0 : 3); }; C.sort(function (a, b) { return V(a) - V(b) || a.z.u - b.z.u; });
      var pr = C.filter(function (c) { return c.z.u > 0 && !c.z.rv; }).sort(function (a, b) { return a.z.u - b.z.u; }); if (pr.length > 1 && pr[0].z.u < pr[1].z.u * 0.999) { R.low[pr[0].s.id]++; R.best[x.k] = pr[0].s.id; }
      (C.length > 1 ? R.multi : C.length ? R.one : R.none).push(x); I.push({ x: x, C: C });
    });
    var alloc = function (off, main) {
      var A = { m: {}, c: {}, l: {}, bad: {}, t: 0, u: 0 }; F.forEach(function (s) { A.m[s.id] = {}; A.c[s.id] = 0; });
      I.forEach(function (y) {
        var x = y.x, left = x.q, put = function (c, q) { A.m[c.s.id][x.k] = (A.m[c.s.id][x.k] || 0) + q; A.c[c.s.id] += q * c.z.u; A.t += q * c.z.u; if (!(c.z.u > 0) || c.z.rv) A.bad[x.k] = 1; left -= q; }, sent = {};
        y.C.forEach(function (c) { var q = c.s.snt && c.s.snt.m[x.k]; if (q) { put(c, q); sent[c.s.id] = 1; } });
        var C2 = y.C; if (main) { var pk = (o.pick || {})[x.k], rk = function (c) { return pk === c.s.id ? 0 : c.s.id === main ? 1 : 2; }; C2 = y.C.slice().sort(function (a, b) { return rk(a) - rk(b); }); }
        C2.forEach(function (c) { if (sent[c.s.id] || c.s.snt || off[c.s.id] || left <= 0 || !olack(x, left, 0)) return; put(c, Math.min(left, c.z.h)); });
        A.l[x.k] = left > 0 && olack(x, left, 0) ? left : 0; A.u += A.l[x.k];
      }); return A;
    };
    /* a shop that saves less than the limit is not worth the trip: its items go to the others, only when they have all of them at a sure price and nothing was picked from it by hand */
    var off = {}, A = alloc(off), lim = omn(o);
    for (var go = lim > 0 && F.length > 1; go;) {
      go = false; var b = null; F.forEach(function (s) { var K = Object.keys(A.m[s.id]); if (off[s.id] || s.snt || !K.length || K.some(function (k) { return (o.pick || {})[k] === s.id; })) return; off[s.id] = 1; var B = alloc(off); delete off[s.id]; var d = B.t - A.t; if (B.u > A.u || K.some(function (k) { return A.bad[k] || B.bad[k]; }) || d >= lim) return; if (!b || d < b.d) b = { s: s, B: B, d: d, n: K.length }; });
      if (b) { off[b.s.id] = 1; A = b.B; R.drop.push(b); go = true; }
    }
    /* owner 29 Dec («أبي 3 خيارات»): 1 all a chosen shop has from it and the rest from the others · 2 the same with the shop that makes the whole order cheapest · 3 every item from its cheapest shop (the default) */
    var md = o.md || {}, mode = F.length > 1 ? +md.m || 3 : 3, m1 = F.filter(function (s) { return s.id === md.s; })[0] || F[0], A3 = A, A1 = null, A2 = null, m2 = null;
    if (F.length > 1) { A1 = alloc({}, m1.id); F.forEach(function (s) { var B = alloc({}, s.id); if (!A2 || B.u < A2.u || (B.u === A2.u && B.t < A2.t)) { A2 = B; m2 = s; } }); }
    R.mode = mode; R.main = mode === 1 ? m1 : mode === 2 ? m2 : null; R.m1 = m1; R.m2 = m2; R.opt = F.length > 1 ? [A1, A2, A3] : null; if (mode !== 3) R.drop = []; A = mode === 1 ? A1 : mode === 2 ? A2 : A3;
    R.m = A.m; R.c = A.c; R.t = A.t; R.short = I.filter(function (y) { return y.C.length && A.l[y.x.k] > 0; }).map(function (y) { return { x: y.x, r: A.l[y.x.k] }; });
    /* what the split saves: the items the main shop has, at its own prices, against what we pay now for the same items */
    R.save = null; if (mode === 3) F.forEach(function (s, i) { var d = 0, n = 0; I.forEach(function (y) { var k = y.x.k, z = P[i][k]; if (!z || !(z.u > 0) || z.rv || A.bad[k]) return; n++; var h = z.h; F.forEach(function (t, j) { var q = Math.min(h, A.m[t.id][k] || 0); if (q > 0 && t !== s) { d += q * (z.u - P[j][k].u); } h -= q; }); }); if (n && (!R.save || n > R.save.n)) R.save = { s: s, n: n, d: d }; });
    return R;
  }
  /* what the item cost us before this order: [price of a piece with VAT, date, shop]; without a dated invoice only the cost on record */
  function olast(o, x) { var z = ((o.lp || {}).m || {})[x.k]; return z && z[0] > 0 ? { u: z[0], t: z[1], s: z[2] } : null; }
  function odif(o, x, z) { var l = olast(o, x); if (!l || !(z.u > 0) || z.rv) return 0; var d = z.u - l.u; return Math.abs(d) < l.u * 0.02 ? 0 : d; }
  function oname(o) { return ({ "كماليات": "عروض أسعار الكماليات", "مواد غذائية": "عروض أسعار المواد الغذائية", "حلويات": "عروض أسعار الحلويات" })[o.g] || "طلبية " + nm(o.g); }
  function ounk(s) { return s.p ? s.p.L.map(function (l, i) { return { l: l, i: i }; }).filter(function (y) { return !y.l.k && !y.l.how; }) : []; }
  function ocmp(o, s) { var a = oask(o, s), h = ohave(o, s), R = { f: [], p: [], n: [] }; o.it.forEach(function (x) { if (!a[x.k]) return; var g = h[x.k] || 0, l = olack(x, a[x.k], g); R[!l ? "f" : g > 0 ? "p" : "n"].push({ x: x, a: a[x.k], g: g, l: l }); }); R.u = ounk(s); return R; }
  function ow(x, q) { return q > 0 ? words(x, q, 1) || q + " حبة" : "0"; }
  function obtn(a, t, g, ex) { return '<button type="button" class="btn' + (g ? " ghost" : "") + '" data-oa="' + a + '"' + (ex || "") + ' style="width:100%;margin-top:10px;padding:13px 6px;font-size:16px' + (g ? "" : ";background:#1f9d55;border-color:#1f9d55;color:#fff") + '">' + t + "</button>"; }
  function osm(a, t, ex, on) { return '<button type="button" class="btn sm' + (on ? "" : " ghost") + '" data-oa="' + a + '"' + (ex || "") + ' style="flex:1 1 0;min-width:0;padding:10px 4px">' + t + "</button>"; }
  /* owner 29 Dec («حطها أيقونة واضحة… إرفاق PDF… مربعات صغار مرتبات»): attaching the paper is two clear squares, and every square of the screen has one size */
  var OI = { pdf: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><path d="M10 3h19l11 11v31H10z" fill="#fff" stroke="#c62828" stroke-width="2.5" stroke-linejoin="round"/><path d="M29 3v11h11" fill="none" stroke="#c62828" stroke-width="2.5" stroke-linejoin="round"/><rect x="4" y="21" width="34" height="15" rx="3" fill="#c62828"/><text x="21" y="32.6" text-anchor="middle" font-family="Arial,sans-serif" font-size="11.5" font-weight="700" fill="#fff">PDF</text></svg>', img: '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><rect x="4" y="12" width="40" height="29" rx="5" fill="#fff" stroke="#1f6f54" stroke-width="2.5"/><path d="M16 12l3-6h10l3 6" fill="#fff" stroke="#1f6f54" stroke-width="2.5" stroke-linejoin="round"/><circle cx="24" cy="26" r="8" fill="none" stroke="#1f6f54" stroke-width="2.5"/></svg>' };
  function oatt(o, sid) { return '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px">' + [["pdf", "إرفاق PDF", "#c62828"], ["img", "إرفاق صورة", "#1f6f54"]].map(function (a) { return '<button type="button" data-opf="' + esc(o.id + "|" + sid + "|" + a[0]) + '" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;height:96px;border-radius:14px;font-family:inherit;font-size:17px;font-weight:800;background:#fff;color:#222;border:2px solid ' + a[2] + '!important;cursor:pointer">' + OI[a[0]] + a[1] + "</button>"; }).join("") + "</div>"; }
  /* owner 29 Dec («كيف ما تنحذف»): the whole sent order can be taken back, by him or by whoever sent it; its items return to the list as not ordered */
  function ormok(o) { return S.owner || (o.by && o.by === me0()); }
  function ormq(o) { var n = ofs(o).length; return OE !== "rm" + o.id ? "" : '<div style="margin-top:10px;padding:12px;border:2px solid #c62828!important;border-radius:12px;background:#fff"><b>تحذف الطلبية كلها' + (n ? " ومعها " + (n === 1 ? "العرض" : n === 2 ? "العرضين" : n + " عروض") : "") + '؟</b><div class="small muted">ترجع أصنافها (' + o.it.length + ') للنواقص كأنها ما انطلبت.</div><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn sm" data-orm="ok|' + esc(o.id) + '" style="flex:1;padding:11px 4px;background:#c62828;border-color:#c62828;color:#fff">نعم، احذفها</button><button type="button" class="btn sm ghost" data-orm="no|' + esc(o.id) + '" style="flex:1;padding:11px 4px">لا</button></div></div>'; }
  function otile(at, t, n, on, ex, tail) { return '<button type="button" ' + at + ' style="height:58px;padding:2px 4px;border-radius:10px;font-family:inherit;font-weight:700;font-size:14px;line-height:1.25;overflow:hidden;background:#fff;color:#222;border:' + (on ? "2px solid #b8860b" : "1px solid #ddd") + "!important" + (ex || "") + '">' + t + (n ? ' <span style="color:#d32f2f">' + n + "</span>" : "") + (tail || "") + "</button>"; }
  var G3 = "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px", REPA = 0;
  /* taking the paper back asks once, in place */
  function odel(s, first) { var k = "d" + s.id; return OE === k ? '<div style="margin-top:10px;padding:12px;border:2px solid #c62828!important;border-radius:12px;background:#fff"><b>' + (s.p ? "تحذف عرض " + esc(nm(s.s)) + " بس؟" : "تلغي هذا المحل؟") + "</b>" + (s.p ? '<div class="small muted">الطلبية وباقي العروض ما تنحذف.</div>' : "") + '<div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn sm" data-oa="' + (s.p ? "delok" : "unok") + '" data-s="' + s.id + '" style="flex:1;padding:11px 4px;background:#c62828;border-color:#c62828;color:#fff">نعم</button>' + osm("delno", "لا", "") + "</div></div>" : s.p || !first ? '<button type="button" class="btn ghost" data-oa="delask" data-s="' + s.id + '" style="width:100%;margin-top:8px;padding:11px 6px;color:#c62828">' + (s.p ? "حذف العرض" : "إلغاء هذا المحل") + "</button>" : ""; }
  function oshow(o) { if (Date.now() - o.at > 14 * 864e5) return false; var F = ofs(o); return !F.length || F.some(function (s) { return !s.snt; }) || orem(o).length > 0 || Date.now() - o.at < 2 * 864e5; }
  function ostat(o) { var F = ofs(o), p = Object.keys(OP).filter(function (k) { return k.indexOf(o.id) === 0; }).map(function (k) { return OP[k]; })[0], r = orem(o).length; if (p) return [p, "#1565c0"]; if (!F.length) return ["بانتظار العروض", "#b45309"]; if (F.every(function (s) { return s.snt; }) && !r) return ["✓ انطلبت كاملة", "#1f7a4d"]; return [(F.length === 1 ? "وصل عرض" : F.length === 2 ? "وصل عرضين" : "وصلت " + F.length + " عروض") + (r ? " · ما عند أحد " + r : ""), r ? "#c62828" : "#1f7a4d"]; }
  function ostrip(only) {
    var L = (OL || []).filter(oshow); if (!L.length) return "";
    var Q5 = L.filter(function (o) { return CATS.indexOf(o.g) >= 0; }).slice(0, 3), T = L.filter(function (o) { return Q5.indexOf(o) < 0; });
    var card = function (o) { var t = ostat(o); return '<div style="padding:12px;margin-bottom:10px;border:2px solid #b8860b!important;border-radius:14px;background:#fffdf6"><div data-oo="' + esc(o.id) + '" style="display:flex;gap:8px;align-items:center;cursor:pointer"><div style="flex:1;min-width:0"><b style="display:block;font-size:17px">' + esc(oname(o)) + '</b><span class="small" style="font-weight:700;color:' + t[1] + '">' + day(o.at) + " · " + esc(t[0]) + '</span></div><b style="flex:none;padding:8px 14px;border-radius:10px;background:#efede6">افتح</b></div>' + oatt(o, "") + (ormok(o) ? OE === "rm" + o.id ? ormq(o) : '<button type="button" class="btn ghost" data-orm="ask|' + esc(o.id) + '" style="width:100%;margin-top:8px;padding:11px 6px"><span style="color:#c62828">حذف الطلبية كلها</span></button>' : "") + "</div>"; };
    if (only) return L.filter(function (o) { return o.g === only; }).map(card).join("");
    return (Q5.length ? '<div style="font-weight:800;margin-bottom:6px">الطلبيات المرسلة:</div>' + Q5.map(card).join("") : "") + (T.length ? '<div class="small muted">طلبيات المناديب:</div><div style="' + G3 + ';margin-bottom:10px">' + T.map(function (o) { var t = ostat(o); return otile('data-oo="' + esc(o.id) + '"', esc(nm(o.g)) + '<span class="small" style="display:block;color:' + t[1] + '">' + esc(t[0]) + "</span>"); }).join("") + "</div>" : "");
  }
  function otabs(o, cur) {
    var P = oplan(o), F = P.F; if (!F.length) return ""; var sq = function (a, n, t, col) { return '<button type="button" data-oa="' + a + '" style="flex:1 1 0;min-width:0;padding:8px 2px;border-radius:12px;font-family:inherit;color:#222;background:' + (cur === a ? "#fff8e1" : "#fff") + ";border:" + (cur === a ? "2px solid #b8860b" : "1px solid #ddd") + '!important"><b style="display:block;font-size:20px;color:' + col + '">' + n + '</b><span class="small" style="font-weight:700">' + t + "</span></button>"; };
    return '<div style="display:flex;gap:6px;margin:10px 0 2px">' + sq("home", F.length, "العروض", "#222") + sq("prices", P.multi.length + P.one.length, "الأسعار", "#1565c0") + sq("dist", F.filter(function (s) { return Object.keys(P.m[s.id]).length; }).length, "الطلب", "#1f7a4d") + sq("none", orem(o).length, "ما عند أحد", "#c62828") + "</div>";
  }
  function onone(o) { var R = orem(o); if (!R.length) return '<div class="small muted" style="padding:16px 0;text-align:center">كل الأصناف لقيناها في العروض.</div>'; return '<div class="small muted" style="margin-top:8px">أصناف طلبناها وما جت في أي عرض:</div>' + obtn("fwd", "أرسلها لمحل ثاني (" + R.length + " صنف)") + '<div style="margin-top:10px">' + R.map(function (y) { return '<div style="display:flex;gap:8px;padding:9px 0;border-top:1px solid #eee"><span style="flex:1;min-width:0">' + esc(y.x.n) + '</span><b style="white-space:nowrap">' + ow(y.x, up(y.x, y.r)) + "</b></div>"; }).join("") + "</div>"; }
  function oview() {
    var o = oget(); if (!o) { OV = null; return ""; } var back = '<button type="button" class="btn sm ghost" data-oa="back" style="padding:8px 14px;margin-bottom:8px">رجوع</button>';
    var hd = function (c) { return back + '<div style="font-size:19px;font-weight:800">' + esc(oname(o)) + '</div><div class="small muted">' + day(o.at) + " · " + o.it.length + " صنف" + (o.by ? " — أرسلها " + esc(o.by) : "") + "</div>" + otabs(o, c); };
    if (OV.v === "f") return back + ofwd(o); if (OV.v === "p") return hd("prices") + oprices(o); if (OV.v === "d") return hd("dist") + odist(o); if (OV.v === "n") return hd("none") + onone(o);
    var sx = OV.sh && o.sh.filter(function (s) { return s.id === OV.sh; })[0]; if (sx && sx.p) return back + ocard(o, sx, orem(o));
    var P = oplan(o), F = P.F, W = owt(o), nw = OP[o.id + "new"], n = o.it.length, found = P.multi.length + P.one.length;
    var h = hd("home");
    h += '<div style="margin-top:12px;font-weight:700">' + (F.length ? "أضف عرض ثاني:" : "أضف العروض، كم ما تبي:") + "</div>" + (nw ? '<div style="margin-top:8px;padding:14px;border-radius:12px;background:#e8f0fb;color:#1565c0;font-weight:700;text-align:center">' + esc(nw) + "</div>" : oatt(o, ""));
    h += '<div style="display:flex;gap:8px;margin-top:8px">' + osm("hn", "رد بدون ورقة") + "</div>" + '<button type="button" class="btn" data-oa="all" style="display:block;width:100%;height:50px;margin-top:8px;background:#1f9d55;border-color:#1f9d55;color:#fff;font-size:16px;font-weight:700">أرسل الطلبية بالواتساب</button>'; if (OE === "hn") h += '<div class="small muted" style="margin-top:10px">مين اللي رد؟</div>' + opick("hn", o, []);
    if (F.length) h += '<div class="small muted" style="margin-top:14px">العروض اللي وصلت: ' + F.length + "</div>";
    F.forEach(function (s) {
      var pr = OP[o.id + s.id], z = opr(o, s), c = Object.keys(z).length, u = ounk(s).length, st = pr ? [pr, "#1565c0"] : ["عنده " + c + " من " + n + (F.length > 1 && P.low[s.id] ? " · أرخص في " + P.low[s.id] : "") + (u ? " · ما انعرف " + u : ""), u ? "#b45309" : "#555"];
      h += '<div style="padding:12px;margin-top:8px;border:1px solid #cfc8b4!important;border-radius:12px;background:#fff"><div' + (pr ? "" : ' data-osh="' + s.id + '"') + ' style="display:flex;gap:8px;align-items:center;cursor:pointer"><div style="flex:1;min-width:0"><b style="display:block">' + esc(nm(s.s)) + (s.p.src === "hand" ? ' <span class="small muted">بدون ورقة</span>' : s.p.src === "inv" ? ' <span class="small muted">من الفاتورة</span>' : "") + '</b><span class="small" style="font-weight:700;color:' + st[1] + '">' + esc(st[0]) + "</span>" + (s.snt ? '<span class="small" style="display:block;font-weight:700;color:#1f7a4d">✓ انطلب منه ' + Object.keys(s.snt.m).length + " صنف " + day(s.snt.at) + "</span>" : "") + "</div>" + (s.p.amt ? '<b style="white-space:nowrap">' + Math.round(s.p.amt).toLocaleString("en-US") + " ر</b>" : "") + "</div>";
      if (!pr) { h += '<div style="display:flex;gap:6px;margin-top:10px">' + osm("cmp", "افتح العرض", ' data-s="' + s.id + '"') + osm("ren", "غيّر المحل", ' data-s="' + s.id + '"') + osm("delask", '<span style="color:#c62828">حذف العرض</span>', ' data-s="' + s.id + '"') + "</div>"; if (OE === s.id) h += opick("rn", o, []); if (OE === "d" + s.id) h += odel(s, 1); }
      if (s.inv) { var iv = oinv(o, s); h += '<div class="small" style="margin-top:8px;font-weight:700;color:' + (iv.length ? "#c62828" : "#1f7a4d") + '">' + (iv.length ? "الفاتورة أقل من " + (s.snt ? "الطلب" : "العرض") + " في " + iv.length + " صنف:" : "✓ الفاتورة مثل " + (s.snt ? "الطلب" : "العرض")) + "</div>" + iv.slice(0, 40).map(function (y) { return '<div class="small" style="padding:4px 0;border-top:1px solid #eee">' + esc(y.x.n) + ": " + ow(y.x, y.a) + "، وفي الفاتورة " + (y.g ? ow(y.x, y.g) : "ما طلع") + "</div>"; }).join(""); }
      h += "</div>";
    });
    W.forEach(function (s) { h += '<div style="padding:12px;margin-top:8px;border:1px dashed #b9b29c!important;border-radius:12px;background:#fff"><b style="display:block">' + esc(nm(s.s)) + '</b><span class="small" style="font-weight:700;color:#b45309">أرسلت له ' + (s.ask ? Object.keys(s.ask).length + " صنف" : "الطلبية كاملة") + " " + day(s.at) + "، بانتظار عرضه</span>" + odel(s) + "</div>"; });
    /* owner 31 Dec («وين الاصناف ما اقدر ارسلها»): the items of the order are listed on its page, under the buttons */
    h += '<div style="margin-top:16px;font-weight:800">أصناف الطلبية (' + n + '):</div>' + o.it.map(function (x, i) { return '<div style="display:flex;gap:8px;padding:9px 0;border-top:1px solid #eee"><span class="small muted" style="flex:none;width:26px">' + (i + 1) + '</span><span style="flex:1;min-width:0">' + esc(x.n) + '</span><b style="white-space:nowrap">' + ow(x, up(x, x.q)) + "</b></div>"; }).join("");
    return h;
  }
  function omoney(v) { return v >= 100 ? String(Math.round(v)) : String(Math.round(v * 100) / 100); }
  function oprices(o) {
    var P = oplan(o), F = P.F, f = (OV.f !== "l" && OV.f) || (P.multi.length ? "m" : "o"), on1 = function (x) { var v = 0; F.forEach(function (s, i) { if (P.m[s.id][x.k] > 0) v += Math.max(0, odif(o, x, P.P[i][x.k])) * P.m[s.id][x.k]; }); return v; }, UP = P.multi.concat(P.one).map(function (x) { return { x: x, d: on1(x) }; }).filter(function (y) { return y.d > 0; }).sort(function (a, b) { return b.d - a.d; }).map(function (y) { return y.x; }), sq = function (k, n, t, col) { return '<button type="button" data-of="' + k + '" style="flex:1 1 0;min-width:0;padding:9px 2px;border-radius:12px;font-family:inherit;background:#fff;color:#222;border:' + (f === k ? "2px solid " + col : "1px solid #ddd") + '!important"><b style="display:block;font-size:21px;color:' + col + '">' + n + '</b><span class="small" style="font-weight:700">' + t + "</span></button>"; };
    var h = '<div class="small muted" style="margin-top:8px">الأسعار بالضريبة.' + (F.length > 1 ? " الأخضر اللي بنطلب منه، واضغط غيره إذا تبيه." : "") + '</div><div style="display:flex;gap:7px;margin:10px 0 4px">' + sq("m", P.multi.length, "عند أكثر من محل", "#1f7a4d") + sq("o", P.one.length, "عند محل واحد", "#1565c0") + (UP.length || f === "u" ? sq("u", UP.length, "أغلى من آخر مرة", "#b45309") : "") + "</div>";
    F.forEach(function (s) { if (s.p.L.length && ofac(s.p).q) h += '<div class="small" style="margin-top:6px;color:#b45309;font-weight:700">' + esc(nm(s.s)) + ": الورقة ما توضح هل السعر بالضريبة أو بدونها</div>"; });
    var L = f === "m" ? P.multi : f === "o" ? P.one : f === "u" ? UP : P.none;
    h += L.map(function (x) {
      var u = units(x)[0], got = {}, la = olast(o, x); F.forEach(function (s) { got[s.id] = P.m[s.id][x.k] || 0; });
      return '<div style="padding:11px 0;border-top:1px solid #eee"><b style="display:block">' + esc(x.n) + '</b><span class="small muted">طلبت ' + ow(x, x.q) + (f === "n" ? "" : " · السعر لل" + u[1]) + "</span>" + (la && f !== "n" ? '<span class="small" style="display:block;color:#555">' + (la.t ? "آخر مرة " + omoney(la.u * u[0]) + (la.s ? " من " + esc(nm(la.s)) : "") + " " + day(la.t) : "تكلفته المسجلة عندنا " + omoney(la.u * u[0])) + "</span>" : "") + (f === "n" ? "" : '<div style="' + G3 + ';margin-top:7px">' + F.map(function (s, i) { var z = P.P[i][x.k], on = got[s.id] > 0, d = z ? odif(o, x, z) * u[0] : 0; return z ? '<button type="button" data-opi="' + esc(s.id + "|" + x.k) + '" style="min-height:58px;padding:5px 2px;border-radius:10px;font-family:inherit;color:#222;background:' + (on ? "#e7f4ec" : "#fff") + ";border:" + (on ? "2px solid #1f7a4d" : "1px solid #ddd") + '!important"><span class="small" style="display:block">' + esc(nm(s.s)) + '</span><b style="color:' + (on ? "#1f7a4d" : "#222") + '">' + (z.u > 0 ? omoney(z.u * u[0]) : "بدون سعر") + "</b>" + (d ? '<span class="small" style="display:block;font-weight:700;color:' + (d > 0 ? "#c62828" : "#1f7a4d") + '">' + (d > 0 ? "أغلى " : "أرخص ") + omoney(Math.abs(d)) + "</span>" : "") + (z.rv ? '<span class="small" style="display:block;color:#b45309">راجع السعر</span>' : "") + (olack(x, x.q, z.h) ? '<span class="small" style="display:block;color:#c62828">عنده ' + ow(x, z.h) + "</span>" : "") + "</button>" : '<div style="min-height:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:10px;background:#f6f5f1;text-align:center;padding:5px 2px"><span class="small">' + esc(nm(s.s)) + '</span><span class="small muted">ما عنده</span></div>'; }).join("") + "</div>") + "</div>";
    }).join("") || '<div class="small muted" style="padding:14px 0;text-align:center">ما فيه أصناف</div>';
    return h;
  }
  /* each shop gets only its own items, under the names it wrote itself */
  function odmsg(o, s, m, pr) { return "السلام عليكم، نعتمد هالأصناف من عرضكم، أسواق طيبة (" + day(Date.now()) + "):\n" + o.it.filter(function (x) { return m[x.k] > 0; }).map(function (x, i) { return (i + 1) + "- " + ((pr[x.k] || {}).l || x.n) + " : " + words(x, up(x, m[x.k])); }).join("\n"); }
  function odist(o) {
    var P = oplan(o), R = orem(o), h = "", all = 0, gone = P.drop.map(function (b) { return b.s.id; });
    if (P.opt) {
      var row = function (m, t, sub) { var A = P.opt[m - 1], on = P.mode === m; return '<button type="button" data-oa="md" data-v="' + m + '" style="display:flex;gap:10px;align-items:center;width:100%;margin-top:7px;padding:11px 10px;border-radius:12px;font-family:inherit;text-align:start;color:#222;background:' + (on ? "#e7f4ec" : "#fff") + ";border:" + (on ? "2px solid #1f7a4d" : "1px solid #ddd") + '!important"><span style="flex:none;width:20px;height:20px;border-radius:50%;border:2px solid ' + (on ? "#1f7a4d" : "#999") + ";background:" + (on ? "radial-gradient(#1f7a4d 45%,#fff 50%)" : "#fff") + '"></span><span style="flex:1;min-width:0"><b style="display:block">' + t + '</b><span class="small muted">' + sub + '</span></span><b style="flex:none;white-space:nowrap">' + Math.round(A.t).toLocaleString("en-US") + " ر</b></button>"; };
      h += '<div style="margin-top:10px;font-weight:800">اختر طريقة الطلب:</div>' + row(1, "من محل أختاره، والباقي من الثاني", "كل اللي عند " + esc(nm(P.m1.s)) + " منه") + row(2, "من المحل الأرخص، والباقي من الثاني", "الأرخص للطلبية كلها: " + esc(nm(P.m2.s))) + row(3, "كل صنف من أرخص محل", "السواق ياخذ الرخيص من كل محل");
      if (P.mode === 1) h += '<div class="small muted" style="margin-top:10px">اختر المحل:</div><div style="' + G3 + ';margin-top:5px">' + P.F.map(function (s) { return otile('data-oa="mds" data-s="' + s.id + '"', esc(nm(s.s)), "", P.m1 === s); }).join("") + "</div>";
      if (P.mode === 3) { h += '<div style="margin-top:12px;font-weight:700">ما نروح لمحل إذا كان توفيره أقل من:</div><div style="display:flex;gap:6px;margin-top:6px">' + [[0, "بدون حد"], [50, "50 ر"], [100, "100 ر"], [200, "200 ر"]].map(function (v) { return osm("mn", v[1], ' data-v="' + v[0] + '"', omn(o) === v[0]); }).join("") + "</div>"; P.drop.forEach(function (b) { h += '<div class="small" style="margin-top:8px;padding:10px;border-radius:12px;background:#fff6e5;font-weight:700">ما يستاهل نروح لـ ' + esc(nm(b.s.s)) + ": " + b.n + " صنف" + (b.d > 0.5 ? "، وفرقها " + Math.round(b.d) + " ر بس" : " بنفس السعر") + ". نقلناها للباقي.</div>"; }); }
      h += '<div style="margin-top:14px;font-weight:800">كل محل وأصنافه:</div>';
    } else h += '<div class="small muted" style="margin-top:8px">هذي الأصناف اللي عنده من طلبيتنا. إذا جاك عرض ثاني تطلع لك طرق الطلب.</div>';
    P.F.forEach(function (s, i) {
      if (gone.indexOf(s.id) >= 0) return; var m = P.m[s.id], K = o.it.filter(function (x) { return m[x.k] > 0; }), op = OE === "l" + s.id; all += P.c[s.id];
      h += '<div style="padding:12px;margin-top:10px;border:1px solid #cfc8b4!important;border-radius:12px;background:#fff"><div style="display:flex;gap:8px;align-items:center"><div style="flex:1;min-width:0"><b style="display:block;font-size:17px">' + esc(nm(s.s)) + '</b><span class="small muted">' + K.length + " صنف</span></div>" + (P.c[s.id] > 0 ? '<b style="white-space:nowrap">' + Math.round(P.c[s.id]).toLocaleString("en-US") + " ر</b>" : "") + "</div>";
      if (!K.length) { h += '<div class="small muted" style="margin-top:4px">ما طلع أرخص في شي</div></div>'; return; }
      if (s.snt) h += '<div class="small" style="margin-top:6px;font-weight:700;color:#1f7a4d">✓ انرسلت له ' + day(s.snt.at) + (s.snt.by ? " — " + esc(s.snt.by) : "") + "</div>";
      h += '<div style="display:flex;gap:6px;margin-top:8px">' + osm("lst", op ? "أخفِ الأصناف" : "شوف الأصناف", ' data-s="' + s.id + '"') + (s.snt ? osm("unsnt", "ألغِ الإرسال", ' data-s="' + s.id + '"') : "") + "</div>";
      if (op) h += K.map(function (x) { var z = P.P[i][x.k]; return '<div class="small" style="display:flex;gap:8px;padding:7px 0;border-top:1px solid #eee"><span style="flex:1;min-width:0">' + esc(x.n) + "</span><b>" + ow(x, up(x, m[x.k])) + "</b>" + (z && z.u > 0 ? '<span class="muted">' + Math.round(z.u * m[x.k]).toLocaleString("en-US") + " ر</span>" : "") + "</div>"; }).join("");
      h += '<button type="button" class="btn' + (s.snt ? " ghost" : "") + '" data-oa="snd" data-s="' + s.id + '" style="width:100%;margin-top:8px;padding:12px 6px' + (s.snt ? "" : ";background:#1f9d55;border-color:#1f9d55;color:#fff") + '">' + (s.snt ? "أرسلها مرة ثانية" : "أرسل بالواتساب") + "</button></div>";
    });
    if (all > 0 && P.F.length > 1) h += '<div style="margin-top:10px;font-weight:800;text-align:center">المجموع ' + Math.round(all).toLocaleString("en-US") + " ر بالضريبة</div>" + (P.save && P.save.d >= 1 ? '<div style="margin-top:4px;font-weight:800;text-align:center;color:#1f7a4d">وفّرت ' + Math.round(P.save.d).toLocaleString("en-US") + " ر عن لو أخذنا كل اللي عند " + esc(nm(P.save.s.s)) + " منه</div>" : "");
    if (R.length) h += obtn("fwd", "ما عند أحد: أرسلها لمحل ثاني (" + R.length + " صنف)", 1);
    return h;
  }
  function osnd(o, sid) {
    var P = oplan(o), i = P.F.map(function (s) { return s.id; }).indexOf(sid), s = P.F[i], m = {}; if (!s) return; o.it.forEach(function (x) { if (P.m[sid][x.k] > 0) m[x.k] = up(x, P.m[sid][x.k]); });
    if (!navigator.share) return say("هذا المتصفح ما يرسل — افتح الدفتر من الجوال");
    shareLong(odmsg(o, s, m, P.P[i])).then(function () { return opost({ a: "snt", id: o.id, sh: sid, m: m }); }).catch(function () { });
  }
  function oinv(o, s) { var a = s.snt ? s.snt.m : ohave(o, s), g = osum(s.inv.L), q = oask(o, s); return o.it.filter(function (x) { return a[x.k] > 0 && q[x.k]; }).map(function (x) { return { x: x, a: a[x.k], g: g[x.k] || 0 }; }).filter(function (y) { return olack(y.x, y.a, y.g) > 0; }); }
  function ocard(o, s, R) {
    var c = ocmp(o, s), rm = {}, f = ((OV.f === "u" && !c.u.length) || OV.f === "l" || OV.f === "f" ? "" : OV.f) || (c.u.length ? "u" : "h"), src = {}, PR = opr(o, s), xt = s.p.L.filter(function (l) { return l.how === "extra" && l.q > 0; }); R.forEach(function (y) { rm[y.x.k] = y.r; }); s.p.L.forEach(function (l, i) { if (l.k) (src[l.k] = src[l.k] || []).push({ l: l, i: i }); });
    var sq = function (k, n, t, col, on) { return '<button type="button" data-of="' + k + '" style="flex:1 1 0;min-width:0;padding:10px 2px;border-radius:12px;font-family:inherit;background:#fff;color:#222;border:' + (on ? "2px solid " + col : "1px solid #ddd") + '!important"><b style="display:block;font-size:21px;color:' + col + '">' + n + '</b><span class="small" style="font-weight:700">' + t + "</span></button>"; };
    var h = '<div style="font-size:19px;font-weight:800">' + esc(nm(s.s)) + '</div><div class="small muted">' + (s.p.src === "hand" ? "رد بدون ورقة: عدّل اللي ناقص عنده" : s.p.src === "inv" ? "من الفاتورة " + day(s.p.at) : "الورقة " + day(s.p.at) + (s.p.by ? " — أضافها " + esc(s.p.by) : "")) + " · طلبت " + Object.keys(oask(o, s)).length + " صنف</div>";
    h += '<div style="display:flex;gap:6px;margin:10px 0 4px">' + sq("h", c.f.length + c.p.length, "عنده", "#1f7a4d", f === "h") + (c.p.length ? sq("p", c.p.length, "عدده ناقص", "#c62828", f === "p") : "") + sq("n", c.n.length, "ما عنده", "#c62828", f === "n") + (xt.length ? sq("x", xt.length, "ما طلبناه", "#b45309", f === "x") : "") + (c.u.length ? sq("u", c.u.length, "ما انعرف", "#b45309", f === "u") : "") + "</div>";
    if (OP[o.id + s.id]) h += '<div class="small" style="color:#1565c0;font-weight:700">' + esc(OP[o.id + s.id]) + "</div>";
    if (s.p.lc && s.p.lc > s.p.L.length) h += '<div class="small" style="color:#c62828;font-weight:700">الورقة فيها ' + s.p.lc + " سطر، وانقرأ منها " + s.p.L.length + "</div>";
    var dl = OP[o.id + s.id] ? "" : odel(s, 1);     if (f === "x") return h + s.p.L.map(function (l, i) { return l.how === "extra" && l.q > 0 ? '<div style="padding:10px 0;border-top:1px solid #eee"><div style="display:flex;gap:8px;align-items:center"><div style="flex:1;min-width:0"><b>' + esc(l.n) + '</b><span class="small muted"> · ' + esc(l.q) + " " + esc(l.unit || "") + '</span></div><button type="button" class="btn sm ghost" data-oa="oth" data-i="' + i + '" style="flex:none;padding:9px 12px">إلا، طلبناه</button></div>' + (OT === i ? opickItem(o, c) : "") + "</div>" : ""; }).join("") + dl;
    if (f === "u") { h += '<div class="small muted" style="padding:6px 0">أسطر في الورقة ما عرفنا أي صنف هي:</div>' + c.u.map(function (y) { var g = y.l.sg && o.it.filter(function (x) { return x.k === y.l.sg; })[0], e = ' data-i="' + y.i + '"'; return '<div style="padding:10px 0;border-top:1px solid #eee"><b>' + esc(y.l.n) + '</b><span class="small muted"> · ' + esc(y.l.q) + " " + esc(y.l.unit || "") + "</span>" + (OT === y.i ? opickItem(o, c) : (g ? '<div class="small" style="margin-top:4px">هو «<b>' + esc(g.n) + "</b>»؟</div>" : "") + '<div style="display:flex;gap:6px;margin-top:6px">' + (g ? osm("yes", "نعم", e, 1) : "") + osm("oth", g ? "لا، صنف ثاني" : "اختر الصنف", e) + osm("no", "ما طلبناه", e) + "</div>") + "</div>"; }).join(""); return h + (c.p.length + c.n.length ? '<button type="button" class="btn ghost" data-of="l" style="width:100%;margin-top:12px;padding:13px 6px">شوف أصناف العرض</button>' : "") + dl; }
    var L = f === "p" ? c.p : f === "n" ? c.n : c.p.concat(c.f);
    h += '<div class="small muted" style="padding:4px 0 6px">' + (f === "n" ? "طلبناها وما جت في عرضه. إذا عنده منها اضغط «تعديل» واكتب العدد." : "إذا عنده أقل أو أكثر من المكتوب اضغط «تعديل» واكتب العدد.") + "</div>";
    h += L.map(function (y) {
      var k = y.x.k, r = rm[k], w = (src[k] || []).filter(function (z) { return z.l.how !== "link"; })[0], ed = s.ed && s.ed[k] != null;
      var z = PR[k], u1 = units(y.x)[0], d = z ? odif(o, y.x, z) * u1[0] : 0, opn = OE === "q" + k;
      return '<div style="display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid #eee">' + (r && f !== "h" ? '<input type="checkbox" data-ox="' + esc(k) + '"' + (OX[o.id + k] ? "" : " checked") + ' aria-label="مع الباقي" style="width:26px;height:26px;flex:0 0 26px;margin:0">' : "") + '<div style="flex:1;min-width:0"><div data-oa="ed" data-k="' + esc(k) + '" style="display:flex;gap:8px;align-items:center;cursor:pointer"><div style="flex:1;min-width:0"><b style="display:block">' + esc(y.x.n) + '</b><span class="small">طلبت ' + ow(y.x, y.a) + " · " + (y.g ? (olack(y.x, y.a, y.g) ? '<b style="color:#c62828">عنده ' + ow(y.x, y.g) + "</b>" : "عنده " + ow(y.x, y.g)) : '<b style="color:#c62828">ما عنده</b>') + (ed ? " (معدّل)" : "") + "</span>" + (z && z.u > 0 ? '<span class="small" style="display:block">السعر ' + omoney(z.u * u1[0]) + " لل" + u1[1] + (z.rv ? ' <b style="color:#b45309">راجع السعر</b>' : d ? ' <b style="color:' + (d > 0 ? "#c62828" : "#1f7a4d") + '">' + (d > 0 ? "أغلى " : "أرخص ") + omoney(Math.abs(d)) + " من آخر مرة</b>" : "") + "</span>" : "") + '</div><span class="small" style="flex:none;color:#1f6f54;font-weight:700">' + (opn ? "إغلاق" : "تعديل") + "</span></div>"
        + (opn ? (w ? '<div class="small muted" style="margin-top:6px">في الورقة: ' + esc(w.l.n) + "</div>" : "") + '<div class="small" style="margin-top:6px;font-weight:700">كم عنده فعلاً؟</div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px">' + split(y.x, y.g).map(function (a) { return '<label style="display:flex;gap:5px;align-items:center"><input inputmode="numeric" data-ou="' + a[2] + '" value="' + (a[0] || "") + '" placeholder="0" aria-label="' + a[1] + '" style="width:58px;height:42px;text-align:center;font-size:18px;font-weight:700;border:2px solid #1f6f54;border-radius:10px"><span style="font-weight:700">' + a[1] + "</span></label>"; }).join("") + '<button type="button" class="btn sm" data-oa="save" data-k="' + esc(k) + '">حفظ</button></div>' + (w ? '<div style="display:flex;margin-top:6px">' + osm("no", "هذا السطر مو لهذا الصنف", ' data-i="' + w.i + '"') + "</div>" : "") : "") + "</div></div>";
    }).join("") || '<div class="small muted" style="padding:12px 0;text-align:center">ما فيه أصناف</div>';
    var n = R.filter(function (y) { return !OX[o.id + y.x.k]; }).length;
    if (n && (f === "n" || f === "p")) h += obtn("fwd", "أرسل اللي ما عند أحد لمحل ثاني (" + n + " صنف)");
    if (s.p.src !== "inv" && !OP[o.id + s.id]) h += '<div class="small muted" style="margin-top:14px">' + (s.p.src === "hand" ? "وصلت ورقته؟" : "ورقة أحدث من نفس المحل:") + "</div>" + oatt(o, s.id); if (!OP[o.id + s.id]) h += odel(s, 1);
    return h;
  }
  function opickItem(o, c) { var t = OG.trim(), W = t.split(/\s+/).filter(Boolean), A = c.n.concat(c.p, c.f).filter(function (y) { return W.every(function (w) { return y.x.n.indexOf(w) >= 0; }); }).slice(0, 8); return '<input data-og="1" value="' + esc(OG) + '" placeholder="ابحث في أصناف الطلبية" style="width:100%;box-sizing:border-box;height:42px;margin-top:6px;font-size:16px;border:1px solid #999;border-radius:10px;padding:0 10px"><div data-ogr="1">' + opickRows(A) + "</div>"; }
  function opickRows(A) { return A.map(function (y) { return '<button type="button" data-opk="' + esc(y.x.k) + '" style="display:block;width:100%;text-align:start;margin-top:4px;padding:10px;border:1px solid #ddd!important;border-radius:8px;background:#fff;color:#222;font-family:inherit">' + esc(y.x.n) + "</button>"; }).join(""); }
  /* shops: whoever brought most of what is left first, then the Qassim shops */
  function oshops(o, R) { var n = {}, K = {}; R.forEach(function (y) { K[y.x.k] = 1; }); ((D && D.items) || []).forEach(function (x) { if (K[nk(x.c)]) (x.src || []).forEach(function (s) { if (s[3] !== "b" && s[3] !== "h" && s[1]) n[s[0]] = (n[s[0]] || 0) + 1; }); }); ((D && D.qreps) || []).forEach(function (s) { n[s] = n[s] || 0; }); var had = o.sh.map(function (s) { return s.s; }); return Object.keys(n).filter(function (s) { return had.indexOf(s) < 0; }).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 7); }
  function opick(a, o, R) { return '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:10px">' + oshops(o, R).map(function (s) { return '<button type="button" data-o' + a + '="' + esc(s) + '" style="padding:12px 4px;border-radius:12px;font-family:inherit;font-weight:700;background:#fff;color:#222;border:' + (ON === s && a === "to" ? "2px solid #b8860b" : "1px solid #ddd") + '!important">' + esc(nm(s)) + "</button>"; }).join("") + '</div><div style="display:flex;gap:6px;margin-top:7px"><input data-onw="1" value="' + esc(OQ) + '" placeholder="محل ثاني: اكتب اسمه" style="flex:1;min-width:0;height:44px;font-size:16px;border:1px solid #999;border-radius:10px;padding:0 10px"><button type="button" class="btn sm" data-oa="' + a + 'w">اختر</button></div>'; }
  function omsg(R) { return "السلام عليكم، طلبية أسواق طيبة (" + day(Date.now()) + "):\n" + "عدد الأصناف: " + R.length + "\n" + R.map(function (y, i) { return (i + 1) + "- " + y.x.n + " : " + words(y.x, up(y.x, y.r)); }).join("\n"); }
  /* owner 31 Dec («ليش ما اقدر اسوي فيها شيء ولا اعدل»): before sending, every item can be ticked off and its quantity changed (OW: the quantity he set, in pieces) */
  var OW = {};
  function obase(o) { return (OV.m === "all" ? o.it.map(function (x) { return { x: x, r: x.q }; }) : orem(o)).map(function (y) { var w = OW[o.id + y.x.k]; return w != null ? { x: y.x, r: w, e: 1 } : y; }); }
  function owhat(o) { return obase(o).filter(function (y) { return !OX[o.id + y.x.k] && y.r > 0; }); }
  function ofwd(o) {
    var R = owhat(o), n = orem(o).length, F = ofs(o).length, h = '<div style="font-size:19px;font-weight:800">أرسل لمين؟</div><div class="small muted">اختر المحل، ويطلع لك زر الإرسال. الطلبية تنرسل ملف واحد.</div>';
    if (F) h += '<div style="display:flex;gap:7px;margin-top:8px">' + osm("m0", "اللي ما عند أحد (" + n + ")", "", OV.m !== "all") + osm("m1", "الطلبية كاملة (" + o.it.length + ")", "", OV.m === "all") + "</div>"; else h += '<div class="small muted">الطلبية كاملة: ' + o.it.length + " صنف</div>";
    var B = obase(o); if (!B.length) return h + '<div class="small muted" style="margin-top:10px">ما بقي شي ينرسل.</div>'; h += opick("to", o, B);
    var bt = 'type="button" style="flex:none;width:46px;height:44px;border-radius:10px;font-family:inherit;font-size:22px;font-weight:800;background:#fff;color:#1f6f54;border:1px solid #1f6f54!important"';
    h += '<div style="display:flex;gap:6px;align-items:center;margin-top:14px"><b style="flex:1;min-width:0">في الطلب ' + R.length + " من " + B.length + '</b>' + osm("xa1", "حدد الكل") + osm("xa0", "شيل الكل") + '</div><div class="small muted" style="margin-top:4px">شيل علامة الصح عن اللي ما تبيه، وغيّر العدد بالزائد والناقص.</div>';
    h += B.map(function (y, i) { var k = y.x.k, off = OX[o.id + k] || !(y.r > 0); return '<div style="display:flex;gap:8px;align-items:center;padding:9px 0;border-top:1px solid #eee' + (off ? ";opacity:.45" : "") + '"><input type="checkbox" data-ox="' + esc(k) + '"' + (OX[o.id + k] ? "" : " checked") + ' aria-label="في الطلب" style="width:26px;height:26px;flex:0 0 26px;margin:0"><div style="flex:1;min-width:0"><b style="display:block">' + esc(y.x.n) + '</b><span class="small" style="font-weight:700;color:' + (y.e ? "#b45309" : "#1f6f54") + '">' + ow(y.x, up(y.x, y.r)) + (y.e ? " (معدّل)" : "") + '</span></div><button ' + bt + ' data-oa="qm" data-k="' + esc(k) + '" aria-label="أقل">−</button><button ' + bt + ' data-oa="qp" data-k="' + esc(k) + '" aria-label="أكثر">+</button></div>'; }).join("");
    return h + '<div style="position:sticky;bottom:calc(84px + env(safe-area-inset-bottom, 0px));z-index:5;margin-top:10px">' + (!R.length ? '<div style="padding:13px;border-radius:12px;background:#eee;color:#555;text-align:center;font-weight:700">ما فيه صنف محدد</div>' : ON ? '<button type="button" class="btn" data-oa="send" style="display:block;width:100%;height:52px;background:#1f9d55;border-color:#1f9d55;color:#fff;font-size:16px;font-weight:700">أرسل ' + R.length + " صنف بالواتساب: " + esc(nm(ON)) + "</button>" : '<div style="padding:13px;border-radius:12px;background:#fff3cd;color:#7a5b00;text-align:center;font-weight:700;border:1px solid #e0c36a!important">اختر المحل من فوق عشان يطلع زر الإرسال</div>') + "</div>";
  }
  function osend(o) {
    var R = owhat(o), to = ON, ask = {}, all = OV.m === "all" && !obase(o).some(function (y) { return y.e || OX[o.id + y.x.k]; }); if (!R.length || !to) return; R.forEach(function (y) { ask[y.x.k] = up(y.x, y.r); });
    if (!navigator.share) return say("هذا المتصفح ما يرسل — افتح الدفتر من الجوال");
    shareLong(omsg(R)).then(function () { return opost({ a: "fwd", id: o.id, s: to, ask: ask, all: all ? 1 : 0 }, function () { ON = ""; OQ = ""; OV = { id: o.id, v: "o" }; }); }).catch(function () { });
  }
  /* reading the paper: two PDF pages (or one photo) at a time, so a long paper is read whole */
  var OPR = "هذه صورة عرض سعر أو فاتورة من محل جملة سعودي، جاءت رداً على طلبية من «أسواق طيبة». اقرأ كل سطر صنف في الجدول كما هو مكتوب، من أول الصفحة إلى آخرها، ولا تخترع ما لا يُقرأ ولا تترك سطراً. لا تكتب أسطر المجاميع. إذا ظهر السطر نفسه في صورتين متداخلتين فاكتبه مرة واحدة.\nلكل سطر: name = الاسم كما هو مكتوب حرفياً، nameAr = الاسم بالعربي مع الحجم ورقم الصنف إن وجد، qty = الكمية المكتوبة رقماً، unit = الوحدة المكتوبة (كرتون أو شد أو علبة أو حبة) أو فارغ، price = سعر الوحدة، total = إجمالي السطر، ppu = عدد الحبات في الكرتون إن كان مكتوباً (مثل الرقم بعد النجمة)، na = true فقط إذا كُتب أن الصنف غير متوفر.\nأعد JSON فقط: {\"supplier\":\"\",\"amount\":null,\"vatIncluded\":null,\"lineCount\":null,\"items\":[{\"name\":\"\",\"nameAr\":\"\",\"qty\":0,\"unit\":\"\",\"price\":null,\"total\":null,\"ppu\":null,\"na\":false}]}\nsupplier = اسم المحل صاحب الورقة كما هو مكتوب أعلاها. amount = المبلغ النهائي شامل الضريبة إن ظهر في هذه الصفحات. vatIncluded = true إذا كان إجمالي الأسطر شاملاً الضريبة، false إذا كانت الضريبة تضاف تحت، null إن لم يتضح. lineCount = رقم آخر سطر في الجدول إن كانت الأسطر مرقّمة.";
  /* owner 29 Dec («الزر اللي ترفق البي دي اف وين راح»): the attach squares are always under the group. With no sent order the list as it stands now becomes the order (the same record «أرسل» makes), then the paper is read against it */
  function onew(to) {
    var skipped = ofSup(to).filter(function (x) { return X[xk(x, to)]; }).map(function (x) { return xk(x, to); }), L = ofSup(to).filter(function (x) { return !X[xk(x, to)]; }).map(function (x) { return { c: x.c, order: +num(want(x)) || 0 }; }).filter(function (x) { return x.order > 0; }), A = (D.adds || []).filter(function (a) { return a.g === to; });
    if (!L.length && !A.length) { say("ما فيه عدد مطلوب — اكتب الطلب أول"); return Promise.resolve(""); } var t0 = Date.now() - 5000; ONW = to; redraw();
    return fetch("/api/short/sent", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ sup: to, skipped: skipped, emp: (S.xId || {}).emp, adds: A.map(function (a) { return a.id; }), addl: A.map(function (a) { return { c: a.c, n: a.n, q: a.q }; }), items: L.map(function (x) { return { code: x.c, qty: x.order }; }) }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; L.forEach(function (x) { delete Q[x.c]; clearTimeout(qt[x.c]); delete E[nk(x.c)]; }); skipped.forEach(function (c) { delete X[c]; }); XT = Date.now(); return fetch("/api/short/ord", { credentials: "same-origin", cache: "no-store" }); }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; OL = j.L; OM = OA = Date.now(); var o = OL.filter(function (x) { return x.g === to && x.at >= t0; })[0]; ONW = ""; at = 0; load(); if (!o) throw 0; return o.id; }).catch(function () { ONW = ""; say("ما انحفظت الطلبية — تأكد من النت"); redraw(); return ""; });
  }
  function ofile(o, sid, kind) {
    var f = document.getElementById("shPap"); if (!f) { f = document.createElement("input"); f.type = "file"; f.multiple = true; f.id = "shPap"; f.style.display = "none"; f.addEventListener("change", function () { var L = Array.prototype.slice.call(f.files || []); f.value = ""; if (!L.length) return; var o0 = f.dataset.o; if (o0.indexOf("new:") === 0) onew(o0.slice(4)).then(function (id) { if (id) oread(id, "", L); }); else oread(o0, f.dataset.s, L); }); document.body.appendChild(f); }
    f.accept = kind === "pdf" ? "application/pdf,.pdf" : "image/*"; f.dataset.o = o.id; f.dataset.s = sid; f.click();
  }
  async function oread(oid, sid, files) {
    var isP = function (f) { return f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""); }, D1 = files.filter(isP), PH = files.filter(function (f) { return !isP(f); }), G9 = D1.map(function (f) { return [f]; }); if (PH.length) G9.push(PH); if (OP[oid + (sid || "new")]) return;
    for (var i9 = 0; i9 < G9.length; i9++) await oread1(oid, sid, G9[i9], G9.length > 1 ? "عرض " + (i9 + 1) + " من " + G9.length + ": " : "");
  }
  async function oread1(oid, sid0, files, pre) {
    var sid = sid0, key = oid + (sid || "new"), pr = function (t) { if (t) OP[key] = pre + t; else delete OP[key]; redraw(); }, isP = function (f) { return f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""); }, pdf = files.some(isP); if (!OV || OV.id !== oid) { OV = { id: oid, v: "o" }; OE = ""; } pr("أفتح الورقة…");
    try {
      var G = [];
      for (var f of files) { if (isP(f)) { var pg = await pdfToImgs(f); for (var i = 0; i < pg.length; i += 2) G.push(pg.slice(i, i + 2)); } else { var b = f; try { b = await shrink(f, true); } catch (e) { } try { var im = await loadImg(b); if (im.naturalWidth > im.naturalHeight * 1.15) { var dg = await detectRot(b); if (dg) b = await rotateBlob(b, dg); } } catch (e) { } G.push(await toTiles([b])); } }
      var smp = await useSample(); if (!smp) throw new Error("nosample"); var L = [], amt = null, name = "", lc = 0, vi = null;
      for (var g = 0; g < G.length; g++) {
        pr("أقرأ الورقة… " + (G.length > 1 ? (g + 1) + " من " + G.length : "")); var r = await readTry(smp, OPR, { images: G[g], modelTier: "default" }, function (x) { return Array.isArray(x.items); }, null, null, 180000); if (!r || !Array.isArray(r.items)) throw new Error("read");
        var tail = L.slice(-12).map(function (x) { return x.name + "|" + x.qty + "|" + x.total; }); r.items.forEach(function (x) { if (!x || !(x.name || x.nameAr)) return; if (tail.indexOf(x.name + "|" + x.qty + "|" + x.total) >= 0) return; L.push(x); });
        if (r.amount != null) amt = numA(r.amount); if (r.supplier && !name) name = r.supplier; if (typeof r.vatIncluded === "boolean" && vi == null) vi = r.vatIncluded; lc = Math.max(lc, Math.round(numA(r.lineCount)) || 0);
      }
      if (!L.length) throw new Error("empty"); pr("أقارنها بالطلبية…");
      var o = await opost({ a: "paper", id: oid, sh: sid, src: pdf ? "pdf" : "photo", lines: L.map(function (x) { return { name: x.name, nameAr: x.nameAr, qty: numA(x.qty), unit: x.unit, price: x.price == null ? 0 : numA(x.price), total: x.total == null ? 0 : numA(x.total), ppu: x.ppu == null ? 0 : numA(x.ppu), na: x.na === true }; }), amt: amt, name: name, lc: lc, vi: vi }, null, 1);
      if (o) { var sh9 = o.last || sid; pr(""); if (OV && OV.id === oid) OV = sid0 ? { id: oid, v: "o", sh: sh9 } : { id: oid, v: "o" }; await oai(oid, sh9, smp); }
    } catch (e) { say("ما انقرأت الورقة — جرّب مرة ثانية أو صوّرها أوضح"); try { diag({ stage: "ordPaper", err: String(e && e.message || e).slice(0, 160) }); } catch (x) { } }
    pr("");
  }
  /* lines whose names are written differently: the reader ties them to the ordered items by meaning; the server refuses a tie whose size or number is different */
  var OAI = {};
  async function oai(oid, sid, smp) {
    var key = oid + sid, o = (OL || []).filter(function (x) { return x.id === oid; })[0], s = o && o.sh.filter(function (x) { return x.id === sid; })[0]; if (!s || !s.p || OAI[key + s.p.at]) return; OAI[key + s.p.at] = 1;
    var U = ounk(s), used = {}; if (!U.length) return; s.p.L.forEach(function (l) { if (l.k) used[l.k] = 1; }); var a = oask(o, s), I = o.it.filter(function (x) { return a[x.k] && !used[x.k]; }); if (!I.length) return;
    OP[key] = "أتعرّف على الأصناف…"; redraw(); try {
      smp = smp || await useSample(); if (!smp) return; var m = {}, sure = {}, got = true;
      for (var i = 0; i < U.length; i += 45) {
        var P = U.slice(i, i + 45), left = I.filter(function (x) { return !Object.keys(m).some(function (q) { return m[q] === x.k; }); });
        var q = "محل بقالة أرسل طلبية، ورد عليه محل الجملة بورقة فيها الأصناف بأسماء مكتوبة بطريقته. لكل سطر من الورقة حدّد أي صنف من الطلبية هو نفس المنتج (نفس الماركة ونفس النوع والنكهة ونفس الحجم). اختلاف الحجم أو النكهة أو الرقم يعني صنفاً آخر. الأسماء مكتوبة بإملاء مختلف (مثل: ساس = سامسا أو ساسا، هنا = هناء، صني = صلي)، وقد يزيد سطر الورقة كلمات مثل علب أو رخيص أو بلاستيك أو عدد الكرتون بعد النجمة، وهذا لا يجعله صنفاً آخر. أما ماركة مختلفة فصنف آخر. إن لم يوجد في الطلبية فاكتب null، فأكثر الأوراق فيها أصناف لم تُطلب. اكتب سطراً في الجواب لكل L. sure = true إذا كان هو نفس المنتج، و false إذا كان محتملاً فقط.\nأسطر الورقة:\n" + P.map(function (y, j) { return "L" + j + ": " + y.l.n + (y.l.n2 && y.l.n2 !== y.l.n ? " / " + y.l.n2 : "") + (y.l.ppu ? " (الكرتون " + y.l.ppu + ")" : ""); }).join("\n") + "\nأصناف الطلبية:\n" + left.map(function (x, j) { return "I" + j + ": " + x.n + (x.pk && x.pk[0] ? " (الكرتون " + x.pk[0] + ")" : ""); }).join("\n") + '\nأعد JSON فقط: {"m":[{"l":0,"i":0,"sure":true}]} حيث l رقم السطر و i رقم الصنف أو null.';
        var r = await readTry(smp, q, { modelTier: "deep" }, function (x) { return Array.isArray(x.m); }, null, null, 120000); if (!r || !Array.isArray(r.m)) got = false; ((r && r.m) || []).forEach(function (z) { var y = P[+String(z.l).replace(/\D/g, "")], x = z.i == null ? null : left[+String(z.i).replace(/\D/g, "")]; if (y && x) { m[y.i] = x.k; sure[y.i] = z.sure === true; } });
      }
      await opost({ a: "map", id: oid, sh: sid, by: "ai", all: got ? 1 : 0, m: m, sure: sure });
    } catch (e) { } finally { delete OP[key]; redraw(); }
  }
  /* an invoice compared by the server while nobody was here still has names to tie */
  function ocheck() { var o = oget(); if (!o) return; o.sh.forEach(function (s) { if (s.p && !s.p.ai && s.p.src !== "hand" && !OP[o.id + s.id] && ounk(s).length) oai(o.id, s.id); }); }
  function oclick(t) {
    var b, o; if (b = t.closest("[data-opf]")) { var pz = b.getAttribute("data-opf").split("|"); ofile({ id: pz[0] }, pz[1], pz[2]); return true; }
    if (b = t.closest("[data-orm]")) { var rz = b.getAttribute("data-orm").split("|"); if (rz[0] !== "ok") { OE = rz[0] === "ask" ? "rm" + rz[1] : ""; redraw(); return true; } b.disabled = true; opost({ a: "rm", id: rz[1] }, function () { OE = ""; OV = null; OL = OL.filter(function (x) { return x.id !== rz[1]; }); at = 0; load(); }); return true; }
    if (t.closest("[data-ore]")) { oload(2); return true; }
    if (t.closest("[data-orepa]")) { REPA = !REPA; redraw(); return true; }
    if (b = t.closest("[data-oo]")) { OV = { id: b.getAttribute("data-oo"), v: "o" }; OE = ""; ON = ""; redraw(); ocheck(); return true; }
    if (!OV || !(o = oget())) return false; var go = function (v) { OV = Object.assign({ id: o.id }, v); OE = ""; OT = null; redraw(); var e = document.getElementById("shBox"); if (e) { e.scrollIntoView(); scrollBy(0, -75); } };
    if (b = t.closest("[data-osh]")) { go({ v: "o", sh: b.getAttribute("data-osh") }); return true; }
    if (b = t.closest("[data-of]")) { OV.f = OV.f === b.getAttribute("data-of") ? "l" : b.getAttribute("data-of"); OE = ""; OT = null; redraw(); return true; }
    if (t.dataset && t.dataset.ox != null) { OX[o.id + t.dataset.ox] = t.checked ? 0 : 1; setTimeout(redraw, 0); return true; }
    if (b = t.closest("[data-oto]")) { ON = b.getAttribute("data-oto"); redraw(); return true; }
    if (b = t.closest("[data-ohn]")) { opost({ a: "hand", id: o.id, s: b.getAttribute("data-ohn") }, function (n) { OV = { id: o.id, v: "o", sh: n.last, f: "f" }; }, 1); OE = ""; return true; }
    if (b = t.closest("[data-opi]")) { var pi = b.getAttribute("data-opi").split("|"); opost({ a: "pick", id: o.id, sh: pi[0], k: pi[1] }); return true; }
    if (b = t.closest("[data-orn]")) { opost({ a: "name", id: o.id, sh: OE, s: b.getAttribute("data-orn") }); OE = ""; return true; }
    if (b = t.closest("[data-opk]")) { var mm = {}; mm[OT] = b.getAttribute("data-opk"); OT = null; OG = ""; opost({ a: "map", id: o.id, sh: OV.sh, by: "hand", m: mm }); return true; }
    if (!(b = t.closest("[data-oa]"))) return false; var a = b.getAttribute("data-oa"), sid = b.getAttribute("data-s"), i = b.getAttribute("data-i"), k = b.getAttribute("data-k"), m1 = {};
    if (a === "back") { if (OV.v === "f" && OV.sh) go({ v: "o", sh: OV.sh }); else if (OV.v !== "o" || OV.sh) go({ v: "o" }); else { OV = null; redraw(); } }
    else if (a === "fwd") { ON = ""; go({ v: "f", sh: OV.sh }); } else if (a === "all") { ON = ""; go({ v: "f", m: "all" }); } else if (a === "m0" || a === "m1") { OV.m = a === "m1" ? "all" : ""; redraw(); } else if (a === "prices") go({ v: "p" }); else if (a === "dist") go({ v: "d" }); else if (a === "hn") { OE = OE === "hn" ? "" : "hn"; OQ = ""; redraw(); } else if (a === "home") go({ v: "o" }); else if (a === "none") go({ v: "n" }); else if (a === "md") opost({ a: "mode", id: o.id, m: +b.getAttribute("data-v") }); else if (a === "mds") opost({ a: "mode", id: o.id, m: 1, s: sid }); else if (a === "mn") opost({ a: "min", id: o.id, v: +b.getAttribute("data-v") }); else if (a === "lst") { OE = OE === "l" + sid ? "" : "l" + sid; redraw(); } else if (a === "snd") osnd(o, sid); else if (a === "unsnt") opost({ a: "unsnt", id: o.id, sh: sid }); else if (a === "send") osend(o);
    else if (a === "qm" || a === "qp") { var yq = obase(o).filter(function (y) { return y.x.k === k; })[0]; if (yq) { var uq = units(yq.x), st = uq[uq.length - 1][0], cur = up(yq.x, yq.r) || 0; OW[o.id + k] = Math.max(0, cur + (a === "qp" ? st : -st)); if (OW[o.id + k] > 0) OX[o.id + k] = 0; redraw(); } }
    else if (a === "xa0" || a === "xa1") { obase(o).forEach(function (y) { OX[o.id + y.x.k] = a === "xa0" ? 1 : 0; }); redraw(); }
    else if (a === "cmp") go({ v: "o", sh: sid }); 
    else if (a === "delask") { OE = "d" + sid; redraw(); } else if (a === "delno") { OE = ""; redraw(); }
    else if (a === "delok" || a === "unok") { OE = ""; b.disabled = true; opost({ a: a === "unok" ? "unfwd" : "del", id: o.id, sh: sid }, function () { OV = { id: o.id, v: "o" }; }); }
    else if (a === "ren") { OE = OE === sid ? "" : sid; OQ = ""; redraw(); }
    else if (a === "tow" || a === "rnw" || a === "hnw") { var v = OQ.replace(/\s+/g, " ").trim(); if (v.length < 2) { say("اكتب اسم المحل"); return true; } if (a === "tow") { ON = v; redraw(); } else if (a === "hnw") { OE = ""; OQ = ""; opost({ a: "hand", id: o.id, s: v }, function (n) { OV = { id: o.id, v: "o", sh: n.last, f: "f" }; }, 1); } else { opost({ a: "name", id: o.id, sh: OE, s: v }); OE = ""; OQ = ""; } }
    else if (a === "yes") { m1[i] = OV.sh && o.sh.filter(function (s) { return s.id === OV.sh; })[0].p.L[i].sg; opost({ a: "map", id: o.id, sh: OV.sh, by: "hand", m: m1 }); }
    else if (a === "no") { m1[i] = ""; opost({ a: "map", id: o.id, sh: OV.sh, by: "hand", m: m1 }); } else if (a === "oth") { OT = +i; OG = ""; redraw(); }
    else if (a === "ed") { OE = OE === "q" + k ? "" : "q" + k; redraw(); }
    else if (a === "save") { var q = 0; Array.prototype.forEach.call(b.parentNode.querySelectorAll("[data-ou]"), function (e) { q += (+num(e.value) || 0) * +e.dataset.ou; }); OE = ""; opost({ a: "have", id: o.id, sh: OV.sh, k: k, q: q }); }
    return true;
  }
  function oinput(t) { if (t.dataset.onw) OQ = t.value; if (t.dataset.og) { OG = t.value; var o = oget(), s = o && o.sh.filter(function (x) { return x.id === OV.sh; })[0], el = t.parentNode.querySelector("[data-ogr]"); if (s && el) { var c = ocmp(o, s), W = OG.trim().split(/\s+/).filter(Boolean); el.innerHTML = opickRows(c.n.concat(c.p, c.f).filter(function (y) { return W.every(function (w) { return y.x.n.indexOf(w) >= 0; }); }).slice(0, 8)); } } }
  /* owner 30 Dec («اول شيء اضافة صنف باركود… وين هو موجود، وشو المندوب… يبحث المندوب بدل ما يدور بالمربعات»): one box at the top — a rep's name opens his list; an item shows where it belongs before it is added */
  function found() {
    var t = FD.t.trim(); if (t.length < 2) return "";
    var st = "display:block;width:100%;text-align:start;margin-top:4px;padding:9px;border:1px solid #ddd;border-radius:8px;background:#fff;color:#222;font-family:inherit;font-size:15px";
    var W = t.replace(/[أإآ]/g, "ا").split(/\s+/).filter(Boolean), seen = {}, R = [];
    if (D && !/^\d+$/.test(t)) { D.items.forEach(function (x) { x.sl.forEach(function (s) { seen[s] = (seen[s] || 0) + 1; }); }); (D.adds || []).forEach(function (a) { seen[a.g] = (seen[a.g] || 0) + 1; }); R = Object.keys(seen).filter(function (s) { var h = (s + " " + nm(s)).replace(/[أإآ]/g, "ا"); return W.every(function (w) { return h.indexOf(w) >= 0; }); }).slice(0, 4); }
    var h = R.map(function (s) { return '<button type="button" data-shs="' + esc(s) + '" style="' + st + ';border-color:#b8860b"><b>' + esc(nm(s)) + '</b> <span style="color:#d32f2f">' + seen[s] + '</span> <span style="color:#777;font-size:13px">افتح نواقصه</span></button>'; }).join("");
    h += FD.r.map(function (x) { if (!x.in && D && (D.adds || []).some(function (y) { return y.c === x.c; })) { x = Object.assign({}, x, { in: 1, g: D.adds.filter(function (y) { return y.c === x.c; })[0].g }); } return '<button type="button" data-shpick="' + esc(x.c) + '" data-shpn="' + esc(x.n) + '" data-shg="' + esc(x.g || "") + '" data-shin="' + (x.in ? 1 : "") + '" style="' + st + '"><b>' + esc(x.n) + '</b><div style="color:#777;font-size:13px">' + esc(x.c) + '</div><div style="font-size:14px;color:' + (x.in ? "#b45309" : "#1f6f54") + '">' + (x.in ? "موجود في النواقص عند " + esc(nm(x.g)) + " — اضغط لفتحه" : "يضاف عند " + esc(nm(x.g || sup || "")) ) + "</div></button>"; }).join("");
    if (!/^\d+$/.test(t)) h += '<button type="button" data-shpick="" data-shpn="' + esc(t) + '" data-shg="" style="' + st + '">+ صنف جديد: ' + esc(t) + (sup ? ' <span style="color:#777;font-size:13px">عند ' + esc(nm(sup)) + "</span>" : "") + "</button>";
    else if (FD.done && !FD.r.length) h += '<div class="small" style="margin-top:6px;color:#b45309">الباركود ' + esc(t) + " غير مسجل — اكتب اسم الصنف</div>";
    return h;
  }
  function fsearch() { var put = function () { var el = document.querySelector("[data-shfr]"); if (el) el.innerHTML = found(); }; FD.r = []; FD.done = 0; put(); clearTimeout(ft); ft = setTimeout(function () { var q0 = FD.t; if (q0.trim().length < 2) return; fetch("/api/short/find?q=" + encodeURIComponent(q0), { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) { if (j.ok && q0 === FD.t) { FD.r = j.items; FD.done = 1; put(); } }).catch(function () { }); }, 350); }
  function addBox() {
    var cam = window.liveScan && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    return '<div style="margin-bottom:10px;padding:10px;background:#eef6f1;border-radius:12px"><div style="font-weight:800;margin-bottom:6px">أضف صنف أو ابحث عن مندوب</div>' + (cam ? '<button type="button" class="btn" data-shcam="1" style="display:block;width:100%;height:46px;margin-bottom:6px;background:#1f6f54;border-color:#1f6f54;color:#fff;font-size:16px;font-weight:700">اقرأ الباركود بالكاميرا</button>' : "") + '<div style="display:flex;gap:6px"><input data-shf="1" value="' + esc(FD.t) + '" placeholder="اسم الصنف أو الباركود أو المندوب" style="flex:1;min-width:0;height:42px;font-size:16px;border:1px solid #ccc;border-radius:8px;padding:0 8px;background:#fff"><input inputmode="decimal" data-shfq="1" value="' + esc(FD.q) + '" placeholder="العدد" style="width:64px;height:42px;text-align:center;font-size:16px;border:1px solid #ccc;border-radius:8px;background:#fff"></div><div data-shfr="1">' + found() + "</div></div>";
  }
  function addCam() {
    var ov = document.getElementById("lsOv"); if (ov) ov.remove(); ov = document.createElement("div"); ov.id = "lsOv"; ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:#000;display:flex;flex-direction:column;justify-content:center;padding:12px";
    ov.innerHTML = '<div id="lsH" style="color:#fff"></div><button type="button" id="lsX" class="btn ghost" style="margin-top:14px;font-size:18px">إلغاء</button>'; document.body.appendChild(ov);
    var gone = function () { clearInterval(tm); if (ov.parentNode) ov.remove(); }, stp = window.liveScan(document.getElementById("lsH"), function (code) { gone(); FD.t = num(code) || String(code); redraw(); fsearch(); });
    var tm = setInterval(function () { var h = document.getElementById("lsH"); if (!h || !h.firstChild) gone(); }, 700);
    document.getElementById("lsX").onclick = function () { try { if (stp) stp(); } catch (e) { } gone(); };
  }
  function addPost(o) { o.emp = (S.xId || {}).emp; return fetch("/api/short/add", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(o) }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) return say("ما انحفظ"); load(); }).catch(function () { say("ما انحفظ — تأكد من النت"); }); }
  function draw() {
    var el = box(); if (!el) return;
    var h = "";
    if (open) {
      h += '<div style="padding:10px;border:1px solid #e0c36a;border-radius:12px;background:#fff;color:#222">';
      if (OV) h += oview(); if (OV) { } else if (!D) h += "جاري الحساب…";
      else {
        var g = {}; D.items.forEach(function (x) { x.sl.forEach(function (s) { if (!x.o || x.o.s === s) g[s] = (g[s] || 0) + 1; }); });
        (D.adds || []).forEach(function (a) { g[a.g] = (g[a.g] || 0) + 1; });
        var tile = function (s) { return otile('data-shs="' + esc(s) + '"', esc(nm(s)), g[s] || "", sup === s); }, RP = Object.keys(g).filter(function (s) { return CATS.indexOf(s) < 0; }).sort(function (a, b) { return g[b] - g[a]; }), RS = REPA || RP.length <= 9 ? RP : RP.slice(0, 8); if (sup && CATS.indexOf(sup) < 0 && RP.indexOf(sup) >= 0 && RS.indexOf(sup) < 0) RS = RS.slice(0, 7).concat(sup);
        h += addBox() + fxHtml() + frqHtml() + ostrip() + '<div class="small muted">من القصيم:</div><div style="' + G3 + '">' + CATS.map(tile).join("") + "</div>";
        h += '<div class="small muted" style="margin-top:10px">المناديب:</div><div style="' + G3 + '">' + RS.map(tile).join("") + (RP.length > 9 ? otile('data-orepa="1"', REPA ? "أقل" : "الباقي (" + (RP.length - RS.length) + ")", "", 0, ";background:#efede6!important") : "") + "</div>";
        if (!sup) h += '<div style="margin-top:10px;padding:10px;border-radius:10px;background:#f5f5f5;font-weight:700;line-height:1.9">١ اضغط القسم أو المندوب<br>٢ راجع الأصناف والعدد<br>٣ اضغط الزر الأخضر «أرسل للمندوب بالواتساب»</div>';
        else {
          if (S.owner && CATS.indexOf(sup) < 0 && sup !== "رمضان") h += '<div style="margin-top:8px"><button type="button" class="btn sm ghost" data-shq5="1">' + esc(sup) + " نطلبه من القصيم</button></div>";
          if (S.owner && CATS.indexOf(sup) >= 0) h += '<div style="margin-top:10px"><div class="small muted">محلات القصيم (اضغط للإزالة):</div><div style="' + G3 + '">' + (D.qreps || []).map(function (s) { return otile('data-shunq="' + esc(s) + '"', esc(nm(s)) + ' <span style="color:#999">✕</span>'); }).join("") + otile('data-shaddq="1"', "+ محل", "", 0, ";background:#efede6!important") + "</div>" + (pick ? '<div class="small muted" style="margin-top:8px">اختر المحل:</div><div style="' + G3 + ';max-height:250px;overflow:auto">' + (D.reps || []).map(function (s) { return otile('data-shmkq="' + esc(s) + '"', esc(nm(s))); }).join("") + "</div>" : "") + "</div>";
          if (D.last && D.last[sup]) h += '<div style="margin-top:8px;font-weight:700">آخر فاتورة من ' + esc(sup) + ": " + day(D.last[sup]) + "</div>";
          var sent = D.items.reduce(function (m, x) { return x.o && x.o.s === sup && x.o.at > m ? x.o.at : m; }, 0);
          var oc = CATS.indexOf(sup) >= 0 ? "" : ostrip(sup), top = (OL || []).some(function (x) { return x.g === sup && oshow(x); }); if (top) { } else if (ONW === sup) h += '<div style="margin-top:12px;padding:14px;border-radius:12px;background:#e8f0fb;color:#1565c0;font-weight:700;text-align:center">أحفظ الطلبية…</div>'; else if (!oc && !sent && ofSup(sup).length) h += '<div style="margin-top:12px;padding:12px;border:2px solid #b8860b!important;border-radius:14px;background:#fffdf6"><b style="font-size:17px">أرفق عرض السعر</b>' + oatt({ id: "new:" + sup }, "") + "</div>"; else if (oc) h += '<div style="margin-top:12px">' + oc + "</div>"; else if (sent) h += '<div class="small" style="color:#1565c0;margin-top:6px">آخر طلبية أرسلتها: ' + day(sent) + '</div><button type="button" class="btn" data-ore="1" style="width:100%;margin-top:8px;padding:14px 6px;font-size:16px">إرفاق ورقة الطلبية (PDF أو صورة)</button>';
          h += pickBar() + ofSup(sup).map(row).join("");
          var st = (D.off || []).filter(function (x) { return x.cat === sup; });
          if (S.owner && st.length) h += '<div style="margin-top:8px"><div class="small muted">ما نطلبها (' + st.length + "):</div>" + st.map(function (x) { return '<button type="button" class="btn sm ghost" data-shon="' + esc(x.c) + '" style="margin:3px 0 0 4px">رجّع ' + esc(x.n) + "</button>"; }).join("") + "</div>";
          h += (D.adds || []).filter(function (a) { return a.g === sup; }).map(function (a) { return '<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #eee"><div style="flex:1;min-width:0"><b>' + esc(a.n) + '</b><div class="small muted">إضافة ' + esc(a.by) + " " + day(a.at) + '</div></div><b>' + a.q + '</b><button type="button" class="btn sm ghost" data-shdel="' + a.id + '">حذف</button></div>'; }).join("");
          if (D.idle[sup]) h += '<div class="small muted" style="margin-top:6px">ما تمشي من 30 يوم: ' + D.idle[sup] + " صنف (ما تدخل الطلب)</div>";
          h += '<button type="button" class="btn" data-shsend="1" style="width:100%;margin-top:8px;background:#1f9d55;border-color:#1f9d55;color:#fff;position:sticky;bottom:calc(84px + env(safe-area-inset-bottom, 0px));z-index:5;height:48px;font-size:16px;font-weight:700">أرسل للمندوب بالواتساب</button>';
        }
      }
      h += "</div>";
    }
    if (el.__h !== h && !(el.contains(document.activeElement) && document.activeElement.tagName === "INPUT")) { el.innerHTML = h; el.__h = h; }
  }
  function redraw() { square(); var el = box(); if (el) { el.__h = null; if (el.contains(document.activeElement)) document.activeElement.blur(); } draw(); solo(); }
  /* owner 28 Dec («وش جاب ذولي»): the card that was open before (receipt vouchers) stayed under the list. While «النواقص» is open only the squares and the list show */
  var SOLO = document.createElement("style"); SOLO.textContent = "body .shHost>*:not(#sxApv):not(#sxV):not(#sxCl):not(#sxX):not(#shBox):not(#_a):not(#_b){display:none!important}"; document.head.appendChild(SOLO);
  function solo() {
    var el = document.getElementById("shBox"), h = open && ready() && cont() && el && el.style.display !== "none" ? el.parentNode : null;
    Array.prototype.forEach.call(document.querySelectorAll(".shHost"), function (x) { if (x !== h) x.classList.remove("shHost"); });
    if (h && !h.classList.contains("shHost")) h.classList.add("shHost");
  }
  setInterval(solo, 300);
  /* owner 28 Dec («رتبها زين… الجديد ما له فايدة شله»): owner's home squares in rows of three: money · receipts · stock · prices · companies. «الجديد» is removed */
  var ORD = document.createElement("style");
  ORD.textContent = ["h|sales", "h|rcpt", "t|exp", "t|sup", "h|prices", "q|sl", "c|ib", "x|dsc"].map(function (k, i) { return 'body.sxOwn #sxV [data-sxv="' + k + '"]{order:' + (i + 1) + "!important}"; }).join("")
    + 'body.sxOwn #sxV [data-jx="z"]{order:14!important}'
    /* owner 28 Dec («انقله نقل»): what needs following up lives in «المتابعة» only, nothing of it stays on the home squares */
    + ["c|drw", "c|mon", "c|sk", "h|expiry", "h|new"].map(function (k) { return 'body.sxOwn #sxV [data-sxv="' + k + '"]'; }).join(",") + ",body.sxOwn #sxV [data-jcsq],body.sxOwn #sxV [data-shsq]{display:none!important}"
    + ["need", "cash", "auto"].map(function (k, i) { return 'body.sxOwn :is(#sxApv,#mtRow) [data-sx3="sxApv|' + k + '"]{order:' + (i + 1) + "!important}"; }).join("")
    + [["drw", 4], ["mon", 5], ["sk", 8], ["xp", 10]].map(function (k) { return 'body.sxOwn :is(#sxApv,#mtRow) [data-mt="' + k[0] + '"]{order:' + k[1] + "!important}"; }).join("")
    + 'body.sxOwn :is(#sxApv,#mtRow) [data-sx3="sxApv|inv"]{order:6!important}body.sxOwn :is(#sxApv,#mtRow) [data-sx3="sxApv|items"]{order:7!important}body.sxOwn :is(#sxApv,#mtRow) [data-shsq]{order:9!important}body.sxOwn :is(#sxApv,#mtRow) [data-jdgo]{order:11!important}'
    + 'body.sxOwn :is(#sxV,#sxApv,#mtRow) .btn{min-height:54px!important;padding-top:13px!important;position:relative}body.sxOwn :is(#sxV,#sxApv,#mtRow) .sxB{top:-9px!important}body.mtv #sxV,body.mtv #sxCl{display:none!important}#shBox.sxh{display:block!important}'
    /* owner 28 Dec («الأزرار كلها ملخبطة»): equal squares, three in a row, in the same place on every follow-up screen; only the open one is coloured */
    + 'html body.sxOwn #sxApv:not([hidden]),html body.sxOwn #mtRow{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:14px 8px!important;margin:10px 0 14px!important}body.sxOwn :is(#sxApv,#mtRow) .sxB{position:absolute!important}body.jcFull.jcApv.sxOwn section#tab-apv[data-tab]:not([hidden])>#sxApv:not(#sxV):not(#sxX):not(#jcView):not(#_a){display:grid!important}'
    + 'body.sxOwn :is(#sxApv,#mtRow) .btn{width:100%!important;margin:0!important;padding:8px 4px!important;height:58px!important;display:flex!important;align-items:center!important;justify-content:center!important;text-align:center!important;white-space:normal!important;line-height:1.25!important;font-size:15px!important}body.sxOwn :is(#sxApv,#mtRow) .btn[hidden]{display:none!important}'
    + 'body.shOpen #sxApv .btn:not([data-shsq]){background:#efede6!important;color:#222!important;font-weight:500!important}body.shOpen #sxApv [data-shsq]{background:#3C3489!important;color:#fff!important;font-weight:600!important;outline:0!important}';
  document.head.appendChild(ORD);
  var MT = [["drw", "الدرج", "c|drw"], ["mon", "الموازنات", "c|mon"], ["sk", "المخزون", "c|sk"], ["xp", "الصلاحية", "h|expiry"]];
  function mtView() {
    if (!S.owner) return "";
    if (S.tab === "close") {
      var tc = document.getElementById("tab-close"), cw = tc && tc.dataset.cw;
      if (cw === "sk" || cw === "xp") return cw;
      if (cw === "menu") { var b = document.querySelector("#sxCl button:not(.ghost)"), k = b && b.dataset.sx3 ? b.dataset.sx3.split("|")[1] : ""; return k === "drw" || k === "mon" ? k : ""; }
      return "";
    }
    if (S.tab === "home") { var h = document.querySelector("#sxHome button:not(.ghost)"); return h && h.dataset.sx2 === "sxHome|expiry" ? "xp" : ""; }
    return "";
  }
  var MC = {};
  function mtCount(k) { var o = MC[k]; if (!o || Date.now() - o.t > 4000) o = MC[k] = { t: Date.now(), h: mtCount0(k) }; return o.h; }
  function mtCount0(k) { var n = 0; try { n = k === "sk" ? skWarnN() : k === "xp" ? cwXpList().length : k === "mon" ? clCmpN() : 0; } catch (e) { } return n ? '<span class="sxB">' + (+n || 0) + "</span>" : ""; }
  function mtButton(m, on) { return '<button type="button" class="btn sm' + (on ? "" : " ghost") + '" data-mt="' + m[0] + '">' + m[1] + mtCount(m[0]) + "</button>"; }
  function mtPaint() {
    try {
      if (!ready() || !S.owner) return;
      var v = mtView(), a = document.getElementById("sxApv"), row = document.getElementById("mtRow");
      document.body.classList.toggle("mtv", !!v); document.body.classList.toggle("shOpen", !!(open && S.tab === "apv"));
      if (a && S.tab === "apv") MT.forEach(function (m) { var e = a.querySelector('[data-mt="' + m[0] + '"]'); if (!e) { var t = document.createElement("div"); t.innerHTML = mtButton(m); a.appendChild(t.firstChild); } else { var h = m[1] + mtCount(m[0]); if (e.__h !== h) { e.innerHTML = h; e.__h = h; } } });
      if (!v) {
        if (row) { row.remove(); var tg = S.tab === "close" ? "home" : S.tab, nb = document.querySelectorAll("nav.tabs [data-go]"); if (document.querySelector('nav.tabs [data-go="' + tg + '"]')) Array.prototype.forEach.call(nb, function (x) { x.setAttribute("aria-selected", String(x.getAttribute("data-go") === tg)); }); }
        return;
      }
      var host = document.getElementById("tab-" + S.tab); if (!host) return;
      if (!row) { row = document.createElement("div"); row.id = "mtRow"; row.className = "sxSw"; }
      /* the mirrored row shows the same counters, so nothing moves when a square is opened */
      var face = function (q, l) { var e = a && a.querySelector(q); return e && e.innerHTML ? e.innerHTML : l; };
      var AP = [["need", "تحتاج اعتمادك"], ["cash", "خلّصها الكاشير"], ["auto", "معتمدة تلقائياً"], ["inv", "الفواتير"], ["items", "الأصناف"]];
      var html = AP.map(function (x) { return '<button type="button" class="btn sm ghost" data-sx3="sxApv|' + x[0] + '" data-mtgo="' + x[0] + '">' + face('[data-sx3="sxApv|' + x[0] + '"]', x[1]) + "</button>"; }).join("") + MT.map(function (m) { return mtButton(m, m[0] === v); }).join("") + '<button type="button" class="btn sm ghost" data-shsq="1">' + face("[data-shsq]", "النواقص") + '</button><button type="button" class="btn sm ghost" data-jdgo="1">' + face("[data-jdgo]", "الجرد") + '</button><button type="button" class="btn sm ghost" data-prsq="pr">' + face('[data-prsq="pr"]', "تغيير أسعار") + '</button><button type="button" class="btn sm ghost" data-prsq="cm">مقارنة الأسعار</button>';
      if (row.__h !== html) { row.innerHTML = html; row.__h = html; }
      if (row.parentNode !== host || host.firstChild !== row) host.insertBefore(row, host.firstChild);
      mtNav();
    } catch (e) { }
  }
  function mtNav() {
    if (!document.body.classList.contains("mtv")) return;
    Array.prototype.forEach.call(document.querySelectorAll("nav.tabs [data-go]"), function (b) { var v = b.getAttribute("data-go") === "apv" ? "true" : "false"; if (b.getAttribute("aria-selected") !== v) b.setAttribute("aria-selected", v); });
  }
  var nv = document.querySelector("nav.tabs"); if (nv) new MutationObserver(mtNav).observe(nv, { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
  setInterval(mtPaint, 300);
  function mtThen(sel, n) { var e = document.querySelector(sel); if (e) { e.click(); return; } if (n < 30) setTimeout(function () { mtThen(sel, n + 1); }, 100); }
  /* runs before the app's own handlers, so a button of the mirrored row never does two things */
  window.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest || !S.owner) return; var b;
    if ((b = t.closest("[data-mt]"))) {
      e.preventDefault(); e.stopImmediatePropagation(); if (open) { open = false; redraw(); }
      var m = MT.filter(function (x) { return x[0] === b.getAttribute("data-mt"); })[0], tmp = document.createElement("button");
      tmp.setAttribute("data-sxv", m[2]); tmp.style.display = "none"; document.body.appendChild(tmp); tmp.click(); tmp.remove(); setTimeout(mtPaint, 200); return;
    }
    if ((b = t.closest("#mtRow [data-mtgo], #mtRow [data-shsq], #mtRow [data-jdgo]"))) {
      e.preventDefault(); e.stopImmediatePropagation();
      var k = b.getAttribute("data-mtgo"); go("apv");
      if (k) mtThen('#sxApv [data-sx3="sxApv|' + k + '"]', 0); else if (b.hasAttribute("data-jdgo")) mtThen("#sxApv [data-jdgo]", 0); else { open = true; OV = null; oload(1); cached(); if (stale()) load(); redraw(); }
      return;
    }
    if (t.closest('nav.tabs [data-go="home"]')) setTimeout(function () { var h = document.querySelector("#sxHome button:not(.ghost)"); if (h && h.dataset.sx2 === "sxHome|expiry") mtThen('[data-sx2="sxHome|sales"]', 0); }, 250);
  }, true);
  function send() {
    var to = sup, skipped = ofSup(to).filter(function (x) { return X[xk(x, to)]; }).map(function (x) { return xk(x, to); }), L = ofSup(to).filter(function (x) { return !X[xk(x, to)]; }).map(function (x) { var o = +num(want(x)) || 0; return { c: x.c, n: x.n, order: o, t: words(x, o) }; }).filter(function (x) { return x.order > 0; });
    var A = (D.adds || []).filter(function (a) { return a.g === to; });
    var all = L.concat(A.map(function (a) { return { n: a.n, order: a.q }; }));
    if (!all.length) return say("ما فيه عدد مطلوب — اكتب الطلب أول");
    var text = "السلام عليكم، طلبية أسواق طيبة (" + day(Date.now()) + "):\n" + "عدد الأصناف: " + all.length + "\n" + all.map(function (x, i) { return (i + 1) + "- " + x.n + " : " + (x.t || x.order); }).join("\n");
    if (!navigator.share) return say("هذا المتصفح ما يرسل — افتح الدفتر من الجوال");
    shareLong(text).then(function () {
      var done = function () { L.forEach(function (x) { delete Q[x.c]; clearTimeout(qt[x.c]); }); L.forEach(function (x) { delete E[nk(x.c)]; }); skipped.forEach(function (c) { delete X[c]; }); XT = Date.now(); };
      return fetch("/api/short/sent", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ sup: to, skipped: skipped, emp: (S.xId || {}).emp, adds: A.map(function (a) { return a.id; }), addl: A.map(function (a) { return { c: a.c, n: a.n, q: a.q }; }), items: L.map(function (x) { return { code: x.c, qty: x.order }; }) }) }).then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (j) { if (!j || !j.ok) return say("انرسلت، بس ما تسجلت في الدفتر — تأكد من النت"); done(); redraw(); load(); oload(1); });
    }).catch(function () { });
  }
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t || !t.dataset) return;
    if (t.dataset.shu != null) { var qb = t.closest("[data-shqb]"), I = Array.prototype.slice.call(qb.querySelectorAll("[data-shu]")); Q[qb.getAttribute("data-shqb")] = I.every(function (i) { return num(i.value) === ""; }) ? "" : String(I.reduce(function (s, i) { return s + (+num(i.value) || 0) * +i.dataset.shu; }, 0)); }
    if (t.dataset.shu != null) { var qc = qb.getAttribute("data-shqb"); clearTimeout(qt[qc]); qt[qc] = setTimeout(function () { if (Q[qc] != null) qtyPost(qc, Q[qc] === "" ? null : +Q[qc]); }, 1200); }
    if (t.dataset.shpc) PF.c = num(t.value); if (t.dataset.shps) PF.s = num(t.value);
    if (t.dataset.shfq) FD.q = num(t.value);
    if (t.dataset.shf) { FD.t = t.value; fsearch(); }
    oinput(t); if (t.dataset.shbt) BC.t = num(t.value); if (t.dataset.shnt) NE.t = t.value;
    if (t.dataset.shn) { F.qty = num(t.value); }
  });
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return; var b;
    if (t.closest("[data-shsq]")) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); open = !open; ed = ""; OV = null; if (open) { oload(1); cached(); if (stale()) load(); } square(); redraw(); return; }
    if (open && t.closest("#sxCl button, #sxV button, #sxApv button, #mtRow button, nav.tabs button")) { open = false; redraw(); return; }
    if (!t.closest("#shBox")) return; if (oclick(t)) return;
    var cfg = function (o) { fetch("/api/short/cat", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(o) }).then(function (r) { if (!r.ok) return say("ما انحفظ التصنيف"); ed = ""; load(); }).catch(function () { say("ما انحفظ التصنيف — تأكد من النت"); }); };
    if (b = t.closest("[data-shoff]")) { cfg({ code: b.getAttribute("data-shoff"), off: true }); return; }
    if (b = t.closest("[data-shon]")) { cfg({ code: b.getAttribute("data-shon"), off: false }); return; }
    if (b = t.closest("[data-shrp]")) { var rc = b.getAttribute("data-shrp"); rp = rp === rc ? "" : rc; redraw(); return; }
    if (b = t.closest("[data-shrs]")) { rp = ""; cfg({ code: b.getAttribute("data-shc"), rep: b.getAttribute("data-shrs") }); return; }
    if (t.dataset && t.dataset.shx != null) { skipPost(t.dataset.shx, !t.checked); setTimeout(redraw, 0); return; }
    if (b = t.closest("[data-shhalf]")) { var hi = b.parentNode.querySelector("[data-shu]"), hn = hi.value !== "1"; hi.value = hn ? "1" : ""; b.setAttribute("aria-pressed", hn); b.style.background = hn ? "#1f6f54" : "#fff"; b.style.color = hn ? "#fff" : "#1f6f54"; b.textContent = (hn ? "✓ " : "+ ") + HALF; hi.dispatchEvent(new Event("input", { bubbles: true })); return; }
    if (b = t.closest("[data-shqr]")) { qtyPost(b.getAttribute("data-shqr"), null); redraw(); return; }
    if (b = t.closest("[data-shpe]")) { var pc = b.getAttribute("data-shpe"), px = D.items.find(function (i) { return i.c === pc; }) || {}; pe = pe === pc ? "" : pc; PF = { c: (px.pk || [])[0] || "", s: (px.pk || [])[1] || "" }; redraw(); return; }
    if (b = t.closest("[data-shpok]")) {
      var kc = b.getAttribute("data-shpok"), kx = D.items.find(function (i) { return i.c === kc; }), n1 = +PF.c || 0, n2 = +PF.s || 0; if (!kx) return;
      if (n1 && n2 && n2 >= n1) return say("الشد لازم يكون أقل من الكرتون");
      b.disabled = true; fetch("/api/short/pack", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: kc, c: n1, s: n2, emp: me0() }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw 0; kx.pk = n1 || n2 ? [n1, n2] : null; kx.pks = ["hand", j.by, Date.now()]; pe = ""; redraw(); load(); }).catch(function () { b.disabled = false; say("ما انحفظ — تأكد من النت"); }); return;
    }
    if (b = t.closest("[data-shs]")) { sup = b.getAttribute("data-shs"); ed = ""; FD = { t: "", q: "", r: [] }; redraw(); return; }
    if (b = t.closest("[data-shne]")) { var nc = b.getAttribute("data-shne"), nx = D.items.find(function (i) { return i.c === nc; }) || {}; NE = NE.c === nc ? { c: "", t: "" } : { c: nc, t: nx.n || "" }; redraw(); var ni = document.querySelector("[data-shnt]"); if (ni) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); } return; }
    if (b = t.closest("[data-shnok]")) {
      var oc = b.getAttribute("data-shnok"), ox = D.items.find(function (i) { return i.c === oc; }), nv = NE.t.replace(/\s+/g, " ").trim(); if (!ox) return; if (nv.length < 2) return say("اكتب الاسم"); if (nv === ox.n) { NE = { c: "", t: "" }; redraw(); return; }
      b.disabled = true; fetch("/api/short/name", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: oc, name: nv, emp: me0() }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; ox.n = j.name; if (NE.c === oc) NE = { c: "", t: "" }; redraw(); say("✓ تغيّر الاسم"); load(); }).catch(function () { b.disabled = false; say("ما انحفظ الاسم — تأكد من النت"); }); return;
    }
    if (b = t.closest("[data-shz]")) { var zc = b.getAttribute("data-shz"); BZ = BZ === zc ? "" : zc; redraw(); return; }
    if (b = t.closest("[data-shph]")) {
      var pcd = b.getAttribute("data-shph"), pf = document.getElementById("shPhF"); if (!pf) { pf = document.createElement("input"); pf.type = "file"; pf.accept = "image/*"; pf.setAttribute("capture", "environment"); pf.id = "shPhF"; pf.style.display = "none"; pf.addEventListener("change", function () { var f = pf.files && pf.files[0], c9 = pf.dataset.c; if (f) phShot(c9, f); pf.value = ""; }); document.body.appendChild(pf); }
      pf.dataset.c = pcd; pf.click(); return;
    }
    if (b = t.closest("[data-shbc]")) { var bcd = b.getAttribute("data-shbc"); if (BC.c === bcd) { BC = { c: "", st: "", t: "" }; redraw(); return; } BC = { c: bcd, st: "in", t: "" }; bcCam(); return; }
    if (b = t.closest("[data-shba]")) { var ba = b.getAttribute("data-shba"); if (ba === "x") { BC = { c: "", st: "", t: "" }; redraw(); } else if (ba === "cam") { BC.t = ""; bcCam(); } else if (ba === "ask") bcSend(1); else if (BC.t) bcSend(0); else say("اكتب رقم الباركود"); return; }
    if (b = t.closest("[data-shed]")) { var c = b.getAttribute("data-shed"); ed = ed === c ? "" : c; F = { qty: "", why: "" }; redraw(); return; }
    if (t.closest("[data-shsend]")) { send(); return; }
    if (t.closest("[data-shcam]")) { addCam(); return; }
    if (b = t.closest("[data-shall]")) { var on1 = b.getAttribute("data-shall") === "1", K1 = ofSup(sup).filter(function (x) { return on1 ? X[xk(x, sup)] : !X[xk(x, sup)]; }).map(function (x) { return xk(x, sup); }); skipMany(K1, !on1); redraw(); return; }
    if (b = t.closest("[data-shgrp]")) { var r1 = b.getAttribute("data-shgrp"), G1 = ofSup(sup).filter(function (x) { return (repOf(x) || "بدون مندوب") === r1; }), all1 = G1.every(function (x) { return !X[xk(x, sup)]; }), K2 = G1.filter(function (x) { return all1 ? !X[xk(x, sup)] : X[xk(x, sup)]; }).map(function (x) { return xk(x, sup); }); skipMany(K2, all1); redraw(); return; }
    if (b = t.closest("[data-shpick]")) { var o = { g: b.getAttribute("data-shg") || sup, c: b.getAttribute("data-shpick"), n: b.getAttribute("data-shpn"), q: FD.q || 1 }; if (!o.g) { say("اختر القسم أو المندوب أول، ثم أضف الصنف الجديد"); return; } if (b.getAttribute("data-shin") || (o.c && ((D && D.items || []).some(function (x) { return x.c === o.c && x.sl.indexOf(o.g) >= 0; }) || (D && D.adds || []).some(function (a) { return a.c === o.c && a.g === o.g; })))) { sup = o.g; FD = { t: "", q: "", r: [] }; redraw(); say("الصنف موجود عند " + nm(o.g) + " — ما يحتاج إضافة"); setTimeout(function () { var e = document.querySelector('[data-shed="' + o.c + '"]'); if (e && e.scrollIntoView) e.scrollIntoView({ block: "center" }); }, 200); return; } sup = o.g; FD = { t: "", q: "", r: [] }; redraw(); addPost(o); say("انضاف عند " + nm(o.g)); return; }
    if (b = t.closest("[data-shdel]")) { addPost({ del: b.getAttribute("data-shdel") }); return; }
    if (b = t.closest("[data-shic]")) { cfg({ code: b.getAttribute("data-shc"), cat: b.getAttribute("data-shic") }); return; }
    if (t.closest("[data-shq5]")) { cfg({ sup: sup, qas: true }); sup = ""; redraw(); return; }
    if (b = t.closest("[data-shunq]")) { cfg({ sup: b.getAttribute("data-shunq"), qas: false }); return; }
    if (t.closest("[data-shaddq]")) { pick = !pick; redraw(); return; }
    if (b = t.closest("[data-shmkq]")) { pick = false; cfg({ sup: b.getAttribute("data-shmkq"), qas: true }); redraw(); return; }
    if ((b = t.closest("[data-jdwh]")) && t.closest("[data-shrow]")) { var wr = t.closest("[data-shrow]"), wy = b.getAttribute("data-jdwh") === "1", wo = wr.querySelector("[data-shok]"); F.whq = null; if (!wy) { F.qty = ""; redraw(); return; } F.wh = wo && wo.getAttribute("data-shok"); redraw(); setTimeout(function () { var q = document.querySelector('[data-shok="' + F.wh + '"]'); if (q) q.click(); }, 30); return; }
    if (b = t.closest("[data-shok]")) {
      var code = b.getAttribute("data-shok"), x = D.items.find(function (i) { return i.c === code; }); if (!x) return;
      if (F.qty === "") return say("اكتب العدد");
      var id = S.xId || {}; b.disabled = true;
      fetch("/api/short/count", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ v: 2, wv: 1, wh: F.wh === code ? 1 : 0, code: code, qty: F.qty, cid: Date.now().toString(36), emp: id.emp, pw: id.pw }) }).then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.err === "wh") { F.whq = j; redraw(); return; }
        if (j && j.err === "again") { F.again = 1; F.qty = ""; redraw(); return; }
        if (j && j.ok && j.why) { F.whyId = j.why; delete Q[code]; redraw(); return; }
        if (!j || !j.ok) { b.disabled = false; return say(j && (j.err === "who" || j.err === "new" || j.err === "pin") ? "اختر اسمك من «مو أنت؟ غيّر» وحط رقمك السري" : "ما انحفظ — جرّب مرة ثانية"); }
        ed = ""; delete Q[code]; say("✓ مجرود"); redraw(); load();
      }).catch(function () { b.disabled = false; say("ما انحفظ — تأكد من النت"); });
    }
  }, true);
  window.addEventListener("jdwhy", function (e) { if (F.whyId !== e.detail) return; F = { qty: "", why: "" }; ed = ""; say("✓ مجرود"); redraw(); load(); });
  setInterval(function () { if (!ready() || document.hidden || !cont()) return; if (Date.now() - at > (open ? 120000 : 600000)) load(); if (open && !typing()) oload(); square(); draw(); }, 1000);
})();
/* owner 1 Jan («ايه ابنه»): «تغيير أسعار» — a price that follows a new purchase cost waits here until the shelf label is changed; and «مقارنة الأسعار» (owner only) — what each supplier charges for the same item */
(function () {
  var V = "", P = null, pAt = 0, C = null, cAt = 0, busy = 0, Q = "", TB = "it", SP = "", ASK = "", N = 40;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function say(t) { try { toast(t); } catch (e) { alert(t); } }
  function ready() { try { return typeof S !== "undefined" && (!!S.owner || !!S.me); } catch (e) { return false; } }
  function m2(v) { return String(Math.round((+v || 0) * 100) / 100); }
  function day(t) { var d = new Date(+t + 108e5); return d.getUTCDate() + "/" + (d.getUTCMonth() + 1); }
  function nrm(s) { return String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }); }
  function cont() { var v = document.getElementById("sxV"), c = document.getElementById("sxCl"); if (S.owner) { var a = document.getElementById("sxApv"); return S.tab === "apv" && a && a.offsetParent ? a : null; } if (c && c.offsetParent) return document.body.classList.contains("nbI") ? c : null; return v && v.offsetParent ? v : null; }
  function slow(x) { return x.st === "hold" && x.days > 30; }
  function count() { if (!P) return 0; return P.filter(function (x) { return S.owner ? slow(x) || (x.st !== "hold" && Date.now() - (x.dt || x.at) > 864e5) : x.st !== "hold"; }).length; }
  function face(t, n) { return t + (n ? '<span style="position:absolute;top:-6px;inset-inline-end:-4px;background:#d32f2f;color:#fff;border-radius:20px;padding:0 7px;font-size:12px;font-weight:800">' + n + "</span>" : ""); }
  function tile(c, k, t, n) {
    var e = c.querySelector("[data-prsq=" + k + "]");
    if (!e) { var ref = c.querySelector(".btn"); e = document.createElement("button"); e.type = "button"; e.className = (ref ? ref.className.replace(/\b(on|cur|sel|f)\b/g, "") : "btn").trim(); if (!/ghost/.test(e.className)) e.className += " ghost"; e.setAttribute("data-prsq", k); if (!S.owner) e.setAttribute("data-sx3", "sxCl|nbx-pr"); e.style.position = "relative"; c.appendChild(e); }
    var h = face(t, n); if (e.__h !== h) { e.innerHTML = h; e.__h = h; } e.classList.toggle("prOn", V === k);
  }
  function box() { var el = document.getElementById("prBox"), c = cont(); if (!c || !V) { if (el) el.style.display = "none"; return null; } if (!el) { el = document.createElement("div"); el.id = "prBox"; } if (c.nextSibling !== el) c.parentNode.insertBefore(el, c.nextSibling); el.style.display = ""; return el; }
  var CSS = document.createElement("style");
  CSS.textContent = "body .prHost>*:not(#sxApv):not(#sxV):not(#sxCl):not(#sxX):not(#prBox):not(#_a):not(#_b){display:none!important}"
    + 'body.sxOwn :is(#sxApv,#mtRow) [data-prsq="pr"]{order:12!important}body.sxOwn :is(#sxApv,#mtRow) [data-prsq="cm"]{order:13!important}body.sxOwn :is(#sxApv,#mtRow) [data-prsq="sw"]{order:14!important}#prBox .swi{height:44px;border:1.5px solid #cfd8d2;border-radius:10px;font-size:17px;text-align:center;box-sizing:border-box;background:#fff;font-family:inherit}#prBox .swr{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 0;border-top:1px solid #eee}#prBox .swk{width:28px;height:28px;border-radius:7px;border:2px solid #1f6f54;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:800;flex:0 0 auto}#prBox .swk.on{background:#1f6f54}#prBox .swt{display:flex;gap:8px;margin-top:6px}#prBox .swt>div{flex:1;border-radius:10px;padding:8px 4px;text-align:center;background:#e5efe9}#prBox .swt b{display:block;font-size:19px}body.sxOwn #sxV [data-prsq]{display:none!important}'
    + "body.prOpen #sxApv .btn:not(.prOn){background:#efede6!important;color:#222!important;font-weight:500!important}body.prOpen #sxApv .prOn{background:#3C3489!important;color:#fff!important;font-weight:600!important}body:not(.sxOwn) #sxCl .prOn{outline:2px solid #b8860b}"
    + "#prBox .prc{background:var(--card,#fff);border:1px solid #e5e2d8!important;border-radius:14px;padding:12px;margin-top:10px}#prBox .prb{height:46px;border-radius:11px;font-family:inherit;font-weight:700;font-size:15px;padding:0 14px}"
    + "#prBox .prg{background:#1f6f54;color:#fff;border:0}#prBox .prw{background:#fff;color:#1f6f54;border:1px solid #1f6f54!important}#prBox .prn{display:inline-block;font-size:22px;font-weight:800;line-height:1.2}";
  document.head.appendChild(CSS);
  function load(f) { if (busy || (!f && P && Date.now() - pAt < 60000)) return; busy = 1; pAt = Date.now(); fetch("/api/prchg", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { busy = 0; if (j && j.ok) { P = j.L; paint(); } }).catch(function () { busy = 0; }); }
  function cload() { if (C && Date.now() - cAt < 6e5) return; cAt = Date.now(); fetch("/api/cmp", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; C = j.I; paint(); }).catch(function () { cAt = 0; if (!C) { C = false; paint(); } }); }
  function post(b, ok) { b.emp = (S.xId || {}).emp || ""; fetch("/api/prchg", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; P = j.L; pAt = Date.now(); ASK = ""; paint(1); if (ok) say(ok); }).catch(function () { say("ما انحفظ — تأكد من النت"); paint(1); }); }
  function two(x) { var up = x.new > x.old, c = up ? "#b3261e" : "#1f6f54"; return '<div style="display:flex;align-items:center;gap:14px;margin-top:6px"><div><div class="small muted">القديم</div><span class="prn" style="color:#888;text-decoration:line-through">' + m2(x.old) + '</span></div><div style="color:' + c + ';font-size:20px">←</div><div><div class="small muted">الجديد</div><span class="prn" style="color:' + c + '">' + m2(x.new) + "</span></div>"; }
  function row(x) {
    var age = Math.floor((Date.now() - (x.dt || x.at)) / 864e5), h = '<div class="prc"><div style="font-weight:700;font-size:16px;line-height:1.5">' + esc(x.name) + '</div><div class="small muted" dir="ltr" style="text-align:right">' + esc(x.code) + "</div>" + two(x) + '<div style="flex:1"></div><button type="button" class="prb prg" data-prd="' + esc(x.code) + '">بدّلتها</button></div>';
    if (age > 0) h += '<div style="color:#b3261e;font-weight:700;margin-top:6px">ما تبدّل من ' + (age === 1 ? "يوم" : age === 2 ? "يومين" : age < 11 ? age + " أيام" : age + " يوم") + "</div>";
    if (x.st === "lab" && !S.owner) h += '<div class="small muted" style="margin-top:6px">السعر الجديد شغّال عند الكاشير</div>';
    if (S.owner) h += '<div class="small muted" style="margin-top:6px">الشراء ' + m2(x.c0) + " ← " + m2(x.c1) + (x.sup ? " · " + esc(x.sup) : "") + (x.by ? " · سعّرها " + esc(x.by) : " · تسعير تلقائي") + "</div>" + (x.st === "lab" ? "" : '<button type="button" class="btn sm ghost" style="margin-top:8px" data-prk="' + esc(x.code) + '">' + (ASK === "k" + x.code ? "أكيد؟ اضغط مرة ثانية" : "خل السعر القديم " + m2(x.old)) + "</button>");
    return h + "</div>";
  }
  function hold(x) {
    var l = x.left || 0, d = x.days, t = d >= 999 ? "ما انباع منه شيء آخر شهر" : d > 0 ? "يخلص خلال " + (d === 1 ? "يوم" : d === 2 ? "يومين" : d < 11 ? d + " أيام" : d + " يوم") + " تقريباً" : "";
    return '<div class="prc"' + (slow(x) ? ' style="border-color:#d32f2f!important"' : "") + '><div style="font-weight:700;font-size:16px;line-height:1.5">' + esc(x.name) + '</div><div style="margin-top:4px">يبقى <b>' + m2(x.old) + "</b>، وينزل إلى <b>" + m2(x.new) + "</b> إذا خلص القديم</div><div" + (slow(x) ? ' style="color:#b3261e;font-weight:700"' : ' class="muted"') + ">باقي " + (l ? m2(l) + " حبة" : "القليل") + (t ? " · " + t : "") + '</div><div class="small muted">الشراء ' + m2(x.c0) + " ← " + m2(x.c1) + (x.sup ? " · " + esc(x.sup) : "") + '</div><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">' + (x.mid > x.new && x.mid < x.old ? '<button type="button" class="btn sm ghost" data-prm="' + esc(x.code) + '">نزّله لرأس المال ' + m2(x.mid) + "</button>" : "") + '<button type="button" class="btn sm ghost" data-prn="' + esc(x.code) + '">نزّله الحين ' + m2(x.new) + "</button></div></div>";
  }
  function prHtml() {
    if (!P) return '<div class="prc muted">لحظة…</div>';
    var A = P.filter(function (x) { return x.st !== "hold"; }), H = P.filter(function (x) { return x.st === "hold"; }).sort(function (a, b) { return slow(b) - slow(a) || a.days - b.days; }), h = "";
    if (A.length) h += '<div class="prc"><div style="font-weight:700;font-size:17px">' + A.length + ' ملصق يحتاج تبديل</div><div class="muted" style="line-height:1.7">اطبع الملصق، بدّله على الرف، ثم اضغط «بدّلتها». بعدها يبيع الكاشير بالسعر الجديد.</div><div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="prb prw" style="flex:1" data-prp="1">اطبع الكل</button><button type="button" class="prb prg" style="flex:1" data-pra="1">' + (ASK === "all" ? "أكيد بدّلتها كلها؟" : "بدّلت الكل") + "</button></div></div>" + A.map(row).join("");
    else h += '<div class="prc" style="text-align:center;padding:22px">ما فيه ملصق يحتاج تبديل</div>';
    if (S.owner && H.length) h += '<div style="font-weight:700;font-size:17px;margin:18px 4px 0">ينتظر القديم يخلص (' + H.length + ")</div>" + H.map(hold).join("");
    return h;
  }
  function multi() { return (C || []).filter(function (x) { return x[2].length > 1; }); }
  function gap(x) { var L = x[2]; return L[L.length - 1][1] / L[0][1] - 1; }
  function card(x) { var b = x[2][0][1]; return '<div class="prc"><div style="font-weight:700;font-size:16px;line-height:1.5">' + esc(x[1]) + "</div>" + x[2].map(function (s, i) { var p = Math.round((s[1] / b - 1) * 100), me = SP && s[0] === SP; return '<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid #eee' + (i ? "" : ";margin-top:6px") + '"><div style="flex:1;min-width:0;font-weight:' + (me || !i ? 700 : 400) + '">' + esc(s[0]) + '<div class="small muted" style="font-weight:400">' + day(s[2]) + (s[3] ? " · عرض سعر" : "") + '</div></div><b style="font-size:18px;color:' + (i ? "#222" : "#1f6f54") + '">' + m2(s[1]) + '</b><div style="width:66px;text-align:center;font-size:13px;font-weight:700;color:' + (i && p > 0 ? "#b3261e" : "#1f6f54") + '">' + (i && p > 0 ? "أغلى " + p + "%" : x[2].length > 1 ? "الأرخص" : "") + "</div></div>"; }).join("") + "</div>"; }
  function sups() { var M = {}; multi().forEach(function (x) { x[2].forEach(function (s) { var o = M[s[0]] = M[s[0]] || { n: s[0], t: 0, w: 0, d: 0 }; o.t++; if (s[1] <= x[2][0][1] + 0.004) o.w++; else o.d += s[1] / x[2][0][1] - 1; }); }); return Object.keys(M).map(function (k) { return M[k]; }).sort(function (a, b) { return b.t - a.t; }); }
  function cmList() {
    var q = nrm(Q).trim(), L;
    if (C === null) return '<div class="prc muted">لحظة…</div>'; if (C === false) return '<div class="prc">ما وصلت الأسعار — تأكد من النت</div>';
    if (q) { var W = q.split(/\s+/); L = C.filter(function (x) { var t = nrm(x[1]) + " " + x[0] + " " + String(x[0]).replace(/^0+/, ""); return W.every(function (w) { return t.indexOf(w) >= 0; }); }).sort(function (a, b) { return b[2].length - a[2].length; }); return L.length ? L.slice(0, N).map(card).join("") : '<div class="prc" style="text-align:center">ما لقيت له فاتورة</div>'; }
    if (TB === "sp" && !SP) { var R = sups(); return R.length ? R.map(function (o) { return '<button type="button" class="prc" data-cms="' + esc(o.n) + '" style="display:block;width:100%;text-align:right;font-family:inherit;color:inherit"><b style="font-size:16px">' + esc(o.n) + '</b><div style="margin-top:3px">الأرخص في <b style="color:#1f6f54">' + o.w + "</b> من " + o.t + " صنف" + (o.t > o.w ? ' · <span style="color:#b3261e">أغلى ' + Math.round(o.d / (o.t - o.w) * 100) + "% في الباقي</span>" : "") + "</div></button>"; }).join("") : '<div class="prc">ما فيه أصناف من أكثر من مورد</div>'; }
    L = multi(); if (TB === "sp") L = L.filter(function (x) { return x[2].some(function (s) { return s[0] === SP; }); }); L.sort(function (a, b) { return gap(b) - gap(a); });
    return (SP && TB === "sp" ? '<button type="button" class="btn sm ghost" data-cms="" style="margin-top:10px">رجوع للموردين</button><div style="font-weight:700;font-size:17px;margin:10px 4px 0">' + esc(SP) + "</div>" : '<div class="muted" style="margin:10px 4px 0">' + L.length + " صنف جابه أكثر من مورد، الأكبر فرقاً أول</div>") + L.slice(0, N).map(card).join("") + (L.length > N ? '<button type="button" class="btn ghost" data-cmm="1" style="display:block;width:100%;margin-top:10px;padding:12px">المزيد</button>' : "");
  }
  function cmHtml() { var b = function (k, t) { return '<button type="button" class="prb ' + (TB === k ? "prg" : "prw") + '" style="flex:1" data-cmt="' + k + '">' + t + "</button>"; }; return '<div class="prc"><input type="search" id="cmQ" value="' + esc(Q) + '" placeholder="ابحث باسم الصنف أو الباركود" style="width:100%;height:46px;font-size:16px;box-sizing:border-box"><div style="display:flex;gap:8px;margin-top:10px">' + b("it", "الأصناف") + b("sp", "الموردين") + '</div><div class="small muted" style="margin-top:8px">سعر الحبة شامل الضريبة، من آخر فاتورة أو عرض سعر لكل مورد</div></div><div id="cmL">' + cmList() + "</div>"; }

  /* owner 2 Jan («خله مجموع… يحط موافق ويمشي»): «استبدال» — one voucher for what a rep took (expired, withdrawn or straight from the shelf) and what he gave for it, both at the last purchase cost */
  var SW = { rev: 0, sid: "", sel: {}, tx: [], give: [], busy: 0, done: null, L: null, B: [], at: 0, tab: "new", q: "", tc: "", gc: "", ask: "", op: "" }, IT = {};
  function r2(v) { return Math.round((+v || 0) * 100) / 100; }
  function f2(v) { return r2(v).toFixed(2); }
  function dig(c) { return String(c == null ? "" : c).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/\D/g, ""); }
  function num(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(",", ".")); return isFinite(n) ? n : 0; }
  function swBump() { SW.rev++; paint(1); }
  function swLoad(f) { if (!f && SW.L && Date.now() - SW.at < 60000) return; SW.at = Date.now(); fetch("/api/swap", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) return; SW.L = j.L; SW.B = j.B || []; if (V === "sw" && (SW.tab === "list" || !SW.sid)) swBump(); else paint(); }).catch(function () { }); }
  function swCount() { return (SW.B || []).length; }
  function swItem(code, cb) { code = dig(code); if (!code) return cb(null); if (IT[code]) return cb(IT[code]); fetch("/api/swap/item?code=" + code, { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { IT[code] = j; IT[j.code] = j; cb(j); } else cb(j ? null : undefined); }).catch(function () { cb(undefined); }); }
  function swAllWait() { try { return xWaitAll(); } catch (e) { return []; } }
  function swKey(x) { try { return xSupKey(x); } catch (e) { return "?"; } }
  function swWait() { return swAllWait().filter(function (x) { return swKey(x) === SW.sid; }); }
  function swName(id) { var z = (S.suppliers || []).filter(function (x) { return x.id === id; })[0]; return z ? z.name : ""; }
  function swQ(x) { return +x.outQty || +x.qty || 0; }
  function swBal(sid) { return (SW.B || []).filter(function (b) { return b.sid === sid; })[0] || null; }
  function swTot() { var tv = 0, gv = 0, nc = 0, one = function (c, q, g) { if (!(q > 0)) return; if (c > 0) { if (g) gv += c * q; else tv += c * q; } else nc++; }; swWait().forEach(function (x) { if (SW.sel[x.id]) one((IT[dig(x.code)] || {}).c, swQ(x)); }); SW.tx.forEach(function (l) { one(l.c, num(l.qty)); }); SW.give.forEach(function (l) { one(l.c, num(l.qty), 1); }); return { tv: r2(tv), gv: r2(gv), d: r2(tv - gv), nc: nc }; }
  function swBoxes(tv, gv, d) { var lbl = d > 0.004 ? "باقي عليه" : d < -0.004 ? "له عندنا" : "متعادل", col = d > 0.004 ? "background:#fde8e5;color:#b42318" : ""; return '<div class="swt"><div>أخذ<b>' + f2(tv) + "</b></div><div>أعطى<b>" + f2(gv) + '</b></div><div style="' + col + '">' + lbl + "<b>" + f2(Math.abs(d)) + "</b></div></div>"; }
  function swTotHtml() { var t = swTot(); return swBoxes(t.tv, t.gv, t.d) + (t.nc ? '<div class="small" style="color:#b3261e;margin-top:6px">' + t.nc + " صنف ما له سعر شراء في الدفتر — ما انحسب</div>" : ""); }
  function swCp(c, p) { return '<span class="small muted" style="flex-basis:100%">' + (c > 0 ? "شراء " + f2(c) : '<span style="color:#b3261e">بدون سعر شراء</span>') + (p > 0 ? " · بيع " + f2(p) : "") + "</span>"; }
  function swDay(d) { var a = String(d || "").split("-"); return a.length === 3 ? (+a[2]) + "/" + (+a[1]) + "/" + a[0] : ""; }
  function swDoc(d) {
    var ln = function (l) { return '<div class="swr"><span style="flex:1;min-width:0">' + esc(l.name) + (l.sh ? ' <span class="small muted">(من الرف)</span>' : "") + (l.exp ? ' <span class="small muted">ينتهي ' + swDay(l.exp) + "</span>" : l.fresh ? ' <span class="small muted">فريش</span>' : "") + '</span><b dir="ltr">' + m2(l.qty) + " × " + f2(l.c) + " = " + f2(l.c * l.qty) + "</b>" + (l.p > 0 ? '<span class="small muted" style="flex-basis:100%">بيع ' + f2(l.p) + "</span>" : "") + "</div>"; };
    var h = '<div class="prc"><div style="display:flex;align-items:center;gap:8px"><b style="font-size:17px;flex:1">سند استبدال رقم ' + d.no + '</b><span class="small muted">' + swDay(d.day) + " · " + esc(String(d.t || "").slice(0, 5)) + '</span></div><div class="small">المندوب: <b>' + esc(d.sup) + "</b> · الكاشير: <b>" + esc(d.who) + '</b></div><div style="font-weight:700;margin-top:8px">أخذ المندوب</div>' + d.take.map(ln).join("") + '<div style="font-weight:700;margin-top:8px">أعطى بداله (دخل الجرد)</div>' + (d.give.length ? d.give.map(ln).join("") : '<div class="swr muted">ما أعطى شيء</div>') + swBoxes(d.tv, d.gv, d.diff);
    if (S.owner && d.miss && d.miss.length) h += '<div class="small" style="color:#b3261e;margin-top:6px">' + d.miss.length + " صنف ما له عدّ في الجرد الحالي — مخزونه ما تعدّل</div>";
    h += '<div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="prb prg" style="flex:1" data-swpdf="' + esc(d.id) + '">ملف PDF</button>';
    if (S.owner && Math.abs(d.diff) >= 0.01) h += '<button type="button" class="prb prw" style="flex:1" data-swset="' + esc(d.id) + '">' + (d.st ? "✓ تسوّى — تراجع" : "تم الخصم / التسوية") + "</button>";
    return h + "</div></div>";
  }
  function swPick() {
    var N = {}, q = nrm(SW.q).trim(); swAllWait().forEach(function (x) { var k = swKey(x); if (k && k !== "none" && k !== "?") N[k] = (N[k] || 0) + 1; });
    var L = (S.suppliers || []).filter(function (z) { return !z.deleted && z.name; });
    if (q) L = L.filter(function (z) { return nrm(z.name).indexOf(q) >= 0; }); else L = L.filter(function (z) { return N[z.id] || swBal(z.id); });
    L.sort(function (a, b) { return (N[b.id] || 0) - (N[a.id] || 0); });
    return L.length ? L.slice(0, 30).map(function (z) { var b = swBal(z.id); return '<button type="button" class="prc" data-sws="' + esc(z.id) + '" style="display:block;width:100%;text-align:right;font-family:inherit;color:inherit"><b style="font-size:16px">' + esc(z.name) + "</b>" + (N[z.id] ? '<div class="small muted">' + N[z.id] + " صنف منتهي ينتظره</div>" : "") + (b ? '<div class="small" style="color:#b3261e">رصيد استبدال ' + (b.d > 0 ? "عليه " : "له ") + f2(Math.abs(b.d)) + "</div>" : "") + "</button>"; }).join("") : '<div class="prc muted" style="text-align:center">' + (q ? "ما لقيت مندوب بهذا الاسم" : "اكتب اسم المندوب فوق") + "</div>";
  }
  function swForm() {
    var W = swWait(), b = swBal(SW.sid), inp = function (id, v, ph) { return '<input id="' + id + '" class="swi" inputmode="numeric" dir="ltr" value="' + esc(v) + '" placeholder="' + ph + '" style="flex:1;min-width:0;text-align:right">'; };
    var h = '<div class="prc"><div style="display:flex;align-items:center;gap:8px"><span class="small muted">المندوب:</span><b style="flex:1;font-size:16px">' + esc(swName(SW.sid)) + '</b><button type="button" class="btn sm ghost" data-sws="">تغيير</button></div>' + (b ? '<div class="small" style="color:#b3261e;margin-top:4px">رصيد سابق ' + (b.d > 0 ? "عليه " : "له ") + f2(Math.abs(b.d)) + " (سند " + esc(b.nos) + ")</div>" : "") + "</div>";
    h += '<div class="prc"><b style="font-size:16px">١ · وش أخذ المندوب؟</b>' + (W.length ? W.map(function (x) { var it = IT[dig(x.code)] || {}, on = !!SW.sel[x.id]; return '<div class="swr" data-swt="' + esc(x.id) + '" style="cursor:pointer"><span class="swk' + (on ? " on" : "") + '">' + (on ? "✓" : "") + '</span><span style="flex:1;min-width:0">' + esc(x.name || "") + "</span><b>× " + m2(swQ(x)) + "</b>" + swCp(it.c, it.p) + "</div>"; }).join("") : '<div class="swr muted">ما فيه منتهي مسحوب لهذا المندوب — أضف بالباركود</div>');
    h += SW.tx.map(function (l, i) { return '<div class="swr"><span style="flex:1;min-width:0">' + esc(l.name) + ' <span class="small muted">(من الرف)</span></span><input class="swi" inputmode="decimal" data-swq="tx|' + i + '" value="' + esc(l.qty) + '" style="width:70px"><button type="button" class="btn sm ghost" data-swx="tx|' + i + '">حذف</button>' + swCp(l.c, l.p) + "</div>"; }).join("");
    h += '<div style="display:flex;gap:8px;margin-top:8px">' + inp("swTc", SW.tc, "باركود صنف أخذه من الرف") + '<button type="button" class="prb prw" data-swadd="tx">إضافة</button></div><button type="button" class="prb prg" style="width:100%;margin-top:8px" data-swcam="tx">قراءة بالكاميرا</button></div>';
    h += '<div class="prc"><b style="font-size:16px">٢ · وش أعطاك بداله؟</b>' + SW.give.map(function (l, i) { var di = function (k, ph, w) { return '<input class="swi" inputmode="numeric" data-swd="' + i + "|" + k + '" value="' + esc(l[k] || "") + '" placeholder="' + ph + '" style="width:' + w + 'px">'; }; return '<div class="swr"><span style="flex:1;min-width:0">' + esc(l.name) + '</span><input class="swi" inputmode="decimal" data-swq="give|' + i + '" value="' + esc(l.qty) + '" style="width:70px"><button type="button" class="btn sm ghost" data-swx="give|' + i + '">حذف</button>' + swCp(l.c, l.p) + '<div style="display:flex;gap:6px;align-items:center;flex-basis:100%">' + (l.fresh ? '<span class="small muted" style="flex:1">فريش — بدون تاريخ</span>' : '<span class="small" style="font-weight:700">الانتهاء:</span>' + di("d", "يوم", 56) + di("m", "شهر", 56) + di("y", "سنة", 76)) + '<button type="button" class="btn sm ghost" data-swf="' + i + '">' + (l.fresh ? "له تاريخ" : "فريش") + "</button></div></div>"; }).join("");
    h += '<div style="display:flex;gap:8px;margin-top:8px">' + inp("swGc", SW.gc, "باركود الصنف المستلم") + '<button type="button" class="prb prw" data-swadd="give">إضافة</button></div><button type="button" class="prb prg" style="width:100%;margin-top:8px" data-swcam="give">قراءة بالكاميرا</button></div>';
    h += '<div class="prc"><b style="font-size:16px">٣ · الحساب</b> <span class="small muted">بآخر سعر شراء</span><div id="swTot">' + swTotHtml() + '</div><button type="button" class="prb prg" style="width:100%;margin-top:10px;height:52px;font-size:17px" data-swsave="1">' + (SW.busy ? "لحظة…" : SW.ask === "save" ? "المندوب ما أعطى شيء؟ اضغط مرة ثانية للحفظ" : "موافق — حفظ السند") + "</button></div>";
    return h;
  }
  function swListHtml() {
    if (!SW.L) return '<div class="prc muted">لحظة…</div>'; var h = "";
    if ((SW.B || []).length) h += '<div class="prc"><b style="font-size:16px">رصيد الاستبدال على المناديب</b>' + SW.B.map(function (b) { return '<div class="swr"><span style="flex:1;min-width:0">' + esc(b.sup) + '</span><b style="color:#b42318">' + (b.d > 0 ? "عليه " : "له ") + f2(Math.abs(b.d)) + '</b><span class="small muted">سند ' + esc(b.nos) + "</span></div>"; }).join("") + '<div class="small muted" style="margin-top:6px">يتسوّى في فاتورة المندوب الجاية أو في استبداله الجاي' + (S.owner ? '، ثم اضغط «تم الخصم / التسوية» داخل السند' : '') + '.</div></div>';
    if (!SW.L.length) return h + '<div class="prc" style="text-align:center;padding:22px">ما فيه سندات استبدال</div>';
    return h + SW.L.map(function (d) { if (SW.op === d.id) return swDoc(d); return '<button type="button" class="prc" data-swop="' + esc(d.id) + '" style="display:block;width:100%;text-align:right;font-family:inherit;color:inherit"><div style="display:flex;gap:8px"><b style="flex:1">سند ' + d.no + " · " + esc(d.sup) + '</b><span class="small muted">' + swDay(d.day) + '</span></div><div class="small">أخذ ' + f2(d.tv) + " · أعطى " + f2(d.gv) + (Math.abs(d.diff) >= 0.01 ? ' · <span style="color:' + (d.st ? "#1f6f54" : "#b42318") + '">' + (d.st ? "تسوّى " : d.diff > 0 ? "باقي عليه " : "له ") + f2(Math.abs(d.diff)) + "</span>" : " · متعادل") + ' · <span class="muted">' + esc(d.who) + "</span></div></button>"; }).join("");
  }
  function swHtml() {
    var b = function (k, t) { return '<button type="button" class="prb ' + (SW.tab === k ? "prg" : "prw") + '" style="flex:1" data-swtab="' + k + '">' + t + "</button>"; }, h = '<div class="prc"><div style="display:flex;gap:8px">' + b("new", "سند جديد") + b("list", "السندات" + (swCount() ? " (" + swCount() + ")" : "")) + "</div></div>";
    if (SW.tab === "list") return h + swListHtml();
    if (SW.done) return h + swDoc(SW.done) + '<button type="button" class="prb prw" style="width:100%;margin-top:10px" data-swnew="1">سند جديد</button>';
    if (!SW.sid) return h + '<div class="prc"><b style="font-size:16px">من المندوب؟</b><input type="search" id="swQ" value="' + esc(SW.q) + '" placeholder="ابحث باسم المندوب" style="width:100%;height:46px;font-size:16px;box-sizing:border-box;margin-top:8px"></div><div id="swSL">' + swPick() + "</div>";
    return h + swForm();
  }
  function swSup(id) { SW.sid = id; SW.sel = {}; SW.tx = []; SW.give = []; SW.tc = SW.gc = ""; SW.ask = ""; SW.cid = ""; if (id) { var n = 0; swWait().forEach(function (x) { n++; swItem(x.code, function () { if (!--n && V === "sw") swBump(); }); }); } swBump(); }
  function swAdd(side, code) {
    code = dig(code); if (!code) return say("اكتب الباركود أو اقرأه بالكاميرا");
    swItem(code, function (it) {
      if (it === undefined) return say("ما وصل — تأكد من النت"); if (!it) return say("الباركود " + code + " ما هو موجود في الأصناف — ما ينضاف صنف جديد إلا بموافقة صاحب المحل");
      if (side === "tx") { var w = swWait().filter(function (x) { return dig(x.code) === it.code || dig(x.code) === code; })[0]; if (w) { SW.sel[w.id] = true; SW.tc = ""; say("✓ " + it.name + " من المنتهي المسحوب"); return swBump(); } }
      var L = SW[side], e = L.filter(function (l) { return l.code === it.code; })[0];
      if (e) e.qty = String(num(e.qty) + 1); else L.push({ code: it.code, name: it.name, c: it.c, p: it.p, qty: "1", fresh: false, d: "", m: "", y: "" });
      if (side === "tx") SW.tc = ""; else SW.gc = ""; SW.ask = ""; swBump();
    });
  }
  function swSave() {
    if (SW.busy) return; var take = swWait().filter(function (x) { return SW.sel[x.id]; }).map(function (x) { return x.id; }), tx = [], give = [], bad = "";
    SW.tx.forEach(function (l) { var q = num(l.qty); if (!(q > 0)) bad = bad || "اكتب كمية «" + l.name + "»"; tx.push({ code: l.code, qty: q }); });
    SW.give.forEach(function (l) { var q = num(l.qty), o = { code: l.code, qty: q, fresh: l.fresh ? 1 : 0 }; if (!(q > 0)) bad = bad || "اكتب كمية «" + l.name + "»"; if (!l.fresh) { var d = +dig(l.d), m = +dig(l.m), y = +dig(l.y); if (y > 0 && y < 100) y += 2000; if (!(d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 2020 && y <= 2045)) bad = bad || "اكتب تاريخ انتهاء «" + l.name + "» أو اضغط فريش"; o.exp = y + "-" + ("0" + m).slice(-2) + "-" + ("0" + d).slice(-2); } give.push(o); });
    if (!take.length && !tx.length) return say("علّم على اللي أخذه المندوب أو أضفه بالباركود"); if (bad) return say(bad);
    if (!give.length && SW.ask !== "save") { SW.ask = "save"; return swBump(); }
    var b = { sid: SW.sid, take: take, tx: tx, give: give };
    if (!S.owner) { if (!(S.xId && S.xId.emp && S.xId.pw)) { try { gtOpen(true); } catch (e) { } return say("ادخل باسمك ورقمك السري أولاً ثم احفظ"); } b.emp = S.xId.emp; b.pw = S.xId.pw; }
    if (!SW.cid) SW.cid = Date.now().toString(36) + Math.random().toString(36).slice(2, 10); b.cid = SW.cid; SW.busy = 1; swBump();
    fetch("/api/swap", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }).then(function (j) {
      SW.busy = 0; SW.ask = "";
      if (!j || !j.ok) { var e = (j && j.err) || ""; say(e === "who" || e === "new" ? "الاسم أو الرقم السري غلط — ادخل باسمك من جديد" : e === "lock" ? "محاولات كثيرة — انتظر ١٠ دقائق" : e === "state" ? "«" + (j.name || "صنف") + "» تبدّل من قبل — حدّث الصفحة" : e === "date" ? "اكتب تاريخ انتهاء «" + (j.name || "") + "» أو اضغط فريش" : e === "nocode" ? "الباركود " + (j.code || "") + " ما هو موجود في الأصناف" : "ما انحفظ — جرّب مرة ثانية"); return swBump(); }
      try { (j.news || []).forEach(function (n) { xApplyLocal(n.id, n.doc); }); renderExpiry(); } catch (x) { }
      SW.L = j.L; SW.B = j.B || []; SW.at = Date.now(); SW.done = j.doc; SW.sid = ""; SW.sel = {}; SW.tx = []; SW.give = []; SW.cid = ""; say("✓ انحفظ سند الاستبدال رقم " + j.doc.no); swBump();
    }).catch(function () { SW.busy = 0; say("ما انحفظ — تأكد من النت واضغط مرة ثانية"); swBump(); });
  }
  function swFind(id) { if (SW.done && SW.done.id === id) return SW.done; return (SW.L || []).filter(function (d) { return d.id === id; })[0] || null; }
  function swPdf(d) {
    if (!d || typeof window.shPdf !== "function") return say("الملف غير جاهز — حدّث الصفحة"); var i = 0, rows = [], title = "سند استبدال رقم " + d.no + " — " + d.sup + " — " + swDay(d.day);
    d.take.forEach(function (l) { rows.push((++i) + "- أخذ المندوب — " + l.name + " : " + m2(l.qty) + " × " + f2(l.c) + " = " + f2(l.c * l.qty)); }); d.give.forEach(function (l) { rows.push((++i) + "- أعطى بداله — " + l.name + " : " + m2(l.qty) + " × " + f2(l.c) + " = " + f2(l.c * l.qty)); });
    var cnt = "عدد الأصناف " + i + " · أخذ " + f2(d.tv) + " · أعطى " + f2(d.gv) + " · " + (d.diff > 0.004 ? "باقي عليه " : d.diff < -0.004 ? "له عندنا " : "متعادل ") + f2(Math.abs(d.diff)) + " · الكاشير " + d.who;
    try { var f = window.shPdf(title + "\n" + cnt + "\n" + rows.join("\n")), file = new File([f.blob], "سند استبدال " + d.no + ".pdf", { type: "application/pdf" }); if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], text: title }).catch(function () { }); return; } var a = document.createElement("a"); a.href = URL.createObjectURL(f.blob); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) { } }, 4000); } catch (e) { say("ما طلع الملف"); }
  }
  function swClick(t) {
    var b;
    if ((b = t.closest("[data-swtab]"))) { SW.tab = b.getAttribute("data-swtab"); SW.op = ""; if (SW.tab === "list") swLoad(1); return swBump(); }
    if ((b = t.closest("[data-sws]"))) return swSup(b.getAttribute("data-sws"));
    if (t.closest("[data-swnew]")) { SW.done = null; return swBump(); }
    if ((b = t.closest("[data-swx]"))) { var a = b.getAttribute("data-swx").split("|"); SW[a[0]].splice(+a[1], 1); return swBump(); }
    if ((b = t.closest("[data-swf]"))) { var l = SW.give[+b.getAttribute("data-swf")]; if (l) l.fresh = !l.fresh; return swBump(); }
    if ((b = t.closest("[data-swadd]"))) { var sd = b.getAttribute("data-swadd"); return swAdd(sd, sd === "tx" ? SW.tc : SW.gc); }
    if ((b = t.closest("[data-swcam]"))) { var sc = b.getAttribute("data-swcam"); try { xScanOpen(function (code) { try { xScanClose(); } catch (e) { } swAdd(sc, code); }); } catch (e) { say("الكاميرا غير جاهزة — اكتب الرقم"); } return; }
    if (t.closest("[data-swsave]")) return swSave();
    if ((b = t.closest("[data-swpdf]"))) return swPdf(swFind(b.getAttribute("data-swpdf")));
    if ((b = t.closest("[data-swop]"))) { SW.op = b.getAttribute("data-swop"); return swBump(); }
    if ((b = t.closest("[data-swset]"))) { var d = swFind(b.getAttribute("data-swset")); if (!d || !S.owner) return; b.disabled = true; fetch("/api/swap", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ act: "settle", id: d.id, undo: d.st ? 1 : 0 }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw 0; SW.L = j.L; SW.B = j.B || []; if (SW.done && SW.done.id === d.id) SW.done = swFind(d.id) || SW.done; swBump(); }).catch(function () { say("ما انحفظ — تأكد من النت"); swBump(); }); return; }
    if ((b = t.closest("[data-swt]")) && !t.closest("input,button")) { var id = b.getAttribute("data-swt"); SW.sel[id] = !SW.sel[id]; SW.ask = ""; return swBump(); }
  }
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t || V !== "sw") return; var a, tot = function () { var x = document.getElementById("swTot"); if (x) x.innerHTML = swTotHtml(); };
    if (t.id === "swQ") { SW.q = t.value; var l = document.getElementById("swSL"); if (l) l.innerHTML = swPick(); return; }
    if (t.id === "swTc") { SW.tc = t.value; return; } if (t.id === "swGc") { SW.gc = t.value; return; }
    if (t.getAttribute && (a = t.getAttribute("data-swq"))) { a = a.split("|"); if (SW[a[0]][+a[1]]) SW[a[0]][+a[1]].qty = t.value; return tot(); }
    if (t.getAttribute && (a = t.getAttribute("data-swd"))) { a = a.split("|"); if (SW.give[+a[0]]) SW.give[+a[0]][a[1]] = t.value; }
  });
  document.addEventListener("keydown", function (e) { var t = e.target; if (e.key !== "Enter" || !t || V !== "sw") return; if (t.id === "swTc") { e.preventDefault(); swAdd("tx", t.value); } else if (t.id === "swGc") { e.preventDefault(); swAdd("give", t.value); } });
  /* in a supplier invoice: a line reminding of what the rep still owes from a swap */
  function swNote() { try { var s = document.getElementById("pSup"), el = document.getElementById("swNote"), b = s && s.offsetParent ? swBal(s.value) : null; if (!b || !(b.d > 0)) { if (el) el.remove(); return; } var tx = "على هذا المندوب رصيد استبدال " + f2(b.d) + " ريال (سند " + b.nos + ") — اخصمه من هذي الفاتورة"; if (!el) { el = document.createElement("div"); el.id = "swNote"; el.setAttribute("style", "color:#b42318;font-weight:700;margin-top:6px;line-height:1.6"); } if (el.textContent !== tx) el.textContent = tx; var host = s.closest(".field") || s.parentNode; if (el.previousSibling !== host) host.parentNode.insertBefore(el, host.nextSibling); } catch (e) { } }
  function paint(force) {
    if (!ready()) return; var c = cont(); if (c) { tile(c, "pr", "تغيير أسعار", count()); if (S.owner) tile(c, "cm", "مقارنة الأسعار", 0); tile(c, "sw", "استبدال", S.owner ? swCount() : 0); }
    document.body.classList.toggle("prOpen", !!(V && S.owner && S.tab === "apv")); var el = box(), host = el ? el.parentNode : null;
    Array.prototype.forEach.call(document.querySelectorAll(".prHost"), function (x) { if (x !== host) x.classList.remove("prHost"); }); if (host) host.classList.add("prHost");
    if (!el) return; var k = V + JSON.stringify(V === "pr" ? [P, ASK, Math.floor(Date.now() / 36e5)] : V === "sw" ? [SW.rev] : [C && C.length, C === false, TB, SP, N]); if (!force && el.__k === k) return; if (document.activeElement && document.activeElement.id === "cmQ") { el.__k = k; var l = document.getElementById("cmL"); if (l) l.innerHTML = cmList(); return; } el.__k = k; el.innerHTML = V === "pr" ? prHtml() : V === "sw" ? swHtml() : cmHtml();
  }
  function open(k) { V = V === k ? "" : k; ASK = ""; N = 40; if (V === "pr") load(1); if (V === "cm") cload(); if (V === "sw") { SW.ask = ""; swLoad(1); } paint(1); }
  /* the same label as «ملصقات تنتظر الطباعة», always with the price */
  function print() {
    var L = (P || []).filter(function (x) { return x.st !== "hold"; }); if (!L.length) return; var keep = S.labels, lo = window.lbOpts; if (typeof lo !== "function" || typeof window.lbPrint !== "function") return say("الطباعة من كمبيوتر المحل");
    S.labels = L.map(function (x) { return { id: "pr" + x.code, code: x.code, name: x.name, price: x.new, n: 1 }; }); window.lbOpts = function () { return Object.assign({}, lo(), { price: true }); };
    try { window.lbPrint(); } finally { setTimeout(function () { S.labels = keep; window.lbOpts = lo; S.lbPrinted = null; }, 1600); }
  }
  /* before the app's own handlers: any other square or tab closes this one; then the mirrored row of the follow-up screens */
  window.addEventListener("click", function (e) { var t = e.target; if (V && t && t.closest && !t.closest("[data-prsq]") && t.closest("#sxCl button, #sxV button, #sxApv button, #mtRow button, nav.tabs button")) { V = ""; paint(); } var b = e.target && e.target.closest && e.target.closest("#mtRow [data-prsq]"); if (!b || !ready()) return; e.preventDefault(); e.stopImmediatePropagation(); var k = b.getAttribute("data-prsq"); V = ""; go("apv"); setTimeout(function () { open(k); }, 250); }, true);
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest || !ready()) return; var b;
    if ((b = t.closest("[data-prsq]"))) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); open(b.getAttribute("data-prsq")); return; }
    if (!t.closest("#prBox")) return;
    if (V === "sw") { swClick(t); return; }
    if ((b = t.closest("[data-prd]"))) { b.disabled = true; post({ act: "done", codes: [b.getAttribute("data-prd")] }); return; }
    if (t.closest("[data-pra]")) { if (ASK !== "all") { ASK = "all"; paint(1); return; } post({ act: "done", codes: P.filter(function (x) { return x.st !== "hold"; }).map(function (x) { return x.code; }) }, "✓ انتهت كلها"); return; }
    if (t.closest("[data-prp]")) { print(); return; }
    if ((b = t.closest("[data-prk]"))) { var c = b.getAttribute("data-prk"); if (ASK !== "k" + c) { ASK = "k" + c; paint(1); return; } post({ act: "keep", codes: [c] }); return; }
    if ((b = t.closest("[data-prm]"))) { b.disabled = true; post({ act: "mid", codes: [b.getAttribute("data-prm")] }, "انتقل لقائمة الملصقات"); return; }
    if ((b = t.closest("[data-prn]"))) { b.disabled = true; post({ act: "now", codes: [b.getAttribute("data-prn")] }, "انتقل لقائمة الملصقات"); return; }
    if ((b = t.closest("[data-cmt]"))) { TB = b.getAttribute("data-cmt"); SP = ""; Q = ""; N = 40; paint(1); return; }
    if ((b = t.closest("[data-cms]"))) { SP = b.getAttribute("data-cms"); N = 40; paint(1); return; }
    if (t.closest("[data-cmm]")) { N += 40; paint(1); }
  }, true);
  document.addEventListener("input", function (e) { if (e.target && e.target.id === "cmQ") { Q = e.target.value; N = 40; var l = document.getElementById("cmL"); if (l) l.innerHTML = cmList(); } });
  setInterval(function () { if (!ready() || document.hidden) return; if (cont()) { if (!P || Date.now() - pAt > (V === "pr" ? 30000 : 300000)) { if (!ASK) load(1); } if (!SW.L || Date.now() - SW.at > 300000) swLoad(1); } swNote(); paint(); }, 1000);
})();
