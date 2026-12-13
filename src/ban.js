// Summit Scouts device ban. Loaded BEFORE boot.js; boot.js will not start the game unless this file ran and says the device is clear.
//  - signal(why,w,rep): every suspicion (automation flags, replaced browser functions, a debugger attached, ScoutShield tamper hits, decoy-global traps from
//                       the build) adds weight to ONE score; reaching BAN_AT inside the window triggers the ban. Weak signals alone never ban.
//  - trigger(reason)  : called by ScoutShield (main.js) on confirmed tampering. Writes the ban to 5 places, kills the game, shows the ban screen.
//  - gate(startGame)  : called by boot.js. Looks for a ban in every place; if any copy survives, it heals the rest and shows the ban screen.
//  - unlock           : only a code whose salted SHA-256 matches UNLOCK_HASH lifts the ban. The code itself is NOT in the game files.
// OPTIONAL server list (SERVER below): bans are also stored remotely by device fingerprint, so clearing browser data / incognito no longer helps.
// See server/ban-worker.js. Without a server a ban can only live in this browser, and anyone who edits the game files can remove it.
(function(){
'use strict';
var CFG={
 UNLOCK_SALT:'26634b66960055ce',
 UNLOCK_HASH:'dd8f293f77e06c6b28c4b453f9d5e8c495d11570244e60d5892dd6baa4503641',
 SERVER:'',            // e.g. 'https://summit-bans.yourname.workers.dev'  ('' = local-only bans)
 FAIL_CLOSED:false     // true: if SERVER can't be reached, refuse to start the game
};
var K='ss_k7q',DBN='ss_k7q',tries0=0;

// ---------- SHA-256 (sync, no dependency on crypto.subtle so it also works from file:// and plain http) ----------
function sha256(str){
 var K2=[],H=[],p=2,n=0,i,j,c;
 for(;n<64;p++){for(c=2;c*c<=p&&p%c;c++);if(c*c>p){if(n<8)H[n]=(Math.pow(p,.5)*4294967296)|0;K2[n++]=(Math.pow(p,1/3)*4294967296)|0}}
 var s=unescape(encodeURIComponent(str)),l=s.length,w=[];
 for(i=0;i<l;i++)w[i>>2]|=s.charCodeAt(i)<<((3-i%4)*8);
 w[l>>2]|=0x80<<((3-l%4)*8);
 var tot=(((l+8)>>6)+1)*16;for(i=(w.length);i<tot;i++)w[i]=0;
 w[tot-1]=l*8;
 function R(x,y){return(x>>>y)|(x<<(32-y))}
 for(j=0;j<tot;j+=16){
  var W=w.slice(j,j+16),h=H.slice(0),a;
  for(i=16;i<64;i++){var s0=R(W[i-15],7)^R(W[i-15],18)^(W[i-15]>>>3),s1=R(W[i-2],17)^R(W[i-2],19)^(W[i-2]>>>10);W[i]=(W[i-16]+s0+W[i-7]+s1)|0}
  var A=h[0],B=h[1],C=h[2],D=h[3],E=h[4],F=h[5],G=h[6],Hh=h[7];
  for(i=0;i<64;i++){
   var S1=R(E,6)^R(E,11)^R(E,25),ch=(E&F)^(~E&G),t1=(Hh+S1+ch+K2[i]+W[i])|0,S0=R(A,2)^R(A,13)^R(A,22),mj=(A&B)^(A&C)^(B&C),t2=(S0+mj)|0;
   Hh=G;G=F;F=E;E=(D+t1)|0;D=C;C=B;B=A;A=(t1+t2)|0}
  H[0]=(h[0]+A)|0;H[1]=(h[1]+B)|0;H[2]=(h[2]+C)|0;H[3]=(h[3]+D)|0;H[4]=(h[4]+E)|0;H[5]=(h[5]+F)|0;H[6]=(h[6]+G)|0;H[7]=(h[7]+Hh)|0}
 var o='';for(i=0;i<8;i++)o+=('00000000'+(H[i]>>>0).toString(16)).slice(-8);return o}
var norm=function(c){return String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'')};
var codeOk=function(c){return sha256(CFG.UNLOCK_SALT+norm(c))===CFG.UNLOCK_HASH};

// ---------- device fingerprint (local only; sent nowhere unless SERVER is set) ----------
function fingerprint(){
 var a=[];
 try{a.push(navigator.hardwareConcurrency,navigator.deviceMemory,navigator.platform,screen.width+'x'+screen.height+'x'+screen.colorDepth,window.devicePixelRatio,Intl.DateTimeFormat().resolvedOptions().timeZone)}catch(e){}
 try{var c=document.createElement('canvas'),g=c.getContext('webgl')||c.getContext('experimental-webgl');
  if(g){var d=g.getExtension('WEBGL_debug_renderer_info');a.push(d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),d?g.getParameter(d.UNMASKED_VENDOR_WEBGL):'');var lc=g.getExtension('WEBGL_lose_context');if(lc)lc.loseContext()}}catch(e){}
 try{var k=document.createElement('canvas');k.width=200;k.height=40;var x=k.getContext('2d');x.textBaseline='top';x.font='16px Arial';x.fillStyle='#f60';x.fillRect(10,5,80,20);x.fillStyle='#069';x.fillText('Summit Scouts \u26F0 fp',4,12);a.push(k.toDataURL())}catch(e){}
 return sha256(a.join('|')).slice(0,32)}

