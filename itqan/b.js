import {spWipe} from "./spt.js";
export async function B(X){const {rootR,rpOK,RK,SUP,a,all,canG,ck,code,cpOf,ctxG,ctxO,dH,db,e,fixP,gn,json,mine,nl,nm,no,o,oc,one,pack,pj,pj2,pn,pp,rankG,rankO,run,sid,tn}=X;
/* owner 27 Nov: a supervisor's halaqa/complex removal waits for the owner's approval */
const drqMk=async(ck2,ch,n)=>{const L=await all("SELECT k,v FROM itmeta WHERE k LIKE 'drq|%'");if(!L.some(r=>{const q=pj(r.v);return q.k==="g"&&q.c===ch&&q.ck===ck2})){const id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);const O=await one("SELECT n FROM ito WHERE o=?",oc);const bn=await one("SELECT d FROM itq WHERE e=?",e);let byn="";try{const D=JSON.parse(bn&&bn.d||"{}");byn=(D.t&&D.t.name)||(D.p&&D.p.name)||""}catch(z){}await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","drq|"+id,JSON.stringify({k:"g",ck:ck2,c:ch,n,on:O?O.n:"",by:e,byn,at:Date.now()}))}return json({ok:true,pend:1})};
const rootOfO=async o=>{const r=await one("SELECT o,par FROM ito WHERE o=?",o);return r?(r.par||r.o):""};
const scG=async sc=>{if(sc.startsWith("o:")){const X=sc.slice(2);return (await all("SELECT g FROM itg WHERE par=? OR par IN (SELECT o FROM ito WHERE par=?)",X,X)).map(x=>x.g)}if(sc.startsWith("t:"))return (await all("SELECT g FROM itg WHERE t=?",sc.slice(2))).map(x=>x.g);return []};
const scCan=async(sc,e)=>{if(sc.startsWith("o:")){const C=await ctxO(sc.slice(2));if(!C)return 0;const r=rankO(C,e);if(!rpOK(C.PA||C.O,"cmp",e))return 0;if(r>=3)return 2;if(r===2)return no(pj(C.O.perm).cmp)?0:2;return 0}if(sc==="t:"+e){const gs=await all("SELECT g FROM itg WHERE t=?",e);for(const G of gs){const C=await ctxG(G.g);if(rpOK(rootR(C),"cmp",e)&&(rankG(C,e)>=2||db(C,"cmp")))return 1}return 0}return 0};
const cGroups=d=>{const S=new Set();if(d.t==="h")(d.hs||[]).forEach(g=>S.add(g));else Object.keys(d.st||{}).forEach(k=>S.add(k.split("|")[0]));return [...S]};
const cVis=async e=>{const own=SUP.includes(e)?(await all("SELECT o,par FROM ito")):(await all("SELECT o,par FROM ito WHERE own=?",e)),R=new Set(own.map(x=>x.par||x.o)),tg=(await all("SELECT g,par FROM itg WHERE t=?",e)),me=await one("SELECT g,sid FROM itm WHERE e=?",e);
  const ownO=new Set(own.map(x=>x.o));for(const G of tg)if(G.par)R.add(await rootOfO(G.par));let mg=null;if(me){mg=await one("SELECT g,par FROM itg WHERE g=?",me.g);if(mg&&mg.par)R.add(await rootOfO(mg.par))}
  const rows=await all("SELECT * FROM itc WHERE root IN ("+([...R].map(()=>"?").join(",")||"''")+") OR root='' ORDER BY at",...R),out=[];
  for(const r of rows){const d=pj(r.d),gs=cGroups(d);let role=0;const ed=await scCan(r.sc,e);if(ed||r.sc==="t:"+e)role=3;
    if(!role&&r.sc.startsWith("o:")){const C=await ctxO(r.sc.slice(2));if(C&&rankO(C,e))role=3}
    const top=role===3?1:0;/* 2 Dec: صاحب الجمعية وحده يرى مكافآت المشرفات */
    if(!role){for(const g of gs){const G=await one("SELECT t,par FROM itg WHERE g=?",g);if(!G)continue;if(G.t===e){role=2;break}if(G.par&&ownO.has(G.par)){role=3;break}if(G.par){const P=await one("SELECT ito.par par FROM itg JOIN ito ON ito.o=itg.par WHERE itg.g=?",g);if(P&&P.par&&ownO.has(P.par)){role=3;break}}}}
    if(!role&&me){if(d.t==="h"?gs.includes(me.g):!!(d.st||{})[me.g+"|"+me.sid])role=1}
    if(role)out.push({r,d,gs,role,top,mk:[...ownO],ed:(await scCan(r.sc,e))?1:0})}
  return {out,me}};
const cPack=async(V,e)=>{const res=[];for(const x of V.out){const d=JSON.parse(JSON.stringify(x.d));let gs=x.gs;const self=x.role===1&&no(d.vr);if(self&&V.me){if(d.t!=="h"){const k=V.me.g+"|"+V.me.sid,o={};o[k]=d.st[k];d.st=o}gs=[V.me.g]}
   const groups=[],members=[],kids={};for(const g of gs){const G=await one("SELECT g,n,par,tn,nl FROM itg WHERE g=?",g);if(!G)continue;groups.push({g:G.g,n:G.n,par:G.par||"",tn:G.tn||"",nl:JSON.stringify(pj2(G.nl).map(y=>({i:y.i,n:y.n})))});if(G.par&&!kids[G.par]){const K=await one("SELECT o,n,par FROM ito WHERE o=?",G.par);if(K&&K.par)kids[K.o]=K.n}
     for(const m of await all("SELECT g,sid,nm,hs,mk FROM itm WHERE g=?",g)){if(self&&V.me&&m.sid!==V.me.sid&&d.t!=="h")continue;members.push(m)}}
   let scn="";if(x.r.sc.startsWith("o:")){const O=await one("SELECT n FROM ito WHERE o=?",x.r.sc.slice(2));scn=O?O.n:""}else{const T=await one("SELECT tn FROM itg WHERE t=? LIMIT 1",x.r.sc.slice(2));scn=T?T.tn:""}
   res.push({c:x.r.c,sc:x.r.sc.startsWith("o:")?x.r.sc:"t",scn,role:x.role,top:x.top||0,mk:x.mk||[],ed:x.ed,d,groups,members,kids:Object.keys(kids).map(k=>({o:k,n:kids[k]})),me:V.me?V.me.g+"|"+V.me.sid:""})}return res};
if(a==="clist"){const V=await cVis(e);const L=await cPack(V,e);const so=String(o.sc||"");const can=so?(await scCan(so==="t"?"t:"+e:so,e)?1:0):0;return json({ok:true,list:L,can})}
if(a==="cset"){let sc=String(o.sc||"");if(sc==="t")sc="t:"+e;const d=o.d||{};const v=JSON.stringify(d);if(v.length>60000)return json({ok:false,err:"big"});let c=String(o.c||"").toUpperCase();
  if(c){const r=await one("SELECT sc FROM itc WHERE c=?",c);if(!r)return json({ok:false,err:"nocmp"});sc=r.sc}
  if(!await scCan(sc,e))return json({ok:false,err:"perm"});const ok=new Set(await scG(sc));if(cGroups(d).some(g=>!ok.has(g)))return json({ok:false,err:"scope"});
  const root=sc.startsWith("o:")?await rootOfO(sc.slice(2)):"";if(!c){c=await code("itc","c");await run("INSERT INTO itc (c,sc,root,d,at) VALUES (?,?,?,?,?)",c,sc,root,v,Date.now())}else await run("UPDATE itc SET d=? WHERE c=?",v,c);return json({ok:true,c})}
if(a==="cdel"){const c=String(o.c||"").toUpperCase(),r=await one("SELECT sc,d FROM itc WHERE c=?",c);if(!r)return json({ok:false,err:"nocmp"});if(!await scCan(r.sc,e))return json({ok:false,err:"perm"});if(o.cf!==1)return json({ok:false,err:"confirm"});if(!SUP.includes(e)){const dd=pj(r.d||"{}");return await drqMk("C",c,String(dd.n||dd.nm||c).slice(0,60))}const full=await one("SELECT * FROM itc WHERE c=?",c);await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","bak|cmp|"+c+"|"+Date.now(),JSON.stringify({row:full,at:Date.now(),by:e}));await run("DELETE FROM itc WHERE c=?",c);return json({ok:true})}
if(a==="cview"){const m=await one("SELECT g,sid FROM itm WHERE e=?",e);if(!m)return json({ok:false,err:"nogrp"});const G=await one("SELECT par FROM itg WHERE g=?",m.g);const CP=await cpOf(G&&G.par);if(!CP||!CP.cp||!CP.cp.on)return json({ok:false,err:"nocp"});const me=m.g+"|"+m.sid,ST=CP.cp.st||{};if(!ST[me])return json({ok:false,err:"notin"});const gs=await all("SELECT g,n,tn,par FROM itg WHERE par=? OR par IN (SELECT o FROM ito WHERE par=?)",CP.o,CP.o);const M=await all("SELECT g,sid,nm,hs,mk FROM itm WHERE g IN (SELECT g FROM itg WHERE par=? OR par IN (SELECT o FROM ito WHERE par=?))",CP.o,CP.o);const ks=await all("SELECT o,n,onm FROM ito WHERE par=?",CP.o);return json({ok:true,me,cp:CP.cp,groups:gs,members:M.filter(x=>ST[x.g+"|"+x.sid]),kids:ks})}

/* الجمعية والمجمع */
if(a==="onew"){const k=o.k==="a"?"a":"c",sub=k==="a"&&o.sub==="h"?"h":"c";if(!gn)return json({ok:false,err:"name"});const c=await code("ito","o");await run("INSERT INTO ito (o,k,par,own,onm,n,sub,perm,p,at) VALUES (?,?,'',?,?,?,?,'{}','',?)",c,k,e,pn,gn,k==="a"?sub:"h",Date.now());return json({ok:true,o:c,mine:await mine(e)})}
if(["okids","okdel","operm","otree","oplanall","oren","olb","ope","odel","ocp"].includes(a)){const C=await ctxO(oc);if(!C)return json({ok:false,err:"noorg"});const r=rankO(C,e);if(!r)return json({ok:false,err:"perm"});const O=C.O,kO=O.k==="a"&&O.sub!=="h";
 if(a==="ope"){const ch=String(o.c||"").toUpperCase(),pe=String(o.pe||"").trim().toLowerCase().slice(0,120);if(pe&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(pe))return json({ok:false,err:"email"});if(r<RK[dH(C)])return json({ok:false,err:"perm"});if(o.ck==="o"){const K=await one("SELECT o FROM ito WHERE o=? AND par=?",ch,O.o);if(!K)return json({ok:false,err:"noslot"});await run("UPDATE ito SET pe=? WHERE o=?",pe,ch)}else{const K=await one("SELECT g FROM itg WHERE g=? AND par=?",ch,O.o);if(!K)return json({ok:false,err:"noslot"});await run("UPDATE itg SET pe=? WHERE g=?",pe,ch)}return json({ok:true})}
 if(a==="odel"){if(O.par||O.own!==e)return json({ok:false,err:"perm"});/* 3 Dec owner: لا حذف إلا بموافقة مالك البرنامج، وبعد تأكيد، ومع نسخة احتياطية قابلة للاسترجاع */if(o.cf!==1)return json({ok:false,err:"confirm"});const ks=(await all("SELECT o FROM ito WHERE par=?",O.o)).map(x=>x.o),ps=[O.o].concat(ks);if(await one("SELECT e FROM itm WHERE g IN (SELECT g FROM itg WHERE par IN ("+ps.map(()=>"?").join(",")+"))",...ps))return json({ok:false,err:"used"});if(!SUP.includes(e))return await drqMk("R",O.o,O.n);const rr=await delTree({one,all,run},O.o,e,e);if(rr==="used")return json({ok:false,err:"used"});return json({ok:true,mine:await mine(e)})}
 if(a==="ocp"){if(r<3||O.par)return json({ok:false,err:"perm"});const v=JSON.stringify(o.cp||{});if(v.length>60000)return json({ok:false,err:"big"});await run("UPDATE ito SET cp=? WHERE o=?",v,O.o);return json({ok:true})}
 if(a==="olb"){if(r<3||O.par)return json({ok:false,err:"perm"});const L=o.lb||{},S={};for(const k of ["a","as","c","cs","h","hs","t","ts","s","ss"])if(L[k])S[k]=String(L[k]).trim().slice(0,30);await run("UPDATE ito SET lb=? WHERE o=?",JSON.stringify(S),O.o);return json({ok:true,lb:S})}
 if(a==="okids"){if(r<RK[dH(C)]||!rpOK(C.PA||C.O,kO?"addC":"addH",e))return json({ok:false,err:"perm"});let L=[];try{L=JSON.parse(String(o.names||"[]"))}catch(x){}L=L.map(x=>String(x).trim().slice(0,80)).filter(Boolean).slice(0,100);for(const n of L){if(kO){const c=await code("ito","o");await run("INSERT INTO ito (o,k,par,own,onm,n,sub,perm,p,at) VALUES (?,'c',?,'','',?,'h','{}',?,?)",c,O.o,n,O.p||"",Date.now())}else{const g=await code("itg","g");/* 3 Dec audit: الحلقة الجديدة تأخذ صلاحيات حلقات مجمعها (قاعدة 26 Nov) لا صلاحيات مفتوحة */const sb9=await one("SELECT perm FROM itg WHERE par=? AND perm IS NOT NULL AND perm<>'' AND perm<>'{}' ORDER BY at DESC LIMIT 1",O.o);await run("INSERT INTO itg (g,t,tn,n,p,nl,at,par,perm) VALUES (?,'','',?,?,'[]',?,?,?)",g,n,O.p||"",Date.now(),O.o,(sb9&&sb9.perm)||'{}')}}return json({ok:true,n:L.length})}
 if(a==="oren"){const ch=String(o.c||"").toUpperCase(),n2=gn;if(!n2)return json({ok:false,err:"name"});if(o.ck==="o"){const K=await ctxO(ch);if(!K||K.O.par!==O.o)return json({ok:false,err:"perm"});await run("UPDATE ito SET n=? WHERE o=?",n2,ch)}else{const K=await ctxG(ch);if(!K||K.G.par!==O.o||rankG(K,e)<2)return json({ok:false,err:"perm"});await run("UPDATE itg SET n=? WHERE g=?",n2,ch)}return json({ok:true})}
 if(a==="okdel"){const ch=String(o.c||"").toUpperCase();if(r<RK[dH(C)])return json({ok:false,err:"perm"});if(o.ck==="o"){const K=await one("SELECT * FROM ito WHERE o=? AND par=?",ch,O.o);if(!K)return json({ok:false,err:"noslot"});if(K.own||(await one("SELECT g FROM itg WHERE par=?",ch)))return json({ok:false,err:"used"});if(!SUP.includes(e))return await drqMk("o",ch,K.n);await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","bak|org|"+ch,JSON.stringify({K,at:Date.now(),by:e}));await run("DELETE FROM ito WHERE o=?",ch)}else{const K=await one("SELECT * FROM itg WHERE g=? AND par=?",ch,O.o);if(!K)return json({ok:false,err:"noslot"});if(K.t||(await one("SELECT e FROM itm WHERE g=?",ch)))return json({ok:false,err:"used"});if(!SUP.includes(e))return await drqMk("g",ch,K.n);await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","bak|grp|"+ch,JSON.stringify({K,at:Date.now(),by:e}));await run("DELETE FROM itg WHERE g=?",ch)}return json({ok:true})}
 if(a==="operm"){const ch=String(o.c||"").toUpperCase(),P=o.perm||{},S={};const V=(x,ok)=>ok.includes(String(x))?String(x):null;
  if(o.ck==="r"){if(!SUP.includes(e))return json({ok:false,err:"perm"});if(O.par)return json({ok:false,err:"noslot"});const cur=pj(O.perm),rp={};for(const k of ["addC","addH","addS","plan","free","cmp","inv"]){const v=V(P[k],["0","1"]);rp[k]=v==null?1:+v}cur.rp=rp;await run("UPDATE ito SET perm=? WHERE o=?",JSON.stringify(cur),O.o);return json({ok:true,perm:cur})}
  if(o.ck==="o"){if(r<3)return json({ok:false,err:"perm"});const K=await one("SELECT o FROM ito WHERE o=? AND par=?",ch,O.o);if(!K)return json({ok:false,err:"noslot"});const m={addH:["a","c"],addS:["a","c","t"],plan:["a","c","t"],own:["0","1"],free:["0","1"],cmp:["0","1"],nt:["0","1"],mk:["0","1"],ls:["0","1"],rc:["0","1"],rpw:["0","1"],dlg:["0","1"],inv:["0","1"],chs:["0","1"],chp:["0","1"],chtt:["0","1"],chts:["0","1"],chon:["0","1"]};for(const k in m){const v=V(P[k],m[k]);if(v!=null)S[k]=["addH","addS","plan"].includes(k)?v:+v}await run("UPDATE ito SET perm=? WHERE o=?",JSON.stringify(S),ch);return json({ok:true,perm:S})}
  const K=await ctxG(ch);if(!K||K.G.par!==O.o)return json({ok:false,err:"noslot"});const op=O.k==="c"&&C.PA?pj(O.perm):{};if(O.k==="c"&&C.PA&&r<3&&no(op.dlg))return json({ok:false,err:"perm"});
  for(const k of ["addS","plan"]){const ok=O.k==="a"?["a","t"]:((op[k]||"c")==="c"?["c","t"]:[]);const v=V(P[k],ok);if(v!=null)S[k]=v}
  {const va=V(P.ach,["m","1","0"]);if(va!=null)S.ach=va}for(const k of ["own","free","cmp","nt","mk","ls","rc","rpw","rdo","tdev","inv","chtt","chts"]){const allow=O.k==="a"||!no(op[k]===undefined?1:op[k]);const v=V(P[k],["0","1"]);if(v!=null&&allow)S[k]=+v}
  await run("UPDATE itg SET perm=? WHERE g=?",JSON.stringify(S),ch);return json({ok:true,perm:S})}
 const GS=await all("SELECT * FROM itg WHERE par=? OR par IN (SELECT o FROM ito WHERE par=?) ORDER BY at",O.o,O.o);
 if(a==="oplanall"){let n=0;for(const G of GS){const K=canG(await ctxG(G.g),e);if(K.plan){await run("UPDATE itg SET p=?,at=? WHERE g=?",fixP(pp,G.p),Date.now(),G.g);n++}}await run("UPDATE ito SET p=? WHERE o=?",pp,O.o);return json({ok:true,n})}
 if(a==="otree"){const kids=kO?await all("SELECT o,n,own,onm,perm,at,pe FROM ito WHERE par=? ORDER BY at",O.o):[];const M=await all("SELECT itm.e e,itm.g g,itm.sid sid,itm.nm nm,itm.s s,itm.at at,itm.nt nt,itm.mk mk,itm.hs hs FROM itm WHERE g IN (SELECT g FROM itg WHERE par=? OR par IN (SELECT o FROM ito WHERE par=?))",O.o,O.o);const F=await all("SELECT g,nm FROM itf WHERE g IN (SELECT g FROM itg WHERE par=? OR par IN (SELECT o FROM ito WHERE par=?))",O.o,O.o);
  return json({ok:true,org:{o:O.o,k:O.k,n:O.n,sub:O.sub,p:O.p,perm:pj(O.perm),rp:pj((C.PA||C.O).perm).rp||{},pn:C.PA?C.PA.n:"",onm:O.onm||"",root:C.PA?C.PA.o:O.o,lb:pj(C.PA?C.PA.lb:O.lb)},r,dH:dH(C),cp:(await cpOf(O.o)||{}).cp||null,kids:kids.map(x=>({o:x.o,n:x.n,own:x.own?1:0,onm:x.onm||"",perm:pj(x.perm),pe:x.pe||""})),groups:await pack(GS,e),members:X.memB?await X.memB(M):M,files:F})}}

/* 1 Dec owner: إعداد المنهجية لكل جمعية (تكرار الدرس/الاستماع/المراجعة)، ويمكن للجمعية أن تسمح للمجمعات والحلقات بتعديلها */
if(a==="mget"||a==="mset"){const mV=async id=>pj((await one("SELECT v FROM itmeta WHERE k=?","meth|"+id)||{}).v),mg=(v,x)=>{for(const k of ["les","lis","rev"])if(x&&x[k]!=null)v[k]=x[k];return v};
  const chain=async(root,K,G)=>{const R=await mV(root.o),v=mg({},R);if(R.aK&&K)mg(v,await mV(K.o));if(R.aH&&G)mg(v,await mV(G.g));return {R,v}};
  const t=o.t==="g"?"g":"o",id=String(o.id||"").toUpperCase();let root=null,K=null,G=null,rk=0,lvl="a";
  if(t==="o"){const C=await ctxO(id);if(!C)return json({ok:false,err:"org"});root=C.PA||C.O;K=C.PA?C.O:null;rk=rankO(C,e);lvl=C.PA?"k":"a"}
  else{const C2=await ctxG(id);if(!C2||!C2.P1)return json({ok:false,err:"grp"});root=C2.P2||C2.P1;K=C2.P2?C2.P1:null;G=C2.G;rk=rankG(C2,e);lvl="g"}
  if(rk<1)return json({ok:false,err:"perm"});
  const ch=await chain(root,K,G),R=ch.R,can=lvl==="a"?rk>=3:lvl==="k"?(rk>=3||(rk===2&&!!R.aK)):(rk>=3||(rk===2&&!!(R.aK||R.aH))||(rk===1&&!!R.aH));
  if(a==="mget"){const own=await mV(id);return json({ok:true,lvl,can:can?1:0,flags:lvl==="a"&&rk>=3?1:0,aK:R.aK?1:0,aH:R.aH?1:0,own:{les:own.les!=null?own.les:null,lis:own.lis!=null?own.lis:null,rev:own.rev!=null?own.rev:null},eff:{les:ch.v.les!=null?ch.v.les:null,lis:ch.v.lis!=null?ch.v.lis:null,rev:ch.v.rev!=null?ch.v.rev:null}})}
  if(!can)return json({ok:false,err:"perm"});
  const N=(x,lo,hi)=>{if(x===""||x==null)return null;const n=Math.floor(+x);return Number.isFinite(n)&&n>=lo&&n<=hi?n:undefined},les=N(o.les,1,100),lis=N(o.lis,0,30),rev=N(o.rev,1,50);
  if(les===undefined||lis===undefined||rev===undefined)return json({ok:false,err:"range"});
  const V={};if(les!=null)V.les=les;if(lis!=null)V.lis=lis;if(rev!=null)V.rev=rev;if(lvl==="a"&&rk>=3){V.aK=o.aK?1:0;V.aH=o.aH?1:0}
  if(o.clear&&lvl!=="a")await run("DELETE FROM itmeta WHERE k=?","meth|"+id);else await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","meth|"+id,JSON.stringify(V));
  return json({ok:true})}


/* 1 Dec owner: صاحب الجمعية أو المجمع يعيد الرقم السري لمعلم أو طالب في حلقة تحته إلى 1111 */
if(a==="pwrst"){const H=async x=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(x)))].map(y=>y.toString(16).padStart(2,"0")).join("");const g=String(o.g||"").toUpperCase(),C2=await ctxG(g);if(!C2||!C2.P1)return json({ok:false,err:"grp"});if(rankG(C2,e)<2||!canG(C2,e).rpw)return json({ok:false,err:"perm"});
  let te="";if(o.sid){const m=await one("SELECT e FROM itm WHERE g=? AND sid=?",g,String(o.sid));te=m&&m.e||""}else te=C2.G.t||"";te=String(te).trim().toLowerCase();if(!te)return json({ok:false,err:"none"});/* 3 Dec audit: لا يُعاد رقم حساب أعلى من المنفِّذ (مالك البرنامج أو مسؤول جمعية/مجمع) عن طريق مقعد في حلقة */if(!SUP.includes(e)){if(SUP.includes(te))return json({ok:false,err:"perm"});if(rankG(C2,e)<3&&await one("SELECT o FROM ito WHERE own=?",te))return json({ok:false,err:"perm"})}
  const q=await one("SELECT e FROM itq WHERE e=?",te);if(!q)return json({ok:false,err:"none"});
  await pwDef({one,run,H},te,e);return json({ok:true})}


