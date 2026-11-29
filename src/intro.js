// Intro: a short skippable lore cinematic that plays over the live world when a new run starts (and from Settings > Game > Watch the intro).
// Everything is in-engine: a storm over the sea, the wreck on the beach, six mountains rising through fog, the fire on the summit, a title.
// It drives the camera through the menu-camera hook in main.js (Intro.camera returns true while it has the camera) and borrows two of my
// systems for atmosphere: Weather (a storm with lightning for the first shots, then it clears) and Sfx (thunder, a low drone).
// Skip any time with Space, Enter, Escape or a click.
const Intro=(()=>{
 const I={active:false,timeScale:1,seen:Store.get('introSeen',0)};
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),E=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},lerpV=(a,b,t)=>a.clone().lerp(b,t);
 // The story, one line at a time: [start s, end s, text]
 const LINES=[[.8,4.8,'The storm came out of nowhere.'],[5.1,9,'The plane never made it home.'],[9.6,13.8,'Four scouts. One island. Nothing but wreckage.'],
  [14.6,18.8,'Six mountains rise through the fog,'],[19,22.8,'each one crowned with a fire that will not die.'],[23.2,27.6,'Reach the fire. The fog will carry you on.']];
 const END=31,TITLE=[29.6,31];
 let el,cap,ttl,fade,t=0,skipT=-1,res=null,menuWas='',demo=false,thunder=[],lastLine=-1,world=null;
 function ui(){if(el||!document.body)return;const st=document.createElement('style');st.textContent=`
  #intro{position:fixed;inset:0;z-index:30;pointer-events:auto;display:none;cursor:pointer}#intro.on{display:block}
  #intro .bar{position:absolute;left:0;right:0;height:11vh;background:#000;transition:height 1.2s}#intro .bar.t{top:0}#intro .bar.b{bottom:0}
  #intro .vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,#0000 55%,#000b 100%);pointer-events:none}
  #icap{position:absolute;left:0;right:0;bottom:15vh;text-align:center;color:#f4ecd6;font:italic 600 clamp(20px,3.2vw,38px)/1.3 Georgia,"Fredoka",serif;text-shadow:0 3px 14px #000,0 1px 0 #000;opacity:0;transition:opacity 1s;padding:0 8vw;letter-spacing:.02em}
  #icap.on{opacity:1}
  #ittl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#f4ecd6;font-family:"Bungee","Arial Rounded MT Bold",sans-serif;font-size:clamp(60px,13vw,170px);letter-spacing:.14em;text-shadow:0 6px 0 #0007,0 0 60px #ffb04a;opacity:0;transform:scale(.9);transition:opacity 1.2s,transform 3s}
  #ittl.on{opacity:1;transform:scale(1)}
  #ifade{position:absolute;inset:0;background:#000;opacity:1;transition:opacity 1.6s;pointer-events:none}
  #iskip{position:absolute;right:22px;bottom:14px;color:#f4ecd6aa;font:700 13px "Fredoka",sans-serif;letter-spacing:.08em;text-shadow:0 1px 0 #000}`;document.head.appendChild(st);
  el=document.createElement('div');el.id='intro';el.innerHTML='<div class="bar t"></div><div class="bar b"></div><div class="vig"></div><div id="icap"></div><div id="ittl">CLIMB</div><div id="ifade"></div><div id="iskip">Space to skip</div>';document.body.appendChild(el);
  cap=el.querySelector('#icap');ttl=el.querySelector('#ittl');fade=el.querySelector('#ifade')}
 // ---------- camera shots (functions of the shot's own time u in 0..1) ----------
 function frame(T){const P=Ctx.P,S=Ctx.SPAWN,m=V(Ctx.PX,0,Ctx.PZ),site=(typeof LV!=='undefined'&&LV.crash)||S,Y=V(0,1,0);
  let d=V(S.x-m.x,0,S.z-m.z);if(d.lengthSq()<1)d.set(0,0,1);d.normalize();const side=V(-d.z,0,d.x),top=V(Ctx.PX,Ctx.PEAK*.8,Ctx.PZ);
  const fire=(typeof SUMFIRE!=='undefined'&&SUMFIRE&&SUMFIRE.pos)?SUMFIRE.pos.clone():V(Ctx.PX,Ctx.PEAK,Ctx.PZ);
  // A: low over the sea, storm, drifting toward the wreck
  const A0=site.clone().addScaledVector(d,95).addScaledVector(Y,34),A1=site.clone().addScaledVector(d,22).addScaledVector(side,-6).addScaledVector(Y,7);
  // B: slow orbit of the wreck
  const ang0=Math.atan2(d.z,d.x)+.4,orb=u=>{const a=ang0+u*1.25,r=lerp(17,12,u);return V(site.x+Math.cos(a)*r,site.y+4.2+u*1.4,site.z+Math.sin(a)*r)};
  // C: rise and turn to the mountain
  const C0=orb(1),C1=m.clone().addScaledVector(d,150).addScaledVector(side,24).setY(Ctx.PEAK*.78);
  // D: push in on the summit fire
  const D1=fire.clone().addScaledVector(d,-1).addScaledVector(side,26).addScaledVector(Y,16).addScaledVector(d,34);
  let pos,look,fov;
  if(T<7){const u=T/7;pos=lerpV(A0,A1,E(u));look=site.clone().addScaledVector(Y,2+4*u);fov=lerp(64,56,u);pos.y+=Math.sin(T*9)*.12*(1-u)+Math.sin(T*23)*.05}
  else if(T<14.2){const u=(T-7)/7.2;pos=orb(E(u)*.98+.02*u);look=site.clone().addScaledVector(Y,1.7);fov=56;}
  else if(T<22.4){const u=E((T-14.2)/8.2);pos=lerpV(C0,C1,u);look=lerpV(site.clone().addScaledVector(Y,3),top,E(clamp((T-14.2)/6,0,1)));fov=lerp(58,70,u)}
  else if(T<28.6){const u=E((T-22.4)/6.2);pos=lerpV(C1,D1,u);look=lerpV(top,fire.clone().addScaledVector(Y,3),u);fov=lerp(70,52,u)}
  else{pos=D1.clone();look=fire.clone().addScaledVector(Y,3);fov=52}
  return{pos,look,fov}}
 I.camera=(cam,dt)=>{if(!I.active)return false;dt*=I.timeScale;if(skipT<0)t+=dt;else skipT+=dt;
  const f=frame(Math.min(t,END));for(let k=0;k<6&&Ctx.sdf(f.pos.x,f.pos.y,f.pos.z)<2.5;k++)f.pos.y+=4;   // never end up inside rock
  cam.position.copy(f.pos);cam.lookAt(f.look);if(Math.abs(cam.fov-f.fov)>.01){cam.fov=f.fov;cam.updateProjectionMatrix()}
  // captions
  let li=-1;for(let i=0;i<LINES.length;i++)if(t>=LINES[i][0]&&t<LINES[i][1])li=i;
  if(li!==lastLine){lastLine=li;if(li>=0){cap.textContent=LINES[li][2];cap.classList.add('on')}else cap.classList.remove('on')}
  ttl.classList.toggle('on',t>=TITLE[0]&&t<TITLE[1]+.6);
  // fades: in at the start, out for the last second (or fast when skipping)
  if(skipT>=0){fade.style.transition='opacity .5s';fade.style.opacity='1';if(skipT>.6){I.finish();return true}}
  else{if(t>.4&&t<END-1.4)fade.style.opacity='0';else if(t>=END-1.4)fade.style.opacity='1'}
  // sky: a storm for the first shots, then it clears; thunder rolls in on cue
  if(typeof Weather!=='undefined'){if(t<9&&!I._storm){I._storm=1;Weather.set('storm')}else if(t>=9&&I._storm===1){I._storm=2;Weather.set('clear')}}
  if(typeof Sfx!=='undefined'){if(t>.5&&!I._t1){I._t1=1;try{Sfx.thunder(1800)}catch{}}if(t>3.2&&!I._t2){I._t2=1;try{Sfx.thunder(700)}catch{}}if(t>=TITLE[0]&&!I._t3){I._t3=1;try{Sfx.thump(42,2.4,.5)}catch{}}}
  if(t>=END)I.finish();return true};
 I.finish=()=>{if(!I.active)return;I.active=false;skipT=-1;try{Weather.set(null)}catch{}
  el.classList.remove('on');const m=document.getElementById('menu');if(m)m.style.display=menuWas;Ctx.camera.fov=75;Ctx.camera.updateProjectionMatrix();
  Store.set('introSeen',I.seen=I.seen+1);const r=res;res=null;if(r)r()};
 I.skip=()=>{if(I.active&&skipT<0)skipT=0};
 // plays the intro; resolves when it ends or is skipped. `watch` = launched from Settings (returns to the menu afterwards)
 I.play=(watch)=>new Promise(resolve=>{ui();if(I.active||!el||!Ctx.camera){resolve();return}
  demo=!!watch;res=resolve;t=0;skipT=-1;lastLine=-1;I._storm=0;I._t1=I._t2=I._t3=0;I.active=true;
  const m=document.getElementById('menu');menuWas=m?m.style.display:'';if(m)m.style.display='none';
  try{Sfx.init();Sfx.resume()}catch{}
  fade.style.transition='none';fade.style.opacity='1';cap.classList.remove('on');ttl.classList.remove('on');el.classList.add('on');void fade.offsetWidth;fade.style.transition='opacity 1.6s'});
 const kill=e=>{if(!I.active)return;if(e.type==='keydown'&&!['Space','Enter','Escape','NumpadEnter'].includes(e.code))return;e.preventDefault&&e.preventDefault();e.stopPropagation&&e.stopPropagation();I.skip()};
 addEventListener('keydown',kill,true);addEventListener('mousedown',kill,true);addEventListener('touchstart',kill,{capture:true,passive:false});
 if(document.body)ui();else document.addEventListener('DOMContentLoaded',ui);
 return I})();