// ---------- the ban record lives in five places ----------
var rec=null,host=null,shown=false,fp=null;
var parse=function(s){try{var o=JSON.parse(s);if(o&&o.v===1&&o.id)return o}catch(e){}return null};
function readSync(){
 var r=null;
 try{r=r||parse(localStorage.getItem(K))}catch(e){}
 try{r=r||parse(sessionStorage.getItem(K))}catch(e){}
 try{var m=document.cookie.match(new RegExp('(?:^|; )'+K+'=([^;]*)'));if(m)r=r||parse(decodeURIComponent(m[1]))}catch(e){}
 try{if(String(window.name).indexOf('ssb:')===0)r=r||parse(String(window.name).slice(4))}catch(e){}
 return r}
function idb(op,val,cb){
 try{var q=indexedDB.open(DBN,1);q.onupgradeneeded=function(){q.result.createObjectStore('s')};q.onerror=function(){cb(null)};
  q.onsuccess=function(){var db=q.result;try{var tx=db.transaction('s',op==='get'?'readonly':'readwrite'),st=tx.objectStore('s'),rq=op==='get'?st.get('b'):op==='put'?st.put(val,'b'):st.delete('b');
   rq.onsuccess=function(){cb(rq.result)};rq.onerror=function(){cb(null)};tx.oncomplete=function(){db.close()}}catch(e){cb(null)}}}catch(e){cb(null)}}
function intact(r){var j=JSON.stringify(r);try{if(localStorage.getItem(K)!==j)return false}catch(e){}try{if(sessionStorage.getItem(K)!==j)return false}catch(e){}try{if(document.cookie.indexOf(K+'=')<0)return false}catch(e){}return true}
function writeAll(r){
 var j=JSON.stringify(r);
 try{localStorage.setItem(K,j)}catch(e){}
 try{sessionStorage.setItem(K,j)}catch(e){}
 try{document.cookie=K+'='+encodeURIComponent(j)+';max-age=315360000;path=/;SameSite=Strict'}catch(e){}
 try{if(!window.name||String(window.name).indexOf('ssb:')===0)window.name='ssb:'+j}catch(e){}
 idb('put',j,function(){})}
function clearAll(){
 try{localStorage.removeItem(K)}catch(e){}
 try{sessionStorage.removeItem(K)}catch(e){}
 try{document.cookie=K+'=;max-age=0;path=/;SameSite=Strict'}catch(e){}
 try{if(String(window.name).indexOf('ssb:')===0)window.name=''}catch(e){}
 idb('del',null,function(){})}

// ---------- optional remote list ----------
function remote(path,body,ms){
 if(!CFG.SERVER)return Promise.resolve(null);
 var ctl=typeof AbortController!=='undefined'?new AbortController():null,t=setTimeout(function(){try{ctl&&ctl.abort()}catch(e){}},ms||4000);
 var url=CFG.SERVER.replace(/\/$/,'')+path;
 return fetch(url,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),keepalive:true,signal:ctl&&ctl.signal}:{signal:ctl&&ctl.signal})
  .then(function(r){clearTimeout(t);return r.json().then(function(j){return{status:r.status,j:j}})}).catch(function(){clearTimeout(t);return null})}

