/* v8: النطق بالصوت عند وصول التنبيه والصفحة مفتوحة. v7: + تنبيهات الصلاة (push). v6: + ملفات Tilawa (esm.sh وغيره) تُحفظ بلا نت. v5: + ملفات المطابقة بلا نت. v4: الصفحة تُجلب من الشبكة دائماً حتى يصل كل تحديث فوراً؛ وإذا تأخر النت أكثر من ثانية ونصف تُفتح آخر نسخة محفوظة بدل التعليق */
const C='itq-pages';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);/* v6 (10 Dec owner «حتى ما يحتاج نت وهو يقرأ»): مكتبة Tilawa ونموذجها وملفات تشغيله تُحفظ في الجوال أول مرة وتُقرأ منه بعدها، فتعمل القراءة الحية بلا نت */
  if(u.origin!==location.origin){if(/(^|\.)(esm\.sh|cdn\.jsdelivr\.net|unpkg\.com|huggingface\.co|hf\.co|tilawa\.dev)$/.test(u.hostname)&&!r.headers.get('range')){e.respondWith((async()=>{const c=await caches.open('itq-ext');const o=await c.match(r.url);if(o)return o;const res=await fetch(r);if(res&&(res.ok||res.type==='opaque'))try{await c.put(r.url,res.clone())}catch(x){}return res})())}return}
  /* v5 (6 Dec owner «تحمله بلا نت»): ملفات ترتيل ومكتبته ونصوص السور تُحفظ في الجوال وتُقرأ منه، فتعمل المطابقة بلا نت */
  if(/\/itqan\/rec\/(lib|m|q)\//.test(u.pathname)){e.respondWith((async()=>{const c=await caches.open('itq-dev');const k=u.origin+u.pathname;const o=await c.match(k);if(o)return o;const res=await fetch(r);if(res&&res.ok)try{await c.put(k,res.clone())}catch(x){}return res})());return}
  if(!(r.mode==='navigate'||/\.html$/.test(u.pathname)||u.pathname.endsWith('/')))return;
  const key=u.origin+u.pathname;
  e.respondWith((async()=>{
    const net=fetch(key+u.search,{cache:'no-store',credentials:'same-origin'}).then(res=>{if(res&&res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(key,cp)).catch(()=>{})}return res});
    let old=null;try{old=await caches.match(key)}catch(x){}
    if(!old)return net.catch(()=>fetch(r));
    /* 28 Nov: when the saved copy was shown because the net was slow, tell the page once the new one has arrived so it shows it without closing and reopening */
    const tag=x=>x&&x.headers?(x.headers.get('etag')||x.headers.get('last-modified')||''):'';
    return Promise.race([net.then(x=>(x&&x.ok)?{x,n:1}:{x:old,n:0}),new Promise(ok=>setTimeout(()=>ok({x:old,n:0}),1500))]).then(w=>{if(!w.n&&r.mode==='navigate'){const ot=tag(old);net.then(res=>{const nt=tag(res);if(res&&res.ok&&nt&&nt!==ot){const say=()=>self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>L.forEach(c=>{try{if(new URL(c.url).pathname===u.pathname)c.postMessage({t:'itq-new',v:nt})}catch(z){}})).catch(()=>{});setTimeout(say,900);setTimeout(say,3000);setTimeout(say,6000)}}).catch(()=>{})}return w.x}).catch(()=>old);
  })());
});
/* v7 (10 Dec owner «التنبيه يختار من الجوال»): تنبيه الصلاة من الخادم بصوت التنبيه الافتراضي في الجوال (يختاره المستخدم من إعدادات الإشعارات) */
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}e.waitUntil(self.clients.matchAll({type:'window'}).then(cs=>cs.forEach(c=>c.postMessage({itqSpeak:(d.t||'')+'. '+(d.b||'')}))).catch(()=>{}).then(()=>self.registration.showNotification(d.t||'استذكار',{body:d.b||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.g||'itqpr',renotify:true,vibrate:[300,120,300],lang:'ar',dir:'rtl'})))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{for(const c of L){if('focus' in c)return c.focus()}return self.clients.openWindow('./')}))});
