// Weather: clear | fog | rain | snow | wind | storm. Global `Weather`.
// The schedule is a pure function of the wall clock (plus the day, for Daily expeditions) so every player in a room sees the same sky
// without any networking. Each epoch lasts EPOCH seconds; states cross-fade, so an expedition rolls through fronts instead of staying identical.
//  visuals  : height fog + exp fog, overcast sky, darker light, wet sheen / snow on terrain, rain streaks, snowflakes, lightning bolts, tree sway
//  gameplay : visibility (fog), cold (te target), wet grip (stamina drain + slips), gusts that shove you, louder audio (read by Sfx)
const Weather=(()=>{
 const W={st:{wind:.15,rain:0,snow:0,fog:0,storm:0,over:0,cold:0,wet:0,pr:0,ps:0},state:'clear',next:'clear',forced:null,EPOCH:150,wetAmt:0,snowAmt:0,roof:1,roofed:false};
 const PRE={
  clear:{wind:.15,rain:0,snow:0,fog:0,storm:0,over:0,cold:0,w:5,icon:'\u2600\uFE0F',n:'Clear'},
  fog:{wind:.05,rain:0,snow:0,fog:1,storm:0,over:.45,cold:6,w:1.5,icon:'\u{1F32B}\uFE0F',n:'Fog'},
  rain:{wind:.3,rain:1,snow:0,fog:.35,storm:0,over:.72,cold:8,w:1.6,icon:'\u{1F327}\uFE0F',n:'Rain'},
  snow:{wind:.35,rain:0,snow:1,fog:.5,storm:0,over:.62,cold:22,w:1.1,icon:'\u2744\uFE0F',n:'Snow'},
  wind:{wind:1,rain:0,snow:0,fog:0,storm:0,over:.2,cold:6,w:1.3,icon:'\u{1F4A8}',n:'High wind'},
  storm:{wind:.9,rain:1,snow:0,fog:.4,storm:1,over:1,cold:14,w:.9,icon:'\u26C8\uFE0F',n:'Storm'}};
 W.PRE=PRE;
 const keysOf=Object.keys(PRE),bad=new Set(['fog','rain','snow','wind','storm']);
 const epochOf=t=>Math.floor(t/(W.EPOCH*1000));
 // levels have their own climate: swap states that make no sense there (no rain in the canyons, no snow on the volcano...)
 const CLIMATE={1:{rain:'clear',snow:'fog',storm:'wind'},2:{rain:'clear',snow:'clear',storm:'wind',fog:'clear'},3:{rain:'clear',storm:'fog',snow:'fog'},4:{fog:'clear',snow:'rain',storm:'rain'},5:{rain:'wind',snow:'clear',storm:'wind',fog:'wind'},6:{rain:'fog',snow:'fog',storm:'fog',wind:'clear'}}; // each map already has its own signature event (main.js EVT): ambient weather never duplicates it
 function stateFor(ep){const s=stateFor0(ep),m=CLIMATE[Zone.level];return(m&&m[s])||s}
 function stateFor0(ep){const r=RNG(hash32('wx'+ep+(Mode.daily?Cal.day():0))),m=(typeof Mod!=='undefined'?Mod.d.wx:1),ex=(typeof Exped!=='undefined'&&Exped.wxBias)?Exped.wxBias():1;
  let tot=0;const ws=keysOf.map(k=>{const w=PRE[k].w*(bad.has(k)?m*ex:1);tot+=w;return w});let x=r()*tot;for(let i=0;i<keysOf.length;i++){x-=ws[i];if(x<=0)return keysOf[i]}return 'clear'}
 W.forecast=(n=3)=>{const t=Date.now(),ep=epochOf(t),left=(ep+1)*W.EPOCH*1000-t,out=[{state:W.forced||stateFor(ep),in:0}];for(let i=1;i<=n;i++)out.push({state:stateFor(ep+i),in:left/1000+(i-1)*W.EPOCH});return out};
 W.label=()=>PRE[W.state];
 // ---------- particles ----------
 let rain,snow,bolt,boltMat,init=false,flashT=99,flashA=1,strikeT=8,windDir=0,tAcc=0;const BOX=new THREE.Vector3(46,32,46);
 const U={rain:{uCam:{value:new THREE.Vector3()},uTime:{value:0},uAmt:{value:0},uVel:{value:new THREE.Vector3(0,-26,0)},uBox:{value:BOX},uLen:{value:.9},uCol:{value:new THREE.Color(.7,.76,.86)}},
  snow:{uCam:{value:new THREE.Vector3()},uTime:{value:0},uAmt:{value:0},uVel:{value:new THREE.Vector3(0,-1.7,0)},uBox:{value:BOX},uSize:{value:.07},uScale:{value:500}}};
 const RV='attribute vec3 aSeed;attribute float aTail;uniform vec3 uCam,uVel,uBox;uniform float uTime,uAmt,uLen;varying float vA;void main(){vec3 b=aSeed*uBox;vec3 p=b+uVel*uTime*(0.85+0.3*aSeed.x);p=mod(p-uCam,uBox)-uBox*0.5;vec3 wp=uCam+p-normalize(uVel)*uLen*aTail;vec4 mv=viewMatrix*vec4(wp,1.0);gl_Position=projectionMatrix*mv;vA=step(aSeed.z,uAmt)*(1.0-smoothstep(8.0,uBox.x*0.5,length(p.xz)))*smoothstep(0.3,2.0,-mv.z);}';
 const RF='uniform vec3 uCol;varying float vA;void main(){gl_FragColor=vec4(uCol,vA*0.32);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
 const SV='attribute vec3 aSeed;uniform vec3 uCam,uVel,uBox;uniform float uTime,uAmt,uSize,uScale;varying float vA;void main(){vec3 b=aSeed*uBox;vec3 p=b+uVel*uTime*(0.5+aSeed.x*0.8)+vec3(sin(uTime*0.7+aSeed.y*40.0),0.0,cos(uTime*0.6+aSeed.z*40.0))*0.9;p=mod(p-uCam,uBox)-uBox*0.5;vec4 mv=viewMatrix*vec4(uCam+p,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(uSize*uScale/max(0.2,-mv.z),1.5,14.0);vA=step(aSeed.z,uAmt)*(1.0-smoothstep(8.0,uBox.x*0.5,length(p.xz)))*smoothstep(0.3,1.5,-mv.z);}';
 const SF='varying float vA;void main(){float d=length(gl_PointCoord-0.5);gl_FragColor=vec4(vec3(0.95,0.97,1.0),vA*smoothstep(0.5,0.1,d)*0.9);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
 function build(){const scene=Ctx.scene,NR=4200,NS=3200,rnd=Math.random;
  {const g=new THREE.BufferGeometry(),seed=new Float32Array(NR*6),tail=new Float32Array(NR*2),pos=new Float32Array(NR*6);for(let i=0;i<NR;i++){const a=rnd(),b=rnd(),c=rnd();for(let k=0;k<2;k++){seed.set([a,b,c],i*6+k*3);tail[i*2+k]=k}}
   g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aSeed',new THREE.BufferAttribute(seed,3));g.setAttribute('aTail',new THREE.BufferAttribute(tail,1));
   rain=new THREE.LineSegments(g,new THREE.ShaderMaterial({uniforms:U.rain,vertexShader:RV,fragmentShader:RF,transparent:true,depthWrite:false,fog:false}));rain.frustumCulled=false;rain.renderOrder=900;rain.visible=false;scene.add(rain)}
  {const g=new THREE.BufferGeometry(),seed=new Float32Array(NS*3);for(let i=0;i<NS*3;i++)seed[i]=rnd();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(NS*3),3));g.setAttribute('aSeed',new THREE.BufferAttribute(seed,3));
   snow=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:U.snow,vertexShader:SV,fragmentShader:SF,transparent:true,depthWrite:false,fog:false}));snow.frustumCulled=false;snow.renderOrder=901;snow.visible=false;scene.add(snow)}
  boltMat=new THREE.LineBasicMaterial({color:0xdde6ff,transparent:true,opacity:0,fog:false,depthWrite:false,blending:THREE.AdditiveBlending});bolt=new THREE.LineSegments(new THREE.BufferGeometry(),boltMat);bolt.frustumCulled=false;bolt.renderOrder=-400;scene.add(bolt);init=true}
 function strike(){const cam=Ctx.camera.position,az=Math.random()*6.283,dist=500+Math.random()*2200,x=cam.x+Math.cos(az)*dist,z=cam.z+Math.sin(az)*dist,pts=[];
  let cx=x,cy=360+Math.random()*80,cz=z;const seg=16;for(let i=0;i<seg;i++){const nx=cx+(Math.random()-.5)*50,ny=cy-(cy+10)/(seg-i),nz=cz+(Math.random()-.5)*50;pts.push(cx,cy,cz,nx,ny,nz);
   if(Math.random()<.22){let bx=nx,by=ny,bz=nz;for(let k=0;k<4;k++){const ex=bx+(Math.random()-.5)*60,ey=by-26,ez=bz+(Math.random()-.5)*60;pts.push(bx,by,bz,ex,ey,ez);bx=ex;by=ey;bz=ez}}cx=nx;cy=ny;cz=nz}
  bolt.geometry.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));bolt.geometry.computeBoundingSphere();flashT=0;flashA=.6+Math.random()*.4;Evt.emit('lightning',{dist})}
 // ---------- gameplay hooks used by main.js ----------
 W.gripMul=()=>1+W.wetAmt*.32+W.st.wind*.2+W.st.storm*.15+W.snowAmt*.1;           // stamina drain multiplier while hanging
 W.coldOffset=()=>(W.st.cold+(typeof DayNight!=='undefined'?DayNight.n*12:0))*(typeof Mod!=='undefined'?Mod.d.cold:1)*(.5+.5*clamp(Ctx.P.p.y/(PEAK||150),0,1)); // lowers the temperature target
 const _f={x:0,z:0};
 W.gust=(dt,hang)=>{const P=Ctx.P,ex=clamp(P.p.y/(PEAK||150),.1,1),g=Math.max(0,Math.sin(tAcc*.8)*Math.sin(tAcc*1.9+1)),k=W.st.wind*W.st.wind*(3.2+4*W.st.storm)*(.35+.65*ex)*(.5+g)*(hang?.35:1);
  _f.x=Math.cos(windDir)*k;_f.z=Math.sin(windDir)*k;return _f};
 W.slip=(dt,two)=>{const P=Ctx.P,s=W.st,d=typeof Mod!=='undefined'?Mod.d:{stam:1};const wetness=W.wetAmt*.9+W.snowAmt*.35+s.storm*.15,low=1+Math.max(0,1-P.st/60)*2.4,rate=wetness*.045*low*(two?.55:1.2)*(d.stam||1)*(typeof Gear!=='undefined'?Gear.slipMul():1)*(typeof Social!=='undefined'&&Social.steady&&Social.steady()?.12:1);
  if(P.st<4||(wetness<.12&&!(typeof Gear!=='undefined'&&Gear.icy)))return false;return Math.random()<rate*dt};
 W.visibility=()=>clamp(1-W.st.fog*.7-W.st.storm*.25-W.st.snow*.3-W.st.rain*.1,.15,1);
 W.set=s=>{W.forced=s&&PRE[s]?s:null};
 // ---------- per frame ----------
 W.update=dt=>{if(!Ctx||!Ctx.scene)return;if(!init)build();tAcc+=dt;const P=Ctx.P,st=W.st,fxq=typeof S!=='undefined'&&S.fx!==undefined?S.fx:2;
  const t=Date.now(),ep=epochOf(t);W.state=W.forced||stateFor(ep);W.next=stateFor(ep+1);const tgt=PRE[W.state],k=1-Math.exp(-dt/9);
  for(const key of ['wind','rain','snow','fog','storm','over','cold'])st[key]+=(tgt[key]-st[key])*k;
  windDir+=dt*.02*Math.sin(tAcc*.05)+dt*.003;
  const alt=Math.max(0,P.p.y),sb=sstep(.54*PEAK,.75*PEAK,alt);st.pr=st.rain*(1-sb);st.ps=Math.max(st.snow,st.rain*sb*.9);
  // accumulation: surfaces get wet while it rains and dry slowly; snow settles and melts slowly
  W.wetAmt=clamp(W.wetAmt+(st.pr*.08-(st.pr>.05?0:.012))*dt,0,1);W.snowAmt=clamp(W.snowAmt+(st.ps*.03-(st.ps>.05?0:.006))*dt,0,1);st.wet=W.wetAmt;
  // visuals
  const G=Gfx,vf=typeof S!=='undefined'&&S.vfog!==undefined?S.vfog:2;
  G.fogMul=1+st.fog*7+st.storm*2+st.rain*1.2+st.snow*2.5;G.fogTintAmt=clamp(st.over*.7+st.fog*.25,0,.85);G.fogTint.setRGB(.5,.53,.58).lerp(new THREE.Color(.78,.8,.85),st.fog*.6);
  G.HF[0]=[0,.004,.009][vf]*(.35+st.fog*2.2+st.over*.6);G.HF[1]=.032;G.HF[2]=2+Math.sin(tAcc*.05)*3;
  G.WX.over.value=st.over;G.WX.wet.value=W.wetAmt;G.WX.snow.value=W.snowAmt*.85;G.godRays=(typeof S!=='undefined'&&S.godrays===false?0:1)*(1-st.over*.95);
  const dark=1-.78*st.over,u=G.terrainMat&&G.terrainMat.uniforms;
  G.sunL.intensity=G.SUN_INT*dark*G.dayK;G.hemi.intensity=G.AMB_INT*(1-.28*st.over)*G.ambK;if(u){u.uSunCol.value.copy(G.COL.sun).multiplyScalar(G.SUN_INT*dark*G.dayK);u.uSky.value.copy(G.COL.sky).multiplyScalar(G.AMB_INT*(1-.3*st.over)*G.ambK);u.uGround.value.copy(G.COL.ground).multiplyScalar(G.AMB_INT*G.ambK);u.uFill.value.copy(G.fill.color).multiplyScalar(G.fill.intensity);u.uRim.value.copy(G.COL.rim).multiplyScalar(.1+.9*G.dayK)}
  Props.wind.value=.8+st.wind*2.2+st.storm*1.2;
  // lightning: flash envelope + sky bolt + thunder (scheduled by distance in Sfx)
  if(st.storm>.5){strikeT-=dt;if(strikeT<=0){strike();strikeT=5+Math.random()*(16/Math.max(.5,Mod.d.wx*.6))}}
  flashT+=dt;let fl=0;if(flashT<1.2){for(const [p,a] of [[0,1],[.13,.8],[.27,.45]])if(flashT>=p)fl=Math.max(fl,Math.exp(-(flashT-p)*9)*a)}fl*=flashA;G.WX.flash.value=fl;boltMat.opacity=Math.min(1,fl*1.6);bolt.visible=fl>.01;
  // particles
  const cam=Ctx.camera,hd=Ctx.renderer.domElement.height,q=[0,.35,.7,1][fxq];
  const pr=st.pr*q,ps=st.ps*q,drift=Math.cos(windDir)*st.wind*7,driftZ=Math.sin(windDir)*st.wind*7;
  rain.visible=pr>.02&&fxq>0;snow.visible=ps>.02&&fxq>0;
  U.rain.uCam.value.copy(cam.position);U.rain.uTime.value=tAcc;U.rain.uAmt.value=pr;U.rain.uVel.value.set(drift,-26,driftZ);U.rain.uLen.value=.7+st.wind*.5;
  U.rain.uCol.value.setRGB(.7,.76,.86).multiplyScalar(1+fl*2);
  U.snow.uCam.value.copy(cam.position);U.snow.uTime.value=tAcc;U.snow.uAmt.value=ps;U.snow.uVel.value.set(drift*.4,-1.7,driftZ*.4);U.snow.uScale.value=hd*.5;
  // shelter: no rain under a roof / inside an alcove (is there rock directly overhead?)
  W.roofed=Ctx.sdf(cam.position.x,cam.position.y+3,cam.position.z)<.5||Ctx.sdf(cam.position.x,cam.position.y+7,cam.position.z)<.5;
  W.roof+=((W.roofed?.12:1)-W.roof)*Math.min(1,dt*3);U.rain.uAmt.value=pr*W.roof;U.snow.uAmt.value=ps*W.roof};
 return W})();