// ---------- ban screen (closed shadow root, re-attached if someone removes it) ----------
function show(r){
 if(shown&&host&&host.isConnected)return;shown=true;
 try{window.requestAnimationFrame=function(){return 0}}catch(e){}
 try{[].forEach.call(document.querySelectorAll('canvas'),function(c){c.remove()})}catch(e){}
 host=document.createElement('div');host.style.cssText='position:fixed;inset:0;z-index:2147483647';
 var sr=host.attachShadow({mode:'closed'});
 sr.innerHTML='<style>*{box-sizing:border-box}.b{position:fixed;inset:0;background:#120a0a;color:#f4ecd6;display:flex;align-items:center;justify-content:center;font:600 16px/1.4 system-ui,sans-serif;padding:20px}'+
  '.c{max-width:440px;width:100%;text-align:center}h1{margin:0 0 6px;font-size:34px;letter-spacing:.06em;color:#ff6a4a}p{margin:8px 0;color:#e9dcb4}small{opacity:.6;word-break:break-all}'+
  'input{width:100%;margin-top:18px;padding:12px;border-radius:8px;border:2px solid #6b4423;background:#2b1a0e;color:#f4ecd6;font:700 18px monospace;letter-spacing:.12em;text-align:center}'+
  'button{margin-top:10px;width:100%;padding:12px;border:0;border-radius:8px;background:#cf9a55;color:#2b1a0e;font:800 16px system-ui;cursor:pointer}button:disabled{opacity:.5}#m{min-height:22px;margin-top:10px;color:#ff9a8a}</style>'+
  '<div class="b"><div class="c"><h1>BANNED</h1><p>This device has been banned from Summit Scouts for tampering with the game.</p>'+
  '<p><small>Ban ID '+String(r.id).replace(/[^\w-]/g,'')+' \u00B7 '+new Date(r.t).toISOString().slice(0,10)+'</small></p>'+
  '<input id="i" placeholder="UNLOCK CODE" autocomplete="off" spellcheck="false"><button id="g">Unlock</button><div id="m"></div></div></div>';
 (document.body||document.documentElement).appendChild(host);
 var i=sr.getElementById('i'),g=sr.getElementById('g'),m=sr.getElementById('m');
 var wait=function(){var s;try{s=JSON.parse(localStorage.getItem(K+'t')||'{}')}catch(e){s={}}return s};
 var go=function(){
  var s=wait(),left=Math.ceil(((s.until||0)-Date.now())/1000);if(left>0){m.textContent='Too many attempts. Try again in '+left+'s.';return}
  g.disabled=true;m.textContent='Checking\u2026';
  tryUnlock(i.value).then(function(ok){
   if(ok){m.style.color='#8dff8d';m.textContent='Unlocked. Reloading\u2026';setTimeout(function(){location.reload()},500);return}
   tries0++;var n=((wait().n)||0)+1,until=n>=3?Date.now()+Math.min(300,Math.pow(2,n-2)*10)*1000:0;
   try{localStorage.setItem(K+'t',JSON.stringify({n:n,until:until}))}catch(e){}
   m.textContent='Wrong code.';g.disabled=false;i.value=''})};
 g.onclick=go;i.onkeydown=function(e){e.stopPropagation();if(e.key==='Enter')go()};
 setTimeout(function(){try{i.focus()}catch(e){}},50)}
function tryUnlock(code){
 if(!rec||!codeOk(code))return Promise.resolve(false);
 return remote('/unban',{fp:fp||(fp=fingerprint()),code:norm(code)},6000).then(function(r){
  if(r&&r.j&&r.j.ok===false&&r.status===403)return false;     // server says no: stays banned
  if(!r&&CFG.FAIL_CLOSED)return false;                          // couldn't reach the server and policy is strict
  clearAll();rec=null;return true})}


// ---------- one shared suspicion score ----------
// Weights: tamper hits from the game (hp/inventory edits, replaced core functions) 2-8, decoy-global traps 8, webdriver/headless 4, replaced browser functions 3,
// debugger/DevTools attached 2. Ambient signals count once per 10 min, tamper hits (repeat=true) count for 60 s. BAN_AT total = ban (see the v2.13 note below).
var BAN_AT=8,sig=[];
// v2.13: fewer false bans. Ambient signals (automation flag, headless UA, DevTools open, a privacy extension wrapping Math.random / Date.now, a paused page)
// describe the ENVIRONMENT, not cheating, and real players trigger them (extensions, developers, screenshot tools). Together they are capped at AMBIENT_CAP, which is
// below BAN_AT, so they can never ban on their own. Evidence (ScoutShield tamper hits from main.js, decoy-global traps, weight >= 8) still counts in full and can
// combine with ambient hints. With WARN_FIRST the first time the score reaches BAN_AT is a warning (strike kept for STRIKE_DAYS); the second time bans the device.
// Direct trigger() calls (confirmed tampering, e.g. the security module replaced) still ban immediately.
var AMBIENT_CAP=5,WARN_FIRST=true,STRIKE_DAYS=7,SK='ss_k7q_w';
function isEvidence(x){return x.rep||x.w>=8}
function hasStrike(){try{var t=+localStorage.getItem(SK);return !!t&&Date.now()-t<STRIKE_DAYS*864e5}catch(e){return false}}
function addStrike(){try{localStorage.setItem(SK,String(Date.now()))}catch(e){}}
function warn(){try{var d=document.createElement('div');d.style.cssText='position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483000;background:#2b1a0e;color:#f4ecd6;border:3px solid #f7d95e;border-radius:12px;padding:10px 16px;font:700 14px system-ui,sans-serif;max-width:90vw;text-align:center;box-shadow:0 4px 0 #0006';
  d.textContent='Summit Scouts noticed unusual activity (edited game values or a modified browser). This is a warning: another one will ban this device.';document.body.appendChild(d);setTimeout(function(){d.remove()},12000)}catch(e){}}
