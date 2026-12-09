// Hazards: weather you have to climb *around*. Global `Hazards`. Builds on Weather (wind / snow / storm), Gear (icy rock) and Gfx (fog).
//  gusts    : a gust is announced ~1.5 s early (wind streaks + a rising howl cue + screen-edge arrow), then hits. Hanging on one hand during a gust rips
//             that hand off the hold; on two hands it only drains stamina. Bracing (hold the back key while hanging, or stay still) halves the effect.
//             Caves / roofs (Weather.roofed) are safe. Gust timing is a pure function of the wall clock, so a whole room feels the same gust.
//  ice      : hanging on icy rock (cold zones, snow, blizzards) makes grip slippery: extra stamina drain and an extra slip chance. An ice axe
//             (Gear.icy handling) already helps, and so do pitons. A blue shimmer on the crosshair warns you before you grab.
//  whiteout : in blizzard / heavy snow / storm on cold levels, fog closes in to a few metres for a while. Pings and teammates' name tags still show
//             through, and the compass keeps working, so teams have to stick together.
// Everything is read-only against the old systems except: P.hand (to rip a hand off), P.st (stamina) and Gfx.fogEvt (an existing fog multiplier).
const Hazards=(()=>{
 const H={gust:0,gustWarn:0,ice:0,white:0,dirX:1,dirZ:0,on:true};
 let el,streak,iceEl,whiteEl,t=0,lastGust=-9,warned=0,iceHint=0,gustHit=0;
 const GUST_EVERY=11,GUST_LEN=2.4,WARN=1.5;
 function ui(){if(el||!document.body)return;
  const st=document.createElement('style');st.textContent=`
  #hz{position:fixed;inset:0;pointer-events:none;z-index:5;overflow:hidden}
  #hz .wo{position:absolute;inset:0;background:radial-gradient(ellipse at center,#eef3f8e0 0%,#e4ecf4f2 60%,#f4f8fcff 100%);opacity:0;transition:opacity .4s}
  #hz .gs{position:absolute;top:0;bottom:0;width:38%;opacity:0;background:repeating-linear-gradient(100deg,#ffffff00 0 22px,#ffffff44 23px 25px,#ffffff00 26px 60px);filter:blur(1px)}
  #hz .gs.l{left:0;-webkit-mask-image:linear-gradient(90deg,#000,#0000);mask-image:linear-gradient(90deg,#000,#0000)}
  #hz .gs.r{right:0;-webkit-mask-image:linear-gradient(270deg,#000,#0000);mask-image:linear-gradient(270deg,#000,#0000)}
  #hz .ic{position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;box-shadow:0 0 14px 3px #8fe3ffcc inset,0 0 10px 2px #8fe3ff88;opacity:0;transition:opacity .15s}
  #hz .wn{position:absolute;left:50%;top:14%;transform:translateX(-50%);padding:6px 14px;border-radius:14px;background:#0009;color:#fff;font:600 14px sans-serif;opacity:0;transition:opacity .2s;white-space:nowrap}`;
  document.head.appendChild(st);
  el=document.createElement('div');el.id='hz';
  whiteEl=document.createElement('div');whiteEl.className='wo';
  streak=[document.createElement('div'),document.createElement('div')];streak[0].className='gs l';streak[1].className='gs r';
  iceEl=document.createElement('div');iceEl.className='ic';H.warnEl=document.createElement('div');H.warnEl.className='wn';
  el.append(whiteEl,streak[0],streak[1],iceEl,H.warnEl);document.body.appendChild(el)}
 // ---- gust schedule: pure function of the wall clock (+ a hash of the day on Daily, so the daily climb has the same gusts for everyone) ----
 function gustState(){const sec=Date.now()/1000,seed=Mode.daily?Cal.day()%97:0,ph=((sec+seed*3.1)%GUST_EVERY+GUST_EVERY)%GUST_EVERY,idx=Math.floor((sec+seed*3.1)/GUST_EVERY);
  const r=RNG(hash32('gust'+idx+Zone.level));const ang=r()*6.283,power=.55+r()*.45,skip=r()<.35;   // ~1 in 3 slots has no gust: not a metronome
  const start=GUST_EVERY-GUST_LEN-WARN-.5;       // inside the slot: warn, then gust, then calm
  const inWarn=ph>=start&&ph<start+WARN,inGust=ph>=start+WARN&&ph<start+WARN+GUST_LEN;
  return{skip,ang,power,warn:inWarn&&!skip,gust:inGust&&!skip,k:inGust?Math.sin((ph-start-WARN)/GUST_LEN*Math.PI):0,idx}}
 // How strong is the weather right now (0..1)? Wind from Weather + the map's own gust event (level 6) + height.
 function windiness(){const W=typeof Weather!=='undefined'?Weather:null;if(!W)return 0;const P=Ctx.P,ex=clamp(P.p.y/Math.max(60,Ctx.PEAK||150),.15,1);
  let w=W.st.wind*.8+W.st.storm*.5;if(Zone.level===6)w+=.35;if(Zone.level===2&&W.state==='wind')w+=.2;return clamp(w*(.45+.55*ex),0,1)*(typeof Mod!=='undefined'?clamp(.5+Mod.d.wx*.35,.5,1.4):1)}
 H.enabled=()=>(typeof S!=='undefined'?S.hazards!==false:true)&&!(typeof Tutorial!=='undefined'&&Tutorial.on);
 const steady=()=>typeof Social!=='undefined'&&Social.steady&&Social.steady();   // a teammate just gave you a hand
 H.braced=()=>{const K=S.keys;return steady()||!!(Ctx&&Ctx.keys&&Ctx.keys[K.back])};
 // ---- ice: how slippery is the rock under your hands? 0..1 ----
 function iceAmount(){const W=typeof Weather!=='undefined'?Weather:null,G=typeof Gear!=='undefined'?Gear:null;if(!W||!G||!G.icy)return 0;      // Gear decides WHICH rock is icy
  const frost=clamp((W.snowAmt||0)*.6+W.st.cold/22*.4+(Zone.level===3?.2:0),0,1);return clamp(.45+frost*.55,0,1)}                          // weather decides how bad
 H.iceMul=()=>1+H.ice*.6;           // extra stamina drain while hanging on ice
 // ---- whiteout: a scheduled window inside bad cold weather ----
 function whiteTarget(){const W=typeof Weather!=='undefined'?Weather:null;if(!W||!H.enabled())return 0;const bad=W.st.snow*.7+W.st.storm*.6+(Zone.level===3?.15:0);if(bad<.45)return 0;
  const sec=Date.now()/1000,slot=Math.floor(sec/95),r=RNG(hash32('wo'+slot+Zone.level+(Mode.daily?Cal.day():0)));if(r()>.5)return 0;const ph=sec%95;return sstep(8,16,ph)*(1-sstep(52,64,ph))*clamp(bad,.5,1)}
 H.visibility=()=>1-H.white*.85;
 // ---- per frame ----
 H.update=dt=>{ui();const P=Ctx.P;if(!el)return;
  if(!P.on||P.rag||P.death||!H.enabled()){el.style.opacity=0;H.gust=0;H.white=0;if(typeof Gfx!=='undefined')Gfx.fogHaz=1;return}
  el.style.opacity=1;t+=dt;const W=typeof Weather!=='undefined'?Weather:null,roofed=W&&W.roofed,hang=!!(P.hand[0]||P.hand[1]),two=!!(P.hand[0]&&P.hand[1]);
  // gusts
  const w=roofed?0:windiness(),g=gustState();
  H.gustWarn=g.warn&&w>.3?1:0;H.gust=g.gust&&w>.3?g.k*g.power*w:0;
  if(g.gust||g.warn){H.dirX=Math.cos(g.ang);H.dirZ=Math.sin(g.ang)}
  streak[0].style.opacity=(H.gustWarn*.35+H.gust*.9).toFixed(2);streak[1].style.opacity=(H.gustWarn*.35+H.gust*.9).toFixed(2);
  // streaks come from the side the wind blows from (relative to where you look)
  const cam=Ctx.camera,fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),side=H.dirX*fz*-1+H.dirZ*fx;      // >0: wind pushes you toward screen-right
  streak[0].style.transform=side<0?'none':'scaleX(.4)';streak[1].style.transform=side>0?'none':'scaleX(.4)';
  H.warnEl.textContent=H.gustWarn?'\u{1F4A8} Gust incoming: brace!':'';H.warnEl.style.opacity=H.gustWarn?1:0;
  if(H.gustWarn&&!warned){warned=1;if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(140,.5,.12);Evt.emit('gustWarn',{})}if(!H.gustWarn)warned=0;
  if(H.gust>.05&&!roofed){const brace=H.braced()?.5:1,k=H.gust*brace;
   if(hang){
    P.st-=(two?3:7)*k*dt;                                              // clinging against the wind costs effort
    if(Mod.rough()&&k>.42&&performance.now()/1000-lastGust>1.1&&!steady()&&!(typeof Gear!=='undefined'&&Gear.pitonRest&&Gear.pitonRest())){   // pitons are a safe place to sit out a gust
     const idx=two?(Math.random()<.5?0:1):(P.hand[0]?0:1);
     if(two){if(k>.62){P.hand[idx]=null;P.handLost[idx]=0;P.hl=P.hl||[0,0];P.hl[idx]=.7;P.v.x+=H.dirX*1.4;P.v.z+=H.dirZ*1.4;lastGust=performance.now()/1000;Ctx.msg('A gust tears a hand off the hold!',1.5);if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(220,.12,.3)}}
     else{P.hand=[null,null];P.handLost=[0,0];P.regrab=.5;P.v.x+=H.dirX*2.4;P.v.z+=H.dirZ*2.4;P.v.y-=1;lastGust=performance.now()/1000;Ctx.msg('The gust rips you off the wall!',1.8);Evt.emit('slip')}
    }
   }else if(!P.mantle){P.v.x+=H.dirX*k*5.2*dt;P.v.z+=H.dirZ*k*5.2*dt}   // on the ground or in the air a gust just shoves
  }
  // ice
  const iceT=hang&&!steady()?iceAmount():0;H.ice+=(iceT-H.ice)*Math.min(1,dt*2);
  if(hang&&H.ice>.25&&!(typeof Gear!=='undefined'&&Gear.pitonRest&&Gear.pitonRest())){
   const axe=typeof Gear!=='undefined'&&!!Gear.axe;P.st-=H.ice*(axe?.35:1.1)*dt;
   if(Mod.rough()&&P.st>4&&!(P.chalk>0)&&Math.random()<H.ice*(axe?.004:.022)*(two?.5:1)*dt*60*.12){P.hand=[null,null];P.handLost=[0,0];P.regrab=.4;P.v.y-=1.5;Ctx.msg('Ice! Your hands slip!',1.2);Evt.emit('slip')}}
  // crosshair shimmer when aiming at iced rock you could grab
  iceHint+=dt;if(!hang&&iceHint>.25){iceHint=0;const sc=iceAmount();iceEl.style.opacity=sc>.45?.9:0}else if(hang)iceEl.style.opacity=H.ice>.3?.55:0;
  // whiteout
  const wt=whiteTarget();H.white+=(wt-H.white)*Math.min(1,dt*.7);whiteEl.style.opacity=(H.white*.72).toFixed(2);
  if(typeof Gfx!=='undefined')Gfx.fogHaz=1+H.white*7;
  if(H.white>.5&&!H._announced){H._announced=1;Ctx.msg('Whiteout: stay close to your team',2.5)}if(H.white<.1)H._announced=0};
 H.reset=()=>{H.gust=H.gustWarn=H.ice=H.white=0;warned=0;if(typeof Gfx!=='undefined')Gfx.fogHaz=1};
 Evt.on('levelReady',()=>{try{H.reset()}catch{}});
 return H})();