return null}

/* 3 Dec owner: حذف شجرة جمعية (جمعية + مجمعاتها + حلقاتها + ملفات المنهج) بعد نسخة احتياطية كاملة؛ لا تُحذف إن فيها طلاب */
export async function delTree(X,oc,by,ok){const {one,all,run}=X;const O=await one("SELECT * FROM ito WHERE o=?",oc);if(!O||O.par)return "none";const kids=await all("SELECT * FROM ito WHERE par=?",oc),orgs=[O].concat(kids),ps=orgs.map(x=>x.o);const gs=await all("SELECT * FROM itg WHERE par IN ("+ps.map(()=>"?").join(",")+")",...ps);if(gs.length&&await one("SELECT e FROM itm WHERE g IN ("+gs.map(()=>"?").join(",")+")",...gs.map(x=>x.g)))return "used";const ts=Date.now(),fk=[];for(const g of gs){const f=await one("SELECT * FROM itf WHERE g=?",g.g);if(f){await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","bak|itf|"+g.g+"|"+ts,JSON.stringify({row:f,at:ts,by}));fk.push("bak|itf|"+g.g+"|"+ts)}}
await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","bak|tree|"+oc+"|"+ts,JSON.stringify({orgs,gs,fk,at:ts,by,ok}));
for(const g of gs){await run("DELETE FROM itf WHERE g=?",g.g);await run("DELETE FROM itg WHERE g=?",g.g)}for(const k of kids)await run("DELETE FROM ito WHERE o=?",k.o);await run("DELETE FROM ito WHERE o=?",oc);return "ok"}
export async function restoreRow(X,tbl,row){const ks=Object.keys(row);await X.run("INSERT OR IGNORE INTO "+tbl+" ("+ks.join(",")+") VALUES ("+ks.map(()=>"?").join(",")+")",...ks.map(k=>row[k]))}
export async function restoreTree(X,oc){const L=await X.all("SELECT k,v FROM itmeta WHERE k LIKE ? ORDER BY k DESC","bak|tree|"+oc+"|%");const r=L[0];if(!r)return "none";const b=JSON.parse(r.v);for(const x of b.orgs)await restoreRow(X,"ito",x);for(const g of b.gs)await restoreRow(X,"itg",g);for(const k of b.fk||[]){const f=await X.one("SELECT v FROM itmeta WHERE k=?",k);if(f)await restoreRow(X,"itf",JSON.parse(f.v).row)}return "ok"}

/* 24 Dec owner («اي نعم» على صور «حذف حسابي»): صاحب الحساب يطلب حذفه من «حسابي» بكلمة مروره؛ يُحذف نهائياً بعد 7 أيام، وله التراجع قبلها. حساب يدير حلقة أو جمعية لا يُحذف من هنا. درجات المسابقة تبقى في سجلها، واسم الطالب يبقى في كشف حلقته بلا بريده ولا مفتاحه */
const ADJ=x=>{try{return JSON.parse(x||"{}")||{}}catch(e){return {}}};
export async function accDel(X){const {a,o,e,row,H,one,run,SUP,SUPAS}=X,K="adel|"+e,cur=await one("SELECT v FROM itmeta WHERE k=?",K),due=cur?(+ADJ(cur.v).due||0):0;
  let ver=null;try{ver=await one("SELECT e FROM itver WHERE e=?",e)}catch(z){}const np=!(await one("SELECT v FROM itmeta WHERE k=?","pwset|"+e))&&!!ver;
  if(a==="adelq")return {ok:true,ad:due,np:np?1:0};
  if(a==="adelx"){await run("DELETE FROM itmeta WHERE k=?",K);return {ok:true,ad:0}}
  if(a!=="adel")return {ok:false,err:"act"};
  if(SUPAS||SUP.includes(e))return {ok:false,err:"perm"};
  if(await one("SELECT o FROM ito WHERE own=? LIMIT 1",e)||await one("SELECT g FROM itg WHERE t=? LIMIT 1",e))return {ok:false,err:"role"};
  let ok=false;if(o.ph&&row&&row.h&&row.h===await H("itq|"+String(o.ph)))ok=true;else if(np&&String(o.cf||"").trim()==="حذف")ok=true;
  if(!ok)return {ok:false,err:"pw",np:np?1:0};
  if(due)return {ok:true,ad:due};
  const at=Date.now(),d2=at+7*864e5;await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)",K,JSON.stringify({at,due:d2}));return {ok:true,ad:d2}}
export async function accWipe(DB,AU,e,SUP){const A=async(q,...b)=>(await DB.prepare(q).bind(...b).all()).results||[],O=(q,...b)=>DB.prepare(q).bind(...b).first(),R=(q,...b)=>DB.prepare(q).bind(...b).run(),errs=[];
  const T=async f=>{try{await f()}catch(z){const m=String(z&&z.message||z);if(!/no such (table|column)/i.test(m))errs.push(m.slice(0,120))}};
  const K="adel|"+e,rec=await O("SELECT v FROM itmeta WHERE k=?",K),v=ADJ(rec&&rec.v),now=Date.now();
  if(!rec||!(+v.due>0)||+v.due>now||+v.due-(+v.at||0)<7*864e5-1000)return "wait";
  if((SUP||[]).includes(e))return "perm";
  if(await O("SELECT o FROM ito WHERE own=? LIMIT 1",e)||await O("SELECT g FROM itg WHERE t=? LIMIT 1",e))return "role";
  const r2del=async pre=>{if(!AU)return;for(let i=0;i<200;i++){const L=await AU.list({prefix:pre,limit:1000});const ks=(L.objects||[]).map(x=>x.key);if(!ks.length)break;await AU.delete(ks)}};
  const media=async rows=>{if(!AU)return;const ks=[];for(const r of rows){for(const k of [r.im,r.au])if(k&&/^ch[ivf]\//.test(String(k)))ks.push(String(k))}for(let i=0;i<ks.length;i+=500)await AU.delete(ks.slice(i,i+500))};
  /* التسجيلات ومسوّداتها (للطالب المربوط بالمسابقة بهذا الحساب فقط)؛ سجل المسابقة ودرجاتها يبقى */
  let sids=[];await T(async()=>{sids=(await A("SELECT sid FROM itjl WHERE e=?",e)).map(x=>String(x.sid)).filter(s=>/^[\w-]{1,40}$/.test(s))});
  for(const s of sids){await T(()=>r2del("a/"+s+"/"));await T(()=>r2del("dr/"+s+"/"));for(const t of ["tja","tjdr","tjlive","tjlsd","tjlsr","tjul"])await T(()=>R("DELETE FROM "+t+" WHERE sid=?",s));await T(()=>R("DELETE FROM itmeta WHERE k>='upe|' AND k<'upe}' AND substr(k,-?)=?",s.length+1,"|"+s))}
  await T(()=>R("DELETE FROM itjl WHERE e=?",e));await T(()=>R("DELETE FROM itjt WHERE e=?",e));
  /* كشف الحلقة: يبقى الاسم، ويُزال بريده ومفتاحه وجواله */
  await T(async()=>{for(const G of await A("SELECT g,nl FROM itg WHERE instr(nl,?)>0",e)){let L=[];try{L=JSON.parse(G.nl||"[]")||[]}catch(z){continue}let ch=0;for(const x of L)if(x&&String(x.e||"").toLowerCase()===e){delete x.e;delete x.k;delete x.ph;delete x.cid;ch=1}if(ch)await R("UPDATE itg SET nl=? WHERE g=?",JSON.stringify(L),G.g)}});
  await T(()=>R("DELETE FROM itm WHERE e=?",e));
  /* المحادثات: المحادثات الخاصة تُحذف كاملة، ورسائله في المجموعات تُحذف مع صورها وصوتها */
  await T(async()=>{for(const D of await A("SELECT g FROM itdm WHERE a=? OR b=?",e,e)){await media(await A("SELECT im,au FROM itch WHERE g=?",D.g));await R("DELETE FROM itch WHERE g=?",D.g);await T(()=>R("DELETE FROM itchs WHERE g=?",D.g));await T(()=>R("DELETE FROM itchr WHERE g=?",D.g));await R("DELETE FROM itdm WHERE g=?",D.g)}});
  await T(async()=>{await media(await A("SELECT im,au FROM itch WHERE e=?",e));await R("UPDATE itch SET del=1,dat=?,t='',nm='',im=NULL,au=NULL,ad=0,e='' WHERE e=?",now,e)});
  for(const t of ["itchs","itcho","itcht","itchp","itchr","itgc","itrq","itwl","itx","itsess","itver"])await T(()=>R("DELETE FROM "+t+" WHERE e=?",e));
  await T(()=>R("DELETE FROM itcl WHERE fe=? OR te=?",e,e));await T(()=>R("DELETE FROM itmig WHERE old=? OR new=?",e,e));await T(()=>R("DELETE FROM itfirst WHERE k=?","s:"+e));
  await T(()=>R("UPDATE itlog SET e='',who='حساب محذوف' WHERE e=?",e));
  /* 27 Dec: محادثة الدعم الفني وملفاتها */await T(()=>spWipe(DB,AU,e));
  /* مفاتيح itmeta التي فيها بريده قطعةً كاملة (لا جزءاً من بريد آخر)، واسم المستخدم المختصر */
  await T(async()=>{for(const r of await A("SELECT k FROM itmeta WHERE instr(k,?)>0",e)){if(r.k!==K&&String(r.k).split("|").includes(e))await R("DELETE FROM itmeta WHERE k=?",r.k)}});
  await T(()=>R("DELETE FROM itmeta WHERE k>='al|' AND k<'al}' AND v=?",e));
  if(errs.length){await R("UPDATE itmeta SET v=? WHERE k=?",JSON.stringify(Object.assign({},v,{err:errs.slice(0,3),tr:(+v.tr||0)+1})),K);return "err"}
  await R("DELETE FROM itq WHERE e=?",e);await R("DELETE FROM itmeta WHERE k=?",K);await R("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","adeld|"+now,"1");return "ok"}
export async function accSweep(env,SUP){const DB=Object.values(env||{}).find(v=>v&&typeof v.prepare==="function"&&typeof v.batch==="function");if(!DB)return 0;try{await revSweep(DB)}catch(z){}const now=Date.now(),g=await DB.prepare("SELECT v FROM itmeta WHERE k='adsw'").first();if(g&&now-(+g.v||0)<30*60000&&now>=(+g.v||0))return 0;await DB.prepare("INSERT OR REPLACE INTO itmeta (k,v) VALUES ('adsw',?)").bind(String(now)).run();
  const L=(await DB.prepare("SELECT k,v FROM itmeta WHERE k>='adel|' AND k<'adel}'").all()).results||[];let n=0;for(const r of L){const v=ADJ(r.v);if(!(+v.due>0)||+v.due>now||(+v.tr||0)>=20)continue;if(n>=2)break;const e=String(r.k).slice(5);if((await accWipe(DB,env&&env.AU,e,SUP))==="ok")n++}return n}
/* 24 Dec owner («نعم»): مراجعة قُيّمت «غير مجتاز»: مهلة إعادتها إلى الخميس 12 من أسبوع التقييم إذا جاء التقييم بعد إقفال أسبوعها (rdl)، وتُحسب معادة (rrd) إذا سجّل الطالب تصويب كل آياتها المعلَّمة داخل المهلة. مصدر واحد: سجل اليوم نفسه، فينعكس على الطالب والمعلمة والمكافأة */
const RYD=t=>new Date(+t+3*3600e3).toISOString().slice(0,10),RAD=(d,n)=>new Date(Date.parse(d+"T00:00:00Z")+n*864e5).toISOString().slice(0,10),RTH=d=>RAD(d,(4-new Date(d+"T00:00:00Z").getUTCDay()+7)%7);
export async function revCheck(DB,l,now){const pt=(l&&l.gr&&l.gr.pt)||{};if(!l||!l.sid||!l.date||pt.r!==0||l.rno||l.rrd)return null;
  const day=await DB.prepare("SELECT m,hd FROM tja WHERE sid=? AND d=? AND kd='day'").bind(l.sid,l.date).first();if(!day)return null;const IT=ADJ(day.m).it||[],H=ADJ(day.hd),A={};let gAt=0,zero=false;
  IT.forEach((q,i)=>{const h=H[i];if(!q||q.p!=="r"||!h||h.g==null)return;if(h.g===0)zero=true;gAt=Math.max(gAt,+h.at||0);(h.mk||[]).forEach(m=>{const z=String(m).split(":");if(+z[0]>0&&+z[1]>0)A[z[0]+":"+z[1]]=1})});if(!zero||!gAt)return null;
  const gd=RYD(gAt),thu0=RTH(l.date),thuG=RTH(gd>l.date?gd:l.date),dl=thuG>thu0?thuG:thu0,c=JSON.parse(JSON.stringify(l));let ch=0;if(thuG>thu0&&l.rdl!==thuG){c.rdl=thuG;ch=1}
  const ay=Object.keys(A);if(ay.length){const X={};for(const r of ((await DB.prepare("SELECT kd,m,at FROM tja WHERE sid=? AND d=? AND kd LIKE 'xb%'").bind(l.sid,l.date).all()).results||[]))X[r.kd]=r;let done=true,last=0;for(const k of ay){const z=k.split(":"),R=X["xb"+(+z[0]*1000+ +z[1])]||X.xb;if(!R){done=false;break}const px=(ADJ(R.m).P||{}).x;if(px&&+px.n<+px.c){done=false;break}last=Math.max(last,+R.at||0)}if(done&&last&&RYD(last)<=dl){c.rrd=true;c.rxc=1;ch=1}}
  return ch?c:null}
export async function revSweep(DB){const now=Date.now(),g=await DB.prepare("SELECT v FROM itmeta WHERE k='rvsw'").first();if(g&&now-(+g.v||0)<120000&&now>=(+g.v||0))return 0;await DB.prepare("INSERT OR REPLACE INTO itmeta (k,v) VALUES ('rvsw',?)").bind(String(now)).run();
  const lo=RAD(RYD(now),-28);let n=0;for(const r of ((await DB.prepare("SELECT id,d FROM tjd WHERE c='logs'").all()).results||[])){const l=ADJ(r.d);if(!l.date||l.date<lo)continue;let c=null;try{c=await revCheck(DB,l,now)}catch(z){}if(!c)continue;
    const cur=await DB.prepare("SELECT d FROM tjd WHERE c='logs' AND id=?").bind(r.id).first();if(!cur||cur.d!==r.d)continue;await DB.prepare("UPDATE tjd SET d=?,at=? WHERE c='logs' AND id=?").bind(JSON.stringify(c),now,r.id).run();n++;
    if(c.rrd&&!l.rrd){try{const L1=await DB.prepare("SELECT e FROM itjl WHERE sid=?").bind(l.sid).first();if(L1){const M1=await DB.prepare("SELECT hs FROM itm WHERE e=?").bind(L1.e).first();if(M1){const H1=ADJ(M1.hs),x1=H1[l.date];if(x1&&x1.xr&&!x1.xrd){x1.xrd=1;await DB.prepare("UPDATE itm SET hs=? WHERE e=?").bind(JSON.stringify(H1),L1.e).run()}}}}catch(z){}}}
  if(n)await DB.prepare("INSERT OR REPLACE INTO itmeta (k,v) VALUES ('tjv',?)").bind(String(now)).run();return n}

/* 29 Dec owner («كيف بعدين واحد يحط استعادة كلمة المرور؟»، واعتماد صورة التصميم): «نسيت الرقم السري؟»
   الحساب المؤكَّد بـGoogle يتحقق به؛ والحساب باسم مستخدم فقط يصل طلبه لمن فوقه: الطالب ← معلم الحلقة ومن فوقه، والمعلم ← المجمع أو الجمعية، والمجمع ← الجمعية، ومن لا أحد فوقه ← مالك البرنامج. لا يتغيّر شيء قبل الموافقة */
export const pw1111=async(H,e)=>H("itq|"+await H(String(e).trim().toLowerCase()+"|1111"));
/* الرقم يصير 1111، والأجهزة الداخلة تبقى داخلة، ويُطلب رقم جديد عند أول دخول بـ1111 */
export const pwDef=async({one,run,H},te,by)=>{const q=await one("SELECT h FROM itq WHERE e=?",te);if(!q)return false;const now=Date.now(),nh=await pw1111(H,te);
  if(q.h&&q.h!==nh){await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","bak|pw|"+te+"|"+now,JSON.stringify({h:q.h,at:now,by}));await run("CREATE TABLE IF NOT EXISTS itsess (hh TEXT PRIMARY KEY, e TEXT, at INTEGER)");await run("INSERT OR IGNORE INTO itsess (hh,e,at) VALUES (?,?,?)",q.h,te,now-864e5)}
  await run("UPDATE itq SET h=? WHERE e=?",nh,te);await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","pwset|"+te,"1");await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","pwmust|"+te,String(now));return true};
/* من يملك الحساب مقعده: s طالب، t معلم، o مجمع، u لا أحد فوقه */
const pwTgt=async({one,all},te)=>{const O=await all("SELECT o,par,n,onm FROM ito WHERE own=?",te);let X=[];try{X=(await all("SELECT ref,nm FROM itx WHERE e=?",te))}catch(z){}
  const un=/@itqan\.id$/.test(te)?te.slice(0,-9):((await one("SELECT v FROM itmeta WHERE k=?","ale|"+te))||{}).v||"";const R=(k,c,n,nm)=>({k,c,n:n||"",nm:nm||un||"",un});
  for(const x of X){const q=await one("SELECT o,par,n FROM ito WHERE o=?",x.ref);if(q)O.push({o:q.o,par:q.par,n:q.n,onm:x.nm})}
  if(O.some(x=>!x.par)){const r=O.find(x=>!x.par);return R("u","",r.n,r.onm)}if(O.length)return R("o",O[0].o,O[0].n,O[0].onm);
  let G=await one("SELECT g,par,n,tn FROM itg WHERE t=? LIMIT 1",te);if(!G)for(const x of X){const q=await one("SELECT g,par,n FROM itg WHERE g=?",x.ref);if(q){G={...q,tn:x.nm};break}}
  if(G)return G.par?R("t",G.g,G.n,G.tn):R("u","",G.n,G.tn);
  const m=await one("SELECT itm.g g,itm.nm nm,itg.n n,itg.t t,itg.par par FROM itm JOIN itg ON itm.g=itg.g WHERE itm.e=?",te);if(m&&(m.t||m.par))return R("s",m.g,m.n,m.nm);
  let d={};try{d=JSON.parse((await one("SELECT d FROM itq WHERE e=?",te)).d||"{}")}catch(z){}return R("u","",m&&m.n,(m&&m.nm)||(d.p&&d.p.name)||(d.t&&d.t.name)||"")};
const PWT=7*864e5,pwJ=x=>{try{return JSON.parse(x||"{}")||{}}catch(z){return {}}};
export async function pwF(X){const {a,o,one,all,run,SUP,H,ctxG,ctxO,rankG,rankO,canG,ip,e}=X,now=Date.now();
  if(a==="pwfq"){const te=String(o.t||"").trim().toLowerCase().slice(0,120);const q=await one("SELECT e FROM itq WHERE e=?",te);if(!q)return {ok:false,err:"none"};
    let g=/@(gmail|googlemail)\.com$/.test(te);if(!g)try{g=!!(await one("SELECT e FROM itver WHERE e=? AND how='g'",te))}catch(z){}
    if(g&&!o.r)return {ok:true,k:"g"};if(SUP.includes(te))return {ok:false,err:"g"};
    const dy=new Date(now+3*3600e3).toISOString().slice(0,10),ck="pwfc|"+dy+"|"+ip,c=+((await one("SELECT v FROM itmeta WHERE k=?",ck))||{}).v||0;if(c>=20)return {ok:false,err:"cap"};await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)",ck,String(c+1));
    const T=await pwTgt(X,te),K="pwr|"+te,cur=pwJ(((await one("SELECT v FROM itmeta WHERE k=?",K))||{}).v);let tk="";for(const b of crypto.getRandomValues(new Uint8Array(16)))tk+=b.toString(16).padStart(2,"0");
    const live=cur.st==="w"&&now-cur.at<PWT;const V=live?cur:{st:"w",at:now,id:now.toString(36)+tk.slice(0,8),tks:[]};V.tks=(V.tks||[]).concat(tk).slice(-5);
    await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)",K,JSON.stringify(V));await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","pwt|"+tk,JSON.stringify({e:te,at:now}));
    return {ok:true,k:"r",to:T.k,tk}}
  if(a==="pwfs"){const tk=String(o.tk||"").replace(/[^0-9a-f]/g,"");if(tk.length!==32)return {ok:false,err:"none"};const t=pwJ(((await one("SELECT v FROM itmeta WHERE k=?","pwt|"+tk))||{}).v);if(!t.e)return {ok:false,err:"none"};const V=pwJ(((await one("SELECT v FROM itmeta WHERE k=?","pwr|"+t.e))||{}).v);if(!V.st||!(V.tks||[]).includes(tk)||now-V.at>PWT)return {ok:false,err:"none"};return {ok:true,st:V.st}}
  const can=async(T,te)=>{if(te===e)return false;if(SUP.includes(e))return true;if(T.k==="s"||T.k==="t"){const C=await ctxG(T.c);if(!C)return false;const r=rankG(C,e);return (T.k==="s"?r>=1:r>=2)&&canG(C,e).rpw}if(T.k==="o"){const C=await ctxO(T.c);return !!C&&!!C.PA&&rankO(C,e)>=3}return false};
  const L=(await all("SELECT k,v FROM itmeta WHERE k>='pwr|' AND k<'pwr}'")).map(r=>({te:r.k.slice(4),V:pwJ(r.v)})).filter(x=>x.V.st==="w"&&now-x.V.at<PWT);
  if(a==="pwfl"){const out=[];for(const x of L){const T=await pwTgt(X,x.te);if(await can(T,x.te))out.push({id:x.V.id,k:T.k,n:T.nm,gn:T.n,u:T.un,at:x.V.at})}return out.sort((p,q)=>p.at-q.at)}
  if(a==="pwfok"||a==="pwfno"){const x=L.find(y=>y.V.id===String(o.id||""));if(!x)return {ok:false,err:"none"};if(!(await can(await pwTgt(X,x.te),x.te)))return {ok:false,err:"perm"};
    if(a==="pwfok"&&!(await pwDef({one,run,H},x.te,e)))return {ok:false,err:"none"};await run("INSERT OR REPLACE INTO itmeta (k,v) VALUES (?,?)","pwr|"+x.te,JSON.stringify({...x.V,st:a==="pwfok"?"ok":"no",by:e,dn:now}));return {ok:true}}
  return {ok:false,err:"act"}}

/* 30 Dec owner: تقييم التسجيل المقيَّم الذي حُذف صوته يبقى إذا وصل نفس التسجيل مرة ثانية. يرجع hd الجديد، وall إذا كان كل المُرسل مقيَّماً فلا يُكتب شيء */
export function goneKeep(EX,IT,P,kd){const J=x=>{try{return JSON.parse(x||"{}")||{}}catch(z){return {}}},M=J(EX.m),OH=J(EX.hd),OI=M.it||[],OP=M.P||{},NH={},ord=(A,j)=>{let c=0;for(let k=0;k<j;k++)if(A[k]&&A[j]&&A[k].p===A[j].p)c++;return c};
  for(const k of Object.keys(OH)){const j=+k,q=OI[j],h=OH[k];if(!q||!h||h.g==null)continue;if(kd!=="day"&&!(h.g>0))continue;const a=+((OP[q.p]||{}).n)||0,b=+((P[q.p]||{}).n)||0;if(b>a)continue;const o=ord(OI,j),i=IT.findIndex((x,n)=>x.p===q.p&&ord(IT,n)===o);if(i>=0)NH[i]=h}
  return {hd:JSON.stringify(NH),all:IT.length>0&&IT.every((x,i)=>!!NH[i])}}
