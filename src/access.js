// Access: accessibility + quality-of-life. Global `Access`. Settings live in S (Settings > Access tab, bound with data-s in index.html).
//  colorblind-safe pings : S.cb. Each player's ping gets its own SHAPE (diamond, circle, triangle, square, star, cross) and a colour from the Okabe-Ito
//                          palette, so pings are told apart without relying on hue. Your own pings use the same rules.
//  text size             : S.txt (0.9 - 1.8). Scales messages, hints, ping labels, name tags, the team list and the compass text (CSS zoom).
//  grab: hold or toggle  : S.grabToggle. Tap the grab button to hold on, tap again to let go (main.js onInput / onRelease call Access.grabLatch*).
//  reduce motion         : S.reduceMotion sets shake / bob / FOV effect / motion blur to zero (and restores your old values when turned off).
//  crosshair             : S.xh size, S.xhHi high-contrast outline.
//  pause on focus loss   : S.blurPause (offline only: a multiplayer game cannot pause for the others).
//  quality of life       : hold-to-confirm "give up" is unchanged; added: stamina / health numbers (S.nums), a "last campfire" hint on the map key is not
//                          touched. Everything here is optional and off by default except pause-on-blur.
const Access=(()=>{
 const A={};
 // Okabe-Ito: distinguishable under deuteranopia, protanopia and tritanopia
 const PAL=['#E69F00','#56B4E9','#009E73','#F0E442','#0072B2','#D55E00','#CC79A7'],SHAPES=['\u25C6','\u25CF','\u25B2','\u25A0','\u2605','\u271A'];
 A.pingStyle=(id,col)=>{if(!S.cb)return{g:'\u25C6',c:col};const i=Math.abs((typeof id==='number'?id:hash32(String(id))))%SHAPES.length;return{g:SHAPES[i],c:PAL[i%PAL.length]}};
 A.tagColor=(id,col)=>S.cb?PAL[Math.abs(typeof id==='number'?id:hash32(String(id)))%PAL.length]:col;
 let style,numsEl,prevMotion=null,lastTxt=0,lastXh='',blurT=0;
 function ensure(){if(style||!document.head)return;style=document.createElement('style');document.head.appendChild(style);
  numsEl=document.createElement('div');numsEl.style.cssText='position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:5;pointer-events:none;color:#fff;font:600 13px sans-serif;text-shadow:0 1px 2px #000;display:none;white-space:nowrap';document.body.appendChild(numsEl)}
 function applyCss(){ensure();if(!style)return;const z=clamp(+S.txt||1,.9,1.8),xh=clamp(+S.xh||1,.6,3);
  const key=z+'|'+xh+'|'+!!S.xhHi;if(key===lastXh)return;lastXh=key;
  style.textContent=`
  #msg,#hint,#team,#ctext,#alt,.ping,.mic,#usel,#hz .wn,#tut,.nametag{zoom:${z}}
  #cross{transform:translate(-50%,-50%) scale(${xh})!important;transform-origin:center}
  ${S.xhHi?'#cross{filter:drop-shadow(0 0 2px #000) drop-shadow(0 0 2px #000) contrast(1.6) brightness(1.3)}':''}`}
 function applyMotion(){if(S.reduceMotion&&!prevMotion){prevMotion={shake:S.shake,bob:S.bob,fovfx:S.fovfx,mblur:S.mblur};S.shake=0;S.bob=0;S.fovfx=false;S.mblur=0;try{Game.applyGfx&&Game.applyGfx()}catch{}}
  else if(!S.reduceMotion&&prevMotion){Object.assign(S,prevMotion);prevMotion=null;try{Game.applyGfx&&Game.applyGfx()}catch{}}}
 // ---- grab: hold or toggle (desktop) ----
 let latch=null;
 A.grabLatched=()=>latch;
 // returns true when main.js should swallow this RELEASE (the player toggled the grab on)
 A.grabRelease=code=>{const P=Ctx.P;if(!S.grabToggle||!P.on||latch)return false;if(!(P.hand[0]||P.hand[1]))return false;latch=code;if(typeof Ctx.msg==='function'&&!A._toldGrab){A._toldGrab=1;Ctx.msg('Grab latched: press grab again to let go',2.2)}return true};
 // returns the latched code when this PRESS should end the latch instead of starting a new grab
 A.grabPress=code=>{if(!latch)return null;const c=latch;latch=null;return c};
 A.clearLatch=()=>{latch=null};
 Evt.on('rag',()=>{latch=null});Evt.on('respawn',()=>{latch=null});Evt.on('levelReady',()=>{latch=null});
 // ---- numbers on the status bar ----
 function nums(){const P=Ctx.P;if(!S.nums||!P.on||!numsEl){if(numsEl)numsEl.style.display='none';return}numsEl.style.display='block';numsEl.textContent='HP '+Math.round(P.hp)+'   STA '+Math.round(P.st)+'   '+Math.round(P.p.y)+' m'}
 A.update=dt=>{ensure();applyCss();applyMotion();nums();
  // ping label contrast / shape upgrade for pings created before the setting was changed is not needed: pings last 40 s
  const P=Ctx.P;
  if(latch&&!(P.hand[0]||P.hand[1])&&!P.grip)latch=null;
  if(latch&&!P.grip)latch=null;
  // pause when the window loses focus (offline only)
  if(S.blurPause!==false&&P.on&&!P.paused&&!Net.open&&!document.hasFocus()){blurT+=dt;if(blurT>.4){blurT=0;try{dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'}))}catch{}}}else blurT=0};
 return A})();
