// فحص الاستماع بلا نت على محرّك سفاري (WebKit) بهوية آيفون
import { webkit, devices } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const ROOT=process.cwd(); const MT={'.html':'text/html; charset=utf-8','.js':'application/javascript','.json':'application/json','.woff2':'font/woff2','.mp3':'audio/mpeg','.css':'text/css','.wasm':'application/wasm'};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end('nf');return}r.writeHead(200,{'content-type':MT[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(8080);
const U='http://localhost:8080/itqan/rec/index.html#m=tlq&g=0&qr=mt&rep=2&r=82:9-10&n=x';
const txt=async pg=>(await pg.evaluate(()=>document.body.innerText.replace(/\n/g,' | '))).slice(-170);
const res={};
async function run(name,offlineBeforeClick,blockNet){
  const b=await webkit.launch(); const ctx=await b.newContext({...devices['iPhone 14']});
  const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(String(e).slice(0,150)));
  const reqs=[]; pg.on('request',q=>{if(/\.mp3/.test(q.url()))reqs.push(q.url().slice(0,60))});
  await pg.goto(U,{waitUntil:'load'}); 
  let keys=[]; for(let i=0;i<30;i++){await pg.waitForTimeout(1000);keys=await pg.evaluate(async()=>{try{const c=await caches.open('itq-ext');return (await c.keys()).map(r=>r.url.slice(-12))}catch(e){return ['ERR '+e.message]}});if(keys.length>=2)break}
  await pg.waitForTimeout(1500);
  if(blockNet)await ctx.route('**/*.mp3',r=>r.abort());
  if(offlineBeforeClick)await ctx.setOffline(true);
  const online=await pg.evaluate(()=>navigator.onLine);
  await pg.click('#go'); const seen=[]; let src='';
  for(let i=0;i<45;i++){await pg.waitForTimeout(1000);const t=await txt(pg);const m=/الآية (\d) من 2/.exec(t);const r=/(\d) \/ 2/.exec(t);const k=(r?r[1]:'?')+':'+(m?m[1]:'?');if(seen[seen.length-1]!==k)seen.push(k);src=await pg.evaluate(()=>window.__auSrc||'');if(/تعذّر|بطيء/.test(t)){seen.push('FAILMSG');break}if(seen.includes('2:2'))break}
  res[name]={ua:(await pg.evaluate(()=>navigator.userAgent)).slice(0,60),cached:keys,onLine:online,src,progress:seen.join(' > '),mp3req_after:reqs.length,errs,tail:await txt(pg)};
  await b.close();
}
await run('A_online',false,false);
await run('B_offline',true,false);
await run('C_net_fails_but_onLine_true',false,true);
console.log('RESULT '+JSON.stringify(res,null,1));
const ok=Object.values(res).every(x=>/2:2/.test(x.progress)||/2:1/.test(x.progress));
process.exit(ok?0:1);
