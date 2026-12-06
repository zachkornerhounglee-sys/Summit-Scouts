// Skydive: the prologue of every Storm Season / No Mercy expedition (single player). Global `Skydive`.
// You start inside the cargo plane, jump when the light is green, free-fall dodging debris, bird flocks and storm cells, then you fall with NO parachute into the sea.
// The drop zone is OUT AT SEA: you always splash down in the water (no way to simply steer onto the island), then a short swim cutscene
// carries you to the landing zone on the shore. Each hit costs health (shown as hearts); bandages and medkits restore it like any other damage.
// While it runs, main.js's update() hands control to Skydive.update() and skips normal physics/survival, and the expedition clock and
// altitude records are paused (see expedition.js). On arrival the integrity monitor is re-based with ScoutShield.reset().
// Phases: plane -> fall (no parachute, straight into the sea) -> splash (dip under + resurface) -> swim (auto-swim to shore, SPACE/ENTER skips).
const Skydive=(()=>{
 const D={active:false,armed:false};
 let st=null,plane=null,beacon=null,hud=null,objs=[],geo=null,mats=null,styled=false,rig=null,rip=[],drops=[];
 const V3=THREE.Vector3,ab=new V3(),ac=new V3(),cp=new V3();
 const SPEED=42,JUMP_AUTO=8,HIT_HP=15;           // plane speed (m/s), seconds until auto-jump, base damage in health points (x difficulty)
 const HEART_HP=20;                               // 5 hearts = 100 health
 const WALL=4;                                    // metres past the splash-zone centre (toward the island) that you can reach
 const LEASH=110;                                 // you can't drift further than this from the splash zone (a steady wind pushes you back)
 const SWIM_SPEED=3.4;                            // m/s, sets the swim cutscene length (clamped 6-16 s)
 // Sea level. If your level code exposes it (Ctx.WATER / Ctx.SEA / global WATER) it is used, otherwise 0. Set Skydive.WATER_Y to override.
 D.WATER_Y=null;
 const waterY=()=>{const C=Ctx;if(typeof D.WATER_Y==='number')return D.WATER_Y;if(typeof C.WATER==='number')return C.WATER;if(typeof C.SEA==='number')return C.SEA;
  if(typeof WATER!=='undefined'&&typeof WATER==='number')return WATER;return 0};
 const lerpA=(a,b,t)=>{let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t};


 // ---------------------------------------------------------------- swim route planning
 // The old swim was a straight line at water height, which cut straight through beaches, rocks and cliffs. Now a small A* search over a coarse grid finds a
 // route from the splash point to the landing zone that stays in water or on ground you could wade / walk over (no steep steps, head clearance), and the
 // camera follows the seabed / ground height along it. If no route is found the straight line is used, but lifted clear of the ground.
 const CELL=2.5;let STEPK=1.6;       // largest height change per cell the route may use (it is a cutscene camera path, not a walkable slope test)
 function planSwim(fromX,fromZ,wy){for(const sk of [1.6,4,8]){STEPK=sk;const r=planSwim1(fromX,fromZ,wy);if(r)return r}return null}
 function planSwim1(fromX,fromZ,wy){const C=Ctx,SP=C.SPAWN,EYEH=C.EYE||1.55,yHi=Math.max(SP.y,wy)+16,cache=new Map();
  const info=(ix,iz)=>{const key=(ix+2048)*4096+(iz+2048);let c=cache.get(key);if(c)return c;
   const x=fromX+ix*CELL,z=fromZ+iz*CELL;let f=C.floorAt(x,z,yHi,wy-30),ok=true;
   if(f===null){if(C.sdf(x,yHi,z)<0)ok=false;f=-99}
   const k=f<=-90?0:clamp((f-(wy-1.3))/1.1,0,1),eye=Math.max(wy+.55,(f<=-90?-1e9:f+EYEH*k));
   if(ok&&C.sdf(x,eye-.3,z)<.45)ok=false;
   c={x,z,f,k,eye,ok};cache.set(key,c);return c};
  const gx=Math.round((SP.x-fromX)/CELL),gz=Math.round((SP.z-fromZ)/CELL),sx=0,sz=0;
  const open=[[0,sx,sz]],g=new Map(),from=new Map(),closed=new Set();const K=(a,b)=>(a+2048)*4096+(b+2048);g.set(K(sx,sz),0);
  const push=n=>{open.push(n);let i=open.length-1;while(i>0){const p=(i-1)>>1;if(open[p][0]<=open[i][0])break;[open[p],open[i]]=[open[i],open[p]];i=p}};
  const pop=()=>{const t=open[0],l=open.pop();if(open.length){open[0]=l;let i=0;for(;;){let a=i*2+1,b=a+1,m=i;if(a<open.length&&open[a][0]<open[m][0])m=a;if(b<open.length&&open[b][0]<open[m][0])m=b;if(m===i)break;[open[m],open[i]]=[open[i],open[m]];i=m}}return t};
  let found=null,iter=0;const N8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  while(open.length&&iter++<9000){const[,cx,cz]=pop(),ck=K(cx,cz);if(closed.has(ck))continue;closed.add(ck);
   if(Math.abs(cx-gx)<=1&&Math.abs(cz-gz)<=1){found=[cx,cz];break}
   const a=info(cx,cz);
   for(const[dx,dz]of N8){const nx=cx+dx,nz=cz+dz,nk=K(nx,nz);if(closed.has(nk))continue;if(Math.abs(nx)>60||Math.abs(nz)>60)continue;const b=info(nx,nz);if(!b.ok)continue;
    const fa=Math.max(a.f,wy-3),fb=Math.max(b.f,wy-3),step=Math.abs(fb-fa),dist=Math.hypot(dx,dz)*CELL;
    if((a.k>0||b.k>0)&&step>CELL*STEPK)continue;
    if(b.f>SP.y+6)continue;
    const ng=g.get(ck)+dist*(b.k>.5?1.5:1)+step*1.2;if(g.has(nk)&&g.get(nk)<=ng)continue;g.set(nk,ng);from.set(nk,ck);
    push([ng+Math.hypot(gx-nx,gz-nz)*CELL,nx,nz])}}
  if(!found)return null;
  // rebuild the cell chain, then resample it along a smoothed polyline at ~1 m spacing
  const chain=[];let k=K(found[0],found[1]);const toIZ=key=>[Math.floor(key/4096)-2048,key%4096-2048];while(k!==undefined){chain.push(toIZ(k));k=from.get(k)}chain.reverse();
  let pts=chain.map(([ix,iz])=>[fromX+ix*CELL,fromZ+iz*CELL]);pts.push([SP.x,SP.z]);
  for(let it=0;it<3;it++){pts=pts.map((p,i)=>i===0||i===pts.length-1?p:[(pts[i-1][0]+p[0]*2+pts[i+1][0])/4,(pts[i-1][1]+p[1]*2+pts[i+1][1])/4])}
  const xs=[],zs=[];let L=0;for(let i=0;i<pts.length-1;i++){const dx=pts[i+1][0]-pts[i][0],dz=pts[i+1][1]-pts[i][1],d=Math.hypot(dx,dz),n=Math.max(1,Math.round(d));for(let j=0;j<n;j++){xs.push(pts[i][0]+dx*j/n);zs.push(pts[i][1]+dz*j/n)}}xs.push(SP.x);zs.push(SP.z);
  const n=xs.length;let ys=new Array(n),ks=new Array(n);
  for(let i=0;i<n;i++){let f=C.floorAt(xs[i],zs[i],yHi,wy-30);if(f===null)f=-99;const kk=f<=-90?0:clamp((f-(wy-1.3))/1.1,0,1);ks[i]=kk;ys[i]=Math.max(wy+.55,f<=-90?-1e9:f+EYEH*kk)}
  {const o=ys.slice();for(let i=0;i<n;i++){let m=o[i];for(let j=Math.max(0,i-1);j<=Math.min(n-1,i+9);j++)m=Math.max(m,o[j]);ys[i]=m}}   // rise early: the camera glides up and over a cliff instead of meeting it
  for(let pass=0;pass<3;pass++){const o=ys.slice();for(let i=0;i<n;i++){let a=0,c=0;for(let j=Math.max(0,i-4);j<=Math.min(n-1,i+4);j++){a+=o[j];c++}ys[i]=Math.max(a/c,wy+.55)}}
  for(let i=0;i<n;i++){let t=0;while(t++<10&&C.sdf(xs[i],ys[i]-.3,zs[i])<.35)ys[i]+=.2}
  // lengths
  const cum=[0];for(let i=1;i<n;i++)cum.push(cum[i-1]+Math.hypot(xs[i]-xs[i-1],zs[i]-zs[i-1]));
  return{xs,zs,ys,ks,cum,L:cum[n-1],n}}
 function pathAt(pa,s){s=clamp(s,0,pa.L);let lo=0,hi=pa.n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(pa.cum[m]<=s)lo=m;else hi=m}const d=pa.cum[hi]-pa.cum[lo]||1,u=(s-pa.cum[lo])/d;
  return{x:lerp(pa.xs[lo],pa.xs[hi],u),z:lerp(pa.zs[lo],pa.zs[hi],u),y:lerp(pa.ys[lo],pa.ys[hi],u),k:lerp(pa.ks[lo],pa.ks[hi],u)}}

 // a new level was built: the next Game.start() may play the dive
 Evt.on('levelReady',()=>{D.armed=true});

 D.eligible=()=>!!(Mod.d.dive&&!Net.open&&Store.get('dive',true)&&Ctx.P.hp>0);
 D.tryStart=()=>{if(!D.armed)return;D.armed=false;if(D.active||!D.eligible())return;begin()};

 // ---------------------------------------------------------------- scene objects
 function shared(){if(geo)return;
  geo={panel:new THREE.BoxGeometry(2.4,.22,1.5),barrel:new THREE.CylinderGeometry(.6,.6,1.5,8),rock:new THREE.OctahedronGeometry(1.15,0),
   bird:new THREE.ConeGeometry(.22,.9,4).rotateX(Math.PI/2),wing:new THREE.BoxGeometry(.9,.04,.32),cloud:new THREE.IcosahedronGeometry(1,1),
   ring:new THREE.RingGeometry(.85,1,40).rotateX(-Math.PI/2),drop:new THREE.SphereGeometry(.13,5,4),
   arm:new THREE.BoxGeometry(.12,.12,.62),hand:new THREE.BoxGeometry(.1,.06,.15)};
  const M=(c,r=.7,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,flatShading:true});
  mats={metal:M(0x9aa3ad,.45,.6),orange:M(0xe06a2c,.6),rock:M(0x5c534b,.95),bird:M(0x25282e,.8),sleeve:M(0xe06a2c,.7),skin:M(0xd9a47a,.8),
   drop:new THREE.MeshBasicMaterial({color:0xdff3ff,transparent:true,opacity:.85,fog:true}),
   cloud:new THREE.MeshBasicMaterial({color:0x3b4150,transparent:true,opacity:.88,fog:true}),
   bolt:new THREE.MeshBasicMaterial({color:0xfff2a0,transparent:true,opacity:.0,fog:false})}}

 function buildPlane(){const g=new THREE.Group(),B=THREE.MeshBasicMaterial;
  const outer=new B({color:0xd9dfe8}),inner=new B({color:0x7c8794,side:THREE.BackSide}),rib=new B({color:0x4b535d}),floor=new B({color:0x5b6470}),seat=new B({color:0x8a5a2b});
  const add=(geom,m,x,y,z,par=g)=>{const o=new THREE.Mesh(geom,m);o.position.set(x,y,z);par.add(o);return o};
  const tube=(r,len,m)=>new THREE.CylinderGeometry(r,r,len,16,1,true).rotateX(Math.PI/2);
  add(tube(2.2,14),outer,0,0,0);add(tube(2.15,14),inner,0,0,0);                              // fuselage, open at the back (+Z)
  add(new THREE.ConeGeometry(2.2,4.5,16).rotateX(-Math.PI/2),outer,0,0,-9.25);                   // nose
  for(let z=-5;z<=6.5;z+=2.3)add(new THREE.TorusGeometry(2.14,.07,5,16),rib,0,0,z);              // ribs
  add(new THREE.BoxGeometry(3.6,.1,14),floor,0,-1.3,0);                                         // cabin floor
  for(const sx of [-1,1]){add(new THREE.BoxGeometry(.5,.12,9),seat,sx*1.65,-.82,-1);add(new THREE.BoxGeometry(.1,.7,9),seat,sx*1.98,-.5,-1)}
  add(new THREE.BoxGeometry(15,.28,3.2),outer,0,-.55,-.8).rotation.y=0;                         // wings
  for(const sx of [-1,1]){add(new THREE.CylinderGeometry(.45,.45,2.4,10).rotateX(Math.PI/2),outer,sx*4.8,-1,-1.6);const p=add(new THREE.BoxGeometry(.1,2.8,.2),rib,sx*4.8,-1,-2.9);p.userData.prop=1}
  add(new THREE.BoxGeometry(.3,3.4,2.6),outer,0,3,6);add(new THREE.BoxGeometry(6,.2,1.8),outer,0,1.2,6.4); // tail
  const lamp=add(new THREE.SphereGeometry(.18,10,8),new B({color:0xff2a2a}),0,1.75,6.4);g.userData.lamp=lamp;
  return g}

 function mkObstacle(type,pos,vel){let m,r,dmgMul=1;
  if(type==='debris'){const k=Math.random();m=new THREE.Mesh(k<.4?geo.panel:k<.7?geo.barrel:geo.rock,k<.4?mats.metal:k<.7?mats.orange:mats.rock);r=1.4}
  else if(type==='birds'){m=new THREE.Group();for(let i=0;i<6;i++){const b=new THREE.Group(),body=new THREE.Mesh(geo.bird,mats.bird);b.add(body);for(const sx of [-1,1]){const w=new THREE.Mesh(geo.wing,mats.bird);w.position.x=sx*.45;w.userData.sx=sx;b.add(w)}
    b.position.set((Math.random()-.5)*4.2,(Math.random()-.5)*2,(Math.random()-.5)*4.2);b.userData.ph=Math.random()*6;m.add(b)}r=3.0}
  else{m=new THREE.Mesh(geo.cloud,mats.cloud);m.scale.setScalar(4.4);r=4.6;dmgMul=1.4}
  m.position.copy(pos);Ctx.scene.add(m);const o={m,type,r,vel,spin:new V3((Math.random()-.5)*2,(Math.random()-.5)*2,(Math.random()-.5)*2),dmgMul,t:Math.random()*9};objs.push(o);return o}

 function spawnWave(){const P=Ctx.P,hard=Mod.d.id==='expert',n=hard?3:2,ahead=hard?135:155,y=P.p.y-ahead;
  const ax=P.p.x+P.v.x*.42,az=P.p.z+P.v.z*.42;                                          // where you will drift to (horizontal speed eases toward your input)
  for(let i=0;i<n;i++){const aimed=i===0,a=Math.random()*6.283,d=aimed?Math.random()*3.5:6+Math.random()*20,
    pos=new V3(ax+Math.cos(a)*d,y+Math.random()*20,az+Math.sin(a)*d),k=Math.random();
   if(k<.22)mkObstacle('birds',pos,new V3((Math.random()-.5)*14,0,(Math.random()-.5)*14));
   else if(k<.36)mkObstacle('cloud',pos,new V3((Math.random()-.5)*3,0,(Math.random()-.5)*3));
   else mkObstacle('debris',pos,new V3((Math.random()-.5)*4,Math.random()*3,(Math.random()-.5)*4))}}

 // ---------------------------------------------------------------- water fx + swimming arms
 function ripple(x,y,z,size=1,life=1.6,op=.7){const m=new THREE.Mesh(geo.ring,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:op,depthWrite:false,fog:true}));
  m.position.set(x,y+.05,z);m.scale.setScalar(.3);Ctx.scene.add(m);rip.push({m,t:0,life,size,op})}
 function droplets(x,y,z,n){for(let i=0;i<n;i++){const m=new THREE.Mesh(geo.drop,mats.drop),a=Math.random()*6.283,s=2+Math.random()*4.5;
   m.position.set(x,y,z);m.scale.setScalar(.6+Math.random()*1.1);Ctx.scene.add(m);drops.push({m,v:new V3(Math.cos(a)*s,5+Math.random()*7,Math.sin(a)*s),t:0})}}
 function fx(dt){const C=Ctx,wy=waterY();
  for(let i=rip.length-1;i>=0;i--){const r=rip[i];r.t+=dt;const k=r.t/r.life;if(k>=1){C.scene.remove(r.m);r.m.material.dispose();rip.splice(i,1);continue}
   r.m.scale.setScalar(.3+r.size*k*6);r.m.material.opacity=r.op*(1-k)}
  for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.t+=dt;d.v.y-=16*dt;d.m.position.addScaledVector(d.v,dt);if(d.t>1.6||d.m.position.y<wy){C.scene.remove(d.m);drops.splice(i,1)}}}
 function buildRig(){const g=new THREE.Group();g.userData.arms=[];
  for(const sx of [-1,1]){const piv=new THREE.Group();piv.position.set(sx*.34,-.4,-.22);
   const up=new THREE.Mesh(geo.arm,mats.sleeve);up.position.z=-.31;const hand=new THREE.Mesh(geo.hand,mats.skin);hand.position.z=-.68;piv.add(up,hand);piv.userData.sx=sx;g.add(piv);g.userData.arms.push(piv)}
  g.visible=false;return g}

 // ---------------------------------------------------------------- HUD
 function css(){if(styled||!document.head)return;styled=true;const s=document.createElement('style');
  s.textContent=`#dv{position:fixed;inset:0;pointer-events:none;z-index:6;color:#fff;font-weight:800;text-shadow:0 2px 0 #000b,0 0 10px #0008}#dv.hide{display:none}
   #dvh{position:absolute;top:14px;left:50%;transform:translateX(-50%);display:flex;gap:6px;font-size:34px;line-height:1}
   #dvh i{font-style:normal;background:linear-gradient(90deg,#ff3b4a var(--f),#3a3f4a var(--f));-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:2px #000a;text-shadow:none}
   #dvi{position:absolute;top:64px;left:50%;transform:translateX(-50%);font-size:15px;text-align:center;opacity:.95}
   #dvt{position:absolute;top:30%;left:50%;transform:translateX(-50%);font-size:34px;text-align:center;white-space:nowrap}#dvt small{display:block;font-size:15px;margin-top:6px;font-weight:700}
   #dvf{position:absolute;bottom:18px;left:50%;transform:translateX(-50%);font-size:13px;opacity:.9;white-space:nowrap}
   #dva{position:absolute;right:26px;top:92px;text-align:center;font-size:13px}#dva b{display:block;font-size:30px;line-height:1;transition:transform .08s}
   #dvw{position:absolute;inset:0;background:radial-gradient(ellipse at center,#1d78b4cc 0%,#0a3f6eee 100%);opacity:0}
   #dvr{position:absolute;inset:0;background:radial-gradient(ellipse at center,#0000 35%,#d3202ccc 100%);opacity:0}#dvr.on{animation:dvr .7s ease-out}@keyframes dvr{0%{opacity:1}100%{opacity:0}}`;
  document.head.appendChild(s)}
 function ui(){css();if(hud)return;hud=document.createElement('div');hud.id='dv';hud.className='hide';
  hud.innerHTML='<div id="dvw"></div><div id="dvr"></div><div id="dvh">'+'<i>\u2665</i>'.repeat(5)+'</div><div id="dvi"></div><div id="dvt"></div><div id="dva"><b>\u25B2</b><span id="dvd"></span></div><div id="dvf"></div>';document.body.appendChild(hud)}
 const q=i=>hud.querySelector(i);
 let hKey='';function hearts(){const hp=Math.max(0,Math.round(Ctx.P.hp));if(hKey===hp)return;hKey=hp;const els=q('#dvh').children;for(let i=0;i<5;i++)els[i].style.setProperty('--f',Math.round(Math.max(0,Math.min(1,(hp-i*HEART_HP)/HEART_HP))*100)+'%')}
 function title(t,sub){q('#dvt').innerHTML=t?t+(sub?'<small>'+sub+'</small>':''):''}

 // ---------------------------------------------------------------- flow
 function begin(){const C=Ctx,P=C.P,SP=C.SPAWN;shared();ui();
  let hx=C.PX-SP.x,hz=C.PZ-SP.z;const hl=Math.hypot(hx,hz);if(hl<1){hx=0;hz=-1}else{hx/=hl;hz/=hl}       // fly in from the open sea toward the mountain
  const hd=new V3(hx,0,hz),alt=(SP.y-1.8)+720,th=Math.atan2(-hx,-hz),wy=waterY();
  // splash zone: open water out to sea from the landing zone (first spot with plenty of clearance from any terrain)
  let tgt=null;for(const dist of [170,140,115,90,70,55]){const x=SP.x-hx*dist,z=SP.z-hz*dist;if(C.sdf(x,wy+1,z)>6){tgt=new V3(x,wy,z);break}}
  if(!tgt)tgt=new V3(SP.x-hx*60,wy,SP.z-hz*60);
  plane=buildPlane();plane.rotation.y=th;const back=SPEED*JUMP_AUTO+20;plane.position.set(tgt.x-hx*back,alt,tgt.z-hz*back);C.scene.add(plane);   // the auto-jump happens right above the splash zone
  // splash-zone beacon (light column + ring on the water)
  beacon=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,260,12,1,true),new THREE.MeshBasicMaterial({color:0x6fd8ff,transparent:true,opacity:.28,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  beacon.position.set(tgt.x,wy+130,tgt.z);C.scene.add(beacon);
  const bring=new THREE.Mesh(new THREE.RingGeometry(7,8.2,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x6fd8ff,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  bring.position.y=-129.7;beacon.add(bring);
  rig=buildRig();C.scene.add(rig);
  st={phase:'plane',t:0,hd,th,inv:0,fallen:0,jumpHeld:true,chute:false,hits:0,gap:Mod.d.id==='expert'?24:34,lamp:0,tgt,wy,pt:0,sw:null,roll:0,wallMsg:-9};
  D.active=true;hKey='';
  P.hand=[null,null];P.handLost=[0,0];P.grip=false;P.mantle=null;P.rag=null;P.use=null;P.dig=null;P.v.set(0,0,0);P.yaw=th+Math.PI;P.pitch=0;
  for(const a of C.arms){a.gl.visible=false;a.sl.visible=false}
  for(const id of ['cross','hint'])$(id).classList.add('hide');hud.classList.remove('hide');q('#dvw').style.opacity=0;
  title('Get ready\u2026','Hard mode starts with a jump over the open sea')}

 function end(msgText){const C=Ctx,P=C.P;D.active=false;
  if(plane){C.scene.remove(plane);plane=null}if(beacon){C.scene.remove(beacon);beacon=null}if(rig){C.scene.remove(rig);rig=null}
  for(const o of objs)C.scene.remove(o.m);objs=[];
  for(const r of rip){C.scene.remove(r.m);r.m.material.dispose()}rip=[];for(const d of drops)C.scene.remove(d.m);drops=[];
  P.v.set(0,0,0);P.groundT=.2;P.regrab=.3;P.pitch=0;camera.rotation.z=0;
  for(const a of C.arms){a.gl.visible=true;a.sl.visible=true}
  for(const id of ['cross','hint'])$(id).classList.remove('hide');if(hud){hud.classList.add('hide');q('#dvw').style.opacity=0}
  if(typeof ScoutShield!=='undefined')ScoutShield.reset();                                   // re-base the integrity monitor on the landing spot
  C.msg(msgText||'Made it ashore!',3.5);Evt.emit('land',{v:6});if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(70,.2,.35)}

 function hit(o){const P=Ctx.P;if(st.inv>0)return;st.inv=.95;st.hits++;
  const dmg=Math.max(1,Math.round(HIT_HP*Mod.d.dmg*o.dmgMul)),before=P.hp;P.hp=Math.max(4,P.hp-dmg);                // a hit hurts but the dive itself never kills you
  const dx=P.p.x-o.m.position.x,dz=P.p.z-o.m.position.z,l=Math.hypot(dx,dz)||1;P.v.x+=dx/l*7;P.v.z+=dz/l*7;
  Evt.emit('hurt',{d:before-P.hp,src:'dive'});if(typeof thump==='function')thump(80,.18,.45);
  Ctx.msg(o.type==='birds'?'Bird strike!  -'+(before-P.hp)+' hp':o.type==='cloud'?'Storm cell!  -'+(before-P.hp)+' hp':'Debris!  -'+(before-P.hp)+' hp',1.6);
  const r=q('#dvr');r.classList.remove('on');void r.offsetWidth;r.classList.add('on');o.m.visible=false;o.dead=true}

 function segHit(a,b,c,r){ab.copy(b).sub(a);const t=Math.max(0,Math.min(1,ac.copy(c).sub(a).dot(ab)/(ab.lengthSq()||1)));return cp.copy(a).addScaledVector(ab,t).distanceTo(c)<r}

 // impact: clear obstacles, burst of spray, then the dip phase
 function splash(){const C=Ctx,P=C.P,wy=st.wy,SP=C.SPAWN;st.phase='splash';st.pt=0;
  for(const o of objs)C.scene.remove(o.m);objs=[];
  P.p.y=wy+.55;P.v.set(0,0,0);
  ripple(P.p.x,wy,P.p.z,1.6,2.2,.85);ripple(P.p.x,wy,P.p.z,1.1,1.5,.6);droplets(P.p.x,wy+.2,P.p.z,34);
  const dx=SP.x-P.p.x,dz=SP.z-P.p.z;st.sw={from:new V3(P.p.x,0,P.p.z),to:new V3(SP.x,0,SP.z),dist:Math.hypot(dx,dz),t:0,dur:Math.max(6,Math.min(16,Math.hypot(dx,dz)/SWIM_SPEED)),stroke:0,lastR:0};
  st.shoreYaw=Math.atan2(-dx,-dz);
  try{const pa=planSwim(P.p.x,P.p.z,wy);if(pa){st.sw.path=pa;st.sw.dur=Math.max(6,Math.min(24,pa.L/3.0));st.sw.dist=pa.L}}catch(e){console.warn('swim route',e)}
  if(rig)rig.visible=false;
  if(typeof thump==='function')thump(60,.3,.5);if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(90,.35,.4);
  C.msg(st.hits?'Splashdown!  '+st.hits+' hit'+(st.hits>1?'s':'')+' on the way down':'Splashdown! Not a scratch',2.4)}

 // splash + swim phases (cutscene: movement is automatic)
 function water(dt,jEdge){const C=Ctx,P=C.P,SP=C.SPAWN,wy=st.wy,cam=C.camera,sw=st.sw;
  if(st.phase==='splash'){st.pt+=dt;let y=wy+.55-2.3*Math.exp(-Math.pow((st.pt-.4)/.5,2));{const fl=C.floorAt(P.p.x,P.p.z,wy+2,wy-30);if(fl!==null)y=Math.max(y,fl+.5)}P.p.y=y;
   q('#dvw').style.opacity=Math.max(0,Math.min(.8,(wy+.15-y)*.7));
   P.yaw=lerpA(P.yaw,st.shoreYaw,Math.min(1,dt*2));P.pitch+=((st.pt<.8?-.55:.05)-P.pitch)*Math.min(1,dt*4);st.roll=Math.sin(st.pt*5)*.05;
   title('');q('#dvi').textContent='';q('#dvf').textContent='';
   if(st.pt>=1.7){st.phase='swim';if(rig)rig.visible=true;P.pitch=-.04;q('#dvw').style.opacity=0;C.msg('Swim to shore!',2)}
   return}
  // swim
  sw.t+=dt;sw.stroke+=dt*3.4;const u=Math.min(1,sw.t/sw.dur),e=(u*u*(3-2*u))*.3+u*.7;
  const bob=Math.sin(st.t*2.2)*.12+Math.sin(st.t*3.7)*.04;let wadeE=0;
  if(sw.path){const pa=sw.path,pt=pathAt(pa,e*pa.L),ah=pathAt(pa,Math.min(pa.L,e*pa.L+5));
   P.p.x=pt.x;P.p.z=pt.z;wadeE=pt.k*pt.k*(3-2*pt.k);P.p.y=pt.y+bob*(1-wadeE);
   const dxs=ah.x-pt.x,dzs=ah.z-pt.z;if(dxs*dxs+dzs*dzs>.04)st.shoreYaw=Math.atan2(-dxs,-dzs);
   // never let the eye end up inside rock
   {let t=0;while(t++<8&&C.sdf(P.p.x,P.p.y-.3,P.p.z)<.3)P.p.y+=.15}}
  else{      // fallback (no route found): straight line, but always above the ground and out of rock
   P.p.x=sw.from.x+(sw.to.x-sw.from.x)*e;P.p.z=sw.from.z+(sw.to.z-sw.from.z)*e;
   const fl=C.floorAt(P.p.x,P.p.z,Math.max(SP.y,wy)+16,wy-30),kk=fl===null?0:clamp((fl-(wy-1.3))/1.1,0,1);wadeE=kk*kk*(3-2*kk);
   P.p.y=Math.max(wy+.55+bob*(1-wadeE),fl===null?-1e9:fl+(C.EYE||1.55)*kk);{let t=0;while(t++<12&&C.sdf(P.p.x,P.p.y-.3,P.p.z)<.3)P.p.y+=.2}}
  P.yaw=lerpA(P.yaw,st.shoreYaw+Math.sin(sw.stroke*.5)*.07*(1-wadeE),Math.min(1,dt*4));P.pitch+=((-.04+Math.sin(sw.stroke)*.02)-P.pitch)*Math.min(1,dt*4);st.roll=Math.sin(sw.stroke*.5)*.05*(1-wadeE);
  // ripples at the hands, one per stroke
  if(sw.stroke-sw.lastR>Math.PI&&wadeE<.5){sw.lastR=sw.stroke;const side=(Math.round(sw.stroke/Math.PI)%2?1:-1),fx0=-Math.sin(P.yaw),fz0=-Math.cos(P.yaw);
   ripple(P.p.x+fx0*1.3-fz0*side*.5,wy,P.p.z+fz0*1.3+fx0*side*.5,.6,1.3,.55);if(Math.random()<.6)droplets(P.p.x+fx0*1.1,wy+.1,P.p.z+fz0*1.1,3)}
  // arms: alternating crawl strokes
  if(rig){rig.visible=wadeE<.9;rig.userData.arms.forEach(a=>{const ph=sw.stroke+(a.userData.sx>0?Math.PI:0);a.rotation.x=Math.sin(ph)*.95-.2;a.rotation.z=-a.userData.sx*(.18+.14*Math.cos(ph));a.position.y=-.4+Math.max(0,Math.cos(ph))*.06})}
  const rem=Math.hypot(SP.x-P.p.x,SP.z-P.p.z),f=Math.sin(-P.yaw)*-1;
  q('#dvi').textContent='Swimming to shore \u00B7 '+Math.round(rem)+' m';q('#dvf').textContent='Press '+keyName(C.K.jump)+' to skip';title('');
  q('#dva b').style.transform='rotate(0rad)';q('#dvd').textContent='Landing zone '+Math.round(rem)+' m';
  if(u>=1||(jEdge&&sw.t>1)){P.p.copy(SP);end(st.hits?'You made it ashore.  '+st.hits+' hit'+(st.hits>1?'s':'')+' on the way down. Find a suitcase for bandages':'You swam ashore without a scratch');return true}}

 D.update=(dt,fwd,right)=>{const C=Ctx,P=C.P,K=C.K,keys=C.keys,cam=C.camera;st.t+=dt;st.inv=Math.max(0,st.inv-dt);fx(dt);
  const jump=!!(keys[K.jump]||keys.Enter),jEdge=jump&&!st.jumpHeld;st.jumpHeld=jump;
  if(st.phase==='plane'){
   plane.position.addScaledVector(st.hd,SPEED*dt);plane.userData.lamp.material.color.set(st.t>2.5?0x3dff6a:0xff2a2a);
   plane.children.forEach(c=>{if(c.userData.prop)c.rotation.z+=dt*40});
   plane.updateMatrixWorld(true);P.p.copy(plane.localToWorld(new V3(0,.3,4.9)));
   const left=Math.max(0,JUMP_AUTO-st.t);
   if(st.t<2.5)title('Jump light: RED','Brace\u2026');else title('GREEN \u2013 JUMP!','Press '+keyName(K.jump)+' to jump \u00B7 automatic in '+Math.ceil(left)+'s');
   q('#dvf').textContent='Look around with the mouse';q('#dvi').textContent='';
   if((jEdge&&st.t>2.5)||st.t>=JUMP_AUTO){st.phase='fall';P.v.set(st.hd.x*SPEED*.6,-3,st.hd.z*SPEED*.6);P.yaw=st.th;P.pitch=-.65;title('');C.msg('Jump! No parachute: dodge everything and hit the water at the beacon',2.8);if(typeof thump==='function')thump(55,.25,.4)}
  }else if(st.phase==='fall'){
   const exp=Mod.d.id==='expert',run=!!keys[K.run],flare=!!keys[K.jump];
   const mx=(keys[K.right]?1:0)-(keys[K.left]?1:0),mz=(keys[K.fwd]?1:0)-(keys[K.back]?1:0),len=Math.hypot(mx,mz)||1;
   const vt=st.chute?9:(run?(exp?58:52):flare?(exp?30:26):(exp?42:38)),sp=st.chute?9:(exp?18:16);
   P.v.y+=(-vt-P.v.y)*Math.min(1,dt*(st.chute?2.4:1.4));
   const tx=(fwd.x*mz+right.x*mx)/len*(mx||mz?sp:0),tz=(fwd.z*mz+right.z*mx)/len*(mx||mz?sp:0);
   P.v.x+=(tx-P.v.x)*Math.min(1,dt*2.4);P.v.z+=(tz-P.v.z)*Math.min(1,dt*2.4);
   const prev=P.p.clone();P.p.addScaledVector(P.v,dt);
   // leash: the wind keeps you over the sea near the splash zone, so you can't steer onto the island
   {const lx=P.p.x-st.tgt.x,lz=P.p.z-st.tgt.z,ld=Math.hypot(lx,lz);if(ld>LEASH){const k=(ld-LEASH)*Math.min(1,dt*1.6)/ld;P.p.x-=lx*k;P.p.z-=lz*k}}
   // island wall: you can never fly toward the island. Past the splash zone the wind shoves you back and cancels any motion toward land.
   {const ax=(P.p.x-st.tgt.x)*st.hd.x+(P.p.z-st.tgt.z)*st.hd.z;
    if(ax>WALL){P.p.x-=st.hd.x*(ax-WALL);P.p.z-=st.hd.z*(ax-WALL);const vt2=P.v.x*st.hd.x+P.v.z*st.hd.z;if(vt2>0){P.v.x-=st.hd.x*vt2;P.v.z-=st.hd.z*vt2}
     if(st.t-st.wallMsg>3){st.wallMsg=st.t;C.msg('A fierce headwind blocks the way to the island. You have to splash down',2.2)}}
    // while still short of the wall, only the distance TO the island is capped: sideways and backward steering is free
   }
   // obstacles
   if(!st.chute){st.fallen+=prev.y-P.p.y;if(st.fallen>=st.gap&&objs.length<34&&P.p.y-st.wy>190){st.fallen=0;spawnWave()}}
   for(const o of objs){if(o.dead)continue;o.t+=dt;o.m.position.addScaledVector(o.vel,dt);
    if(o.type==='birds'){o.m.rotation.y=Math.atan2(o.vel.x,o.vel.z);o.m.children.forEach(b=>b.children.forEach(w=>{if(w.userData.sx)w.rotation.z=Math.sin(o.t*14+b.userData.ph)*.7*w.userData.sx}))}
    else if(o.type==='cloud'){const f=Math.max(0,Math.sin(o.t*3.1)*Math.sin(o.t*7.3));o.m.material.color.setRGB(.23+f*.7,.25+f*.65,.31+f*.3)}
    else{o.m.rotation.x+=o.spin.x*dt;o.m.rotation.y+=o.spin.y*dt;o.m.rotation.z+=o.spin.z*dt}
    if(!st.chute&&segHit(prev,P.p,o.m.position,o.r+.5))hit(o)}
   for(let i=objs.length-1;i>=0;i--){const o=objs[i];if(o.m.position.y>P.p.y+45||o.dead&&o.m.position.y>P.p.y+5||o.m.position.distanceToSquared(P.p)>500*500){C.scene.remove(o.m);objs.splice(i,1)}}
   // water: touching the surface starts the splash (the old "washed ashore" height is kept as a safety net if the sea level guess is off)
   const SP=C.SPAWN,eyeGround=P.p.y-C.EYE;
   if(eyeGround<=st.wy+.1||eyeGround<SP.y-1.8-8){splash();return D.update(0,fwd,right)}
   const d=C.sdf(P.p.x,P.p.y-C.EYE,P.p.z);
   // NO PARACHUTE: you free-fall all the way down into the sea
   // safety: if you somehow reach solid ground before the water, treat it as a normal landing
   if(d<C.EYE+.15){const fl=C.floorAt(P.p.x,P.p.z,P.p.y+1,P.p.y-6);
    if(fl!==null){if(fl<st.wy+.5){splash();return D.update(0,fwd,right)}P.p.y=fl+C.EYE+.05;end(st.hits?'Touchdown!  '+st.hits+' hit'+(st.hits>1?'s':'')+' on the way down. Find a suitcase for bandages':'Perfect dive! Not a scratch');return}
    if(d<.5){end();return}}
   // HUD
   const dx=st.tgt.x-P.p.x,dz=st.tgt.z-P.p.z,dist=Math.hypot(dx,dz),f=fwd.x*dx+fwd.z*dz,rt=right.x*dx+right.z*dz;
   q('#dva b').style.transform='rotate('+Math.atan2(rt,f)+'rad)';q('#dvd').textContent='Splash zone '+Math.round(dist)+' m';
   q('#dvi').textContent=Math.round(Math.max(0,eyeGround-st.wy))+' m to the water \u00B7 '+Math.round(-P.v.y)+' m/s'+'';
   q('#dvf').textContent='WASD steer \u00B7 '+keyName(K.run)+' dive faster \u00B7 '+keyName(K.jump)+' flare \u00B7 no parachute';
   title('');
  }else{
   if(water(dt,jEdge))return;
  }
  hearts();
  // camera: first person with a little speed shake and bank
  const inW=st.phase==='splash'||st.phase==='swim',spd=Math.hypot(P.v.x,P.v.y,P.v.z),sh=st.phase==='fall'&&!st.chute?Math.min(1,spd/60)*.012:0;
  cam.position.set(P.p.x+(Math.random()-.5)*sh*6,P.p.y+(Math.random()-.5)*sh*6,P.p.z+(Math.random()-.5)*sh*6);
  cam.rotation.set(P.pitch,P.yaw,inW?st.roll:-(P.v.x*right.x+P.v.z*right.z)*.012,'YXZ');
  if(rig&&rig.visible){rig.position.copy(cam.position);rig.quaternion.copy(cam.quaternion)}
  const fv=inW?78:st.phase==='plane'?75:st.chute?80:88+Math.min(18,spd*.25);if(Math.abs(cam.fov-fv)>.1){cam.fov+=(fv-cam.fov)*Math.min(1,dt*5);cam.updateProjectionMatrix()}
 };
 return D})();
