// Early browser API baseline for the runtime integrity monitor. This is a tamper signal, not a secret.
(function(){
  var refs={random:Math.random,dateNow:Date.now,perfNow:performance.now,raf:window.requestAnimationFrame};
  var check=function(){return Math.random===refs.random&&Date.now===refs.dateNow&&performance.now===refs.perfNow&&window.requestAnimationFrame===refs.raf};
  try{Object.defineProperty(window,'__ssNativeCheck',{value:check,writable:false,configurable:false,enumerable:false})}catch(e){}
})();
// ---- inline loader: starts downloading every game file at once (in parallel) the moment the page opens, drives the loading bar,
// then runs the scripts in order. Works from file:// too (no preloading there; the bar then follows each script as it runs).
(function(){
 var cur=0,els={},t0=Date.now(),pendP={};window.__bootCap=0;
 function $(i){return els[i]||(els[i]=document.getElementById(i))}
 function draw(){var w=Math.round(cur*100)+'%',a=$('lbar'),b=document.querySelector('#loading .bar i'),p=$('lpct');
  if(a&&a.firstElementChild)a.firstElementChild.style.width=w;if(b)b.style.width=w;if(p)p.textContent=w}
 window.__bootSet=function(p,t,reset){p=Math.max(0,Math.min(1,p));if(reset||p>cur)cur=p;draw();if(t){var s=$('lstage');if(s)s.textContent=t}};
 // between real events the bar creeps toward the next milestone so a long download never looks frozen
 var iv=setInterval(function(){if(!document.getElementById('boot')&&document.readyState!=='loading'){clearInterval(iv);return}
  if(window.__bootCap>cur+.01){cur+=(window.__bootCap-cur)*.04}draw();
  if(!started&&Date.now()-t0>5000){var pn=Object.keys(pendP).map(function(f){return f.split('/').pop()});if(pn.length){var ps=$('lstage');if(ps)ps.textContent='Still downloading: '+pn.join(', ')+' ('+Math.round((Date.now()-t0)/1000)+' s)'}}
  if(Date.now()-t0>25000){var s=$('lslow');if(s)s.style.opacity=1}},300);
 document.addEventListener('DOMContentLoaded',draw);
 var CDN='https://cdn.jsdelivr.net/npm/';

 // DEV = every source file separately (what you edit). If dist/game.js exists (node tools/build.js) the game runs from that single protected bundle instead.
 var DEV=[[CDN+'three@0.149.0/build/three.min.js',9],['src/core.js',1],['src/net.js',1],['src/ui.js',2],['src/models.js',50],['src/terrain.js',3],['src/levels.js',3],['src/gltf.js',1],['src/gfx.js',2],['src/props.js',1],['src/scenery.js',2],['src/audio.js',2],['src/daynight.js',1],['src/gear.js',1],['src/weather.js',1],['src/life.js',2],['src/anim.js',2],['src/social.js',1],['src/expedition.js',2],['src/intro.js',2],['src/death.js',1],['src/lobby.js',1],['src/main.js',3],['src/skydive.js',1],['src/mobile.js',1]];
 var BUNDLE=[[CDN+'three@0.149.0/build/three.min.js',9],['dist/game.js',91]];
 var L=BUNDLE,total=0,got=0,settled=0,started=false,failed=[],wd,i;
 var canPre=location.protocol!=='file:'&&(function(){try{return document.createElement('link').relList.supports('preload')}catch(e){return false}})();
 function arm(){clearTimeout(wd);wd=setTimeout(go,12000)}
 function go(){if(started)return;started=true;clearTimeout(wd);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run()}
 function run(){if(!window.__Ban){document.body.textContent='Game files are incomplete (src/ban.js is missing). Re-download the game.';return}window.__Ban.gate(runGame)}
 // three.js is loaded first on its own: scripts run in order, so one hung CDN request used to freeze the whole game. Each mirror gets 8 s, then the next is tried.
 function loadThree(cb){var urls=[CDN+'three@0.149.0/build/three.min.js','https://cdnjs.cloudflare.com/ajax/libs/three.js/r149/three.min.js','https://unpkg.com/three@0.149.0/build/three.min.js'],i=0;
  (function next(){if(window.THREE||i>=urls.length)return cb();var s=document.createElement('script'),done=false,u=urls[i++];pend['three.js']=1;
   var t=setTimeout(function(){if(!done){done=true;next()}},8000);
   s.onload=function(){if(done)return;done=true;clearTimeout(t);delete pend['three.js'];cb()};s.onerror=function(){if(done)return;done=true;clearTimeout(t);next()};
   s.src=u;document.head.appendChild(s)})()}
 function runGame(){var k=0,gx=0,LL=L.filter(function(x){return x[0].indexOf('three')<0});window.__bootCap=.45;window.__bootSet(canPre?.34:.04,'Starting the engine…');
  loadThree(function(){
   if(!window.THREE)failed.push('three.js (every CDN failed or is blocked)');
   LL.forEach(function(x){var s=document.createElement('script');s.src=x[0];s.async=false;pend[x[0]]=1;
    s.onload=s.onerror=function(ev){delete pend[x[0]];if(ev&&ev.type==='error')failed.push(x[0]);k++;gx+=x[1];window.__bootSet(canPre?.34+.11*k/LL.length:.04+.41*gx/total);if(k===LL.length)done()};
    document.body.appendChild(s)})})}
 function done(){
  if(!failed.length)return;
  // If the protected bundle is missing, stale, or blocked by hosting, fall back to the
  // individual source files instead of leaving the player on the loading screen.
  if(L===BUNDLE){
   console.warn('[Summit Scouts] dist/game.js failed; falling back to src files:',failed.slice());
   L=DEV;failed=[];window.__bootSet(.46,'Bundle unavailable — loading individual game files…',true);
   var j=0,weight=0,all=0;for(var q=0;q<L.length;q++)all+=L[q][1];
   L.forEach(function(x){var s=document.createElement('script');s.src=x[0];s.async=false;
    s.onload=s.onerror=function(ev){if(ev&&ev.type==='error')failed.push(x[0]);j++;weight+=x[1];
     window.__bootSet(.46+.53*weight/all,'Loading game files…');if(j===L.length)showFailure()};
    document.body.appendChild(s)});
   return;
  }
  showFailure();
 }
 function showFailure(){if(!failed.length)return;var m='Could not load: '+failed.join(', ')+'. Check your upload includes the src folder and reload.';
  if(typeof banner==='function')banner(m);else{var d=document.createElement('div');d.style.cssText='position:fixed;left:0;right:0;top:0;z-index:40;background:#b3261e;color:#fff;padding:12px 16px;font:600 14px sans-serif';d.textContent=m;document.body.appendChild(d)}}
 function begin(list){L=list;total=0;for(i=0;i<L.length;i++)total+=L[i][1];
  window.__bootSet(.02,'Downloading game files…');
  if(canPre){window.__bootCap=.33;L.forEach(function(x){var l=document.createElement('link');l.rel='preload';l.as='script';l.href=x[0];pendP[x[0]]=1;
    l.onload=l.onerror=function(){delete pendP[x[0]];got+=x[1];settled++;arm();window.__bootSet(.02+.32*got/total,'Downloading game files… '+settled+'/'+L.length);if(settled===L.length)go()};document.head.appendChild(l)});arm()}
  else{window.__bootCap=.04;go()}}
 // Prefer the single bundled script: avoids dozens of serial script insertions and the old 2.5s HEAD-probe delay.
 // Bundle is OFF by default: dist/game.js is optional (node tools/build.js), and a host that answers a missing file with an HTML page
 // makes the bundle "load" without error, so the fallback never fires and the loading bar hangs forever. Set USE_BUNDLE=true only if dist/game.js is uploaded.
 var USE_BUNDLE=false,pend={};
 window.__bootErrs=[];window.addEventListener('error',function(e){window.__bootErrs.push((e.message||'error')+' @ '+String(e.filename||'').split('/').pop()+':'+(e.lineno||0))});
 setTimeout(function(){if(document.getElementById('boot')){var m='Loading is stuck. '+(Object.keys(pend).length?'Still downloading: '+Object.keys(pend).join(', ')+'. ':'')+(failed.length?'Missing: '+failed.join(', ')+'. ':'')+(window.__bootErrs.length?'First error: '+window.__bootErrs[0]:'No script error was reported.');
  var d=document.createElement('div');d.style.cssText='position:fixed;left:0;right:0;top:0;z-index:99999;background:#b3261e;color:#fff;padding:12px 16px;font:600 14px sans-serif';d.textContent=m;document.body.appendChild(d)}},20000);
 if(USE_BUNDLE&&location.protocol!=='file:')begin(BUNDLE);else begin(DEV);
})();
