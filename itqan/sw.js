/* v4: الصفحة تُجلب من الشبكة دائماً حتى يصل كل تحديث فوراً؛ وإذا تأخر النت أكثر من ثانية ونصف تُفتح آخر نسخة محفوظة بدل التعليق */
const C='itq-pages';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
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
