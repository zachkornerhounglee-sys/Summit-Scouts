// PhotoMode: a free camera anywhere on the mountain (default key K), on top of the summit group photo (P) that expedition.js already has. Global `PhotoMode`.
//  camera  : mouse look, W/A/S/D move, Space / C up and down, Shift = fast, wheel = zoom (FOV), Q / E roll. Your scout stands still while you shoot.
//  filters : 1-8 or [ ] to cycle: None, Warm, Cool, Noir, Vivid, Faded, Retro, Golden hour.  Live preview uses CSS filter on the canvas; saving bakes it in.
//  frames  : F cycles: None, Polaroid, Film strip, Postcard, Group photo (caption with your team's names, the mountain and the date).
//  HUD     : H hides the controls; Enter / click saves a PNG (and keeps a thumbnail in the Journal); Esc / K leaves.
//  Multiplayer: the world keeps running (others can still see you and the weather still hits), so use it somewhere safe. Offline it also stops hunger and weather damage.
// main.js calls PhotoMode.input(code) and PhotoMode.camera(cam,dt) (true = camera taken); `Exped.afterRender` is bypassed here, saving is done in this file.
const PhotoMode=(()=>{
 const M={on:false};
 const FILTERS=[['None','none',null],['Warm','sepia(.25) saturate(1.25) hue-rotate(-8deg) brightness(1.04)',null],['Cool','saturate(.95) hue-rotate(12deg) brightness(1.02) contrast(1.06)',null],['Noir','grayscale(1) contrast(1.25) brightness(.95)',null],
  ['Vivid','saturate(1.55) contrast(1.12)',null],['Faded','saturate(.7) contrast(.88) brightness(1.1)',null],['Retro','sepia(.5) contrast(1.1) saturate(1.2) hue-rotate(-14deg)','grain'],['Golden hour','sepia(.35) saturate(1.4) brightness(1.06) hue-rotate(-12deg)','glow']];
 const FRAMES=['None','Polaroid','Film strip','Postcard','Group photo'];
 let st=null,el=null,flash=null,hint=null;
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 function ui(){if(el||!document.body)return;
  const s=document.createElement('style');s.textContent=`
  #pm{position:fixed;inset:0;z-index:9;pointer-events:none;display:none;font:600 13px sans-serif;color:#fff;text-shadow:0 1px 2px #000}
  #pm .fr{position:absolute;inset:0;box-sizing:border-box}
  #pm .fr.polaroid{border:22px solid #f6f1e6;border-bottom-width:84px;box-shadow:inset 0 0 0 1px #0002}
  #pm .fr.film{border:30px solid #111;border-left-width:46px;border-right-width:46px;background:repeating-linear-gradient(180deg,#0000 0 26px,#0000 26px 40px)}
  #pm .fr.postcard{border:16px solid #fffaf0;box-shadow:inset 0 0 0 3px #c0392b88}
  #pm .fr.group{border-bottom:92px solid #1d130acc}
  #pm .cap{position:absolute;left:0;right:0;bottom:14px;text-align:center;font:600 18px Georgia,serif;color:#2b1a0e;text-shadow:none}
  #pm .fr.group+.cap,#pm .cap.light{color:#f4e9d0}
  #pm .hud{position:absolute;left:14px;bottom:14px;background:#000a;padding:8px 12px;border-radius:10px;line-height:1.55}
  #pm .tag{position:absolute;right:14px;top:14px;background:#000a;padding:6px 10px;border-radius:10px}
  #pmflash{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:10;transition:opacity .35s}`;
  document.head.appendChild(s);
  el=document.createElement('div');el.id='pm';el.innerHTML='<div class="fr"></div><div class="cap"></div><div class="hud"></div><div class="tag"></div>';document.body.appendChild(el);
  flash=document.createElement('div');flash.id='pmflash';document.body.appendChild(flash)}
 const fmtDate=()=>new Date().toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
 const names=()=>{const a=[S.name];for(const [,p] of Ctx.peers)if(p.n)a.push(p.n);return a};
 const mtn=()=>{try{return(LEVELS[Zone.level-1]&&LEVELS[Zone.level-1].name)||('Mountain '+Zone.level)}catch{return'Mountain'}};
 function caption(){const f=FRAMES[st.fr];if(f==='None')return'';if(f==='Group photo')return names().join(' \u00B7 ')+'  \u2014  '+mtn()+', '+fmtDate();if(f==='Polaroid')return mtn()+' \u00B7 '+fmtDate();if(f==='Postcard')return'Greetings from '+mtn();return''}
 function paint(){ui();const fr=el.firstChild,cap=el.children[1],hud=el.children[2],tag=el.children[3];
  fr.className='fr '+({None:'',Polaroid:'polaroid','Film strip':'film',Postcard:'postcard','Group photo':'group'}[FRAMES[st.fr]]||'');
  cap.textContent=caption();cap.classList.toggle('light',FRAMES[st.fr]==='Group photo'||FRAMES[st.fr]==='Film strip');
  hud.style.display=st.hud?'block':'none';
  hud.innerHTML='<b>Photo mode</b><br>Move: WASD \u00B7 Up/Down: Space / C \u00B7 Fast: Shift<br>Zoom: wheel \u00B7 Roll: Q / E \u00B7 Filter: [ ] or 1-8 \u00B7 Frame: F<br>Hide this: H \u00B7 Take photo: Enter / click \u00B7 Exit: K / Esc';
  tag.textContent='Filter: '+FILTERS[st.fi][0]+'   Frame: '+FRAMES[st.fr]+'   FOV '+Math.round(st.fov);
  Ctx.renderer.domElement.style.filter=FILTERS[st.fi][1]==='none'?'':FILTERS[st.fi][1]}
 M.enter=()=>{const P=Ctx.P;if(M.on||!P.on||P.rag||P.death||(typeof Exped!=='undefined'&&(Exped.photoState||Exped.cine))){return}
  ui();const c=Ctx.camera;st={pos:c.position.clone(),yaw:P.yaw,pitch:P.pitch,roll:0,fov:c.fov||75,fov0:c.fov||75,fi:Store.get('pm_fi',0),fr:Store.get('pm_fr',0),hud:true,body:P.p.clone(),shot:0,k:{}};
  M.on=true;el.style.display='block';P.v.set(0,0,0);if(document.pointerLockElement==null){try{Ctx.renderer.domElement.requestPointerLock()}catch{}}
  Ctx.arms.forEach(a=>{a.sl.visible=a.gl.visible=false});paint();Evt.emit('photoMode',{on:1})};
 M.exit=()=>{if(!M.on)return;M.on=false;el.style.display='none';const P=Ctx.P;Ctx.renderer.domElement.style.filter='';Ctx.camera.fov=st.fov0;Ctx.camera.updateProjectionMatrix();Ctx.arms.forEach(a=>{a.sl.visible=a.gl.visible=true});
  Store.set('pm_fi',st.fi);Store.set('pm_fr',st.fr);st=null;Evt.emit('photoMode',{on:0})};
 // ---- saving: render one frame, bake filter + frame + caption into a 2D canvas ----
 function save(){if(!st||st.shot)return;st.shot=1;const rd=Ctx.renderer;
  try{rd.render(Ctx.scene,Ctx.camera)}catch{}
  const src=rd.domElement,w=src.width,h=src.height,cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');
  try{g.filter=FILTERS[st.fi][1]==='none'?'none':FILTERS[st.fi][1]}catch{}
  g.drawImage(src,0,0,w,h);try{g.filter='none'}catch{}
  const kind=FILTERS[st.fi][2];
  if(kind==='grain'){const im=g.getImageData(0,0,w,h),d=im.data;for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*34;d[i]+=n;d[i+1]+=n;d[i+2]+=n}g.putImageData(im,0,0)}
  if(kind==='glow'){const gr=g.createRadialGradient(w*.75,h*.2,10,w*.75,h*.2,w*.8);gr.addColorStop(0,'rgba(255,200,120,.30)');gr.addColorStop(1,'rgba(255,200,120,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)}
  // vignette
  const vg=g.createRadialGradient(w/2,h/2,Math.min(w,h)*.45,w/2,h/2,Math.max(w,h)*.78);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.28)');g.fillStyle=vg;g.fillRect(0,0,w,h);
  const f=FRAMES[st.fr],u=Math.min(w,h)/1000;
  const band=(x,y,ww,hh,c)=>{g.fillStyle=c;g.fillRect(x,y,ww,hh)};
  if(f==='Polaroid'){const b=22*u*2.2,bb=84*u*2.2;band(0,0,w,b,'#f6f1e6');band(0,0,b,h,'#f6f1e6');band(w-b,0,b,h,'#f6f1e6');band(0,h-bb,w,bb,'#f6f1e6')}
  else if(f==='Film strip'){const b=30*u*2.2,s=46*u*2.2;band(0,0,w,b,'#111');band(0,h-b,w,b,'#111');band(0,0,s,h,'#111');band(w-s,0,s,h,'#111');g.fillStyle='#e8e0cc';for(let y=b;y<h-b;y+=34*u*2.2){g.fillRect(s*.3,y,s*.4,16*u*2.2);g.fillRect(w-s*.7,y,s*.4,16*u*2.2)}}
  else if(f==='Postcard'){const b=16*u*2.2;band(0,0,w,b,'#fffaf0');band(0,h-b,w,b,'#fffaf0');band(0,0,b,h,'#fffaf0');band(w-b,0,b,h,'#fffaf0');g.strokeStyle='rgba(192,57,43,.55)';g.lineWidth=3*u*2.2;g.strokeRect(b,b,w-2*b,h-2*b)}
  else if(f==='Group photo'){band(0,h-92*u*2.2,w,92*u*2.2,'rgba(29,19,10,.82)')}
  const cap=caption();if(cap){const light=f==='Group photo'||f==='Film strip';g.fillStyle=light?'#f4e9d0':'#2b1a0e';g.font='600 '+Math.round(26*u*2)+'px Georgia, serif';g.textAlign='center';g.fillText(cap,w/2,h-(f==='Group photo'?32:f==='Polaroid'?30:24)*u*2.2)}
  flash.style.opacity=.9;setTimeout(()=>{flash.style.opacity=0},60);if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(1800,.04,.12);
  cv.toBlob(b=>{if(b){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='summit-scouts-'+Date.now()+'.png';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}st&&(st.shot=0)},'image/png');
  try{const th=document.createElement('canvas');th.width=320;th.height=Math.round(320*h/w);th.getContext('2d').drawImage(cv,0,0,th.width,th.height);
   if(typeof Exped!=='undefined'&&Exped.photos){Exped.photos.unshift({url:th.toDataURL('image/jpeg',.7),date:Date.now(),names:names()});Exped.photos=Exped.photos.slice(0,6);Store.set('photos',Exped.photos);if(Exped.award)Exped.award('photo')}}catch{}
  Ctx.msg('Photo saved',1.4);Evt.emit('photoMode',{shot:1})}
 M.input=code=>{const K=S.keys;if(!Ctx.P.on&&!M.on)return false;
  if(!M.on){if(K.pmode&&code===K.pmode){M.enter();return true}return false}
  if((K.pmode&&code===K.pmode)||code===K.photo||code==='Escape'){M.exit();return true}
  st.k[code]=1;
  if(code==='Enter'||code==='NumpadEnter'){save();return true}
  if(code==='KeyF'){st.fr=(st.fr+1)%FRAMES.length;paint();return true}
  if(code==='KeyH'){st.hud=!st.hud;paint();return true}
  if(code==='BracketRight'||code==='BracketLeft'){st.fi=(st.fi+(code==='BracketRight'?1:FILTERS.length-1))%FILTERS.length;paint();return true}
  const m=/^Digit([1-8])$/.exec(code);if(m){st.fi=+m[1]-1;paint();return true}
  return true};          // swallow everything else so the scout does not move or use items while you shoot
 M.release=code=>{if(st)st.k[code]=0};
 addEventListener('mousedown',e=>{if(M.on&&document.pointerLockElement&&e.button===0){save();e.stopImmediatePropagation()}},true);
 addEventListener('wheel',e=>{if(!M.on)return;st.fov=clamp(st.fov+Math.sign(e.deltaY)*3,18,100);paint();e.stopImmediatePropagation();e.preventDefault()},{capture:true,passive:false});
 addEventListener('mousemove',e=>{if(!M.on||!document.pointerLockElement)return;st.yaw-=e.movementX*.0022*S.sens;st.pitch=clamp(st.pitch-e.movementY*.0022*S.sens,-1.5,1.5);e.stopImmediatePropagation()},true);
 M.camera=(cam,dt)=>{if(!M.on)return false;const P=Ctx.P;if(P.rag||P.death||P.paused||!P.on){M.exit();return false}
  P.v.set(0,0,0);P.p.copy(st.body);                    // the scout holds still
  const K=S.keys,k=st.k,sp=(k.ShiftLeft||k.ShiftRight?14:4.5)*dt,fx=-Math.sin(st.yaw),fz=-Math.cos(st.yaw),rx=Math.cos(st.yaw),rz=-Math.sin(st.yaw),fy=Math.sin(st.pitch);
  const kd=c=>k[c];let mx=0,my=0,mz=0;
  if(kd(K.fwd)){mx+=fx;mz+=fz;my+=fy}if(kd(K.back)){mx-=fx;mz-=fz;my-=fy}if(kd(K.right)){mx+=rx;mz+=rz}if(kd(K.left)){mx-=rx;mz-=rz}if(kd(K.jump)||kd('Space'))my+=1;if(kd(K.limp)||kd('KeyC'))my-=1;
  const np=st.pos.clone().add(V(mx,my,mz).multiplyScalar(sp));
  // keep the camera out of the rock and near the scout (so the camera cannot wander off the island or into solid terrain)
  if(Ctx.sdf(np.x,np.y,np.z)>.45&&np.distanceTo(st.body)<60)st.pos.copy(np);
  if(k.KeyQ)st.roll-=dt*.8;if(k.KeyE)st.roll+=dt*.8;
  cam.position.copy(st.pos);cam.rotation.order='YXZ';cam.rotation.set(st.pitch,st.yaw,st.roll);cam.fov=st.fov;cam.updateProjectionMatrix();return true};
 Evt.on('levelReady',()=>{if(M.on)M.exit()});
 return M})();
