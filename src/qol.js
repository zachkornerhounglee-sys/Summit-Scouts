// qol.js - quality of life. Global `QoL`. Every option lives in S and is bound with data-s in index.html (Settings > Access tab, "Comfort" block).
//  auto performance : S.qolPerf. Watches the frame rate; under ~38 fps it trims view distance, then render resolution, a step at a time, and updates shadows every 2nd frame under ~52 fps.
//                     Everything is given back when it is smooth again. Floors: 50% view distance, 60% resolution. It never touches your quality preset.
//  info strip       : S.qolHud shows summit progress (%), distance to the nearest lit campfire and your best height this run; S.qolTimer adds a run timer.
//  invert look Y    : S.invertY (mouse). Read by main.js's mousemove handler.
//  grass density    : S.grass (0.35 / 0.7 / 1). Read by scenery.js when a mountain is built, so it applies from the next mountain / run.
//  close warning    : S.closeWarn asks the browser to confirm before the tab is closed or reloaded while you are in a run.
//  reset button     : puts display / comfort settings back to defaults. Progress, unlocks, name, look and key bindings are NOT touched.
const QoL=(()=>{
 const Q={perfK:1,resK:1};
 let el,txt='',tNow=0,runT=0,best=-1e9,warned=false,evalT=0,fpsAcc=0,fpsN=0,calm=0,grace=0,lastP=performance.now(),lastLv=null;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function ensure(){if(el||!document.body)return;el=document.createElement('div');
  el.style.cssText='position:fixed;top:8px;right:10px;z-index:5;pointer-events:none;color:#fff;font:600 13px sans-serif;text-shadow:0 1px 2px #000,0 0 6px #0008;text-align:right;line-height:1.35;white-space:pre;display:none';document.body.appendChild(el)}
 const mmss=s=>{s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=s%60,p=n=>(n<10?'0':'')+n;return(h?h+':'+p(m):m)+':'+p(x)};
 Evt.on('levelReady',()=>{runT=0;best=-1e9;grace=6;Q.perfK=Q.resK=1;ema=60;calm=0;fpsAcc=fpsN=0;warned=false;try{Gfx.renderer.shadowMap.needsUpdate=true}catch{}});
 Evt.on('respawn',()=>{grace=3});
 // ---- auto performance ----
 // Three levers, only used while the frame rate is low and given back when it recovers: view distance (perfK, never under 50%), render resolution (resK, never under 60%),
 // and shadow-map updates (every 2nd frame while under ~52 fps; the shadow only trails by one frame). Your quality preset and settings are never changed.
 let ema=60;
 const basePR=()=>{const g=S.gfx;return g==='low'?.6:g==='medium'?1:Math.min(window.devicePixelRatio||1,2)};
 function applyRes(){const r=Gfx.renderer;if(!r)return;const pr=basePR()*Q.resK;if(Math.abs(r.getPixelRatio()-pr)>.01){r.setPixelRatio(pr);dispatchEvent(new Event('resize'))}}
 function shadows(){const r=Gfx.renderer;if(!r||!r.shadowMap)return;const sm=r.shadowMap;
  if(S.qolPerf&&r.shadowMap.enabled&&ema<52){sm.autoUpdate=false;skip^=1;if(skip)sm.needsUpdate=true}else if(!sm.autoUpdate){sm.autoUpdate=true;sm.needsUpdate=true}}
 let skip=0;
 function perf(){
  const now=performance.now(),dt=(now-lastP)/1000;lastP=now;
  if(!S.qolPerf){if(Q.perfK!==1||Q.resK!==1){Q.perfK=Q.resK=1;Props.viewMul=S.view||1;applyRes()}shadows();return}
  const P=Ctx.P;if(!P.on||document.hidden||dt>.25){return}        // paused / hidden / a one-off hitch (level load) do not count
  if(grace>0){grace-=dt;return}
  ema+=(Math.min(1/Math.max(dt,.001),120)-ema)*.05;
  fpsAcc+=1/Math.max(dt,.001);fpsN++;evalT+=dt;
  if(evalT>=2){const f=fpsAcc/fpsN;evalT=0;fpsAcc=fpsN=0;
   if(f<38){calm=0;
    if(Q.perfK>.5){Q.perfK=Math.max(.5,+(Q.perfK-.1).toFixed(2));if(!warned){warned=true;Ctx.msg('Auto performance: lowering detail to keep the game smooth',3)}}
    else if(Q.resK>.6)Q.resK=Math.max(.6,+(Q.resK-.1).toFixed(2))}
   else if(f>58&&(Q.perfK<1||Q.resK<1)){if(++calm>=4){calm=0;if(Q.resK<1)Q.resK=Math.min(1,+(Q.resK+.1).toFixed(2));else Q.perfK=Math.min(1,+(Q.perfK+.1).toFixed(2))}}else calm=0}
  Props.viewMul=(S.view||1)*Q.perfK;applyRes();shadows()}
 // ---- info strip ----
 function strip(dt){
  const P=Ctx.P;ensure();if(!el)return;
  if(!P.on||P.death||(!S.qolHud&&!S.qolTimer)){el.style.display='none';return}
  runT+=dt;tNow+=dt;const y=P.p.y;if(y>best)best=y;
  if(tNow<.25&&txt)return;tNow=0;
  const lines=[];
  if(S.qolTimer)lines.push(mmss(runT));
  if(S.qolHud){
   const lo=Ctx.SPAWN?Ctx.SPAWN.y:0,pk=Ctx.PEAK;
   if(pk>lo+5)lines.push('Summit '+Math.round(clamp((y-lo)/(pk-lo),0,1)*100)+'%');
   let d=1e9;for(const f of Ctx.FIRES||[]){if(f.pos){const q=f.pos.distanceTo(P.p);if(q<d)d=q}}
   if(d<1e8)lines.push('Camp '+(d<1000?Math.round(d)+' m':(d/1000).toFixed(1)+' km'));
   if(best>-1e8)lines.push('Best '+Math.round(best)+' m')}
  txt=lines.join('\n');el.textContent=txt;el.style.zoom=clamp(+S.txt||1,.9,1.8);el.style.display=txt?'block':'none'}
 Q.update=dt=>{perf();strip(dt)};
 // ---- close warning ----
 addEventListener('beforeunload',e=>{if(!S.closeWarn)return;const P=Ctx.P;if(P&&(P.on||P.paused)&&!P.death){e.preventDefault();e.returnValue=''}});
 // ---- reset display & comfort settings (keeps progress, unlocks, name, look and key bindings) ----
 const RESET={sens:1,gfx:'medium',fx:2,vfog:2,bloom:true,mblur:1,godrays:true,view:1,fov:75,shake:1,bob:1,fovfx:true,txt:1,xh:1,xhHi:false,cb:false,nums:false,reduceMotion:false,grabToggle:false,runToggle:false,warn:true,
  qolPerf:true,qolHud:true,qolTimer:false,invertY:false,grass:1,closeWarn:false};
 function wire(){const b=document.getElementById('qolreset');if(!b||b._q)return;b._q=1;let arm=0;
  b.onclick=()=>{if(!arm){arm=1;b.textContent='Click again to confirm';setTimeout(()=>{arm=0;b.textContent='Reset'},3500);return}
   Object.assign(S,RESET);try{save()}catch{}location.reload()}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire);else wire();
 return Q})();
