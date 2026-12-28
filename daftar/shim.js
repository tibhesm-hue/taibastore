/* Daftar bridge: gives the ledger page the same `claude.use(...)` it has on Claude, backed by the shop's own server.
   db (get/set/update/delete/add/where/orderBy/limit/onSnapshot), assets, user, downloads. Live updates by polling /api/changes. */
(function(){
'use strict';
var ME=null,MEP=null;
/* 3 Dec: no request can hang for ever — a read gives up after 20 s and a write after 30 s with the usual «unavailable» error, so busy buttons come back and live updates never stop */
function api(path,body,method,ms){if(body&&body.op&&body.op!=='get'&&body.op!=='query')WR++;var ac=(typeof AbortController!=='undefined')?new AbortController():null,w=!!(body&&body.op&&body.op!=='get'&&body.op!=='query'),tm=ac?setTimeout(function(){try{ac.abort()}catch(e){}},ms||(w?30000:20000)):null;
 return fetch(path,{method:method||(body?'POST':'GET'),credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:ac?ac.signal:undefined}).then(function(r){if(r.status===401){location.replace('/');throw {code:'revoked',message:'login'}}return r.json().then(function(j){if(!j.ok)throw {code:j.code||'unavailable',message:j.err||'error'};return j})}).then(function(v){if(tm)clearTimeout(tm);return v},function(e){if(tm)clearTimeout(tm);if(e&&e.name==='AbortError')throw {code:'unavailable',message:'timeout'};throw e})}
/* 3 Dec: one failed /api/me at start no longer kills the session — it is asked again */
function me(){if(!MEP)MEP=api('/api/me',null,null,9000).then(function(j){ME=j;return j},function(e){MEP=null;throw e});return MEP}
function meTry(n){return me().catch(function(e){if(n<=0||(e&&e.code==='revoked'))throw e;return new Promise(function(r){setTimeout(r,n>1?700:1500)}).then(function(){return meTry(n-1)})})}
/* 3 Dec: a lost answer is not a lost save — when a set gets no answer (timeout / dropped connection) the document is read back, and if it is there as sent the save succeeded (no second copy by saving again) */
function lost(e){return !!e&&((typeof TypeError!=='undefined'&&e instanceof TypeError)||(e.code==='unavailable'&&e.message==='timeout'))}
function sameSent(got,sent){try{if(!got||typeof got!=='object')return false;for(var k in sent){if(JSON.stringify(got[k])!==JSON.stringify(sent[k]))return false}return true}catch(e){return false}}
function deepFreeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(var k in o)deepFreeze(o[k])}return o}
var META={fromCache:false,hasPendingWrites:false};
function docSnap(id,exists,data){var d=exists?deepFreeze(data):undefined;return {id:id,exists:!!exists,data:function(){return d},metadata:META}}
function segs(p){var s=String(p||'').split('/');if(s.some(function(x){return !x}))throw new TypeError('bad path: '+p);return s}
var SUBS=[];/* active listeners */
function notifyLocal(col,id){SUBS.forEach(function(s){if(s.col===col&&(s.kind==='q'||s.id===id))mark(s,id)});kick()}
function DocRef(path){var s=segs(path);if(s.length%2)throw new TypeError('document path needs an even number of segments: '+path);var col=s.slice(0,-1).join('/'),id=s[s.length-1];
 var ref={id:id,path:path,
  get:function(){return api('/api/db',{op:'get',path:path}).then(function(j){return docSnap(id,j.r.exists,j.r.data)})},
  set:function(data){return api('/api/db',{op:'set',path:path,data:data}).catch(function(e){if(!lost(e))throw e;return api('/api/db',{op:'get',path:path},null,12000).then(function(j){if(j.r.exists&&sameSent(j.r.data,data))return j;throw e},function(){throw e})}).then(function(){notifyLocal(col,id)})},
  update:function(data){return api('/api/db',{op:'update',path:path,data:data}).then(function(){notifyLocal(col,id)})},
  delete:function(){return api('/api/db',{op:'delete',path:path}).then(function(){notifyLocal(col,id)})},
  acquire:function(o){return Promise.resolve({acquired:true,version:1,expiresAt:new Date(Date.now()+((o&&o.ttlMs)||30000)).toISOString(),holder:o&&o.holder})},
  collection:function(p){return Coll(path+'/'+p)},
  onSnapshot:function(next,err){return sub({kind:'d',col:col,id:id,path:path,next:next,err:err})}};
 return ref}
