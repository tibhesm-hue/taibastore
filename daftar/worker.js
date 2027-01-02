
// Daftar (Aswaq Taiba ledger) server: storage for the ledger copied from Claude, Google sign-in, and the app page.
const CH = 900 * 1024;
const PART_MAX = 320 * 1024 * 1024;
const GCID = "602073315832-ohi4d153hc72bt3hgc1lafmfggh4ugrn.apps.googleusercontent.com";
const OWNER = "tibh.esm@gmail.com";
/* owner 24 Nov: a second owner with the same rights */
const OWNERS = [OWNER, "amalmateq1@gmail.com"];
const STAFF_UID = "u_plcBBY5KGYlOLnOuuOKw5A";
const STAFF_EMAIL = "tibh.esm1@gmail.com";
const PUB = "https://tibhesm-hue.github.io/taibastore/daftar";
const SES_DAYS = 399;
// db access rules, same as the ledger's declared rules on Claude
const OWNER_READ = ["ocin", "ocout", "oledger", "omonths", "snap", "posinv", "posshift", "posord", "rewlog", "rewin", "jddiff", "jdtry", "shfix", "bcask", "bcallog", "prchg", "cmp"];
const OWNER_WRITE = ["ocout", "settings", "sales", "slqok", "slcat", "stockq", "slsales", "slday", "slrecent", "slcust", "pgoff", "appver", "notify", "oledger", "omonths", "rewards", "snap", "posinv", "posshift", "posord", "posnm", "posvoid", "postr", "pocust", "poloc", "positem", "bcal", "bcallog", "bcok", "bcask", "carcr", "arrv", "ordp", "ordlk", "prchg", "cmp"];

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, X-Key" };
const json = (o, s, h) => new Response(JSON.stringify(o), { status: s || 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...(h || {}) } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", typeof s === "string" ? new TextEncoder().encode(s) : s));
const rnd = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const b64u = t => { t = String(t).replace(/-/g, "+").replace(/_/g, "/"); while (t.length % 4) t += "="; return Uint8Array.from(atob(t), c => c.charCodeAt(0)); };
const bytes = b => typeof b === "string" ? Uint8Array.from(atob(b), c => c.charCodeAt(0)) : new Uint8Array(b);
const part = (env, p) => (p === 3 ? env.IMG3 : p === 2 ? env.IMG2 : env.IMG1);

/* owner 24 Nov: every page file fetched from GitHub is also kept in the server (table pubc); if GitHub is down the kept copy is served */
let PUBENV = null;
let REPO = "https://daftar.tibh-esm.workers.dev";
const PUBH = {};
let PUBSHA = null;
async function pub(p) {
  const f = p === "/" ? "/index.html" : p;
  if (!/^\/[A-Za-z0-9._-]+$/.test(f)) return null;
  const env = PUBENV;
  let r = null, rct = "";
  /* 9 Dec: the static host takes minutes (sometimes many) to publish a push, so a fix was «not there» on the phone. For 20 minutes after a push (meta.pub_sha = {sha, until}) .js/.html come straight from that commit; after that the static host serves as before */
  try { if (env && /\.(js|html)$/.test(f)) { if (!PUBSHA || Date.now() - PUBSHA.t > 20000) { const sr = await env.DB.prepare("SELECT v FROM meta WHERE k='pub_sha'").first(); let o = null; try { o = sr ? JSON.parse(sr.v) : null; } catch (e) { } PUBSHA = { t: Date.now(), o }; } const o = PUBSHA.o; if (o && /^[0-9a-f]{40}$/.test(o.sha) && Date.now() < +o.until) { const rr = await fetch("https://raw.githubusercontent.com/tibhesm-hue/taibastore/" + o.sha + "/daftar" + f, { cf: { cacheTtl: 300 } }); if (rr.ok) { r = rr; rct = /\.js$/.test(f) ? "application/javascript; charset=utf-8" : "text/html; charset=utf-8"; } } } } catch (e) { r = null; }
  if (!r) try { r = await fetch(PUB + f + "?v=" + Math.floor(Date.now() / 60000), { cf: { cacheTtl: 60 } }); } catch (e) { r = null; }
  if (r && r.ok) {
    const buf = new Uint8Array(await r.arrayBuffer()), ct = rct || r.headers.get("Content-Type") || "application/octet-stream";
    if (env && buf.byteLength < 1500000) { try { const h = await sha(buf); const old = PUBH[f] === h ? { h } : await env.DB.prepare("SELECT h FROM pubc WHERE f=?").bind(f).first(); if (!old || old.h !== h) await env.DB.prepare("INSERT OR REPLACE INTO pubc (f,ct,b,h,at) VALUES (?,?,?,?,?)").bind(f, ct, buf, h, Date.now()).run(); PUBH[f] = h; } catch (e) { } }
    return new Response(buf, { status: 200, headers: { "Content-Type": ct, "Cache-Control": "no-cache" } });
  }
  if (env) { try { const c = await env.DB.prepare("SELECT ct,b FROM pubc WHERE f=?").bind(f).first(); if (c) return new Response(new Uint8Array(c.b), { status: 200, headers: { "Content-Type": c.ct, "Cache-Control": "no-cache", "X-From": "server-copy" } }); } catch (e) { } }
  return new Response("not found", { status: 404 });
}

let ready = false;
async function init(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT, v INTEGER DEFAULT 1, at INTEGER, PRIMARY KEY (col,id))"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS docs_at ON docs(at)"),
    /* 3 Dec: lookups by id alone (closings) and by invoice number / return reference no longer read the whole table */
    env.DB.prepare("CREATE INDEX IF NOT EXISTS docs_id ON docs(id)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS docs_inv_no ON docs(json_extract(data,'$.no')) WHERE col >= 'posinv/' AND col < 'posinv0'"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS docs_inv_ref ON docs(json_extract(data,'$.ref')) WHERE col >= 'posinv/' AND col < 'posinv0'"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS dels (col TEXT NOT NULL, id TEXT NOT NULL, at INTEGER, PRIMARY KEY (col,id))"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS dels_at ON dels(at)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS assets (id TEXT PRIMARY KEY, name TEXT, mime TEXT, size INTEGER, part INTEGER, n INTEGER, sha TEXT, at INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY, uid TEXT, name TEXT, at INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS sess (hh TEXT PRIMARY KEY, email TEXT, at INTEGER, pin INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS apphtml (seq INTEGER PRIMARY KEY, txt TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS pubc (f TEXT PRIMARY KEY, ct TEXT, b BLOB, h TEXT, at INTEGER)")
  ]);
  for (const P of [env.IMG1, env.IMG2, env.IMG3]) await P.prepare("CREATE TABLE IF NOT EXISTS blobs (id TEXT NOT NULL, seq INTEGER NOT NULL, b BLOB, PRIMARY KEY (id,seq))").run();
  ready = true;
}

// ---------- Google sign-in (ID token from Google Identity Services) ----------
let GCERT = null;
async function gVerify(tok, env) {
  const P = String(tok || "").split("."); if (P.length !== 3) return null;
  let hd, pl; try { hd = JSON.parse(new TextDecoder().decode(b64u(P[0]))); pl = JSON.parse(new TextDecoder().decode(b64u(P[1]))); } catch (e) { return null; }
  if (!GCERT || Date.now() - GCERT.at > 3600e3) { const j = env && env.__GCERTS ? env.__GCERTS : await (await fetch("https://www.googleapis.com/oauth2/v3/certs")).json(); GCERT = { at: Date.now(), keys: j.keys || [] }; }
  const k = GCERT.keys.find(x => x.kid === hd.kid); if (!k || hd.alg !== "RS256") return null;
  const key = await crypto.subtle.importKey("jwk", { kty: k.kty, n: k.n, e: k.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(P[2]), new TextEncoder().encode(P[0] + "." + P[1])))) return null;
  if (pl.aud !== GCID || !["accounts.google.com", "https://accounts.google.com"].includes(pl.iss) || !(pl.exp * 1000 > Date.now()) || !(pl.email_verified === true || pl.email_verified === "true") || !pl.email) return null;
  return pl;
}
function cookie(req, n) { const m = (req.headers.get("Cookie") || "").match(new RegExp("(?:^|; )" + n + "=([^;]+)")); return m ? m[1] : ""; }
async function userOf(env, email) {
  email = String(email || "").toLowerCase();
  const u = await env.DB.prepare("SELECT uid,name FROM users WHERE email=?").bind(email).first();
  if (OWNERS.includes(email)) return { email, owner: true, uid: (u && u.uid) || "u_owner", name: (u && u.name) || "صاحب المحل" };
  if (!u) return null;
  return { email, owner: false, uid: u.uid || STAFF_UID, name: u.name || "" };
}
async function who(req, env) {
  const t = cookie(req, "dsid"); if (!t) return null;
  const s = await env.DB.prepare("SELECT email,at,pin FROM sess WHERE hh=?").bind(await sha("s|" + t)).first();
  if (!s || Date.now() - s.at > SES_DAYS * 864e5 || String(s.email).endsWith("@pos.taiba")) return null;
  const uu = await userOf(env, s.email); if (uu) uu.pinOk = s.pin === 1;
  if (uu) uu.sh = await sha("s|" + t);
  /* owner 1 Dec: «معاينة كاشير» — the owner's own session (cookie dva) sees the ledger exactly as the shared cashier account does, read-only */
  if (uu && uu.owner && cookie(req, "dva") === await sha("va|" + t)) { const st = await userOf(env, STAFF_EMAIL); if (st) { st.pinOk = uu.pinOk; st.sh = uu.sh; st.viewAs = true; st.realOwner = true; return st; } }
  return uu;
}

// ---------- document store with the ledger's rules ----------
const top = p => String(p).split("/")[0];
const canRead = (u, col) => u.owner || !OWNER_READ.includes(top(col));
const canWrite = (u, col) => u.owner || !OWNER_WRITE.includes(top(col));
/* owner 1 Dec: a non-owner never reads other employees' salaries / payouts / PIN hashes from «rewards»; he sees his own only after the server has verified his PIN (/api/rewcheck binds the account to that employee for 30 min) */
const REWK = ["rewards", "rewreg", "rewack", "paydel", "salaf"];
/* 3 Dec: the figures a cashier reported in his closing (and what they deduct) — changed by the owner only */
const CL_KEYS = ["counted", "leave", "float", "cardTerm", "took", "invoices", "added", "cashSales", "card", "cashDiff", "cardDiff", "diff"];
const rewDec = s => String(s).replace(/~([0-9a-f]+)~/g, (m, h) => String.fromCodePoint(parseInt(h, 16)));
const rewStub = h => (String(h || "").indexOf("v2:") === 0 ? "v2:-" : "-");
const rewHas = e => !!e && (!!e.salesScope || ["salesPer", "salesPay", "dlvP1", "dlvP2", "dlvP3", "prepPer", "prepPay", "itemPer", "itemPay", "freshPer", "freshPay", "balPay", "salary"].some(k => +e[k] > 0));
async function rewSelf(env, u) { try { const r = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind("rews:" + u.sh).first(); const x = r && JSON.parse(r.v); return x && Date.now() - x.at < 30 * 60000 ? String(x.emp || "") : ""; } catch (e) { return ""; } }
function rewRedact(col, id, data, self) {
  data = data || {};
  /* 3 Dec: acknowledgements, cash pay-outs and advances — a non-owner sees his own only (after his PIN); the pending rows a cashier must pay out (the server cannot know which cashier it is) stay visible */
  if (col === "rewack") return self && data.emp === self ? data : null;
  if (col === "paydel") return (self && data.emp === self) || data.st === "wait" || data.st === "busy" ? data : null;
  if (col === "salaf") return (self && data.emp === self) || data.st === "ok" ? data : null;
  if (col === "rewreg") return data.h ? Object.assign({}, data, { h: rewStub(data.h) }) : data;
  if (id === "cfg") { const em = {}, src = data.emps || {}; for (const n of Object.keys(src)) { const e = src[n] || {}; em[n] = n === self ? e : Object.assign(rewHas(e) ? { salesScope: e.salesScope || "shop" } : {}, e.leave ? { leave: e.leave } : {}, e.discPct != null && e.discPct !== "" ? { discPct: e.discPct } : {}); } return Object.assign({}, data, { emps: em }); }
  if (id.indexOf("pin_") === 0) return { h: rewStub(data.h), at: data.at };
  if (id.indexOf("oldp_") === 0) return { hs: [], at: data.at };
  if (id.indexOf("pay_") === 0 || id.indexOf("exc_") === 0) return self && data.emp === self ? data : null;
  return data;
}
const isObj = x => x && typeof x === "object" && !Array.isArray(x);
function merge(a, b) { const o = isObj(a) ? { ...a } : {}; for (const k of Object.keys(b)) { /* owner 30 Nov: {__delete__:true} removes the key (the snapshot's «اعتمد الحذف» was merged INTO the record instead, so the record stayed and was flagged again) */ if (isObj(b[k]) && b[k].__delete__ === true) { delete o[k]; continue; } o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; } return o; }
function splitDoc(path) { const s = String(path || "").split("/"); if (s.length < 2 || s.length % 2 || s.some(x => !x)) return null; return { col: s.slice(0, -1).join("/"), id: s[s.length - 1] }; }
function getf(o, f) { return String(f).split(".").reduce((x, k) => (x == null ? undefined : x[k]), o); }
function cmp(a, b) { if (a === b) return 0; if (a === undefined) return 1; if (b === undefined) return -1; return a < b ? -1 : a > b ? 1 : 0; }
const J = x => JSON.stringify(x);
function test(v, op, x) {
  switch (op) {
    case "==": return J(v) === J(x);
    case "!=": return v !== undefined && J(v) !== J(x);
    case "<": return v !== undefined && v < x; case "<=": return v !== undefined && v <= x;
    case ">": return v !== undefined && v > x; case ">=": return v !== undefined && v >= x;
    case "in": return Array.isArray(x) && x.some(y => J(y) === J(v));
    case "not-in": return v !== undefined && Array.isArray(x) && !x.some(y => J(y) === J(v));
    case "array-contains": return Array.isArray(v) && v.some(y => J(y) === J(x));
  }
  return false;
}
/* owner 25 Nov: an item a cashier adds from the ledger (slq kind add) reaches the POS catalogue at once — no waiting for the Smart Life post */
async function posSyncSlq(env) {
  const since = Date.now() - 36 * 3600e3;
  const rows = ((await env.DB.prepare("SELECT data FROM docs WHERE col='slq' AND at>? ORDER BY at").bind(since).all()).results || []).map(r => { try { return JSON.parse(r.data); } catch (e) { return null; } }).filter(Boolean);
  const nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = { m: {} }; try { if (nr) no = JSON.parse(nr.data); } catch (e) { }
  no.n = no.n || {}; const c = await posCat(env); let ch = 0;
  for (const d of rows) { if (d.status === "cancelled" || d.status === "rejected") continue;
    for (const it of (d.items || [])) { if (!it || !it.add || !it.code) continue; const code = String(it.code), nm = String(it.newName || it.name || "").trim(), pr = +it.newPrice;
      if (!nm || !(pr > 0) || c.by.has(code) || no.n[code]) continue; no.n[code] = [code, nm, pr, (+it.newCost >= 0 && +it.newCost <= 100000) ? Math.round(+it.newCost * 10000) / 10000 : 0, 0, 0, pr]; ch++; } }
  if (ch) { no.at = Date.now(); await writeDoc(env, "posnm", "main", no); POSCAT = null; }
  return ch;
}
async function writeDoc(env, col, id, data) {
  const at = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO docs (col,id,data,v,at) VALUES (?,?,?,1,?) ON CONFLICT(col,id) DO UPDATE SET data=excluded.data, v=docs.v+1, at=excluded.at").bind(col, id, JSON.stringify(data), at),
    env.DB.prepare("DELETE FROM dels WHERE col=? AND id=?").bind(col, id)
  ]);
  return at;
}
/* owner 30 Nov: every cashier's price edits are approved by default and change in the POS at once (Smart Life is no longer used) */
/* owner 29 Dec («انت ابيك تكتشف»): an invoice brings the supplier's whole carton (84 bags at 111.5) while the barcode rung is one box of 14, so the box took the carton's cost and price (122.75 instead of 20.5) and the cashiers corrected it at every sale. The cost is brought down to the box and the box keeps its own price */
async function slqBoxes(env, items, c) {
  let P = []; try { const x = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(); P = x ? JSON.parse(x.data).pairs || [] : []; } catch (e) { }
  return items.map(it => {
    if (!it || !it.code || it.add) return it; const p = P.find(x => String(x.cc) === String(it.code)), w = c.by.get(String(it.code)), k1 = +it.newCost || 0; if (!w || !(k1 > 0) || (!it.carton && !p)) return it;
    const pc = p && c.by.get(String(p.pc)), u = p ? +p.sn || 0 : 0, k0 = +w[3] || 0, ki = pc ? +pc[3] || 0 : 0; let f = 0;
    if (u > 1 && +it.ppu >= 1.8 * u && (ki > 0 ? k1 > 1.8 * u * ki : k0 > 0 && k1 > 1.8 * k0)) f = +it.ppu / u; else if (u > 1 && ki > 0 && k1 > 1.8 * u * ki) f = +p.n / u; else if (k0 > 0) { const m = Math.round(k1 / k0); if (m >= 2 && Math.abs(k1 / k0 / m - 1) <= 0.06 && !(ki > 0 && p && Math.abs(k1 / (ki * +p.n) - 1) <= 0.15)) f = m; }
    if (!(f >= 1.8)) return it; const y = Object.assign({}, it, { newCost: Math.round(k1 / f * 10000) / 10000, boxOf: Math.round(f * 100) / 100 }), pr = +w[2] || 0; if (pr > 0) { y.newPrice = pr; if (y.offer && !y.offer.rm) delete y.offer; } return y;
  });
}
/* owner 1 Jan («ايه ابنه»): automatic pricing. When an invoice changes the purchase cost, the sale price follows by itself at the item's own ratio, to the nearest quarter.
   The price stays as it is while it still gives the allowed profit (20–30% a piece, 10–20% wholesale) or is within 4% of the item's ratio. null = a cashier decides: a cost that moved more than 30% (usually piece/carton), an item that normally earns less than the limit, a ratio above 2, or a cheap item where a quarter is too big a step.
   The same function is given to the page (slMgOk), so both always answer alike */
function apPrice(pr, c0, c1, wh, mem) {
  if (!(pr > 0 && c0 > 0 && c1 > 0)) return null;
  const j = c1 / c0; if (j > 1.3 + 1e-9 || j < 0.7 - 1e-9) return null;
  const lo = wh ? 1.10 : 1.20, hi = wh ? 1.20 : 1.30, m = pr / c1;
  const r0 = mem > 1 ? mem : pr / c0; if (r0 < lo - 0.03 - 1e-9 && m < lo - 1e-9) return null; const r = Math.max(lo, r0);
  if (r > 2) return null;
  if (m >= lo - 1e-9 && (m <= hi + 1e-9 || Math.abs(m / r - 1) <= 0.04)) return { p: pr, r };
  let p = Math.round(c1 * r * 4) / 4; if (p < c1 * lo - 1e-9) p = Math.ceil((c1 * lo - 1e-9) * 4) / 4;
  if (c1 >= c0 && p <= pr) p = pr;
  if (c1 < c0 && p > pr) return null;
  if (p / c1 > Math.max(r, hi) + 0.25) return null;
  return { p, r };
}
/* prchg/main: m[code] = a price waiting for the shelf label: st up (raise) · hold (waits for the old pieces to finish) · down (lower) · lab (already applied, only the label is left); r[code] = [ratio, new price, old price]; l = the last 150 done */
async function prRead(env) { const x = await env.DB.prepare("SELECT data FROM docs WHERE col='prchg' AND id='main'").first(); let o = {}; try { o = x ? JSON.parse(x.data) || {} : {}; } catch (e) { } o.m = o.m || {}; o.r = o.r || {}; o.l = o.l || []; return o; }
const prSave = async (env, o) => { o.at = Date.now(); o.l = o.l.slice(-150); await writeDoc(env, "prchg", "main", o); };
/* sale prices written the way every other screen writes them (posnm.p) */
async function prSet(env, L) {
  const c = await posCat(env), nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = {}; try { if (nr) no = JSON.parse(nr.data); } catch (e) { } no.m = no.m || {}; no.p = no.p || {}; no.n = no.n || {}; no.pb = no.pb || {}; let ch = 0;
  for (const [code, pr] of L) { const w = c.by.get(String(code)); if (!w || !(pr > 0 && pr <= 5000) || pr === +w[2]) continue; if (no.p[code] === undefined || +w[2] !== +no.p[code]) { if (no.n[code]) delete no.pb[code]; else no.pb[code] = +w[2]; } no.p[code] = pr; if (no.n[code]) no.n[code][2] = no.n[code][6] = pr; ch++; }
  if (ch) { no.at = Date.now(); await writeDoc(env, "posnm", "main", no); POSCAT = null; } return ch;
}
/* the item a barcode belongs to, in pieces: a wholesale barcode → its piece item */
async function lyKey(env, code) { const AL = await alMap(env), mn = k => AL[k] ? AL[k].k : k, k = nqNorm(code); try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(); for (const p of (cr ? JSON.parse(cr.data).pairs || [] : [])) if (nqNorm(p.cc) === k && nqNorm(p.pc) !== k && +p.n > 0) return { k: mn(nqNorm(p.pc)), box: carSn(p) }; } catch (e) { } return { k: mn(k), box: 0 }; }
/* pieces left of what was bought before this invoice; null when the shelf was never counted */
async function lyOld(env, k, inv, line) {
  const L = await jdLeft(env, k); if (!L) return null; let nw = 0;
  if (inv && +line > 0) { const E = (((await arrRead(env)).m || {})[inv + "|" + (line - 1)] || []).filter(e => e.k === k);
    if (E.length) nw = E.reduce((a, e) => a + (+e.q || 0), 0);
    else { const r = await env.DB.prepare("SELECT json_extract(data,'$.rcLines') rc FROM docs WHERE col='ledger' AND id=?").bind(String(inv)).first(); try { const z = (JSON.parse((r && r.rc) || "[]") || []).find(y => y.i === line - 1); if (z) nw = +z.q || 0; } catch (e) { } } }
  return jdR(L.left - nw);
}
/* owner 1 Jan («عقب بغينا نحاسب… ما تعرف ربحك صح»): first in, first out. meta ly_<item> = the pieces left at each older cost, oldest first. Every sale takes its cost from them, then from the last invoice */
const LYQ = "SELECT k, v FROM meta WHERE k>='ly_' AND k<'ly`'";
const lyEat = (L, n) => { let c = 0, t = n; const R = []; for (const [co, q] of L) { const u = Math.min(q, Math.max(0, t)); c += u * co; t = jdR(t - u); if (q - u > 0.0005) R.push([co, jdR(q - u)]); } return { c, rest: Math.max(0, t), L: R }; };
const lySum = L => L.reduce((a, x) => a + x[1], 0);
async function lyAdd(env, k, c0, old) {
  const key = "ly_" + k, r = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(key).first(); let L = []; try { L = r ? JSON.parse(r.v).L || [] : []; } catch (e) { }
  /* what the shelf lost without a sale was the oldest */
  const over = lySum(L) - Math.max(0, old); if (over > 0) L = lyEat(L, over).L; const more = jdR(old - lySum(L)); if (more > 0) L.push([c0, more]);
  if (L.length) await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(key, JSON.stringify({ L, at: Date.now() })).run(); else if (r) await env.DB.prepare("DELETE FROM meta WHERE k=?").bind(key).run();
  return lySum(L);
}
/* before the invoice is written: the cost of each line; nothing is taken yet */
async function lyPlan(env, c, lines) {
  const rs = (await env.DB.prepare(LYQ).all()).results || []; if (!rs.length) return null; const H = new Map(); for (const r of rs) { try { H.set(r.k.slice(3), JSON.parse(r.v).L || []); } catch (e) { } }
  const AL = await alMap(env), mn = k => AL[k] ? AL[k].k : k, fix = await carFix(env), cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(), box = new Map(); for (const p of (cr ? JSON.parse(cr.data).pairs || [] : [])) if (+p.n > 0) box.set(nqNorm(p.cc), [mn(nqNorm(p.pc)), carSn(p)]);
  const use = {}; let now = null;
  for (const l of lines) { if (!(l[3] > 0)) continue; const f = fix(l[0], l[2]), b = box.get(f), k = b ? b[0] : mn(f), n = b ? b[1] : 1, L = H.get(k); if (!L || !L.length) continue; const u = jdR(l[3] * n), z = lyEat(L, u); H.set(k, z.L); use[k] = jdR((use[k] || 0) + u); let c1 = 0;
    if (z.rest > 0) { if (n > 1) { if (!now) { now = new Map(); for (const [a, w] of c.by) now.set(nqNorm(a), +w[3] || 0); } c1 = now.get(k) || l[5] / n; } else c1 = l[5]; }
    l[5] = Math.round((z.c + z.rest * c1) / l[3] * 10000) / 10000; }
  return Object.keys(use).length ? use : null;
}
async function lyTake(env, use) {
  for (const k in use) for (let i = 0; i < 4; i++) { const r = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind("ly_" + k).first(); if (!r) break; const o = JSON.parse(r.v), L = lyEat(o.L || [], use[k]).L;
    const w = L.length ? await env.DB.prepare("UPDATE meta SET v=? WHERE k=? AND v=?").bind(JSON.stringify({ L, at: o.at }), "ly_" + k, r.v).run() : await env.DB.prepare("DELETE FROM meta WHERE k=? AND v=?").bind("ly_" + k, r.v).run();
    if (w && w.meta && w.meta.changes) { if (!L.length) await prFree(env, [k]); break; } }
}
/* the old pieces are finished: the lower price now waits for its label */
async function prFree(env, K) { const o = await prRead(env); let ch = 0; for (const c in o.m) { const x = o.m[c]; if (x.st === "hold" && K.includes(x.k)) { x.st = "down"; x.dt = Date.now(); ch++; } } if (ch) await prSave(env, o); }
/* every five minutes: the layers never hold more than the shelf; a price somebody set by hand since is not asked about again */
async function lyTick(env) {
  const has = new Set(); for (const r of (await env.DB.prepare(LYQ).all()).results || []) { const k = r.k.slice(3); let o; try { o = JSON.parse(r.v); } catch (e) { o = {}; } let L = o.L || []; const J = await jdLeft(env, k), old = o.at < Date.now() - 200 * 864e5; if (old) L = []; else if (J) { const ov = lySum(L) - Math.max(0, J.left); if (ov > 0.0005) L = lyEat(L, ov).L; }
    if (!L.length) await env.DB.prepare("DELETE FROM meta WHERE k=? AND v=?").bind(r.k, r.v).run(); else { has.add(k); if (L !== o.L) await env.DB.prepare("UPDATE meta SET v=? WHERE k=? AND v=?").bind(JSON.stringify({ L, at: o.at }), r.k, r.v).run(); } }
  const o = await prRead(env), c = await posCat(env); let ch = 0;
  for (const k in o.m) { const x = o.m[k], w = c.by.get(k), cur = w ? +w[2] || 0 : 0; if (!w || Math.abs(cur - (x.st === "lab" ? x.new : x.old)) > 0.004) { delete o.m[k]; ch++; continue; } if (x.st === "hold" && !has.has(x.k)) { x.st = "down"; x.dt = Date.now(); ch++; } }
  if (ch) await prSave(env, o);
}
/* one approved invoice line whose cost changed. Returns the price to apply now */
async function prLine(env, PR, d, it, w, CP) {
  const code = String(it.code), cur = +w[2] || 0, bc = +w[3] || 0, co = Math.round(+it.newCost * 10000) / 10000, auto = d.auto === "mg", was = PR.m[code]; let pr = +it.newPrice;
  if (it.fresh || it.offer || !(cur > 0 && bc > 0 && co > 0)) return pr; const moved = Math.abs(co - bc) > 0.0049, j = co / bc;
  if (auto && it.ap && moved) { const wh = !!it.carton || CP.some(x => String(x.cc) === code && +x.n > 1), R = PR.r[code], mem = R && (Math.abs(R[1] - cur) < 0.005 || Math.abs(R[2] - cur) < 0.005) ? R[0] : 0, z = apPrice(cur, bc, co, wh, mem) || apPrice(cur, bc, co, wh, 0); pr = z ? z.p : cur; if (z) PR.r[code] = [Math.round(z.r * 1e4) / 1e4, pr, cur]; PR.ch = 1; }
  if (!moved && Math.abs(pr - cur) < 0.005) return pr;
  const key = await lyKey(env, code); let left = null;
  if (moved && j >= 0.499 && j <= 2.001 && d.invId) { const old = await lyOld(env, key.k, d.invId, +it.line); if (old != null) { left = Math.max(0, old); if (!key.box) left = await lyAdd(env, key.k, bc, left); } }
  const put = (st, x) => { PR.m[code] = Object.assign({ code, k: key.k, name: String(it.newName || it.name || w[1] || "").slice(0, 80), old: cur, new: pr, c0: bc, c1: co, sup: String(d.sup || "").slice(0, 60), inv: String(d.invId || ""), by: auto ? "" : String(d.cashier || ""), at: Date.now(), dt: st === "hold" ? 0 : Date.now(), st }, x || {}); PR.ch = 1; };
  if (Math.abs(pr - cur) < 0.005) { if (was) { delete PR.m[code]; PR.ch = 1; } return pr; }
  if (pr > cur) { if (!auto) { put("lab"); return pr; } put("up"); return cur; }
  if (!auto && !(co < bc)) { put("lab"); return pr; }
  if (left > 0) { let days = 0; try { const s = await jdSold(env, String((w && w[0]) || code), Date.now() - 30 * 864e5) / 30; days = s > 0 ? Math.round((key.box ? left / key.box : left) / s) : 999; } catch (e) { } put("hold", { left, days }); return cur; }
  if (!auto) { put("lab"); return pr; } put("down"); return cur;
}
/* owner 2 Jan («خله مجموع… تعرض له كم سعر الشراء وسعر البيع، يحط موافق ويمشي»): «سند استبدال» — a rep takes a group of expired items and gives goods for them with no invoice. One numbered voucher holds both sides valued at the last purchase cost; what he took beyond what he gave stays on him until the owner marks it settled. Received goods enter the count, items taken from the shelf leave it. */
async function swapList(env, me) {
  const rs = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='swap' ORDER BY at DESC LIMIT ?").bind(me.owner ? 80 : 20).all()).results || [], L = [];
  for (const r of rs) { try { const d = JSON.parse(r.data); d.id = r.id; L.push(d); } catch (e) { } }
  const op = (await env.DB.prepare("SELECT json_extract(data,'$.sid') sid, json_extract(data,'$.sup') sup, ROUND(SUM(json_extract(data,'$.diff')),2) d, GROUP_CONCAT(json_extract(data,'$.no')) nos FROM docs WHERE col='swap' AND COALESCE(json_extract(data,'$.st'),0)=0 GROUP BY sid").all()).results || [];
  return { L, B: op.filter(x => Math.abs(+x.d || 0) >= 0.01).map(x => ({ sid: x.sid, sup: x.sup, d: +x.d, nos: String(x.nos || "") })) };
}
async function swapApi(env, req, me, p, q) {
  if (p === "/api/swap/item") {
    const code = String(q.get("code") || "").replace(/\D/g, "").slice(0, 20), cat = await posCat(env), w = cat.by.get(code) || cat.by.get(code.replace(/^0+/, ""));
    if (!w) return json({ ok: false, err: "nocode" });
    return json({ ok: true, code: String(w[0]), name: String(w[1] || ""), c: +w[3] > 0 ? posR2(+w[3]) : 0, p: +w[2] > 0 ? posR2(+w[2]) : 0 });
  }
  if (req.method !== "POST") return json(Object.assign({ ok: true }, await swapList(env, me)));
  if (me.viewAs) return json({ ok: false, err: "view" }, 403);
  const o = await req.json().catch(() => ({})), now = Date.now();
  if (o.act === "settle") {
    if (!me.owner) return json({ ok: false, err: "auth" }, 403);
    const id = String(o.id || "").slice(0, 60), r = await env.DB.prepare("SELECT data FROM docs WHERE col='swap' AND id=?").bind(id).first(); if (!r) return json({ ok: false, err: "none" }, 404);
    const d = JSON.parse(r.data); d.st = o.undo ? 0 : 1; d.stAt = now; await writeDoc(env, "swap", id, d);
    return json(Object.assign({ ok: true }, await swapList(env, me)));
  }
  let who = "المالك"; if (!me.owner) { const x = await expWho(env, o); if (!x.ok) return json({ ok: false, err: x.err }, 403); who = x.emp; }
  const cid = String(o.cid || ""); if (!/^[A-Za-z0-9]{8,30}$/.test(cid)) return json({ ok: false, err: "cid" }, 400);
  const id = "sw" + cid, was = await env.DB.prepare("SELECT data FROM docs WHERE col='swap' AND id=?").bind(id).first();
  if (was) return json(Object.assign({ ok: true, doc: Object.assign(JSON.parse(was.data), { id }), news: [] }, await swapList(env, me)));
  const sid = String(o.sid || "").slice(0, 60); if (!sid) return json({ ok: false, err: "sup" }, 400);
  let sup = ""; try { const sr = await env.DB.prepare("SELECT json_extract(data,'$.name') n FROM docs WHERE col='suppliers' AND id=?").bind(sid).first(); sup = String((sr && sr.n) || ""); } catch (e) { } if (!sup) return json({ ok: false, err: "sup" }, 400);
  const cat = await posCat(env), cw = c => cat.by.get(String(c || "")) || cat.by.get(String(c || "").replace(/^0+/, "")), cost = w => w && +w[3] > 0 ? +w[3] : 0, price = w => w && +w[2] > 0 ? +w[2] : 0, q3 = v => Math.round((+v) * 1000) / 1000;
  const take = [], give = [], docs = [];
  for (const tid of (Array.isArray(o.take) ? o.take : []).slice(0, 60)) {
    const xid = String(tid).slice(0, 90), row = await env.DB.prepare("SELECT data FROM docs WHERE col='expiry' AND id=?").bind(xid).first(); if (!row) return json({ ok: false, err: "none" }, 404);
    const d = JSON.parse(row.data); if (!d.removed || d.taken || d.deleted || d.jardOut === undefined) return json({ ok: false, err: "state", name: d.name || "" }, 409);
    const w = cw(d.code), qty = q3(+d.outQty || +d.qty || 0); if (!(qty > 0)) continue;
    take.push({ x: xid, code: String(d.code || ""), name: String(d.name || (w && w[1]) || "").slice(0, 90), qty, c: posR2(cost(w)), p: posR2(price(w)) }); docs.push([xid, d]);
  }
  for (const l of (Array.isArray(o.tx) ? o.tx : []).slice(0, 40)) {
    const w = cw(l && l.code), qty = q3(l && l.qty); if (!w) return json({ ok: false, err: "nocode", code: String(l && l.code || "") }, 404); if (!(qty > 0) || qty > 100000) return json({ ok: false, err: "line" }, 400);
    take.push({ sh: 1, code: String(w[0]), name: String(w[1] || "").slice(0, 90), qty, c: posR2(cost(w)), p: posR2(price(w)) });
  }
  for (const l of (Array.isArray(o.give) ? o.give : []).slice(0, 40)) {
    const w = cw(l && l.code), qty = q3(l && l.qty), fresh = !!(l && l.fresh), exp = String(l && l.exp || ""); if (!w) return json({ ok: false, err: "nocode", code: String(l && l.code || "") }, 404); if (!(qty > 0) || qty > 100000) return json({ ok: false, err: "line" }, 400);
    if (!fresh && !(/^\d{4}-\d{2}-\d{2}$/.test(exp) && +exp.slice(0, 4) >= 2020 && +exp.slice(0, 4) <= 2045)) return json({ ok: false, err: "date", name: String(w[1] || "") }, 400);
    give.push({ code: String(w[0]), name: String(w[1] || "").slice(0, 90), qty, c: posR2(cost(w)), p: posR2(price(w)), fresh: fresh ? 1 : 0, exp: fresh ? "" : exp });
  }
  if (!take.length) return json({ ok: false, err: "empty" }, 400);
  const sum = L => posR2(L.reduce((a, l) => a + l.c * l.qty, 0)), tv = sum(take), gv = sum(give);
  const nr = await env.DB.prepare("INSERT INTO meta (k,v) VALUES ('swap_no','1') ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+1 RETURNING v").first(), no = +nr.v;
  const doc = { no, sid, sup, who, by: me.email || "", at: now, day: posDay(now), t: posTime(now), take, give, tv, gv, diff: posR2(tv - gv), st: 0, nc: take.concat(give).filter(l => !(l.c > 0)).length };
  await writeDoc(env, "swap", id, doc);
  const news = [], miss = [];
  for (const [xid, d] of docs) { const b = Object.assign({}, d, { taken: true, takenAt: now, takenBy: who, takenMode: "goods", swapNo: no, swapId: id }); await writeDoc(env, "expiry", xid, b); news.push({ id: xid, doc: b }); }
  for (const l of take) if (l.sh) { let a = { ok: false }; try { a = await xpAdj(env, l.code, -l.qty, who, "swap:" + id); } catch (e) { } if (!a.ok) miss.push(l.code); }
  for (let i = 0; i < give.length; i++) {
    const l = give[i]; let a = { ok: false }; try { a = await xpAdj(env, l.code, l.qty, who, "swap:" + id); } catch (e) { } if (!a.ok) miss.push(l.code);
    if (!l.fresh) { const nid = id + "-" + i, nd = { name: l.name, exp: l.exp, qty: l.qty, place: "", warn: 7, photo: null, cashier: who, code: l.code, src: "swap", swapOf: id, by: me.uid || null, at: now }; await writeDoc(env, "expiry", nid, nd); news.push({ id: nid, doc: nd }); }
  }
  if (miss.length) { doc.miss = miss; await writeDoc(env, "swap", id, doc); }
  return json(Object.assign({ ok: true, doc: Object.assign({ id }, doc), news }, await swapList(env, me)));
}
async function prApi(env, req, me) {
  const now = Date.now(), o = await prRead(env);
  if (req.method === "POST") {
    if (me.viewAs) return json({ ok: false, err: "view" }, 403); const b = await req.json().catch(() => ({})), act = String(b.act || ""), C = (Array.isArray(b.codes) ? b.codes : []).slice(0, 400).map(String).filter(k => o.m[k]), by = me.owner ? "المالك" : String(b.emp || me.name || "").slice(0, 40); if (!["done", "now", "mid", "keep"].includes(act) || (act !== "done" && !me.owner)) return json({ ok: false }, 400);
    const cat = await posCat(env), P = []; let n = 0;
    for (const k of C) { const x = o.m[k], w = cat.by.get(k), cur = w ? +w[2] || 0 : 0;
      if (act === "keep") { delete o.m[k]; delete o.r[k]; n++; o.l.push({ c: k, n: x.name, a: x.old, b: x.old, t: now, by, k: 1 }); continue; }
      if (act === "now") { if (x.st === "hold") { x.st = "down"; x.dt = now; n++; } continue; }
      if (act === "mid") { const m = Math.ceil((x.c0 - 1e-9) * 4) / 4; if (x.st === "hold" && m < x.old && m > x.new) { x.next = x.new; x.new = m; x.st = "down"; x.dt = now; n++; } continue; }
      if (x.st === "hold") continue; if (x.st !== "lab" && Math.abs(cur - x.old) > 0.004) { delete o.m[k]; n++; continue; } if (x.st !== "lab") P.push([k, x.new]); n++; o.l.push({ c: k, n: x.name, a: x.old, b: x.new, t: now, by });
      if (x.next) { x.old = x.new; x.new = x.next; delete x.next; x.st = "hold"; x.dt = 0; x.days = 0; } else delete o.m[k]; }
    if (P.length) { await prSet(env, P); for (const [k, v] of P) { try { await env.DB.prepare("UPDATE docs SET data=json_set(data,?,?) WHERE col='costhist' AND id='main' AND json_extract(data,?) IS NOT NULL").bind('$.items."' + k + '"[1]', v, '$.items."' + k + '"').run(); } catch (e) { } } } if (n) await prSave(env, o);
  }
  const H = {}; for (const r of (await env.DB.prepare(LYQ).all()).results || []) { try { H[r.k.slice(3)] = lySum(JSON.parse(r.v).L || []); } catch (e) { } }
  const L = Object.values(o.m).filter(x => me.owner || x.st !== "hold").sort((a, b) => (a.st === "hold") - (b.st === "hold") || (a.dt || a.at) - (b.dt || b.at)).map(x => { const y = { code: x.code, name: x.name, old: x.old, new: x.new, st: x.st, dt: x.dt, at: x.at }; if (me.owner) Object.assign(y, { c0: x.c0, c1: x.c1, sup: x.sup, by: x.by, left: x.st === "hold" ? H[x.k] || 0 : undefined, days: x.days || 0, mid: x.st === "hold" && !x.next ? Math.ceil((x.c0 - 1e-9) * 4) / 4 : 0 }); return y; });
  return json({ ok: true, now, L, done: me.owner ? o.l.slice(-20).reverse() : undefined });
}
async function slqAutoOk(env, id, d) {
  if (!d || d.status !== "await") return;
  let items = (Array.isArray(d.items) ? d.items : []).filter(it => it && it.code);
  if (!items.length) return;
  const c = await posCat(env), now = Date.now(); try { items = await slqBoxes(env, items, c); if (items.some(it => it.boxOf)) d = { ...d, items: (d.items || []).map(it => items.find(y => y.boxOf && y.code === it.code && y.line === it.line) || it) }; } catch (e) { }
  const nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = { m: {} }; try { if (nr) no = JSON.parse(nr.data); } catch (e) { } no.m = no.m || {}; no.p = no.p || {}; no.n = no.n || {}; no.pb = no.pb || {}; no.c = no.c || {}; no.cb = no.cb || {};
  let ch = 0; const ofL = []; let PR = null, CPr = []; if (d.invId && d.kind !== "add" && d.kind !== "direct") { try { PR = await prRead(env); const x = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(); CPr = x ? JSON.parse(x.data).pairs || [] : []; } catch (e) { PR = null; } }
  for (const it of items) {
    if (it.offer && !it.add) ofL.push([String(it.code), it.offer.rm ? null : it.offer.price]);
    if (it.add || it.photoOnly || it.offerOnly) continue;
    const code = String(it.code), w = c.by.get(code); let pr = +it.newPrice; if (!w || !(pr > 0 && pr <= 5000)) continue;
    if (PR && it.newCost != null && it.newCost !== "") { try { pr = await prLine(env, PR, d, it, w, CPr); const x = PR.m[code]; if (x && x.at >= now) { it.prSt = x.st; it.prNew = x.new; } } catch (e) { pr = d.auto === "mg" ? +w[2] : +it.newPrice; } }
    if (pr !== +w[2]) { if (no.p[code] === undefined || +w[2] !== +no.p[code]) { if (no.n[code]) delete no.pb[code]; else no.pb[code] = +w[2]; } no.p[code] = pr; if (no.n[code]) no.n[code][2] = no.n[code][6] = pr; ch++; }
    const nm = String(it.newName || "").replace(/\s+/g, " ").trim(); if (nqHand(it) && nm.length >= 2 && nm !== String(w[1] || "")) { no.m[code] = nm; if (no.n[code]) no.n[code][1] = nm; ch++; }
    /* owner 9 Dec: the approved purchase cost is kept with the price (see posCat) */
    if (it.newCost != null && it.newCost !== "") { const co = Math.round(+it.newCost * 10000) / 10000, bc = +w[3] || 0; if (co >= 0 && co <= 100000 && Math.abs(co - bc) > 0.0049) { if (no.c[code] === undefined || Math.abs(bc - (+no.c[code] || 0)) > 0.0049) { if (no.n[code]) delete no.cb[code]; else no.cb[code] = bc; } no.c[code] = co; if (no.n[code]) no.n[code][3] = co; ch++; } }
  }
  if (ch) { no.at = now; await writeDoc(env, "posnm", "main", no); POSCAT = null; }
  try { await posOfSet(env, ofL); } catch (e) { }
  if (PR && PR.ch) { try { delete PR.ch; await prSave(env, PR); } catch (e) { } }
  /* owner 30 Dec: what a cashier sent with the sale price left as it was and the profit still enough (owner 30 Dec, last word: 20% to 30% a piece, 10% to 20% wholesale; above or below that it is for the cashier) is not put before the owner as «خلّصها الكاشير»: it is listed with what passed by itself */
  let mg = d.auto !== "mg" && d.kind !== "add" && d.kind !== "direct" && !/تعديل مباشر|رقم باركود جديد/.test(String(d.sup || "")); const mgL = [];
  if (mg) { let CP = []; try { const x = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(); CP = x ? JSON.parse(x.data).pairs || [] : []; } catch (e) { }
    for (const [ix, it] of items.entries()) { if (it.add || it.offer || it.offerOnly) { mg = false; break; } if (it.photoOnly) continue; const code = String(it.code), w = c.by.get(code), pr = +it.newPrice, co = +it.newCost, bc = w ? +w[3] || 0 : 0, nm = String(it.newName || "").replace(/\s+/g, " ").trim(), wh = !!it.carton || CP.some(x => String(x.cc) === code && +x.n > 1);
      if (!w || !(pr > 0) || !(co > 0) || Math.abs(pr - (+w[2] || 0)) >= 0.005 || (nqHand(it) && nm.length >= 2 && nm !== String(w[1] || "")) || !(pr / co - 1 >= (wh ? 0.10 : 0.20) - 1e-9) || pr / co - 1 > (wh ? 0.20 : 0.30) + 1e-9 || (bc > 0 ? co < bc * 0.7 : pr / co - 1 > 1)) { mg = false; break; }
      mgL.push([code, String(it.newName || it.name || w[1] || "").slice(0, 60), String(it.invName || "").slice(0, 60), co, bc, pr, it.photo || it.photoPrev || "", ix, it.carton ? (+it.ppu || 1) : 0]); }
    if (mg && mgL.length) { d = { ...d, auto: "mg", by0: d.cashier || "" }; await writeDoc(env, "slsw", "mg_" + id, { n: 0, at: now, al: mgL, sup: String(d.sup || ""), by: String(d.cashier || "") }); } }
  await writeDoc(env, "slqok", id, { items, at: now });
  await writeDoc(env, "slq", id, { ...d, status: "done", doneAt: now, approvedAt: now, approvedBy: "تلقائي", result: "✅ اعتُمد تلقائياً وطُبّق في نقاط البيع", res: items.map(it => ({ code: it.code, shop: "ok", del: "ok" })) });
  try { await slInvAutoClose(env, d.invId); } catch (e) { }
}
/* owner 3 Dec: an invoice whose every line was an item added as NEW (all applied) has nothing left to review — it closes by itself instead of staying «ناقصة — كمّلها» in the list and sending the cashier round the wizard again */
async function slInvAutoClose(env, invId) {
  if (!invId) return;
  const lr = await env.DB.prepare("SELECT data FROM docs WHERE col='ledger' AND id=?").bind(String(invId)).first(); if (!lr) return;
  let L = {}; try { L = JSON.parse(lr.data) || {}; } catch (e) { return; }
  const n = L.ai && Array.isArray(L.ai.items) ? L.ai.items.length : 0; if (!n || L.deleted) return;
  const rs = (await env.DB.prepare("SELECT data FROM docs WHERE col='slq' AND data LIKE ?").bind('%"invId":"' + String(invId) + '"%').all()).results || [];
  const cov = new Set(); let rev = false;
  for (const r of rs) { let q; try { q = JSON.parse(r.data); } catch (e) { continue; } if (!q || q.invId !== invId) continue; if (q.reviewed) rev = true; if (q.kind !== "add" || q.status !== "done") continue; for (const it of (q.items || [])) if (it && it.add && +it.line > 0) cov.add(+it.line); }
  if (rev) return; for (let i = 1; i <= n; i++) if (!cov.has(i)) return;
  const now = Date.now(), id = "ac" + now.toString(36) + Math.random().toString(36).slice(2, 7);
  await writeDoc(env, "slq", id, { invId, sup: "", cashier: "تلقائي", status: "done", reviewed: true, auto: "adds", note: "كل أسطر الفاتورة أصناف جديدة انضافت", items: [], n, skip: [], at: now, doneAt: now, notified: true });
  await env.DB.batch([env.DB.prepare("DELETE FROM docs WHERE col='sldraft' AND id=?").bind(String(invId)), env.DB.prepare("INSERT OR REPLACE INTO dels (col,id,at) VALUES ('sldraft',?,?)").bind(String(invId), now)]);
}
async function dbOp(env, u, o) {
  const op = o.op;
  if (op === "query") {
    const col = String(o.col || ""); if (!col || !canRead(u, col)) return { docs: [] };
    const r = await env.DB.prepare("SELECT id,data FROM docs WHERE col=?").bind(col).all();
    let L = (r.results || []).map(x => ({ id: x.id, data: JSON.parse(x.data) }));
    if (!u.owner && REWK.includes(col)) { const sf = await rewSelf(env, u); L = L.map(x => ({ id: x.id, data: rewRedact(col, x.id, x.data, sf) })).filter(x => x.data); }
    /* owner 24 Nov: the sales chart reads the whole slsales collection — the POS sales join here too, not only on single-month reads */
    if (col === "slsales") for (const d of L) { if (/^\d{4}-\d{2}$/.test(d.id) && d.id >= "2026-11") { try { d.data = await posSalesMerge(env, d.id, d.data) || d.data; } catch (e) { } } }
    for (const w of (o.where || [])) L = L.filter(d => test(getf(d.data, w[0]), w[1], w[2]));
    if (o.orderBy) {
      const [f, dir] = o.orderBy;
      const has = L.filter(d => getf(d.data, f) !== undefined), no = L.filter(d => getf(d.data, f) === undefined);
      has.sort((a, b) => cmp(getf(a.data, f), getf(b.data, f)) || (a.id < b.id ? -1 : 1)); if (dir === "desc") has.reverse();
      no.sort((a, b) => (a.id < b.id ? -1 : 1)); L = has.concat(no);
    } else L.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (o.limit) L = L.slice(0, Math.max(1, Math.min(1000, +o.limit)));
    return { docs: L };
  }
  const d = splitDoc(o.path); if (!d) throw new Error("invalid_argument");
  if (op === "get" && !u.owner && REWK.includes(d.col)) { const r = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first(); if (!r) return { exists: false }; const x = rewRedact(d.col, d.id, JSON.parse(r.data), await rewSelf(env, u)); return x ? { exists: true, data: x } : { exists: false }; }
  /* 2 Dec: the shelf stock = last count − what is sold after it. Smart Life's day files (slday/shop-<day>, del-<day>) stopped on 23 Nov, so the POS invoices (with their lines) are served in the same shape from 24 Nov: every sale takes its items out at once, a return puts them back */
  if (op === "get" && d.col === "slday" && /^(shop|del)-\d{4}-\d{2}-\d{2}$/.test(d.id) && d.id.slice(-10) >= "2026-11-24" && canRead(u, d.col)) {
    const day = d.id.slice(-10), br = d.id.startsWith("del") ? "del" : "shop";
    /* 4 Dec: a day older than 4 days no longer changes (late invoices go in up to 3 days back), so its sales list is built once and kept (col «slpc», at=0 so it never shows in the changes feed, refreshed after 12 h and dropped when a POS invoice of that day is deleted). The stock screen read every invoice of every day since the last count each time it opened. */
    const oldDay = day < posDay(Date.now() - 4 * 864e5);
    if (oldDay) { try { const c0 = await env.DB.prepare("SELECT data FROM docs WHERE col='slpc' AND id=?").bind(d.id).first(); if (c0) { const cx = JSON.parse(c0.data); if (cx && cx.ok === 1 && Date.now() - (+cx.ts || 0) < 12 * 36e5) return { exists: true, data: cx.x }; } } catch (e) { } }
    const r0 = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first(), x = r0 ? JSON.parse(r0.data) : { sales: [], at: 0 };
    const rs = (await env.DB.prepare("SELECT data FROM docs WHERE col=?").bind("posinv/" + day).all()).results || [];
    x.sales = Array.isArray(x.sales) ? x.sales : [];
    for (const row of rs) { let v; try { v = JSON.parse(row.data); } catch (e) { continue; } if ((v.br === "del" ? "del" : "shop") !== br || !Array.isArray(v.lines)) continue; const ret = v.kind === "ret", at = +v.at || 0;
      x.sales.push({ date: day + " " + (at ? new Date(at + 3 * 3600e3).toISOString().slice(11, 23) : String(v.t || "00:00:00").slice(0, 8)), total: ret ? -Math.abs(+v.total || 0) : (+v.total || 0), items: v.lines.map(l => [String(l[1] || ""), String(l[0] || ""), Math.abs(+l[3] || 0)]), pos: 1 }); x.at = Math.max(+x.at || 0, at); }
    if (oldDay) { try { await env.DB.prepare("INSERT INTO docs (col,id,data,v,at) VALUES ('slpc',?,?,1,0) ON CONFLICT(col,id) DO UPDATE SET data=excluded.data").bind(d.id, JSON.stringify({ ok: 1, ts: Date.now(), x })).run(); } catch (e) { } }
    return { exists: true, data: x };
  }
  if (op === "get") { if (!canRead(u, d.col)) return { exists: false }; const r = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first(); if (d.col === "slsales" && /^\d{4}-\d{2}$/.test(d.id) && d.id >= "2026-11") { const x = r ? JSON.parse(r.data) : null; const m = await posSalesMerge(env, d.id, x); return m ? { exists: true, data: m } : { exists: false }; } /* owner 24 Nov: the owner's customer balances (slcust/main) also count the POS «آجل» invoices of the sales branch (read-time merge) */ if (d.col === "slcust" && d.id === "main" && r) { const x = JSON.parse(r.data); try { const L = await posCustList(env), m = new Map(L.map(z => [z[0], z[1]])); x.shop = (x.shop || []).map(z => m.has(String(z[0]).trim()) ? [z[0], m.get(String(z[0]).trim())] : z); } catch (e) { } return { exists: true, data: x }; } if (d.col === "slday" && /^inv-\d{4}-\d{2}-\d{2}$/.test(d.id)) { const m = await posSlMerge(env, d.id.slice(4), r ? JSON.parse(r.data) : null); return m ? { exists: true, data: m } : { exists: false }; } return r ? { exists: true, data: JSON.parse(r.data) } : { exists: false }; }
  if (!canWrite(u, d.col)) throw new Error("invalid_argument");
  /* owner 20 Dec: «شحن رصيد» (prepaid deposit added to the drawer) is accepted only for a name in the prepaid list */
  if (op === "set" && isObj(o.data) && /^months\/\d{4}-\d{2}\/receipts$/.test(d.col) && o.data.type === "شحن رصيد") { const nm = String(o.data.name || "").replace(/\s+/g, " ").trim(); if (!(await ppNames(env)).includes(nm)) throw new Error("invalid_argument"); }
  /* owner 26 Nov: closings are balanced per POS shift only; the old time-window form can no longer create one (cashiers); updates/edits and the owner are untouched */
  if (op === "set" && !u.owner && /^months\/\d{4}-\d{2}\/closings$/.test(d.col) && isObj(o.data) && !(o.data.pos && o.data.pos.shift) && String(o.data.date || "") >= "2026-11-26") { const ex = await env.DB.prepare("SELECT 1 x FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first(); if (!ex) throw new Error("old_closing_blocked"); }
  /* owner 27 Nov: one closing per POS shift — a second one for the same shift is refused, and a saved closing always marks its shift as balanced */
  if (op === "set" && !u.owner && /^months\/\d{4}-\d{2}\/closings$/.test(d.col) && isObj(o.data) && o.data.pos && o.data.pos.shift) { const sx = await env.DB.prepare("SELECT 1 x FROM docs WHERE col='posshift' AND id=?").bind(String(o.data.pos.shift)).first(); if (!sx) throw new Error("old_closing_blocked"); const dup = await env.DB.prepare("SELECT id FROM docs WHERE  col >= 'months/' AND col < 'months0' AND col LIKE '%/closings' AND id<>? AND json_extract(data,'$.pos.shift')=? LIMIT 1").bind(d.id, String(o.data.pos.shift)).first(); if (dup) throw new Error("dup_closing"); }
  /* 3 Dec: a cashier only REPORTS a cash hand-over to the owner (a new waiting entry); receiving it is the owner's act — a cashier can no longer mark his own hand-over as received, change or delete it */
  if (!u.owner && d.col === "ocin") {
    if (op !== "set" || !isObj(o.data) || o.data.st !== "wait" || !(+o.data.amount > 0)) throw new Error("permission_denied");
    const ox = await env.DB.prepare("SELECT data FROM docs WHERE col='ocin' AND id=?").bind(d.id).first();
    if (ox) { let od = {}; try { od = JSON.parse(ox.data) || {}; } catch (e) { } if (od.expRef === o.data.expRef && +od.amount === +o.data.amount && od.cashier === o.data.cashier) return { at: +od.at || Date.now() }; throw new Error("permission_denied"); }
  }
  /* 3 Dec: the pay-receipt acknowledgement (with the employee's signature) is written only by the employee himself after his PIN */
  if (!u.owner && d.col === "rewack") {
    const sf = await rewSelf(env, u), mm = /^(\d{4}-\d{2})_(.+)$/.exec(rewDec(d.id));
    if (!sf || !mm || mm[2] !== sf) throw new Error("permission_denied");
    if (op === "set" && !(isObj(o.data) && o.data.emp === sf && o.data.ym === mm[1])) throw new Error("permission_denied");
  }
  /* owner 28 Dec («ترحيل نقد»): the two «نقد مضاف» lines of a transfer between drawers are written by the server only; a cashier never adds, edits or deletes them (closing may still link them); the owner deleting one deletes the other */
  if (/^months\/\d{4}-\d{2}\/receipts$/.test(d.col) && (op === "set" || op === "update" || op === "delete")) {
    const xr = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first(); let xd = null; try { xd = xr ? JSON.parse(xr.data) : null; } catch (e) { }
    if (!u.owner && ((isObj(o.data) && o.data.type === "ترحيل نقد" && !xd) || (xd && xd.xfer && (op === "delete" || (isObj(o.data) && ["amount", "cashier", "shift", "date", "type", "deleted", "xfer"].some(k => k in o.data ? o.data[k] !== xd[k] : op === "set" && xd[k] !== undefined)))))) throw new Error("permission_denied");
    if (u.owner && xd && xd.xfer && (op === "delete" || (isObj(o.data) && o.data.deleted))) {
      const sib = d.id.endsWith("-o") ? d.id.slice(0, -2) + "-i" : d.id.slice(0, -2) + "-o", sr = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(d.col, sib).first();
      if (sr) { if (op === "delete") { const at = Date.now(); await env.DB.batch([env.DB.prepare("DELETE FROM docs WHERE col=? AND id=?").bind(d.col, sib), env.DB.prepare("INSERT OR REPLACE INTO dels (col,id,at) VALUES (?,?,?)").bind(d.col, sib, at)]); } else await writeDoc(env, d.col, sib, Object.assign(JSON.parse(sr.data), { deleted: true, delAt: o.data.delAt || Date.now(), delBy: o.data.delBy || u.uid || null })); }
    }
  }
  /* 3 Dec: the link between an entry and the closing it was counted in is never changed or removed by a cashier */
  if (!u.owner && (op === "set" || op === "update") && isObj(o.data) && (d.col === "ledger" || /^months\/\d{4}-\d{2}\/(expenses|receipts)$/.test(d.col))) {
    const lr = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first();
    if (lr) { let lx = {}; try { lx = JSON.parse(lr.data) || {}; } catch (e) { } const oc = lx.closingId; if (oc != null && oc !== "" && (op === "update" ? ("closingId" in o.data && o.data.closingId !== oc) : o.data.closingId !== oc)) throw new Error("permission_denied"); }
  }
  /* 3 Dec: a saved closing is not overwritten by a cashier with different figures (same as the update guard below) */
  if (op === "set" && !u.owner && /^months\/\d{4}-\d{2}\/closings$/.test(d.col) && isObj(o.data)) {
    const ce = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first();
    if (ce) { let ex = {}; try { ex = JSON.parse(ce.data) || {}; } catch (e) { } for (const k of CL_KEYS) { if (ex[k] != null && (o.data[k] == null || Math.abs((+o.data[k] || 0) - (+ex[k] || 0)) > 0.005)) throw new Error("permission_denied"); } }
  }
  /* 28 Dec («ما تخلي أحد يضيف فاتورة وهو ما فتح الصندوق»): a cashier's new invoice or drawer entry needs his POS register open at the moment he made it, and it is booked on THAT register's drawer (عاصف توصيل is never booked on مبيعات) */
  if (op === "set" && !u.owner && isObj(o.data) && o.data.cashier && !o.data.ownerOnly && (d.col === "ledger" || (o.data.drawer === true && /^months\/\d{4}-\d{2}\/(expenses|receipts)$/.test(d.col)))) {
    if (!(await env.DB.prepare("SELECT 1 x FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first())) {
      const br = await regOf(env, o.data.cashier, +o.data.at || Date.now());
      if (!br.length) throw new Error("permission_denied");
      const want = o.data.shift === "توصيل" ? "del" : "shop"; if (o.data.shift && !br.includes(want)) o.data.shift = br[0] === "del" ? "توصيل" : "مبيعات";
    }
  }
  if (op === "set") { if (!isObj(o.data)) throw new Error("invalid_argument"); const at0 = await writeDoc(env, d.col, d.id, o.data); if (d.col === "slq" && (!u.owner || o.data.auto === "mg")) { try { await slqAutoOk(env, d.id, o.data); } catch (e) { } } if (d.col === "slq") { try { await carPair(env, o.data); } catch (e) { } } if (/^months\/\d{4}-\d{2}\/closings$/.test(d.col)) { try { await shRecHeal(env, o.data, d.id, u); } catch (e) { } } return { at: at0 }; }
  if (op === "update") {
    const r = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first();
    if (!r || !isObj(o.data)) throw new Error("invalid_argument");
    /* owner 29 Nov (he settles with the staff on these numbers): once a closing is saved, the figures the cashier himself reported — and what it deducted — are changed by the owner only */
    if (!u.owner && /^months\/\d{4}-\d{2}\/closings$/.test(d.col)) { let ex = {}; try { ex = JSON.parse(r.data) || {}; } catch (e) { } for (const k of CL_KEYS) { if (k in o.data && (o.data[k] == null ? ex[k] != null : Math.abs((+o.data[k] || 0) - (+ex[k] || 0)) > 0.005)) throw new Error("permission_denied"); } }
    /* a cashier screen that writes a shelf count straight into the stock (old copy of the app, invoice form): the difference is recorded all the same */
    if (!u.owner && d.col === "stock" && d.id === "main" && isObj(o.data.items)) for (const k of Object.keys(o.data.items).slice(0, 60)) { const x = o.data.items[k]; if (!isObj(x) || x.qty == null || !(x.src === "cnt" || x.src === "chk")) continue; try { const rc = await env.DB.prepare("SELECT 1 x FROM docs WHERE col='jdtry' AND id=?").bind(k).first(); if (x.src === "chk" && rc) { delete o.data.items[k]; continue; } await jdGate(env, { code: k, name: String(x.name || k), T: jdR((+x.qty || 0) - (x.src === "cnt" ? +x.inv || 0 : 0)), who: String(x.by || "").replace(/\s+(مبيعات|توصيل)$/, ""), direct: 1, unv: 1, src: x.src === "cnt" ? "استلام فاتورة" : "المخزون" }); } catch (e) { } }
    return { at: await writeDoc(env, d.col, d.id, merge(JSON.parse(r.data), o.data)) };
  }
  if (op === "delete") {
    /* 29 Nov (owner rule: after the balance is saved the cashier deletes nothing): an entry already counted in a closing is deleted by the owner only */
    if (!u.owner && (d.col === "ledger" || /^months\/\d{4}-\d{2}\/(expenses|receipts|closings)$/.test(d.col))) { const dr = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(d.col, d.id).first(); let dd = null; try { dd = dr ? JSON.parse(dr.data) : null; } catch (e) { } if (dd && (dd.closingId || /closings$/.test(d.col))) throw new Error("permission_denied"); }
    const at = Date.now();
    if (/^posinv\//.test(d.col)) { try { const dd = d.col.slice(7, 17); await env.DB.prepare("DELETE FROM docs WHERE col='slpc' AND id IN (?,?)").bind("shop-" + dd, "del-" + dd).run(); } catch (e) { } }
    await env.DB.batch([env.DB.prepare("DELETE FROM docs WHERE col=? AND id=?").bind(d.col, d.id), env.DB.prepare("INSERT OR REPLACE INTO dels (col,id,at) VALUES (?,?,?)").bind(d.col, d.id, at)]);
    if (d.col === "ledger") { try { await xpReopen(env, d.id); } catch (e) { } }
    return { at };
  }
  throw new Error("invalid_argument");
}

// ---------- photos ----------
async function putAsset(env, id, buf, mime) {
  const size = buf.byteLength, h = hex(await crypto.subtle.digest("SHA-256", buf));
  const mu = await env.DB.prepare("SELECT v FROM meta WHERE k='part_used'").first(); let used = mu ? JSON.parse(mu.v) : null;
  if (!used) { used = {}; for (const x of ((await env.DB.prepare("SELECT part, SUM(size) s FROM assets GROUP BY part").all()).results || [])) used[x.part] = x.s; }
  const prevA = await env.DB.prepare("SELECT part,size FROM assets WHERE id=?").bind(id).first(); if (prevA) used[prevA.part] = Math.max(0, (used[prevA.part] || 0) - (+prevA.size || 0));
  let pt = 1; while (pt < 3 && (used[pt] || 0) + size > PART_MAX) pt++;
  if (prevA && prevA.part !== pt) { try { await part(env, prevA.part).prepare("DELETE FROM blobs WHERE id=?").bind(id).run(); } catch (e) { } }
  const P = part(env, pt), st = [P.prepare("DELETE FROM blobs WHERE id=?").bind(id)]; let n = 0;
  for (let o = 0; o < size; o += CH) st.push(P.prepare("INSERT INTO blobs (id,seq,b) VALUES (?,?,?)").bind(id, n++, new Uint8Array(buf.slice(o, o + CH))));
  await P.batch(st);
  await env.DB.prepare("INSERT OR REPLACE INTO assets (id,name,mime,size,part,n,sha,at) VALUES (?,?,?,?,?,?,?,?)").bind(id, "", mime || "application/octet-stream", size, pt, n, h, Date.now()).run();
  used[pt] = (used[pt] || 0) + size; await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('part_used',?)").bind(JSON.stringify(used)).run();
  return { id, url: "/_blob/" + id, sizeBytes: size, contentType: mime || "application/octet-stream" };
}
async function getAsset(env, id) {
  const a = await env.DB.prepare("SELECT * FROM assets WHERE id=?").bind(id).first(); if (!a) return null;
  const r = await part(env, a.part).prepare("SELECT b FROM blobs WHERE id=? ORDER BY seq").bind(a.id).all();
  return new Response(new Blob((r.results || []).map(x => bytes(x.b))), { headers: { "Content-Type": a.mime || "application/octet-stream", "Cache-Control": "private, max-age=31536000, immutable" } });
}

// ---------- customer price page: copied once from the old Claude page, then served here (public, no login) ----------
const PP_ORIGIN = "https://9e1ca49b-5d0c-4de6-a2fc-5dbc4640943a.frame.claudeusercontent.com";
const PP_BASE = PP_ORIGIN + "/_f/1795388767-44e4/";
const ppPaths = () => { const a = ["index.html"]; for (let i = 0; i <= 44; i++) a.push("s/" + i + ".jpg"); for (let i = 0; i <= 179; i++) a.push("z/" + i + ".jpg"); return a; };
async function ppSync(env) {
  const st = await env.DB.prepare("SELECT v FROM meta WHERE k='pp_state'").first();
  const S = st ? JSON.parse(st.v) : {};
  if (S.complete) return;
  const have = new Set(((await env.DB.prepare("SELECT id FROM assets WHERE id LIKE 'pp:%'").all()).results || []).map(r => r.id));
  const fail = {}; let n = 0;
  for (const path of ppPaths()) {
    if (have.has("pp:" + path)) continue;
    if (n >= 12) break;
    try {
      const r = await fetch(PP_BASE + path); if (!r.ok) throw new Error("st" + r.status);
      const buf = await r.arrayBuffer(); if (!buf.byteLength) throw new Error("empty");
      await putAsset(env, "pp:" + path, buf, r.headers.get("content-type") || (path.endsWith(".jpg") ? "image/jpeg" : "text/html; charset=utf-8")); n++;
    } catch (e) { fail[path] = String(e && e.message || e).slice(0, 60); }
  }
  const total = ppPaths().length, got = have.size + n;
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('pp_state',?)").bind(JSON.stringify({ complete: got >= total && !Object.keys(fail).length, got, total, fail, at: Date.now() })).run();
}
async function ppPage(env) {
  const r = await getAsset(env, "pp:index.html"); if (!r) return null;
  let html = (await r.text()).split("/_blob/").join("/p/b/");
  /* 29 Nov: order text goes after # (not sent to GitHub) — big orders gave «URI Too Long» */ html = html.split("loc.html?v=26&s='+sub+'&m='").join("loc.html?v=30&s='+sub+'#m='").split("loc.html?v=27&pk=1&m='").join("loc.html?v=31&pk=1#m='").split("loc.html?v=27&pk=2&m='").join("loc.html?v=31&pk=2#m='").split('id="openCart" type="button" disabled>🛒 السلة</button>').join('id="openCart" type="button" style="white-space:nowrap" disabled>انتهيت؟ أكمل الطلب</button>');
  /* 1 Dec: WhatsApp treats ~text~ as strikethrough, so the picking link was cut after the first item; the separator is now a hyphen (old ~ links still open) */
  html = html.split(String.raw`const h=(location.hash||'').slice(1);if(!/^k~/.test(h))return;`).join(String.raw`let h=(location.hash||'').slice(1);if(/^k-/.test(h))h='k~'+h.slice(2).split('-').join('~');if(!/^k~/.test(h))return;`).split(String.raw`p.html#k~'+items.map(d=>pcode(d)+'.'+cart.get(d.k)).join('~')+(dist==='del'&&myLoc&&myLoc.tier?'~f.'+fee:dist==='pickup'?'~f.s':'')`).join(String.raw`p.html#k-'+items.map(d=>pcode(d)+'.'+cart.get(d.k)).join('-')+(dist==='del'&&myLoc&&myLoc.tier?'-f.'+fee:dist==='pickup'?'-f.s':'')`);
  /* owner 14 Dec («بعضهم يحرك سعر التوصيل»): the customer never sees the delivery fee on the price page — totals for delivery are the items only, the shop's system works the fee out from the location */
  for (const [a, b] of [["$('fee').textContent=!dist?'—':dist==='del'&&!(myLoc&&myLoc.tier)?'تتحدد من موقعك':", "$('fee').textContent=!dist?'—':dist==='del'?'يحدده المحل من موقعك':"], ["$('grand').textContent=fmt(sub+fee)+' ريال'+(dist==='del'&&!(myLoc&&myLoc.tier)?' + التوصيل':'');", "$('grand').textContent=fmt(dist==='del'?sub:sub+fee)+' ريال'+(dist==='del'?' + التوصيل':'');"], ["t='✅ تم تحديد موقعك. رسوم التوصيل: <b>'+(fee?fmt(fee)+' ريال':'مجاني')+'</b>.';", "t='✅ تم تحديد موقعك.';"], ["t='🛵 رسوم التوصيل تتحدد من موقعك. لما تضغط", "t='📍 حدد موقعك للتوصيل. لما تضغط"], ["lines.push('💰 *المجموع التقريبي: '+fmt(sub+fee)+' ريال'+(dist==='del'&&!(myLoc&&myLoc.tier)?' (بدون رسوم التوصيل)':'')+'*');", "lines.push('💰 *المجموع التقريبي: '+fmt(dist==='del'?sub:sub+fee)+' ريال'+(dist==='del'?' (بدون رسوم التوصيل)':'')+'*');"], ["dist==='del'?(myLoc&&myLoc.tier?'رسوم التوصيل':'رسوم التوصيل (مقدرة)')", "dist==='del'?'التوصيل'"], ["نحدد موقعك ونحسب الرسوم", "نحدد موقعك للتوصيل"]]) html = html.split(a).join(b);
  const tag = '<meta name="robots" content="noindex"><script>if(/^#k[-~]/.test(location.hash||"")&&!/[?&]full=1/.test(location.search))location.replace("/pk/"+location.hash);</script><script>window.claude={use:function(){return Promise.resolve(null)}};</script>' + PP_ORDER_HOOK + PP_LOC_HOOK + PP_PV_HOOK;
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + tag) : tag + html;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

// ---------- light picking page (owner 19 Dec «يبطي ما يفتح رابط التجهيز»): the link in the order message used to load the whole price page (1.8 MB, every item of the shop) only to show the few items of that order. /pk/ is a page of a few KB that asks for those items alone; names, photos and codes come from the same stored price page, so nothing differs in what the worker sees ----------
let PPK = null;
async function ppPickIndex(env) {
  const a = await env.DB.prepare("SELECT at FROM assets WHERE id='pp:index.html'").first(); if (!a) return null;
  if (PPK && PPK.at === a.at) return PPK;
  const r = await getAsset(env, "pp:index.html"); if (!r) return null; const html = await r.text();
  const B = n => { try { const b = ppBlock(html, n); return b ? b.obj : null; } catch (e) { return null; } };
  const RAW = B("data"); if (!RAW || !RAW.items) return null;
  const UPL = B("upl") || {}, IMG = B("imgs") || {}, DISP = B("disp") || {}, SPLIT = B("split") || {}, SHEETS = B("sheets") || {};
  const code = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return "p" + h.toString(36); };
  const sheet = (kind, n) => { const id = SHEETS[kind] && SHEETS[kind][n]; return id ? "/p/b/" + id : "/p/" + kind + "/" + n + ".jpg?v=" + SHEETS.v; };
  const style = (key, i) => { const u = UPL[key]; if (u === "") return ""; if (u) return "background-image:url(/p/b/" + u + ");background-size:contain;background-position:center"; if (i == null || i < 0) return ""; const z = i % 25; return "background-image:url(" + sheet("z", Math.floor(i / 25)) + ");background-size:500% 500%;background-position:" + (z % 5 * 25) + "% " + (Math.floor(z / 5) * 25) + "%"; };
  const M = new Map(), base = RAW.items.filter(([n]) => !/^ت+ا*ل+ف/.test(String(n).trim()));
  for (const [name] of base) { const c = code(name); if (!M.has(c)) M.set(c, { name: DISP[name] || name, st: style(name, IMG[name]) }); }
  for (const [name] of base) { const sp = SPLIT[name]; if (!sp || !sp.v) continue; for (const [nm, im] of sp.v) { const c = code(nm); if (!M.has(c)) M.set(c, { name: nm, st: style(nm, im) }); } }
  PPK = { at: a.at, M }; return PPK;
}
async function ppPickApi(env, q) {
  const X = await ppPickIndex(env); if (!X) return json({ ok: false, err: "nopage" }, 503);
  const out = []; for (const c of String(q.get("c") || "").split(",").slice(0, 300)) { const d = X.M.get(c); out.push(d ? { c, name: d.name, st: d.st } : { c }); }
  return json({ ok: true, items: out });
}
const PP_PICK_HTML = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>تجهيز الطلب — أسواق طيبة</title><style>body{margin:0;background:#f4f6f3;color:#17221d;font:16px Tahoma,system-ui,sans-serif}#pick{max-width:640px;margin:0 auto;padding:12px}.hd{background:#0f5c43;color:#fff;border-radius:12px;padding:12px 14px;font-weight:800;font-size:18px}.pi{background:#fff;border:2px solid #dde3de;border-radius:14px;padding:10px;margin-top:10px;cursor:pointer}.pi.ok{background:#e2f3e8;border-color:#1d7a46}.pi.ok .pn,.pi.ok .pq{color:#1d7a46}.ph{height:220px;border-radius:10px;background-color:#fff;background-repeat:no-repeat}.pn{font-size:18px;font-weight:700;margin-top:8px}.pr{display:flex;justify-content:space-between;align-items:center;margin-top:6px}.pq{font-size:26px;font-weight:800}.pb{border:1.5px solid #dde3de;border-radius:10px;padding:8px 16px;font-weight:700}.msg{text-align:center;padding:40px 12px;font-size:17px}</style></head><body><div id="pick"><div class="msg" id="msg">جاري فتح صور الطلب…</div></div><script>(function(){var box=document.getElementById("pick"),esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var h=(location.hash||"").slice(1);if(/^k-/.test(h))h="k~"+h.slice(2).split("-").join("~");
if(!/^k~/.test(h)){location.replace("/p/"+(location.hash||""));return}
var parts=h.slice(2).split("~"),ft=null,want=[];parts.forEach(function(x){if(/^f\\./.test(x)){if(ft==null)ft=x.slice(2);return}var a=x.split(".");if(a[0])want.push([a[0],parseInt(a[1],10)||1])});
var feeTxt=ft==null?"":ft==="s"?"استلام من المحل":"رسوم التوصيل: "+(+ft?ft+" ريال":"مجاني"),reqs=[],SK="pkok:"+h;
function save(){try{sessionStorage.setItem(SK,JSON.stringify(reqs.map(function(r){return r.ok?1:0})))}catch(e){}}
function draw(){var tot=reqs.reduce(function(a,r){return a+r.n},0),done=reqs.filter(function(r){return r.ok}).length;
box.innerHTML='<div class="hd">تجهيز الطلب · '+tot+' قطع'+(done?' · جاهز '+done+' من '+reqs.length:'')+(feeTxt?'<div style="font-size:16px;font-weight:700;margin-top:4px">🛵 '+feeTxt+'</div>':'')+'</div>'+reqs.map(function(r,i){return '<div class="pi'+(r.ok?' ok':'')+'" data-pk="'+i+'">'+(r.st?'<div class="ph" style="'+esc(r.st)+'"></div>':'')+'<div class="pn">'+esc(r.name)+'</div><div class="pr"><span class="pq">× '+r.n+'</span>'+(r.ok?'<span style="font-weight:800;color:#1d7a46">✓ تم</span>':'<span class="pb">جبته</span>')+'</div></div>'}).join("")}
box.addEventListener("click",function(e){var p=e.target.closest&&e.target.closest("[data-pk]");if(!p)return;var r=reqs[+p.getAttribute("data-pk")];r.ok=!r.ok;save();draw()});
var tries=0;function load(){fetch("/api/pk?c="+encodeURIComponent(want.map(function(w){return w[0]}).join(","))).then(function(r){return r.json()}).then(function(j){if(!j||!j.ok)throw 0;var by={};j.items.forEach(function(x){if(x.name)by[x.c]=x});reqs=want.map(function(w){var d=by[w[0]];return d?{name:d.name,st:d.st,n:w[1]}:null}).filter(Boolean);
if(!reqs.length){location.replace("/p/"+(location.hash||""));return}try{var o=JSON.parse(sessionStorage.getItem(SK)||"[]");reqs.forEach(function(r,i){if(o[i])r.ok=true})}catch(e){}draw()}).catch(function(){tries++;var m=document.getElementById("msg");if(m)m.textContent="النت ضعيف، أحاول مرة ثانية…";setTimeout(load,tries<6?1500:5000)})}
load()})();</script></body></html>`;

// ---------- customer price page: owner photos copy + instant update from approved cashier requests (no Claude involved) ----------
const PP_BASE_AT = 1795388767000;
const ppNorm = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
function ppBlock(html, name) {
  const tag = '<script type="application/json" id="' + name + '">';
  const a = html.indexOf(tag); if (a < 0) return null;
  const s = a + tag.length, e = html.indexOf("</script>", s); if (e < 0) return null;
  return { s, e, obj: JSON.parse(html.slice(s, e)) };
}
const ppJson = o => JSON.stringify(o).replace(/</g, "\\u003c");
async function ppUplSync(env) {
  const r = await getAsset(env, "pp:index.html"); if (!r) return;
  const B = ppBlock(await r.text(), "upl"); if (!B) return;
  const ids = [...new Set(Object.values(B.obj).filter(x => x && typeof x === "string"))];
  const st = await env.DB.prepare("SELECT v FROM meta WHERE k='pp_upl'").first();
  const S = st ? JSON.parse(st.v) : { fail: {}, how: -1 };
  const have = new Set(((await env.DB.prepare("SELECT id FROM assets WHERE id LIKE 'pp:b:%'").all()).results || []).map(x => x.id));
  const urls = id => [PP_ORIGIN + "/_blob/" + id, PP_BASE + "_blob/" + id, PP_ORIGIN + "/_assets/" + id];
  let n = 0;
  for (const id of ids) {
    if (have.has("pp:b:" + id) || (S.fail[id] || 0) >= 3) continue;
    if (n >= 40) break;
    let ok = false;
    const order = S.how >= 0 ? [S.how, ...[0, 1, 2].filter(x => x !== S.how)] : [0, 1, 2];
    for (const k of order) {
      try {
        const x = await fetch(urls(id)[k]); if (!x.ok) continue;
        const buf = await x.arrayBuffer(); if (!buf.byteLength) continue;
        await putAsset(env, "pp:b:" + id, buf, x.headers.get("content-type") || "image/jpeg"); S.how = k; ok = true; n++; break;
      } catch (e) { }
    }
    if (!ok) S.fail[id] = (S.fail[id] || 0) + 1;
  }
  const got = ids.filter(id => have.has("pp:b:" + id)).length + n;
  S.total = ids.length; S.got = got; S.at = Date.now();
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('pp_upl',?)").bind(JSON.stringify(S)).run();
}
async function ppCopyPhoto(env, id) {
  if (!id) return false;
  const h = await env.DB.prepare("SELECT 1 x FROM assets WHERE id=?").bind("pp:b:" + id).first(); if (h) return true;
  const r = await getAsset(env, id); if (!r) return false;
  const buf = await r.arrayBuffer(); if (!buf.byteLength) return false;
  await putAsset(env, "pp:b:" + id, buf, r.headers.get("Content-Type") || "image/jpeg"); return true;
}
async function ppUpdate(env) {
  const rows = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='slq' AND json_extract(data,'$.status') IN ('done','partial','pending') AND COALESCE(json_extract(data,'$.doneAt'),json_extract(data,'$.approvedAt'))>? AND json_extract(data,'$.ppDone') IS NULL ORDER BY COALESCE(json_extract(data,'$.doneAt'),json_extract(data,'$.approvedAt')) LIMIT 40").bind(PP_BASE_AT).all()).results || [];
  if (!rows.length) return;
  const pr = await getAsset(env, "pp:index.html"); if (!pr) return;
  let html = await pr.text();
  const B = { data: ppBlock(html, "data"), upl: ppBlock(html, "upl"), disp: ppBlock(html, "disp") };
  if (!B.data || !B.upl || !B.disp) return;
  const D = B.data.obj, U = B.upl.obj, P = B.disp.obj;
  D.items = D.items || []; D.offers = D.offers || [];
  const n0 = D.items.length, good = x => x === "ok" || x === "already" || x === "exists";
  const find = nm => D.items.findIndex(x => ppNorm(x[0]) === ppNorm(nm));
  const num = v => (v == null || v === "" || isNaN(+v) ? null : +v);
  let any = false; const out = [], ofL = [];
  for (const r of rows) {
    const d0 = JSON.parse(r.data), c = { price: 0, photo: 0, add: 0, offer: 0, miss: 0, wait: 0 };
    const ok = await env.DB.prepare("SELECT data FROM docs WHERE col='slqok' AND id=?").bind(r.id).first();
    let items = ok ? JSON.parse(ok.data).items : (num(d0.approvedAt) && num(d0.approvedAt) < 1792777400000 ? d0.items : null);
    if (!Array.isArray(items)) { out.push({ r, d0, note: "بلا سجل اعتماد", c, wait: d0.status === "pending" }); continue; }
    if (d0.status === "pending" && !(items.length && items.every(i => i.photoOnly))) { out.push({ r, d0, c, wait: true }); continue; }
    const RM = {}; for (const e of (Array.isArray(d0.res) ? d0.res : [])) if (e && e.code != null) RM[String(e.code)] = e;
    for (const it of items) {
      const e = RM[String(it.code)] || null;
      const execd = !!(e && (good(e.del) || (!it.did && good(e.shop))));
      const offerP = it.offer && it.offer.price != null ? num(it.offer.price) : null;
      const price = offerP != null ? offerP : num(it.newPrice);
      let idx = find(it.name); if (idx < 0 && it.newName) idx = find(it.newName);
      if (it.add) {
        if (e && (e.del === "ok" || e.shop === "ok") && price != null) {
          const nm = ppNorm(it.newName || it.name);
          if (find(nm) < 0) { D.items.push([nm, price]); c.add++; any = true; }
          idx = find(nm);
        } else if (idx < 0) continue;
      } else if (idx < 0) { c.miss++; continue; }
      else if (!it.photoOnly && execd) {
        if (nqHand(it) && it.newName && ppNorm(it.newName) !== ppNorm(D.items[idx][0])) {
          const o = D.items[idx][0], nn = ppNorm(it.newName);
          D.items[idx][0] = nn; any = true;
          if (o in U) { U[nn] = U[o]; delete U[o]; } if (o in P) { P[nn] = P[o]; delete P[o]; }
          D.offers.forEach(x => { if (ppNorm(x[0]) === ppNorm(o)) x[0] = nn; });
        }
        const nm = D.items[idx][0], inOffers = D.offers.some(x => ppNorm(x[0]) === ppNorm(nm));
        if (it.offer && it.offer.rm) {
          D.offers = D.offers.filter(x => ppNorm(x[0]) !== ppNorm(nm)); c.offer++; ofL.push([String(it.code), null]);
          if (price != null) D.items[idx][1] = price;
        } else if (offerP != null) {
          D.offers = D.offers.filter(x => ppNorm(x[0]) !== ppNorm(nm)); D.offers.push([nm, offerP, offerP]); D.items[idx][1] = offerP; c.offer++; ofL.push([String(it.code), offerP]);
        } else if (price != null) {
          D.items[idx][1] = price;
          if (inOffers) D.offers = D.offers.map(x => (ppNorm(x[0]) === ppNorm(nm) ? [nm, price, price] : x));
        }
        c.price++; any = true;
      }
      if (it.photo && (it.photoOnly || execd || it.add)) {
        if (await ppCopyPhoto(env, it.photo)) { U[D.items[idx][0]] = it.photo; c.photo++; any = true; } else c.wait++;
      }
    }
    out.push({ r, d0, c, wait: c.wait > 0 && Date.now() - num(d0.doneAt) < 3 * 86400e3 });
  }
  if (any) {
    if (D.items.length < n0) return;
    D.updated = rday(0);
    const L = [["data", D], ["upl", U], ["disp", P]].map(([k, o]) => ({ ...B[k], o })).sort((a, b) => b.s - a.s);
    for (const x of L) html = html.slice(0, x.s) + ppJson(x.o) + html.slice(x.e);
    await putAsset(env, "pp:index.html", new TextEncoder().encode(html).buffer, "text/html; charset=utf-8");
    await writeDoc(env, "pgoff", "main", { offers: D.offers, at: Date.now(), by: "server" });
  }
  try { await posOfSet(env, ofL); } catch (e) { }
  for (const o of out) {
    if (o.wait) continue;
    const c = o.c;
    { const fr = await env.DB.prepare("SELECT data FROM docs WHERE col='slq' AND id=?").bind(o.r.id).first(); if (fr) { try { o.d0 = JSON.parse(fr.data); } catch (e) { } } }
    await writeDoc(env, "slq", o.r.id, { ...o.d0, ...(o.d0.status === "pending" ? { status: "done", doneAt: Date.now(), result: "✅ صور فقط — طُبّقت على صفحة الأسعار", page: "done" } : {}), ppDone: Date.now(), ppNote: o.note || ("سعر " + c.price + "، صورة " + c.photo + "، جديد " + c.add + "، وفّر أكثر " + c.offer + (c.miss ? "، غير موجود في الصفحة " + c.miss : "")) });
  }
}
async function ppTick(env) {
  await ppSync(env);
  const st = await env.DB.prepare("SELECT v FROM meta WHERE k='pp_state'").first();
  if (!st || !JSON.parse(st.v).complete) return;
  await ppUplSync(env);
  await ppUpdate(env);
}

const CAP_SAMPLE = "<script>(function(){var u=window.claude&&window.claude.use;if(!u)return;function b64(b){return new Promise(function(res,rej){if(typeof b===\"string\"){var m=b.match(/^data:([^;]+);base64,(.*)$/);return m?res({mime:m[1],b64:m[2]}):rej(new Error(\"bad image\"))}shrink(b).then(function(b){var r=new FileReader();r.onload=function(){res({mime:b.type||\"image/jpeg\",b64:String(r.result).split(\",\")[1]})};r.onerror=function(){rej(new Error(\"read\"))};r.readAsDataURL(b)})})}function shrink(b){return new Promise(function(res){try{if(!b||!b.size||b.size<400000||(b.type&&b.type.indexOf(\"image/\")!==0))return res(b);var u=URL.createObjectURL(b),im=new Image();im.onerror=function(){try{URL.revokeObjectURL(u)}catch(e){}res(b)};im.onload=function(){try{URL.revokeObjectURL(u);var W=im.naturalWidth,H=im.naturalHeight,px=W*H,k=px>1800000?Math.sqrt(1800000/px):1,c=document.createElement(\"canvas\");c.width=Math.round(W*k);c.height=Math.round(H*k);var x=c.getContext(\"2d\");x.imageSmoothingQuality=\"high\";x.drawImage(im,0,0,c.width,c.height);c.toBlob(function(o){res(o&&o.size<b.size?o:b)},\"image/jpeg\",0.85)}catch(e){res(b)}};im.src=u}catch(e){res(b)}})}function call(p,o,j){o=o||{};var c0=Date.now(),c1=0,kb=0;return Promise.all((o.images||[]).map(b64)).then(function(im){c1=Date.now();var bd=JSON.stringify({prompt:p,images:im,json:j,tier:o.modelTier});kb=Math.round(bd.length/1024);return fetch(\"/api/sample\",{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:bd,signal:o.signal||undefined})}).then(function(r){if(r.status===401){location.replace(\"/\");throw {code:\"revoked\",message:\"login\"}}return r.json().catch(function(){return {}})}).then(function(x){try{if(typeof diag===\"function\")diag({stage:\"samp\",prep:c1-c0,tot:Date.now()-c0,srv:x.ms||0,kb:kb,n:(o.images||[]).length,ok:!!x.ok})}catch(e){}if(!x.ok)throw {code:x.code||\"unavailable\",message:x.err||\"error\"};return j?x.json:x.text})}var S=function(p,o){return call(p,o,false)};S.json=function(p,o){return call(p,o,true)};S.limits=function(){return Promise.resolve({})};window.claude.use=function(n){return n===\"sample\"?Promise.resolve(S):u(n)}})()</script>";
const CAP_LOGOUT = "<script>(function(){function add(){var p=document.getElementById(\"dwPanel\");if(!p||document.getElementById(\"dwOut\"))return;var w=document.createElement(\"div\");w.id=\"dwOut\";w.style.cssText=\"margin:14px 14px 0;padding-top:12px;border-top:1px solid rgba(255,255,255,.25)\";w.innerHTML='<div id=\"dwMail\" dir=\"ltr\" style=\"font-size:12px;opacity:.85;margin-bottom:8px;text-align:right\"></div><a href=\"/logout\" style=\"display:block;background:#fff;color:#c62828;border:1.5px solid #c62828;border-radius:10px;padding:12px;text-align:center;font-size:15px;font-weight:700;text-decoration:none\">تسجيل خروج</a>';p.appendChild(w);fetch(\"/api/me\",{credentials:\"same-origin\"}).then(function(r){return r.json()}).then(function(j){if(j&&j.email)document.getElementById(\"dwMail\").textContent=j.email}).catch(function(){})}if(document.readyState===\"loading\")document.addEventListener(\"DOMContentLoaded\",add);else add();setTimeout(add,3000)})()</script>";
const CAP_VIEWAS = "<script>(function(){\nvar OWN=false,OPEN=false,HID=[];\nfunction api(on){return fetch('/api/viewas',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({on:on})}).then(function(r){return r.json()})}\nfunction $(i){return document.getElementById(i)}\nfunction restore(){HID.forEach(function(e){e.style.display=e.__d||''});HID=[]}\nfunction close(){OPEN=false;restore();var c=$('dwAccCard');if(c)c.remove();var b=$('dwAcc');if(b)b.classList.add('ghost')}\nfunction open(v){OPEN=true;var b=$('dwAcc');if(b)b.classList.remove('ghost');[].forEach.call(v.querySelectorAll('[data-sxv]'),function(x){x.classList.add('ghost')});\nvar h=v.parentNode;[].forEach.call(h.children,function(e){if(e!==v&&e.id!=='dwAccCard'&&e.style.display!=='none'){e.__d=e.style.display;e.style.display='none';HID.push(e)}});\nif($('dwAccCard'))return;var c=document.createElement('div');c.id='dwAccCard';c.style.cssText='margin:12px 0;padding:14px;border:1px solid #d9d9d9;border-radius:12px;background:#fff;direction:rtl';\nc.innerHTML='<div style=\"font-size:13px;color:#666;margin-bottom:10px\">أنت داخل بحساب: المالك</div><div style=\"display:grid;gap:8px\"><button type=\"button\" id=\"dwAcVa\" style=\"border:1px solid #bbb;background:#fff;border-radius:8px;padding:12px;font-size:15px;text-align:right\">معاينة كاشير</button><button type=\"button\" id=\"dwAcSw\" style=\"border:1px solid #bbb;background:#fff;border-radius:8px;padding:12px;font-size:15px;text-align:right\">تبديل الحساب</button><button type=\"button\" id=\"dwAcOut\" style=\"border:1px solid #c62828;background:#fff;color:#c62828;border-radius:8px;padding:12px;font-size:15px;text-align:right\">تسجيل الخروج</button></div>';\nv.parentNode.insertBefore(c,v.nextSibling);\n$('dwAcVa').onclick=function(){this.disabled=true;api(true).then(function(){location.href='/app/'})};\n$('dwAcSw').onclick=function(){location.href='/logout'};\n$('dwAcOut').onclick=function(){location.href='/logout'}}\nfunction sq(){if(!OWN)return;var v=$('sxV');if(!v||!v.querySelector('[data-sxv=\"s|shop\"]')){if($('dwAcc')||OPEN){var o=$('dwAcc');if(o)o.remove();close()}return}\nif(!$('dwAcc')){var b=document.createElement('button');b.id='dwAcc';b.type='button';b.className='btn sm'+(OPEN?'':' ghost');b.textContent='الحساب';v.appendChild(b)}\nif(OPEN&&!$('dwAccCard'))open(v)}\ndocument.addEventListener('click',function(e){var t=e.target;if(!t.closest)return;var a=t.closest('#dwAcc');if(a){e.stopPropagation();var v=$('sxV');if(OPEN)close();else if(v)open(v);return}\nvar o=t.closest('[data-sxv]');if(o&&OPEN)close()},true);\nfunction banner(){if($('dwVaBar'))return;var d=document.createElement('div');d.id='dwVaBar';d.style.cssText='position:fixed;top:0;left:0;right:0;z-index:99999;background:#fff4d6;color:#7a4b00;border-bottom:1px solid #e0b64a;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px;direction:rtl';d.innerHTML='<span>تعاين الدفتر كما يراه الكاشير، ولا يُحفظ شيء</span><button type=\"button\" style=\"border:1px solid #7a4b00;background:none;color:#7a4b00;border-radius:8px;padding:4px 12px;font-size:14px\">رجوع للمالك</button>';d.querySelector('button').onclick=function(){api(false).then(function(){location.href='/app/'})};document.body.appendChild(d);document.body.style.paddingTop='44px'}\nfunction go(){fetch('/api/me',{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){if(!j)return;if(j.viewAs)banner();else if(j.owner){OWN=true;setInterval(sq,700)}}).catch(function(){})}\nif(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go()})()\n</script>";
const CAP_PIN = "<script>(function(){\nvar IS='display:block;width:100%;box-sizing:border-box;height:46px;margin:0 0 8px;padding:0 12px;border:1px solid #cfd8d3;border-radius:10px;font-size:16px;font-family:inherit;color:#1b2b24;background:#fff';\nfunction add(){var w=document.getElementById('dwOut');if(!w||document.getElementById('dwPinB'))return;var a=w.querySelector('a[href=\"/logout\"]');if(!a)return;\nvar g=document.createElement('div');g.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:10px';\nvar b=document.createElement('button');b.id='dwPinB';b.type='button';b.textContent='تغيير الرقم السري';b.style.cssText='background:#fff;color:#0e5a3c;border:1.5px solid #0e5a3c;border-radius:10px;padding:12px;font-size:15px;font-weight:700;font-family:inherit;cursor:pointer';\na.parentNode.insertBefore(g,a);g.appendChild(b);g.appendChild(a);\nvar f=document.createElement('div');f.id='dwPinF';f.style.cssText='display:none;margin-top:12px';\nf.innerHTML='<input id=\"pc\" type=\"password\" dir=\"ltr\" autocomplete=\"current-password\" placeholder=\"الرقم السري الحالي\" style=\"'+IS+'\"><input id=\"pn\" type=\"password\" dir=\"ltr\" autocomplete=\"new-password\" placeholder=\"الرقم السري الجديد\" style=\"'+IS+'\"><input id=\"pr\" type=\"password\" dir=\"ltr\" autocomplete=\"new-password\" placeholder=\"أعد كتابة الجديد\" style=\"'+IS+'\"><div style=\"font-size:12px;opacity:.9;margin:0 0 8px\">6 خانات على الأقل: 4 أرقام وحرف كبير وحرف صغير</div><div id=\"pm\" style=\"display:none;font-size:14px;padding:9px;border-radius:10px;margin-bottom:8px;background:#fff\"></div><button id=\"ps\" type=\"button\" style=\"width:100%;height:46px;border:0;border-radius:10px;background:#0e5a3c;color:#fff;font-size:15px;font-weight:700;font-family:inherit\">حفظ الرقم الجديد</button>';\nw.appendChild(f);\nfunction msg(t,ok){var m=document.getElementById('pm');m.style.display='block';m.style.color=ok?'#0e5a3c':'#c62828';m.textContent=t}\nb.onclick=function(){f.style.display=f.style.display==='none'?'block':'none'};\ndocument.getElementById('ps').onclick=function(){\nvar c=document.getElementById('pc').value,n=document.getElementById('pn').value,r=document.getElementById('pr').value;\nif(!c)return msg('اكتب الرقم السري الحالي');\nif(!/^(?=(?:\\D*\\d){4})(?=.*[A-Z])(?=.*[a-z])[A-Za-z0-9]{6,20}$/.test(n))return msg('الجديد: 6 خانات على الأقل، 4 أرقام وحرف كبير وحرف صغير، بلا رموز');\nif(n!==r)return msg('الرقمان الجديدان غير متطابقين');\nfetch('/api/pinchange',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({cur:c,nw:n})}).then(function(x){return x.json()}).then(function(j){\nif(j.ok){msg('تم حفظ الرقم الجديد',true);document.getElementById('pc').value='';document.getElementById('pn').value='';document.getElementById('pr').value=''}\nelse if(j.err==='wrong')msg('الرقم الحالي غير صحيح');\nelse if(j.err==='locked')msg('محاولات خاطئة كثيرة. جرّب بعد 15 دقيقة');\nelse if(j.err==='rule')msg('الرقم الجديد لا يطابق الشروط');\nelse msg('تعذّر الحفظ، حاول مرة ثانية')}).catch(function(){msg('تعذّر الاتصال')})}}\nif(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();setTimeout(add,3200)})()</script>";
const GEM_G = "https://generativelanguage.googleapis.com/v1beta";
const GEM_MODELS = ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-flash-latest", "gemini-3-flash-preview", "gemini-3.1-flash-lite"];
/* 3 Dec: owner — a transfer receipt takes up to ~15 s to read (retries when the reading service is busy) and the share page showed nothing meanwhile: a spinner page is sent at once, the result replaces it */
function shareSpin(run) {
  const ts = new TransformStream(), w = ts.writable.getWriter(), enc = new TextEncoder();
  const head = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui,Tahoma;background:#f4f6f5;margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;direction:rtl"><style>@keyframes sp{to{transform:rotate(360deg)}}</style><div style="background:#fff;border-radius:16px;padding:28px 22px;text-align:center;max-width:340px;box-shadow:0 2px 14px #0002"><div style="width:56px;height:56px;margin:0 auto 14px;border:6px solid #e5e7eb;border-top-color:#0e5a3c;border-radius:50%;animation:sp .9s linear infinite"></div><div style="font-size:20px;font-weight:700">جاري قراءة الإيصال...</div><div style="color:#666;font-size:15px;margin-top:6px">لا تقفل الصفحة</div></div><!--' + " ".repeat(1200) + '-->';
  (async () => {
    try {
      await w.write(enc.encode(head));
      let t = ""; try { t = await (await run()).text(); } catch (e) { t = '<meta charset="utf-8"><body style="font-family:system-ui;direction:rtl;text-align:center;padding:40px"><h2>تعذّرت العملية</h2><p>جرّب مرة ثانية.</p>'; }
      await w.write(enc.encode("<script>document.open();document.write(" + JSON.stringify(t).replace(/</g, "\\u003c") + ");document.close()</script>"));
    } catch (e) { }
    try { await w.close(); } catch (e) { }
  })();
  return new Response(ts.readable, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

async function gemStat(env, ok, err) {
  try {
    const day = rday(0), k = "gem_stat_" + day, r = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(k).first();
    const o = r ? JSON.parse(r.v) : { ok: 0, fail: 0 }; if (ok) o.ok++; else { o.fail++; o.last = String(err || "").slice(0, 200); }
    await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(k, JSON.stringify(o)).run();
  } catch (e) {}
}
/* owner 8 Dec: per-provider reading counters (Claude / Gemini / OpenAI) per day in meta.prov_stat_<day> */
async function provStat(env, who, ok, err) {
  try {
    const k = "prov_stat_" + rday(0), r = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(k).first();
    const o = r ? JSON.parse(r.v) : {}; const q = o[who] || (o[who] = { ok: 0, fail: 0 }); if (ok) q.ok++; else { q.fail++; q.last = String(err || "").slice(0, 160); }
    await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(k, JSON.stringify(o)).run();
  } catch (e) { }
}
async function gemRead(env, prompt, images, wantJson, fast, deep, tr) {
  try { const o = await gemRead0(env, prompt, images, wantJson, fast, deep, tr); const m = String(o && o.model || ""); await provStat(env, m.indexOf("claude-haiku") === 0 ? "haiku" : m.indexOf("claude-opus") === 0 ? "opus" : m.indexOf("claude") === 0 ? "ant" : m.indexOf("gpt") === 0 ? "oai" : "gem", true); return o; }
  catch (e) { await provStat(env, "all_failed", false, e && e.message); throw e; }
}
async function gemRead0(env, prompt, images, wantJson, fast, deep, tr) {
  /* owner 15 Dec: each step of a read is timed (tr) so a slow read is explained from evidence */ const tp = (w, t, r) => { try { if (tr) tr.push([w, Date.now() - t, String(r || "ok").slice(0, 60)]); } catch (e) { } };
  /* 8 Dec: «خله أساسي» — Claude (meta.ant_key) reads first; if it fails the Gemini keys/models then OpenAI follow */
  /* 15 Dec (measured in samp_log, 6 of 6 reads of a long invoice): Claude used its whole 50 s and timed out — also with thinking off — while Gemini read the same pictures in 15-25 s; every read cost the cashier 65-90 s. Claude is still asked first and alone; if it has not answered within 12 s, Gemini is asked as well and the first good answer is used. */
  let antErr = "", ta = Date.now(); const antP = antRead(env, prompt, images, wantJson, deep).then(o => ({ o }), e => ({ e }));
  const early = await Promise.race([antP, new Promise(z => setTimeout(() => z(null), 12000))]);
  if (!early) { const gP = gemPart().then(o => ({ o }), e => ({ e })); const w = await Promise.race([antP.then(x => x.o ? { who: "ant", o: x.o } : new Promise(() => { })), gP.then(x => x.o ? { who: "gem", o: x.o } : new Promise(() => { })), Promise.all([antP, gP]).then(() => null)]); if (w) { if (w.who === "ant") tp("ant", ta, "ok late"); else tp("ant", ta, "slow, gemini answered"); return w.o; } const ge = (await gP).e; const ae = (await antP).e; throw Object.assign(new Error((String(ge && ge.message || ge) + " | ant " + String(ae && ae.message || ae)).slice(0, 300)), { code: (ge && ge.code) || "unavailable" }); }
  try { if (early.e) throw early.e; const o = early.o; tp("ant", ta, o ? "ok" : "nokey"); if (o) return o; } catch (e) { antErr = " | ant " + String(e && e.message || e).slice(0, 120); tp("ant", ta, antErr); await provStat(env, "ant", false, antErr); } /* owner 15 Dec: when Claude timed out, the Opus retry timed out too (8 of 10 today, 50 s each), so a read waited 100 s before Gemini — after a timeout go straight to Gemini */ /* 15 Dec (measured in samp_log): Claude 47 s then bad_json, then Opus 50 s timeout, then Gemini 24 s ok = 121 s, longer than the page waits (100 s). Opus is tried only when Claude failed quickly (under 15 s); otherwise go straight to Gemini */ if (antErr && Date.now() - ta < 15000 && (!deep || deep === "fast")) { const tb = Date.now(); try { const o2 = await antRead(env, prompt, images, wantJson, true); tp("opus", tb, "ok"); if (o2) return o2; } catch (e) { tp("opus", tb, e && e.message); await provStat(env, "opus", false, String(e && e.message || e)); } }
  return await gemPart();
  async function gemPart() {
  const kr = await env.DB.prepare("SELECT v FROM meta WHERE k='gem_keys'").first();
  const keys = kr ? JSON.parse(kr.v) : []; if (!keys.length) throw Object.assign(new Error("no_keys"), { code: "unavailable" });
  const mr = await env.DB.prepare("SELECT v FROM meta WHERE k='gem_model'").first();
  const models = (mr && mr.v ? [mr.v] : []).concat(GEM_MODELS.filter(m => !mr || m !== mr.v));
  const parts = [{ text: String(prompt || "") }];
  for (const im of (images || []).slice(0, 12)) if (im && im.b64) parts.push({ inline_data: { mime_type: im.mime || "image/jpeg", data: im.b64 } });
  const body = { contents: [{ parts }], generationConfig: { temperature: 0, maxOutputTokens: 16384 } };
  if (wantJson) body.generationConfig.responseMimeType = "application/json";
  /* 2 Dec: «خله سريع» — a slip read does not need long reasoning; low thinking (the model list rejects it -> that call is retried without it) */
  if (fast) body.generationConfig.thinkingConfig = { thinkingLevel: "low" };
  let lastErr = "", rate = false, start = Math.floor(Math.random() * keys.length);
  for (let mi = 0; mi < models.length; mi++) {
    for (let ki = 0; ki < keys.length; ki++) {
      const key = keys[(start + ki) % keys.length]; const tg = Date.now();
      try {
        let r = await fetch(GEM_G + "/models/" + models[mi] + ":generateContent", { method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) });
        let t = await r.text();
        if (r.status === 400 && body.generationConfig.thinkingConfig && /thinking/i.test(t)) { delete body.generationConfig.thinkingConfig; r = await fetch(GEM_G + "/models/" + models[mi] + ":generateContent", { method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) }); t = await r.text(); }
        if (!r.ok) { lastErr = r.status + " " + t.slice(0, 120); if (r.status === 429) rate = true; if ((r.status === 400 && !/API key|API_KEY/i.test(t)) || r.status === 413) throw Object.assign(new Error("bad_request " + lastErr), { code: "invalid_argument", stop: true }); continue; }
        const j = JSON.parse(t), pr = (((j.candidates || [])[0] || {}).content || {}).parts || [];
        const txt = pr.map(x => x.text || "").join("");
        if (!txt) { lastErr = "empty " + String((j.promptFeedback || {}).blockReason || (((j.candidates || [])[0] || {}).finishReason) || ""); continue; }
        if (!wantJson) return { text: txt, model: models[mi] };
        let o; const c = txt.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim();
        try { o = JSON.parse(c); } catch (e) { const a = c.indexOf("{"), b = c.lastIndexOf("}"); if (a >= 0 && b > a) { try { o = JSON.parse(c.slice(a, b + 1)); } catch (e2) {} } }
        if (o === undefined) { lastErr = "bad_json"; continue; }
        tp("gem", tg, "ok"); return { json: o, model: models[mi] };
      } catch (e) { tp("gem", tg, e && e.message); if (e && e.stop) throw e; lastErr = String(e && e.message || e).slice(0, 120); }
    }
  }
  /* 8 Dec: احتياط OpenAI — إذا فشلت كل مفاتيح جمناي ونماذجها يقرأ بمفتاح OpenAI (meta.oai_key) */
  try { const o = await oaiRead(env, prompt, images, wantJson); if (o) return o; } catch (e) { lastErr = (lastErr + " | oai " + String(e && e.message || e)).slice(0, 200); }
  throw Object.assign(new Error((lastErr + antErr).slice(0, 300) || "failed"), { code: rate ? "rate_limited" : "unavailable" });
}
}

async function oaiRead(env, prompt, images, wantJson) {
  const kr = await env.DB.prepare("SELECT v FROM meta WHERE k='oai_key'").first(); const key = kr && kr.v; if (!key) return null;
  const mr = await env.DB.prepare("SELECT v FROM meta WHERE k='oai_model'").first(); const model = (mr && mr.v) || "gpt-4o";
  const content = [{ type: "text", text: String(prompt || "") + (wantJson ? "\nReturn ONLY a valid JSON object." : "") }];
  for (const im of (images || []).slice(0, 12)) if (im && im.b64) content.push({ type: "image_url", image_url: { url: "data:" + (im.mime || "image/jpeg") + ";base64," + im.b64, detail: "high" } });
  const body = { model, messages: [{ role: "user", content }], temperature: 0, max_tokens: 8000 };
  if (wantJson) body.response_format = { type: "json_object" };
  const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(50000) });
  const t = await r.text(); if (!r.ok) throw new Error(r.status + " " + t.slice(0, 120));
  const txt = (((JSON.parse(t).choices || [])[0] || {}).message || {}).content || ""; if (!txt) throw new Error("empty");
  if (!wantJson) return { text: txt, model };
  const c = txt.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim(); let o;
  try { o = JSON.parse(c); } catch (e) { const x = c.indexOf("{"), y = c.lastIndexOf("}"); if (x >= 0 && y > x) { try { o = JSON.parse(c.slice(x, y + 1)); } catch (e2) { } } }
  if (o === undefined) throw new Error("bad_json");
  return { json: o, model };
}
async function antRead(env, prompt, images, wantJson, deep) {
  const kr = await env.DB.prepare("SELECT v FROM meta WHERE k='ant_key'").first(); const key = kr && kr.v; if (!key) return null;
  const mr = await env.DB.prepare("SELECT v FROM meta WHERE k='ant_model'").first(); let model = (mr && mr.v) || "claude-sonnet-5-5"; /* owner 8 Dec: a re-read after a mismatch (tier deep) uses Opus */ if (deep === "fast") { const fr = await env.DB.prepare("SELECT v FROM meta WHERE k='ant_model_fast'").first(); model = (fr && fr.v) || "claude-haiku-5-5"; } else if (deep) { const dr = await env.DB.prepare("SELECT v FROM meta WHERE k='ant_model_deep'").first(); model = (dr && dr.v) || "claude-opus-5-5"; }
  const content = [];
  for (const im of (images || []).slice(0, 12)) if (im && im.b64) content.push({ type: "image", source: { type: "base64", media_type: im.mime || "image/jpeg", data: im.b64 } });
  content.push({ type: "text", text: String(prompt || "") + (wantJson ? "\nReturn ONLY a valid JSON object, no other text." : "") });
  /* 15 Dec (measured in samp_log): Sonnet took 47-50 s on an invoice and either timed out or stopped at max_tokens with only 3795 characters of answer — it thinks before replying by default (effort high) and the thinking counts toward max_tokens. An invoice read is a transcription: reply without thinking first (docs: thinking {type:"between_tools"}). If the API rejects the field the same call is repeated without it. */
  const bodyA = { model, max_tokens: 8000, messages: [{ role: "user", content }] }; if (/^claude-sonnet-5/.test(model)) bodyA.thinking = { type: "between_tools" };
  const hdA = { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" }; const tA = Date.now();
  let r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: hdA, body: JSON.stringify(bodyA), signal: AbortSignal.timeout(50000) });
  let t = await r.text();
  if (r.status === 400 && bodyA.thinking) { try { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('ant_think_rej',?)").bind(JSON.stringify({ at: Date.now(), e: t.slice(0, 300) })).run(); } catch (e) { } delete bodyA.thinking; r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: hdA, body: JSON.stringify(bodyA), signal: AbortSignal.timeout(Math.max(5000, 50000 - (Date.now() - tA))) }); t = await r.text(); } if (!r.ok) throw new Error(r.status + " " + t.slice(0, 120));
  const pj = JSON.parse(t), sr = String(pj.stop_reason || "") + " out " + ((pj.usage || {}).output_tokens || 0) + " blk " + (pj.content || []).map(x => x.type).join(","); const txt = ((pj.content || []).map(x => x.text || "")).join(""); if (!txt) throw new Error("empty " + sr);
  if (!wantJson) return { text: txt, model };
  const c = txt.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim(); let o;
  try { o = JSON.parse(c); } catch (e) { const x = c.indexOf("{"), y = c.lastIndexOf("}"); if (x >= 0 && y > x) { try { o = JSON.parse(c.slice(x, y + 1)); } catch (e2) { } } }
  if (o === undefined) throw new Error("bad_json " + sr + " len " + txt.length);
  return { json: o, model };
}



async function gemSelf(env) {
  const f = await env.DB.prepare("SELECT v FROM meta WHERE k='gem_selftest'").first(); if (!f || ["1", "oai", "ant", "full"].indexOf(f.v) < 0) return; const mode = f.v;
  await env.DB.prepare("DELETE FROM meta WHERE k='gem_selftest'").run();
  let out = {};
  /* 15 Dec: «full» — the whole live chain (gemRead, as /api/sample uses it) on the newest invoice with several photos and a full line-by-line prompt, with each step timed */
  if (mode === "full") { try {
    const row = await env.DB.prepare("SELECT id, json_extract(data,'$.photo') ph, json_extract(data,'$.amount') amt FROM docs WHERE col='ledger' AND json_extract(data,'$.type')='invoice' AND json_array_length(json_extract(data,'$.photo'))>=2 ORDER BY at DESC LIMIT 1").first();
    const ids = JSON.parse(row.ph).slice(0, 4), SI = []; for (const id of ids) { const res = await getAsset(env, id); const buf = new Uint8Array(await res.arrayBuffer()); let bin = ""; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); SI.push({ mime: res.headers.get("Content-Type") || "image/jpeg", b64: btoa(bin) }); }
    const tr = [], t0 = Date.now(); const r = await gemRead(env, 'These photos are one supplier invoice (Arabic/English). Read it completely. Return ONLY JSON {"supplier":string,"invoiceNo":string,"date":string,"subtotal":number,"vat":number,"amount":number,"items":[{"name":string,"qty":number,"price":number,"total":number}]} with EVERY line item, exactly as printed.', SI, true, true, false, tr);
    out = { mode, id: row.id, stored: row.amt, n: SI.length, kb: Math.round(SI.reduce((a, x) => a + x.b64.length, 0) * 0.75 / 1024), ms: Date.now() - t0, model: r.model, amount: r.json && r.json.amount, items: r.json && Array.isArray(r.json.items) ? r.json.items.length : -1, tr };
  } catch (e) { out = { mode, err: String(e && e.message || e).slice(0, 300) }; }
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('gem_selftest_res',?)").bind(JSON.stringify(out).slice(0, 3000)).run(); return; }
  try {
    const row = await env.DB.prepare("SELECT id, json_extract(data,'$.photo[0]') ph, json_extract(data,'$.ai.amount') amt, json_extract(data,'$.ai.name') nm FROM docs WHERE col='ledger' AND json_extract(data,'$.ai.amount')>100 AND json_extract(data,'$.ai.sumMatch')=1 AND json_extract(data,'$.photo[0]') IS NOT NULL ORDER BY at DESC LIMIT 1").first();
    const res = await getAsset(env, row.ph); const buf = new Uint8Array(await res.arrayBuffer()); let bin = ""; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
    const t0 = Date.now(); const SP = 'Read this supplier invoice photo. Return ONLY JSON {"supplier":string,"total":number,"lines":number}.', SI = [{ mime: res.headers.get("Content-Type") || "image/jpeg", b64: btoa(bin) }]; const r = mode === "oai" ? await oaiRead(env, SP, SI, true) : mode === "ant" ? await antRead(env, SP, SI, true) : await gemRead(env, SP, SI, true);
    out = { id: row.id, stored: { amt: row.amt, nm: row.nm }, gem: r.json, model: r.model, ms: Date.now() - t0 };
  } catch (e) { out = { err: String(e && e.message || e).slice(0, 300), code: e && e.code }; }
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('gem_selftest_res',?)").bind(JSON.stringify(out).slice(0, 3000)).run();
}

// ---------- Claude backup reader (hourly Opus task). The task reaches the shop's data through the Cloudflare connector (D1), not the web:
// it reads meta gw_pending, reads the photos from the image DBs, and writes its reading into table claude_reads; this cron applies it. ----------
const gwN = x => { const n = parseFloat(x); return isFinite(n) ? Math.round(n * 100) / 100 : 0; };
async function gwPending(env) {
  const since = rday(-3);
  const rows = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='ledger' AND json_extract(data,'$.type')='invoice' AND json_extract(data,'$.date')>=? ORDER BY at DESC LIMIT 600").bind(since).all()).results || [];
  const out = [];
  for (const r of rows) {
    let d; try { d = JSON.parse(r.data); } catch (e) { continue; }
    const ph = Array.isArray(d.photo) ? d.photo : []; if (!ph.length) continue;
    const cr = d.claudeRead || null, ai = d.ai || null;
    if (cr && cr.gwTry >= 3) continue;
    const need = (cr && cr.escalate) || (!cr && !(ai && ai.ok === true));
    if (!need) continue;
    const photos = [];
    for (const id of ph.slice(0, 6)) { const a = await env.DB.prepare("SELECT part,n,size FROM assets WHERE id=?").bind(id).first(); if (a) photos.push({ id, db: a.part === 3 ? "img3" : a.part === 2 ? "img2" : "img1", chunks: a.n, size: a.size }); }
    out.push({ id: r.id, date: d.date, recorded: { amount: d.amount, name: d.name || d.supplier || null, invoiceNo: d.invoiceNo || null, cashier: d.cashier || null }, photos, gemini: ai ? { total: ai.amount, name: ai.name || null, ok: ai.ok, note: String(ai.note || "").slice(0, 200) } : null, why: cr && cr.why ? String(cr.why).slice(0, 200) : null });
    if (out.length >= 15) break;
  }
  return out;
}
async function gwApply(env, id, x) {
  const row = await env.DB.prepare("SELECT data FROM docs WHERE col='ledger' AND id=?").bind(String(id)).first(); if (!row) return { err: "nodoc" };
  const d = JSON.parse(row.data), now = Date.now();
  if (!x || x.unreadable) { d.claudeRead = { ...(d.claudeRead || {}), at: now, by: "opus", ok: false, passes: 1, gwTry: ((d.claudeRead && d.claudeRead.gwTry) || 0) + 1, why: String((x && x.note) || "صورة غير مقروءة").slice(0, 200) }; delete d.claudeRead.escalate; await writeDoc(env, "ledger", String(id), d); return { unreadable: true }; }
  const items = (Array.isArray(x.items) ? x.items : []).slice(0, 300).map(i => ({ name: String(i.name || "").slice(0, 80), nameAr: i.nameAr ? String(i.nameAr).slice(0, 80) : undefined, qty: gwN(i.qty), price: i.price == null ? null : gwN(i.price), total: gwN(i.total) })).filter(i => i.name || i.nameAr);
  const sum = gwN(items.reduce((s, i) => s + i.total, 0)), tot = gwN(x.total), vat = gwN(x.vat), disc = gwN(x.discount);
  const sumMatch = items.length ? [sum, sum + vat, sum - disc, sum - disc + vat].some(c => Math.abs(c - tot) < 0.02) : false;
  const amountMatch = Math.abs(Math.abs(gwN(d.amount)) - tot) <= 1;
  const badLines = items.filter(i => i.price != null && Math.abs(i.qty * i.price - i.total) > 0.011).length;
  const ok = !!(sumMatch && amountMatch);
  const old = d.ai || {};
  d.ai = { ...old, amount: tot, date: String(x.date || old.date || "").slice(0, 20), dateISO: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || "")) ? x.date : old.dateISO, docType: x.docType || old.docType, invoiceNo: x.invoiceNo || old.invoiceNo || null, isTax: !!x.isTax, vatNumber: x.vatNumber || null, name: String(x.supplier || old.name || "").slice(0, 120), items, itemsSum: sum, subtotal: gwN(x.subtotal), discount: disc, vat, sumMatch, amountMatch, badLines, ok, note: String(x.note || "").slice(0, 400), at: now, verify: { at: now, by: "claude", passes: 1 } };
  d.claudeRead = { at: now, by: "opus", ok, passes: 1 };
  if (!amountMatch) d.claudeRead.why = "المقروء " + tot + " والمسجّل " + gwN(d.amount);
  await writeDoc(env, "ledger", String(id), d);
  return { sumMatch, amountMatch, badLines };
}
async function gwTick(env) {
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS claude_reads (id TEXT PRIMARY KEY, r TEXT, at INTEGER, done INTEGER)").run();
    const rows = (await env.DB.prepare("SELECT id,r FROM claude_reads WHERE done IS NULL LIMIT 20").all()).results || [];
    for (const x of rows) { let res; try { res = await gwApply(env, x.id, JSON.parse(x.r)); } catch (e) { res = { err: String(e && e.message || e).slice(0, 100) }; } await env.DB.prepare("UPDATE claude_reads SET done=?, r=CASE WHEN json_valid(r) THEN json_set(r,'$._res',json(?)) ELSE r END WHERE id=?").bind(Date.now(), JSON.stringify(res), x.id).run(); }
    const lp = await env.DB.prepare("SELECT json_extract(v,'$.at') a FROM meta WHERE k='gw_pending'").first(); if (lp && Date.now() - lp.a < 14 * 60e3 && !rows.length) return;
    const list = await gwPending(env);
    await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('gw_pending',?)").bind(JSON.stringify({ at: Date.now(), items: list })).run();
  } catch (e) { try { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('gw_err',?)").bind(String(e && e.message || e).slice(0, 300)).run(); } catch (x) {} }
}


// ---------- copy missing ledger photos from the old Claude ledger (ids listed in meta old_copy) ----------
const OLD_ORIGIN = "https://bf168e60-6dfd-4775-ad44-91eaaa86413c.frame.claudeusercontent.com";
async function oldCopy(env) {
  const f = await env.DB.prepare("SELECT v FROM meta WHERE k='old_copy'").first(); if (!f) return;
  const ids = JSON.parse(f.v || "[]"); if (!ids.length) return;
  const res = {}; const left = [];
  for (const id of ids.slice(0, 20)) {
    const h = await env.DB.prepare("SELECT 1 x FROM assets WHERE id=?").bind(id).first(); if (h) { res[id] = "have"; continue; }
    let ok = false, last = "";
    for (const u of [OLD_ORIGIN + "/_blob/" + id, OLD_ORIGIN + "/_assets/" + id]) {
      try { const r = await fetch(u); last = u.slice(-50) + " " + r.status + " " + (r.headers.get("content-type") || ""); if (!r.ok) continue; const ct = r.headers.get("content-type") || ""; if (!/image|octet/.test(ct)) continue; const buf = await r.arrayBuffer(); if (!buf.byteLength) continue; await putAsset(env, id, buf, ct.split(";")[0] || "image/jpeg"); ok = true; break; } catch (e) { last = String(e && e.message || e).slice(0, 80); }
    }
    res[id] = ok ? "ok" : last; if (!ok) left.push(id);
  }
  await env.DB.prepare("DELETE FROM meta WHERE k='old_copy'").run();
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('old_copy_res',?)").bind(JSON.stringify({ at: Date.now(), res })).run();
}

const PIN_HTML = "<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>دفتر أسواق طيبة</title><meta name=\"theme-color\" content=\"#0e5a3c\">\n<style>body{margin:0;font-family:Tahoma,system-ui,sans-serif;background:#f4f6f5;color:#1b2b24;text-align:center}main{max-width:420px;margin:0 auto;padding:40px 20px}.card{background:#fff;border:1px solid #dfe5e2;border-radius:18px;padding:26px 18px}.ic{width:64px;height:64px;border-radius:16px;background:#0e5a3c;color:#fff;margin:0 auto 10px;display:flex;align-items:center;justify-content:center;font-size:28px}h1{font-size:20px;margin:6px 0 4px}.em{color:#56665e;font-size:13px;margin-bottom:16px}label{display:block;font-size:15px;margin:10px 0 6px}input{width:100%;box-sizing:border-box;font-size:20px;padding:12px;border:1.5px solid #b9c4bf;border-radius:10px;text-align:center;letter-spacing:3px}button{width:100%;margin-top:14px;background:#0e5a3c;color:#fff;border:0;border-radius:10px;padding:13px;font-size:16px;font-weight:700}.n{color:#56665e;font-size:13px;line-height:1.8;margin-top:10px}#err{display:none;margin-top:12px;padding:10px;border-radius:10px;background:#fdecec;color:#a32d2d;font-size:14px}a{color:#c62828;text-decoration:none}</style></head>\n<body><main><div class=\"card\"><div class=\"ic\">&#128274;</div><h1>دفتر أسواق طيبة</h1><div class=\"em\" dir=\"ltr\">__EMAIL__</div>\n<form id=\"f\"><label for=\"p1\">__TITLE__</label><input id=\"p1\" type=\"password\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\" dir=\"ltr\">\n<div id=\"c\" __HIDE__><label for=\"p2\">أعد كتابته للتأكيد</label><input id=\"p2\" type=\"password\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\" dir=\"ltr\"></div>\n<div class=\"n\" __HIDE__>4 أرقام + حرف إنجليزي كبير + حرف صغير (مثل 1234Ab)</div>\n<button type=\"submit\">دخول</button></form><div id=\"err\"></div>\n<button type=\"button\" id=\"fg\" __FG__ style=\"margin-top:10px;background:#fff;color:#0e5a3c;border:1.5px solid #0e5a3c\">نسيت الرقم السري</button>\n<div class=\"n\">مو حسابك؟ <a href=\"/logout\">تسجيل خروج</a></div></div></main>\n<script>var SET=__SET__,FG=false;document.getElementById('fg').onclick=function(){FG=SET=true;this.hidden=true;document.getElementById('c').hidden=false;var n=document.querySelectorAll('form .n');for(var i=0;i<n.length;i++)n[i].hidden=false;document.querySelector('label[for=p1]').textContent='اختر رقماً سرياً جديداً';document.getElementById('err').style.display='none';document.getElementById('p1').value='';document.getElementById('p1').focus()};document.getElementById('f').onsubmit=function(e){e.preventDefault();var a=document.getElementById('p1').value,b=document.getElementById('p2').value,er=document.getElementById('err');er.style.display='none';\nfunction bad(t){er.textContent=t;er.style.display='block'}\nif(!a)return bad('اكتب الرقم السري');\nif(SET){if(!/^(?=(?:\\D*\\d){4})(?=.*[A-Z])(?=.*[a-z])[A-Za-z0-9]{6,20}$/.test(a))return bad('لازم 4 أرقام وحرف كبير وحرف صغير');if(a!==b)return bad('الرقمين مو متطابقين')}\nfetch('/api/pin',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({pw:a,set:SET,forgot:FG})}).then(function(r){return r.json()}).then(function(j){if(j.ok){location.replace('/');return}\nbad(j.err==='locked'?'محاولات كثيرة غلط. جرّب بعد '+(j.min||15)+' دقيقة':j.err==='rule'?'لازم 4 أرقام وحرف كبير وحرف صغير':'الرقم السري غلط'+(j.left!=null?' — باقي '+j.left+' محاولات':''))}).catch(function(){bad('تعذّر الاتصال، حاول مرة ثانية')})}</script></body></html>\n";
// ---------- ledger password after Google sign-in (owner 23 Nov): per email, hashed in meta pin_<email>; a session is marked once it passes ----------
const PIN_RULE = /^(?=(?:\D*\d){4})(?=.*[A-Z])(?=.*[a-z])[A-Za-z0-9]{6,20}$/;
async function pinHash(email, pw, salt) { return sha("pin|" + salt + "|" + email + "|" + pw); }
async function pinGet(env, email) { const r = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind("pin_" + email).first(); return r ? JSON.parse(r.v) : null; }
function pinPage(me, set) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  return new Response(PIN_HTML.replace("__EMAIL__", esc(me.email)).replace("__TITLE__", set ? "اختر رقماً سرياً للدفتر" : "اكتب الرقم السري للدفتر").split("__HIDE__").join(set ? "" : "hidden").replace("__FG__", set ? "hidden" : "").replace("__SET__", set ? "true" : "false"), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
async function pinApi(env, req, me) {
  const o = await req.json().catch(() => ({})), pw = String(o.pw || ""), cur = await pinGet(env, me.email), now = Date.now();
  const t = cookie(req, "dsid"), hh = await sha("s|" + t);
  /* owner 2 Jan («حط نسيت كلمة المرور»): «نسيت الرقم السري» — a session that has just proved its e-mail with Google (and has not passed the number yet) may choose a new number */
  if (o.forgot && cur) {
    if (me.pinOk) return json({ ok: false, err: "no" });
    if (!PIN_RULE.test(pw)) return json({ ok: false, err: "rule" });
    const salt = rnd().slice(0, 16);
    await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + me.email, JSON.stringify({ salt, h: await pinHash(me.email, pw, salt), at: now, self: 1 })), env.DB.prepare("UPDATE sess SET pin=1 WHERE hh=?").bind(hh)]);
    return json({ ok: true });
  }
  if (!cur) {
    if (!PIN_RULE.test(pw)) return json({ ok: false, err: "rule" });
    const salt = rnd().slice(0, 16);
    await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + me.email, JSON.stringify({ salt, h: await pinHash(me.email, pw, salt), at: now })).run();
    await env.DB.prepare("UPDATE sess SET pin=1 WHERE hh=?").bind(hh).run();
    return json({ ok: true });
  }
  if (cur.lockUntil && cur.lockUntil > now) return json({ ok: false, err: "locked", min: Math.ceil((cur.lockUntil - now) / 60e3) });
  if (await pinHash(me.email, pw, cur.salt) === cur.h) {
    cur.fail = 0; delete cur.lockUntil;
    await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + me.email, JSON.stringify(cur)), env.DB.prepare("UPDATE sess SET pin=1 WHERE hh=?").bind(hh)]);
    return json({ ok: true });
  }
  cur.fail = (cur.fail || 0) + 1; let left = 5 - cur.fail;
  if (cur.fail >= 5) { cur.lockUntil = now + 15 * 60e3; cur.fail = 0; left = 0; }
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + me.email, JSON.stringify(cur)).run();
  return json({ ok: false, err: left ? "wrong" : "locked", left, min: 15 });
}

// ---------- the app page: the ledger's own HTML (copied from Claude) with the bridge script in front ----------
/* owner 30 Nov + 9 Dec: the browser's own refresh (pull-down) brings every user back to where he was — the same bottom section, the same tab and the same lit square of
   every squares row on screen (the owner's top row included), and the «تعديل الأسعار» / «خصومات الشركات» panel if it was open. What is kept is the place itself, read from the
   screen every moment (not the last tap): a square that only opens a panel is never replayed later in another place, and a section chosen from the bottom bar is kept like a tapped one.
   An invoice is not reopened by itself (owner 29 Nov: it waits in the list); the jard and the count right after an invoice come back by their own rule (while the jard is the
   screen that comes back, nothing under it is touched — a tap on the bottom bar would close it). The first tap ends the return. */
function __memTab() {
  try {
    var K = 'tabmem', nv = ((performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {}).type || '', mem = {};
    try { mem = JSON.parse(sessionStorage.getItem(K) || '{}') || {}; } catch (e) { }
    if (nv !== 'reload') { mem = {}; try { sessionStorage.setItem(K, '{}'); } catch (e) { } }
    var want = (nv === 'reload' && mem && mem.tab) ? mem : null, done = !want, last = want ? JSON.stringify(want) : '', hadCnt = false;
    try { hadCnt = !!localStorage.getItem('cntAfter'); } catch (e) { }
    try { var jo = JSON.parse(localStorage.getItem('jcOn') || 'null'); if (want && jo && Date.now() - (+jo.at || 0) < 6 * 3600e3) { want = null; done = true; } } catch (e) { }
    var $ = function (i) { return document.getElementById(i); };
    var shown = function (e) { return !!e && e.getClientRects().length > 0; };
    var own = function () { return typeof S !== 'undefined' && !!S.owner; };
    var NV = null;
    var rk = function (b) {
      var v = b.getAttribute('data-sxv'); if (v) return ['sxV', v];
      v = b.getAttribute('data-jx'); if (v) return ['sxV', 'jx:' + v];
      v = b.getAttribute('data-sx2') || b.getAttribute('data-sx3') || ''; var i = v.indexOf('|'); return i > 0 ? [v.slice(0, i), v.slice(i + 1)] : null;
    };
    var find = function (row, k) {
      if (row === 'sxV') return document.querySelector(k.indexOf('jx:') === 0 ? '#sxV [data-jx="' + k.slice(3) + '"]' : '#sxV [data-sxv="' + k + '"]');
      return document.querySelector('[data-sx2="' + row + '|' + k + '"],[data-sx3="' + row + '|' + k + '"]');
    };
    var navNow = function () {
      var c = document.body.classList;
      if (c.contains('nbOn')) return c.contains('nbI') ? '#itNavB' : c.contains('nbV') ? '#vNavB' : c.contains('nbM') ? '#moreNavB' : '[data-go="close"]';
      NV = NV || document.querySelector('nav.tabs'); if (!NV) return '';
      var L = NV.querySelectorAll('button[aria-selected="true"]'), o = [], i;
      for (i = 0; i < L.length; i++) if (shown(L[i])) o.push(L[i]);
      if (o.length !== 1) return '';
      return o[0].id ? '#' + o[0].id : (o[0].getAttribute('data-go') ? '[data-go="' + o[0].getAttribute('data-go') + '"]' : '');
    };
    var panNow = function () { var c = $('cdcV'), b = $('slpBox'); if (c && !c.hidden && shown(c)) return 'dsc'; if (b && !b.hidden && shown(b)) return 'sl'; return ''; };
    var snap = function () {
      if (typeof S === 'undefined' || !S.tab) return null;
      /* every squares row is a .sxSw box: only those are read (a search of the whole page cost 11 ms on a slow phone on the 20,000-element stock screen, this costs 0.02) */
      var rows = [], cnt = {}, C = document.getElementsByClassName('sxSw'), k, L, i, b, x;
      for (k = 0; k < C.length; k++) { L = C[k].getElementsByTagName('button'); for (i = 0; i < L.length; i++) { b = L[i]; if (b.classList.contains('ghost') || !shown(b)) continue; x = rk(b); if (!x || x[1].indexOf('nbx-') === 0) continue; cnt[x[0]] = (cnt[x[0]] || 0) + 1; rows.push(x); } }
      rows = rows.filter(function (y) { return cnt[y[0]] === 1; });
      return { tab: S.tab, nav: navNow(), rows: rows, pan: panNow() };
    };
    var rec = function () {
      if (!done || document.hidden || document.body.classList.contains('jcFull')) return;
      var s = snap(); if (!s) return; var j = JSON.stringify(s);
      if (j !== last) { last = j; try { sessionStorage.setItem(K, j); } catch (e) { } }
    };
    var iv = null, n = 0, st = 0, ri = 0, tr = 0, pass = 0, tAct = 0, t0 = 0, cl = 0, w0 = 0;
    var fin = function () { if (done) return; done = true; if (iv) clearInterval(iv); };
    setInterval(rec, 400);
    document.addEventListener('click', function (e) { if (!e.isTrusted) return; fin(); setTimeout(rec, 150); setTimeout(rec, 800); }, true);
    if (!want) return;
    var R = Array.isArray(want.rows) ? want.rows : [];
    iv = setInterval(function () {
      try {
        if (done) return; n++;
        if (n > 120) { fin(); return; }
        if (typeof S === 'undefined' || !S.db || !S.permsReady || typeof go !== 'function') return;
        var now = Date.now();
        if (st === 0) {
          /* «الراجحي» and «الشبكة» are added to the page a moment after it starts: going there earlier lands on the first tab */
          try { if (typeof TAB_OK !== 'undefined' && typeof TAB_OK[want.tab] !== 'function' && w0++ < 40) return; } catch (e) { }
          var nb = want.nav ? document.querySelector('nav.tabs ' + want.nav) : null;
          if (want.nav && !shown(nb) && tr++ < 16) return;
          st = 1; tr = 0; tAct = now;
          if (!own() && want.tab === 'rew') R = [];
          if (shown(nb) && navNow() !== want.nav) { nb.click(); return; }
          if (S.tab !== want.tab) go(want.tab);
          return;
        }
        if (document.body.classList.contains('jcFull')) { fin(); return; }
        if (now - tAct < 450) return;
        while (ri < R.length) {
          var b = find(R[ri][0], R[ri][1]);
          if (b && !b.classList.contains('ghost')) { ri++; t0 = 0; cl = 0; continue; }
          if (!t0) t0 = now;
          if (cl >= 3 || now - t0 > (pass ? 2000 : 6000)) { ri++; t0 = 0; cl = 0; continue; }
          if (b && shown(b)) { b.click(); cl++; tAct = now + 300; }
          return;
        }
        if (pass === 0) { pass = 1; ri = 0; t0 = 0; cl = 0; tAct = now + 250; return; }
        if (st === 1) { st = 2; if (S.tab !== want.tab) { go(want.tab); tAct = now; return; } }
        if (st === 2) {
          st = 3;
          if (want.pan && !hadCnt && !panNow()) {
            var q = null;
            if (want.pan === 'sl') q = own() ? find('sxV', 'q|sl') : document.querySelector('#sxCl [data-nbx="sl"]');
            else if (want.pan === 'dsc') q = own() ? find('sxV', 'x|dsc') : find('sxCl', 'dsc');
            if (q) q.click();
          }
        }
        fin();
      } catch (e) { }
    }, 250);
  } catch (e) { }
}
const MEM_TAB = '<script>(' + __memTab.toString() + ')();</script>';
let APPC = { v: 0, html: "" }; let APPMISS = [];
async function appPage(env) {
  const av = await env.DB.prepare("SELECT v FROM meta WHERE k='appv'").first(); if (!av) return null;
  const v = +av.v; if (APPC.v === v && APPC.html) return appServe(APPC.html);
  const r = await env.DB.prepare("SELECT txt FROM apphtml WHERE seq>=? AND seq<? ORDER BY seq").bind(v * 1000, v * 1000 + 1000).all();
  let html = (r.results || []).map(x => x.txt).join("");
  if (!html) return null;
  /* 3 Dec: the ledger page is patched once per version and kept (the ~100 replacements ran on every open); a new version rebuilds it */
  html = appBuild(html); APPC = { v, html }; try { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('pmiss',?)").bind(JSON.stringify({ v, at: Date.now(), m: APPMISS }).slice(0, 90000)).run(); } catch (e) { }
  return appServe(html);
}
function appBuild(html) {
  /* MADA_ON (owner 24 Nov): on the new server the mada slip is read (Gemini) and filled in; the cashier corrects it if wrong */
  html = html.replace("const r0=(dd[d]||{})[String(dv.n)],xr=(dd[d]||{})['x'+dv.n];", "const r0=(dd[d]||{})[String(dv.n)],xr0=(dd[d]||{})['x'+dv.n],pr0=(dd[d]||{})['p'+dv.n],xr=(Array.isArray(xr0)||Array.isArray(pr0))?[0,1,2].map(i=>(+(xr0||[])[i]||0)+(+(pr0||[])[i]||0)):undefined;");
  /* owner 27 Nov: red counter «طلبات لم تُفوتر» on the «طلبات الرابط» square (window.plUnCnt from posl.js) */
  html = html.replace("(x[1]==='net'&&window.netCnt&&window.netCnt()?' ('+window.netCnt()+')':'')", "(x[1]==='net'&&window.netCnt&&window.netCnt()?' ('+window.netCnt()+')':(x[1]==='plink'&&window.plUnCnt&&window.plUnCnt()?' ('+window.plUnCnt()+')':''))");
  /* owner 27 Nov («إذا كان الفرق فوق 3 يقول وش السبب، والفايض كذلك فوق 3»): the cashier is asked for a reason only when the shortage or surplus is above 3 riyals (owner-requested reasons still always ask) */
  for (const [x, y] of [["Math.abs(fd)>SL_MATCH&&!(c.note||'').trim()?{needReason", "Math.abs(fd)>3&&!(c.note||'').trim()?{needReason"], ["if(Math.abs(nd)>SL_MATCH&&ok!=='1')u.needReason", "if(Math.abs(nd)>3&&ok!=='1')u.needReason"], ["if(Math.abs(nd)>SL_MATCH){u.needReason", "if(Math.abs(nd)>3){u.needReason"], ["if(Math.abs(nd)<=SL_MATCH)upd.needReason=null;", "if(Math.abs(nd)<=3)upd.needReason=null;"], ["c&&!c.deleted&&c.needReason&&c.cashier===me", "c&&!c.deleted&&c.needReason&&(c.needReason.byOwner||Math.abs(+c.needReason.diff||0)>3)&&c.cashier===me"], ["N=L.filter(c=>c.needReason&&!(c.note||'').trim())", "N=L.filter(c=>c.needReason&&(c.needReason.byOwner||Math.abs(+c.needReason.diff||0)>3)&&!(c.note||'').trim())"]]) html = html.split(x).join(y);
  /* owner 30 Nov («ابنه»): «تعديل الأسعار» sits in الأصناف and needs no branch (the price is the same for sales and delivery); فوزي and محمد اليمني work on المبيعات only */
  for (const [x, y] of [["['فوزي'].indexOf(curCashier())>=0", "['فوزي','محمد اليمني'].indexOf(curCashier())>=0"], ["+wzBtn('💲 تعديل الأسعار من الفواتير','data-cwsl=\"1\"','p'):wzBtn(lbCount()", ":wzBtn(lbCount()"], ["+'<p class=\"small muted\">اختر الدرج أول.</p>')+(()=>{const n=cwXpList()", "+'<p class=\"small muted\">اختر الدرج أول.</p>')+wzBtn('💲 تعديل الأسعار من الفواتير','data-cwsl=\"1\"','p')+(()=>{const n=cwXpList()"]]) html = html.replace(x, y);
  /* owner 30 Nov: approvals list — paint the invoice-line crops lazily (see the comment inside), and a failed photo no longer leaves its callbacks hanging */
  /* 2 Dec: the owner's rewards breakdown has the same period list as the employee screen (and follows the month chosen at the top for «هذا الشهر») */
  html = html.split(String.raw`const seq=REW.oseq=(REW.oseq||0)+1;const ym=bizDayISO().slice(0,7),mr=rewMR(ym)`).join(String.raw`const seq=REW.oseq=(REW.oseq||0)+1;const ym=(S.month&&/^\d{4}-\d{2}$/.test(S.month)?S.month:bizDayISO().slice(0,7)),per=REW.per||'month',mr=(per==='month'?rewMR(ym):rewRange(per).cur)`).split(String.raw`let days;try{days=await rewMonth(ym)}`).join(String.raw`let days={};try{const ms=new Set();for(let d=a;d<=b;d=rewAddD(d,1))ms.add(d.slice(0,7));for(const m of ms)Object.assign(days,(await rewMonth(m))||{})}`).split(String.raw`📋 تفصيل المكافآت — '+esc(monthLabel(ym))`).join(String.raw`📋 تفصيل المكافآت — '+esc(per==='month'?monthLabel(ym):per==='custom'?a+' – '+b:rewRange(per).lbl)`).split(String.raw`<div id="rewOwn"></div>'}`).join(String.raw`<select id="rewPerSel" class="grpSel" aria-label="الفترة" style="width:100%;padding:8px 10px;font-size:16px;font-weight:700;border-radius:10px;margin:12px 0 8px">'+[['all','الكل'],['day','اليوم'],['yday','أمس'],['week','هذا الأسبوع'],['pweek','الأسبوع السابق'],['month','هذا الشهر'],['pmonth','الشهر السابق'],['year','هذه السنة'],['pyear','السنة السابقة'],['custom','تاريخ مخصص']].map(p=>'<option value="'+p[0]+'"'+((REW.per||'month')===p[0]?' selected':'')+'>'+p[1]+'</option>').join('')+'</select>'+(REW.per==='custom'?rewDmyHTML(rewRange('custom').cur):'')+'<div id="rewOwn"></div>'}`);
  html = html.replace("function fill(){T(function(){var els=document.querySelectorAll('#apCard canvas[data-apcv]');\n  Array.prototype.forEach.call(els,function(cv){if(cv.dataset.apdone==='1'&&cv.width>10)return;var p=parse(cv.getAttribute('data-apcv'));\n    loadImg(p.h,function(im){if(!document.body.contains(cv))return;draw(cv,im,p.x0-0.03,p.y0-0.006,p.x1+0.03,p.y1+0.006,900);cv.dataset.apdone='1'})})})}\nwindow.apCropFill=fill;", () => "/* owner 30 Nov («حل المشاكل جذرياً»): the approvals list has 300+ lines from 80 invoice photos (41 MB). The old code loaded and decoded ALL of them at once and kept every decoded photo in memory, so the phone hung and the crops stayed blank.\n   Now: only the lines near the screen, one photo at a time (all its lines together), and at most 2 decoded photos are kept. */\nvar FBUSY=0;function fnear(cv){var r=cv.getBoundingClientRect(),H=window.innerHeight||800;return r.bottom>-700&&r.top<H+700}\nfunction fill(){T(function(){if(FBUSY&&Date.now()-FBUSY<20000)return;\n  var els=[].slice.call(document.querySelectorAll('#apCard canvas[data-apcv]')).filter(function(cv){return !(cv.dataset.apdone==='1'&&cv.width>10)&&!(cv.dataset.aperr&&Date.now()-cv.dataset.aperr<20000)&&fnear(cv)});\n  if(!els.length)return;\n  var h=parse(els[0].getAttribute('data-apcv')).h,grp=els.filter(function(cv){return parse(cv.getAttribute('data-apcv')).h===h});\n  FBUSY=Date.now();\n  loadImg(h,function(im){\n    grp.forEach(function(cv){if(!im){cv.dataset.aperr=String(Date.now());return}var p=parse(cv.getAttribute('data-apcv'));if(!document.body.contains(cv))return;draw(cv,im,p.x0-0.03,p.y0-0.006,p.x1+0.03,p.y1+0.006,900);cv.dataset.apdone='1'});\n    var ks=Object.keys(IMG).filter(function(k){return IMG[k].ok});if(ks.length>2)ks.slice(0,ks.length-2).forEach(function(k){delete IMG[k]});\n    FBUSY=0;setTimeout(fill,30)})})}\nwindow.addEventListener('scroll',function(){try{later()}catch(e){}},{passive:true});\nwindow.apCropFill=fill;").replace("im.onerror=function(){delete IMG[h]};im.src='/_blob/'+h}", () => "im.onerror=function(){var c=e.cbs;e.cbs=[];delete IMG[h];c.forEach(function(f){try{f(null)}catch(x){}})};im.src='/_blob/'+h}");
  /* owner 30 Nov («ابنه»): «رقم جديد» button in the label list for items whose code is their name */
  html = html.replace("</label><button class=\"btn sm ghost\" type=\"button\" data-lbrm=\"", () => "</label>'+(/^\\d+$/.test(String(x.code))?'':'<button class=\"btn sm\" type=\"button\" data-lbnum=\"'+esc(x.id)+'\" style=\"white-space:nowrap\">رقم جديد</button>')+'<button class=\"btn sm ghost\" type=\"button\" data-lbrm=\"");
  html = html.replace("document.addEventListener('input',e=>{if(e.target.id==='lbQ')", () => "/* owner 30 Nov («ابنه» + «حلها»): an item whose Smart Life code is its NAME (no real barcode, e.g. «ملقاط شعر كبير صيني») gets a 6-digit shop number by itself as soon as it is in the label list (the «رقم جديد» button does the same on demand): it is added to the POS under that number and its label is rebuilt with it */\nasync function lbNumDo(id,ask){const x=(S.labels||[]).find(y=>y.id===id);if(!x||S.lbNumBusy)return false;\n  if(ask&&!await askYes('نعطي «'+x.name+'» رقم باركود جديد؟ يُضاف للكاشير بالرقم الجديد، ويتجهز ملصقه.','نعم','لا'))return false;\n  S.lbNumBusy=1;const TR=S.lbNumTry=S.lbNumTry||{};TR[id]=(TR[id]||0)+1;\n  try{const code=await wzFreeCodeA();if(!/^5\\d{5}$/.test(code))throw new Error('code '+code);\n    const p=(S.cat||[]).find(y=>y.code===x.code)||{},price=+(x.price>0?x.price:(p.sid?p.price:p.dprice))||0,cost=+(p.sid?p.cost:p.dcost)||0;if(!(price>0))throw new Error('price');\n    await addSlq({invId:'',sup:'رقم باركود جديد',kind:'add',cashier:curCashier()||S.myName||'',status:S.owner?'pending':'await',items:[{code,add:true,name:'',newName:x.name,newCost:cost,newPrice:price,sid:0,did:0,oldCost:null,oldPrice:null,noExp:true,invName:'رقم جديد لصنف باركوده اسمه'}]});\n    await S.db.doc('labels/l'+code).set({code,name:x.name,price,n:x.n||1,by:x.by||curCashier()||S.myName||'',at:Date.now(),done:false});\n    await S.db.doc('labels/'+id).delete();\n    try{diag({stage:'lbNumOk',code})}catch(e){}\n    toast('✓ «'+x.name+'» صار باركوده '+code+' — اطبع ملصقه');return true}\n  catch(err){try{diag({stage:'lbNumErr',id,e:String(err&&err.message||err).slice(0,100)})}catch(e){}if(ask)toast('⚠️ ما تم — '+(err&&err.message==='price'?'الصنف بلا سعر':'حاول مرة ثانية'));return false}\n  finally{S.lbNumBusy=0}}\ndocument.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-lbnum]');if(!b||b.dataset.busy)return;{const lb=(S.labels||[]).find(y=>y.id===b.dataset.lbnum),mu=lb&&/^(\\d{5,})-u\\d+$/.exec(String(lb.code));if(mu){toast('الصنف موجود وباركوده '+mu[1]+' — استخدمه، ما يحتاج رقم جديد');return}if(!S.owner){toast('رقم باركود جديد ما يتسوى إلا بموافقة المالك');return}}b.dataset.busy='1';b.textContent='⏳';const ok=await lbNumDo(b.dataset.lbnum,true);if(!ok){b.dataset.busy='';b.textContent='رقم جديد'}},true);\nsetInterval(()=>{try{if(S.lbNumBusy||!S.db||!Array.isArray(S.labels)||document.visibilityState!=='visible')return;if(!S.owner&&typeof whoFresh==='function'&&!whoFresh())return;const TR=S.lbNumTry||{},x=S.labels.find(y=>y&&y.code&&!/^\\d+$/.test(String(y.code))&&(TR[y.id]||0)<3);/* owner 30 Dec («لا تنشأ صنف جديد الا موافقتي»): no number is made by itself any more (a label of a unit of an item, code «…-u07», was taken for an item with no barcode and got a new item: 500087 for the eggs) */if(false&&x)lbNumDo(x.id,false)}catch(e){}},4000);\ndocument.addEventListener('input',e=>{if(e.target.id==='lbQ')");
  /* owner 30 Nov («ما في تقييد بالفرع» + «أضف عهدة عاصف مبيعات لعاصف توصيل»): every open float is offered to any cashier whatever his shift (the list was filtered by shift, which is why عاصف مبيعات's 235 was stuck); a float marked leaveFor{cashier,shift} is added by itself to that cashier's float at closing and is taken with it */
  for (const [x, y] of [
    ["fl=openFloats().filter(c=>S.owner||!sh0||!c.shift||c.shift===sh0);", "fl0=openFloats(),mineF=floatMine(),fl=(!S.owner&&mineF.length)?[mineF[0]]:fl0;"],
    ["else if(v.startsWith('c:')){const c=FSRC().find(x=>x.id===v.slice(2));$('cFloat').value=c?c.leave:''}", "else if(v.startsWith('c:')){const c=FSRC().find(x=>x.id===v.slice(2)),ex=floatExtras(v.slice(2)),all=[c].concat(ex).filter(Boolean),sm=r2(all.reduce((a,z)=>a+(+z.leave||0),0));$('cFloat').value=c?sm:'';if(!S.owner&&floatMine().length){$('cFloatSel').style.display='none';$('cFloatNote').textContent='العهد المستلمة: '+all.map(z=>fmt(z.leave)+' من '+z.cashier+(z.shift?' ('+z.shift+')':'')).join(' + ')+(all.length>1?' = '+fmt(sm):'');$('cFloatNote').hidden=false}else $('cFloatSel').style.display=''}"],
    ["function syncFloat(){", "function floatMine(){const sh=($('cShift')||{}).value||'',cs=curCashier();return openFloats().filter(c=>c.leaveFor&&c.leaveFor.cashier===cs&&c.leaveFor.shift===sh)}\nfunction floatExtras(mainId){return floatMine().filter(c=>c.id!==mainId)}\nfunction syncFloat(){"],
    ["floatFrom:fsel.startsWith('c:')?fsel.slice(2):null,added:v.added", "floatFrom:fsel.startsWith('c:')?fsel.slice(2):null,floatExtra:fsel.startsWith('c:')?floatExtras(fsel.slice(2)).map(z=>z.id):[],added:v.added"],
    ["if(rec.floatFrom){const src=FSRC().find(x=>x.id===rec.floatFrom);L.push(['months/'+((src&&src.date)||date).slice(0,7)+'/closings/'+rec.floatFrom,{leaveTaken:ref.id,leaveTakenBy:cashier,leaveHeld:null}])}", "if(rec.floatFrom){const src=FSRC().find(x=>x.id===rec.floatFrom);L.push(['months/'+((src&&src.date)||date).slice(0,7)+'/closings/'+rec.floatFrom,{leaveTaken:ref.id,leaveTakenBy:cashier,leaveHeld:null}])} if(Array.isArray(rec.floatExtra))for(const xid of rec.floatExtra){const s0=FSRC().find(x=>x.id===xid);L.push(['months/'+((s0&&s0.date)||date).slice(0,7)+'/closings/'+xid,{leaveTaken:ref.id,leaveTakenBy:cashier,leaveHeld:null}])}"],
    ["update({leaveTaken:null,leaveTakenBy:null})}catch(e){}}", "update({leaveTaken:null,leaveTakenBy:null})}catch(e){}} if(delC&&Array.isArray(delC.floatExtra))for(const xid of delC.floatExtra){const s0=FSRC().find(x=>x.id===xid);try{await S.db.doc('months/'+((s0&&s0.date)||delC.date).slice(0,7)+'/closings/'+xid).update({leaveTaken:null,leaveTakenBy:null})}catch(e){}}"],
    ["ne(c.float,by[c.floatFrom].leave)", "ne(c.float,(+by[c.floatFrom].leave||0)+(c.floatExtra||[]).reduce((a,id)=>a+(by[id]?+by[id].leave||0:0),0))"],
    ["by[c.leaveTaken].floatFrom!==c.id)add('chain3'", "by[c.leaveTaken].floatFrom!==c.id&&!(by[c.leaveTaken].floatExtra||[]).includes(c.id))add('chain3'"]
  ]) html = html.replace(x, () => y);
  /* owner 30 Nov («ايه ابنه»): in an unreceived float's line (owner only) a button «تغيير المستلم / فكّ الربط» opens a small inline picker: the receiver (cashier + shift) or no receiver */
  for (const [x, y] of [
    ["' <small class=\"muted\">(لم تُستلم بعد)</small>'", "' <small class=\"muted\">(لم تُستلم بعد'+(c.leaveFor?' — مخصصة لـ '+esc(c.leaveFor.cashier+' '+c.leaveFor.shift):'')+')</small>'+(S.owner?' <button class=\"btn sm ghost\" type=\"button\" data-lvo=\"'+esc(c.id)+'\" data-lvd=\"'+esc(c.date)+'\">تغيير المستلم / فكّ الربط</button>':'')"],
    ["document.addEventListener('input',e=>{if(e.target.id==='lbQ')", "document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-lvo]');if(!b)return;e.stopImmediatePropagation();e.preventDefault();const path='months/'+String(b.dataset.lvd).slice(0,7)+'/closings/'+b.dataset.lvo,opts=['أحمد','عاصف','فوزي','محمد اليمني'].flatMap(n=>['مبيعات','توصيل'].map(s=>n+'|'+s)),box=document.createElement('span');box.innerHTML='<select>'+opts.map(o=>'<option value=\"'+o+'\">'+o.replace('|',' ')+'</option>').join('')+'</select> <button class=\"btn sm\" type=\"button\" data-lvs=\"1\">حفظ</button> <button class=\"btn sm ghost\" type=\"button\" data-lvs=\"0\">فكّ الربط</button>';b.replaceWith(box);box.addEventListener('click',async ev=>{const z=ev.target.closest('button');if(!z)return;z.disabled=true;try{const v=z.dataset.lvs==='1'?box.querySelector('select').value.split('|'):null;await S.db.doc(path).update({leaveFor:v?{cashier:v[0],shift:v[1]}:null});toast(v?'تم التخصيص':'تم فكّ الربط');box.textContent='✓ تم'}catch(err){z.disabled=false;toast('⚠️ ما تم — حاول مرة ثانية')}})},true);\ndocument.addEventListener('input',e=>{if(e.target.id==='lbQ')"]
  ]) html = html.replace(x, () => y);
  /* owner 30 Nov: the receipt's WhatsApp text is five searchable lines (date, operation, amount, customer, cashier) */
  html = html.replace("const txt='سند قبض نقدي من أسواق طيبة — '+d.cust+' — '+fmt(d.amount)+' ريال — '+rcptNo(d.id);", () => "const ry0=new Date((+d.at||Date.now())+10800000),txt='التاريخ: '+String(d.date||'').split('-').reverse().join('/')+' '+String(ry0.getUTCHours()).padStart(2,'0')+':'+String(ry0.getUTCMinutes()).padStart(2,'0')+'\\nالعملية: سند قبض نقدي (سداد حساب آجل)\\nالمبلغ: '+fmt(d.amount)+' ريال\\nالزبون: '+(d.cust||'')+'\\nالكاشير: '+(d.cashier||'');");
  /* owner 30 Nov: the receipt is sent as a plain picture, with no text under it */
  for (const [x, y] of [["const pdf=jpegToPDF(bytes,c.width,c.height);return new File([pdf],", "return new File([bytes],"], ["+'.pdf',{type:'application/pdf'})}", "+'.jpg',{type:'image/jpeg'})}"], ["await navigator.share({files:[file],title:'سند قبض '+rcptNo(d.id),text:txt});", "await navigator.share({files:[file],text:txt});"], ["📄 أرسل الإيصال PDF للعميل (واتساب)", "📄 أرسل الإيصال للعميل (واتساب)"], ["📄 الإيصال PDF (أرسله)", "📄 الإيصال (أرسله)"]]) html = html.replace(x, () => y);
  /* owner 30 Nov («ابنه»): his top squares follow the cashier's grouping (الدرج · الأصناف · الموردون والمصروفات); «تعديل الأسعار» moves out of the drawer menu into a square between the item squares. Nothing removed, staff screen untouched. */
  for (const [x, y] of [["['h','prices','الأسعار'],['h','new','الجديد']];\nvar LR=", "['h','prices','الأسعار'],['h','new','الجديد'],['q','sl','تعديل الأسعار']];\nvar LR="], ["else if(ty==='x'){if(k==='dsc'&&typeof cdcOpen==='function')cdcOpen()}", "else if(ty==='q'){SET=false;if(S.tab!=='close')go('close');waitClick('#cwMenu [data-cwsl]')}\n else if(ty==='x'){if(k==='dsc'&&typeof cdcOpen==='function')cdcOpen()}"], ["st.textContent='body.sxOwn .supexpSw{display:none!important}", "st.textContent='body.sxOwn #cwMenu [data-cwsl]{display:none!important}#sxV>*{order:20}#sxV [data-sxv=\"h|sales\"]{order:1}#sxV [data-sxv=\"c|drw\"]{order:2}#sxV [data-sxv=\"c|mon\"]{order:3}#sxV [data-sxv=\"h|rcpt\"]{order:4}#sxV [data-sxv=\"q|sl\"]{order:6}#sxV [data-sxv=\"h|expiry\"]{order:7}#sxV [data-sxv=\"c|sk\"]{order:8}#sxV [data-sxv=\"h|new\"]{order:9}#sxV [data-sxv=\"h|prices\"]{order:9}#sxV [data-sxv=\"t|sup\"]{order:10}#sxV [data-sxv=\"t|exp\"]{order:11}#sxV [data-sxv=\"x|dsc\"]{order:12}#sxV [data-jcsq]{order:5}#sxV [data-jx=\"z\"]{order:13}body.sxOwn .supexpSw{display:none!important}"]]) html = html.replace(x, () => y);
  /* owner 30 Nov («ابنه»): الموازنات — قائمة الكاشير بجانب قائمة الوقت، وسطر مجموع العجز/الفايض للنتيجة المفلترة؛ وقت الحفظ في سطر الموازنة (عرض المالك فقط) */
  /* 9 Dec: the pair that added the save time to the cashier's read-only rows (clRoRow) was never live — in the deployed worker it sat inside the previous pair since 30 Nov, so it was skipped; removed here too (the cashier's rows stay as they are) */
  for (const [x, y] of [["box.innerHTML='<select id=\"clPerSel\"", "box.innerHTML='<div class=\"small muted\" style=\"margin:0 0 4px\">الوقت</div><select id=\"clPerSel\""], ["</select><div id=\"clPerCus\"", "</select><div class=\"small muted\" style=\"margin:0 0 4px\">الكاشير</div><select id=\"clWhoSel\" style=\"width:100%;margin-bottom:6px\"></select><div id=\"clPerCus\""], ["const se=$('clPerSel');if(se&&se.value!==per)se.value=per;", "const se=$('clPerSel');if(se&&se.value!==per)se.value=per;\n  {const ws=$('clWhoSel');if(ws){const ks=[...new Set(list.map(c=>(c.cashier||'')+'|'+(c.shift||'')))].sort((a,b)=>a.localeCompare(b,'ar')),sg=ks.join('~');if(ws.dataset.sig!==sg){ws.dataset.sig=sg;ws.innerHTML='<option value=\"\">الكل</option>'+ks.map(k=>'<option value=\"'+esc(k)+'\">'+esc(k.replace('|',' · '))+'</option>').join('')}const who=ks.includes(S.clWho)?S.clWho:'';ws.value=who;if(who)list=list.filter(c=>((c.cashier||'')+'|'+(c.shift||''))===who)}}"], ["if(t&&(t.id==='clPerSel'||/^cl[FT][DMY]$/.test(t.id||''))){if(t.id==='clPerSel')S.clPer=t.value;else{", "if(t&&(t.id==='clPerSel'||t.id==='clWhoSel'||/^cl[FT][DMY]$/.test(t.id||''))){if(t.id==='clWhoSel')S.clWho=t.value;else if(t.id==='clPerSel')S.clPer=t.value;else{"], ["if(sm)sm.textContent=(S.clWait&&ro?'⏳ يحمّل الأشهر… · ':'')+list.length+' موازنة'+(sh>0.004?' · عجز '+fmt(r2(sh)):'')+(su>0.004?' · فايض '+fmt(r2(su)):'');", "if(sm)sm.innerHTML=(S.clWait&&ro?'⏳ يحمّل الأشهر… · ':'')+list.length+' موازنة · <b style=\"color:var(--bad)\">مجموع العجز '+fmt(r2(sh))+'</b>'+(su>0.004?' · <b style=\"color:var(--good)\">مجموع الفايض '+fmt(r2(su))+'</b>':'');"], ["<span class=\"tag\">'+dayLabel(c.date)+' · عهدة '+fmt(c.float)", "<span class=\"tag\">'+dayLabel(c.date)+(S.owner&&c.at?' · '+tm(c.at):'')+' · عهدة '+fmt(c.float)"]]) html = html.replace(x, () => y);
  /* owner 30 Nov («ابنه»): الكاشير لا يرى العجز الحقيقي الإجمالي — فرق النقد وفرق الشبكة كلٌّ تحته أسبابه (اختيار متعدد) في صفحة واحدة؛ المالك بلا تغيير */
  for (const [x, y] of [["$('cResBody').innerHTML='<div class=\"calc\"><div class=\"row\"><span>المجموع النقدي في سمارت لايف</span>", "$('cResBody').innerHTML=clRsHead(rec)+'<div class=\"calc\"><div class=\"row\"><span>المجموع النقدي في سمارت لايف</span>"], ["diffPill(rec.cashDiff)+'</div><hr", "diffPill(rec.cashDiff)+'</div>'+clRsG(rec,'cash')+'<hr"], ["diffPill(rec.cardDiff)+'</div><hr style=\"border:0;border-top:1px dashed var(--line);margin:4px 0;width:100%\"><div class=\"row\"><span><b>العجز الحقيقي</b> <small class=\"muted\">(النقد + الشبكة)</small></span>'+diffPill(rec.diff)+'</div></div>'+clResLine(rec);", "diffPill(rec.cardDiff)+'</div>'+clRsG(rec,'card')+(S.owner?'<hr style=\"border:0;border-top:1px dashed var(--line);margin:4px 0;width:100%\"><div class=\"row\"><span><b>العجز الحقيقي</b> <small class=\"muted\">(النقد + الشبكة)</small></span>'+diffPill(rec.diff)+'</div>':'')+'</div>'+clResLine(rec);"], ["$('cReasonWrap').hidden=$('cReasonSave').hidden=Math.abs(rec.diff)<0.01||!!rec.slPending;$('cReason').value='';", "{const nz=!(Math.abs(rec.diff)<0.01||rec.slPending);$('cReasonSave').hidden=!nz;$('cReasonWrap').hidden=!nz||!S.owner}$('cReason').value='';"], ["const n=$('cReason').value.trim();if(!n||!S.lastClose)return;", "let n=$('cReason').value.trim();if(!S.owner){const q=clRsText();if(q===false)return toast('اختر سبب كل فرق');n=q}if(!n||!S.lastClose)return;"], ["function clResLine(rec){", "function clRsSty(on){return 'padding:8px 12px;border-radius:10px;font:inherit;font-size:.95em;border:1px solid '+(on?'var(--brand)':'var(--line)')+';background:'+(on?'var(--brand)':'transparent')+';color:'+(on?'#fff':'inherit')}\nfunction clRsOpt(g){return g==='cash'?['غلط في الباقي','مصروف ما سجلته','أخذت من الدرج','نقد دخل ما سجلته','ما أدري']:['عملية ما سجلتها بالنظام','سجلت الشبكة بدل النقد','تحويل ما سجلته','ما أدري']}\nfunction clRsHead(rec){if(S.owner||rec.slPending)return '';const p=[],a=+rec.cashDiff||0,b=+rec.cardDiff||0;if(Math.abs(a)>=0.01)p.push((a<0?'عجز':'فايض')+' نقد');if(Math.abs(b)>=0.01)p.push((b<0?'عجز':'فايض')+' شبكة');return '<div style=\"font-weight:800;font-size:1.1em;margin-bottom:8px\">'+(p.length?'عندك '+(p.length>1?p[0]+' و'+p[1]:p[0]):'موازنتك مطابقة')+'</div>'}\nfunction clRsG(rec,g){if(S.owner||rec.slPending)return '';const d=+(g==='cash'?rec.cashDiff:rec.cardDiff)||0;if(Math.abs(d)<0.01)return '';return '<div class=\"rsg\" data-g=\"'+g+'\" style=\"width:100%;margin:6px 0 8px\"><div class=\"small muted\" style=\"margin-bottom:6px\">وش السبب؟ (تقدر تختار أكثر من سبب)</div><div style=\"display:flex;flex-wrap:wrap;gap:6px\">'+clRsOpt(g).map(t=>'<button type=\"button\" class=\"rsc\" data-t=\"'+esc(t)+'\" style=\"'+clRsSty(false)+'\">'+esc(t)+'</button>').join('')+'</div></div>'}\nfunction clRsText(){const gs=[...document.querySelectorAll('#cResBody .rsg')];if(!gs.length)return false;const out=[];for(const g of gs){const sel=[...g.querySelectorAll('.rsc')].filter(x=>x.dataset.on==='1').map(x=>x.dataset.t);if(!sel.length)return false;out.push((g.dataset.g==='cash'?'النقد: ':'الشبكة: ')+sel.join('، '))}return out.join(' · ')}\ndocument.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.rsc');if(!b)return;b.dataset.on=b.dataset.on==='1'?'':'1';b.style.cssText=clRsSty(b.dataset.on==='1')});\nfunction clResLine(rec){"], ["+'<div class=\"row\"><span><b>العجز الحقيقي</b></span>'+diffPill(k.diff)+'</div>'+R('السبب',", "+(S.owner?'<div class=\"row\"><span><b>العجز الحقيقي</b></span>'+diffPill(k.diff)+'</div>':'')+R('السبب',"], [":diffPill(k.diff))+snapPill('cls',c.id)", ":(S.owner?diffPill(k.diff):''))+snapPill('cls',c.id)"], ["+'</span></div>'+diffPill(k.diff)+netChkLine(c)+'</li>'}", "+'</span></div>'+(S.owner?diffPill(k.diff):'')+netChkLine(c)+'</li>'}"]]) html = html.replace(x, () => y);
  /* owner 1 Dec («ابنه»): سطر المرتجعات وعددها في نتيجة الموازنة وتفاصيلها مثل الفواتير (من نقاط البيع) */
  for (const [x, y] of [["+fmt(rec.invoices)+'</b></div>'+(rec.refunds?", "+fmt(rec.invoices)+'</b></div>'+clRetRow(rec)+(rec.refunds?"], ["R('− الفواتير النقدية ('+(c.invoiceCount||0)+')',fmt(c.invoices))+R('= الباقي'", "R('− الفواتير النقدية ('+(c.invoiceCount||0)+')',fmt(c.invoices))+(c.pos&&c.pos.exp&&+c.pos.exp.rn>0?R('<small>منها مرتجعات ('+c.pos.exp.rn+') مخصومة من المبيعات</small>',fmt(Math.abs(+c.pos.exp.ret||0))):'')+R('= الباقي'"], ["function clRsSty(on){", "function clRetRow(c){const e=c&&c.pos&&c.pos.exp;if(!e||!(+e.rn>0))return '';return '<div class=\"row small\"><span>منها مرتجعات ('+e.rn+') مخصومة من المبيعات</span><b class=\"num\">'+fmt(Math.abs(+e.ret||0))+'</b></div>'}\nfunction clRsSty(on){"]]) html = html.replace(x, () => y);
  /* owner 1 Dec: «العجوزات (الحقيقي)» لا تظهر في رسالة الموازنة عند الكاشير (تبقى عند المالك) */
  for (const [x, y] of [["'العجوزات'+(c.cardDiff!=null?' (الحقيقي)':'')+': '+dTxt(d),'السبب: '", "(S.owner?'العجوزات'+(c.cardDiff!=null?' (الحقيقي)':'')+': '+dTxt(d):''),'السبب: '"]]) html = html.replace(x, () => y);
  /* owner 1 Dec: no «السحب الآلي» line in the closings list */
  html = html.replace("+l1+l2+", () => "+l2+");
  /* owner 1 Dec: سطر المرتجعات يظهر أيضاً في رسالة الموازنة (واتساب وملفها) — كان في شاشة النتيجة وتفاصيل الموازنة فقط */
  html = html.replace("'الفواتير النقدية: '+fmt(c.invoices)+(c.invoiceCount?' ('+c.invoiceCount+')':''),", () => "'الفواتير النقدية: '+fmt(c.invoices)+(c.invoiceCount?' ('+c.invoiceCount+')':''),(c.pos&&c.pos.exp&&+c.pos.exp.rn>0?'المرتجعات ('+c.pos.exp.rn+'): '+fmt(Math.abs(+c.pos.exp.ret||0)):''),");
  /* owner 1 Dec: the product photo a cashier took (valid for a year) is shown to the cashier too on the photo-confirm screen, not only to the owner */
  html = html.replace("function cphHTML(c){try{if(typeof S!=='undefined'&&!S.owner)return ''}catch(e){}return '<span", () => "function cphHTML(c){return '<span");
  /* owner 1 Dec: the PIN is checked on the server (the stored hash never reaches the phone); after a correct PIN the employee's own payouts are reloaded */
  html = html.replace("async function rewCheck(emp,pin){const h=REW.pins[emp];if(!h)return false;return String(h).indexOf('v2:')===0?(await rewSha(emp+'|'+pin))===h:(await rewSha1(emp+'|'+pin))===h}", () => "async function rewCheck(emp,pin){const h=REW.pins[emp];if(!h)return false;const x=String(h).indexOf('v2:')===0?(await rewSha(emp+'|'+pin)):(await rewSha1(emp+'|'+pin));if(S.owner)return x===h;try{const r=await fetch('/api/rewcheck',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({emp:emp,h:x})});const j=await r.json();return !!(j&&j.ok)}catch(e){return false}}");
  html = html.replace("if(await rewCheck(emp,pin)){rewBadSet(emp,{n:0,until:0});REW.msg='';REW.pw='';", () => "if(await rewCheck(emp,pin)){rewBadSet(emp,{n:0,until:0});REW.msg='';REW.pw='';if(!S.owner){try{await rewInit()}catch(e){}}");
  html = html.replace("if(REW.pins&&REW.pins[n]===h)return true;return (await rewOldGet(n)).includes(h)}catch(e){return false}}", () => "if(!S.owner){const r=await fetch('/api/rewold',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({emp:n,h:h})});const j=await r.json();return !!(j&&j.used)}if(REW.pins&&REW.pins[n]===h)return true;return (await rewOldGet(n)).includes(h)}catch(e){return false}}");
  /* owner 1 Dec: every invoice / cash-in / expense / supplier payment that has a photo is sent to WhatsApp as the PHOTO together with its text in one share (a text-only link let the cashier change the text or skip the picture); the manual «save the photo» step is gone */
  for (const [x, y] of [["$('waPhoto').hidden=!(ph.length&&S.downloads);", "$('waPhoto').hidden=true;"],
    ["if(ph.length&&S.downloads){$('waGo').textContent='٢- '+$('waGo').textContent;$('waSub').textContent+=' ثم أرفق الصورة من 📎 ← المعرض قبل الإرسال.'}", "if(ph.length){$('waGo').textContent+=' (صورة ومعها الرسالة)';$('waSub').textContent='إرسال الفاتورة إلزامي. تنفتح مشاركة الجوال بالصورة ومعها الرسالة؛ اختر الواتساب ثم القروب واضغط إرسال.'}"],
    ["const x=curPend;if(x&&x.kind==='close'&&window.clShareImg){ev.preventDefault();if(!(await window.clShareImg(x.c)))return}", "const x=curPend;if(x&&x.kind==='close'&&window.clShareImg){ev.preventDefault();if(!(await window.clShareImg(x.c)))return}\n  else if(x&&x.kind==='inv'){const ph=Array.isArray(x.photo)?x.photo:(x.photo?[x.photo]:[]);if(ph.length){ev.preventDefault();let fs=x.__fs||[];if(!fs.length){try{fs=await Promise.all(ph.map(async(id,i)=>{const r=await fetch('/_blob/'+id,{credentials:'same-origin'});if(!r.ok)throw 0;const b=await r.blob();const ty=b.type||'image/jpeg';return new File([b],'invoice'+(i+1)+'.'+(ty.indexOf('pdf')>=0?'pdf':ty.indexOf('png')>=0?'png':'jpg'),{type:ty})}));x.__fs=fs}catch(e){toast('ما قدرت أجهّز صورة الفاتورة، جرّب مرة ثانية');return}}if(navigator.canShare&&navigator.canShare({files:fs})){try{await navigator.share({files:fs,text:x.text})}catch(e2){if(!(e2&&e2.name==='AbortError'))toast('اضغط الإرسال مرة ثانية');return}}else{try{window.open($('waGo').href,'_blank')}catch(e3){}}}}"]
  ]) html = html.replace(x, () => y);
  /* owner 1 Dec («ابنه»): «إعادة عد النقد» — الكاشير يعيد عدّ النقد المتروك فقط عند عجز النقد، خلال 12 ساعة من الإقفال؛ الفايض والمطابق مقفل (يتم في /api/recount) */
  for (const [x, y] of [["clRsG(rec,'cash')+'<hr", "clRsG(rec,'cash')+clRcBox(rec,S.lastClose&&S.lastClose.id)+'<hr"], ["function clRsSty(on){", "function clRcBox(c,id){try{if(S.owner||!c||c.cashDiff==null||+c.cashDiff>-0.01||c.slPending)return '';id=id||c.id;if(!id)return '';if(Date.now()-(+c.at||Date.now())>43200000)return '';return '<div class=\"rcbox\" data-rcid=\"'+esc(id)+'\" style=\"width:100%;margin:6px 0\"><button type=\"button\" class=\"btn sm ghost\" data-rcopen=\"1\">إعادة عد النقد</button><div class=\"rcf\" hidden style=\"margin-top:6px\"><div class=\"small muted\" style=\"margin-bottom:4px\">عدّ النقد اللي تركته في الدرج مرة ثانية واكتب المبلغ</div><div style=\"display:flex;gap:6px\"><input type=\"text\" inputmode=\"decimal\" class=\"rcv\" placeholder=\"النقد بعد العد\" style=\"flex:1\"><button type=\"button\" class=\"btn sm\" data-rcsave=\"1\">حفظ العد</button></div><div class=\"small rcm\" style=\"margin-top:4px\"></div></div></div>'}catch(e){return ''}}\ndocument.addEventListener('click',async e=>{const t=e.target.closest&&e.target.closest('[data-rcopen],[data-rcsave]');if(!t)return;const bx=t.closest('.rcbox');if(!bx)return;if(t.dataset.rcopen){const f=bx.querySelector('.rcf');f.hidden=!f.hidden;return}\nconst inp=bx.querySelector('.rcv'),m=bx.querySelector('.rcm'),v=toNum(inp.value);if(inp.value.trim()===''||!(v>=0)){m.textContent='اكتب المبلغ بعد العد';return}t.disabled=true;\ntry{const r=await fetch('/api/recount',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:bx.dataset.rcid,counted:v})});const j=await r.json().catch(()=>({}));\nif(j.ok){toast('✓ انحفظ العد الجديد');if(j.locked){bx.innerHTML='<div class=\"small\" style=\"font-weight:800;color:var(--good)\">✓ انحفظ العد الجديد</div>'}else{m.innerHTML='✓ انحفظ العد · فرق النقد الآن '+diffPill(j.cashDiff);inp.value='';t.disabled=false}}\nelse{t.disabled=false;m.textContent=j.err==='locked'?'ما عاد يمكن إعادة العد':j.err==='late'?'انتهت مهلة إعادة العد (12 ساعة)':j.err==='same'?'نفس العدد السابق':'ما انحفظ — حاول مرة ثانية'}}catch(x){t.disabled=false;m.textContent='ما انحفظ — تأكد من الاتصال'}});\nfunction clRsSty(on){"], ["+R('المحاسب',esc(c.cashier)+(c.shift?' ('+esc(c.shift)+')':''))", "+clRcBox(c,c.id)+R('المحاسب',esc(c.cashier)+(c.shift?' ('+esc(c.shift)+')':''))"]]) html = html.replace(x, () => y);
  /* owner 1 Dec («ابنه»): لا يُسجَّل صنف موجود من جديد — يظهر للكاشير «في صنف مثله»؛ وأصناف «تالف» لا تُربط بفاتورة */
  for (const [x, y] of [["function slSetBc(x,code,part,silent){", "function slSimItem(x){try{const tk=s=>String(s||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ً-ٟ]/g,'').replace(/[^؀-ۿa-z0-9 ]/g,' ').split(/\\s+/).filter(w=>w.length>1&&!/^\\d+$/.test(w));const a=tk((typeof slInvName==='function'?slInvName(x):'')||x.newName||'');if(a.length<2)return null;let best=null,bs=0;for(const p of (S.cat||[])){const b=tk(p.name);if(b.length<2)continue;const c=a.filter(w=>b.includes(w)).length,sc=c/Math.min(a.length,b.length);if(c>=2&&sc>=0.75&&sc>bs){bs=sc;best=p}}return best}catch(e){return null}}\nfunction slSetBc(x,code,part,silent){"], ["try{const k=slBc(code),pa=(S.slqAll||[])", "try{if(part!=='w'){const sm=slSimItem(x);if(sm){T('⚠️ في صنف مثله: «'+sm.name+'» — إذا هو نفسه امسح باركوده بدل ما تضيفه جديد');return false}}}catch(e){}try{const k=slBc(code),pa=(S.slqAll||[])"], ["const p=hit[0];const used=(S.slp&&S.slp.items||[]).find(", "const p=hit[0];if(/^[تالف0-9 ]+$/.test(String(p.name||'').trim())&&/ت/.test(p.name)&&/ف/.test(p.name)){T('⛔ هذا صنف تالف — ما ينربط بفاتورة');return false}const used=(S.slp&&S.slp.items||[]).find("]]) html = html.replace(x, () => y);
  /* owner 3 Dec («ليش ما تطلع دوارة»): كل «⏳» كانت تظهر مكان التحميل صارت دوارة حقيقية */
  html = html.replace("#fPay.auto .autoF{display:none!important}", () => "#fPay.auto .autoF{display:none!important}.spn{display:inline-block;width:1.05em;height:1.05em;border:2.5px solid #d4dcd7;border-top-color:var(--brand,#1d7a46);border-radius:50%;animation:spnR .8s linear infinite;vertical-align:-3px;margin-inline-end:6px}@keyframes spnR{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.spn{animation-duration:2s}}");
  for (const [x, y] of [['<p class="small muted">⏳</p>', '<p class="small muted" style="text-align:center;padding:18px 0"><i class="spn"></i></p>'], ['<p class="small muted">⏳ ', '<p class="small muted"><i class="spn"></i>'], ['<p class="empty">⏳ ', '<p class="empty"><i class="spn"></i>'], ['<li class="empty">⏳ ', '<li class="empty"><i class="spn"></i>'], ['<p>⏳ …</p>', '<p style="text-align:center;padding:18px 0"><i class="spn"></i></p>'], ['<p>⏳ ', '<p><i class="spn"></i>']]) html = html.split(x).join(y);
  /* owner 1 Dec («أمنعه»): زر «نفس الباركود لنوعين» للمالك فقط؛ الكاشير لا يربط باركوداً واحداً بصنفين */
  for (const [x, y] of [["wzBtn('🔗 نفس الباركود لنوعين (مثل خبز عادي وبر) — سجّله نفس الصنف','data-wz=\"dupok\"','o')", "(S.owner?wzBtn('🔗 نفس الباركود لنوعين (مثل خبز عادي وبر) — سجّله نفس الصنف','data-wz=\"dupok\"','o'):'<div class=\"small\" style=\"color:var(--bad);font-weight:700\">امسح باركود كل صنف من عبوته — ما يصير نفس الباركود لنوعين</div>')"], ["if(a==='dupok'){/* owner's choice:", "if(a==='dupok'&&!S.owner){toast('⛔ ما يصير نفس الباركود لنوعين — امسح باركود كل صنف من عبوته');slRender();return}if(a==='dupok'){/* owner's choice:"]]) html = html.replace(x, () => y);
/* owner 1 Dec («خلاص سوها»): الكاشير يسلّم المالك نقداً من درجه (يُخصم من إقفاله، ولا يُحسب مصروفاً)، وعند المالك «عهدتي» تجمعه، ويصرف منها الرواتب عبر خيار «المالك — من عهدتي» في صرف الدفتر الموجود */
{
  const OCJS = String.raw`
/* owner custody */
var OC={list:[],pays:{},ext:[],ok:false,busy:0,at:0};
function ocF(v){try{return F(Math.round((+v||0)*100))}catch(e){return String(v)}}
function ocPays(){var a=[],m={};try{for(var k in (OC.pays||{}))m[k]=OC.pays[k];for(var k2 in (REW.pays||{}))m[k2]=REW.pays[k2]}catch(e){}for(var k3 in m){var p=m[k3];if(p&&p.viaCustody)a.push(p)}return a}
function ocSum(l,f){var t=0;l.forEach(function(x){t+=+f(x)||0});return r2(t)}
function ocRcv(){return OC.list.filter(function(x){return x.st!=='wait'})}
function ocBal(){return r2(ocSum(ocRcv(),function(x){return x.amount})-ocSum(ocPays(),function(p){return T(function(){return rewPaySR(p).tot},+p.amount||0)})-ocSum(OC.ext||[],function(x){return x.amount}))}
async function ocLoad(force){try{if(!S.owner||!S.db)return;if(!force&&OC.ok&&Date.now()-OC.at<15000){ocDraw();return}var sn=await S.db.collection('ocin').get();OC.list=sn.docs.map(function(d){return Object.assign({id:d.id},d.data())}).filter(function(x){return !x.deleted});try{var ps=await S.db.collection('rewards').get();var np={};ps.docs.forEach(function(d){if(d.id.indexOf('pay_')===0){var v=d.data();if(v&&v.viaCustody)np[d.id]=v}});OC.pays=np}catch(e2){}/* 3 Dec owner: مكافآت «استذكار» المسلَّمة من عهدته */try{var xo=await S.db.collection('ocout').get();OC.ext=xo.docs.map(function(d){return Object.assign({id:d.id},d.data())}).filter(function(x){return !x.deleted&&+x.amount>0})}catch(e3){}OC.ok=true;OC.at=Date.now()}catch(e){}ocDraw()}
/* 3 Dec owner: تبويب «مكافأة استذكار» ضمن مربعات الموظفون — حركات استذكار فقط */
function itqDraw(){try{if(!S.owner)return;var box=S.tab==='rew'?document.getElementById('rewBox'):null,h=document.getElementById('itqCard');if(!box){if(h&&h.parentNode)h.parentNode.removeChild(h);return}if(!OC.ok)return;if(!h||h.parentNode!==box){h=h||document.createElement('div');h.id='itqCard';box.appendChild(h)}
  var L=(OC.ext||[]).slice().sort(function(a,b){return (+b.at||0)-(+a.at||0)}),tot=ocSum(L,function(x){return x.amount});
  h.classList.toggle('sxh',(window.SX&&SX.rew)!=='itq');
  h.innerHTML='<div style="border:1px solid var(--line);border-radius:16px;padding:14px;margin:0 0 10px;background:var(--surface,#fff)"><div style="display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:1.1em;margin-bottom:6px"><span>مكافأة استذكار</span><span>المسلَّم '+ocF(tot)+'</span></div>'+(L.length?L.slice(0,30).map(function(x){return '<div style="display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-top:1px solid var(--line);font-size:.92em"><span>'+esc(x.label||'مكافأة استذكار')+' <span class="muted small">'+esc(dmy(x.at))+'</span></span><b>'+ocF(x.amount)+'</b></div>'}).join(''):'<div class="small muted">ما فيه تسليم بعد.</div>')+'</div>'}catch(e){}}
function ocDraw(){try{if(!S.owner)return;try{itqDraw()}catch(e){}var host=document.getElementById('ocCard');if(!host){var f=document.getElementById('fPay');if(!f||!f.parentNode)return;host=document.createElement('div');host.id='ocCard';f.parentNode.insertBefore(host,f)}
  if(!OC.ok){host.innerHTML='';return}
  var pays=ocPays(),inn=ocSum(ocRcv(),function(x){return x.amount}),out=r2(ocSum(pays,function(p){return T(function(){return rewPaySR(p).tot},+p.amount||0)})+ocSum(OC.ext||[],function(x){return x.amount})),bal=r2(inn-out);
  var mv=ocRcv().map(function(x){return {at:+x.at||0,t:'استلام من '+esc(x.cashier||''),a:+x.amount||0,in:1}}).concat(pays.map(function(p){return {at:+p.at||0,t:'راتب '+esc(p.emp||'')+(p.ym?' '+esc(monthLabel(p.ym)):''),a:T(function(){return rewPaySR(p).tot},+p.amount||0),in:0}})).concat((OC.ext||[]).map(function(x){return {at:+x.at||0,t:esc(x.label||'مكافأة استذكار'),a:+x.amount||0,in:0}})).sort(function(a,b){return b.at-a.at}).slice(0,8);
  var st='background:var(--brand-soft,#e5efe9);border-radius:12px;padding:10px 12px';var pwH=OC.list.filter(function(x){return x.st==='wait'}).map(function(x){return '<div style="background:#fff3e0;color:#b45309;border-radius:12px;padding:10px 12px;margin-bottom:8px;font-weight:700">بانتظار استلامك<div class="small" style="font-weight:400;color:#7a5200">'+esc(x.cashier||'')+' سلّمك '+ocF(x.amount)+' ريال — '+esc(dmy(x.at))+'</div><button class="btn" type="button" data-ocrcv="'+esc(x.id)+'" style="display:block;width:100%;margin-top:8px;padding:12px;font-weight:800;border-radius:12px">استلمت '+ocF(x.amount)+' ريال</button></div>'}).join('');
  host.innerHTML='<div style="border:1px solid var(--line);border-radius:16px;padding:14px;margin:10px 0;background:var(--surface,#fff)"><div style="font-weight:800;font-size:1.1em;margin-bottom:8px">عهدتي</div>'+pwH
   +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px"><div style="'+st+'"><div class="small muted">المستلَم</div><b style="font-size:1.25em">'+ocF(inn)+'</b></div><div style="'+st+'"><div class="small muted">المدفوع</div><b style="font-size:1.25em">'+ocF(out)+'</b></div></div>'
   +'<div style="background:var(--good-soft,#e2f3e8);color:var(--good,#1d7a46);border-radius:12px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;font-weight:700"><span>الباقي في عهدتك</span><b style="font-size:1.25em">'+ocF(bal)+'</b></div>'
   +(mv.length?'<div class="small muted" style="margin:10px 0 2px">آخر الحركات</div>'+mv.map(function(m){return '<div style="display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-top:1px solid var(--line);font-size:.92em"><span>'+m.t+' <span class="muted small">'+esc(dmy(m.at))+'</span></span><b style="color:'+(m.in?'var(--good,#1d7a46)':'var(--bad,#b42318)')+'">'+(m.in?'+':'−')+ocF(m.a)+'</b></div>'}).join(''):'')
   +'<div class="small muted" style="margin-top:8px">الرواتب تُصرف من «المكافآت»، تختار «المالك — من عهدتي»؛ ومكافآت استذكار تُخصم تلقائياً عند «تم التسليم» هناك.</div></div>'}catch(e){}}
async function ocHand(b){
  try{
    if(S.owner||OC.busy)return;var cur=T(function(){return curCashier()},'');if(!cur){toast('اختر الكاشير أولاً');return}
    var sh=T(function(){return curShift()},'');if(!sh){toast('اختر الدرج (مبيعات أو توصيل) فوق أولاً');return}
    /* 3 Dec owner: التسليم للمالك من الدرج فقط لكاشير سجله مفتوح في نقاط البيع، مثل الفاتورة والنقد المضاف */
    var rg=await regOpen(cur,sh);if(!rg.ok){toast(String(rg.msg||'').replace('تدخل فاتورة من الدرج أو نقد مضاف','تسلّم المالك نقداً'));return}
    var inp=document.getElementById('ocAmt'),a=r2(toNum(inp?inp.value:''));if(!(a>0)){toast('اكتب المبلغ');return}
    try{if(typeof staffNow==='function'&&staffNow()){toast('جرّب مرة ثانية بعد لحظة');return}}catch(e){}
    if(!await askYes('سلّمت المالك '+ocF(a)+' ريال نقداً من درجك؟ يُخصم من نقد درجك عند الإقفال.','تم التسليم','رجوع'))return;
    OC.busy=1;b.disabled=true;
    var dt=T(function(){return $('cDate').value},'');if(!dt||dt.length!==10)dt=bizDayISO();
    var ns=T(function(){return typeof NS==='function'?NS():{}},{});
    var r=await addTo('months/'+dt.slice(0,7)+'/expenses',Object.assign({shift:sh,date:dt,amount:a,cat:'تسليم للمالك',emp:'المالك',method:'نقد',pay:'نقد',note:'تسليم نقد للمالك',drawer:true,cashier:cur,photo:null,ownerHand:true,ownerSt:'wait'},ns,{needSend:false}));
    var ref='months/'+dt.slice(0,7)+'/expenses/'+r.id,now=Date.now();
    try{await S.db.doc('ocin/h'+now.toString(36)+Math.random().toString(36).slice(2,5)).set({amount:a,cashier:cur,shift:sh,date:dt,at:now,expRef:ref,st:'wait'})}
    catch(e){try{await S.db.doc(ref).delete()}catch(y){}toast('ما انحفظ التسليم، جرّب مرة ثانية');return}
    try{await S.db.doc('rewlog/'+now+'_'+Math.random().toString(36).slice(2,6)).set({t:'سلّم المالك '+ocF(a)+' ريال نقداً — بانتظار استلامك',emp:cur,at:now,seen:false})}catch(e){}
    toast('سُجّل التسليم: '+ocF(a)+' ريال، في انتظار استلام المالك');if(inp)inp.value='';var fm=document.getElementById('ocForm');if(fm)fm.remove();if(S.cw==='oc'){try{cwGo('menu')}catch(e){}}
    try{await load()}catch(e){}try{render()}catch(e){}
  }catch(x){toast('ما انحفظ التسليم، جرّب مرة ثانية')}
  finally{OC.busy=0;try{b.disabled=false}catch(e){}}}
async function ocRcvGo(b){try{if(!S.owner||OC.busy)return;var id=b.getAttribute('data-ocrcv'),x=OC.list.filter(function(y){return y.id===id})[0];if(!x||x.st!=='wait')return;OC.busy=1;b.disabled=true;await S.db.doc('ocin/'+id).update({st:'ok',rcvAt:Date.now()});if(x.expRef){try{await S.db.doc(x.expRef).update({ownerSt:'ok'})}catch(e){}}toast('تم استلام '+ocF(x.amount)+' ريال');await ocLoad(true);try{await load()}catch(e){}}catch(e){toast('ما انحفظ الاستلام، جرّب مرة ثانية')}finally{OC.busy=0;try{b.disabled=false}catch(e){}}}
function ocTick(){try{if(S.owner)ocLoad()}catch(e){}}
document.addEventListener('click',function(e){try{var t=e.target;if(!t||!t.closest)return;var b;
  if(b=t.closest('#ocOk')){ocHand(b);return}
  if(b=t.closest('[data-ocrcv]')){ocRcvGo(b);return}
}catch(x){}});
try{var _ew2=expWhat;expWhat=function(e){try{if(e&&e.ownerHand)return 'تسليم نقد للمالك'+(e.ownerSt==='wait'?' — في انتظار استلام المالك':'')}catch(x){}return _ew2.apply(this,arguments)}}catch(e){}
function ocWaitH(){try{var cur=T(function(){return curCashier()},'');return (S.expenses||[]).filter(function(e){return e&&e.ownerHand&&e.ownerSt==='wait'&&e.cashier===cur}).map(function(e){return '<div style="background:#fff3e0;color:#b45309;border-radius:12px;padding:10px 12px;margin-bottom:8px;font-weight:700">في انتظار استلام المالك<div class="small" style="font-weight:400;color:#7a5200">سلّمت '+ocF(e.amount)+' ريال</div></div>'}).join('')}catch(x){return ''}}
window.ocWz=function(){return '<h2 style="margin:0 0 6px;font-size:1.35em">تسليم نقد للمالك</h2>'+ocWaitH()+'<input id="ocAmt" inputmode="decimal" placeholder="المبلغ" style="width:100%;box-sizing:border-box;font-size:1.4em;text-align:center;padding:12px;border-radius:12px"><div class="small muted" style="margin:8px 0 12px">يُخصم من نقد درجك الآن، ويثبت في عهدة المالك عندما يؤكد استلامه.</div><button class="btn" type="button" id="ocOk" style="display:block;width:100%;padding:16px 12px;font-size:1.15em;font-weight:800;border-radius:14px">تأكيد التسليم</button><div class="row-actions" style="margin-top:8px"><button class="btn sm ghost" type="button" data-cwgo="menu" style="flex:1">↩️ رجوع للقائمة</button></div>'};
try{var _rr0=rewRender;rewRender=function(){var r=_rr0.apply(this,arguments);try{ocLoad()}catch(e){}return r}}catch(e){}
setInterval(ocTick,2500);setTimeout(ocTick,800);
/* internal barcode */
var IB={st:'form',code:'',name:'',price:'',err:'',busy:0,lb:0};
function ibSvg(c){var L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],G=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'],R=['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'],P=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  var d=String(c).split('').map(Number),p=P[d[0]],b='101',i;for(i=1;i<7;i++)b+=(p.charAt(i-1)==='L'?L:G)[d[i]];b+='01010';for(i=7;i<13;i++)b+=R[d[i]];b+='101';
  var s='';for(i=0;i<b.length;i++)if(b.charAt(i)==='1')s+='<rect x="'+(i+9)+'" y="0" width="1" height="64"/>';
  return '<svg viewBox="0 0 113 64" preserveAspectRatio="none" shape-rendering="crispEdges" style="width:100%;height:84px;display:block;fill:#000;background:#fff;border-radius:8px">'+s+'</svg>'}
window.ibWz=function(){
  var back='<div class="row-actions" style="margin-top:8px"><button class="btn sm ghost" type="button" data-cwgo="menu" style="width:100%">رجوع للقائمة</button></div>';
  if(IB.st==='done'){return '<div style="background:var(--good-soft,#e2f3e8);color:var(--good,#1d7a46);border-radius:12px;padding:10px 12px;font-weight:800;margin:0 0 10px">تم تسجيل الصنف في الكتالوج ونقاط البيع</div>'
    +'<div style="font-size:1.2em;font-weight:800">'+esc(IB.name)+'</div><div class="small muted" style="margin:2px 0 10px">السعر '+ocF(IB.price)+' ريال</div>'
    +'<div style="background:#fff;border-radius:12px;padding:10px;border:1px solid var(--line)">'+ibSvg(IB.code)+'<div dir="ltr" style="text-align:center;font-weight:800;letter-spacing:2px;margin-top:6px;color:#000">'+esc(IB.code)+'</div></div>'
    +'<button class="btn" type="button" id="ibLb" '+(IB.lb?'disabled ':'')+'style="display:block;width:100%;padding:14px 12px;font-weight:800;border-radius:14px;margin-top:10px">'+(IB.lb?'أُضيف الملصق للطباعة':'أضف الملصق للطباعة')+'</button>'
    +'<button class="btn ghost" type="button" id="ibAgain" style="display:block;width:100%;padding:12px;border-radius:14px;margin-top:8px">صنف آخر</button>'+back}
  return '<h2 style="margin:0 0 6px;font-size:1.35em">باركود داخلي</h2><div class="small muted" style="margin:0 0 10px">لصنف ما له باركود أو يشاركه صنف ثاني. الدفتر يولّد الرقم ويسجّله في نقاط البيع.</div>'
   +'<input id="ibNm" placeholder="اسم الصنف" value="'+esc(IB.name)+'" style="width:100%;box-sizing:border-box;font-size:1.1em;padding:12px;border-radius:12px;margin:0 0 8px">'
   +'<input id="ibPr" inputmode="decimal" placeholder="سعر البيع" value="'+esc(IB.price)+'" style="width:100%;box-sizing:border-box;font-size:1.1em;padding:12px;border-radius:12px;margin:0 0 8px">'
   +(IB.err?'<div style="color:var(--bad,#b42318);font-weight:700;margin:4px 0 8px">'+esc(IB.err)+'</div>':'')
   +'<button class="btn" type="button" id="ibOk" style="display:block;width:100%;padding:16px 12px;font-size:1.15em;font-weight:800;border-radius:14px">اصنع الباركود</button>'+back};
function ibDraw(){try{cwRender()}catch(e){try{cwGo('ib')}catch(x){}}}
async function ibMake(b){
  if(IB.busy)return;var nm=String((document.getElementById('ibNm')||{}).value||'').replace(/\s+/g,' ').trim(),pv=(document.getElementById('ibPr')||{}).value||'',pr=r2(toNum(pv));
  IB.name=nm;IB.price=pv;IB.err='';
  if(nm.length<2){IB.err='اكتب اسم الصنف';ibDraw();return}
  if(!(pr>0&&pr<=5000)){IB.err='اكتب سعر البيع';ibDraw();return}
  IB.busy=1;try{b.disabled=true}catch(e){}
  try{var r=await fetch('/api/ibnew',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({name:nm,price:pr,who:T(function(){return curCashier()},'')})}),j=await r.json().catch(function(){return {}});
    if(j&&j.ok){IB.st='done';IB.code=j.code;IB.name=nm;IB.price=pr;IB.lb=0;IB.err=''}
    else if(j&&j.err==='dup')IB.err='فيه صنف مثله: '+(j.name||'')+' — باركوده '+(j.code||'')+'. استخدمه ولا تسجّل صنفاً مكرراً.';
    else IB.err='ما انحفظ، جرّب مرة ثانية'}
  catch(e){IB.err='ما انحفظ، جرّب مرة ثانية'}
  IB.busy=0;ibDraw()}
document.addEventListener('click',function(e){try{var t=e.target;if(!t||!t.closest)return;var b;
  if(b=t.closest('#ibOk')){ibMake(b);return}
  if(b=t.closest('#ibLb')){if(!IB.lb){IB.lb=1;lbAdd({code:IB.code,name:IB.name,price:+IB.price});ibDraw()}return}
  if(t.closest('#ibAgain')){IB={st:'form',code:'',name:'',price:'',err:'',busy:0,lb:0};ibDraw();return}
}catch(x){}});
`;
  const P = [];
  P.push(["if(S.cw==='as'){M.innerHTML=asHTML();return}", "if(S.cw==='oc'){M.innerHTML=window.ocWz?window.ocWz():'';return}if(S.cw==='as'){M.innerHTML=asHTML();return}"]);
  P.push(["wzBtn('💵 نقد دخل الدرج','data-cwgo=\"rec\"','f'):'')", "wzBtn('💵 نقد دخل الدرج','data-cwgo=\"rec\"','f'):'')+(can('rec')?wzBtn('📤 تسليم نقد للمالك','data-cwgo=\"oc\"','o'):'')"]);
  P.push(["#tab-close[data-cw=\"as\"]>#cwMenu{display:block!important}", "#tab-close[data-cw=\"as\"]>#cwMenu,#tab-close[data-cw=\"oc\"]>#cwMenu{display:block!important}"]);
  P.push(["const sh=curShift(),own=curCashier()===OWN;\n  M.innerHTML='<h2 style=\"margin:0 0 6px;font-size:1.35em\">أي درج؟</h2>'+wzBtn('🏪 مبيعات','data-cwsh=\"مبيعات\"',sh==='مبيعات'?'f':'g')+(['فوزي','محمد اليمني'].indexOf(curCashier())>=0?'':wzBtn('🛵 توصيل','data-cwsh=\"توصيل\"',sh==='توصيل'?'f':'g'))", "let sh=curShift();const own=curCashier()===OWN,two=!S.owner&&/^(أحمد|عاصف)/.test(String(curCashier()));\n  if(!sh&&!two&&!own){try{fwSel('cShift','مبيعات');sh=curShift()}catch(e){}}\n  M.innerHTML=(two?'<h2 style=\"margin:0 0 6px;font-size:1.35em\">أي درج؟</h2>'+wzBtn('🏪 مبيعات','data-cwsh=\"مبيعات\"',sh==='مبيعات'?'f':'g')+wzBtn('🛵 توصيل','data-cwsh=\"توصيل\"',sh==='توصيل'?'f':'g'):'')"]);
  /* 3 Dec owner: «مكافأة استذكار» مربع ضمن مربعات «الموظفون» */
  P.push(["var s=el.id==='rtWrap'?'rt':el===adv?'adv':", "var s=el.id==='itqCard'?'itq':el.id==='rtWrap'?'rt':el===adv?'adv':"]);
  P.push(["if(el===adv||el===stTop||el.id==='sxEmp'||el.id==='sxSec')return;", "if(el===adv||el===stTop||el.id==='sxEmp'||el.id==='sxSec'||el.id==='itqCard')return;"]);
  P.push(["[['sal','الرواتب'],['rw','المكافآت'],['adv','السلف']", "[['sal','الرواتب'],['rw','المكافآت'],['itq','مكافأة استذكار'],['adv','السلف']"]);
  P.push(["function redraw(){try{ensure(true)}catch(e){}", OCJS + "function redraw(){try{ensure(true)}catch(e){}try{ocLoad()}catch(e){}"]);
  P.push(["<option value=''>اختر الكاشير</option>\"+cs.map(", "<option value=''>اختر الكاشير</option><option value='__OWNER__'\"+(SF.pdSel[key]==='__OWNER__'?' selected':'')+\">المالك — من عهدتي</option>\"+cs.map("]);
  P.push(["'، يسلّمه الكاشير «'+cash+'» من درجه.'", "(cash==='__OWNER__'?'، يُصرف من عهدتك.':'، يسلّمه الكاشير «'+cash+'» من درجه.')"]);
  P.push(["st='confirm';b.innerHTML=lbl;", "st='confirm';b.innerHTML=lbl;if(cash==='__OWNER__'){await ocLoad(true);if(!OC.ok){fail('ما قدرت أقرأ عهدتك الآن، جرّب مرة ثانية');return}var ob=ocBal();if(amt>ob+0.004){fail('عهدتك ما تكفي — الباقي '+ocF(ob)+' ريال');return}}"]);
  P.push(["await S.db.doc('paydel/'+id).set({emp:n,ym:ym,amount:amt,cashier:cash,st:'hold',at:now,payId:id});", "await S.db.doc('paydel/'+id).set(cash==='__OWNER__'?{emp:n,ym:ym,amount:amt,cashier:'المالك',st:'done',at:now,payId:id,paidAt:now,paidDate:d,paidBy:'المالك',custody:true}:{emp:n,ym:ym,amount:amt,cashier:cash,st:'hold',at:now,payId:id});"]);
  P.push(["cashier:cash,viaDrawer:true};", "cashier:cash==='__OWNER__'?'المالك':cash,viaDrawer:cash!=='__OWNER__',viaCustody:cash==='__OWNER__'};"]);
  P.push(["try{await S.db.doc('paydel/'+id).update({st:'wait',at:Date.now()})}catch(e){}", "if(cash!=='__OWNER__')try{await S.db.doc('paydel/'+id).update({st:'wait',at:Date.now()})}catch(e){}"]);
  P.push(["toast('اعتُمد الصرف لـ'+n+'، وينتظر أن يسلّمه الكاشير «'+cash+'»');", "toast(cash==='__OWNER__'?'اعتُمد الصرف لـ'+n+' وخُصم من عهدتك':'اعتُمد الصرف لـ'+n+'، وينتظر أن يسلّمه الكاشير «'+cash+'»');try{ocLoad(true)}catch(e){}"]);
  P.push(["S.expenses.forEach(e=>t.exp+=e.amount||0);", "S.expenses.forEach(e=>{if(!e.ownerHand)t.exp+=e.amount||0});"]);
  P.push(["].filter(e=>S.owner||e.cat!==SAL).sort(", "].filter(e=>(S.owner||e.cat!==SAL)&&!e.ownerHand).sort("]);
  P.push([".exp||[])).filter(e=>S.owner||e.cat!==SAL)", ".exp||[])).filter(e=>(S.owner||e.cat!==SAL)&&!e.ownerHand)"]);
  P.push(["x.cat!=='مبلغ مسلَّم'&&!x.pdel&&!x.salaf", "x.cat!=='مبلغ مسلَّم'&&!x.ownerHand&&!x.pdel&&!x.salaf"]);
  P.push(["if(S.cw==='oc'){M.innerHTML=window.ocWz?window.ocWz():'';return}", "if(S.cw==='ib'){M.innerHTML=window.ibWz?window.ibWz():'';return}if(S.cw==='oc'){M.innerHTML=window.ocWz?window.ocWz():'';return}"]);
  P.push(["#tab-close[data-cw=\"oc\"]>#cwMenu{display:block!important}", "#tab-close[data-cw=\"oc\"]>#cwMenu,#tab-close[data-cw=\"ib\"]>#cwMenu{display:block!important}"]);
  /* owner 1 Dec: «تسليم نقد للمالك» is a tile like the others (half width, beside موازنة الإقفال), not a full-width bar */
  P.push(["#cwMenu>[data-cwsh],#cwMenu>[data-cwgo=\"pay\"],#cwMenu>[data-cwgo=\"rec\"],#cwMenu>[data-cwgo=\"close\"],#cwMenu>[data-cwsl]{grid-column:auto;", "#cwMenu>[data-cwsh],#cwMenu>[data-cwgo=\"pay\"],#cwMenu>[data-cwgo=\"rec\"],#cwMenu>[data-cwgo=\"oc\"],#cwMenu>[data-cwgo=\"close\"],#cwMenu>[data-cwsl]{grid-column:auto;"]);
  P.push(["#cwMenu>[data-cwgo=\"close\"]{background:#e6f0fb!important;color:#1d4ed8!important;border-color:#a9c7ee!important}", "#cwMenu>[data-cwgo=\"close\"]{background:#e6f0fb!important;color:#1d4ed8!important;border-color:#a9c7ee!important}#cwMenu>[data-cwgo=\"oc\"]{background:#fff3e0!important;color:#b45309!important;border:0.5px solid #f1cf9a!important}"]);
  P.push(["l.push(['sk','المخزون'+(w?' ('+w+')':'')]);", "l.push(['sk','المخزون'+(w?' ('+w+')':'')]);l.push(['ib','باركود داخلي']);"]);
  P.push(["if(/^(xp|sk|as)$/.test(k)){cwGo(k);return}", "if(/^(xp|sk|as|ib)$/.test(k)){cwGo(k);return}"]);
  P.push(["else if(cw==='xp'||cw==='sk'||cw==='as'){", "else if(cw==='xp'||cw==='sk'||cw==='as'||cw==='ib'){"]);
  P.push(["as:1,exp:1", "as:1,ib:1,exp:1"]);
  P.push(["['t','exp','المصروفات'],['c','sk','المخزون'],", "['t','exp','المصروفات'],['c','sk','المخزون'],['c','ib','باركود داخلي'],"]);
  P.push(["#sxV [data-sxv=\"c|sk\"]{order:8}", "#sxV [data-sxv=\"c|sk\"]{order:8}#sxV [data-sxv=\"c|ib\"]{order:8}"]);
  /* owner 3 Dec: expiry dates are written by whoever counts the stock — the price-review wizard no longer asks for them, and a line is not "left" just because it has no date */
  /* 7 Dec: a weighed fresh line the owner already got for this invoice (sent, even as same-price «photoOnly») is finished — it used to stay «باقي» for ever */
  /* 4 Dec: «فريش له باركود» (kind dairy: bakery/dairy with the shop's own short code, e.g. 6630005) is not a weighed vegetable — with the same price and a photo it is finished, like any other item */
  P.push(["||wzPend(x)||!(x.exp||x.noExp||x.fresh))))}", "||wzPend(x)||(x.fresh&&!(x.wz&&x.wz.kind==='dairy')&&!/^\\d{8,}$/.test(String(x.bc||''))&&!(x.sent||(st.doneLines&&st.doneLines.has(x.i+1))))||!(x.photoId||cphOf(x.p)))))}"]);
  P.push(["function wzList(st){return st.items.map((x,k)=>k).filter(k=>!st.items[k].prev||st.showPrev)}", "function wzList(st){const vis=(st.wz=st.wz||{}).vis=st.wz.vis||{};if(st.wz.k!=null)vis[st.wz.k]=1;const LF=new Set(slLeft(st).map(x=>x.i));return st.items.map((x,k)=>k).filter(k=>(!st.items[k].prev||st.showPrev)&&(LF.has(st.items[k].i)||vis[k]))}"]);
  P.push(["if(z.kind==='exp'&&!(x.rcDone&&x.exp))s.push('exp')", "/* exp step removed (owner 3 Dec) */"]);
  /* owner 3 Dec: a line already matched to a catalogue item with its barcode is a normal dated item — the wizard does not ask «وش نوع هذا الصنف؟» for it (kind exp keeps its existing expiry untouched) */
  P.push(["function wzSteps(x){const z=wzOf(x);", "function wzSteps(x){const z=wzOf(x);if(!z.kind&&!x.skip&&!x.fresh&&x.p&&x.bc&&slBc(x.bc)===slBc(x.p.code))z.kind='exp';"]);
  /* owner 3 Dec: background sweep — invoices with nothing left to do close by themselves and the «صنف باقٍ» counter counts only lines that still need work */
  P.push(["async function slOpen(id,rec){", "/* owner 3 Dec: the invoices list and the «صنف باقٍ» counter follow the same rule as the price-review wizard — a line already matched to a catalogue item with the same prices and a photo needs nothing. The owner's phone checks the open invoices a few at a time in the background (same code the wizard uses at open); an invoice with nothing left is closed by itself, and the counter only counts lines that still need work. */\nfunction slSwBuild(r,cat){const A=r.ai,sub=+A.subtotal||0,dsc=+A.discount||0,itS0=(A.items||[]).reduce((a,i)=>a+(+i.total||0),0),tA0=+A.amount||Math.abs(+r.amount||0),tl0=v=>Math.abs(itS0-v)<=Math.max(0.05,v*0.005),/* lines that already add up to the net total (or to subtotal after discount) have the discount in them: never take it off twice */preNet=sub>0&&dsc>0&&dsc<sub&&+A.vat>0&&tA0>0&&Math.abs(sub-dsc+(+A.vat)-tA0)<=0.05&&tl0(sub),/* lines before discount and before VAT (subtotal − discount + VAT = total): take the discount off and add VAT */dF0=preNet?(sub-dsc)/sub:sub>0&&dsc>0&&dsc<sub&&!(tA0>0&&tl0(tA0))&&!tl0(sub-dsc)&&!(sub>0&&tl0(sub)&&+A.itemsSum>0&&Math.abs(+A.itemsSum-tA0)<=0.05)?(sub-dsc)/sub:1,noVat=!(+A.vat>0)&&!A.pricesIncludeVat&&(A.isTax===false||(A.vat!=null&&+A.vat===0)),itSum=(A.items||[]).reduce((a,i)=>a+(+i.total||0),0),totAmt=+A.amount||Math.abs(+r.amount||0),inclSum=!A.pricesIncludeVat&&+A.vat>0&&totAmt>0&&(Math.abs(itSum-totAmt)<=Math.max(0.05,totAmt*0.01)||/* v465 (owner 27 Oct, Shanifi): line totals already carry VAT but the invoice also has a discount, so they no longer add up to the net total — lines/1.15 − discount = net before VAT */(dsc>0&&Math.abs(itSum/1.15-dsc-(totAmt-(+A.vat)))<=0.6));\n  const dF=1;/* owner (26 Oct): the purchase price is the printed line price with VAT — an invoice-level discount is not spread over the lines */\n  const items=r.ai.items.map((it,i)=>{const ppu=+it.ppu>1?+it.ppu:1,lp=+it.total>0&&+it.qty>0?(+it.total)/(+it.qty):(it.price!=null?+it.price:null),unit=lp!=null&&+it.qty&&lp>0?lp*dF/ppu:null,free=!it.manual&&(lp===0||(+it.price===0&&!(+it.total>0)));const key=slKey(it);const known=key&&S.slmap&&S.slmap[key]?cat.find(c=>c.code===S.slmap[key]):null;const cands=slMatch(it,cat);if(known&&!cands.includes(known))cands.unshift(known);const p=known||((cands.conf>=.95||cands.conf>=.72&&cands.gap>=.04)?cands[0]:null);\n    const incl=!preNet&&(r.ai.pricesIncludeVat===true||inclSum);const ex=unit==null?null:(noVat?unit:incl?unit/1.15:unit),inc=ex==null?null:(noVat?ex:ex*1.15);\n    /* owner's choice: the purchase price is always entered WITH VAT (one figure, no second calculation for the worker) */let sug=inc!=null?inc:ex;\n    return {i,it,ppu,free,vf:(inc!=null&&unit!=null&&Math.abs(inc-unit)>1e-6)?1.15:1,ex:ex==null?null:Math.round(ex*100+1e-6)/100,inc:inc==null?null:Math.round(inc*100+1e-6)/100,incU:inc==null?null:inc*ppu,cands,p,newCost:sug==null?null:Math.round(sug*100)/100,newPrice:p?p.price:null,newName:p?p.name:'',on:false,known:!!known}});items.forEach(x=>{x.newName=slInvName(x);x.guess=x.p;x.p=null;x.newPrice=null;x.w={n:x.ppu>1?x.ppu:null};const bm=String((x.it.name||'')+' '+(x.it.nameAr||'')).match(/\\d{8,14}/);x.invBc=bm?bm[0]:null;if(x.it.manual&&x.it.bc){const c=slByCode(x.it.bc,cat)[0];if(c){x.guess=c;x.known=true;x.newName=c.name}x.invBc=x.it.bc}});return {id:r.id,r,items,wz:{}}}\nfunction slSwLink(st){\n  for(const x of st.items){for(const part of ['p','w']){const k=slLinkK(st.r,x,part),L=k&&S.bcl[k];if(!L||!L.code||Date.now()-(L.at||0)>365*864e5)continue;\n    if(part==='p'&&x.invBc&&slBc(x.invBc)!==slBc(L.code))continue;const hit=slByCode(L.code,S.cat||[]);if(!hit.length)continue;\n    const o=part==='w'?x.w:x;if(o.bc)continue;const ok=slSetBc(x,L.code,part,true);if(ok)o.linked={by:L.by||'',at:L.at}}}}\nfunction slSwSent(st){try{const sn={docs:(S.slqAll||[]).map(q=>({data:()=>q}))};const req={};st.rej=[];sn.docs.map(d=>d.data()).filter(q=>q.invId===st.id&&q.rej&&q.rej.length).forEach(q=>q.rej.forEach(i=>st.rej.push({n:i.newName||i.name,line:i.line,note:q.rejNote||'',code:i.code,at:q.rejectedAt||q.approvedAt||q.at||0})));{const last={};sn.docs.map(d=>d.data()).filter(q=>q.invId===st.id&&q.status!=='rejected'&&q.status!=='cancelled').forEach(q=>(q.items||[]).forEach(i=>{const k=slBc(i.code);last[k]=Math.max(last[k]||0,q.at||0)}));st.rej=st.rej.filter(x=>!((last[slBc(x.code)]||0)>x.at))}/* v459 (owner 27 Oct): a rejected line is asked again from the purchase price, not shown with the answers the owner refused */try{const rl=new Set(st.rej.map(x=>+x.line).filter(Boolean));st.items.forEach(x=>{if(!rl.has(x.i+1))return;x.sent=false;x.ce=null;x.ceSrc=null;x.ceNote='';x.costEd=false;x.ceWarn=null;if(x.ppu0!=null)x.ppu=x.ppu0;if(x.wz){x.wz.costOk=false;x.wz.priceOk=false}})}catch(e){}/* lines the owner already got for this invoice stay finished, even if the saved work was lost */st.doneLines=new Set();st.doneFull=new Set();sn.docs.map(d=>d.data()).filter(q=>q.invId===st.id&&!['rejected','cancelled','failed'].includes(q.status)).forEach(q=>(q.items||[]).forEach(i=>{if(i&&i.line){st.doneLines.add(+i.line);if(!i.photoOnly&&!i.offerOnly&&!i.carton&&(i.fresh||(i.qty!=null&&(i.exp||i.noExp))))st.doneFull.add(+i.line)}}));st.await=sn.docs.map(d=>d.data()).filter(q=>q.invId===st.id&&q.status==='await').reduce((a,q)=>a+(q.items||[]).length,0);sn.docs.map(d=>d.data()).filter(q=>q.invId===st.id&&q.status!=='failed'&&q.status!=='rejected'&&q.status!=='cancelled').forEach(q=>(q.items||[]).forEach(i=>{req[slBc(i.code)]=i}));\n  st.items.forEach(x=>{const chk=(o,q)=>{if(!o||!q)return;const r=req[slBc(q.code)];if(r&&(r.ownerPrice!=null||(!slNe(r.newCost,o.newCost)&&!slNe(r.newPrice,o.newPrice))))o.sent=true;};chk(x,x.p);if(x.w)chk(x.w,x.w.p)})}catch(e){}}\nasync function slSweep(){try{if(S.dry||S.slp||S.slSwBusy||!S.db||!Array.isArray(S.ledger))return;if(S.slSwErr>=3)return;S.slSwBusy=true;S.slSw=S.slSw||{};const q=S.slqAll||[];if(!q.length)return;const by={};q.filter(x=>x.status!=='cancelled').forEach(x=>{(by[x.invId]=by[x.invId]||[]).push(x)});const since=0,now=Date.now();\n  const open=S.ledger.filter(l=>l&&l.type==='invoice'&&!l.deleted&&!l.ret&&(l.at||0)>since&&l.ai&&Array.isArray(l.ai.items)&&l.ai.items.length&&slGoods(l)&&!['receipt','return'].includes(l.ai.docType)&&(typeof visOwn!=='function'||visOwn(l))&&(S.owner||!cwNeedCnt(l,S.slqAll))&&!(by[l.id]||[]).some(x=>x.reviewed));\n  const todo=open.filter(l=>!S.slSw[l.id]||now-S.slSw[l.id].at>30*6e4).filter(l=>!(by[l.id]||[]).some(x=>['pending','running','await'].includes(x.status))).slice(0,4);if(!todo.length)return;\n  if(!S.slmap){try{const m=await S.db.doc('slmap/main').get();S.slmap=m.exists?Object.assign({},m.data().map||{}):{}}catch(e){S.slmap={}}}\n  if(!S.freshMap){try{const fd=await S.db.doc('fresh/main').get();S.freshMap=fd.exists?Object.assign({},fd.data().codes||{}):{}}catch(e){S.freshMap={}}}\n  if(!S.bcl){try{const d=await S.db.doc('bclink/main').get();S.bcl=d.exists?(d.data().links||{}):{}}catch(e){S.bcl={}}}\n  await pgImgLoad();const cat=await slCat();if(!cat||!cat.length)return;let ch=false;\n  for(const l of todo){try{const st=slSwBuild(l,cat);slSwLink(st);slSwSent(st);slAuto(st);const lf=slLeft(st).length;S.slSw[l.id]={n:lf,at:Date.now()};ch=true;\n    if(lf===0&&!st.await&&!(l.ai.items||[]).some(it=>it&&+it.qty<0)){await addTo('slq',{invId:l.id,sup:(typeof supName==='function'?supName(l.supplierId):'')||l.ai.name||'',cashier:'تلقائي',status:'done',reviewed:true,auto:'same',note:'كل الأسطر معروفة بنفس السعر وفيها صورة — لا تحتاج تعديلاً',items:[],n:(l.ai.items||[]).length,skip:[],at:Date.now(),doneAt:Date.now(),notified:true});try{await S.db.doc('sldraft/'+l.id).delete()}catch(e){}}\n    }catch(e){S.slSwErr=(S.slSwErr||0)+1;try{diag({stage:'slSweepErr',inv:l.id,m:String(e&&e.message||e).slice(0,120)})}catch(x){}}\n    await new Promise(r=>setTimeout(r,300))}\n  if(ch){try{apCounters()}catch(e){}try{if(!S.owner&&S.slListOpen&&!S.slp&&$('slpBox')&&!$('slpBox').hidden)slList()}catch(e){}}}catch(e){}finally{S.slSwBusy=false}}\nasync function slOpen(id,rec){"]);
  P.push(["function apCounters(){const box=$('apCounters');if(!box||!S.owner)return;", "function apCounters(){const box=$('apCounters');if(!box||!S.owner)return;try{setTimeout(()=>{try{slSweep()}catch(e){}},1200)}catch(e){}"]);
  /* owner 5 Dec: the «تشغيل المهام» card is gone (tasks run by themselves) */P.push(["#runBtns{display:grid!important;", "#runCard{display:none!important}#runBtns{display:grid!important;"]);
  /* owner 5 Dec: «كشف الشهر» بتصميم جديد مرتب (عرض المالك فقط) */P.push(["async function rewStmtShow(){", "function rewStmtCard(n,ym,id,pd,c,P){const e=P.e||{},t=c.t||{};const cl=x=>String(x).replace(/⚠️ ?|📝 ?|✓ |✕ /g,'');\n  const R=(a,b,v,dim,red)=>'<div style=\"display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)\"><div><div style=\"font-size:14px'+(dim?';color:#8a968f':'')+(red?';color:var(--bad)':'')+'\">'+a+'</div>'+(b?'<div style=\"font-size:11px;color:#a3ada7;margin-top:1px\">'+b+'</div>':'')+'</div><div dir=\"ltr\" style=\"text-align:left;font-size:16px;font-weight:'+(dim?'400':'600')+';white-space:nowrap'+(dim?';color:#a3ada7':'')+(red?';color:var(--bad)':'')+'\">'+(red?'−':'')+rewFmt(+v||0)+'</div></div>';\n  let rows=R('الراتب','',c.salary,false);\n  rows+=R('المبيعات',rewFmt(e.salesScope==='own'?t.own:t.shop)+SAR+' مبيعات'+(e.salesScope==='own'?' (مبيعاته)':e.salesScope==='shop'?' (المحل)':''),P.sales,!(+P.sales));\n  if(+e.dlvP1>0||+e.dlvP2>0||+e.dlvP3>0)rows+=R('التوصيل','قريب '+(t.lv1||0)+' · متوسط '+(t.lv2||0)+' · بعيد '+(t.lv3||0),P.dlv,!(+P.dlv));\n  if(+e.prepPer>0)rows+=R('تجهيز الطلبات',(t.prep||0)+' طلب',P.prep,!(+P.prep));\n  if(+P.dsc>0)rows+=R('مكافأة الخصومات','من مبلغ الخصم',P.dsc,false);\n  rows+=R('الأصناف',(t.it||0)+' صنف',P.item,!(+P.item));\n  rows+=R('الفريش',(t.fr||0)+' صنف',P.fresh,!(+P.fresh));\n  if(+P.short>0)rows+=R('خصم العجز',(t.shortN||0)+' موازنة فوق السماح',P.short,false,true);\n  rows+=cl(rewShortHTML(c.shortL,true,n,!!pd))+R('المكافأة','',c.reward,!(+c.reward));\n  const head='<div style=\"display:flex;justify-content:space-between;align-items:center;padding:12px 14px;background:'+(pd?'#eef5f1':'#f6cfcb')+'\"><b style=\"font-size:17px\">'+esc(n)+'</b><span style=\"background:'+(pd?'#0e5a3c':'#b3261e')+';color:#fff;border-radius:8px;padding:3px 10px;font-size:12px\">'+(pd?'تم الصرف':'لم يُصرف')+'</span></div>';\n  const band='<div style=\"background:'+(pd?'#0e5a3c':'#b3261e')+';color:#fff;display:flex;justify-content:space-between;align-items:center;padding:12px 14px\"><span style=\"font-size:15px\">المجموع المستحق</span><b dir=\"ltr\" style=\"font-size:20px\">'+rewFmt(c.amount)+SAR+'</b></div>';\n  const foot=pd?'<div style=\"padding:10px 14px;background:#dcefe3;font-size:13px;line-height:1.9\"><div style=\"color:#0e5a3c;font-weight:700\">صُرف '+esc(pd.date||RYD(pd.at||0))+' — '+rewFmt(+pd.amount||0)+SAR+'</div>'+cl(rewAckHTML(pd,true))+'</div><div style=\"padding:10px 14px 14px;background:#dcefe3\"><button class=\"btn sm ghost\" type=\"button\" data-rewunpay=\"'+esc(id)+'\" style=\"width:100%\">إلغاء الصرف</button></div>'\n   :(c.amount>0?'<div class=\"rsu\" style=\"padding:12px 14px 14px;background:#f6cfcb\"><button class=\"btn\" type=\"button\" data-rewpay=\"'+esc(n)+'\" data-ym=\"'+esc(ym)+'\" style=\"width:100%\">اعتماد وصرف '+rewFmt(c.amount)+SAR+'</button></div>':'<div class=\"small muted\" style=\"padding:10px 14px\">ما فيه مبلغ مستحق لهذا الشهر</div>');\n  return '<div style=\"border:1px solid var(--line);border-radius:14px;overflow:hidden;margin:18px 0;background:var(--card,#fff)\">'+head+'<div style=\"padding:0 14px\">'+rows+'</div>'+band+foot+'</div>'}\nasync function rewStmtShow(){"]);P.push(["h+='<div style=\"border:1px solid var(--line);border-radius:12px;padding:8px;margin:6px 0\"><div style=\"display:flex;justify-content:space-between;align-items:center;gap:8px\"><b>'+esc(n)+'</b><b style=\"color:var(--good)\">", "h+=rewStmtCard(n,ym,id,pd,c,P);continue;h+='<div style=\"border:1px solid var(--line);border-radius:12px;padding:8px;margin:6px 0\"><div style=\"display:flex;justify-content:space-between;align-items:center;gap:8px\"><b>'+esc(n)+'</b><b style=\"color:var(--good)\">"]);
  /* owner 5 Dec: إقرار الاستلام يتطلب صورة الوجه (الكاميرا الأمامية) مع التوقيع */
  P.push(["<div style=\"font-weight:700;margin-top:6px;text-align:center\">✍️ التوقيع (بإصبعك داخل المربع)</div>", "<div style=\"font-weight:700;margin-top:6px;text-align:center\">صورة الوجه</div><div style=\"text-align:center;margin:6px 0\"><label style=\"display:inline-flex;flex-direction:column;align-items:center;justify-content:center;width:110px;height:130px;border:2px dashed #9aa5a0;border-radius:14px;overflow:hidden;cursor:pointer;color:#9aa5a0;font-weight:700;background:#fff;text-align:center\"><span id=\"rewFaceTx\">اضغط لالتقاط صورتك</span><img id=\"rewFaceImg\" alt=\"\" hidden style=\"width:100%;height:100%;object-fit:cover\"><input type=\"file\" accept=\"image/*\" capture=\"user\" id=\"rewFaceIn\" hidden></label></div><div style=\"font-weight:700;margin-top:6px;text-align:center\">✍️ التوقيع (بإصبعك داخل المربع)</div>"]);
  P.push(["REW.declTxt=txt;return ", "REW.declTxt=txt;REW.face=null;return "]);
  P.push(["ok.disabled=!(REW.sigN>=2||REW.sigLen>120)", "ok.disabled=!((REW.sigN>=2||REW.sigLen>120)&&REW.face)"]);
  P.push(["function rewSigData(){", "document.addEventListener(\"change\",e=>{const i=e.target;if(!i||i.id!==\"rewFaceIn\"||!i.files||!i.files[0])return;const u=URL.createObjectURL(i.files[0]),im=new Image();im.onload=()=>{try{const w=200,h=Math.round(w*im.height/im.width)||240,c=document.createElement(\"canvas\");c.width=w;c.height=h;c.getContext(\"2d\").drawImage(im,0,0,w,h);let q=.6,d=c.toDataURL(\"image/jpeg\",q);while(d.length>20000&&q>.3){q-=.1;d=c.toDataURL(\"image/jpeg\",q)}REW.face=d;const g=$(\"rewFaceImg\"),t=$(\"rewFaceTx\");if(g){g.src=d;g.hidden=false}if(t)t.hidden=true;const ok=$(\"rewSigOk\");if(ok)ok.disabled=!((REW.sigN>=2||REW.sigLen>120)&&REW.face)}catch(x){}URL.revokeObjectURL(u)};im.onerror=()=>toast(\"ما قدرت أقرأ الصورة، جرّب مرة ثانية\");im.src=u});\nfunction rewSigData(){"]);
  P.push(["a.sig=sig;a.text=", "if(!REW.face){toast(\"صوّر وجهك أولاً\");return}a.face=REW.face;a.sig=sig;a.text="]);
  P.push(["(rewSigOk(a.sig)?'<img alt=\"التوقيع\"", "(rewSigOk(a.face)?'<img alt=\"الوجه\" src=\"'+esc(a.face)+'\" style=\"display:block;width:96px;height:120px;object-fit:cover;border:1px solid var(--line);border-radius:8px;margin-top:4px\">':'')+(rewSigOk(a.sig)?'<img alt=\"التوقيع\""]);
  P.push(["sig:a.sig,text:a.text}:null", "sig:a.sig,face:a.face,text:a.text}:null"]);
  /* owner 5 Dec: بطاقة غير مصروفة: خانة اختيار الكاشير بزوايا دائرية وحدود حمراء باهتة */
  html = html.replace("</head>", () => "<style>.rsu select{border:1px solid #efc2bf!important;border-radius:12px!important;background:#fff!important;outline:none!important;box-shadow:none!important}.rsu select:focus{border-color:#b3261e!important}.rsu .btn{border-radius:12px}</style></head>");
  /* owner 5 Dec: «الجرد» صار مربعاً في «المتابعة» بدل صف الرئيسية */
  html = html.replace("</head>", () => "<style>#sxV [data-jcsq]{display:none!important}#apAuto>.card,#apCash>.card{content-visibility:auto;contain-intrinsic-size:auto 420px}li.skr{content-visibility:auto;contain-intrinsic-size:auto 150px}#slOpenList>li{content-visibility:auto;contain-intrinsic-size:auto 90px}body.jcFull.jcApv #tab-apv:not([hidden]){display:block!important}body.jcFull.jcApv #tab-apv>:not(#sxApv):not(#jcView){display:none!important}body.jcFull.jcApv nav.tabs button[aria-selected=true]:not(#jcNavB){color:var(--brand)!important;background:var(--brand-soft)!important}body.jcFull.jcApv #jcNavB{color:var(--muted)!important;background:none!important}html body.jcFull.jcApv.sxOwn section#tab-apv[data-tab]:not([hidden])>#sxApv:not(#sxV):not(#sxX):not(#jcView){display:flex!important}</style><script>(function(){var o=Element.prototype.after;Element.prototype.after=function(){try{if(window.__jcA&&arguments[0]&&arguments[0].id==='jcView')return}catch(e){}return o.apply(this,arguments)}})();setInterval(function(){try{var bd=document.body;if(!bd.classList.contains('jcFull')){window.__jcA=0;bd.classList.remove('jcApv')}if(bd.classList.contains('jcFull')&&!bd.classList.contains('jcApv')&&!window.__jcA&&!window.__jcFix&&typeof S!=='undefined'&&S.owner){var nb=document.querySelector('nav.tabs [data-go=apv]');if(nb){window.__jcFix=1;window.__jcA=1;nb.click();setTimeout(function(){var n=document.getElementById('jcNavB');if(n)n.click();setTimeout(function(){var v=document.getElementById('jcView'),A=document.getElementById('tab-apv');if(v&&A&&document.body.classList.contains('jcFull')){A.appendChild(v);document.body.classList.add('jcApv')}window.__jcFix=0},80)},150)}}if(!window.__jcA){var v0=document.getElementById('jcView'),H=document.getElementById('tab-home');if(v0&&H&&v0.parentNode!==H.parentNode)H.parentNode.insertBefore(v0,H)};var b=document.getElementById('sxApv');if(!b||!(typeof S!=='undefined'&&S.owner))return;if(!b.querySelector('[data-jdgo]')){var g=document.createElement('button');g.type='button';g.className='btn sm ghost';g.dataset.jdgo='1';g.textContent='الجرد';b.appendChild(g)}}catch(e){}},400);/* owner 12 Dec («ما يتنقل بين الأيقونات»): من الجرد في المتابعة، الضغط على أي مربع ثاني يقفل الجرد ويفتح المربع */document.addEventListener('click',function(e){try{var q=e.target.closest&&e.target.closest('[data-sx3^=sxApv]');if(q&&document.body.classList.contains('jcApv')){var bk=document.querySelector('[data-jcback]');if(bk)bk.click();window.__jcA=0;document.body.classList.remove('jcApv')}}catch(_){}},true);document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-jdgo]');if(!t)return;e.preventDefault();e.stopPropagation();window.__jcA=1;var n=document.getElementById('jcNavB');if(n)n.click();setTimeout(function(){var v=document.getElementById('jcView'),A=document.getElementById('tab-apv');if(v&&A&&document.body.classList.contains('jcFull')){A.appendChild(v);document.body.classList.add('jcApv')}},60)},true)</script>" + "</head>");
  /* autolist-bf-5dec: owner: invoices the cashier already finished (count) before the sweep ran are written to slsw too, so their automatic lines show in «معتمدة تلقائياً» */
  P.push(["async function slSweep(){try{if(S.dry||S.slp||S.slSwBusy||!S.db||!Array.isArray(S.ledger))return;", "async function slSweepBf(){try{if(!S.owner||S.dry||S.slp||S.slBfBusy||!S.db||!Array.isArray(S.ledger))return;const qa=S.slqAll||[];if(!qa.length)return;S.slBfBusy=true;if(!S.slBf){try{S.slBf=JSON.parse(localStorage.getItem('slBf')||'{}')}catch(e){S.slBf={}}}const by={};qa.filter(x=>x.status!=='cancelled').forEach(x=>{(by[x.invId]=by[x.invId]||[]).push(x)});const t0=Date.now()-4*864e5;const todo=S.ledger.filter(l=>l&&l.type==='invoice'&&!l.deleted&&!l.ret&&(l.at||0)>t0&&!S.slBf[l.id]&&l.ai&&Array.isArray(l.ai.items)&&l.ai.items.length&&slGoods(l)&&!['receipt','return'].includes(l.ai.docType)&&(by[l.id]||[]).some(x=>x.reviewed)).slice(0,4);if(!todo.length)return;if(!S.slmap){try{const m=await S.db.doc('slmap/main').get();S.slmap=m.exists?Object.assign({},m.data().map||{}):{}}catch(e){S.slmap={}}}if(!S.freshMap){try{const fd=await S.db.doc('fresh/main').get();S.freshMap=fd.exists?Object.assign({},fd.data().codes||{}):{}}catch(e){S.freshMap={}}}if(!S.bcl){try{const d=await S.db.doc('bclink/main').get();S.bcl=d.exists?(d.data().links||{}):{}}catch(e){S.bcl={}}}await pgImgLoad();const cat=await slCat();if(!cat||!cat.length)return;for(const l of todo){try{const d=await S.db.doc('slsw/'+l.id).get();if(!d.exists){const st=slSwBuild(l,cat);slSwLink(st);slSwSent(st);slAuto(st);const lfA=slLeft(st);await S.db.doc('slsw/'+l.id).set({n:0,at:l.rcDoneAt||l.at||Date.now(),al:slAutoList(st,lfA)})}S.slBf[l.id]=1}catch(e){}await new Promise(r=>setTimeout(r,300))}try{localStorage.setItem('slBf',JSON.stringify(S.slBf))}catch(e){}}catch(e){}finally{S.slBfBusy=false}} async function slSweep(){try{setTimeout(()=>{try{slSweepBf()}catch(e){}},2500)}catch(e){}try{if(S.dry||S.slp||S.slSwBusy||!S.db||!Array.isArray(S.ledger))return;"]);
  P.push(["const itemsLeft=open.reduce((a,l)=>a+Math.max(0,l.ai.items.length-linesDone(l.id)),0);", "const itemsLeft=open.reduce((a,l)=>a+Math.min(Math.max(0,l.ai.items.length-linesDone(l.id)),S.slSw&&S.slSw[l.id]?S.slSw[l.id].n:1e9),0);"]);
  P.push(["const itemsLeft=open.reduce((a,l)=>a+Math.max(0,l.ai.items.length-linesDone(l.id)),0),wait=", "const itemsLeft=open.reduce((a,l)=>a+Math.min(Math.max(0,l.ai.items.length-linesDone(l.id)),S.slSw&&S.slSw[l.id]?S.slSw[l.id].n:1e9),0),wait="]);
  /* owner 3 Dec: the cashier's price-review list runs the same background sweep so his counter drops too */
  P.push(["S.slqAll=q;if(!S.cat)slCat().catch(()=>{});let lk={};", "S.slqAll=q;if(!S.cat)slCat().catch(()=>{});try{setTimeout(()=>{try{slSweep()}catch(e){}},1500)}catch(e){}let lk={};"]);
  /* owner 3 Dec: no 14-day window — every invoice that still has work shows (finished ones stay limited to the last 14 days in the lists), and invoice thumbnails load lazily */
  P.push(["});\n  const since=Date.now()-14*864e5;", "});\n  const since=0;"]);
  P.push(["});const since=Date.now()-14*864e5;", "});const since=0;"]);
  P.push(["fin=inv.filter(l=>done(l.id))", "fin=inv.filter(l=>done(l.id)&&(l.at||0)>Date.now()-14*864e5)"]);
  P.push(["const g={};inv.filter(l=>done(l.id)).forEach(", "const g={};inv.filter(l=>done(l.id)&&(l.at||0)>Date.now()-14*864e5).forEach("]);
  P.push(["'كل فواتير آخر 14 يوم رُوجعت ✓'", "'كل الفواتير رُوجعت ✓'"]);
  P.push(["'ما فيه فواتير مقروءة أصنافها في آخر 14 يوم.'", "'ما فيه فواتير مقروءة أصنافها.'"]);
  P.push(["'الأصناف من فواتير آخر 14 يوم':'الباقية: فواتير الموردين آخر 14 يوم'", "'الأصناف من كل الفواتير':'الباقية: فواتير الموردين'"]);
  P.push(["'<img data-apph=\"'+esc(P.join(','))+'\" src=\"/_blob/'+esc(P[0])+'\" alt=\"\" style=\"width:52px;height:52px;", "'<img loading=\"lazy\" decoding=\"async\" data-apph=\"'+esc(P.join(','))+'\" src=\"/_blob/'+esc(P[0])+'\" alt=\"\" style=\"width:52px;height:52px;"]);
  /* owner 3 Dec: the approvals detail lists (period «الكل» = thousands of rows, 17k DOM nodes, 8-19 s freeze) show the latest 60 only; the sweep logs what it found */
  P.push(["its.sort((a,b)=>(b.x.at||0)-(a.x.at||0)).map(one).join(''),true)", "its.sort((a,b)=>(b.x.at||0)-(a.x.at||0)).slice(0,60).map(one).join('')+(its.length>60?'<li class=\"empty\">يعرض آخر 60 فقط — اختر فترة أضيق</li>':''),true)"]);
  P.push(["const dupH=dup.map(a=>a.map(o=>one(o)).join('')).join(", "const dupH=dup.slice(0,15).map(a=>a.map(o=>one(o)).join('')).join("]);
  P.push(["cnt.sort((a,b)=>(b.at||0)-(a.at||0)).map(one).join('')", "cnt.sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,60).map(one).join('')+(cnt.length>60?'<li class=\"empty\">يعرض آخر 60 فقط — اختر فترة أضيق</li>':'')"]);
  P.push(["man.sort((a,b)=>(b.at||0)-(a.at||0)).map(one).join('')", "man.sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,60).map(one).join('')+(man.length>60?'<li class=\"empty\">يعرض آخر 60 فقط — اختر فترة أضيق</li>':'')"]);
  P.push(["auto.sort((a,b)=>(b.at||0)-(a.at||0)).map(one).join('')", "auto.sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,60).map(one).join('')+(auto.length>60?'<li class=\"empty\">يعرض آخر 60 فقط — اختر فترة أضيق</li>':'')"]);
  P.push(["if(ch){try{apCounters()}catch(e){}try{if(!S.owner", "try{diag({stage:'slSw',n:todo.length,r:todo.map(l=>[l.id,(S.slSw[l.id]||{}).n])})}catch(e){}if(ch){try{apCounters()}catch(e){}try{if(!S.owner"]);
  /* owner 3 Dec: the sweep result is kept on the device (localStorage) so the counter does not jump back to 1020 after a reload; re-check every 3 h */
  P.push(["S.slSwBusy=true;S.slSw=S.slSw||{};", "S.slSwBusy=true;S.slSw=S.slSw||(()=>{try{return JSON.parse(localStorage.getItem('slSw')||'{}')}catch(e){return{}}})();"]);
  P.push(["S.slSw[l.id]={n:lf,at:Date.now()};ch=true;", "S.slSw[l.id]={n:lf,at:Date.now()};ch=true;try{localStorage.setItem('slSw',JSON.stringify(S.slSw))}catch(e){}"]);
  P.push(["now-S.slSw[l.id].at>30*6e4", "now-S.slSw[l.id].at>3*36e5"]);
  P.push(["if(!box||!S.owner)return;try{setTimeout(()=>{try{slSweep()}catch(e){}},1200)}", "if(!box||!S.owner)return;S.slSw=S.slSw||(()=>{try{return JSON.parse(localStorage.getItem('slSw')||'{}')}catch(e){return{}}})();try{setTimeout(()=>{try{slSweep()}catch(e){}},1200)}"]);
  P.push(["S.slqAll=q;if(!S.cat)slCat().catch(()=>{});try{setTimeout(()=>{try{slSweep()}catch(e){}},1500)}", "S.slqAll=q;S.slSw=S.slSw||(()=>{try{return JSON.parse(localStorage.getItem('slSw')||'{}')}catch(e){return{}}})();if(!S.cat)slCat().catch(()=>{});try{setTimeout(()=>{try{slSweep()}catch(e){}},1500)}"]);
  /* owner 3 Dec: the sweep result is shared between devices (collection slsw) so the owner's counter follows what a cashier's phone already swept */
  P.push(["const q=S.slqAll||[];if(!q.length)return;const by={};", "if(!S.slSwSh||Date.now()-S.slSwSh>12e4){S.slSwSh=Date.now();try{const sn=await S.db.collection('slsw').get();let c2=0;sn.docs.forEach(d=>{const v=d.data()||{},c=S.slSw[d.id];if(!c||(v.at||0)>(c.at||0)){S.slSw[d.id]={n:v.n,at:v.at||0};c2++}});if(c2){try{localStorage.setItem('slSw',JSON.stringify(S.slSw))}catch(e){}try{apCounters()}catch(e){}}}catch(e){}}const q=S.slqAll||[];if(!q.length)return;const by={};"]);
  P.push(["S.slSw[l.id]={n:lf,at:Date.now()};ch=true;try{localStorage.setItem('slSw',JSON.stringify(S.slSw))}catch(e){}", "S.slSw[l.id]={n:lf,at:Date.now()};ch=true;try{localStorage.setItem('slSw',JSON.stringify(S.slSw))}catch(e){}try{S.db.doc('slsw/'+l.id).set({n:lf,at:S.slSw[l.id].at})}catch(e){}"]);
  /* owner 3 Dec: a grey line «اليوم بدأ: …» on the owner's price-review list and inventory follow-up page — who started today and when, renews daily */
  /* 3 Dec: «تأكد من الرف» is linked to the open stocktake — the shelf count is also a jard count (set), so the item shows as counted */
  P.push(["const ref=S.db.doc('stock/main');const d=await ref.get();if(d.exists)await ref.update({items:{[k]:rec},at:now});else await ref.set({items:{[k]:rec},at:now});S.stk=Object.assign({},S.stk||{},{[k]:rec});S.skEd=null;", "try{const jr=await fetch('/api/jard/count?who='+encodeURIComponent(by),{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:k,q:rec.qty,set:true,cid:'sk'+now.toString(36)+String(k).slice(-4),name:c.name||''})}).then(r=>r.json());if(jr&&jr.err==='photo')toast('الصنف بلا صورة — صوّره من الجرد عشان يتسجّل فيه')}catch(e){}rec.jd=1;const ref=S.db.doc('stock/main');const d=await ref.get();if(d.exists)await ref.update({items:{[k]:rec},at:now});else await ref.set({items:{[k]:rec},at:now});S.stk=Object.assign({},S.stk||{},{[k]:rec});S.skEd=null;"]);
  /* 3 Dec: photos load as they come near the screen (lazy) and a failed photo is retried up to 3 times (the list asked for all of them at once and some stayed blank) */
  P.push(["return P?'<img data-apph=\"'+esc(P)+'\" src=\"/_blob/'+esc(P)+'\" alt=\"\" style=\"display:block;width:100%;height:'+(h||170)+'px;object-fit:contain;background:#fff;cursor:zoom-in\">'", "return P?'<img loading=\"lazy\" decoding=\"async\" data-apph=\"'+esc(P)+'\" src=\"/_blob/'+esc(P)+'\" alt=\"\" style=\"display:block;width:100%;height:'+(h||170)+'px;object-fit:contain;background:#fff;cursor:zoom-in\">'"]);
  html = html.replace("</head>", () => "<script>document.addEventListener('error',function(e){try{var t=e.target;if(!t||t.tagName!=='IMG'||String(t.src).indexOf('/_blob/')<0)return;var n=+(t.dataset.rt||0);if(n>=3)return;t.dataset.rt=String(n+1);var u=t.getAttribute('src');setTimeout(function(){t.removeAttribute('src');t.setAttribute('src',u)},700*(n+1))}catch(x){}},true)</script>" + "</head>");
  /* 3 Dec: a light profiler (diag stage «prof»): times every interval callback and tab switch on the phone, sent every 45s, so the slowness is measured not guessed */
  html = html.replace("</head>", () => "<script>(function(){try{\nvar W=window,ST={},LT={n:0,ms:0,max:0},NV=[],FE={},RS={n:0,ms:0,max:0,b:0},LF=[],EV=[],ER={},TM={},sent=0,CLS=0,T0=Date.now(),INT={};\nfunction rec(o,k,d){var s=o[k]||(o[k]={n:0,ms:0,max:0});s.n++;s.ms+=d;if(d>s.max)s.max=d}\nfunction src(f){return String(f).replace(/\\s+/g,' ').slice(0,60)}\nvar oI=W.setInterval;\nW.setInterval=function(f,ms){var a=[].slice.call(arguments,2);if(typeof f!=='function')return oI.apply(W,arguments);\n var k='I'+ms+':'+src(f);INT[k]=(INT[k]||0)+1;\n return oI.call(W,function(){var t=performance.now();try{return f.apply(this,a)}finally{rec(ST,k,performance.now()-t)}},ms)};\nvar oT=W.setTimeout;\nW.setTimeout=function(f,ms){var a=[].slice.call(arguments,2);if(typeof f!=='function')return oT.apply(W,arguments);\n var k='T'+(ms|0)+':'+src(f);\n return oT.call(W,function(){var t=performance.now();try{return f.apply(this,a)}finally{var d=performance.now()-t;if(d>=4)rec(TM,k,d)}},ms)};\nvar oF=W.fetch;\nif(oF)W.fetch=function(u,o){var t=performance.now(),k=String(typeof u==='string'?u:(u&&u.url)||'').replace(/^https?:\\/\\/[^\\/]+/,'').replace(/[0-9a-f]{12,}/g,'*').replace(/\\?.*/,'').slice(0,50);\n var p=oF.apply(this,arguments);try{p.then(function(r){rec(FE,k,performance.now()-t)},function(){rec(FE,k+'!err',performance.now()-t)})}catch(e){}return p};\nfunction po(type,cb,opt){try{var o=new PerformanceObserver(function(l){try{l.getEntries().forEach(cb)}catch(e){}});o.observe(Object.assign({type:type,buffered:true},opt||{}))}catch(e){}}\npo('longtask',function(e){LT.n++;LT.ms+=e.duration;if(e.duration>LT.max)LT.max=e.duration});\npo('layout-shift',function(e){if(!e.hadRecentInput)CLS+=e.value});\npo('long-animation-frame',function(e){var sc=(e.scripts||[]).map(function(s){return [String(s.invoker||'').slice(0,40),String(s.sourceFunctionName||'').slice(0,30),s.sourceCharPosition,Math.round(s.duration),Math.round(s.forcedStyleAndLayoutDuration||0)]}).sort(function(a,b){return b[3]-a[3]}).slice(0,3);\n LF.push([Math.round(e.duration),Math.round(e.blockingDuration||0),Math.round((e.styleAndLayoutStart&&e.renderStart)?e.startTime+e.duration-e.styleAndLayoutStart:0),sc]);LF.sort(function(a,b){return b[0]-a[0]});LF=LF.slice(0,6)});\npo('event',function(e){if(e.duration>=80){EV.push([e.name,String(e.target&&(e.target.id||e.target.className&&String(e.target.className).slice(0,20)||e.target.tagName)||'').slice(0,24),Math.round(e.duration),Math.round(e.processingStart-e.startTime)]);EV.sort(function(a,b){return b[2]-a[2]});EV=EV.slice(0,8)}},{durationThreshold:80});\npo('resource',function(e){if(String(e.name).indexOf('/_blob/')>=0){RS.n++;RS.ms+=e.duration;RS.b+=e.transferSize||0;if(e.duration>RS.max)RS.max=e.duration}});\ndocument.addEventListener('error',function(e){try{var t=e.target,k=(t&&t.tagName||'?')+':'+String(t&&(t.currentSrc||t.src||'')).replace(/^https?:\\/\\/[^\\/]+/,'').replace(/[0-9a-f]{12,}/g,'*').slice(0,30);ER[k]=(ER[k]||0)+1}catch(x){}},true);\nfunction jank(cb){var n=0,last=performance.now(),bad=0,mx=0;function f(t){var d=t-last;last=t;if(n>0){if(d>50)bad++;if(d>mx)mx=d}if(++n<14)requestAnimationFrame(f);else cb([bad,Math.round(mx)])}requestAnimationFrame(f)}\nfunction wrapGo(){if(typeof W.go!=='function'||W.go.__p)return;var g=W.go;W.go=function(t){var t0=performance.now(),lt0=LT.ms,from=String(window.S&&S.tab);var r=g.apply(this,arguments);var d=performance.now()-t0;\n requestAnimationFrame(function(){requestAnimationFrame(function(){var row=[from+'>'+String(t),Math.round(d),Math.round(performance.now()-t0),Math.round(LT.ms-lt0),null];NV.push(row);if(NV.length>30)NV.shift();jank(function(j){row[4]=j})})});return r};W.go.__p=1}\noI.call(W,wrapGo,500);\nfunction top(o,n){return Object.keys(o).map(function(k){return [k,o[k].n,Math.round(o[k].ms),Math.round(o[k].max)]}).sort(function(a,b){return b[2]-a[2]}).slice(0,n)}\nfunction send(){try{if(sent>=20||typeof W.diag!=='function'||typeof S==='undefined'||!S.db)return;\n var tp=top(ST,8);if(!tp.length&&!NV.length)return;sent++;\n var c=navigator.connection||{},tabs=[].map.call(document.querySelectorAll('section[data-tab]'),function(s){return [s.id||s.getAttribute('data-tab')||s.className.slice(0,12),s.getElementsByTagName('*').length]});\n var o={stage:'prof',v:2,secs:Math.round((Date.now()-T0)/1000),top:tp,tm:top(TM,6),fe:top(FE,8),lt:[LT.n,Math.round(LT.ms),Math.round(LT.max)],nav:NV.slice(),lf:LF,ev:EV,img:[RS.n,Math.round(RS.ms),Math.round(RS.max),RS.b],er:ER,cls:Math.round(CLS*1000)/1000,\n  mem:(performance.memory?[Math.round(performance.memory.usedJSHeapSize/1048576),Math.round(performance.memory.totalJSHeapSize/1048576)]:null),nodes:document.getElementsByTagName('*').length,tabs:tabs,\n  dev:[navigator.deviceMemory||null,navigator.hardwareConcurrency||null,c.effectiveType||null,c.rtt||null,c.downlink||null,W.innerWidth,W.innerHeight],ints:Object.keys(INT).length,intN:Object.keys(INT).reduce(function(a,k){return a+INT[k]},0),hid:document.hidden?1:0};\n if(sent===1){try{var n=performance.getEntriesByType('navigation')[0];o.nt=n?[Math.round(n.domInteractive),Math.round(n.domContentLoadedEventEnd),Math.round(n.loadEventEnd)]:null;var fc=performance.getEntriesByName('first-contentful-paint')[0];o.fcp=fc?Math.round(fc.startTime):null}catch(x){}}\n W.diag(o);ST={};TM={};FE={};LT={n:0,ms:0,max:0};NV=[];LF=[];EV=[];RS={n:0,ms:0,max:0,b:0};ER={};CLS=0}catch(e){}}\noI.call(W,send,45000);\ndocument.addEventListener('visibilitychange',function(){if(document.hidden)send()});\n}catch(e){}})();</script>" + "</head>");
  html = html.replace("</head>", () => "<script>(function(){try{\nvar F=0,O=null,T=null,V=0,R=true,t0=0,LB=null,LT=0,K=null,PE=null,LM=0,LBL='',SM=false,of=window.fetch;\nif(of)window.fetch=function(i){var u=String(i&&i.url||i||''),p=of.apply(this,arguments);if(Date.now()-LT>400||/\\/api\\/(changes|short$|zatca\\/status|readstat|pp\\/state)/.test(u))return p;var g=LT;F++;var d=function(){if(g===LT&&F>0)F--};try{p.then(d,d)}catch(e){d()}return p};\nvar AT=['data-sxv','data-sx2','data-sx3','data-sxu','data-go','data-jx','data-jcsq','id'];\nvar st=document.createElement('style');st.textContent='[data-pct]{position:relative!important}[data-pct]::after{content:attr(data-pct);position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;background:#0f5c43;color:#fff;border-radius:inherit;font:700 var(--pf,17px) system-ui,sans-serif;direction:ltr;z-index:5;pointer-events:none}[data-pcts]{position:relative!important;overflow:hidden!important}[data-pcts]::after{content:\"\";position:absolute;left:0;top:0;bottom:0;width:var(--pw,0%);background:rgba(15,92,67,.78);border-radius:inherit;z-index:5;pointer-events:none;transition:width .12s linear}';document.head.appendChild(st);\ntry{new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var n=ms[i].target,p=n&&(n.nodeType===3?n.parentNode:n);if(p&&p.id==='tabPct')continue;LM=Date.now();break}}).observe(document.body,{childList:true,subtree:true,characterData:true})}catch(e){}\nvar SQ='button,[role=button],[data-go],[data-sxv],[data-sx2],[data-sx3],a[href],summary,label[for],[onclick]',PN=0;\n/* 4 Dec: any tappable thing, even a tiny icon/emoji/photo: the nearest ancestor that looks tappable (cursor:pointer) counts, and replaced elements (img, svg, input) borrow their parent because they cannot draw the fill */\nfunction pick(t){var b=t.closest&&t.closest(SQ);if(!b){var x=t,n=0;while(x&&x!==document.body&&n<6){var cs='';try{cs=getComputedStyle(x).cursor}catch(e){}if(cs==='pointer'||cs==='zoom-in'){b=x;break}x=x.parentElement;n++}}\n if(!b)return null;var g=0;while(b&&g++<4&&b!==document.body&&b.parentElement&&(/^(IMG|INPUT|SELECT|TEXTAREA|CANVAS|VIDEO)$/i.test(b.tagName)||(b.namespaceURI||'').indexOf('svg')>=0))b=b.parentElement;return b}\ndocument.addEventListener('click',function(e){var t=e.target,b=pick(t);if(!b||b.disabled||b.id==='tabPct'||b===document.body||b===document.documentElement)return;var r=b.getBoundingClientRect();SM=(r.height<34||r.width<34||r.height>200);LT=Date.now();F=0;LB=b;LBL=(b.textContent||'').replace(/[0-9()\\s]+$/,'').trim();K=null;for(var i=0;i<AT.length;i++){var v=b.getAttribute(AT[i]);if(v){K=[AT[i],v];break}}\n if(!K){var id='p'+(++PN);b.setAttribute('data-pctk',id);K=['data-pctk',id]}\n if(!b.hasAttribute('data-pct')&&!b.hasAttribute('data-pcts')){start();setTimeout(function(){R=true},150)}},true);\nfunction find(){if(!K)return null;var a=document.querySelectorAll('['+K[0]+'=\"'+K[1].replace(/\"/g,'\\\\\"')+'\"]');for(var i=0;i<a.length;i++){if(a[i].getClientRects().length>0)return a[i]}\n if(LBL){var c=document.querySelectorAll(SQ);for(var j=0;j<c.length;j++){if(c[j].getClientRects().length>0&&(c[j].textContent||'').replace(/[0-9()\\s]+$/,'').trim()===LBL)return c[j]}}return null}\nfunction spn(){var a=document.querySelectorAll('.spn');for(var i=0;i<a.length;i++){if(a[i].getClientRects().length>0)return true}return false}\nfunction show(t){var e=K&&find();if(K&&!e){if(O)O.style.display='none';return}if(e){if(PE&&PE!==e)clr();PE=e;if(SM){e.style.setProperty('--pw',V+'%');e.setAttribute('data-pcts','1')}else{try{e.style.setProperty('--pf',Math.max(10,Math.min(17,Math.round(e.getBoundingClientRect().height*.42)))+'px')}catch(x){}e.setAttribute('data-pct',t)}if(O)O.style.display='none';return}\n clr();\n if(!O){O=document.createElement('div');O.id='tabPct';O.style.cssText='position:fixed;left:50%;top:40%;transform:translateX(-50%);z-index:99998;pointer-events:none;background:rgba(15,92,67,.93);color:#fff;border-radius:14px;padding:10px 20px;font:700 20px system-ui,sans-serif;direction:ltr;box-shadow:0 4px 18px rgba(0,0,0,.25)';document.body.appendChild(O)}\n O.style.display='';O.textContent=t}\nfunction clr(){if(PE){PE.removeAttribute('data-pct');PE.removeAttribute('data-pcts');try{PE.style.removeProperty('--pw')}catch(x){}PE=null}}\nfunction hide(){if(T){clearInterval(T);T=null}clr();if(O)O.style.display='none'}\nfunction tick(){var el=Date.now()-t0;var q=Date.now()-LM>200||el>700;var tgt=!R?45:(F>0||spn()||el<150||!q)?88:100;if(el>9000)tgt=100;\n if(V<tgt)V=Math.min(tgt,V+(tgt===100?Math.max(20,Math.round((tgt-V)/2)):Math.max(1,Math.round((tgt-V)/5))));else if(V<88&&el%3===0)V++;\n show(V+'%');if(V>=100){clearInterval(T);T=null;setTimeout(hide,160)}}\nfunction start(){if(document.hidden||document.getElementById('bootSpin'))return;\n if(T&&Date.now()-t0<1500)return;if(!(LB&&Date.now()-LT<1500))K=null;\n V=1;R=false;t0=Date.now();show('1%');if(!T)T=setInterval(tick,70)}\nfunction done(){setTimeout(function(){R=true},80)}\nfunction wrap(n,key){var f=window[n];if(typeof f!=='function'||f.__tp)return;\n var w=function(){var ch=false;try{ch=typeof S!=='undefined'&&arguments[0]!==undefined&&S[key]!==arguments[0]}catch(e){}\n  if(ch)start();var r;try{r=f.apply(this,arguments)}catch(e){if(ch)done();throw e}\n  if(ch){if(r&&typeof r.then==='function')r.then(done,done);else done()}return r};\n w.__tp=1;try{window[n]=w}catch(e){}}\nsetInterval(function(){wrap('go','tab');wrap('cwGo','cw')},700);\n}catch(e){}})();</script>" + "</head>");
  /* 3 Dec (measured on the phone: this tick cost 667 ms per 13 runs, max 193 ms): the background re-render of the cashier tab runs every 3 s and not while the page is hidden; the observers still redraw it on every change */
  html = html.split("setInterval(tick,1500);tick();window.sxTick=tick;").join("setInterval(function(){if(!document.hidden)tick()},3000);tick();window.sxTick=tick;");
  /* 3 Dec: «الجرد» / «الربط» squares belong to the home row only — they were also added to the settings squares (duplicates) */
  P.push(["j=document.getElementById('jcNavB');if(!v||!j)return;if(v.querySelector('[data-jcsq]'))return;", "j=document.getElementById('jcNavB');if(!v||!j)return;if(typeof S!=='undefined'&&S.tab!=='home'){var o=v.querySelector('[data-jcsq]');if(o)o.remove();return}if(v.querySelector('[data-jcsq]'))return;"]);
  /* 3 Dec: «باركود داخلي» opened full screen (the squares row was removed); it keeps the row like المخزون / الصلاحية */
  P.push(["if(cw==='menu'||cw==='sk'||cw==='xp'||cw==='as'){grp='H';host=tc;if(cw==='sk')sel=['c','sk'];", "if(cw==='menu'||cw==='sk'||cw==='xp'||cw==='as'||cw==='ib'){grp='H';host=tc;if(cw==='sk')sel=['c','sk'];else if(cw==='ib')sel=['c','ib'];"]);
  P.push(["if(bad)o.np=(o.np||0)+1})});return out}\nfunction rewParts(", "if(bad)o.np=(o.np||0)+1})});try{for(const ym of months){const jd=await S.db.doc('slday/jrw-'+ym).get();const dd=jd&&jd.exists?(jd.data().days||{}):{};const nms=[emp].concat(sm).filter((x,i,A)=>x&&A.indexOf(x)===i);for(const d in dd){if(d<a||d>b||d<rewStart())continue;let n=0;nms.forEach(x=>{n+=+((dd[d]||{})[x])||0});if(n>0){const o=get(d);o.jd=(o.jd||0)+n}}}}catch(e){}return out}\nfunction rewParts("]);
  P.push(["bal:0,np:0,dsc:0};for(let d=a;d<=b;d=rewAddD(d,1)){const o=daily[d]", "bal:0,np:0,dsc:0,jd:0};for(let d=a;d<=b;d=rewAddD(d,1)){const o=daily[d]"]);
  P.push(["dsc:Math.round((+t.dsc||0)*100)/100};o.total=Math.max(0,Math.round((o.sales+(o.dlv||0)+(o.prep||0)+o.item+o.fresh+o.bal+(o.dsc||0)-o.short)*100)/100)", "dsc:Math.round((+t.dsc||0)*100)/100,jard:+e.jardPay>0?Math.round((+t.jd||0)*(+e.jardPay)*100)/100:0};o.total=Math.max(0,Math.round((o.sales+(o.dlv||0)+(o.prep||0)+o.item+o.fresh+o.bal+(o.dsc||0)+(o.jard||0)-o.short)*100)/100)"]);
  P.push(["...(+P.dsc>0?[['مكافأة الخصومات','من مبلغ الخصم',P.dsc]]:[]),['الأصناف'", "...(+P.dsc>0?[['مكافأة الخصومات','من مبلغ الخصم',P.dsc]]:[]),...(+(P.e&&P.e.jardPay)>0?[['مكافأة الجرد',(t.jd||0)+' صنف × '+rewFmt(+P.e.jardPay),P.jard]]:[]),['الأصناف'"]);
  P.push(["'freshPay','balPay','salary'].some", "'freshPay','balPay','jardPay','salary'].some"]);
  P.push(["+SEC('الموازنة المضبوطة',ROW('كل موازنة ما تعدّت السماح يأخذ',IN(n,'balPay')+'<span class=\"small\">ريال</span>'))", "+SEC('الموازنة المضبوطة',ROW('كل موازنة ما تعدّت السماح يأخذ',IN(n,'balPay')+'<span class=\"small\">ريال</span>'))+SEC('الجرد',ROW('كل صنف يجرده يأخذ',IN(n,'jardPay')+'<span class=\"small\">ريال</span>'),'المكافأة للموظف اللي جرد الصنف. اترك الخانة فاضية لإيقافها.')"]);
  P.push(["if(+e.salary>0)P.push('الراتب '+e.salary+' ﷼');return '<div class=\"small\" style=\"margin:4px 0", "if(+e.jardPay>0)P.push('الجرد ← '+e.jardPay+' ﷼ للصنف');if(+e.salary>0)P.push('الراتب '+e.salary+' ﷼');return '<div class=\"small\" style=\"margin:4px 0"]);
  P.push(["function slLockMsg(TD){", "function empName(s){return String(s||'').replace(/^الجرد \\((.*)\\)$/,'$1').replace(/\\s+(مبيعات|توصيل)$/,'').trim()}\nfunction empTd(){return Math.floor((Date.now()+108e5)/864e5)*864e5-108e5}\nfunction empActs(){const t0=empTd(),A=[];const add=(k,w,t)=>{w=empName(w);t=+t;if(w&&w!=='تلقائي'&&t>=t0&&t<=Date.now()+6e4)A.push({k:k,w:w,t:t})};\n  (S.ledger||[]).forEach(l=>{if(l&&l.type==='invoice'&&!l.deleted)add('inv',l.cashier,l.at)});\n  (S.slqAll||[]).forEach(q=>{if(q)add('price',q.cashier,q.at)});\n  Object.values(S.stk||{}).forEach(c=>{if(c&&['cnt','chk','jard'].includes(c.src)&&c.by&&c.by!=='فاتورة (قراءة)')add('jard',c.by,c.at)});\n  (S.expiry||[]).forEach(x=>{if(x)add('xp',x.cashier,x.at)});\n  return A}\nconst EMK={inv:['🧾','الفواتير'],price:['🏷️','الأسعار'],jard:['📦','الجرد'],xp:['⏳','الصلاحية']};\nfunction empHM(t){return new Date(t+108e5).toISOString().slice(11,16)}\nfunction empAgo(t){const m=Math.max(0,Math.floor((Date.now()-t)/6e4));if(m<10)return '<span style=\"color:var(--good);font-weight:700\">جاري الآن</span>';const h=Math.floor(m/60),r=m%60;return '<span style=\"color:var(--bad);font-weight:700\">متوقف منذ '+(h?h+' س ':'')+(r||!h?r+' د':'')+'</span>'}\n/* owner 3 Dec: under each work icon — who started it today, the last move, and «جاري الآن» / «متوقف منذ» */\nfunction whoStartLine(k){const g={};empActs().filter(a=>a.k===k).forEach(a=>{const o=g[a.w]=g[a.w]||{f:a.t,l:a.t,n:0};if(a.t<o.f)o.f=a.t;if(a.t>o.l)o.l=a.t;o.n++});const ic=(EMK[k]||[''])[0],ns=Object.keys(g).sort((a,b)=>g[a].f-g[b].f);\n  if(!ns.length)return '<div class=\"small muted\" style=\"margin:6px 0\">'+ic+' ما بدأ أحد اليوم</div>';\n  return '<div class=\"small\" style=\"margin:6px 0;line-height:1.9\">'+ns.map(n=>{const o=g[n];return '<div>'+ic+' بدأ: <b>'+esc(n)+' '+empHM(o.f)+'</b><br>آخر حركة '+empHM(o.l)+' · '+o.n+'<br>'+empAgo(o.l)+'</div>'}).join('')+'</div>'}\nfunction empBody(){const A=empActs(),P=S.pres||{},pn={},names={};A.forEach(a=>{names[a.w]=1});Object.keys(P).forEach(k=>{const n=empName(P[k]&&P[k].name||k);if(P[k]&&(P[k].at||0)>=empTd()){names[n]=1;if(!pn[n]||P[k].at>pn[n].at)pn[n]=P[k]}});\n  const rows=Object.keys(names).map(n=>{const m=A.filter(a=>a.w===n);return {n:n,m:m,f:m.length?Math.min.apply(0,m.map(a=>a.t)):9e15}}).sort((a,b)=>a.f-b.f);\n  if(!rows.length)return '<div class=\"small muted\" style=\"margin-top:8px\">ما فيه حركة اليوم</div>';\n  return '<div style=\"margin-top:8px\">'+rows.map(r=>{const p=pn[r.n],on=p&&Date.now()-(p.at||0)<15e4;\n    const ks=Object.keys(EMK).map(k=>{const m=r.m.filter(a=>a.k===k);if(!m.length)return '';const f=Math.min.apply(0,m.map(a=>a.t)),l=Math.max.apply(0,m.map(a=>a.t));return '<div class=\"small\">'+EMK[k][0]+' '+EMK[k][1]+': بدأ '+empHM(f)+' · '+m.length+' · '+empAgo(l)+'</div>'}).join('');\n    return '<div style=\"border-top:1px solid var(--line);padding:7px 0\"><b>'+esc(r.n)+'</b> <span class=\"small\" style=\"'+(on?'color:var(--good);font-weight:700':'color:#888')+'\">'+(on?'داخل البرنامج':(p?'آخر دخول '+empHM(p.at):''))+'</span>'+(ks||'<div class=\"small muted\">ما سوّى شي بعد</div>')+'</div>'}).join('')+'</div>'}\nfunction empDraw(){if(!S.owner)return;const sec=$('tab-apv');if(!sec)return;let b=$('apEmp');if(!b){b=document.createElement('div');b.id='apEmp';b.className='card';b.style.padding='10px';const c=$('apCounters');if(c&&c.parentNode)c.parentNode.insertBefore(b,c);else sec.appendChild(b)}\n  const op=!!S.empOpen;if(op&&(!S.presAt||Date.now()-S.presAt>45e3)){S.presAt=Date.now();try{S.db.collection('pres').get().then(sn=>{const P={};sn.docs.forEach(d=>{P[d.id]=d.data()});S.pres=P;empDraw()}).catch(()=>{})}catch(e){}}\n  b.innerHTML='<div data-empt role=\"button\" tabindex=\"0\" style=\"cursor:pointer;border:'+(op?'2px solid var(--brand)':'1px solid var(--line)')+';border-radius:12px;padding:8px;text-align:center\"><b>👥 متابعة الموظفين</b></div>'+(op?empBody():'')}\nif(!window.__empClk){window.__empClk=1;document.addEventListener('click',function(e){const t=e.target&&e.target.closest&&e.target.closest('[data-empt]');if(!t)return;S.empOpen=!S.empOpen;try{empDraw()}catch(x){}clearInterval(S.empT);if(S.empOpen)S.empT=setInterval(function(){try{if(document.visibilityState==='visible')empDraw()}catch(x){}},3e4)})}\n/* presence: a device with the ledger open writes one small doc per employee every minute (owner reads it in «متابعة الموظفين») */\nif(!window.__presT){window.__presT=1;const pw=function(){try{if(document.visibilityState!=='visible'||!S.db||!S.uid||S.owner)return;const n=empName(curCashier()||S.myName||'');if(!n||n.indexOf('/')>=0)return;S.db.doc('pres/'+n).set({name:n,at:Date.now()}).catch(function(){})}catch(e){}};setTimeout(pw,8000);setInterval(pw,6e4)}\nfunction slLockMsg(TD){"]);
  P.push(["data-slpx>✕</button></div></div>'\n    +'<div style=\"display:flex;gap:8px;margin:8px 0\"><div style=\"flex:1;border:1px solid var(--line);border-radius:12px;padding:8px 10px;text-align:center\"><div style=\"font-size:1.6em;font-weight:800;color:'+(left?", "data-slpx>✕</button></div></div>'\n    +(S.owner?whoStartLine('price'):'')\n    +'<div style=\"display:flex;gap:8px;margin:8px 0\"><div style=\"flex:1;border:1px solid var(--line);border-radius:12px;padding:8px 10px;text-align:center\"><div style=\"font-size:1.6em;font-weight:800;color:'+(left?"]);
  P.push(["data-cfback>↩️ الفواتير</button></div>'\n   +'<div style=\"display:flex;gap:6px;margin:8px 0\"><button class=\"btn sm '+(days===1", "data-cfback>↩️ الفواتير</button></div>'\n   +whoStartLine('jard')\n   +'<div style=\"display:flex;gap:6px;margin:8px 0\"><button class=\"btn sm '+(days===1"]);
  /* owner 3 Dec: a name that differs from the catalogue only by the pack size «(1×20)» is not a name change — it kept showing «اسم جديد» for items already entered */
  P.push(["function slAuto(st){", "function slNmNe(a,b){/* owner 3 Dec: a name that differs only by the pack size «(1×20)» is not a new name */try{return slNm(slPackStrip(String(a||'')))!==slNm(slPackStrip(String(b||'')))}catch(e){return slNm(a)!==slNm(b)}}\nfunction slAuto(st){"]);
  P.push(["(x.newName&&slNm(x.newName)!==slNm(x.p.name))", "(x.newName&&slNmNe(x.newName,x.p.name))"]);
  P.push(["(!!o.newName&&slNm(o.newName)!==slNm(p.name))", "(!!o.newName&&slNmNe(o.newName,p.name))"]);
  P.push(["if(nm&&slNm(nm)!==slNm(q.name))d.push('الاسم')", "if(nm&&slNmNe(nm,q.name))d.push('الاسم')"]);
  /* owner 3 Dec: a free line of a product also paid in the same invoice = the same item (same barcode and cost, quantity added to stock, no step); the «مجاني» labels are removed */
  P.push(["function slNmNe(a,b){", "function slFreeToks(it,ar){const raw=String(ar?(it.nameAr||''):(it.name||''));let s=raw.replace(/\\([^)]*[\\d*×][^)]*\\)/g,' ').replace(/\\(\\s*مجاني\\s*\\)/g,' ').replace(/مجاني|مجانا|مجانى|هدية|free|FREE|bonus/g,' ');s=ar?s.replace(/[ً-ٟ]/g,'').replace(/[آأإ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي'):s.toUpperCase();return new Set(s.split(ar?/[^ء-ي]+/:/[^A-Z0-9]+/).filter(t=>t.length>1))}\nfunction slIsFreeIt(it){const n=String((it.name||'')+' '+(it.nameAr||''));return !it.manual&&(/مجاني|مجانا|هدية/.test(n)||(+it.price===0&&!(+it.total>0)))}\nfunction slFreeSib(items,i){try{const it=items[i];if(!it||!slIsFreeIt(it))return -1;let best=-1,bd=1e9,tie=false;for(const ar of [false,true]){const F=slFreeToks(it,ar);if(F.size<2)continue;best=-1;bd=1e9;tie=false;items.forEach((o,j)=>{if(j===i||!o||slIsFreeIt(o))return;const P=slFreeToks(o,ar);if(P.size<F.size)return;for(const t of F)if(!P.has(t))return;const d=P.size-F.size;if(d<bd){bd=d;best=j;tie=false}else if(d===bd)tie=true});if(best>=0&&!tie)return best}return -1}catch(e){return -1}}\nfunction slFreeCode(items,it){const i=items.indexOf(it);const j=slFreeSib(items,i);if(j<0)return null;const k=slKey(items[j]);return (k&&S.slmap&&S.slmap[k])||null}\nfunction slFreeLink(st){/* owner 3 Dec: a free (gift) line of a product that is also paid in the same invoice is the same item — same barcode, same cost, its quantity is ours; it needs no step */const its=st.items.map(x=>x.it);st.items.forEach(x=>{if(x.bc||x.skip||!x.free)return;const j=slFreeSib(its,x.i);if(j<0)return;const s=st.items[j];if(!s||!s.bc||!s.p)return;const ok=slSetBc(x,s.bc,'p',true);if(ok){x.freeOf=s.i;x.linked={by:'نفس الصنف المدفوع',at:Date.now()};try{x.newCost=x.p.cost;x.newPrice=x.p.price}catch(e){}}})}\nfunction slNmNe(a,b){"]);
  P.push(["x.on=!!(!x.sent&&x.p&&x.bc&&(slNe(x.newCost,x.p.cost)", "x.on=!!(!x.sent&&x.p&&x.bc&&!x.freeOf&&(slNe(x.newCost,x.p.cost)"]);
  P.push(["at:L.at}}}\n  slRender()}", "at:L.at}}}\n  try{slFreeLink(st)}catch(e){}slRender()}"]);
  P.push(["if(ok)o.linked={by:L.by||'',at:L.at}}}}\nfunction slSwSent", "if(ok)o.linked={by:L.by||'',at:L.at}}}try{slFreeLink(st)}catch(e){}}\nfunction slSwSent"]);
  P.push(["ai.items.forEach(it=>{const key=slKey(it),code=key&&S.slmap[key];if(!code)return;const k=slBc(code)", "ai.items.forEach(it=>{const key=slKey(it);let code=key&&S.slmap[key];if(!code){try{code=slFreeCode(ai.items,it)}catch(e){}}if(!code)return;const k=slBc(code)"]);
  P.push(["' · <b style=\"color:#b45309\">🎁 سطر مجاني — تكلفته في سمارت لايف ما تتغيّر</b>'", "''"]);
  P.push(["(x.free?' · 🎁 مجاني':'')", "''"]);
  P.push(["(x.free&&!isW?'<div class=\"small\" style=\"color:#b45309;font-weight:700\">🎁 سطر مجاني — تكلفته في سمارت لايف ما تتغيّر</div>':'')", "''"]);
  /* owner 3 Dec: the same «اليوم بدأ» line on the «شغل اليوم» card of the approvals page */
  P.push(["أول مرة يدخل الدفتر</div><div style=\"display:flex;gap:6px;flex-wrap:wrap\">'+ks.map", "أول مرة يدخل الدفتر</div>'+whoStartLine('price')+'<div style=\"display:flex;gap:6px;flex-wrap:wrap\">'+ks.map"]);
  /* owner 3 Dec: «متابعة الموظفين» card redraws with the approvals counters */
  P.push(["function apCounters(){const box=$('apCounters');if(!box||!S.owner)return;", "function apCounters(){try{empDraw()}catch(e){}const box=$('apCounters');if(!box||!S.owner)return;"]);
  /* owner 3 Dec: the invoices list stops redrawing / flashing on every snapshot or sweep — only when what it shows changed */
  P.push(["if(S.slListOpen&&o2&&!o2.hidden&&!S.slp)slList()},800)", "if(S.slListOpen&&o2&&!o2.hidden&&!S.slp&&slListSigNow()!==S.slListSig)slList()},800)"]);
  P.push(["try{if(!S.owner&&S.slListOpen&&!S.slp&&$('slpBox')&&!$('slpBox').hidden)slList()}catch(e){}", ""]);
  P.push(["async function slList(){const box=slOverlay();", "/* owner 3 Dec: the invoices list redraws (and flashes «⏳ …») only when something it shows really changed — not on every snapshot or sweep */\nfunction slListSigNow(){return (S.ledger||[]).filter(l=>l&&l.type==='invoice').length+'|'+(S.openQ||[]).map(q=>q.id+q.status).join(',')}\nasync function slList(){try{S.slListSig=slListSigNow()}catch(e){}const box=slOverlay();"]);
  /* owner 3 Dec: items created in the POS (counted new in its inventory) are invisible to the Smart Life catalogue, so «تعديل الأسعار» search said «غير موجود» — the catalogue now also contains the items the POS added (positem k=new, latest price) */
  P.push(["cat.forEach(p=>{p.n=normAr(p.name).toLowerCase()});S.cat=cat;S.catAt=meta&&meta.at||0;", "try{const have=new Set(cat.map(p=>slBc(p.code)));const pn=await S.db.collection('positem').where('k','==','new').get();const pp={};try{const pr=await S.db.collection('positem').where('k','==','price').get();pr.docs.forEach(d=>{const x=d.data()||{};if(x.code&&+x.p1>0&&(!pp[x.code]||(x.at||0)>pp[x.code].at))pp[x.code]={at:x.at||0,p:+x.p1}})}catch(e){}pn.docs.forEach(d=>{const x=d.data()||{};if(!x.code)return;const k=slBc(x.code);if(!k||have.has(k)||!(+x.p1>0))return;have.add(k);const p=(pp[x.code]&&pp[x.code].at>(x.at||0))?pp[x.code].p:+x.p1;cat.push({code:String(x.code),name:String(x.n1||''),price:p,cost:0,sid:0,did:0,dprice:p,dcost:0})})}catch(e){}cat.forEach(p=>{p.n=normAr(p.name).toLowerCase()});S.cat=cat;S.catAt=meta&&meta.at||0;"]);
  /* owner 3 Dec: price edit saves directly */
  P.push(["'✓ أرسل لصاحب المحل يعتمده'", "'✓ احفظ التعديل'"]);
  P.push(["'✓ انرسل لصاحب المحل يعتمده'", "'✓ انحفظ التعديل'"]);
  P.push(["'✓ انرسل لصاحب المحل يعتمده'", "'✓ انحفظ التعديل'"]);
  P.push(["✓ انرسل تعديل «", "✓ انحفظ تعديل «"]);
  /* owner 3 Dec: skWarnN memo — the closing tab rebuilt every stock row (with sold figures) on each 1.5 s tick and every DOM change: loaf records of 5-35 s on the phones */
  P.push(["function skWarnN(){try{return S.stk?skRows().filter(x=>x.warn).length:0}catch(e){return 0}}", "function skWarnN(){try{if(!S.stk)return 0;const now=Date.now(),sig=(S.ledger||[]).length+'|'+Object.keys(S.stk).length+'|'+(S.expiry||[]).length,m=window.__skw;if(m&&m.stk===S.stk&&m.sig===sig&&now-m.t<30000)return m.n;const n=skRows().filter(x=>x.warn).length;window.__skw={stk:S.stk,sig:sig,t:now,n:n};return n}catch(e){return 0}}"]);
  /* owner 3 Dec: no update bar, no who prompt: updates only on close and reopen; the stored cashier name is kept (asked only when none is stored or he taps «مو أنت؟ غيّر») */
  P.push(["if(v&&+v>+APPV&&!$('updBar')&&S.owner){", "if(false){"]);
  P.push(["if(!force&&whoFresh())return Promise.resolve(curCashier());", "if(!force&&(whoFresh()||(()=>{try{const s=localStorage.getItem('ledger-cashier');return !!s&&L.includes(s)}catch(e){return false}})())){try{const s=localStorage.getItem('ledger-cashier');if(s&&L.includes(s)&&curCashier()!==s)whoSet(s)}catch(e){}return Promise.resolve(curCashier())}"]);
  /* owner 3 Dec: a supplier registered again under a new name (دجاج الوطن → فروج الوطن الطازجة) lost its barcode links; a line with no link for this supplier takes the link of the same line name from another supplier (one code, or the supplier whose name shares a word) */
  P.push(["const k=slLinkK(st.r,x,part),L=k&&S.bcl[k];", "const k=slLinkK(st.r,x,part),L=k&&(S.bcl[k]||((part==='w'?(x.w||{}):x).bc||x.skip?null:slLinkAlt(st.r,x,part)));"]);
  P.push(["async function slLinkApply(st){", "function slLinkAlt(r,x,part){try{const ik=slKey(x.it);if(!ik)return null;const me=slSupK(r),now=Date.now();const NC=window.__slaN||(window.__slaN={}),N0=t=>String(t||'').toLowerCase().replace(/\\([^)]*\\)/g,' ').replace(/\\b\\d+\\s*x\\s*\\d+\\b/g,' ').replace(/(\\d)\\s+(ml|l|g|kg|gm|مل|لتر|جم|جرام)(?![a-z؀-ۿ])/g,'$1$2').split(/[^0-9a-z؀-ۿ.]+/).filter(Boolean).filter(w=>!/^\\d{4,}$/.test(w)&&w!=='vit'&&!/^(اسم|غير|واضح)$/.test(w)).map(w=>/^(lbn|ldn|lun|labn|laban|lban)$/.test(w)?'laban':/^(mlk|milk)$/.test(w)?'milk':w).sort().join(' ');const N=t=>{const s=String(t||'');return NC[s]!==undefined?NC[s]:(NC[s]=N0(s))};const nk=N(ik);if(!nk)return null;const LC=t=>{const m=String(t||'').match(/^\\s*(\\d{4,6})\\s/);return m?m[1]:''};const SZ=t=>(String(t||'').toLowerCase().match(/\\d+\\s?(ml|kg|gm|g|l)(?![a-z])/g)||[]).map(z=>z.replace(/\\s/g,'')).join(',');const lc=LC(ik),sz=SZ(ik);const nm=id=>{const s=(S.suppliers||[]).find(z=>z.id===id);return s?s.name:''};const W=t=>new Set(String(t||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').split(/\\s+/).filter(w=>w.length>=3&&!/^(ال)?(دجاج|فروج|دواجن|للدواجن|طازجه|شركه|مؤسسه|مصنع|تجاريه|للتجاره|للمواد|غذائيه|البان|الالبان|حليب)$/.test(w)));const mw=W(nm(r.supplierId));const C=[];for(const key in (S.bcl||{})){const i=key.indexOf('|');if(i<1)continue;const sup=key.slice(0,i);let rest=key.slice(i+1);const isW=rest.slice(-2)==='|w';if((part==='w')!==isW)continue;if(isW)rest=rest.slice(0,-2);const exact=rest===ik;let byc=false;if(!exact&&N(rest)!==nk){if(!(lc&&LC(rest)===lc&&(!sz||!SZ(rest)||SZ(rest)===sz)))continue;byc=true}if(sup===me&&exact)continue;const L=S.bcl[key];if(!L||!L.code||now-(L.at||0)>365*864e5)continue;let sc=0;if(sup!==me)W(nm(sup)).forEach(w=>{if(mw.has(w))sc++});C.push({L,sc,same:sup===me,exact,byc})}if(!C.length)return null;const one=a=>a.length&&new Set(a.map(c=>slBc(c.L.code))).size===1?a.sort((p,q)=>(q.L.at||0)-(p.L.at||0))[0].L:null;const pickT=A=>{if(!A.length)return undefined;const sm=A.filter(c=>c.same);if(sm.length)return one(sm);const b=Math.max(...A.map(c=>c.sc));if(b>=1)return one(A.filter(c=>c.sc===b));return one(A.filter(c=>c.exact))};const r1=pickT(C.filter(c=>!c.byc));if(r1!==undefined)return r1;const C2=C.filter(c=>c.byc&&(c.same||c.sc>=1));return C2.length?one(C2):null}catch(e){return null}}\nasync function slLinkApply(st){"]);
  /* owner 3 Dec: who asked once per session (on opening the app); not again on reloads, invoices or reviews unless he taps «مو أنت؟ غيّر» */
  P.push(["return Date.now()-t<WHO_MS&&!!$('cCashier').value", "return t>0&&!!$('cCashier').value"]);
  P.push(["who=await whoAmI(true)||who", "who=await whoAmI(!whoFresh())||who"]);
  /* owner 3 Dec: links again after the draft is restored (a saved draft put back «no barcode» over a line the link had just filled) */
  P.push(["if(!S.dry)await slDraftLoad(st0);if(S.slp!==st0)return;", "if(!S.dry)await slDraftLoad(st0);if(S.slp!==st0)return;try{await slLinkApply(st0)}catch(e){}if(S.slp!==st0)return;"]);
  P.push(["const o=part==='w'?x.w:x;if(o.bc)continue;", "const o=part==='w'?x.w:x;if(o.bc||x.skip)continue;"]);
  /* owner 3 Dec: only new or changed lines are shown in the price review: a known line (barcode + photo, same cost) is not kept for the wholesale question or a half-answered wizard; the sweep links like the page does */
  P.push(["(slNeedWq(x)||", "((slNeedWq(x)&&(!x.bc||x.on||(x.w&&x.w.on)||!(x.photoId||cphOf(x.p))))||"]);
  P.push(["(s==='cost'||s==='wbc'||x.on)&&!wzOk(x,s)", "((s==='cost'&&x.costEd)||s==='wbc'||x.on)&&!wzOk(x,s)"]);
  P.push(["const k=slLinkK(st.r,x,part),L=k&&S.bcl[k];", "const k=slLinkK(st.r,x,part),L=k&&(S.bcl[k]||((part==='w'?(x.w||{}):x).bc||x.skip?null:slLinkAlt(st.r,x,part)));"]);
  /* slsw-recheck-3dec: the open-invoice counter keeps the line count each invoice had when it was last swept (re-swept only after 3 h), so invoices swept with the old rule kept showing their old count; entries stamped before the new rule are re-swept at once */
  P.push(["now-S.slSw[l.id].at>3*36e5", "(now-S.slSw[l.id].at>3*36e5||S.slSw[l.id].at<1796310300000)"]);
  /* owner 8 Dec: «ليش تعرض عليه وهي ما فيها تغيير» — an invoice with nothing left was only re-checked every 3 hours, so it stayed in the cashier's list. Re-checked every 10 minutes now, and the reason a line is still left is written with the sweep (slsw.wh) */
  P.push(["(now-S.slSw[l.id].at>3*36e5||S.slSw[l.id].at<1796310300000)","(now-S.slSw[l.id].at>10*6e4||S.slSw[l.id].at<1796310300000)"]);
  /* owner 8 Dec: a fresh/weighed line with the same price and a photo needs no cashier — it goes by itself and its label is added to the print list (once per invoice line) */
  P.push(["function slLeft(st){","function slLbAuto(st,lf){try{if(!Array.isArray(S.labelsAll)||S.dry)return;const L=new Set(lf);st.items.forEach(x=>{if(L.has(x)||!x.p||!x.fresh||x.skip||x.on||(x.w&&x.w.on)||!(+x.it.qty>0))return;const code=String(x.p.code||'');if(!(code.replace(/\\D/g,'').length<8||!/^\\d+$/.test(code)))return;const key=st.id+'#'+x.i;if(S.labelsAll.some(y=>y.src===key))return;const id='l'+code.replace(/[^0-9A-Za-z]/g,'');const old=(S.labels||[]).find(y=>y.id===id);const rec={code,name:String(x.newName||x.p.name||'').replace(/\\s+/g,' ').trim().slice(0,80),price:x.p.price!=null?+x.p.price:null,n:old&&old.n>0?old.n:0,need:!(old&&old.n>0),by:'\u062a\u0644\u0642\u0627\u0626\u064a',at:old?old.at||Date.now():Date.now(),done:false,src:key};S.labelsAll.push(Object.assign({id},rec));S.db.doc('labels/'+id).set(rec).catch(()=>{})})}catch(e){}} function slLeft(st){"]);
  P.push(["return {id:r.id,r,items,wz:{}}}","return {id:r.id,r,items,wz:{},sw:Array.isArray(S.labelsAll)?1:0}}"]);
  /* owner 8 Dec: an auto-added fresh label has no count (kilos say nothing about labels) — the box is empty and the print buttons refuse until he types it */
  P.push(["value=\"'+(x.n||1)+'\" style=\"width:64px\"","value=\"'+(x.need&&!(x.n>0)?'':(x.n||1))+'\" placeholder=\"\u061f\" style=\"width:64px\""]);
  P.push(["function lbPrint(test){const o=lbOpts();","function lbPrint(test){if(!test&&(S.labels||[]).some(x=>x.need&&!(x.n>0))){toast('\u062d\u062f\u062f \u0627\u0644\u0639\u062f\u062f \u0644\u0643\u0644 \u0635\u0646\u0641 \u0623\u0648\u0644 \u2014 \u0627\u0644\u062e\u0627\u0646\u0627\u062a \u0627\u0644\u0641\u0627\u0636\u064a\u0629');return}const o=lbOpts();"]);
  P.push(["function lbDl(test){if(!S.downloads)return toast('⚠️ التنزيل مو متاح هنا');","function lbDl(test){if(!S.downloads)return toast('\u26a0\ufe0f \u0627\u0644\u062a\u0646\u0632\u064a\u0644 \u0645\u0648 \u0645\u062a\u0627\u062d \u0647\u0646\u0627');if(!test&&(S.labels||[]).some(x=>x.need&&!(x.n>0))){toast('\u062d\u062f\u062f \u0627\u0644\u0639\u062f\u062f \u0644\u0643\u0644 \u0635\u0646\u0641 \u0623\u0648\u0644 \u2014 \u0627\u0644\u062e\u0627\u0646\u0627\u062a \u0627\u0644\u0641\u0627\u0636\u064a\u0629');return}"]);
  /* owner 8 Dec: a re-read after the totals did not match goes to the stronger model (Opus); the first read stays on Sonnet */
  P.push(["try{const r=await sample.json(prompt,opts);if(r&&typeof r==='object')last=r;","try{const r=await sample.json(prompt,opts&&opts.modelTier==='default'?{...opts,modelTier:i>1?'deep':'default'}:opts);if(r&&typeof r==='object')last=r;"]);
  /* owner 8 Dec: owner card in المتابعة — reading counters per model */
  P.push(["function apvBadge(){","function rdLoad(force){try{if(!S.owner)return;if(!$('rdCard'))return;const n=Date.now();if(!force&&S.rdAt&&n-S.rdAt<60000&&S.rdD){rdDraw();return}S.rdAt=n;fetch('/api/readstat?days=60',{credentials:'same-origin'}).then(r=>r.json()).then(x=>{if(x&&x.ok){S.rdD=x;rdDraw()}}).catch(()=>{})}catch(e){}}\nfunction rdDraw(){try{const c=$('rdCard'),X=S.rdD;if(!c||!X||!S.owner)return;const P=S.rdP||'all';const L=(X.days||[]).filter(r=>P==='all'||(P==='0'&&r.d===X.today)||(P==='1'&&r.d===X.yday)||(P==='7'&&(X.days||[]).indexOf(r)<7));const T={};let last='';L.forEach(r=>{for(const k in r.v){const q=r.v[k]||{},t=T[k]||(T[k]={ok:0,fail:0});t.ok+=+q.ok||0;t.fail+=+q.fail||0;if(k==='ant'&&q.last&&!last)last=q.last}});\nconst box=(n,k)=>{const t=T[k]||{ok:0,fail:0};return '<div style=\"background:var(--soft,#f4f4f1);border-radius:8px;padding:10px\"><div class=\"small muted\">'+n+'</div><div style=\"font-size:1.5em;font-weight:800\">'+t.ok+'</div><div class=\"small\" style=\"color:var(--bad)\">\u0641\u0634\u0644 '+t.fail+'</div></div>'};\nc.hidden=false;c.innerHTML='<div style=\"display:flex;justify-content:space-between;align-items:center;margin:0 0 10px\"><b>\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0641\u0648\u0627\u062a\u064a\u0631</b><select id=\"rdP\"><option value=\"all\"'+(P==='all'?' selected':'')+'>\u0627\u0644\u0643\u0644</option><option value=\"0\"'+(P==='0'?' selected':'')+'>\u0627\u0644\u064a\u0648\u0645</option><option value=\"1\"'+(P==='1'?' selected':'')+'>\u0623\u0645\u0633</option><option value=\"7\"'+(P==='7'?' selected':'')+'>\u0622\u062e\u0631 7 \u0623\u064a\u0627\u0645</option></select></div>'+(L.length?'<div style=\"display:grid;grid-template-columns:1fr 1fr;gap:10px\">'+box('\u0643\u0644\u0648\u062f (\u0633\u0648\u0646\u064a\u062a)','ant')+box('\u0643\u0644\u0648\u062f (\u0623\u0648\u0628\u0633\u060c \u0625\u0639\u0627\u062f\u0629)','opus')+box('Gemini','gem')+box('OpenAI','oai')+'</div><div class=\"small muted\" style=\"margin-top:10px;display:flex;justify-content:space-between\"><span>\u0641\u0634\u0644\u062a \u0643\u0644 \u0627\u0644\u062c\u0647\u0627\u062a</span><b style=\"color:var(--bad)\">'+((T.all_failed||{}).fail||0)+'</b></div>'+(last?'<div class=\"small muted\" style=\"margin-top:6px\">\u0622\u062e\u0631 \u0633\u0628\u0628 \u0641\u0634\u0644 \u0644\u0643\u0644\u0648\u062f: '+esc(String(last).slice(0,80))+'</div>':''):'<div class=\"small muted\">\u0645\u0627 \u0641\u064a\u0647 \u0642\u0631\u0627\u0621\u0627\u062a \u0645\u0633\u062c\u0644\u0629 \u0628\u0639\u062f.</div>')}catch(e){}}\ndocument.addEventListener('change',e=>{const t=e.target;if(t&&t.id==='rdP'){S.rdP=t.value;rdDraw()}});\nfunction apvBadge(){"]);
  P.push(["<div class=\"card\" id=\"delCard\" hidden","<div class=\"card\" id=\"rdCard\" hidden style=\"padding:10px\"></div>\n    <div class=\"card\" id=\"delCard\" hidden"]);
  P.push(["try{delCardRender(DL)}catch(e){}","try{delCardRender(DL)}catch(e){}try{rdLoad()}catch(e){}"]);
  /* 8 Dec: «أخطأت في عدّ الدرج» from the reasons list saved the count straight into the closing, which the server guard refuses for a cashier — it goes through /api/recount (deficit only, within 12 hours) */
  P.push(["const [id,date,kind]=box.dataset.cl.split('|');s.disabled=true;try{const dr=S.db.doc(","const [id,date,kind]=box.dataset.cl.split('|');s.disabled=true;if(kind==='cnt'&&!S.owner){try{const rr=await fetch('/api/recount',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:id,counted:n})});const jj=await rr.json().catch(()=>({}));if(jj.ok){toast('✓ تعدّل عدّ الدرج');try{cwRender()}catch(x){}try{render()}catch(x){}}else{s.disabled=false;toast(jj.err==='locked'?'ما عاد يمكن تعديل العدّ':jj.err==='late'?'انتهت مهلة التعديل (12 ساعة)':jj.err==='same'?'نفس العدد السابق':'ما انحفظ — حاول مرة ثانية')}}catch(x){s.disabled=false;toast('ما انحفظ — تأكد من الاتصال')}return}try{const dr=S.db.doc("]);
  /* 9 Dec: a card-count fix asked by a POS cashier (closing without a Smart Life comparison) never showed the owner «وافق / ارفض» nor counted in the red counter */
  P.push(["function clCmpHTML(c){const D=c.slDone;if(!S.owner||!D)return '';","function clCmpHTML(c){const D=c.slDone;if(S.owner&&!D&&c.cardFix&&c.cardFix.status==='pending'){return '<div class=\\\"calc\\\" style=\\\"width:100%;margin-top:6px;border:1px solid var(--line);border-radius:10px;padding:8px\\\"><div class=\\\"row\\\" style=\\\"border:2px solid var(--gold);border-radius:8px;padding:6px;margin:4px 0\\\"><span>طلب تعديل الشبكة <small>(قارنها بالإيصال)</small></span><b class=\\\"num\\\">'+fmt(c.cardFix.from)+' ← '+fmt(c.cardFix.to)+'</b></div><div class=\\\"row-actions\\\"><button type=\\\"button\\\" class=\\\"btn green sm\\\" data-cfok=\\\"'+esc(c.id)+'|'+esc(c.date)+'|1\\\" style=\\\"flex:1\\\">وافق</button><button type=\\\"button\\\" class=\\\"btn ghost sm\\\" data-cfok=\\\"'+esc(c.id)+'|'+esc(c.date)+'|0\\\" style=\\\"flex:1\\\">ارفض</button></div></div>'}if(!S.owner||!D)return '';"]);
  P.push(["c&&!c.deleted&&c.slDone&&((c.cardFix&&c.cardFix.status==='pending')||(!c.cmpOk&&","c&&!c.deleted&&((c.cardFix&&c.cardFix.status==='pending')||(c.slDone&&!c.cmpOk&&"]);
  /* owner 8 Dec: opened by a cashier and nothing is left (same cost, barcode, photo) — it closes by itself and goes to the owner in «معتمدة تلقائياً» instead of walking the cashier through it */
  P.push(["st0.ready=true;slRender();","try{if(!S.dry&&!S.owner&&!st0.await&&!(st0.rej&&st0.rej.length)&&!(st0.r.ai.items||[]).some(it=>it&&+it.qty<0)){slAuto(st0);st0.sw=Array.isArray(S.labelsAll)?1:0;const lfO=slLeft(st0);st0.sw=0;if(lfO.length===0&&!(S.slqAll||[]).some(q=>q.invId===st0.id&&['pending','running','await'].includes(q.status))){const alO=slAutoList(st0,lfO);slLbAuto(st0,lfO);await addTo('slq',{invId:st0.id,sup:(typeof supName==='function'?supName(st0.r.supplierId):'')||st0.r.ai.name||'',cashier:'\u062a\u0644\u0642\u0627\u0626\u064a',status:'done',reviewed:true,auto:'same',note:'\u0643\u0644 \u0627\u0644\u0623\u0633\u0637\u0631 \u0645\u0639\u0631\u0648\u0641\u0629 \u0628\u0646\u0641\u0633 \u0627\u0644\u0633\u0639\u0631 \u0648\u0641\u064a\u0647\u0627 \u0635\u0648\u0631\u0629 \u2014 \u0644\u0627 \u062a\u062d\u062a\u0627\u062c \u062a\u0639\u062f\u064a\u0644\u0627\u064b',items:[],al:alO,n:(st0.r.ai.items||[]).length,skip:[],at:Date.now(),doneAt:Date.now(),notified:true});try{await S.db.doc('slsw/'+st0.id).set({n:0,at:Date.now(),al:alO})}catch(e){}try{await S.db.doc('sldraft/'+st0.id).delete()}catch(e){}try{S.slSw=S.slSw||{};S.slSw[st0.id]={n:0,at:Date.now()}}catch(e){}slClose();try{toast('\u2713 \u0645\u0627 \u0641\u064a\u0647\u0627 \u062a\u063a\u064a\u064a\u0631 \u2014 \u0627\u0646\u0639\u062a\u0645\u062f\u062a \u062a\u0644\u0642\u0627\u0626\u064a\u0627\u064b')}catch(e){}try{if(S.cw)cwRender()}catch(e){}return}}}catch(e){}st0.ready=true;slRender();"]);
  /* owner 8 Dec: a weighed fresh line with the same price (nothing to send, «نفذ وأرسل (0)») whose steps the cashier already finished stayed «باقي 1 صنف ما خلص» for ever — it is finished once every step is done */
  P.push(["function slLeft(st){","function wzFreshDone(x,st){try{if(st&&st.sw)return !!(x.p&&!x.on&&!(x.w&&x.w.on)&&(x.photoId||cphOf(x.p)));const z=x.wz;return !!(z&&x.p&&!x.on&&!(x.w&&x.w.on)&&(x.photoId||cphOf(x.p))&&!!z.costOk&&((z.mode!=='p'&&z.mode!=='q')||z.plates>0))}catch(e){return false}} function slLeft(st){"]);
  P.push(["(x.fresh&&!(x.wz&&x.wz.kind==='dairy')&&","(x.fresh&&!wzFreshDone(x,st)&&!(x.wz&&x.wz.kind==='dairy')&&"]);
  /* slcost-same-3dec: owner: a known line (barcode + photo) whose price did not change leaves the list — the invoice cost is compared with and without VAT, and a different name alone is no change */
  P.push(["function slAuto(st){", "function slCostSame(x){try{const c=+x.newCost,p=+(x.p&&x.p.cost);if(!(c>=0)||!(p>=0))return false;if(x.costEd)return Math.abs(c-p)<0.005;const ex=+x.ex>0?+x.ex:c/((+x.vf)>1?+x.vf:1);const ok=a=>Math.abs(a-p)<=Math.max(0.02,p*0.012);return ok(c)||ok(ex)||ok(c/1.15)||ok(c*1.15)}catch(e){return false}} function slAuto(st){"]);
  P.push(["(slNe(x.newCost,x.p.cost)||slNe(x.newPrice,x.p.price)||(x.newName&&slNmNe(x.newName,x.p.name))));const w=x.w;", "((slNe(x.newCost,x.p.cost)&&!slCostSame(x))||slNe(x.newPrice,x.p.price)||(x.nmEd&&x.newName&&slNmNe(x.newName,x.p.name))));const w=x.w;"]);
  P.push(["if(slSame(x.newCost,p.cost)){x.newCost=p.cost;x.newPrice=p.price;x.same=true}else{const sg=slSug(x);", "if(slSame(x.newCost,p.cost)||slCostSame(x)){x.newCost=p.cost;x.newPrice=p.price;x.same=true}else{const sg=slSug(x);"]);
  /* slpackfix-3dec: a carton line (yogurt x6) whose invoice cost equals the linked carton's cost is unchanged; a different carton name alone is no change */
  P.push(["function slAuto(st){(st&&st.items||[]).forEach(x=>{x.on=!!(", "function slPackFix(x){try{const w=x.w,p=x.p;if(!p||!w||!w.p||x.costEd||w.costEd||!(+x.newCost>=0))return;const c=+x.newCost,ex=+x.ex>0?+x.ex:c;const near=(a,t)=>Math.abs(a-t)<=Math.max(0.02,t*0.012);const pc=+p.cost,wc=+w.p.cost;if(!(pc>0)||!(wc>pc))return;if(near(c,pc)||near(ex,pc))return;if(!(near(c,wc)||near(ex,wc)||near(c/1.15,wc)||near(c*1.15,wc)))return;x.newCost=p.cost;x.newPrice=p.price;x.same=true;w.newCost=w.p.cost;w.newPrice=w.p.price;w.same=true;const n=Math.round(wc/pc);if(n>1&&!(+w.n>1))w.n=n}catch(e){}} function slAuto(st){(st&&st.items||[]).forEach(x=>{slPackFix(x);x.on=!!("]);
  P.push(["||slNm(slWName(x))!==slNm(w.p.name))", "||(w.nmEd&&slNm(slWName(x))!==slNm(w.p.name)))"]);
  /* slname-link-3dec: owner: a line whose name is exactly one existing catalogue item is that item — linked by itself (no scan, no cashier work) */
  P.push(["function slLinkAlt(r,x,part){", "function slLinkName(x){try{const cat=S.cat||[];if(!cat.length)return null;const K=s=>normAr(String(s||'')).toLowerCase().replace(/[^0-9a-z\\u0600-\\u06ff]+/g,' ').replace(/\\s+/g,' ').trim();if(window.__slnC!==cat){const m=new Map();cat.forEach(c=>{const k=K(c.name);if(!k)return;const a=m.get(k);if(a)a.push(c);else m.set(k,[c])});window.__slnC=cat;window.__slnM=m}const m=window.__slnM;for(const nm of [x.newName,x.it&&x.it.nameAr,x.it&&x.it.name]){const k=K(nm);if(!k)continue;const a=m.get(k);if(a&&a.length===1&&/^\\d{8,14}$/.test(String(a[0].code||'')))return {code:a[0].code,at:Date.now(),by:'اسم مطابق'}}return null}catch(e){return null}} function slLinkAlt(r,x,part){const a=slLinkAlt0(r,x,part);if(a||part==='w')return a;return slLinkName(x)} function slLinkAlt0(r,x,part){"]);
  /* autolist-3dec: owner: every line that passes by itself is written down with its invoice (slsw.al and the automatic closure) so he can look at it and change it later */
  P.push(["function slLinkName(x){", "function slAutoList(st,lf){try{const L=new Set(lf);return st.items.filter(x=>!L.has(x)&&x.p&&!(st.doneLines&&st.doneLines.has(x.i+1))&&!x.skip&&!x.addSent&&!(x.sz&&x.sz.sent)).slice(0,80).map(x=>[String(x.p.code||''),String(x.p.name||'').slice(0,60),String((x.it&&(x.it.nameAr||x.it.name))||x.newName||'').slice(0,60),+x.newCost||0,+x.p.cost||0,+x.p.price||0,'',x.i,+x.ppu>1?+x.ppu:0])}catch(e){return[]}} function slLinkName(x){"]);
  P.push(["slAuto(st);const lf=slLeft(st).length;S.slSw[l.id]={n:lf,at:Date.now()};ch=true;", "slAuto(st);const lfA=slLeft(st),lf=lfA.length,alS=slAutoList(st,lfA);S.slSw[l.id]={n:lf,at:Date.now(),al:alS};ch=true;"]);
  P.push(["S.db.doc('slsw/'+l.id).set({n:lf,at:S.slSw[l.id].at})", "S.db.doc('slsw/'+l.id).set({n:lf,at:S.slSw[l.id].at,al:alS})"]);
  P.push(["auto:'same',note:'كل الأسطر معروفة بنفس السعر وفيها صورة — لا تحتاج تعديلاً',items:[],n:", "auto:'same',note:'كل الأسطر معروفة بنفس السعر وفيها صورة — لا تحتاج تعديلاً',items:[],al:alS,n:"]);
  /* bootspin-3dec: owner: the screens and icons changed several times while the app started (home first, then the permissions, then the saved tab) — a spinner covers that until the saved screen is in place */
  P.push(["try{const t=localStorage.getItem('ledger-tab');if(t&&document.getElementById('tab-'+t))S.want=t}catch(e){}\n  go('home');", "try{if(!$('bootSpin')){const d=document.createElement('div');d.id='bootSpin';d.style.cssText='position:fixed;inset:0;z-index:99999;background:#f4f6f5;display:flex;align-items:center;justify-content:center';d.innerHTML='<style>@keyframes bsp{to{transform:rotate(360deg)}}</style><div style=\"width:54px;height:54px;border:6px solid #dfe6e2;border-top-color:#0e5a3c;border-radius:50%;animation:bsp .9s linear infinite\"></div>';document.body.appendChild(d);window.bootHide=()=>{const x=$('bootSpin');if(x){x.style.transition='opacity .25s';x.style.opacity=0;setTimeout(()=>{try{x.remove()}catch(e){}},260)}};setTimeout(()=>{try{window.bootHide()}catch(e){}},9000)}}catch(e){}try{const t=localStorage.getItem('ledger-tab');if(t&&document.getElementById('tab-'+t))S.want=t}catch(e){}\n  go('home');"]);
  P.push(["animation:bsp .9s linear infinite\"></div>';document.body.appendChild(d);window.bootHide=()=>{const x=$('bootSpin');if(x){", "animation:bsp .9s linear infinite\"></div><div id=\"bootPct\" style=\"position:absolute;top:calc(50% + 48px);left:0;right:0;text-align:center;font:700 20px system-ui,sans-serif;color:#0e5a3c;direction:ltr\">1%</div>';document.body.appendChild(d);window.bootT=15;window.bootV=1;window.bootN=0;window.bootPct=n=>{if(n>window.bootT)window.bootT=n};window.bootI=setInterval(()=>{const e=$('bootPct');if(!e){clearInterval(window.bootI);return}window.bootN++;const cap=Math.min(window.bootT,100);if(window.bootV<cap)window.bootV=Math.min(cap,window.bootV+(cap-window.bootV>20?3:1));else if(window.bootV<90&&window.bootN%6===0)window.bootV++;e.textContent=window.bootV+'%'},90);window.bootHide=()=>{try{window.bootT=window.bootV=100;const pe=$('bootPct');if(pe)pe.textContent='100%'}catch(e){}const x=$('bootSpin');if(x){"]);
  P.push(["const user=await claude.use('user');S.user=user;", "try{window.bootPct&&bootPct(45)}catch(e){}const user=await claude.use('user');S.user=user;try{window.bootPct&&bootPct(70)}catch(e){}"]);
  P.push(["if(!db0){$('noDb').hidden=false;return}", "if(!db0){$('noDb').hidden=false;try{window.bootHide&&bootHide()}catch(e){}return}"]);
  P.push(["if(first&&S.want&&TAB_OK[S.want]&&TAB_OK[S.want]())go(S.want);else render()},()=>{S.permsReady=true;render()});", "if(first&&S.want&&TAB_OK[S.want]&&TAB_OK[S.want]())go(S.want);else render();try{if(first)setTimeout(()=>{try{window.bootHide&&bootHide()}catch(e){}},80)}catch(e){}},()=>{S.permsReady=true;render();try{window.bootHide&&bootHide()}catch(e){}});"]);
  /* tabfade-3dec: owner: moving from one icon to another was abrupt — the new screen now fades in (0.2 s) */
  P.push(["window.scrollTo({top:0});if(window.__renderNow)window.__renderNow();else render();if(tab==='apv')try{runRender()}catch(e){}", "window.scrollTo({top:0});if(window.__renderNow)window.__renderNow();else render();try{if(!document.getElementById('tabInCss')){const st=document.createElement('style');st.id='tabInCss';st.textContent='@keyframes tabIn{from{opacity:0}to{opacity:1}}.tabIn{animation:tabIn .15s ease-out}@media (prefers-reduced-motion:reduce){.tabIn{animation:none}}';document.head.appendChild(st)}const el=$('tab-'+tab);if(el&&!el.hidden){el.classList.remove('tabIn');void el.offsetWidth;el.classList.add('tabIn')}}catch(e){}if(tab==='apv')try{runRender()}catch(e){}"]);
  /* owner 3 Dec: an item a cashier adds from an invoice reaches the POS at once but the Smart Life catalogue copy (slcat) is rebuilt once a day, so the invoice wizard kept calling the same barcode «new» and made the cashier add it again and again (5 times for one chicken item) — the catalogue the wizard reads now also contains every item added from an invoice */
  P.push(["cat.forEach(p=>{p.n=normAr(p.name).toLowerCase()});S.cat=cat;S.catAt=meta&&meta.at||0;", "try{const have=new Set(cat.map(p=>slBc(p.code)));const qa=await S.db.collection('slq').where('kind','==','add').get();qa.docs.forEach(d=>{const x=d.data()||{};if(['cancelled','rejected','failed'].includes(x.status))return;(x.items||[]).forEach(i=>{if(!i||!i.add||!i.code)return;const k=slBc(i.code);if(!k||have.has(k)||!(+i.newPrice>0))return;have.add(k);cat.push({code:String(i.code),name:String(i.newName||i.invName||''),price:+i.newPrice,cost:+i.newCost||0,sid:0,did:0,dprice:+i.newPrice,dcost:+i.newCost||0})})})}catch(e){}cat.forEach(p=>{p.n=normAr(p.name).toLowerCase()});S.cat=cat;S.catAt=meta&&meta.at||0;"]);
  /* owner 6 Dec: a supplier invoice with the same supplier and (almost) the same amount within days, or a printed number already entered, does not save for a cashier — only the owner can save it */
  P.push(["{const F=pFlagList();if(F.length&&(!S.pFlagAck||S.pFlagAckKey!==F.join('|'))){S.pFlagAck=false;", "{const F0=pFlagList();if(!S.owner&&F0.some(x=>/^(🛑|نفس المورد ونفس المبلغ|نفس المورد ومبلغ قريب جداً)/.test(x))){renderFlags();$('pFlags').scrollIntoView({block:'center'});return showErr('pErr','🛑 هذي الفاتورة مسجلة من قبل لنفس المورد وبنفس المبلغ، ما تنحفظ مرة ثانية. إذا كانت فاتورة مختلفة فعلاً كلّم صاحب المحل يسجّلها.')}}{const F=pFlagList();if(F.length&&(!S.pFlagAck||S.pFlagAckKey!==F.join('|'))){S.pFlagAck=false;"]);
  /* owner 7 Dec: «روح لأول صنف ما خلص» did nothing — it went to the first «left» line even when that was the line already on screen or a line hidden as done before */
  P.push(["if(a==='firstleft'){const lf=slLeft(st)[0];if(lf)wzGo(st,st.items.indexOf(lf));return}", "if(a==='firstleft'){/* owner 7 Dec («مافي روح»): go to a line that still has a question open — never the line already on screen — and show it even when it is hidden as done before */const LF=slLeft(st),cur=st.items[st.wz.k],open=y=>{try{return wzSteps(y).some(q=>q!=='done'&&q!=='skip'&&!wzOk(y,q))}catch(_){return true}};const lf=LF.find(y=>y!==cur&&open(y))||LF.find(y=>y!==cur)||(cur&&open(cur)?cur:null);try{diag({stage:'firstleft',inv:st.id,cur:cur?cur.i:null,to:lf?lf.i:null,left:LF.map(y=>({i:y.i,prev:!!y.prev,open:open(y),on:!!y.on,bc:!!y.bc,p:!!y.p,sent:!!y.sent,skip:!!y.skip}))})}catch(_){}if(lf){const k=st.items.indexOf(lf);if(lf.prev&&!st.showPrev)st.showPrev=true;wzGo(st,k)}else toast('باقي: '+LF.map(y=>'الصنف '+(y.i+1)+' '+(y.it&&(y.it.nameAr||y.it.name)||'')).join('، '));return}"]);
  /* owner 7 Dec: silent log of the last touches, clicks and unload before a page reload, to find what reloads the cashiers' page */
  html = html.replace("</head>", () => "<script>(function(){try{var R=[],K=\"rldbg\";function se(){var e=document.scrollingElement||document.documentElement;return e?Math.round(e.scrollTop):0}function tg(t){try{var b=t&&t.closest&&t.closest(\"button,a,[data-wz],input,label\");return b?(b.tagName+\"|\"+String(b.id||b.textContent||\"\").replace(/\\s+/g,\" \").trim().slice(0,30)):(t&&t.tagName||\"\")}catch(e){return \"\"}}var y0=null;function add(o){o.t=Date.now();R.push(o);if(R.length>8)R.shift()}\ndocument.addEventListener(\"touchstart\",function(e){try{y0=e.touches[0].clientY;add({e:\"ts\",y:Math.round(y0),st:se(),g:tg(e.target)})}catch(x){}},{passive:true,capture:true});\ndocument.addEventListener(\"touchend\",function(e){try{var y=e.changedTouches[0].clientY;add({e:\"te\",dy:y0==null?null:Math.round(y-y0),st:se()})}catch(x){}},{passive:true,capture:true});\ndocument.addEventListener(\"click\",function(e){try{add({e:\"c\",g:tg(e.target)})}catch(x){}},true);\naddEventListener(\"beforeunload\",function(){try{add({e:\"bu\"})}catch(x){}});\naddEventListener(\"pagehide\",function(ev){try{add({e:\"ph\",p:ev.persisted?1:0,vis:document.visibilityState});localStorage.setItem(K,JSON.stringify({t:Date.now(),u:location.pathname+location.search+location.hash,ev:R}))}catch(x){}});\nvar p=null;try{p=localStorage.getItem(K);localStorage.removeItem(K)}catch(e){}if(p){var n=0,tm=setInterval(function(){n++;try{if(typeof S!==\"undefined\"&&S.db&&typeof diag===\"function\"){clearInterval(tm);var o={};try{o=JSON.parse(p)}catch(e){}var nv=((performance.getEntriesByType&&performance.getEntriesByType(\"navigation\")[0])||{}).type||\"\";if(nv===\"reload\"&&Date.now()-(o.t||0)<60000)diag({stage:\"rldbg\",nav:nv,gap:Date.now()-(o.t||0),u:o.u,u2:location.pathname+location.search+location.hash,ev:o.ev})}}catch(e){}if(n>40)clearInterval(tm)},1000)}\n}catch(e){}})();\n</script></head>");
  /* owner 9 Dec («إذا نزل الكاشير الشاشة يحدّث من المتصفح مثل ما أنا أسوي»): the 8 Dec block is gone — pulling the page down refreshes it for the cashiers as for the owner (the browser's own refresh, nothing drawn by the ledger). It had been turned off on 8 Dec for reloads that were, on محمد اليمني's phone, the browser ending the page (fixed 9 Dec); the other cashiers were refreshing on purpose, 5–27 times a day each (diag bbx: reload after a clean pagehide). The refresh brings each user back to his place (MEM_TAB above). */
  /* owner 7 Dec: the invoice says «باقي N صنف ما خلص» — log, by itself, which lines and exactly why each still counts as unfinished */
  P.push(["const left=slLeft(st).length;\n  let h='<div style=\"display:flex;justify-content:space-between;align-items:center;gap:8px\"><b>💲 '", "const left=slLeft(st).length;try{const LW=slLeft(st).map(y=>{const z=y.wz||{};return {i:y.i,p:!!y.p,bc:!!y.bc,on:!!y.on,won:!!(y.w&&y.w.on),pend:wzPend(y),wq:slNeedWq(y),dl:!!(st.doneLines&&st.doneLines.has(y.i+1)),df:!!(st.doneFull&&st.doneFull.has(y.i+1)),exp:!!y.exp,noExp:!!y.noExp,fresh:!!y.fresh,sent:!!y.sent,prev:!!y.prev,kind:z.kind||'',mode:z.mode||'',wh:z.wh||'',ppu:y.ppu||0,nc:y.newCost,pc:y.p?y.p.cost:null,np:y.newPrice,pp:y.p?y.p.price:null,open:wzSteps(y).filter(q=>!wzOk(y,q))}}),sg=JSON.stringify(LW);if(LW.length&&st.__lw!==sg){st.__lw=sg;diag({stage:'leftwhy',inv:st.id,k,list:L,left:LW})}}catch(_){}\n  let h='<div style=\"display:flex;justify-content:space-between;align-items:center;gap:8px\"><b>💲 '"]);
  /* owner 7 Dec: the same printed invoice number with the same amount is the same invoice even under another supplier name (ليز was entered twice under two supplier records) */
  P.push(["inv.find(l=>l!==h&&(!sid||!l.supplierId||l.supplierId===sid)&&[l.ai&&l.ai.invoiceNo,l.invoiceNo]", "inv.find(l=>l!==h&&!l.deleted&&(!sid||!l.supplierId||l.supplierId===sid||(amt>0&&Math.abs(Math.abs(l.amount)-amt)<=0.5))&&[l.ai&&l.ai.invoiceNo,l.invoiceNo]"]);
  /* owner 7 Dec: «من مندوب · مندوب المراعي» → «من مندوب المراعي» (the type and the typed name repeat the word) */
  for (const [a, b] of [["what:[r.type,r.name].filter(Boolean).join(' · ')", "what:(r.name&&/^من /.test(String(r.type||''))&&String(r.name).replace(/\\s+/g,' ').trim().startsWith(String(r.type).replace(/^من\\s+/,''))?'من '+String(r.name).trim():[r.type,r.name].filter(Boolean).join(' · '))"], ["esc(x.type)+(x.name?' · '+esc(x.name):'')", "esc((x.name&&/^من /.test(String(x.type||''))&&String(x.name).replace(/\\s+/g,' ').trim().startsWith(String(x.type).replace(/^من\\s+/,''))?'من '+String(x.name).trim():[x.type,x.name].filter(Boolean).join(' · ')))"]]) P.push([a, b]);
  /* owner 7 Dec: same de-duplication in the remaining places that show a cash-added type and name */
  for (const [a, b] of [["r.type+(r.name?' · '+r.name:'')", "((r.name&&/^من /.test(String(r.type||''))&&String(r.name).replace(/\\s+/g,' ').trim().startsWith(String(r.type).replace(/^من\\s+/,''))?'من '+String(r.name).trim():[r.type,r.name].filter(Boolean).join(' · ')))"], ["r.type+(r.name?' · '+r.name:'')", "((r.name&&/^من /.test(String(r.type||''))&&String(r.name).replace(/\\s+/g,' ').trim().startsWith(String(r.type).replace(/^من\\s+/,''))?'من '+String(r.name).trim():[r.type,r.name].filter(Boolean).join(' · ')))"], ["(r.type||'')+(r.name?' · '+r.name:'')", "((r.name&&/^من /.test(String(r.type||''))&&String(r.name).replace(/\\s+/g,' ').trim().startsWith(String(r.type).replace(/^من\\s+/,''))?'من '+String(r.name).trim():[r.type,r.name].filter(Boolean).join(' · ')))"], ["(f.type||'')+(f.name?' · '+f.name:'')", "((f.name&&/^من /.test(String(f.type||''))&&String(f.name).replace(/\\s+/g,' ').trim().startsWith(String(f.type).replace(/^من\\s+/,''))?'من '+String(f.name).trim():[f.type,f.name].filter(Boolean).join(' · ')))"]]) P.push([a, b]);
  /* owner 8 Dec: reading photos now goes through the server's Gemini (not the phone's Claude plan): staff get the full retries, and a busy/limit answer is retried with longer waits instead of stopping at once */
  for (const [a, b] of [["const TRIES=S.owner?READ_TRIES:3;", "const TRIES=READ_TRIES;"], ["const READ_STOP=['rate_limited','not_granted'", "const READ_STOP=['not_granted'"], ["catch(e){err=e;if(READ_STOP.includes(e&&e.code))break;await nap(Math.min(12000,1500*i))}}", "catch(e){err=e;if(READ_STOP.includes(e&&e.code))break;await nap(e&&e.code==='rate_limited'?Math.min(25000,5000*i):Math.min(12000,1500*i))}}"]]) P.push([a, b]);
  /* owner 9 Dec («كل يوم وأنا وإياك على هالمشكلة»): three 8-Dec patches sat before the patch that creates their anchor, so they never applied (no reason written, no auto label in the sweep) — they run last now */
  P.push(["function slLinkName(x){","function slWhy(st,lf){try{return lf.slice(0,12).map(x=>[x.i,(!x.p?'nolink':x.on?'chg':(x.w&&x.w.on)?'wchg':!(x.photoId||cphOf(x.p))?'nophoto':x.fresh?'fresh':'other'),+x.newCost||0,x.p?+x.p.cost||0:0,+x.ppu>1?+x.ppu:0])}catch(e){return[]}} function slLinkName(x){"]);
  P.push(["S.db.doc('slsw/'+l.id).set({n:lf,at:S.slSw[l.id].at,al:alS})","S.db.doc('slsw/'+l.id).set({n:lf,at:S.slSw[l.id].at,al:alS,wh:slWhy(st,lfA)})"]);
  P.push(["alS=slAutoList(st,lfA);S.slSw[l.id]","alS=slAutoList(st,lfA);slLbAuto(st,lfA);S.slSw[l.id]"]);
  /* owner 9 Dec: the same supplier line is read with the wrong quantity/carton every time (Deemah «75جم×20×2» read as 1 carton of 40) and the cashier corrected it again on every invoice. His correction is remembered per supplier+item (slpack/main: pieces per invoice quantity) and applied by itself next time — only when the read cost is far from the catalogue cost and the remembered pack brings it back near it */
  P.push(["function slAuto(st){(st&&st.items||[]).forEach(x=>{slPackFix(x);", "function slPackMem(st,x){try{if(!x||x.pm||!x.p||x.sent||x.costEd||x.ce||x.free||x.freeOf||(x.w&&x.w.p)||!st||!st.r)return;const M=S.slpk;if(!M)return;const m=M[slSupK(st.r)+'|'+String(x.p.code)];if(!m||!(m.u>0))return;const it=x.it||{},q=+it.qty||0,tot=+it.total||0,pc=+x.p.cost;if(!(q>0)||!(tot>0)||!(pc>0)||!(+x.newCost>=0))return;const far=a=>Math.abs(a-pc)>pc*0.25;if(!far(+x.newCost))return;const c={tot:Math.round(tot*1000)/1000,qty:q,ppu:m.u};if(far(ceCalc(x,c).unit))return;ceApply(x,c);x.pm=1;x.ceSrc='edit';x.ceNote=(x.ceNote?x.ceNote+' — ':'')+'من تصحيح سابق للكاشير';x.invQ=Math.round(q*m.u*1000)/1000;x.invEd=true;if(Math.abs(+x.newCost-pc)<=Math.max(0.02,pc*0.012))x.newCost=pc}catch(e){}} async function slPkSave(st,sel){try{const a=(sel||[]).filter(x=>x&&x.p&&x.ce&&x.ce.ed&&!x.pm);if(!a.length||!st||!st.r)return;const add={};a.forEach(x=>{const q0=+(x.it&&x.it.qty)||0,c=x.ce,u=q0>0?Math.round(c.qty*(c.ppu>1?c.ppu:1)/q0*1000)/1000:0,u0=+x.ppu0>1?+x.ppu0:1;if(!(u>0)||Math.abs(u-u0)<0.001)return;add[slSupK(st.r)+'|'+String(x.p.code)]={u,at:Date.now(),by:curCashier()||S.myName||''}});if(!Object.keys(add).length)return;const ref=S.db.doc('slpack/main'),d=await ref.get();const m=Object.assign({},d.exists?(d.data().m||{}):{},add);await ref.set({m,at:Date.now()});S.slpk=m}catch(e){}} function slAuto(st){(st&&st.items||[]).forEach(x=>{slPackMem(st,x);slPackFix(x);"]);
  P.push(["async function slLinkSave(st,sel,wsel){try{", "async function slLinkSave(st,sel,wsel){try{slPkSave(st,sel)}catch(e){}try{"]);
  P.push(["async function slLinkApply(st){try{", "async function slLinkApply(st){try{const pk=await S.db.doc('slpack/main').get();S.slpk=pk.exists?(pk.data().m||{}):{}}catch(e){S.slpk=S.slpk||{}}try{"]);
  /* 9 Dec: محمد اليمني's phone kept restarting the page by itself (~18 times a day, diag bbx). Today's date (RYD) built a NEW date formatter on every call, and the cashier's menu counts the expiry list every second: 1,759 expiry records = 1,759 formatters a second. Measured: 0.3 s of every second on each cashier phone (diag prof), and the page's memory swinging between 0.1 and 1.2 GB every 25 s (same loop in a test browser) — the phone kills a page that big. One formatter is now built once and reused (same output); the amounts formatter (fmt) and the hour formatter likewise */
  P.push(["const RYD=t=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(t)}catch(e){", "let __RYF=null;const RYD=t=>{try{return (__RYF||(__RYF=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}))).format(t)}catch(e){"]);
  P.push(["function rydHour(d){try{return +new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Riyadh',hour:'2-digit',hour12:false}).format(d||new Date())%24}catch(e){", "var __RHF=null;function rydHour(d){try{return +(__RHF||(__RHF=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Riyadh',hour:'2-digit',hour12:false}))).format(d||new Date())%24}catch(e){"]);
  P.push(["const fmt=n=>{const v=r2(n||0);return v.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2})};", "let __FNF=null;const fmt=n=>{const v=r2(n||0);try{return (__FNF||(__FNF=new Intl.NumberFormat('en-US',{minimumFractionDigits:0,maximumFractionDigits:2}))).format(v)}catch(e){return v.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2})}};"]);
  P.push(["const nf=v=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(v);", "let __NF2=null;const nf=v=>(__NF2||(__NF2=new Intl.NumberFormat('en-US',{maximumFractionDigits:2}))).format(v);"]);
  /* owner 9 Dec: the ledger's catalogue (S.cat) comes from the server's merged catalogue (/api/cat = what the POS sells from); the old Smart Life copy is read only if that fails */
  P.push(["async function slCat(force){if(S.cat&&!force)return S.cat;const sn=await S.db.collection('slcat').get();const rows=[];let meta=null;\n  sn.docs.forEach(d=>{const x=d.data()||{};if(d.id==='meta')meta=x;else if(d.id==='act')S.slAct=x.codes||{};else if(Array.isArray(x.rows))rows.push(...x.rows)});", "async function slCat(force){if(S.cat&&!force)return S.cat;let rows=[],meta=null,gotC=false;try{const cr=await fetch('/api/cat',{credentials:'same-origin',cache:'no-store'}),cj=await cr.json();if(cj&&cj.ok&&Array.isArray(cj.rows)&&cj.rows.length){rows=cj.rows;meta={at:cj.at||0};S.slAct=cj.act||{};gotC=true}}catch(e){}\n  if(!gotC){const sn=await S.db.collection('slcat').get();sn.docs.forEach(d=>{const x=d.data()||{};if(d.id==='meta')meta=x;else if(d.id==='act')S.slAct=x.codes||{};else if(Array.isArray(x.rows))rows.push(...x.rows)})}"]);
  /* owner 9 Dec («حط صورة ما هي صورته… كأنها صورة جملة»): a photo marked wrong — pgimg/main.bad = {asset id: {c: code, at, by}} — is no longer the item's photo anywhere: not as the barcode photo, not by name, not from an older request. The item then counts as «بلا صورة» and is photographed again the usual way (الجرد / the invoice). Nothing is deleted: the image and its old link stay, only the mark decides */
  P.push(["S.pgImg={z:M.z||[],cph:Object.assign({},M.cph||{}),upl:", "S.pgImg={z:M.z||[],bad:Object.assign({},M.bad||{}),cph:Object.assign({},M.cph||{}),upl:"]);
  P.push(["const c=P.cph[slBc(q.code)];return c&&c.id&&Date.now()-(c.at||0)<PH_DAYS*864e5?c:null}", "const c=P.cph[slBc(q.code)];return c&&c.id&&!(P.bad&&P.bad[c.id])&&Date.now()-(c.at||0)<PH_DAYS*864e5?c:null}"]);
  P.push(["for(const k in P.upl)P.nu[slNm(k)]=P.upl[k];P.nuN=", "for(const k in P.upl)if(!(P.bad&&P.bad[P.upl[k]]))P.nu[slNm(k)]=P.upl[k];P.nuN="]);
  P.push(["function apPrevPhoto(code){try{const k=slBc(code);let best=null;(S.slqAll||[]).forEach(q=>{if(!q||q.status==='rejected'||q.status==='cancelled')return;(q.items||[]).forEach(it=>{if(it&&it.photo&&slBc(it.code)===k&&", "function apPrevPhoto(code){try{const k=slBc(code),B=(S.pgImg&&S.pgImg.bad)||{};let best=null;(S.slqAll||[]).forEach(q=>{if(!q||q.status==='rejected'||q.status==='cancelled')return;(q.items||[]).forEach(it=>{if(it&&it.photo&&!B[it.photo]&&slBc(it.code)===k&&"]);
  /* owner 9 Dec («متأكد أنها الربح 50%؟»): a supplier line read as a carton of N («مياه أكوافينا 30×330» = 30) whose linked barcode IS that carton (its catalogue cost is the whole carton's price and it sells at a carton price) was compared per piece: 0.33 against 9.78. Before the catalogue fix the stale copy hid it (0.33 = 0.33, profit 51%); after it the line would come back to the cashier as «changed». When the whole carton's price is the catalogue cost (within the usual 1.2%) and the per-piece price is far from it, the line is counted in cartons — the same correction a cashier makes by hand (slPackMem), found from the catalogue itself */
  P.push(["function slAuto(st){(st&&st.items||[]).forEach(x=>{slPackMem(st,x);slPackFix(x);", "function slPackSelf(x){try{if(!x||x.pm||!x.p||x.sent||x.costEd||x.ce||x.free||x.freeOf||(x.w&&x.w.p))return;if(!(+x.ppu>1))return;const it=x.it||{},q=+it.qty||0,tot=+it.total||0,pc=+x.p.cost,pr=+x.p.price;if(!(q>0)||!(tot>0)||!(pc>0)||!(pr>=pc)||!(+x.newCost>=0))return;if(Math.abs(+x.newCost-pc)<=pc*0.25)return;const c={tot:Math.round(tot*1000)/1000,qty:q,ppu:1};if(Math.abs(ceCalc(x,c).unit-pc)>Math.max(0.02,pc*0.012))return;ceApply(x,c);x.pm=1;x.ceSrc='edit';x.ceNote=(x.ceNote?x.ceNote+' — ':'')+'الباركود باركود الكرتون نفسه';x.invQ=Math.round(q*1000)/1000;x.invEd=true;x.newCost=pc}catch(e){}} function slAuto(st){(st&&st.items||[]).forEach(x=>{slPackMem(st,x);slPackSelf(x);slPackFix(x);"]);
  /* owner 9 Dec («ليش ما حذفتها؟ … كانت بالكلود، الحين كل شيء دايركت»): what only served the Claude-era tasks leaves his screens —
     المتابعة: the «تشغيل المهام» square (its card was hidden on 5 Dec, the square stayed and opened an empty screen) and the «التنبيهات» square (what it showed: 8 Smart Life comparison notes from 3–17 Nov that will never change. Its box, still built and only hidden, also carries two live lists — «عجز بانتظار سببه», which the closings list shows anyway, and the «جُرد بلا تاريخ» review of 31 Oct — which have no screen now: the owner was asked where the review should sit);
     الموازنات: «اسحب الآن» (asked Claude to pull Smart Life sales — answered «غير متاح هنا»); الإعدادات: «الصيانة» (weekly Claude check last written 19 Nov, its tasks stopped 23 Nov, and a red counter that stayed on for the stopped pull);
     the header's «نسخة 434» (the Claude page number, frozen since the move); and the old-photo shrinking job of the Claude store (it ran every 90 s on the owner's phone, replaced originals by smaller copies and could leave a photo pointing at nothing when a save timed out). No data is removed. */
  P.push(["['al','التنبيهات'],['run','تشغيل المهام']];", "];"]);
  P.push(["['s','emp','إعدادات الموظفين'],['s','mnt','الصيانة'],['s','net','الشبكة']]", "['s','emp','إعدادات الموظفين'],['s','net','الشبكة']]"]);
  P.push(["var M={maint:null,upd:null,ack:null,inv:null,all:false,tab:'w'},dead=false;", "return;var M={maint:null,upd:null,ack:null,inv:null,all:false,tab:'w'},dead=false;"]);
  P.push(["function slNowPut(){if(!S.owner)return;", "function slNowPut(){return;"]);
  P.push(["if(_vt)_vt.textContent='نسخة '+(+APPV-472)", "if(_vt)_vt.style.display='none'"]);
  P.push(["async function job(){if(S.owner!==true)return;", "async function job(){return;"]);
  /* owner 12 Dec (video: «ليز جبنة 25جم» — the cashier taps the «فريش» box under «فريش — بدون تاريخ» and it stays ticked, so he cannot put the expiry date): an old price request for this barcode (23 Nov) carried «فريش», and rcFresh/qkFresh read that history on every redraw, so unticking was undone at once.
     What the cashier ticks or unticks now wins over the history, and the type moves with it (unticked → «له تاريخ انتهاء») */
  P.push(["function rcFresh(x){try{return !!x.fresh||", "function rcFresh(x){try{if(x.freshSet)return !!x.fresh;return !!x.fresh||"]);
  P.push(["if(t.dataset.slfresh!=null){const x=st.items[+t.dataset.slfresh];x.fresh=t.checked;", "if(t.dataset.slfresh!=null){const x=st.items[+t.dataset.slfresh];x.fresh=t.checked;x.freshSet=true;try{const z=wzOf(x);if(!t.checked&&(z.kind==='fresh'||z.kind==='dairy'))z.kind='exp';else if(t.checked&&z.kind==='exp')z.kind='dairy'}catch(e){}"]);
  P.push(["fr=qkFresh(x)||!!x.fresh;", "fr=x.freshSet?!!x.fresh:(qkFresh(x)||!!x.fresh);"]);
  P.push(["function qkCard(st,k){const x=st.items[k],p=x.guess,fr=qkFresh(x),", "function qkCard(st,k){const x=st.items[k],p=x.guess,fr=x.freshSet?!!x.fresh:qkFresh(x),"]);
  /* owner 14 Dec («دبر لي طريقة غير هذه»): the National Address key goes in by the owner here — a square «التوصيل» in «إعدادات المحل» with one field; the key is written to the server and never shown again (/api/nakey) */
  P.push(["['im','الصور',['#scanOld']]];", "['im','الصور',['#scanOld']],['dl','التوصيل',['#naBox']]];"]);
  P.push(['<div class="calc" style="border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:10px">\n        <b>📄 مسح صور الفواتير القديمة (سكانر)</b>', '<div class="calc" id="naBox" style="border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:10px">\n        <b>قراءة رابط المكان</b>\n        <p class="small muted" style="margin:2px 0">إذا أرسل العميل رابط مكان بدل موقعه، يقرأ الدفتر عنوانه الوطني من الرابط ويحدد موقعه من خدمة العنوان الوطني.</p>\n        <div class="field" style="margin-top:6px"><label for="naKey">مفتاح خدمة العنوان الوطني</label><input type="text" id="naKey" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="الصق المفتاح هنا"></div>\n        <div class="row-actions" style="margin-top:8px"><button class="btn sm green" type="button" id="naSave">حفظ وتجربة</button></div>\n        <p class="small" id="naMsg" style="margin:6px 0 0"></p>\n      </div>\n      <script>(function(){try{var X=document.getElementById(\'naBox\'),B=document.getElementById(\'naSave\'),I=document.getElementById(\'naKey\'),M=document.getElementById(\'naMsg\');if(!X||!B)return;var got=0;function say(t,c){M.textContent=t;M.style.color=c?\'var(--\'+c+\')\':\'\'}function show(j){if(!j||!j.ok)return;if(!j.has){say(\'لم يُدخل مفتاح بعد.\',\'muted\');return}I.placeholder=\'المفتاح محفوظ — الصق مفتاحاً آخر لتغييره\';var s=j.stat||j.test||{};if(s.ok)say(\'المفتاح محفوظ ويعمل.\'+(s.d!=null?\' جُرّب على عنوان في الزلفي يبعد \'+s.d+\' كم عن المحل.\':\'\'),\'good\');else if(s.err===\'badkey\')say(\'المفتاح غير صحيح. انسخه من جديد كاملاً والصقه.\',\'bad\');else if(s.err===\'limit\')say(\'المفتاح صحيح، وانتهى حد الخدمة لهذا الأسبوع؛ يرجع من نفسه.\',\'bad\');else say(\'المفتاح محفوظ، وتعذّر الوصول إلى خدمة العنوان الوطني وقت التجربة. اضغط «حفظ وتجربة» بعد قليل.\',\'bad\')}function load(){if(got)return;got=1;fetch(\'/api/nakey\',{credentials:\'same-origin\',cache:\'no-store\'}).then(function(r){return r.json()}).then(show).catch(function(){got=0})}try{new IntersectionObserver(function(es){for(var i=0;i<es.length;i++)if(es[i].isIntersecting)load()}).observe(X)}catch(e){load()}B.addEventListener(\'click\',function(){var k=I.value.replace(/\\s+/g,\'\');if(!k){say(\'الصق المفتاح أولاً.\',\'bad\');return}B.disabled=true;say(\'جاري الحفظ والتجربة…\',\'muted\');fetch(\'/api/nakey\',{method:\'POST\',credentials:\'same-origin\',headers:{\'Content-Type\':\'application/json\'},body:JSON.stringify({k:k})}).then(function(r){return r.json()}).then(function(j){B.disabled=false;if(!j||!j.ok){say(j&&j.err===\'shape\'?\'هذا ليس مفتاح الخدمة. الصقه كما نسخته بلا زيادة.\':\'ما انحفظ. جرّب مرة ثانية.\',\'bad\');return}I.value=\'\';show({ok:true,has:true,test:j.test})}).catch(function(){B.disabled=false;say(\'تعذّر الاتصال. جرّب مرة ثانية.\',\'bad\')})})}catch(e){}})();</script>\n      <div class="calc" style="border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:10px">\n        <b>📄 مسح صور الفواتير القديمة (سكانر)</b>']);
  /* owner 15 Dec («رافض»): the invoice wizard blocks «التالي» while the reader runs, and on a weak connection the reader hung for 18 minutes at «محاولة 5 من 11» ("Failed to fetch"), so the cashier was stuck. Root cause: no time limit on a read, and one hung request also blocked every later read in the queue. Now an invoice read has a 100 s budget (the request is abandoned, the queue moves on), after which the wizard continues and the photos are saved with the invoice for the owner's scheduled reader — saving an invoice is never blocked. */
  P.push(["async function readTry(sample,prompt,opts,ok,onTry,alive){let last=null,err=null;", "async function readTry(sample,prompt,opts,ok,onTry,alive,maxMs){let last=null,err=null;const rt0=Date.now();"]);
  P.push(["for(let i=1;i<=TRIES;i++){if(alive&&!alive())return null;if(i>1&&onTry){try{onTry(i)}catch(e){}}", "for(let i=1;i<=TRIES;i++){if(alive&&!alive())return null;if(maxMs&&i>1&&Date.now()-rt0>maxMs){if(!err&&!last)err=Object.assign(new Error('read timeout'),{code:'read_timeout'});break}if(i>1&&onTry){try{onTry(i)}catch(e){}}"]);
  P.push(["try{const r=await sample.json(prompt,opts&&opts.modelTier==='default'?{...opts,modelTier:i>1?'deep':'default'}:opts);if(r&&typeof r==='object')last=r;", "const ac=(typeof AbortController!=='undefined')?new AbortController():null;let tmo=0,rjT=null;const tP=new Promise((_,rj)=>{rjT=rj});const kill=e=>{try{ac&&ac.abort(e)}catch(x){}rjT(e)};const iv=setInterval(()=>{if(alive&&!alive())kill(Object.assign(new Error('rd stale'),{code:'stale'}))},400);const o2={...(opts&&opts.modelTier==='default'?{...opts,modelTier:i>1?'deep':'default'}:opts),signal:ac?ac.signal:undefined,onStart:()=>{if(maxMs&&!tmo)tmo=setTimeout(()=>kill(Object.assign(new Error('rd limit'),{code:'read_timeout'})),maxMs)}};try{const r=await Promise.race([sample.json(prompt,o2),tP]).finally(()=>{clearInterval(iv);clearTimeout(tmo)});if(r&&typeof r==='object')last=r;"]);
  P.push(["catch(e){err=e;if(READ_STOP.includes(e&&e.code))break;await nap(e&&e.code==='rate_limited'?Math.min(25000,5000*i):Math.min(12000,1500*i))}}", "catch(e){err=e;if(READ_STOP.includes(e&&e.code)||(e&&e.code==='read_timeout'))break;await nap(e&&e.code==='rate_limited'?Math.min(25000,5000*i):Math.min(12000,1500*i))}}"]);
  P.push(["const q=fn=>{const run=S.sampleQ=(S.sampleQ||Promise.resolve()).catch(()=>{}).then(fn);return run};", "const q=fn=>{const run=(S.sampleQ||Promise.resolve()).catch(()=>{}).then(fn);S.sampleQ=Promise.race([run.catch(()=>{}),new Promise(r=>setTimeout(r,240000))]);return run};"]);
  /* 15 Dec (measured): the read of photo 1 kept the queue for 89 s while the read of photos 1+2 waited behind it with its clock running. Now a read that is no longer wanted is cancelled at once (the request is aborted), and a read's clock starts when its request really starts */
  P.push(["w.json=(p,o)=>q(()=>guard((a,b)=>s0.json(a,b),p,o));", "w.json=(p,o)=>q(()=>{try{o&&o.onStart&&o.onStart()}catch(e){}return guard((a,b)=>s0.json(a,b),p,o)});"]);
  P.push(["(x,i)=>x.amount!=null||i>=3,i=>{if(seq===S.pDraftSeq&&S.pDraft&&S.pDraft.loading){const el=$('pAi');if(el)el.innerHTML='<b>🤖 أقرأ الفاتورة… محاولة '+i+' من '+READ_TRIES+'</b>'}},()=>seq===S.pDraftSeq)", "(x,i)=>x.amount!=null||i>=3,i=>{if(seq===S.pDraftSeq&&S.pDraft&&S.pDraft.loading){const el=$('pAi');if(el)el.innerHTML='<b>🤖 أقرأ الفاتورة… محاولة '+i+' من '+READ_TRIES+'</b>'}},()=>seq===S.pDraftSeq,180000)"]);
  P.push(["function readErrAr(e){const c=e&&e.code;return ", "function readErrAr(e){const c=e&&e.code;return c==='read_timeout'?'القراءة تأخرت — كمّل وعبّئ الخانات، والصور تنحفظ مع الفاتورة ويقرؤها الدفتر لاحقاً، أو اضغط «أعد القراءة»':"]);
  /* owner 15 Dec («نعم»): every read attempt is logged (diag «rtry»: attempt number, how long it took, and its result or error) so a slow read can be explained from evidence; nothing changes on screen */
  P.push(["const ac=(typeof AbortController!=='undefined')?new AbortController():null;let tmo=0,rjT=null;", "const at0=Date.now();const ac=(typeof AbortController!=='undefined')?new AbortController():null;let tmo=0,rjT=null;"]);
  P.push(["last=r;if(r&&typeof r==='object'&&(!ok||ok(r,i)))return r;if(i>=3)break;", "last=r;try{diag({stage:'rtry',i,ms:Date.now()-at0,res:r&&typeof r==='object'?(r.amount!=null?'amt':'noamt'):'empty'})}catch(x){}if(r&&typeof r==='object'&&(!ok||ok(r,i)))return r;if(i>=3)break;"]);
  /* owner 29 Dec («متأكد من العدد اللي كتبه العامل»): the reading of an invoice adds its pieces to the count at once (stkS1); at the end of the review stkS1Fix marks that as done BEFORE the expected count is worked out, so the same pieces were added a second time (اندومي: 915 + 600 = 1515). While the stock record is still the one the reading wrote, what it added is taken off, done or not */
  P.push(["pre=s1&&!s1.done&&s1.c?(+s1.c[slBc(x.p.code)]||0):0;", "pre=s1&&s1.c&&(!s1.done||(((S.stk||{})[slBc(x.p.code)]||{}).at===s1.at))?(+s1.c[slBc(x.p.code)]||0):0;"]);
  P.push(["catch(e){err=e;if(READ_STOP.includes(e&&e.code)||(e&&e.code==='read_timeout'))break;", "catch(e){err=e;try{diag({stage:'rtry',i,ms:Date.now()-at0,code:String(e&&(e.code||e.message)||e).slice(0,80)})}catch(x){}if(READ_STOP.includes(e&&e.code)||(e&&e.code==='read_timeout'))break;"]);
  /* owner 30 Dec («ليش يروح للكاشير، المفروض التلقائي اكثر» — «20% بالحبة، 10% جملة»): a line whose purchase cost changed but whose sale price still leaves that profit needs no cashier. The sweep lets it pass and records the new cost by itself (slq «mg», applied by the server at the same sale price). A cost that fell by more than 30% is not trusted and still goes to the cashier */
  P.push(["function slAuto(st){", "" + apPrice.toString() + "\nfunction slMgOk(x){try{x.ap=0;const p=x.p;if(!p||!x.bc||x.sent||x.freeOf||x.free||x.fresh||x.skip||(x.costEd&&!x.pm)||(x.w&&x.w.p)||(x.nmEd&&x.newName&&slNmNe(x.newName,p.name)))return false;const c=+x.newCost,pc=+p.cost,pr=+p.price,ci=+slCostInc(x);if(!(c>0)||!(pc>0)||!(pr>0)||!(ci>0))return false;if(c<pc*0.7)return false;const sg=slSug(x);if(slNe(x.newPrice,pr)&&!(sg!=null&&!slNe(x.newPrice,sg)))return false;const wh=((S.stcar&&S.stcar.pairs)||[]).some(q=>slBc(q.cc)===slBc(p.code)&&+q.n>1);/* owner 1 Jan: the price follows the cost by itself (apPrice); only when the cost is the VAT-inclusive one the catalogue keeps */if(Math.abs(ci-c)<0.0051&&!x.carton&&slNe(x.newCost,pc)){if(!apPrice(pr,pc,c,wh,0))return false;x.ap=1;return true}const mgn=pr/ci-1;/* «اذا تجاوز الربح 25% بالتجزئة وبالجملة 15% يروح للكاشير» */return mgn>=(wh?0.10:0.20)-1e-9&&mgn<=(wh?0.20:0.30)+1e-9}catch(e){return false}}\nasync function slMgSend(st,l,lf,Q){const L=new Set(lf),a=st.items.filter(x=>x.mg&&!L.has(x)&&x.p);if(!a.length||S.dry)return;const id='mg_'+l.id+'_'+a[0].i;if((Q||[]).some(q=>q.id===id))return;const now=Date.now();await S.db.doc('slq/'+id).set({invId:l.id,sup:(typeof supName==='function'?supName(l.supplierId):'')||(l.ai&&l.ai.name)||'',cashier:'\u062a\u0644\u0642\u0627\u0626\u064a',status:'await',auto:'mg',note:'تغيّر سعر الشراء — التسعير تلقائي',items:a.map(x=>({code:String(x.p.code),name:String(x.p.name||''),sid:x.p.sid||0,did:x.p.did||0,oldCost:+x.p.cost||0,oldPrice:+x.p.price||0,oldDCost:null,oldDPrice:+x.p.price||0,newCost:Math.round(+x.newCost*10000)/10000,newPrice:+x.p.price,line:x.i+1,invName:String((x.it&&(x.it.nameAr||x.it.name))||'').slice(0,60),mg:1,ap:x.ap?1:0})),by:'\u062a\u0644\u0642\u0627\u0626\u064a',at:now})}\nfunction slAuto(st){"]);
  P.push(["(x.nmEd&&x.newName&&slNmNe(x.newName,x.p.name))));const w=x.w;", "(x.nmEd&&x.newName&&slNmNe(x.newName,x.p.name))));if(x.on&&st!==S.slp&&slMgOk(x)){x.on=false;x.mg=1}else x.mg=0;const w=x.w;"]);
  P.push(["S.db.doc('slsw/'+l.id).set({n:lf,at:S.slSw[l.id].at,al:alS,wh:slWhy(st,lfA)})}catch(e){}", "S.db.doc('slsw/'+l.id).set({n:lf,at:S.slSw[l.id].at,al:alS,wh:slWhy(st,lfA)})}catch(e){}try{await slMgSend(st,l,lfA,by[l.id]||[])}catch(e){try{diag({stage:'slMgErr',inv:l.id,m:String(e&&e.message||e).slice(0,100)})}catch(x){}}"]);
  { const __m = []; P.forEach(([x, y], k) => { if (html.indexOf(x) < 0) __m.push(k + ":" + String(x).slice(0, 80)); html = html.replace(x, () => y); }); APPMISS = __m; }
  { const BA = "if(!S.bcl){try{const d=await S.db.doc('bclink/main').get();"; if (html.split(BA).length !== 3) throw new Error("slpk anchor"); html = html.split(BA).join("if(!S.slpk){try{const pk=await S.db.doc('slpack/main').get();S.slpk=pk.exists?(pk.data().m||{}):{}}catch(e){S.slpk={}}}" + BA); }
  /* 4 Dec: photo ids are base36 (e.g. dmx84d95m762e5eeb99); the old code kept only 0-9a-f of the id, so any id with another letter pointed at a wrong, missing blob (broken photo in المتابعة and other cards). Keep all letters and digits. */
  html = html.split("/[^0-9a-f]/gi").join("/[^0-9a-z]/gi");
}
  html = html.replace("async function readMada(){\n  if(NO_SLIP_READ)return madaReset();", "async function readMada(){\n  if(false)return madaReset();").replace("🤖 Claude يقرأ إيصال موازنة المدى…", "يقرأ إيصال الشبكة…");
  /* owner 3 Dec («الشاشة مهب ثابتة»): مربعات الأقسام كانت تُرتَّب بعد الضغط بـ60–400 ملّي ثانية فتقفز الشاشة؛ الحين تُرتَّب في نفس لحظة فتح الشاشة قبل ما تنرسم */
  html = html.split("setInterval(tick,700);tick();").join("setInterval(tick,700);tick();(window.__sxT=window.__sxT||[]).push(tick);");
  html = html.replace("SX.iv=setInterval(applyAll,1500);applyAll();", () => "SX.iv=setInterval(applyAll,1500);applyAll();window.__sxA=applyAll;");
  html = html.replace("window.scrollTo({top:0});if(window.__renderNow)window.__renderNow();else render();", () => "window.scrollTo({top:0});if(window.__renderNow)window.__renderNow();else render();try{(window.__sxT||[]).forEach(function(f){try{f()}catch(e){}});if(window.sxTick)window.sxTick();if(window.__sxA)window.__sxA();(window.__sxT||[]).forEach(function(f){try{f()}catch(e){}})}catch(e){}");
  /* owner 4 Dec: المتابعة = two squares — «خلّصها الكاشير» (the existing cards) and «معتمدة تلقائياً» (invoices that passed by themselves, with photo, purchase price, editable sale price, period list) */
  /* owner 4 Dec: «معتمدة تلقائياً» is one more square in the follow-up squares row (same look as «تحتاج اعتمادك» / «الفواتير» / «الأصناف»), not a separate row */
  /* owner 9 Dec («كيف يطلع جملة وهو حبة؟»): in «معتمدة تلقائياً» a line said «جملة ×6» whenever the supplier's invoice line was a carton of 6, though the item shown (barcode, cost, price) is the piece. The word now follows the item itself: «جملة ×N» only for a wholesale barcode linked to a piece (stockq/car) or an item the cashier sent as a carton; everything else is «بالحبة» */
  for (const [x, y] of [["var OAPV=[['need','تحتاج اعتمادك'],['inv','الفواتير'],['items','الأصناف'],", "var OAPV=[['need','تحتاج اعتمادك'],['inv','الفواتير'],['items','الأصناف'],['cash','خلّصها الكاشير'],['auto','معتمدة تلقائياً'],"], ["var n={need:0,inv:0,items:0};try{", "var n={need:0,inv:0,items:0,auto:(window.__axN?window.__axN():0),cash:(window.__axC?window.__axC():0)};try{"], ["if(id==='apCounters')return 'al';if(id==='apInv')", "if(id==='apAuto')return 'auto';if(id==='apCash')return 'cash';if(id==='apCounters')return 'al';if(id==='apInv')"]]) { if (html.split(x).length !== 2) throw new Error("ax anchor " + x.slice(0, 30)); html = html.replace(x, () => y); }
  html = html.replace("</head>", () => "<script>(function(){\nwindow.__axN=function(){return AX.n||0};window.__axC=function(){return AX.c||0};var AX={on:0,n:0,ack:{},sel:{},per:'all',ca:'',cb:'',docs:null,at:0,busy:0,ed:{}};\nvar PER=[['all','الكل'],['day','اليوم'],['yday','أمس'],['week','هذا الأسبوع'],['pweek','الأسبوع السابق'],['month','هذا الشهر'],['pmonth','الشهر السابق'],['year','هذه السنة'],['pyear','السنة السابقة'],['custom','تاريخ مخصص']];\nfunction E(s){return String(s==null?'':s).replace(/[&<>\"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]})}\nfunction g(id){return document.getElementById(id)}\nfunction dayOf(ms){return new Date((+ms||0)+3*36e5).toISOString().slice(0,10)}\nfunction rng(){if(AX.per==='all')return null;if(AX.per==='custom'){var t=dayOf(Date.now());return [AX.ca||t,AX.cb||t]}try{return rewRange(AX.per).cur}catch(e){return null}}\nfunction list(){var q=AX.docs||[];var r=rng();return q.filter(function(x){if(!x||!Array.isArray(x.al)||!x.al.length||AX.ack[x.id])return false;if(!r)return true;var d=dayOf(x.at);return d>=r[0]&&d<=r[1]}).sort(function(a,b){return (b.at||0)-(a.at||0)})}\nfunction cashAll(){var q=(typeof S!=='undefined'&&S.slqAll)||[],o=[];q.forEach(function(d){if(!d||!d.id||d.status!=='done'||d.auto||d.cashier==='تلقائي'||!Array.isArray(d.items)||!d.items.length)return;var al=[];d.items.forEach(function(it,ix){if(!it||!it.code||it.photoOnly||it.offerOnly)return;al.push([String(it.code),String(it.newName||it.name||'').slice(0,60),String(it.invName||'').slice(0,60),+it.newCost||0,+it.oldCost||0,it.newPrice!=null?+it.newPrice:(+it.oldPrice||0),it.photo||it.photoPrev||'',ix,it.carton?(+it.ppu||1):0,it.add?1:0])});if(al.length)o.push({id:d.id,at:d.doneAt||d.at||0,al:al,sup:d.sup||'',cash:1,by:d.cashier||''})});return o}\nfunction cashList(){var r=rng();return cashAll().filter(function(x){if(AX.ack[x.id])return false;if(!r)return true;var d=dayOf(x.at);return d>=r[0]&&d<=r[1]}).sort(function(a,b){return b.at-a.at})}\nfunction cashCnt(){var t=Date.now()-2*864e5;return cashAll().filter(function(x){return !AX.ack[x.id]&&x.at>=t}).length}\nfunction docFor(id){return (AX.docs||[]).filter(function(z){return z.id===id})[0]||cashAll().filter(function(z){return z.id===id})[0]}\nfunction cnt(){var q=AX.docs||[];return q.filter(function(x){return x&&Array.isArray(x.al)&&x.al.length&&!AX.ack[x.id]}).length}\nfunction load(force){if(typeof S==='undefined'||!S.owner||!S.db)return;if(AX.busy)return;if(!force&&AX.docs&&Date.now()-AX.at<60000)return;AX.busy=1;carLoad();S.db.collection('slsw').get().then(function(sn){var L=(typeof S!=='undefined'&&S.ledger)||[],m={};L.forEach(function(l){if(l&&l.id)m[l.id]=l});AX.ack={};var o=[];sn.docs.forEach(function(d){var v=d.data()||{},id=d.id;if(id.indexOf('ak_')===0){AX.ack[id.slice(3)]=v.ack||1;return}var l=m[id],nm='';try{nm=(typeof supName==='function'&&l&&supName(l.supplierId))||(l&&l.ai&&l.ai.name)||''}catch(e){}o.push({id:id,at:v.at||0,al:v.al||[],sup:nm||v.sup||''})});AX.docs=o;AX.at=Date.now();AX.busy=0;draw()}).catch(function(){AX.busy=0})}\nfunction dmy(k,iso){var yr=+dayOf(Date.now()).slice(0,4),p=String(iso).split('-').map(Number),y=p[0],m=p[1],d=p[2];function sel(n,a,b,v,rev){var L=[],o='';for(var i=a;i<=b;i++)L.push(i);(rev?L.reverse():L).forEach(function(i){o+='<option'+(i===v?' selected':'')+'>'+i+'</option>'});return '<select data-axd=\"'+k+'|'+n+'\" style=\"flex:1;min-width:0;padding:8px 6px;font-size:16px;border-radius:10px\">'+o+'</select>'}return '<div style=\"display:flex;gap:6px;align-items:center\"><span style=\"min-width:34px;font-weight:700\">'+(k==='a'?'من':'إلى')+'</span>'+sel('d',1,31,d)+sel('m',1,12,m)+sel('y',yr-4,yr,y,true)+'</div>'}\nfunction pimg(code,pid){try{var c=(typeof cphOf==='function'&&cphOf({code:code}))||null;var B=(typeof S!=='undefined'&&S.pgImg&&S.pgImg.bad)||{};if(pid&&B[String(pid)])pid=null;var id=pid||c&&c.id||(typeof apPrevPhoto==='function'?apPrevPhoto(code):null);if(!id)return '';var P=String(id).replace(/[^0-9a-z]/gi,'');return P?'<img loading=\"lazy\" data-apph=\"'+E(P)+'\" src=\"/_blob/'+E(P)+'\" alt=\"\" style=\"width:100%;height:100%;object-fit:contain;background:#fff;cursor:zoom-in\">':''}catch(e){return ''}}\nfunction card(x){var d=dayOf(x.at),h='<label style=\"display:flex;gap:10px;align-items:flex-start;cursor:pointer\"><input type=\"checkbox\" data-axck=\"'+E(x.id)+'\"'+(AX.sel[x.id]?' checked':'')+' style=\"width:26px;height:26px;flex:none;margin:0;accent-color:#2f5d4a\"><div style=\"font-weight:800;flex:1;min-width:0\">'+E(x.sup==='رقم باركود جديد'?'صنف جديد برقم داخلي':(x.sup||'فاتورة'))+'</div></label><div class=\"small muted\" style=\"margin:0 36px 6px 0\">'+d.slice(8)+'/'+d.slice(5,7)+' · '+E(typeof asTm==='function'?asTm(x.at):'')+' · '+x.al.length+' صنف'+(x.by?' · '+E(x.by):'')+'</div>';\nx.al.forEach(function(l,i){var k=x.id+'|'+i,v=AX.ed[k]!=null?AX.ed[k]:l[5];h+='<div style=\"display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 0;border-top:1px solid var(--line)\"><div style=\"flex:none;width:56px;height:56px;border-radius:8px;overflow:hidden;background:#f3f3f3\">'+pimg(l[0],l[6])+'</div><div style=\"flex:1;min-width:0\"><div style=\"font-weight:700;font-size:15px;overflow-wrap:anywhere\">'+E(l[1]||l[2])+'</div>'+(l[9]?'<div class=\"small muted\">رقم داخلي جديد '+E(l[0])+'</div>':'')+'<div class=\"small muted\">'+ut(l,x.cash)+' · شراء '+(+l[3]||0)+' · <span data-axpr=\"'+E(k)+'\">'+pr2(l[3],v)+'</span></div></div><div style=\"flex:1 1 100%;display:flex;gap:8px;align-items:center\"><span class=\"small muted\" style=\"flex:none;white-space:nowrap\">سعر البيع</span><div style=\"flex:1;min-width:0;display:flex;gap:6px;direction:ltr\"><button type=\"button\" class=\"btn\" data-axpm=\"'+E(k)+'|-1\" style=\"flex:none;padding:0;width:44px;height:42px;font-size:20px;font-weight:800\">−</button><input type=\"number\" inputmode=\"decimal\" step=\"0.25\" data-axp=\"'+E(k)+'\" value=\"'+E(v)+'\" style=\"flex:1;width:100%;min-width:0;height:42px;padding:6px 2px;font-size:17px;font-weight:700;text-align:center;border-radius:8px\"><button type=\"button\" class=\"btn\" data-axpm=\"'+E(k)+'|1\" style=\"flex:none;padding:0;width:44px;height:42px;font-size:20px;font-weight:800\">+</button></div><button type=\"button\" class=\"btn\" data-axs=\"'+E(k)+'\"'+(+v===+l[5]?' hidden':'')+' style=\"flex:none;height:42px;padding:0 14px;font-size:15px\">حفظ</button></div></div>'});\nreturn '<div class=\"card\" style=\"padding:10px;margin:8px 0'+(AX.sel[x.id]?';outline:2px solid #2f5d4a':'')+'\">'+h+'</div>'}\nfunction shownOf(kind){return kind==='cash'?cashList().slice(0,AX.cap||30):list()}\nfunction selN(L){return L.filter(function(x){return AX.sel[x.id]}).length}\nfunction allRow(kind,L){if(!L.length)return '';var n=selN(L);return '<label style=\"display:flex;gap:10px;align-items:center;margin:4px 10px 6px;font-weight:700;cursor:pointer\"><input type=\"checkbox\" data-axall=\"'+kind+'\"'+(n===L.length?' checked':'')+' style=\"width:26px;height:26px;flex:none;margin:0;accent-color:#2f5d4a\">تحديد الكل ('+L.length+')</label>'}\nfunction goBar(kind,L){if(!L.length)return '';var n=selN(L);return '<div style=\"position:sticky;bottom:72px;background:var(--card,#fff);padding:8px 0 4px;z-index:2\"><button type=\"button\" class=\"btn\" data-axgo=\"'+kind+'\"'+(n?'':' disabled')+' style=\"width:100%;padding:12px;font-weight:800;font-size:16px'+(n?'':';opacity:.5')+'\">راجعت المحدد ('+n+')</button></div>'}\nfunction carLoad(){try{S.db.doc('stockq/car').get().then(function(cd){AX.car=(cd.exists&&(cd.data()||{}).pairs)||[];draw()}).catch(function(){})}catch(e){}}\nfunction carN(c){try{var f=typeof slBc==='function'?slBc:String,k=f(c),P=AX.car||(typeof S!=='undefined'&&S.stcar&&S.stcar.pairs)||[];for(var i=0;i<P.length;i++)if(f(P[i].cc)===k)return +P[i].sn||+P[i].n||1}catch(e){}return 0}\nfunction ut(l,cash){if(l.length<9)return '';var n=cash?+l[8]:0;if(!(n>0))n=carN(l[0]);return n>0?'<b style=\"color:#c2410c\">جملة'+(n>1?' ×'+n:'')+'</b>':'<b style=\"color:#555\">بالحبة</b>'}\nfunction pr2(c,p){c=+c;p=+p;if(!(c>0&&p>0))return '';var x=Math.round((p/c-1)*1000)/10;return '<b style=\"color:'+(x<0?'#c0392b':'#2e7d32')+'\">ربح '+x+'%</b>'+(x<0?' <b style=\"color:#c0392b\">⚠ الشراء أعلى من البيع، راجع</b>':'')}\nfunction head(){var r=rng();return '<select id=\"axPer\" class=\"grpSel\" aria-label=\"الفترة\" style=\"width:100%;padding:8px 10px;font-size:16px;font-weight:700;border-radius:10px;margin:0 0 8px\">'+PER.map(function(p){return '<option value=\"'+p[0]+'\"'+(AX.per===p[0]?' selected':'')+'>'+p[1]+'</option>'}).join('')+'</select>'+(AX.per==='custom'?'<div style=\"display:flex;flex-direction:column;gap:6px;margin:0 0 8px\">'+dmy('a',r[0])+dmy('b',r[1])+'</div>':'')}\nfunction vis(){var a=g('apAuto');return !!(a&&a.offsetParent!==null)}\nfunction setH(el,h){if(el.__h!==h){el.innerHTML=h;el.__h=h}}\nfunction draw(){var s=g('tab-apv');if(!s||typeof S==='undefined'||!S.owner)return;var a2=g('apAuto');if(!a2){a2=document.createElement('div');a2.id='apAuto';a2.className='card';a2.style.padding='10px';s.appendChild(a2)}\nvar a3=g('apCash');if(!a3){a3=document.createElement('div');a3.id='apCash';a3.className='card';a3.style.padding='10px';s.appendChild(a3)}\nif(!AX.docs){load(false)}AX.n=cnt();AX.c=cashCnt();\nif(a3.offsetParent!==null&&!(a3.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')){var C=cashList(),shown=C.slice(0,AX.cap||30);setH(a3,head()+(C.length?allRow('cash',shown)+shown.map(card).join('')+(C.length>shown.length?'<button type=\"button\" class=\"btn\" data-axmore style=\"width:100%;padding:10px\">عرض المزيد ('+(C.length-shown.length)+')</button>':'')+goBar('cash',shown):'<p class=\"small muted\" style=\"text-align:center;margin:12px 0\">ما فيه فواتير في هذه الفترة</p>'))}\nif(!vis())return;\nif(a2.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;\nvar L=list();var hh=head();if(!AX.docs){a2.__h=null;a2.innerHTML=hh+'<p style=\"text-align:center\"><i class=\"spn\"></i></p>';return}\nsetH(a2,hh+(L.length?allRow('auto',L)+L.map(card).join('')+goBar('auto',L):'<p class=\"small muted\" style=\"text-align:center;margin:12px 0\">ما فيه فواتير معتمدة تلقائياً في هذه الفترة</p>'))}\ndocument.addEventListener('click',function(e){var t=e.target;if(!t.closest)return;if(t.closest('[data-axmore]')){AX.cap=(AX.cap||30)+30;draw();return}var pm=t.closest('[data-axpm]');if(pm){var pp=pm.dataset.axpm.split('|'),kx=pp.slice(0,2),kk=kx.join('|'),dir=+pp[2],dd=docFor(kx[0]);if(!dd)return;var ll=dd.al[+kx[1]],cur=AX.ed[kk]!=null?+AX.ed[kk]:+ll[5],q=cur/0.25,nv=dir>0?(Math.floor(q+1e-9)+1)*0.25:(Math.ceil(q-1e-9)-1)*0.25;if(nv<0.25)nv=0.25;nv=Math.round(nv*100)/100;AX.ed[kk]=String(nv);var row=pm.parentNode,inp=row.querySelector('input');if(inp)inp.value=nv;var pe=document.querySelector('[data-axpr=\"'+kk+'\"]');if(pe)pe.innerHTML=pr2(ll[3],nv);var sb=document.querySelector('[data-axs=\"'+kk+'\"]');if(sb)sb.hidden=(nv===+ll[5]);return}\nvar o=t.closest('[data-axgo]');if(o){var ids=shownOf(o.dataset.axgo).filter(function(x){return AX.sel[x.id]}).map(function(x){return x.id});if(!ids.length||AX.going)return;AX.going=1;o.disabled=true;var bad=0;Promise.all(ids.map(function(id){return S.db.doc('slsw/ak_'+id).set({ack:Date.now()}).then(function(){AX.ack[id]=Date.now();delete AX.sel[id]}).catch(function(){bad++})})).then(function(){AX.going=0;if(bad)toast('⚠️ '+bad+' ما انحفظت، جرّب مرة ثانية');draw()});return}\nvar s=t.closest('[data-axs]');if(s){var k=s.dataset.axs.split('|'),id2=k[0],i=+k[1],x=docFor(id2);if(!x)return;var l=x.al[i],pr=+AX.ed[id2+'|'+i];if(!(pr>0&&pr<=5000)){toast('⚠️ السعر غير صحيح');return}s.disabled=true;\nfetch('/api/itemprice',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({code:l[0],price:pr})}).then(function(r){return r.json().catch(function(){return {}})}).then(function(j){if(!j||!j.ok){s.disabled=false;toast('⚠️ ما تغيّر السعر');return}var al=x.al.map(function(z,n){if(n!==i)return z;var c=z.slice();c[5]=pr;return c});x.al=al;(AX.docs||[]).forEach(function(z){if(z.id===id2)z.al=al});delete AX.ed[id2+'|'+i];try{if(x.cash){var sd=((S.slqAll||[]).filter(function(z){return z.id===id2})[0]||{}),its=(sd.items||[]).map(function(it,n){if(n!==l[7])return it;var c2=Object.assign({},it);c2.newPrice=pr;return c2});S.db.doc('slq/'+id2).update({items:its});sd.items=its}else S.db.doc('slsw/'+id2).update({al:al})}catch(er){}toast('✓ تغيّر السعر في نقاط البيع');draw()}).catch(function(){s.disabled=false;toast('⚠️ ما تغيّر السعر')})}});\ndocument.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-sx3]'))setTimeout(draw,120)});\ndocument.addEventListener('input',function(e){var t=e.target;if(!t.dataset||t.dataset.axp==null)return;AX.ed[t.dataset.axp]=t.value;var k=t.dataset.axp.split('|'),x=docFor(k[0]),b=document.querySelector('[data-axs=\"'+t.dataset.axp+'\"]');var pe2=document.querySelector('[data-axpr=\"'+t.dataset.axp+'\"]');if(pe2&&x)pe2.innerHTML=pr2(x.al[+k[1]][3],t.value);if(x&&b)b.hidden=(+t.value===+x.al[+k[1]][5])||!(+t.value>0)});\ndocument.addEventListener('change',function(e){var t=e.target;if(!t.closest||!t.closest('#apAuto,#apCash'))return;if(t.dataset&&t.dataset.axck!=null){if(t.checked)AX.sel[t.dataset.axck]=1;else delete AX.sel[t.dataset.axck];t.blur();draw();return}if(t.dataset&&t.dataset.axall){var on=t.checked;shownOf(t.dataset.axall).forEach(function(x){if(on)AX.sel[x.id]=1;else delete AX.sel[x.id]});t.blur();draw();return}if(t.id==='axPer'){AX.per=t.value;AX.cap=30;draw();return}if(t.dataset&&t.dataset.axd){var k=t.dataset.axd.split('|')[0],v=function(n){var s=document.querySelector('[data-axd=\"'+k+'|'+n+'\"]');return s?+s.value:0},y=v('y'),m=v('m'),d=v('d'),mx=new Date(y,m,0).getDate();if(d>mx)d=mx;AX['c'+k]=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');draw()}});\nsetInterval(function(){var s=g('tab-apv');if(!s||typeof S==='undefined'||!S.owner)return;draw();if(vis())load(false)},1500);\n})();\n</script>" + "</head>");
  /* owner 20 Dec: عملاء «يشحن رصيد» — a new added-cash type, the picker lists only the prepaid names (server list), and the owner sees balances + movements under the customers' debts */
  { const PPA = [
    ["<option value=\"سداد آجل من زبون\">🧾 سند قبض من زبون (آجل)</option><option>توصيل</option>", "<option value=\"سداد آجل من زبون\">🧾 سند قبض من زبون (آجل)</option><option value=\"شحن جوال\">📱 شحن جوال</option><option value=\"شحن رصيد\">💳 زبون دفع مقدّم (حساب عندنا)</option><option>توصيل</option>"],
    ["<datalist id=\"custNames\"></datalist>", "<datalist id=\"custNames\"></datalist><datalist id=\"ppNames\"></datalist>"],
    ["if(isCust&&!cust){$('rSave').disabled=false;return showErr('rErr','اختر العميل اللي سدّد.')}", "if(isCust&&!cust){$('rSave').disabled=false;return showErr('rErr','اختر العميل اللي سدّد.')}if($('rType').value==='شحن رصيد'){const pn=$('rName').value.replace(/\\s+/g,' ').trim();if(!pn||!(window.__ppNames||[]).includes(pn)){$('rSave').disabled=false;return showErr('rErr','اختر المقدّم من القائمة.')}}"],
    ["$('rType').addEventListener('change',()=>{$('rPhotoWrap').hidden=$('rType').value!=='سداد آجل من زبون'});", "$('rType').addEventListener('change',()=>{$('rPhotoWrap').hidden=$('rType').value!=='سداد آجل من زبون';if($('rType').value==='شحن جوال')$('rName').value='';try{ppSync()}catch(e){}});window.ppLoad=async function(f){try{if(!f&&window.__ppAt&&Date.now()-window.__ppAt<15000)return window.__ppSt;const r=await fetch('/api/pp/state',{credentials:'same-origin'});const j=await r.json();if(j&&j.ok){window.__ppSt=j;window.__ppAt=Date.now();window.__ppNames=j.names||[];const dl=$('ppNames');if(dl)dl.innerHTML=window.__ppNames.map(n=>'<option value=\"'+esc(n)+'\"></option>').join('');return j}}catch(e){}return window.__ppSt||null};function ppSync(){const pp=$('rType').value==='شحن رصيد';$('rName').setAttribute('list',pp?'ppNames':'custNames');if(pp){window.ppLoad(true)}}ppLoad(true);"],
    ["  custHint();\n  $('custNewBox').hidden=!S.owner;\n}", "  custHint();\n  $('custNewBox').hidden=!S.owner;\n  try{ppRender()}catch(e){}\n}\nasync function ppRender(){if(!S.owner)return;const j=await window.ppLoad();const old=$('ppBox');if(old)old.remove();if(!j||!j.list||!j.list.length)return;const q=($('custSearch').value||'').trim();const L=j.list.filter(o=>!q||o.n.includes(q));if(!L.length)return;const fm=x=>(x<0?'-':'')+fmt(Math.abs(x));const h='<li id=\"ppBox\" style=\"display:block\"><b>💳 المقدّمون (رصيدهم عندنا)</b>'+L.map(o=>'<div style=\"border-top:1px solid var(--line);margin-top:6px;padding-top:6px\"><div style=\"display:flex;justify-content:space-between\"><b>'+esc(o.n)+'</b><b>'+fmt(o.bal)+' ريال</b></div>'+(o.mv.length?o.mv.slice(0,8).map(m=>'<div class=\"small\" style=\"display:flex;justify-content:space-between\"><span>'+esc(m.k+(m.no?' '+m.no:'')+' · '+String(m.d).split('-').reverse().join('/'))+'</span><span>'+(m.a>0?'+':'')+fm(m.a)+'</span></div>').join(''):'<div class=\"small\">لا حركات</div>')+'</div>').join('')+'</li>';$('custList').insertAdjacentHTML('afterbegin',h)}"]
  ];
  for (const [x, y] of PPA) { if (html.split(x).length !== 2) APPMISS.push("pp:" + x.slice(0, 60)); else html = html.replace(x, () => y); } }
  /* owner 25 Dec («ابنه ولا يحتاج يجي عندي»): a «تعديل التاريخ» button on every line of صلاحية المنتجات, for the cashier and the owner — day / month / year, saved at once; the old date stays on the record (expWas) and nothing is sent to the owner */
  /* owner 28 Dec («اللي غيرها العامل لا تغيرها… خط أحمر»): an existing item keeps its name — an invoice never writes over it; only a name somebody typed is sent as a new name */
  { const XE = [
    ["  try{const t=todayISO(),days=[t];if(rydHour()<3){", "  try{const a0=Object.values(S.stk||{}).filter(c=>c&&(c.src==='auto'||c.src==='chk'||c.src==='jard'||c.src==='cnt'||c.jd)&&c.at).map(c=>+c.at);if(S.slp&&S.slp.r&&S.slp.r.at)a0.push(+S.slp.r.at);if(a0.length){const mn=a0.reduce((m,x)=>x<m?x:m),R=S.stRaw,inc=!!(R&&R.at&&R.from<=mn&&Date.now()-R.full<36e5);const r=await fetch('/api/sold?from='+(inc?R.at:mn),{credentials:'same-origin',cache:'no-store'});const j=await r.json();if(j&&j.ok){if(inc&&S.stRaw===R){const top=R.at;if(j.at>top){for(const k in j.idx){const a=R.idx[k]||(R.idx[k]=[]);for(const e of j.idx[k])if(e[0]>top)a.push(e)}R.at=j.at;R.n+=j.n}}else if(!inc)S.stRaw={from:mn,full:Date.now(),at:j.at,idx:j.idx,n:j.n};const W=S.stRaw;S.stLive={idx:W.idx,n:W.n,at:W.at};return}}}catch(e){}\n  try{const t=todayISO(),days=[t];if(rydHour()<3){"],
    ["try{const car=S.stcar,k=slBc(q.code),pr=car&&(car.pairs||[]).find(p=>slBc(p.pc)===k);if(pr)e-=stkLiveSold(pr.cc,from)*(+pr.n||0)}catch(x){}", "0"],
    ["return slNmScore(sl)>slNmScore(inv)?sl.slice(0,120):inv}", "return sl.slice(0,120)}"],
    ["...(x.on&&x.newName&&slPcName(x.newName)!==x.p.name?{newName:slPcName(x.newName)}:{})", "...(x.on&&x.nmEd&&x.newName&&slPcName(x.newName)!==x.p.name?{newName:slPcName(x.newName),nmEd:true}:{})"],
    ["...(slWName(x)&&slWName(x)!==q.name?{newName:slWName(x)}:{})", "...(x.w.nmEd&&slWName(x)&&slWName(x)!==q.name?{newName:slWName(x),nmEd:true}:{})"],
    ["nn&&nn!==cur.name?{newName:nn}:{},extra||{}", "nn&&nn!==cur.name?{newName:nn,nmEd:true}:{},extra||{}"],
    ["...(on&&o.newName&&o.newName!==p.name?{newName:o.newName}:{})", "...(on&&o.nmEd&&o.newName&&o.newName!==p.name?{newName:o.newName,nmEd:true}:{})"],
["async function addTo(colPath,data){", "async function addTo(colPath,data){if(!S.owner&&data&&data.cashier&&!data.ownerOnly&&(colPath==='ledger'||data.drawer===true)&&typeof regOpen==='function'){const ro=await regOpen(data.cashier,data.shift);if(!ro.ok&&/مقفل/.test(ro.msg)){toast(ro.msg);throw new Error('reg')}}"],
["if(!S.owner&&cashier!==OWN&&(pay==='نقد'||(pay==='آجل جزئي'&&partPay==='نقد')||isRet)){", "if(!S.owner&&cashier!==OWN){"],
    ["(x.removed?'':'<button class=\"btn sm\" type=\"button\" data-xrm=\"'+esc(x.id)+'\">✓ سُحب/بيع</button>')+", "(x.removed?'':'<button class=\"btn sm\" type=\"button\" data-xrm=\"'+esc(x.id)+'\">سُحب</button>')+(x.removed?'':'<button class=\"btn sm ghost\" type=\"button\" data-xed=\"'+esc(x.id)+'\">تعديل التاريخ</button>')+(x.removed&&!x.taken&&x.jardOut!==undefined?'<button class=\"btn sm\" type=\"button\" data-xtk=\"'+esc(x.id)+'\">استلام التبديل</button>':'')+"],
    ["+'</li>'}).join(''):'<li class=\"empty\">'+(S.xf==='soon'", "+(S.xEd===x.id?xEdHTML(x):'')+(S.xOut&&S.xOut.id===x.id?xOutHTML(x):'')+(S.xTk&&S.xTk.id===x.id?xTkHTML(x):'')+'</li>'}).join(''):'<li class=\"empty\">'+(S.xf==='soon'"],
    ["function xAlertOnce(){", `function xEdHTML(x){const v=S.xEdV||{},inp=(k,p,w)=>'<input data-xedf="'+k+'" inputmode="numeric" maxlength="'+(k==='y'?4:2)+'" placeholder="'+p+'" value="'+esc(v[k]||'')+'" style="width:'+w+'px;height:40px;text-align:center;font-size:16px;border:2px solid var(--brand,#1d4d3a);border-radius:8px">';return '<div style="flex-basis:100%;display:flex;gap:6px;align-items:center;margin-top:8px"><span class="small muted">التاريخ الصحيح:</span>'+inp('d','يوم',54)+inp('m','شهر',54)+inp('y','سنة',76)+'<button class="btn sm" type="button" data-xedsave="'+esc(x.id)+'">حفظ</button><button class="btn sm ghost" type="button" data-xedx="1">إلغاء</button></div>'}
document.addEventListener('input',e=>{const f=e.target&&e.target.closest&&e.target.closest('[data-xedf]');if(!f)return;S.xEdV=S.xEdV||{};S.xEdV[f.dataset.xedf]=f.value.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\\D/g,'')});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-xed]');if(b){S.xEd=b.dataset.xed;S.xEdV={d:'',m:'',y:''};renderExpiry();return}
  if(e.target.closest('[data-xedx]')){S.xEd=null;renderExpiry();return}
  const sv=e.target.closest('[data-xedsave]');if(!sv)return;
  const id=sv.dataset.xedsave,x=S.expiry.find(z=>z.id===id),v=S.xEdV||{},d=+v.d,m=+v.m,y=+v.y;
  if(!x)return;if(!(y>=2020&&y<=2045&&m>=1&&m<=12&&d>=1&&d<=31)||new Date(y,m-1,d).getMonth()!==m-1){toast('اكتب التاريخ صح: يوم وشهر وسنة');return}
  const iso=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');if(iso===x.exp){S.xEd=null;renderExpiry();return}
  sv.disabled=true;try{await S.db.doc('expiry/'+id).update({exp:iso,expWas:x.expWas||x.exp,expAt:Date.now(),expBy:(()=>{try{return curCashier()}catch(e){return ''}})()||S.myName||''});S.xEd=null;toast('✓ تعدّل التاريخ')}catch(err){sv.disabled=false;toast(writeErr(err))}});
function xAlertOnce(){`],
    ["if(r){if(r.dataset.confirm!=='1'){r.dataset.confirm='1';r.textContent='متأكد؟ ✓';setTimeout(()=>{if(r.isConnected){r.dataset.confirm='';r.textContent='✓ سُحب/بيع'}},3000);return}\n    try{await S.db.doc('expiry/'+r.dataset.xrm).update({removed:true,removedAt:Date.now(),removedBy:(()=>{try{return curCashier()}catch(e){return ''}})()||S.myName||''});toast('✓ سُجّل أنه سُحب')}catch(err){toast(writeErr(err))}return}", "if(r){return}"],
    ["S.xf==='done'?S.expiry.filter(x=>x.removed&&!x.deleted).sort((a,b)=>(b.removedAt||0)-(a.removedAt||0))", "S.xf==='done'?S.expiry.filter(x=>x.removed&&!x.deleted).sort((a,b)=>((a.taken?1:0)-(b.taken?1:0))||(a.taken?(b.removedAt||0)-(a.removedAt||0):(a.removedAt||0)-(b.removedAt||0)))"],
    ["'</b><span class=\"tag\">ينتهي '+esc(dayLabel(x.exp))+(x.place?' · 📍 '+esc(x.place):'')+(x.cashier?' · '+esc(x.cashier):'')+'</span>'+(x.removed?'<span class=\"small muted\">✓ سُحب '+esc(x.removedBy||'')+' '+(x.removedAt?tm(x.removedAt):'')+'</span>':", "'</b><span class=\"tag\">'+(x.exp?'ينتهي '+esc(dayLabel(x.exp)):'سحب مباشر')+(x.place?' · 📍 '+esc(x.place):'')+(x.cashier?' · '+esc(x.cashier):'')+'</span>'+(x.removed?xRmInfo(x):"],
    ["<ul class=\"list\" id=\"xList\"></ul>", "<div id=\"xHub\"></div><ul class=\"list\" id=\"xList\"></ul>"],
    ["data-xf=\"done\" aria-pressed=\"false\">✓ المسحوب</button>", "data-xf=\"done\" aria-pressed=\"false\">سُحب</button>"],
    ["function renderExpiry(){", "function renderExpiry(){setTimeout(xPost,0);try{xHubDraw()}catch(e){}try{xCwRe()}catch(e){}"],
    ["function xAlertOnce(){", "/* owner 26 Dec: «مستودع الإكسبير» inside صلاحية المنتجات — سُحب (ينقص الجرد) ← استلام التبديل (صورة الفاتورة إجبارية: بضاعة / نقد / رصيد) */\nfunction xNum(s){return String(s==null?'':s).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}).replace(/٫/g,'.').replace(/[^0-9.]/g,'')}\nfunction xWho(){try{return curCashier()||S.myName||''}catch(e){return S.myName||''}}\nasync function xApi(path,body){const r=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body)});let j=null;try{j=await r.json()}catch(e){}return j||{ok:false,err:'net'}}\nfunction xRmInfo(x){const d=x.removedAt?Math.max(0,Math.floor((Date.now()-x.removedAt)/864e5)):0;\n  if(x.taken){const m={goods:'بضاعة',cash:'نقد '+fmt(x.takenAmount||0),credit:'خصم من الفاتورة',loss:'تالف',ret:'مرتجع للمورد'}[x.takenMode]||'';return '<span class=\"small muted\">✓ استُبدل ('+m+') · '+esc(x.takenBy||'')+' '+(x.takenAt?tm(x.takenAt):'')+'</span>'}\n  if(x.jardOut===undefined)return '<span class=\"small muted\">✓ سُحب سابقاً '+esc(x.removedBy||'')+' '+(x.removedAt?tm(x.removedAt):'')+'</span>';\n  return '<span class=\"small\" style=\"'+(d>=7?'color:var(--warn-fg);font-weight:700':'color:var(--muted)')+'\">'+(x.outKind==='تالف'?'🗑 تالف':'سُحب')+(x.outQty?' × '+esc(x.outQty):'')+' · '+(d?'منذ '+d+' يوم':'اليوم')+(x.outReason?' · السبب: '+esc(x.outReason):'')+' · بانتظار المندوب'+(x.jardMiss?' · الصنف لم يُجرد بعد':'')+'</span>'}\nfunction xInp(attr,val,w,ph){return '<input '+attr+' inputmode=\"numeric\" placeholder=\"'+ph+'\" value=\"'+esc(val==null?'':val)+'\" style=\"width:'+w+'px;height:40px;text-align:center;font-size:16px;border:2px solid var(--brand,#1d4d3a);border-radius:8px\">'}\nfunction xOutHTML(x){const o=S.xOut;return '<div style=\"flex-basis:100%;margin-top:8px;padding:10px;background:#f5f5f5;border-radius:10px\"><b>سحب إلى مستودع الإكسبير</b>'+xKindHTML()+'<div style=\"display:flex;gap:6px;align-items:center;margin-top:6px\"><span class=\"small muted\">الكمية:</span>'+xInp('data-xoutq=\"1\"',o.q,90,'0')+'<button class=\"btn sm\" type=\"button\" data-xoutgo=\"'+esc(x.id)+'\">تأكيد السحب</button><button class=\"btn sm ghost\" type=\"button\" data-xoutx=\"1\">إلغاء</button></div><div class=\"small muted\" style=\"margin-top:6px\">ينقص الجرد بالكمية المكتوبة.</div></div>'}\n/* owner 28 Dec: الفريش هو اللي انكتب «فريش» وقت إدخال الفاتورة، وغيره لازم فاتورة */\nfunction xFrNeed(c){S.xFr=S.xFr||{};if(!c||S.xFr[c]!==undefined)return;S.xFr[c]=0;xApi('/api/exp/costs',{codes:[c],fr:1}).then(function(j){if(j&&j.ok){if(j.f&&j.f[c]){S.xFr[c]=1;renderExpiry()}}else delete S.xFr[c]}).catch(function(){delete S.xFr[c]})}\nfunction xIsFr(x){return !x.exp&&!!(S.xFr||{})[String(x.code||'')]}\nfunction xTkHTML(x){const t=S.xTk;photos.xt=photos.xt||[];\n  const md=function(k,l){return '<button type=\"button\" class=\"btn sm'+(t.mode===k?'':' ghost')+'\" data-xtmode=\"'+k+'\" style=\"flex:1\">'+l+'</button>'};\n  let h='<div style=\"flex-basis:100%;margin-top:8px;padding:10px;background:#f5f5f5;border-radius:10px\"><b>استلام التبديل</b> — '+esc(x.name||'')+(x.outQty?' × '+esc(x.outQty):'');\n  h+='<div class=\"row-actions photo-row\" style=\"margin-top:8px\"><label class=\"photo-btn\" for=\"xtPhoto\" style=\"flex:1\">'+'📷 صورة (اختياري)'+'</label><label class=\"photo-btn\" for=\"xtGal\" style=\"flex:1\">🖼️ من المعرض</label></div><input type=\"file\" id=\"xtPhoto\" accept=\"image/*\" capture=\"environment\" class=\"vh\" data-xtph=\"1\"><input type=\"file\" id=\"xtGal\" accept=\"image/*\" multiple class=\"vh\" data-xtph=\"1\"><div id=\"xtPrev\" class=\"small muted\"></div>';\n  h+='<div style=\"display:flex;gap:6px;margin-top:8px\">'+md('goods','بضاعة')+md('cash','نقد بيدك')+'</div><div class=\"small muted\" style=\"margin-top:6px\">الخصم من الفاتورة يكون داخل الفاتورة نفسها (سبب الخصم: مرتجع).</div>';\n  if(t.mode==='goods'){\n    h+='<div class=\"small muted\" style=\"margin-top:8px\">اكتب الأصناف الواصلة، وترجع للجرد بعد التأكيد.</div>';\n    if(!x.exp)h+='<div class=\"small\" style=\"margin-top:4px;font-weight:700\">اكتب العدد اللي استلمته فعلاً. المسحوب '+esc(x.outQty||x.qty||'')+'، والناقص يبقى بالمستودع.</div>';\n    t.lines.forEach(function(l,i){\n      h+='<div style=\"margin-top:6px;padding:8px;background:#fff;border:1px solid #ddd;border-radius:8px\"><div style=\"display:flex;gap:6px;align-items:center\">'+xInp('data-xtl=\"'+i+'|code\"',l.code,150,'الباركود')+xInp('data-xtl=\"'+i+'|qty\"',l.qty,64,'الكمية')+(t.lines.length>1?'<button type=\"button\" class=\"btn sm ghost\" data-xtlrm=\"'+i+'\">حذف</button>':'')+'</div>';\n      h+='<div style=\"display:flex;gap:6px;align-items:center;margin-top:6px\">'+(l.fresh?'<span class=\"small muted\" style=\"flex:1\">فريش — بدون تاريخ</span>':'<span class=\"small\" style=\"font-weight:700;color:#b71c1c\">الانتهاء (إلزامي):</span>'+xInp('data-xtl=\"'+i+'|d\"',l.d,50,'يوم')+xInp('data-xtl=\"'+i+'|m\"',l.m,50,'شهر')+xInp('data-xtl=\"'+i+'|y\"',l.y,70,'سنة'))+'<button type=\"button\" class=\"btn sm ghost\" data-xtfresh=\"'+i+'\">'+(l.fresh?'له تاريخ':'فريش')+'</button></div></div>'});\n    h+='<button type=\"button\" class=\"btn sm ghost\" data-xtladd=\"1\" style=\"margin-top:6px\">+ صنف آخر</button>';\n  }else if(t.mode==='cash'){\n    const sups=(S.suppliers||[]).slice().sort(function(a,b){return String(a.name||'').localeCompare(String(b.name||''),'ar')});\n    h+='<div style=\"display:flex;gap:6px;align-items:center;margin-top:8px\"><span class=\"small muted\">المبلغ:</span>'+xInp('data-xtamt=\"1\"',t.amount,100,'0')+'</div><div style=\"margin-top:6px\"><select data-xtsup=\"1\" style=\"width:100%;height:42px;font-size:16px;border:2px solid var(--brand,#1d4d3a);border-radius:8px\"><option value=\"\">اختر المورد</option>'+sups.map(function(s){return '<option value=\"'+esc(s.id)+'\"'+(s.id===t.sup?' selected':'')+'>'+esc(s.name||'')+'</option>'}).join('')+'</select></div><div class=\"small muted\" style=\"margin-top:6px\">يدخل درجك «نقد مضاف» (مرتجع المندوب)، ولا يتعدّل بعد الحفظ.</div>';\n  }else{\n    h+='<div class=\"small muted\" style=\"margin-top:8px\">سجّل الفاتورة بالصافي، وما يدخل درجك شيء.</div><div style=\"margin-top:8px\"><input data-xtnote=\"1\" placeholder=\"ملاحظة (اختياري)\" value=\"'+esc(t.note||'')+'\" style=\"width:100%;height:42px;font-size:16px;padding:0 8px;border:2px solid var(--brand,#1d4d3a);border-radius:8px;box-sizing:border-box\"></div>';\n  }\n  h+='<div style=\"display:flex;gap:6px;margin-top:10px\"><button type=\"button\" class=\"btn\" data-xtgo=\"'+esc(x.id)+'\" style=\"flex:1\">تأكيد الاستلام</button><button type=\"button\" class=\"btn ghost\" data-xtx=\"1\">إلغاء</button></div></div>';\n  return h}\nfunction xHubDraw(){const el=document.getElementById('xHub');if(!el)return;\n  if(S.xf!=='done'){el.innerHTML='';return}\n  const P=(S.expiry||[]).filter(function(x){return x.removed&&!x.taken&&!x.deleted&&x.jardOut!==undefined});\n  let pcs=0;P.forEach(function(x){pcs+=(+x.outQty||+x.qty||0)});\n  const m=S.xMan||{open:false,code:'',qty:''};\n  let h='<div style=\"display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px\"><b>مستودع الإكسبير: '+P.length+' صنف · '+(Math.round(pcs*100)/100)+' قطعة</b><button type=\"button\" class=\"btn sm\" data-xmanopen=\"1\">'+(m.open?'إغلاق':'سحب صنف')+'</button></div>';\n  if(m.open)h+='<div style=\"padding:10px;background:#f5f5f5;border-radius:10px;margin-bottom:8px\"><div class=\"small muted\">للفريش وأي صنف لم يظهر في القائمة: اكتب الباركود والكمية.</div><div style=\"display:flex;gap:6px;align-items:center;margin-top:6px\">'+xInp('data-xman=\"code\"',m.code,170,'الباركود')+xInp('data-xman=\"qty\"',m.qty,70,'الكمية')+'<button type=\"button\" class=\"btn sm\" data-xmango=\"1\">تأكيد السحب</button></div><div class=\"small muted\" style=\"margin-top:6px\">ينقص الجرد بالكمية المكتوبة.</div></div>';\n  if(el.__h!==h&&!(el.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')){el.innerHTML=h;el.__h=h}}\nfunction xPost(){try{if(S.xTk&&photos.xt&&photos.xt.length&&document.getElementById('xtPrev'))renderThumbs('xt')}catch(e){}}\nfunction xApplyLocal(id,doc){const i=S.expiry.findIndex(function(z){return z.id===id});if(i>=0)Object.assign(S.expiry[i],doc);else S.expiry.push(Object.assign({id:id},doc))}\ndocument.addEventListener('input',function(e){const t=e.target;if(!t||!t.dataset)return;\n  if(t.dataset.xoutq!=null&&S.xOut){t.value=xNum(t.value);S.xOut.q=t.value;return}\n  if(t.dataset.xman){S.xMan=S.xMan||{open:true};t.value=xNum(t.value);S.xMan[t.dataset.xman]=t.value;return}\n  if(!S.xTk)return;\n  if(t.dataset.xtl){const p=t.dataset.xtl.split('|'),l=S.xTk.lines[+p[0]];if(!l)return;t.value=xNum(t.value);l[p[1]]=t.value;return}\n  if(t.dataset.xtamt!=null){t.value=xNum(t.value);S.xTk.amount=t.value;return}\n  if(t.dataset.xtnote!=null){S.xTk.note=t.value}});\ndocument.addEventListener('change',async function(e){const t=e.target;if(!t||!t.dataset)return;\n  if(t.dataset.xtsup!=null&&S.xTk){S.xTk.sup=t.value;return}\n  if(t.dataset.xtph!=null){const fs=[...t.files];t.value='';if(!fs.length)return;photos.xt=photos.xt||[];const pv=document.getElementById('xtPrev');if(pv)pv.textContent='جاري تجهيز الصورة…';\n    for(const f of fs){if(photos.xt.length>=6){toast('الحد 6 صفحات');break}let b;try{b=await shrink(f,true)}catch(er){b=f}photos.xt.push(b)}renderThumbs('xt')}});\ndocument.addEventListener('click',async function(e){const T=e.target;if(!T||!T.closest)return;\n  let b=T.closest('[data-xrm]');\n  if(b){const x=S.expiry.find(function(z){return z.id===b.dataset.xrm});if(!x)return;S.xOut={id:x.id,q:x.qty?String(x.qty):''};S.xEd=null;S.xTk=null;renderExpiry();return}\n  if(T.closest('[data-xoutx]')){S.xOut=null;renderExpiry();return}\n  b=T.closest('[data-xoutgo]');\n  if(b){const id=b.dataset.xoutgo,q=+xNum(S.xOut&&S.xOut.q);if(!(q>0)){toast('اكتب الكمية');return}\n    b.disabled=true;const j=await xApi('/api/exp/out',{id:id,qty:q,who:xWho()});\n    if(!j.ok){b.disabled=false;toast(j.err==='done'?'هذا الصنف مسحوب من قبل':'⚠️ ما انسحب — تأكد من النت وجرّب');return}\n    xApplyLocal(id,j.doc);S.xOut=null;renderExpiry();toast(j.patch&&j.patch.jardMiss?'✓ سُحب (الصنف لم يُجرد بعد، فلا عدد ينقص)':'✓ سُحب ونقص من الجرد');return}\n  if(T.closest('[data-xmanopen]')){S.xMan=S.xMan||{open:false,code:'',qty:''};S.xMan.open=!S.xMan.open;const el=document.getElementById('xHub');if(el)el.__h=null;renderExpiry();return}\n  b=T.closest('[data-xmango]');\n  if(b){const m=S.xMan||{},code=xNum(m.code),q=+xNum(m.qty);if(code.length<3||!(q>0)){toast('اكتب الباركود والكمية');return}\n    b.disabled=true;const j=await xApi('/api/exp/out',{code:code,qty:q,sup:xSupByCode(code),who:xWho()});\n    if(!j.ok){b.disabled=false;toast(j.err==='nocode'?'⚠️ هذا الباركود غير موجود في الأصناف':'⚠️ ما انسحب — تأكد من النت وجرّب');return}\n    xApplyLocal(j.id,j.doc);S.xMan={open:!!(j.doc&&j.doc.oldStock),code:'',qty:''};const el=document.getElementById('xHub');if(el)el.__h=null;renderExpiry();toast(j.doc&&j.doc.oldStock?'✓ دخل المستودع بدون خصم من المحل':j.patch&&j.patch.jardMiss?'✓ سُحب (الصنف لم يُجرد بعد، فلا عدد ينقص)':'✓ سُحب ونقص من الجرد');return}\n  b=T.closest('[data-xtk]');\n  if(b){const x=S.expiry.find(function(z){return z.id===b.dataset.xtk});if(!x)return;photos.xt=[];S.xOut=null;S.xEd=null;\n    const l0={code:String(x.code||''),qty:x.exp?String(x.outQty||x.qty||''):'',fresh:false,d:'',m:'',y:''};\n    const L=(S.ledger||[]).find(function(z){return z.id===x.invId}),sup=L&&L.supplierId||'';\n    S.xTk={id:x.id,mode:'goods',amount:'',sup:sup,note:'',lines:[l0]};renderExpiry();return}\n  if(T.closest('[data-xtx]')){S.xTk=null;photos.xt=[];renderExpiry();return}\n  b=T.closest('[data-xtmode]');if(b&&S.xTk){S.xTk.mode=b.dataset.xtmode;renderExpiry();return}\n  if(T.closest('[data-xtladd]')&&S.xTk){S.xTk.lines.push({code:'',qty:'',fresh:false,d:'',m:'',y:''});renderExpiry();return}\n  b=T.closest('[data-xtlrm]');if(b&&S.xTk){S.xTk.lines.splice(+b.dataset.xtlrm,1);renderExpiry();return}\n  b=T.closest('[data-xtfresh]');if(b&&S.xTk){const l=S.xTk.lines[+b.dataset.xtfresh];if(l){l.fresh=!l.fresh;renderExpiry()}return}\n  b=T.closest('[data-xtgo]');\n  if(b&&S.xTk){const t=S.xTk,x=S.expiry.find(function(z){return z.id===t.id});if(!x)return;\n    let lines=[],amount=0;\n    if(t.mode==='goods'){\n      for(const l of t.lines){const code=xNum(l.code),q=+xNum(l.qty);if(code.length<3||!(q>0)){toast('اكتب باركود وكمية كل صنف');return}\n        let exp='';if(!l.fresh){const d=+l.d,m=+l.m,y=+l.y;if(!(y>=2020&&y<=2045&&m>=1&&m<=12&&d>=1&&d<=31)||new Date(y,m-1,d).getMonth()!==m-1){toast('اكتب تاريخ الانتهاء صح، أو اختر «فريش»');return}exp=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')}\n        lines.push({code:code,qty:q,fresh:!!l.fresh,exp:exp})}\n    }else if(t.mode==='cash'){amount=+xNum(t.amount);if(!(amount>0)){toast('اكتب المبلغ');return}if(!t.sup){toast('اختر المورد');return}}\n    \n    b.disabled=true;\n    try{\n      const ph=(photos.xt||[]).length?await uploadPhoto('xt'):[];if(!ph){b.disabled=false;toast('⚠️ تعذّر رفع صورة الفاتورة، جرّب مرة ثانية');return}\n      let led=null;\n      if(t.mode==='cash'){\n        if(S.xTkLed&&S.xTkLed.id===t.id)led=S.xTkLed.ids;\n        else{const cash=(!S.owner&&S.xId&&S.xId.emp)||xWho(),date=todayISO(),pair='x'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);\n          const base={shift:curShift(),supplierId:t.sup,date:date,month:date.slice(0,7),amount:-amount,invoiceNo:'',drawer:true,cashier:cash,pair:pair,pay:'نقد',photo:ph,ret:true,note:'مرتجع صلاحية — '+(x.name||'')};\n          if(S.owner&&cash===OWN){base.ownerOnly=true;base.drawer=false}\n          const r1=await addTo('ledger',Object.assign({type:'invoice'},base,NS()));let r2;\n          try{r2=await addTo('ledger',Object.assign({type:'payment'},base))}catch(e2){try{await S.db.doc('ledger/'+r1.id).delete()}catch(e3){}throw e2}\n          led=['ledger/'+r1.id,'ledger/'+r2.id];S.xTkLed={id:t.id,ids:led}}\n      }\n      const j=await xApi('/api/exp/take',{id:t.id,mode:t.mode,photo:ph,lines:lines,amount:amount,note:t.note||'',led:led,who:xWho()});\n      if(!j.ok){b.disabled=false;toast(j.err==='nocode'?'⚠️ باركود غير موجود في الأصناف: '+(j.code||''):j.err==='date'?'⚠️ تاريخ غير صحيح':j.err==='needinv'?'⚠️ صوّر فاتورة المندوب':j.err==='needpic'?'⚠️ صوّر البضاعة المستلمة':'⚠️ ما انحفظ — تأكد من النت وجرّب');return}\n      xApplyLocal(t.id,j.doc);(j.news||[]).forEach(function(n){xApplyLocal(n.id,n.doc)});\n      S.xTk=null;S.xTkLed=null;photos.xt=[];renderExpiry();toast(j.miss&&j.miss.length?'✓ انحفظ، لكن '+j.miss.length+' صنف ما لقيته في الجرد فما زاد':j.short?'✓ انحفظ المستلم، وبقي '+j.short+' بالمستودع':'✓ تم الاستلام وأُقفل الصنف')\n    }catch(err){b.disabled=false;toast(writeErr(err))}\n    return}\n});\nfunction xAlertOnce(){"],
    ["function xAlertOnce(){", "/* owner 26 Dec: مستودع الإكسبير في شاشة الكاشير (الصلاحية) + مربع أحمر في الدرج + تنبيه فاتورة المورد */\nfunction xSupByCode(code){try{const m=skSupMap(),r=m[slBc(code)];return r&&r.sup||''}catch(e){return ''}}\nfunction xWaitAll(){return (S.expiry||[]).filter(function(x){return x.removed&&!x.taken&&!x.deleted&&x.jardOut!==undefined})}\nfunction xWaitSum(L){let q=0;L.forEach(function(x){q+=(+x.outQty||+x.qty||0)});return Math.round(q*100)/100}\nfunction xSupOf(x,M){if(x.supId)return x.supId;const L=x.invId&&(S.ledger||[]).find(function(z){return z.id===x.invId});if(L&&L.supplierId)return L.supplierId;if(x.code&&M){const r=M[slBc(x.code)];if(r&&r.sup)return r.sup}return ''}\nfunction xM(){if(!S._xM||Date.now()-(S._xMt||0)>3e4){try{S._xM=skSupMap()}catch(e){S._xM={}}S._xMt=Date.now()}return S._xM}\n/* owner 28 Dec: مندوب المراعي واحد (المراعي، مخبوزات المراعي، ألبان، آيسكريم) فمرتجعاتها كلها تظهر في أي فاتورة منها */\nfunction xFam(id){try{return id&&id!=='none'&&String(supName(id)||'').indexOf('المراعي')>=0?'fam:mar':id}catch(e){return id}}\nfunction xWait(sid){const M=xM(),f=xFam(sid);return xWaitAll().filter(function(x){return xFam(xSupOf(x,M))===f})}\nfunction xRedBox(){const M0=xM(),L=xWaitAll().filter(function(x){return xSupOf(x,M0)!=='none'});return '<button type=\"button\" data-xgo=\"1\" style=\"display:block;grid-column:1/-1;width:100%;text-align:start;margin:10px 0;padding:14px;border-radius:14px;border:2px solid #d32f2f;background:#fde8e8;color:#b71c1c;font-weight:800;font-size:1.05em;font-family:inherit\">🔴 مستودع الإكسبير<span style=\"display:block;font-weight:600;font-size:.9em;margin-top:4px\">'+(L.length?L.length+' صنف · '+xWaitSum(L)+' قطعة بانتظار المندوب ← اضغط للفتح':'ما فيه أصناف الآن ← اضغط للفتح')+'</span></button>'}\nfunction xWaitRow(x,btn){return '<li data-xwrap=\"1\" style=\"flex-wrap:wrap;background:#fff5f5;border-inline-start:4px solid #d32f2f\"><div class=\"main\"><b>'+esc(x.name||'منتج')+(x.outQty?' <span class=\"tag\">× '+esc(x.outQty)+'</span>':'')+'</b>'+xRmInfo(x)+xSupLine(x)+xJcLine(x)+'</div>'+(xSupOf(x,xM())==='none'?(S.owner?'<button class=\"btn sm\" type=\"button\" data-xcl=\"'+esc(x.id)+'\">إقفال</button>':''):'<button class=\"btn sm\" type=\"button\" data-xtk=\"'+esc(x.id)+'\">'+btn+'</button>')+(S.xCl===x.id?'<div style=\"flex-basis:100%;display:flex;gap:6px;margin-top:8px\"><button type=\"button\" class=\"btn sm\" data-xclgo=\"loss\" style=\"flex:1\">تالف</button><button type=\"button\" class=\"btn sm\" data-xclgo=\"ret\" style=\"flex:1\">مرتجع للمورد</button><button type=\"button\" class=\"btn sm ghost\" data-xclx=\"1\">إلغاء</button></div>':'')+(S.xSupEd===x.id?xSupEdHTML(x):'')+(S.xTk&&S.xTk.id===x.id?xTkHTML(x):'')+'</li>'}\nfunction xCwHTML(){const W=xWaitAll().sort(function(a,b){return (a.removedAt||0)-(b.removedAt||0)}),m=S.xMan||{open:false,code:'',qty:''};\n  const legacy=(S.expiry||[]).filter(function(x){return x.removed&&!x.taken&&!x.deleted&&x.jardOut===undefined}).length;\n  let h='<h2 style=\"margin:0 0 6px;font-size:1.35em\">⏳ الصلاحية</h2>';\n  h+='<div data-xwrap=\"1\" style=\"border:2px solid #d32f2f;background:#fde8e8;border-radius:14px;padding:12px;margin-bottom:10px\"><div style=\"display:flex;justify-content:space-between;align-items:center;gap:8px\"><b style=\"color:#b71c1c\">🔴 مستودع الإكسبير: '+W.length+' صنف · '+xWaitSum(W)+' قطعة</b><span style=\"display:flex;gap:6px\"><button type=\"button\" class=\"btn sm\" data-xmanopen=\"1\">'+(m.open?'إغلاق':'🥖 سحب صنف')+'</button>'+(S.xView==='store'&&!S.xJ?'<button type=\"button\" class=\"btn sm\" data-xjgo=\"1\" style=\"background:#b71c1c;border-color:#b71c1c\">جرد المستودع</button>':'')+'</span></div>';if(S.owner){const N=W.filter(function(x){return xSupOf(x,xM())==='none'});if(N.length)h+='<div class=\"small\" style=\"margin-top:6px;font-weight:700\">بدون مندوب: '+N.length+' صنف · '+xWaitSum(N)+' قطعة — تقفلها أنت (تالف أو مرتجع للمورد)</div>'}if(S.xView==='store'&&S.xJ)h+=xJHTML();\n  /* owner 28 Dec («حط قارئ لباركود الإكسبير»): امسح فيطلع الصنف وحده؛ وإن ما كان في المستودع يُفتح سحبه بالباركود جاهزاً */\n  const F=S.xFind?W.filter(function(x){return xSameCode(x.code,S.xFind)}):[],FS=S.xFSup||'',WL=F.length?F:(FS?W.filter(function(x){return xSupKey(x)===FS}):W);\n  h+='<button type=\"button\" class=\"btn\" data-xfind=\"1\" style=\"width:100%;margin-top:8px\">📷 امسح باركود</button>'+(F.length?'<div class=\"small\" style=\"margin-top:6px;font-weight:700\">يعرض الصنف الممسوح · <a href=\"#\" data-xfindx=\"1\">عرض الكل</a></div>':'');\n  h+=xFSupHTML(W,FS);if(FS&&!F.length)h+='<div class=\"small\" style=\"margin-top:6px;font-weight:700\">'+(WL.length?'مرتجعات '+esc(xSupName(FS))+': '+WL.length+' صنف · '+xWaitSum(WL)+' قطعة':'ما لها مرتجعات بالمستودع')+'</div>';\n  if(m.open)h+='<div style=\"padding:10px;background:#fff;border-radius:10px;margin-top:8px\"><div class=\"small muted\">للفريش وأي صنف ما يظهر تحت: اكتب الباركود والكمية.</div>'+xSrcHTML()+xKindHTML()+'<div style=\"display:flex;gap:6px;align-items:center;margin-top:6px\">'+'<button type=\"button\" class=\"btn sm\" data-xscan=\"1\">📷 امسح</button>'+xInp('data-xman=\"code\"',m.code,130,'الباركود')+xInp('data-xman=\"qty\"',m.qty,70,'الكمية')+'<button type=\"button\" class=\"btn sm\" data-xmango=\"1\">'+(S.xSrc==='old'?'تأكيد الإدخال':'تأكيد السحب')+'</button></div><div class=\"small muted\" style=\"margin-top:6px\">'+(S.xSrc==='old'?'يدخل المستودع ولا ينقص شيئاً من المحل.':'ينقص الجرد بالكمية المكتوبة.')+'</div></div>';\n  h+=(WL.length?'<ul class=\"list\" style=\"margin-top:8px\">'+WL.map(function(x){return xWaitRow(x,'استلام التبديل')}).join('')+'</ul>':(W.length?'':'<div class=\"small muted\" style=\"margin-top:6px\">ما فيه أصناف بانتظار المندوب.</div>'))+(legacy?'<div class=\"small muted\" style=\"margin-top:6px\">و '+legacy+' صنف سُحبت قبل هذا النظام (بدون استلام تبديل).</div>':'')+'</div>';\n  if(S.xView==='store')return h.replace('⏳ الصلاحية','مستودع الإكسبير')+cwBack;\n  const L=cwXpList();\n  h+='<p class=\"small muted\" style=\"margin:0 0 8px\">الأصناف اللي باقي لها ١٥ يوم أو أقل (من الفواتير المدخلة هنا) — الأقرب انتهاءً أول.</p>'\n  +(L.length?'<ul class=\"list\">'+L.map(function(x){const st=xState(x),d=xDays(x.exp);return '<li data-xwrap=\"1\" style=\"flex-wrap:wrap;background:'+(d<=0?'var(--err-bg)':'var(--warn-soft)')+';border-inline-start:4px solid '+st.c+'\"><div class=\"main\"><b>'+esc(x.name||'منتج')+(x.qty?' <span class=\"tag\">× '+esc(x.qty)+'</span>':'')+'</b><span class=\"tag\">ينتهي '+esc(dayLabel(x.exp))+'</span><span class=\"small\" style=\"font-weight:800;color:'+st.c+'\">'+st.t+'</span></div><button class=\"btn sm\" type=\"button\" data-xrm=\"'+esc(x.id)+'\">سُحب</button>'+(S.xOut&&S.xOut.id===x.id?xOutHTML(x):'')+'</li>'}).join('')+'</ul>':'<p class=\"small\" style=\"font-weight:700;color:var(--good)\">✓ ما فيه صنف باقي له ١٥ يوم أو أقل.</p>')+cwBack;\n  return h}\nfunction xTyping(){const a=document.activeElement;return !!(a&&(a.tagName==='INPUT'||a.tagName==='SELECT')&&a.closest&&a.closest('[data-xwrap]'))}\nfunction xpAlertDraw(){let el=document.getElementById('xpAlert');const sid=S.xpShow;\n  if(!sid){if(el)el.innerHTML='';return}\n  const pe=document.getElementById('pErr');if(!pe)return;\n  if(!el){el=document.createElement('div');el.id='xpAlert';pe.parentNode.insertBefore(el,pe)}\n  if(xTyping()&&el.contains(document.activeElement))return;\n  const W=xWait(sid).sort(function(a,b){return (a.removedAt||0)-(b.removedAt||0)});\n  let h;\n  if(!W.length)h='<div data-xwrap=\"1\" style=\"border:2px solid #2e7d32;background:#e8f5e9;border-radius:12px;padding:10px;margin:10px 0\"><b>✓ ما بقي إكسبير عند '+esc(supName(sid))+'</b><div class=\"small muted\" style=\"margin-top:4px\">احفظ الفاتورة.</div></div>';\n  else h='<div data-xwrap=\"1\" style=\"border:2px solid #d32f2f;background:#fde8e8;border-radius:12px;padding:10px;margin:10px 0\"><b style=\"color:#b71c1c\">🔴 عند '+esc(supName(sid))+' إكسبير بالمستودع</b><div class=\"small\" style=\"margin-top:4px\">'+W.length+' صنف · '+xWaitSum(W)+' قطعة. هل استبدلها المندوب؟</div><ul class=\"list\" style=\"margin-top:6px\">'+W.map(function(x){return xWaitRow(x,'استبدلها المندوب الآن')}).join('')+'</ul><button type=\"button\" class=\"btn ghost\" data-xpack=\"1\" style=\"width:100%;margin-top:8px\">أعتمد الفاتورة بدون إرجاع الإكسبير</button></div>';\n  if(el.__h!==h){el.innerHTML=h;el.__h=h}}\nfunction xCwRe(){try{if(S.cw==='xp'&&!S._xRe&&!xTyping()){S._xRe=1;try{cwRender()}finally{S._xRe=0}}}catch(e){S._xRe=0}try{xpAlertDraw()}catch(e){}}\ndocument.addEventListener('submit',function(e){const f=e.target;if(!f||f.id!=='fPay')return;\n  try{const type=$('pType').value;if(type==='exp'||type==='ret')return;if(xrD()>0&&!xrS().why){e.preventDefault();e.stopImmediatePropagation();xrDraw();showErr('pErr','اختر سبب الخصم.');return}if(xrD()>0&&xrS().why==='other'&&String(xrS().txt||'').trim().length<2){e.preventDefault();e.stopImmediatePropagation();showErr('pErr','اكتب سبب الخصم.');return}if(xrD()>0&&xrIds().length){S.xpShow=null;xpAlertDraw();return}const sid=$('pSup').value;if(!sid||sid==='__new')return;\n    const W=xWait(sid);if(!W.length){S.xpShow=null;xpAlertDraw();return}\n    const a=S.xpAck;if(a&&a.sid===sid&&a.n===W.length&&Date.now()-a.at<6e5)return;\n    e.preventDefault();e.stopImmediatePropagation();S.xpShow=sid;const el=document.getElementById('xpAlert');if(el)el.__h=null;xpAlertDraw();const p=document.getElementById('xpAlert');if(p)p.scrollIntoView({block:'center'});\n  }catch(er){}},true);\ndocument.addEventListener('click',function(e){const b=e.target&&e.target.closest&&e.target.closest('[data-xpack]');if(!b)return;\n  const sid=S.xpShow,W=sid?xWait(sid):[];if(!sid)return;\n  S.xpAck={sid:sid,n:W.length,ids:W.map(function(x){return x.id}),at:Date.now()};S.xpShow=null;xpAlertDraw();\n  const f=document.getElementById('fPay');if(f){if(f.requestSubmit)f.requestSubmit();else{const s=document.getElementById('pSave');if(s)s.click()}}});\ndocument.addEventListener('change',function(e){const t=e.target;if(t&&t.id==='pSup'&&S.xpShow){S.xpShow=null;try{xpAlertDraw()}catch(x){}}});\n/* owner 28 Dec: «المستودع فيه إكسبير ولا أبغى ينخصم من المحل» */\nfunction xSrcHTML(){const k=S.xSrc==='old'?'old':'',b=function(v,t){return '<button type=\"button\" class=\"btn sm'+(k===v?'':' ghost')+'\" data-xsrc=\"'+v+'\" style=\"flex:1\">'+t+'</button>'};\n  return '<div style=\"display:flex;gap:6px;margin-top:6px\">'+b('','من الرف (ينقص)')+b('old','موجود بالمستودع من قبل')+'</div>'}\nwindow.addEventListener('click',function(e){const T=e.target;if(!T||!T.closest)return;if(T.closest('[data-xmanopen]'))S.xSrc='';const b=T.closest('[data-xsrc]');if(b){e.stopPropagation();S.xSrc=b.dataset.xsrc;renderExpiry()}},true);\n/* owner 28 Dec: «مو أنت؟ غيّر» والدخول للبرنامج من جديد = الاسم ورقم سري مستقل يختاره كل واحد (لا علاقة له بالمكافآت ولا بنقاط البيع) */\nfunction xNum4(v){return String(v||'').replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}).trim()}\nfunction gtStaff(){return !!(S.me&&!S.owner&&!S.me.viewAs)}\nfunction gtHash(n,pw){return crypto.subtle.digest('SHA-256',new TextEncoder().encode('expv|'+n+'|'+pw)).then(function(b){return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('')})}\nfunction gtOpen(cancel){const L=whoNames();if(!L.length||document.getElementById('gtBox'))return;\n  const G={n:L.length===1?L[0]:'',has:{},busy:0},o=document.createElement('div');o.id='gtBox';o.setAttribute('style','position:fixed;inset:0;z-index:100001;background:var(--bg,#f4f1ea);overflow:auto;padding:20px 16px');\n  const I='width:100%;height:52px;font-size:22px;text-align:center;margin-top:10px;border:2px solid #1d4d3a;border-radius:12px;box-sizing:border-box';\n  function inp(k,ph){return '<input type=\"password\" inputmode=\"numeric\" autocomplete=\"off\" data-gt=\"'+k+'\" placeholder=\"'+ph+'\" style=\"'+I+'\">'}\n  function draw(){const first=G.n&&G.has[G.n]===false;\n    o.innerHTML='<div style=\"max-width:420px;margin:0 auto\"><div style=\"font-size:1.5em;font-weight:900;margin-bottom:10px\">👤 أنت مين؟</div><div style=\"display:flex;flex-wrap:wrap;gap:8px\">'+L.map(function(n){return '<button type=\"button\" class=\"btn'+(G.n===n?'':' ghost')+'\" data-gtn=\"'+esc(n)+'\" style=\"flex:1 1 45%;min-height:52px;font-size:1.15em\">'+esc(n)+'</button>'}).join('')+'</div>'\n    +(G.n?(first?'<div style=\"margin-top:14px;font-weight:700\">أول مرة: اختر رقماً سرياً (٤ أرقام أو أكثر) واحفظه.</div>'+inp('p','رقمك السري الجديد')+inp('p2','أعد كتابته'):inp('p','رقمك السري'))+'<button type=\"button\" class=\"btn\" data-gtgo=\"1\" style=\"width:100%;min-height:52px;margin-top:12px;font-size:1.2em\">دخول</button>':'')\n    +(cancel?'<button type=\"button\" class=\"btn ghost\" data-gtx=\"1\" style=\"width:100%;margin-top:10px\">رجوع</button>':'')+'</div>'}\n  function pick(n){G.n=n;draw();xApi('/api/exp/who',{emp:n}).then(function(j){const has=!(j&&j.err==='new');if(G.has[n]!==has){G.has[n]=has;if(G.n===n&&!has)draw()}}).catch(function(){})}\n  function done(n,pw){S.xId={emp:n,pw:pw};o.remove();gtHash(n,pw).then(function(h){try{localStorage.setItem('expv_'+n,h)}catch(e){}});const w=Array.from(document.querySelectorAll('[data-who]')).find(function(b){return b.dataset.who===n});if(w)w.click();whoSet(n);try{renderExpiry()}catch(e){}}\n  o.addEventListener('click',function(e){e.stopPropagation();const T=e.target;\n    const nb=T.closest('[data-gtn]');if(nb){pick(nb.dataset.gtn);return}\n    if(T.closest('[data-gtx]')){o.remove();return}\n    if(!T.closest('[data-gtgo]')||G.busy)return;const n=G.n,first=G.has[n]===false,pw=xNum4((o.querySelector('[data-gt=\"p\"]')||{}).value),p2=xNum4((o.querySelector('[data-gt=\"p2\"]')||{}).value);\n    if(!pw){toast('اكتب رقمك السري');return}\n    if(first){if(!/^\\d{4,8}$/.test(pw)){toast('الرقم السري ٤ أرقام أو أكثر');return}if(pw!==p2){toast('الرقمان غير متطابقين');return}}\n    G.busy=1;xApi('/api/exp/who',{emp:n,pw:pw,create:first?1:0}).then(function(j){G.busy=0;\n      if(j&&j.ok){done(n,pw);return}\n      if(j&&j.err==='new'){G.has[n]=false;draw();return}\n      toast(j&&j.err==='lock'?'محاولات كثيرة — انتظر ١٠ دقائق':'⚠️ الرقم السري غلط')\n    }).catch(function(){gtHash(n,pw).then(function(h){G.busy=0;let c='';try{c=localStorage.getItem('expv_'+n)||''}catch(e){}if(c&&c===h)done(n,pw);else toast('⚠️ ما فيه نت — جرّب بعد رجوعه')})})});\n  draw();if(G.n)pick(G.n);document.body.appendChild(o)}\nwindow.addEventListener('click',function(e){const T=e.target;if(!T||!T.closest||!gtStaff())return;\n  if(T.closest('[data-whochg]')){e.preventDefault();e.stopImmediatePropagation();gtOpen(!!S.xId);return}\n  if(!S.xId&&T.closest('[data-xoutgo],[data-xmango],[data-xtgo]')){e.stopImmediatePropagation();gtOpen(false)}},true);\nwindow.addEventListener('change',function(e){const t=e.target;if(t&&t.id==='cCashier'&&gtStaff()&&S.xId&&t.value!==S.xId.emp){e.stopImmediatePropagation();t.value=S.xId.emp;toast('للتغيير اضغط «مو أنت؟ غيّر»')}},true);\n/* طلع من البرنامج ورجع (أكثر من دقيقتين، حتى لا تقفله كاميرا التصوير) = يُسأل من جديد */\ndocument.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'){S.gtOut=Date.now();return}if(S.gtOut&&Date.now()-S.gtOut>12e4&&gtStaff()){S.xId=null;const o=document.getElementById('gtBox');if(o)o.remove();gtOpen(false)}S.gtOut=0});\nsetInterval(function(){try{if(!gtStaff())return;if(!S.xId){gtOpen(false);return}if(curCashier()!==S.xId.emp&&whoNames().indexOf(S.xId.emp)>=0)whoSet(S.xId.emp)}catch(e){}},800);\n/* owner 26 Dec: سحب «تالف» بسبب إجباري */\nfunction xKindHTML(){const k=S.xKind||'منتهي',b=function(v){return '<button type=\"button\" class=\"btn sm'+(k===v?'':' ghost')+'\" data-xkind=\"'+v+'\" style=\"flex:1\">'+v+'</button>'};\n  return '<div style=\"display:flex;gap:6px;margin-top:6px\">'+b('منتهي')+b('تالف')+'</div>'+(k==='تالف'?'<div class=\"small\" style=\"margin-top:8px;font-weight:700\">سبب التلف (إجباري):</div><div style=\"display:flex;gap:6px;margin-top:4px\">'+['كسر','تلف العلبة'].map(function(r){return '<button type=\"button\" class=\"btn sm'+(S.xReason===r?'':' ghost')+'\" data-xrs=\"'+r+'\" style=\"flex:1\">'+r+'</button>'}).join('')+'</div><input data-xreason=\"1\" placeholder=\"أو اكتب سبباً آخر\" value=\"'+esc(S.xReason||'')+'\" style=\"width:100%;height:42px;font-size:16px;padding:0 8px;margin-top:6px;border:2px solid #d32f2f;border-radius:8px;box-sizing:border-box\">':'')}\n(function(){const _f=window.fetch;window.fetch=function(u,o){try{if(String(u)==='/api/exp/take'&&o&&o.body&&S.xId){const t=JSON.parse(o.body);t.emp=S.xId.emp;t.pw=S.xId.pw;o=Object.assign({},o,{body:JSON.stringify(t)})}if(String(u)==='/api/exp/out'&&o&&o.body){const b=JSON.parse(o.body);if(S.xId){b.emp=S.xId.emp;b.pw=S.xId.pw}b.kind=S.xKind==='تالف'?'تالف':'منتهي';b.reason=String(S.xReason||'').trim();if(S.xSrc==='old'&&!b.id)b.from='old';o=Object.assign({},o,{body:JSON.stringify(b)})}}catch(e){}return _f.call(this,u,o)}})();\nwindow.addEventListener('click',function(e){const T=e.target;if(!T||!T.closest)return;\n  if(T.closest('[data-xoutgo],[data-xmango]')&&S.xKind==='تالف'&&String(S.xReason||'').trim().length<2){e.stopPropagation();toast('اكتب سبب التلف');return}\n  const rs=T.closest('[data-xrs]');if(rs){e.stopPropagation();S.xReason=rs.dataset.xrs;renderExpiry();return}\n  const k=T.closest('[data-xkind]');if(k){e.stopPropagation();S.xKind=k.dataset.xkind;renderExpiry()}},true);\ndocument.addEventListener('input',function(e){const t=e.target;if(t&&t.dataset&&t.dataset.xreason!=null)S.xReason=t.value});\n/* owner 28 Dec: «حط بحث باسم الشركة… قائمة منسدلة» — المندوب يعرف مرتجعاته */\nfunction xSupKey(x){return xSupOf(x,xM())||'?'}\nfunction xSupName(k){return k==='none'?'بدون مندوب':k==='?'?'غير محددة':supName(k)}\nfunction xFSupHTML(W,cur){const N={};W.forEach(function(x){const k=xSupKey(x);N[k]=(N[k]||0)+1});\n  const sups=(S.suppliers||[]).filter(function(z){return !z.deleted}).map(function(z){return z.id});['none','?'].concat(Object.keys(N)).forEach(function(k){if(N[k]&&sups.indexOf(k)<0)sups.push(k)});\n  sups.sort(function(a,b){return (N[b]?1:0)-(N[a]?1:0)||String(xSupName(a)).localeCompare(String(xSupName(b)),'ar')});\n  return '<select data-xfsup=\"1\" style=\"width:100%;height:44px;font-size:16px;margin-top:8px;border:2px solid #b71c1c;border-radius:10px;background:#fff\"><option value=\"\">كل الشركات</option>'+sups.map(function(k){return '<option value=\"'+esc(k)+'\"'+(k===cur?' selected':'')+'>'+esc(xSupName(k))+(N[k]?' ('+N[k]+')':'')+'</option>'}).join('')+'</select>'}\ndocument.addEventListener('change',function(e){const t=e.target;if(!t||!t.dataset||t.dataset.xfsup==null)return;S.xFSup=t.value;S.xFind='';t.blur();renderExpiry()});\nfunction xSameCode(a,b){const z=function(v){return String(v||'').replace(/^0+/,'')};return z(a)!==''&&z(a)===z(b)}\ndocument.addEventListener('click',function(e){const T=e.target;if(!T||!T.closest)return;if(T.closest('[data-xfindx]')){e.preventDefault();S.xFind='';renderExpiry();return}if(!T.closest('[data-xfind]'))return;\n  xScanOpen(function(code){const hit=xWaitAll().some(function(x){return xSameCode(x.code,code)});if(hit){S.xFind=code;if(S.xMan)S.xMan.open=false}else{S.xFind='';S.xMan={open:true,code:code,qty:''};toast('ما هو في المستودع — اكتب الكمية وأكّد السحب')}renderExpiry();if(!hit){const q=document.querySelector('[data-xman=\"qty\"]');if(q)q.focus()}})});\n/* owner 26 Dec: الباركود بالكاميرا مثل الجرد */\nfunction xScanClose(){const o=document.getElementById('xScanO');if(o){try{const h=document.getElementById('xScanH');if(h&&h.__ls)h.__ls()}catch(x){}o.remove()}}\nfunction xScanOpen(cb){xScanClose();if(typeof window.liveScan!=='function'){toast('الكاميرا غير جاهزة — اكتب الرقم');return}let o;\n  o=document.createElement('div');o.id='xScanO';o.setAttribute('style','position:fixed;left:0;right:0;top:0;z-index:99999;background:#fff;padding:10px;box-shadow:0 4px 16px rgba(0,0,0,.3)');\n  o.innerHTML='<div id=\"xScanH\"></div><button type=\"button\" class=\"btn ghost\" data-xscanx=\"1\" style=\"width:100%\">إغلاق الكاميرا</button>';document.body.appendChild(o);\n  window.liveScan(document.getElementById('xScanH'),function(code){code=xNum(code);const oo=document.getElementById('xScanO');if(oo)oo.remove();try{cb(code)}catch(x){}})}\ndocument.addEventListener('click',function(e){const T=e.target;if(!T||!T.closest)return;if(T.closest('[data-xscanx]')){xScanClose();return}if(!T.closest('[data-xscan]'))return;\n  xScanOpen(function(code){S.xMan=S.xMan||{open:true,code:'',qty:''};S.xMan.open=true;S.xMan.code=code;const i=document.querySelector('[data-xman=\"code\"]');if(i)i.value=code;const q=document.querySelector('[data-xman=\"qty\"]');if(q)q.focus()})});\ndocument.addEventListener('click',function(e){if(!(e.target&&e.target.closest&&e.target.closest('[data-xgo]')))return;\n  xStoreGo()});\n/* owner 26 Dec: أيقونة «مستودع الإكسبير» في صف الأصناف: الشركة تحت كل صنف (تتغيّر لو خطأ، أو «بدون مندوب»)، وجرد المستودع بالباركود */\nfunction xSupLbl(x){const s=xSupOf(x,xM());return s==='none'?'بدون مندوب':(s?supName(s):'غير محددة')}\nfunction xSupLine(x){return '<span class=\"small\" style=\"display:block\">الشركة: <b>'+esc(xSupLbl(x))+'</b> · <a href=\"#\" data-xsup=\"'+esc(x.id)+'\">تغيير</a></span>'}\nfunction xJcLine(x){const j=x.jc;if(!j||!j.at)return '';const d=new Date(j.at+108e5),k=Math.round(((+j.reg||0)-(+j.q||0))*1000)/1000;return '<span class=\"small\" style=\"display:block;font-weight:700;color:'+(k>0?'#b71c1c':'var(--good)')+'\">جرد '+d.getUTCDate()+'/'+(d.getUTCMonth()+1)+' ('+esc(j.by||'')+'): المسجّل '+(+j.reg||0)+' · الموجود '+(+j.q||0)+(k>0?' · ناقص '+k:k<0?' · زائد '+(-k):' ✓')+'</span>'}\nfunction xSupEdHTML(x){const cur=S.xSupV!=null?S.xSupV:(xSupOf(x,xM())||''),sups=(S.suppliers||[]).filter(function(z){return !z.deleted}).slice().sort(function(a,b){return String(a.name||'').localeCompare(String(b.name||''),'ar')});\n  return '<div style=\"flex-basis:100%;margin-top:8px;padding:10px;background:#f5f5f5;border-radius:10px\"><select data-xsupsel=\"1\" style=\"width:100%;height:42px;font-size:16px;border:2px solid var(--brand,#1d4d3a);border-radius:8px\"><option value=\"\">اختر الشركة</option><option value=\"none\"'+(cur==='none'?' selected':'')+'>بدون مندوب</option>'+sups.map(function(z){return '<option value=\"'+esc(z.id)+'\"'+(z.id===cur?' selected':'')+'>'+esc(z.name||'')+'</option>'}).join('')+'</select><div style=\"display:flex;gap:6px;margin-top:8px\"><button type=\"button\" class=\"btn sm\" data-xsupok=\"'+esc(x.id)+'\" style=\"flex:1\">حفظ</button><button type=\"button\" class=\"btn sm ghost\" data-xsupx=\"1\">إلغاء</button></div></div>'}\nfunction xJG(){const G={};xWaitAll().forEach(function(x){const c=String(x.code||'');if(!c)return;const g=G[c]=G[c]||{name:x.name||c,reg:0,ids:[]};g.reg=Math.round((g.reg+(+x.outQty||+x.qty||0))*1000)/1000;g.ids.push(x.id)});return G}\nfunction xJHTML(){const J=S.xJ,G=xJG(),ks=Object.keys(G),un=ks.filter(function(c){return J.c[c]===undefined});\n  let h='<div style=\"padding:10px;background:#fff;border-radius:10px;margin-top:8px\"><b>جرد المستودع</b><div class=\"small muted\" style=\"margin-top:4px\">امسح باركود كل صنف واكتب عدده الموجود فعلاً.</div><button type=\"button\" class=\"btn\" data-xjscan=\"1\" style=\"width:100%;margin-top:8px\">📷 امسح صنف</button>';\n  if(J.cur&&G[J.cur])h+='<div style=\"margin-top:8px;padding:8px;border:2px solid #b71c1c;border-radius:8px\"><b>'+esc(G[J.cur].name)+'</b><div style=\"display:flex;gap:6px;align-items:center;margin-top:6px\"><span class=\"small muted\">العدد الموجود:</span>'+xInp('data-xjq=\"1\"',J.q,80,'0')+'<button type=\"button\" class=\"btn sm\" data-xjok=\"1\">حفظ العدد</button></div></div>';\n  h+=ks.map(function(c){const g=G[c],v=J.c[c];return '<div class=\"small\" style=\"display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px dashed #ddd\"><span>'+esc(g.name)+'</span><span style=\"white-space:nowrap\">المسجّل '+g.reg+' · '+(v===undefined?'<span class=\"muted\">ما انمسح</span>':'عدّيت <b style=\"color:'+(v<g.reg?'#b71c1c':'inherit')+'\">'+v+'</b>')+'</span></div>'}).join('');\n  h+='<div style=\"display:flex;gap:6px;margin-top:10px\"><button type=\"button\" class=\"btn\" data-xjend=\"1\" style=\"flex:1\">'+(J.end&&un.length?un.length+' صنف ما انمسح — يُحسب ناقصاً. تأكيد':'إنهاء الجرد')+'</button><button type=\"button\" class=\"btn ghost\" data-xjx=\"1\">إلغاء</button></div></div>';return h}\nfunction xStoreGo(){S.xView='store';S._xvGo=1;setTimeout(function(){S._xvGo=0},600);try{if(S.cw==='xp'){cwRender();window.scrollTo({top:0});return}}catch(e){}const t=document.querySelector('#sxCl [data-sx3$=\"|xp\"]')||document.querySelector('#cwMenu [data-cwgo=\"xp\"]');if(t)t.click()}\nwindow.addEventListener('click',function(e){const b=e.target&&e.target.closest&&e.target.closest('#sxCl [data-sx3],[data-cwgo]');if(!b||S._xvGo||b.dataset.nbx==='xw')return;S.xFind='';S.xFSup='';S.xSrc='';if(S.xView){S.xView='';S.xJ=null;if(S.cw==='xp'&&/\\|xp$/.test(b.dataset.sx3||''))setTimeout(function(){try{cwRender()}catch(x){}},0)}},true);\ndocument.addEventListener('input',function(e){const t=e.target;if(t&&t.dataset&&t.dataset.xjq!=null&&S.xJ){t.value=xNum(t.value);S.xJ.q=t.value}});\ndocument.addEventListener('change',function(e){const t=e.target;if(t&&t.dataset&&t.dataset.xsupsel!=null)S.xSupV=t.value});\ndocument.addEventListener('click',async function(e){const T=e.target;if(!T||!T.closest)return;let b;\n  if((b=T.closest('[data-xsup]'))){e.preventDefault();S.xSupEd=b.dataset.xsup;S.xSupV=null;renderExpiry();return}\n  if(T.closest('[data-xsupx]')){S.xSupEd=null;renderExpiry();return}\n  if((b=T.closest('[data-xsupok]'))){const id=b.dataset.xsupok,v=S.xSupV;if(v==null||v===''){toast('اختر الشركة');return}b.disabled=true;\n    try{await S.db.doc('expiry/'+id).update({supId:v,supBy:xWho(),supAt:Date.now()});xApplyLocal(id,{supId:v});S.xSupEd=null;renderExpiry();toast('✓ تغيّرت الشركة')}catch(err){b.disabled=false;toast(writeErr(err))}return}\n  if(T.closest('[data-xjgo]')){S.xJ={c:{},cur:'',q:'',end:0};renderExpiry();return}\n  if(T.closest('[data-xjx]')){S.xJ=null;renderExpiry();return}\n  if(T.closest('[data-xjscan]')&&S.xJ){xScanOpen(function(code){const G=xJG();let k=G[code]?code:'';if(!k){const z=String(code).replace(/^0+/,'');k=Object.keys(G).find(function(c){return c.replace(/^0+/,'')===z})||''}if(!k){toast('هذا الصنف غير مسجّل في المستودع');return}S.xJ.cur=k;S.xJ.q='';S.xJ.end=0;renderExpiry()});return}\n  if(T.closest('[data-xjok]')&&S.xJ){const J=S.xJ;if(J.q===''||!(+xNum(J.q)>=0)){toast('اكتب العدد');return}J.c[J.cur]=+xNum(J.q);J.cur='';J.q='';renderExpiry();return}\n  if((b=T.closest('[data-xjend]'))&&S.xJ){const J=S.xJ,G=xJG(),ks=Object.keys(G);if(!ks.length){S.xJ=null;renderExpiry();return}\n    const un=ks.filter(function(c){return J.c[c]===undefined});if(un.length&&!J.end){J.end=1;renderExpiry();return}\n    b.disabled=true;const at=Date.now(),by=xWho();let miss=0;\n    try{for(const c of ks){const q=J.c[c]===undefined?0:J.c[c],g=G[c];if(q<g.reg)miss++;for(const id of g.ids){const jc={at:at,by:by,q:q,reg:g.reg};await S.db.doc('expiry/'+id).update({jc:jc});xApplyLocal(id,{jc:jc})}}\n      S.xJ=null;renderExpiry();toast(miss?'✓ انحفظ الجرد — '+miss+' صنف ناقص':'✓ انحفظ الجرد — كله موجود')}catch(err){b.disabled=false;toast(writeErr(err))}return}\n});\ndocument.addEventListener('click',async function(e){const T=e.target;if(!T||!T.closest)return;let b;\n  if((b=T.closest('[data-xcl]'))){S.xCl=b.dataset.xcl;renderExpiry();return}\n  if(T.closest('[data-xclx]')){S.xCl=null;renderExpiry();return}\n  if((b=T.closest('[data-xclgo]'))&&S.xCl&&S.owner){const id=S.xCl,o={taken:true,takenAt:Date.now(),takenBy:xWho(),takenMode:b.dataset.xclgo};b.disabled=true;\n    try{await S.db.doc('expiry/'+id).update(o);xApplyLocal(id,o);S.xCl=null;renderExpiry();toast('✓ أُقفل الصنف')}catch(err){b.disabled=false;toast(writeErr(err))}}\n});\n/* owner 27 Dec: سبب الخصم داخل الفاتورة — «خصم من الشركة» أو «مرتجع»؛ المرتجع يعرض أصناف الشركة في مستودع الإكسبير، والمؤشَّر منها يُقفل مع حفظ الفاتورة */\nfunction xrS(){return S.xR=S.xR||{why:'',sel:{},sid:'',seq:null}}\nfunction xrD(){try{return typeof cdcInvDisc==='function'?(+cdcInvDisc()||0):0}catch(e){return 0}}\nfunction xrIds(){const R=xrS(),sid=($('pSup')||{}).value;if(R.why!=='ret'||!sid||sid==='__new'||R.sid!==sid)return [];return xWait(sid).filter(function(x){return R.sel[x.id]}).map(function(x){return x.id})}\nfunction xrBase(){const d=xrD();if(!(d>0))return {};if(xrS().why!=='ret')return {disc:d,discWhy:xrLbl()};const ids=xrIds();return {retDisc:d,retItems:xWaitAll().filter(function(x){return ids.indexOf(x.id)>=0}).map(function(x){return {id:x.id,code:x.code||'',name:x.name||'',q:+x.outQty||+x.qty||0}})}}\nfunction xrDraw(){const box=$('pDscIn');if(!box)return;let el=document.getElementById('pDscWhy');if(!el){el=document.createElement('div');el.id='pDscWhy';box.appendChild(el)}\n  const R=xrS();if(box.hidden){if(el.__h!==''){el.innerHTML='';el.__h=''}return}\n  const sid=$('pSup').value;if(R.sid!==sid){R.sid=sid;R.sel={}}\n  if(R.why==='ret')xrPick(sid);\n  const b=function(k,l){return '<button type=\"button\" class=\"btn sm'+(R.why===k?'':' ghost')+'\" data-xrwhy=\"'+k+'\">'+l+'</button>'};\n  let h='<label style=\"margin-top:8px;display:block\">سبب الخصم</label><div style=\"display:grid;grid-template-columns:1fr 1fr;gap:8px\">'+b('ret','مرتجع')+b('rent','إيجار')+b('offer','عرض')+b('other','سبب آخر')+'</div>'+(R.why==='other'?'<input type=\"text\" id=\"pDscTxt\" data-xrtxt=\"1\" placeholder=\"اكتب السبب\" value=\"'+esc(R.txt||'')+'\" style=\"margin-top:8px\">':'');\n  if(R.why==='ret'){const ok=sid&&sid!=='__new',W=ok?xWait(sid).sort(function(a,c){return (a.removedAt||0)-(c.removedAt||0)}):[];\n    xrNeed(W.map(function(x){return String(x.code||'')}));const tot=xrCap(W);\n    h+='<div style=\"background:#fde8e8;border-radius:12px;padding:10px;margin-top:8px\">'+(!ok?'<b>اختر المورد أولاً</b>':!W.length?'<span class=\"small\">ما فيه أصناف لـ'+esc(supName(sid))+' في مستودع الإكسبير.</span>':'<b style=\"color:#b71c1c\">وش اللي رجّعه المندوب؟</b><div class=\"small muted\">أصناف '+esc(supName(sid))+' في مستودع الإكسبير</div>'+W.map(function(x){const d=x.removedAt?Math.floor((Date.now()-x.removedAt)/864e5):0;const v=xrVal(x),dis=v===null;return '<label style=\"display:flex;gap:10px;align-items:center;background:#fff;border-radius:10px;padding:10px;margin-top:6px\"><input type=\"checkbox\" data-xrit=\"'+esc(x.id)+'\"'+(R.sel[x.id]?' checked':'')+(dis?' disabled':'')+' style=\"width:22px;height:22px;flex:none\"><span><b>'+esc(x.name||'منتج')+'</b> × '+esc(x.outQty||x.qty||'')+' · <b>'+(dis?((S.xC||{})[String(x.code||'')]===undefined&&x.code?'…':'بدون تكلفة — يبقى بالمستودع'):fmt(v))+'</b><span class=\"small muted\" style=\"display:block\">سُحب '+(d?'منذ '+d+' يوم':'اليوم')+(R.pr&&R.pr[x.id]!==undefined?' · <b style=\"color:var(--good)\">مطبوع في الفاتورة'+(R.pr[x.id]>0?' × '+esc(R.pr[x.id]):'')+'</b>':'')+'</span></span></label>'}).join('')+'<div style=\"margin-top:8px;font-weight:800\">المؤشَّر '+fmt(tot)+' من '+fmt(xrD())+'</div>')+(R.un&&R.un.length?'<div class=\"small\" style=\"margin-top:8px\">مطبوع مرتجعاً في الفاتورة وما هو في المستودع: <b>'+R.un.map(esc).join('، ')+'</b></div>':'')+'</div>'}\n  if(el.__h!==h&&!(document.activeElement&&document.activeElement.id==='pDscTxt'&&el.contains(document.activeElement)&&R.why==='other')){el.innerHTML=h;el.__h=h}}\n/* المرتجع المطبوع على الفاتورة يُعبّأ مرة واحدة لكل صورة (إلا إذا فيها خصم آخر معه، فيختار الكاشير) */\nfunction xrAuto(){const D=S.pDraft,r=D&&!D.loading&&D.r,w=$('pDscWrap');if(!r||!w||w.hidden)return;const R=xrS();if(R.seq===S.pDraftSeq)return;R.seq=S.pDraftSeq;\n  const v=Math.round((+r.returns||0)*100)/100;if(!(v>0)||+r.discount>0||!$('pDscIn').hidden)return;\n  $('pDscIn').hidden=false;$('pDsc').value=String(v);R.why='ret';$('pDsc').dispatchEvent(new Event('input',{bubbles:true}))}\nasync function xrSaved(path,sid,d){const R=xrS(),ret=d>0&&R.why==='ret',ids=ret?xrIdsOf(sid):[];S.xRk={kind:R.why==='rent'?'rent':R.why==='other'?'other':'disc',note:R.why==='rent'?'':xrLbl()};R.why='';R.sel={};R.sid='';R.txt='';R.pr=null;R.un=null;R.mt='';if(!ret)return false;\n  let bad=0;for(const id of ids){try{const j=await xApi('/api/exp/take',{id:id,mode:'credit',photo:[],lines:[],amount:0,note:'مرتجع في فاتورة',led:[path],who:xWho()});if(j&&j.ok)xApplyLocal(id,j.doc);else bad++}catch(e){bad++}}\n  try{renderExpiry()}catch(e){}if(bad)setTimeout(function(){toast('⚠️ انحفظت الفاتورة، لكن '+bad+' صنف ما طلع من المستودع — بقي فيه، بلّغ صاحب المحل')},2500);return true}\nfunction xrLbl(){const R=xrS();return R.why==='rent'?'إيجار':R.why==='offer'?'عرض':R.why==='other'?String(R.txt||'').trim().slice(0,80):''}\n/* أصناف المرتجع المطبوعة في الفاتورة (returnItems من القراءة) ← تُؤشَّر لحالها على ما يطابقها في المستودع: بالباركود، ثم بما حفظه الدفتر لهذا الاسم، ثم بالاسم والحجم */\nfunction xrTok(n){const t=String(n||'').replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}).replace(/٫/g,'.');return {n:(t.match(/\\d+(?:[.,]\\d+)?/g)||[]).map(function(v){return String(parseFloat(v.replace(',','.')))}),w:normAr(t).toLowerCase().split(/[^a-z\\u0621-\\u064a]+/).filter(function(v){return v.length>=3})}}\n/* owner 28 Dec: «لازم البرنامج يعرف كم سعرها… بيصير تلاعب» — قيمة المؤشَّر من تكلفة الشراء، ولا تتجاوز خصم المرتجع */\nfunction xrR2(v){return Math.round(v*100)/100}\nfunction xrVal(x){const c=(S.xC||{})[String(x.code||'')];return c>0?xrR2(c*(+x.outQty||+x.qty||0)):null}\nfunction xrNeed(codes){S.xC=S.xC||{};S.xCq=S.xCq||{};const need=codes.filter(function(c){return c&&S.xC[c]===undefined&&!S.xCq[c]});if(!need.length)return;need.forEach(function(c){S.xCq[c]=1});\n  xApi('/api/exp/costs',{codes:need}).then(function(j){need.forEach(function(c){delete S.xCq[c];if(j&&j.ok)S.xC[c]=+(j.c||{})[c]||0});if(!j||!j.ok)return;const el=document.getElementById('pDscWhy');if(el)el.__h=null;xrDraw()}).catch(function(){need.forEach(function(c){delete S.xCq[c]})})}\nfunction xrSum(){return xrR2(xrIds().reduce(function(a,id){const x=xWaitAll().find(function(z){return z.id===id});return a+((x&&xrVal(x))||0)},0))}\n/* لا يبقى مؤشَّراً ما قيمته فوق الخصم (بسماحة ريال للتقريب) ولا صنف بلا تكلفة معروفة */\nfunction xrCap(W){const R=xrS(),d=xrD();let t=0;W.forEach(function(x){if(!R.sel[x.id])return;const v=xrVal(x);if(v===null){if((S.xC||{})[String(x.code||'')]!==undefined||!x.code)delete R.sel[x.id];return}if(t+v>d+1){delete R.sel[x.id];return}t=xrR2(t+v)});return t}\nfunction xrShort(){if(!(xrD()>0)||xrS().why!=='ret')return 0;const k=xrR2(xrD()-xrSum());return k>1?k:0}\nfunction xrFlags(pFl,cashier){const F=(pFl||[]).map(function(x){return x.replace(/<[^>]+>/g,'')}),ack=F.length;const k=xrShort();if(k)F.push('مرتجع '+xrD()+' والأصناف المؤشَّرة '+xrSum()+' (فرق '+k+')');return F.length?Object.assign({flags:F},ack?{flagAck:{by:cashier,at:Date.now()}}:{}):{}}\nfunction xrPick(sid){const R=xrS(),r=S.pDraft&&!S.pDraft.loading&&S.pDraft.r,key=S.pDraftSeq+'|'+sid;if(!r||!sid||sid==='__new'||R.mt===key)return;const W=xWait(sid);R.mt=key;R.pr={};R.un=[];\n  const L=(Array.isArray(r.returnItems)?r.returnItems:[]).slice(0,40),used={};\n  L.forEach(function(it){if(!it)return;const nm=String(it.nameAr||it.name||'').trim(),q=+it.qty||0;if(!nm&&!it.barcode)return;let x=null;\n    const cs=[];const bc=xNum(it.barcode||'');if(bc.length>=6)cs.push(bc);try{const m=(S.slmap||{})[slKey(it)];if(m)cs.push(String(m))}catch(e){}\n    for(const c of cs){x=W.find(function(z){return !used[z.id]&&String(slBc(z.code))===String(slBc(c))});if(x)break}\n    if(!x){let best=0,tie=false;W.forEach(function(z){if(used[z.id])return;const A=xrTok(z.name);let sc=0;[it.nameAr,it.name].forEach(function(n){const B=xrTok(n);if(!B.w.length||!A.w.length)return;if(A.n.length&&B.n.length&&!A.n.some(function(t){return B.n.indexOf(t)>=0}))return;const c=A.w.filter(function(t){return B.w.indexOf(t)>=0}).length;if(c<2)return;sc=Math.max(sc,c/Math.max(A.w.length,B.w.length))});if(sc>best+0.001){best=sc;x=z;tie=false}else if(sc>0&&Math.abs(sc-best)<=0.001)tie=true});if(best<0.6||tie)x=null}\n    if(x){used[x.id]=1;R.sel[x.id]=1;R.pr[x.id]=q}else if(nm)R.un.push(nm.slice(0,40)+(q>0?' × '+q:''))})}\nfunction xrIdsOf(sid){const R=xrS();return xWaitAll().filter(function(x){return R.sel[x.id]&&xFam(xSupOf(x,xM()))===xFam(sid)}).map(function(x){return x.id})}\ndocument.addEventListener('click',function(e){const T=e.target;if(!T||!T.closest)return;const b=T.closest('[data-xrwhy]');if(b){xrS().why=b.dataset.xrwhy;try{showErr('pErr')}catch(x){}xrDraw();return}\n  if(T.closest('[data-pdsc]'))setTimeout(function(){if($('pDscIn').hidden){const R=xrS();R.why='';R.sel={};R.mt='';R.pr=null;R.un=null}xrDraw()},0)});\ndocument.addEventListener('change',function(e){const t=e.target;if(!t)return;if(t.dataset&&t.dataset.xrit!=null){const R=xrS();if(t.checked){const x=xWaitAll().find(function(z){return z.id===t.dataset.xrit}),v=x&&xrVal(x);if(!(v>0)||xrSum()+v>xrD()+1){t.checked=false;toast(v>0?'ما ينفع: قيمته تتجاوز خصم المرتجع':(x&&x.code&&(S.xC||{})[String(x.code)]===undefined?'انتظر، ما وصل السعر (تأكد من النت)':'هذا الصنف ما له تكلفة معروفة'));return}R.sel[t.dataset.xrit]=1}else delete R.sel[t.dataset.xrit];const el=document.getElementById('pDscWhy');if(el)el.__h=null;xrDraw();return}if(t.id==='pSup')xrDraw()});\nsetInterval(function(){try{if(!$('pDscIn'))return;xrAuto();xrDraw()}catch(e){}},900);\ndocument.addEventListener('input',function(e){const t=e.target;if(t&&t.dataset&&t.dataset.xrtxt!=null)xrS().txt=t.value});\n\n/* owner 28 Dec: «ترحيل نقد» من صندوق إلى صندوق */\nfunction cxErr(e){return {amount:'اكتب المبلغ',closed:'الصندوق مقفل',fromclosed:'صندوق المرسل انقفل — ألغِ الترحيل',same:'اختر صندوق ثاني',who:'الرقم السري غلط',new:'ما له رقم سري — يختار اسمه من «مو أنت؟ غيّر» ويحط رقم',other:'الرقم ما يخص صاحب العملية',lock:'محاولات خاطئة كثيرة، انتظر ١٠ دقائق',done:'العملية انتهت قبل',view:'عرض فقط'}[e]||'ما تمت — تأكد من النت'}\nfunction cxMe(){return S.owner?'':((S.xId&&S.xId.emp)||'')}\nfunction cxBox(){let b=document.getElementById('cxBox');const r=document.getElementById('rOpen');if(!r)return null;\n  if(!document.getElementById('cxOpen')){const k=document.createElement('button');k.type='button';k.id='cxOpen';k.className='btn sm';k.style.cssText='background:#0e7490;color:#fff';k.textContent='🔁 ترحيل نقد';r.insertAdjacentElement('afterend',k)}\n  if(!b){b=document.createElement('div');b.id='cxBox';b.style.cssText='flex-basis:100%;width:100%';r.parentNode.insertAdjacentElement('afterend',b)}return b}\nfunction cxDraw(){const el=cxBox();if(!el)return;const D=S.cx;if(!D){el.innerHTML='';return}\n  const me=cxMe(),lab=function(x){return esc(x.name)+' '+esc(x.sh)},card='<div style=\"margin-top:8px;padding:10px;border:2px solid #0e7490;border-radius:10px;background:#ecfeff\">',inp='style=\"height:42px;font-size:16px;padding:0 8px;border:2px solid #0e7490;border-radius:8px;box-sizing:border-box;width:100%;margin-top:6px\"';\n  let h='';\n  (D.pending||[]).forEach(function(t){h+=card+'<b>ترحيل من '+esc(t.from)+' '+esc(t.fromSh)+' إلى '+esc(t.to)+' '+esc(t.toSh)+': '+fmt(t.amt)+'</b><div class=\"small muted\">ينتظر قبول '+esc(t.to)+'</div>'+(S.owner?'':'<input type=\"password\" inputmode=\"numeric\" data-cxpw=\"'+esc(t.id)+'\" placeholder=\"الرقم السري\" autocomplete=\"off\" '+inp+'>')+'<div style=\"display:flex;gap:6px;margin-top:6px\"><button type=\"button\" class=\"btn\" data-cxa=\"'+esc(t.id)+'\" style=\"flex:1\">قبول ('+esc(t.to)+')</button><button type=\"button\" class=\"btn ghost\" data-cxc=\"'+esc(t.id)+'\">'+(me===t.to?'رفض':'إلغاء')+'</button></div></div>'});\n  if(S.cxOn){const regs=D.regs||[],mine=S.owner?regs:regs.filter(function(x){return x.name===me}),F=S.cxF=S.cxF||{from:'',to:'',amt:''};\n    if(!mine.some(function(x){return x.sid===F.from}))F.from=mine.length===1?mine[0].sid:'';\n    const sel=function(k,L,first){return '<select data-cxs=\"'+k+'\" '+inp+'><option value=\"\">'+first+'</option>'+L.map(function(x){return '<option value=\"'+esc(x.sid)+'\"'+(F[k]===x.sid?' selected':'')+'>'+lab(x)+'</option>'}).join('')+'</select>'};\n    h+=card+'<b>ترحيل نقد</b>'+(!mine.length?'<div class=\"small\" style=\"margin-top:6px;color:#b71c1c\">'+(S.owner?'ما فيه صندوق مفتوح.':'صندوقك مقفل — الترحيل أثناء فتح الصندوق فقط.')+'</div>':sel('from',mine,'من صندوق…')+sel('to',regs.filter(function(x){return x.sid!==F.from}),'إلى صندوق…')+'<input type=\"text\" inputmode=\"decimal\" data-cxs=\"amt\" value=\"'+esc(F.amt)+'\" placeholder=\"المبلغ\" '+inp+'><button type=\"button\" class=\"btn\" data-cxsend=\"1\" style=\"width:100%;margin-top:6px\">إرسال</button>')+\n      (S.owner&&(D.list||[]).length?'<div class=\"small\" style=\"margin-top:8px\">'+D.list.map(function(t){return '<div style=\"border-top:1px solid #a5d8e0;padding:4px 0\">'+fmt(t.amt)+' · '+esc(t.from)+' '+esc(t.fromSh)+' ← '+esc(t.to)+' '+esc(t.toSh)+' · '+esc(new Date(t.at).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))+' · '+(t.st==='done'?'✓ انقبل':t.st==='cancel'?'أُلغي':'معلّق')+'</div>'}).join('')+'</div>':'')+'</div>'}\n  if(el.__h!==h&&!(el.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))){el.innerHTML=h;el.__h=h}}\nasync function cxLoad(){try{const r=await fetch('/api/cashx',{credentials:'same-origin',cache:'no-store'}),j=await r.json();if(j&&j.ok){S.cx=j;cxDraw()}}catch(e){}}\nasync function cxDo(body,b){b.disabled=true;const j=await xApi('/api/cashx',body);b.disabled=false;if(!j.ok){toast('⚠️ '+cxErr(j.err));return false}const el=document.getElementById('cxBox');if(el){el.__h=null;if(document.activeElement&&el.contains(document.activeElement))document.activeElement.blur()}await cxLoad();return true}\ndocument.addEventListener('input',function(e){const t=e.target;if(t&&t.dataset&&t.dataset.cxs){S.cxF=S.cxF||{from:'',to:'',amt:''};S.cxF[t.dataset.cxs]=t.value}});\ndocument.addEventListener('change',function(e){const t=e.target;if(t&&t.dataset&&t.dataset.cxs&&t.tagName==='SELECT'){S.cxF=S.cxF||{from:'',to:'',amt:''};S.cxF[t.dataset.cxs]=t.value;t.blur();cxDraw()}});\ndocument.addEventListener('click',async function(e){const T=e.target;if(!T||!T.closest)return;let b;\n  if(T.closest('#cxOpen')){S.cxOn=!S.cxOn;const el=document.getElementById('cxBox');if(el)el.__h=null;cxDraw();cxLoad();return}\n  if(b=T.closest('[data-cxsend]')){const F=S.cxF||{},amt=+xNum(F.amt);if(!F.from||!F.to){toast('اختر الصندوقين');return}if(!(amt>0)){toast('اكتب المبلغ');return}\n    const id=S.xId||{};if(await cxDo({act:'send',from:F.from,to:F.to,amt:amt,emp:id.emp,pw:id.pw},b)){S.cxF=null;S.cxOn=S.owner;toast('انرسل — ينتظر قبول المستلم');cxDraw()}return}\n  if((b=T.closest('[data-cxa]'))||(b=T.closest('[data-cxc]'))){const acc=b.hasAttribute('data-cxa'),tid=b.getAttribute(acc?'data-cxa':'data-cxc'),t=((S.cx||{}).pending||[]).find(function(z){return z.id===tid});if(!t)return;\n    const inp=document.querySelector('[data-cxpw=\"'+tid+'\"]'),pw=inp?inp.value.trim():'';if(!S.owner&&!pw){toast('اكتب الرقم السري');return}\n    let emp=t.to;if(!acc){const me=cxMe();emp=me===t.to?t.to:t.from}\n    if(await cxDo({act:acc?'accept':'cancel',id:tid,emp:emp,pw:pw},b))toast(acc?'✓ انقبل الترحيل':'أُلغي الترحيل')}});\nsetInterval(function(){try{cxDraw();if(document.getElementById('rOpen')&&!document.hidden&&Date.now()-(S.cxAt||0)>15000){S.cxAt=Date.now();cxLoad()}}catch(e){}},1000);\n\nfunction xAlertOnce(){"],
    ["function cwXpHTML(){", "function cwXpHTML(){return xCwHTML()}\nfunction cwXpHTMLold(){"],
    ["cwCntHTML()+(sh||own?'<h2 style=\"margin:16px 0 6px;font-size:1.35em\">وش تبي تسوي؟</h2>'", "cwCntHTML()+xRedBox()+(sh||own?'<h2 style=\"margin:16px 0 6px;font-size:1.35em\">وش تبي تسوي؟</h2>'"],
    ["S.lastSid=sid;const base={", "S.lastSid=sid;const xpNr=(S.xpAck&&S.xpAck.sid===sid&&Date.now()-S.xpAck.at<6e5)?{xpNoRet:{by:cashier,at:S.xpAck.at,n:S.xpAck.n,ids:S.xpAck.ids}}:null;if(xpNr)S.xpAck=null;const base={...(xpNr||{}),"],
    ["...((typeof cdcInvDisc==='function'&&!isRet&&cdcInvDisc()>0)?{disc:cdcInvDisc()}:{})", "...(isRet?{}:xrBase())"],
    ["window.cdcFromInv=async function(path,sid,amount,date,cashier){var d=cdcInvDisc();", "window.cdcFromInv=async function(path,sid,amount,date,cashier){var d=cdcInvDisc();try{if(typeof xrSaved==='function'&&await xrSaved(path,sid,d))d=0}catch(x){}"],
    ["(Returns/مرتجعات) رقماً موجباً أو 0,\"vat\":رقم أو 0", "(Returns/مرتجعات) رقماً موجباً أو 0,\"returnItems\":[{\"name\":\"اسم الصنف المرتجع كما هو مطبوع\",\"nameAr\":\"اسمه بالعربي كما يعرفه الزبون مع العلامة والحجم\",\"barcode\":\"الباركود إن طُبع\" أو null,\"qty\":الكمية المرتجعة}] (فقط إذا كانت أصناف المرتجع أو التالف مطبوعة سطراً سطراً في الفاتورة أو في ورقة مرتجع مصوّرة معها؛ وإلا [] ولا تخمّن، ولا تضعها ضمن items),\"vat\":رقم أو 0"],
    ["if(x.cancelled||!(+x.amount>0))return;var d=x.date;", "if(x.cancelled||!(+x.amount>0)||x.kind==='rent'||x.kind==='fridge')return;var d=x.date;"],
    ["kind:'disc',how:'inv',src:'inv'", "kind:(S.xRk&&S.xRk.kind)||'disc',note:(S.xRk&&S.xRk.note)||'',how:'inv',src:'inv'"],
    ["(x.src==='inv'?'خصم من الفاتورة':", "(x.src==='inv'?'خصم من الفاتورة'+(x.kind==='rent'?' — إيجار':x.note?' — '+esc(x.note):''):"],
    ["{ownerOnly:true,drawer:false}:{}),...(pHs.length?{photoHash:pHs}:{}),...(pFl.length?{flags:pFl.map(x=>x.replace(/<[^>]+>/g,'')),flagAck:{by:cashier,at:Date.now()}}:{})", "{ownerOnly:true,drawer:false}:{}),...(pHs.length?{photoHash:pHs}:{}),...xrFlags(pFl,cashier)"],
    ["if(ks.length&&ks.some(k=>!st.items[k].rcOk))st.rc={on:true,ks,noRead:!!(st.r&&st.r.rcNoRead)};else if(false){", "/* owner 8+28 Dec: العدد من الفاتورة، ولا يُطلب إلا التاريخ، والفريش يمر من نفسه */ks.forEach(k=>{try{const x=st.items[k];if(x.rcOk||x.rcBackL)return;const vg=rcVeg(st,x),fr=vg||rcFresh(x);if(vg){x.fresh=true;x.noExp=false;x.exp=null;x.rcVeg=true;x.rcOk=true}else if(fr&&!x.noExp){x.fresh=true;x.exp=null;x.rcOk=true}else if(x.noExp&&!rcNeedExp(x))x.rcOk=true}catch(e){}});if(ks.length&&ks.some(k=>!st.items[k].rcOk))st.rc={on:true,ks,noRead:!!(st.r&&st.r.rcNoRead)};else if(ks.length){st.rc={on:true,ks,noRead:!!(st.r&&st.r.rcNoRead)};let ok=false;try{const A=st.r.ai||{};ok=!(slMissing(st.r)&&!st.rc.noRead&&!st.items.some(x=>x.it&&x.it.manual))&&A.sumMatch!==false&&!(badEff(A)>0)}catch(e){}if(ok){try{await rcFinish(st)}catch(e){}}}else if(false){"],
    ["· عدّ كل صنف واضغط «استلام» تحته.</p>", "· العدد من الفاتورة، حط التاريخ بس.</p>"],
    ["expCalc(x);x.expSaved=false;x.noExp=false;/* v609:", "expCalc(x);x.expSaved=false;x.noExp=false;if(st.rc&&st.rc.on)rcDateAuto(st,+t.dataset.slexpp);/* v609:"],
    ["function rcDays(d){", "/* the date is the only thing asked: once day and month are chosen the line is received */\nfunction rcDateAuto(st,k){const x=st.items[k];if(!x)return;clearTimeout(x.rcT);x.rcT=setTimeout(function(){if(S.slp!==st||!st.rc||!st.rc.on||x.rcOk||x.noExp||!x.exp||x.expD==null||!x.expM||rcDays(x.exp)<0)return;rcClick(st,{dataset:{rcok:String(k)}})},900)}\ndocument.addEventListener('click',function(e){const b=e.target&&e.target.closest&&e.target.closest('[data-slyu],[data-slyd]');if(!b||!S.slp||!S.slp.rc||!S.slp.rc.on)return;rcDateAuto(S.slp,+(b.dataset.slyu!=null?b.dataset.slyu:b.dataset.slyd))});\nfunction rcDays(d){"],
    ["const slBc=c=>String(c||'').replace(/\\D/g,'').replace(/^0+/,'');", "/* owner 28 Dec («التعليق بين الازرة»): same result, remembered — it ran hundreds of thousands of times per screen */const slBcM=new Map();const slBc=c=>{c=String(c||'');let r=slBcM.get(c);if(r===undefined){if(slBcM.size>80000)slBcM.clear();r=c.replace(/\\D/g,'').replace(/^0+/,'');slBcM.set(c,r)}return r};"],
    ["function slScore(a,p,df,N){let tot=0,hit=0;const pt=new Set(p.t);", "function slScore(a,p,df,N){let tot=0,hit=0;const pt=p.tsF===p.t&&p.ts||(p.tsF=p.t,p.ts=new Set(p.t));"],
    ["if(!tot)return 0;let sc=hit/tot;const an=", "if(!tot||hit/tot<=.2)return 0;let sc=hit/tot;const an="],
    ["function apPrevPhoto(code){try{const k=slBc(code),B=(S.pgImg&&S.pgImg.bad)||{};let best=null;(S.slqAll||[]).forEach(q=>{if(!q||q.status==='rejected'||q.status==='cancelled')return;(q.items||[]).forEach(it=>{if(it&&it.photo&&!B[it.photo]&&slBc(it.code)===k&&(!best||(q.at||0)>best.at))best={at:q.at||0,id:it.photo}})});", "function apPrevPhoto(code){try{const k=slBc(code),B=(S.pgImg&&S.pgImg.bad)||{};let X=window.__apPv;if(!X||X.q!==S.slqAll||X.n!==(S.slqAll||[]).length||X.b!==B||Date.now()-X.t>8000){X=window.__apPv={q:S.slqAll,n:(S.slqAll||[]).length,b:B,t:Date.now(),m:new Map()};(S.slqAll||[]).forEach(q=>{if(!q||q.status==='rejected'||q.status==='cancelled')return;(q.items||[]).forEach(it=>{if(it&&it.photo&&!B[it.photo]){const c=slBc(it.code),o=X.m.get(c);if(!o||(q.at||0)>o.at)X.m.set(c,{at:q.at||0,id:it.photo})}})})}const best=X.m.get(k)||null;"],
    ["(now-S.slSw[l.id].at>10*6e4||S.slSw[l.id].at<1796310300000))", "(now-S.slSw[l.id].at>12*36e5||(by[l.id]||[]).some(x=>Math.max(+x.at||0,+x.doneAt||0,+x.rejectedAt||0,+x.approvedAt||0)>S.slSw[l.id].at)||S.slSw[l.id].at<1796310300000))"],
    ["for(const l of todo){try{const st=slSwBuild(l,cat);slSwLink(st);slSwSent(st);slAuto(st);const lfA=slLeft(st),lf=lfA.length", "for(const l of todo){await slIdle();try{const st=slSwBuild(l,cat);slSwLink(st);slSwSent(st);slAuto(st);const lfA=slLeft(st),lf=lfA.length"],
    ["for(const l of todo){try{const d=await S.db.doc('slsw/'+l.id).get();if(!d.exists){", "for(const l of todo){await slIdle();try{const d=await S.db.doc('slsw/'+l.id).get();if(!d.exists){"],
    ["async function slSweepBf(){", "let slTapAt=Date.now();['pointerdown','touchmove','keydown','scroll'].forEach(n=>document.addEventListener(n,()=>{slTapAt=Date.now()},{passive:true,capture:true}));/* waits until the screen has not been touched for 5 seconds */async function slIdle(){while(Date.now()-slTapAt<5000)await new Promise(r=>setTimeout(r,700))}\nasync function slSweepBf(){"],
    ["try{const k=slBc(q.code);((S.stcar&&S.stcar.pairs)||[]).forEach(pr=>{if(slBc(pr.pc)===k)e-=", "try{const k=slBc(q.code),PR=(S.stcar&&S.stcar.pairs)||[];let X=window.__stPr;if(!X||X.p!==PR||X.n!==PR.length||Date.now()-X.t>5000){X=window.__stPr={p:PR,n:PR.length,t:Date.now(),m:new Map()};PR.forEach(pr=>{const c=slBc(pr.pc),L=X.m.get(c);if(L)L.push(pr);else X.m.set(c,[pr])})}(X.m.get(k)||[]).forEach(pr=>{e-="],
    ["(S.slqAll||[]).forEach(q=>{if(!q||!q.invId)return;const l=(S.ledger||[]).find(x=>x.id===q.invId);if(!l||l.kind!=='sup'||l.ret)return;", "const LM=new Map();(S.ledger||[]).forEach(l=>{if(l&&!LM.has(l.id))LM.set(l.id,l)});(S.slqAll||[]).forEach(q=>{if(!q||!q.invId)return;const l=LM.get(q.invId);if(!l||l.kind!=='sup'||l.ret)return;"],
    ["dt=t=>t?esc(new Date(t).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh',day:'numeric',month:'numeric'})):'—';\n  const ed=S.skEd||{};", "dF=window.__skDF||(window.__skDF=new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh',day:'numeric',month:'numeric'})),dt=t=>t?esc(dF.format(new Date(t))):'—',RL=(window.shRL&&window.shRL())||{},repN=k=>{const c=slBc(k),r=RL[c],s=SM[c];if(r&&!(s&&s.t>(r[1]||0)+864e5))return [r[0],r[1]?(d=>d.getUTCDate()+'/'+(d.getUTCMonth()+1))(new Date(r[1]+108e5)):''];return s?[supName(s.sup),dS(s.date)]:null};\n  const ed=S.skEd||{};"],
    ["{q:()=>$('rType').value==='سداد آجل من زبون'?'مين الزبون؟':'الاسم (اختياري)',els:['f:rName'],ok:()=>$('rType').value!=='سداد آجل من زبون'||!!$('rName').value.trim(),msg:'اكتب اسم الزبون'}", "/* owner 29 Dec: «شحن رصيد» needs one of the prepaid names — they are shown as buttons, not left as an optional name that is refused at the end */{q:()=>$('rType').value==='سداد آجل من زبون'?'مين الزبون؟':$('rType').value==='شحن رصيد'?'مين الزبون اللي دفع مقدّم؟':'الاسم (اختياري)',skip:()=>$('rType').value==='شحن جوال',get els(){return $('rType').value==='شحن رصيد'?[]:['f:rName']},get choices(){return $('rType').value==='شحن رصيد'?()=>(window.__ppNames||[]).map(n=>({l:n,sel:$('rName').value.trim()===n,on:()=>{$('rName').value=n}})):undefined},ok:()=>$('rType').value==='شحن رصيد'?(window.__ppNames||[]).includes($('rName').value.trim()):$('rType').value!=='سداد آجل من زبون'||!!$('rName').value.trim(),msg:()=>$('rType').value==='شحن رصيد'?'اختر الاسم. إذا هو نقد عادي ارجع واختر مصدر ثاني':'اكتب اسم الزبون'}"],
    /* owner 31 Dec: selling a phone top-up was recorded as «شحن رصيد», which asks for a prepaid customer and added the money to his balance — it now has its own source with no name */
    ["'من صاحب المحل':'🏠 '}[o.value]||'➕ ')+o.value,sel:$('rType')", "'من صاحب المحل':'🏠 ','شحن جوال':'📱 ','شحن رصيد':'💳 '}[o.value]||'➕ ')+(o.value==='شحن رصيد'?'زبون دفع مقدّم (حساب عندنا)':o.value),sel:$('rType')"],
    ["what:(r.name&&/^من /.test(String(r.type||''))&&String(r.name).replace(/\\s+/g,' ').trim().startsWith(String(r.type).replace(/^من\\s+/,''))?'من '+String(r.name).trim():[r.type,r.name]", "what:(r.name&&/^من /.test(String(r.type||''))&&String(r.name).replace(/\\s+/g,' ').trim().startsWith(String(r.type).replace(/^من\\s+/,''))?'من '+String(r.name).trim():[r.type==='شحن رصيد'?'دفعة مقدّمة':r.type,r.name]"],
    ["{q:'راجع واحفظ',els:['f:rType','f:rNote',()=>$('rSave')", "{q:'راجع واحفظ',els:['f:rType','f:rName','f:rNote',()=>$('rSave')"],
    ["/^[تالف0-9 ]+$/.test(String(p.name||'').trim())&&/ت/.test(p.name)&&/ف/.test(p.name)){T('⛔ هذا صنف تالف — ما ينربط بفاتورة');return false}", "/^[تالف0-9 ]+$/.test(String(p.name||'').trim())&&/ت/.test(p.name)&&/ف/.test(p.name)){T('⛔ هذا صنف تالف — ما ينربط بفاتورة');return false}if(!silent&&part!=='w'&&!S.owner&&slAlien(x,p)){x.askSent=p.name;slAlienAsk(x,p);toast('هذا الباركود لصنف ثاني: «'+p.name+'». تأكد من الباركود. انرسل للمالك، وإذا وافق ينربط من نفسه');return false}"],
    ["function slSetBc(x,code,part,silent){", "/* owner 29 Dec: another item's barcode = the names share less than half their words AND the cost is far from it, whichever pack size is right */\nfunction slAlien(x,p){try{const K=s=>[...new Set(normAr(String(s||'')).toLowerCase().replace(/[\\d.,*×x()\\-\\/+]+/g,' ').split(/\\s+/).map(w=>w.replace(/^ال/,'')).filter(w=>w.length>2&&!['جرام','غرام','حبه','حبة','كيلو','لتر','علبه','علبة','كرتون','بنكهه','بنكهة','نكهه','نكهة'].includes(w)))],a=K(x.it&&x.it.nameAr),b=K(p.name),c0=+p.cost||0,c=+x.newCost||+x.inc||0;if(!a.length||!b.length||!(c0>0)||!(c>0))return false;\n  if(a.filter(w=>b.some(v=>v===w||(w.length>3&&v.length>3&&(v.startsWith(w)||w.startsWith(v))))).length/Math.min(a.length,b.length)>=0.5)return false;\n  return [1,+x.ppu,+(x.it||{}).upc,+(x.it||{}).ppu].filter(n=>n>=1).every(n=>[c/n,c*n].every(v=>v/c0>=1.8||v/c0<=0.55))}catch(e){return false}}\nfunction slAlienAsk(x,p){try{const st=S.slp,key=slLinkK(st.r,x,'p');if(!key)return;fetch('/api/bcl/ask',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({key,code:p.code,pn:p.name,pp:p.price,pc:p.cost,ln:x.it.nameAr||x.it.name,lc:x.newCost||x.inc||0,s:st.r.who||(st.r.ai&&st.r.ai.name)||'',inv:st.id,by:curCashier()||S.myName||''})}).catch(()=>{})}catch(e){}}\nfunction slSetBc(x,code,part,silent){"],
    ["&&!x.p&&(x.addSent||(x.unk&&reqFor(x.unk))))b+=", "&&!x.p&&(x.addSent||x.askSent||(x.unk&&reqFor(x.unk))))b+="],
    ["const row=(x,act)=>{const open=act&&ed.k===x.k;", "/* owner 29 Dec: the counter never sees the system number */if(!S.owner&&!S.viewOwner){const A=N.concat(W,O,R).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar')),q=normAr(String(S.skQ||'').trim().toLowerCase()),F=q?A.filter(x=>normAr(x.name+' '+x.k).toLowerCase().includes(q)):A;return '<h2 style=\"margin:0 0 6px;font-size:1.35em\">المخزون</h2><p class=\"small muted\" style=\"margin:0 0 8px\">عدّ الرف واكتب العدد اللي تشوفه.</p><input id=\"skQ\" type=\"search\" placeholder=\"ابحث بالاسم أو الباركود\" value=\"'+esc(S.skQ||'')+'\" style=\"width:100%;margin-bottom:8px\"><ul class=\"list\">'+F.slice(0,S.skCap||60).map(x=>{const op=ed.k===x.k;return '<li class=\"skr\" style=\"display:block\">'+skImgHTML(x.k)+'<b>'+esc(x.name)+'</b><span class=\"small\" style=\"display:block;direction:ltr;text-align:right;font-weight:700\">▥ '+esc(x.k)+'</span>'+(op?(ed.why&&window.jdWhyHTML?window.jdWhyHTML(ed.why):skPanel(x,ed)):'<button class=\"btn sm\" type=\"button\" data-skedit=\"'+esc(x.k)+'\" style=\"width:100%;margin-top:8px\">عدّ الرف</button>')+'</li>'}).join('')+'</ul>'+(F.length>(S.skCap||60)?'<button class=\"btn ghost\" type=\"button\" data-skmore style=\"width:100%\">المزيد ('+(F.length-(S.skCap||60))+')</button>':'')+(A.length?'':'<p class=\"small muted\">ما فيه أصناف مجرودة بعد.</p>')+cwBack}\n  const row=(x,act)=>{const open=act&&ed.k===x.k;"],
    ["+'<div class=\"small\" style=\"font-weight:700\">كم حبة باقي في الرف؟</div>", "+(ed.again?'<b style=\"display:block;margin-bottom:6px;color:#b71c1c\">'+(window.JD_AGAIN||'')+'</b>':'')+(ed.whq&&window.jdWhHTML?window.jdWhHTML(ed.whq):'')+'<div class=\"small\" style=\"font-weight:700\">'+(S.owner?'كم حبة باقي في الرف؟':'كم المجموع في كل الرفوف والمستودع؟')+'</div>"],
    ["data-skn value=\"'+(ed.n??Math.max(0,x.e))+'\"", "data-skn value=\"'+(S.owner?(ed.n??Math.max(0,x.e)):(ed.n??''))+'\""],
    ["S.skEd={k,n:Math.max(0,ex?ex.e:0),ok:null,bc:''}", "S.skEd={k,n:S.owner?Math.max(0,ex?ex.e:0):null,ok:null,bc:''}"],
    ["async function skSave(k,n){", "/* owner 29 Dec: a count by the staff goes through the server only (counted twice when it differs, then a reason) */\nasync function skStaff(k,n){const id=S.xId||{},r=await fetch('/api/short/count',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({v:2,wv:1,wh:S.skEd&&S.skEd.wh||0,code:k,qty:Math.max(0,Math.round(n)),sk:1,cid:Date.now().toString(36),emp:id.emp,pw:id.pw})}),j=await r.json();if(!S.skEd)return false;\n  if(j.err==='wh'){S.skEd.whq=j;S.skEd.n=n;return false}if(j.err==='again'){S.skEd.again=1;S.skEd.n=null;return false}if(!j.ok){toast(['who','new','pin'].includes(j.err)?'اختر اسمك من «مو أنت؟ غيّر» وحط رقمك السري':'ما انحفظ، جرّب مرة ثانية');return false}\n  if(j.rec)S.stk=Object.assign({},S.stk||{},{[k]:j.rec});if(j.why){S.skEd.why=j.why;return false}S.skEd=null;return true}\nwindow.addEventListener('jdwhy',e=>{if(S.skEd&&S.skEd.why===e.detail){S.skEd=null;toast('✓ انحفظ');cwRender()}});\ndocument.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-skmore]')){S.skCap=(S.skCap||60)+60;cwRender()}});\nlet skQt=0;document.addEventListener('input',e=>{if(e.target.id!=='skQ')return;S.skQ=e.target.value;S.skCap=60;clearTimeout(skQt);skQt=setTimeout(()=>{cwRender();const i=$('skQ');if(i){i.focus();try{i.setSelectionRange(i.value.length,i.value.length)}catch(x){}}},350)});\nasync function skSave(k,n){"],
    ["ok.disabled=true;try{await skSave(ok.dataset.skok,n);", "ok.disabled=true;if(!S.owner){try{const z=await skStaff(ok.dataset.skok,n);if(z)toast('✓ انحفظ');cwRender()}catch(x){ok.disabled=false;toast('ما انحفظ، تأكد من النت')}return}try{await skSave(ok.dataset.skok,n);"],
    ["out.disabled=true;try{await skSave(k,0);", "out.disabled=true;if(!S.owner){try{const z=await skStaff(k,0);if(z)toast('✓ انحفظ');cwRender()}catch(x){out.disabled=false;toast('ما انحفظ، تأكد من النت')}return}try{await skSave(k,0);"],
    ["(exS&&x.shelf==null?wzBtn('النظام يتوقع '", "(exS&&S.owner&&x.shelf==null?wzBtn('النظام يتوقع '"],
    ["+(ex&&x.shelf==null?'<div class=\"small\" style=\"margin-top:2px\">النظام يتوقع في الرف", "+(ex&&S.owner&&x.shelf==null?'<div class=\"small\" style=\"margin-top:2px\">النظام يتوقع في الرف"],
    ["const sp=SM[slBc(x.k)];return '<li style=\"display:block;'+(x.e<=0?", "const sp=repN(x.k);return '<li class=\"skr\" style=\"display:block;'+(x.e<=0?"],
    ["🚚 المندوب: '+esc(supName(sp.sup))+(dS(sp.date)?' — '+dS(sp.date):'')+'</span>'", "🚚 المندوب: '+esc(sp[0])+(sp[1]?' — '+sp[1]:'')+'</span>'"],
    ["function asTm(ms){try{return new Date(ms).toLocaleTimeString('ar-SA-u-nu-latn',{timeZone:'Asia/Riyadh',hour:'numeric',minute:'2-digit'})}", "function asTm(ms){try{return (window.__asTF||(window.__asTF=new Intl.DateTimeFormat('ar-SA-u-nu-latn',{timeZone:'Asia/Riyadh',hour:'numeric',minute:'2-digit'}))).format(new Date(ms))}"],
    ["const xDays=iso=>Math.round((new Date(iso+'T00:00:00')-new Date(todayISO()+'T00:00:00'))/864e5);", "let xDyT=0,xDyV=0;const xDays=iso=>{const n=Date.now();if(n-xDyT>2000||n<xDyT){xDyT=n;xDyV=+new Date(todayISO()+'T00:00:00')}return Math.round((new Date(iso+'T00:00:00')-xDyV)/864e5)};"],
    ["function qkHist(code,carton){const k=slBc(code);let best=null;(S.slqAll||[]).forEach(q=>{", "function qkIdx(){const A=S.slqAll||[];let X=window.__qkX;if(!X||X.a!==A||X.n!==A.length||Date.now()-X.t>5000){X=window.__qkX={a:A,n:A.length,t:Date.now(),m:new Map()};A.forEach(q=>{if(!q)return;const sn=new Set();(q.items||[]).forEach(i=>{if(!i)return;const c=slBc(i.code);if(sn.has(c))return;sn.add(c);const L=X.m.get(c);if(L)L.push(q);else X.m.set(c,[q])})})}return X.m}\nfunction qkHist(code,carton){const k=slBc(code);let best=null;(qkIdx().get(k)||[]).forEach(q=>{"],
    ["function slByCode(code,cat){const k=slBc(code);if(!k)return[];const raw=String(code||'').trim(),hit=cat.filter(p=>slBc(p.code)===k);", "const slCdW=new WeakMap();function slCdIdx(cat){let X=slCdW.get(cat);if(!X||X.n!==cat.length||Date.now()-X.t>5000){X={n:cat.length,t:Date.now(),m:new Map()};for(const p of cat){const c=slBc(p.code),L=X.m.get(c);if(L)L.push(p);else X.m.set(c,[p])}slCdW.set(cat,X)}return X.m}\nfunction slByCode(code,cat){const k=slBc(code);if(!k)return[];const raw=String(code||'').trim(),hit=slCdIdx(cat).get(k)||[];"],
  ];
  for (const [x, y] of XE) { if (html.split(x).length !== 2) APPMISS.push("xe:" + x.slice(0, 60)); else html = html.replace(x, () => y); } }
  return html;
}
function appServe(html) {
  const tag = '<meta name="google" content="notranslate">' + MEM_TAB + '<script src="/shim.js?v=' + Math.floor(Date.now() / 600e3) + '"></script>' + CAP_SAMPLE + CAP_LOGOUT + CAP_VIEWAS + CAP_PIN + '<script src="/posl.js?v=' + Math.floor(Date.now() / 600e3) + '" defer></script>' + '<script>if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(function(){})</script>' + '<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#0e5a3c"><link rel="apple-touch-icon" href="/i192.png">';
  html = /<html[^>]*>/i.test(html) ? html.replace(/<html([^>]*)>/i, (m, at) => '<html' + (/\blang=/i.test(at) ? at : at + ' lang="ar"') + (/translate=/i.test(at) ? '' : ' translate="no"') + '>') : html;
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + tag) : tag + html;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

// ---------- Smart Life sales pull: runs on this server by cron, no Claude involved ----------
// Writes the same documents the old ledger's pull tasks wrote: slday/inv-<day> (invoice list for the closing) and slsales/<YYYY-MM> (daily, hourly and per-user sales).
// The two Smart Life API tokens live in the private meta table (sl_shop, sl_del), never in the code.
const SL_API = "https://smarterp.top/api/v3";
const SL_NAMES = {
  s: { "10": "مالك", "13": "أحمد", "11": "المدير", "12": "عاصف", "9": "فوزي", "8": "كاشير 3", "1": "المحاسب العام", "14": "المحاسب العام" },
  d: { "3": "أحمد", "2": "عاصف", "1": "المدير" }
};
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
const num = x => { const n = parseFloat(x); return isFinite(n) ? n : 0; };
const rday = off => new Date(Date.now() + 3 * 3600e3 + off * 864e5).toISOString().slice(0, 10); // Riyadh calendar day
const slName = (acct, x) => SL_NAMES[acct][String(x.created_by)] || ("مستخدم " + x.created_by);

async function slFetchAll(token, acct, minDay) {
  const seen = new Map(); let off = 0, pages = 0;
  while (pages < 8) {
    const url = SL_API + "/sales/sales_list?sort_by=id&sort_type=desc&limit=300&offset=" + off + (acct === "s" ? "&warehouse_id=1" : "");
    const r = await fetch(url, { headers: { Authorization: token, "User-Agent": "curl/8.5.0" } });
    if (!r.ok) throw new Error(acct + " http " + r.status);
    const j = await r.json();
    if (!j || j.success !== true || !Array.isArray(j.data)) throw new Error(acct + " bad response");
    const L = j.data; if (!L.length) break;
    let oldest = "9999";
    for (const x of L) {
      const d = String(x.date || ""); if (d < oldest) oldest = d;
      if (acct === "s" && String(x.warehouse_id) !== "1") continue;
      if (!seen.has(x.id)) seen.set(x.id, x);
    }
    off += L.length; pages++;
    if (oldest.slice(0, 10) < minDay) break;
  }
  return [...seen.values()];
}
function invList(rows, day, acct) {
  return rows.filter(x => String(x.date).slice(0, 10) === day)
    .map(x => [String(x.date).slice(11, 19), Number(x.id), String(x.reference_no), r2(num(x.grand_total)), r2(num(x.paid)), slName(acct, x)])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
}
function slAgg(rows, day, acct) {
  const A = () => ({ t: [0, 0, 0, 0], h: Array(24).fill(0), n: Array(24).fill(0) });
  const tot = A(), users = {}; let f = 0, fn = 0;
  for (const x of rows) {
    if (String(x.date).slice(0, 10) !== day) continue;
    const g = num(x.grand_total), paid = num(x.paid), hr = parseInt(String(x.date).slice(11, 13), 10) || 0, nm = slName(acct, x);
    const u = users[nm] || (users[nm] = A());
    for (const a of [tot, u]) {
      a.h[hr] += g;
      if (g > 0) { a.t[0] += g; a.t[2] += g - paid; a.t[3] += 1; a.n[hr] += 1; } else if (g < 0) a.t[1] += g;
    }
    if (acct === "d" && g > 0) { const sh = num(x.total_shipping); f += sh; if (sh > 0) fn++; }
  }
  const fin = a => ({ t: a.t.map(r2), h: a.h.map(r2), n: a.n });
  return { tot: fin(tot), u: Object.keys(users).map(nm => ({ a: acct, name: nm, ...fin(users[nm]) })), f: r2(f), fn };
}
function slDay(S, D, day) {
  const s = slAgg(S, day, "s"), d = slAgg(D, day, "d");
  const u = s.u.concat(d.u).sort((a, b) => (a.a < b.a ? -1 : a.a > b.a ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { s: s.tot.t, d: d.tot.t, hs: s.tot.h, hd: d.tot.h, hns: s.tot.n, hnd: d.tot.n, u, f: d.f, fn: d.fn };
}
// Driver delivery levels from the sale notes (owner's rules of 8 and 20 Nov): note = courier digit (1,2,3) alone or repeated (manual level 1/11/111), or courier digit + 4-digit code that carries level and fee.
function dec4(c4, day) {
  const c = parseInt(c4, 10);
  if (c >= 9973) return null;
  const P = ((((c - 1234) * 3190) % 9973) + 9973) % 9973;
  if (P >= 6000) return null;
  const T = P % 25, t = Math.floor(P / 25);
  const E = Math.round(Date.parse(day + "T00:00:00Z") / 864e5);
  if (t % 3 !== ((E % 3) + 3) % 3 && t % 3 !== (((E - 1) % 3) + 3) % 3) return null;
  const lv = T === 0 ? 1 : T <= 2 ? 2 : 3;
  const lh = T < 3 ? [[2, 0], [3, 1], [4, 2]][T] : [4.5 + (T - 3) / 2, 4.5 + (T - 3) / 2];
  return [lv, lh[0], lh[1]];
}
function slLv(D, days) {
  const out = {};
  for (const d of days) out[d] = { "1": [0, 0, 0], "2": [0, 0, 0], "3": [0, 0, 0], t: 0, u: 0, md: { "1": 0, "2": 0, "3": 0 }, kd: { "1": 0, "2": 0, "3": 0 }, bl: [] };
  const rows = D.filter(x => days.includes(String(x.date).slice(0, 10)) && num(x.grand_total) > 0)
    .sort((a, b) => (String(a.date) < String(b.date) ? -1 : String(a.date) > String(b.date) ? 1 : Number(a.id) - Number(b.id)));
  const seen = new Set();
  for (const x of rows) {
    const day = String(x.date).slice(0, 10), o = out[day], ref = String(x.reference_no);
    const n = String(x.notes == null ? "" : x.notes).replace(/&Tab;/g, "").replace(/\s+/g, "").replace(/[٠-٩]/g, ch => String(ch.charCodeAt(0) - 1632));
    o.t++;
    let m = /^([123])\1{0,2}$/.exec(n);
    if (m) { o[m[1]][n.length - 1]++; o.md[m[1]]++; continue; }
    m = /^([123])(\d{4})$/.exec(n);
    if (!m) { o.u++; continue; }
    const c = m[1], code = m[2], r = dec4(code, day);
    if (!r) { o.u++; o.bl.push([ref, c, "bad"]); seen.add(code); continue; }
    if (seen.has(code)) { o.u++; o.bl.push([ref, c, "dup"]); continue; }
    seen.add(code);
    o[c][r[0] - 1]++; o.kd[c]++;
    const ship = num(x.total_shipping), want = (num(x.grand_total) - ship) >= 20 ? r[2] : r[1];
    if (ship < want - 0.01) o.bl.push([ref, c, "fee", r2(ship), want]);
  }
  return out;
}

/* owner 24 Nov: pull Smart Life at once when a closing is opened/saved (slreq / slPending), not only on the 5-minute cron */
async function slNow(env) {
  return; /* owner 1 Dec: stopped */
  try {
    const r = await env.DB.prepare("SELECT v FROM meta WHERE k='slpull'").first();
    const at = r ? (JSON.parse(r.v).at || 0) : 0;
    if (Date.now() - at < 25000) return;
    await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('slpull',?)").bind(JSON.stringify({ at: Date.now(), busy: 1 })).run();
    await slPull(env);
  } catch (e) {}
}
async function slPull(env) {
  const t0 = Date.now(), log = { at: t0 };
  try {
    const m = {};
    for (const x of ((await env.DB.prepare("SELECT k,v FROM meta WHERE k IN ('sl_shop','sl_del')").all()).results || [])) m[x.k] = x.v;
    if (!m.sl_shop || !m.sl_del) throw new Error("tokens missing");
    const today = rday(0), yday = rday(-1);
    const [S, D] = await Promise.all([slFetchAll(m.sl_shop, "s", yday), slFetchAll(m.sl_del, "d", yday)]);
    const lastOf = L => L.reduce((a, x) => (String(x.date) > a ? String(x.date) : a), "");
    const last = { s: lastOf(S), d: lastOf(D) };
    log.n = [S.length, D.length];
    for (const day of [yday, today]) {
      await writeDoc(env, "slday", "inv-" + day, { s: invList(S, day, "s"), d: invList(D, day, "d"), at: Date.now(), last });
      const mon = day.slice(0, 7);
      const cur = await env.DB.prepare("SELECT data FROM docs WHERE col='slsales' AND id=?").bind(mon).first();
      const doc = cur ? JSON.parse(cur.data) : { days: {} };
      doc.days = doc.days || {};
      doc.days[day] = slDay(S, D, day);
      doc.at = Date.now(); doc.by = "server"; doc.last = last;
      await writeDoc(env, "slsales", mon, doc);
    }
    const lvd = slLv(D, [yday, today]);
    for (const mon of [...new Set([yday.slice(0, 7), today.slice(0, 7)])]) {
      const cur = await env.DB.prepare("SELECT data FROM docs WHERE col='slday' AND id=?").bind("lv-" + mon).first();
      const doc = cur ? JSON.parse(cur.data) : { days: {} };
      doc.days = doc.days || {};
      for (const d of Object.keys(lvd)) if (d.slice(0, 7) === mon) doc.days[d] = lvd[d];
      doc.at = Date.now(); doc.by = "server";
      await writeDoc(env, "slday", "lv-" + mon, doc);
    }
    log.ok = true;
  } catch (e) { log.ok = false; log.err = String(e && e.message || e).slice(0, 300); }
  log.ms = Date.now() - t0;
  try { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('slpull',?)").bind(JSON.stringify(log)).run(); } catch (e) { }
  return log;
}

// ---------- POS (نقاط البيع) — owner 24 Nov: standalone point of sale on this server; branch comes from the worker's login ----------
const POS_BR = { shop: { name: "فرع المبيعات", vat: true, pi: 2 }, del: { name: "فرع التوصيل", vat: false, pi: 2 } }; /* owner 24 Nov: the delivery branch sells at the shop price (one price) */
const posDay = (t) => new Date((t || Date.now()) + 3 * 3600e3).toISOString().slice(0, 10);
const posTime = (t) => new Date((t || Date.now()) + 3 * 3600e3).toISOString().slice(11, 19);
const posR2 = x => Math.round(x * 100) / 100;
let POSCAT = null;
/* owner 26 Dec («إذا قرأ الباركود يطلع السعر القديم»): an item in «العروض» is SOLD at its offer price in the POS (posnm.of = code → offer price); leaving the offers brings the normal price back */
async function posOfSet(env, list) {
  if (!list || !list.length) return 0;
  const nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = { m: {} }; try { if (nr) no = JSON.parse(nr.data); } catch (e) { }
  no.of = no.of || {}; let ch = 0;
  for (const [code0, pr] of list) { const code = String(code0 || ""); if (!code) continue; const p = +pr; if (pr == null || !(p > 0 && p <= 5000)) { if (no.of[code] !== undefined) { delete no.of[code]; ch++; } } else if (+no.of[code] !== p) { no.of[code] = p; ch++; } }
  if (ch) { no.at = Date.now(); await writeDoc(env, "posnm", "main", no); POSCAT = null; }
  return ch;
}
function posSellP(c, w, B) { const cp = +w[B.pi] || +w[6] || 0, of = c.of ? +c.of[String(w[0])] : 0; return of > 0 && of < cp ? of : cp; }
/* a rename counts only when a person typed it (invoice screen, owner edit, direct edit) */
function nqHand(it) { return !!(it && (it.nmEd || it.ownerEd || it.ownerEdit || /^(✏️|تعديل مباشر)/.test(String(it.invName || "")))); }
async function posCat(env) {
  const m = await env.DB.prepare("SELECT data FROM docs WHERE col='slcat' AND id='meta'").first();
  const nmr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first();
  let nmo = {}, nma = 0, npr = {}, nnw = {}, npb = {}, nco = {}, ncb = {}, nof = {}; try { if (nmr) { const o = JSON.parse(nmr.data); nof = o.of || {}; nmo = o.m || {}; nma = o.at || 0; npr = o.p || {}; nnw = o.n || {}; npb = o.pb || {}; nco = o.c || {}; ncb = o.cb || {}; } } catch (e) { }
  /* owner 24 Nov: a price change sent to Smart Life patches the slcat rows at once (daftar-jobs) — the newest row time is part of the key so the POS sees it straight away */
  const mx = await env.DB.prepare("SELECT MAX(at) a FROM docs WHERE col='slcat'").first();
  let carP = [], carAt = 0; try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(); if (cr) { const o = JSON.parse(cr.data); carP = o.pairs || []; carAt = o.at || 0; } } catch (e) { }
  let AL = {}, alAt = 0; try { const ar = await env.DB.prepare("SELECT data FROM docs WHERE col='bcal' AND id='main'").first(); if (ar) { const o = JSON.parse(ar.data); AL = o.m || {}; alAt = o.at || 0; } } catch (e) { }
  const mat = (m ? (JSON.parse(m.data).at || 0) : 0) + ":a" + alAt + ":" + nma + ":" + ((mx && mx.a) || 0) + ":p2:c" + carAt;
  if (POSCAT && POSCAT.at === mat) return POSCAT;
  const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='slcat'").all()).results || [];
  const by = new Map();
  for (const x of r) { if (!/^c\d+$/.test(x.id)) continue; try { for (const w of (JSON.parse(x.data).rows || [])) by.set(String(w[0]), w); } catch (e) { } }
  /* owner 24 Nov: names corrected in the stocktake apply everywhere (they survive the Smart Life re-sync) */
  for (const k of Object.keys(nmo)) { const w = by.get(String(k)); if (w && nmo[k]) { const w2 = w.slice(); w2[1] = nmo[k]; by.set(String(k), w2); } }
  /* owner 25 Nov: items added and prices changed from the cashier screen live in posnm (p = price, n = new items) so they survive the Smart Life re-sync */
  for (const k of Object.keys(nnw)) { if (!by.has(String(k))) by.set(String(k), nnw[k]); }
  for (const k of Object.keys(npr)) { const w = by.get(String(k)); if (w && +npr[k] > 0 && (npb[k] === undefined || +w[2] === +npb[k])) { const w2 = w.slice(); w2[2] = +npr[k]; w2[6] = +npr[k]; by.set(String(k), w2); } }
  /* owner 9 Dec («متأكد أنها الربح 50%؟»): a purchase cost approved from an invoice is kept in posnm as well (c = cost, cb = the catalogue cost it replaced). Since Smart Life was left (23 Nov) an approved cost was written nowhere: the catalogue went on showing the old cost, the same line came back to the cashier as «changed» on the next invoice, and the profit shown was wrong */
  for (const k of Object.keys(nco)) { const w = by.get(String(k)); if (w && +nco[k] >= 0 && (ncb[k] === undefined || Math.abs((+w[3] || 0) - (+ncb[k] || 0)) < 0.005)) { const w2 = w.slice(); w2[3] = +nco[k]; if (w2.length > 7) w2[7] = +nco[k]; by.set(String(k), w2); } }
  /* owner 29 Dec: a barcode registered as a second barcode of an item has no price of its own: it follows the item's name, price and cost, unless somebody priced it */
  for (const k in AL) { const a = AL[k]; if (!a.nw || !by.has(String(a.c)) || npr[a.c]) continue; for (const [c, w] of by) if (nqNorm(c) === a.k) { const w2 = w.slice(); w2[0] = String(a.c); by.set(String(a.c), w2); break; } }
  /* owner 9 Dec: «الجملة نفس اسم الحبة بس زايد ×5» — a wholesale barcode linked to a piece item has no name of its own: it is always the piece item's name + «×N», whatever anybody typed */
  for (const p of carP) { try { const wp = by.get(String(p.pc)), wc = by.get(String(p.cc)); if (!wp || !wc || !(+p.n > 1) || String(p.pc) === String(p.cc)) continue; const nm = (String(wp[1] || "").replace(/\s+/g, " ").trim() + " ×" + carSn(p)).slice(0, 90); if (nm !== wc[1]) { const w2 = wc.slice(); w2[1] = nm; by.set(String(p.cc), w2); } } catch (e) { } }
  POSCAT = { at: mat, by, of: nof }; return POSCAT;
}
/* owner 24 Nov: credit customers = the Smart Life sales-branch list (balance there) + POS «آجل» invoices (not in Smart Life) */
/* owner 20 Dec: prepaid customers («يشحن رصيد») live inside the Daftar only (meta ppcust = names). Credit = the «شحن رصيد» receipts added to the drawer minus his POS «آجل» invoices; the server alone computes it */
async function ppNames(env) { try { const r = await env.DB.prepare("SELECT v FROM meta WHERE k='ppcust'").first(); const a = r ? JSON.parse(r.v) : []; return Array.isArray(a) ? a.map(x => String(x || "").replace(/\s+/g, " ").trim()).filter(Boolean) : []; } catch (e) { return []; } }
async function ppCredit(env) {
  const names = await ppNames(env), ch = {}, us = {}; if (!names.length) return { names, cr: {}, ch, us };
  try { const r = (await env.DB.prepare("SELECT json_extract(data,'$.name') n, SUM(json_extract(data,'$.amount')) s FROM docs WHERE col>='months/' AND col<'months0' AND col LIKE 'months/%/receipts' AND json_extract(data,'$.type')='شحن رصيد' AND COALESCE(json_extract(data,'$.deleted'),0) IN (0,'',null) GROUP BY n").all()).results || []; for (const x of r) { const k = String(x.n || "").replace(/\s+/g, " ").trim(); ch[k] = posR2((ch[k] || 0) + (+x.s || 0)); } } catch (e) { }
  try { const r = (await env.DB.prepare("SELECT json_extract(data,'$.cust') c, SUM(json_extract(data,'$.aj')) s FROM docs WHERE col >= 'posinv/' AND col < 'posinv0' AND json_extract(data,'$.aj') IS NOT NULL GROUP BY c").all()).results || []; for (const x of r) us[String(x.c || "").trim()] = posR2(+x.s || 0); } catch (e) { }
  const cr = {}; for (const n of names) cr[n] = posR2((ch[n] || 0) - (us[n] || 0));
  return { names, cr, ch, us };
}
async function posCustList(env) {
  let L = []; try { const r = await env.DB.prepare("SELECT data FROM docs WHERE col='slcust' AND id='main'").first(); L = r ? (JSON.parse(r.data).shop || []) : []; } catch (e) { }
  const add = {}; try { const r = (await env.DB.prepare("SELECT json_extract(data,'$.cust') c, SUM(json_extract(data,'$.aj')) s FROM docs WHERE col >= 'posinv/' AND col < 'posinv0' AND json_extract(data,'$.aj') IS NOT NULL GROUP BY c").all()).results || []; for (const x of r) add[x.c] = +x.s || 0; } catch (e) { }
  const out = L.filter(x => x && x[0] && !/نقدي/.test(x[0])).map(x => [String(x[0]).trim(), posR2((+x[1] || 0) + (add[String(x[0]).trim()] || 0))]);
  try { const pc = await ppCredit(env), have = new Set(out.map(x => x[0])); for (const n of pc.names) if (!have.has(n)) out.push([n, posR2(-(pc.cr[n] || 0))]); } catch (e) { }
  return out;
}
async function posBrMap(env) { const r = await env.DB.prepare("SELECT v FROM meta WHERE k='posbranch'").first(); try { return r ? JSON.parse(r.v) : {}; } catch (e) { return {}; } }
async function posBrOf(env, me) { const m = await posBrMap(env); return POS_BR[m[me.email]] ? m[me.email] : "shop"; }
const POS_SHOP = [26.3092878, 44.8183906];
function posLocParse(s) {
  s = String(s || ""); try { s = decodeURIComponent(s); } catch (e) { }
  const pats = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /[?&](?:q|query|ll|daddr|destination)=(?:loc:)?(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/];
  for (const p of pats) { const m = s.match(p); if (m) { const la = +m[1], ln = +m[2]; if (la > 15 && la < 33 && ln > 34 && ln < 56) return [la, ln]; } }
  return null;
}
function posLocCalc(la, ln) {
  const R = 6371, r = x => x * Math.PI / 180, dl = r(la - POS_SHOP[0]), dn = r(ln - POS_SHOP[1]), a = Math.sin(dl / 2) ** 2 + Math.cos(r(POS_SHOP[0])) * Math.cos(r(la)) * Math.sin(dn / 2) ** 2, d = 2 * R * Math.asin(Math.sqrt(a));
  const T = [[0.75, 2, 0], [1.5, 3, 1], [2.25, 4, 2]]; let f0 = Math.min(15, Math.round(d * 4) / 2), f1 = f0; for (const t of T) if (d <= t[0]) { f0 = t[1]; f1 = t[2]; break; }
  return { d: Math.round(d * 100) / 100, lv: d <= 0.75 ? 1 : d <= 2.25 ? 2 : 3, fee0: f0, fee1: f1 };
}
/* owner 14 Dec («البرنامج يتعرف على أي رابط» — «دبر لي طريقة غير هذه»): a Google Maps «place» link carries no coordinates, and Google answers our servers with a «sorry» page, so the place page is never asked for.
   What the link itself says is read instead: the first redirect of the short link gives the place name and address, and that text may hold
   (1) a plus code — worked out here by arithmetic, exact to a few metres;
   (2) the Saudi short national address (4 letters + 4 digits, e.g. LZSD7962) — turned into the building's exact point by the National Address service of Saudi Post (key in meta.na_key, put in by the owner from «الإعدادات»), kept in meta nac_<code> so one address is asked for once.
   The link's own place id is NOT used: measured on 1000 places, the point it encodes was within 50 m for 34% only. */
const OLC_A = "23456789CFGHJMPQRVWX";
function olcPrefix(la, ln, n) { la = Math.min(89.999999, Math.max(-90, la)) + 90; ln = ((ln + 180) % 360 + 360) % 360; let res = 400, out = ""; while (out.length < n) { res /= 20; const a = Math.min(19, Math.floor(la / res)), b = Math.min(19, Math.floor(ln / res)); la -= a * res; ln -= b * res; out += OLC_A[a] + OLC_A[b]; } return out.slice(0, n); }
function olcDecode(code, refLa, refLn) {
  code = String(code || "").toUpperCase().replace(/\s+/g, ""); const m = /^([23456789CFGHJMPQRVWX]{2,8})\+([23456789CFGHJMPQRVWX]{2,3})$/.exec(code); if (!m || m[1].length % 2) return null;
  const pad = 8 - m[1].length, d = (pad ? olcPrefix(refLa, refLn, pad) : "") + m[1] + m[2];
  let la = -90, ln = -180, res = 400; for (let i = 0; i < 10; i += 2) { res /= 20; la += OLC_A.indexOf(d[i]) * res; ln += OLC_A.indexOf(d[i + 1]) * res; }
  let rla = res, rln = res; for (let i = 10; i < d.length; i++) { rla /= 5; rln /= 4; const v = OLC_A.indexOf(d[i]); la += Math.floor(v / 4) * rla; ln += (v % 4) * rln; }
  la += rla / 2; ln += rln / 2;
  if (pad) { const R = Math.pow(20, 2 - pad / 2), h = R / 2; if (refLa + h < la && la - R >= -90) la -= R; else if (refLa - h > la && la + R <= 90) la += R; if (refLn + h < ln) ln -= R; else if (refLn - h > ln) ln += R; }
  return [la, ln];
}
/* the readable texts inside a maps link: the /place/<text>/ part and the q-like parameters («+» is a space there, %2B a real plus) */
function posPlaceTexts(u) {
  const out = []; let s = String(u || "");
  for (let i = 0; i < 2; i++) { let U; try { U = new URL(s); } catch (e) { break; }
    const sg = /\/maps\/(?:place|search)\/([^/?#]+)/.exec(U.pathname); if (sg) { try { out.push(decodeURIComponent(sg[1].replace(/\+/g, " "))); } catch (e) { } }
    for (const k of ["q", "query", "daddr", "destination", "address"]) { const v = U.searchParams.get(k); if (v) out.push(v); }
    const c = U.searchParams.get("continue"); if (c && /^https?:\/\//.test(c)) { s = c; continue; } break; }
  return out;
}
/* a plus code in a text. A short one (8R5W+2G) is taken only beside the town's name; typed (free) text also needs a letter in the code, so plain sums are not read as places */
function posPlusIn(t, free) {
  t = String(t || ""); const m = /(?:^|[^A-Za-z0-9+])((?:[23456789CFGHJMPQRVWXcfghjmpqrvwx]{2}){2,4})\+([23456789CFGHJMPQRVWXcfghjmpqrvwx]{2,3})(?![A-Za-z0-9+])/.exec(t); if (!m) return "";
  const c = (m[1] + "+" + m[2]).toUpperCase(); if (free && !/[CFGHJMPQRVWX]/.test(c)) return ""; if (m[1].length < 8 && !/زلفي|zulfi|zilfi/i.test(t)) return ""; return c;
}
function posSaIn(t) { const m = /(?:^|[^A-Za-z0-9])([A-Za-z]{4}[0-9]{4})(?![A-Za-z0-9])/.exec(String(t || "").replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c))); return m ? m[1].toUpperCase() : ""; }
const posInKsa = (la, ln) => isFinite(la) && isFinite(ln) && la > 15 && la < 33 && ln > 34 && ln < 56;
function posNaPick(body) {
  let j; try { j = JSON.parse(body); } catch (e) { const a = /<Latitude>\s*(-?\d+(?:\.\d+)?)\s*<\/Latitude>/i.exec(body), b = /<Longitude>\s*(-?\d+(?:\.\d+)?)\s*<\/Longitude>/i.exec(body); return a && b && posInKsa(+a[1], +b[1]) ? [+a[1], +b[1]] : null; }
  let out = null; const walk = o => { if (out || !o || typeof o !== "object") return; if (Array.isArray(o)) { o.forEach(walk); return; } let la = null, ln = null; for (const k in o) { const v = o[k]; if (v == null || typeof v === "object" || v === "") continue; if (/^lat(itude)?$/i.test(k)) la = +v; else if (/^(lng|lon|long|longitude)$/i.test(k)) ln = +v; } if (la != null && ln != null && posInKsa(la, ln)) { out = [la, ln]; return; } for (const k in o) walk(o[k]); }; walk(j); return out;
}
/* the building number, additional number and postcode in an answer of the National Address service */
function posNaAddr(body) {
  const pick = o => { const bn = String(o.bn == null ? "" : o.bn).trim(), an = String(o.an == null ? "" : o.an).trim(), zip = String(o.zip == null ? "" : o.zip).trim(); return /^\d{1,5}$/.test(bn) && /^\d{5}$/.test(zip) && /^\d{0,5}$/.test(an) ? { bn, an, zip } : null; };
  let j; try { j = JSON.parse(body); } catch (e) { const g = t => { const m = new RegExp("<" + t + ">\\s*([^<]*?)\\s*</" + t + ">", "i").exec(body); return m ? m[1] : ""; }; return pick({ bn: g("BuildingNumber"), an: g("AdditionalNumber"), zip: g("PostCode") }); }
  let out = null; const walk = o => { if (out || !o || typeof o !== "object") return; if (Array.isArray(o)) { o.forEach(walk); return; } const c = {}; for (const k in o) { const v = o[k]; if (v == null || typeof v === "object") continue; if (/^buildingnumber$/i.test(k)) c.bn = v; else if (/^additionalnumber$/i.test(k)) c.an = v; else if (/^(postcode|zipcode)$/i.test(k)) c.zip = v; } if (c.bn != null && c.zip != null) { out = pick(c); if (out) return; } for (const k in o) walk(o[k]); }; walk(j); return out;
}
/* short national address → the building's point, asked from the National Address service: first the direct question (GeoCodeByShortAddress); if that gives nothing, the same in two steps (the address of the code, then the point of that address).
   Answers { ll } or { err: nokey | badkey | limit | none | net | http<status> }; tr = what each step answered */
async function posNaGeo(env, sa, fresh) {
  sa = String(sa || "").toUpperCase(); if (!/^[A-Z]{4}\d{4}$/.test(sa)) return { err: "bad" };
  if (!fresh) { try { const c = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind("nac_" + sa).first(); if (c && c.v) { const o = JSON.parse(c.v); if (posInKsa(+o.la, +o.ln)) return { ll: [+o.la, +o.ln], cached: 1 }; } } catch (e) { } }
  const kr = await env.DB.prepare("SELECT v FROM meta WHERE k='na_key'").first(), key = kr && String(kr.v || "").trim(); if (!key) return { err: "nokey" };
  /* the key goes both ways in one request — in the address (as the service's own pages show for the short-address questions) and in the header (as they show for the others). Checked 14 Dec from this server without a key: the two short-address questions answer 500, the national-address one answers 401 «missing subscription key» */
  const tr = [];
  const call = async (path, qs) => { const u = "https://apina.address.gov.sa/NationalAddress" + path + "?format=json&language=A&encode=utf8&" + qs + "&api_key=" + encodeURIComponent(key); let st = -1, body = "";
    try { const r = await fetch(u, { headers: { api_key: key, Accept: "application/json" } }); st = r.status; body = (await r.text()).slice(0, 6000); } catch (e) { st = -1; }
    tr.push(path.split("/").pop().slice(0, 12) + ":" + st); return { st, body, ok: st >= 200 && st < 300 }; };
  const stop = x => x.st === 401 ? { err: "badkey", tr } : (x.st === 403 || x.st === 429) ? { err: "limit", tr } : null;
  let last = await call("/GeoCodeByShortAddress/GeoCodeByShortlAddress", "shortaddress=" + sa); if (stop(last)) return stop(last);
  let ll = last.ok ? posNaPick(last.body) : null;
  if (!ll) { const b = await call("/NationalAddressByShortAddress/NationalAddressByShortAddress", "page=1&shortaddress=" + sa); if (stop(b)) return stop(b); last = b;
    const ad = b.ok ? posNaAddr(b.body) : null;
    if (ad) { const c = await call("/GeoCodeByNationalAddress/GeoCodeByNationalAddress", "buildingnumber=" + ad.bn + "&additionalnumber=" + ad.an + "&zipcode=" + ad.zip + "&cityname=&districtname=&streetname="); if (stop(c)) return stop(c); last = c; if (c.ok) ll = posNaPick(c.body); } }
  if (!ll) return { err: last.ok ? "none" : last.st === -1 ? "net" : "http" + last.st, tr, raw: String(last.body || "").slice(0, 200) };
  try { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("nac_" + sa, JSON.stringify({ la: ll[0], ln: ll[1], at: Date.now() })).run(); } catch (e) { }
  return { ll, tr };
}
/* everything a shared text can give, in order: coordinates written in it → the link's redirects → a plus code → the short national address */
async function posLocResolve(env, tx) {
  const R = { ll: null, how: "", hop: "", plus: "", sa: "", na: "" }; tx = String(tx || "");
  R.ll = posLocParse(tx); if (R.ll) { R.how = "txt"; return R; }
  const texts = [], um = /https?:\/\/[^\s]+/.exec(tx);
  if (um) { let u = um[0];
    for (let i = 0; i < 5; i++) {
      for (const t of posPlaceTexts(u)) texts.push(t);
      let host = ""; try { host = new URL(u).hostname.toLowerCase(); } catch (e) { break; } if (/(^|\.)google\.[a-z.]+$/.test(host)) break;
      let r; try { r = await fetch(u, { redirect: "manual" }); } catch (e) { break; }
      const loc = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && loc) { try { u = new URL(loc, u).href; } catch (e) { break; } R.hop = u; const p = posLocParse(u); if (p) { R.ll = p; R.how = "hop"; return R; } continue; }
      if (r.ok) { try { const p = posLocParse((await r.text()).slice(0, 300000)); if (p) { R.ll = p; R.how = "page"; return R; } } catch (e) { } }
      break;
    } }
  const free = tx.replace(/https?:\/\/\S+/g, " "); let plus = posPlusIn(free, true), sa = posSaIn(free);
  for (const t of texts) { if (!plus) plus = posPlusIn(t, false); if (!sa) sa = posSaIn(t); }
  if (plus) { const p = olcDecode(plus, POS_SHOP[0], POS_SHOP[1]); if (p && posInKsa(p[0], p[1])) { R.plus = plus; R.ll = p; R.how = "plus"; return R; } }
  if (sa) { R.sa = sa; const g = await posNaGeo(env, sa); if (g.ll) { R.ll = g.ll; R.how = g.cached ? "nac" : "na"; return R; } R.na = g.err || ""; }
  /* last, exactly what was done before this reader: follow the link to its end and look for coordinates in the final address or page */
  if (um) { try { const rr = await fetch(um[0], { redirect: "follow" }); const p = posLocParse(rr.url) || posLocParse((await rr.text()).slice(0, 300000)); if (p) { R.ll = p; R.how = "old"; } } catch (e) { } }
  return R;
}
function posPhone(s) {
  let d = String(s || "").replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2); if (d.startsWith("966")) d = d.slice(3); if (d.startsWith("0")) d = d.slice(1);
  return d.length >= 7 && d.length <= 12 ? d : "";
}
async function posDcSave(env, nm, ph, lrow, lid, by) {
  const p = posPhone(ph); if (!p || !/^5\d{8}$/.test(p)) return null; const id = "c" + p.slice(-9), now = Date.now();
  const ex = await env.DB.prepare("SELECT data FROM docs WHERE col='pocust' AND id=?").bind(id).first(); const d = ex ? JSON.parse(ex.data) : { hist: [], at: now };
  if (!Array.isArray(d.hist)) d.hist = []; delete d.del; delete d.movedTo;
  if (nm) d.name = String(nm).slice(0, 80); if (!d.name) d.name = p; d.phone = p;
  if (lrow) {
    if (d.lat != null && (d.lat !== lrow.lat || d.lng !== lrow.lng)) d.hist.push({ at: d.updAt || d.at, lat: d.lat, lng: d.lng, by: d.by || "" });
    d.lat = lrow.lat; d.lng = lrow.lng; d.d = lrow.d; d.lv = lrow.lv; d.fee0 = lrow.fee0; d.fee1 = lrow.fee1; d.updAt = now; d.by = String(by || "").slice(0, 60); delete d.pend;
    if (lid) { lrow.inv = { cust: id, day: posDay(now) }; try { await writeDoc(env, "poloc", lid, lrow); } catch (e) { } }
  } else if (d.lat == null) { d.pend = true; d.updAt = now; }
  await writeDoc(env, "pocust", id, d); try { await posCurSet(env, id, d.name); } catch (e) { } return { id, name: d.name, phone: p };
}
/* owner 27 Nov: after sharing a location or a transfer, the worker picks the customer himself (no guessing) */
/* owner 29 Nov: a shared transfer goes to delivery only; the red «أرسل للمبيعات» button moves it to the sales POS */
function xfShopBtn(id, p, d) { if (d && d.inv) return ""; if (d && d.br === "shop") return '<div style="margin-top:12px;color:#b3261e;font-weight:700">مُرسل للمبيعات</div>'; return '<form method="post" action="' + p + '" onsubmit="return confirm(\'هل أنت متأكد؟ التحويل يظهر في المبيعات والتوصيل معاً.\')" style="margin:14px 0 4px"><input type="hidden" name="xid" value="' + id + '"><input type="hidden" name="toshop" value="1"><button style="width:100%;padding:13px;border:0;border-radius:12px;background:#b3261e;color:#fff;font-size:17px;font-weight:700;font-family:inherit">أرسل للمبيعات</button></form>'; }
async function posPickHtml(env, kn, kv, btn) {
  const rows = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='pocust' ORDER BY at DESC LIMIT 3000").all()).results || [], L = [];
  for (const x of rows) { const d = JSON.parse(x.data); if (d.del) continue; L.push([x.id, d.name || "", d.phone || "", d.lat != null ? 1 : 0]); }
  const st = "width:100%;box-sizing:border-box;padding:12px;font-size:16px;border:1px solid #cfd8d5;border-radius:10px;margin-bottom:8px;font-family:inherit;color:#111";
  const bs = "width:100%;padding:12px;border:0;border-radius:12px;background:#0e5a3c;color:#fff;font-size:17px;font-family:inherit";
  const js = 'var L=' + JSON.stringify(L).replace(/</g, "\\u003c") + ',K="' + kn + '";'
    + 'function n(s){return String(s||"").replace(/[٠-٩]/g,function(c){return "٠١٢٣٤٥٦٧٨٩".indexOf(c)}).toLowerCase()}'
    + 'function e(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;")}'
    + 'function d(){var q=n(document.getElementById("pq").value).trim(),p=q.replace(/\\D/g,"").replace(/^(00)?966/,"").replace(/^0+/,"");var h="";'
    + 'if(q){var r=L.filter(function(x){return n(x[1]).indexOf(q)>=0||(p.length>=3&&x[2].indexOf(p)>=0)}).slice(0,6);'
    + 'h=r.length?r.map(function(x){return \'<div style="border:1px solid #cfd8d5;border-radius:10px;padding:10px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px"><div><div style="font-size:16px;font-weight:700">\'+e(x[1])+\'</div><div style="font-size:14px;color:#444">0\'+e(x[2])+(K=="lid"?" · "+(x[3]?"عنده موقع":"بلا موقع"):"")+\'</div></div><button type="button" data-c="\'+x[0]+\'" data-l="\'+x[3]+\'" data-n="\'+e(x[1])+\'" style="padding:10px 14px;border:1px solid #0e5a3c;border-radius:10px;background:#fff;color:#0e5a3c;font-size:15px;font-family:inherit;flex:0 0 auto">هذا هو</button></div>\'}).join(""):\'<div style="color:#555;margin-bottom:6px">ما فيه عميل بهالاسم أو الرقم — سجّله جديد تحت</div>\'}'
    + 'document.getElementById("pl").innerHTML=h}'
    + 'document.getElementById("pq").oninput=d;'
    + 'document.getElementById("pl").onclick=function(v){var b=v.target.closest("[data-c]");if(!b)return;if(K=="lid"&&b.dataset.l=="1"&&!confirm("«"+b.dataset.n+"» عنده موقع محفوظ. تحديثه بهذا الموقع؟"))return;document.getElementById("pk").value=b.dataset.c;document.getElementById("pf").submit()}';
  return '<div style="text-align:right;margin-top:14px;color:#111"><div style="font-size:18px;font-weight:700;margin-bottom:6px">مين العميل؟</div><input id="pq" autocomplete="off" placeholder="ابحث بالاسم أو الرقم" style="' + st + '"><div id="pl"></div><form id="pf" method="post" action="/app/share"><input type="hidden" name="' + kn + '" value="' + kv + '"><input type="hidden" name="pick" id="pk"></form>'
    + '<div style="font-size:16px;font-weight:700;margin:12px 0 6px">أو عميل جديد</div><form method="post" action="/app/share"><input type="hidden" name="' + kn + '" value="' + kv + '"><input name="cname" placeholder="اسم العميل (كما في الواتساب)" style="' + st + '"><input name="cphone" inputmode="tel" placeholder="رقم الجوال" style="' + st + '"><button style="' + bs + '">' + btn + '</button></form>'
    + '<div style="font-size:14px;color:#555;margin-top:10px;text-align:center">' + (kn === "lid" ? "أو اتركه، والموقع ينتظر في شاشة التوصيل" : "أو اتركه، والتحويل ينتظر في شاشة نقاط البيع") + '</div></div><script>' + js + '</script>';
}

/* owner 28 Dec: warehouse work is done under the employee's own name; each one chooses his own secret number the first time */
const EXPEMPS = ["أحمد", "عاصف", "فوزي", "محمد اليمني"];
/* the latest invoice entry of a code decides: marked «فريش» there or not */
/* owner 28 Dec («ابنه»): «النواقص» لكل مندوب — الباقي = آخر جرد + الوارد بالفواتير المستلمة بعده − المبيع بعده؛ والطلب يغطي شهر من سحب آخر 30 يوم */
const nqNorm = c => String(c == null ? "" : c).replace(/\D/g, "").replace(/^0+/, "");
let SHORTC = null;
/* owner 28 Dec: اللي نطلبه من القصيم (البدر، ربوع القمة، واللي بدون فاتورة مندوب) يتقسّم كماليات / مواد غذائية / حلويات بالاسم؛ والمالك يصحّح أي صنف */
/* owner 29 Dec («أبي 2 كرتون 11 حبة»): sizes written in the item name: «24*12» = a pack of 24, a carton of 288 */
const nqPackName = n => { if (/\([^)]*\+|سانتي|متر|مم(\s|$)|شاي|شاى|شمر|رول قصدير|\d\s*[*×x]\s*\d+\s*[*×x]\s*\d+\s*(?![\d\s]*(جم|غ|ج|مل|كجم|لتر|g|ml))/i.test(n)) return []; if (/\(/.test(n)) n = n.replace(/\([^)]*\)/g, " "); const s = String(n).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\d+(\.\d+)?\s*(كيلو|كجم|كغم|كغ|جرام|غرام|جم|غم|ج|غ|مليلتر|ملي|مل|لتر|ل|gm|kg|g|ml|l)(?![\u0621-\u064Aa-z])/gi, "W"), a = [...s.matchAll(/[*×x]\s*(\d+)|(\d+)\s*(?:حب[ةه]|قطع[ةه]|ق|كيس)?\s*[*×x](?=\s*W)/gi)].map(m => +(m[1] || m[2])); if (!a.length || a.length > 2 || a.some(x => x < 3 || x > 400)) return []; return a.length === 2 ? [a[0], a[0] * a[1]] : a; };
/* [carton, pack] in pieces, 0 when unknown. «staff» = sizes the staff entered from invoices, newest first (the carton the rep sells); «till» = wholesale barcodes sold at the till (mostly the display pack). The item name comes last. With one till or name size only: up to 60 pieces is a pack, more is a carton */
const nqPack = (staff, till, name) => {
  const ok = x => x > 1 && x <= 3000 && x === Math.round(x), S = staff.filter(x => ok(x[0])), T = till.filter(ok), nm = nqPackName(name), first = S[0] || null;
  let L = S.map(x => x[0]).concat(T), src = S.length ? ["staff", first[1], first[2]] : T.length ? ["till"] : ["name"]; if (!L.length) L = nm; else if (nm.length > 1 && nm.every(x => L.every(y => x % y === 0 || y % x === 0))) L = L.concat(nm);
  if (!L.length) return null; let big = Math.max(...L); if (L.some(x => big % x)) { L = [L[0]]; big = L[0]; }
  const sm = L.filter(x => x < big).sort((a, b) => b - a)[0] || 0; if (sm) return { p: [big, sm], src };
  return { p: S.some(x => x[0] === big) || big > 60 ? [big, 0] : [0, big], src };
};
const nqSupCat = s => /فتافيت/.test(s) ? "حلويات" : /المعتق/.test(s) ? "مواد غذائية" : /^بدر العالمية|^البدر|ربوع القمة/.test(s) ? "كماليات" : "";
const NQ_SHORT = /كيك|كروسو|كرواس|خبز|صامولي|صمولي|توست|تورتيلا|فطير[ةه]|دونات|مفن|(^|\s)لبن(\s|$)|زبادي/, NQ_LONG = /بي?تي (كوي?كر|كروكر)|خليط|قوالب|قالب|لبان|لوتس|جيلي|أوريون|اوريون/;
const nqQas = (cfg, s) => !s || (cfg.q && s in cfg.q ? !!cfg.q[s] : /المعتق|فتافيت|^بدر العالمية|ربوع القمة/.test(s));
const nqCat0 = n => /(^|\s)(صحن|صحون|اكواب|أكواب|اطباق|أطباق|قفازات|كفوف|فلاش|غاز|فحم|مكعبات الاشتعال|داوني|فرش[ةه]|مشط|مضل[ةه]|لوجيك|حفائض|حفائظ|حفاظات|حفاضات|دهان|عود شواء|اصطمب[ةه]|فنش|ملطف|براندو|جال|قبع|شبك|مقص|قدر|جونسون|مغاط|حلاو[ةه] نتف)(\s|$)|علب .*بلاستيك/.test(n) ? "كماليات" : /سلط[ةه] سناك|(^|\s)ميرا\s|شوكو(\s|$)/.test(n) ? "حلويات" : /[اأآ]يس *كريم|^حليب|بطاطس/.test(n) ? "مواد غذائية" : /معمول|كيك|كعك|بسكو|ويفر|شوكولا|شوكلا|شكولا|شكلاط|شيكولا|كروسو|حلاو|حلوى|جيلي|مارشم|توفي|شكلات|شوكلت|سن[يي]?كرس|مالتيز|باونتي|تويكس|توكس|(^|\s)مارس(\s|$)|كند[رر]|كيندر|كت كات|سكيتلز/.test(n) && !/صحون|قوالب|قالب|صابون|شامبو/.test(n) ? "حلويات" : /صابون|شامبو|بلسم|مناديل|منديل|حفاض|بامبرز|بيبي جوي|ببي جوي|كلوركس|فيري|اريال|أريال|تايد|برسيل|كلين|مطهر|ديتول|داك|معجون اسنان|معجون أسنان|فرشا|كريم (?!كراميل)|لوشن|فازلين|جليسوليد|مزيل|عطر|بخور|فحم|ولاع|كبريت|بطاري|شفر|حلاق|موس |اكياس|أكياس|كيس نفايات|سفر[ةه] |قصدير|تغليف|صحون|كاسات|كاس ورق|ملاعق|اسفنج|إسفنج|ليف[ةه]|مكنس|مساح|مبيد|معطر|غسيل|منظف|فوط|قطن|اعواد|أعواد|لصق|شريط|قلم|دفتر|لعب|بالون|كور[ةه] |شاحن|سماع|كيبل|سلك/.test(n) ? "كماليات"
  : /شوكول|شكول|شوكلا|حلو(ى|ي|يات)|حلاو[ةه] |علك|لبان|مصاص|توفي|كراميل|جلي|مارشميلو|بسكو|بسكت|ويفر|كيك|كوكيز|جالكسي|جلكسي|كي?ت ?كات|سنيكرز|مارس |تويكس|كندر|نوتيلا|ديري ميلك|كادبوري|مالتيزر|باونتي|سكيتلز|مينتوس|هالز|ترولي|جيلي/.test(n) ? "حلويات" : "مواد غذائية";
/* owner 30 Dec: dairy is food whatever else its name says («جبنة كاسات نادك 500جم كريم» was put under كماليات by «كاسات» and «كريم») */
const nqCat = n => { const c = nqCat0(n); return c === "كماليات" && /(^|\s)(جبن|جبن[ةه]|قشط[ةه]|لبن|لبن[ةه]|زبادي|حليب|زبد[ةه])(\s|$)/.test(n) ? "مواد غذائية" : c; };
let SOLDC = null;
/* a wholesale barcode is sometimes rung as one piece (Break Time carton barcode at 0.75): priced under one and a half pieces, it is one piece */
async function carFix(env) {
  const map = new Map();
  try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(), price = new Map(); for (const [c, w] of (await posCat(env)).by) price.set(nqNorm(c), +w[2] || 0);
    for (const p of (cr ? JSON.parse(cr.data).pairs || [] : [])) { const cc = nqNorm(p.cc), pc = nqNorm(p.pc), pp = price.get(pc) || 0; if (cc && pc && cc !== pc && pp > 0) map.set(cc, [pc, 1.5 * pp]); } } catch (e) { }
  return (code, price) => { const k = nqNorm(String(code || "").replace(/-u\d+$/, "")), m = map.get(k); return m && +price > 0 && +price < m[1] ? m[0] : k; };
}
async function soldSince(env, from) {
  if (SOLDC && SOLDC.from === from && Date.now() - SOLDC.t < 30000) return SOLDC.v;
  const idx = {}, first = "2026-11-24", day = posDay(Math.max(from, Date.UTC(2026, 9, 1))); let at = 0, n = 0;
  const fix = await carFix(env), put = (code, t, q, price) => { const k = fix(code, price); if (!k || !q) return; (idx[k] || (idx[k] = [])).push([t, q]); n++; };
  /* POS invoices from 24 Nov; a return carries its own sign. One parse per invoice (json_each over every line took 6 s, this takes 0.3 s) */
  for (const r of (await env.DB.prepare("SELECT json_extract(data,'$.at','$.kind','$.lines') x FROM docs WHERE col>=? AND col<'posinv0'").bind("posinv/" + (day > first ? day : first)).all()).results || []) { let v; try { v = JSON.parse(r.x); } catch (e) { continue; } const t = +v[0] || 0; if (!(t > from) || !Array.isArray(v[2])) continue; for (const l of v[2]) { const q = Math.abs(+l[3] || 0); put(l[0], t, v[1] === "ret" ? -q : q, l[2]); } at = Math.max(at, t); }
  /* before that, the Smart Life day files */
  if (day < first) for (const r of (await env.DB.prepare("SELECT id, data FROM docs WHERE col='slday' AND ((id>=? AND id<?) OR (id>=? AND id<?))").bind("shop-" + day, "shop-" + first, "del-" + day, "del-" + first).all()).results || []) { let v; try { v = JSON.parse(r.data); } catch (e) { continue; } for (const z of (v.sales || [])) { const t = Date.parse(String(z.date || "").replace(" ", "T") + "+03:00") || 0; if (!(t > from)) continue; const neg = (+z.total || 0) < 0; for (const i of (z.items || [])) { const q = Math.abs(+i[2] || 0); put(i[1], t, neg ? -q : q, i[3]); } at = Math.max(at, t); } }
  const out = { idx, at, n }; SOLDC = { from, t: Date.now(), v: out }; return out;
}
/* Smart Life day files before the POS (22 Oct - 23 Nov). They never change, so they are read once */
let SLOLD = null;
async function slOld(env) {
  if (SLOLD) return SLOLD; const out = [];
  for (const r of (await env.DB.prepare("SELECT data FROM docs WHERE col='slday' AND ((id>='shop-2026-10-01' AND id<'shop-2026-11-24') OR (id>='del-2026-10-01' AND id<'del-2026-11-24'))").all()).results || []) { let v; try { v = JSON.parse(r.data); } catch (e) { continue; } for (const z of (v.sales || [])) { const t = Date.parse(String(z.date || "").replace(" ", "T") + "+03:00") || 0, neg = (+z.total || 0) < 0; for (const i of (z.items || [])) { const k = nqNorm(String(i[1] || "").replace(/-u\d+$/, "")), q = Math.abs(+i[2] || 0); if (k && q && t) out.push([k, t, neg ? -q : q, +i[3] || 0]); } } }
  return (SLOLD = out);
}
/* owner 28 Dec: the Qassim order is monthly. Daily rate = two thirds the last 30 days + one third the 30 before; an item with nothing left is measured up to its last sale, so being out of stock does not lower it */
function nqRate(rows, left, now, start) {
  const D = 864e5; let first = Infinity, last = 0; for (const [t] of rows) { if (t < first) first = t; if (t > last) last = t; }
  if (!last) return { d: 0, out: false };
  const out = left != null && left <= 0 && now - last > 3 * D, end = out ? last : now, a = end - 30 * D, b = Math.max(end - 60 * D, start);
  let s1 = 0, s2 = 0; for (const [t, q] of rows) { if (t > a && t <= end) s1 += q; else if (t > b && t <= a) s2 += q; }
  const prev = (a - b) / D;
  if (first > a) return { d: Math.max(0, s1) / Math.max(7, (end - first) / D + 1), out };
  /* a one-off bulk sale a month ago (KitKat: 90 cartons in a week) must not set this month's order: the older month counts at most one and a half times the recent one */
  return { d: Math.max(0, prev >= 14 ? (2 * s1 / 30 + (s1 > 0 ? Math.min(s2 / prev, 1.5 * s1 / 30) : s2 / prev)) / 3 : s1 / 30), out };
}
/* owner 28 Dec («تعرف على جميع الفواتير وتربطهن»): invoice lines carry names, not barcodes. Match them to the catalogue names */
function nqKey(s) {
  s = String(s || "").replace(/[\u064B-\u065F\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[×xX*]/g, " * ").toLowerCase();
  const size = []; s = s.replace(/(\d+(?:\.\d+)?)\s*(كيلو|كجم|كغم|كغ|جرام|غرام|جم|غم|ج|غ|مليلتر|ملل|مل|لتر|ل|kg|gm|g|ml|l)(?![\u0621-\u064Aa-z])/g, (m, n, u) => { n = +n; if (/^(كيلو|كجم|كغم|كغ|kg)$/.test(u)) n *= 1000; if (/^(لتر|ل|l)$/.test(u)) n *= 1000; size.push(Math.round(n)); return " "; });
  const tok = new Set();
  for (let w of s.split(/[^\u0621-\u064Aa-z]+/)) { w = w.replace(/^(وال|بال|ال)(?=..)/, ""); if (w.length < 2 || /^(كرتون|كرتونه|حبه|حبات|ربطه|علبه|عبوه|قطعه|قطع|حجم|جديد|عرض|مجاني|شده|باكت|كيس|درزن|شد|مع|من|طعم|بطعم|نكهه|بنكهه)$/.test(w)) continue; tok.add(w.length > 2 ? w[0] + w.slice(1).replace(/[اويى]/g, "") : w); }
  return { tok: [...tok], size };
}
function nqMatcher(lines) { /* lines: [supplier, at, name] */
  const L = [], idx = new Map(), seen = new Map();
  for (const [s, at, name] of lines) { if (!s || !name) continue; const key = s + "|" + name; const o = seen.get(key); if (o != null) { if (at > L[o].at) L[o].at = at; continue; } const k = nqKey(name); if (!k.tok.length) continue; const i = L.length; seen.set(key, i); L.push({ s, at, name, tok: new Set(k.tok), size: k.size }); for (const t of k.tok) { let a = idx.get(t); if (!a) idx.set(t, a = []); a.push(i); } }
  const idf = t => Math.log(1 + L.length / (1 + (idx.get(t) || []).length));
  return (name, cover0, prec0) => {
    const q = nqKey(name); if (q.tok.length < 1) return null;
    const tot = q.tok.reduce((a, t) => a + idf(t), 0), cand = new Map();
    for (const t of q.tok) for (const i of idx.get(t) || []) cand.set(i, (cand.get(i) || 0) + 1);
    let best = null;
    for (const [i, n] of cand) {
      const l = L[i]; if (n < Math.min(2, q.tok.length)) continue;
      const sz = q.size.length && l.size.length; if (sz && !q.size.some(x => l.size.includes(x))) continue;
      const cover = q.tok.reduce((a, t) => a + (l.tok.has(t) ? idf(t) : 0), 0) / tot, prec = n / l.tok.size;
      if (cover < cover0 || prec < prec0) continue;
      const score = cover + prec * 0.5 + (sz ? 0.25 : 0);
      if (!best || score > best.score + 0.05 || (score > best.score - 0.05 && l.at > best.at)) best = { s: l.s, at: l.at, name: l.name, score };
    }
    return best;
  };
}
/* owner 28 Dec: «أولكر له مندوب، كيت كات لهم مندوب… اللي له مندوب لا تحطه مع القصيم» */
const NQ_BRAND = [["مندوب أولكر", /[أا]ولكر/], ["مندوب كيت كات", /(كيت ?كات|كت ?كات|كات ?كات)(?! ?تات)/]];
/* owner 29 Dec («لهم مناديب ليش ما ربطتهم»): a brand that a rep brings (seen on his invoices) belongs to that rep even when the last box came from Qassim. The rep is not written here: it is learned from the invoice lines (most lines of the brand, Qassim shops not counted) */
const NQ_BR2 = [/جال?كسي|جلا?كسي|سن[يي]?ك[ي]?ر[زس]|(^|\s)مارس(\s|$)|تويكس|توكس|باونتي|مالتيز|سكيتلز|ام ?(اند|&) ?ام|علك[ةه]? اكسترا|[إا]كسترا علك|galaxy|snicker|twix|bounty|skittles|m&m/i, /برينجلز|برنجلز|برنقلز|pringles/i, /فيمتو|فميتو|vimto/i, /(^|\s)kdd|كي دي دي|قيمر|الباشميل.*kdd/i, /[أا]ندومي|indomie/i, /لواكر|loacker/i, /هالي (سنجل|صغير|كبير)|مكفيت|ماكفيت|مكتيف/, /شوبا ?شوبس|تشوبا ?تشبس|منتوس|mentos|chupa/i, /قودي|goody/i, /(^|\s)رنا(\s|$)/, /(^|\s)لونا(\s|$)/, /ليبتون|لبتون|lipton/i, /كرافت|(^|\s)بوك(\s|$)|لورباك|لورپاك|lurpak/i, /كيري|kiri/i, /بريزيدنت|president/i, /كوبوليفا/, /لانج ?(لانس|نيز)|langnese/i, /كنوبرز|knoppers/i, /بي?تي (كوي?كر|كروكر)|betty/i, /فوم/, /سكر.*[أا]سر[ةه]|[أا]سر[ةه].*سكر|^سكر \d/, /البطل|أبو ولد|ابو ولد|ميموريز/, /باج[ةه](\s|$)/, /لول[وؤ]ه? ?التاج/, /حلواني اخوان|حلواني إخوان/, /غندور/, /كيلوقز|كورن ?فليكس/, /عافي[ةه]/, /ديم[ةه]/, /ليز|شيتوس|دوريتوس/];
/* the key the invoice screens save their hand-made links under (slKey/normAr in the page): the two must stay the same */
const nqLineKey = n => String(n || "").replace(/\(\s*فاتور[^)]*\)/g, "").replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/(^|\s)ال/g, "$1").replace(/(شركه|مؤسسه|موسسه|مصنع|مندوب|للتجاره|التجاريه|المحدوده)/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase().replace(/\s+/g, " ").trim().slice(0, 80);
/* one rep written under several names on his invoices is one rep (owner 28 Dec: «مندوب المراعي واحد») */
const NQ_SAME = [["المراعي", /المراعي|^almarai/i], ["ديمة", /^(بسكويت |بسكوت |بطاطس )?ديم[ةه]$|^صناعات الأغذية المتحدة|^united food industries/i], ["لونا", /^لونا|^الشركة الوطنية للصناعات الغذائية/], ["كودو", /كودو|^kudu|^complete food production/i], ["السهم", /^السهم لتوزيع|^arrow food/i], ["باجة للصناعات الغذائية", /^باجة|^baja food/i], ["بيلاديس العربية للصناعات الغذائية", /^بي?لاديس/], ["لولوه التاج", /^لول[وة]ه? التاج/], ["حليب السعودية", /^حليب السعودية|^الشركة السعودية لمنتجات الألبان والأغذية/], ["رايسون", /^رايسون|^raisoon/i], ["كوكا كولا", /كوكا كولا|^كاكولا/], ["ليز", /^ليز|pepsico saudi snack/i], ["العوجان", /العوجان|^الدوجان|^aujan/i], ["التموين العربي", /^التموين العربي|^جلكسي$/]];
const nqOwn = /طيبة|taib|tybah/i;
const nqSame = n => { n = String(n || "").replace(/ی/g, "ي").replace(/ک/g, "ك").trim(); const x = NQ_SAME.find(a => a[1].test(n)); return x ? x[0] : n; };
/* owner 29 Dec («أبي البرنامج يتعرف بنفسه… داخل سمارت لايف وتشوف مبيعات الأصناف»): what each item sold in Ramadan 2024, 2025 and 2026 against the two months before it, from the Smart Life archive (daftar-sl2/3), is kept in rmdh/main: m[barcode] = [extra pieces, normal month then, sold in Ramadan 2026], z = items known there with no steady rise. Items that rose in most of those years rose again 82 times of 100 in the test year. The names below only serve items that archive never saw */
const RMD_START = ["2027-02-08", "2028-01-28", "2029-01-16", "2030-01-05", "2030-12-26", "2031-12-16"].map(d => Date.parse(d + "T00:00:00+03:00"));
/* 0 outside the season; 1 until it starts, then what is left of the month. A monthly order must hold it 45 days ahead, a rep who comes often three weeks */
const rmdShare = (now, far) => { const s = RMD_START.find(x => now < x + 15 * 864e5); return !s || now < s - (far ? 45 : 21) * 864e5 ? 0 : now < s ? 1 : (s + 30 * 864e5 - now) / (30 * 864e5); };
const NQ_RMD = [
  [1, /^تمر |^علب تمر|^تمر المراعي/], [1, /فيمتو|فميتو|تانج|تانغ|قمر الدين/], [1, /^شورب|^جريش|شوفان.*شورب/], [1, /سمبوس|رقائق بف|لقيمات/],
  [0.5, /عصير|نكتار|سن ?توب/], [0.5, /^(قشط|بوك قشط|لونا قشط|لونا شبيه قشط|التاج قشط|ماريتا شبيه)/], [0.5, /كريم كراميل|كاسترد|مهلبي|ساجو|قطايف|^كنافة|جيلي.*(قودي|زدني|رزاز)/], [0.5, /^دقيق|^طحين /], [0.5, /^زيت (عافي|طبخ|ذرة|ذره|دوار|نباتي)/]];
const nqRmd = name => !/بسكو|ويفر|كيك|صحون|مربى|بهارات/.test(name) ? (NQ_RMD.find(x => x[1].test(String(name).trim())) || [0])[0] : 0;
/* owner 28 Dec («ليش كذا ما يفتح الزر»): the server prepares the list every few minutes, so a tap gets the stored copy at once. A change made from the list (short_d) makes older copies invalid */
async function shortSkip(env) { try { const r = await env.DB.prepare("SELECT data FROM docs WHERE col='shortskip' AND id='main'").first(), d = r ? JSON.parse(r.data) : {}, old = Date.now() - 14 * 864e5, q = {}; for (const k in d.q || {}) if (d.q[k].at > old) q[k] = d.q[k]; return { skip: Object.keys(d.m || {}), qe: q }; } catch (e) { return { skip: [], qe: {} }; } }
/* ops: [field m|q, item, value | null to remove]. Each key is written alone, so two phones never overwrite each other */
async function shortSet(env, ops) {
  const now = Date.now(), L = ops.filter(o => /^\d{1,20}$/.test(o[1])); if (!L.length) return;
  const q = [env.DB.prepare("INSERT OR IGNORE INTO docs (col,id,data,v,at) VALUES ('shortskip','main','{\"m\":{},\"q\":{}}',1,?)").bind(now), env.DB.prepare("UPDATE docs SET data=json_set(data,'$.q',json('{}')) WHERE col='shortskip' AND id='main' AND json_extract(data,'$.q') IS NULL")];
  for (const [f, k, v] of L) q.push(v == null ? env.DB.prepare("UPDATE docs SET data=json_remove(data,?), v=v+1, at=? WHERE col='shortskip' AND id='main'").bind("$." + f + '."' + k + '"', now) : env.DB.prepare("UPDATE docs SET data=json_set(data,?,json(?)), v=v+1, at=? WHERE col='shortskip' AND id='main'").bind("$." + f + '."' + k + '"', JSON.stringify(v), now));
  await env.DB.batch(q);
}
async function shortSave(env) { const t = Date.now(); SHORTC = null; const w = await shortData(env), v = Object.assign({}, w); delete v.lf; delete v.sp; await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('short_sp',?)").bind(JSON.stringify(w.sp || {})).run(); await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('short_l',?)").bind(JSON.stringify({ t, m: w.lf })).run(); await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('short_v',?)").bind(JSON.stringify({ t, v })).run(); return v; }
async function shortDrop(env) { SHORTC = null; await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('short_d',?)").bind(String(Date.now())).run(); }
async function shortStored(env) { try { const rs = (await env.DB.prepare("SELECT k, v FROM meta WHERE k IN ('short_v','short_d')").all()).results || [], g = k => (rs.find(r => r.k === k) || {}).v, o = JSON.parse(g("short_v") || "null"); return o && o.t > (+g("short_d") || 0) ? o : null; } catch (e) { return null; } }
/* owner 29 Dec («الدفتر يقارنها بالطلبية»): the lines of a paper (quote or invoice) are tied to the ordered items. A line tied to its barcode before is certain; the rest are compared by name among the ordered items only, each item once: the words (one letter of difference allowed), the weight, and whether the price fits the item's cost. A line that is not clear stays «ما انعرف» with its nearest item to confirm */
const ordEd = (a, b) => { if (a === b) return true; if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
/* loose numbers (رقم 4، الجود 21): two different numbers are two different items */
const ordNum = s => { const T0 = String(s || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)), R = [...T0.matchAll(/(?:رقم|مقاس|no\.?|#)\s*(\d+)/gi)].map(m => +m[1]); if (R.length) return R; const T = T0.replace(/\d+(?:\.\d+)?(?:\s*[*×xX\/]\s*\d+(?:\.\d+)?)+/g, " ").replace(/[*×xX]\s*\d+/g, " ").replace(/\d+(?:\.\d+)?\s*(كيلو|كجم|كغم|كغ|جرام|غرام|جم|غم|ج|غ|مليلتر|ملل|مل|لتر|ل|kg|gm|g|ml|l|حب|كيس|منديل|قطع|شفر|بوص|انز|متر|م|سم|حفاض|فوط|رول|%)/gi, " "); return (T.match(/\d+/g) || []).map(Number).filter(n => n > 0 && n < 1000); };
/* owner 29 Dec («ليش ما انعرف، لازم تأكد»), from the first real quote: small is never big; a hamza at the end is not a difference; a line that costs exactly what the item costs is that item */
const ordBig = s => { const w = String(s || ""), g = []; if (/صغير/.test(w)) g.push("s"); if (/كبير|جامبو/.test(w)) g.push("b"); if (/وسط/.test(w)) g.push("m"); return g; };
const ordClean = s => String(s || "").replace(/ء(?=\s|$)/g, "").replace(/المتق|المعتق/g, " ");
function ordNames(L, items, idf) { /* L: [{i, names:[], fit(k)}] · items: [{k, n}] → Map i → {k, s, ok} */
  const I = items.map(x => Object.assign(nqKey(ordClean(x.n)), { k: x.k, num: ordNum(x.n), big: ordBig(x.n) })), P = [];
  for (const l of L) for (const nm of l.names) { const a = nqKey(ordClean(nm)), an = ordNum(nm), ab = ordBig(nm); if (!a.tok.length) continue; const wa = a.tok.reduce((s, t) => s + idf(t), 0) || 1;
    for (const b of I) { if (!b.tok.length) continue; const wb = b.tok.reduce((s, t) => s + idf(t), 0) || 1; let sa = 0, sb = 0; for (const t of a.tok) if (b.tok.some(u => ordEd(t, u))) sa += idf(t); for (const t of b.tok) if (a.tok.some(u => ordEd(t, u))) sb += idf(t); if (!sa) continue;
      const near = (x, y) => Math.abs(x - y) <= Math.max(x, y) * 0.04, sz = a.size.length && b.size.length ? (a.size.some(x => b.size.some(y => near(x, y))) ? 1 : -1) : 0, f = l.fit(b.k), nu = an.length && b.num.length ? (an.some(x => b.num.includes(x)) ? 1 : -1) : 0;
      P.push({ i: l.i, k: b.k, s: (sa / wa + sb / wb) / 2 + (sz > 0 ? 0.15 : sz < 0 ? -0.35 : 0) + (nu > 0 ? 0.15 : nu < 0 ? -0.35 : 0) + (ab.length && b.big.length && !ab.some(x => b.big.includes(x)) ? -0.5 : 0) + (f >= 1e6 ? 0.3 : f > 0 ? 0.12 : f === 0 ? (Math.min(sa / wa, sb / wb) >= 0.8 ? -0.08 : -0.25) : 0) }); } }
  const best = new Map(); for (const p of P) { const q = best.get(p.i + "|" + p.k); if (!q || p.s > q.s) best.set(p.i + "|" + p.k, p); }
  const S = [...best.values()].sort((a, b) => b.s - a.s), out = new Map(), used = new Set(), byL = new Map(), byK = new Map(); for (const p of S) { (byL.get(p.i) || byL.set(p.i, []).get(p.i)).push(p); (byK.get(p.k) || byK.set(p.k, []).get(p.k)).push(p); }
  for (const p of S) { if (out.has(p.i) || used.has(p.k) || p.s < 0.45) continue; const r1 = byL.get(p.i).find(x => x.k !== p.k && !used.has(x.k)), r2 = byK.get(p.k).find(x => x.i !== p.i && !out.has(x.i)), gap = p.s - Math.max(r1 ? r1.s : 0, r2 ? r2.s : 0); out.set(p.i, { k: p.k, s: p.s, gap, ok: p.s >= ORD_OK && gap >= ORD_GAP }); used.add(p.k); }
  return out;
}
const ORD_OK = 0.85, ORD_GAP = 0.12;
/* owner 29 Dec («طلبنا من المعتق وما جت كاملة… نبي نكمل من محل ثاني، أبي الجهاز يقارن»): each sent list is one order (col ordp): what was asked, the shops it went to, and the paper each shop answered with (a quote or an invoice, photo or PDF). The paper is for comparing only: stock, drawer and supplier accounts follow the invoice the cashier enters as before.
   {g group, at, by, it:[{k,c,n,q pieces,pk}], sh:[{id, s shop, at, by, ask null = the whole order | {k: pieces}, p:{at,by,src pdf|photo|hand|inv, amt, L:[{n, q, u unit, pcs, k, how, sg}]}, ed:{k: pieces typed by hand}, inv:{at, L}}]} */
async function ordMut(env, id, fn) {
  for (let i = 0; i < 6; i++) {
    const r = await env.DB.prepare("SELECT data, v FROM docs WHERE col='ordp' AND id=?").bind(id).first(); if (!r) return null; const d = JSON.parse(r.data), x = await fn(d); if (x === false) return d;
    const u = await env.DB.prepare("UPDATE docs SET data=?, v=v+1, at=? WHERE col='ordp' AND id=? AND v=?").bind(JSON.stringify(d), Date.now(), id, r.v).run(); if (u.meta && u.meta.changes) return d;
  }
  return null;
}
const ordErr = async (env, w, e) => { try { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('ord_err',?)").bind(JSON.stringify({ at: Date.now(), w, e: String((e && e.stack) || e).slice(0, 500) })).run(); } catch (x) { } };
const ordTop = (its, rl) => { const n = {}; for (const x of its) { const s = (rl[x.k] || [])[0]; if (s) n[s] = (n[s] || 0) + 1; } return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ""; };
async function ordNew(env, g, at, by, its) {
  const sv = await shortStored(env) || JSON.parse((await env.DB.prepare("SELECT v FROM meta WHERE k='short_v'").first() || {}).v || "{}"), rl = (sv.v || {}).rl || {}, si = new Map(((sv.v || {}).items || []).map(x => [nqNorm(x.c), x])), cat = await posCat(env), nm = new Map(); for (const [c, w] of cat.by) { const k = nqNorm(c); if (!nm.has(k)) nm.set(k, [String(c), String(w[1] || "")]); }
  const st = JSON.parse((await env.DB.prepare("SELECT data FROM docs WHERE col='stock' AND id='main'").first() || {}).data || "{}").items || {};
  const it = its.map(x => { const s = si.get(x.k), z = nm.get(x.k); return { k: x.k, c: x.k[0] === "a" ? "" : z ? z[0] : x.k, n: x.n || (s && s.n) || (st[x.k] || {}).name || (z && z[1]) || x.k, q: x.q, pk: (s && s.pk) || null }; }).filter(x => x.q > 0);
  if (!it.length) return; const id = "o" + at.toString(36) + "-" + (await sha(g)).slice(0, 6), ex = await env.DB.prepare("SELECT 1 x FROM docs WHERE col='ordp' AND id=?").bind(id).first(); if (ex) return id;
  const isG = ["كماليات", "مواد غذائية", "حلويات", "رمضان"].includes(g); await writeDoc(env, "ordp", id, { g, at, by, it, sh: [{ id: "s1", s: isG ? ordTop(it, rl) || g : g, at, by, ask: null }] }); return id;
}
/* lists sent before this existed, or from a phone that still holds the old page */
async function ordFill(env) {
  const r = await env.DB.prepare("SELECT data FROM docs WHERE col='shortord' AND id='main'").first(); let m = {}; try { m = JSON.parse(r.data).m || {}; } catch (e) { return; } const G = new Map(), now = Date.now();
  for (const k in m) { const x = m[k]; if (now - x.at > 14 * 864e5) continue; const key = x.at + "|" + x.s; if (!G.has(key)) G.set(key, []); G.get(key).push({ k, q: +x.q || 0, by: x.by }); }
  for (const [key, L] of G) { const i = key.indexOf("|"), at = +key.slice(0, i), g = key.slice(i + 1), id = "o" + at.toString(36) + "-" + (await sha(g)).slice(0, 6); if (!(await env.DB.prepare("SELECT 1 x FROM docs WHERE col='ordp' AND id=?").bind(id).first())) await ordNew(env, g, at, L[0].by, L); }
}
async function ordList(env) {
  const L = ((await env.DB.prepare("SELECT id, data FROM docs WHERE col='ordp' ORDER BY json_extract(data,'$.at') DESC LIMIT 60").all()).results || []).map(r => Object.assign(JSON.parse(r.data), { id: r.id })), now = Date.now(), out = [];
  for (const o of L) { if (now - o.at > 14 * 864e5 || o.rm) continue; out.push(o); } return out;
}
/* everything needed to turn paper lines into ordered items and pieces */
async function ordCtx(env, o, sup) {
  const one = async (c, i) => { const x = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(c, i).first(); try { return x ? JSON.parse(x.data) : {}; } catch (e) { return {}; } };
  const P = ((await one("stockq", "car")).pairs || []).filter(p => p && p.cc && p.pc && +p.n > 0 && String(p.cc) !== String(p.pc)), AL = await alMap(env), main = c => { const k = nqNorm(c); return AL[k] ? AL[k].k : k; }, by = new Map(P.map(p => [nqNorm(p.cc), p])), sizes = new Map(), cost = new Map(), nmK = new Map(), df = new Map(); let tot = 0;
  for (const p of P) { const k = main(p.pc); if (!sizes.has(k)) sizes.set(k, []); sizes.get(k).push(carSn(p), +p.n); }
  for (const [c, w] of (await posCat(env)).by) { const k = nqNorm(c); cost.set(k, +w[3] || 0); const y = nqLineKey(w[1]); if (y.length >= 8) nmK.set(y, nmK.has(y) && nmK.get(y) !== k ? "" : k); tot++; for (const t of new Set(nqKey(w[1]).tok)) df.set(t, (df.get(t) || 0) + 1); }
  const S = ((await env.DB.prepare("SELECT id, json_extract(data,'$.name') n FROM docs WHERE col='suppliers'").all()).results || []).filter(x => nqSame(String(x.n || "").replace(/\(.*?\)/g, "").split(" / ")[0].replace(/\s*-\s*\d+\s*$/, "").trim()) === sup || x.n === sup).map(x => x.id);
  return { P, by, main, sizes, cost, nmK, S, links: (await one("bclink", "main")).links || {}, slm: (await one("slmap", "main")).map || {}, own: (await one("ordlk", "main")).m || {}, idf: t => Math.log(1 + tot / (1 + (df.get(t) || 0))), item: new Map(o.it.map(x => [x.k, x])) };
}
/* pieces of a line for item k: the unit whose cost fits what the line cost; without a price, the unit written on the paper, then the ordered carton */
function ordPcs(C, l, k) {
  const q = +l.q || 0, x = C.item.get(k), pk = (x && x.pk) || [], tot = +l.t > 0 ? +l.t : q * (+l.p || 0), sz = [...(C.sizes.get(k) || []), pk[0], pk[1], +l.ppu, ...arrNums(l.n), ...arrNums(l.n2), ...arrNums(x && x.n)].filter(v => v > 1);
  if (!(q > 0)) return { u: 0, pcs: 0 }; let u = arrUnit(q, tot, C.cost.get(k) || 0, sz); const big = pk[0] || Math.max(0, ...(C.sizes.get(k) || [])) || (+l.ppu > 1 ? +l.ppu : 0);
  if (!(u > 0) && /كرت|شد/.test(l.unit || "") && !big && tot > 0 && C.cost.get(k) > 0) { const e = tot / q / C.cost.get(k), m = [6, 8, 10, 12, 15, 16, 18, 20, 24, 30, 36, 40, 48, 50, 60, 72, 96, 100, 120, 144].sort((a, b) => Math.abs(Math.log(a / e)) - Math.abs(Math.log(b / e)))[0]; if (Math.abs(Math.log(m / e)) < 0.1) u = m; }
  if (!(u > 0)) u = /حب/.test(l.unit || "") ? 1 : /شد|علب/.test(l.unit || "") ? pk[1] || 1 : /كرت/.test(l.unit || "") ? big || 1 : big && x && q <= Math.ceil(x.q / big) * 1.5 ? big : 1;
  return { u, pcs: jdR(q * u) };
}
const ordClash = (a, b) => { const A = nqKey(a), B = nqKey(b), na = ordNum(a), nb = ordNum(b), ga = ordBig(a), gb = ordBig(b); return !!((ga.length && gb.length && !ga.some(x => gb.includes(x))) || (A.size.length && B.size.length && !A.size.some(x => B.size.some(y => Math.abs(x - y) <= Math.max(x, y) * 0.04))) || (na.length && nb.length && !na.some(x => nb.includes(x)))); };
function ordMatch(C, o, L) {
  const nk1 = v => nqLineKey(v), used = new Set(L.filter(l => l.k).map(l => l.k));
  for (const l of L) { if (l.k || l.how) continue; const a = nk1(l.n), b = nk1(l.n2); let r = ""; for (const id of C.S) { const z = C.links[id + "|" + a] || C.links[id + "|" + b]; if (z && z.code) { r = nqNorm(z.code); break; } } if (!r) r = nqNorm(C.slm[a] || C.slm[b] || C.nmK.get(a) || C.nmK.get(b)); const w = C.own[o.sup + "|" + a]; if (w) r = w; if (!r) continue;
    const pr = C.by.get(r), k = pr ? C.main(pr.pc) : r[0] === "a" ? r : C.main(r); if (C.item.has(k)) { l.k = k; l.how = "link"; used.add(k); } else { l.k = ""; l.how = "extra"; } }
  const rest = L.map((l, i) => ({ l, i })).filter(x => !x.l.k && !x.l.how), free = o.it.filter(x => !used.has(x.k));
  const R = ordNames(rest.map(({ l, i }) => ({ i, names: [l.n, l.n2].filter(Boolean), fit: k => { const x = C.item.get(k), pk = (x && x.pk) || [], q = +l.q || 0, t = +l.t > 0 ? +l.t : q * (+l.p || 0), c = C.cost.get(k) || 0, u = arrUnit(q, t, c, [...(C.sizes.get(k) || []), pk[0], pk[1], +l.ppu, ...arrNums(l.n), ...arrNums(l.n2), ...arrNums(x && x.n)].filter(v => v > 1)); return u > 0 && u * c >= 5 && Math.abs(t / (q * u * c) - 1) < 0.02 ? 1e6 : u; } })), free, C.idf);
  for (const { l, i } of rest) { const z = R.get(i); if (!z) { l.sg = ""; continue; } if (z.ok && !ordClash(l.n, C.item.get(z.k).n)) { l.k = z.k; l.how = "name"; l.sg = ""; } else l.sg = z.k; }
  for (const l of L) if (l.k) { const z = ordPcs(C, l, l.k); l.u = z.u; l.pcs = z.pcs; ordRv(C, l); } return L;
}
/* a price per piece less than half or more than double what the item costs us: the unit was probably read wrong, so it never wins a comparison by itself */
const ordRv = (C, l) => { const c = C.cost.get(l.k) || 0, t = l.t > 0 ? l.t : l.q * l.p, u = l.pcs > 0 ? t / l.pcs : 0; delete l.rv; if (c > 0 && u > 0 && (u < c * 0.5 || u > c * 2)) l.rv = 1; };
/* the shop's name as the paper writes it → the supplier we know */
async function ordShop(env, name) {
  const cl = s => nqKey(String(s || "").replace(/\(.*?\)/g, " ").replace(/(شرك[ةه]|م[ؤو]سس[ةه]|مصنع|محلات?|[أا]سواق|فرع|جمل[ةه]|تجار[يةه]+|للتجار[ةه]|مواد|غذائي[ةه]|المحدود[ةه]|trading|company|co|est|foods?|ltd|for)(?=\s|$)/gi, " ").replace(/(^|\s)(ال|لل|و)(?=\s|$)/g, " ")).tok.filter(t => t.length > 2 && !/^(مد|غذء|تجر|شرك|مسس|غذ|trad.*|compan.*)$/i.test(t)), P = cl(name); const raw = String(name || "").replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim().slice(0, 60); if (!P.length) return raw;
  const L = (await env.DB.prepare("SELECT s.id, json_extract(s.data,'$.name') n, (SELECT MAX(json_extract(l.data,'$.at')) FROM docs l WHERE l.col='ledger' AND json_extract(l.data,'$.supplierId')=s.id) t FROM docs s WHERE s.col='suppliers'").all()).results || []; let b = null;
  for (const x of L) { const T = cl(x.n); if (!T.length) continue; const n = P.filter(t => T.some(u => ordEd(t, u))).length, v = n / Math.max(1, Math.min(P.length, T.length)); if (n && v >= 0.5 && n >= Math.min(2, P.length, T.length) && (!b || v > b.v + 0.01 || (v > b.v - 0.01 && (n > b.n || (n === b.n && (+x.t || 0) > b.t))))) b = { v, n, t: +x.t || 0, s: nqSame(String(x.n || "").replace(/\(.*?\)/g, "").split(" / ")[0].replace(/\s*-\s*\d+\s*$/, "").trim()) }; }
  return b ? b.s : raw;
}
const ordLine = x => { const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n), f = v => { v = +v; return isFinite(v) && Math.abs(v) < 1e7 ? v : 0; }; return { n: s(x.nameAr || x.name, 140), n2: s(x.name, 140), q: x.na ? 0 : f(x.qty), unit: s(x.unit, 20), p: f(x.price), t: f(x.total), ppu: f(x.ppu) }; };
async function ordApi(env, me, o) {
  const now = Date.now(), who = String(o.emp || (me.owner ? "المالك" : "الكاشير")).slice(0, 40), id = String(o.id || "").slice(0, 60), a = String(o.a || ""), num = v => { v = Math.round(+v * 1000) / 1000; return isFinite(v) && v >= 0 && v < 1e6 ? v : 0; };
  if (!id) return json({ ok: false }, 400); let err = "", last = "";
  const d = await ordMut(env, id, async d => {
    let sh = (d.sh || []).find(x => x.id === o.sh); const los = x => !x.p && !x.w && !x.ask, add = s => { const x = { id: "s" + (d.sh.length + (d.gone || []).length + 1), s, at: d.at, by: who, ask: null }; d.sh.push(x); return x; };
    /* a paper or an answer with no shop chosen: the shop is read from the paper; it fills the shop that was waiting, or stands as one more quote */
    if (!sh && (a === "paper" || a === "hand")) { const nm = a === "hand" ? String(o.s || "").trim().slice(0, 80) : await ordShop(env, o.name); if (a === "hand" && nm.length < 2) { err = "s"; return false; } sh = (nm && d.sh.find(x => x.s === nm && !los(x))) || d.sh.find(los); if (sh && los(sh)) { if (nm) sh.s = nm; else if (d.sh.some(x => x.p)) sh.s = "عرض " + (d.sh.filter(x => x.p).length + 1); } if (!sh) sh = add(nm || "عرض " + (d.sh.filter(x => x.p).length + 1)); if (a === "hand" && sh.p) { err = "has"; return false; } }
    if (a === "rm") { if (!me.owner && who !== d.by) { err = "who"; return false; } d.rm = { at: now, by: who }; return; }
    if (a !== "fwd" && a !== "min" && a !== "mode" && !sh) { err = "sh"; return false; } last = sh ? sh.id : "";
    if (a === "paper") { const L = (Array.isArray(o.lines) ? o.lines : []).slice(0, 400).map(ordLine).filter(l => l.n); if (!L.length) { err = "empty"; return false; } const C = await ordCtx(env, d, sh.s);
      /* the same shop again: other lines are the rest of the same quote, the same lines are a newer copy */
      if (!o.sh && sh.p && ["pdf", "photo"].includes(sh.p.src)) { const K = new Set(sh.p.L.map(l => nqLineKey(l.n))), same = L.filter(l => K.has(nqLineKey(l.n))).length; if (same < L.length * 0.3) { const M1 = ordMatch(C, Object.assign({ sup: sh.s }, d), sh.p.L.concat(L)); sh.p.L = M1; sh.p.amt = num(o.amt) || sh.p.amt; sh.p.ai = 0; sh.p.at = now; return; } }
      if (sh.p) sh.old = (sh.old || []).concat(sh.p).slice(-3); delete sh.snt; sh.p = { vi: typeof o.vi === "boolean" ? o.vi : null, at: now, by: who, src: ["pdf", "photo"].includes(o.src) ? o.src : "photo", amt: num(o.amt), lc: Math.min(999, Math.round(+o.lc) || 0), nm: String(o.name || "").slice(0, 80), L: ordMatch(C, Object.assign({ sup: sh.s }, d), L) }; delete sh.ed; return; }
    if (a === "hand") { if (sh.p) { err = "has"; return false; } sh.p = { at: now, by: who, src: "hand", L: [], all: 1 }; return; }
    if (a === "map") {
      if (!sh.p) { err = "p"; return false; } const C = await ordCtx(env, d, sh.s), hand = o.by === "hand", LK = {};
      for (const [i, k0] of Object.entries(o.m || {}).slice(0, 400)) { const l = sh.p.L[+i]; if (!l) continue; if (!hand && (l.k || l.how)) continue; const k = String(k0 || "").slice(0, 40); if (!k) { if (hand) { l.k = ""; l.how = "extra"; l.sg = ""; LK[sh.s + "|" + nqLineKey(l.n)] = null; } continue; } if (!C.item.has(k)) continue;
        if (!hand && (sh.p.L.some(y => y !== l && y.k === k && y.how !== "ai") || (o.sure || {})[i] === false || ordClash(l.n, C.item.get(k).n))) { l.sg = k; continue; }
        l.k = k; l.how = hand ? "hand" : "ai"; l.sg = ""; const z = ordPcs(C, l, k); l.u = z.u; l.pcs = z.pcs; ordRv(C, l); if (hand && k[0] !== "a") LK[sh.s + "|" + nqLineKey(l.n)] = k; }
      if (!hand) { sh.p.ai = now; if (o.all) sh.p.L.forEach((l, i) => { if (!l.k && !l.how && !(String(i) in (o.m || {}))) { l.how = "extra"; l.ai = 1; l.sg = ""; } }); } if (Object.keys(LK).length) { const x = await env.DB.prepare("SELECT data FROM docs WHERE col='ordlk' AND id='main'").first(), m = x ? JSON.parse(x.data).m || {} : {}; for (const q in LK) if (LK[q]) m[q] = LK[q]; else delete m[q]; await writeDoc(env, "ordlk", "main", { m, at: now }); } return;
    }
    if (a === "pick") { const k = String(o.k || "").slice(0, 40); if (!d.it.some(x => x.k === k)) { err = "k"; return false; } d.pick = d.pick || {}; if (d.pick[k] === sh.id) delete d.pick[k]; else d.pick[k] = sh.id; return; }
    if (a === "snt") { const m = {}; for (const [k, v] of Object.entries(o.m || {}).slice(0, 400)) if (d.it.some(x => x.k === k) && num(v) > 0) m[k] = num(v); if (!Object.keys(m).length) { err = "m"; return false; } sh.snt = { at: now, by: who, m }; return; }
    if (a === "mode") { const m = [1, 2, 3].includes(+o.m) ? +o.m : 3; d.md = { m, s: m === 1 && d.sh.some(x => x.id === o.s && x.p) ? o.s : (d.md || {}).s || "" }; return; }
    if (a === "min") { d.mn = Math.max(0, Math.min(5000, num(o.v) || 0)); return; }
    if (a === "unsnt") { if (sh.snt) sh.oldsnt = sh.snt; delete sh.snt; return; }
    if (a === "have") { const k = String(o.k || "").slice(0, 40); if (!sh.p || !d.it.some(x => x.k === k)) { err = "k"; return false; } sh.ed = sh.ed || {}; if (o.q == null) delete sh.ed[k]; else sh.ed[k] = num(o.q); return; }
    /* owner 29 Dec («خاصية الحذف، لو تراجع تطلع كاملة»): the paper is taken off and the order is whole again; what was taken off stays in the record */
    if (a === "del") { if (!sh.p) { err = "p"; return false; } sh.old = (sh.old || []).concat(Object.assign({}, sh.p, { ed: sh.ed, delBy: who, delAt: now })).slice(-5); if (sh.p.src === "inv") sh.noinv = 1; delete sh.p; delete sh.ed; delete sh.inv; if (sh.snt) { sh.oldsnt = sh.snt; delete sh.snt; } if (!sh.noinv) delete sh.isig; if (!sh.w && !sh.ask && d.sh.length > 1) { d.gone = (d.gone || []).concat(sh).slice(-20); d.sh = d.sh.filter(x => x !== sh); } for (const k in d.pick || {}) if (d.pick[k] === sh.id) delete d.pick[k]; return; }
    if (a === "unfwd") { if (sh === d.sh[0]) { err = "first"; return false; } d.gone = (d.gone || []).concat(Object.assign({}, sh, { delBy: who, delAt: now })).slice(-20); d.sh = d.sh.filter(x => x !== sh); return; }
    if (a === "name") { const s = String(o.s || "").trim().slice(0, 80); if (s.length < 2) { err = "s"; return false; } sh.s = s; return; }
    if (a === "fwd") { const s = String(o.s || "").trim().slice(0, 80), ask = {}; for (const [k, v] of Object.entries(o.ask || {}).slice(0, 400)) if (d.it.some(x => x.k === k) && num(v) > 0) ask[k] = num(v); if (s.length < 2 || !Object.keys(ask).length) { err = "s"; return false; } d.sh = d.sh || []; if (d.sh.some(x => x.s === s && !los(x))) { const z = d.sh.find(x => x.s === s && !los(x)); if (!z.p) { z.at = now; z.ask = o.all ? null : ask; } return; } Object.assign(add(s), { at: now, ask: o.all ? null : ask, w: 1 }); return; }
    err = "a"; return false;
  });
  if (!d) return json({ ok: false, err: "none" }, 404); if (err) return json({ ok: false, err }, 400); /* the order was taken back (kept in the store, hidden): its items are «not ordered» again */
  if (a === "rm") { const r = await env.DB.prepare("SELECT data FROM docs WHERE col='shortord' AND id='main'").first(); let m = {}; try { m = JSON.parse(r.data).m || {}; } catch (e) { } let n = 0; const own = d.it.filter(x => !m[x.k]); for (const k in m) if (m[k].at === d.at && m[k].s === d.g) { delete m[k]; n++; }
    /* what was added by hand left the list when it was sent: it comes back too */ if (own.length) { const ra = await env.DB.prepare("SELECT data FROM docs WHERE col='shortadd' AND id='main'").first(); let am = {}; try { am = JSON.parse(ra.data).m || {}; } catch (e) { } own.forEach((x, i) => { const y = "a" + now.toString(36) + i; am[y] = { id: y, g: d.g, c: String(x.c || "").slice(0, 30), n: String(x.n || "").slice(0, 100), q: x.q, by: d.by || who, at: now }; }); await writeDoc(env, "shortadd", "main", { m: am, at: now }); } if (n) await writeDoc(env, "shortord", "main", { m, at: now }); await shortDrop(env); }
  return json({ ok: true, o: Object.assign(d, { id }), sh: last });
}
/* an invoice entered in the ledger is compared too: it answers for a shop that sent no paper, and it is held against the quote when there was one */
/* what every ordered item cost at its last purchase BEFORE the order, from the invoices themselves (piece, with VAT, date, shop); no clear invoice → the cost on record, without a date */
async function ordLast(env, o) {
  const M = (await arrRead(env)).m || {}, K = new Set(o.it.map(x => x.k)), H = new Map(), all = async (q, ...a) => (await env.DB.prepare(q).bind(...a).all()).results || [];
  for (const [key, a] of Object.entries(M)) if (a.length === 1 && K.has(a[0].k) && a[0].q > 0 && a[0].t < o.at) { if (!H.has(a[0].k)) H.set(a[0].k, []); H.get(a[0].k).push({ key, q: a[0].q, t: a[0].t }); }
  const ids = new Set(); for (const L of H.values()) { L.sort((a, b) => b.t - a.t); L.length = Math.min(L.length, 4); for (const y of L) ids.add(y.key.split("|")[0]); }
  const V = new Map(), I = [...ids]; for (let i = 0; i < I.length; i += 80) for (const v of await all("SELECT l.id, json_extract(l.data,'$.amount') amt, json_extract(l.data,'$.ai.items') it, json_extract(l.data,'$.rcLines') rc, (SELECT json_extract(s.data,'$.name') FROM docs s WHERE s.col='suppliers' AND s.id=json_extract(l.data,'$.supplierId')) n FROM docs l WHERE l.col='ledger' AND l.id IN (SELECT value FROM json_each(?))", JSON.stringify(I.slice(i, i + 80)))) { let it = [], rc = []; try { it = JSON.parse(v.it || "[]") || []; rc = JSON.parse(v.rc || "[]") || []; } catch (e) { } const S = it.reduce((a, x) => a + (+x.total > 0 ? +x.total : (+x.qty || 0) * (+x.price || 0)), 0), r = S > 0 ? (+v.amt || 0) / S : 0; V.set(v.id, { it, rc, f: Math.abs(r - 1) < 0.02 ? 1 : Math.abs(r - 1.15) < 0.02 ? 1.15 : 0, n: nqSame(String(v.n || "").replace(/\(.*?\)/g, "").split(" / ")[0].replace(/\s*-\s*\d+\s*$/, "").trim()) }); }
  const C = new Map(); for (const [c, w] of (await posCat(env)).by) C.set(nqNorm(c), +w[3] || 0); const m = {};
  for (const x of o.it) { const c = C.get(x.k) || 0; for (const y of H.get(x.k) || []) { const [id, i] = y.key.split("|"), v = V.get(id), l = v && v.it[i]; if (!l || !v.f) continue; const rc = v.rc.find(z => z.i === +i), t = +l.total > 0 ? +l.total : (+l.qty || 0) * (+l.price || 0); /* received in pieces («12» of «2 × 6») is the whole line; any other difference means part of it did not come */ const rr = rc && +l.qty > 0 ? +rc.q / +l.qty : 1; if (!(t > 0) || (rr !== 1 && !(rr > 1 && [+l.ppu, ...arrNums(l.name), ...arrNums(l.nameAr)].includes(rr)))) continue; const u = t * v.f / y.q; if (c > 0 && (u < c * 0.5 || u > c * 2)) continue; m[x.k] = [Math.round(u * 1e4) / 1e4, y.t, v.n]; break; } if (!m[x.k] && c > 0) m[x.k] = [c, 0, ""]; }
  return { at: Date.now(), m };
}
async function ordInv(env) {
  await ordFill(env);
  for (const o of await ordList(env)) if (!o.lp || (o.lp.at < o.at + 3 * 864e5 && Date.now() - o.lp.at > 864e5)) { const lp = await ordLast(env, o); await ordMut(env, o.id, d => { d.lp = lp; }); }
  for (const o of await ordList(env)) for (const s of o.sh || []) {
    const C = await ordCtx(env, o, s.s); if (!C.S.length) continue;
    const V = (await env.DB.prepare("SELECT id, at a, json_extract(data,'$.at') t, json_extract(data,'$.amount') amt, json_extract(data,'$.ai.items') it, json_extract(data,'$.rcLines') rc FROM docs WHERE col='ledger' AND json_extract(data,'$.type')='invoice' AND json_extract(data,'$.at')>? AND COALESCE(json_extract(data,'$.deleted'),0) IN (0,'') AND COALESCE(json_extract(data,'$.ret'),0) IN (0,'') AND json_extract(data,'$.supplierId') IN (SELECT value FROM json_each(?)) ORDER BY json_extract(data,'$.at') LIMIT 6").bind(s.at, JSON.stringify(C.S)).all()).results || []; if (!V.length) continue;
    const sig = V.map(x => x.id + ":" + x.a).join(","); if (s.isig === sig || s.noinv) continue; const L = []; let amt = 0;
    for (const x of V) { let it = [], rc = []; try { it = JSON.parse(x.it || "[]") || []; rc = JSON.parse(x.rc || "[]") || []; } catch (e) { } amt += +x.amt || 0; it.forEach((y, i) => { const l = ordLine(y), r = rc.find(z => z.i === i); if (!l.n) return; if (r) { const c = nqNorm(r.code), p = C.by.get(c), k = c && C.main(p ? p.pc : c); if (k && C.item.has(k)) { l.k = k; l.how = "link"; } if (r.q === 0) l.q = 0; else if (+r.q > 0 && r.q0 != null && +r.q0 > 0 && +r.q !== +r.q0) l.q = jdR(l.q * r.q / r.q0); } L.push(l); }); }
    if (!L.length) continue; ordMatch(C, Object.assign({ sup: s.s }, o), L); if (!L.some(l => l.k)) continue;
    await ordMut(env, o.id, d => { const z = d.sh.find(y => y.id === s.id); if (!z) return false; z.isig = sig; const at = Math.max(...V.map(x => +x.t || 0)); if (!z.p || z.p.src === "inv") { const old = z.p && z.p.L || []; for (const l of L) { const w = old.find(y => y.n === l.n && y.k && (y.how === "hand" || y.how === "ai")); if (w && !l.k) { l.k = w.k; l.how = w.how; const q = ordPcs(C, l, w.k); l.u = q.u; l.pcs = q.pcs; } } z.p = { at, by: "الفاتورة", src: "inv", amt, L }; } else z.inv = { at, amt, L }; });
  }
}
/* owner 1 Jan («مقارنة شراء عشان نقدر نعتمد مندوب»): what each supplier last charged for the same item, per piece and with VAT, from the invoices (same unit logic as the order prices, ordLast) and from the price quotes in «النواقص». Kept in cmp/main, rebuilt every 3 hours */
async function cmpBuild(env) {
  const all = async (q, ...a) => (await env.DB.prepare(q).bind(...a).all()).results || [], M = (await arrRead(env)).m || {}, C = new Map(), now = Date.now(), nmS = n => nqSame(String(n || "").replace(/\(.*?\)/g, "").split(" / ")[0].replace(/\s*-\s*\d+\s*$/, "").trim());
  /* one supplier written several ways («الجميح للتعبئة…»، «الجميح لتعبئة… فرع») is one: the first word that is a name decides, and the shortest way of writing it is shown */
  const SH = new Map(), G = n => { const W = String(n).replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/[^\u0621-\u064Aa-zA-Z ]/g, " ").split(/\s+/).filter(x => x && !/^(شركه|موسسه|مؤسسه|مجموعه|مصنع|مخابز|مخبز|فرع)$/.test(x)), g = W[0] && W[0].length > 3 ? W[0] : W.slice(0, 2).join(" "); if (!g) return n; const o = SH.get(g); if (!o || n.length < o.length) SH.set(g, n); return "\u0001" + g; };
  for (const [c, w] of (await posCat(env)).by) { const k = nqNorm(c); if (!C.has(k) || String(c).length > String(C.get(k)[0]).length) C.set(k, [String(c), String(w[1] || ""), +w[3] || 0]); }
  const by = new Map(); for (const key in M) { const a = M[key]; if (!Array.isArray(a) || a.length !== 1 || !(a[0].q > 0) || !C.has(a[0].k)) continue; const i = key.lastIndexOf("|"), id = key.slice(0, i); if (!by.has(id)) by.set(id, []); by.get(id).push([+key.slice(i + 1), a[0].k, a[0].q, +a[0].t || 0]); }
  const R = {}, put = (k, s, u, t, qt) => { const c = C.get(k); if (!c || !s || !(u > 0) || !(c[2] > 0) || u < c[2] * 0.5 || u > c[2] * 2) return; s = G(s); const I = R[k] = R[k] || {}, o = I[s], v = Math.round(u * 1e4) / 1e4; if (!o) I[s] = [v, t, qt ? 1 : 0, 1]; else { o[3]++; if (t > o[1]) { o[0] = v; o[1] = t; o[2] = qt ? 1 : 0; } } };
  const ids = [...by.keys()]; for (let i = 0; i < ids.length; i += 80) for (const v of await all("SELECT l.id, json_extract(l.data,'$.amount') amt, json_extract(l.data,'$.ai.items') it, json_extract(l.data,'$.rcLines') rc, (SELECT json_extract(s.data,'$.name') FROM docs s WHERE s.col='suppliers' AND s.id=json_extract(l.data,'$.supplierId')) n FROM docs l WHERE l.col='ledger' AND COALESCE(json_extract(l.data,'$.deleted'),0) IN (0,'') AND l.id IN (SELECT value FROM json_each(?))", JSON.stringify(ids.slice(i, i + 80)))) {
    let it = [], rc = []; try { it = JSON.parse(v.it || "[]") || []; rc = JSON.parse(v.rc || "[]") || []; } catch (e) { } const S = it.reduce((a, x) => a + (+x.total > 0 ? +x.total : (+x.qty || 0) * (+x.price || 0)), 0), r = S > 0 ? (+v.amt || 0) / S : 0, f = Math.abs(r - 1) < 0.02 ? 1 : Math.abs(r - 1.15) < 0.02 ? 1.15 : 0, s = nmS(v.n); if (!f || !s) continue;
    for (const [n, k, q, t] of by.get(v.id)) { const l = it[n]; if (!l) continue; const z = rc.find(y => y.i === n), T = +l.total > 0 ? +l.total : (+l.qty || 0) * (+l.price || 0), rr = z && +l.qty > 0 ? +z.q / +l.qty : 1; if (!(T > 0) || (rr !== 1 && !(rr > 1 && [+l.ppu, ...arrNums(l.name), ...arrNums(l.nameAr)].includes(rr)))) continue; put(k, s, T * f / q, t, 0); } }
  /* quotes: prices written without VAT are raised like the order screen does */
  for (const r of await all("SELECT data FROM docs WHERE col='ordp'")) { let o; try { o = JSON.parse(r.data); } catch (e) { continue; } if (o.rm) continue; for (const s of o.sh || []) { const p = s.p; if (!p || p.src === "inv" || !Array.isArray(p.L)) continue; const X = [], B = l => (+l.q || 0) * (+l.p || 0); let S0 = 0; for (const l of p.L) { if (+l.t > 0 && B(l) > 0) X.push(l.t / B(l)); S0 += +l.t > 0 ? +l.t : B(l); } X.sort((a, b) => a - b); const m = X.length ? X[X.length >> 1] : 0, a = p.amt && S0 ? p.amt / S0 : 0; let ft = 1, fp = 1; if (m > 1.1 && m < 1.2) fp = 1.15; else if (Math.abs(a - 1.15) < 0.04 || (Math.abs(a - 1) >= 0.03 && p.vi === false)) ft = fp = 1.15; else if (Math.abs(a - 1) >= 0.03 && p.vi !== true) continue; for (const l of p.L) if (l.k && +l.pcs > 0 && !l.rv) put(l.k, nmS(s.s), (+l.t > 0 ? l.t * ft : B(l) * fp) / l.pcs, +p.at || 0, 1); } }
  const I = []; for (const k in R) { const c = C.get(k), S = Object.entries(R[k]).map(([s, x]) => [s[0] === "\u0001" ? SH.get(s.slice(1)) || s.slice(1) : s, ...x]).sort((a, b) => a[1] - b[1]); I.push([c[0], c[1], S]); } const doc = { at: now, I }; await writeDoc(env, "cmp", "main", doc); return doc;
}
async function cmpTick(env) { const r = await env.DB.prepare("SELECT at FROM docs WHERE col='cmp' AND id='main'").first(); if (!r || Date.now() - r.at > 108e5) await cmpBuild(env); }
async function shortTick(env) { try { await jdStale(env); } catch (e) { } try { await alFold(env); } catch (e) { } try { await carHeal(env); } catch (e) { } try { await arrFill(env); } catch (e) { } try { await carPour(env); } catch (e) { } try { await ordInv(env); } catch (e) { await ordErr(env, "tick", e); } const o = await shortStored(env); if (!o || Date.now() - o.t > 240000) await shortSave(env); try { await lyTick(env); } catch (e) { } try { await cmpTick(env); } catch (e) { } }
async function shortData(env) {
  if (SHORTC && Date.now() - SHORTC.t < 180000) return SHORTC.v;
  const all = async (q, ...a) => (await env.DB.prepare(q).bind(...a).all()).results || [], now = Date.now(), m30 = now - 30 * 864e5;
  const one = async (col, id) => { const r = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(col, id).first(); try { return r ? JSON.parse(r.data) : {}; } catch (e) { return {}; } };
  const stD = await one("stock", "main"), st = stD.items || {}, s1 = stD.s1 || {}, lf = {}, pairs = (await one("stockq", "car")).pairs || [];
  const AL = await alMap(env), alOf = k => Object.keys(AL).filter(a => AL[a].k === k);
  const sales = new Map(), fix = await carFix(env);
  for (const l of await all("SELECT json_extract(j.value,'$[0]') c, json_extract(j.value,'$[2]') p, SUM(json_extract(j.value,'$[3]')) n, MAX(json_extract(d.data,'$.at')) t FROM docs d, json_each(d.data,'$.lines') j WHERE d.col>='posinv/2026-11-24' AND d.col<'posinv0' GROUP BY c, p, json_extract(d.data,'$.at')")) { const k = fix(l.c, l.p); if (!k) continue; let a = sales.get(k); if (!a) sales.set(k, a = []); a.push([+l.t, +l.n || 0]); }
  const sold = (k, from) => (sales.get(k) || []).reduce((s, x) => x[0] > from ? s + x[1] : s, 0);
  const led = new Map(), seen = new Map(), ledAt = new Map();
  for (const r of await all("SELECT id, json_extract(data,'$.supplierId') s, json_extract(data,'$.deleted') x, json_extract(data,'$.type') ty, json_extract(data,'$.at') a FROM docs WHERE col='ledger'")) if (!r.x && r.s) { led.set(r.id, r.s); ledAt.set(r.id, +r.a || 0); if (r.ty === "invoice" && +r.a > (seen.get(r.s) || 0)) seen.set(r.s, +r.a); }
  const sn = new Map(); for (const r of await all("SELECT id, json_extract(data,'$.name') n FROM docs WHERE col='suppliers'")) sn.set(r.id, nqOwn.test(String(r.n || "")) ? "" : nqSame(String(r.n || "").replace(/\(.*?\)/g, "").split(" / ")[0].replace(/\s*-\s*\d+\s*$/, "").trim()));
  const cfg = await one("shortcat", "main"), rh = await one("rmdh", "main"), rhM = rh.m || {}, rhZ = new Set(rh.z || []);
  const rmdOf = (k, name, month, far) => { const w = rmdShare(now, far), h = rhM[k]; if (!w) return 0; if (h) return Math.round(w * h[0] * (h[1] >= 10 && month >= 3 ? Math.max(0.5, Math.min(1.5, month / h[1])) : 1)); return rhZ.has(k) ? 0 : Math.ceil(w * month * nqRmd(name)); };
  const arr = new Map(), sup = new Map();
  /* owner 30 Dec («النظام يتعرف عليه عن طريق الايقونة… العامل يحط فريش»): the «فريش» mark the worker puts on a received invoice line says whether an item is fresh. frM: item → its marks; frS: supplier → [fresh lines, lines] of the last 60 days */
  const frM = new Map(), frS = new Map(), frq = [];
  const has = new Map(), supR = new Map(), who1 = new Map(), setSup = (k, s, t) => { if (AL[k]) k = AL[k].k; if (!k || !s || !sn.get(s)) return; let q0 = who1.get(k); if (!q0) who1.set(k, q0 = new Map()); if (t > (q0.get(sn.get(s)) || 0)) q0.set(sn.get(s), t); if (!nqQas(cfg, sn.get(s))) { const z = supR.get(k); if (!z || t > z[1]) supR.set(k, [s, t]); } let h = has.get(k); if (!h) has.set(k, h = new Set()); h.add(s); const o = sup.get(k); if (!o || t > o[1]) sup.set(k, [s, t]); };
  /* a received line saved without a barcode: the price request of the same invoice line knows it (only when it names exactly one piece barcode) */
  const byLine = new Map(); for (const r of await all("SELECT json_extract(d.data,'$.invId') i, json_extract(j.value,'$.line') ln, json_extract(j.value,'$.code') c, json_extract(j.value,'$.carton') car FROM docs d, json_each(d.data,'$.items') j WHERE d.col='slq' AND COALESCE(json_extract(d.data,'$.status'),'') NOT IN ('rejected','cancelled')")) { if (!r.c || !r.ln || r.car) continue; const key = r.i + "|" + (r.ln - 1); let z = byLine.get(key); if (!z) byLine.set(key, z = new Set()); z.add(String(r.c)); }
  for (const r of await all("SELECT d.id, json_extract(j.value,'$.i') i, json_extract(j.value,'$.code') c, json_extract(j.value,'$.q') q, json_extract(j.value,'$.at') t, json_extract(j.value,'$.fresh') f FROM docs d, json_each(d.data,'$.rcLines') j WHERE d.col='ledger' AND COALESCE(json_extract(d.data,'$.deleted'),0) IN (0,'')")) { const z = byLine.get(r.id + "|" + r.i), k = nqNorm(r.c || (z && z.size === 1 ? [...z][0] : "")); if (!k) continue; if (r.f != null) { const kf = AL[k] ? AL[k].k : k, tf = ledAt.get(r.id) || +r.t || 0, sf = sn.get(led.get(r.id)) || "", ff = r.f === true || +r.f === 1 ? 1 : 0; let y = frM.get(kf); if (!y) frM.set(kf, y = []); y.push([tf, ff, sf]); if (sf && now - tf < 60 * 864e5) { const w = frS.get(sf) || [0, 0]; w[0] += ff; w[1]++; frS.set(sf, w); } } let a = arr.get(k); if (!a) arr.set(k, a = []); a.push([+r.t || 0, +r.q || 0, ledAt.get(r.id) || +r.t || 0, !!((s1[r.id] || {}).c || {})[k]]); setSup(k, led.get(r.id), ledAt.get(r.id) || +r.t || 0); }
  for (const r of await all("SELECT json_extract(j.value,'$.code') c, json_extract(d.data,'$.invId') i, d.at t FROM docs d, json_each(d.data,'$.items') j WHERE d.col='slq'")) setSup(nqNorm(r.c), led.get(r.i), ledAt.get(r.i) || +r.t || 0);
  const adds = Object.values((await one("shortadd", "main")).m || {}), ords = (await one("shortord", "main")).m || {};
  const last = new Map(); for (const [id, t] of seen) { const n = sn.get(id); if (n && t > (last.get(n) || 0)) last.set(n, t); }
  const off = [];
  /* owner 28 Dec: اللي ما لها مندوب أو مندوبها ما يجي بشكل متكرر (ما له فاتورة من 14 يوم) تنزل مع القصيم */
  const regular = n => now - (last.get(n) || 0) < 14 * 864e5;
  const cat = await posCat(env), names = new Map(); for (const [code, w] of cat.by) { const k = nqNorm(code); if (k && !names.has(k)) names.set(k, [String(code), String(w[1] || "")]); }
  const car = new Set(pairs.map(p => nqNorm(p.cc))), items = [], idle = {};
  /* every invoice line is read by name. A line somebody already linked to its barcode while reviewing an invoice (bclink: supplier + line, slmap: line) is certain; the other names are matched below */
  const LN = await all("SELECT json_extract(d.data,'$.supplierId') s, json_extract(d.data,'$.at') t, json_extract(j.value,'$.nameAr') a, json_extract(j.value,'$.name') n FROM docs d, json_each(d.data,'$.ai.items') j WHERE d.col='ledger' AND json_extract(d.data,'$.type')='invoice' AND COALESCE(json_extract(d.data,'$.deleted'),0) IN (0,'')");
  const bcl = (await one("bclink", "main")).links || {}, slm = (await one("slmap", "main")).map || {};
  for (const r of LN) { const k = nqLineKey(r.n || r.a); if (!k || !r.s) continue; const b = bcl[r.s + "|" + k], w = bcl[r.s + "|" + k + "|w"], t = +r.t || 0; if (b && b.code) setSup(nqNorm(b.code), r.s, t); else if (slm[k]) setSup(nqNorm(slm[k]), r.s, t); if (w && w.code) setSup(nqNorm(w.code), r.s, t); }
  for (const k in bcl) { const c = nqNorm(bcl[k] && bcl[k].code); if (c && !sup.has(c)) setSup(c, k.slice(0, k.indexOf("|")), +bcl[k].at || 0); }
  const byName = nqMatcher(LN.map(r => [sn.get(r.s) || "", +r.t || 0, r.a || r.n]));
  /* cartons on an invoice link their piece item too */
  for (const p of pairs) { const c = sup.get(nqNorm(p.cc)), pc = nqNorm(p.pc); if (c && +p.n > 0 && (!sup.get(pc) || c[1] > sup.get(pc)[1])) sup.set(pc, c); const z = supR.get(nqNorm(p.cc)); if (z && (!supR.get(pc) || z[1] > supR.get(pc)[1])) supR.set(pc, z); const wc = who1.get(nqNorm(p.cc)); if (wc) { let wp = who1.get(pc); if (!wp) who1.set(pc, wp = new Map()); for (const [n, t] of wc) if (t > (wp.get(n) || 0)) wp.set(n, t); } }
  /* owner 28 Dec («يتعرف عليها عن طريق المناديب والأصناف»): an item never seen on an invoice takes the supplier of the same maker (same first 7 digits of the barcode) when at least two of its items and 70% of them came from one supplier */
  /* measured on 2,500 items whose supplier is certain (each hidden from its own vote): same maker with 3+ items and 90% → 97% right; a word of the name that belongs to one supplier → 95%; the name on an invoice → 89%. The surest answers first */
  const maker = new Map(), word = new Map(), add1 = (m, t, n) => { let q = m.get(t); if (!q) m.set(t, q = new Map()); q.set(n, (q.get(n) || 0) + 1); };
  for (const [k, v] of sup) { const name = sn.get(v[0]); if (!name) continue; if (k.length >= 12) add1(maker, k.slice(0, 7), name); const nm = String((st[k] || {}).name || (names.get(k) || [])[1] || ""); if (nm) for (const t of nqKey(nm).tok) add1(word, t, name); }
  const vote = (q, min, pur) => { if (!q) return null; let n = 0, b = "", bn = 0; for (const [x, c] of q) { n += c; if (c > bn) { bn = c; b = x; } } return n >= min && bn / n >= pur ? { s: b, w: bn / n * Math.log(1 + n) } : null; };
  const makerOf = (k, min, pur) => { const v = k.length >= 12 && vote(maker.get(k.slice(0, 7)), min, pur); return v ? v.s : ""; };
  const wordOf = nm => { let b = null; for (const t of nqKey(nm).tok) { if (/^(صف|صاف|اكتف|نعم|كبر|صغر|ابض|اسد|احمر|اصل)$/.test(t)) continue; const v = vote(word.get(t), 3, 0.9); if (v && (!b || v.w > b.w)) b = v; } return b ? b.s : ""; };
  /* a brand's rep is learned from the newest invoice of any item of that brand that did not come from Qassim */
  const brandRep = new Map(); for (const [k, v] of sup) { const nm = names.get(k), name = sn.get(v[0]); if (!nm || !name || nqQas(cfg, name)) continue; const b = NQ_BRAND.find(x => x[1].test(String((st[k] || {}).name || nm[1]))); if (b && (!brandRep.has(b[0]) || v[1] > brandRep.get(b[0])[1])) brandRep.set(b[0], [name, v[1]]); }
  /* a wholesale barcode priced far too low for its pieces and with no per-sale count yet: a negative result cannot be trusted */
  const price = new Map(); for (const [code, w] of cat.by) price.set(nqNorm(code), +w[2] || 0);
  const doubt = p => !p.sn && price.get(nqNorm(p.cc)) > 0 && price.get(nqNorm(p.pc)) > 0 && +p.n > 2 * price.get(nqNorm(p.cc)) / price.get(nqNorm(p.pc));
  const br2 = NQ_BR2.map(() => new Map()); for (const x of LN) { const n = sn.get(x.s); if (!n || nqQas(cfg, n)) continue; const t = (x.a || "") + " " + (x.n || ""); NQ_BR2.forEach((q, i) => { if (q.test(t)) br2[i].set(n, (br2[i].get(n) || 0) + 1); }); }
  const br2Of = nm => { const i = NQ_BR2.findIndex(q => q.test(nm)); if (i < 0 || !br2[i].size) return ""; return [...br2[i]].sort((a, b) => b[1] - a[1])[0][0]; };
  /* who brings this item: his own choice → the newest invoice when it is a rep → a rep who brought it before → the brand's rep → same maker / word / name → Qassim */
  const handL = Object.entries(cfg.rep || {}).filter(([k, h]) => h && h.s && k.length >= 12).map(([k, h]) => ({ p: k.slice(0, 7), t: new Set(nqKey(String((st[k] || {}).name || (names.get(k) || [])[1] || "")).tok), s: nqSame(h.s), at: +h.at || 0 }));
  const whoOf = (k, iname) => {
    const b = sup.get(k), sure = !!(b && sn.get(b[0])), lp0 = sure ? { s: sn.get(b[0]), at: b[1] } : null, hand = (cfg.rep || {})[k];
    if (hand && hand.s && !(lp0 && lp0.at > hand.at)) return { r: nqSame(hand.s), lp: lp0, own: 1 };
    if (lp0 && !nqQas(cfg, lp0.s)) return { r: lp0.s, lp: lp0 };
    const z = supR.get(k); if (z) return { r: sn.get(z[0]), lp: lp0, g: "" };
    const bb = NQ_BRAND.find(x => x[1].test(iname) && !(cfg.q || {})[x[0]]), b2 = br2Of(iname) || (bb ? (brandRep.get(bb[0]) || [bb[0]])[0] : ""); if (b2) return { r: b2, lp: lp0, g: lp0 ? "" : b2 };
    /* a rep chosen by hand for one item serves its sisters too: same maker digits and a shared word of the name */
    const hs = k.length >= 12 && handL.find(h => h.p === k.slice(0, 7) && nqKey(iname).tok.some(t => h.t.has(t))); if (hs && !(lp0 && lp0.at > hs.at)) return { r: hs.s, lp: lp0, g: lp0 ? "" : hs.s };
    if (lp0) return { r: "", q: lp0.s, lp: lp0 };
    const w = makerOf(k, 3, 0.9) || wordOf(iname); if (w) return nqQas(cfg, w) ? { r: "", q: w, g: w } : { r: w, g: w };
    const n = byName(iname, 0.55, 0.34); if (n) return { r: nqQas(cfg, n.s) ? "" : n.s, q: n.s, lp: { s: n.s, at: n.at, n: 1 } };
    const m2 = makerOf(k, 2, 0.7); return m2 ? { r: nqQas(cfg, m2) ? "" : m2, q: m2, g: m2 } : { r: "" };
  };
  const packU = new Map(); for (const [key, x] of Object.entries((await one("slpack", "main")).m || {})) { const c = nqNorm(key.slice(key.indexOf("|") + 1)); if (c && +(x || {}).u > 1) { const L = packU.get(c); const z = [+x.u, String(x.by || ""), +x.at || 0]; if (L) L.push(z); else packU.set(c, [z]); } }
  for (const L of packU.values()) L.sort((a, b) => b[2] - a[2]);
  const pkH = (await one("shortpk", "main")).m || {};
  /* goods taken to the expiry warehouse before 29 Dec were taken off the jard row only, not off the shelf stock */
  const AV = (await arrRead(env)).m, ev = new Map(); if (AV) for (const key in AV) if (led.has(key.slice(0, key.lastIndexOf("|")))) for (const e of AV[key]) { let z = ev.get(e.k); if (!z) ev.set(e.k, z = []); z.push(e); }
  const xadj = new Map(); for (const x of await all("SELECT id, json_extract(data,'$.xadj') x FROM docs WHERE col LIKE 'jardc/%' AND instr(data,'\"xadj\"')>0")) { try { const L = JSON.parse(x.x); if (Array.isArray(L)) xadj.set(nqNorm(x.id), L); } catch (e) { } }
  /* a delivery scanned under a second barcode of the item is an arrival of the item (never added to its count by the invoice reading) */
  for (const a in AL) if (arr.has(a)) arr.set(AL[a].k, [...(arr.get(AL[a].k) || []), ...arr.get(a).map(x => [x[0], x[1], x[2], false])]);
  const keys = new Set([...Object.keys(st), ...sales.keys()]);
  for (const k of keys) {
    if (car.has(k) || AL[k]) continue; const nm = names.get(k); if (!nm) continue;
    const also = [...new Set([...((st[k] || {}).alias || []).map(nqNorm), ...alOf(k)])].filter(a => a && a !== k), out = from => sold(k, from) + also.reduce((s, a) => s + sold(a, from), 0);
    const m = Math.round(out(m30)), v = st[k];
    /* owner 28 Dec («اللي ما جردت لا تتعرض لها»): shortages only for items the jard (or a shelf check here) has counted */
    if (!v || v.qty == null || !(v.jd || v.src === "jard" || v.src === "chk")) continue;
    const sid = (sup.get(k) || [""])[0], sname = sn.get(sid) || "";
    let left = null, state = "nc", by = "", at = 0, aS = 0, sS = 0, xS = 0;
    if (v && v.qty != null) {
      at = +v.at || 0; by = String(v.by || "");
      /* 29 Dec: a received line counts only when its invoice came after the count and was not already added to the stock by the invoice reading (it was counted twice) */
      { const ct = arrCt(v); aS = AV ? (ev.get(k) || []).reduce((s, e) => e.z > at && e.t > ct ? s + e.q : s, 0) : (arr.get(k) || []).reduce((s, x) => x[0] > at && x[2] > at && !x[3] ? s + x[1] : s, 0); } sS = out(at); xS = (xadj.get(k) || []).reduce((s, x) => x.at > at && !x.s ? s + (+x.d || 0) : s, 0);
      left = (+v.qty || 0) + aS - sS + xS;
      left = Math.round(left * 100) / 100; state = left < 0 ? "neg" : "ok";
    }
    lf[k] = [left, +v.qty || 0, at, String(v.src || ""), aS, sS, xS];
    const chk = !!(v && v.src === "chk" && now - at < 3 * 864e5);
    const sl = [...new Set([...(has.get(k) || [])].map(i => sn.get(i)).filter(Boolean))], o = ords[k], sent = o && now - o.at < 5 * 864e5 && !(arr.get(k) || []).some(x => x[0] > o.at) ? { s: nqSame(o.s), q: o.q, at: o.at } : null;
    const iname = String((v && v.name) || nm[1]), W = whoOf(k, iname), lp = W.lp || null, g = W.g || "";
    /* owner 30 Dec: a fresh item is never ordered from Qassim; an item that is not fresh but comes with a fresh rep (نادك، المراعي) is listed for Qassim too («لأن القصيم أرخص»). The owner's own answer (cfg.fr) comes first */
    const fz = (frM.get(k) || []).sort((a, b) => b[0] - a[0]), frO = (cfg.fr || {})[k], fresh = frO ? !!frO.v : /طويل[ةه]? ال[أا]جل|طويل المد[ىي]|(^|\s)uht(\s|$)/i.test(iname) ? false : fz.length ? !!fz[0][1] : /(^|\s)(طازج|طازجة|طازجه|فريش)(\s|$)/.test(iname) ? true : null, frRep = fresh === true && !W.r && fz.length && fz[0][2] && !nqQas(cfg, fz[0][2]) ? fz[0][2] : "";
    const reps = W.r ? [W.r] : frRep ? [frRep] : [], qas = !reps.length, late = reps.length && last.get(reps[0]) && !regular(reps[0]) ? reps[0] : "";
    /* owner 29 Dec («له مندوبين… تحطه من القصيم وتكتب له مندوب كذا، يعني قائمة المناديب الموجودين»): everyone who brought the item, newest first; bought from Qassim AND has a rep = listed in both until it is ordered from one of them */
    const src = [...(who1.get(k) || [])].sort((a, b) => b[1] - a[1]).map(([n, t]) => [n, t, nqQas(cfg, n) ? 1 : 0]); if (lp && lp.n && !src.some(x => x[0] === lp.s)) src.push([lp.s, lp.at, nqQas(cfg, lp.s) ? 1 : 0, "n"]); if (W.r && !src.some(x => x[0] === W.r)) src.push([W.r, 0, 0, W.own ? "h" : "b"]);
    const both = !!(W.r && !W.own && src.some(x => x[2] && x[3] !== "n"));
    const fsr = W.r ? frS.get(W.r) : null, nf = fresh === false && !!W.r && !W.own && !!fsr && fsr[1] >= 8 && fsr[0] / fsr[1] >= 0.5, inQ = fresh === true ? false : qas || both || nf, frNo = fresh === true && !reps.length;
    /* owner 30 Dec («اي مندوب… تجي مرتين… ممكن تصير بريدة ارخص»): every item of a rep is listed in its Qassim group too (food with food, sweets with sweets, the rest with كماليات), except fresh. The quantity stays the rep's */
    const alt = !inQ && !frNo && reps.length > 0 && fresh !== true && !(fresh === null && !!fsr && fsr[1] >= 8 && fsr[0] / fsr[1] >= 0.5 && /(^|\s)(لبن|لبن[ةه]|حليب|زبادي|روب|قشط[ةه]|جبن|جبن[ةه]|كريم[ةه]|عصير|نكتار|خبز|صامولي|صمولي|توست|تورتيلا|كيك|كرواس|كروس|دونات|فطير[ةه]|دجاج|لحم|بيض)/.test(iname));
    /* what the owner is asked about: the mark of an item changed between its last invoices, or «فريش» on an item of a supplier who almost never brings fresh */
    if (!frO && fz.length) { const l3 = fz.slice(0, 3), mix = l3.some(x => x[1] !== fz[0][1]), ss = fz[0][2] ? frS.get(fz[0][2]) : null, odd = fz[0][1] === 1 && !!ss && ss[1] >= 10 && ss[0] / ss[1] < 0.15; if (mix || odd) frq.push({ c: nm[0], n: iname, f: fz[0][1], s: fz[0][2], at: fz[0][0], why: mix ? "mix" : "odd" }); }
    /* owner 29 Dec: the Qassim group follows the shop that brings the item (his own choice first; the name only when no shop is known) */
    const cat = (cfg.it || {})[k] || nqSupCat((src.find(x => x[2]) || [W.q || W.g || ""])[0]) || nqCat(iname);
    if ((cfg.off || {})[k]) { off.push({ c: nm[0], n: iname, cat }); continue; }
    /* owner 29 Dec («حق شهر ونص»): Qassim is ordered once a month and must last 45 days; cakes, croissants and the like 37. Local reps: as before */
    const rows = [...(sales.get(k) || []), ...also.flatMap(a => sales.get(a) || [])];
    /* a rep who does not come often (or has no invoice yet) is ordered by the month like Qassim, so his items do not drop out */
    const far = !frNo && (inQ || !reps.some(regular)), rt = far ? nqRate(rows, left, now, Date.parse("2026-10-22T00:00:00+03:00")) : null, extra = rmdOf(k, iname, rt ? rt.d * 30 : m, far), rm = extra > 0, need = rt ? rt.d * (NQ_SHORT.test(iname) && !NQ_LONG.test(iname) ? 37 : 45) + extra : m + extra;
    if (far ? !rt.d && !rm : !m && !rm) { if (sname) idle[sname] = (idle[sname] || 0) + 1; continue; }
    /* owner 30 Dec («ما عندنا الا حبة واحدة… ما طلع»): «المحل لازم اقل شيء موجود فيه 3 حبات، اقل من 3 على طول لازم يطلع»: an item that sells shows as soon as fewer than 3 pieces are left, and the order brings it back to 3 at least (the page raises it to half a carton) */
    if (state === "ok" && !(left < (far ? need : m / 4 + extra)) && !(left < 3)) continue;
    const hp = pkH[k], pk0 = hp ? { p: [hp.c || 0, hp.s || 0], src: ["hand", hp.by, hp.at] } : nqPack(packU.get(k) || [], [], iname), pk = pk0 && (pk0.p[0] || pk0.p[1]) ? pk0.p : null;
    items.push({ c: nm[0], n: iname, pk, pks: pk0 ? pk0.src : null, s: sname, qas, both, src, cat, lp, g, late, lateD: late && last.get(late) ? Math.floor((now - last.get(late)) / 864e5) : 0, fr: fresh, nf, alt, sl: [...(inQ || alt ? [cat] : []), ...reps, ...(frNo ? ["فريش"] : []), ...(rm && (cat === "مواد غذائية" || cat === "حلويات") ? ["رمضان"] : [])], o: sent, left, m: rt ? Math.round(rt.d * 30) : m, days: rt && rt.d && left > 0 ? Math.floor(left / rt.d) : null, out: !!(rt && rt.out), st: state, chk, by, at, q: state === "ok" ? Math.max(left < 3 ? Math.ceil(3 - left) : 0, Math.ceil(need - left)) : 0, rm: !!rm, rh: rm && rhM[k] && rhM[k][2] > m ? rhM[k][2] : 0, rx: state === "ok" && extra ? Math.min(extra, Math.max(0, Math.ceil(need - left))) : 0 });
  }
  items.sort((a, b) => b.m - a.m);
  /* the rep of every counted item (not only the short ones), so the stock screen shows the same link */
  const rl = {}; for (const k of Object.keys(st)) { if (car.has(k) || AL[k]) continue; const W = whoOf(k, String((st[k] || {}).name || (names.get(k) || [])[1] || "")), n = W.r || W.q; if (n) rl[k] = [n, W.lp && W.lp.s === n ? W.lp.at : 0]; }
  const all_ = [...new Set([...sup.values()].map(x => sn.get(x[0])).filter(Boolean))].sort();
  const v = { lf, sp: Object.fromEntries([...sup].map(([k, x]) => [k, sn.get(x[0]) || ""]).filter(x => x[1])), items, idle, adds, off, rl, frq: frq.sort((a, b) => b.at - a.at).slice(0, 80), last: Object.fromEntries(last), qreps: all_.filter(n => nqQas(cfg, n)), reps: all_.filter(n => !nqQas(cfg, n)) }; SHORTC = { t: Date.now(), v }; return v;
}
async function expFresh(env, codes) {
  const list = codes.map(x => String(x || "")).filter(Boolean), out = {};
  if (!list.length) return out;
  const rs = (await env.DB.prepare("SELECT json_extract(j.value,'$.code') c, json_extract(j.value,'$.fresh') f FROM docs d, json_each(d.data,'$.rcLines') j WHERE d.col='ledger' AND json_extract(j.value,'$.code') IN (" + list.map(() => "?").join(",") + ") ORDER BY json_extract(j.value,'$.at')").bind(...list).all()).results || [];
  for (const r of rs) { if (r.f) out[String(r.c)] = 1; else delete out[String(r.c)]; }
  return out;
}
async function expWho(env, o, mayCreate) {
  const emp = String(o.emp || "").trim(), pw = String(o.pw || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).trim().slice(0, 12), now = Date.now();
  if (!(EXPEMPS.includes(emp) || /^[\p{L} ]{2,40}$/u.test(emp))) return { ok: false, err: "who" };
  const pk = "exppin_" + emp, row = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(pk).first();
  if (!row) {
    if (!(mayCreate && o.create && /^\d{4,8}$/.test(pw))) return { ok: false, err: "new" };
    const salt = crypto.randomUUID().slice(0, 16);
    await env.DB.prepare("INSERT OR IGNORE INTO meta (k,v) VALUES (?,?)").bind(pk, JSON.stringify({ salt, h: await pinHash("exp:" + emp, pw, salt), at: now })).run();
    return expWho(env, o, false);
  }
  if (!pw) return { ok: false, err: "who" };
  const bk = "expbad:" + emp, br = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(bk).first(); let bad = { n: 0, until: 0 }; try { if (br) bad = JSON.parse(br.v); } catch (e) { }
  if (bad.until > now) return { ok: false, err: "lock" };
  const c = JSON.parse(row.v);
  if (await pinHash("exp:" + emp, pw, c.salt) === c.h) { if (br) await env.DB.prepare("DELETE FROM meta WHERE k=?").bind(bk).run(); return { ok: true, emp }; }
  bad.n = (bad.n || 0) + 1; if (bad.n >= 6) bad = { n: 0, until: now + 6e5 };
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(bk, JSON.stringify(bad)).run();
  return { ok: false, err: "who" };
}
async function regOf(env, who, at) {
  const r = (await env.DB.prepare("SELECT json_extract(data,'$.br') br FROM docs WHERE col='posshift' AND json_extract(data,'$.u') LIKE ? AND json_extract(data,'$.openAt')<=? AND (json_extract(data,'$.closeAt') IS NULL OR json_extract(data,'$.closeAt')>=?) ORDER BY json_extract(data,'$.openAt') DESC").bind(String(who) + " %", at + 120000, at - 120000).all()).results || [];
  return r.map(x => x.br);
}
/* owner 28 Dec («ما يتصرف تصرفات غير مسموح بها»): no automatic linking of an entry to a saved closing. An entry is made only while a register is open (see the gate in op «set») and belongs to that shift. */
async function shRecHeal(env, c, cid, u) {
  const sid = c && c.pos && c.pos.shift; if (!sid) return;
  const w = await env.DB.prepare("SELECT data FROM docs WHERE col='posshift' AND id=?").bind(String(sid)).first(); if (!w) return;
  const s = JSON.parse(w.data); if (s.st !== "closed" || s.rec) return;
  const cash = Math.round((+c.leave || 0) * 100) / 100; if (!(cash >= 0)) return;
  s.rec = { cash, at: Date.now(), by: (u && u.name) || "", closingId: cid, heal: 1 }; await writeDoc(env, "posshift", String(sid), s);
}
async function posCurGet(env) { const r = await env.DB.prepare("SELECT v FROM meta WHERE k='pos_curcust'").first(); if (!r) return null; try { const d = JSON.parse(r.v); return Date.now() - d.at < 18e5 ? d : null; } catch (e) { return null; } }
async function posCurSet(env, id, name) { if (!id) { await env.DB.prepare("DELETE FROM meta WHERE k='pos_curcust'").run(); return; } await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('pos_curcust',?)").bind(JSON.stringify({ id, name, at: Date.now() })).run(); }
async function posStrict(env) { const r = await env.DB.prepare("SELECT v FROM meta WHERE k='pos_strict'").first(); return !!(r && r.v === "1"); }
let POSVER = null;
async function posApi(env, req, me, p, q) {
  /* owner 18 Dec («خله برقم سري ولو بدون نت»): offline cashier switch. A cashier who signed in online on a device gets a device token (kept on the device encrypted with his PIN). When the internet returns after he started a shift offline, the device presents the token and the session moves to him, with his shift opened under the id and time it was started at. */
  if (p === "/api/pos/offtok" && req.method === "POST") {
    if (me.owner) return json({ ok: false, err: "owner" });
    const o = await req.json().catch(() => ({})), dv = String(o.dev || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40); if (!dv) return json({ ok: false, err: "dev" });
    const tok = rnd() + rnd(), ik = "potki_" + me.email + "|" + dv, old = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(ik).first();
    if (old && /^[a-f0-9]{16,}$/.test(String(old.v))) await env.DB.prepare("DELETE FROM meta WHERE k=?").bind("potk_" + old.v).run();
    const hh = await sha("o|" + tok);
    await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("potk_" + hh, JSON.stringify({ email: me.email, dev: dv, at: Date.now() })), env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(ik, hh)]);
    return json({ ok: true, tok });
  }
  if (p === "/api/pos/offlogin" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), dv = String(o.dev || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40), em = String(o.em || "").toLowerCase().slice(0, 80), tok = String(o.tok || "");
    /* the cashier already signed in online himself (his own session): only his offline shift is registered, no token needed */
    const self = !me.owner && me.email === em;
    if (!dv || !em || (!self && !/^[a-f0-9]{40,200}$/.test(tok))) return json({ ok: false, err: "bad" });
    if (!self) { const tr = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind("potk_" + await sha("o|" + tok)).first(); let rec = null; try { rec = tr ? JSON.parse(tr.v) : null; } catch (e) { }
      if (!rec || rec.email !== em || rec.dev !== dv) return json({ ok: false, err: "tok" }); }
    const usr = await userOf(env, em); if (!usr || usr.owner) return json({ ok: false, err: "user" });
    const now = Date.now(), t = rnd(), oldT = cookie(req, "psid");
    if (!self) { await env.DB.prepare("INSERT INTO sess (hh,email,at,pin) VALUES (?,?,?,1)").bind(await sha("p|" + t), usr.email, now).run();
      if (oldT) await env.DB.prepare("DELETE FROM sess WHERE hh=?").bind(await sha("p|" + oldT)).run(); }
    let cur = await posShiftCur(env, usr.email);
    if (!cur) {
      const br2 = await posBrOf(env, usr), sid = /^sh[a-z0-9]{8,24}$/.test(String(o.sh || "")) && !(await env.DB.prepare("SELECT id FROM docs WHERE col='posshift' AND id=?").bind(String(o.sh)).first()) ? String(o.sh) : "sh" + now.toString(36) + rnd().slice(0, 6);
      const oa = +o.openAt > now - 3 * 864e5 && +o.openAt <= now ? Math.floor(+o.openAt) : now, nm = String(usr.name || usr.email).trim(), sf = br2 === "del" ? " توصيل" : " مبيعات";
      const d = { by: usr.email, u: /(مبيعات|توصيل)$/.test(nm) ? nm : nm + sf, br: br2, st: "open", openAt: oa, day: posDay(oa), float: 0, dev: dv.slice(0, 24), off: { at: now } };
      await writeDoc(env, "posshift", sid, d); d.id = sid; cur = d;
    }
    return json({ ok: true, email: usr.email, shift: cur }, 200, self ? {} : { "Set-Cookie": "psid=" + t + "; Path=/; Max-Age=" + SES_DAYS * 86400 + "; HttpOnly; Secure; SameSite=Lax" });
  }
  if (p === "/api/pos/ver") { if (!POSVER || Date.now() - POSVER.t > 60000) { const r = await pub("/pos.html"); if (r) POSVER = { t: Date.now(), v: (await sha(await r.text())).slice(0, 16) }; } /* 16 Dec: which version each POS device runs is recorded (meta.posver_log), so «did the cashier get the fix» is read from the record, not asked */ try { const cv = String(q.get("v") || "old").slice(0, 16), r0 = await env.DB.prepare("SELECT v FROM meta WHERE k='posver_log'").first(), L = r0 ? JSON.parse(r0.v) : {}, e = L[me.email]; if (!e || e.v !== cv || Date.now() - e.at > 180000) { L[me.email] = { v: cv, at: Date.now(), cur: POSVER ? POSVER.v : "" }; await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('posver_log',?)").bind(JSON.stringify(L)).run(); } } catch (e) { } return json({ ok: !!POSVER, v: POSVER ? POSVER.v : "" }); }
  let br = await posBrOf(env, me);
  /* owner 30 Nov: the branch follows the shift the cashier opened (he picks sales or delivery when he opens), not the account */
  const sc0 = await posShiftCur(env, me.email); if (sc0 && POS_BR[sc0.br]) br = sc0.br;
  const B = POS_BR[br];
  { const rr = await posRetApi(env, req, me, p, q, br, B); if (rr) return rr; }
  { const rs = await posShiftApi(env, req, me, p, q, br, B); if (rs) return rs; }
  { const ro = await posOrdersApi(env, req, me, p, br); if (ro) return ro; }
  { const rj = await posJardApi(env, req, me, p, q); if (rj) return rj; }
  /* owner 27 Nov: the ZATCA link mark on the sales POS (green working / red stopped + waiting invoices) */
  if (p === "/api/pos/zst") { const zq = await env.DB.prepare("SELECT v FROM meta WHERE k='zrq'").first(), rl = await env.DB.prepare("SELECT v FROM meta WHERE k='zt_relay'").first(); let n = 0, at = 0; try { n = (JSON.parse(zq ? zq.v : "[]") || []).length; } catch (e) { } try { at = rl ? (JSON.parse(rl.v).at || 0) : 0; } catch (e) { } return json({ ok: true, now: Date.now(), at, n }); }
  if (p === "/api/pos/plstats") { if (!me.owner) return json({ ok: false }, 403); return await ppStats(env, q); }
  if (p === "/api/pos/me") { let shop = {}; try { const r = await env.DB.prepare("SELECT v FROM meta WHERE k='posshop'").first(); if (r) shop = JSON.parse(r.v); } catch (e) { } let drivers = [{ n: 1, name: "عبدالملك البنقالي" }, { n: 2, name: "محمد الهندي" }, { n: 3, name: "مالك" }]; try { const dr = await env.DB.prepare("SELECT data FROM docs WHERE col='settings' AND id='dlvdrv'").first(); const L = dr && JSON.parse(dr.data).list; if (Array.isArray(L) && L.length) drivers = L.filter(x => x.n <= 9); } catch (e) { } let cashiers = []; try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='settings' AND id='main'").first(); const L = cr && JSON.parse(cr.data).cashiers; if (Array.isArray(L)) cashiers = L.map(x => String(x || "").trim()).filter(x => x && x !== "مالك").slice(0, 12); } catch (e) { } let cdel = ["أحمد", "عاصف"]; try { const cdr = await env.DB.prepare("SELECT v FROM meta WHERE k='pos_cashiers_del'").first(); const cl = cdr && JSON.parse(cdr.v); if (Array.isArray(cl) && cl.length) cdel = cl.map(x => String(x || "").trim()).filter(Boolean).slice(0, 12); } catch (e) { } return json({ shop, drivers, cashiers, cb: { shop: cashiers, del: cdel }, ok: true, email: me.email, name: me.name || me.email, owner: me.owner, br, brName: B.name, vat: B.vat, day: posDay() }); }
  if (p === "/api/pos/catv") { const c = await posCat(env); return json({ ok: true, at: c.at }); }
  if (p === "/api/pos/cat") {
    const c = await posCat(env), rows = [];
    /* owner 24 Nov: an item that exists only in the delivery company has no shop price — use its delivery price */
    for (const w of c.by.values()) rows.push([String(w[0]), String(w[1] || ""), posSellP(c, w, B)]);
    return json({ ok: true, at: c.at, br, rows });
  }
  if (p === "/api/pos/sale" && req.method === "POST") {
    const o = await req.json().catch(() => ({}));
    const cid = String(o.cid || ""); if (!/^[A-Za-z0-9_-]{8,40}$/.test(cid)) return json({ ok: false, err: "cid" }, 400);
    const at0 = +o.at && Math.abs(Date.now() - o.at) < 3 * 864e5 ? +o.at : Date.now(), day = posDay(at0), col = "posinv/" + day;
    let ex = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(col, cid).first();
    let exCol = col;
    if (!ex && +o.at > 1e12 && +o.at < Date.now() && posDay(+o.at) !== day) { exCol = "posinv/" + posDay(+o.at); ex = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(exCol, cid).first(); }
    if (ex) { const d = JSON.parse(ex.data);
      /* 3 Dec: the receipt was printed with a reserved number (slow network) while the first send was already being saved under the running number — the printed number stays on the invoice (pno) so the paper receipt still finds it */
      const pn = Math.floor(+o.no || 0); if (pn && pn !== d.no && !d.pno && !d.kind) { try { if (await posResvTake(env, me, br, "s", pn, o.dev)) await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.pno',?), v=v+1, at=? WHERE col=? AND id=?").bind(pn, Date.now(), exCol, cid).run(); } catch (e) { } }
      return json({ ok: true, no: d.no, total: d.total, dup: true, zqr: (d.z && d.z.qr) || "" }); }
    /* 3 Dec: the reserved number is checked BEFORE anything trusts it (the offline price and the credit-limit pass belong only to a real reserved number of this device) */
    const rno = o.no ? await posResvTake(env, me, br, "s", o.no, o.dev) : 0;
    const c = await posCat(env), lines = []; let total = 0, pmis = 0;
    for (const l of (Array.isArray(o.lines) ? o.lines.slice(0, 300) : [])) {
      const code = String(l[0] || ""), qty = Math.round((+l[1] || 0) * 1000) / 1000; if (!(qty > 0 && qty < 10000)) continue;
      const w = c.by.get(code); if (!w) return json({ ok: false, err: "item", code }, 400);
      /* 29 Nov: an invoice sold without internet (reserved number) keeps the price printed on its receipt even if the catalogue price changed before it was sent; the owner sees the mark prMis */
      const cp = posSellP(c, w, B), op = posR2(+l[2] || 0), pr = (rno && op > 0 && op <= 5000 && op !== cp) ? op : cp; if (pr !== cp) pmis = 1; const amt = posR2(pr * qty); total = posR2(total + amt);
      lines.push([code, String(w[1] || ""), pr, qty, amt, +w[3] || 0]);
    }
    if (!lines.length) return json({ ok: false, err: "empty" }, 400);
    let lyU = null; try { lyU = await lyPlan(env, c, lines); } catch (e) { lyU = null; }
    if (o.ord) { const okw = await env.DB.prepare("SELECT 1 x FROM docs WHERE col='posord' AND id=?").bind(String(o.ord)).first(); if (!okw) o.ord = ""; }
    let dlv = null, lrow = null, lid = "", dcr = null, dcId = "", dcAny = null;
    if (br === "del" && o.dlv && typeof o.dlv === "object") {
      let fee = posR2(+o.dlv.fee || 0), n = Math.floor(+o.dlv.n || 0), lv = Math.floor(+o.dlv.lv || 0);
      dcId = String(o.dlv.cust || "");
      if (/^c\d{7,12}$/.test(dcId)) { const cw = await env.DB.prepare("SELECT data FROM docs WHERE col='pocust' AND id=?").bind(dcId).first(); if (cw) { const cd = JSON.parse(cw.data); if (!cd.del) dcAny = cd; if (cd.lat != null) { dcr = cd; const cc = posLocCalc(cd.lat, cd.lng); fee = total >= 20 ? cc.fee1 : cc.fee0; lv = cc.lv; } } }
      lid = String(o.dlv.loc || "");
      if (!dcr && /^l[a-f0-9]{20}$/.test(lid)) { const lw = await env.DB.prepare("SELECT data FROM docs WHERE col='poloc' AND id=?").bind(lid).first(); if (lw) { lrow = JSON.parse(lw.data); fee = total >= 20 ? lrow.fee1 : lrow.fee0; lv = lrow.lv; } }
      if (!lrow && !dcr && o.ord) { const ow = await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND id=?").bind(String(o.ord)).first(); if (ow) { const od = JSON.parse(ow.data); if (od.dist === "pickup") fee = 0; else if (od.loc) { const oc = posLocCalc(od.loc.lat, od.loc.lng); fee = total >= 20 ? oc.fee1 : oc.fee0; lv = oc.lv; } else if (!me.owner && String(o.dlv.esc || "").length < 2 && await posStrict(env)) return json({ ok: false, err: "noloc" }, 400); } }
      if (!lrow && !dcr && !o.ord && !me.owner && String(o.dlv.esc || "").length < 2 && await posStrict(env)) return json({ ok: false, err: "noloc" }, 400);
      if (!(fee >= 0 && fee <= 100)) return json({ ok: false, err: "fee" }, 400);
      if (!lrow && !dcr && !o.ord) lv = total >= 20 ? (fee <= 0 ? 1 : fee <= 1 ? 2 : 3) : (fee <= 2 ? 1 : fee <= 3 ? 2 : 3);
      dlv = { fee, n: n >= 1 && n <= 9 ? n : 0, lv: lv >= 1 && lv <= 3 ? lv : 0, name: String(o.dlv.name || "").slice(0, 40) };
      if (fee > 0) total = posR2(total + fee);
    }
    /* owner 24 Nov: «تحويل» (bank transfer) is its own payment — not cash in the drawer, not mada */
    const mode = ["cash", "card", "mix", "tr", "trc", "trk", "all"].includes(o.mode) || o.mode === "aj" ? o.mode : "cash";
    /* owner 24 Nov: «آجل» — sales branch only, an existing customer (Smart Life list) */
    let ajc = ""; if (mode === "aj") { ajc = String(o.cust || "").trim().slice(0, 80); const cl = await posCustList(env); if (!cl.some(x => x[0] === ajc)) return json({ ok: false, err: "cust" }, 400); /* owner 20 Dec: a prepaid customer buys only up to his credit */ if (!rno) { const pc = await ppCredit(env); if (pc.names.includes(ajc) && posR2(total) > Math.max(0, pc.cr[ajc] || 0) + 0.004) return json({ ok: false, err: "ppbal", cust: ajc, left: Math.max(0, pc.cr[ajc] || 0) }, 409); } /* owner 1 Dec: monthly credit limit per customer (meta ajlim); an invoice already printed offline (reserved number) is never refused */ if (!rno) { let lm = {}; try { const lr = await env.DB.prepare("SELECT v FROM meta WHERE k='ajlim'").first(); if (lr) lm = JSON.parse(lr.v) || {}; } catch (e) { } const lim = +lm[ajc]; if (lim > 0) { const us = await env.DB.prepare("SELECT SUM(json_extract(data,'$.aj')) s FROM docs WHERE col>=? AND col<=? AND json_extract(data,'$.cust')=?").bind("posinv/" + day.slice(0, 7) + "-01", "posinv/" + day.slice(0, 7) + "-31", ajc).first(), used = posR2(+(us && us.s) || 0); if (posR2(used + total) > lim) return json({ ok: false, err: "ajlim", cust: ajc }, 409); } } }
    /* owner 2 Dec: «تحويل + نقدي» (trc) / «تحويل + شبكة» (trk) — the transfer part is the receipts' total sent by the POS, the rest is cash or card */
    let cash, card, tr = 0;
    if (mode === "all") { tr = posR2(+o.tr || 0); cash = posR2(+o.cash || 0); card = posR2(total - tr - cash); if (!(tr > 0 && cash > 0 && card > 0)) return json({ ok: false, err: "pay" }, 400); } else if (mode === "trc" || mode === "trk") { tr = posR2(+o.tr || 0); if (!(tr > 0 && tr < total)) return json({ ok: false, err: "pay" }, 400); cash = mode === "trc" ? posR2(total - tr) : 0; card = mode === "trk" ? posR2(total - tr) : 0; }
    else { cash = mode === "cash" ? total : (mode === "card" || mode === "tr" || mode === "aj") ? 0 : posR2(+o.cash || 0); if (!(cash >= 0 && cash <= total)) return json({ ok: false, err: "pay" }, 400); card = (mode === "tr" || mode === "aj") ? 0 : posR2(total - cash); tr = mode === "tr" ? total : 0; }
    if (br === "del" && !dlv && !o.ord && !me.owner && await posStrict(env)) return json({ ok: false, err: "noloc" }, 400);
    const nr = rno ? { v: rno } : await env.DB.prepare("INSERT INTO meta (k,v) VALUES (?, '1') ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+1 RETURNING v").bind("posno_" + br).first();
    const no = +nr.v, vat = B.vat ? posR2(total * 15 / 115) : 0;
    /* owner 29 Nov: the cashier picks his name when the shift opens — the invoice carries that name */
    const shc = await posShiftCur(env, me.email);
    const doc = { no, br, by: me.email, u: (shc && shc.u) || me.name || me.email, day, t: posTime(at0), at: at0, lines, total, vat, cash, card, mode }; if (tr) doc.tr = tr; if (mode === "aj") { doc.aj = total; doc.cust = ajc; }
    if (pmis) doc.prMis = 1;
    if (dlv) doc.dlv = dlv;
    /* owner 28 Nov: sales-branch cash — what the customer handed over (by note) and the change */
    if ((mode === "cash" || mode === "mix") && br === "shop") { if (o.rcx) { doc.rcv = cash; doc.chg = 0; doc.rcx = 1; } else if (o.rc && typeof o.rc === "object") { const RD = [500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.25, 0.05], rc = {}; let sm = 0; for (const d of RD) { const n = Math.floor(+o.rc[d] || 0); if (n > 0 && n < 1000) { rc[d] = n; sm += d * n; } } sm = posR2(sm); if (sm > 0) { doc.rc = rc; doc.rcv = sm; doc.chg = posR2(Math.max(0, sm - cash)); } } }
    if (tr > 0) {
      const xids = String(o.xf || "").split(",").filter(s => /^x[a-f0-9]{20}$/.test(s)).filter((s, i, A) => A.indexOf(s) === i).slice(0, 6); const xrs = [];
      /* 3 Dec: a receipt is taken with one conditional write — two invoices saved at the same moment can never both take the same transfer */
      for (const xid of xids) { const rw = await env.DB.prepare("SELECT data FROM docs WHERE col='postr' AND id=?").bind(xid).first(); if (rw) { const r0 = JSON.parse(rw.data); if (!r0.inv || r0.inv.cid === cid) { const cl = await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.inv',json(?),'$.by',?), v=v+1, at=? WHERE col='postr' AND id=? AND (json_extract(data,'$.inv') IS NULL OR json_extract(data,'$.inv.cid')=?) RETURNING id").bind(JSON.stringify({ day, cid, no, br, total }), me.email, Date.now(), xid, cid).first(); if (cl) xrs.push([xid, r0]); } } }
      const xr = xrs.length ? xrs[0][1] : null;
      if (xr) { const xs = posR2(xrs.reduce((a, z) => a + z[1].amt, 0)); doc.xf = xrs[0][0]; if (xrs.length > 1) doc.xfl = xrs.map(z => z[0]); doc.xfAmt = xs > tr ? tr : xs; if (xs > tr + 0.005) doc.xfRaw = xs; const mis = xs < tr - 0.5; if (mis) { doc.xfMis = 1; for (const [xid] of xrs) await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.mis',1), v=v+1, at=? WHERE col='postr' AND id=?").bind(Date.now(), xid).run(); } }
      else doc.xfBad = me.owner ? "owner" : (xr ? "used" : "none");
    }
    if (lrow) { doc.loc = lid; if (lrow.inv) doc.locDup = 1; }
    /* owner 27 Nov: every delivery invoice carries its customer (name + mobile) */
    if (dcAny) { doc.dc = dcId; doc.cn = String(dcAny.name || "").slice(0, 80); doc.cph = dcAny.phone; }
    if (dlv && !lrow && o.dlv && o.dlv.esc && !me.owner) doc.esc = String(o.dlv.esc).slice(0, 40);
    if (tr > 0 && !doc.xf && o.xesc && !me.owner) doc.xesc = String(o.xesc).slice(0, 40);
    if (shc) doc.sh = shc.id;
    /* owner 27 Nov («الطلبيات اللي خلصها ما تطلع»): an opened order is closed only by an invoice that resembles it; a delivery invoice typed by hand closes the matching order of the last 6 hours by itself */
    let ordId = "", ordBack = "";
    if (o.ord) { try { const ow = await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND id=?").bind(String(o.ord)).first(); if (ow) { const sm = posOrdSim(JSON.parse(ow.data), lines); if (sm.r >= 0.5) ordId = String(o.ord); else { ordBack = String(o.ord); doc.ordMis = ordBack; } } } catch (e) { } }
    else if (br === "del") { try { const f = await posOrdFind(env, lines, at0); if (f) { ordId = f; doc.ordAuto = 1; } } catch (e) { } }
    if (ordId) doc.ord = ordId;
    /* 3 Dec: the invoice is written only if this sale is not saved yet — the same sale arriving twice at the same moment (a slow first send plus the automatic resend) is saved once, signed once and counted once */
    { const wb = await env.DB.batch([env.DB.prepare("INSERT INTO docs (col,id,data,v,at) VALUES (?,?,?,1,?) ON CONFLICT(col,id) DO NOTHING RETURNING id").bind(col, cid, JSON.stringify(doc), Date.now()), env.DB.prepare("DELETE FROM dels WHERE col=? AND id=?").bind(col, cid)]);
      if (!(wb[0] && wb[0].results && wb[0].results.length)) { const e2 = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(col, cid).first(), d2 = e2 ? JSON.parse(e2.data) : doc; if (rno && e2 && d2.no !== rno && !d2.pno) { try { await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.pno',?), v=v+1, at=? WHERE col=? AND id=?").bind(rno, Date.now(), col, cid).run(); } catch (e) { } } return json({ ok: true, no: d2.no, total: d2.total, dup: true, zqr: (d2.z && d2.z.qr) || "" }); } }
    if (lyU) { try { await lyTake(env, lyU); } catch (e) { } }
    if (lrow) { lrow.inv = { day, cid, no, total }; try { await writeDoc(env, "poloc", lid, lrow); } catch (e) { } }
    if (dcAny && !dcr && lrow) { try { await posDcSave(env, dcAny.name, dcAny.phone, lrow, "", me.name || me.email); } catch (e) { } }
    /* owner 24 Nov: shop-branch invoices are signed for ZATCA when saved */
    let zqr = ""; try { const zr = await posZ(env, col, cid, doc); if (zr) zqr = zr.qr; } catch (e) { }
    if (dlv && dlv.n && dlv.lv) { try { await posLvAdd(env, day, dlv.n, dlv.lv); } catch (e) { } }
    if (ordId) { try { await posOrderDone(env, ordId, no, me.email, { br, day, cid, auto: doc.ordAuto ? 1 : 0 }); } catch (e) { } }
    if (ordBack) { try { const bw = await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND id=?").bind(ordBack).first(); if (bw) { const bd = JSON.parse(bw.data); if (bd.st === "taken") { bd.st = "new"; delete bd.by; delete bd.u; bd.misInv = no; await writeDoc(env, "posord", ordBack, bd); } } } catch (e) { } }
    return json({ ok: true, no, total, zqr });
  }
  if (p === "/api/pos/dcust") {
    if (req.method === "POST") {
      const o = await req.json().catch(() => ({})), lid = String(o.loc || ""); let lrow = null;
      if (/^l[a-f0-9]{20}$/.test(lid)) { const lw = await env.DB.prepare("SELECT data FROM docs WHERE col='poloc' AND id=?").bind(lid).first(); if (lw) lrow = JSON.parse(lw.data); }
      if (o.clear) { await posCurSet(env, ""); return json({ ok: true }); }
      /* owner 27 Nov: the cashier edits or deletes a delivery customer; a deleted one is hidden, not erased */
      if (o.del) { const did = String(o.del); if (!/^c\d{6,12}$/.test(did)) return json({ ok: false }, 400); const w = await env.DB.prepare("SELECT data FROM docs WHERE col='pocust' AND id=?").bind(did).first(); if (!w) return json({ ok: false, err: "nf" }); const dd = JSON.parse(w.data); dd.del = 1; dd.delBy = me.name || me.email; dd.delAt = Date.now(); await writeDoc(env, "pocust", did, dd); return json({ ok: true }); }
      const nm = String(o.name || "").trim(); if (nm.length < 2) return json({ ok: false, err: "name" }, 400);
      const r = await posDcSave(env, nm, o.phone, lrow, lrow ? lid : "", me.name || me.email); if (!r) return json({ ok: false, err: "phone" }, 400);
      { const old = String(o.old || ""); if (/^c\d{6,12}$/.test(old) && old !== r.id) { const w = await env.DB.prepare("SELECT data FROM docs WHERE col='pocust' AND id=?").bind(old).first(); if (w) { const od = JSON.parse(w.data); const nw = await env.DB.prepare("SELECT data FROM docs WHERE col='pocust' AND id=?").bind(r.id).first(); if (nw) { const nd = JSON.parse(nw.data); if (nd.lat == null && od.lat != null) { for (const k of ["lat", "lng", "d", "lv", "fee0", "fee1"]) nd[k] = od[k]; delete nd.pend; nd.updAt = Date.now(); } delete nd.del; await writeDoc(env, "pocust", r.id, nd); } od.del = 1; od.movedTo = r.id; od.delBy = me.name || me.email; od.delAt = Date.now(); await writeDoc(env, "pocust", old, od); } } }
      { const nw = await env.DB.prepare("SELECT data FROM docs WHERE col='pocust' AND id=?").bind(r.id).first(); if (nw) { const nd = JSON.parse(nw.data); if (nd.del) { delete nd.del; delete nd.movedTo; await writeDoc(env, "pocust", r.id, nd); } } }
      return json({ ok: true, id: r.id });
    }
    const rows = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='pocust' ORDER BY at DESC LIMIT 3000").all()).results || [], list = [];
    for (const x of rows) { const d = JSON.parse(x.data); if (d.del) continue; list.push({ id: x.id, name: d.name, phone: d.phone, hasLoc: d.lat != null, d: d.d, lv: d.lv, fee0: d.fee0, fee1: d.fee1, upd: d.updAt || d.at, hist: (d.hist || []).length, by: me.owner ? d.by : undefined, lat: me.owner ? d.lat : undefined, lng: me.owner ? d.lng : undefined }); }
    return json({ ok: true, list, cur: await posCurGet(env) });
  }
  if (p === "/api/pos/xfer") {
    const rows = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='postr' ORDER BY at DESC LIMIT 150").all()).results || [], since = Date.now() - 2 * 864e5, list = [];
    for (const x of rows) { const d = JSON.parse(x.data); if (!(d.at > since)) continue; if (d.inv && !me.owner) continue; list.push({ id: x.id, amt: d.amt, at: d.at, t: d.t, sender: d.sender, bank: d.bank, ref: d.ref, free: !d.inv, inv: d.inv ? d.inv.no : null, mis: d.mis ? 1 : 0, cn: d.cn || "", br: d.br || "", warn: d.warn || [] }); }
    const lrows = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='poloc' ORDER BY at DESC LIMIT 60").all()).results || [], locs = [];
    for (const x of lrows) { const d = JSON.parse(x.data); if (d.at < Date.now() - 12 * 36e5) continue; if (d.inv && !me.owner) continue; locs.push({ id: x.id, at: d.at, t: d.t, d: d.d, lv: d.lv, fee0: d.fee0, fee1: d.fee1, lat: d.lat, lng: d.lng, free: !d.inv }); }
    list.sort((a, b) => b.at - a.at); return json({ ok: true, now: Date.now(), locs, strict: await posStrict(env), stale: list.filter(x => x.free && x.at < Date.now() - 72e5).length, list: me.owner ? list.slice(0, 40) : list.filter(x => x.free && x.at > Date.now() - 12 * 36e5) });
  }
  /* owner 2 Dec: the owner deletes a transfer receipt that is not tied to an invoice (wrong or duplicate); it is logged in the red alerts counter */
  if (p === "/api/pos/xfdel" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), id = String(o.id || ""); if (!/^x[a-f0-9]{20}$/.test(id)) return json({ ok: false, err: "id" }, 400);
    const rw = await env.DB.prepare("SELECT data FROM docs WHERE col='postr' AND id=?").bind(id).first(); if (!rw) return json({ ok: false, err: "none" });
    const d = JSON.parse(rw.data); if (d.inv) return json({ ok: false, err: "used" });
    const at = Date.now();
    try { await writeDoc(env, "postrx", id, Object.assign({}, d, { delAt: at, delBy: me.email || "" })); } catch (e) { } /* 2 Dec: a deleted receipt stays archived (image included) for the monthly bank-statement comparison */
    await env.DB.batch([env.DB.prepare("DELETE FROM docs WHERE col='postr' AND id=?").bind(id), env.DB.prepare("INSERT OR REPLACE INTO dels (col,id,at) VALUES (?,?,?)").bind("postr", id, at)]);
    try { await writeDoc(env, "posvoid", ("xd" + id.slice(1, 15) + at.toString(36)).slice(0, 40), { kind: "del", lines: [["", "تحويل محذوف " + (d.amt || 0).toFixed(2) + (d.sender ? " · " + d.sender : "") + (d.t ? " · " + String(d.t).slice(0, 5) : ""), posR2(+d.amt || 0), 1]], amt: posR2(+d.amt || 0), n: 1, u: await posNm(env, me), by: me.email, br: d.br || "shop", day: posDay(at), t: posTime(at), at, seen: false }); } catch (e) { }
    return json({ ok: true });
  }
  /* owner 4 Dec: the home page's «تحويل» square lists the transfer receipts of the chosen period — amount, time, invoice, the name it is registered under (the sender on the receipt), receiver, bank, cashier, warnings */
  if (p === "/api/pos/xflist") {
    if (!me.owner) return json({ ok: false }, 403);
    const re = /^\d{4}-\d{2}-\d{2}$/, f = re.test(q.get("f") || "") ? q.get("f") : posDay(), t = re.test(q.get("t") || "") ? q.get("t") : f;
    const rows = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='postr' ORDER BY at DESC LIMIT 600").all()).results || [], list = [];
    for (const x of rows) {
      const d = JSON.parse(x.data), day = d.day || posDay(d.at || 0); if (day < f || day > t) continue; if (list.length >= 200) break;
      let u = "", cust = d.cn || "";
      if (d.inv && d.inv.cid && d.inv.day) { try { const iv = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("posinv/" + d.inv.day, d.inv.cid).first(); if (iv) { const o = JSON.parse(iv.data); u = o.u || ""; if (!cust) cust = o.cust || ""; } } catch (e) { } }
      list.push({ id: x.id, day, t: d.t || "", amt: d.amt, sender: d.sender || "", receiver: d.receiver || "", bank: d.bank || "", ref: d.ref || "", inv: d.inv ? d.inv.no : null, br: d.inv ? d.inv.br : (d.br || ""), u, cust, mis: d.mis ? 1 : 0, warn: d.warn || [] });
    }
    return json({ ok: true, f, t, list });
  }
  /* owner 6 Dec: the home squares نقدي / شبكة / آجل open their invoices for the chosen period and branch */
  if (p === "/api/pos/paylist") {
    if (!me.owner) return json({ ok: false }, 403);
    const re = /^\d{4}-\d{2}-\d{2}$/, f = re.test(q.get("f") || "") ? q.get("f") : posDay(), t = re.test(q.get("t") || "") ? q.get("t") : f, m = String(q.get("m") || ""), bq = String(q.get("br") || "all");
    if (!["cash", "card", "aj"].includes(m)) return json({ ok: false, err: "m" }, 400);
    const r = (await env.DB.prepare("SELECT data FROM docs WHERE col>=? AND col<=?").bind("posinv/" + f, "posinv/" + t).all()).results || [], list = [];
    for (const x of r) {
      const d = JSON.parse(x.data); if (!d || !d.day || d.day < f || d.day > t) continue; if (bq !== "all" && d.br !== bq) continue;
      const amt = posR2(+d[m] || 0); if (!amt) continue;
      list.push({ no: d.no, day: d.day, t: d.t || "", u: d.u || "", br: d.br || "", amt, total: posR2(+d.total || 0), part: posR2(+d.total || 0) !== amt ? 1 : 0, ret: d.kind === "ret" ? 1 : 0, cust: d.cust || "" });
    }
    list.sort((a, b) => (b.day + b.t).localeCompare(a.day + a.t));
    return json({ ok: true, f, t, list });
  }
  if (p === "/api/pos/xfimg") { const id = String(q.get("id") || ""); if (!/^x[a-f0-9]{20}$/.test(id)) return json({ ok: false }, 400); const r = await getAsset(env, "xf:" + id); return r || json({ ok: false }, 404); }
  if (p === "/api/pos/day") {
    const dq = /^\d{4}-\d{2}-\d{2}$/.test(q.get("d") || "") ? q.get("d") : "", day = dq || posDay(), own = !!me.owner;
    /* owner 3 Dec: the invoice list is never cut at midnight — invoices of a shift that is still open (opened on an earlier day, however old) stay in the list; the day totals stay the calendar day's */
    let sids = [], lod = "";
    if (!dq) { try { let lo = Infinity;
      if (own) { const sr = (await env.DB.prepare("SELECT id, json_extract(data,'$.openAt') o FROM docs WHERE col='posshift' AND json_extract(data,'$.st')='open'").all()).results || []; for (const x of sr) { sids.push(x.id); lo = Math.min(lo, +x.o || Infinity); } }
      else if (sc0) { sids.push(sc0.id); lo = +sc0.openAt || Infinity; }
      if (sids.length && isFinite(lo) && posDay(lo) < day) lod = posDay(lo); else sids = [];
    } catch (e) { sids = []; lod = ""; } }
    const W1 = "col=?" + (own ? "" : " AND json_extract(data,'$.by')=?"), A1 = own ? ["posinv/" + day] : ["posinv/" + day, me.email];
    const W2 = "col>=? AND col<? AND json_extract(data,'$.sh') IN (" + sids.map(() => "?").join(",") + ")" + (own ? "" : " AND json_extract(data,'$.by')=?"), A2 = ["posinv/" + lod, "posinv/" + day].concat(sids, own ? [] : [me.email]);
    /* owner 3 Dec: the POS asks for this list every few seconds — a cheap stamp (count, last write, size) is compared first, and the invoices are read and sent again only when something changed */
    let stamp = "";
    if (!dq) { try { const ST = "SELECT count(*) c, coalesce(max(at),0) m, coalesce(sum(length(data)),0) s FROM docs WHERE ";
      const rs = await env.DB.batch([env.DB.prepare(ST + W1).bind(...A1)].concat(lod ? [env.DB.prepare(ST + W2).bind(...A2)] : []));
      const a = (rs[0].results || [])[0] || {}, b = lod ? ((rs[1].results || [])[0] || {}) : null;
      stamp = [day, own ? 1 : 0, a.c, a.m, a.s, lod, b ? b.c + "." + b.m + "." + b.s : "", sids.join(".")].join("|");
      if (q.get("v") && q.get("v") === stamp) return json({ ok: true, same: 1, v: stamp, day });
    } catch (e) { stamp = ""; } }
    const r = (await env.DB.prepare("SELECT data FROM docs WHERE " + W1).bind(...A1).all()).results || [];
    const L = r.map(x => JSON.parse(x.data)); let LX = L;
    if (lod) { try { const xr = (await env.DB.prepare("SELECT data FROM docs WHERE " + W2).bind(...A2).all()).results || []; LX = L.concat(xr.map(x => JSON.parse(x.data))); } catch (e) { } }
    const sum = {}; for (const k of Object.keys(POS_BR)) sum[k] = { n: 0, total: 0, cash: 0, card: 0, vat: 0 };
    for (const d of L) { const s = sum[d.br] || (sum[d.br] = { n: 0, total: 0, cash: 0, card: 0, vat: 0 }); if (d.kind === "ret") s.rn = (s.rn || 0) + 1; else s.n++; s.total = posR2(s.total + d.total); s.cash = posR2(s.cash + d.cash); s.card = posR2(s.card + d.card); s.tr = posR2((s.tr || 0) + (d.tr || 0)); s.aj = posR2((s.aj || 0) + (d.aj || 0)); s.vat = posR2(s.vat + (d.vat || 0)); }
    LX.sort((a, b) => b.at - a.at);
    const full = q.get("full") === "1", lite = q.get("lite") === "1";
    /* owner 3 Dec: «lite» is the POS screen's list (no item lines, no signature block — a fifth of the size); the owner's day reports (a date + full) are never cut at 500 invoices */
    return json({ ok: true, day, sum, v: stamp, inv: LX.slice(0, lite ? 3000 : full ? (dq && own ? 5000 : 500) : 30).map(d => lite ? { kind: d.kind, refNo: d.refNo, no: d.no, pno: d.pno, br: d.br, u: d.u, t: d.t, at: d.at, day: d.day, total: d.total, cash: d.cash, card: d.card, tr: d.tr || 0, aj: d.aj || 0, cust: d.cust || "", mode: d.mode, xf: d.xf, xfl: d.xfl, xfAmt: d.xfAmt, sh: d.sh } : full ? d : { kind: d.kind, refNo: d.refNo, no: d.no, br: d.br, u: d.u, t: d.t, total: d.total, cash: d.cash, card: d.card, tr: d.tr || 0, aj: d.aj || 0, cust: d.cust || "", mode: d.mode, lines: d.lines.map(l => [l[1], l[2], l[3], l[4]]), vat: d.vat }) });
  }
  if (p === "/api/pos/custs") { let lm = {}; try { const lr = await env.DB.prepare("SELECT v FROM meta WHERE k='ajlim'").first(); if (lr) lm = JSON.parse(lr.v) || {}; } catch (e) { } const ym = posDay(Date.now()).slice(0, 7), ov = {}, rm = {}; for (const k of Object.keys(lm)) { if (!(+lm[k] > 0)) continue; const us = await env.DB.prepare("SELECT SUM(json_extract(data,'$.aj')) s FROM docs WHERE col>=? AND col<=? AND json_extract(data,'$.cust')=?").bind("posinv/" + ym + "-01", "posinv/" + ym + "-31", k).first(); const u2 = posR2(+(us && us.s) || 0); if (u2 >= +lm[k]) ov[k] = 1; else rm[k] = posR2(+lm[k] - u2); } const pcc = await ppCredit(env); return json({ ok: true, list: (await posCustList(env)).map(x => pcc.names.includes(x[0]) ? [x[0], 0, Math.max(0, pcc.cr[x[0]] || 0), 1] : ov[x[0]] ? [x[0], 1] : rm[x[0]] != null ? [x[0], 0, rm[x[0]]] : [x[0]]) }); }
  if (p === "/api/pos/users") return await posUsersApi(env, req, me);
  if (p === "/api/pos/range") return await posRange(env, me, q);
  if (p === "/api/pos/branches") {
    if (!me.owner) return json({ ok: false }, 403);
    const map = await posBrMap(env);
    if (req.method === "POST") {
      const o = await req.json().catch(() => ({})), em = String(o.email || "").toLowerCase();
      if (!POS_BR[o.br] || !(await userOf(env, em))) return json({ ok: false, err: "bad" }, 400);
      map[em] = o.br; await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('posbranch',?)").bind(JSON.stringify(map)).run();
      return json({ ok: true, map });
    }
    const us = (await env.DB.prepare("SELECT email,name FROM users ORDER BY at").all()).results || [];
    return json({ ok: true, owner: OWNER, users: us, map });
  }
  return json({ ok: false, err: "nf" }, 404);
}

async function posUsers(env) { const r = await env.DB.prepare("SELECT v FROM meta WHERE k='posuser'").first(); try { return r ? JSON.parse(r.v) : {}; } catch (e) { return {}; } }
/* owner 24 Nov: user names may be typed with spaces and with any alef/yaa/taa-marbuta form («عاصف توصيل», «احمد توصيل») */
const posUnNorm = u => String(u || "").replace(/\s+/g, "").toLowerCase().replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[\u064B-\u0652\u0640]/g, "");
async function posUserEmail(env, u) { const m = await posUsers(env), k = posUnNorm(u); if (m[k]) return m[k]; for (const x of Object.keys(m)) if (posUnNorm(x) === k) return m[x]; return ""; }
async function posUsersApi(env, req, me) {
  if (!me.owner) return json({ ok: false }, 403);
  const um = await posUsers(env), bm = await posBrMap(env);
  const unOf = em => Object.keys(um).find(k => um[k] === em) || "";
  if (req.method === "POST") {
    const o = await req.json().catch(() => ({}));
    /* owner 1 Jan («طيب سوها ابنها»): «إعادة تعيين الرقم» — the owner clears a POS account's secret number; its holder chooses a new one himself at his next sign-in (3 days), nobody types it for him */
    if (o.reset) { const em = String(o.email || "").trim().toLowerCase(); if ((!/@pos\.taiba$/.test(em) && em !== STAFF_EMAIL) || OWNERS.includes(em) || !(await userOf(env, em))) return json({ ok: false, err: "nouser" }); const t0 = Date.now(); await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + em, JSON.stringify({ reset: t0, at: t0 })).run(); return json({ ok: true }); }
    let email = String(o.email || "").trim().toLowerCase(); const un = String(o.username || "").replace(/\s+/g, "").toLowerCase(), name = String(o.name || "").trim().slice(0, 80), pw = String(o.pw || ""), br = o.br;
    if (!/^[a-z0-9._\u0621-\u064A\u0660-\u0669]{3,20}$/.test(un)) return json({ ok: false, err: "un" });
    if (!POS_BR[br]) return json({ ok: false, err: "br" });
    if (!email) { email = un + "@pos.taiba"; if (await userOf(env, email)) return json({ ok: false, err: "taken" }); if (!name) return json({ ok: false, err: "name" }); if (!pw) return json({ ok: false, err: "pw" }); }
    else if (!(await userOf(env, email))) return json({ ok: false, err: "nouser" });
    { const kn = posUnNorm(un), cl = Object.keys(um).find(k => posUnNorm(k) === kn); if (cl && um[cl] !== email) return json({ ok: false, err: "taken" }); }
    if (pw && !PIN_RULE.test(pw)) return json({ ok: false, err: "rule" });
    if (!OWNERS.includes(email)) {
      if (!(await userOf(env, email))) await env.DB.prepare("INSERT INTO users (email,uid,name,at) VALUES (?,?,?,?)").bind(email, STAFF_UID, name, Date.now()).run();
      else if (name) await env.DB.prepare("UPDATE users SET name=? WHERE email=?").bind(name, email).run();
    }
    for (const k of Object.keys(um)) if (um[k] === email) delete um[k];
    um[un] = email; bm[email] = br;
    const B = [env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('posuser',?)").bind(JSON.stringify(um)), env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('posbranch',?)").bind(JSON.stringify(bm))];
    if (pw) { const salt = rnd().slice(0, 16); B.push(env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + email, JSON.stringify({ salt, h: await pinHash(email, pw, salt), at: Date.now() }))); }
    await env.DB.batch(B);
    return json({ ok: true });
  }
  const us = (await env.DB.prepare("SELECT email,name FROM users ORDER BY at").all()).results || [];
  const L = [{ email: OWNER, name: "صاحب المحل" }].concat(us.filter(u => u.email !== OWNER)).map(u => ({ email: u.email, name: u.name || "", username: unOf(u.email), br: POS_BR[bm[u.email]] ? bm[u.email] : "shop" }));
  { const pr = (await env.DB.prepare("SELECT k FROM meta WHERE k LIKE 'pin_%@pos.taiba' AND json_extract(v,'$.reset')>?").bind(Date.now() - 3 * 864e5).all()).results || []; const RS = new Set(pr.map(x => x.k.slice(4))); for (const u of L) if (RS.has(u.email)) u.rs = 1;
    /* the cashier ledger account (shop e-mail): listed so the owner can reset its number too */
    const sp = await pinGet(env, STAFF_EMAIL); L.push({ email: STAFF_EMAIL, name: "دفتر الكاشير (إيميل المحل)", username: "", br: "shop", led: 1, rs: sp && sp.reset > Date.now() - 864e5 ? 1 : 0 }); }
  return json({ ok: true, users: L });
}

/* owner 24 Nov: offline selling — the laptop reserves invoice numbers while online and uses them when the internet is cut */
async function posZ(env, col, cid, doc) {
  const big = +doc.no >= 100000 || +doc.refNo >= 100000; if (!big) return await ZATCA.zSign(env, col, cid, doc);
  const L = "ABCDEGHIJKLMNOPQSTUVWXYZ", f = n => +n >= 100000 ? L.charAt(Math.floor(n / 100000) - 1) + (n % 100000) : n;
  const zd = Object.assign({}, doc, { no: f(doc.no) }); if (doc.refNo != null) zd.refNo = f(doc.refNo);
  let r = null; try { r = await ZATCA.zSign(env, col, cid, zd); } finally { if (zd.z) { doc.z = zd.z; await env.DB.prepare("UPDATE docs SET data=? WHERE col=? AND id=?").bind(JSON.stringify(doc), col, cid).run(); } }
  return r;
}
/* owner 24 Nov: invoice numbers — online every device takes the next number of one running series; offline each device (shop branch) uses its own lettered series, reserved while online */
async function posResvTake(env, me, br, k, no, dev) {
  no = Math.floor(+no || 0); if (!no) return 0;
  dev = String(dev || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
  const key = (br === "shop" && dev.length >= 8) ? "posresv_" + k + "_dev_" + dev : "posresv_" + k + "_" + me.email, r = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(key).first();
  let L = []; try { L = r ? JSON.parse(r.v) : []; } catch (e) { }
  if (!L.some(x => no >= x[0] && no <= x[1])) return 0;
  const used = await env.DB.prepare("SELECT 1 FROM docs WHERE col >= 'posinv/' AND col < 'posinv0' AND json_extract(data,'$.no')=? AND json_extract(data,'$.br')=? AND " + (k === "r" ? "json_extract(data,'$.kind')='ret'" : "json_extract(data,'$.kind') IS NULL") + " LIMIT 1").bind(no, br).first();
  return used ? 0 : no;
}
async function posResvApi(env, req, me, br) {
  const o = await req.json().catch(() => ({})), k = o.k === "r" ? "r" : "s", n = Math.max(1, Math.min(50, Math.floor(+o.n || 20)));
  const dev = String(o.dev || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
  if (br === "shop" && dev.length >= 8) {
    const ik = "posdevi_shop_" + dev, ir = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(ik).first();
    let idx = ir ? +ir.v : 0;
    if (!idx) {
      const dn = await env.DB.prepare("INSERT INTO meta (k,v) VALUES ('posdevn_shop','1') ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+1 RETURNING v").first();
      idx = +dn.v; if (idx > 24) return json({ ok: false, err: "dev" }, 400);
      await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(ik, String(idx)).run();
    }
    const nr = await env.DB.prepare("INSERT INTO meta (k,v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+? RETURNING v").bind("posoff_" + k + "_shop_" + idx, String(n), n).first();
    const to = +nr.v, from = to - n + 1, key = "posresv_" + k + "_dev_" + dev, r = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(key).first();
    let L = []; try { L = r ? JSON.parse(r.v) : []; } catch (e) { }
    L.push([idx * 100000 + from, idx * 100000 + to]); L = L.slice(-8);
    await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(key, JSON.stringify(L)).run();
    return json({ ok: true, k, from: idx * 100000 + from, to: idx * 100000 + to, br, idx });
  }
  const nr = await env.DB.prepare("INSERT INTO meta (k,v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+? RETURNING v").bind((k === "r" ? "posret_" : "posno_") + br, String(n), n).first();
  const to = +nr.v, from = to - n + 1, key = "posresv_" + k + "_" + me.email, r = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(key).first();
  let L = []; try { L = r ? JSON.parse(r.v) : []; } catch (e) { }
  L.push([from, to]); L = L.slice(-8);
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(key, JSON.stringify(L)).run();
  return json({ ok: true, k, from, to, br });
}
async function posRetApi(env, req, me, p, q, br, B) {
  if (p === "/api/pos/resv" && req.method === "POST") return await posResvApi(env, req, me, br);
  /* owner 24 Nov: anything taken off a sale before it is saved (a line deleted, a quantity lowered, the basket emptied) is logged; the owner sees a red counter until he marks each «شفته» */
  if (p === "/api/pos/void" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), cid = String(o.cid || ""); if (!/^[A-Za-z0-9_-]{8,40}$/.test(cid)) return json({ ok: false, err: "cid" }, 400);
    const ex = await env.DB.prepare("SELECT 1 FROM docs WHERE col='posvoid' AND id=?").bind(cid).first(); if (ex) return json({ ok: true, dup: true });
    const lines = (Array.isArray(o.lines) ? o.lines.slice(0, 200) : []).map(l => [String(l[0] || "").slice(0, 40), String(l[1] || "").slice(0, 120), posR2(+l[2] || 0), Math.round((+l[3] || 0) * 1000) / 1000]).filter(l => l[3] > 0);
    if (!lines.length) return json({ ok: false, err: "empty" });
    const at = +o.at && Math.abs(Date.now() - o.at) < 3 * 864e5 ? +o.at : Date.now(), kind = ["del", "dec", "clr"].includes(o.kind) ? o.kind : "del";
    const amt = posR2(lines.reduce((s, l) => s + l[2] * l[3], 0));
    await writeDoc(env, "posvoid", cid, { kind, lines, amt, n: lines.length, u: await posNm(env, me), by: me.email, br, day: posDay(at), t: posTime(at), at, seen: false });
    return json({ ok: true });
  }
  /* owner 29 Nov: a barcode the POS does not know but الجرد has as a new item — its name comes from the stocktake, the cashier types only the price */
  if (p === "/api/pos/jnew") { const cd = String(q.get("code") || "").trim().slice(0, 40); if (!cd) return json({ ok: true }); const cur = await jdCur(env); if (!cur) return json({ ok: true }); const r = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("jardc/" + cur.id, cd).first(); if (!r) return json({ ok: true }); const x = JSON.parse(r.data); return json({ ok: true, name: String(x.rn || x.name || ""), p: +x.p || 0 }); }
  /* owner 25 Nov: the cashier changes an item's name/price or adds an unknown item right from the POS; applies at once, is logged, and the owner sees a red counter */
  if (p === "/api/pos/item" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), code = String(o.code || "").trim();
    if (!/^[A-Za-z0-9._-]{1,40}$/.test(code)) return json({ ok: false, err: "code" }, 400);
    const nm = o.name == null ? null : String(o.name).replace(/\s+/g, " ").trim().slice(0, 80), pr = o.price == null || o.price === "" ? null : posR2(+o.price);
    if (nm !== null && nm.length < 2) return json({ ok: false, err: "name" }, 400);
    if (pr !== null && !(pr > 0 && pr <= 5000)) return json({ ok: false, err: "price" }, 400);
    const c = await posCat(env), w = c.by.get(code), now = Date.now();
    const nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = { m: {} }; try { if (nr) no = JSON.parse(nr.data); } catch (e) { } no.m = no.m || {}; no.p = no.p || {}; no.n = no.n || {}; no.pb = no.pb || {};
    const logs = [];
    if (o.nw && !w) {
      if (nm === null || pr === null) return json({ ok: false, err: "fields" }, 400);
      no.n[code] = [code, nm, pr, 0, 0, 0, pr]; logs.push({ k: "new", n1: nm, p1: pr });
      /* owner 29 Nov: the same item waiting in الجرد without a price takes this price (it leaves the red list) */
      try { const cur = await jdCur(env); if (cur) { const r = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("jardc/" + cur.id, code).first(); if (r) { const x = JSON.parse(r.data); if (x.nw && !(+x.p > 0)) { x.p = pr; x.pBy = me.email || ""; x.pAt = now; x.pSrc = "pos"; await writeDoc(env, "jardc/" + cur.id, code, x); } } } } catch (e) { }
    } else {
      if (!w) return json({ ok: false, err: "item" }, 400); if (nm === null && pr === null) return json({ ok: false, err: "fields" }, 400);
      if (pr !== null && pr !== +w[2]) { logs.push({ k: "price", n0: String(w[1] || ""), p0: +w[2] || 0, p1: pr }); if (no.p[code] === undefined || +w[2] !== +no.p[code]) { if (no.n[code]) delete no.pb[code]; else no.pb[code] = +w[2]; } no.p[code] = pr; if (no.n[code]) no.n[code][2] = no.n[code][6] = pr; }
      if (nm !== null && nm !== String(w[1] || "")) { logs.push({ k: "name", n0: String(w[1] || ""), n1: nm }); no.m[code] = nm; if (no.n[code]) no.n[code][1] = nm; }
    }
    /* owner 30 Nov: priced from الجرد an item that already exists in the POS -> it leaves the red list (was refused as "exists") */
    if (o.nw && w) { try { const cur = await jdCur(env); if (cur) { const r = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("jardc/" + cur.id, code).first(); if (r) { const x = JSON.parse(r.data); if (x.nw && !(+x.p > 0)) { x.p = pr !== null ? pr : (+w[2] || 0); x.pBy = me.email || ""; x.pAt = now; x.pSrc = "pos"; await writeDoc(env, "jardc/" + cur.id, code, x); } } } } catch (e) { } }
    if (!logs.length) return json({ ok: true, same: true });
    no.at = now; await writeDoc(env, "posnm", "main", no); POSCAT = null;
    const lnm = await posNm(env, me); let i = 0; for (const L of logs) await writeDoc(env, "positem", "e" + now.toString(36) + (i++) + Math.random().toString(36).slice(2, 5), Object.assign({ code, u: lnm, by: me.email, br, day: posDay(now), t: posTime(now), at: now, seen: false }, L));
    const c2 = await posCat(env), w2 = c2.by.get(code);
    return json({ ok: true, row: [code, String(w2[1] || ""), +w2[2] || 0] });
  }
  if (p === "/api/pos/itemlog") {
    if (!me.owner) return json({ ok: false }, 403);
    const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='positem' AND at>? ORDER BY at DESC LIMIT 200").bind(Date.now() - 14 * 864e5).all()).results || [];
    const L = r.map(x => Object.assign(JSON.parse(x.data), { id: x.id }));
    return json({ ok: true, unseen: L.filter(x => !x.seen).length, list: L });
  }
  /* owner 9 Dec: «أرجعه» — the owner takes back an item a cashier added (it leaves the POS catalogue and any wholesale link); the log line stays */
  if (p === "/api/pos/itemlog/undo" && req.method === "POST") {
    if (!me.owner) return json({ ok: false }, 403);
    const o = await req.json().catch(() => ({})), id = String(o.id || ""), x = await env.DB.prepare("SELECT data FROM docs WHERE col='positem' AND id=?").bind(id).first(); if (!x) return json({ ok: false, err: "nf" });
    const d = JSON.parse(x.data); if (d.k !== "new" || !d.code) return json({ ok: false, err: "kind" }); const code = String(d.code);
    const nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = {}; try { if (nr) no = JSON.parse(nr.data); } catch (e) { } no.n = no.n || {};
    if (!no.n[code]) return json({ ok: false, err: "notnew" });
    delete no.n[code]; if (no.m) delete no.m[code]; if (no.p) delete no.p[code]; if (no.pb) delete no.pb[code]; no.at = Date.now(); await writeDoc(env, "posnm", "main", no);
    try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(); if (cr) { const doc = JSON.parse(cr.data), n0 = (doc.pairs || []).length; doc.pairs = (doc.pairs || []).filter(q => String(q.cc) !== code); if (doc.pairs.length !== n0) { doc.at = Date.now(); await writeDoc(env, "stockq", "car", doc); } } } catch (e) { }
    POSCAT = null; d.seen = true; d.seenAt = Date.now(); d.undone = true; await writeDoc(env, "positem", id, d);
    return json({ ok: true });
  }
  if (p === "/api/pos/itemlog/seen" && req.method === "POST") {
    if (!me.owner) return json({ ok: false }, 403);
    const o = await req.json().catch(() => ({})), ids = o.all ? (((await env.DB.prepare("SELECT id FROM docs WHERE col='positem' AND json_extract(data,'$.seen')=0").all()).results) || []).map(x => x.id) : [String(o.id || "")];
    for (const id of ids) { const x = await env.DB.prepare("SELECT data FROM docs WHERE col='positem' AND id=?").bind(id).first(); if (!x) continue; const d = JSON.parse(x.data); d.seen = true; d.seenAt = Date.now(); await writeDoc(env, "positem", id, d); }
    return json({ ok: true, n: ids.length });
  }
  if (p === "/api/pos/voids") {
    if (!me.owner) return json({ ok: false }, 403);
    const since = Date.now() - 7 * 864e5;
    const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posvoid' AND at>? ORDER BY at DESC LIMIT 200").bind(since).all()).results || [];
    const L = r.map(x => Object.assign(JSON.parse(x.data), { id: x.id }));
    return json({ ok: true, unseen: L.filter(x => !x.seen).length, list: L });
  }
  if (p === "/api/pos/voids/seen" && req.method === "POST") {
    if (!me.owner) return json({ ok: false }, 403);
    const o = await req.json().catch(() => ({})), ids = o.all ? (((await env.DB.prepare("SELECT id FROM docs WHERE col='posvoid' AND json_extract(data,'$.seen')=0").all()).results) || []).map(x => x.id) : [String(o.id || "")];
    for (const id of ids) { const x = await env.DB.prepare("SELECT data FROM docs WHERE col='posvoid' AND id=?").bind(id).first(); if (!x) continue; const d = JSON.parse(x.data); d.seen = true; d.seenAt = Date.now(); await writeDoc(env, "posvoid", id, d); }
    return json({ ok: true, n: ids.length });
  }
  const sold = async (no) => {
    const r = await env.DB.prepare("SELECT id,data FROM docs WHERE col >= 'posinv/' AND col < 'posinv0' AND json_extract(data,'$.no')=? AND json_extract(data,'$.br')=? AND json_extract(data,'$.kind') IS NULL ORDER BY at DESC LIMIT 1").bind(no, br).first();
    /* 3 Dec: a receipt printed with a reserved number whose invoice was saved under the running number is found by its printed number */
    if (!r && no) r = await env.DB.prepare("SELECT id,data FROM docs WHERE col >= 'posinv/' AND col < 'posinv0' AND json_extract(data,'$.pno')=? AND json_extract(data,'$.br')=? AND json_extract(data,'$.kind') IS NULL ORDER BY at DESC LIMIT 1").bind(no, br).first();
    if (!r) return null;
    const inv = JSON.parse(r.data); inv.cid = r.id;
    const rr = (await env.DB.prepare("SELECT data FROM docs WHERE col >= 'posinv/' AND col < 'posinv0' AND json_extract(data,'$.kind')='ret' AND json_extract(data,'$.ref')=?").bind(r.id).all()).results || [];
    const back = {}; let feeBack = 0; for (const x of rr) { const dx = JSON.parse(x.data); feeBack += +dx.fee || 0; for (const l of dx.lines) back[l[0]] = Math.round(((back[l[0]] || 0) + Math.abs(l[3])) * 1000) / 1000; }
    return { inv, back, feeBack };
  };
  /* 20 Dec (owner): a customer with no receipt — find the sale by date range, amount and/or item name (this branch only, newest first, never more than 40) */
  if (p === "/api/pos/find") {
    const re = /^\d{4}-\d{2}-\d{2}$/, t0 = re.test(q.get("t") || "") ? q.get("t") : posDay(), f0 = re.test(q.get("f") || "") ? q.get("f") : posDay(Date.now() - 30 * 864e5);
    const amt = q.get("amt") ? posR2(+q.get("amt")) : 0, nm = String(q.get("q") || "").trim().slice(0, 40).toLowerCase();
    if (!amt && !nm && !q.get("f") && !q.get("t")) return json({ ok: false, err: "empty" });
    const rows = (await env.DB.prepare("SELECT data FROM docs WHERE col>=? AND col<=? AND json_extract(data,'$.br')=? AND json_extract(data,'$.kind') IS NULL ORDER BY at DESC LIMIT 400").bind("posinv/" + f0, "posinv/" + t0, br).all()).results || [];
    const out = [];
    for (const r of rows) { const d = JSON.parse(r.data); if (amt && Math.abs((+d.total || 0) - amt) > 0.011) continue; if (nm && !d.lines.some(l => String(l[1] || "").toLowerCase().includes(nm))) continue; out.push({ no: d.no, day: d.day, t: d.t, u: d.u, total: d.total, n: d.lines.length, nm: d.lines.slice(0, 2).map(l => l[1]) }); if (out.length >= 40) break; }
    return json({ ok: true, list: out });
  }
  if (p === "/api/pos/inv") {
    const no = Math.floor(+q.get("no") || 0); if (!no) return json({ ok: false, err: "no" });
    const s = await sold(no); if (!s) return json({ ok: false, err: "nf" });
    const d = s.inv;
    return json({ ok: true, inv: { cid: d.cid, no: d.no, day: d.day, t: d.t, u: d.u, total: d.total, mode: d.mode, cash: d.cash, card: d.card, fee: +(d.dlv && d.dlv.fee) || 0, feeBack: s.feeBack || 0, lines: d.lines.map(l => ({ c: l[0], n: l[1], p: l[2], q: l[3], back: s.back[l[0]] || 0 })) } });
  }
  /* owner 2 Dec: any cashier changes how an invoice was paid (cash / card / transfer, or split) while the shift it belongs to is still open (owner: any invoice); a transfer part needs real receipts not used before whose total matches it; every change is kept on the invoice and shows to the owner in the red counter */
  if (p === "/api/pos/invpay" && req.method === "POST") {
    const o = await req.json().catch(() => ({})); const s = await sold(Math.floor(+o.no || 0)); if (!s) return json({ ok: false, err: "nf" });
    const d = s.inv, cid = d.cid; delete d.cid; const col = "posinv/" + d.day;
    if (d.mode === "aj") return json({ ok: false, err: "aj" });
    if (Object.keys(s.back).length || s.feeBack) return json({ ok: false, err: "ret" });
    const shc = await posShiftCur(env, me.email);
    if (!me.owner) { const sw = d.sh ? await env.DB.prepare("SELECT data FROM docs WHERE col='posshift' AND id=?").bind(d.sh).first() : null; let sd = sw ? JSON.parse(sw.data) : null; if (!d.sh && d.by) { const rs = await env.DB.prepare("SELECT data FROM docs WHERE col='posshift' AND json_extract(data,'$.by')=? AND json_extract(data,'$.day')=? AND json_extract(data,'$.br')=?").bind(d.by, d.day, d.br || "shop").all(); for (const r of (rs.results || [])) { const x = JSON.parse(r.data); if (["open", "joined"].includes(x.st)) { sd = x; break; } } } if (!sd || !["open", "joined"].includes(sd.st)) return json({ ok: false, err: "closed" }); }
    const total = posR2(+d.total || 0), M = String(o.mode || ""), part = posR2(+o.part || 0);
    if (!["cash", "card", "tr", "mix", "trc", "trk", "all"].includes(M)) return json({ ok: false, err: "mode" });
    let cash = 0, card = 0, tr = 0;
    if (M === "cash") cash = total; else if (M === "card") card = total; else if (M === "tr") tr = total;
    else if (M === "all") { cash = posR2(+o.cash || 0); tr = posR2(+o.tr || 0); card = posR2(total - cash - tr); if (!(cash > 0 && tr > 0 && card > 0)) return json({ ok: false, err: "part" }); } else { if (!(part > 0 && part < total)) return json({ ok: false, err: "part" }); if (M === "mix") { cash = part; card = posR2(total - part); } else { tr = part; if (M === "trc") cash = posR2(total - part); else card = posR2(total - part); } }
    const xrs = [];
    if (tr > 0) {
      const xids = String(o.xf || "").split(",").filter(z => /^x[a-f0-9]{20}$/.test(z)).filter((z, i, A) => A.indexOf(z) === i).slice(0, 6);
      for (const xid of xids) { const rw = await env.DB.prepare("SELECT data FROM docs WHERE col='postr' AND id=?").bind(xid).first(); if (!rw) return json({ ok: false, err: "xf" }); const r0 = JSON.parse(rw.data); if (r0.inv && r0.inv.cid !== cid) return json({ ok: false, err: "used" }); xrs.push([xid, r0]); }
      if (!xrs.length && !me.owner) return json({ ok: false, err: "noxf" });
      const xs = posR2(xrs.reduce((a, z) => a + (+z[1].amt || 0), 0)); if (xrs.length && xs < tr - 0.5) return json({ ok: false, err: "xamt", xs });
    }
    const old = { mode: d.mode, cash: +d.cash || 0, card: +d.card || 0, tr: +d.tr || 0 }, oldX = d.xfl && d.xfl.length ? d.xfl : (d.xf ? [d.xf] : []), newX = xrs.map(z => z[0]);
    /* 3 Dec: the new receipts are taken first, each with one conditional write (never shared with another invoice); if one is gone the ones just taken are released and nothing changes */
    { const got = []; for (const [xid] of xrs) { const cl = await env.DB.prepare("UPDATE docs SET data=json_remove(json_set(data,'$.inv',json(?),'$.by',?),'$.mis'), v=v+1, at=? WHERE col='postr' AND id=? AND (json_extract(data,'$.inv') IS NULL OR json_extract(data,'$.inv.cid')=?) RETURNING id").bind(JSON.stringify({ day: d.day, cid, no: d.no, br: d.br, total }), me.email, Date.now(), xid, cid).first();
        if (!cl) { for (const g of got) if (!oldX.includes(g)) await env.DB.prepare("UPDATE docs SET data=json_remove(data,'$.inv','$.mis'), v=v+1, at=? WHERE col='postr' AND id=? AND json_extract(data,'$.inv.cid')=?").bind(Date.now(), g, cid).run(); return json({ ok: false, err: "used" }); } got.push(xid); } }
    for (const xid of oldX) if (!newX.includes(xid)) await env.DB.prepare("UPDATE docs SET data=json_remove(data,'$.inv','$.mis'), v=v+1, at=? WHERE col='postr' AND id=? AND json_extract(data,'$.inv.cid')=?").bind(Date.now(), xid, cid).run();
    d.mode = M; d.cash = cash; d.card = card; if (tr) d.tr = tr; else delete d.tr;
    delete d.xf; delete d.xfl; delete d.xfAmt; delete d.xfRaw; delete d.xfMis; delete d.xfBad; delete d.xesc;
    if (xrs.length) { d.xf = newX[0]; if (newX.length > 1) d.xfl = newX; { const xs2 = posR2(xrs.reduce((a, z) => a + (+z[1].amt || 0), 0)); d.xfAmt = xs2 > tr ? tr : xs2; if (xs2 > tr + 0.005) d.xfRaw = xs2; } } else if (tr) d.xfBad = "owner";
    if (!cash) { delete d.rc; delete d.rcv; delete d.chg; delete d.rcx; }
    const at = Date.now(), un = (shc && shc.u) || me.name || me.email, ML = { cash: "نقدي", card: "شبكة", tr: "تحويل", mix: "نقدي + شبكة", trc: "تحويل + نقدي", trk: "تحويل + شبكة", all: "نقدي + شبكة + تحويل", aj: "آجل" };
    d.payEd = (Array.isArray(d.payEd) ? d.payEd : []).concat([{ at, by: me.email, u: un, from: old, to: { mode: M, cash, card, tr } }]).slice(-10);
    await writeDoc(env, col, cid, d);
    try { await writeDoc(env, "posvoid", ("pe" + cid.slice(0, 12) + at.toString(36)).slice(0, 40), { kind: "pay", lines: [["", "فاتورة " + d.no + " (" + (d.u || "") + "): " + (ML[old.mode] || old.mode) + " ← " + (ML[M] || M), total, 1]], amt: total, n: 1, u: un, by: me.email, br: d.br || "shop", day: posDay(at), t: posTime(at), at, seen: false }); } catch (e) { }
    return json({ ok: true, inv: { no: d.no, mode: M, cash, card, tr } });
  }
  if (p === "/api/pos/ret" && req.method === "POST") {
    const o = await req.json().catch(() => ({}));
    const cid = String(o.cid || ""); if (!/^[A-Za-z0-9_-]{8,40}$/.test(cid)) return json({ ok: false, err: "cid" }, 400);
    const at0 = +o.at && Math.abs(Date.now() - o.at) < 3 * 864e5 ? +o.at : Date.now(), day = posDay(at0), col = "posinv/" + day;
    const ex = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(col, cid).first();
    if (ex) { const d = JSON.parse(ex.data); return json({ ok: true, no: d.no, total: d.total, dup: true, zqr: (d.z && d.z.qr) || "" }); }
    const s = await sold(Math.floor(+o.no || 0)); if (!s || s.inv.cid !== o.ref) return json({ ok: false, err: "nf" });
    const lines = []; let amt = 0; const rq = {};
    for (const l of (Array.isArray(o.lines) ? o.lines : [])) {
      const code = String(l[0] || ""), qty = Math.round((+l[1] || 0) * 1000) / 1000; if (!(qty > 0)) continue;
      const L = s.inv.lines.find(x => x[0] === code); if (!L) return json({ ok: false, err: "item" });
      /* 29 Nov: quantities are kept to 3 decimals (weighed items), and a code repeated in one return counts once against what was sold */
      rq[code] = Math.round(((rq[code] || 0) + qty) * 1000) / 1000;
      const sq = s.inv.lines.reduce((t, x) => x[0] === code ? t + (+x[3] || 0) : t, 0);
      if (rq[code] > Math.round((sq - (s.back[code] || 0)) * 1000) / 1000 + 1e-9) return json({ ok: false, err: "qty", code });
      const a = posR2(L[2] * qty); amt = posR2(amt + a);
      lines.push([code, L[1], L[2], -qty, -a, L[5] || 0]);
    }
    if (!lines.length) return json({ ok: false, err: "empty" });
    /* 2 Dec (owner): returning the WHOLE invoice also returns its delivery fee (once); a partial return never does. The server decides it, the cashier only sees it. */
    let fee = 0; { const fe = +(s.inv.dlv && s.inv.dlv.fee) || 0; if (fe > 0 && !(s.feeBack > 0)) { const codes = [...new Set(s.inv.lines.map(x => x[0]))]; const all = codes.every(c => { const sq = s.inv.lines.reduce((t, x) => x[0] === c ? t + (+x[3] || 0) : t, 0); return sq - (s.back[c] || 0) - (rq[c] || 0) < 1e-6; }); if (all) { fee = posR2(fe); amt = posR2(amt + fee); } } }
    const how = s.inv.mode === "aj" ? "aj" : o.how === "card" ? "card" : "cash";
    const rrn = o.rno ? await posResvTake(env, me, br, "r", o.rno, o.dev) : 0;
    const nr = rrn ? { v: rrn } : await env.DB.prepare("INSERT INTO meta (k,v) VALUES (?, '1') ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+1 RETURNING v").bind("posret_" + br).first();
    const total = -amt, vat = B.vat ? -posR2(amt * 15 / 115) : 0;
    const doc = { kind: "ret", ref: s.inv.cid, refNo: s.inv.no, no: +nr.v, br, by: me.email, u: me.name || me.email, day, t: posTime(at0), at: at0, lines, total, vat, fee, cash: how === "cash" ? total : 0, card: how === "card" ? total : 0, mode: how }; if (how === "aj") { doc.aj = total; doc.cust = s.inv.cust || ""; }
    { const shc = await posShiftCur(env, me.email); if (shc) { doc.sh = shc.id; if (shc.u) doc.u = shc.u; } }
    /* 3 Dec: the return is written only if it is not saved yet (the same return sent twice is saved and signed once); and two different returns of the same items sent at the same moment can never go above what was sold — the later one is withdrawn */
    { const wb = await env.DB.batch([env.DB.prepare("INSERT INTO docs (col,id,data,v,at) VALUES (?,?,?,1,?) ON CONFLICT(col,id) DO NOTHING RETURNING id").bind(col, cid, JSON.stringify(doc), Date.now()), env.DB.prepare("DELETE FROM dels WHERE col=? AND id=?").bind(col, cid)]);
      if (!(wb[0] && wb[0].results && wb[0].results.length)) { const e2 = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(col, cid).first(), d2 = e2 ? JSON.parse(e2.data) : doc; return json({ ok: true, no: d2.no, total: d2.total, dup: true, zqr: (d2.z && d2.z.qr) || "" }); }
      const s2 = await sold(s.inv.no); if (s2) for (const c2 of Object.keys(rq)) { const sq2 = s.inv.lines.reduce((t, x) => x[0] === c2 ? t + (+x[3] || 0) : t, 0); if ((s2.back[c2] || 0) > sq2 + 1e-6) { await env.DB.prepare("DELETE FROM docs WHERE col=? AND id=?").bind(col, cid).run(); return json({ ok: false, err: "qty", code: c2 }); } } }
    let zqr = ""; try { const zr = await posZ(env, col, cid, doc); if (zr) zqr = zr.qr; } catch (e) { }
    return json({ ok: true, no: doc.no, total, fee, zqr });
  }
  return null;
}

async function posRange(env, me, q) {
  if (!me.owner) return json({ ok: false }, 403);
  const re = /^\d{4}-\d{2}-\d{2}$/, f = re.test(q.get("f") || "") ? q.get("f") : posDay(), t = re.test(q.get("t") || "") ? q.get("t") : f;
  const r = (await env.DB.prepare("SELECT data FROM docs WHERE col>=? AND col<=?").bind("posinv/" + f, "posinv/" + t).all()).results || [];
  const z = () => ({ n: 0, total: 0, cash: 0, card: 0, rn: 0, ret: 0, vat: 0 }), all = z(), br = { shop: z(), del: z() }, us = {}, days = {}, dbr = {};
  for (const x of r) {
    const d = JSON.parse(x.data); if (!d || !d.day || d.day < f || d.day > t) continue;
    for (const s of [all, br[d.br] || (br[d.br] = z()), us[d.u] || (us[d.u] = z()), days[d.day] || (days[d.day] = z()), dbr[d.day + "|" + d.br] || (dbr[d.day + "|" + d.br] = z())]) {
      if (d.kind === "ret") { s.rn++; s.ret = posR2(s.ret + d.total); if (+d.fee > 0) s.f = posR2((s.f || 0) - (+d.fee)); } else { s.n++; if (d.dlv && +d.dlv.fee > 0) { s.f = posR2((s.f || 0) + (+d.dlv.fee)); s.fn = (s.fn || 0) + 1; } }
      s.total = posR2(s.total + d.total); s.cash = posR2(s.cash + d.cash); s.card = posR2(s.card + d.card); s.tr = posR2((s.tr || 0) + (d.tr || 0)); s.aj = posR2((s.aj || 0) + (d.aj || 0)); s.vat = posR2(s.vat + (d.vat || 0));
    }
  }
  return json({ ok: true, f, t, all, br, us, days, dbr });
}

/* owner 24 Nov: the POS has its own login (username + password); a cashier's ledger login does not open it */
const POS_LOGIN_HTML = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>نقاط البيع — الدخول</title><style>body{margin:0;font-family:Tahoma,system-ui,sans-serif;background:#eef1f4;color:#1b2430;display:flex;min-height:100vh;align-items:center;justify-content:center}.c{background:#fff;border:1px solid #dfe5ea;border-radius:18px;padding:34px 28px;width:360px;max-width:92vw;text-align:center}h1{font-size:22px;margin:0 0 4px}p{color:#64748b;margin:0 0 22px}label{display:block;text-align:right;font-size:14px;color:#475569;margin:0 2px 6px}input{width:100%;box-sizing:border-box;height:52px;border:1.5px solid #cfd8df;border-radius:12px;padding:0 14px;font-size:18px;margin-bottom:14px;font-family:inherit}input:focus{outline:none;border-color:#16a34a}button{width:100%;height:56px;border:0;border-radius:12px;background:#14532d;color:#fff;font-size:19px;font-weight:700;font-family:inherit;cursor:pointer}.e{background:#fee2e2;color:#991b1b;border-radius:10px;padding:10px;margin-bottom:14px;display:none}</style></head><body><form class="c" method="post" action="/poslogin"><h1>أسواق طيبة</h1><p>نقاط البيع</p><div class="e" id="e"></div><label for="u">اسم المستخدم</label><input id="u" name="u" autocomplete="username" autocapitalize="off" required autofocus><label for="pw">الرقم السري</label><input id="pw" name="pw" type="password" dir="ltr" autocomplete="current-password" autocapitalize="off" maxlength="20" required><button type="submit">دخول</button></form><script>try{sessionStorage.removeItem("posofftok")}catch(x){}try{document.forms[0].addEventListener("submit",function(ev){try{sessionStorage.setItem("posun",document.getElementById("u").value)}catch(x){}var q=document.getElementById("pw2");if(q){var a=document.getElementById("pw").value.trim(),er=document.getElementById("e"),bad=function(t){ev.preventDefault();er.textContent=t;er.style.display="block"};if(!/^(?=(?:\\D*\\d){4})(?=.*[A-Z])(?=.*[a-z])[A-Za-z0-9]{6,20}$/.test(a))return bad("الرقم لازم 6 خانات أو أكثر: 4 أرقام وحرف إنجليزي كبير وحرف صغير، بلا رموز.");if(a!==q.value.trim())return bad("الرقمان غير متطابقين.")}try{sessionStorage.setItem("poslg",JSON.stringify({pw:document.getElementById("pw").value.trim()}))}catch(x){}})}catch(x){}try{if(/[?&]e=/.test(location.search))sessionStorage.removeItem("poslg")}catch(x){}var m=location.search.match(/e=([a-z]+)/);if(m&&/^set/.test(m[1])){try{var f=document.forms[0],u=document.getElementById("u"),pw=document.getElementById("pw");try{u.value=sessionStorage.getItem("posun")||""}catch(x){}f.querySelector("p").textContent="اختر رقمك السري";f.querySelector("label[for=pw]").textContent="رقمك السري الجديد";pw.setAttribute("autocomplete","new-password");var l=document.createElement("label");l.setAttribute("for","pw2");l.textContent="أعد كتابته";var i=document.createElement("input");i.id="pw2";i.name="pw2";i.type="password";i.dir="ltr";i.maxLength=20;i.required=true;i.setAttribute("autocomplete","new-password");i.setAttribute("autocapitalize","off");var h=document.createElement("div");h.style.cssText="font-size:13px;color:#64748b;margin:-6px 2px 14px;text-align:right";h.textContent="6 خانات أو أكثر: 4 أرقام وحرف إنجليزي كبير وحرف صغير.";var b=f.querySelector("button");f.insertBefore(l,b);f.insertBefore(i,b);f.insertBefore(h,b);b.textContent="حفظ ودخول";(u.value?pw:u).focus()}catch(x){}}if(m&&m[1]!=="set"){var T={setrule:"الرقم لازم 6 خانات أو أكثر: 4 أرقام وحرف إنجليزي كبير وحرف صغير، بلا رموز.",setmis:"الرقمان غير متطابقين.",wrong:"اسم المستخدم أو الرقم السري غير صحيح.",locked:"محاولات خاطئة كثيرة. الدخول موقوف 15 دقيقة.",x:"تعذّر الدخول، جرّب مرة ثانية."},e=document.getElementById("e");e.textContent=T[m[1]]||T.x;e.style.display="block"}</script></body></html>';
async function posWho(req, env) {
  const t = cookie(req, "psid"); if (!t) return null;
  const s = await env.DB.prepare("SELECT email,at FROM sess WHERE hh=?").bind(await sha("p|" + t)).first();
  if (!s || Date.now() - s.at > SES_DAYS * 864e5) return null;
  return await userOf(env, s.email);
}
async function posLogin(env, req) {
  const back = e => new Response(null, { status: 303, headers: { Location: "/pos/?e=" + e, "Cache-Control": "no-store" } });
  const fd = await req.formData().catch(() => null); if (!fd) { try { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("login_dbg", JSON.stringify({ at: Date.now(), ct: req.headers.get("content-type"), cl: req.headers.get("content-length"), ua: (req.headers.get("user-agent") || "").slice(0, 160), used: req.bodyUsed })).run(); } catch (e) { } return back("x"); }
  const un = String(fd.get("u") || "").replace(/\s+/g, "").toLowerCase().slice(0, 40), pw = String(fd.get("pw") || "").trim().slice(0, 40), now = Date.now();
  /* 29 Nov: the POS opens for POS users only (a name the owner registered, or its @pos.taiba address) — a ledger e-mail and its PIN do not open it */
  const em = un ? (un.includes("@") ? (/@pos\.taiba$/.test(un) ? un : "") : await posUserEmail(env, un)) : "";
  const usr = em ? await userOf(env, em) : null; if (!usr) return back("wrong");
  const cur = await pinGet(env, usr.email); if (!cur) return back("wrong");
  if (cur.reset) {
    if (!/@pos\.taiba$/.test(usr.email) || now - cur.reset > 3 * 864e5) return back("wrong");
    const p2 = fd.get("pw2"); if (p2 == null) return back("set");
    if (!PIN_RULE.test(pw)) return back("setrule"); if (pw !== String(p2).trim()) return back("setmis");
    const salt = rnd().slice(0, 16), t = rnd();
    await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + usr.email, JSON.stringify({ salt, h: await pinHash(usr.email, pw, salt), at: now, self: 1 })), env.DB.prepare("INSERT INTO sess (hh,email,at,pin) VALUES (?,?,?,1)").bind(await sha("p|" + t), usr.email, now)]);
    return new Response(null, { status: 303, headers: { Location: "/pos/", "Cache-Control": "no-store", "Set-Cookie": "psid=" + t + "; Path=/; Max-Age=" + SES_DAYS * 86400 + "; HttpOnly; Secure; SameSite=Lax" } });
  }
  if (cur.lockUntil && cur.lockUntil > now) return back("locked");
  if (pw && await pinHash(usr.email, pw, cur.salt) === cur.h) {
    cur.fail = 0; delete cur.lockUntil; const t = rnd();
    await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + usr.email, JSON.stringify(cur)), env.DB.prepare("INSERT INTO sess (hh,email,at,pin) VALUES (?,?,?,1)").bind(await sha("p|" + t), usr.email, now)]);
    return new Response(null, { status: 303, headers: { Location: "/pos/", "Cache-Control": "no-store", "Set-Cookie": "psid=" + t + "; Path=/; Max-Age=" + SES_DAYS * 86400 + "; HttpOnly; Secure; SameSite=Lax" } });
  }
  cur.fail = (cur.fail || 0) + 1; let lk = false; if (cur.fail >= 5) { cur.lockUntil = now + 15 * 60e3; cur.fail = 0; lk = true; }
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + usr.email, JSON.stringify(cur)).run();
  return back(lk ? "locked" : "wrong");
}

/* owner 24 Nov: POS shifts — opening float before selling; blind closing count; the result goes to the owner */
/* owner 26 Nov: the shift that handed the drawer to this one — same branch, same device when both are named.
   owner 27 Nov («عدل كل العجوزات الوهمية»): the last one closed before THIS shift closes (not before it opened) — a cashier who opens while the other is still on the drawer takes the drawer from him when he hands over */
/* owner 28 Nov («ما عندنا إلا جهاز واحد»): one drawer per branch whatever device id the POS window has — the drawer comes from the last shift of the branch that closed before this one closes; an empty shift (no sales, nothing left) never hands a drawer */
async function shPred(env, cur) {
  const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.br')=? AND json_extract(data,'$.st')='closed' AND json_extract(data,'$.closeAt')<? ORDER BY json_extract(data,'$.closeAt') DESC LIMIT 20").bind(cur.br, +cur.closeAt || Date.now()).all()).results || [];
  /* owner 29 Nov: some cashiers keep a drawer of their own in the shop (meta privdrawer = {name: last closing of that drawer}); their float comes only from their own drawer, and the shared drawer never passes through them */
  let PV = {}; if (cur.br === "shop") { try { const mv = await env.DB.prepare("SELECT v FROM meta WHERE k='privdrawer'").first(); PV = mv ? JSON.parse(mv.v) || {} : {}; } catch (e) { PV = {}; } }
  const bn = s => String(s || "").replace(/\s+(مبيعات|توصيل)$/, "").trim(), me0 = bn(cur.u), mine = cur.br === "shop" && Object.prototype.hasOwnProperty.call(PV, me0);
  for (const x of r) { if (x.id === cur.id) continue; const d = JSON.parse(x.data); d.id = x.id; if (cur.br === "shop") { const b = bn(d.u), own = Object.prototype.hasOwnProperty.call(PV, b); if (mine ? b !== me0 : own) continue; } if (d.left == null && !(d.rec && d.rec.cash) && d.exp && !(+d.exp.n) && !(+d.exp.rn)) continue; return d; }
  if (mine && PV[me0]) { try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE id=? AND col LIKE 'months/%/closings'").bind(String(PV[me0])).first(); if (cr) { const c = JSON.parse(cr.data); return { id: "cl:" + PV[me0], u: cur.u, br: "shop", st: "closed", left: +c.leave || 0, leftAt: +c.at || 1, closeAt: +c.at || 1 }; } } catch (e) { } }
  return null;
}
/* the cash a closed shift left in the drawer: its handover count, or (shifts before 26 Nov) the «leave» of its ledger closing */
const shKey = pr => pr.left != null ? +pr.leftAt || 0 : (pr.rec && pr.rec.at ? +pr.rec.at : 0);
/* 3 Dec: the cashier's recount after a rejected hand-over is applied to his closing HERE — his own update of the closing was refused by the guard on the figures he reported, so the closing kept the old numbers and the predecessor's shortage vanished from the screens while the screens showed the new ones */
async function shRecFixClosing(env, d, cash, me) {
  const cid = d.rec && d.rec.closingId; if (!cid) return null;
  const row = await env.DB.prepare("SELECT col,data FROM docs WHERE id=? AND col >= 'months/' AND col < 'months0' AND col LIKE '%/closings'").bind(String(cid)).first();
  if (!row || !/^months\/\d{4}-\d{2}\/closings$/.test(row.col)) return null;
  const c = JSON.parse(row.data), now = Date.now(), nc = c.took != null ? r2(+c.took + cash) : cash, dlt = r2(nc - (+c.counted || 0)), u = Object.assign({}, c);
  if (Math.abs(dlt) >= 0.005) {
    let rd = {}; try { const rj = await env.DB.prepare("SELECT data FROM docs WHERE col='posshift' AND json_extract(data,'$.br')=? AND json_extract(data,'$.fRej.recAt')=? LIMIT 1").bind(d.br, shKey(d)).first(); if (rj) rd = JSON.parse(rj.data) || {}; } catch (e) { }
    u.counted = nc; u.leave = cash; u.cashDiff = r2((+c.cashDiff || 0) + dlt); u.diff = r2((+c.diff || 0) + dlt);
    u.floatFix = { prev: +c.counted || 0, now: cash, at: now, by: String(rd.u || "").replace(/\s+(مبيعات|توصيل)$/, "").trim(), why: String((rd.fRej && rd.fRej.why) || "") };
    if (Math.abs(u.diff) > 3 && !String(c.note || "").trim()) u.needReason = { at: now, diff: u.diff }; else if (Math.abs(u.diff) <= 3) u.needReason = null;
    await writeDoc(env, row.col, String(cid), u);
    try {
      const ad = await env.DB.prepare("SELECT data FROM docs WHERE col='diag' AND id='alerts'").first(); let a = {}; try { if (ad) a = JSON.parse(ad.data); } catch (e) { }
      const items = (a.items || []).slice(); items.unshift({ at: now, t: "🔁 إعادة عدّ بعد رفض التسليم: " + (c.cashier || "") + " " + (c.shift || "") + " (" + (c.date || "") + ") — النقد المتروك من " + (+c.leave || 0) + " إلى " + cash + " — فرق النقد صار " + u.cashDiff });
      a.items = items.slice(0, 200); await writeDoc(env, "diag", "alerts", a);
    } catch (e) { }
  }
  return { c: u, month: row.col.split("/")[1] };
}
async function shRecOf(env, pr) {
  if (pr.left != null) { if (pr.rec && pr.rec.closingId) { try { const cr = await env.DB.prepare("SELECT json_extract(data,'$.leave') lv FROM docs WHERE id=? AND col LIKE 'months/%/closings'").bind(String(pr.rec.closingId)).first(); if (cr && cr.lv != null && +cr.lv >= 0) return +cr.lv; } catch (e) { } } return +pr.left; }
  if (pr.hv) { if (pr.rec && pr.rec.closingId) { try { const cr = await env.DB.prepare("SELECT json_extract(data,'$.leave') lv FROM docs WHERE id=? AND col LIKE 'months/%/closings'").bind(String(pr.rec.closingId)).first(); if (cr && cr.lv != null) return +cr.lv; } catch (e) {} } return null; }
  if (pr.rec && pr.rec.cash != null) return +pr.rec.cash;
  const ym = posDay(pr.closeAt).slice(0, 7), nm = String(pr.u || "").replace(/\s+(مبيعات|توصيل)$/, "").trim(), sh = pr.br === "del" ? "توصيل" : "مبيعات";
  const row = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND json_extract(data,'$.cashier')=? AND json_extract(data,'$.shift')=? AND json_extract(data,'$.at')>=? AND json_extract(data,'$.at')<=? ORDER BY at DESC LIMIT 1").bind("months/" + ym + "/closings", nm, sh, (+pr.closeAt || 0) - 3600e3, (+pr.closeAt || 0) + 12 * 3600e3).first();
  if (!row) return null; const c = JSON.parse(row.data); return c.leave != null ? +c.leave : null;
}
/* owner 29 Nov: the name the cashier picked when he opened the shift (logs carry it, not the POS account name) */
async function posNm(env, me) { try { const s = await posShiftCur(env, me.email); if (s && s.u) return s.u; } catch (e) { } return me.name || me.email; }
async function posShiftCur(env, email) {
  const r = await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.by')=? AND json_extract(data,'$.st') IN ('open','joined') ORDER BY at DESC LIMIT 1").bind(email).first();
  if (!r) return null; const d = JSON.parse(r.data); d.id = r.id;
  /* owner 30 Nov: a cashier who picks a name whose shift is already open (same name, same branch, another account) joins that shift — he works on it, his invoices count in it, and closing it closes both */
  if (d.st === "joined") { const m = await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND id=? AND json_extract(data,'$.st')='open'").bind(String(d.join || "")).first(); if (!m) return null; const md = JSON.parse(m.data); md.id = m.id; return md; }
  return d;
}
/* owner 24 Nov: the cashier closes in the ledger from his phone; POS invoices join the day's invoice list the closing balances against (same shape as Smart Life: [time, id, ref, total, paid, user]) */
/* owner 24 Nov: the sales chart (and rewards) read slsales/<month>; the ledger's own POS sales join Smart Life's there, by branch, hour and cashier (read-time merge, nothing stored twice) */
async function posSalesMerge(env, ym, x) {
  let r; try { r = (await env.DB.prepare("SELECT col,data FROM docs WHERE col>=? AND col<?").bind("posinv/" + ym + "-", "posinv/" + ym + "-~").all()).results || []; } catch (e) { r = []; }
  if (!r.length) return x;
  x = x || { days: {} }; x.days = x.days || {};
  const z = () => new Array(24).fill(0), R2 = v => Math.round(v * 100) / 100;
  for (const row of r) {
    let v; try { v = JSON.parse(row.data); } catch (e) { continue; }
    const day = row.col.slice(7), a = v.br === "del" ? "d" : "s", tot = +v.total || 0, ret = v.kind === "ret", h = Math.min(23, Math.max(0, parseInt(String(v.t || "0").slice(0, 2), 10) || 0));
    const D = x.days[day] || (x.days[day] = {});
    const T = Array.isArray(D[a]) ? D[a] : (D[a] = [0, 0, 0, 0]);
    if (ret) T[1] = R2((+T[1] || 0) + tot); else { T[0] = R2((+T[0] || 0) + tot); T[3] = (+T[3] || 0) + 1; }
    const H = Array.isArray(D["h" + a]) ? D["h" + a] : (D["h" + a] = z()); H[h] = R2((+H[h] || 0) + tot);
    if (!ret) { const N = Array.isArray(D["hn" + a]) ? D["hn" + a] : (D["hn" + a] = z()); N[h] = (+N[h] || 0) + 1; }
    const U = Array.isArray(D.u) ? D.u : (D.u = []), nm = String(v.u || "").replace(/\s+(مبيعات|توصيل)$/, ""); /* 2 Dec: the shifts are now named with the branch («عاصف توصيل»); rewards/reports key the person by his plain name */ let e = U.find(o => o && o.a === a && o.name === nm);
    if (!e) { e = { a, name: nm, t: [0, 0, 0, 0], h: z(), n: z() }; U.push(e); }
    if (ret) e.t[1] = R2((+e.t[1] || 0) + tot); else { e.t[0] = R2((+e.t[0] || 0) + tot); e.t[3] = (+e.t[3] || 0) + 1; e.n[h] = (+e.n[h] || 0) + 1; }
    e.h[h] = R2((+e.h[h] || 0) + tot);
    if (!ret && v.dlv && +v.dlv.fee > 0) { D.f = R2((+D.f || 0) + (+v.dlv.fee)); D.fn = (+D.fn || 0) + 1; }
    if (ret && +v.fee > 0) D.f = R2((+D.f || 0) - (+v.fee)); /* 2 Dec: a returned delivery fee leaves the fee total (the driver's delivery count stays) */
    D.pos = 1;
  }
  return x;
}
async function posSlMerge(env, day, x) {
  let r; try { r = (await env.DB.prepare("SELECT data FROM docs WHERE col=?").bind("posinv/" + day).all()).results || []; } catch (e) { r = []; }
  if (!r.length) return x;
  x = x ? JSON.parse(JSON.stringify(x)) : { s: [], d: [], at: 0, last: {} };
  x.last = x.last || {}; let at = +x.at || 0;
  for (const row of r) {
    const v = JSON.parse(row.data), k = v.br === "del" ? "d" : "s", g = v.kind === "ret" ? -Math.abs(+v.total || 0) : (+v.total || 0);
    if (!Array.isArray(x[k])) x[k] = [];
    x[k].push([String(v.t || ""), "p" + v.no, (v.kind === "ret" ? "POSR/" : "POS/") + v.no, g, g, v.u || ""]);
    const lt = day + " " + String(v.t || "").slice(0, 8), cur = x.last[k]; if (!cur || String(cur) < lt) x.last[k] = lt;
    at = Math.max(at, +v.at || 0);
  }
  for (const k of ["s", "d"]) if (Array.isArray(x[k])) x[k].sort((a, b) => String(a[0]) < String(b[0]) ? -1 : String(a[0]) > String(b[0]) ? 1 : 0);
  x.at = at; x.pos = 1; return x;
}
/* owner 24 Nov: stocktake (الجرد) — worker scans + types the count; new items and name fixes are kept for the owner */
/* owner 24 Nov: stock/main is keyed like the ledger (slBc: digits only, no leading zeros) */
const jdKey = c => { const k = String(c || "").replace(/\D/g, "").replace(/^0+/, ""); return k || String(c || ""); };
async function jdCur(env) { const r = await env.DB.prepare("SELECT id,data FROM docs WHERE col='jard' AND json_extract(data,'$.st')='open' ORDER BY at DESC LIMIT 1").first(); return r ? Object.assign(JSON.parse(r.data), { id: r.id }) : null; }
/* owner 9 Dec: what the POS sold of an item after its count (returns come back as negative lines) — shown in the jard screen and taken off before «أضف على العدد» */
/* owner 26 Dec: moves the open jard count of an item by delta (withdrawal −, replacement +). Only q changes (at and by stay, so sales after the count and the counter's reward are untouched); every move is logged on the count row (xadj). */
/* owner 27 Dec («خلها ترجع تلقائيا»): when the invoice (or the cash entry) that closed withdrawn items is deleted, those items go back to مستودع الإكسبير and wait for the rep again */
async function xpReopen(env, ledId) {
  const id = String(ledId || ""); if (!/^[A-Za-z0-9_-]{6,60}$/.test(id)) return 0;
  const rs = (await env.DB.prepare("SELECT id, data FROM docs WHERE col='expiry' AND json_extract(data,'$.taken')=1 AND instr(data, ?)>0").bind('"ledger/' + id + '"').all()).results || []; let n = 0;
  for (const r of rs) {
    const x = JSON.parse(r.data); if (!["credit", "cash"].includes(x.takenMode) || !(x.takenLed || []).includes("ledger/" + id)) continue;
    const was = { mode: x.takenMode, by: x.takenBy || "", at: x.takenAt || 0, led: id, back: Date.now() };
    for (const k of ["taken", "takenAt", "takenBy", "takenMode", "takenPhoto", "takenNote", "takenAmount", "takenLed"]) delete x[k];
    x.reopened = [...(Array.isArray(x.reopened) ? x.reopened : []), was].slice(-10); await writeDoc(env, "expiry", r.id, x); n++;
  }
  return n;
}
/* owner 27 Dec («المفروض إنك تحددها»): the supplier of a withdrawn item — its own invoice, else the last invoice that brought the barcode, else a supplier whose name is written in the item's name; the cashier can still change it */
async function xpSupFind(env, code, name, invId) {
  if (invId) { const l = await env.DB.prepare("SELECT json_extract(data,'$.supplierId') s FROM docs WHERE col='ledger' AND id=?").bind(String(invId)).first(); if (l && l.s) return { id: String(l.s), src: "inv" }; }
  const c = String(code || "").replace(/[^0-9A-Za-z]/g, "");
  if (c.length >= 3) { const l = await env.DB.prepare("SELECT json_extract(l.data,'$.supplierId') s FROM docs q JOIN docs l ON l.col='ledger' AND l.id=json_extract(q.data,'$.invId') WHERE q.col='slq' AND q.data LIKE ? AND json_extract(q.data,'$.invId')!='' AND json_extract(l.data,'$.supplierId') IS NOT NULL ORDER BY q.at DESC LIMIT 1").bind('%"' + c + '"%').first(); if (l && l.s) return { id: String(l.s), src: "code" }; }
  const nm = String(name || ""); if (nm.length < 3) return null;
  const rs = (await env.DB.prepare("SELECT id, json_extract(data,'$.name') n FROM docs WHERE col='suppliers' AND COALESCE(json_extract(data,'$.deleted'),0)!=1").all()).results || [];
  const norm = s => String(s || "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[\u064B-\u0652]/g, "");
  const N = " " + norm(nm) + " "; let best = null;
  for (const r of rs) { for (const w of norm(r.n).replace(/\([^)]*\)/g, " ").split(/[^\u0621-\u064A]+/)) { if (w.length < 4 || /^(شركه|مؤسسه|موسسه|مصنع|مصانع|التجاريه|للتجاره|المحدوده|العربيه|السعوديه|الوطنيه|المتحده|للاغذيه|الغذائيه|للتوزيع|توزيع|منتجات|مخابز|مخبز|البان|الالبان|مزارع|اسواق|مندوب|كولا|حليب|عصير|زبادي|جبنه|مياه|قهوه|بطاطس|ايسكريم|عصائر|مخبوزات|حلويات|دواجن|لحوم|خضار|فواكه)$/.test(w)) continue; if (N.includes(" " + w + " ")) { if (!best || w.length > best.w.length) best = { w, ids: [String(r.id)] }; else if (w === best.w && !best.ids.includes(String(r.id))) best.ids.push(String(r.id)); } } }
  if (!best) return null;
  /* several suppliers share the brand word (ألبان المراعي / ايسكريم المراعي): the one with the most invoices */
  if (best.ids.length > 1) { let top = null; for (const id of best.ids) { const c = await env.DB.prepare("SELECT COUNT(*) n FROM docs WHERE col='ledger' AND json_extract(data,'$.type')='invoice' AND json_extract(data,'$.supplierId')=?").bind(id).first(); const n = c ? +c.n : 0; if (!top || n > top.n) top = { id, n }; } return { id: top.id, src: "name" }; }
  return { id: best.ids[0], src: "name" };
}
/* owner 29 Dec («أحاسب العمال ليش نقص من الرف»): the counter never sees the system number; a count that differs is asked for again (without saying more or less), then saved with a reason, and the difference waits for the owner in «فروقات الجرد» (col jddiff). The shelf number itself is updated at once */
const jdR = x => Math.round((+x || 0) * 1000) / 1000;
async function jdLeft(env, k) {
  const AL = await alMap(env); if (AL[k]) k = AL[k].k;
  const row = await env.DB.prepare("SELECT json_extract(data,?) x FROM docs WHERE col='stock' AND id='main'").bind('$.items."' + k + '"').first(); let v = null; try { v = row && row.x ? JSON.parse(row.x) : null; } catch (e) { }
  if (!v || v.qty == null || !(v.jd || v.src === "jard" || v.src === "chk")) return null;
  const rd = async () => { try { return JSON.parse((await env.DB.prepare("SELECT v FROM meta WHERE k='short_l'").first() || {}).v || "null"); } catch (e) { return null; } };
  let s = await rd(); if (!s || Date.now() - s.t > 9e5) { await shortSave(env); s = await rd(); } if (!s) return null;
  const L = s.m[k], at = +v.at || 0, live = !!L && L[2] === at; if (!live && !(at > s.t)) return null;
  const from = live ? s.t : at, fix = await carFix(env), cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(); let prs = []; try { prs = JSON.parse(cr.data).pairs || []; } catch (e) { }
  const al = [...new Set([...(v.alias || []).map(nqNorm), ...Object.keys(AL).filter(a => AL[a].k === k)])].filter(a => a && a !== k); prs = prs.filter(p => (nqNorm(p.pc) === k || al.includes(nqNorm(p.pc))) && +p.n > 0); let sold = 0;
  for (const r of (await env.DB.prepare("SELECT v, json_extract(data,'$.at','$.lines') x FROM docs WHERE col>=? AND col<'posinv0' AND (at>? OR json_extract(data,'$.at')>?)").bind("posinv/" + posDay(Math.max(at, Date.now() - 2 * 864e5)), from, from).all()).results || []) {
    let z; try { z = JSON.parse(r.x); } catch (e) { continue; } const t = +z[0] || 0; if (!(t > at) || (live && !(t > s.t || +r.v === 1)) || !Array.isArray(z[1])) continue;
    for (const l of z[1]) { const c = fix(l[0], l[2]), q = +l[3] || 0; if (c === k || al.includes(c)) sold += q; else { const p = prs.find(y => nqNorm(y.cc) === c); if (p) sold += q * carSn(p); } }
  }
  let arr = 0; if (live) for (const r of (await env.DB.prepare("SELECT json_extract(j.value,'$.q') q FROM docs d, json_each(d.data,'$.rcLines') j WHERE d.col='ledger' AND d.at>? AND json_extract(d.data,'$.at')>? AND COALESCE(json_extract(d.data,'$.deleted'),0) IN (0,'') AND json_extract(j.value,'$.at')>? AND ltrim(json_extract(j.value,'$.code'),'0') IN (SELECT value FROM json_each(?))").bind(s.t, at, s.t, JSON.stringify([k, ...al])).all()).results || []) arr += +r.q || 0;
  const left = live ? L[0] + ((+v.qty || 0) - L[1]) + arr - sold : (+v.qty || 0) - sold;
  return { left: jdR(left), base: { q: +v.qty || 0, at, src: String(v.src || ""), by: String(v.by || "").replace(/^(الجرد|مجرود) \((.*)\)$/, "$2"), arr: jdR((live ? L[4] : 0) + arr), sold: jdR((live ? L[5] : 0) + sold), adj: live ? jdR(L[6]) : 0 } };
}
const jdOpen = async (env, k) => { const r = await env.DB.prepare("SELECT id, data FROM docs WHERE col='jddiff' AND json_extract(data,'$.k')=? AND json_extract(data,'$.st') IN ('open','re') ORDER BY at DESC LIMIT 1").bind(k).first(); return r ? Object.assign(JSON.parse(r.data), { id: r.id }) : null; };
const jdPut = async (env, d) => { const id = d.id, x = Object.assign({}, d); delete x.id; await writeDoc(env, "jddiff", id, x); return id; };
async function jdPrice(env, k) { try { for (const [c, w] of (await posCat(env)).by) if (nqNorm(c) === k) return +w[2] || 0; } catch (e) { } return 0; }
/* owner 29 Dec («أي فاتورة صنفها معروف تنضاف للعدد على طول، والكرتون ينحسب بحبّاته»): every invoice line whose item is known (barcode read on receipt, price request, or a saved line link) is written once in arrv/main as pieces: m[invoice|line] = [{k item, q pieces, z when it entered, t invoice time}]. The unit (piece, box, supplier carton) is the one whose cost fits what the line cost; when none fits, a line read by barcode keeps the number typed and a line known only by its name is left out.
   An invoice nobody received in Daftar enters 36 hours after it was saved. A count of the shelf later than the invoice is never touched. A line that is linked or corrected later corrects the count with it */
async function arrRead(env) { const x = await env.DB.prepare("SELECT data FROM docs WHERE col='arrv' AND id='main'").first(); try { return (x && JSON.parse(x.data)) || {}; } catch (e) { return {}; } }
const arrCt = A => A && A.src === "auto" && +A.ct > 0 ? +A.ct : +(A && A.at) || 0;
/* pieces per unit: 0 = no unit fits */
const arrUnit = (q, cost, c1, cands) => { if (!(q > 0 && cost > 0 && c1 > 0)) return -1; const e = cost / c1, d = m => Math.abs(Math.log(q * m / e)); let b = 1; for (const m of cands) if (m > 1 && d(m) < d(b) - 0.05) b = m; if (d(1) <= 0.45) return 1; return d(b) <= 0.33 ? b : 0; };
const arrNums = n => { const L = [], T = String(n || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)); for (const m of T.matchAll(/\d+(?:\s*[*×xX]\s*\d+)+/g)) { const N = m[0].split(/[*×xX]/).map(Number).filter(v => v > 1 && v <= 500); for (let i = 0; i < N.length; i++) { let p = 1; for (let j = i; j < N.length; j++) { p *= N[j]; if (p <= 2000) L.push(p); } } } for (const m of T.matchAll(/[*×xX]\s*(\d+)(?!\s*[*×xX\d.])/g)) if (+m[1] > 1 && +m[1] <= 500) L.push(+m[1]);
  /* «كيس 30 ظرف * 10» holds 300 sachets; «شد 24» holds 24 */
  for (const m of T.matchAll(/(\d+)\s*(?:ظرف|ظروف|مغلف|كيس|حب[ةه]|عبو[ةه])\s*[*×xX]\s*(\d+)/g)) { const a = +m[1], b = +m[2]; if (a > 1 && b > 1 && a * b <= 2000) L.push(a, b, a * b); } for (const m of T.matchAll(/(?:شد|درزن|كرتون)\s*(\d+)(?![\d.]*\s*(?:جم|غ|مل|ك|ل|[*×xX]))/g)) if (+m[1] > 1 && +m[1] <= 500) L.push(+m[1]); return L; };
/* the paper names no size, yet the line costs exactly N pieces at the item's own cost, N being a real carton size (24 bottles, 12 cups…): it is a carton of N, not one piece */
const arrExact = (q, tot, c1) => { if (!(q > 0 && tot > 0 && c1 > 0)) return 0; const e = tot / q / c1, tol = 0.003 + 0.006 / c1; if (tol > 0.02) return 0; for (const n of [4, 6, 8, 10, 12, 14, 15, 16, 18, 20, 24, 25, 27, 30, 32, 36, 40, 48, 50, 60, 72, 96, 100, 120, 144, 180, 200, 240, 288, 300, 360]) if (Math.abs(e / n - 1) <= tol) return n; return 0; };
async function arrFill(env) {
  const all = async (q, ...a) => (await env.DB.prepare(q).bind(...a).all()).results || [], one = async (c, i) => { const x = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(c, i).first(); try { return x ? JSON.parse(x.data) : {}; } catch (e) { return {}; } };
  const now = Date.now(), from = Math.max(Date.parse("2026-11-16T00:00:00+03:00"), now - 75 * 864e5), doc = await arrRead(env), M = doc.m || {}, first = !doc.m, st0 = await one("stock", "main"), st = st0.items || {}, s1 = st0.s1 || {}, P = ((await one("stockq", "car")).pairs || []).filter(p => p && p.cc && p.pc && +p.n > 0 && String(p.cc) !== String(p.pc)), cr0 = await one("carcr", "main"), dl = cr0.l || {}, dp = cr0.p || {};
  const AL = await alMap(env), main = c => { const k = nqNorm(c); return AL[k] ? AL[k].k : k; }, by = new Map(P.map(p => [nqNorm(p.cc), p])), sizes = new Map(); for (const p of P) { const k = main(p.pc); if (!sizes.has(k)) sizes.set(k, []); sizes.get(k).push(carSn(p), +p.n); }
  const links = (await one("bclink", "main")).links || {}, slm = (await one("slmap", "main")).map || {}, cost = new Map(), nmK = new Map(); for (const [c, w] of (await posCat(env)).by) { const k = nqNorm(c); cost.set(k, +w[3] || 0); const y = nqLineKey(w[1]); if (y.length >= 8) nmK.set(y, nmK.has(y) && nmK.get(y) !== k ? "" : k); }
  const counted = v => !!(v && v.qty != null && (v.jd || v.src === "jard" || v.src === "chk"));
  const S = new Map(); for (const r of await all("SELECT json_extract(d.data,'$.invId') i, json_extract(j.value,'$.line') ln, json_extract(j.value,'$.code') c, json_extract(j.value,'$.ppu') u, json_extract(j.value,'$.carton') car FROM docs d, json_each(d.data,'$.items') j WHERE d.col='slq' AND d.at>? AND COALESCE(json_extract(d.data,'$.status'),'') NOT IN ('rejected','cancelled')", from)) { if (!r.c || !r.ln) continue; const key = r.i + "|" + (r.ln - 1); let z = S.get(key); if (!z) S.set(key, z = { c: new Set(), b: new Set(), u: [] }); (r.car || by.has(nqNorm(r.c)) ? z.b : z.c).add(nqNorm(r.c)); if (+r.u > 1) z.u.push(+r.u); }
  let ch = 0; const live = new Set();
  for (const L of await all("SELECT id, json_extract(data,'$.at') t, json_extract(data,'$.supplierId') s, json_extract(data,'$.ai.items') it, json_extract(data,'$.rcLines') rc FROM docs WHERE col='ledger' AND json_extract(data,'$.type')='invoice' AND json_extract(data,'$.at')>? AND COALESCE(json_extract(data,'$.deleted'),0) IN (0,'') AND COALESCE(json_extract(data,'$.ret'),0) IN (0,'') AND COALESCE(json_extract(data,'$.ai.docType'),'') NOT IN ('return','receipt')", from)) {
    let it = [], rc = []; try { it = JSON.parse(L.it || "[]") || []; rc = JSON.parse(L.rc || "[]") || []; } catch (e) { } const t = +L.t || 0, wait = !rc.length; if (wait && now - t < 36 * 36e5) continue;
    for (let i = 0; i < it.length; i++) {
      const key = L.id + "|" + i, x = it[i] || {}, R = rc.find(y => y.i === i); if (dl[key] || (!R && !wait)) continue; live.add(key);
      const sq = S.get(key), n0 = v => nqLineKey(v), lk = links[L.s + "|" + n0(x.name || x.nameAr)] || links[L.s + "|" + n0(x.nameAr)], byc = nqNorm(R && R.code), one1 = sq && sq.c.size === 1 ? [...sq.c][0] : "", raw = byc || one1 || (sq && !sq.c.size && sq.b.size === 1 ? [...sq.b][0] : "") || nqNorm((lk && lk.code) || slm[n0(x.name || x.nameAr)] || slm[n0(x.nameAr)] || nmK.get(n0(x.nameAr)) || nmK.get(n0(x.name))); if (!raw) continue;
      const pair = by.get(raw), k = main(pair ? pair.pc : raw); let q = R ? +R.q || 0 : +x.qty || 0; if (!(q > 0)) continue; const in1 = !!((s1[L.id] || {}).c || {})[k];
      const tot = +x.total > 0 ? +x.total : (+x.qty || 0) * (+x.price || 0), c1 = cost.get(k) || (pair ? (cost.get(raw) || 0) / carSn(pair) : 0), cz = [...(sizes.get(k) || []), ...(sq ? sq.u : []), +x.ppu, ...arrNums(x.name), ...arrNums(x.nameAr)].filter(v => v > 1), q0 = q; let u = arrUnit(q, tot, c1, cz); if (!u && +x.qty > 0 && +x.qty !== q) { u = arrUnit(+x.qty, tot, c1, cz); if (u > 0) q = +x.qty; } if (!u && !pair && !(sizes.get(k) || []).length) { const n = arrExact(+x.qty, tot, c1); if (n && q === +x.qty) u = n; else if (n && +x.qty === 1 && q === n) u = 1; } const sure = !!(byc || one1), m = u > 0 && (sure || !/بدون اسم|no name/i.test((x.nameAr || "") + (x.name || ""))) ? u : sure ? (pair ? carSn(pair) : 1) : 0; if (!m) continue;
      const pcs = jdR(q * m);
      /* already added to the count by the review of the invoice: kept for «وصل منه» only (z 0 never counts) */
      if (in1) { const E1 = (M[key] || []).filter(e => e.z <= (+(st[e.k] || {}).at || 0)); if (!M[key] || E1.length !== M[key].length) { M[key] = E1.length ? E1 : [{ k, q: pcs, z: 0, t }]; ch = 1; } continue; }
      const A = st[k], a = R ? +R.at || t : t, E = M[key] = M[key] || [], sum = {}; for (const e of E) sum[e.k] = jdR((sum[e.k] || 0) + e.q);
      /* before this log existed the number typed on receipt was already inside the count when the count was rewritten after it */
      const was = first && !pair && sure && R && A && a <= (+A.at || 0) && t > arrCt(A) ? q0 : 0; if (was) { E.push({ k, q: was, z: a, t }); sum[k] = jdR((sum[k] || 0) + was); ch = 1; }
      /* boxes counted by themselves before the link were poured into the piece: a delivery that count already held is not added again */
      const C = pair && st[raw]; if (C && dp[raw + "|" + k] && a <= (+C.at || 0)) { if (!E.length) delete M[key]; continue; }
      const want = { [k]: pcs }; for (const kk of new Set([k, ...Object.keys(sum)])) { const d = jdR((want[kk] || 0) - (sum[kk] || 0)); if (Math.abs(d) < 0.001) continue; ch = 1; const Z = +(st[kk] || {}).at || 0, e = E.find(y => y.k === kk && y.z > Z); if (e) { e.q = jdR(e.q + d); if (!e.q) E.splice(E.indexOf(e), 1); } else E.push({ k: kk, q: d, z: a > Z ? a : now, t }); }
      if (!E.length) delete M[key];
    }
  }
  for (const key in M) if (!live.has(key) && !dl[key] && M[key].every(e => e.t < from)) { delete M[key]; ch = 1; }
  if (ch || first) { await writeDoc(env, "arrv", "main", { m: M, at: now }); await shortDrop(env); }
  return ch;
}
/* owner 29 Dec («وصل منه 360 يوم 12/12، عدّيت المستودع؟»): the number typed is less than half of what came lately and was not sold since: the counter is asked once whether he counted the store room too */
async function whAsk(env, k0, T) {
  try {
    const AL = await alMap(env), k = AL[k0] ? AL[k0].k : k0, M = (await arrRead(env)).m || {}, inv = {}, now = Date.now(); for (const key in M) for (const e of M[key]) if (e.k === k && now - e.t < 30 * 864e5) { const id = key.slice(0, key.lastIndexOf("|")); inv[id] = inv[id] || { q: 0, t: e.t }; inv[id].q = jdR(inv[id].q + e.q); }
    const L = Object.values(inv).filter(x => x.q >= 10).sort((a, b) => b.t - a.t)[0]; if (!L) return null;
    let sold = 0; const fix = await carFix(env), P = ((JSON.parse((await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first() || {}).data || "{}")).pairs || []).filter(p => +p.n > 0 && nqNorm(p.pc) === k), cs = [k, ...Object.keys(AL).filter(a => AL[a].k === k), ...P.map(p => nqNorm(p.cc))];
    for (const r of (await env.DB.prepare("SELECT json_extract(l.value,'$[0]') c, json_extract(l.value,'$[2]') p, json_extract(l.value,'$[3]') q FROM docs d, json_each(d.data,'$.lines') l WHERE d.col>=? AND d.col<'posinv0' AND json_extract(d.data,'$.at')>? AND ltrim(json_extract(l.value,'$[0]'),'0') IN (SELECT value FROM json_each(?))").bind("posinv/" + posDay(L.t), L.t, JSON.stringify(cs)).all()).results || []) { const c = fix(r.c, r.p), p = P.find(y => nqNorm(y.cc) === c); sold += (+r.q || 0) * (p ? carSn(p) : 1); }
    return L.q - sold >= 10 && T < (L.q - sold) / 2 ? { q: L.q, at: L.t } : null;
  } catch (e) { return null; }
}
/* {} = nothing to compare with or the count agrees · {again} = count once more · {id} = saved as a difference, a reason is wanted. direct: the number is already final (an old screen or an invoice form) */
async function jdGate(env, o) {
  const k = await alKey(env, jdKey(o.code)), L = await jdLeft(env, k); if (!L) return {};
  /* less than nothing on the shelf is a wrong record, not a loss: whoever counts it is not asked why */
  if (L.left < 0) { const op0 = await jdOpen(env, k); if (!op0) return {}; }
  const now = Date.now(), T = jdR(o.T), op = await jdOpen(env, k), sys = jdR(L.left + (op && !op.inc ? op.sys - op.got : 0)), d = jdR(T - sys);
  const tr = await env.DB.prepare("SELECT data FROM docs WHERE col='jdtry' AND id=?").bind(k).first(); let t = null; try { t = tr ? JSON.parse(tr.data) : null; } catch (e) { }
  const drop = async () => { if (t) await env.DB.prepare("DELETE FROM docs WHERE col='jdtry' AND id=?").bind(k).run(); };
  if (Math.abs(d) <= 0.001) { await drop(); if (op) await jdPut(env, Object.assign(op, { hist: (op.hist || []).concat({ got: op.got, d: op.d, by: op.by, at: op.at, why: op.why || "" }).slice(-20), got: T, d: 0, st: "match", by: o.who, at: now, endAt: now })); return {}; }
  if (!o.direct && !o.add && !(t && t.by === o.who && now - t.at < 6 * 36e5 && !(o.cid && t.cid === o.cid))) { await writeDoc(env, "jdtry", k, { k, code: o.code, name: o.name, q: T, sys, base: L.base, by: o.who, at: now, cid: o.cid || "" }); return { again: 1 }; }
  await drop();
  const p = await jdPrice(env, k), rec = { k, code: o.code, name: o.name, sys, got: T, d, p, val: r2(Math.abs(d) * p), base: op && !op.inc ? op.base : L.base, first: t && t.q !== T ? t.q : null, by: o.who, unv: o.unv ? 1 : 0, at: now, why: String(o.why || (o.add && op && op.why) || ""), st: "open", src: o.src };
  /* owner 29 Dec («يجرد العدد ثم يروح لرف ثاني ويلقى نفس الصنف فيزيده»): goods found on another shelf are added without counting everything again and without a question */
  if (o.add && d > 0) { rec.why = "لقى زيادة في رف ثاني"; rec.st = "ok"; rec.endAt = now; }
  if (op) { rec.hist = (op.hist || []).concat({ got: op.got, d: op.d, by: op.by, at: op.at, why: op.why || "" }).slice(-20); rec.at0 = op.at0 || op.at; rec.id = op.id; } else rec.id = "dd" + now.toString(36) + "-" + k;
  const id9 = await jdPut(env, rec); return o.add && rec.why ? {} : { id: id9 };
}
async function jdOwn(env, code, q) { const k = await alKey(env, jdKey(code)), op = await jdOpen(env, k); if (op) await jdPut(env, Object.assign(op, { st: "own", own: jdR(q), endAt: Date.now() })); }
/* a first count that differed and was never finished still reaches the owner */
async function jdStale(env) { const now = Date.now(); for (const r of (await env.DB.prepare("SELECT id, data FROM docs WHERE col='jdtry' AND at<?").bind(now - 18e5).all()).results || []) { const t = JSON.parse(r.data), op = await jdOpen(env, r.id); if (!op) { const p = await jdPrice(env, r.id), d = jdR(t.q - t.sys); await jdPut(env, { id: "dd" + now.toString(36) + "-" + r.id, k: r.id, code: t.code, name: t.name, sys: t.sys, got: t.q, d, p, val: r2(Math.abs(d) * p), base: t.base, by: t.by, at: t.at, why: "", inc: 1, st: "open" }); } await env.DB.prepare("DELETE FROM docs WHERE col='jdtry' AND id=?").bind(r.id).run(); } }
/* owner 29 Dec: items the records put below zero (more was sold than was ever counted) are listed for the staff to count, the largest first */
async function jdNeg(env) { try { const L = JSON.parse((await env.DB.prepare("SELECT v FROM meta WHERE k='short_l'").first() || {}).v || "{}").m || {}, K = Object.keys(L).filter(k => L[k][0] < 0).sort((a, b) => L[a][0] - L[b][0]).slice(0, 200); const st = JSON.parse((await env.DB.prepare("SELECT data FROM docs WHERE col='stock' AND id='main'").first()).data).items || {}, nm = new Map(); for (const [c, w] of (await posCat(env)).by) { const k = nqNorm(c); if (L[k] && !nm.has(k)) nm.set(k, [String(c), String(w[1] || "")]); } /* owner 29 Dec («حل كل المشاكل»): counts that may hold an invoice added twice (jdre/main, written once) are asked for too, until the shelf is counted again */ let re = {}; try { re = JSON.parse((await env.DB.prepare("SELECT data FROM docs WHERE col='jdre' AND id='main'").first() || {}).data || "{}").m || {}; } catch (e) { } const K2 = Object.keys(re).filter(k => !K.includes(k) && st[k] && +st[k].at === +re[k]), cat = (await posCat(env)).by; for (const [c, w] of cat) { const k = nqNorm(c); if (re[k] && !nm.has(k)) nm.set(k, [String(c), String(w[1] || "")]); }
  return K.filter(k => nm.has(k) && st[k] && +st[k].at === L[k][2]).concat(K2.filter(k => nm.has(k))).slice(0, 300).map(k => ({ id: "ng" + k, code: nm.get(k)[0], name: String(st[k].name || nm.get(k)[1]), t: "neg" })); } catch (e) { return []; } }
async function jdTodo(env, who) { return ((await env.DB.prepare("SELECT id, data FROM docs WHERE col='jddiff' AND json_extract(data,'$.st') IN ('open','re') ORDER BY at DESC LIMIT 300").all()).results || []).map(r => Object.assign(JSON.parse(r.data), { id: r.id })).filter(x => x.st === "re" || (!x.why && !x.inc && x.by === who)).map(x => ({ id: x.id, code: x.code, name: x.name, t: x.st === "re" ? "re" : "why" })); }
async function jdOwnerApi(env, req, me, p) {
  if (!me.owner) return json({ ok: false }, 403); const now = Date.now();
  if (req.method === "POST") {
    const o = await req.json().catch(() => ({})), id = String(o.id || "").slice(0, 60), act = String(o.act || ""), r = await env.DB.prepare("SELECT data FROM docs WHERE col='jddiff' AND id=?").bind(id).first(); if (!r) return json({ ok: false, err: "none" }, 404);
    const d = Object.assign(JSON.parse(r.data), { id });
    if (act === "ok") { d.st = "ok"; d.endAt = now; } else if (act === "re") { d.st = "re"; d.reAt = now; }
    else if (act === "charge") { const emp = String(o.emp || "").trim(); if (!(d.d < 0) || !EXPEMPS.includes(emp)) return json({ ok: false, err: "emp" }, 400); d.st = "charge"; d.emp = emp; d.endAt = now; }
    else if (act === "open") { const n = await jdOpen(env, d.k); if (n && n.id !== id) return json({ ok: false, err: "newer" }, 409); d.st = "open"; delete d.emp; delete d.endAt; } else return json({ ok: false }, 400);
    await jdPut(env, d); return json({ ok: true });
  }
  const L = ((await env.DB.prepare("SELECT id, data FROM docs WHERE col='jddiff' ORDER BY at DESC LIMIT 2000").all()).results || []).map(r => Object.assign(JSON.parse(r.data), { id: r.id })), m0 = Date.parse(posDay(now).slice(0, 7) + "-01T00:00:00+03:00"), M = L.filter(x => x.at >= m0 && !x.inc && x.st !== "match" && x.st !== "own"), sum = f => jdR(M.filter(f).reduce((s, x) => s + Math.abs(x.d), 0));
  const sh = ((await env.DB.prepare("SELECT json_extract(data,'$.u') u, json_extract(data,'$.openAt') a, COALESCE(json_extract(data,'$.closeAt'),json_extract(data,'$.closedAt')) z, json_extract(data,'$.st') st FROM docs WHERE col='posshift' ORDER BY at DESC LIMIT 400").all()).results || []);
  const opn = L.filter(x => x.st === "open"); for (const x of opn) { const n = {}; for (const s of sh) if (s.u && (+s.z || s.st === "open") && +s.a < x.at && (+s.z || now) > ((x.base || {}).at || x.at)) { const w = String(s.u).replace(/\s+(مبيعات|توصيل)$/, "").trim(); n[w] = (n[w] || 0) + 1; } x.duty = Object.entries(n).sort((a, b) => b[1] - a[1]); }
  return json({ ok: true, emps: EXPEMPS, open: opn, re: L.filter(x => x.st === "re"), done: L.filter(x => !["open", "re"].includes(x.st)).sort((a, b) => (b.endAt || 0) - (a.endAt || 0)).slice(0, 60), less: sum(x => x.d < 0), more: sum(x => x.d > 0), chg: EXPEMPS.map(e => { const c = M.filter(x => x.st === "charge" && x.emp === e); return [e, c.length, r2(c.reduce((s, x) => s + (x.val || 0), 0))]; }).filter(c => c[1]) });
}
/* owner 29 Dec: goods that came on an invoice but whose line has no barcode never entered the stock; and a line is not tied to the barcode of another item without his approval (a chips delivery went to the popcorn barcode) */
const bcK = s => String(s || "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[^0-9a-z\u0600-\u06ff]+/g, " ").trim();
async function bcLeft(env) {
  const all = async (q, ...a) => (await env.DB.prepare(q).bind(...a).all()).results || [], doc = async (c, i) => { const x = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(c, i).first(); try { return x ? JSON.parse(x.data) : {}; } catch (e) { return {}; } }, from = Math.max(Date.parse("2026-12-01T00:00:00+03:00"), Date.now() - 60 * 864e5);
  const done = new Set(), no = (await doc("bcno", "main")).m || {};
  for (const [k, v] of Object.entries((await doc("bclink", "main")).links || {})) if (v && v.code) { const i = k.indexOf("|"); done.add(k.slice(0, i) + "|" + bcK(k.slice(i + 1))); }
  for (const [k, v] of Object.entries((await doc("slmap", "main")).map || {})) if (v) done.add("|" + bcK(k));
  const by = new Set((await all("SELECT json_extract(d.data,'$.invId') i, json_extract(j.value,'$.line') l FROM docs d, json_each(d.data,'$.items') j WHERE d.col='slq' AND d.at>? AND COALESCE(json_extract(d.data,'$.status'),'') NOT IN ('rejected','cancelled') AND json_extract(j.value,'$.code') IS NOT NULL", from)).map(x => x.i + "|" + (x.l - 1)));
  const dr = new Set((await all("SELECT d.id, json_extract(j.value,'$.i') i FROM docs d, json_each(d.data,'$.items') j WHERE d.col='sldraft' AND d.at>? AND (json_extract(j.value,'$.skip')=1 OR COALESCE(json_extract(j.value,'$.bc'),'')<>'')", from)).map(x => x.id + "|" + x.i)), out = [];
  for (const x of await all("SELECT d.id, json_extract(d.data,'$.at') a, json_extract(d.data,'$.supplierId') s, json_extract(d.data,'$.cashier') c, json_extract(j.value,'$.i') i, json_extract(j.value,'$.q') q, json_extract(d.data,'$.ai.items['||json_extract(j.value,'$.i')||'].nameAr') na, json_extract(d.data,'$.ai.items['||json_extract(j.value,'$.i')||'].name') n FROM docs d, json_each(d.data,'$.rcLines') j WHERE d.col='ledger' AND json_extract(d.data,'$.at')>=? AND COALESCE(json_extract(d.data,'$.deleted'),0) IN (0,'') AND COALESCE(json_extract(j.value,'$.code'),'')='' AND COALESCE(json_extract(j.value,'$.fresh'),0)=0", from)) {
    const k = x.id + "|" + x.i; if (no[k] || by.has(k) || dr.has(k)) continue; const a = bcK(x.n), b = bcK(x.na); if ([a, b].some(z => z && (done.has(x.s + "|" + z) || done.has("|" + z)))) continue;
    out.push({ inv: x.id, i: x.i, at: +x.a || 0, s: x.s, by: x.c || "", n: x.na || x.n || "", q: +x.q || 0 });
  }
  const sn = new Map((await all("SELECT id, json_extract(data,'$.name') n FROM docs WHERE col='suppliers'")).map(x => [x.id, x.n])); for (const x of out) x.s = sn.get(x.s) || "";
  return out.sort((a, b) => b.at - a.at || a.i - b.i);
}
async function bcApi(env, req, me, p) {
  const now = Date.now(); if (me.viewAs && req.method === "POST") return json({ ok: false, err: "view" }, 403);
  if (p === "/api/bcl/ask" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), t = (v, n) => String(v == null ? "" : v).slice(0, n), key = t(o.key, 200), code = t(o.code, 40); if (key.indexOf("|") < 1 || !/^\d{3,20}$/.test(code)) return json({ ok: false }, 400);
    const id = (await sha(key + "|" + code)).slice(0, 24), ex = await env.DB.prepare("SELECT data FROM docs WHERE col='bcask' AND id=?").bind(id).first(); if (ex && JSON.parse(ex.data).st !== "ok") return json({ ok: true, st: JSON.parse(ex.data).st });
    await writeDoc(env, "bcask", id, { key, code, pn: t(o.pn, 120), pp: +o.pp || 0, pc: +o.pc || 0, ln: t(o.ln, 160), lc: +o.lc || 0, s: t(o.s, 80), inv: t(o.inv, 60), by: t(o.by, 40), at: now, st: "open" }); return json({ ok: true, st: "open" });
  }
  if (!me.owner) return json({ ok: false }, 403);
  if (p === "/api/bcl" && req.method === "GET") return json({ ok: true, ask: ((await env.DB.prepare("SELECT id, data FROM docs WHERE col='bcask' AND json_extract(data,'$.st')='open' AND json_extract(data,'$.t') IS NULL ORDER BY at DESC LIMIT 60").all()).results || []).map(x => Object.assign(JSON.parse(x.data), { id: x.id })), al: await alAsks(env), left: await bcLeft(env) });
  if (p === "/api/bcl/ans" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), id = String(o.id || "").slice(0, 40), x = await env.DB.prepare("SELECT data FROM docs WHERE col='bcask' AND id=?").bind(id).first(); if (!x) return json({ ok: false }, 404); const d = JSON.parse(x.data);
    if (d.t === "al") { if (d.st !== "open") return json({ ok: true }); if (o.yes) { if (!(await alLink(env, d.k, d.code, "المالك"))) return json({ ok: false }, 500); await bcokSet(env, d.k, d.code, d.by); } d.st = o.yes ? "ok" : "no"; d.ansAt = now; await writeDoc(env, "bcask", id, d); return json({ ok: true }); }
    if (o.yes) { const up = await env.DB.prepare("UPDATE docs SET data=json_set(data,?,json(?)), at=?, v=v+1 WHERE col='bclink' AND id='main'").bind('$.links."' + d.key.replace(/["\\]/g, "") + '"', JSON.stringify({ code: d.code, at: now, by: "المالك" }), now).run(); if (!(up.meta && up.meta.changes)) return json({ ok: false }, 500); }
    d.st = o.yes ? "ok" : "no"; d.ansAt = now; await writeDoc(env, "bcask", id, d); return json({ ok: true });
  }
  if (p === "/api/bcl/no" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), k = String(o.inv || "").slice(0, 60) + "|" + (+o.i || 0), x = await env.DB.prepare("SELECT data FROM docs WHERE col='bcno' AND id='main'").first(), d = x ? JSON.parse(x.data) : { m: {} }; d.m[k] = now; await writeDoc(env, "bcno", "main", d); return json({ ok: true });
  }
  return json({ ok: false }, 404);
}
async function xpAdj(env, code, delta, who, ref) {
  const cur = await jdCur(env); if (!cur) return { ok: false, why: "nojard" };
  const r = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("jardc/" + cur.id, code).first(); if (!r) return { ok: false, why: "nocount" };
  const x = JSON.parse(r.data), q0 = +x.q || 0, q1 = Math.max(0, Math.round((q0 + delta) * 1000) / 1000), eff = Math.round((q1 - q0) * 1000) / 1000;
  x.q = q1; x.xadj = (Array.isArray(x.xadj) ? x.xadj : []).concat([{ at: Date.now(), d: eff, ref, by: who }]).slice(-30);
  const k = await alKey(env, jdKey(code)), now = Date.now(), up = await env.DB.prepare("UPDATE docs SET data=json_set(data,?,ROUND(json_extract(data,?)+?,3),'$.at',?), at=?, v=v+1 WHERE col='stock' AND id='main' AND json_extract(data,?) IS NOT NULL").bind('$.items."' + k + '".qty', '$.items."' + k + '".qty', delta, now, now, '$.items."' + k + '".qty').run();
  if (up && up.meta && up.meta.changes) x.xadj[x.xadj.length - 1].s = 1;
  await writeDoc(env, "jardc/" + cur.id, code, x);
  return { ok: true, q0, q1, eff, sess: cur.id };
}
/* owner 28 Dec: the Lays 20.5 barcode sells a 14-pack while the supplier carton holds 84; sn = pieces per SALE, n = per supplier carton */
const carSn = p => +(p && p.sn) || +(p && p.n) || 0;
async function jdSold(env, code, at) { const one = async (c, under) => { const r = await env.DB.prepare("SELECT COALESCE(SUM(json_extract(l.value,'$[3]')),0) s, COALESCE(SUM(CASE WHEN json_extract(l.value,'$[2]')>0 AND json_extract(l.value,'$[2]')<? THEN json_extract(l.value,'$[3]') ELSE 0 END),0) u FROM docs d, json_each(d.data,'$.lines') l WHERE d.col>=? AND d.col<='posinv/9999' AND json_extract(d.data,'$.at')>? AND json_extract(l.value,'$[0]')=?").bind(under || 0, "posinv/" + posDay(at), at, String(c)).first(); return under == null ? +(r && r.s) || 0 : [+(r && r.s) || 0, +(r && r.u) || 0]; }; let s = await one(code);
  /* owner 9 Dec: «اربط الحبة بالكرتون» — a carton sold takes its pieces off the piece item (pairs in stockq/car: cc carton, pc piece, n pieces) */
  try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(), prs = cr ? (JSON.parse(cr.data).pairs || []) : []; for (const p of prs) if (String(p.pc) === String(code) && +p.n > 0 && String(p.cc) !== String(code)) { const w = (await posCat(env)).by.get(String(code)), [all, units] = await one(p.cc, 1.5 * (w ? +w[2] || 0 : 0)); s += (all - units) * carSn(p) + units; } } catch (e) { }
  return Math.round(s * 1000) / 1000; }
/* a carton item sent from an invoice line is paired with the piece item of the same line, so the pair list keeps itself up to date */
async function carPair(env, d) { if (!d || !d.invId || !Array.isArray(d.items) || !d.items.some(it => it && it.line != null)) return; const rs = (await env.DB.prepare("SELECT data FROM docs WHERE col='slq' AND json_extract(data,'$.invId')=?").bind(String(d.invId)).all()).results || []; const car = [], pc = {}; for (const r of rs) { let x; try { x = JSON.parse(r.data); } catch (e) { continue; } if (x.status === "rejected" || x.status === "cancelled") continue; for (const it of (x.items || [])) { if (!it || !it.code || it.line == null) continue; if (it.carton) { if (+it.ppu > 1) car.push(it); } else (pc[it.line] = pc[it.line] || new Set()).add(String(it.code)); } } if (!car.length) return; const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(), doc = cr ? JSON.parse(cr.data) : { pairs: [] }; doc.pairs = doc.pairs || []; let ch = 0; for (const c of car) { const P = [...(pc[c.line] || [])].filter(z => z !== String(c.code)); if (P.length !== 1) continue; const ex = doc.pairs.find(p => String(p.cc) === String(c.code)); if (ex) { if (String(ex.pc) !== P[0] || +ex.n !== +c.ppu) { ex.pc = P[0]; ex.n = +c.ppu; ch++; } } else { doc.pairs.push({ cc: String(c.code), pc: P[0], n: +c.ppu }); ch++; } } if (ch) { doc.at = Date.now(); await writeDoc(env, "stockq", "car", doc); } }
async function jdCarOf(env, c, code) { try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(), prs = cr ? (JSON.parse(cr.data).pairs || []) : []; return prs.filter(x => String(x.pc) === String(code) && +x.n > 0).map(x => { const w = c.by.get(String(x.cc)); return { cc: String(x.cc), n: carSn(x), name: w ? String(w[1] || "") : "" }; }); } catch (e) { return []; } }
/* owner 29 Dec («الماجي الأصفر موجود عدد كثير، الظاهر ما ربطه… أي شيء يربط خله دايركت يتغير»): boxes counted under the wholesale barcode, and deliveries read by it, stayed outside the piece item after the two were linked, so it showed less than nothing.
   1) when a link is made and the piece item had been counted by itself before (more than an hour earlier: a count made while linking already holds the boxes), the boxes left are poured into it once;
   2) a delivery recorded on a linked wholesale barcode is added to the piece item. What was poured is kept in carcr/main */
async function carPour(env, only) {
  const rd = async (c, i) => { const x = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(c, i).first(); try { return x ? JSON.parse(x.data) : {}; } catch (e) { return {}; } };
  const P = ((await rd("stockq", "car")).pairs || []).filter(p => p && p.cc && p.pc && +p.n > 0 && String(p.cc) !== String(p.pc) && (!only || nqNorm(p.cc) === nqNorm(only)));
  const done = await rd("carcr", "main"), dp = done.p || {}, dl = done.l || {}, AL = await alMap(env), main = c => { const k = nqNorm(c); return AL[k] ? AL[k].k : k; }, out = [], now = Date.now();
  const put = async (k, A, add, by) => { const L = await jdLeft(env, k); if (!L) return false; const q = jdR(L.left + add); await alPut(env, k, Object.assign({}, A, { qty: q, at: Date.now(), by, src: "auto", jd: 1, pend: false, ct: ctOf(A) })); out.push([k, L.left, q, by]); return true; };
  /* when somebody last counted the shelf (ct is carried by the records written here) */
  const ctOf = A => A.src === "auto" && +A.ct > 0 ? +A.ct : +A.at || 0;
  const counted = v => !!(v && v.qty != null && (v.jd || v.src === "jard" || v.src === "chk"));
  const st = (await rd("stock", "main")).items || {}; let fix = null, ch = 0;
  const salesOf = async (cc, from) => ((await env.DB.prepare("SELECT json_extract(d.data,'$.at') t, json_extract(l.value,'$[0]') c, json_extract(l.value,'$[2]') p, json_extract(l.value,'$[3]') q FROM docs d, json_each(d.data,'$.lines') l WHERE d.col>=? AND d.col<'posinv0' AND json_extract(d.data,'$.at')>? AND ltrim(json_extract(l.value,'$[0]'),'0')=?").bind("posinv/" + posDay(from), from, cc).all()).results || []);
  /* owner 29 Dec («لو حصل خطأ بكرة… دايركت النظام يتعرف من نفسه ويتغير العدد»): the size of a linked box was corrected, or the link was removed: what had been poured is corrected with it, unless the shelf was counted again since */
  for (const key of new Set([...Object.keys(dp), ...Object.values(dl).map(x => x.k).filter(Boolean)])) {
    const [cc, k] = key.split("|"); if (only && cc !== nqNorm(only)) continue; const p = P.find(x => nqNorm(x.cc) === cc && main(x.pc) === k), n2 = p ? carSn(p) : 0, E = [...(dp[key] ? [[dp[key].boxes, dp[key]]] : []), ...Object.values(dl).filter(x => x.k === key && x.n > 1).map(x => [x.q, x])]; if (!E.length || E.every(x => x[1].n === n2)) continue;
    const A = st[k], n1 = E[0][1].n; if (counted(A) && A.src === "auto") {
      if (!fix) { await arrFill(env); await shortSave(env); fix = await carFix(env); }
      const t0 = Math.min(...E.map(x => x[1].at)), gone = (await salesOf(cc, t0)).reduce((x, y) => y.t <= A.at && y.c != null && +y.p > 0 ? x + (+y.q || 0) : x, 0), boxes = E.reduce((x, y) => x + y[0], 0) - gone;
      if (!(await put(k, A, (n2 - n1) * boxes, p ? "تعديل الجملة" : "فك الجملة"))) continue; st[k] = await alItem(env, k);
    }
    ch = 1; for (const x of E) x[1].n = n2; if (!p) { delete dp[key]; for (const i in dl) if (dl[i].k === key) { dl[i].k = ""; dl[i].cc = cc; } }
  }
  for (const p of P) {
    const cc = nqNorm(p.cc), k = main(p.pc), key = cc + "|" + k, C = st[cc], A = st[k], t = p.at0 != null ? +p.at0 : +p.at || 0;
    if (dp[key] || !t || !counted(A) || !(t - ctOf(A) > 36e5)) continue; const cn = counted(C); if (!cn) { const L = await jdLeft(env, k); if (!L || !(L.left < 0)) continue; }
    /* the stored figures may be older than the link */
    if (!fix) { await arrFill(env); await shortSave(env); fix = await carFix(env); }
    const sold = from => all.reduce((s, x) => x.t > from && fix(x.c, x.p) === cc ? s + (+x.q || 0) : s, 0), from = cn ? Math.min(+A.at || 0, +C.at || 0) : +A.at || 0;
    const all = await salesOf(cc, from);
    const back = Object.values(dl).filter(x => !x.k && x.cc === cc && x.n === 0 && x.ra > ((C && +C.at) || 0)), boxes = cn ? Math.max(0, (+C.qty || 0) - sold(+C.at || 0)) : 0, n = carSn(p), add = back.reduce((x, y) => x + y.q, 0);
    /* the piece item had been charged for every box sold since its own count: those boxes came out of the box stock. When the boxes were never counted, their past sales are only taken back if they had pushed the item below nothing: then they were not in the count */
    if (!cn) { const L = await jdLeft(env, k), x9 = n * sold(+A.at || 0); if (!L || !(L.left < 0) || L.left + x9 < 0 || !x9 || L.base.arr > 0) continue; /* 29 Dec: boxes that came after the count are the boxes that were sold */ }
    if (await put(k, A, n * (sold(+A.at || 0) + boxes + add), "ربط الجملة")) { dp[key] = { at: Date.now(), boxes, n }; for (const x of back) Object.assign(x, { k: key, n, at: Date.now() }); }
  }
  /* deliveries on a wholesale barcode are written by arrFill (29 Dec) */
  if (out.length || ch) { await writeDoc(env, "carcr", "main", { p: dp, l: dl, at: now }); await shortDrop(env); }
  return out;
}
/* owner 29 Dec («راجعه»: Dairy Milk 9g asked for 1,889): the size typed for a wholesale barcode was the supplier's whole carton (24 × 12 = 288) while the barcode rung at the till is one box of 24, so every box sold counted as 288 pieces. When the size is at least 1.8 times what the costs say, and a divisor of it fits the cost within 5% and the price too, that divisor is the pieces per sale (sn). n stays the supplier's carton */
const carSize = (n, kc, ki, pc, pi) => { if (!(n > 1 && kc > 0 && ki > 0 && pc > 0 && pi > 0)) return 0; const k = kc / ki, p = pc / pi; if (n < 1.8 * k || n < 1.8 * p || k < 1.8) return 0; let b = 0; for (let d = 2; d < n; d++) if (n % d === 0 && Math.abs(d / k - 1) <= 0.05 && p / d >= 0.7 && p / d <= 1.15 && (!b || Math.abs(d - k) < Math.abs(b - k))) b = d; return b; };
async function carHeal(env) {
  const x = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(); if (!x) return 0; const P = JSON.parse(x.data).pairs || [], cat = await posCat(env), by = new Map(), now = Date.now(); let ch = 0; for (const [c, w] of cat.by) by.set(nqNorm(c), w);
  for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.sn) continue; const c = by.get(nqNorm(p.cc)), q = by.get(nqNorm(p.pc)); if (!c || !q) continue; const d = carSize(+p.n, +c[3], +q[3], +c[2], +q[2]); if (!d) continue;
    const u = await env.DB.prepare("UPDATE docs SET data=json_set(data,?,?,'$.at',?), at=?, v=v+1 WHERE col='stockq' AND id='car' AND json_extract(data,?)=?").bind("$.pairs[" + i + "].sn", d, now, now, "$.pairs[" + i + "].cc", String(p.cc)).run(); if (u && u.meta && u.meta.changes) ch++; }
  if (ch) { POSCAT = null; await shortDrop(env); } return ch;
}
async function jdRows(env, id) { return ((await env.DB.prepare("SELECT id,data FROM docs WHERE col=?").bind("jardc/" + id).all()).results || []).map(x => JSON.parse(x.data)); }
/* owner 30 Nov: in الجرد an item with no photo cannot be counted until it is photographed — «has a photo» is the same test the ledger uses (cashier photo of the barcode under a year, an uploaded photo by name, or the price-page sheet photo) */
let JDPH = null;
async function jdPhLoad(env) {
  if (JDPH && Date.now() - JDPH.t < 60000) return JDPH;
  const rd = async id => { const r = await env.DB.prepare("SELECT data FROM docs WHERE col='pgimg' AND id=?").bind(id).first(); try { return r ? JSON.parse(r.data) : {}; } catch (e) { return {}; } };
  const [m, a, b] = await Promise.all([rd("main"), rd("i0"), rd("i1")]), nm = s => String(s || "").replace(/\s+/g, " ").trim(), nu = new Set(), up = new Map(), ni = new Map(), bad = (m.bad && typeof m.bad === "object") ? m.bad : {};
  /* owner 9 Dec: a photo marked wrong (pgimg/main.bad) is nobody's photo any more — see the note at the ledger patches */
  for (const k of Object.keys(m.upl || {})) if (!bad[m.upl[k]]) { nu.add(nm(k)); up.set(nm(k), m.upl[k]); }
  for (const o of [a.idx || {}, b.idx || {}]) for (const k of Object.keys(o)) ni.set(nm(k), o[k]);
  JDPH = { t: Date.now(), z: m.z || [], cph: m.cph || {}, bad, nu, up, ni, nm }; return JDPH;
}
/* the same photo, as something a screen can draw: {u: asset, by, at} or {z: sheet, i: place on it} */
function phOf(P, code, names) {
  const c = P.cph[jdKey(code)]; if (c && c.id && !P.bad[c.id] && Date.now() - (+c.at || 0) < 365 * 864e5) return { u: c.id, by: c.by || "", at: +c.at || 0 };
  for (const n of names) { const k = P.nm(n); if (!k) continue; if (P.up.has(k)) return { u: P.up.get(k) }; const i = P.ni.get(k); if (i != null && P.z[Math.floor(i / 25)]) return { z: P.z[Math.floor(i / 25)], i: i % 25 }; }
  return null;
}
/* owner 29 Dec («حط الصورة… وحطه مكان الباركود… يقدر يتأكد إنه هذا هو ولا لا»): a package can carry a barcode other than the registered one. bcal/main.m = {second barcode: {k: the item, c, at, by}} — written only on his approval. From then on both barcodes are one item: one count, sales and deliveries of both */
async function alMap(env) { const r = await env.DB.prepare("SELECT data FROM docs WHERE col='bcal' AND id='main'").first(); try { return (r && JSON.parse(r.data).m) || {}; } catch (e) { return {}; } }
async function alKey(env, k) { const a = (await alMap(env))[k]; return a ? a.k : k; }
const alLog = (env, k, why, rec) => writeDoc(env, "bcallog", Date.now().toString(36) + rnd().slice(0, 5), { k, why, rec, at: Date.now() });
const alItem = async (env, k) => { const r = await env.DB.prepare("SELECT json_extract(data,?) x FROM docs WHERE col='stock' AND id='main'").bind('$.items."' + k + '"').first(); try { return r && r.x ? JSON.parse(r.x) : null; } catch (e) { return null; } };
const alPut = (env, k, rec) => env.DB.prepare("UPDATE docs SET data=json_set(data,?,json(?),'$.at',?), at=?, v=v+1 WHERE col='stock' AND id='main'").bind('$.items."' + k + '"', JSON.stringify(rec), Date.now(), Date.now()).run();
const alDel = (env, k) => env.DB.prepare("UPDATE docs SET data=json_remove(data,?), at=?, v=v+1 WHERE col='stock' AND id='main'").bind('$.items."' + k + '"', Date.now()).run();
/* a count or an invoice saved under the second barcode goes to the item itself; the removed record is kept in bcallog */
async function alFold(env) {
  const m = await alMap(env); let ch = 0;
  for (const b in m) {
    const k = m[b].k, B = await alItem(env, b), A = await alItem(env, k);
    if (B) { await alLog(env, b, "fold", B); if (["jard", "chk", "cnt"].includes(B.src) && B.qty != null && (!A || (+B.at || 0) > (+A.at || 0))) await alPut(env, k, Object.assign({}, A || {}, { qty: B.qty, at: B.at, by: B.by, src: B.src, jd: 1, pend: false, name: (A && A.name) || B.name, alias: [...new Set([...((A && A.alias) || []), b])] })); await alDel(env, b); ch = 1; }
    const A2 = await alItem(env, k); if (A2 && !(A2.alias || []).map(nqNorm).includes(b)) { await alPut(env, k, Object.assign({}, A2, { alias: [...(A2.alias || []), b] })); ch = 1; }
  }
  if (ch) await shortDrop(env);
}
const bcFind = (cat, k) => { for (const [c, w] of cat.by) if (nqNorm(c) === k) return w; return null; };
/* owner approved: the package of item a carries barcode scan */
async function alLink(env, a, scan, by) {
  const m = await alMap(env), k = m[a] ? m[a].k : a, b = nqNorm(scan), now = Date.now(); if (!k || !b) return false; if (k === b || (m[b] && m[b].k === k)) return true; if (m[b]) return false;
  const cat = await posCat(env), wa = bcFind(cat, k), wb = bcFind(cat, b), A = await alItem(env, k), B = await alItem(env, b); if (!wa) return false;
  const la = A ? await jdLeft(env, k) : null, lb = B ? await jdLeft(env, b) : null;
  if (!wb) { const r = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let d = {}; try { if (r) d = JSON.parse(r.data); } catch (e) { return false; } d.m = d.m || {}; d.n = d.n || {}; d.n[scan] = [String(scan), String(wa[1] || "").slice(0, 80), +wa[2] || 0, +wa[3] || 0, 0, 0, +wa[2] || 0]; d.at = now; await writeDoc(env, "posnm", "main", d); POSCAT = null; }
  const m2 = Object.assign({}, m); for (const x in m2) if (m2[x].k === b) m2[x] = Object.assign({}, m2[x], { k }); m2[b] = Object.assign({ k, c: String(scan), at: now, by }, wb ? {} : { nw: 1 }); await writeDoc(env, "bcal", "main", { m: m2, at: now }); POSCAT = null;
  const alias = [...new Set([...((A && A.alias) || []), ...((B && B.alias) || []), b])].filter(x => nqNorm(x) !== k);
  /* each barcode was counted by itself, so what is left of the two is added up */
  if (A || B) { await alLog(env, k, "link", { A, B, la: la && la.left, lb: lb && lb.left }); await alPut(env, k, lb ? Object.assign({}, B, A || {}, { qty: jdR((la ? la.left : 0) + lb.left), at: now, by: "ربط باركود", src: "jard", jd: 1, pend: false, alias }) : Object.assign({}, A || { name: String(wa[1] || "") }, { alias })); if (B) await alDel(env, b); }
  await shortDrop(env); return true;
}
const bcokSet = (env, k, c, by) => env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO docs (col,id,data,v,at) VALUES ('bcok','main','{\"m\":{}}',1,?)").bind(Date.now()), env.DB.prepare("UPDATE docs SET data=json_set(data,?,json(?)), v=v+1, at=? WHERE col='bcok' AND id='main'").bind('$.m."' + k + '"', JSON.stringify({ c, by, at: Date.now() }), Date.now())]);
/* what the card of an item in «النواقص» shows on top: its photo, its barcode, who checked it, and a change that waits for the owner. Read fresh, not from the stored list */
async function shCard(env, v) {
  try {
    const P = await jdPhLoad(env), ok = await env.DB.prepare("SELECT data FROM docs WHERE col='bcok' AND id='main'").first(), O = ok ? JSON.parse(ok.data).m || {} : {}, W = {};
    for (const r of (await env.DB.prepare("SELECT data FROM docs WHERE col='bcask' AND json_extract(data,'$.st')='open' AND json_extract(data,'$.t')='al'").all()).results || []) { const d = JSON.parse(r.data); W[d.k] = d.code; }
    return Object.assign({}, v, { items: v.items.map(x => { const k = nqNorm(x.c), o = {}, p = phOf(P, x.c, [x.n]); if (p) o.ph = p; if (O[k]) o.bk = O[k]; if (W[k]) o.bw = W[k]; return Object.assign({}, x, o); }) });
  } catch (e) { return v; }
}
/* owner 29 Dec («خل فيه تعديل الاسم»): the name corrected from the shortage card is the item's name everywhere at once, the same way as from the POS, and it is listed for the owner in the item changes */
async function shName(env, req, me) {
  const o = await req.json().catch(() => ({})), nm = String(o.name || "").replace(/\s+/g, " ").trim().slice(0, 80), k = await alKey(env, nqNorm(o.code)), w = bcFind(await posCat(env), k), now = Date.now(); if (nm.length < 2 || !w) return json({ ok: false, err: w ? "name" : "item" }, 400);
  const code = String(w[0]), A = await alItem(env, k), n0 = String(w[1] || ""), was = String((A && A.name) || n0), by = me.owner ? "المالك" : String(o.emp || me.name || "الكاشير").slice(0, 40); if (nm === was && nm === n0) return json({ ok: true, name: nm });
  /* a photo that is kept under the old name goes with the new one */
  try { const f = phOf(await jdPhLoad(env), code, [was, n0]); if (f && !f.at) { const id = f.u ? "main" : "i0", r = await env.DB.prepare("SELECT data FROM docs WHERE col='pgimg' AND id=?").bind(id).first(), d = JSON.parse(r.data), M = f.u ? (d.upl = d.upl || {}) : (d.idx = d.idx || {}); let i = null; if (!f.u) { const P = await jdPhLoad(env); i = P.ni.get(P.nm(was)); if (i == null) i = P.ni.get(P.nm(n0)); } M[nm] = f.u || i; await writeDoc(env, "pgimg", id, d); JDPH = null; } } catch (e) { }
  const nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = {}; try { if (nr) no = JSON.parse(nr.data); } catch (e) { return json({ ok: false }, 500); } no.m = no.m || {}; no.m[code] = nm; if (no.n && no.n[code]) no.n[code][1] = nm; no.at = now; await writeDoc(env, "posnm", "main", no); POSCAT = null;
  if (A) await alPut(env, k, Object.assign({}, A, { name: nm }));
  try { const cj = await jdCur(env), r = cj && await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("jardc/" + cj.id, code).first(); if (r) { const x = JSON.parse(r.data); x.old = x.old || x.name; x.rn = nm; await writeDoc(env, "jardc/" + cj.id, code, x); } } catch (e) { }
  await writeDoc(env, "positem", "e" + now.toString(36) + "s" + Math.random().toString(36).slice(2, 5), { code, u: by, by: me.email || "", br: "shop", src: "short", day: posDay(now), t: posTime(now), at: now, seen: !!me.owner, k: "name", n0: was, n1: nm });
  await shortDrop(env); return json({ ok: true, name: nm });
}
async function shBc(env, req, me, p) {
  const o = await req.json().catch(() => ({})), cat = await posCat(env), m = await alMap(env), k0 = nqNorm(o.code), k = m[k0] ? m[k0].k : k0, scan = String(o.scan || "").replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/\s/g, ""), b0 = nqNorm(scan), b = m[b0] ? m[b0].k : b0, by = me.owner ? "المالك" : String(o.emp || me.name || "الكاشير").slice(0, 40), now = Date.now();
  if (!/^\d{3,14}$/.test(scan) || !k || !b) return json({ ok: false, err: "bc" }, 400); const wa = bcFind(cat, k); if (!wa) return json({ ok: false, err: "none" }, 404);
  if (k === b) { if (p === "/api/short/bc") await bcokSet(env, k, scan, by); return json({ ok: true, r: "ok", c: scan, by }); }
  let prs = []; try { prs = JSON.parse((await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first()).data).pairs || []; } catch (e) { }
  const cr = prs.find(x => nqNorm(x.cc) === b0 && (m[nqNorm(x.pc)] ? m[nqNorm(x.pc)].k : nqNorm(x.pc)) === k); if (cr) return json({ ok: true, r: "car", n: carSn(cr) });
  const wb = bcFind(cat, b), other = prs.some(x => nqNorm(x.cc) === b0 || nqNorm(x.cc) === k);
  if (p === "/api/short/bc") { if (!wb && scan.length < 6) return json({ ok: false, err: "bc" }, 400); const P = await jdPhLoad(env); return json(wb ? { ok: true, r: "other", c: String(wb[0]), n: String(wb[1] || ""), car: other ? 1 : 0, ph: phOf(P, wb[0], [wb[1]]) } : { ok: true, r: "new", c: scan }); }
  /* a carton barcode is not a second barcode of the piece */
  if (other) return json({ ok: false, err: "car" }, 400);
  if (me.owner) { if (!(await alLink(env, k, wb ? String(wb[0]) : scan, by))) return json({ ok: false }, 500); await bcokSet(env, k, scan, by); return json({ ok: true, done: 1 }); }
  const id = "al" + (await sha(k + "|" + b)).slice(0, 22), ex = await env.DB.prepare("SELECT data FROM docs WHERE col='bcask' AND id=?").bind(id).first(); if (ex) { const s = JSON.parse(ex.data).st; if (s !== "ok") return json({ ok: true, st: s }); }
  await writeDoc(env, "bcask", id, { t: "al", k, a: String(wa[0]), code: wb ? String(wb[0]) : scan, nw: wb ? 0 : 1, by, at: now, st: "open" }); return json({ ok: true, st: "open" });
}
/* the same requests for the owner, with both sides side by side */
async function alAsks(env) {
  const L = (await env.DB.prepare("SELECT id, data FROM docs WHERE col='bcask' AND json_extract(data,'$.st')='open' AND json_extract(data,'$.t')='al' ORDER BY at DESC LIMIT 60").all()).results || []; if (!L.length) return [];
  const cat = await posCat(env), P = await jdPhLoad(env), out = [], side = async c => { const w = bcFind(cat, nqNorm(c)), l = await jdLeft(env, nqNorm(c)); return { c, n: w ? String(w[1] || "") : "", p: w ? +w[2] || 0 : 0, left: l ? l.left : null, ph: phOf(P, c, [w ? w[1] : ""]) }; };
  for (const r of L) { const d = JSON.parse(r.data); out.push({ id: r.id, by: d.by, at: d.at, nw: d.nw, a: await side(d.a), b: d.nw ? { c: d.code } : await side(d.code) }); }
  return out;
}
async function jdHasPh(env, code, name) {
  try {
    const P = await jdPhLoad(env), c = P.cph[jdKey(code)]; if (c && c.id && !P.bad[c.id] && Date.now() - (+c.at || 0) < 365 * 864e5) return true;
    for (const k of [P.nm(name), P.nm(code)]) { if (!k) continue; if (P.nu.has(k)) return true; const i = P.ni.get(k); if (i != null && P.z[Math.floor(i / 25)]) return true; }
    return false;
  } catch (e) { return true; }
}
async function posJardApi(env, req, me, p, q) {
  if (!p.startsWith("/api/pos/jard")) return null;
  const c = await posCat(env), total = c.by.size;
  if (p === "/api/pos/jard/ph") { const code = String(q.get("code") || "").trim().slice(0, 40), w = c.by.get(code), nm = w ? String(w[1] || "") : String(q.get("name") || ""); let cnt = null; try { const cj = await jdCur(env); if (cj && code) { const ex = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("jardc/" + cj.id, code).first(); if (ex) { const r0 = JSON.parse(ex.data); if (r0 && r0.at) { const fr = Date.now() - (+r0.at) <= 8 * 3600e3; /* owner 29 Dec («ليش غيرتها، كانت تجي مجرود كذا وبيع كذا»): the staff sees the count, what came in, what was sold and what is left, and can add to it; a change still needs a reason and reaches the owner */ cnt = { q: +r0.q || 0, at: +r0.at, by: Object.keys(r0.by || {}).slice(0, 3), fresh: fr, sold: 0 }; const lf = await jdLeft(env, jdKey(code)); if (lf) { cnt.left = lf.left; cnt.sold = lf.base.sold; cnt.q = lf.base.q; cnt.in = lf.base.arr; cnt.adj = lf.base.adj; if (lf.base.at) cnt.at = lf.base.at; cnt.inv = lf.base.src === "auto" ? 1 : 0; } else { try { cnt.sold = await jdSold(env, code, +r0.at); } catch (e) { } } } } } } catch (e) { } return json({ ok: true, has: await jdHasPh(env, code, nm), cnt, car: await jdCarOf(env, c, code) }); }
  /* owner 9 Dec: «يجرد بالحبة ويحط باركود الجملة» — while counting a piece item the cashier scans its wholesale barcode and says how many pieces it holds; a sale of that barcode then takes that many pieces off (pairs in stockq/car) */
  /* owner 9 Dec: a wholesale barcode whose piece item is not registered is not added by the cashier — it goes to the owner (alerts) to decide */
  if (p === "/api/pos/jard/carreq" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), cc = String(o.cc || "").trim().slice(0, 40), pc = String(o.pc || "").trim().slice(0, 40), n = Math.round((+o.n || 0) * 1000) / 1000, now = Date.now(); if (!cc) return json({ ok: false });
    try { const ad = await env.DB.prepare("SELECT data FROM docs WHERE col='diag' AND id='alerts'").first(); let a0 = {}; try { if (ad) a0 = JSON.parse(ad.data); } catch (e) { } const items = (a0.items || []).slice(); items.unshift({ at: now, t: "باركود جملة يحتاج اعتمادك: " + cc + " (×" + n + ") — باركود الحبة " + (pc || "ما انكتب") + " غير مسجل — من " + (me.name || me.email) }); a0.items = items.slice(0, 200); await writeDoc(env, "diag", "alerts", a0); } catch (e) { return json({ ok: false }); }
    return json({ ok: true });
  }
  if (p === "/api/pos/jard/car" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), pc = String(o.pc || "").trim().slice(0, 40), wp = c.by.get(pc), n = Math.round((+o.n || 0) * 1000) / 1000;
    let wc = c.by.get(String(o.cc || "").trim().slice(0, 40)); if (!wc) { const z = String(o.cc || "").trim().replace(/^0+/, ""); if (z) for (const x of c.by.values()) if (String(x[0]).replace(/^0+/, "") === z) { wc = x; break; } }
    /* owner 9 Dec («ينضاف، لكنه يجيني وأنا أقدر أرجعه»): the piece barcode is not registered — the pack is added with the name and price the cashier types so he can sell it, it is flagged to the owner («الجديد» + alerts) and the owner can take it back */
    if (!wp) { const nmP = String(o.name || "").replace(/\s+/g, " ").trim().slice(0, 80), ppP = Math.round((+o.p || 0) * 100) / 100, rawP = String(o.cc || "").trim(), nowP = Date.now(), unP = me.name || me.email;
      if (wc || o.del || nmP.length < 2 || !(ppP > 0 && ppP <= 5000) || !/^\d{6,14}$/.test(rawP) || !(n > 1 && n <= 5000)) return json({ ok: false, err: "pc" });
      const nrP = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let noP = { m: {} }; try { if (nrP) noP = JSON.parse(nrP.data); } catch (e) { } noP.n = noP.n || {};
      noP.n[rawP] = [rawP, nmP, ppP, 0, 0, 0, ppP]; noP.at = nowP; await writeDoc(env, "posnm", "main", noP); POSCAT = null;
      try { await writeDoc(env, "positem", "e" + nowP.toString(36) + "w" + Math.random().toString(36).slice(2, 5), { code: rawP, u: unP, by: me.email || "", br: "shop", day: posDay(nowP), t: posTime(nowP), at: nowP, seen: false, k: "new", n1: nmP, p1: ppP, ws: { pc, n } }); } catch (e) { }
      try { const ad = await env.DB.prepare("SELECT data FROM docs WHERE col='diag' AND id='alerts'").first(); let a0 = {}; try { if (ad) a0 = JSON.parse(ad.data); } catch (e) { } const items = (a0.items || []).slice(); items.unshift({ at: nowP, t: "جملة انضافت بدون حبة مسجلة: " + nmP + " (" + rawP + " ×" + n + ") بسعر " + ppP + " — باركود الحبة " + pc + " — من " + unP + " — ترجعها من «الجديد»" }); a0.items = items.slice(0, 200); await writeDoc(env, "diag", "alerts", a0); } catch (e) { }
      return json({ ok: true, row: [rawP, nmP, ppP], pend: true }); }
    /* owner 9 Dec: a wholesale barcode that is not registered is registered here — the piece item's name with «×N», and the sale price the cashier types (suggested: piece price × N) */
    if (!wc) { const raw = String(o.cc || "").trim(), nmN = (String(wp[1] || "").replace(/\s+/g, " ").trim() + " ×" + n).slice(0, 80), sp = Math.round((+wp[2] || 0) * n * 100) / 100, /* owner 9 Dec: «السعر ينحسب على حسب العدد» — the wholesale price is the piece price × N, worked out here; the cashier types it only when the piece item has no price */ pp = sp > 0 && sp <= 5000 ? sp : Math.round((+o.p || 0) * 100) / 100, now0 = Date.now(), un0 = me.name || me.email;
      if (o.del) return json({ ok: false, err: "nf" }); if (!/^\d{6,14}$/.test(raw)) return json({ ok: false, err: "bc" }); if (!(n > 1 && n <= 5000)) return json({ ok: false, err: "n" });
      if (!(pp > 0 && pp <= 5000)) return json({ ok: false, err: "nf", name: nmN, sp });
      const nr0 = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no0 = { m: {} }; try { if (nr0) no0 = JSON.parse(nr0.data); } catch (e) { } no0.m = no0.m || {}; no0.p = no0.p || {}; no0.n = no0.n || {}; no0.pb = no0.pb || {};
      wc = [raw, nmN, pp, Math.round((+wp[3] || 0) * n * 100) / 100, 0, 0, pp]; no0.n[raw] = wc; no0.at = now0; await writeDoc(env, "posnm", "main", no0); POSCAT = null; try { c.by.set(raw, wc); } catch (e) { }
      try { await writeDoc(env, "positem", "e" + now0.toString(36) + "c" + Math.random().toString(36).slice(2, 5), { code: raw, u: un0, by: me.email || "", br: "shop", src: "jard", day: posDay(now0), t: posTime(now0), at: now0, seen: false, k: "new", n1: nmN, p1: pp }); } catch (e) { } }
    const cc = String(wc[0]); if (cc === String(wp[0])) return json({ ok: false, err: "same" });
    const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(), doc = cr ? JSON.parse(cr.data) : { pairs: [] }; doc.pairs = doc.pairs || [];
    const ex = doc.pairs.find(x => String(x.cc) === cc);
    if (o.del) { if (!me.owner) return json({ ok: false, err: "auth" }, 403); doc.pairs = doc.pairs.filter(x => !(String(x.cc) === cc && String(x.pc) === pc)); }
    else { if (!(n > 1 && n <= 5000)) return json({ ok: false, err: "n" }); if (ex && String(ex.pc) !== pc) { const wo = c.by.get(String(ex.pc)); return json({ ok: false, err: "used", name: wo ? String(wo[1] || "") : String(ex.pc) }); } if (doc.pairs.some(x => String(x.pc) === cc)) return json({ ok: false, err: "ispc" }); const rec = { cc, pc, n, by: me.name || me.email, at: Date.now() }; if (ex) { rec.at0 = ex.at0 != null ? ex.at0 : +ex.at || 0; Object.assign(ex, rec); delete ex.sn; } else doc.pairs.push(rec); }
    doc.at = Date.now(); await writeDoc(env, "stockq", "car", doc); POSCAT = null; try { await carHeal(env); } catch (e) { } try { await carPour(env, cc); } catch (e) { } return json({ ok: true, car: await jdCarOf(env, c, pc), row: o.del ? null : [cc, (String(wp[1] || "").replace(/\s+/g, " ").trim() + " ×" + n).slice(0, 90), +wc[2] || 0] });
  }
  if (p === "/api/pos/jard/photo" && req.method === "POST") {
    const code = String(q.get("code") || "").trim().slice(0, 40), w = c.by.get(code), nm = (w ? String(w[1] || "") : String(q.get("name") || "")).replace(/\s+/g, " ").trim().slice(0, 120), un = me.name || me.email, now = Date.now();
    if (!code) return json({ ok: false, err: "code" });
    const buf = await req.arrayBuffer(), mime = String(req.headers.get("Content-Type") || "image/jpeg").split(";")[0];
    if (!buf.byteLength || buf.byteLength > 12 * 1048576 || !/^image\//.test(mime)) return json({ ok: false, err: "img" });
    const r = await putAsset(env, "d" + now.toString(36) + rnd().slice(0, 10), buf, mime);
    const mr = await env.DB.prepare("SELECT data FROM docs WHERE col='pgimg' AND id='main'").first(); let M = {}; try { if (mr) M = JSON.parse(mr.data); } catch (e) { }
    const cph = Object.assign({}, M.cph || {}), upl = Object.assign({}, M.upl || {}); cph[jdKey(code)] = { id: r.id, at: now, by: un }; if (nm) upl[nm] = r.id;
    await writeDoc(env, "pgimg", "main", Object.assign({}, M, { upl, cph })); JDPH = null;
    return json({ ok: true, id: r.id });
  }
  if (p === "/api/pos/jard") {
    const cur = await jdCur(env); if (!cur) return json({ ok: true, cur: null, total });
    const R = await jdRows(env, cur.id), us = {}; for (const x of R) for (const u in (x.by || {})) us[u] = (us[u] || 0) + 1;
    /* owner 29 Nov: the cashier sees everything he counted, not the last 12 */ /* owner 29 Nov: «الترتيب على حسب الجرد» — both lists follow the order the items were counted in (owner's choice: last counted on top), not the last edit */ const jdT0 = x => { if (+x.at0 > 0) return +x.at0; try { const c = x.cids && x.cids[0]; if (c && c.length > 8) { const t = parseInt(String(c).slice(0, -6), 36); if (t > 1.6e12 && t <= (+x.at || 9e15)) return t; } } catch (e) { } return +x.at || 0; };
    /* owner 9 Dec: «آخر ما جرد بالترتيب» — an item he counted or corrected goes to the top of his list so he can check it */ const mine = R.filter(x => x.u === (me.name || me.email)).sort((a, b) => (+b.at || 0) - (+a.at || 0)).slice(0, 1500).map(x => { const y = Object.assign({}, x); delete y.cids; delete y.prev; if (y.nw && !(+y.p > 0)) { const w0 = c.by.get(String(y.code)); if (w0) y.p = +w0[2] || 0.01; } if (!me.owner) { delete y.xadj; } return y; });
    /* owner 29 Nov: a new (unregistered) item carries its sale price; the ones added before without a price are listed in red until priced */
    const nopA = R.filter(x => x.nw && !(+x.p > 0) && !c.by.get(String(x.code))).sort((a, b) => jdT0(b) - jdT0(a));
    return json({ ok: true, cur, total, n: R.filter(x => !x.nw).length, nw: R.filter(x => x.nw).length, us, todo: me.owner ? [] : (await jdTodo(env, me.name || me.email)).concat(await jdNeg(env)), mine, nop: nopA.slice(0, 60), nopN: nopA.length });
  }
  if (p === "/api/pos/jard/why" && req.method === "POST") {
    if (me.viewAs) return json({ ok: false, err: "view" }, 403);
    const o = await req.json().catch(() => ({})), id = String(o.id || "").slice(0, 60), why = String(o.why || "").trim().slice(0, 80), r = await env.DB.prepare("SELECT data FROM docs WHERE col='jddiff' AND id=?").bind(id).first(); if (!r || why.length < 2) return json({ ok: false, err: "none" }, 400);
    const d = JSON.parse(r.data); if (d.why || d.st !== "open") return json({ ok: true }); if (d.by !== (me.name || me.email) && !me.owner) return json({ ok: false, err: "who" }, 403);
    d.why = why; d.whyAt = Date.now(); await writeDoc(env, "jddiff", id, d); return json({ ok: true });
  }
  if (p === "/api/pos/jard/count" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), code = String(o.code || "").trim().slice(0, 40), qv = Math.round((+o.q || 0) * 1000) / 1000;
    if (!code || !isFinite(qv) || Math.abs(qv) >= 1e6 || (!o.set && qv === 0)) return json({ ok: false, err: "num" });
    if (me.viewAs) return json({ ok: false, err: "view" }, 403);
    let cur = await jdCur(env), now = Date.now(), un = me.name || me.email, unv = 0;
    if (me.led && !me.owner) { if (o.pw) { const x = await expWho(env, o); if (!x.ok) return json({ ok: false, err: "who" }); un = x.emp; } else unv = 1; }
    if (!cur) { const id = "j" + now.toString(36); cur = { st: "open", at: now, by: un, day: posDay(now) }; await writeDoc(env, "jard", id, cur); cur.id = id; }
    const w = c.by.get(code), nm = String(o.name || "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!w && !nm) return json({ ok: false, err: "name" });
    if (!(await jdHasPh(env, code, w ? String(w[1] || "") : nm))) return json({ ok: false, err: "photo" });
    const ex = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("jardc/" + cur.id, code).first();
    const row = ex ? JSON.parse(ex.data) : { code, name: w ? String(w[1] || "") : nm, q: 0, by: {}, at0: now };
    const cid = String(o.cid || "").slice(0, 40); if (cid && Array.isArray(row.cids) && row.cids.includes(cid)) return json({ ok: true, row, jid: cur.id, dup: true });
    let gt = {}, base = null; const fresh = ex && now - (+row.at || 0) <= 8 * 3600e3; if (ex && !o.set && (o.addr || (fresh && !me.owner))) { const lf = await jdLeft(env, jdKey(code)); let sb = 0; if (!lf) { try { sb = await jdSold(env, code, +row.at || 0); } catch (e) { } } base = Math.max(0, jdR(lf ? lf.left : (+row.q || 0) - sb)); }
    if (w && !me.owner) { const T = Math.max(0, base == null ? qv : base + qv); /* an item first counted in this same round is still being counted: he may add to it or correct it freely */ if (o.wv && !o.wh && base == null) { const z = await whAsk(env, jdKey(code), T); if (z) return json({ ok: false, err: "wh", q: z.q, at: z.at }); } if (!(fresh && +row.at0 > now - 8 * 3600e3)) gt = await jdGate(env, { add: base != null, code, name: String(row.rn || row.name || w[1] || ""), T, who: un, cid: String(o.cid || ""), unv, direct: !!me.led || +o.v !== 2, src: me.led ? "الجرد" : "نقاط البيع" }); if (gt.again) return json({ ok: false, err: "again" }); }
    if (ex && !o.set && !o.addr && !me.owner && now - (+row.at || 0) <= 8 * 3600e3) o.addr = 1;
    if (ex && o.set) row.prev = (row.prev || []).concat({ q: row.q, at: row.at, by: Object.assign({}, row.by || {}), u: row.u }).slice(-5);
    if (base != null) { row.prev = (row.prev || []).concat({ q: row.q, at: row.at, by: Object.assign({}, row.by || {}), u: row.u }).slice(-5); row.q = base; }
    if (ex && !o.set && !o.addr && now - (+row.at || 0) > 8 * 3600e3) { row.prev = (row.prev || []).concat({ q: row.q, at: row.at, by: row.by }).slice(-5); row.q = 0; row.by = {}; }
    if (!w) { row.nw = 1; if (nm) row.name = nm; const pp = Math.round((+o.p || 0) * 100) / 100; if (pp > 0 && pp < 1e5) { row.p = pp; row.pBy = un; row.pAt = now; } if (!(+row.p > 0)) return json({ ok: false, err: "price" });
      /* owner 29 Nov: a new item counted with its price goes into the POS at once, the same way a new item added from the POS does (posnm.n + a «صنف جديد» line for the owner's red counter) */
      if (row.name && String(row.name).length >= 2 && +row.p <= 5000) { try { const nr0 = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no0 = { m: {} }; try { if (nr0) no0 = JSON.parse(nr0.data); } catch (e) { } no0.m = no0.m || {}; no0.p = no0.p || {}; no0.n = no0.n || {}; no0.pb = no0.pb || {}; const had = no0.n[code]; const nm0 = String(row.name).slice(0, 80), p0 = Math.round(+row.p * 100) / 100; no0.n[code] = [code, nm0, p0, 0, 0, 0, p0]; no0.at = now; await writeDoc(env, "posnm", "main", no0); POSCAT = null; await writeDoc(env, "positem", "e" + now.toString(36) + "j" + Math.random().toString(36).slice(2, 5), { code, u: un, by: me.email || "", br: "shop", src: "jard", day: posDay(now), t: posTime(now), at: now, seen: false, k: had ? "price" : "new", n0: had ? String(had[1] || "") : undefined, p0: had ? +had[2] || 0 : undefined, n1: nm0, p1: p0 }); } catch (e) { } } }
    else if (nm && nm !== String(w[1] || "")) { row.rn = nm; row.old = String(w[1] || ""); }
    if (w && row.nw && !(+row.p > 0)) { row.p = +w[2] || 0.01; }
    const before = +row.q || 0; row.q = o.set ? Math.max(0, qv) : Math.round((before + qv) * 1000) / 1000; if (row.q < 0) row.q = 0;
    row.by = row.by || {}; const jrFirst = !Object.prototype.hasOwnProperty.call(row.by, un); row.by[un] = Math.round(((+row.by[un] || 0) + (row.q - before)) * 1000) / 1000; row.u = un; row.at = now; if (cid) row.cids = (row.cids || []).concat(cid).slice(-20);
    await writeDoc(env, "jardc/" + cur.id, code, row);
    /* owner 3 Dec: the jard reward — an item counted for the first time by this employee adds one to his day counter (slday/jrw-<ym>) */ if (jrFirst) { try { await jrwAdd(env, posDay(now), String(un).replace(/\s+(مبيعات|توصيل)$/, "").trim()); } catch (e) { } }
    /* owner 24 Nov: no approval step — every count is the shelf stock at once, a corrected name applies everywhere */
    if (w) {
      const sr = await env.DB.prepare("SELECT data FROM docs WHERE col='stock' AND id='main'").first(), st = sr ? JSON.parse(sr.data) : { items: {} };
      st.items = st.items || {}; const sk = jdKey(code); st.items[sk] = Object.assign({}, st.items[sk] || {}, { qty: row.q, at: now, by: "الجرد (" + un + ")", name: row.rn || row.name, src: "jard", jd: 1, pend: false }); st.at = now; await writeDoc(env, "stock", "main", st);
      try { if ((await alMap(env))[sk]) await alFold(env); } catch (e) { }
      if (row.rn) { const nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = { m: {} }; try { if (nr) no = JSON.parse(nr.data); } catch (e) { } no.m = no.m || {}; no.m[code] = row.rn; no.at = now; await writeDoc(env, "posnm", "main", no); }
    }
    if (me.owner) { try { await jdOwn(env, code, row.q); } catch (e) { } }
    return json(Object.assign({ ok: true, row, jid: cur.id }, gt.id ? { why: gt.id } : {}));
  }
  if (!me.owner) return json({ ok: false }, 403);
  if (p === "/api/pos/jard/rep") {
    const all = ((await env.DB.prepare("SELECT id,data FROM docs WHERE col='jard' ORDER BY at DESC LIMIT 20").all()).results || []).map(x => Object.assign(JSON.parse(x.data), { id: x.id }));
    const id = q.get("id") || (all[0] && all[0].id); const cur = all.find(x => x.id === id) || null;
    if (!cur) return json({ ok: true, cur: null, all, total });
    const R = await jdRows(env, cur.id), have = new Set(R.map(x => x.code)), miss = [];
    for (const w of c.by.values()) if (!have.has(String(w[0]))) miss.push([String(w[0]), String(w[1] || "")]);
    R.sort((a, b) => b.at - a.at);
    return json({ ok: true, cur, all, total, rows: R, miss: miss.slice(0, 4000), missN: miss.length });
  }
  if (p === "/api/pos/jard/close" && req.method === "POST") {
    const cur = await jdCur(env); if (!cur) return json({ ok: false, err: "none" });
    const id = cur.id; delete cur.id; const R = await jdRows(env, id), now = Date.now();
    /* the approved counts become the shelf stock (stock/main): expected = this count − what is sold after it (Smart Life + POS) */
    const sr = await env.DB.prepare("SELECT data FROM docs WHERE col='stock' AND id='main'").first(), st = sr ? JSON.parse(sr.data) : { items: {} };
    st.items = st.items || {}; let n = 0;
    for (const x of R) { if (x.nw) continue; const sk = jdKey(x.code); if (st.items[sk] && (+st.items[sk].at || 0) > (+x.at || 0)) continue; st.items[sk] = Object.assign({}, st.items[sk] || {}, { qty: x.q, at: x.at, by: "الجرد (" + (x.u || "") + ")", name: x.rn || x.name, src: "jard", jd: 1, pend: false }); n++; }
    st.at = now; await writeDoc(env, "stock", "main", st);
    { const nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = { m: {} }; try { if (nr) no = JSON.parse(nr.data); } catch (e) { } no.m = no.m || {}; let rc = 0;
      for (const x of R) { if (x.nw || !x.rn) continue; no.m[String(x.code)] = x.rn; rc++; }
      if (rc) { no.at = now; await writeDoc(env, "posnm", "main", no); } cur.renamed = rc; }
    cur.st = "done"; cur.doneAt = now; cur.doneBy = me.name || me.email; cur.applied = n;
    await writeDoc(env, "jard", id, cur); return json({ ok: true, applied: n });
  }
  return null;
}
/* owner 24 Nov: the stocktake is done from the ledger (cashier tab), the owner follows it on his home screen */
async function jardLedger(env, req, me, p, q) {
  const who = String(q.get("who") || "").replace(/\s+/g, " ").trim().slice(0, 40);
  const m2 = Object.assign({}, me, { name: who || me.name || me.email, led: 1 });
  if (p === "/api/jard/todo") return json({ ok: true, n: me.owner ? (((await env.DB.prepare("SELECT COUNT(*) n FROM docs WHERE col='bcask' AND json_extract(data,'$.st')='open'").first()) || {}).n || 0) : (await jdTodo(env, m2.name)).length });
  if (p === "/api/jard/diffs" || p === "/api/jard/diff") return jdOwnerApi(env, req, me, p);
  if (p === "/api/jard/read" && req.method === "POST") {
    /* owner 24 Nov: the phone camera could not read barcodes — read the digits printed under the barcode from a photo */
    const o = await req.json().catch(() => ({})), b64 = String(o.b64 || ""); if (b64.length < 200 || b64.length > 6e6) return json({ ok: false, err: "img" });
    try {
      const g = await gemRead(env, "This photo shows a product barcode. Read the digits printed under the barcode (EAN-13/EAN-8/UPC). Reply JSON only: {\"code\":\"digits only\"} or {\"code\":\"\"} if not readable.", [{ b64, mime: "image/jpeg" }], true);
      const d = String((g && (g.data || g.json || g.obj || g)).code || "").replace(/\D/g, "");
      await gemStat(env, true);
      return json({ ok: true, code: d });
    } catch (e) { await gemStat(env, false, e && e.message); return json({ ok: false, err: "ai" }); }
  }
  if (p === "/api/jard/find") {
    const c = await posCat(env), code = String(q.get("code") || "").trim();
    if (code) { let w = c.by.get(code); if (!w) { const z = code.replace(/^0+/, ""); for (const x of c.by.values()) if (String(x[0]).replace(/^0+/, "") === z) { w = x; break; } } /* owner 9 Dec: a wholesale barcode scanned in the stocktake opens its piece item (the count is by the piece) and says how many pieces the pack holds */ if (w) { try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='stockq' AND id='car'").first(), pr = cr ? (JSON.parse(cr.data).pairs || []).find(x => String(x.cc) === String(w[0]) && +x.n > 1) : null, wp = pr ? c.by.get(String(pr.pc)) : null; if (wp) return json({ ok: true, hit: [String(wp[0]), String(wp[1] || "")], ws: { cc: String(w[0]), n: +pr.n } }); } catch (e) { } } return json({ ok: true, hit: w ? [String(w[0]), String(w[1] || "")] : null }); }
    const t = posNormName(q.get("q") || ""), L = []; if (t.length < 2) return json({ ok: true, list: [] });
    const dg = /^\d+$/.test(String(q.get("q") || "").trim()) ? String(q.get("q")).trim() : "";
    for (const x of c.by.values()) { if ((dg && String(x[0]).includes(dg)) || (!dg && posNormName(x[1]).includes(t))) { L.push([String(x[0]), String(x[1] || "")]); if (L.length >= 12) break; } }
    return json({ ok: true, list: L });
  }
  return (await posJardApi(env, req, m2, p.replace("/api/jard", "/api/pos/jard"), q)) || json({ ok: false }, 404);
}
async function posShiftApi(env, req, me, p, q, br, B) {
  /* owner 11 Dec (فوزي's handover 21:58, 10 Dec): the sales account shop1 had joined عاصف توصيل's shift at 17:06 on the delivery phone; when shop1 signed in on the sales laptop the POS opened عاصف توصيل's shift by itself.
     A joined shift belongs to the device it was joined on: signing in with the same account on another device leaves it (the shift stays open for its owner) and the device starts from the name picker */
  const leaveJoinedElsewhere = async dv => { dv = String(dv || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40); if (!dv) return; const ow = await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.by')=? AND json_extract(data,'$.st') IN ('open','joined') ORDER BY at DESC LIMIT 1").bind(me.email).first(); if (!ow) return; const od = JSON.parse(ow.data); if (od.st !== "joined" || !od.dev || String(od.dev) === dv) return; const lt = Date.now(); await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.st','left','$.leftAt',?,'$.leftDev',?,'$.leftAuto',1), at=?, v=v+1 WHERE col='posshift' AND id=? AND json_extract(data,'$.st')='joined'").bind(lt, dv, lt, ow.id).run(); };
  if (p === "/api/pos/shift") { await leaveJoinedElsewhere(q.get("dev")); return json({ ok: true, shift: await posShiftCur(env, me.email) }); }
  if (p === "/api/pos/shift/open" && req.method === "POST") {
    const o = await req.json().catch(() => ({})); await leaveJoinedElsewhere(o.dev);
    const cur = await posShiftCur(env, me.email); if (cur) return json({ ok: true, shift: cur });
    const fl = posR2(+o.float); if (!(fl >= 0 && fl < 1e6)) return json({ ok: false, err: "float" });
    /* owner 11 Dec («سوها»): every POS account opens its own shift only — its owner's name and its own branch (sales/delivery); picking a branch or another person's name is gone, so no account ever works as someone else */
    if (me.owner) { if (POS_BR[o.br]) br = o.br; } else { br = await posBrOf(env, me); o.who = ""; }
    const now = Date.now(), id = "sh" + now.toString(36) + rnd().slice(0, 6);
    let who = String(o.who || "").trim(); if (who) { let L = []; try { const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='settings' AND id='main'").first(); L = (cr && JSON.parse(cr.data).cashiers) || []; } catch (e) { } if (br === "del") { try { const cdr = await env.DB.prepare("SELECT v FROM meta WHERE k='pos_cashiers_del'").first(); const cl = cdr && JSON.parse(cdr.v); L = Array.isArray(cl) && cl.length ? cl : ["أحمد", "عاصف"]; } catch (e) { L = ["أحمد", "عاصف"]; } } if (!L.map(x => String(x).trim()).includes(who)) who = ""; }
    const d = { by: me.email, u: who ? (br === "del" ? who + " توصيل" : who + " مبيعات") : (() => { const nm = String(me.name || me.email).trim(), sf = br === "del" ? " توصيل" : " مبيعات"; return me.owner || /(مبيعات|توصيل)$/.test(nm) ? nm : nm + sf; })(), br, st: "open", openAt: now, day: posDay(now), float: fl, dev: String(o.dev || "").slice(0, 24) || null };
    /* owner 30 Nov: same name + same branch already open on another account → join it (never a second shift for the same cashier) */
    { const mm = await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.st')='open' AND json_extract(data,'$.br')=? AND json_extract(data,'$.u')=? AND json_extract(data,'$.by')<>? AND json_extract(data,'$.openAt')>? ORDER BY json_extract(data,'$.openAt') ASC LIMIT 1").bind(br, d.u, me.email, now - 3 * 864e5).first();
      if (mm) { const md = JSON.parse(mm.data); md.id = mm.id; await writeDoc(env, "posshift", id, { by: me.email, u: d.u, br, st: "joined", join: mm.id, openAt: now, day: d.day, dev: d.dev }); return json({ ok: true, shift: md, joined: true }); } }
    await writeDoc(env, "posshift", id, d); d.id = id; return json({ ok: true, shift: d });
  }
  if (p === "/api/pos/shift/close" && req.method === "POST") {
    const cur = await posShiftCur(env, me.email); if (!cur) return json({ ok: false, err: "noshift" });
    /* owner 28 Dec: a drawer is not handed over while a «ترحيل نقد» from it is still waiting */
    if (await env.DB.prepare("SELECT 1 x FROM docs WHERE col='cashx' AND json_extract(data,'$.st')='pending' AND json_extract(data,'$.fromSid')=?").bind(cur.id).first()) return json({ ok: false, err: "xferpend" });
    /* owner 26 Nov: the next cashier cannot close his shift until the one before him has balanced it on his phone and sent it to the group (owner is exempt) */
    if (!me.owner) {
      const pw = await shPred(env, cur);
      if (pw && (+pw.closeAt || 0) > Date.now() - 14 * 864e5) {
        let okp = !!(pw.rec && pw.rec.at);
        if (okp && pw.rec.closingId) { const cr = await env.DB.prepare("SELECT json_extract(data,'$.sent') s FROM docs WHERE id=? AND col LIKE 'months/%/closings'").bind(String(pw.rec.closingId)).first(); if (cr && !cr.s) okp = false; }
        if (!okp) return json({ ok: false, err: "predwait", who: String(pw.u || "").replace(/\s+(مبيعات|توصيل)$/, "") });
      }
    }
    const o = await req.json().catch(() => ({})), noCnt = o.cash == null && o.card == null, cash = posR2(+o.cash), card = posR2(+o.card);
    if (!noCnt && (!(cash >= 0) || !(card >= 0))) return json({ ok: false, err: "num" });
    /* owner 6 Dec: a shift closes only when the request names that same shift — a handover left in a device's queue, or sent from another account on a shared device, never closes someone else's shift */
    if (o.sh && String(o.sh) !== cur.id) return json({ ok: false, err: "stale" });
    /* owner 6 Dec (عاصف توصيل closed twice, 20 s after فوزي's handover, when the shared sales account signed in on the sales laptop): an account that only joined someone's shift, handing over from a device other than the one it joined on, leaves that shift instead of closing it; the shift stays open for its owner */
    if (!me.owner) {
      const ow = await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.by')=? AND json_extract(data,'$.st') IN ('open','joined') ORDER BY at DESC LIMIT 1").bind(me.email).first(), od = ow ? JSON.parse(ow.data) : null, dv = String(o.dev || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
      /* owner 6 Dec («لا تسكر أي وردية إلا بإذن صاحب الوردية»): only the account that opened a shift closes it; an account that joined it only leaves */
      if (od && od.st === "joined") {
        const lt = Date.now(), nn = await env.DB.prepare("SELECT COUNT(*) c FROM docs WHERE col>=? AND col<=? AND json_extract(data,'$.sh')=? AND json_extract(data,'$.by')=?").bind("posinv/" + posDay(cur.openAt - 3 * 864e5), "posinv/" + posDay(lt + 3 * 864e5), cur.id, me.email).first();
        await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.st','left','$.leftAt',?,'$.leftDev',?), at=?, v=v+1 WHERE col='posshift' AND id=?").bind(lt, dv, lt, ow.id).run();
        return json({ ok: true, left: 1, shift: { u: "خرجت من وردية " + cur.u + " (تبقى مفتوحة له)", n: +(nn && nn.c) || 0, rn: 0 } });
      }
    }
    const now = Date.now();
    const r = (await env.DB.prepare("SELECT data FROM docs WHERE col>=? AND col<=? AND json_extract(data,'$.sh')=?").bind("posinv/" + posDay(cur.openAt - 3 * 864e5), "posinv/" + posDay(now + 3 * 864e5), cur.id).all()).results || [];
    let sa = 0, sc = 0, sd = 0, st = 0, trx = 0, trn = 0, trb = 0, trm = 0, esc = 0, n = 0, rn = 0, sales = 0, ret = 0;
    for (const x of r) { const d = JSON.parse(x.data); sc = posR2(sc + d.cash); sd = posR2(sd + d.card); st = posR2(st + (d.tr || 0)); if (d.tr) { trn++; if (d.xf) { trx = posR2(trx + (d.xfAmt || 0)); if (d.xfMis) trm++; } else trb++; } if (d.esc || d.xesc) esc++; sa = posR2(sa + (d.aj || 0)); if (d.kind === "ret") { rn++; ret = posR2(ret + d.total); } else { n++; sales = posR2(sales + d.total); } }
    const exp = { cash: posR2(cur.float + sc), card: sd, tr: st, trx, trn, trb, trm, esc, aj: sa, sales, ret, n, rn };
    const lv = o.left != null && posR2(+o.left) >= 0 && posR2(+o.left) < 1e7 ? posR2(+o.left) : null;
    const d = Object.assign({}, cur, o.drawer ? { dev: String(o.drawer).slice(0, 24) } : {}, lv != null ? { left: lv, leftAt: now, leftAll: !!o.all } : (o.v2 ? { hv: 1 } : {}), { st: "closed", closeAt: now, closeBy: me.email, closeDev: String(o.dev || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40), counted: noCnt ? null : { cash, card }, exp, diff: noCnt ? null : { cash: posR2(cash - exp.cash), card: posR2(card - exp.card) } }); delete d.id;
    await writeDoc(env, "posshift", cur.id, d);
    /* owner 30 Nov: closing a shift closes every shift joined to it, in the same moment (one balance for all) */
    await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.st','merged','$.mergedAt',?), v=v+1, at=? WHERE col='posshift' AND json_extract(data,'$.st')='joined' AND json_extract(data,'$.join')=?").bind(now, now, cur.id).run();
    return json({ ok: true, shift: { id: cur.id, u: d.u, br: d.br, openAt: d.openAt, closeAt: now, float: d.float, counted: d.counted, n, rn } });
  }
  /* owner 26 Nov: handover — the next cashier sees the float he received (the drawer's count by the one before him) */
  /* owner 26 Nov: handover — the count of the cashier before shows on the next one's POS for 5 minutes with «استلام / رفض»; no answer = received */
  if (p === "/api/pos/float") {
    const cur = await posShiftCur(env, me.email); if (!cur) return json({ ok: true, st: "none" });
    const pr = await shPred(env, cur); if (!pr) return json({ ok: true, st: "none" });
    const amt = await shRecOf(env, pr), from = String(pr.u || "").replace(/\s+(مبيعات|توصيل)$/, "");
    if (amt == null) return json({ ok: true, st: "wait", from });
    const recAt = shKey(pr), now = Date.now(), base = Math.max(recAt, +cur.openAt || 0);
    let acc = !recAt || !!(cur.fAck && cur.fAck.recAt === recAt), rej = cur.fRej && cur.fRej.recAt === recAt ? cur.fRej : null;
    if (!acc && !rej && now - base > 300000) { await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.fAck',json(?)), v=v+1, at=? WHERE col='posshift' AND id=? AND json_extract(data,'$.st')='open'").bind(JSON.stringify({ at: now, recAt, auto: true, amt }), now, cur.id).run(); acc = true; }
    const fa = cur.fAck, chg = acc && fa && fa.amt != null && Math.abs(+fa.amt - amt) > 0.004 ? { from: +fa.amt, to: amt } : null;
    return json({ ok: true, st: "ok", from, amt, acc, rej, chg, left: acc || rej ? 0 : Math.max(0, 300000 - (now - base)) });
  }
  if (p === "/api/pos/float/ack" && req.method === "POST") {
    const cur = await posShiftCur(env, me.email); if (!cur) return json({ ok: false, err: "noshift" });
    const pr = await shPred(env, cur); if (!pr || !shKey(pr)) return json({ ok: false, err: "none" });
    const o = await req.json().catch(() => ({})), recAt = shKey(pr), id = cur.id; delete cur.id;
    if (o.ok) { cur.fAck = { at: Date.now(), recAt, amt: await shRecOf(env, pr) }; if (cur.fRej && cur.fRej.recAt === recAt) delete cur.fRej; } else { if (cur.fAck && cur.fAck.recAt === recAt) delete cur.fAck; } if (!o.ok) cur.fRej = { at: Date.now(), recAt, why: String(o.why || "").slice(0, 40), n: ((cur.fRej && cur.fRej.n) || 0) + 1, amt: await shRecOf(env, pr) };
    await writeDoc(env, "posshift", id, cur); return json({ ok: true });
  }
  if (p === "/api/pos/shifts") {
    if (!me.owner) return json({ ok: false }, 403);
    const re = /^\d{4}-\d{2}-\d{2}$/, f = re.test(q.get("f") || "") ? q.get("f") : posDay(), t = re.test(q.get("t") || "") ? q.get("t") : f;
    const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.day')>=? AND json_extract(data,'$.day')<=? ORDER BY at DESC LIMIT 200").bind(f, t).all()).results || [];
    return json({ ok: true, shifts: r.map(x => Object.assign(JSON.parse(x.data), { id: x.id })).filter(x => x.st !== "joined" && x.st !== "merged") });
  }
  return null;
}

/* POS delivery orders count in the rewards like the Smart Life notes: slday/lvx-<ym> → days[d]["p"+driver] = [near, mid, far] */
async function posLvAdd(env, day, n, lv) {
  const id = "lvx-" + day.slice(0, 7), r = await env.DB.prepare("SELECT data FROM docs WHERE col='slday' AND id=?").bind(id).first();
  const d = r ? JSON.parse(r.data) : {}; d.days = d.days || {}; const D = d.days[day] = d.days[day] || {}; const k = "p" + n;
  const a = Array.isArray(D[k]) ? D[k].slice(0, 3) : [0, 0, 0]; while (a.length < 3) a.push(0); a[lv - 1] = (+a[lv - 1] || 0) + 1; D[k] = a;
  await writeDoc(env, "slday", id, d);
}

async function jrwAdd(env, day, who) {
  if (!who) return; const id = "jrw-" + day.slice(0, 7), r = await env.DB.prepare("SELECT data FROM docs WHERE col='slday' AND id=?").bind(id).first();
  const d = r ? JSON.parse(r.data) : {}; d.days = d.days || {}; const D = d.days[day] = d.days[day] || {}; D[who] = (+D[who] || 0) + 1;
  await writeDoc(env, "slday", id, d);
}

/* owner 24 Nov: orders sent from the price page are kept here and appear in the POS (delivery branch) */
const posNormName = s => String(s || "").toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
async function posByName(env) {
  const c = await posCat(env);
  if (!c.byName) { c.byName = new Map(); for (const w of c.by.values()) { const k = posNormName(w[1]); if (k && !c.byName.has(k)) c.byName.set(k, String(w[0])); } }
  return c.byName;
}
async function posOrderIn(env, req) {
  const txt = (await req.text().catch(() => "")).slice(0, 60000); let o; try { o = JSON.parse(txt); } catch (e) { return json({ ok: false }, 400); }
  const ono = String(o.ono || "").replace(/\D/g, "").slice(0, 8); if (!ono) return json({ ok: false }, 400);
  if (o.upd) {
    const r0 = await env.DB.prepare("SELECT id,data FROM docs WHERE col='posord' AND json_extract(data,'$.ono')=? AND json_extract(data,'$.st') IN ('new','taken') ORDER BY at DESC LIMIT 1").bind(ono).first();
    if (!r0) return json({ ok: false });
    const d0 = JSON.parse(r0.data); if (Date.now() - (+d0.at || 0) > 3 * 3600e3) return json({ ok: false });
    d0.fee = posR2(Math.max(0, Math.min(50, +o.fee || 0))); d0.dist = String(o.dist || "").slice(0, 10);
    if (o.loc && isFinite(+o.loc.lat) && isFinite(+o.loc.lng)) d0.loc = { lat: +o.loc.lat, lng: +o.loc.lng }; /* owner 27 Nov: the fee of a link order is worked out here from the location, by the one rule (posLocCalc) — never taken from the customer page */ if (d0.loc) { const c = posLocCalc(d0.loc.lat, d0.loc.lng); d0.fee = (+d0.sub || 0) >= 20 ? c.fee1 : c.fee0; d0.dist = ["", "d1", "d3", "d9"][c.lv]; }
    d0.updAt = Date.now(); await writeDoc(env, "posord", r0.id, d0); return json({ ok: true, upd: 1 });
  }
  const day = posDay(), cnt = await env.DB.prepare("SELECT COUNT(*) c FROM docs WHERE col='posord' AND json_extract(data,'$.day')=?").bind(day).first();
  if (cnt && cnt.c > 600) return json({ ok: false, err: "limit" }, 429);
  const bn = await posByName(env), items = [];
  for (const it of (Array.isArray(o.items) ? o.items.slice(0, 200) : [])) {
    const name = String(it[0] || "").slice(0, 120), q = Math.round((+it[1] || 0) * 1000) / 1000, p = posR2(+it[2] || 0); if (!name || !(q > 0 && q < 1000)) continue;
    items.push([name, q, p, bn.get(posNormName(name)) || ""]);
  }
  if (!items.length) return json({ ok: false }, 400);
  const pay = ["cash", "card", "both"].includes(o.pay) ? o.pay : "", now = Date.now();
  const d = { ono, edit: !!o.edit, day, at: now, t: posTime(now), items, sub: posR2(+o.sub || 0), fee: posR2(Math.max(0, Math.min(50, +o.fee || 0))), dist: String(o.dist || "").slice(0, 10), pay, cash: posR2(+o.cash || 0), cg: String(o.cg || "").slice(0, 10), loc: o.loc && isFinite(+o.loc.lat) && isFinite(+o.loc.lng) ? { lat: +o.loc.lat, lng: +o.loc.lng } : null, st: "new" }; if (d.loc && d.dist !== "pickup") { const c = posLocCalc(d.loc.lat, d.loc.lng); d.fee = d.sub >= 20 ? c.fee1 : c.fee0; d.dist = ["", "d1", "d3", "d9"][c.lv]; }
  { const m = /(?:^|;\s*)ppv=([a-z0-9]{8,40})/.exec(req.headers.get("Cookie") || ""); if (m) d.vid = m[1]; }
  if (d.edit) {
    const prev = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posord' AND json_extract(data,'$.ono')=? AND json_extract(data,'$.st')='new'").bind(ono).all()).results || [];
    for (const x of prev) { const pd = JSON.parse(x.data); pd.st = "replaced"; await writeDoc(env, "posord", x.id, pd); }
  }
  await writeDoc(env, "posord", "o" + ono + "_" + now.toString(36), d);
  return json({ ok: true });
}
async function posOrdersApi(env, req, me, p, br) {
  if (p === "/api/pos/orders") {
    /* owner 27 Nov: price-link orders show only on the delivery branch POS (عاصف/احمد توصيل), never on the sales branch */
    if (br !== "del") return json({ ok: true, orders: [] });
    const since = posDay(Date.now() - 2 * 864e5);
    const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posord' AND json_extract(data,'$.day')>=? AND json_extract(data,'$.st') IN ('new','taken') ORDER BY at DESC LIMIT 60").bind(since).all()).results || [];
    const lim = Date.now() - POS_ORD_LIVE;
    const L = r.map(x => Object.assign(JSON.parse(x.data), { id: x.id })).filter(d => (+d.at || 0) >= lim && (d.st === "new" || d.by === me.email));
    for (const d of L) { if (d.loc && d.dist !== "pickup") { try { const oc = posLocCalc(d.loc.lat, d.loc.lng); d.fee0 = oc.fee0; d.fee1 = oc.fee1; } catch (e) { } } }
    return json({ ok: true, orders: L });
  }
  if (p === "/api/pos/orders/close" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), id = String(o.id || "");
    const x = await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND id=?").bind(id).first(); if (!x) return json({ ok: false, err: "nf" });
    const d = JSON.parse(x.data); if (d.st !== "new" && d.st !== "taken") return json({ ok: true });
    d.st = "closed"; d.closedBy = me.email; d.closedU = me.name || me.email; d.closedAt = Date.now(); d.byCashier = 1; await writeDoc(env, "posord", id, d);
    return json({ ok: true });
  }
  if (p === "/api/pos/orders/stale") {
    if (!me.owner) return json({ ok: false }, 403);
    const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posord' AND json_extract(data,'$.day')>=? AND json_extract(data,'$.st') IN ('new','taken') ORDER BY at DESC LIMIT 200").bind(posDay(Date.now() - 7 * 864e5)).all()).results || [];
    const L = [];
    for (const x of r) { const d = JSON.parse(x.data); if ((+d.at || 0) >= Date.now() - POS_ORD_LIVE) continue; let cand = null; try { cand = await posOrdCand(env, d); } catch (e) { } L.push({ id: x.id, ono: d.ono, day: d.day, t: d.t, at: d.at, st: d.st, u: d.u || "", sub: d.sub, fee: d.fee, dist: d.dist, items: d.items, misInv: d.misInv || 0, cand }); }
    return json({ ok: true, orders: L });
  }
  if (p === "/api/pos/orders/fix" && req.method === "POST") {
    if (!me.owner) return json({ ok: false }, 403);
    const o = await req.json().catch(() => ({})), id = String(o.id || "");
    const x = await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND id=?").bind(id).first(); if (!x) return json({ ok: false, err: "nf" });
    const d = JSON.parse(x.data); if (d.st !== "new" && d.st !== "taken") return json({ ok: false, err: d.st });
    if (o.act === "link") {
      const day = String(o.day || ""), cid = String(o.cid || ""); if (!/^\d{4}-\d\d-\d\d$/.test(day)) return json({ ok: false }, 400);
      const iw = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("posinv/" + day, cid).first(); if (!iw) return json({ ok: false, err: "inv" });
      const iv = JSON.parse(iw.data); if (iv.ord && iv.ord !== id) return json({ ok: false, err: "used" });
      iv.ord = id; await writeDoc(env, "posinv/" + day, cid, iv);
      await posOrderDone(env, id, iv.no, me.email, { br: iv.br, day, cid, owner: 1 });
      return json({ ok: true });
    }
    if (o.act === "close") { d.st = "closed"; d.closedBy = me.email; d.closedAt = Date.now(); await writeDoc(env, "posord", id, d); return json({ ok: true }); }
    return json({ ok: false }, 400);
  }
  if (p === "/api/pos/orders/take" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), id = String(o.id || "");
    const x = await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND id=?").bind(id).first(); if (!x) return json({ ok: false, err: "nf" });
    const d = JSON.parse(x.data); if (d.st === "taken" && d.by !== me.email) return json({ ok: false, err: "taken", u: d.u }); if (d.st === "done" || d.st === "replaced") return json({ ok: false, err: d.st });
    d.st = "taken"; d.by = me.email; d.u = await posNm(env, me); d.takenAt = Date.now(); await writeDoc(env, "posord", id, d);
    d.id = id; return json({ ok: true, order: d });
  }
  if (p === "/api/pos/orders/back" && req.method === "POST") {
    const o = await req.json().catch(() => ({})), id = String(o.id || "");
    const x = await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND id=?").bind(id).first(); if (!x) return json({ ok: false });
    const d = JSON.parse(x.data); if (d.st === "taken" && (d.by === me.email || me.owner)) { d.st = "new"; delete d.by; delete d.u; await writeDoc(env, "posord", id, d); }
    return json({ ok: true });
  }
  return null;
}
async function posOrderDone(env, id, no, email, ex) {
  const x = await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND id=?").bind(String(id || "")).first(); if (!x) return;
  const d = JSON.parse(x.data); d.st = "done"; d.invNo = no; d.doneBy = email; d.doneAt = Date.now();
  if (ex) { if (ex.br) d.invBr = ex.br; if (ex.day) d.invDay = ex.day; if (ex.cid) d.invCid = ex.cid; if (ex.auto) d.auto = 1; if (ex.owner) d.byOwner = 1; }
  await writeDoc(env, "posord", String(id), d);
}
/* owner 27 Nov: orders older than this leave the cashier's list and go to the owner («طلبات لم تُفوتر») */
const POS_ORD_LIVE = 12 * 3600e3;
/* how much an invoice resembles an order: r = share of the order's items found in it, rq = found with the same quantity, dsum = items-total difference */
function posOrdSim(od, lines) {
  const it = Array.isArray(od.items) ? od.items : [], n = it.length; if (!n) return { r: 0, rq: 0, dsum: 1e9 };
  const byC = new Map(), byN = new Map(); let sum = 0;
  for (const l of lines) { const q = +l[3] || 0; if (!(q > 0)) continue; const c = String(l[0]), k = posNormName(l[1]); byC.set(c, (byC.get(c) || 0) + q); if (k) byN.set(k, (byN.get(k) || 0) + q); sum += +l[4] || 0; }
  let m = 0, mq = 0;
  for (const x of it) { let q = x[3] ? byC.get(String(x[3])) : undefined; if (q == null) q = byN.get(posNormName(x[0])); if (q != null) { m++; if (Math.abs(q - (+x[1] || 0)) < 0.01) mq++; } }
  return { r: m / n, rq: mq / n, dsum: Math.abs(posR2(sum) - (+od.sub || 0)) };
}
const posOrdFits = (s, od) => (s.r >= 0.5 && (s.rq >= 0.8 || s.dsum <= Math.max(1, 0.15 * (+od.sub || 0)))) || (s.r >= 0.4 && s.dsum <= Math.max(1.5, 0.1 * (+od.sub || 0)));
const posOrdScore = s => s.rq * 2 + s.r - Math.min(1, s.dsum / 20);
/* a hand-typed delivery invoice: the open order of the last 6 hours it fits best */
async function posOrdFind(env, lines, at) {
  const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posord' AND json_extract(data,'$.day')>=? AND json_extract(data,'$.st') IN ('new','taken') ORDER BY at DESC LIMIT 60").bind(posDay(at - 864e5)).all()).results || [];
  let best = null, bs = -1;
  for (const x of r) { const d = JSON.parse(x.data), a = +d.at || 0; if (a < at - 6 * 3600e3 || a > at + 300e3) continue; const s = posOrdSim(d, lines); if (!posOrdFits(s, d)) continue; const sc = posOrdScore(s); if (sc > bs) { bs = sc; best = x.id; } }
  return best;
}
/* for the owner: a delivery invoice (not yet tied to an order) that fits an old open order, from its own day and the next */
async function posOrdCand(env, od) {
  const d0 = od.day, d1 = posDay((+od.at || 0) + 864e5), at = +od.at || 0, used = new Set();
  const dn = (await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND json_extract(data,'$.st')='done' AND json_extract(data,'$.day')>=?").bind(posDay(at - 864e5)).all()).results || [];
  for (const x of dn) { const d = JSON.parse(x.data); if (d.invNo) used.add((d.invBr || "del") + ":" + d.invNo); }
  const iv = (await env.DB.prepare("SELECT col,id,data FROM docs WHERE col IN (?,?) AND json_extract(data,'$.br')='del'").bind("posinv/" + d0, "posinv/" + d1).all()).results || [];
  let best = null, bs = -1;
  for (const x of iv) { const v = JSON.parse(x.data); if (v.ord || used.has("del:" + v.no) || !(v.total > 0)) continue; const a = +v.at || 0; if (a < at - 600e3 || a > at + 24 * 3600e3) continue; const s = posOrdSim(od, v.lines || []); if (!posOrdFits(s, od)) continue; const sc = posOrdScore(s) - (a - at) / 864e5; if (sc > bs) { bs = sc; best = { no: v.no, day: v.day, cid: x.id, t: v.t, u: v.u || "", total: v.total, r: Math.round(s.r * 100) }; } }
  return best;
}
const PP_PV_HOOK = "<script>(function(){try{var v=localStorage.getItem('ppv');if(!/^[a-z0-9]{8,40}$/.test(v||'')){v=Math.random().toString(36).slice(2,12)+Date.now().toString(36);localStorage.setItem('ppv',v)}document.cookie='ppv='+v+';path=/;max-age=31536000;samesite=lax;secure';if(navigator.sendBeacon)navigator.sendBeacon('/api/pv',v)}catch(e){}})();</script>";
async function ppVisit(env, req, me) {
  const ck = req.headers.get("Cookie") || "";
  if (me || /(^|;\s*)psid=/.test(ck)) return new Response(null, { status: 204 });
  const v = String(await req.text().catch(() => "")).trim().slice(0, 40);
  if (!/^[a-z0-9]{8,40}$/.test(v)) return new Response(null, { status: 204 });
  try { await env.DB.prepare("INSERT OR IGNORE INTO ppvis (d, vid, at) VALUES (?, ?, ?)").bind(posDay(), v, Date.now()).run(); } catch (e) { }
  return new Response(null, { status: 204 });
}
async function ppStats(env, q) {
  const re = /^\d{4}-\d{2}-\d{2}$/, today = posDay();
  let f = String(q.get("f") || today), t = String(q.get("t") || today); if (!re.test(f)) f = today; if (!re.test(t)) t = today; if (f > t) { const z = f; f = t; t = z; }
  const days = {}, D = k => days[k] || (days[k] = { v: 0, vo: 0, o: 0, dl: 0, pk: 0, s: 0 });
  const vr = (await env.DB.prepare("SELECT d, COUNT(*) c FROM ppvis WHERE d>=? AND d<=? GROUP BY d").bind(f, t).all()).results || [];
  for (const x of vr) D(x.d).v = x.c;
  const orr = (await env.DB.prepare("SELECT data FROM docs WHERE col='posord' AND json_extract(data,'$.day')>=? AND json_extract(data,'$.day')<=? AND json_extract(data,'$.st')<>'replaced'").bind(f, t).all()).results || [];
  const vs = {}, list = [];
  for (const x of orr) {
    const o = JSON.parse(x.data), k = D(o.day); k.o++; if (o.dist === "pickup") k.pk++; else k.dl++; k.s += (+o.sub || 0);
    if (o.vid) (vs[o.day] = vs[o.day] || new Set()).add(o.vid);
    if (o.day === today) list.push({ t: o.t, ono: o.ono, sub: o.sub, fee: o.fee, dist: o.dist, st: o.st, u: o.u || "", n: (o.items || []).length, at: o.at });
  }
  for (const k in vs) D(k).vo = vs[k].size;
  for (const k in days) days[k].s = Math.round(days[k].s * 100) / 100;
  let old = {}; try { const r = await env.DB.prepare("SELECT data FROM docs WHERE col='settings' AND id='plink_auto'").first(); if (r) old = JSON.parse(r.data).days || {}; } catch (e) { }
  for (const k in old) if (k >= f && k <= t && k < "2026-11-24" && !days[k]) { const x = old[k]; days[k] = { v: 0, vo: 0, o: (+x.n || 0) + (+x.p || 0), dl: +x.n || 0, pk: +x.p || 0, s: 0, old: 1 }; }
  list.sort((a, b) => b.at - a.at);
  return json({ ok: true, f, t, today, days, list: list.slice(0, 80) });
}
/* owner 24 Nov: the customer's location (and so the fee) is set after «أرسل الطلب» — it follows the order to the POS */
const PP_LOC_HOOK = "<script>(function(){var last=null;document.addEventListener(\"click\",function(e){var a=e.target&&e.target.closest&&e.target.closest(\"#wa\");if(!a||a.getAttribute(\"aria-disabled\")===\"true\")return;try{last={ono:curOno,at:Date.now()}}catch(x){}},true);window.addEventListener(\"message\",function(e){var d=e.data;if(!d||d.taibaLoc!==1||!last||Date.now()-last.at>3600e3)return;setTimeout(function(){try{if(typeof myLoc===\"undefined\"||!myLoc||!myLoc.lat)return;var fee=deliveryFee(subtotal(),myLoc.tier)||0;var body=JSON.stringify({ono:last.ono,upd:1,fee:fee,dist:myLoc.tier||\"\",loc:{lat:myLoc.lat,lng:myLoc.lng}});if(navigator.sendBeacon)navigator.sendBeacon(\"/api/order\",new Blob([body],{type:\"text/plain\"}));else fetch(\"/api/order\",{method:\"POST\",body:body,keepalive:true})}catch(x){}},150)})})();</script>";
const PP_ORDER_HOOK = "<script>document.addEventListener(\"click\",function(e){var a=e.target&&e.target.closest&&e.target.closest(\"#wa\");if(!a||a.getAttribute(\"aria-disabled\")===\"true\")return;try{var its=[];cart.forEach(function(q,k){var d=BYKEY.get(k);if(d)its.push([d.orig,q,d.p])});if(!its.length)return;var sub=0;its.forEach(function(x){sub+=x[1]*x[2]});sub=Math.round(sub*100)/100;var dist=document.getElementById(\"dist\").value;var fee=0;try{fee=deliveryFee(sub,(dist===\"del\"&&myLoc&&myLoc.tier)?myLoc.tier:dist)||0}catch(x){}var pe=document.querySelector(\"input[name=pay]:checked\"),cash=0;if(pe&&pe.value===\"both\"){cash=parseFloat(String(document.getElementById(\"cashAmt\").value||\"\").replace(/[٠-٩]/g,function(d){return d.charCodeAt(0)-1632}).replace(/[٫,]/g,\".\"))||0}var eb=document.getElementById(\"editBox\"),ie=document.getElementById(\"isEdit\");var body=JSON.stringify({ono:curOno,edit:!!(eb&&!eb.hidden&&ie&&ie.checked),items:its,sub:sub,fee:fee,dist:dist,pay:pe?pe.value:\"\",cash:cash,cg:(typeof cashGiven!==\"undefined\"&&cashGiven)?String(cashGiven):\"\",loc:(typeof myLoc!==\"undefined\"&&myLoc&&myLoc.lat)?{lat:myLoc.lat,lng:myLoc.lng}:null});if(navigator.sendBeacon)navigator.sendBeacon(\"/api/order\",new Blob([body],{type:\"text/plain\"}));else fetch(\"/api/order\",{method:\"POST\",body:body,keepalive:true})}catch(err){}},true);</script>";

/* owner 24 Nov: ZATCA (Fatoora phase 2) link for the shop branch — keys, CSR, signed UBL invoices; calls to ZATCA go through the relay extension on the shop laptop */
var ZATCA=(()=>{var Tt=Object.defineProperty;var Te=Object.getOwnPropertyDescriptor;var Ce=Object.getOwnPropertyNames;var Be=Object.prototype.hasOwnProperty;var He=(t,e)=>{for(var n in e)Tt(t,n,{get:e[n],enumerable:!0})},Re=(t,e,n,s)=>{if(e&&typeof e=="object"||typeof e=="function")for(let c of Ce(e))!Be.call(t,c)&&c!==n&&Tt(t,c,{get:()=>e[c],enumerable:!(s=Te(e,c))||s.enumerable});return t};var ke=t=>Re(Tt({},"__esModule",{value:!0}),t);var Cn={};He(Cn,{SELLER:()=>lt,relayApi:()=>Tn,relayAuth:()=>En,signDoc:()=>De,zSign:()=>An,zatcaApi:()=>wn});var Pe={p:0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn,n:0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n,h:1n,a:0n,b:7n,Gx:0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,Gy:0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n},{p:Z,n:L,Gx:ze,Gy:Ue,b:Gt}=Pe,C=32,tt=64,S=(t="")=>{throw new Error(t)},Xt=t=>typeof t=="bigint",Wt=t=>typeof t=="string",Le=t=>t instanceof Uint8Array||ArrayBuffer.isView(t)&&t.constructor.name==="Uint8Array",X=(t,e)=>!Le(t)||typeof e=="number"&&e>0&&t.length!==e?S("Uint8Array expected"):t,G=t=>new Uint8Array(t),Ne=t=>Uint8Array.from(t),Jt=(t,e)=>t.toString(16).padStart(e,"0"),pt=t=>Array.from(X(t)).map(e=>Jt(e,2)).join(""),z={_0:48,_9:57,A:65,F:70,a:97,f:102},Mt=t=>{if(t>=z._0&&t<=z._9)return t-z._0;if(t>=z.A&&t<=z.F)return t-(z.A-10);if(t>=z.a&&t<=z.f)return t-(z.a-10)},Pt=t=>{let e="hex invalid";if(!Wt(t))return S(e);let n=t.length,s=n/2;if(n%2)return S(e);let c=G(s);for(let r=0,i=0;r<s;r++,i+=2){let a=Mt(t.charCodeAt(i)),o=Mt(t.charCodeAt(i+1));if(a===void 0||o===void 0)return S(e);c[r]=a*16+o}return c},W=(t,e)=>X(Wt(t)?Pt(t):Ne(X(t)),e),Kt=()=>globalThis?.crypto,_e=()=>Kt()?.subtle??S("crypto.subtle must be defined"),J=(...t)=>{let e=G(t.reduce((s,c)=>s+X(c).length,0)),n=0;return t.forEach(s=>{e.set(s,n),n+=s.length}),e},zt=(t=C)=>Kt().getRandomValues(G(t)),et=BigInt,at=(t,e,n,s="bad number: out of range")=>Xt(t)&&e<=t&&t<n?t:S(s),h=(t,e=Z)=>{let n=t%e;return n>=0n?n:e+n},U=t=>h(t,L),bt=(t,e)=>{(t===0n||e<=0n)&&S("no inverse n="+t+" mod="+e);let n=h(t,e),s=e,c=0n,r=1n,i=1n,a=0n;for(;n!==0n;){let o=s/n,d=s%n,f=c-i*o,u=r-a*o;s=n,n=d,c=i,r=a,i=f,a=u}return s===1n?h(c,e):S("no inverse")},ve=t=>{let e=ft[t];return typeof e!="function"&&S("hashes."+t+" not set"),e},Vt=t=>t instanceof O?t:S("Point expected"),Qt=t=>h(h(t*t)*t+Gt),jt=t=>at(t,0n,Z),it=t=>at(t,1n,Z),Ct=t=>at(t,1n,L),Bt=t=>(t&1n)===0n,$=t=>Uint8Array.of(t),Yt=t=>$(Bt(t)?2:3),Oe=t=>{let e=Qt(it(t)),n=1n;for(let s=e,c=(Z+1n)/4n;c>0n;c>>=1n)c&1n&&(n=n*s%Z),s=s*s%Z;return h(n*n)===e?n:S("sqrt invalid")},O=class t{static BASE;static ZERO;px;py;pz;constructor(e,n,s){this.px=jt(e),this.py=it(n),this.pz=jt(s),Object.freeze(this)}static fromBytes(e){X(e);let n,s=e[0],c=e.subarray(1),r=ht(c,0,C),i=e.length;if(i===C+1&&[2,3].includes(s)){let a=Oe(r),o=Bt(a);Bt(et(s))!==o&&(a=h(-a)),n=new t(r,a,1n)}return i===tt+1&&s===4&&(n=new t(r,ht(c,C,tt),1n)),n?n.assertValidity():S("bad point: not on curve")}equals(e){let{px:n,py:s,pz:c}=this,{px:r,py:i,pz:a}=Vt(e),o=h(n*a),d=h(r*c),f=h(s*a),u=h(i*c);return o===d&&f===u}is0(){return this.equals(F)}negate(){return new t(this.px,h(-this.py),this.pz)}double(){return this.add(this)}add(e){let{px:n,py:s,pz:c}=this,{px:r,py:i,pz:a}=Vt(e),o=0n,d=Gt,f=0n,u=0n,l=0n,p=h(d*3n),x=h(n*r),b=h(s*i),w=h(c*a),E=h(n+s),m=h(r+i);E=h(E*m),m=h(x+b),E=h(E-m),m=h(n+c);let I=h(r+a);return m=h(m*I),I=h(x+w),m=h(m-I),I=h(s+c),f=h(i+a),I=h(I*f),f=h(b+w),I=h(I-f),l=h(o*m),f=h(p*w),l=h(f+l),f=h(b-l),l=h(b+l),u=h(f*l),b=h(x+x),b=h(b+x),w=h(o*w),m=h(p*m),b=h(b+w),w=h(x-w),w=h(o*w),m=h(m+w),x=h(b*m),u=h(u+x),x=h(I*m),f=h(E*f),f=h(f-x),x=h(E*b),l=h(I*l),l=h(l+x),new t(f,u,l)}multiply(e,n=!0){if(!n&&e===0n)return F;if(Ct(e),e===1n)return this;if(this.equals(k))return Je(e).p;let s=F,c=k;for(let r=this;e>0n;r=r.double(),e>>=1n)e&1n?s=s.add(r):n&&(c=c.add(r));return s}toAffine(){let{px:e,py:n,pz:s}=this;if(this.equals(F))return{x:0n,y:0n};if(s===1n)return{x:e,y:n};let c=bt(s,Z);return h(s*c)!==1n&&S("inverse invalid"),{x:h(e*c),y:h(n*c)}}assertValidity(){let{x:e,y:n}=this.toAffine();return it(e),it(n),h(n*n)===Qt(e)?this:S("bad point: not on curve")}toBytes(e=!0){let{x:n,y:s}=this.assertValidity().toAffine(),c=q(n);return e?J(Yt(s),c):J($(4),c,q(s))}static fromAffine(e){let{x:n,y:s}=e;return n===0n&&s===0n?F:new t(n,s,1n)}toHex(e){return pt(this.toBytes(e))}static fromPrivateKey(e){return k.multiply(ot(e))}static fromHex(e){return t.fromBytes(W(e))}get x(){return this.toAffine().x}get y(){return this.toAffine().y}toRawBytes(e){return this.toBytes(e)}},k=new O(ze,Ue,1n),F=new O(0n,1n,0n);O.BASE=k;O.ZERO=F;var qe=(t,e,n)=>k.multiply(e,!1).add(t.multiply(n,!1)).assertValidity(),ut=t=>et("0x"+(pt(t)||"0")),ht=(t,e,n)=>ut(t.subarray(e,n)),Me=2n**256n,q=t=>Pt(Jt(at(t,0n,Me),tt)),ot=t=>{let e=Xt(t)?t:ut(W(t,C));return at(e,1n,L,"private key invalid 3")},Ht=t=>t>L>>1n,$t=(t,e=!0)=>k.multiply(ot(t)).toBytes(e),Rt=class t{r;s;recovery;constructor(e,n,s){this.r=Ct(e),this.s=Ct(n),s!=null&&(this.recovery=s),Object.freeze(this)}static fromBytes(e){X(e,tt);let n=ht(e,0,C),s=ht(e,C,tt);return new t(n,s)}toBytes(){let{r:e,s:n}=this;return J(q(e),q(n))}addRecoveryBit(e){return new t(this.r,this.s,e)}hasHighS(){return Ht(this.s)}toCompactRawBytes(){return this.toBytes()}toCompactHex(){return pt(this.toBytes())}recoverPublicKey(e){return Fe(this,e)}static fromCompact(e){return t.fromBytes(W(e,tt))}assertValidity(){return this}normalizeS(){let{r:e,s:n,recovery:s}=this;return Ht(n)?new t(e,U(-n),s):this}},te=t=>{let e=t.length*8-256;e>1024&&S("msg invalid");let n=ut(t);return e>0?n>>et(e):n},ee=t=>U(te(X(t))),ne={lowS:!0};var Ve=(t,e,n=ne)=>{["der","recovered","canonical"].some(l=>l in n)&&S("option not supported");let{lowS:s,extraEntropy:c}=n;s==null&&(s=!0);let r=q,i=ee(W(t)),a=r(i),o=ot(e),d=[r(o),a];c&&d.push(c===!0?zt(C):W(c));let f=i,u=l=>{let p=te(l);if(!(1n<=p&&p<L))return;let x=k.multiply(p).toAffine(),b=U(x.x);if(b===0n)return;let w=bt(p,L),E=U(w*U(f+U(o*b)));if(E===0n)return;let m=E,I=(x.x===b?0:2)|Number(x.y&1n);return s&&Ht(E)&&(m=U(-E),I^=1),new Rt(b,m,I)};return{seed:J(...d),k2sig:u}},je=t=>{let e=G(C),n=G(C),s=0,c=G(0),r=()=>{e.fill(1),n.fill(0),s=0},i=1e3,a="drbg: tried 1000 values";if(t){let o=(...u)=>ft.hmacSha256Async(n,e,...u),d=async(u=c)=>{n=await o($(0),u),e=await o(),u.length!==0&&(n=await o($(1),u),e=await o())},f=async()=>(s++>=i&&S(a),e=await o(),e);return async(u,l)=>{r(),await d(u);let p;for(;!(p=l(await f()));)await d();return r(),p}}else{let o=(...u)=>ve("hmacSha256Sync")(n,e,...u),d=(u=c)=>{n=o($(0),u),e=o(),u.length!==0&&(n=o($(1),u),e=o())},f=()=>(s++>=i&&S(a),e=o(),e);return(u,l)=>{r(),d(u);let p;for(;!(p=l(f()));)d();return r(),p}}};var se=(t,e,n=ne)=>{let{seed:s,k2sig:c}=Ve(t,e,n);return je(!1)(s,c)};var Fe=(t,e)=>{let{r:n,s,recovery:c}=t;[0,1,2,3].includes(c)||S("recovery id invalid");let r=ee(W(e,C)),i=c===2||c===3?n+L:n;it(i);let a=Yt(et(c)),o=J(a,q(i)),d=O.fromBytes(o),f=bt(i,L),u=U(-r*f),l=U(s*f);return qe(d,u,l)};var re=t=>{t=W(t),(t.length<C+8||t.length>1024)&&S("expected 40-1024b");let e=h(ut(t),L-1n);return q(e+1n)},Ze=()=>re(zt(C+16)),Ge="SHA-256",ft={hexToBytes:Pt,bytesToHex:pt,concatBytes:J,bytesToNumberBE:ut,numberToBytesBE:q,mod:h,invert:bt,hmacSha256Async:async(t,...e)=>{let n=_e(),s="HMAC",c=await n.importKey("raw",t,{name:s,hash:{name:Ge}},!1,["sign"]);return G(await n.sign(s,c,J(...e)))},hmacSha256Sync:void 0,hashToPrivateKey:re,randomBytes:zt},ce={normPrivateKeyToScalar:ot,isValidPrivateKey:t=>{try{return!!ot(t)}catch{return!1}},randomPrivateKey:Ze,precompute:(t=8,e=k)=>(e.multiply(3n),e)},xt=8,Xe=256,ie=Math.ceil(Xe/xt)+1,kt=2**(xt-1),We=()=>{let t=[],e=k,n=e;for(let s=0;s<ie;s++){n=e,t.push(n);for(let c=1;c<kt;c++)n=n.add(e),t.push(n);e=n.double()}return t},Ft,Zt=(t,e)=>{let n=e.negate();return t?n:e},Je=t=>{let e=Ft||(Ft=We()),n=F,s=k,c=2**xt,r=c,i=et(c-1),a=et(xt);for(let o=0;o<ie;o++){let d=Number(t&i);t>>=a,d>kt&&(d-=r,t+=1n);let f=o*kt,u=f,l=f+Math.abs(d)-1,p=o%2!==0,x=d<0;d===0?s=s.add(Zt(p,e[u])):n=n.add(Zt(x,e[l]))}return{p:n,f:s}};function Qe(t){return t instanceof Uint8Array||ArrayBuffer.isView(t)&&t.constructor.name==="Uint8Array"}function oe(t){if(!Number.isSafeInteger(t)||t<0)throw new Error("positive integer expected, got "+t)}function st(t,...e){if(!Qe(t))throw new Error("Uint8Array expected");if(e.length>0&&!e.includes(t.length))throw new Error("Uint8Array expected of length "+e+", got length="+t.length)}function ae(t){if(typeof t!="function"||typeof t.create!="function")throw new Error("Hash should be wrapped by utils.createHasher");oe(t.outputLen),oe(t.blockLen)}function rt(t,e=!0){if(t.destroyed)throw new Error("Hash instance has been destroyed");if(e&&t.finished)throw new Error("Hash#digest() has already been called")}function ue(t,e){st(t);let n=e.outputLen;if(t.length<n)throw new Error("digestInto() expects output buffer of length at least "+n)}function K(...t){for(let e=0;e<t.length;e++)t[e].fill(0)}function gt(t){return new DataView(t.buffer,t.byteOffset,t.byteLength)}function R(t,e){return t<<32-e|t>>>e}function Ye(t){if(typeof t!="string")throw new Error("string expected");return new Uint8Array(new TextEncoder().encode(t))}function dt(t){return typeof t=="string"&&(t=Ye(t)),st(t),t}var nt=class{};function fe(t){let e=s=>t().update(dt(s)).digest(),n=t();return e.outputLen=n.outputLen,e.blockLen=n.blockLen,e.create=()=>t(),e}function $e(t,e,n,s){if(typeof t.setBigUint64=="function")return t.setBigUint64(e,n,s);let c=BigInt(32),r=BigInt(4294967295),i=Number(n>>c&r),a=Number(n&r),o=s?4:0,d=s?0:4;t.setUint32(e+o,i,s),t.setUint32(e+d,a,s)}function de(t,e,n){return t&e^~t&n}function le(t,e,n){return t&e^t&n^e&n}var mt=class extends nt{constructor(e,n,s,c){super(),this.finished=!1,this.length=0,this.pos=0,this.destroyed=!1,this.blockLen=e,this.outputLen=n,this.padOffset=s,this.isLE=c,this.buffer=new Uint8Array(e),this.view=gt(this.buffer)}update(e){rt(this),e=dt(e),st(e);let{view:n,buffer:s,blockLen:c}=this,r=e.length;for(let i=0;i<r;){let a=Math.min(c-this.pos,r-i);if(a===c){let o=gt(e);for(;c<=r-i;i+=c)this.process(o,i);continue}s.set(e.subarray(i,i+a),this.pos),this.pos+=a,i+=a,this.pos===c&&(this.process(n,0),this.pos=0)}return this.length+=e.length,this.roundClean(),this}digestInto(e){rt(this),ue(e,this),this.finished=!0;let{buffer:n,view:s,blockLen:c,isLE:r}=this,{pos:i}=this;n[i++]=128,K(this.buffer.subarray(i)),this.padOffset>c-i&&(this.process(s,0),i=0);for(let u=i;u<c;u++)n[u]=0;$e(s,c-8,BigInt(this.length*8),r),this.process(s,0);let a=gt(e),o=this.outputLen;if(o%4)throw new Error("_sha2: outputLen should be aligned to 32bit");let d=o/4,f=this.get();if(d>f.length)throw new Error("_sha2: outputLen bigger than state");for(let u=0;u<d;u++)a.setUint32(4*u,f[u],r)}digest(){let{buffer:e,outputLen:n}=this;this.digestInto(e);let s=e.slice(0,n);return this.destroy(),s}_cloneInto(e){e||(e=new this.constructor),e.set(...this.get());let{blockLen:n,buffer:s,length:c,finished:r,destroyed:i,pos:a}=this;return e.destroyed=i,e.finished=r,e.length=c,e.pos=a,c%n&&e.buffer.set(s),e}clone(){return this._cloneInto()}},N=Uint32Array.from([1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225]);var tn=Uint32Array.from([1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298]),M=new Uint32Array(64),yt=class extends mt{constructor(e=32){super(64,e,8,!1),this.A=N[0]|0,this.B=N[1]|0,this.C=N[2]|0,this.D=N[3]|0,this.E=N[4]|0,this.F=N[5]|0,this.G=N[6]|0,this.H=N[7]|0}get(){let{A:e,B:n,C:s,D:c,E:r,F:i,G:a,H:o}=this;return[e,n,s,c,r,i,a,o]}set(e,n,s,c,r,i,a,o){this.A=e|0,this.B=n|0,this.C=s|0,this.D=c|0,this.E=r|0,this.F=i|0,this.G=a|0,this.H=o|0}process(e,n){for(let u=0;u<16;u++,n+=4)M[u]=e.getUint32(n,!1);for(let u=16;u<64;u++){let l=M[u-15],p=M[u-2],x=R(l,7)^R(l,18)^l>>>3,b=R(p,17)^R(p,19)^p>>>10;M[u]=b+M[u-7]+x+M[u-16]|0}let{A:s,B:c,C:r,D:i,E:a,F:o,G:d,H:f}=this;for(let u=0;u<64;u++){let l=R(a,6)^R(a,11)^R(a,25),p=f+l+de(a,o,d)+tn[u]+M[u]|0,b=(R(s,2)^R(s,13)^R(s,22))+le(s,c,r)|0;f=d,d=o,o=a,a=i+p|0,i=r,r=c,c=s,s=p+b|0}s=s+this.A|0,c=c+this.B|0,r=r+this.C|0,i=i+this.D|0,a=a+this.E|0,o=o+this.F|0,d=d+this.G|0,f=f+this.H|0,this.set(s,c,r,i,a,o,d,f)}roundClean(){K(M)}destroy(){this.set(0,0,0,0,0,0,0,0),K(this.buffer)}};var he=fe(()=>new yt);var V=he;var wt=class extends nt{constructor(e,n){super(),this.finished=!1,this.destroyed=!1,ae(e);let s=dt(n);if(this.iHash=e.create(),typeof this.iHash.update!="function")throw new Error("Expected instance of class which extends utils.Hash");this.blockLen=this.iHash.blockLen,this.outputLen=this.iHash.outputLen;let c=this.blockLen,r=new Uint8Array(c);r.set(s.length>c?e.create().update(s).digest():s);for(let i=0;i<r.length;i++)r[i]^=54;this.iHash.update(r),this.oHash=e.create();for(let i=0;i<r.length;i++)r[i]^=106;this.oHash.update(r),K(r)}update(e){return rt(this),this.iHash.update(e),this}digestInto(e){rt(this),st(e,this.outputLen),this.finished=!0,this.iHash.digestInto(e),this.oHash.update(e),this.oHash.digestInto(e),this.destroy()}digest(){let e=new Uint8Array(this.oHash.outputLen);return this.digestInto(e),e}_cloneInto(e){e||(e=Object.create(Object.getPrototypeOf(this),{}));let{oHash:n,iHash:s,finished:c,destroyed:r,blockLen:i,outputLen:a}=this;return e=e,e.finished=c,e.destroyed=r,e.blockLen=i,e.outputLen=a,e.oHash=n._cloneInto(e.oHash),e.iHash=s._cloneInto(e.iHash),e}clone(){return this._cloneInto()}destroy(){this.destroyed=!0,this.oHash.destroy(),this.iHash.destroy()}},Ut=(t,e,n)=>new wt(t,e).update(n).digest();Ut.create=(t,e)=>new wt(t,e);ft.hmacSha256Sync=(t,...e)=>Ut(V,t,ft.concatBytes(...e));var en=new TextEncoder,j=t=>en.encode(t),Y=(...t)=>{let e=t.reduce((c,r)=>c+r.length,0),n=new Uint8Array(e),s=0;for(let c of t)n.set(c,s),s+=c.length;return n},St=t=>Array.from(t,e=>e.toString(16).padStart(2,"0")).join(""),pe=t=>Uint8Array.from(t.match(/../g).map(e=>parseInt(e,16))),ct=t=>{let e="";for(let n=0;n<t.length;n+=32768)e+=String.fromCharCode.apply(null,t.subarray(n,n+32768));return btoa(e)},Lt=t=>Uint8Array.from(atob(t),e=>e.charCodeAt(0)),Nt=t=>ct(j(t)),nn=t=>t<128?[t]:t<256?[129,t]:[130,t>>8,t&255],H=(t,e)=>Y(Uint8Array.from([t,...nn(e.length)]),e),T=(...t)=>H(48,Y(...t)),be=(...t)=>H(49,Y(...t)),Q=t=>{let e=t.split(".").map(Number),n=[40*e[0]+e[1]];for(let s of e.slice(2)){let c=[],r=s;do c.unshift(r&127),r=Math.floor(r/128);while(r);for(let i=0;i<c.length-1;i++)c[i]|=128;n.push(...c)}return H(6,Uint8Array.from(n))},_=t=>H(12,j(t)),sn=t=>H(19,j(t)),ge=t=>H(3,Y(Uint8Array.from([0]),t)),v=(t,e)=>be(T(Q(t),e)),xe=t=>{let e=0;for(;e<t.length-1&&t[e]===0;)e++;return t=t.subarray(e),t[0]&128&&(t=Y(Uint8Array.from([0]),t)),H(2,t)},me=(t,e)=>{let n=se(t,pe(e)).toCompactRawBytes();return T(xe(n.subarray(0,32)),xe(n.subarray(32)))};function ye(t,e=0,n=t.length){let s=[];for(;e<n;){let c=t[e],r=t[e+1],i=2;if(r&128){let f=r&127;r=0;for(let u=0;u<f;u++)r=r*256+t[e+2+u];i=2+f}let a=e+i,o=a+r,d={t:c,s:a,e:o,raw:t.subarray(e,o),v:t.subarray(a,o)};c&32&&(d.c=ye(t,a,o)),s.push(d),e=o}return s}var rn=t=>{let e=[Math.floor(t[0]/40),t[0]%40],n=0;for(let s=1;s<t.length;s++)n=n*128+(t[s]&127),t[s]&128||(e.push(n),n=0);return e.join(".")},cn={"2.5.4.3":"CN","2.5.4.6":"C","2.5.4.10":"O","2.5.4.11":"OU","2.5.4.7":"L","2.5.4.8":"ST","0.9.2342.19200300.100.1.25":"DC","1.2.840.113549.1.9.1":"emailAddress"};function we(){return St(ce.randomPrivateKey())}function on(t){return T(T(Q("1.2.840.10045.2.1"),Q("1.3.132.0.10")),ge($t(pe(t),!1)))}function Se(t,e){let n=T(v("2.5.4.6",sn("SA")),v("2.5.4.11",_(e.ou)),v("2.5.4.10",_(e.org)),v("2.5.4.3",_(e.cn))),s=T(v("2.5.4.4",_(e.sn)),v("0.9.2342.19200300.100.1.1",_(e.vat)),v("2.5.4.12",_(e.title||"0100")),v("2.5.4.26",_(e.addr)),v("2.5.4.15",_(e.cat))),c=T(T(Q("1.3.6.1.4.1.311.20.2"),H(4,_(e.prod?"ZATCA-Code-Signing":"TSTZATCA-Code-Signing"))),T(Q("2.5.29.17"),H(4,T(H(164,s))))),r=H(160,T(Q("1.2.840.113549.1.9.14"),be(c))),i=T(H(2,Uint8Array.from([0])),n,on(t),r),a=me(V(i),t),o=T(i,T(Q("1.2.840.10045.4.3.2")),ge(a));return`-----BEGIN CERTIFICATE REQUEST-----
`+ct(o).match(/.{1,64}/g).join(`
`)+`
-----END CERTIFICATE REQUEST-----
`}function an(t){let e=Lt(t),n=ye(e)[0],s=n.c[0],c=0;s.c[0].t===160&&(c=1);let r=s.c[c].v,i=s.c[c+2],a=s.c[c+5],o=0n;for(let u of r)o=o*256n+BigInt(u);let d=i.c.map(u=>{let l=u.c[0],p=rn(l.c[0].v);return(cn[p]||p)+"="+new TextDecoder().decode(l.c[1].v)}),f=n.c[2].v.subarray(1);return{hash:Nt(St(V(j(t)))),issuer:d.reverse().join(", "),serial:o.toString(10),pub:a.raw,sig:f}}var B=t=>String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\r/g,"&#xD;"),P=t=>Math.round((t+Number.EPSILON)*100)/100,D=t=>P(t).toFixed(2),At="NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==";function _t(t){let e=t.seller,n="    ",s=0,c=[];t.lines.forEach((x,b)=>{let w=x.vat==null?.15:x.vat,E=P(x.unit/(1+w)),m=P(E*x.qty),I=P(m*w);s=P(s+m),c.push({i:b+1,l:x,rate:w,net:E,ln:m,lv:I})});let r=P(s*.15),i=P(s+r),a=P(t.lines.reduce((x,b)=>x+b.unit*b.qty,0)),o=P(a-i),d=[];d.push('<?xml version="1.0" encoding="UTF-8"?>'),d.push('<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">'),d.push(n+"@@EXT@@"),d.push(n+"<cbc:ProfileID>reporting:1.0</cbc:ProfileID>"),d.push(n+"<cbc:ID>"+B(t.no)+"</cbc:ID>"),d.push(n+"<cbc:UUID>"+t.uuid+"</cbc:UUID>"),d.push(n+"<cbc:IssueDate>"+t.date+"</cbc:IssueDate>"),d.push(n+"<cbc:IssueTime>"+t.time+"</cbc:IssueTime>"),d.push(n+'<cbc:InvoiceTypeCode name="0200000">'+t.kind+"</cbc:InvoiceTypeCode>"),d.push(n+"<cbc:DocumentCurrencyCode>SAR</cbc:DocumentCurrencyCode>"),d.push(n+"<cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>"),t.kind!=="388"&&d.push(n+"<cac:BillingReference>",n+n+"<cac:InvoiceDocumentReference>",n+n+n+"<cbc:ID>"+B(t.ref)+"</cbc:ID>",n+n+"</cac:InvoiceDocumentReference>",n+"</cac:BillingReference>"),d.push(n+"<cac:AdditionalDocumentReference>",n+n+"<cbc:ID>ICV</cbc:ID>",n+n+"<cbc:UUID>"+t.icv+"</cbc:UUID>",n+"</cac:AdditionalDocumentReference>"),d.push(n+"<cac:AdditionalDocumentReference>",n+n+"<cbc:ID>PIH</cbc:ID>",n+n+"<cac:Attachment>",n+n+n+'<cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">'+t.pih+"</cbc:EmbeddedDocumentBinaryObject>",n+n+"</cac:Attachment>",n+"</cac:AdditionalDocumentReference>"),d.push(n+"<cac:AdditionalDocumentReference>",n+n+"<cbc:ID>QR</cbc:ID>",n+n+"<cac:Attachment>",n+n+n+'<cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">@@QR@@</cbc:EmbeddedDocumentBinaryObject>',n+n+"</cac:Attachment>",n+"</cac:AdditionalDocumentReference>"),d.push(n+"<cac:Signature>",n+n+"<cbc:ID>urn:oasis:names:specification:ubl:signature:Invoice</cbc:ID>",n+n+"<cbc:SignatureMethod>urn:oasis:names:specification:ubl:dsig:enveloped:xades</cbc:SignatureMethod>",n+"</cac:Signature>");let f=n+n,u=f+n,l=u+n,p=l+n;d.push(n+"<cac:AccountingSupplierParty>",f+"<cac:Party>",u+"<cac:PartyIdentification>",l+'<cbc:ID schemeID="'+(e.crnScheme||"CRN")+'">'+B(e.crn)+"</cbc:ID>",u+"</cac:PartyIdentification>",u+"<cac:PostalAddress>",l+"<cbc:StreetName>"+B(e.street)+"</cbc:StreetName>",l+"<cbc:BuildingNumber>"+B(e.bld)+"</cbc:BuildingNumber>",l+"<cbc:PlotIdentification>"+B(e.plot||"0000")+"</cbc:PlotIdentification>",l+"<cbc:CitySubdivisionName>"+B(e.dist)+"</cbc:CitySubdivisionName>",l+"<cbc:CityName>"+B(e.city)+"</cbc:CityName>",l+"<cbc:PostalZone>"+B(e.zip)+"</cbc:PostalZone>",l+"<cac:Country>",p+"<cbc:IdentificationCode>SA</cbc:IdentificationCode>",l+"</cac:Country>",u+"</cac:PostalAddress>",u+"<cac:PartyTaxScheme>",l+"<cbc:CompanyID>"+B(e.vat)+"</cbc:CompanyID>",l+"<cac:TaxScheme>",p+"<cbc:ID>VAT</cbc:ID>",l+"</cac:TaxScheme>",u+"</cac:PartyTaxScheme>",u+"<cac:PartyLegalEntity>",l+"<cbc:RegistrationName>"+B(e.name)+"</cbc:RegistrationName>",u+"</cac:PartyLegalEntity>",f+"</cac:Party>",n+"</cac:AccountingSupplierParty>"),d.push(n+"<cac:AccountingCustomerParty></cac:AccountingCustomerParty>");for(let x of t.pay&&t.pay.length?t.pay:["10"])d.push(n+"<cac:PaymentMeans>",f+"<cbc:PaymentMeansCode>"+x+"</cbc:PaymentMeansCode>"),t.kind!=="388"&&d.push(f+"<cbc:InstructionNote>"+B(t.reason||"\u0645\u0631\u062A\u062C\u0639")+"</cbc:InstructionNote>"),d.push(n+"</cac:PaymentMeans>");d.push(n+"<cac:TaxTotal>",f+'<cbc:TaxAmount currencyID="SAR">'+D(r)+"</cbc:TaxAmount>",f+"<cac:TaxSubtotal>",u+'<cbc:TaxableAmount currencyID="SAR">'+D(s)+"</cbc:TaxableAmount>",u+'<cbc:TaxAmount currencyID="SAR">'+D(r)+"</cbc:TaxAmount>",u+"<cac:TaxCategory>",l+'<cbc:ID schemeAgencyID="6" schemeID="UN/ECE 5305">S</cbc:ID>',l+"<cbc:Percent>15.00</cbc:Percent>",l+"<cac:TaxScheme>",p+'<cbc:ID schemeAgencyID="6" schemeID="UN/ECE 5153">VAT</cbc:ID>',l+"</cac:TaxScheme>",u+"</cac:TaxCategory>",f+"</cac:TaxSubtotal>",n+"</cac:TaxTotal>"),d.push(n+"<cac:TaxTotal>",f+'<cbc:TaxAmount currencyID="SAR">'+D(r)+"</cbc:TaxAmount>",n+"</cac:TaxTotal>"),d.push(n+"<cac:LegalMonetaryTotal>",f+'<cbc:LineExtensionAmount currencyID="SAR">'+D(s)+"</cbc:LineExtensionAmount>",f+'<cbc:TaxExclusiveAmount currencyID="SAR">'+D(s)+"</cbc:TaxExclusiveAmount>",f+'<cbc:TaxInclusiveAmount currencyID="SAR">'+D(i)+"</cbc:TaxInclusiveAmount>",f+'<cbc:AllowanceTotalAmount currencyID="SAR">0.00</cbc:AllowanceTotalAmount>',f+'<cbc:PrepaidAmount currencyID="SAR">0.00</cbc:PrepaidAmount>'),o&&d.push(f+'<cbc:PayableRoundingAmount currencyID="SAR">'+D(o)+"</cbc:PayableRoundingAmount>"),d.push(f+'<cbc:PayableAmount currencyID="SAR">'+D(i+o)+"</cbc:PayableAmount>",n+"</cac:LegalMonetaryTotal>");for(let x of c)d.push(n+"<cac:InvoiceLine>",f+"<cbc:ID>"+x.i+"</cbc:ID>",f+'<cbc:InvoicedQuantity unitCode="PCE">'+(+x.l.qty).toFixed(x.l.qty%1?3:0)+"</cbc:InvoicedQuantity>",f+'<cbc:LineExtensionAmount currencyID="SAR">'+D(x.ln)+"</cbc:LineExtensionAmount>",f+"<cac:TaxTotal>",u+'<cbc:TaxAmount currencyID="SAR">'+D(x.lv)+"</cbc:TaxAmount>",u+'<cbc:RoundingAmount currencyID="SAR">'+D(x.ln+x.lv)+"</cbc:RoundingAmount>",f+"</cac:TaxTotal>",f+"<cac:Item>",u+"<cbc:Name>"+B(x.l.name)+"</cbc:Name>",u+"<cac:ClassifiedTaxCategory>",l+"<cbc:ID>S</cbc:ID>",l+"<cbc:Percent>15.00</cbc:Percent>",l+"<cac:TaxScheme>",p+"<cbc:ID>VAT</cbc:ID>",l+"</cac:TaxScheme>",u+"</cac:ClassifiedTaxCategory>",f+"</cac:Item>",f+"<cac:Price>",u+'<cbc:PriceAmount currencyID="SAR">'+D(x.net)+"</cbc:PriceAmount>",f+"</cac:Price>",n+"</cac:InvoiceLine>");return d.push("</Invoice>"),{xml:d.join(`
`),taxable:s,vat:r,incl:i,payable:P(i+o)}}function un(t){let e=t.replace(/^<\?xml[^>]*\?>\n?/,"").replace(/\s+$/,"");return e=e.replace(/<ext:UBLExtensions>[\s\S]*?<\/ext:UBLExtensions>/,"").replace("@@EXT@@",""),e=e.replace(/<cac:Signature>[\s\S]*?<\/cac:Signature>/,""),e=e.replace(/<cac:AdditionalDocumentReference>\s*<cbc:ID>QR<\/cbc:ID>[\s\S]*?<\/cac:AdditionalDocumentReference>/,""),ct(V(j(e)))}function fn(t){return ct(Y(...t.map((e,n)=>{let s=typeof e=="string"?j(e):e;return Y(Uint8Array.from([n+1,s.length]),s)})))}var dn=(t,e,n,s)=>`<xades:SignedProperties xmlns:xades="http://uri.etsi.org/01903/v1.3.2#" Id="xadesSignedProperties">
                                    <xades:SignedSignatureProperties>
                                        <xades:SigningTime>${t}</xades:SigningTime>
                                        <xades:SigningCertificate>
                                            <xades:Cert>
                                                <xades:CertDigest>
                                                    <ds:DigestMethod xmlns:ds="http://www.w3.org/2000/09/xmldsig#" Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>
                                                    <ds:DigestValue xmlns:ds="http://www.w3.org/2000/09/xmldsig#">${e}</ds:DigestValue>
                                                </xades:CertDigest>
                                                <xades:IssuerSerial>
                                                    <ds:X509IssuerName xmlns:ds="http://www.w3.org/2000/09/xmldsig#">${n}</ds:X509IssuerName>
                                                    <ds:X509SerialNumber xmlns:ds="http://www.w3.org/2000/09/xmldsig#">${s}</ds:X509SerialNumber>
                                                </xades:IssuerSerial>
                                            </xades:Cert>
                                        </xades:SigningCertificate>
                                    </xades:SignedSignatureProperties>
                                </xades:SignedProperties>`;function ln(t,e,n,s,c,r,i,a){return["<ext:UBLExtensions>","        <ext:UBLExtension>","            <ext:ExtensionURI>urn:oasis:names:specification:ubl:dsig:enveloped:xades</ext:ExtensionURI>","            <ext:ExtensionContent>",'                <sig:UBLDocumentSignatures xmlns:sac="urn:oasis:names:specification:ubl:schema:xsd:SignatureAggregateComponents-2" xmlns:sbc="urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2" xmlns:sig="urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2">',"                    <sac:SignatureInformation>","                        <cbc:ID>urn:oasis:names:specification:ubl:signature:1</cbc:ID>","                        <sbc:ReferencedSignatureID>urn:oasis:names:specification:ubl:signature:Invoice</sbc:ReferencedSignatureID>",'                        <ds:Signature Id="signature" xmlns:ds="http://www.w3.org/2000/09/xmldsig#">',"                            <ds:SignedInfo>",'                                <ds:CanonicalizationMethod Algorithm="http://www.w3.org/2006/12/xml-c14n11"></ds:CanonicalizationMethod>','                                <ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha256"></ds:SignatureMethod>','                                <ds:Reference Id="invoiceSignedData" URI="">',"                                    <ds:Transforms>",'                                        <ds:Transform Algorithm="http://www.w3.org/TR/1999/REC-xpath-19991116">',"                                            <ds:XPath>not(//ancestor-or-self::ext:UBLExtensions)</ds:XPath>","                                        </ds:Transform>",'                                        <ds:Transform Algorithm="http://www.w3.org/TR/1999/REC-xpath-19991116">',"                                            <ds:XPath>not(//ancestor-or-self::cac:Signature)</ds:XPath>","                                        </ds:Transform>",'                                        <ds:Transform Algorithm="http://www.w3.org/TR/1999/REC-xpath-19991116">',"                                            <ds:XPath>not(//ancestor-or-self::cac:AdditionalDocumentReference[cbc:ID='QR'])</ds:XPath>","                                        </ds:Transform>",'                                        <ds:Transform Algorithm="http://www.w3.org/2006/12/xml-c14n11"></ds:Transform>',"                                    </ds:Transforms>",'                                    <ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod>',"                                    <ds:DigestValue>"+t+"</ds:DigestValue>","                                </ds:Reference>",'                                <ds:Reference Type="http://www.w3.org/2000/09/xmldsig#SignatureProperties" URI="#xadesSignedProperties">','                                    <ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod>',"                                    <ds:DigestValue>"+e+"</ds:DigestValue>","                                </ds:Reference>","                            </ds:SignedInfo>","                            <ds:SignatureValue>"+n+"</ds:SignatureValue>","                            <ds:KeyInfo>","                                <ds:X509Data>","                                    <ds:X509Certificate>"+s+"</ds:X509Certificate>","                                </ds:X509Data>","                            </ds:KeyInfo>","                            <ds:Object>",'                            <xades:QualifyingProperties Target="signature" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#">','                                <xades:SignedProperties xmlns:xades="http://uri.etsi.org/01903/v1.3.2#" Id="xadesSignedProperties">',"                                    <xades:SignedSignatureProperties>","                                        <xades:SigningTime>"+c+"</xades:SigningTime>","                                        <xades:SigningCertificate>","                                            <xades:Cert>","                                                <xades:CertDigest>",'                                                    <ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod>',"                                                    <ds:DigestValue>"+r+"</ds:DigestValue>","                                                </xades:CertDigest>","                                                <xades:IssuerSerial>","                                                    <ds:X509IssuerName>"+i+"</ds:X509IssuerName>","                                                    <ds:X509SerialNumber>"+a+"</ds:X509SerialNumber>","                                                </xades:IssuerSerial>","                                            </xades:Cert>","                                        </xades:SigningCertificate>","                                    </xades:SignedSignatureProperties>","                                </xades:SignedProperties>","                            </xades:QualifyingProperties>","                            </ds:Object>","                        </ds:Signature>","                    </sac:SignatureInformation>","                </sig:UBLDocumentSignatures>","            </ext:ExtensionContent>","        </ext:UBLExtension>","    </ext:UBLExtensions>"].join(`
`)}function vt(t,e,n,s,c){let r=un(t.xml),i=an(s),a=ct(me(V(Lt(r)),n)),o=fn([e.seller.name,e.seller.vat,e.date+"T"+e.time,D(t.payable),D(t.vat),r,a,i.pub,i.sig]),d=Nt(St(V(j(dn(c,i.hash,i.issuer,i.serial)))));return{xml:t.xml.replace("@@EXT@@",ln(r,d,a,s,c,i.hash,i.issuer,i.serial)).replace("@@QR@@",o),hash:r,qr:o}}var It={b64:ct,unb64:Lt,b64s:Nt,hex:St,sha256:V,u8:j};var qt={test:"https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal",prod:"https://gw-fatoora.zatca.gov.sa/e-invoicing/core"},lt={name:"\u0623\u0633\u0648\u0627\u0642 \u0637\u064A\u0628\u0629 \u0627\u0644\u0645\u0631\u0643\u0632\u064A\u0629",vat:"311103105600003",crn:"7026725452",crnScheme:"700",street:"\u0635\u0644\u0627\u062D \u0627\u0644\u062F\u064A\u0646",bld:"7887",plot:"0000",dist:"\u0627\u0644\u064A\u0631\u0645\u0648\u0643",city:"\u0627\u0644\u0632\u0644\u0641\u064A",zip:"15971"},xn={cn:"daftar-pos-shop1",ou:"Sales Branch",org:"Aswaq Taiba Central",sn:"1-Daftar|2-POS|3-shop1",vat:lt.vat,addr:"7887 Salah Aldin Alyarmouk Zulfi",cat:"Supermarket"},A=(t,e=200)=>new Response(JSON.stringify(t),{status:e,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});async function g(t,e){let n=await t.DB.prepare("SELECT v FROM meta WHERE k=?").bind(e).first();try{return n?JSON.parse(n.v):null}catch{return null}}async function y(t,e,n){await t.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(e,JSON.stringify(n)).run()}var pn=()=>{let t=new Date(Date.now()+108e5).toISOString();return{date:t.slice(0,10),time:t.slice(11,19)}},Ie=()=>new Date().toISOString().slice(0,19)+"Z",bn=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);async function Ot(t,e){let n=await g(t,"zq")||[];return e.id=bn(),e.at=Date.now(),n.push(e),await y(t,"zq",n),e.id}async function gn(t,e){let n=await g(t,"zq")||[];await y(t,"zq",n.filter(s=>s.mode!==e))}function mn(){let t=[{name:"\u0645\u0627\u0621 \u0631\u064A\u0646 330 \u0645\u0644",qty:2,unit:1.5},{name:"\u062E\u0628\u0632",qty:1,unit:1}];return[{kind:"388",no:"T-1",lines:t},{kind:"381",no:"TR-1",ref:"T-1",reason:"\u0625\u0631\u062C\u0627\u0639 \u0635\u0646\u0641",lines:[t[1]]},{kind:"383",no:"TD-1",ref:"T-1",reason:"\u062A\u0639\u062F\u064A\u0644 \u0633\u0639\u0631",lines:[t[1]]}]}function De(t,e,n,s){let{date:c,time:r}=pn(),i=Object.assign({uuid:crypto.randomUUID(),date:c,time:r,icv:e.icv+1,pih:e.pih,pay:t.pay||["10"],seller:lt},t),a=_t(i),o=vt(a,i,n,s,Ie());return{d:i,b:a,r:o}}var Et={"Content-Type":"application/json",Accept:"application/json","Accept-Version":"V2"};async function Ae(t,e,n){let s=we(),c=Se(s,Object.assign({prod:e==="prod"},xn));await gn(t,e);let r={mode:e,at:Date.now(),ok:!1,run:!0,step:"csid",log:[],priv:s};return await y(t,"zt_"+e,r),await Ot(t,{mode:e,k:"csid",url:qt[e]+"/compliance",headers:Object.assign({OTP:n},Et),body:JSON.stringify({csr:It.b64s(c)})}),r}var Ee=t=>{try{return JSON.parse(t)}catch{return null}};async function yn(t,e,n,s){let c=e.mode,r=await g(t,"zt_"+c);if(!r||!r.run)return;let i=Ee(s),a=qt[c];if(e.k==="csid"){if(r.log.push({s:"csid",status:n,t:i?JSON.stringify({requestID:i.requestID,dispositionMessage:i.dispositionMessage,errors:i.errors}):String(s).slice(0,600)}),!i||!i.binarySecurityToken){r.run=!1,await y(t,"zt_"+c,r);return}r.tok=i.binarySecurityToken,r.sec=i.secret,r.rq=i.requestID,r.wait=3;let o=atob(r.tok),d="Basic "+btoa(r.tok+":"+r.sec),f={icv:0,pih:At};await y(t,"zt_"+c,r);for(let u of mn()){let l=De(u,f,r.priv,o);await Ot(t,{mode:c,k:"doc"+u.kind,url:a+"/compliance/invoices",headers:Object.assign({"Accept-Language":"ar",Authorization:d},Et),body:JSON.stringify({invoiceHash:l.r.hash,uuid:l.d.uuid,invoice:It.b64s(l.r.xml)})}),f={icv:f.icv+1,pih:l.r.hash}}return}if(e.k.startsWith("doc")){let o=i&&i.validationResults,d=(n===200||n===202)&&i&&i.reportingStatus==="REPORTED";if(r.log.push({s:e.k,status:n,rep:i&&i.reportingStatus,warn:o&&o.warningMessages,err:o&&o.errorMessages,t:i?"":String(s).slice(0,600)}),d||(r.bad=1),r.wait=(r.wait||1)-1,r.wait>0){await y(t,"zt_"+c,r);return}if(r.bad){r.run=!1,await y(t,"zt_"+c,r);return}await y(t,"zt_"+c,r),await Ot(t,{mode:c,k:"pcsid",url:a+"/production/csids",headers:Object.assign({Authorization:"Basic "+btoa(r.tok+":"+r.sec)},Et),body:JSON.stringify({compliance_request_id:String(r.rq)})});return}e.k==="pcsid"&&(r.log.push({s:"pcsid",status:n,t:i?JSON.stringify({requestID:i.requestID,dispositionMessage:i.dispositionMessage,errors:i.errors}):String(s).slice(0,600)}),r.run=!1,i&&i.binarySecurityToken&&(r.ok=!0,c==="prod"&&await y(t,"zt_egs",{at:Date.now(),priv:r.priv,cert:atob(i.binarySecurityToken),tok:i.binarySecurityToken,secret:i.secret,rid:i.requestID,icv:0,pih:At})),await y(t,"zt_"+c,r))}var Dt=t=>t&&{mode:t.mode,at:t.at,ok:t.ok,run:t.run,log:t.log};async function wn(t,e,n,s){if(!n||!n.owner)return A({ok:!1},403);if(s==="/api/zatca/status"){let c=await g(t,"zt_test"),r=await g(t,"zt_prod"),i=await g(t,"zt_egs"),a=await g(t,"zt_relay"),o=await g(t,"zq")||[],d=await g(t,"zt_relay_req"),f=await g(t,"zrq")||[],u=await g(t,"zt_errs")||[],l=await g(t,"zt_chain");return A({ok:!0,test:Dt(c),prod:Dt(r),linked:!!i,egsAt:i&&i.at,seller:lt,relay:a,relayReq:d&&Date.now()-d.at<15*6e4?{at:d.at,ua:d.ua}:null,queue:o.length,pend:f.length,errs:u,signed:l?l.icv:0,now:Date.now()})}if(s==="/api/zatca/approve"&&e.method==="POST"){let c=await g(t,"zt_relay_req"),r=await g(t,"zrq")||[],i=await g(t,"zt_errs")||[],a=await g(t,"zt_chain");if(!c)return A({ok:!1,err:"none"},400);let o=await g(t,"zt_relay_ok")||[];return o.includes(c.id)||o.push(c.id),await y(t,"zt_relay_ok",o.slice(-5)),await t.DB.prepare("DELETE FROM meta WHERE k='zt_relay_req'").run(),A({ok:!0})}if(s==="/api/zatca/errseen"&&e.method==="POST")return await y(t,"zt_errs",[]),A({ok:!0});if(s==="/api/zatca/test"&&e.method==="POST")return A({ok:!0,r:Dt(await Ae(t,"test","123345"))});if(s==="/api/zatca/onboard"&&e.method==="POST"){let c=await e.json().catch(()=>({})),r=String(c.otp||"").trim();if(!/^\d{6}$/.test(r))return A({ok:!1,err:"otp"},400);let i=await g(t,"zt_test");return!i||!i.ok?A({ok:!1,err:"test_first"},400):A({ok:!0,r:Dt(await Ae(t,"prod",r))})}return A({ok:!1,err:"nf"},404)}var Sn={cash:["10"],card:["48"],tr:["42"],mix:["10","48"],aj:["30"],trc:["42","10"],trk:["42","48"],all:["10","48","42"]};async function An(t,e,n,s){if(!s||s.br!=="shop")return null;let c=await g(t,"zt_egs");if(!c)return null;let r=s.kind==="ret",i=(s.lines||[]).map(o=>({name:String(o[1]||"\u0635\u0646\u0641"),qty:Math.abs(+o[3]),unit:+o[2]})).filter(o=>o.qty>0);if(!i.length)return null;let a={kind:r?"381":"388",no:(r?"R":"")+s.no,uuid:crypto.randomUUID(),date:s.day,time:String(s.t||"").slice(0,8),pay:Sn[s.mode]||["10"],seller:lt,lines:i};r&&(a.ref=String(s.refNo),a.reason=s.why||"\u0625\u0631\u062C\u0627\u0639 \u0635\u0646\u0641");for(let o=0;o<8;o++){let d=await t.DB.prepare("SELECT v FROM meta WHERE k='zt_chain'").first(),f=d?JSON.parse(d.v):{icv:0,pih:At},u=Object.assign({},a,{icv:f.icv+1,pih:f.pih}),l=_t(u),p=vt(l,u,c.priv,c.cert,Ie()),x=JSON.stringify({icv:u.icv,pih:p.hash}),b=d?await t.DB.prepare("UPDATE meta SET v=? WHERE k='zt_chain' AND v=?").bind(x,d.v).run():await t.DB.prepare("INSERT OR IGNORE INTO meta (k,v) VALUES ('zt_chain',?)").bind(x).run();if(!b.meta||!b.meta.changes)continue;s.z={icv:u.icv,h:p.hash,qr:p.qr,u:u.uuid,st:"q",at:Date.now()},await t.DB.prepare("INSERT OR REPLACE INTO docs (col,id,data,v,at) VALUES (?,?,?,1,?)").bind("zx/"+s.day,n,JSON.stringify({x:It.b64s(p.xml)}),Date.now()).run(),await t.DB.prepare("UPDATE docs SET data=? WHERE col=? AND id=?").bind(JSON.stringify(s),e,n).run();let w=await g(t,"zrq")||[];return w.push({c:e,i:n}),await y(t,"zrq",w),{qr:p.qr}}return null}var ZSW=0;async function In(t){let e=await g(t,"zrq")||[],n=Date.now();if(n-ZSW>6e4){ZSW=n;try{let ch=0;for(const dd of [new Date(n+3*36e5).toISOString().slice(0,10),new Date(n-21*36e5).toISOString().slice(0,10)]){const rs=(await t.DB.prepare("SELECT id FROM docs WHERE col=? AND json_extract(data,'$.z.st')='q' AND json_extract(data,'$.z.at')<?").bind("posinv/"+dd,n-12e4).all()).results||[];for(const x of rs){if(e.some(f=>f.c==="posinv/"+dd&&f.i===x.id))continue;if(!(await t.DB.prepare("SELECT 1 FROM docs WHERE col=? AND id=?").bind("zx/"+dd,x.id).first()))continue;e.push({c:"posinv/"+dd,i:x.id});ch++}}if(ch)await y(t,"zrq",e)}catch(x){}}if(!e.length)return null;let s=e.find(f=>!f.tk||n-f.tk>9e4);if(!s)return null;let c=await g(t,"zt_egs");if(!c)return null;let r=await t.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(s.c,s.i).first(),i=s.c.slice(7),a=await t.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("zx/"+i,s.i).first();if(!r||!a)return await y(t,"zrq",e.filter(f=>f!==s)),null;let o=JSON.parse(r.data),d=JSON.parse(a.data);return s.tk=n,await y(t,"zrq",e),{id:"r:"+s.c+"|"+s.i,url:qt.prod+"/invoices/reporting/single",headers:Object.assign({"Accept-Language":"ar","Clearance-Status":"0",Authorization:"Basic "+btoa(c.tok+":"+c.secret)},Et),body:JSON.stringify({invoiceHash:o.z.h,uuid:o.z.u,invoice:d.x})}}async function Dn(t,e,n,s){let[c,r]=e.slice(2).split("|"),i=Ee(s),a=await g(t,"zrq")||[],o=await t.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(c,r).first();if(!(n===200||n===202||n===409||n===400)){let x=a.find(b=>b.c===c&&b.i===r);x&&(x.tk=Date.now()+10*6e4-9e4,x.last=n,await y(t,"zrq",a));return}if(await y(t,"zrq",a.filter(x=>!(x.c===c&&x.i===r))),!o)return;let f=JSON.parse(o.data),u=i&&i.validationResults,l=u&&u.errorMessages||[],p=u&&u.warningMessages||[];if(f.z.st=n===400||l.length?"err":p.length?"warn":"ok",f.z.rt=Date.now(),f.z.st!=="ok"&&(f.z.m=l.concat(p).map(x=>(x.code||"")+" "+(x.message||"")).slice(0,5)),await t.DB.prepare("UPDATE docs SET data=? WHERE col=? AND id=?").bind(JSON.stringify(f),c,r).run(),f.z.st==="err"){let x=await g(t,"zt_errs")||[];x.push({c,i:r,no:(f.kind==="ret"?"R":"")+f.no,day:f.day,m:f.z.m,at:Date.now()}),await y(t,"zt_errs",x.slice(-50))}}async function En(t,e){let n=String(e.headers.get("CF-Connecting-IP")||"");n.includes(":")&&(n=n.split(":").slice(0,4).join(":")+"::/64");let s=n?"ip:"+n:"";return s?(await g(t,"zt_relay_ok")||[]).includes(s)?{name:"\u0643\u0645\u0628\u064A\u0648\u062A\u0631 \u0627\u0644\u0645\u062D\u0644",email:"relay"}:(await y(t,"zt_relay_req",{id:s,at:Date.now(),ua:String(e.headers.get("User-Agent")||"").slice(0,160)}),null):null}async function Tn(t,e,n,s){let c=new URL(e.url);if(await y(t,"zt_relay",{at:Date.now(),by:n.name||n.email,v:c.searchParams.get("v")||""}),s==="/api/zrelay/next"){let r=await g(t,"zq")||[],i=Date.now(),a=r.find(o=>!o.tk||i-o.tk>9e4);if(!a){let o=await In(t);return A({ok:!0,job:o})}return a.tk=i,await y(t,"zq",r),A({ok:!0,job:{id:a.id,url:a.url,headers:a.headers,body:a.body}})}if(s==="/api/zrelay/done"&&e.method==="POST"){let r=await e.json().catch(()=>({}));if(String(r.id||"").startsWith("r:"))return await Dn(t,String(r.id),+r.status||0,String(r.text||"")),A({ok:!0});let i=await g(t,"zq")||[],a=i.find(o=>o.id===r.id);return a?(await y(t,"zq",i.filter(o=>o.id!==r.id)),await yn(t,a,+r.status||0,String(r.text||"")),A({ok:!0})):A({ok:!0,gone:1})}return A({ok:!1},404)}return ke(Cn);})();

/* owner 25 Nov: invoices waiting for the ZATCA relay (the Chrome extension on the shop computer) while it has been silent — raise an alert in the ledger, once an hour */
async function zRelayWatch(env) {
  try {
    const q = await env.DB.prepare("SELECT v FROM meta WHERE k='zrq'").first(), rl = await env.DB.prepare("SELECT v FROM meta WHERE k='zt_relay'").first();
    const qq = q ? JSON.parse(q.v) : [], at = rl ? (JSON.parse(rl.v).at || 0) : 0, now = Date.now();
    if (!qq.length || now - at < 6 * 60e3) return;
    const la = await env.DB.prepare("SELECT v FROM meta WHERE k='zrq_alert'").first();
    if (la && now - (+la.v || 0) < 3600e3) return;
    await env.DB.prepare("INSERT INTO meta (k,v) VALUES ('zrq_alert',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(now)).run();
    const c = await env.DB.prepare("SELECT data FROM docs WHERE col='diag' AND id='alerts'").first(); let d = {}; try { if (c) d = JSON.parse(c.data); } catch (e) { }
    const items = (d.items || []).slice(); items.unshift({ at: now, t: "⚠️ " + qq.length + " فاتورة لم تصل لهيئة الزكاة: وسيط الهيئة على كمبيوتر المحل متوقف من " + Math.round((now - at) / 60000) + " دقيقة. افتح Chrome على كمبيوتر المحل وتصل تلقائياً." });
    d.items = items.slice(0, 200); await writeDoc(env, "diag", "alerts", d);
  } catch (e) { }
}
export default {
  /* owner 1 Dec: Smart Life auto-pull stopped (the ledger/POS is used now). 28 Dec: one task that fails no longer stops the others; its error is kept in meta cron_err */
  async scheduled(ev, env, ctx) {
    await init(env);
    const run = (n, f) => ctx.waitUntil((async () => { try { await f(); } catch (e) { try { await env.DB.prepare("INSERT INTO meta (k,v) VALUES ('cron_err',?) ON CONFLICT(k) DO UPDATE SET v=json_patch(v,excluded.v)").bind(JSON.stringify({ [n]: { at: Date.now(), e: String(e && e.message || e).slice(0, 300) } })).run(); } catch (x) { } } })());
    run("relay", () => zRelayWatch(env)); run("pp", () => ppTick(env)); run("gem", () => gemSelf(env)); run("gw", () => gwTick(env)); run("old", () => oldCopy(env)); run("short", () => shortTick(env));
  },
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const u = new URL(req.url), p = u.pathname, q = u.searchParams;
    try {
      await init(env); PUBENV = env; REPO = u.origin;
      if (p === "/api/ping") return json({ daftar: "ready", db: 1 });
      /* owner 8 Dec: the shop-network agent (a small script on the shop computer) sends the router's device list here and asks for waiting commands; secret key in meta.net_key, read by the owner in col «net» */
      if (p === "/api/net/agent" && req.method === "POST") { const b = await req.json().catch(() => ({})), ex = await env.DB.prepare("SELECT v FROM meta WHERE k='net_key'").first(); if (!ex || !ex.v || String(b.k || "") !== ex.v) return json({ ok: false, err: "key" }, 403); const now = Date.now(); if (b.state && typeof b.state === "object") { const s0 = b.state; const st = { devs: Array.isArray(s0.devs) ? s0.devs.slice(0, 80).map(d => ({ n: String(d.n || "").slice(0, 60), ip: String(d.ip || "").slice(0, 40), mac: String(d.mac || "").slice(0, 24), on: d.on ? 1 : 0, blk: d.blk ? 1 : 0 })) : [], sites: Array.isArray(s0.sites) ? s0.sites.slice(0, 60).map(x => String(x).slice(0, 80)) : null, ver: String(s0.ver || "").slice(0, 20), at: now }; if (s0.probe) st.probe = JSON.stringify(s0.probe).slice(0, 4000); else { const o0 = await env.DB.prepare("SELECT data FROM docs WHERE col='net' AND id='main'").first(); try { if (o0) { const od = JSON.parse(o0.data); if (od.probe) st.probe = od.probe; } } catch (e) { } } await writeDoc(env, "net", "main", st); } const cr = await env.DB.prepare("SELECT data FROM docs WHERE col='netcmd' AND id='main'").first(); let cmds = []; try { if (cr) cmds = (JSON.parse(cr.data).cmds || []).filter(c => !c.done).slice(0, 20); } catch (e) { } return json({ ok: true, cmds, at: now }); }
      /* owner 3 Dec («نعم»): تسليم مكافآت «استذكار» يُخصم من «عهدتي» — خادم استذكار يرسل القيد بمفتاح سري بين الخادمين فقط */
      if (p === "/api/ext/init" && req.method === "POST") { const b = await req.json().catch(() => ({})), ex = await env.DB.prepare("SELECT v FROM meta WHERE k='itqlink'").first(); if (ex && ex.v) return json({ ok: false, err: "set" }); if (!/^[A-Za-z0-9]{32,64}$/.test(String(b.k || ""))) return json({ ok: false, err: "bad" }); await env.DB.prepare("INSERT OR IGNORE INTO meta (k,v) VALUES ('itqlink',?)").bind(String(b.k)).run(); return json({ ok: true }); }
      if (p === "/api/ext/ocout" && req.method === "POST") { const b = await req.json().catch(() => ({})), ex = await env.DB.prepare("SELECT v FROM meta WHERE k='itqlink'").first(); if (!ex || !ex.v || String(b.k || "") !== ex.v) return json({ ok: false, err: "key" }, 403); const id = "itq_" + (await sha(String(b.id || ""))).slice(0, 24);
        if (b.del) { const r0 = await env.DB.prepare("SELECT data FROM docs WHERE col='ocout' AND id=?").bind(id).first(); if (r0) { let d0 = {}; try { d0 = JSON.parse(r0.data) || {}; } catch (e) { } d0.deleted = true; d0.delAt = Date.now(); await writeDoc(env, "ocout", id, d0); } return json({ ok: true }); }
        const amt = Math.round((+b.amount || 0) * 100) / 100; if (!(amt > 0)) return json({ ok: false, err: "bad" }); await writeDoc(env, "ocout", id, { amount: amt, label: String(b.label || "").slice(0, 120), at: +b.at || Date.now(), src: "itqan", ref: String(b.id || "").slice(0, 120) }); return json({ ok: true }); }

      if (p === "/plogin" && req.method === "POST") {
        const back = e => new Response(null, { status: 303, headers: { Location: PUB + "/g.html#e=" + e, "Cache-Control": "no-store" } });
        const fd = await req.formData().catch(() => null); if (!fd) return back("x");
        const email = String(fd.get("email") || "").trim().toLowerCase().slice(0, 120), pw = String(fd.get("pw") || "").trim().slice(0, 40), now = Date.now();
        let usr = email ? await userOf(env, email.includes("@") ? email : await posUserEmail(env, email)) : null; if (usr && usr.email.endsWith("@pos.taiba")) usr = null; if (!usr) { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('plog',?)").bind(JSON.stringify({at:Date.now(),w:"nouser",em:email,pl:pw.length})).run(); return back("wrong"); }
        const cur = await pinGet(env, usr.email); if (!cur) { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('plog',?)").bind(JSON.stringify({at:Date.now(),w:"nopin",em:email,pl:pw.length})).run(); return back("nopin"); }
        /* owner 2 Jan: the owner pressed «إعادة تعيين الرقم» for the cashier ledger account — whoever signs in next (24 h) chooses the new number himself */
        if (cur.reset) {
          if (usr.email !== STAFF_EMAIL || now - cur.reset > 864e5) return back("wrong");
          const p2 = fd.get("pw2"); if (p2 == null) return back("set");
          if (!PIN_RULE.test(pw)) return back("setrule"); if (pw !== String(p2).trim()) return back("setmis");
          const salt = rnd().slice(0, 16), t = rnd();
          await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + usr.email, JSON.stringify({ salt, h: await pinHash(usr.email, pw, salt), at: now, self: 1 })), env.DB.prepare("INSERT INTO sess (hh,email,at,pin) VALUES (?,?,?,1)").bind(await sha("s|" + t), usr.email, now)]);
          return new Response(null, { status: 303, headers: { Location: "/", "Cache-Control": "no-store", "Set-Cookie": "dsid=" + t + "; Path=/; Max-Age=" + SES_DAYS * 86400 + "; HttpOnly; Secure; SameSite=Lax" } });
        }
        if (cur.lockUntil && cur.lockUntil > now) return back("locked");
        if (pw && await pinHash(usr.email, pw, cur.salt) === cur.h) {
          cur.fail = 0; delete cur.lockUntil; const t = rnd();
          await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + usr.email, JSON.stringify(cur)), env.DB.prepare("INSERT INTO sess (hh,email,at,pin) VALUES (?,?,?,1)").bind(await sha("s|" + t), usr.email, now)]);
          return new Response(null, { status: 303, headers: { Location: "/", "Cache-Control": "no-store", "Set-Cookie": "dsid=" + t + "; Path=/; Max-Age=" + SES_DAYS * 86400 + "; HttpOnly; Secure; SameSite=Lax" } });
        }
        await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('plog',?)").bind(JSON.stringify({at:Date.now(),w:"badpw",em:email,pl:pw.length})).run(); cur.fail = (cur.fail || 0) + 1; let lk = false;
        if (cur.fail >= 5) { cur.lockUntil = now + 15 * 60e3; cur.fail = 0; lk = true; }
        await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + usr.email, JSON.stringify(cur)).run();
        return back(lk ? "locked" : "wrong");
      }
      if (p === "/api/login" && req.method === "POST") {
        const o = await req.json().catch(() => ({})), pl = await gVerify(o.t, env);
        if (!pl) return json({ ok: false, err: "token" }, 401);
        const usr = await userOf(env, pl.email);
        if (!usr) return json({ ok: false, err: "not_allowed", email: String(pl.email).toLowerCase() }, 403);
        const t = rnd();
        await env.DB.prepare("INSERT INTO sess (hh,email,at) VALUES (?,?,?)").bind(await sha("s|" + t), usr.email, Date.now()).run();
        return json({ ok: true }, 200, { "Set-Cookie": "dsid=" + t + "; Path=/; Max-Age=" + SES_DAYS * 86400 + "; HttpOnly; Secure; SameSite=Lax" });
      }
      if (p === "/api/register" && req.method === "POST") {
        const o = await req.json().catch(() => ({})), pl = await gVerify(o.t, env);
        if (!pl) return json({ ok: false, err: "token" }, 401);
        const email = String(pl.email).toLowerCase();
        if (await userOf(env, email)) return json({ ok: false, err: "already" }, 400);
        const f = o.f || {}, cl = x => String(x == null ? "" : x).trim().slice(0, 120);
        const rec = { email, gname: cl(pl.name), name: cl(f.name), idno: cl(f.idno), phone: cl(f.phone), job: cl(f.job), nat: cl(f.nat), note: cl(f.note), photo: String(pl.picture || "").slice(0, 500), at: Date.now(), st: "wait" };
        if (!rec.name || !rec.idno || !rec.phone) return json({ ok: false, err: "fields" }, 400);
        await writeDoc(env, "staffreq", (await sha("r|" + email)).slice(0, 24), rec);
        return json({ ok: true });
      }
      if (p === "/logout" || p === "/out") { const t = cookie(req, "dsid"); if (t) await env.DB.prepare("DELETE FROM sess WHERE hh=?").bind(await sha("s|" + t)).run(); return new Response(null, { status: 302, headers: { Location: PUB + "/g.html", "Set-Cookie": "dsid=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax", "Cache-Control": "no-store" } }); }
      if (p === "/api/logout") { const t = cookie(req, "dsid"); if (t) await env.DB.prepare("DELETE FROM sess WHERE hh=?").bind(await sha("s|" + t)).run(); return json({ ok: true }, 200, { "Set-Cookie": "dsid=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax" }); }

      if (p === "/pk" || p === "/pk/") return new Response(PP_PICK_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } });
      if (p === "/api/pk") return await ppPickApi(env, q);
      if (p === "/p") return Response.redirect(u.origin + "/p/", 302);
      if (p === "/p/") { const pg = await ppPage(env); return pg || new Response("الصفحة قيد التجهيز", { status: 503 }); }
      if (/^\/p\/b\/[\w-]+$/.test(p)) { const r = await getAsset(env, "pp:b:" + p.slice(5)); if (!r) return new Response("not found", { status: 404 }); r.headers.set("Cache-Control", "public, max-age=31536000, immutable"); return r; }
      if (/^\/p\/[sz]\/\d+\.jpg$/.test(p)) { const r = await getAsset(env, "pp:" + p.slice(3)); if (!r) return new Response("not found", { status: 404 }); r.headers.set("Cache-Control", "public, max-age=31536000, immutable"); return r; }
      const me = await who(req, env);
      /* owner 1 Dec («ابنه»): باركود داخلي — لصنف بلا باركود أو يشاركه غيره: الدفتر يولّد رقماً فريداً (20 + تسلسل + خانة فحص EAN-13) ويسجّل الصنف في نقاط البيع، ويصل المالك عدّاد الأصناف الجديدة */
      /* owner 4 Dec: المتابعة — the owner changes the sale price of an auto-approved line; same effect as a price edit from the POS (posnm.p), no red count since he made it */
      /* owner 8 Dec: reading counters per provider (Claude Sonnet / Opus, Gemini, OpenAI) for the owner card in المتابعة */
      if (p === "/api/readstat") { if (!me || me.viewAs || !me.owner) return json({ ok: false, err: "auth" }, 403); const n = Math.max(1, Math.min(60, +q.get("days") || 7)); const rs = (await env.DB.prepare("SELECT k,v FROM meta WHERE k LIKE 'prov_stat_%' ORDER BY k DESC LIMIT ?").bind(n).all()).results || []; const days = []; for (const x of rs) { try { days.push({ d: x.k.slice(10), v: JSON.parse(x.v) }); } catch (e) { } } return json({ ok: true, today: rday(0), yday: rday(1), days }); }
      /* owner 9 Dec: the ledger reads the catalogue the POS sells from (names, prices and costs as they are now). It used to read the old Smart Life copy (slcat), so an item whose price was changed since showed its old price and profit in المتابعة and in the invoice wizard */
      if (p === "/api/cat") { if (!me) return json({ ok: false, err: "auth" }, 401); const c = await posCat(env), rows = [], nn = v => (v == null || v === "") ? null : +v; for (const w of c.by.values()) rows.push([String(w[0]), String(w[1] || ""), nn(w[2]), nn(w[3]), +w[4] || 0, +w[5] || 0, nn(w[6]), nn(w[7])]); let at = 0, act = {}; try { const m = await env.DB.prepare("SELECT id,data FROM docs WHERE col='slcat' AND id IN ('meta','act')").all(); for (const x of (m.results || [])) { const d = JSON.parse(x.data); if (x.id === "meta") at = +d.at || 0; else act = d.codes || {}; } } catch (e) { } return json({ ok: true, at, v: c.at, rows, act }); }
      if (p === "/api/cmp") { if (!me || !me.owner) return json({ ok: false, err: "auth" }, 403); const r = await env.DB.prepare("SELECT data FROM docs WHERE col='cmp' AND id='main'").first(); let d = null; try { d = r ? JSON.parse(r.data) : null; } catch (e) { } if (!d || !Array.isArray(d.I)) d = await cmpBuild(env); return json({ ok: true, at: d.at, I: d.I }); }
      if (p === "/api/prchg") { if (!me) return json({ ok: false, err: "auth" }, 401); return await prApi(env, req, me); }
      if (p === "/api/swap" || p === "/api/swap/item") { if (!me) return json({ ok: false, err: "auth" }, 401); return await swapApi(env, req, me, p, q); }
      if (p === "/api/itemprice" && req.method === "POST") {
        if (!me || me.viewAs || !me.owner) return json({ ok: false, err: "auth" }, 403);
        const o = await req.json().catch(() => ({})), code = String(o.code || "").trim(), pr = posR2(+o.price);
        if (!/^[A-Za-z0-9._-]{1,40}$/.test(code)) return json({ ok: false, err: "code" }, 400);
        if (!(pr > 0 && pr <= 5000)) return json({ ok: false, err: "price" }, 400);
        const c = await posCat(env), w = c.by.get(code); if (!w) return json({ ok: false, err: "item" }, 400);
        const nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = { m: {} }; try { if (nr) no = JSON.parse(nr.data); } catch (e) { } no.m = no.m || {}; no.p = no.p || {}; no.n = no.n || {}; no.pb = no.pb || {};
        if (pr === +w[2]) return json({ ok: true, same: true });
        if (no.p[code] === undefined || +w[2] !== +no.p[code]) { if (no.n[code]) delete no.pb[code]; else no.pb[code] = +w[2]; }
        no.p[code] = pr; if (no.n[code]) no.n[code][2] = no.n[code][6] = pr; no.at = Date.now(); await writeDoc(env, "posnm", "main", no); POSCAT = null;
        return json({ ok: true });
      }
      if (p === "/api/ibnew" && req.method === "POST") {
        if (!me || me.viewAs) return json({ ok: false, err: "auth" }, 403);
        const o = await req.json().catch(() => ({})), nm = String(o.name || "").replace(/\s+/g, " ").trim().slice(0, 80), pr = posR2(+o.price);
        if (nm.length < 2) return json({ ok: false, err: "name" }, 400);
        if (!(pr > 0 && pr <= 5000)) return json({ ok: false, err: "price" }, 400);
        const c = await posCat(env), key = posUnNorm(nm);
        for (const w of c.by.values()) if (posUnNorm(w[1]) === key) return json({ ok: false, err: "dup", code: String(w[0]), name: String(w[1]) });
        let code = "";
        for (let i = 0; i < 6 && !code; i++) {
          const r = await env.DB.prepare("INSERT INTO meta(k,v) VALUES('ibseq','1') ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+1 RETURNING v").first(), b = "20" + String(+r.v).padStart(10, "0");
          let sm = 0; for (let j = 0; j < 12; j++) sm += (+b[j]) * (j % 2 ? 3 : 1);
          const cd = b + ((10 - sm % 10) % 10); if (!c.by.has(cd)) code = cd;
        }
        if (!code) return json({ ok: false, err: "seq" }, 500);
        const now = Date.now(), nr = await env.DB.prepare("SELECT data FROM docs WHERE col='posnm' AND id='main'").first(); let no = { m: {} }; try { if (nr) no = JSON.parse(nr.data); } catch (e) { } no.m = no.m || {}; no.p = no.p || {}; no.n = no.n || {}; no.pb = no.pb || {};
        no.n[code] = [code, nm, pr, 0, 0, 0, pr]; no.at = now; await writeDoc(env, "posnm", "main", no); POSCAT = null;
        await writeDoc(env, "positem", "e" + now.toString(36) + "ib" + Math.random().toString(36).slice(2, 5), { code, u: String(o.who || me.name || me.email || "").slice(0, 40), by: me.email, br: "shop", day: posDay(now), t: posTime(now), at: now, seen: false, k: "new", n1: nm, p1: pr, ib: 1 });
        return json({ ok: true, code, name: nm, price: pr });
      }
      if (p === "/api/viewas" && req.method === "POST") {
        if (!me || !(me.owner || me.realOwner)) return json({ ok: false }, 403);
        const o = await req.json().catch(() => ({})), tk = cookie(req, "dsid");
        return json({ ok: true }, 200, { "Set-Cookie": o.on ? "dva=" + await sha("va|" + tk) + "; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Lax" : "dva=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax" });
      }
      if (me && me.viewAs && req.method !== "GET" && req.method !== "OPTIONS" && p !== "/api/rewcheck" && p !== "/api/rewold") { let ro = false; if (p === "/api/db") { const o = await req.clone().json().catch(() => ({})); ro = o.op === "get" || o.op === "query"; } if (!ro) return json({ ok: false, err: "viewonly" }, 403); }
      if (p === "/app") return new Response(null, { status: 302, headers: { Location: "/app/", "Cache-Control": "no-store" } });
      if (p === "/pos") return new Response(null, { status: 302, headers: { Location: "/pos/", "Cache-Control": "no-store" } });
      if (p === "/poslogin" && req.method === "POST") return await posLogin(env, req);
      if (p === "/poslogout") { const t = cookie(req, "psid"); if (t) await env.DB.prepare("DELETE FROM sess WHERE hh=?").bind(await sha("p|" + t)).run(); return new Response(null, { status: 302, headers: { Location: "/pos/", "Set-Cookie": "psid=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax", "Cache-Control": "no-store" } }); }
      if (p === "/pos/") {
        const pm = (me && me.owner && me.pinOk) ? me : await posWho(req, env);
        if (!pm) return new Response(POS_LOGIN_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
        const pr = await pub("/pos.html"); if (!pr) return new Response("not found", { status: 404 });
        /* owner 16 Dec («خلها يتحمل تلقائيا»): the page carries its own version so it can reload itself when a newer one is published */
        const pt = await pr.text(), pv = (await sha(pt)).slice(0, 16);
        return new Response(pt.replace("</head>", "<script>window.POSV='" + pv + "'</script></head>"), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
      }
      if (p === "/" || p === "/app/") {
        if (!me) return Response.redirect(PUB + "/g.html", 302);
        if (p === "/" && cookie(req, "dto") === "pos") return new Response(null, { status: 302, headers: { Location: "/pos/", "Set-Cookie": "dto=; Path=/; Max-Age=0; Secure; SameSite=Lax", "Cache-Control": "no-store" } });
        if (p === "/") return new Response(null, { status: 302, headers: { Location: "/app/", "Cache-Control": "no-store" } });
        if (!me.pinOk) return pinPage(me, !(await pinGet(env, me.email)));
        const pg = await appPage(env); if (pg) return pg;
        return pub("/wait.html");
      }
      if ((p === "/app/share" || p === "/r/share") && req.method === "POST") {
        const pg = (ok, big, sm) => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui,Tahoma;background:#f4f6f5;margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;direction:rtl"><div style="background:#fff;border-radius:16px;padding:28px 22px;text-align:center;max-width:340px;box-shadow:0 2px 14px #0002"><div style="font-size:54px;color:' + (ok ? "#0e5a3c" : "#b3261e") + '">' + (ok ? "&#10003;" : "&#10007;") + '</div><div style="font-size:22px;font-weight:700;margin:8px 0">' + big + '</div><div style="color:#555;font-size:16px;line-height:1.7">' + sm + '</div><button onclick="history.length>1?history.back():window.close()" style="margin-top:18px;padding:12px 26px;border:0;border-radius:12px;background:#0e5a3c;color:#fff;font-size:17px">رجوع</button></div>', { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
        if (!(me || await posWho(req, env))) return pg(false, "سجّل الدخول أولاً", "افتح دفتر طيبة وسجّل دخولك، ثم شارك من جديد.");
        return shareSpin(async () => { try {
          const rq2 = req.clone(); const fd = await req.formData(); let f = fd.get("img"); let rawN = -1;
          /* owner 5 Dec: the shared photo sometimes comes with an empty file name, so the form reader hands it over as text — read the raw body and take the img part ourselves */
          if ((!f || typeof f === "string") && /multipart/i.test(req.headers.get("content-type") || "")) { try { const bd = /boundary=([^;]+)/i.exec(req.headers.get("content-type") || ""); if (bd) { const te = new TextEncoder(), b0 = new Uint8Array(await rq2.arrayBuffer()), buf = new Uint8Array(b0.length + 2); buf[0] = 13; buf[1] = 10; buf.set(b0, 2); const dl = te.encode("\r\n--" + bd[1].trim().replace(/^"|"$/g, "")), hd = te.encode("\r\n\r\n"); const idx = (a, b, s) => { outer: for (let i = s; i <= a.length - b.length; i++) { for (let j = 0; j < b.length; j++) if (a[i + j] !== b[j]) continue outer; return i; } return -1; }; let p = idx(buf, dl, 0); while (p >= 0) { const st = p + dl.length; if (buf[st] === 45 && buf[st + 1] === 45) break; const hs = st + 2, he = idx(buf, hd, hs); if (he < 0) break; const hdr = new TextDecoder("latin1").decode(buf.subarray(hs, he)), bs = he + 4, nx = idx(buf, dl, bs); if (nx < 0) break; if (/name="img"/i.test(hdr) && nx - bs >= 300) { const ct = /content-type:\s*([^\r\n]+)/i.exec(hdr); f = new File([buf.slice(bs, nx)], "img", { type: ct ? ct[1].trim() : "image/jpeg" }); rawN = nx - bs; break; } p = nx; } } } catch (e) { } }
          { const lidP = String(fd.get("lid") || ""), xidP = String(fd.get("xid") || ""), pk = String(fd.get("pick") || "");
            const enP = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            if (/^x[a-f0-9]{20}$/.test(xidP) && fd.get("toshop")) { const xw = await env.DB.prepare("SELECT data FROM docs WHERE col='postr' AND id=?").bind(xidP).first(); if (!xw) return pg(false, "التحويل غير موجود", "شارك الإيصال من جديد."); const d = JSON.parse(xw.data); if (d.inv) return pg(false, "التحويل مستخدم", "هذا التحويل استُخدم في فاتورة."); d.br = "shop"; await writeDoc(env, "postr", xidP, d); return pg(true, "أُرسل للمبيعات", "مبلغ " + d.amt + " ر.س<br>يظهر الآن في نقاط البيع عند المبيعات والتوصيل معاً."); }
            if (/^x[a-f0-9]{20}$/.test(xidP) && (pk || fd.get("cphone") != null)) {
              const xw = await env.DB.prepare("SELECT data FROM docs WHERE col='postr' AND id=?").bind(xidP).first(); if (!xw) return pg(false, "التحويل غير موجود", "شارك الإيصال من جديد.");
              let cid = "", cn = "";
              if (pk) { if (!/^c\d{6,12}$/.test(pk)) return pg(false, "اختيار غير صحيح", ""); const cw = await env.DB.prepare("SELECT data FROM docs WHERE col='pocust' AND id=?").bind(pk).first(); if (!cw) return pg(false, "العميل غير موجود", ""); cid = pk; cn = JSON.parse(cw.data).name; }
              else { const nm = String(fd.get("cname") || "").trim(); if (nm.length < 2) return pg(false, "اكتب اسم العميل", "ارجع واكتب الاسم ثم احفظ."); const sv = await posDcSave(env, nm, String(fd.get("cphone")), null, "", "share"); if (!sv) return pg(false, "الرقم غير صحيح", "اكتب رقم الجوال كاملاً."); cid = sv.id; cn = sv.name; }
              const xd = JSON.parse(xw.data); xd.cust = cid; xd.cn = cn; await writeDoc(env, "postr", xidP, xd);
              return pg(true, "تم ربط التحويل بالعميل", enP(cn) + "<br>مبلغ " + xd.amt + " ر.س<br>افتح شاشة نقاط البيع واختر «تحويل»." + xfShopBtn(xidP, p, xd));
            }
            if (pk && /^l[a-f0-9]{20}$/.test(lidP)) {
              if (!/^c\d{6,12}$/.test(pk)) return pg(false, "اختيار غير صحيح", "");
              const cw = await env.DB.prepare("SELECT data FROM docs WHERE col='pocust' AND id=?").bind(pk).first(); if (!cw) return pg(false, "العميل غير موجود", "");
              const lw = await env.DB.prepare("SELECT data FROM docs WHERE col='poloc' AND id=?").bind(lidP).first(); if (!lw) return pg(false, "الموقع غير موجود", "شارك الموقع من جديد.");
              const cd = JSON.parse(cw.data); const sv = await posDcSave(env, cd.name, cd.phone, JSON.parse(lw.data), lidP, "share"); if (!sv) return pg(false, "تعذّر الربط", "جرّب مرة ثانية.");
              return pg(true, "تم ربط الموقع بالعميل", enP(sv.name) + " · 0" + enP(sv.phone) + "<br>اختره من نقاط البيع بالاسم أو الرقم.");
            }
          }
          if (fd.get("cphone") && /^l[a-f0-9]{20}$/.test(String(fd.get("lid") || ""))) {
            const en = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"), lid0 = String(fd.get("lid")), nm0 = String(fd.get("cname") || "").trim();
            if (nm0.length < 2) return pg(false, "اكتب اسم العميل", "ارجع واكتب الاسم ثم احفظ.");
            const lw = await env.DB.prepare("SELECT data FROM docs WHERE col='poloc' AND id=?").bind(lid0).first(); if (!lw) return pg(false, "الموقع غير موجود", "شارك الموقع من جديد.");
            const sv0 = await posDcSave(env, nm0, String(fd.get("cphone")), JSON.parse(lw.data), lid0, "share"); if (!sv0) return pg(false, "الرقم غير صحيح", "اكتب رقم الجوال كاملاً.");
            return pg(true, "تم حفظ العميل", en(sv0.name) + " · " + en(sv0.phone) + "<br>اختره من نقاط البيع بالاسم أو الرقم.");
          }
          if (!f || typeof f === "string" || f.size < 300) {
            const tx = String(fd.get("text") || "") + " " + String(fd.get("title") || "");
            let vtxt = ""; const cf = fd.get("card"); if (cf && typeof cf !== "string") { try { vtxt = await cf.text(); } catch (e) { } } if (!vtxt && /BEGIN:VCARD/i.test(tx)) vtxt = tx;
            if (vtxt) {
              const fnm = /^FN[^:\r\n]*:(.+)$/mi.exec(vtxt), tel = /^TEL[^:\r\n]*:(.+)$/mi.exec(vtxt), vnm = (fnm ? fnm[1] : "").trim(), vph = posPhone(tel ? tel[1] : "");
              if (!vph) return pg(false, "ما لقيت رقم في البطاقة", "شارك بطاقة جهة اتصال فيها رقم.");
              const vl = null, vlid = "";
              const sv = await posDcSave(env, vnm, vph, vl, vlid, "share"); if (!sv) return pg(false, "تعذّر حفظ العميل", "جرّب مرة ثانية.");
              const en = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
              return pg(true, "تم حفظ العميل", en(sv.name) + " · " + en(sv.phone) + (vl ? "<br>مع موقعه (" + ["", "قريب", "متوسط", "بعيد"][vl.lv] + " · " + vl.d + " كم)" : "<br>ينتظر موقعه: شارك موقعه خلال 30 دقيقة"));
            }
            let lr; try { lr = await posLocResolve(env, tx); } catch (e) { lr = { ll: posLocParse(tx), how: "", hop: "", plus: "", sa: "", na: "err" }; } let ll = lr.ll;
            if (!ll) { try { const fx = (f && typeof f !== "string") ? f : null; await writeDoc(env, "diag", "sh" + Date.now().toString(36), { at: Date.now(), stage: "shareNoMatch", path: p, who: (me && me.email) || "", keys: [...fd.keys()].join(","), title: String(fd.get("title") || "").slice(0, 150), text: String(fd.get("text") || "").slice(0, 400), fname: fx ? fx.name : "", ftype: fx ? fx.type : "", fsize: fx ? fx.size : -1, imgLen: typeof f === "string" ? f.length : -1, rawN, hop: String(lr.hop || "").slice(0, 900), sa: lr.sa || "", na: lr.na || "", cl: String(req.headers.get("content-length") || ""), ua: String(req.headers.get("user-agent") || "").slice(0, 120) }); } catch (e) { } } /* owner 14 Dec («نعم»): a shared link with no coordinates (a Google Maps «place») — one button that opens WhatsApp with a ready message asking the customer to set his location */
            if (!ll && /https?:\/\//.test(tx)) { const wm = "https://wa.me/?text=" + encodeURIComponent("حياك الله 🌷\nالرابط اللي أرسلته ما فيه موقعك. فضلاً اضغط هذا الرابط وحدد موقعك للتوصيل:\nhttps://tibhesm-hue.github.io/taibastore/loc.html"); return pg(false, "الرابط ما فيه موقع العميل", 'هذا رابط مكان بدون إحداثيات.<br><a href="' + wm + '" style="display:block;margin:14px 0 4px;background:#0e5a3c;color:#fff;border-radius:12px;padding:13px 8px;font-size:18px;font-weight:700;text-decoration:none">اطلب الموقع من العميل</a>يفتح الواتساب برسالة جاهزة: اختر محادثة العميل وأرسلها.'); }
            if (!ll) return pg(false, "ما وصلني شيء مفهوم", "شارك موقع العميل من الواتساب، أو صورة إيصال التحويل.");
            const lc = posLocCalc(ll[0], ll[1]); if (lc.d > 40) return pg(false, "الموقع بعيد جداً", "المسافة " + lc.d + " كم عن المحل — تأكد من الموقع.");
            const now = Date.now(); let lid = "l" + hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ll[0].toFixed(5) + "," + ll[1].toFixed(5)))).slice(0, 20);
            const ex = await env.DB.prepare("SELECT data FROM docs WHERE col='poloc' AND id=?").bind(lid).first();
            if (ex) { const d0 = JSON.parse(ex.data); if (!d0.inv && now - d0.at < 36e5 * 12) return pg(true, "سبق تسجيل هذا الموقع", "ينتظر في شاشة التوصيل."); lid = "l" + hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(lid + now))).slice(0, 20); }
            const ldoc = { at: now, day: posDay(now), t: posTime(now), lat: ll[0], lng: ll[1], d: lc.d, lv: lc.lv, fee0: lc.fee0, fee1: lc.fee1, inv: null }; if (lr.how && lr.how !== "txt") { ldoc.src = lr.how; if (lr.sa) ldoc.sa = lr.sa; if (lr.plus) ldoc.pc = lr.plus; } await writeDoc(env, "poloc", lid, ldoc);
            /* owner 27 Nov: a shared location is never tied to a customer by guess */ let attN = "";
            if (attN) return pg(true, "تم تسجيل الموقع وربطه بالعميل", String(attN).replace(/&/g, "&amp;").replace(/</g, "&lt;") + "<br>" + ["", "قريب", "متوسط", "بعيد"][lc.lv] + " · " + lc.d + " كم");
            return pg(true, "تم تسجيل الموقع", ["", "قريب", "متوسط", "بعيد"][lc.lv] + " · " + lc.d + " كم<br>الرسوم " + lc.fee0 + " ر.س (أو " + lc.fee1 + " إذا الطلب 20 فأكثر)" + await posPickHtml(env, "lid", lid, "حفظ عميل جديد بهذا الموقع"));
          }
          if (f.size > 8e6) return pg(false, "الصورة كبيرة", "صوّرها بحجم أصغر.");
          const buf = await f.arrayBuffer(), id = "x" + hex(await crypto.subtle.digest("SHA-256", buf)).slice(0, 20), mime = /^image\//.test(f.type) ? f.type : "image/jpeg";
          const ex = await env.DB.prepare("SELECT data FROM docs WHERE col='postr' AND id=?").bind(id).first();
          if (ex) { const d0 = JSON.parse(ex.data); if (!d0.inv && !d0.cust) return pg(false, "إيصال مكرر — لا تضيفه مرة ثانية", "انتبه: هذا الإيصال مسجّل من قبل، لا تحسبه لفاتورة ثانية.<br>" + "مبلغ " + d0.amt + " ر.س" + xfShopBtn(id, p, d0) + await posPickHtml(env, "xid", id, "حفظ عميل جديد لهذا التحويل")); return pg(false, "إيصال مكرر — لا تضيفه مرة ثانية", "انتبه: هذا الإيصال مسجّل من قبل، لا تحسبه لفاتورة ثانية.<br>" + "مبلغ " + d0.amt + " ر.س" + (d0.inv ? " — واستُخدم في فاتورة" : " — ينتظر في شاشة نقاط البيع") + xfShopBtn(id, p, d0)); }
          const u8 = new Uint8Array(buf); let bin = ""; for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
          const PR = 'هذه صورة إيصال/إشعار تحويل بنكي مرسلة من عميل لمحل «أسواق طيبة». اقرأ الأرقام والتواريخ حرفياً كما هي مكتوبة في الصورة، ولا تخمّن ولا تصحّح ولا تكمل ما لا يظهر.\nتعرّف على البنك من شكل الإيصال وشعاره (الراجحي، البلاد، الإنماء، STC Pay، الأهلي، الرياض، ساب، أو غيره)؛ لكل بنك قالب إيصال معروف.\nأعد JSON فقط: {"isTransfer":true|false,"amount":0.00,"dateISO":"YYYY-MM-DD","time":"HH:MM","sender":"اسم المحوّل إن ظهر","receiver":"اسم المستفيد إن ظهر","bank":"اسم البنك إن ظهر","ref":"رقم المرجع/العملية إن ظهر","orderNo":"رقم الطلب إن ظهر","knownTemplate":true|false,"tamper":["كل علامة تعديل ظاهرة فقط: خط أو حجم أو محاذاة غير متناسقة في رقم أو تاريخ، لون خلفية مختلف حول رقم، حواف مقصوصة أو عناصر ناقصة من القالب، أرقام متناقضة (المبلغ بالأرقام يخالف بالحروف)، لقطة شاشة لصفحة معدّلة"],"unclear":["الحقول التي لم تقرأها بوضوح"]}\nknownTemplate=true فقط إذا طابق الإيصال قالب بنكه المعروف. اترك tamper و unclear فارغتين إذا لم تلاحظ شيئاً. إذا لم تكن الصورة إيصال تحويل فاجعل isTransfer=false.';
          let r = null, err = "";
          for (let i = 0; i < (err ? 4 : 2) && !(r && +r.amount > 0); i++) { if (i > 0 && err) await new Promise(z => setTimeout(z, i * 2500)); try { const g = await gemRead(env, PR + "\nتاريخ اليوم هو " + posDay() + " (هذه هي السنة الحالية وليست تاريخاً مستقبلياً). لا تذكر التاريخ ولا الوقت ولا السنة ضمن tamper أبداً: فحص التاريخ والوقت ليس من مهمتك.", [{ b64: btoa(bin), mime }], true); r = g && (g.json || g.data || g); err = ""; await gemStat(env, true); } catch (e) { err = String(e && e.message || e) || "gem"; try { await gemStat(env, false, err); } catch (e2) { } } }
          /* 3 Dec: the reading service was overloaded (503) for a third of today's receipts — a backup reader on Cloudflare itself (no key) reads the slip; its result is always registered with a warning so the cashier checks the amount */
          if (!(r && +r.amount > 0) && err && env.AI) { try { const ar = await env.AI.run("@cf/meta/llama-4-scout-17b-16e-instruct", { messages: [{ role: "user", content: [{ type: "text", text: PR + "\nأجب بـ JSON فقط." }, { type: "image_url", image_url: { url: "data:" + mime + ";base64," + btoa(bin) } }] }], max_tokens: 700 }); const at = String((ar && (ar.response || (ar.choices && ar.choices[0] && ar.choices[0].message && ar.choices[0].message.content))) || ""), a1 = at.indexOf("{"), a2 = at.lastIndexOf("}"); if (a1 >= 0 && a2 > a1) { const rr = JSON.parse(at.slice(a1, a2 + 1)); if (+rr.amount > 0 && rr.isTransfer !== false) { rr.__bk = 1; r = rr; err = ""; } } } catch (e) { err += " | ai " + String(e && e.message || e).slice(0, 80); } }
          if (!(r && +r.amount > 0) && err) { try { await writeDoc(env, "diag", "xr" + Date.now().toString(36), { at: Date.now(), stage: "xfReadFail", err: err.slice(0, 160) }); } catch (e) { } return pg(false, "قراءة الإيصالات مشغولة الحين", "الصورة سليمة — الخدمة عليها ضغط. انتظر دقيقة وشاركها مرة ثانية."); }
          if (!r || r.isTransfer === false || !(+r.amount > 0)) return pg(false, "ما قدرت أقرأ الإيصال", "تأكد أنها صورة إيصال تحويل واضحة وشاركها مرة ثانية.");
          const amt = Math.round(+r.amount * 100) / 100, now = Date.now();
          /* 2 Dec: a receipt is never refused for these — it is registered and the cashier/owner see the notes (the reading may be wrong, the cashier decides) */
          const W = [], rf = String(r.ref || "").trim().slice(0, 40), rd = /^\d{4}-\d{2}-\d{2}$/.test(String(r.dateISO || "")) ? r.dateISO : "", rt = /^\d{1,2}:\d{2}/.test(String(r.time || "")) ? String(r.time).slice(0, 5) : "", sn = String(r.sender || "").slice(0, 60), on = String(r.orderNo || "").trim().slice(0, 40), bk = String(r.bank || "").trim().slice(0, 40);
          if (r.__bk) W.push("قرأه القارئ الاحتياطي لأن الخدمة مشغولة — راجع المبلغ ورقم المرجع قبل الاعتماد"); if (!bk) W.push("ما انعرف البنك من الإيصال");
          else if (r.knownTemplate === false) W.push("شكل الإيصال ما يطابق قالب " + bk + " المعروف");
          if (Array.isArray(r.tamper) && r.tamper.length) W.push("يحتمل علامات تعديل: " + r.tamper.slice(0, 3).map(x => String(x).slice(0, 70)).join("، "));
          if (Array.isArray(r.unclear) && r.unclear.length) W.push("حقول ما انقرأت بوضوح: " + r.unclear.slice(0, 4).map(x => String(x).slice(0, 30)).join("، "));
          const tdy = posDay(now), nmin = new Date(now + 3 * 3600e3).toISOString().slice(11, 16);
          if (!rd) W.push("التاريخ ما ظهر في الإيصال"); else if (rd !== tdy) W.push("تاريخ الإيصال " + (+rd.slice(8)) + "/" + (+rd.slice(5, 7)) + " مو اليوم");
          if (rd === tdy && rt) { const dm = (+nmin.slice(0, 2) * 60 + +nmin.slice(3)) - (+rt.split(":")[0] * 60 + +rt.split(":")[1]); if (dm > 180) W.push("وقت الإيصال " + rt + " قبل " + Math.floor(dm / 60) + " ساعة"); else if (dm < -10) W.push("وقت الإيصال " + rt + " بعد الوقت الحالي"); }
          if (rf.replace(/\D/g, "").length < 6) W.push("رقم المرجع ما انقرأ"); else {
            const dp = await env.DB.prepare("SELECT data FROM docs WHERE col='postr' AND json_extract(data,'$.ref')=? AND at>? ORDER BY at DESC LIMIT 1").bind(rf, now - 60 * 864e5).first();
            if (dp) { const d0 = JSON.parse(dp.data); W.push(Math.abs((+d0.amt || 0) - amt) < 0.01 ? "رقم المرجع مسجّل من قبل بنفس المبلغ (" + d0.amt + " ر.س) — " + (d0.inv ? "واستُخدم في فاتورة" : "ينتظر في الشاشة") : "رقم المرجع مسجّل من قبل بمبلغ مختلف (" + d0.amt + " ر.س)"); } }
          if (on) { const dp = await env.DB.prepare("SELECT 1 FROM docs WHERE col='postr' AND json_extract(data,'$.orderNo')=? AND at>? LIMIT 1").bind(on, now - 60 * 864e5).first(); if (dp) W.push("رقم الطلب " + on + " موجود في إيصال سابق"); }
          if (rd && rt && sn) { const dq = await env.DB.prepare("SELECT data FROM docs WHERE col='postr' AND json_extract(data,'$.amt')=? AND json_extract(data,'$.dateISO')=? AND json_extract(data,'$.rt')=? AND json_extract(data,'$.sender')=? AND at>? LIMIT 1").bind(amt, rd, rt, sn, now - 30 * 864e5).first(); if (dq) W.push("نفس المبلغ والتاريخ والوقت والمحوّل مسجّل من قبل" + (JSON.parse(dq.data).inv ? " (واستُخدم في فاتورة)" : "")); }
          { const rc = String(r.receiver || "").replace(/\s+/g, " ").trim().slice(0, 60); /* the shop's account name is learned from the receipts themselves: the most common receiver of the last 60 days (at least 3 receipts) is the usual one */
            const tp = await env.DB.prepare("SELECT json_extract(data,'$.receiver') rc, count(*) n FROM docs WHERE col='postr' AND at>? AND json_extract(data,'$.receiver') IS NOT NULL AND json_extract(data,'$.receiver')<>'' GROUP BY rc ORDER BY n DESC LIMIT 1").bind(now - 60 * 864e5).first();
            if (!rc) W.push("اسم المستفيد ما ظهر في الإيصال"); else if (tp && tp.n >= 3) { const tk = t => String(t).split(" ").filter(w => w.length > 2); const A = tk(rc), B = tk(tp.rc); if (A.length && B.length && !A.some(w => B.includes(w))) W.push("المستفيد «" + rc + "» غير المعتاد (المعتاد «" + tp.rc + "»)"); } }
          await putAsset(env, "xf:" + id, buf, mime);
          await writeDoc(env, "postr", id, { at: now, day: posDay(now), t: posTime(now), amt, sender: String(r.sender || "").slice(0, 60), receiver: String(r.receiver || "").slice(0, 60), bank: bk, ref: rf, orderNo: on, rt, dateISO: rd || null, warn: W, inv: null });
          if (W.length) { try { await writeDoc(env, "posvoid", ("xw" + id.slice(1, 15) + now.toString(36)).slice(0, 40), { kind: "xw", lines: [["", "إيصال تحويل " + amt.toFixed(2) + (sn ? " · " + sn : "") + " — " + W.join(" · "), amt, 1]], amt, n: 1, u: "إيصال تحويل", by: "", br: "shop", day: posDay(now), t: posTime(now), at: now, seen: false }); } catch (e) { } }
          return pg(true, W.length ? "تم تسجيل التحويل — مع ملاحظات" : "تم تسجيل التحويل", "مبلغ " + amt + " ر.س" + (W.length ? '<div style="text-align:right;margin:10px 0;padding:10px 12px;background:#fff4e5;border-radius:10px;color:#92400e;font-size:15px"><b>⚠️ ملاحظات على الإيصال:</b><br>' + W.map(x => "• " + String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;")).join("<br>") + "</div>" : "") + xfShopBtn(id, p, null) + await posPickHtml(env, "xid", id, "حفظ عميل جديد لهذا التحويل"));
        } catch (e) { return pg(false, "تعذّر التسجيل", String(e && e.message || e).slice(0, 120)); } });
      }
      if (!p.startsWith("/api/") && !p.startsWith("/_blob/")) { const r = await pub(p); return r || json({ ok: false }, 404); }
      if (p === "/api/order" && req.method === "POST") return await posOrderIn(env, req);
      if (p === "/api/pv" && req.method === "POST") return await ppVisit(env, req, me);
      if (p.startsWith("/api/zrelay/")) { const zm = me || await posWho(req, env) || await ZATCA.relayAuth(env, req); if (!zm) { await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("zt_relay_fail", JSON.stringify({ at: Date.now(), ck: (req.headers.get("Cookie") || "").split(";").map(x => x.split("=")[0].trim()).join(","), ua: (req.headers.get("User-Agent") || "").slice(0, 120), org: req.headers.get("Origin") || "" })).run(); return json({ ok: false, err: "login" }, 401); } return await ZATCA.relayApi(env, req, zm, p); }
      if (p.startsWith("/api/pos/")) { let pm = (me && me.owner && me.pinOk) ? me : await posWho(req, env);
        /* owner 28 Nov: «استقبال طيبة» on a phone signed in to the ledger (not to the POS) still reads and saves delivery customers */
        if (!pm && me && me.pinOk && (p === "/api/pos/dcust" || (p === "/api/pos/xfer" && req.method === "GET"))) pm = Object.assign({}, me, { br: "del" });
        if (!pm) return json({ ok: false, err: "login" }, 401); return await posApi(env, req, pm, p, q); }
      if (!me) return json({ ok: false, err: "login" }, 401);
      if (p === "/api/pin" && req.method === "POST") return await pinApi(env, req, me);
      if (!me.pinOk) return json({ ok: false, err: "pin" }, 401);
      if (p === "/api/bcl" || p.startsWith("/api/bcl/")) return me ? await bcApi(env, req, me, p) : json({ ok: false }, 401);
      if (p.startsWith("/api/jard")) return await jardLedger(env, req, me, p, q);
      if (p === "/api/zatca/list") {
        if (!me.owner) return json({ ok: false }, 403);
        const rs = await env.DB.prepare("SELECT col,id,data FROM docs WHERE col >= 'posinv/' AND col < 'posinv0' AND data LIKE '%\"z\":{%' ORDER BY at DESC LIMIT 300").all();
        const items = [];
        for (const row of (rs.results || [])) { let d; try { d = JSON.parse(row.data); } catch (e) { continue; } if (!d || !d.z) continue; const tot = Math.abs(+d.total || 0); items.push({ no: d.no, ret: d.kind === "ret" ? 1 : 0, ref: d.refNo || "", day: d.day, t: String(d.t || "").slice(0, 5), st: d.z.st, icv: d.z.icv, at: d.z.at, rt: d.z.rt || 0, m: d.z.m || [], tot: Math.round(tot * 100) / 100 }); }
        items.sort((x, y) => y.at - x.at);
        const zq = await env.DB.prepare("SELECT v FROM meta WHERE k='zrq'").first();
        /* owner 1 Dec: counters over ALL invoices (the list itself shows only the latest 200) */
        const cnt = { o: 0, p: 0, e: 0 };
        for (const r of ((await env.DB.prepare("SELECT json_extract(data,'$.z.st') st, COUNT(*) n FROM docs WHERE col >= 'posinv/' AND col < 'posinv0' AND json_extract(data,'$.z') IS NOT NULL GROUP BY 1").all()).results || [])) { cnt[r.st === "err" ? "e" : (r.st === "ok" || r.st === "warn") ? "o" : "p"] += +r.n || 0; }
        const rest = items.slice(0, 200); for (const row of ((await env.DB.prepare("SELECT col,id,data FROM docs WHERE col >= 'posinv/' AND col < 'posinv0' AND json_extract(data,'$.z.st')='err' ORDER BY at DESC LIMIT 20").all()).results || [])) { let d; try { d = JSON.parse(row.data); } catch (e) { continue; } if (!d || !d.z || rest.some(x => x.no === d.no && x.day === d.day && x.ret === (d.kind === "ret" ? 1 : 0))) continue; rest.push({ no: d.no, ret: d.kind === "ret" ? 1 : 0, ref: d.refNo || "", day: d.day, t: String(d.t || "").slice(0, 5), st: d.z.st, icv: d.z.icv, at: d.z.at, rt: d.z.rt || 0, m: d.z.m || [], tot: Math.round(Math.abs(+d.total || 0) * 100) / 100 }); }
        return json({ ok: true, items: rest, cnt, pend: zq ? JSON.parse(zq.v).length : 0, now: Date.now() });
      }
      if (p.startsWith("/api/zatca/")) return await ZATCA.zatcaApi(env, req, me, p);
      /* owner 26 Nov: the cashier balances his handed-over POS shift from the ledger on his phone — he sees the shifts waiting, and saves his drawer count */
      /* owner 29 Nov: drawer invoices and added cash are entered only by a cashier whose POS register is open (sales: «<name> مبيعات» on shop, delivery: «<name>» on del) */
      if (p === "/api/shift/open") {
        const who = String(q.get("who") || "").trim(), sh = String(q.get("sh") || "").trim(), br = sh === "توصيل" ? "del" : "shop";
        if (!who) return json({ ok: true, open: false });
        const r = (await env.DB.prepare("SELECT data FROM docs WHERE col='posshift' AND json_extract(data,'$.st')='open' AND json_extract(data,'$.br')=? AND json_extract(data,'$.openAt')>? ORDER BY at DESC LIMIT 20").bind(br, Date.now() - 3 * 864e5).all()).results || [];
        const base = s => String(s || "").replace(/\s+(مبيعات|توصيل)$/, "").trim();
        const open = r.some(x => { try { return base(JSON.parse(x.data).u) === who; } catch (e) { return false; } });
        return json({ ok: true, open });
      }
      if (p === "/api/shift/pending") {
        const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.st')='closed' AND json_extract(data,'$.rec') IS NULL AND json_extract(data,'$.closeAt')>? ORDER BY at DESC LIMIT 40").bind(Date.now() - 14 * 864e5).all()).results || [];
        const out = [];
        for (const x of r) { const d = JSON.parse(x.data); d.id = x.id; const pr = await shPred(env, d); out.push({ id: d.id, u: d.u, br: d.br, dev: d.dev || null, openAt: d.openAt, closeAt: d.closeAt, day: d.day, exp: d.exp || null, fShort: d.fShort || null, left: d.left != null ? d.left : null, leftAll: !!d.leftAll, hv: d.hv ? 1 : 0, pred: pr ? { id: pr.id, u: pr.u, closeAt: pr.closeAt, cash: await shRecOf(env, pr) } : null }); }
        return json({ ok: true, list: out });
      }
      /* owner 29 Nov: the sender's phone waits for the recipient (accept / reject / 5 minutes) */
      if (p === "/api/shift/hstate") {
        const id = String(q.get("id") || ""), row = await env.DB.prepare("SELECT data FROM docs WHERE col='posshift' AND id=?").bind(id).first(); if (!row) return json({ ok: false });
        const d = JSON.parse(row.data); d.id = id; const k = shKey(d), r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.br')=? AND id<>? ORDER BY at DESC LIMIT 8").bind(d.br, id).all()).results || [];
        let st = "wait", who = null;
        for (const x of r) { const n = JSON.parse(x.data); n.id = x.id; const p0 = await shPred(env, n); if (!p0 || p0.id !== id) continue; who = String(n.u || "").replace(/\s+(مبيعات|توصيل)$/, ""); if (n.fAck && n.fAck.recAt === k) st = "ok"; else if (n.fRej && n.fRej.recAt === k) st = "rej"; break; }
        return json({ ok: true, st, who, to: d.to || null, at: k });
      }
      if (p === "/api/shift/rejects") {
        const r = (await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.fRej.at')>?").bind(Date.now() - 3 * 864e5).all()).results || [];
        const out = [];
        for (const x of r) { const d = JSON.parse(x.data); d.id = x.id; const pr = await shPred(env, d); if (!pr || !shKey(pr) || shKey(pr) !== d.fRej.recAt) continue; out.push({ shift: d.id, u: d.u, why: d.fRej.why, n: d.fRej.n, at: d.fRej.at, pred: { id: pr.id, u: pr.u, br: pr.br, cash: await shRecOf(env, pr), left: pr.left != null, closingId: (pr.rec && pr.rec.closingId) || null } }); }
        return json({ ok: true, list: out });
      }
      if (p === "/api/shift/recfix" && req.method === "POST") {
        const o = await req.json().catch(() => ({})), id = String(o.id || ""), cash = Math.round((+o.cash) * 100) / 100;
        if (!id || !(cash >= 0 && cash < 1e7)) return json({ ok: false, err: "num" });
        const row = await env.DB.prepare("SELECT data FROM docs WHERE col='posshift' AND id=?").bind(id).first(); if (!row) return json({ ok: false, err: "noshift" });
        const d = JSON.parse(row.data);
        if (!me.owner) { const rj = await env.DB.prepare("SELECT id FROM docs WHERE col='posshift' AND json_extract(data,'$.br')=? AND json_extract(data,'$.fRej.recAt')=? LIMIT 1").bind(d.br, shKey(d)).first(); if (!rj) return json({ ok: false, err: "norej" }); }
        if (d.left != null) { if ((d.leftFixes || 0) >= 3 && !me.owner) return json({ ok: false, err: "many" }); d.leftPrev = d.left; d.left = cash; d.leftAt = Date.now(); d.leftFixes = (d.leftFixes || 0) + 1; await writeDoc(env, "posshift", id, d); let fx = null; try { fx = await shRecFixClosing(env, d, cash, me); } catch (e) { } return json(fx ? { ok: true, c: fx.c, month: fx.month } : { ok: true }); }
        if (!d.rec) return json({ ok: false, err: "norec" }); if ((d.rec.fixes || 0) >= 3 && !me.owner) return json({ ok: false, err: "many" });
        d.rec = Object.assign({}, d.rec, { prevCash: d.rec.cash, cash, at: Date.now(), fixes: (d.rec.fixes || 0) + 1 }); await writeDoc(env, "posshift", id, d); let fx = null; try { fx = await shRecFixClosing(env, d, cash, me); } catch (e) { } return json(fx ? { ok: true, c: fx.c, month: fx.month } : { ok: true });
      }
      /* owner 26 Nov: read the mada settlement slip photo (Gemini); the cashier confirms or corrects the number on his phone */
      if (p === "/api/shift/slip" && req.method === "POST") {
        const o = await req.json().catch(() => ({})), b64 = String(o.b64 || ""); if (b64.length < 200 || b64.length > 6e6) return json({ ok: false, err: "img" });
        /* owner 27 Nov («صلحه»): a long or sideways slip comes with zoomed pieces (cut on the phone) so no section is skipped */
        const pcs = (Array.isArray(o.parts) ? o.parts : []).map(x => String(x || "")).filter(x => x.length > 200 && x.length < 3e6).slice(0, 6);
        const IMGS = [{ b64, mime: "image/jpeg" }].concat(pcs.map(x => ({ b64: x, mime: "image/jpeg" })));
        const PRP = pcs.length ? "\nالصورة الأولى هي الإيصال كاملاً، وبعدها " + pcs.length + " مقاطع مكبّرة منه بالترتيب من أوله إلى آخره، بينها تداخل بسيط — اقرأ الأرقام من المقاطع، ولا تحسب القسم الذي ظهر في مقطعين إلا مرة واحدة. قد تكون الصورة مصوّرة بالعرض فاقرأها على اتجاهها." : "";
        const PR = 'هذه صورة إيصال موازنة/تسوية (Reconciliation / Settlement / إجمالي) من جهاز نقاط البيع «مدى» في محل «أسواق طيبة». اقرأ الأرقام بدقة ولا تخمّن.\nأعد JSON فقط: {"isTerminal":true|false,"dateISO":"YYYY-MM-DD","time":"HH:MM","terminalId":"","schemes":[{"name":"mada أو VISA أو MasterCard أو غيرها","count":0,"amount":0}],"refunds":0,"total":0}\nشكل الإيصال: قسم لكل نوع بطاقة بعنوانه (MASTERCARD، mada، VISA، UNIONPAY، AMERICAN EXPRESS، MAESTRO، GCCNET…). داخل كل قسم جدول «mada HOST / خادم مدى» ثم «POS TERMINAL / جهاز نقاط البيع» بنفس الأرقام — خذ «TOTALS / المجاميع» تحت POS TERMINAL لكل قسم مرة واحدة فقط. عبارة «خادم مدى» تظهر داخل قسم فيزا وماستركارد أيضاً، فاسم البطاقة هو عنوان القسم. الأقسام المكتوب تحتها «NO TRANSACTIONS / لا يوجد عمليات» = صفر. اجمع كل الأقسام. تحقق: مجموع amount لكل البطاقات − refunds ≈ total. وإن كان في الصورة أكثر من إيصال بتواريخ أو أوقات مختلفة فاجمع إجمالياتها كلها في total واكتب في time وقت أحدثها. refunds رقم موجب أو 0. إن لم تكن الصورة إيصال موازنة فأعد isTerminal=false.';
        const num = x => { const n = typeof x === "number" ? x : parseFloat(String(x == null ? "" : x).replace(/[,٬\s]/g, "").replace(/٫/g, ".")); return isFinite(n) ? n : null; };
        const chk = r => { const sc = Array.isArray(r && r.schemes) ? r.schemes : []; const sum = sc.reduce((a, y) => a + (num(y.amount) || 0), 0); return num(r && r.total) != null && (!sc.length || Math.abs(sum - (num(r.refunds) || 0) - num(r.total)) <= 0.06); };
        let r = null, ok = false, err = "";
        for (let i = 0; i < 3 && !ok; i++) {
          try { const g = await gemRead(env, PR + PRP + (i ? "\nقراءتك السابقة لم تتطابق مجاميعها؛ أعد القراءة بعناية." : ""), IMGS, true, true); r = g && (g.json || g.data || g); ok = !!(r && r.isTerminal !== false && chk(r)); await gemStat(env, true); if (r && r.isTerminal === false) break; } catch (e) { err = String(e && e.message || e).slice(0, 100); await gemStat(env, false, err); if (e && e.stop) break; }
        }
        /* the read is compared (server only — the cashier never sees it) with the shift's card sales; a read well under them is redone section by section and the fuller valid read is kept */
        if (r && r.isTerminal !== false && num(r.total) != null && o.sh) {
          try {
            const sw = await env.DB.prepare("SELECT data FROM docs WHERE col='posshift' AND id=?").bind(String(o.sh)).first();
            const ex = sw ? +((JSON.parse(sw.data).exp || {}).card) || 0 : 0;
            if (ex > 0 && num(r.total) < ex * 0.99 - 1) {
              const PR2 = PR + PRP + "\nتنبيه مهم: كثيراً ما يُغفَل قسم في أعلى الإيصال (ماستركارد، أمريكان إكسبريس، ديسكفر) أو في آخره (فيزا، يونيون باي). امشِ على الإيصال من أوله إلى آخره قسماً قسماً، واذكر في schemes كل قسم مجموعه غير صفر باسمه ومبلغه وعدده، وإن كان في الصور أكثر من إيصال فاذكر أقسام كل إيصال.";
              for (let i = 0; i < 2; i++) {
                try { const g = await gemRead(env, PR2, IMGS, true, true); const r2 = g && (g.json || g.data || g); await gemStat(env, true); if (r2 && r2.isTerminal !== false && chk(r2) && num(r2.total) > num(r.total) + 0.004) { r = r2; ok = true; } if (num(r.total) >= ex * 0.99 - 1) break; } catch (e) { await gemStat(env, false, String(e && e.message || e).slice(0, 100)); if (e && e.stop) break; }
              }
            }
          } catch (e) { }
        }
        if (!r || r.isTerminal === false || num(r.total) == null) return json({ ok: true, read: false, notSlip: !!(r && r.isTerminal === false), err });
        return json({ ok: true, read: true, sure: ok, total: Math.round(num(r.total) * 100) / 100, schemes: (Array.isArray(r.schemes) ? r.schemes : []).map(y => ({ name: String(y.name || "").slice(0, 30), amount: num(y.amount), count: y.count == null ? null : num(y.count) })), refunds: num(r.refunds) || 0, dateISO: /^\d{4}-\d{2}-\d{2}$/.test(String(r.dateISO || "")) ? r.dateISO : null, time: String(r.time || "").slice(0, 5), terminalId: String(r.terminalId || "").slice(0, 20) });
      }
      if (p === "/api/shift/rec" && req.method === "POST") {
        const o = await req.json().catch(() => ({})), id = String(o.id || ""), cash = Math.round((+o.cash) * 100) / 100;
        if (!id || !(cash >= 0 && cash < 1e7)) return json({ ok: false, err: "num" });
        const row = await env.DB.prepare("SELECT data FROM docs WHERE col='posshift' AND id=?").bind(id).first(); if (!row) return json({ ok: false, err: "noshift" });
        const d = JSON.parse(row.data); if (d.st !== "closed") return json({ ok: false, err: "open" }); const hl = !!(d.rec && d.rec.heal); if (d.rec && !me.owner && !hl) return json({ ok: false, err: "done" });
        if (d.hv && d.left == null) { const lv = Math.round((+o.left) * 100) / 100; if (!(lv >= 0 && lv < 1e7)) return json({ ok: false, err: "left" }); d.left = lv; d.leftAt = hl ? +d.rec.at || Date.now() : Date.now(); d.leftAll = false; }
        d.rec = { cash, at: hl ? +d.rec.at || Date.now() : Date.now(), by: me.name || "", closingId: String(o.closingId || "").slice(0, 40) || null }; { const to = String(o.to || "").trim().slice(0, 40); if (to) d.to = to; } await writeDoc(env, "posshift", id, d); return json({ ok: true });
      }
      if (p.startsWith("/api/pos/")) return await posApi(env, req, me, p, q);

      if (p === "/api/pinchange" && req.method === "POST") {
        const o = await req.json().catch(() => ({})), c0 = String(o.cur || ""), nw = String(o.nw || ""), now = Date.now();
        const cur = await pinGet(env, me.email); if (!cur) return json({ ok: false, err: "nopin" });
        if (cur.lockUntil && cur.lockUntil > now) return json({ ok: false, err: "locked" });
        if (await pinHash(me.email, c0, cur.salt) !== cur.h) {
          cur.fail = (cur.fail || 0) + 1; const lk = cur.fail >= 5; if (lk) { cur.lockUntil = now + 15 * 60e3; cur.fail = 0; }
          await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + me.email, JSON.stringify(cur)).run();
          return json({ ok: false, err: lk ? "locked" : "wrong" });
        }
        if (!PIN_RULE.test(nw)) return json({ ok: false, err: "rule" });
        const salt = rnd().slice(0, 16), hh = await sha("s|" + cookie(req, "dsid"));
        await env.DB.batch([
          env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("pin_" + me.email, JSON.stringify({ salt, h: await pinHash(me.email, nw, salt), at: now })),
          env.DB.prepare("UPDATE sess SET pin=0 WHERE email=? AND hh<>?").bind(me.email, hh)
        ]);
        return json({ ok: true });
      }
      /* owner 14 Dec: the key of the National Address service (Saudi Post) — written by the owner from «الإعدادات», never sent back to any screen; saving tries it at once on a real Zulfi address */
      if (p === "/api/nakey") {
        if (!me.owner) return json({ ok: false }, 403);
        if (req.method === "POST") {
          const b = await req.json().catch(() => ({})), k = String(b.k || "").replace(/\s+/g, "");
          if (!/^[A-Za-z0-9_-]{16,80}$/.test(k)) return json({ ok: false, err: "shape" });
          await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('na_key',?)").bind(k).run();
          const g = await posNaGeo(env, "LZSD7962", true), t = { at: Date.now(), ok: !!g.ll || g.err === "none", err: g.ll ? "" : g.err, d: g.ll ? posLocCalc(g.ll[0], g.ll[1]).d : null, tr: g.tr || [], raw: g.ll ? "" : String(g.raw || "").slice(0, 200) };
          await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES ('na_stat',?)").bind(JSON.stringify(t)).run();
          return json({ ok: true, test: t });
        }
        const kr = await env.DB.prepare("SELECT v FROM meta WHERE k='na_key'").first(), sr = await env.DB.prepare("SELECT v FROM meta WHERE k='na_stat'").first(); let st = null; try { st = sr ? JSON.parse(sr.v) : null; } catch (e) { }
        return json({ ok: true, has: !!(kr && kr.v), stat: st });
      }
      if (p === "/api/me") return json({ ok: true, email: me.email, owner: me.owner, uid: me.uid, name: me.name, viewAs: !!me.viewAs, realOwner: !!me.realOwner });
      if (p === "/api/slpull" && req.method === "POST") { if (!me.owner) return json({ ok: false }, 403); return json({ ok: true, r: await slPull(env) }); }
      if (p === "/api/users") {
        if (!me.owner) return json({ ok: false }, 403);
        if (req.method === "POST") {
          const o = await req.json(), email = String(o.email || "").trim().toLowerCase();
          if (!/^[^@\s]+@[^@\s]+$/.test(email) || OWNERS.includes(email)) return json({ ok: false, err: "email" }, 400);
          if (o.remove) { await env.DB.batch([env.DB.prepare("DELETE FROM users WHERE email=?").bind(email), env.DB.prepare("DELETE FROM sess WHERE email=?").bind(email)]); return json({ ok: true }); }
          await env.DB.prepare("INSERT OR REPLACE INTO users (email,uid,name,at) VALUES (?,?,?,?)").bind(email, String(o.uid || STAFF_UID), String(o.name || "").slice(0, 80), Date.now()).run();
          return json({ ok: true });
        }
        const r = (await env.DB.prepare("SELECT email,uid,name,at FROM users ORDER BY at").all()).results || [];
        return json({ ok: true, users: r });
      }
      /* owner 1 Dec («ابنه»): the cashier recounts the cash he left, only while his cash difference is a DEFICIT, within 12 hours of the closing; a surplus/balanced result is locked. Every count is kept in the closing and an alert goes to the owner. */
      /* owner 26 Dec («ابنه»): مستودع الإكسبير — «سُحب» ينقص عدد الجرد، و«استلام التبديل» (صورة فاتورة المندوب إجبارية) يرجّعه ببضاعة أو يقفل بنقد/رصيد. الجرد = عدّ الجرد المفتوح (q)؛ مبيعات ما بعد العدّ تُخصم منه كالعادة، فلا نمسّ at ولا by (مكافأة الجرد) */
      if (p === "/api/exp/who" && req.method === "POST") {
        if (!me) return json({ ok: false }, 401);
        return json(await expWho(env, await req.json().catch(() => ({})), !me.viewAs));
      }
      if (p === "/api/exp/out" && req.method === "POST") {
        if (!me) return json({ ok: false }, 401);
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        const o = await req.json().catch(() => ({})), now = Date.now(), qty = Math.round((+o.qty) * 1000) / 1000;
        let who = String(o.who || me.email || "").slice(0, 60);
        if (!me.owner) { const x = await expWho(env, o); if (!x.ok) return json({ ok: false, err: x.err }, 403); who = x.emp; }
        if (!(qty > 0) || qty > 100000) return json({ ok: false, err: "qty" }, 400);
        let id = String(o.id || "").slice(0, 90), doc, code;
        if (id) {
          const row = await env.DB.prepare("SELECT data FROM docs WHERE col='expiry' AND id=?").bind(id).first(); if (!row) return json({ ok: false, err: "none" }, 404);
          doc = JSON.parse(row.data); if (doc.removed || doc.deleted) return json({ ok: false, err: "done" }, 409); code = String(doc.code || "");
        } else {
          code = String(o.code || "").trim().slice(0, 40); if (!/^\d{3,20}$/.test(code)) return json({ ok: false, err: "nocode" }, 404);
          const w = (await posCat(env)).by.get(code); if (!w) return json({ ok: false, err: "nocode" }, 404);
          id = "out-" + now.toString(36) + "-" + code; doc = { name: String(w[1] || "").slice(0, 90), code, qty, exp: "", warn: 7, src: "manual", cashier: who, at: now, by: me.uid || null };
          const sp = String(o.sup || "").slice(0, 40); if (sp) doc.supId = sp;
        }
        /* claim first (so a double tap cannot deduct twice), then deduct */
        const kind = o.kind === "تالف" ? "تالف" : "منتهي", reason = String(o.reason || "").trim().slice(0, 200);
        if (kind === "تالف" && reason.length < 2) return json({ ok: false, err: "reason" }, 400);
        if (!doc.supId) { try { const sf = await xpSupFind(env, doc.code, doc.name, doc.invId); if (sf) { doc.supId = sf.id; doc.supSrc = sf.src; } } catch (e) { } }
        const claim = Object.assign({}, doc, { removed: true, removedAt: now, removedBy: who, outQty: qty, outKind: kind, outReason: reason, jardOut: 0, jardMiss: 1 });
        /* owner 28 Dec: stock already sitting in the warehouse enters it without touching shop stock */
        if (!o.id && o.from === "old") { const od = Object.assign({}, claim, { jardMiss: 0, oldStock: 1 }); await writeDoc(env, "expiry", id, od); return json({ ok: true, id, doc: od, patch: { jardMiss: 0 } }); }
        await writeDoc(env, "expiry", id, claim);
        let adj = { ok: false, why: "nocode" }; try { if (code) adj = await xpAdj(env, code, -qty, who, "out:" + id); } catch (e) { adj = { ok: false, why: "err" }; }
        const nd = Object.assign({}, claim, adj.ok ? { jardOut: -adj.eff, jardMiss: 0, jardQ0: adj.q0, jardQ1: adj.q1, jardSess: adj.sess } : { jardWhy: adj.why });
        await writeDoc(env, "expiry", id, nd);
        return json({ ok: true, id, doc: nd, patch: { jardMiss: nd.jardMiss }, adj });
      }
      /* owner 28 Dec: «ترحيل نقد» from one open drawer to another: nothing moves until the receiver accepts with his secret number; then the amount leaves the sender's «نقد مضاف» and enters the receiver's */
      if (p === "/api/cashx") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        const now = Date.now(), base = x => String(x || "").replace(/\s+(مبيعات|توصيل)$/, "").trim();
        const regs = ((await env.DB.prepare("SELECT id,data FROM docs WHERE col='posshift' AND json_extract(data,'$.st')='open' AND json_extract(data,'$.openAt')>? ORDER BY at DESC LIMIT 20").bind(now - 3 * 864e5).all()).results || []).map(x => { const d = JSON.parse(x.data); return { sid: x.id, name: base(d.u), sh: d.br === "del" ? "توصيل" : "مبيعات" }; });
        const all = async () => ((await env.DB.prepare("SELECT id,data FROM docs WHERE col='cashx' ORDER BY at DESC LIMIT 40").all()).results || []).map(x => Object.assign(JSON.parse(x.data), { id: x.id }));
        if (req.method !== "POST") { const L = await all(); return json({ ok: true, regs, pending: L.filter(x => x.st === "pending"), list: me.owner ? L.slice(0, 20) : [] }); }
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        const o = await req.json().catch(() => ({})), act = String(o.act || "");
        const pin = async name => { if (me.owner) return { ok: true }; const x = await expWho(env, o); return !x.ok ? x : x.emp === name ? x : { ok: false, err: "other" }; };
        if (act === "send") {
          const amt = r2(+o.amt), from = regs.find(x => x.sid === o.from), to = regs.find(x => x.sid === o.to);
          if (!(amt > 0) || amt > 100000) return json({ ok: false, err: "amount" });
          if (!from || !to) return json({ ok: false, err: "closed" });
          if (from.sid === to.sid) return json({ ok: false, err: "same" });
          const x = await pin(from.name); if (!x.ok) return json({ ok: false, err: x.err });
          if ((await all()).some(z => z.st === "pending" && z.fromSid === from.sid && z.toSid === to.sid && z.amt === amt && now - z.at < 60000)) return json({ ok: true });
          await writeDoc(env, "cashx", "cx" + now.toString(36) + crypto.randomUUID().slice(0, 6), { st: "pending", amt, at: now, from: from.name, fromSh: from.sh, fromSid: from.sid, to: to.name, toSh: to.sh, toSid: to.sid, by: me.email || null });
          return json({ ok: true });
        }
        const id = String(o.id || "").slice(0, 40), row = await env.DB.prepare("SELECT data FROM docs WHERE col='cashx' AND id=?").bind(id).first(); if (!row) return json({ ok: false, err: "none" });
        const d = JSON.parse(row.data); if (d.st !== "pending") return json({ ok: false, err: "done" });
        if (act === "cancel") {
          const emp = String(o.emp || "").trim(); if (!me.owner && emp !== d.from && emp !== d.to) return json({ ok: false, err: "other" });
          const x = await pin(emp); if (!x.ok) return json({ ok: false, err: x.err });
          await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.st','cancel','$.doneAt',?,'$.doneBy',?), at=?, v=v+1 WHERE col='cashx' AND id=? AND json_extract(data,'$.st')='pending'").bind(now, me.owner ? "المالك" : emp, now, id).run();
          return json({ ok: true });
        }
        if (act !== "accept") return json({ ok: false, err: "act" });
        if (!regs.some(x => x.sid === d.fromSid)) return json({ ok: false, err: "fromclosed" });
        if (!regs.some(x => x.sid === d.toSid)) return json({ ok: false, err: "closed" });
        const x = await pin(d.to); if (!x.ok) return json({ ok: false, err: x.err });
        const day = posDay(now), col = "months/" + day.slice(0, 7) + "/receipts", line = (sfx, cashier, shift, amount, name) => env.DB.prepare("INSERT OR IGNORE INTO docs (col,id,data,v,at) VALUES (?,?,?,1,?)").bind(col, "xf-" + id + sfx, JSON.stringify({ shift, date: day, cashier, type: "ترحيل نقد", amount, name, note: "", cust: null, by: me.uid || null, at: now, xfer: id }), now);
        /* both lines and the state change in one transaction; the unique ids make a second accept harmless */
        await env.DB.batch([line("-o", d.from, d.fromSh, -d.amt, "إلى " + d.to + " " + d.toSh), line("-i", d.to, d.toSh, d.amt, "من " + d.from + " " + d.fromSh),
          env.DB.prepare("UPDATE docs SET data=json_set(data,'$.st','done','$.doneAt',?), at=?, v=v+1 WHERE col='cashx' AND id=?").bind(now, now, id)]);
        return json({ ok: true });
      }
      /* owner 28 Dec («صلحوا ولا نبي مثل الأخطاء هذه»): the phone only loaded the last 21 days of sales, so an older count kept goods that were already sold */
      if (p === "/api/sold" && req.method === "GET") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        return json(Object.assign({ ok: true }, await soldSince(env, +new URL(req.url).searchParams.get("from") || 0)));
      }
      if (p === "/api/short" && req.method === "GET") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        /* the items left out of the next order are shared by every phone, so they are read fresh and not from the stored copy */
        const sk = await shortSkip(env), o = await shortStored(env); try { await ordFill(env); sk.ord = await ordList(env); } catch (e) { await ordErr(env, "short", e); }
        if (o && Date.now() - o.t < 36e5) { if (Date.now() - o.t > 420000) ctx.waitUntil(shortSave(env)); return json(Object.assign({ ok: true }, await shCard(env, o.v), sk)); }
        return json(Object.assign({ ok: true }, await shCard(env, await shortSave(env)), sk));
      }
      if (p === "/api/short/name" && req.method === "POST") { if (!me) return json({ ok: false, err: "auth" }, 401); if (me.viewAs) return json({ ok: false, err: "view" }, 403); return await shName(env, req, me); }
      if ((p === "/api/short/bc" || p === "/api/short/bcask") && req.method === "POST") { if (!me) return json({ ok: false, err: "auth" }, 401); if (me.viewAs) return json({ ok: false, err: "view" }, 403); return await shBc(env, req, me, p); }
      /* owner 29 Dec («ليش ما يكون بالجميع»): one item ticked or unticked, seen by all */
      if (p === "/api/short/skip" && req.method === "POST") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        /* owner 30 Dec («حط خيار تحديد الكل وخيار تحديد مندوب»): many ticks in one go. An item listed with its rep and in a Qassim group has its own tick in the group (key ends with @q) */
        const o = await req.json().catch(() => ({})), sk = c => { const r = String(c == null ? "" : c), z = nqNorm(r.replace(/@q$/, "")); return z && z.length <= 20 ? z + (/@q$/.test(r) ? "@q" : "") : ""; }; if (typeof o.on !== "boolean") return json({ ok: false }, 400);
        if (Array.isArray(o.codes)) { const P = {}; for (const c of o.codes.slice(0, 900)) { const z = sk(c); if (z) P[z] = o.on ? Date.now() : null; } if (!Object.keys(P).length) return json({ ok: false }, 400); await env.DB.prepare("INSERT OR IGNORE INTO docs (col,id,data,v,at) VALUES ('shortskip','main','{\"m\":{},\"q\":{}}',1,?)").bind(Date.now()).run(); await env.DB.prepare("UPDATE docs SET data=json_patch(data,?), v=v+1, at=? WHERE col='shortskip' AND id='main'").bind(JSON.stringify({ m: P }), Date.now()).run(); return json(Object.assign({ ok: true }, await shortSkip(env))); }
        const k = sk(o.code); if (!k) return json({ ok: false }, 400);
        await shortSet(env, [["m", k, o.on ? Date.now() : null]]); return json(Object.assign({ ok: true }, await shortSkip(env)));
      }
      /* owner 29 Dec («الأصل النظام هو اللي يحدد الكمية إلا إذا عدل الكاشير»): a quantity changed by a person, seen by all until the order is sent; null gives it back to the system */
      if (p === "/api/short/qty" && req.method === "POST") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        const o = await req.json().catch(() => ({})), k = nqNorm(o.code), q = o.q == null ? null : Math.round(+o.q); if (!k || k.length > 20 || (q != null && !(q >= 0 && q <= 100000))) return json({ ok: false }, 400);
        await shortSet(env, [["q", k, q == null ? null : { q, by: String(o.emp || (me.owner ? "المالك" : "الكاشير")).slice(0, 40), at: Date.now() }]]); return json(Object.assign({ ok: true }, await shortSkip(env)));
      }
      /* owner 29 Dec («لازم يصير فيه طريقة يعدل»): the carton / pack size corrected by hand; it wins over every other source and stays */
      if (p === "/api/short/pack" && req.method === "POST") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        const o = await req.json().catch(() => ({})), k = nqNorm(o.code), n = x => { x = Math.round(+x || 0); return x > 1 && x <= 5000 ? x : 0; }, c = n(o.c), s = n(o.s); if (!k || k.length > 20 || (c && s && s >= c)) return json({ ok: false, err: "size" }, 400);
        const r = await env.DB.prepare("SELECT data FROM docs WHERE col='shortpk' AND id='main'").first(); let m = {}; try { m = JSON.parse(r.data).m || {}; } catch (e) { }
        if (o.auto) delete m[k]; else m[k] = { c, s, by: String(o.emp || (me.owner ? "المالك" : "الكاشير")).slice(0, 40), at: Date.now() };
        await writeDoc(env, "shortpk", "main", { m, at: Date.now() }); await shortDrop(env); return json({ ok: true, by: (m[k] || {}).by || "" });
      }
      if (p === "/api/short/cat" && req.method === "POST") {
        if (!me || !me.owner || me.viewAs) return json({ ok: false, err: "owner" }, 403);
        const o = await req.json().catch(() => ({})), sup = String(o.sup || "").slice(0, 80), k = nqNorm(o.code);
        const r = await env.DB.prepare("SELECT data FROM docs WHERE col='shortcat' AND id='main'").first(); let d = {}; try { d = JSON.parse(r.data); } catch (e) { }
        d.q = d.q || {}; d.it = d.it || {}; d.off = d.off || {}; d.rep = d.rep || {}; d.fr = d.fr || {};
        if (k && typeof o.fr === "boolean") d.fr[k] = { v: o.fr ? 1 : 0, at: Date.now() }; else if (k && typeof o.off === "boolean") { if (o.off) { d.off[k] = Date.now(); await shortSet(env, [["m", k, null]]); } else delete d.off[k]; } else if (k && typeof o.rep === "string") { if (o.rep) d.rep[k] = { s: o.rep.slice(0, 80), at: Date.now() }; else delete d.rep[k]; } else if (sup) d.q[sup] = !!o.qas; else if (k && ["كماليات", "مواد غذائية", "حلويات"].includes(o.cat)) d.it[k] = o.cat; else return json({ ok: false }, 400);
        d.at = Date.now(); await writeDoc(env, "shortcat", "main", d); await shortDrop(env); return json({ ok: true });
      }
      if (p === "/api/short/find" && req.method === "GET") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        const words = String(q.get("q") || "").trim().replace(/[أإآ]/g, "ا").split(/\s+/).filter(Boolean), out = [];
        if (words.join("").length >= 2) for (const [code, w] of (await posCat(env)).by) { const n = String(w[1] || ""), h = (n + " " + code).replace(/[أإآ]/g, "ا"); if (words.every(x => h.includes(x))) { out.push({ c: String(code), n }); if (out.length >= 12) break; } }
        /* owner 30 Dec («اذا اضاف الصنف وين هو موجود، وشو المندوب»): where each found item belongs — the rep of its shortage line, else of its last invoice, else its Qassim group by name */
        if (out.length) { let sv = null, sp = {}, cf = {}; try { sv = await shortStored(env) || JSON.parse((await env.DB.prepare("SELECT v FROM meta WHERE k='short_v'").first() || {}).v || "null"); sp = JSON.parse((await env.DB.prepare("SELECT v FROM meta WHERE k='short_sp'").first() || {}).v || "{}"); cf = JSON.parse((await env.DB.prepare("SELECT data FROM docs WHERE col='shortcat' AND id='main'").first() || {}).data || "{}"); } catch (e) { }
          const si = new Map((((sv || {}).v || {}).items || []).map(x => [nqNorm(x.c), x])), G = ["كماليات", "مواد غذائية", "حلويات"]; let PX = null;
          for (const o of out) { const k = nqNorm(o.c), x = si.get(k), r = sp[k] || ""; if (x) { o.g = x.sl.find(z => !G.includes(z) && z !== "رمضان" && z !== "فريش") || x.sl[0] || x.cat; o.in = 1; } else if ((cf.rep || {})[k] && cf.rep[k].s) o.g = nqSame(cf.rep[k].s); else if (r && !nqQas(cf, r)) o.g = r; else { /* no invoice of its own: the rep who brings most of the same maker's items (first 7 digits) */ let mk = ""; const px = z => z.length >= 12 ? z.slice(0, 7) : z.length >= 10 ? z.slice(0, z.length - 5) : ""; if (!r && px(k)) { if (!PX) { PX = new Map(); for (const z in sp) if (px(z)) { const p7 = px(z); let q0 = PX.get(p7); if (!q0) PX.set(p7, q0 = new Map()); q0.set(sp[z], (q0.get(sp[z]) || 0) + 1); } } const q1 = PX.get(px(k)); if (q1) { let n = 0, bn = 0, bs = ""; for (const [x1, c1] of q1) { n += c1; if (c1 > bn) { bn = c1; bs = x1; } } if (n >= 2 && bn / n >= 0.7 && !nqQas(cf, bs)) mk = bs; } } o.g = mk || (cf.it || {})[k] || nqSupCat(r) || nqCat(o.n); } } }
        return json({ ok: true, items: out });
      }
      if (p === "/api/short/add" && req.method === "POST") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        const o = await req.json().catch(() => ({})), now = Date.now(), name = String(o.n || "").trim().slice(0, 100), g = String(o.g || "").slice(0, 80), qty = Math.min(10000, +o.q || 0);
        const r = await env.DB.prepare("SELECT data FROM docs WHERE col='shortadd' AND id='main'").first(); let m = {}; try { m = JSON.parse(r.data).m || {}; } catch (e) { }
        if (o.del) delete m[String(o.del)]; else { if (!name || !g || !(qty > 0)) return json({ ok: false }, 400); const id = "a" + now.toString(36); m[id] = { id, g, c: String(o.c || "").slice(0, 30), n: name, q: qty, by: String(o.emp || (me.owner ? "المالك" : "")).slice(0, 40), at: now }; }
        await writeDoc(env, "shortadd", "main", { m, at: now }); await shortDrop(env); return json({ ok: true });
      }
      if (p === "/api/short/sent" && req.method === "POST") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        const o = await req.json().catch(() => ({})), sup = String(o.sup || "").slice(0, 80), now = Date.now(), L = Array.isArray(o.items) ? o.items.slice(0, 300) : [];
        const r = await env.DB.prepare("SELECT data FROM docs WHERE col='shortord' AND id='main'").first(); let m = {}; try { m = JSON.parse(r.data).m || {}; } catch (e) { }
        for (const k of Object.keys(m)) if (now - m[k].at > 30 * 864e5) delete m[k];
        const gone = Array.isArray(o.adds) ? o.adds.map(String) : [];
        if (gone.length) { const ra = await env.DB.prepare("SELECT data FROM docs WHERE col='shortadd' AND id='main'").first(); let am = {}; try { am = JSON.parse(ra.data).m || {}; } catch (e) { } for (const id of gone) delete am[id]; await writeDoc(env, "shortadd", "main", { m: am, at: now }); }
        for (const x of L) { const k = nqNorm(x && x.code); if (k && sup) m[k] = { s: sup, q: +x.qty || 0, at: now, by: String(o.emp || (me.owner ? "المالك" : "")).slice(0, 40) }; }
        try { const am = o.addl && typeof o.addl === "object" ? Object.values(o.addl).slice(0, 60) : []; await ordNew(env, sup, now, String(o.emp || (me.owner ? "المالك" : "")).slice(0, 40), [...L.map(x => ({ k: nqNorm(x && x.code), q: +x.qty || 0 })).filter(x => x.k), ...am.map((x, i) => ({ k: nqNorm(x.c) || "a" + now.toString(36) + i, n: String(x.n || "").slice(0, 100), q: +x.q || 0 }))]); } catch (e) { }
        await writeDoc(env, "shortord", "main", { m, at: now }); await shortSet(env, [...(Array.isArray(o.skipped) ? o.skipped.slice(0, 900) : []).map(c => ["m", nqNorm(String(c).replace(/@q$/, "")) + (/@q$/.test(String(c)) ? "@q" : ""), null]), ...L.map(x => ["q", nqNorm(x && x.code), null])]); await shortDrop(env); return json({ ok: true });
      }
      if (p === "/api/short/ord") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        if (req.method === "GET") { try { await ordFill(env); } catch (e) { await ordErr(env, "get", e); } return json({ ok: true, L: await ordList(env) }); }
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        return ordApi(env, me, await req.json().catch(() => ({})));
      }
      if (p === "/api/short/count" && req.method === "POST") {
        if (!me) return json({ ok: false, err: "auth" }, 401);
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        const o = await req.json().catch(() => ({})), now = Date.now(), qty = Math.round((+o.qty) * 1000) / 1000, k = await alKey(env, nqNorm(o.code));
        if (!k || k.length > 20 || !(qty >= 0) || qty > 100000 || String(o.qty).trim() === "") return json({ ok: false, err: "qty" }, 400);
        let who = "المالك"; if (!me.owner) { const x = await expWho(env, o); if (!x.ok) return json({ ok: false, err: x.err }, 403); who = x.emp; }
        const row = await env.DB.prepare("SELECT json_extract(data,?) x FROM docs WHERE col='stock' AND id='main'").bind('$.items."' + k + '"').first();
        let old = {}; try { if (row && row.x) old = JSON.parse(row.x); } catch (e) { }
        let w = null; for (const [c, z] of (await posCat(env)).by) if (nqNorm(c) === k) { w = z; break; } if (!w && !old.name) return json({ ok: false, err: "none" }, 404);
        const code = String(w ? w[0] : o.code), name = old.name || String(w[1] || ""); let gt = {};
        let r1 = null; try { const cj = await jdCur(env), er = cj && await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("jardc/" + cj.id, code).first(); r1 = er ? JSON.parse(er.data) : null; } catch (e) { }
        /* owner 29 Dec («خله يعدل … على طول يتغير الرف … يجي عندي فقط اللي غير عن طريق النواقص»): a worker's correction from «النواقص» is taken at once (no «count again», no questions); the owner sees what was changed (col shfix). The difference is still kept for accounting */
        if (me.owner) await jdOwn(env, code, qty); else {
          let was = null; try { const L = await jdLeft(env, k); if (L) was = Math.max(0, jdR(L.left)); } catch (e) { } if (was === null && old.qty != null) was = +old.qty;
          try { await jdGate(env, { code, name, T: qty, who, cid: String(o.cid || ""), direct: 1, why: "تعديل من النواقص", src: o.sk ? "المخزون" : "النواقص" }); } catch (e) { }
          if (was === null || Math.abs(was - qty) > 0.001) await writeDoc(env, "shfix", "f" + now.toString(36) + "-" + k, { k, code, name, from: was, to: qty, by: who, at: now, seen: 0 });
        }
        const rec = Object.assign({}, old, { qty, at: now, by: "مجرود (" + who + ")", name, src: "chk", jd: 1, pend: false });
        await env.DB.prepare("UPDATE docs SET data=json_set(data,?,json(?),'$.at',?), at=?, v=v+1 WHERE col='stock' AND id='main'").bind('$.items."' + k + '"', JSON.stringify(rec), now, now).run();
        try { const cj = await jdCur(env), er = cj && await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind("jardc/" + cj.id, code).first(); if (er) { const y = JSON.parse(er.data); y.prev = (y.prev || []).concat({ q: y.q, at: y.at, by: y.by, u: y.u }).slice(-5); y.q = qty; y.u = who; y.at = now; await writeDoc(env, "jardc/" + cj.id, code, y); } } catch (e) { }
        await shortDrop(env); return json({ ok: true, by: who, rec });
      }
      if (p === "/api/short/fixes") {
        if (!me || !me.owner || me.viewAs) return json({ ok: false }, 403);
        if (req.method === "POST") { const o = await req.json().catch(() => ({})), id = String(o.id || "").slice(0, 80); await env.DB.prepare("UPDATE docs SET data=json_set(data,'$.seen',1), v=v+1 WHERE col='shfix' AND (?='*' OR id=?) AND at<=?").bind(o.all ? "*" : "-", id, +o.upto || Date.now()).run(); return json({ ok: true }); }
        const r = (await env.DB.prepare("SELECT id, data FROM docs WHERE col='shfix' AND json_extract(data,'$.seen')=0 ORDER BY at DESC LIMIT 200").all()).results || [];
        return json({ ok: true, items: r.map(x => Object.assign(JSON.parse(x.data), { id: x.id })) });
      }
      if (p === "/api/exp/costs" && req.method === "POST") {
        if (!me) return json({ ok: false }, 401);
        const o = await req.json().catch(() => ({})), cat = await posCat(env), c = {};
        for (const k of (Array.isArray(o.codes) ? o.codes : []).slice(0, 200)) { const w = cat.by.get(String(k)); if (w && +w[3] > 0) c[String(k)] = +w[3]; }
        return json({ ok: true, c, f: o.fr ? await expFresh(env, Array.isArray(o.codes) ? o.codes.slice(0, 50) : []) : undefined });
      }
      if (p === "/api/exp/take" && req.method === "POST") {
        if (!me) return json({ ok: false }, 401);
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        const o = await req.json().catch(() => ({})), now = Date.now(), id = String(o.id || "").slice(0, 90), mode = String(o.mode || "");
        let who = String(o.who || me.email || "").slice(0, 60);
        /* owner 28 Dec: «خصم من الفاتورة» لا يُقبل إلا مربوطاً بفاتورة محفوظة */
        let inv = null; if (mode === "credit" && Array.isArray(o.led) && o.led[0]) { const z = String(o.led[0]).split("/"), lid = z.pop(); inv = await env.DB.prepare("SELECT 1 x FROM docs WHERE col=? AND id=?").bind(z.join("/"), lid).first(); }
        if (mode === "credit" && !inv) return json({ ok: false, err: "noinv" }, 400);
        /* owner 28 Dec: the value (purchase cost) of everything closed against one invoice cannot pass its return amount (1 riyal for rounding) */
        if (mode === "credit") {
          const path = String(o.led[0]), z = path.split("/"), lid = z.pop(), lr = await env.DB.prepare("SELECT data FROM docs WHERE col=? AND id=?").bind(z.join("/"), lid).first(), limit = +(JSON.parse(lr.data).retDisc) || 0;
          const cat = await posCat(env), val = d => { const w = cat.by.get(String(d.code || "")); return w && +w[3] > 0 ? +w[3] * (+d.outQty || +d.qty || 0) : null; };
          const me1 = await env.DB.prepare("SELECT data FROM docs WHERE col='expiry' AND id=?").bind(id).first(), v = me1 ? val(JSON.parse(me1.data)) : null;
          if (v === null) return json({ ok: false, err: "nocost" }, 400);
          let used = 0; for (const r of ((await env.DB.prepare("SELECT id,data FROM docs WHERE col='expiry' AND json_extract(data,'$.takenLed[0]')=?").bind(path).all()).results || [])) if (r.id !== id) used += val(JSON.parse(r.data)) || 0;
          if (used + v > limit + 1) return json({ ok: false, err: "over" }, 400);
        }
        if (!me.owner) {
          /* a credit taken automatically from a saved supplier invoice is already under the cashier who saved it */
          if (!inv) { const x = await expWho(env, o); if (!x.ok) return json({ ok: false, err: x.err }, 403); who = x.emp; }
        }
        if (!["goods", "cash", "credit"].includes(mode)) return json({ ok: false, err: "mode" }, 400);
        const ph = Array.isArray(o.photo) ? o.photo.map(x => String(x).slice(0, 80)).filter(Boolean).slice(0, 8) : (o.photo ? [String(o.photo).slice(0, 80)] : []);
        const row = await env.DB.prepare("SELECT data FROM docs WHERE col='expiry' AND id=?").bind(id).first(); if (!row) return json({ ok: false, err: "none" }, 404);
        const doc = JSON.parse(row.data); if (!doc.removed || doc.taken || doc.deleted || doc.jardOut === undefined) return json({ ok: false, err: "state" }, 409);
        /* owner 29 Dec («لا تحطه الزامي»): the photo is optional for a swap and for cash («حتى النقد ليس الزامي») */
        const cat = await posCat(env); let lines = [], amount = 0;
        if (mode === "goods") {
          for (const l of (Array.isArray(o.lines) ? o.lines : []).slice(0, 20)) {
            const code = String(l && l.code || "").trim(), q = Math.round((+(l && l.qty)) * 1000) / 1000, fresh = !!(l && l.fresh), exp = String(l && l.exp || "");
            if (!/^\d{3,20}$/.test(code) || !(q > 0) || q > 100000) return json({ ok: false, err: "line" }, 400);
            const w = cat.by.get(code); if (!w) return json({ ok: false, err: "nocode", code }, 404);
            if (!fresh && !(/^\d{4}-\d{2}-\d{2}$/.test(exp) && +exp.slice(0, 4) >= 2020 && +exp.slice(0, 4) <= 2045)) return json({ ok: false, err: "date" }, 400);
            lines.push({ code, qty: q, fresh, exp: fresh ? "" : exp, name: String(w[1] || "").slice(0, 90) });
          }
          if (!lines.length) return json({ ok: false, err: "line" }, 400);
        } else if (mode === "cash") { amount = Math.round((+o.amount) * 100) / 100; if (!(amount > 0) || amount > 100000) return json({ ok: false, err: "amount" }, 400); }
        const base = Object.assign({}, doc, { taken: true, takenAt: now, takenBy: who, takenMode: mode, takenPhoto: ph, takenNote: String(o.note || "").slice(0, 200) });
        if (mode === "credit" && Array.isArray(o.led) && o.led.length) base.takenLed = o.led.map(x => String(x).slice(0, 80)).slice(0, 4);
        if (mode === "cash") { base.takenAmount = amount; base.takenLed = (Array.isArray(o.led) ? o.led : []).map(x => String(x).slice(0, 80)).slice(0, 4); }
        /* fresh goods received short of what was withdrawn: the rest stays in the warehouse and the owner is alerted */
        const want = +doc.outQty || +doc.qty || 0, got = lines.reduce((a, l) => a + l.qty, 0), short = mode === "goods" && !doc.exp ? Math.max(0, Math.round((want - got) * 1000) / 1000) : 0;
        const tid = short ? id + "-p" + now.toString(36) : id;
        let rest = null;
        if (short) { base.outQty = got; base.partOf = id; base.jardOut = 0; rest = Object.assign({}, doc, { outQty: short, shortAt: now, shortBy: who }); await writeDoc(env, "expiry", id, rest); }
        await writeDoc(env, "expiry", tid, base);
        if (short) {
          const w = cat.by.get(String(doc.code || "")), val = posR2((w && +w[3] > 0 ? +w[3] : 0) * short);
          try { await writeDoc(env, "posvoid", ("xs" + now.toString(36) + crypto.randomUUID().slice(0, 6)).slice(0, 40), { kind: "xs", lines: [["", String(doc.name || "").slice(0, 80) + " — استلم " + got + " من " + want + "، الناقص " + short, val, short]], amt: val, n: 1, u: who, by: me.email || "", br: "shop", day: posDay(now), t: posTime(now), at: now, seen: false }); } catch (e) { }
        }
        const news = [], miss = [];
        if (mode === "goods") {
          base.takenLines = lines.map(l => ({ code: l.code, qty: l.qty, fresh: l.fresh ? 1 : 0, exp: l.exp }));
          for (let i = 0; i < lines.length; i++) {
            const l = lines[i]; let adj = { ok: false }; try { adj = await xpAdj(env, l.code, l.qty, who, "take:" + tid); } catch (e) { }
            if (!adj.ok) miss.push(l.code);
            if (!l.fresh) { const nid = "sw-" + tid + "-" + i, nd = { name: l.name, exp: l.exp, qty: l.qty, place: "", warn: 7, photo: null, cashier: who, code: l.code, src: "swap", swapOf: tid, by: me.uid || null, at: now }; await writeDoc(env, "expiry", nid, nd); news.push({ id: nid, doc: nd }); }
          }
          if (miss.length) base.takenMiss = miss;
          await writeDoc(env, "expiry", tid, base);
        }
        if (short) news.push({ id: tid, doc: base });
        return json({ ok: true, doc: short ? rest : base, news, miss, short });
      }
      if (p === "/api/late/sync" && req.method === "POST") {
        if (!me) return json({ ok: false }, 401);
        const o = await req.json().catch(() => ({}));
        return json({ ok: true, list: [] });
      }
      if (p === "/api/recount" && req.method === "POST") {
        if (!me) return json({ ok: false }, 401);
        if (me.owner && !me.viewAs) return json({ ok: false, err: "owner" }, 403);
        if (me.viewAs) return json({ ok: false, err: "view" }, 403);
        const o = await req.json().catch(() => ({})), id = String(o.id || "").slice(0, 60), nc = r2(+o.counted);
        if (!id || !(nc >= 0) || nc > 1e6) return json({ ok: false, err: "bad" }, 400);
        const row = await env.DB.prepare("SELECT col,data FROM docs WHERE id=? AND col LIKE 'months/%/closings'").bind(id).first(); if (!row || !/^months\/\d{4}-\d{2}\/closings$/.test(row.col)) return json({ ok: false, err: "none" }, 404);
        const c = JSON.parse(row.data), now = Date.now();
        if (!(c.pos && c.pos.shift) || c.cashDiff == null) return json({ ok: false, err: "na" }, 409);
        if (!(+c.cashDiff <= -0.01)) return json({ ok: false, err: "locked" }, 409);
        if (now - (+c.at || 0) > 12 * 3600e3) return json({ ok: false, err: "late" }, 409);
        const oc = +c.counted || 0, delta = r2(nc - oc); if (Math.abs(delta) < 0.005) return json({ ok: false, err: "same" }, 409);
        const u = Object.assign({}, c), nd = r2((+c.cashDiff || 0) + delta);
        u.counted = nc; u.leave = Math.max(0, r2((+c.leave || 0) + delta)); u.cashDiff = nd; u.diff = r2((+c.diff || 0) + delta);
        if (c.slDone && c.slDone.calc && c.slDone.calc.diff != null) u.slDone = Object.assign({}, c.slDone, { calc: Object.assign({}, c.slDone.calc, { diff: r2((+c.slDone.calc.diff || 0) + delta) }) });
        if (Math.abs(nd) < 0.01 && c.needReason && Math.abs(u.diff) < 0.01) u.needReason = null;
        const rcs = Array.isArray(c.recounts) ? c.recounts.slice() : []; if (!rcs.length) rcs.push({ at: +c.at || 0, counted: oc, cashDiff: +c.cashDiff, first: 1 });
        rcs.push({ at: now, counted: nc, cashDiff: nd, by: me.email || null }); u.recounts = rcs;
        let rcv = null;
        if (c.leaveTaken) {
          const rr = await env.DB.prepare("SELECT col,id,data FROM docs WHERE id=? AND col LIKE 'months/%/closings'").bind(String(c.leaveTaken)).first();
          if (rr) { const r = JSON.parse(rr.data); r.float = r2((+r.float || 0) + delta); if (r.incl) r.cashSales = r2((+r.cashSales || 0) + delta); if (r.cashDiff != null) { r.cashDiff = r2(r.cashDiff - delta); r.diff = r2((+r.diff || 0) - delta); } r.floatAdj = (r.floatAdj || []).concat([{ at: now, from: c.id, delta }]); rcv = { col: rr.col, id: rr.id, data: r }; }
        }
        await writeDoc(env, row.col, id, u);
        if (rcv) await writeDoc(env, rcv.col, rcv.id, rcv.data);
        try {
          const ad = await env.DB.prepare("SELECT data FROM docs WHERE col='diag' AND id='alerts'").first(); let d = {}; try { if (ad) d = JSON.parse(ad.data); } catch (e) { }
          const items = (d.items || []).slice(); items.unshift({ at: now, t: "🔁 إعادة عدّ النقد: " + (c.cashier || "") + " " + (c.shift || "") + " (" + (c.date || "") + ") غيّر النقد المتروك من " + oc + " إلى " + nc + " — فرق النقد صار " + nd + (rcv ? " — وتغيّرت عهدة المستلم تبعاً لذلك" : "") });
          d.items = items.slice(0, 200); await writeDoc(env, "diag", "alerts", d);
        } catch (e) { }
        return json({ ok: true, cashDiff: nd, locked: nd > -0.01, received: !!rcv });
      }
      /* owner 20 Dec: prepaid customers — everybody signed in gets the names (the receipt picker); the owner also gets balances and movements */
      if (p === "/api/pp/state" && req.method === "GET") {
        if (!me) return json({ ok: false }, 401);
        const pc = await ppCredit(env); if (!me.owner) return json({ ok: true, names: pc.names });
        const mv = {}; for (const n of pc.names) mv[n] = [];
        try { const r = (await env.DB.prepare("SELECT col, data FROM docs WHERE col>='months/' AND col<'months0' AND col LIKE 'months/%/receipts' AND json_extract(data,'$.type')='شحن رصيد'").all()).results || []; for (const x of r) { let v; try { v = JSON.parse(x.data); } catch (e) { continue; } const n = String(v.name || "").replace(/\s+/g, " ").trim(); if (!mv[n] || v.deleted) continue; mv[n].push({ k: "شحن", d: String(v.date || ""), at: +v.at || 0, a: posR2(+v.amount || 0) }); } } catch (e) { }
        try { for (const n of pc.names) { const r = (await env.DB.prepare("SELECT col, data FROM docs WHERE col>='posinv/' AND col<'posinv0' AND json_extract(data,'$.cust')=? AND json_extract(data,'$.aj') IS NOT NULL").bind(n).all()).results || []; for (const x of r) { let v; try { v = JSON.parse(x.data); } catch (e) { continue; } mv[n].push({ k: v.kind === "ret" ? "مرتجع" : "فاتورة", d: String(x.col).slice(7), at: +v.at || 0, no: v.no || null, a: -posR2(+v.aj || 0) }); } } } catch (e) { }
        return json({ ok: true, names: pc.names, list: pc.names.map(n => ({ n, bal: pc.cr[n] || 0, mv: mv[n].sort((a, b) => b.at - a.at).slice(0, 30) })) });
      }
      if ((p === "/api/rewcheck" || p === "/api/rewold") && req.method === "POST") {
        /* owner 1 Dec: server-side PIN check (the stored hash never leaves the server); wrong tries are limited per employee */
        if (!me) return json({ ok: false }, 401);
        const o = await req.json().catch(() => ({})), emp = String(o.emp || "").slice(0, 60), hh = String(o.h || "").slice(0, 200);
        if (!emp || !hh) return json({ ok: false }, 400);
        const bk = "rewbad:" + emp, br = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(bk).first(); let bd = { n: 0, until: 0 }; try { if (br) bd = JSON.parse(br.v); } catch (e) { }
        if (bd.until > Date.now()) return json({ ok: false, locked: 1 }, 429);
        const rows = ((await env.DB.prepare("SELECT col,id,data FROM docs WHERE col IN ('rewards','rewreg')").all()).results || []);
        let pinH = "", regH = "", olds = [];
        for (const r of rows) { let d; try { d = JSON.parse(r.data); } catch (e) { continue; } if (r.col === "rewards" && r.id.indexOf("pin_") === 0 && rewDec(r.id.slice(4)) === emp) pinH = d.h || ""; else if (r.col === "rewreg" && rewDec(r.id) === emp) regH = d.h || ""; else if (r.col === "rewards" && r.id.indexOf("oldp_") === 0 && rewDec(r.id.slice(5)) === emp) olds = d.hs || []; }
        const cur = pinH || regH;
        if (p === "/api/rewold") { const ok2 = "rewbadold:" + emp, or = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(ok2).first(); let c = 0; try { if (or) { const z = JSON.parse(or.v); if (Date.now() - (z.at || 0) < 36e5) c = z.n || 0; } } catch (e) { } if (c >= 30) return json({ used: false }); await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(ok2, JSON.stringify({ n: c + 1, at: c ? (JSON.parse(or.v).at || Date.now()) : Date.now() })).run(); return json({ used: olds.includes(hh) }); }
        if (cur && cur === hh) {
          await env.DB.batch([env.DB.prepare("DELETE FROM meta WHERE k=?").bind(bk), env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind("rews:" + me.sh, JSON.stringify({ emp, at: Date.now() }))]);
          return json({ ok: true });
        }
        bd.n++; if (bd.n >= 8) { bd = { n: 0, until: Date.now() + 10 * 60000 }; }
        await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(bk, JSON.stringify(bd)).run();
        return json({ ok: false });
      }
      if (p === "/api/db" && req.method === "POST") {
        const o = await req.json();
        try { const rr = await dbOp(env, me, o); try { const s = JSON.stringify(o); if (ctx && (s.includes("slPending") || s.includes("slreq"))) ctx.waitUntil(slNow(env)); if (ctx && s.includes('"add":true') && s.includes("slq")) ctx.waitUntil(posSyncSlq(env)); } catch (e) {} return json({ ok: true, r: rr }); } catch (e) { const m = String(e && e.message || e); return json({ ok: false, code: m === "invalid_argument" ? "invalid_argument" : "unavailable", err: m }, 400); }
      }
      if (p === "/api/changes") {
        const since = +q.get("since") || 0, now = Date.now();
        const a = (await env.DB.prepare("SELECT col,id,at FROM docs WHERE at>? ORDER BY at LIMIT 3000").bind(since).all()).results || [];
        const d = (await env.DB.prepare("SELECT col,id,at FROM dels WHERE at>? ORDER BY at LIMIT 3000").bind(since).all()).results || [];
        return json({ ok: true, now, full: a.length >= 3000 || d.length >= 3000, ch: a.concat(d).filter(x => canRead(me, x.col)).map(x => [x.col, x.id, x.at]) });
      }
      if (p.startsWith("/_blob/")) { const r = await getAsset(env, decodeURIComponent(p.slice(7))); return r || new Response("not found", { status: 404 }); }
      if (p === "/api/asset" && req.method === "PUT") {
        const buf = await req.arrayBuffer(); if (!buf.byteLength) return json({ ok: false, err: "empty" }, 400);
        if (buf.byteLength > 20 * 1048576) return json({ ok: false, err: "too_big" }, 413);
        return json({ ok: true, r: await putAsset(env, "d" + Date.now().toString(36) + rnd().slice(0, 10), buf, req.headers.get("Content-Type")) });
      }
      if (p === "/api/assets") {
        const r = (await env.DB.prepare("SELECT id,mime,size FROM assets ORDER BY at").all()).results || [];
        const tot = r.reduce((s, x) => s + (+x.size || 0), 0);
        return json({ ok: true, assets: r.map(x => ({ id: x.id, url: "/_blob/" + x.id, sizeBytes: x.size, contentType: x.mime })), usage: { bytes: tot, maxBytes: 3 * PART_MAX } });
      }
      if (p === "/api/asset/delete" && req.method === "POST") {
        if (!me.owner) return json({ ok: false }, 403);
        const o = await req.json(), id = String(o.id || ""), a = await env.DB.prepare("SELECT part FROM assets WHERE id=?").bind(id).first();
        if (a) { await part(env, a.part).prepare("DELETE FROM blobs WHERE id=?").bind(id).run(); await env.DB.prepare("DELETE FROM assets WHERE id=?").bind(id).run(); }
        return json({ ok: true });
      }
      if (p === "/api/sample" && req.method === "POST") {
        const o = await req.json().catch(() => null); if (!o || typeof o.prompt !== "string") return json({ ok: false, code: "invalid_argument", err: "prompt" }, 400);
        const tr = [], t0 = Date.now(), slog = async (ok) => { try { const k = "samp_log", x = await env.DB.prepare("SELECT v FROM meta WHERE k=?").bind(k).first(); const a = x ? JSON.parse(x.v) : []; a.push({ at: t0, ms: Date.now() - t0, n: (o.images || []).length, kb: Math.round((o.images || []).reduce((s, i) => s + String(i && i.b64 || "").length, 0) * 0.75 / 1024), tier: o.tier || "", ok, tr }); await env.DB.prepare("INSERT OR REPLACE INTO meta (k,v) VALUES (?,?)").bind(k, JSON.stringify(a.slice(-40))).run(); } catch (e) { } };
        try { const r = await gemRead(env, o.prompt, Array.isArray(o.images) ? o.images : [], !!o.json, true, (o.tier === "deep" || o.tier === "fast") ? o.tier : false, tr); await gemStat(env, true); await slog(true); return json({ ok: true, ...r, ms: Date.now() - t0 }); }
        catch (e) { await slog(false); await gemStat(env, false, e && e.message); const c = e && e.code || "unavailable"; return json({ ok: false, code: c, err: String(e && e.message || e).slice(0, 200) }, c === "rate_limited" ? 429 : 502); }
      }
      return json({ ok: false, err: "not_found" }, 404);
    } catch (e) {
      return json({ ok: false, err: String(e && e.message || e) }, 500);
    }
  }
};
