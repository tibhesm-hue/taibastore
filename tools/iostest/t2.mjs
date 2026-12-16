// فحص على محرّك سفاري (WebKit) بهوية آيفون: الاستماع لتسجيلات الطلاب (لا يرجع المقطع لأوله إذا بُنيت الشاشة)، ومنع التقديم، ونغمة الرنين
// يشغّل صفحة استذكار من ملفات المستودع نفسها، والخادم وهمي داخل الفحص (لا يلمس الخادم الحقيقي ولا بيانات أحد)
import { webkit, chromium, devices } from 'playwright';
import fs from 'fs'; import path from 'path';
const ROOT = process.cwd();
const MT = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript', '.json': 'application/json; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
function wav(sec, hz) {
  const sr = 16000, n = sr * sec, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin(2 * Math.PI * hz * i / sr)), 44 + i * 2);
  return b;
}
if (process.argv.includes('--gen')) { fs.writeFileSync('/tmp/t40.wav', wav(40, 440)); console.log('wav written'); process.exit(0); }
const AUD = { short: { b: wav(6, 330), ct: 'audio/wav' }, long: { b: wav(40, 440), ct: 'audio/wav' } };
if (fs.existsSync('/tmp/t40.m4a')) AUD.m4a = { b: fs.readFileSync('/tmp/t40.m4a'), ct: 'audio/mp4' };
const S = { mode: 'range', reqs: [], mock: {}, calls: [], uperr: [] };
const H = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
async function site(route) {
  const u = new URL(route.request().url()); const p = decodeURIComponent(u.pathname);
  if (!p.startsWith('/taibastore/')) return route.fulfill({ status: 404, body: 'no' });
  let f = path.join(ROOT, p.slice('/taibastore/'.length)); if (p.endsWith('/')) f = path.join(f, 'index.html');
  const ext = path.extname(f).toLowerCase();
  if (ext === '.wasm' || ext === '.onnx' || /\/rec\/(mo|tw|m|ty|gh|qu)\/|ref-v3\.json/.test(p)) return route.fulfill({ status: 404, body: 'skip' });
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return route.fulfill({ status: 404, body: 'nf' });
  return route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MT[ext] || 'application/octet-stream', 'cache-control': 'no-store' } });
}
async function api(route) {
  const rq = route.request(), u = new URL(rq.url()), a = u.searchParams.get('it') || '';
  if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: H });
  if (a === 'tjaud') {
    const x = u.searchParams.get('x') || 'long', A = AUD[x] || AUD.long, rg = rq.headers()['range'] || '';
    const h = { 'content-type': A.ct, 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
    const m = /bytes=(\d*)-(\d*)/.exec(rg);
    if (S.mode === 'range' && m) {
      const s = m[1] === '' ? Math.max(0, A.b.length - (+m[2])) : +m[1], e = (m[1] === '' || m[2] === '') ? A.b.length - 1 : Math.min(+m[2], A.b.length - 1);
      if (s >= A.b.length) { S.reqs.push(x + ' ' + rg + ' -> 416'); return route.fulfill({ status: 416, headers: { ...h, 'content-range': 'bytes */' + A.b.length }, body: '' }); }
      S.reqs.push(x + ' ' + rg + ' -> 206');
      return route.fulfill({ status: 206, headers: { ...h, 'accept-ranges': 'bytes', 'content-range': `bytes ${s}-${e}/${A.b.length}`, 'content-length': String(e - s + 1) }, body: A.b.subarray(s, e + 1) });
    }
    S.reqs.push(x + ' ' + (rg || 'no-range') + ' -> 200');
    return route.fulfill({ status: 200, headers: S.mode === 'range' ? { ...h, 'accept-ranges': 'bytes', 'content-length': String(A.b.length) } : h, body: A.b });
  }
  let body = {}; try { body = JSON.parse(rq.postData() || '{}'); } catch (e) { }
  S.calls.push(a);
  if (!a) return route.fulfill({ status: 200, headers: H, body: JSON.stringify({ ok: true, itq: true, au: true, v: 15 }) });
  if (a === 'uperr') { S.uperr.push(String(body.msg || '').slice(0, 120)); return route.fulfill({ status: 200, headers: H, body: '{"ok":true}' }); }
  if (a === 'upi' || a === 'kuse') return route.fulfill({ status: 200, headers: H, body: '{"ok":true}' });
  if (S.fn) { const r2 = S.fn(a, body); if (r2 !== undefined) return route.fulfill({ status: 200, headers: H, body: JSON.stringify(r2) }); }
  const r = S.mock[a];
  return route.fulfill({ status: 200, headers: H, body: JSON.stringify(r !== undefined ? r : { ok: false, err: 'mock' }) });
}
const ENGINE = process.argv.includes('--chromium') ? chromium : webkit;
const URL0 = 'https://tibhesm-hue.github.io/taibastore/itqan/index.html';
async function make(b) {
  const dv = { ...devices['iPhone 14'] }; if (ENGINE === chromium) delete dv.defaultBrowserType;
  const ctx = await b.newContext({ ...dv, locale: 'ar-SA', serviceWorkers: 'block' });
  await ctx.route('**/*', r => r.abort()); await ctx.route('https://tibhesm-hue.github.io/**', site); await ctx.route('https://itqan.w-f-almateq.workers.dev/**', api);
  await ctx.addInitScript("try{localStorage.setItem('itqAuth',JSON.stringify({e:'t@x.co',h:'abc'}));localStorage.setItem('itqchok|t@x.co','1')}catch(e){}");
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  open.add(ctx); await pg.goto(URL0, { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(5000);
  return { ctx, pg, errs };
}
const SETUP = `(x)=>{var TD=todayStr();ILS.rows=[{sid:"s08",nm:"وتين",d:TD,kd:"day",at:Date.now(),it:[{p:"r",n:1,u:"?it=tjaud&x=short",du:6,g:null,pc:95},{p:"p",n:1,u:"?it=tjaud&x="+x,du:40,g:null,pc:90}]}];ILS.at=Date.now();ILS.busy=0;
 var v=document.getElementById("view"),d=Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML");window.__inj=0;
 Object.defineProperty(v,"innerHTML",{configurable:true,get:function(){return d.get.call(this)},set:function(h){var q="";try{ILS.at=Date.now();q=ilBox("وتين")}catch(e){q="ERR "+e.message}window.__inj++;d.set.call(this,h+'<div id="tbox">'+q+'</div>')}});
 render();window.__sk=0;window.__ev=[];document.addEventListener("seeking",function(e){if(e.target&&e.target.getAttribute&&e.target.getAttribute("data-ilp"))window.__sk++},true);
 ["error","stalled","waiting","ended","pause"].forEach(function(n){document.addEventListener(n,function(e){if(e.target&&e.target.getAttribute&&e.target.getAttribute("data-ilp"))window.__ev.push(n+"@"+(Math.round(e.target.currentTime*10)/10))},true)});
 return document.getElementById("tbox").innerText.replace(/\\s+/g," ").slice(0,90)}`;
const ST = `()=>{var A=document.querySelectorAll('#tbox audio[data-ilp]'),a=A[A.length-1];if(!a)return {none:1};var u=a.__ui;return {same:a.__mark===1,paused:a.paused,t:Math.round(a.currentTime*10)/10,dur:isFinite(a.duration)?Math.round(a.duration*10)/10:String(a.duration),rs:a.readyState,err:a.error?a.error.code:0,ui:u?u.t.textContent+' '+u.b.textContent:'no-ui',sk:window.__sk,ev:(window.__ev||[]).slice(-4).join(',')}}`;
const MARK = `()=>{var A=document.querySelectorAll('#tbox audio[data-ilp]');A[A.length-1].__mark=1}`;
const BTN = '#tbox audio[data-ilp] + div > button';
const res = {};
const ev = (pg, fn, arg) => pg.evaluate('(' + fn + ')(' + (arg === undefined ? '' : JSON.stringify(arg)) + ')');
const open = new Set();
const ONLY = (process.argv.find(x => x.startsWith('--only=')) || '').slice(7);
async function T(name, fn) { if (ONLY && !name.startsWith(ONLY)) return; const t0 = Date.now(); try { res[name] = await fn(); } catch (e) { res[name] = { FAILED: String(e && e.message || e).slice(0, 300) }; } for (const c of open) { try { await c.close(); } catch (e) { } } open.clear(); res[name] = { ...(res[name] || {}), sec: Math.round((Date.now() - t0) / 1000) }; console.log('DONE ' + name + ' ' + JSON.stringify(res[name])); }
const b = await ENGINE.launch();
async function listenPage(x) { S.mock = { tjgr: { ok: true }, tjals: { ok: true, rows: [] } }; S.reqs = []; const o = await make(b); o.box = await ev(o.pg, SETUP, x || 'long'); await o.pg.waitForTimeout(700); return o; }
await T('info', async () => { const o = await make(b); const r = await o.pg.evaluate(() => ({ ua: navigator.userAgent.slice(0, 140), ver: (document.body.innerText.match(/ن\d{3}/) || [''])[0], vib: typeof navigator.vibrate, push: 'PushManager' in window, notif: 'Notification' in window, ach: !!window.ITQACH, ch: !!(window.ITQCH && ITQCH.sendSafe), cl: !!window.ITQCL })); r.errs = o.errs.slice(0, 5); await o.ctx.close(); return r; });
for (const mode of ['range', 'full']) {
  for (const x of Object.keys(AUD).filter(k => k !== 'short')) {
    await T('play_' + x + '_' + mode, async () => {
      S.mode = mode; const o = await listenPage(x), pg = o.pg, tl = [];
      await pg.locator(BTN).last().click();
      for (let i = 0; i < 9; i++) { await pg.waitForTimeout(1000); const s = await ev(pg, ST); tl.push(s.t); }
      const s9 = await ev(pg, ST);
      // توقف مؤقت ثم إكمال: هل يكمل من مكانه؟
      await pg.locator(BTN).last().click(); await pg.waitForTimeout(600); const p1 = await ev(pg, ST);
      await pg.locator(BTN).last().click(); await pg.waitForTimeout(2000); const p2 = await ev(pg, ST);
      // رجوع للخلف ثانيتين (داخل ما سُمع): هل ينفّذه المتصفح أم يرجع للصفر؟
      const rw = await ev(pg, `()=>{var A=document.querySelectorAll('#tbox audio[data-ilp]'),a=A[A.length-1],t0=a.currentTime;a.currentTime=Math.max(0,t0-2);return new Promise(function(r){setTimeout(function(){r({from:Math.round(t0*10)/10,to:Math.round(a.currentTime*10)/10,paused:a.paused,seekable:a.seekable&&a.seekable.length?Math.round(a.seekable.end(0)*10)/10:0})},1500)})}`);
      const out = { box: o.box, timeline: tl.join(' '), at9: s9, pause: p1, resume: p2, rewind2s: rw, reqs: S.reqs.slice(0, 14), nreq: S.reqs.length, errs: o.errs.slice(0, 3) };
      await o.ctx.close(); return out;
    });
  }
}
S.mode = 'range';
await T('L1_background_rebuild_while_playing', async () => { const o = await listenPage(), pg = o.pg; await pg.locator(BTN).last().click(); await pg.waitForTimeout(3000); await ev(pg, MARK); const s0 = await ev(pg, ST); await ev(pg, '()=>{offMark(1);setTimeout(function(){offBack()},0)}'); await pg.waitForTimeout(800); const s1 = await ev(pg, ST); await pg.waitForTimeout(2000); const s2 = await ev(pg, ST); const r = { before: s0, after: s1, later: s2, deferred: await ev(pg, '()=>window.__rdef||0'), errs: o.errs.slice(0, 3) }; await o.ctx.close(); return r; });
await T('L2_rebuild_after_tap_keeps_same_clip', async () => { const o = await listenPage(), pg = o.pg; await pg.locator(BTN).last().click(); await pg.waitForTimeout(3000); await ev(pg, MARK); await ev(pg, `()=>{var x=document.createElement('button');x.id='tnav';x.textContent='x';x.style.cssText='position:fixed;top:60px;left:0;z-index:99999;padding:14px';x.onclick=function(){setTimeout(function(){render()},900)};document.body.appendChild(x)}`); const s0 = await ev(pg, ST); await pg.locator('#tnav').click(); await pg.waitForTimeout(1500); const s1 = await ev(pg, ST); await pg.waitForTimeout(2000); const s2 = await ev(pg, ST); const r = { before: s0, after: s1, later: s2, kept: await ev(pg, '()=>window.__rkeep||0'), rebuilds: await ev(pg, '()=>window.__inj'), errs: o.errs.slice(0, 3) }; await o.ctx.close(); return r; });
await T('L3_paused_in_middle_then_rebuild', async () => { const o = await listenPage(), pg = o.pg; await pg.locator(BTN).last().click(); await pg.waitForTimeout(3500); await ev(pg, MARK); await pg.locator(BTN).last().click(); await pg.waitForTimeout(500); const s0 = await ev(pg, ST); await ev(pg, '()=>{setTimeout(function(){render()},0)}'); await pg.waitForTimeout(600); const s1 = await ev(pg, ST); await pg.locator(BTN).last().click(); await pg.waitForTimeout(2000); const s2 = await ev(pg, ST); const r = { paused: s0, afterRebuild: s1, playAgain: s2, errs: o.errs.slice(0, 3) }; await o.ctx.close(); return r; });
await T('L4_jump_forward_refused', async () => { const o = await listenPage(), pg = o.pg; await pg.locator(BTN).last().click(); await pg.waitForTimeout(3500); const r = await ev(pg, `()=>{var A=document.querySelectorAll('#tbox audio[data-ilp]'),a=A[A.length-1];var t0=a.currentTime;a.currentTime=30;return new Promise(function(res){setTimeout(function(){var n=a.parentNode.querySelector('.anote');res({before:Math.round(t0*10)/10,after:Math.round(a.currentTime*10)/10,note:n?n.textContent:''})},1200)})}`); await o.ctx.close(); return r; });
await T('L5_hear_to_end_then_grade', async () => { const o = await listenPage(), pg = o.pg; const bt = `()=>{var b=document.querySelector('#tbox button[data-ilg]');return {disabled:b?b.disabled:null,heard:/سُمع/.test(document.getElementById('tbox').innerText)}}`; const a0 = await ev(pg, bt); await pg.locator(BTN).first().click(); await pg.waitForTimeout(8500); const a1 = await ev(pg, bt); await pg.locator('#tbox button[data-ilg]').first().click(); await pg.waitForTimeout(1500); const r = { before: a0, afterHearing: a1, afterGrade: await ev(pg, `()=>/ممتاز \\(3\\)/.test(document.getElementById('tbox').innerText)`), tjgr: S.calls.filter(x => x === 'tjgr').length, errs: o.errs.slice(0, 3) }; await o.ctx.close(); return r; });
// نغمة الرنين: بلا أي لمسة قبل الاتصال، ثم بعد لمسة واحدة في البرنامج
const RS = `()=>{var A=[].filter.call(document.querySelectorAll('audio'),function(a){return /^data:audio\\/wav/.test(a.src)});var a=A[0];return a?{n:A.length,paused:a.paused,muted:a.muted,t:Math.round(a.currentTime*100)/100,dur:Math.round(a.duration*100)/100,rs:a.readyState,err:a.error?a.error.code:0}:{n:0}}`;
for (const touch of [false, true]) {
  await T('ring_' + (touch ? 'after_one_touch' : 'no_touch_yet'), async () => {
    S.mock = { clpoll: { ok: true, c: null } }; S.uperr = []; const o = await make(b), pg = o.pg;
    if (touch) { try { await pg.touchscreen.tap(200, 300); } catch (e) { await pg.mouse.click(200, 300); } await pg.waitForTimeout(700); }
    const pre = await ev(pg, RS);
    S.mock.clpoll = { ok: true, c: { id: 'c1', fn: 'معلمة حلقة إيمان', k: 'd', of: 'v=0' } }; S.mock.clget = { ok: true, st: 'ring' };
    let shown = false; for (let i = 0; i < 16 && !shown; i++) { await pg.waitForTimeout(500); shown = await pg.evaluate(() => /تتصل بك|يتصل بك/.test(document.body.innerText)); }
    S.mock.clpoll = { ok: true, c: null };
    await pg.waitForTimeout(1900); const s1 = await ev(pg, RS); await pg.waitForTimeout(1000); const s2 = await ev(pg, RS);
    const lg = S.uperr.filter(m => /^ring/.test(m));
    let after = null; try { await pg.locator('[data-clr]').click({ timeout: 4000 }); await pg.waitForTimeout(700); after = await ev(pg, RS); } catch (e) { after = { clickErr: String(e.message).slice(0, 80) }; }
    const r = { before: pre, callScreen: shown, ringing1: s1, ringing2: s2, log: lg, afterReject: after, errs: o.errs.slice(0, 3) }; await o.ctx.close(); return r;
  });
}

// المحادثات بالتصميم الجديد: القائمة، داخل المحادثة، الكتابة والإرسال، ومقاسات الشاشة
await T('chat_new_design', async () => {
  const NOW = Date.now(), M = (i, nm, rl, gd, t, me, mins, im) => ({ id: i, nm, rl, gd, t, at: NOW - 60000 * mins, me: me ? 1 : 0, ...(im ? { img: im } : {}) });
  const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const base = [M(31, 'مشرفة مجمع آمنة', 'c', 'f', 'السلام عليكم، موعد اختبار الأسبوع يوم الخميس بإذن الله', 0, 1560), M(32, 'وتين', '', '', 'وعليكم السلام، إن شاء الله', 0, 1500), M(33, 'محمد', '', 'm', 'متى يبدأ الاختبار؟', 1, 1440), M(42, 'سعد', '', 'm', 'ما شاء الله تبارك الله', 0, 30), M(43, 'معلمة حلقة إيمان', 't', 'f', 'بارك الله فيكم، لا تنسوا مراجعة اليوم', 0, 22), M(44, 'محمد', '', 'm', 'إن شاء الله يا أستاذة', 1, 20), M(45, 'عبدالرحمن', '', 'm', 'تم إرسال الإنجاز ✅', 0, 3)];
  for (let i = 0; i < 30; i++) base.unshift(M(1 + i, 'طالب ' + (i % 5), '', 'm', 'رسالة قديمة رقم ' + i, i % 6 === 0, 3000 - i));
  const extra = [], sent = [];
  S.fn = (a, body) => {
    if (a === 'chls') return { ok: true, now: NOW, L: [{ g: 'TJM', n: 'المتنافسين', uc: 3, mx: 45, k: 'c', lt: { nm: 'عبدالرحمن', t: 'تم إرسال الإنجاز ✅', at: NOW - 180000 } }, { g: 'SPGTC2', n: 'حلقة إيمان', uc: 0, mx: 20, k: 'h', lt: { nm: 'معلمة الحلقة', t: 'موعدنا بعد العصر', at: NOW - 3600000 * 3 } }, { g: 'DM0A48A6BD80', n: 'معلمة حلقة إيمان', uc: 1, mx: 12, k: 'd', rl: 't', sub: 'حلقة إيمان', lt: { nm: '', t: '📷 صورة', at: NOW - 3600000 * 5 } }] };
    if (a === 'chget') { let Ms = base.concat(extra); const af = +body.af || 0; if (af) Ms = Ms.filter(m => m.id > af); return { ok: true, now: Date.now(), M: Ms, n: 'المتنافسين', tn: '', tg: '', mc: 12, mod: 0, lk: 0, mu: 0, rp: 0, my: { rl: '', nm: 'محمد', gd: 'm' }, cmp: 1, sub: '', rc: { 33: [11, 11], 44: [11, 6] }, tot: 11, on: 3, onok: 1, oat: NOW, ty: [] }; }
    if (a === 'chsend') { sent.push(body.t); const id = 900 + sent.length; extra.push(M(id, 'محمد', '', 'm', body.t || '', 1, 0)); return { ok: true, id, at: Date.now() }; }
    if (a === 'chty' || a === 'clpoll') return { ok: true };
    return undefined;
  };
  const o = await make(b), pg = o.pg, out = {};
  const GEO = `()=>{var f=document.querySelector('[data-chfr]'),v=document.getElementById('itqver').getBoundingClientRect(),n=document.getElementById('bnav').getBoundingClientRect(),r=f?f.getBoundingClientRect():null,c=document.getElementById('chin'),cr=c?c.getBoundingClientRect():null;return {verBottom:Math.round(v.bottom),frameTop:r?Math.round(r.top):null,frameBottom:r?Math.round(r.bottom):null,navTop:Math.round(n.top),boxBottom:cr?Math.round(cr.bottom):null,docW:document.documentElement.scrollWidth,vw:innerWidth,vh:innerHeight}}`;
  const shot = async n => { try { const buf = await pg.screenshot({ type: 'jpeg', quality: 50, scale: 'css' }); console.log('SHOT ' + n + ' ' + buf.toString('base64')); } catch (e) { console.log('SHOTERR ' + n + ' ' + String(e.message).slice(0, 80)); } };
  await ev(pg, `()=>ITQCH.open('*')`); await pg.waitForTimeout(2000);
  out.list = await ev(pg, `()=>[].map.call(document.querySelectorAll('[data-chfr] [data-chg]'),function(b){return b.innerText.replace(/\\s+/g,' ').slice(0,40)})`); out.listGeo = await ev(pg, GEO); await shot('list');
  await pg.locator('[data-chfr] [data-chg="TJM"]').click(); await pg.waitForTimeout(2500);
  out.chatGeo = await ev(pg, GEO);
  out.sides = await ev(pg, `()=>[].map.call(document.querySelectorAll('#chm [data-chm]'),function(d){var r=d.getBoundingClientRect();return d.getAttribute('data-chm')+(r.left<innerWidth-r.right?'L':'R')}).slice(-7).join(' ')`);
  out.atEnd = await ev(pg, `()=>{var m=document.getElementById('chm');return Math.round(m.scrollHeight-m.scrollTop-m.clientHeight)}`); await shot('chat');
  await pg.locator('#chta').click(); await pg.keyboard.type('محمد'); await pg.waitForTimeout(9000);
  out.afterPolls = await ev(pg, `()=>[document.getElementById('chta').value,document.activeElement&&document.activeElement.id]`);
  await pg.locator('[data-chs]').click(); await pg.waitForTimeout(1500); await pg.keyboard.type('سلام'); await pg.waitForTimeout(600); await pg.locator('[data-chs]').click(); await pg.waitForTimeout(3000);
  out.sent = sent.slice(); out.boxAfter = await ev(pg, `()=>[document.getElementById('chta').value,document.activeElement&&document.activeElement.id]`);
  out.lastBubble = await ev(pg, `()=>{var L=document.querySelectorAll('#chm [data-chm]');var l=L[L.length-1],c=document.getElementById('chin').getBoundingClientRect(),r=l.getBoundingClientRect();return {t:l.innerText.replace(/\\s+/g,' ').slice(0,30),visible:r.bottom<=c.top+1&&r.top>=0}}`);
  // قراءة القديم ثم وصول رسالة: لا يُسحب لآخر المحادثة
  // محاكاة سحب القارئ للأعلى بإصبعه (محرّك سفاري للجوال لا يدعم عجلة الفأرة في الفحص)
  await ev(pg, `()=>{var m=document.getElementById('chm');m.dispatchEvent(new Event('touchstart'));m.dispatchEvent(new Event('touchmove'));m.scrollTop=Math.max(0,m.scrollTop-900)}`); await pg.waitForTimeout(800);
  const s0 = await ev(pg, `()=>Math.round(document.getElementById('chm').scrollTop)`);
  extra.push(M(990, 'سعد', '', 'm', 'رسالة جديدة وأنا أقرأ القديم', 0, 0)); await pg.waitForTimeout(6500);
  out.readingOld = { before: s0, after: await ev(pg, `()=>Math.round(document.getElementById('chm').scrollTop)`), arrived: await ev(pg, `()=>!!document.querySelector('[data-chm="990"]')`) };
  // السهم يرجع للقائمة
  await pg.locator('#chbody [data-chbk]').click(); await pg.waitForTimeout(900);
  out.arrow = await ev(pg, `()=>[ITQCH.cur(),!!document.querySelector('[data-chnew]')]`);
  out.errs = o.errs.slice(0, 4); S.fn = null; await o.ctx.close(); return out;
});
await b.close();
console.log('RESULT ' + JSON.stringify(res, null, 1));
process.exit(0);