function rid(){var a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',s='';var r=crypto.getRandomValues(new Uint8Array(20));for(var i=0;i<20;i++)s+=a[r[i]%62];return s}
function Query(col,spec){var q={
  where:function(f,op,v){return Query(col,{w:spec.w.concat([[f,op,v]]),o:spec.o,l:spec.l})},
  orderBy:function(f,dir){return Query(col,{w:spec.w,o:[f,dir||'asc'],l:spec.l})},
  limit:function(n){return Query(col,{w:spec.w,o:spec.o,l:n})},
  get:function(){return run(col,spec).then(function(L){return qSnap(L,null)})},
  onSnapshot:function(next,err){return sub({kind:'q',col:col,spec:spec,next:next,err:err})}};return q}
/* 28 Dec: several parts of the page ask for the same whole collection at the same moment (slq is 5 MB and was read four times on opening): one request serves them all */
var FLY={},WR=0;
function run(col,spec){var k=JSON.stringify([col,spec.w,spec.o,spec.l]),f=FLY[k];if(f&&f.w===WR&&Date.now()-f.t<1500)return f.p.then(function(L){return L.slice()});
 f=FLY[k]={t:Date.now(),w:WR,p:run0(col,spec)};var c=function(){if(FLY[k]===f)delete FLY[k]};f.p.then(c,c);return f.p}
function run0(col,spec){return api('/api/db',{op:'query',col:col,where:spec.w,orderBy:spec.o,limit:spec.l}).then(function(j){return j.r.docs})}
function qSnap(L,prev,only){var pm=prev?prev.order:[],pmap=prev?prev.map:Object.create(null),pidx=Object.create(null),map=Object.create(null),order=[],docs=[],ch=[],i;
 for(i=0;i<pm.length;i++)pidx[pm[i]]=i;
 L.forEach(function(x,i){var keep=pmap[x.id],raw,d;
  if(keep&&only&&!only[x.id]){raw=keep.raw;d=keep.snap}else{raw=JSON.stringify(x.data);d=(keep&&keep.raw===raw)?keep.snap:docSnap(x.id,true,x.data)}
  docs.push(d);map[x.id]={raw:raw,snap:d};order.push(x.id);var oi=pidx[x.id];
  if(oi===undefined)ch.push({type:'added',doc:d,oldIndex:-1,newIndex:i});else if(keep.snap!==d||oi!==i)ch.push({type:'modified',doc:d,oldIndex:oi,newIndex:i})});
 pm.forEach(function(id,oi){if(!map[id])ch.push({type:'removed',doc:pmap[id].snap,oldIndex:oi,newIndex:-1})});
 var snap={docs:docs,size:docs.length,empty:!docs.length,docChanges:function(){return ch},metadata:META};
 snap.__st={map:map,order:order};return snap}
function Coll(path){var s=segs(path);if(!(s.length%2))throw new TypeError('collection path needs an odd number of segments: '+path);var q=Query(path,{w:[],o:null,l:null});
 q.path=path;q.doc=function(id){return DocRef(path+'/'+(id||rid()))};q.add=function(data){var r=q.doc();return r.set(data).then(function(){return r})};return q}
/* ---- live updates ---- */
var SINCE=0,TIMER=null,BUSY=false,BUSYAT=0;
/* 3 Dec: a change to one document fetches that document only — not the whole collection again. A plain collection listener keeps its last list and patches it with the changed ids (up to 20 at once); anything else (a filter, an order, a limit, the merged collections, a burst, an error) falls back to the full read as before */
var INC_SKIP={slsales:1,slday:1,slcust:1,rewards:1,rewreg:1,rewack:1,paydel:1,salaf:1};
function plain(s){return s.kind==='q'&&!s.spec.w.length&&!s.spec.o&&!s.spec.l&&!INC_SKIP[s.col]}
function mark(s,id){if(!s.dirty){s.dirty=true;s.ids=(id!=null&&s.L)?Object.create(null):null}if(s.ids){if(id==null)s.ids=null;else s.ids[id]=1}}
function emit(s,L,only){var snap=qSnap(L,s.st,only),had=s.sent;s.L=L;s.st=snap.__st;if(had&&!snap.docChanges().length)return;s.sent=true;try{s.next(snap)}catch(e){setTimeout(function(){throw e})}}
function sub(s){s.dirty=true;s.ids=null;s.L=null;s.alive=true;s.last=null;SUBS.push(s);if(SUBS.length>600){s.alive=false;SUBS.pop();setTimeout(function(){if(s.err)s.err({code:'resource_exhausted',message:'too many listeners'})},0);return function(){}}kick();return function(){s.alive=false;var i=SUBS.indexOf(s);if(i>=0)SUBS.splice(i,1)}}
function refresh(s){if(s.kind==='d')return api('/api/db',{op:'get',path:s.path}).then(function(j){if(!s.alive)return;var raw=j.r.exists?JSON.stringify(j.r.data):null;if(s.sent&&s.last===raw)return;s.last=raw;s.sent=true;try{s.next(docSnap(s.id,j.r.exists,j.r.data))}catch(e){setTimeout(function(){throw e})}});
 var ids=s.ids,inc=(ids&&s.L&&plain(s))?Object.keys(ids):null;s.ids=null;
 if(inc&&inc.length&&inc.length<=20)return Promise.all(inc.map(function(id){return api('/api/db',{op:'get',path:s.col+'/'+id}).then(function(j){return {id:id,r:j.r}})})).then(function(R){if(!s.alive)return;
   var by=Object.create(null),seen=Object.create(null),L=[],add=0;R.forEach(function(x){by[x.id]=x.r});
   s.L.forEach(function(x){var r=by[x.id];if(r===undefined){L.push(x);return}seen[x.id]=1;if(r.exists)L.push({id:x.id,data:r.data})});
   R.forEach(function(x){if(!seen[x.id]&&x.r.exists){L.push({id:x.id,data:x.r.data});add++}});
   if(add)L.sort(function(a,b){return a.id<b.id?-1:a.id>b.id?1:0});
   emit(s,L,ids)});
 return run(s.col,s.spec).then(function(L){if(!s.alive)return;emit(s,L,null)})}
/* 3 Dec: the watchdog — a round that never ends (it cannot any more, every request has a time limit) would be dropped after 90 s instead of stopping live updates for the whole session */
function tick(){if(BUSY&&Date.now()-BUSYAT<90000)return;BUSY=true;BUSYAT=Date.now();var p=SINCE?api('/api/changes?since='+SINCE).then(function(j){SINCE=j.now-2000;if(j.full)SUBS.forEach(function(s){mark(s,null)});else j.ch.forEach(function(c){SUBS.forEach(function(s){if(s.col===c[0]&&(s.kind==='q'||s.id===c[1]))mark(s,c[1])})})}):api('/api/changes?since='+(Date.now()-1000)).then(function(j){SINCE=j.now-2000});
 p.then(function(){var L=SUBS.filter(function(s){return s.alive&&s.dirty});L.forEach(function(s){s.dirty=false});return Promise.all(L.map(function(s){return refresh(s).catch(function(){mark(s,null)})}))}).catch(function(){}).then(function(){BUSY=false})}
function kick(){setTimeout(tick,30)}
setInterval(function(){if(!document.hidden)tick()},4000);document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
var DB={doc:DocRef,collection:Coll};
/* ---- assets ---- */
var ASSETS={upload:function(blob){var ac=(typeof AbortController!=='undefined')?new AbortController():null,tm=ac?setTimeout(function(){try{ac.abort()}catch(e){}},90000):null;return fetch('/api/asset',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob,signal:ac?ac.signal:undefined}).then(function(r){return r.json()}).then(function(j){if(tm)clearTimeout(tm);if(!j.ok)throw {code:'upload_failed',message:j.err||'upload'};return j.r},function(e){if(tm)clearTimeout(tm);throw e})},
 list:function(){return api('/api/assets').then(function(j){return {assets:j.assets,usage:j.usage}})},
 delete:function(id){return api('/api/asset/delete',{id:id})}};
/* ---- user ---- */
var USER={isOwner:function(){return me().then(function(m){return !!m.owner})},id:function(){return me().then(function(m){return m.uid})},
 me:function(){return me().then(function(m){return {id:m.uid,name:m.name||m.email,email:m.email}})},
 profiles:function(ids){return me().then(function(m){var o={};(ids||[]).forEach(function(i){o[i]={name:i===m.uid?(m.name||m.email):'موظف'}});return o})},
 can:function(){return me().then(function(m){return true})},canEdit:function(){return me().then(function(m){return !!m.owner})}};
/* ---- downloads ---- */
var DOWN={save:function(o){try{var b=o.data instanceof Blob?o.data:new Blob([o.data]),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=o.filename||'file';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},4000);return Promise.resolve({saved:true})}catch(e){return Promise.reject({code:'failed',message:String(e)})}}};
var CAPS={db:DB,assets:ASSETS,user:USER,downloads:DOWN};
window.claude={use:function(n){if(!CAPS[n])return Promise.resolve(null);return meTry(2).then(function(){return CAPS[n]}).catch(function(){return null})}};
window.DAFTAR_SERVER=true;
})();