function signal(why,w,repeat){
 if(rec)return;var now=Date.now(),ev=0,amb=0,i;
 sig=sig.filter(function(x){return now-x.t<(x.rep?60000:600000)});
 if(!repeat&&sig.some(function(x){return x.k===why}))return;
 sig.push({t:now,w:w,k:why,rep:!!repeat});for(i=0;i<sig.length;i++){if(isEvidence(sig[i]))ev+=sig[i].w;else amb+=sig[i].w}
 var sum=ev+Math.min(amb,AMBIENT_CAP);
 try{console.warn('[Summit Scouts integrity]',why)}catch(e){}
 if(sum>=BAN_AT){
  if(WARN_FIRST&&!hasStrike()){addStrike();sig=[];warn();return}
  trigger(why+(sig.length>1?' (+'+(sig.length-1)+' more)':''))}}
function isNative(f){try{return /\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(f))}catch(e){return false}}
// Looks for a browser driven from outside (PowerShell/CDP/Selenium launching Chrome with a debug port) and for the page's built-ins being wrapped.
function scan(){
 if(typeof ownApi==='function'&&!ownApi()&&!rec)return trigger('security module replaced');
 try{if(navigator.webdriver===true)signal('automation flag (webdriver)',4)}catch(e){}
 try{if(/HeadlessChrome/i.test(navigator.userAgent))signal('headless browser',4)}catch(e){}
 try{var seen=false,er=new Error();Object.defineProperty(er,'stack',{get:function(){seen=true;return ''}});console.debug(er);if(seen)signal('debugger or DevTools attached',2)}catch(e){}   // only fires when something enabled the CDP Runtime domain
 try{var ns=[Function.prototype.toString,Object.defineProperty,Date.now,performance.now,window.requestAnimationFrame,window.setTimeout,window.setInterval,Math.random,JSON.parse,JSON.stringify];
  if(!isNative(Function.prototype.toString)||ns.some(function(f){return !isNative(f)}))signal('browser functions replaced',3)}catch(e){}}

// ---------- public API ----------
function trigger(reason){
 if(rec)return;fp=fp||fingerprint();
 rec={v:1,id:Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-4),t:Date.now(),r:String(reason||'integrity').slice(0,80),fp:fp};
 writeAll(rec);remote('/ban',{fp:fp,id:rec.id,r:rec.r});show(rec)}
function gate(start){
 scan();var done=false,fin=function(banned){if(done)return;done=true;if(banned){rec=banned;writeAll(rec);show(rec)}else start()};
 var s=readSync();if(s)return fin(s);
 idb('get',null,function(v){var p=parse(v);if(p)return fin(p);
  fp=fingerprint();
  if(!CFG.SERVER)return fin(null);
  remote('/check?fp='+fp,null,4000).then(function(r){
   if(r&&r.j&&r.j.banned)return fin({v:1,id:'remote',t:Date.now(),r:'device ban',fp:fp});
   if(!r&&CFG.FAIL_CLOSED){done=true;document.body.textContent='Could not verify this device. Check your connection and reload.';return}
   fin(null)})});
 setTimeout(function(){if(!done)fin(null)},9000)}
// a debugger pausing the page (breakpoints, step-through) stops every timer: if a 500 ms tick arrives >3 s late while the tab is visible, that was not the OS
var lastTick=Date.now();
setInterval(function(){var n=Date.now(),late=n-lastTick;lastTick=n;if(late>3000&&document.visibilityState==='visible'&&!rec)signal('page was paused (debugger?)',2)},500);
// keep the ban alive while the page is open: re-create the screen / copies if anything is deleted
setInterval(function(){if(!rec){scan();return}if(!host||!host.isConnected){shown=false;show(rec)}if(!intact(rec))writeAll(rec)},1500);
try{window.addEventListener('storage',function(){if(rec&&!intact(rec))writeAll(rec)})}catch(e){}
var API=Object.freeze({gate:gate,trigger:trigger,signal:signal,sha:sha256,get banned(){return !!rec}});
try{Object.defineProperty(window,'__Ban',{value:API,writable:false,configurable:false,enumerable:false})}catch(e){}
// If something got to window.__Ban before us (a script injected ahead of the page that would swallow every signal and wave the game through) we cannot
// remove it, but we CAN notice: ban the device right now, kill the game and keep checking.
function ownApi(){try{return Object.getOwnPropertyDescriptor(window,'__Ban').value===API}catch(e){return false}}
setTimeout(function(){if(!ownApi())trigger('security module replaced')},0);
})();
