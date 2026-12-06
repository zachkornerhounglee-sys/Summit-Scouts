// Mobile / touch controls (global `Mobile`). Loaded after main.js. It adds no new game logic: it turns touches into the same key events the keyboard sends,
// so every system (climbing, inventory, emotes, rope, map...) works unchanged and rebinding still applies.
//   left side  : floating stick (move / climb; push it all the way out to run)      right side : drag to look
//   GRAB       : tap to hold on, tap again to let go (or "hold the button", see Settings)     JUMP: jump / lunge / get up
//   top slots  : tap an item to use it       "..." : ping, rope, help, lamp, map, zoom, emotes, drop/swap, photo, stats, mic
// Settings > Game > Touch controls: Auto / Always on / Off, look speed, button size, left-handed layout.
const Mobile=(()=>{
 if(typeof Ctx==='undefined'||typeof TouchUI==='undefined'){return null}
 const P=Ctx.P,rd=Ctx.renderer.domElement,M={},clampN=(x,a,b)=>x<a?a:x>b?b:x;
 const active=()=>TouchUI.on();
 // ---------- styles ----------
 const st=document.createElement('style');st.textContent=`
 #touchroot{position:fixed;inset:0;z-index:5;pointer-events:none;touch-action:none}   /* NOT #tc: that id is the Settings > Controls panel */
 .tbtn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border:3px solid var(--edge);background:linear-gradient(var(--wood),var(--wood2));color:var(--ink);font:700 11px/1.05 "Fredoka",system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;box-shadow:0 4px 0 #0007;opacity:.86;pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none;text-align:center}
 .tbtn b{font-size:1.9em;line-height:1;font-weight:400;text-transform:none}
 .tbtn.f{position:fixed;border-radius:50%}.tbtn.on{filter:brightness(1.3);transform:translateY(2px);box-shadow:0 2px 0 #0007}.tbtn.latched{outline:4px solid var(--note);outline-offset:1px}
 #tgrab{font-size:15px}#tgrab b{font-size:1.6em}
 #tstick{position:fixed;border-radius:50%;border:3px solid var(--cream);background:#2b1a0e44;transform:translate(-50%,-50%);opacity:.28;transition:opacity .15s;pointer-events:none}#tstick.act{opacity:.9}
 #tknob{position:absolute;left:50%;top:50%;margin:-26px 0 0 -26px;width:52px;height:52px;border-radius:50%;background:radial-gradient(#f4ecd6,#cf9a55);border:3px solid var(--edge);box-shadow:0 3px 0 #0006}
 #tpanel{position:fixed;inset:0;z-index:6;display:none;align-items:center;justify-content:center;background:#0007;pointer-events:auto}#tpanel.open{display:flex}
 #tpanel .g{display:grid;grid-template-columns:repeat(5,66px);gap:8px;padding:14px;background:var(--cream);border:4px solid var(--edge);border-radius:16px;box-shadow:6px 6px 0 #0006;max-width:96vw}
 #tpanel .tbtn{width:66px;height:62px;border-radius:12px;opacity:1}#tpanel h3{grid-column:1/-1;margin:0;text-align:center;font-size:14px;color:var(--ink);letter-spacing:.1em;text-transform:uppercase}
 body.touch #slots{top:max(52px,calc(env(safe-area-inset-top) + 44px));bottom:auto;left:50%;right:auto;transform:translateX(-50%);flex-direction:row;align-items:center;gap:8px;z-index:5}
 body.touch #slots .ld,body.touch #slots .gl{display:none}body.touch #slots .grp{padding-top:0;gap:4px}body.touch #slots .grp:nth-child(3){order:-1}
 body.touch .sl,body.touch .sl.pk{width:40px;height:40px;border-width:2px;border-radius:9px;pointer-events:auto}body.touch .sl b{font-size:19px}body.touch .sl span{display:none}body.touch .sl i{font-size:9px;left:3px;top:0}
 body.touch #hud{width:min(34vw,300px);bottom:max(10px,env(safe-area-inset-bottom))}body.touch #sbar{height:26px;padding:3px;border-width:3px}body.touch .seg .ic{width:24px;height:24px;top:-30px}
 body.touch #compass{top:max(8px,env(safe-area-inset-top));font-size:12px;padding:3px 12px 3px 8px}body.touch #needle{font-size:20px}
 body.touch #alt{top:max(8px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));font-size:15px}body.touch #alt small{font-size:11px}
 body.touch #team{top:max(10px,env(safe-area-inset-top));left:calc(max(10px,env(safe-area-inset-left)) + 56px);font-size:12px}
 body.touch #msg{top:24%;font-size:18px;padding:0 12px}body.touch #hint{bottom:auto;top:calc(max(52px,env(safe-area-inset-top) + 44px) + 48px);max-width:60vw;font-size:11px}
 body.touch #mini{left:max(12px,env(safe-area-inset-left));top:60px;bottom:auto;width:84px;height:84px;border-width:3px}body.touch #xhud{left:calc(max(12px,env(safe-area-inset-left)) + 92px);top:58px;font-size:11px}body.touch #xhud b{font-size:15px}
 body.touch #head{top:calc(max(52px,env(safe-area-inset-top) + 44px) + 46px);font-size:11px}body.touch #toasts{top:110px;right:12px;width:220px}body.touch #prompt{bottom:96px;font-size:15px}
 body.touch #lampb{left:auto;right:12px;bottom:auto;top:150px;font-size:11px}body.touch #pump{left:calc(50% - min(17vw,150px) - 46px);bottom:10px}body.touch .mic{left:auto;right:12px;top:150px;bottom:auto;font-size:11px}
 body.touch #cross{opacity:.8}
 `;document.head.appendChild(st);
 // ---------- DOM ----------
 const root=document.createElement('div');root.id='touchroot';root.className='hide';
 const mk=(cls,id,html,a,extra)=>{const d=document.createElement('div');d.className='tbtn '+cls;if(id)d.id=id;d.dataset.a=a;d.setAttribute('role','button');d.innerHTML=html;if(extra)Object.assign(d.dataset,extra);return d};
 const B={grab:mk('f','tgrab','<b>\u270A</b>GRAB','grab'),jump:mk('f','tjump','<b>\u2B06</b>JUMP','jump',{h:'1'}),pick:mk('f','tpick','<b>\u{1F9E4}</b>TAKE','pickup'),more:mk('f','tmore','<b>\u22EF</b>MORE','more'),menu:mk('f','tmenu','<b>\u2630</b>','menu'),zoomoff:mk('f hide','tzoomoff','<b>\u{1F52D}</b>OFF','latch',{k:'zoom'})};
 const stick=document.createElement('div');stick.id='tstick';const knob=document.createElement('div');knob.id='tknob';stick.appendChild(knob);
 const panel=document.createElement('div');panel.id='tpanel';const grid=document.createElement('div');grid.className='g';panel.appendChild(grid);
 const ITEMS=[['ping','\u{1F4CD}','Ping'],['rope','\u{1FAA2}','Rope'],['help','\u{1F91D}','Help'],['claw','\u{1FA9D}','Claw'],['lamp','\u{1F526}','Lamp'],['map','\u{1F5FA}\uFE0F','Map'],
  ['latch:zoom','\u{1F52D}','Zoom'],['emote','\u{1F64C}','Emote'],['stats','\u{1F4CA}','Stats'],['photo','\u{1F4F7}','Photo'],['limp','\u{1F635}','Limp'],
  ['give','\u{1F381}','Give'],['mode:drop','\u2B07\uFE0F','Drop'],['mode:swap','\u{1F501}','Swap'],['latch:voice','\u{1F3A4}','Mic'],['close','\u2715','Close']];
 const EM=[['wave','\u{1F44B}','Wave'],['cheer','\u{1F64C}','Cheer'],['point','\u{1F449}','Point'],['clap','\u{1F44F}','Clap'],['dance','\u{1F57A}','Dance'],['highfive','\u270B','High 5'],['thumbs','\u{1F44D}','Thumbs'],['sit','\u{1FA91}','Sit']];
 const fill=(list,emo)=>{grid.innerHTML='<h3>'+(emo?'Emote':'Actions')+'</h3>';list.forEach(it=>{let a=it[0],ex;if(emo){ex={e:it[0]};a='em'}else if(a.startsWith('latch:')){ex={k:a.slice(6)};a='latch'}else if(a.startsWith('mode:')){ex={m:a.slice(5)};a='mode'}
   grid.appendChild(mk('',null,'<b>'+it[1]+'</b>'+it[2],a,ex))})};
 root.append(stick,B.grab,B.jump,B.pick,B.more,B.menu,B.zoomoff);document.body.append(root,panel);
 // ---------- key plumbing: everything becomes ordinary keyboard events ----------
 const held=new Set(),latched=new Set();let slotMode=null,latchT=0;
 const fire=(type,code)=>{try{window.dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true}))}catch(e){console.warn(e)}};
 const down=code=>{if(!code||held.has(code))return;held.add(code);fire('keydown',code)};
 const up=code=>{if(!code||!held.has(code))return;held.delete(code);fire('keyup',code)};
 const setKey=(code,on)=>on?down(code):up(code);
 const tap=(code,ms=70)=>{down(code);setTimeout(()=>up(code),ms)};
 const releaseAll=()=>{for(const c of [...held])up(c);latched.clear();grabOn=false;slotMode=null;stickEnd(true);lk=null;btns.clear();own.clear();for(const b of root.querySelectorAll('.tbtn'))b.classList.remove('on','latched');grid.querySelectorAll('.latched').forEach(b=>b.classList.remove('latched'))};
 // ---------- layout ----------
 let st0=null,lk=null,grabOn=false;const btns=new Map(),own=new Set();
 function layout(){const u=clampN(+S.tsize||1,.8,1.4),L=!!S.lefty,side=L?'left':'right',other=L?'right':'left',sa=L?'env(safe-area-inset-left)':'env(safe-area-inset-right)',sb='env(safe-area-inset-bottom)';
  const put=(el,size,x,y)=>{el.style.width=el.style.height=size*u+'px';el.style[side]='calc('+x*u+'px + '+sa+')';el.style[other]='auto';el.style.bottom='calc('+y*u+'px + '+sb+')';el.style.top='auto'};
  put(B.grab,96,22,22);put(B.jump,72,22+96+12,18);put(B.pick,60,28,22+96+10);put(B.more,52,32,22+96+10+60+10);
  B.menu.style.width=B.menu.style.height=46*u+'px';B.menu.style.left='calc(10px + env(safe-area-inset-left))';B.menu.style.top='calc(8px + env(safe-area-inset-top))';B.menu.style.right=B.menu.style.bottom='auto';
  B.zoomoff.style.width=B.zoomoff.style.height=50*u+'px';B.zoomoff.style.left='calc(10px + env(safe-area-inset-left))';B.zoomoff.style.top='170px';B.zoomoff.style.right=B.zoomoff.style.bottom='auto';
  stick.style.width=stick.style.height=124*u+'px';knob.style.transform='translate(0,0)';
  if(!st0){stick.style.left=(L?innerWidth-(100*u):100*u)+'px';stick.style.top=(innerHeight-110*u)+'px';stick.style.right='auto';stick.style.bottom='auto'}}
 // ---------- stick ----------
 const SR=()=>58*clampN(+S.tsize||1,.8,1.4);
 function stickStart(id,x,y){st0={id,ox:x,oy:y};stick.style.left=x+'px';stick.style.top=y+'px';stick.classList.add('act');knob.style.transform='translate(0,0)'}
 function stickMove(x,y){const r=SR();let dx=x-st0.ox,dy=y-st0.oy;const len=Math.hypot(dx,dy);if(len>r){dx*=r/len;dy*=r/len}
  knob.style.transform='translate('+dx+'px,'+dy+'px)';const vx=dx/r,vy=dy/r,K=S.keys;
  setKey(K.fwd,vy<-.35);setKey(K.back,vy>.35);setKey(K.left,vx<-.35);setKey(K.right,vx>.35);setKey(K.run,Math.hypot(vx,vy)>.96)}
 function stickEnd(quiet){if(!st0&&quiet!==true)return;st0=null;stick.classList.remove('act');knob.style.transform='translate(0,0)';const K=S.keys;for(const c of [K.fwd,K.back,K.left,K.right,K.run])up(c);layout()}
 // ---------- look ----------
 function lookBy(dx,dy){const k=.0045*(S.sens||1)*(S.tlook||1);P.yaw-=dx*k;P.pitch=clampN(P.pitch-dy*k,-1.5,1.5)}
 // ---------- grab (latching by default so both thumbs stay free) ----------
 function grabPress(){const code=S.keys.grab;if(S.tgrab==='hold'){down(code);return}
  if(grabOn){grabOn=false;up(code)}else{grabOn=true;latchT=performance.now();down(code)}}
 function grabRelease(){if(S.tgrab==='hold')up(S.keys.grab)}
 // ---------- panel / actions ----------
 const openPanel=emo=>{fill(emo?EM:ITEMS,emo);syncLatch();panel.classList.add('open')},closePanel=()=>panel.classList.remove('open');
 function syncLatch(){grid.querySelectorAll('.tbtn').forEach(b=>b.classList.toggle('latched',b.dataset.a==='latch'&&latched.has(b.dataset.k)));B.zoomoff.classList.toggle('hide',!latched.has('zoom'))}
 function latch(k){const code=S.keys[k];if(latched.has(k)){latched.delete(k);up(code)}else{latched.add(k);down(code)}syncLatch()}
 function press(id,btn){own.add(id);btns.set(id,btn);btn.classList.add('on');const a=btn.dataset.a;
  switch(a){
   case 'grab':grabPress();break;
   case 'more':panel.classList.contains('open')?closePanel():openPanel(false);break;
   case 'menu':tap('Escape',50);break;
   case 'emote':openPanel(true);break;
   case 'em':if(typeof Social!=='undefined')Social.setEmote(btn.dataset.e);closePanel();break;
   case 'latch':latch(btn.dataset.k);closePanel();break;
   case 'mode':slotMode=btn.dataset.m;closePanel();Ctx.msg('Tap an item slot to '+slotMode,2.2);break;
   case 'stats':{closePanel();const sc=S.keys.stats;down(sc);setTimeout(()=>up(sc),3500);break}
   case 'close':closePanel();break;
   default:{const code=S.keys[a];if(btn.dataset.h==='1')down(code);else tap(code);if(grid.contains(btn))closePanel()}}}
 function release(btn){btn.classList.remove('on');const a=btn.dataset.a;if(a==='grab')grabRelease();else if(btn.dataset.h==='1')up(S.keys[a])}
 function slotTap(el){const all=[...document.querySelectorAll('#slots .sl')],i=[3,4,5,6,0,1,2][all.indexOf(el)];if(i===undefined)return;const code=S.keys['s'+(i+1)];
  if(slotMode){const mod=S.keys[slotMode];slotMode=null;fire('keydown',mod);fire('keydown',code);fire('keyup',code);fire('keyup',mod);return}
  tap(code,60)}
 // ---------- touch events ----------
 const closest=(el,sel)=>el&&el.closest?el.closest(sel):null;
 function ts(e){if(!active()||!P.on)return;let used=false;
  for(const t of e.changedTouches){const el=t.target,btn=closest(el,'.tbtn');
   if(btn){used=true;press(t.identifier,btn);continue}
   if(closest(el,'#tpanel')){used=true;closePanel();continue}
   const sl=closest(el,'#slots .sl');if(sl){used=true;own.add(t.identifier);slotTap(sl);continue}
   const ov=document.getElementById('xov');if(ov&&closest(el,'#xov')){if(ov.dataset.k==='map'&&!closest(el,'.panel')){try{Exped.openMap(false)}catch{}used=true}continue}
   if(el!==rd&&el!==document.body&&el!==document.documentElement&&el!==root)continue;
   const L=!!S.lefty,moveSide=L?t.clientX>innerWidth*.55:t.clientX<innerWidth*.45;
   if(moveSide&&!st0){own.add(t.identifier);stickStart(t.identifier,t.clientX,t.clientY);used=true}
   else if(!lk){own.add(t.identifier);lk={id:t.identifier,x:t.clientX,y:t.clientY};used=true}}
  if(used&&e.cancelable)e.preventDefault()}
 function tm(e){if(!active())return;let used=false;
  for(const t of e.changedTouches){if(st0&&t.identifier===st0.id){stickMove(t.clientX,t.clientY);used=true}else if(lk&&t.identifier===lk.id){lookBy(t.clientX-lk.x,t.clientY-lk.y);lk.x=t.clientX;lk.y=t.clientY;used=true}}
  if(used&&e.cancelable)e.preventDefault()}
 function te(e){let used=false;
  for(const t of e.changedTouches){if(own.delete(t.identifier))used=true;if(st0&&t.identifier===st0.id)stickEnd();if(lk&&t.identifier===lk.id)lk=null;const b=btns.get(t.identifier);if(b){btns.delete(t.identifier);release(b)}}
  if(used&&e.cancelable)e.preventDefault()}
 addEventListener('touchstart',ts,{passive:false,capture:true});addEventListener('touchmove',tm,{passive:false,capture:true});
 addEventListener('touchend',te,{passive:false,capture:true});addEventListener('touchcancel',te,{passive:false,capture:true});
 // touches must never also act as mouse clicks (that would grab twice); no pinch / double-tap zoom while playing
 for(const n of ['mousedown','mouseup'])addEventListener(n,e=>{if(active()&&P.on&&e.sourceCapabilities&&e.sourceCapabilities.firesTouchEvents){e.stopImmediatePropagation();e.preventDefault()}},true);
 for(const n of ['gesturestart','gesturechange'])addEventListener(n,e=>{if(active())e.preventDefault()});
 // no pointer lock on touch screens (it would only print "click to capture the mouse")
 {const orig=rd.requestPointerLock;rd.requestPointerLock=function(){if(active())return;return orig&&orig.apply(this,arguments)}}
 // ---------- fullscreen, landscape, screen-awake ----------
 let wake=null;
 const goFull=()=>{if(!active())return;try{const d=document.documentElement,f=d.requestFullscreen||d.webkitRequestFullscreen;if(f&&!(document.fullscreenElement||document.webkitFullscreenElement)){const r=f.call(d,{navigationUI:'hide'});r&&r.catch&&r.catch(()=>{})}}catch{}
  try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch{}};
 const keepAwake=async()=>{try{if(navigator.wakeLock&&!wake){wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null})}}catch{wake=null}};
 document.addEventListener('click',e=>{if(closest(e.target,'#play,#resume,.start,#rnext,#rreplay,#rkeep,#lvgo,#xstart'))goFull()},true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&P.on&&active())tap('Escape',50);else if(!document.hidden&&P.on)keepAwake()});
 // ---------- state sync ----------
 let wasOn=false,lastKey='';
 function poll(){const on=active();document.body.classList.toggle('touch',on);const show=on&&P.on;root.classList.toggle('hide',!show);
  if(!on){if(held.size||latched.size)releaseAll();return}
  const key=[S.tsize,S.lefty,innerWidth,innerHeight].join('|');if(key!==lastKey){lastKey=key;layout()}
  // the summit results / photo screens expect pointer lock to drop (which pauses the game on desktop): do the same here
  const ov=document.getElementById('xov');if(P.on&&ov&&!ov.classList.contains('hide')&&(ov.dataset.k==='res'||ov.dataset.k==='pho')){P.on=false;try{show_()}catch{}}
  if(!P.on){if(wasOn){releaseAll();closePanel();wasOn=false}return}
  if(!wasOn){wasOn=true;keepAwake();if(innerHeight>innerWidth)Ctx.msg('Turn your phone sideways for a better view',4)}
  // grab latch follows the game: if the game let go (out of stamina, ragdoll, respawn), un-latch the button
  if(grabOn&&!P.grip&&performance.now()-latchT>600){grabOn=false;up(S.keys.grab)}
  B.grab.classList.toggle('latched',grabOn||(S.tgrab==='hold'&&held.has(S.keys.grab)))}
 const show_=()=>{if(typeof show==='function')show()};
 setInterval(poll,100);addEventListener('resize',()=>{lastKey=''});addEventListener('orientationchange',()=>{lastKey=''});
 layout();poll();
 M.releaseAll=releaseAll;M.layout=()=>{lastKey=''};
 return M})();
