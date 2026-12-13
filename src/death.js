// Death: what happens when a run ends. Global `Death`.
//  Single player (and a multiplayer team wipe): you collapse where you died, the camera cranes up and drifts away from your body, then a
//  run-stats card slides in with "Respawn" / "Main menu". Nothing teleports you until you choose.
//  Multiplayer knocked-out state (a teammate must use a healing item on you) lives in gear.js (P.down); this only takes over when nobody is left to revive you.
//  main.js hooks: Death.begin(kind) from the death check, Death.tick(dt) while P.death, Death.camera(cam,dt), Death.note('lava').
const Death=(()=>{
 const D={on:false};
 let t=0,snap=null,el=null,dieAt=0,ang0=0,kind='solo',deaths=0,last={k:null,t:0,d:0},busy=false,wired=false;
 const $=id=>el&&el.querySelector('#'+id),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const tmpM=new THREE.Matrix4(),tmpQ=new THREE.Quaternion(),want=V(),look=V(),UP=V(0,1,0);
 const fmt=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(r).padStart(2,'0')};
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

 D.note=(k,d)=>{last={k,t:performance.now(),d:d||0}};
 Evt.on('hurt',e=>D.note('fall',e&&e.d));

 function css(){if(document.getElementById('deathcss'))return;const s=document.createElement('style');s.id='deathcss';s.textContent=`
 body.dying #hud,body.dying #alt,body.dying #cross,body.dying #slots,body.dying #team,body.dying #hint,body.dying #compass,body.dying #ragfx,body.dying #dnb,body.dying #rvb,body.dying #pump,body.dying #lampb,body.dying #xhud,body.dying #mini,body.dying #head,body.dying #altbar,body.dying #pings,body.dying #prompt,body.dying #msg,body.dying #mist{display:none!important}
 #deathfx{position:fixed;inset:0;z-index:30;pointer-events:none;font-family:"Fredoka","Arial Rounded MT Bold",system-ui,sans-serif;color:#f4ecd6}
 #deathfx .gr{position:absolute;inset:0;backdrop-filter:grayscale(0) brightness(1);-webkit-backdrop-filter:grayscale(0) brightness(1);transition:backdrop-filter 3.2s ease,-webkit-backdrop-filter 3.2s ease,background 3.2s ease;background:radial-gradient(ellipse at 50% 50%,#0000 45%,#0000 100%)}
 #deathfx.go .gr{backdrop-filter:grayscale(.85) brightness(.78) contrast(1.05);-webkit-backdrop-filter:grayscale(.85) brightness(.78) contrast(1.05);background:radial-gradient(ellipse at 50% 50%,#0000 35%,#2a0606cc 100%)}
 #deathfx .bar{position:absolute;left:0;right:0;height:0;background:#000;transition:height 1.6s cubic-bezier(.2,.8,.2,1)}
 #deathfx .bar.t{top:0}#deathfx .bar.b{bottom:0}#deathfx.go .bar{height:9vh}
 #deathfx .ttl{position:absolute;left:5vw;top:15vh;opacity:0;transform:translateY(10px);transition:opacity 1.2s ease .5s,transform 1.2s ease .5s;text-shadow:0 4px 0 #000a,0 0 26px #000c}
 #deathfx.go .ttl{opacity:1;transform:none}
 #deathfx .ttl b{display:block;font:900 clamp(40px,8vw,92px)/.95 "Bungee","Arial Black",system-ui,sans-serif;letter-spacing:.04em;color:#ff5a3c}
 #deathfx .ttl span{display:block;margin-top:10px;font-size:clamp(15px,2.2vw,22px);font-weight:700;color:#f4ecd6;max-width:min(520px,60vw)}
 #deathfx .ttl small{display:block;margin-top:4px;font-size:clamp(12px,1.6vw,15px);opacity:.75;font-weight:600;font-style:italic}
 #deathfx .card{position:absolute;right:4vw;top:50%;width:min(390px,92vw);max-height:80vh;overflow:auto;transform:translate(40px,-50%);opacity:0;pointer-events:none;transition:opacity .7s ease,transform .7s cubic-bezier(.2,1.1,.4,1);background:#f4ecd6;color:#2b1a0e;border:4px solid #6b4423;border-radius:16px;padding:16px 18px 14px;box-shadow:6px 6px 0 #0006,0 20px 50px #000a}
 #deathfx.show .card{opacity:1;transform:translate(0,-50%);pointer-events:auto}
 #deathfx .card h2{margin:0 0 8px;font-size:20px;letter-spacing:.06em;text-transform:uppercase}
 #deathfx .prog{height:12px;border-radius:7px;background:#2b1a0e22;border:2px solid #6b4423;overflow:hidden;margin:2px 0 4px}#deathfx .prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#f2501e,#f8c93c);transition:width 1.4s cubic-bezier(.2,.8,.2,1) .5s}
 #deathfx .pl{font-size:12px;font-weight:700;opacity:.75;margin-bottom:8px;display:flex;justify-content:space-between}
 #deathfx .rows{display:grid;grid-template-columns:1fr 1fr;column-gap:14px}
 #deathfx .r{display:flex;justify-content:space-between;gap:8px;padding:5px 2px;border-bottom:1px dashed #0003;font-size:14px;font-weight:700;opacity:0;transform:translateY(6px);transition:opacity .4s ease,transform .4s ease}
 #deathfx.show .r{opacity:1;transform:none}#deathfx .r span{opacity:.7;font-weight:600}#deathfx .r b{white-space:nowrap}
 #deathfx .btns{display:flex;flex-direction:column;gap:8px;margin-top:12px}
 #deathfx .btn{cursor:pointer;user-select:none;text-align:center;padding:11px 14px;border-radius:10px;border:3px solid #6b4423;background:linear-gradient(#cf9a55,#b17a3c);color:#2b1a0e;font-weight:800;font-size:16px;letter-spacing:.03em;box-shadow:0 4px 0 #3a230e}
 #deathfx .btn:hover{filter:brightness(1.1)}#deathfx .btn:active{transform:translateY(2px);box-shadow:0 2px 0 #3a230e}#deathfx .btn.alt{background:linear-gradient(#e6d9b4,#d3c394);font-size:14px}#deathfx .btn small{display:block;font-weight:600;opacity:.7;font-size:11px;margin-top:1px}
 @media(max-width:760px){#deathfx .card{right:50%;top:auto;bottom:11vh;width:min(94vw,420px);max-height:56vh;transform:translate(50%,30px)}#deathfx.show .card{transform:translate(50%,0)}#deathfx .ttl{top:12vh}#deathfx .ttl span{max-width:88vw}#deathfx .rows{grid-template-columns:1fr}}
 `;document.head.appendChild(s)}

 function causeOf(){
  if(kind==='giveup')return['You gave up','You stopped waiting for a healing item.'];
  if(kind==='timeout')return['Ran out of time','The 60 s death timer ran out before anyone healed you.'];
  if(kind==='sacrifice')return['Cursed Skull','You gave your life so your team could keep climbing.'];
  if(kind==='team')return['Team wiped out','Nobody was left standing to pull you back.'];
  const P=Ctx.P,recent=performance.now()-last.t<4500;
  if(last.k==='lava'&&recent)return['Burned in lava','The mountain bites back.'];
  if(last.k==='fall'&&recent&&last.d>0)return['Fatal fall','Impact: -'+Math.round(last.d)+' hp.'];
  if(P.hu<=0)return['Starved','Pack some food next time.'];
  if(P.te<25)return['Froze to death','Camps and lanterns keep you warm.'];
  return['Succumbed to injuries','Bandages and medkits are the only way to heal.']}

 function makeSnap(){
  const P=Ctx.P,r=(typeof Exped!=='undefined'&&Exped.run)||{},peak=Math.max(1,Ctx.PEAK||1),y0=Ctx.SPAWN?Ctx.SPAWN.y:0;
  const maxAlt=Math.max(r.maxAlt||0,P.p.y),pct=Math.max(0,Math.min(100,(maxAlt-y0)/Math.max(1,peak-y0)*100));
  return{t:Math.max(r.t||0,(P.time||0)*1000),maxAlt,pct,ascent:r.ascent||0,falls:r.falls||0,slips:r.slips||0,hurt:r.hurt||0,used:r.used||0,camps:r.camps||0,maxLoad:Math.max(r.maxLoad||0,P.W||0),helps:r.helps||0,
   badges:P.badges||0,badgeMax:(typeof BADGES!=='undefined'?BADGES.length:0)}}

 function build(){
  css();if(el)el.remove();
  const P=Ctx.P,s=snap,[title,sub]=causeOf(),expert=typeof Mod!=='undefined'&&Mod.d&&Mod.d.id==='expert';
  const back=expert||!P.cp?(expert?'Back to the beach':'Restart from the start'):'Respawn at your last camp';
  const lines=['Every summit has a story. This is part of yours.','The mountain wins this round.','Brush off the dust and go again.','Even the best scouts fall.'];
  const rows=[['Time',fmt(s.t)],['Highest point',Math.round(s.maxAlt)+' m'],['Climbed by hand',Math.round(s.ascent)+' m'],['Falls (limp)',s.falls],['Slips',s.slips],['Damage taken',Math.round(s.hurt)+' hp'],['Items used',s.used],['Camps reached',s.camps],['Heaviest load',s.maxLoad.toFixed(1)+' kg'],['Deaths so far',deaths]];
  if(s.badgeMax)rows.push(['Badges',s.badges+' / '+s.badgeMax]);if(s.helps)rows.push(['Teammates helped',s.helps]);
  el=document.createElement('div');el.id='deathfx';
  el.innerHTML=`<div class="gr"></div><i class="bar t"></i><i class="bar b"></i>
  <div class="ttl"><b>${kind==='team'?'WIPED OUT':kind==='giveup'?'GAVE UP':'YOU DIED'}</b><span>${esc(title)}. ${esc(sub)}</span><small>${esc(lines[deaths%lines.length])}</small></div>
  <div class="card"><h2>Your run</h2><div class="prog"><i id="dpg"></i></div><div class="pl"><span>Start</span><span>${Math.round(s.pct)}% of the way up</span><span>Summit</span></div>
  <div class="rows">${rows.map((r,i)=>`<div class="r" style="transition-delay:${.35+i*.07}s"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}</div>
  <div class="btns"><div class="btn" id="dres" role="button" tabindex="0">${esc(back)}<small>Enter</small></div><div class="btn alt" id="dmen" role="button" tabindex="0">Main menu</div></div></div>`;
  document.body.appendChild(el);
  const go=(f)=>e=>{e.preventDefault();e.stopPropagation();f()};
  for(const [id,f] of [['dres',()=>D.respawn()],['dmen',()=>D.menu()]]){const b=$(id);b.addEventListener('click',go(f));b.addEventListener('mousedown',e=>e.stopPropagation());b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')go(f)(e)})}
  if(!wired){wired=true;addEventListener('keydown',e=>{if(!D.on||busy)return;if(e.code==='Enter'||e.code==='NumpadEnter'){if(el&&el.classList.contains('show')){e.preventDefault();e.stopPropagation();D.respawn()}}},true)}
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(el)el.classList.add('go')}));
  setTimeout(()=>{if(el&&D.on){el.classList.add('show');const p=$('dpg');if(p)p.style.width=s.pct+'%'}},2600)}

 // returns true when it took over (the caller then skips the old "teleport to camp" respawn)
 D.begin=k=>{
  const P=Ctx.P;if(D.on)return true;
  if(k==='void'||!isFinite(P.p.y)||P.p.y<-40)return false;   // fell out of the world: nothing to look at
  kind=k||'solo';deaths++;busy=false;t=0;dieAt=performance.now();snap=makeSnap();
  P.down=null;P.hp=0;P.death={t:0};D.on=true;
  try{Ctx.startRag(P.v.clone(),1e9);if(P.rag)P.rag.min=1e9}catch(e){}
  const rp=Ctx.rp;ang0=rp&&rp[2]?Math.atan2(Ctx.camera.position.x-rp[2].x,Ctx.camera.position.z-rp[2].z):0;
  try{document.exitPointerLock&&document.exitPointerLock()}catch(e){}
  document.body.classList.add('dying');build();
  if(typeof Sfx!=='undefined'){try{Sfx.thump&&Sfx.thump()}catch(e){}}
  Evt.emit('died',{kind});return true};

 D.tick=dt=>{const P=Ctx.P;t+=dt;if(P.death)P.death.t=t;P.hp=0;P.st=Math.max(0,P.st)};

 // crane up and away from the body, always looking at it
 D.camera=(cam,dt)=>{
  if(!D.on)return false;
  const rp=Ctx.rp;if(!rp||!rp[2])return false;const b=rp[2];
  const k=Math.min(1,t/5),e=k*k*(3-2*k),ang=ang0+t*.14,rad=3.2+e*14,hgt=1.4+e*12.5;
  want.set(b.x+Math.sin(ang)*rad,b.y+hgt,b.z+Math.cos(ang)*rad);
  cam.position.lerp(want,1-Math.exp(-dt*(1.4+e*1.4)));
  for(let i=0;i<4;i++){const d=Ctx.sdf(cam.position.x,cam.position.y,cam.position.z);if(d>=1.1)break;const n=Ctx.nrm(cam.position.x,cam.position.y,cam.position.z);cam.position.addScaledVector(n,1.1-d)}
  look.set(b.x,b.y+.5+e*.6,b.z);tmpM.lookAt(cam.position,look,UP);tmpQ.setFromRotationMatrix(tmpM);cam.quaternion.slerp(tmpQ,1-Math.exp(-dt*3.2));
  return true};

 function finish(){
  const P=Ctx.P,dur=(performance.now()-dieAt)/1000;
  if(el){el.remove();el=null}document.body.classList.remove('dying');D.on=false;P.death=null;
  P.time=Math.max(0,P.time-dur);                                   // time spent on this screen doesn't count against you
  const r=(typeof Exped!=='undefined'&&Exped.run);if(r&&r.start)r.start+=dur*1000;
  Ctx.respawn()}                                                      // moves you to your camp, resets vitals, re-bases ScoutShield
 D.respawn=()=>{if(!D.on||busy)return;busy=true;finish();try{Ctx.renderer.domElement.requestPointerLock()}catch(e){}busy=false};
 D.menu=()=>{if(!D.on||busy)return;busy=true;finish();const P=Ctx.P;P.on=false;P.paused=false;try{Ctx.show()}catch(e){}if(typeof Game!=='undefined'&&Game.returnToMainMenu)Game.returnToMainMenu();busy=false};
 // the level was rebuilt / world cleared while the screen was up: drop everything without moving anybody
 D.abort=()=>{if(!D.on&&!el)return;if(el){el.remove();el=null}document.body.classList.remove('dying');D.on=false;if(Ctx.P)Ctx.P.death=null;deaths=0};
 Evt.on('levelReady',()=>{deaths=0});
 return D
})();
