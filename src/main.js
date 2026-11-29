if(!window.THREE){document.getElementById('menu').insertAdjacentHTML('afterbegin','<p style="color:#b3261e">Could not load three.js from the CDN (blocked network?). Menus work but the 3D world cannot start.</p>');Game.error='three.js failed to load from the CDN (network blocked?)';throw new Error(Game.error)}
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
let seed=(typeof Mode!=='undefined'?Mode.propSeed():1234);const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
// ================= LEVEL LOADER =================
// The world (terrain.js + levels.js) is rebuilt on demand: setLevel(id,variant) regenerates the rock volume IN PLACE, bakes lighting, builds the mesh and all scenery.
const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
if(typeof Gfx==='undefined'||typeof Props==='undefined'||typeof GLB==='undefined'||typeof Scenery==='undefined'||typeof LEVELS==='undefined'){Game.error='A script failed to load (gfx.js / props.js / gltf.js / models.js / scenery.js / levels.js)';throw new Error(Game.error)}
const SUNV=Gfx.SUN.toArray();
// baked lighting for the terrain shader (aShade = [ambient occlusion, sun shadow])
function bakeShade(){const P=MESH.pos,SH=new Float32Array(P.length/3*2);
 for(let k=0;k<P.length;k+=3){const x=P[k],y=P[k+1],z=P[k+2],g=grad(x,y,z),nx=g[0],nyy=g[1],nzz=g[2],q=(t)=>{const d=sdf(x+nx*t,y+nyy*t,z+nzz*t)/t;return d<0?0:d>1?1:d};
  const ao=Math.pow(q(.9)*.45+q(2.4)*.35+q(5.5)*.2,1.5);
  let vis=1,ox=x+nx*.9,oy=y+nyy*.9,oz=z+nzz*.9,t=1.0;
  for(let st=0;st<34;st++){const px=ox+SUNV[0]*t,py=oy+SUNV[1]*t,pz=oz+SUNV[2]*t;if(py>PEAK+6)break;const d=sdf(px,py,pz);if(d<.08){vis=0;break}const f=7*d/t;if(f<vis)vis=f;t+=Math.max(1.1,d*.85,t*.05);if(t>320)break}
  SH[(k/3)*2]=Math.max(.14,ao);SH[(k/3)*2+1]=vis<0?0:vis>1?1:vis}
 MESH.shade=SH}
const nrm=(x,y,z)=>{const g=grad(x,y,z);return V(g[0],g[1],g[2])};
let SPAWN=V(),SPAWN_R=0,FLATS=[],TIERS=[];
// ================= RENDERER / SCENE =================
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:!IS_TOUCH,powerPreference:'high-performance'})}catch(e){Game.error='WebGL is not available (try Chrome/Edge/Firefox and enable hardware acceleration)';throw new Error(Game.error)}
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(75,1,.1,1800);scene.add(camera);
Gfx.init(renderer,scene,camera);
let post=null,FOV=75;
function resize(){const pr=renderer.getPixelRatio();renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(post)post.resize(Math.max(2,innerWidth*pr),Math.max(2,innerHeight*pr))}
function applyGfx(){const g=S.gfx;renderer.setPixelRatio(g=='low'?.6:g=='medium'?1:Math.min(devicePixelRatio,2));if(post){post.dispose();post=null}
 if(g!='low'){try{post=Gfx.makePost(Math.max(2,innerWidth*renderer.getPixelRatio()),Math.max(2,innerHeight*renderer.getPixelRatio()),{samples:g=='high'?4:0});if(post)post.setBloom(Gfx.bloom)}catch(e){console.warn('post-processing off:',e);post=null}}
 resize();if(post&&post.setBloom)post.setBloom(S.bloom!==false);Props.viewMul=S.view||1;Gfx.setShadows(S.shadows|0)}
addEventListener('resize',resize);

const worldGroup=new THREE.Group();scene.add(worldGroup);       // everything level-specific lives here and is thrown away when the level changes
const terrainMat=Gfx.terrainMaterial();let terrainMesh=null;
const items=[],FIRES=[],CAMPS=[],BADGES=[];let LAVA=[],SUMFIRE=null,swapping=false,fogTo=1;
const LV={id:0,variant:-1,hash:'',busy:false};
// ---- each mountain's signature effect. Events recur on a timer (first one after ~55% of 'every'); visuals come from scenery.js, the rules from fxTick below.
const EVT={1:{k:'rain',every:150,dur:40,fog:.8},2:{k:'sand',every:120,dur:20,fog:2.2},3:{k:'blizzard',every:110,dur:24,fog:5},4:{k:'mist',every:85,dur:32,fog:6},5:{k:'tremor',every:75,dur:8,fog:.6},6:{k:'gust',every:38,dur:10,fog:.5}};
const FX={t:0,v:0,k:'',H:1,R:1,D:1};
function fxTick(dt){const e=EVT[LV.id];FX.k=e?e.k:'';FX.t+=dt;let tgt=0;
 if(e){const s=FX.t-e.every*.55;if(s>0&&s%e.every<e.dur)tgt=1}
 FX.v+=(tgt-FX.v)*Math.min(1,dt*.45);if(!tgt&&FX.v<.003)FX.v=0;
 Scenery.evt.k=FX.k;Scenery.evt.v=FX.v;Gfx.fogEvt=1+(e?e.fog:0)*FX.v;
 let H=1,R=1;if(e)H+=(({rain:.3,sand:.5,blizzard:.25,tremor:.6,gust:.35})[e.k]||0)*FX.v;          // rain = slippery rock, sand/blizzard/gust = fighting the wind, tremor = shaken grip
 if(LV.id===2){let cool=!!P.shel;if(!cool)for(const f of FIRES)if(f.pos.distanceToSquared(P.p)<144){cool=true;break}if(!cool){H*=1.12;R*=.75}}   // canyon heat: shade, caves and fires are relief
 if(LV.id===6){H*=1.15;R*=.85}                                                                  // thin air: every climb between the spires is a little harder
 FX.H=H;FX.R=R;FX.D=LV.id===6?1.2:1;
 if(e&&(e.k==='sand'||e.k==='gust')&&FX.v>.03&&!P.rag&&P.groundT<=0&&!(P.hand[0]||P.hand[1])&&!P.mantle){const a=e.k==='gust'?3.4:2.4,w=.9*Math.sin(FX.t*.07)+1.2;P.v.x+=Math.cos(w)*a*FX.v*dt;P.v.z+=Math.sin(w)*a*FX.v*dt}}   // wind shoves you only while airborne
// ---- scenery helpers (seeded so every player sees the same world)
function spots(n,hmin,hmax,minY,tries=30000){const out=[];if(!SURF.length)return out;while(out.length<n&&tries-->0){const s=SURF[Math.floor(rnd()*SURF.length)];if(s.y>=hmin&&s.y<=hmax&&s.ny>=minY)out.push(V(s.x,s.y,s.z))}return out}
const UPV=V(0,1,0),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_p=new THREE.Vector3();
const compose=(M,p,s,yaw,dy=0,sy=1)=>M.compose(_p.set(p.x,p.y+dy,p.z),_q.setFromAxisAngle(UPV,yaw),_s.set(s,s*sy,s));
function flat(hmin,hmax,tries=20000,big=false,ok=null){if(!FLATS.length)return null;while(tries-->0){const s=FLATS[Math.floor(rnd()*FLATS.length)];if(s.y<hmin||s.y>hmax||(ok&&!ok(s)))continue;
  if(big){let ok=true;for(const [ox,oz] of [[2.6,2.6],[-2.6,2.6],[2.6,-2.6],[-2.6,-2.6]]){const f=floorAt(s.x+ox,s.z+oz,s.y+.9,s.y-.9);if(f===null||sdf(s.x+ox,s.y+1.8,s.z+oz)<.3){ok=false;break}}if(!ok)continue}
  return V(s.x,s.y,s.z)}return null}
const fitTo=(o,name,size)=>{const b=GLB.box(name),d=b.getSize(new THREE.Vector3()),s=size/Math.max(d.x,d.y,d.z,1e-3);o.scale.setScalar(s);o.userData.lift=-b.min.y*s;return s};
function prop(name,size,x,z,yRef,yaw=0,tol=1.4){const o=GLB.make(name);if(!o)return null;const f=floorAt(x,z,yRef+tol+1,yRef-tol-1);if(f===null||Math.abs(f-yRef)>tol)return null;fitTo(o,name,size);o.position.set(x,f+o.userData.lift-.02,z);o.rotation.y=yaw;
Gfx.mark(o);worldGroup.add(o);
return o}
// ---- hiker rig (other players): skinned model, tinted per player, backpack on the chest bone
function makeHiker(col,hat){const root=GLB.make('hiker');if(!root)return null;const tint=new THREE.Color(col).lerp(new THREE.Color(0xffffff),.45);
 root.traverse(o=>{if(o.isSkinnedMesh){o.material=o.material.clone();o.material.color.copy(tint);o.frustumCulled=false}});
 const pack=GLB.make('backpack');if(pack){fitTo(pack,'backpack',.62);pack.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.copy(new THREE.Color(hat).lerp(new THREE.Color(0xffffff),.3))}});pack.position.set(0,-.1,-.24);pack.rotation.y=Math.PI;root.userData.nodes.chest.add(pack)}
 const pivot=new THREE.Group();root.rotation.y=Math.PI;pivot.add(root);const mixer=GLB.mixer(root),acts={};for(const k of Object.keys(root.userData.clips)){acts[k]=mixer.clipAction(root.userData.clips[k])}
 Gfx.mark(pivot);acts.idle.play();const H={g:pivot,mixer,acts,cur:'idle',nodes:root.userData.nodes,armT:0,root,glbPack:pack||null};Anim.attach(H,root);return H}
function playAnim(h,name,fade=.3){if(h.cur===name)return;const a=h.acts[name],b=h.acts[h.cur];a.reset().fadeIn(fade).play();if(b)b.fadeOut(fade);h.cur=name}
const qUp=[new THREE.Quaternion().setFromEuler(new THREE.Euler(.2,0,1.42)),new THREE.Quaternion().setFromEuler(new THREE.Euler(.2,0,-1.42))];
function raiseArms(h,t){if(t<=.001)return;const L=h.nodes.upperarm_L,R=h.nodes.upperarm_R;if(L)L.quaternion.slerp(qUp[0],t);if(R)R.quaternion.slerp(qUp[1],t)}
// ---- items (GLB models) and what they do
const KINDS=[
 {n:'Mushroom',m:'mushroom',e:'\u{1F344}',kg:.5,s:.85,c:0xffa060,w:5,msg:'Tasty! Hunger and stamina restored',use:()=>{const f=Gear.nearFire();P.hu=Math.min(100,P.hu+(f?55:30));P.st=Math.min(P.stMax,P.st+(f?32:15));if(f)P.te=Math.min(100,P.te+12);KINDS[0].msg=f?'Roasted over the fire: a big hunger, stamina and warmth boost!':'Tasty! Hunger and stamina restored'}},
 {n:'Bandage',m:'medkit',e:'\u{1FA79}',kg:.3,s:.5,tint:0xd8ffd8,c:0xb0ffb0,w:6,msg:'Bandage applied (+20 health)',use:()=>{P.hp=Math.min(100,P.hp+20)}},
 {n:'Medkit',m:'medkit',e:'\u{1F9F0}',kg:2,s:.8,c:0x7dffb0,w:2,msg:'Patched up (+50 health)',use:()=>{P.hp=Math.min(100,P.hp+50)}},
 {n:'Lantern',m:'lantern',e:'\u{1F3EE}',kg:3,s:.9,c:0xffc060,w:2,msg:'Warm glow: you feel warmer',use:()=>{P.te=Math.min(100,P.te+45);P.hu=Math.min(100,P.hu+5)}},
 {n:'Compass',m:'compass',e:'\u{1F9ED}',kg:.5,s:.6,c:0xffe070,w:1,msg:'Compass: the arrow points to the summit',use:()=>{P.compass=180}},
 {n:'Rope',m:'rope',e:'\u{1FAA2}',kg:4,s:.85,c:0xf0e0b0,w:2,msg:'Rope: climbing costs less stamina for 90 s',use:()=>{P.rope=90}},
 {n:'Binoculars',m:'binoculars',e:'\u{1F52D}',kg:1.5,s:.6,c:0x90c0ff,w:1,msg:'Binoculars: hold Z to zoom (works from any slot)',use:'pass'},
 {n:'Supply pack',m:'backpack',e:'\u{1F392}',kg:5,s:1,c:0xff8060,w:1,msg:'Supply pack: food and rest (no healing)',use:()=>{const f=Gear.nearFire();P.hu=Math.min(100,P.hu+(f?40:20));P.st=Math.min(P.stMax,P.st+(f?50:30));if(f)P.te=Math.min(100,P.te+20);KINDS[7].msg=f?'A hot meal by the fire: big recovery!':'Supply pack: food and rest (no healing)'}},
 {n:'Crate',m:'crate',e:'\u{1F4E6}',kg:0,s:1.1,c:0xffd090,w:2,msg:'Crate cracked open!',use:'crate'},
 {n:'Piton',m:'piton',proc:'piton',e:'\u{1F529}',kg:.4,s:.5,c:0xcfd8e8,w:5,msg:'Piton set. A fall will catch on it',use:()=>Gear.usePiton()},
 {n:'Ice axe',m:'iceaxe',proc:'axe',e:'\u26CF\uFE0F',kg:1.4,s:.95,c:0x9fd8ff,w:2,msg:'Ice axe: keep it in a hand slot for icy rock',use:'pass'},
 {n:'Headlamp',m:'headlamp',proc:'lamp',e:'\u{1F526}',kg:.4,s:.45,c:0xfff0b0,w:3,msg:'Headlamp: press L to switch it on or off (battery)',use:'pass'}];
const KW=KINDS.reduce((a,k)=>a+k.w,0);
function pickKind(r=rnd){let x=r()*KW;for(let i=0;i<KINDS.length;i++){x-=KINDS[i].w;if(x<=0)return i}return 0}
function mkItem(ki,p){const k=KINDS[ki],m=GLB.make(k.m)||(k.proc&&Gear.proc(k.proc));if(!m)return null;fitTo(m,k.m,k.s);m.position.y=m.userData.lift;if(k.tint)m.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.set(k.tint)}});
 const g=new THREE.Group();g.add(m);const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:k.c,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));glow.scale.set(2.2,2.2,1);glow.position.y=k.s*.5;g.add(glow);
 g.position.set(p.x,p.y+.55,p.z);g.userData={k,ki,base:p.y+.55,ph:p.x*.7+p.z};worldGroup.add(g);items.push(g);return g}

// ---- everything that needs the GLB models (async: textures decode first), per level
let glbReady=false;
function makeCamp(p,lit){const yaw=rnd()*6.28,grp=new THREE.Group();worldGroup.add(grp);grp.userData.c=p.clone();CAMPS.push(grp);
 const at=(name,size,ang,dist,rot)=>{for(let k=0;k<12;k++){const a=ang+Math.ceil(k/2)*.55*(k%2?-1:1),d=dist+(k>>2)*.7,o=prop(name,size,p.x+Math.cos(a)*d,p.z+Math.sin(a)*d,p.y,rot,1.3);if(o){worldGroup.remove(o);grp.add(o);return o}}return null};
 at('tent',4.4,yaw,0,yaw+1.57);
 const fa=yaw+2.2,fo=at('campfire',2.1,fa,4.6,rnd()*6.28),fx=fo?fo.position.x:p.x,fz=fo?fo.position.z:p.z;
 if(fo){const fl=[];fo.traverse(o=>{if(o.isMesh&&/flame/.test(o.name))fl.push(o)});
  if(lit){const sp=Props.sparks(26,0xffa050);sp.position.set(fx,fo.position.y,fz);grp.add(sp);FIRES.push({pos:new THREE.Vector3(fx,fo.position.y+.2,fz),flames:fl,sparks:sp,ph:rnd()*6})}
  else fl.forEach(m=>m.visible=false)}                      // abandoned camp: a cold fire ring
 at('lantern',.9,yaw+.6,3.1,0);at('backpack',.95,yaw-.9,3.0,rnd()*6);at('crate',1.1,yaw+3.1,3.6,rnd()*6);at('rope',.9,yaw-1.8,3.4,rnd()*6);return grp}
function mkBadge(f){const m=new THREE.Mesh(new THREE.OctahedronGeometry(.42,0),new THREE.MeshStandardMaterial({color:0xffd24a,emissive:0xffa820,emissiveIntensity:1.3,metalness:.6,roughness:.25,flatShading:true}));m.scale.y=1.4;
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:0xffc040,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));sp.scale.set(3.2,3.2,1);
 const g=new THREE.Group();g.add(m);g.add(sp);g.position.set(f.x,f.y+.2,f.z);worldGroup.add(g);BADGES.push({g,m,got:false,ph:f.x*.3+f.z})}
async function buildProps(){
 if(!glbReady){loadPg(.66,'Unpacking 3D models…');await nextFrame();await GLB.loadAll();glbReady=true}
 loadPg(.8,'Placing camps, trees and rocks…');await nextFrame();
 const H={L:LEVEL,group:worldGroup,FEAT,spots,compose,rnd,V,flat};
 Scenery.build(H);LAVA=H.lava||[];
 // summit flag
 {const f=Props.flag();f.position.set(PX,PEAK-.2,PZ);worldGroup.add(f)}
 // start area: Level 1 = the wrecked aircraft (merged by material, solid collision); other levels = a small base camp
 LV.crash=null;if(LEVEL.id===1){let cx=SPAWN.x+20,cz=SPAWN.z-8,yaw=.55;
  for(const [ax,az] of [[20,-10],[-24,-12],[22,-22],[-22,-24],[0,-26]]){let ok=true,y0=SPAWN.y-1.8;for(const [ox,oz] of [[0,0],[8,6],[-8,6],[8,-6],[-8,-6],[0,9],[0,-9]]){const f=floorAt(SPAWN.x+ax+ox,SPAWN.z+az+oz,y0+6,y0-6);if(f===null||Math.abs(f-y0)>2.5){ok=false;break}}if(ok){cx=SPAWN.x+ax;cz=SPAWN.z+az;break}}
  let fy=0,n=0;for(const [ox,oz] of [[0,0],[8,6],[-8,6],[8,-6],[-8,-6],[0,9],[0,-9]]){const f=floorAt(cx+ox,cz+oz,SPAWN.y+6,SPAWN.y-8);if(f!==null){fy+=f;n++}}fy=n?fy/n:SPAWN.y-1.8;
  const site=Props.merge(GLB.parts('crash'));site.position.set(cx,fy-.12,cz);site.rotation.y=yaw;worldGroup.add(site);LV.crash=new THREE.Vector3(cx,fy,cz);
  const cs=Math.cos(yaw),sn=Math.sin(yaw),Wd=(lx,lz)=>[cx+lx*cs+lz*sn,cz-lx*sn+lz*cs];
  for(const [lx,ly,lz,hx,hy,hz] of [[-3.9,1.1,-1.3,1.7,.85,2.8],[5,1.9,-3.8,1.5,1.6,1.75],[-5,1.1,-5,1.4,.85,1.15],[-2,1,2.2,.8,.7,.4]]){const [wx,wz]=Wd(lx,lz);slab(wx,fy-.12+ly,wz,hx,hy,hz,-yaw,.2)}
  CAMPS.push(site);site.userData.c=new THREE.Vector3(cx,fy,cz)}
 else{const p=V(SPAWN.x+10,SPAWN.y-1.8,SPAWN.z-4);makeCamp(p,false)}
 // camps with fires: on the levelled shelves the level reserved for them
 for(const s of SHELVES){if(!s.camp)continue;const y=floorAt(s.x,s.z,s.y+4,s.y-4);if(y===null)continue;makeCamp(V(s.x,y,s.z),true)}
 // abandoned camps: cold fire rings on flat ground at mid altitudes (lootable)
 {const lo=SPAWNP.y;for(const f of [.2,.42,.64]){const a=lo+(PEAK-lo)*(f-.06),b=lo+(PEAK-lo)*(f+.06),p=flat(a,b,30000,true);if(p&&!CAMPS.some(c=>c.userData.c.distanceToSquared(p)<30*30)){makeCamp(p,false);const q=flat(a,b);if(q)mkItem(pickKind(),q)}}}
 // items on the flat shelves of every tier + in the caves
 TIERS.forEach(([a,b])=>{for(let i=0;i<12;i++){const p=flat(a,b);if(!p)continue;mkItem(pickKind(),p)}});
 for(const f of FEAT)if(f.k==='cave'){const y=floorAt(f.ex+1.5,f.ez+1.5,f.ey+2,f.ey-4);if(y!==null)mkItem(pickKind(),V(f.ex+1.5,y,f.ez+1.5))}
 for(const f of FEAT)if(f.k==='badge')mkBadge(f);
 // the campfire at the very top
 {const sf=FEAT.find(f=>f.k==='summitfire');SUMFIRE=null;if(sf){const y=floorAt(sf.x,sf.z,sf.y+3,sf.y-4);if(y!==null){const o=prop('campfire',2.1,sf.x,sf.z,y,rnd()*6.28,1.5),fl=[];if(o)o.traverse(c=>{if(c.isMesh&&/flame/.test(c.name))fl.push(c)});const py=o?o.position.y:y,sp=Props.sparks(26,0xffa050);sp.position.set(sf.x,py,sf.z);worldGroup.add(sp);
   const fr={pos:new THREE.Vector3(sf.x,py+.2,sf.z),flames:fl,sparks:sp,ph:rnd()*6};FIRES.push(fr);SUMFIRE=fr}}}
}
function clearWorld(){P.down=null;endRag&&P&&endRag(true);for(const o of [...worldGroup.children]){worldGroup.remove(o);o.traverse(c=>{if(c.geometry)c.geometry.dispose()})}
 Props.chunks.length=0;items.length=0;FIRES.length=0;CAMPS.length=0;BADGES.length=0;LAVA=[];terrainMesh=null;Scenery.upd=null;SUMFIRE=null;it_near=null;
 for(const f of FL){f.intensity=0}}
// yield so the browser actually paints the loading screen before the next heavy synchronous step (rAF + 0ms timeout; the 120ms timer covers background tabs)
const nextFrame=()=>new Promise(r=>{let d=0;const f=()=>{if(!d){d=1;r()}};requestAnimationFrame(()=>setTimeout(f,0));setTimeout(f,120)});
// loading progress: while the game first boots the bar covers 45-100% (the downloads filled the first 45%); later level builds use the whole bar
const loadPg=(f,t)=>{const boot=!Game.bootDone;if(Game.setLoad)Game.setLoad(boot?.45+.55*f:f,t,!boot&&f<=.03)};
function menuCam(){camera.position.set(SPAWN.x-48,SPAWN.y+8,SPAWN.z+6);camera.lookAt(PX+6,SPAWN.y+(PEAK-SPAWN.y)*.42,PZ+8)}
async function setLevel(id,variant,say,keep){
 id=Math.max(1,Math.min(LEVELS.length,id|0));variant=variant|0;if(LV.busy)return false;if(LV.id===id&&LV.variant===variant&&terrainMesh)return true;
 LV.busy=true;const L=LEVELS[id-1],ld=$('loading'),lt=$('lt'),say2=(t,f)=>{lt.textContent=t;say&&say(t);loadPg(f,t)};if(!keep){ld.classList.remove('hide');$('lname').textContent=L.name}
 try{
  say2('Shaping the mountain…',.02);await nextFrame();clearWorld();
  buildWorld(L,variant);
  say2('Lighting the rock…',.4);await nextFrame();bakeShade();loadPg(.55,'Building the terrain mesh…');
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(MESH.pos,3));geo.setAttribute('aCol',new THREE.BufferAttribute(MESH.col,3));geo.setAttribute('aShade',new THREE.BufferAttribute(MESH.shade,2));geo.setAttribute('aGlow',new THREE.BufferAttribute(MESH.glow,1));geo.setIndex(new THREE.BufferAttribute(MESH.idx,1));geo.computeBoundingSphere();
  terrainMesh=new THREE.Mesh(geo,terrainMat);terrainMesh.receiveShadow=true;worldGroup.add(terrainMesh);
  Gfx.applyAtmo(Scenery.ATMOS[id]);if(post)post.setBloom(Gfx.bloom);renderer.toneMappingExposure=Gfx.exposure;
  FLATS=SURF.filter(s=>s.ny>.92);const lo=SPAWNP.y-2;TIERS=[[lo,.1],[.1,.25],[.25,.42],[.42,.6],[.6,.8],[.8,1.01]].map(([a,b],i)=>[i?lo+(PEAK-lo)*a:lo,lo+(PEAK-lo)*b]);
  SPAWN.set(SPAWNP.x,SPAWNP.y+1.8,SPAWNP.z);SPAWN_R=SPAWNP.z;
  seed=1234+id*977+variant*31;say2('Planting the world…',.62);await nextFrame();
  await buildProps();
  FX.t=0;FX.v=0;LV.id=id;LV.variant=variant;LV.hash=WORLD_HASH;Game.level=id;Game.variant=variant;Game.hash=WORLD_HASH;
  Evt.emit('levelReady',{id,variant});
  if(keep)Object.assign(P,{hp:Math.max(P.hp,75),st:100,te:100,tumble:0,mantle:null,summit:false,time:0,badges:0,cp:null,compass:0,rope:0});   // one continuous run: you keep your pack, hunger and most of your health
  else Object.assign(P,{inv:[],hp:100,st:100,hu:100,te:100,tumble:0,hand:[null,null],mantle:null,summit:false,time:0,badges:0,cp:null,compass:0,rope:0,bag:new Array(7).fill(null)});P.dig=null;P.p.copy(SPAWN);P.v.set(0,0,0);invDirty=true;
  menuCam();
 }catch(e){console.error(e);Game.error=String(e&&e.message||e);banner('Level failed to build: '+Game.error);LV.busy=false;ld.classList.add('hide');return false}
 loadPg(.98,'Ready');LV.busy=false;ld.classList.add('hide');return true}
// ================= AUDIO: see audio.js (Sfx). main.js only emits game events (Evt) and keeps these two names for old call sites =================
function audio(){if(typeof Sfx!=='undefined'&&Sfx.init)Sfx.init()}

function thump(f=90,t=.12,v=.3){if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(f,t,v)}
// ================= PLAYER & CLIMBING =================
const EYE=1.55,ARM=1.75,REACH=2.05,BODY=[[-1.55,.18],[-.85,.42],[-.15,.36]];
const P={
p:SPAWN.clone(),v:V(),yaw:0,pitch:0,hp:100,st:100,hu:100,te:100,on:false,paused:false,inv:[],hand:[null,null],handLost:[0,0],bag:new Array(7).fill(null),W:0,dig:null,rag:null,binos:false,stMax:100,grip:false,regrab:0,hangT:0,wn:V(0,0,1),tumble:0,groundT:0,mantle:null,summit:false,slipT:0,time:0,badges:0,cp:null,compass:0,rope:0};
const keys={},gripH={},K=S.keys;
const msgEl=$('msg');let msgT=0;function msg(t,s=2){msgEl.textContent=t;msgT=s}
const look=(yaw,pitch)=>V(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
// body vs terrain: push each body sphere out along the surface normal (works for slopes AND vertical walls)
function resolve(p,v){let hit=null;
 for(const [dy,r] of BODY)for(let k=0;k<2;k++){const y=p.y+dy,d=sdf(p.x,y,p.z);if(d>r+1.5)break;
  if(d<r){const n=nrm(p.x,y,p.z);p.addScaledVector(n,Math.min(r-d,1));const vn=v.x*n.x+v.y*n.y+v.z*n.z;if(vn<0)v.addScaledVector(n,-vn);if(!hit||n.y>hit.y)hit=n}}
 return hit}
// sphere-trace a ray against the rock volume (works on overhangs, ceilings, tunnel walls)
function march(o,d,max){let t=.1;for(let i=0;i<48&&t<=max;i++){const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t,s=sdf(x,y,z);
  if(s<.05){const n=nrm(x,y,z);return{pt:V(x-n.x*s,y-n.y*s,z-n.z*s),n,d:t}}t+=Math.max(.04,s*.8)}return null}
const CONE=[[0,0],[.14,0],[-.14,0],[0,.16],[0,-.16],[.3,.2],[-.3,.2],[0,.38],[0,-.3],[.35,-.1],[-.35,-.1]];
function findGrab(i){const o=V(P.p.x,P.p.y-.1,P.p.z);let best=null,bs=1e9;
 for(const [dy,dp] of CONE){const d=look(P.yaw+dy+(i?-.05:.05),Math.max(-1.5,Math.min(1.5,P.pitch+dp))),h=march(o,d,REACH);
  if(h){const s=h.d+Math.hypot(dy,dp)*1.2;if(s<bs){bs=s;best=h}}}
 return best}
const okHold=h=>(h.n.y<.7||h.pt.y>P.p.y-.5)&&!(typeof Gear!=='undefined'&&Gear.isBroken(h.pt)); // no clinging to the floor under your feet
function tryGrip(){const a=findGrab(0),b=findGrab(1),h0=a||b,h1=b||a;if(!h0||!(okHold(h0)||okHold(h1)))return false;
 P.hand[0]={pt:h0.pt.clone(),n:h0.n.clone()};P.hand[1]={pt:h1.pt.clone(),n:h1.n.clone()};P.handLost=[0,0];
 const t=V().crossVectors(UP,h0.n);if(h0===h1&&t.lengthSq()>.01){t.normalize();P.hand[0].pt.addScaledVector(t,-.22);P.hand[1].pt.addScaledVector(t,.22)}
 P.wn.copy(h0.n).add(h1.n).normalize();
P.v.multiplyScalar(.3);Evt.emit('grab',{pt:h0.pt,n:h0.n,surf:typeof Sfx!=='undefined'&&Sfx.surfaceAt?Sfx.surfaceAt(h0.pt.y,h0.n.y):'rock'});
return true}
function wallBasis(){const n=P.wn;let u=V(0,1,0).addScaledVector(n,-n.y);if(u.lengthSq()<.12){const f=look(P.yaw,P.pitch);u=f.addScaledVector(n,-f.dot(n))}
 u.normalize();return[u,V().crossVectors(u,n).normalize()]}
// hands slide along the wall with you: re-find a hold in front of each shoulder every frame
function refreshHands(dt){const[u,r]=wallBasis(),n0=V();let cnt=0;
 for(let i=0;i<2;i++){const old=P.hand[i],blocked=P.hl&&P.hl[i]>0,o=P.p.clone().addScaledVector(r,i?.3:-.3).addScaledVector(u,.45).addScaledVector(P.wn,.25),h=march(o,P.wn.clone().negate(),1.5);
  if(h&&okHold(h)&&!blocked){const a=1-Math.exp(-dt*9),pt=old?old.pt.clone().lerp(h.pt,a):h.pt.clone(),normal=old?old.n.clone().lerp(h.n,a).normalize():h.n.clone();P.hand[i]={pt,n:normal};P.handLost[i]=0;n0.add(normal);cnt++}
  else if(old&&!blocked){P.handLost[i]=(P.handLost[i]||0)+dt;if(P.handLost[i]<.24){n0.add(old.n);cnt++}else{P.hand[i]=null;P.handLost[i]=0}}
  else{P.hand[i]=null;P.handLost[i]=0}}
 if(cnt&&n0.lengthSq()>.001)P.wn.lerp(n0.normalize(),1-Math.exp(-dt*13)).normalize()}
function dyno(){const dir=look(P.yaw,P.pitch);P.hand=[null,null];P.handLost=[0,0];P.regrab=.45;P.st-=19*FX.D*(1+P.W*.03);P.v.set(dir.x*6.5,5.5+Math.max(0,dir.y)*4,dir.z*6.5);Evt.emit('dyno')}
function respawn(){P.down=null;endRag(true);P.dig=null;Object.assign(P,{hp:100,st:100,hu:Math.max(P.hu,60),te:100,tumble:0,hand:[null,null],mantle:null});
P.p.copy(Mod.d.id==='expert'?SPAWN:(P.cp||SPAWN));P.v.set(0,0,0);Evt.emit('respawn')}   // back to the last campfire you rested at
// ================= MULTIPLAYER (state sync; transport in net.js) =================
const peers=new Map();
function mkAvatarBasic(col,hat){const g=new THREE.Group(),mat=c=>new THREE.MeshLambertMaterial({color:c,flatShading:true});
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.4,.7,4,8),mat(col));body.position.y=.9;const head=new THREE.Mesh(new THREE.SphereGeometry(.45,10,8),mat(col));head.position.y=1.8;
 const cap=new THREE.Mesh(new THREE.SphereGeometry(.47,10,6,0,6.28,0,1.2),mat(hat));cap.position.y=1.85;const pack=new THREE.Mesh(new THREE.BoxGeometry(.7,.9,.35),mat(0x8a4b2a));pack.position.set(0,1,.45);
 const hands=[0,1].map(()=>{const h=new THREE.Mesh(new THREE.SphereGeometry(.14),mat(col));g.add(h);return h});g.add(body);g.add(head);g.add(cap);g.add(pack);g.userData.hands=hands;scene.add(g);return g}
function mkAvatar(col,hat,cos){const h=makeHiker(col,hat);if(!h)return mkAvatarBasic(col,hat);const g=new THREE.Group();g.add(h.g);g.userData.hiker=h;scene.add(g);Anim.dress(h,cos||{});if(typeof Life!=='undefined')Life.blob(g,.75);return g}
function tag(name){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='bold 36px sans-serif';x.textAlign='center';x.fillStyle='#fff';x.strokeStyle='#000';x.lineWidth=6;x.strokeText(name,128,44);x.fillText(name,128,44);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:(()=>{const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t})(),depthTest:false,fog:false}));s.scale.set(2.4,.6,1);s.position.y=2.5;return s}
Net.onmsg=m=>{if(m.t==='x'){Sys.run('social-recv',()=>Social.recv(m));return}let p=peers.get(m.id);if(!p){const g=mkAvatar(new THREE.Color(m.c),new THREE.Color(m.k),m.cs);const tg=Social.makeTag(m.n);g.add(tg);p={g,tag:tg,tp:V(),ty:0,h:[null,null],n:m.n,hp:100,csKey:m.cs?JSON.stringify(m.cs):''};g.position.set(m.p[0],m.p[1]-EYE,m.p[2]);peers.set(m.id,p)}
 p.seen=performance.now();p.tp.set(m.p[0],m.p[1]-EYE,m.p[2]);p.ty=m.y;p.h=m.h;p.hp=m.hp;p.n=m.n;p.r=m.r;p.dn=m.dn||0;p.lm=m.lm||0;p.a=m.a||null;p.s=m.s;p.w=m.w;p.gd=m.gd;if(m.sl)p.slipHint=true;if(m.cs){const k=JSON.stringify(m.cs);if(k!==p.csKey){p.csKey=k;const H=p.g.userData.hiker;if(H)Anim.dress(H,m.cs)}}};
Net.onleft=id=>{const kill=i=>{const p=peers.get(i);if(p){scene.remove(p.g);peers.delete(i)}};if(id==='*')[...peers.keys()].forEach(kill);else kill(id)};
let sendT=0,pkN=0;function net(dt){sendT+=dt;if(!Net.open||sendT<.066)return;sendT=0;
 Net.send({t:'s',n:S.name,c:S.col,k:S.hat,p:P.p.toArray().map(v=>+v.toFixed(2)),y:+P.yaw.toFixed(2),h:P.hand.map(h=>h&&h.pt.toArray().map(v=>+v.toFixed(2))),hp:Math.round(P.hp),r:P.rag?1:0,a:Social.curEmote(),s:Math.round(P.st),w:+P.W.toFixed(1),gd:P.groundT>0?1:0,sl:P.slipT>0?1:0,dn:P.down?1:0,lm:(typeof DayNight!=='undefined'&&DayNight.src)?1:0,...((pkN++%15===0)?{cs:Exped.cos(),md:Mode.kind}:{})})}
const UP=V(0,1,0);
function updatePeers(dt){const k=1-Math.exp(-12*dt);let txt='';const nowT=performance.now();
 for(const [id,p] of peers)if(p.seen&&nowT-p.seen>6000){scene.remove(p.g);peers.delete(id)}
 for(const p of peers.values()){const prev=p.g.position.clone();p.g.position.lerp(p.tp,k);p.g.rotation.y+=(p.ty-p.g.rotation.y)*k;p.g.rotation.order='YXZ';p.g.rotation.x+=((p.r?-1.45:0)-p.g.rotation.x)*k;const H=p.g.userData.hiker;
  if(H){Sys.run('peeranim',()=>Anim.peer(p,dt))}
  else p.g.userData.hands.forEach((h,i)=>{if(p.h[i])h.position.copy(V(...p.h[i])).sub(p.g.position).applyAxisAngle(UP,-p.g.rotation.y);else h.position.set(i?.55:-.55,1.1+Math.sin(performance.now()/300+i)*.05,-.3)});
  if(p.tag)Social.tag(p,p.tag);txt+=`${p.n}: ${p.hp} hp<br>`}
 $('team').innerHTML=txt}
// ================= WORLD LIFE: fires, light, NPCs, items, first-person arms, compass =================
const FL=[0,1].map(()=>{const l=new THREE.PointLight(0xff9a50,0,30,2);scene.add(l);return l});
const _m=new THREE.Matrix4(),_a=V(),_b=V(),_c=V(),_X=V(),_Y=V(),_Z=V();
const sleeveM=new THREE.MeshStandardMaterial({color:new THREE.Color(S.col).lerp(new THREE.Color(0x203040),.4),roughness:.85,flatShading:true});
const arms=[0,1].map(i=>{const sl=new THREE.Mesh(new THREE.CylinderGeometry(.045,.062,1,8),sleeveM),gl=Props.glove(0x4a3426,new THREE.Color(S.hat).getHex());gl.scale.setScalar(1.25);camera.add(sl);camera.add(gl);return{sl,gl}});
// arms reach from the shoulders to the holds; gloves face the rock and curl closed while you grip
function updateArms(hang,moving){camera.updateMatrixWorld(true);const inv=camera.matrixWorldInverse,u=hang?wallBasis()[0]:null;
 for(let i=0;i<2;i++){const{sl,gl}=arms[i],a=P.hand[i],sx=i?.25:-.25,sh=_a.set(sx,-.38,-.1);let tgt;
  if(a)tgt=_b.copy(a.pt).applyMatrix4(inv);else{const at=Props.time.value,reach=P.grip&&!hang?1:0,phase=at*3.4+i*Math.PI; tgt=_b.set(sx*1.05+Math.sin(phase)*(.018+reach*.09),-.33+Math.sin(phase+1.1)*(.014+reach*.12),-.6-Math.max(0,Math.sin(phase))*(reach?.24:.015));}
  const dir=_c.copy(tgt).sub(sh),len=Math.max(.05,dir.length());sl.position.copy(sh).addScaledVector(dir,.5);sl.scale.set(1,len,1);sl.quaternion.setFromUnitVectors(UPV,dir.multiplyScalar(1/len));
  gl.position.copy(tgt);
  if(a&&u){_Y.copy(u).transformDirection(inv);_Z.copy(a.n).transformDirection(inv);_X.crossVectors(_Y,_Z).normalize();_Z.crossVectors(_X,_Y)}else{_Y.set(i?-.12:.12,.3,-1).normalize();_X.set(1,0,0);_Z.crossVectors(_X,_Y).normalize();_X.crossVectors(_Y,_Z)}
  _m.makeBasis(_X,_Y,_Z);gl.quaternion.setFromRotationMatrix(_m);Sys.run('curl',()=>Anim.curl(gl,i,!!a,frameDt,P.grip&&!a))}}
function updateCompass(){const el=$('compass'),on=P.on&&P.compass>0;el.classList.toggle('hide',!on);if(!on)return;
 const dx=PX-P.p.x,dz=PZ-P.p.z,rel=Math.atan2(-dx,-dz)-P.yaw;$('needle').style.transform=`rotate(${(-rel*180/Math.PI).toFixed(1)}deg)`;$('ctext').textContent=`Summit ${Math.round(Math.hypot(dx,dz))} m away, ${Math.max(0,Math.round(PEAK-P.p.y))} m up`}
function updateWorld(dt){const cp=camera.position,T=Props.time.value;if(FX.k==='tremor'&&FX.v>.03&&P.on){cp.x+=(Math.random()-.5)*.11*FX.v;cp.y+=(Math.random()-.5)*.09*FX.v;cp.z+=(Math.random()-.5)*.11*FX.v}
 Scenery.update(dt,T,camera);if(Gfx.fogBoost!==fogTo){Gfx.fogBoost+=(fogTo-Gfx.fogBoost)*Math.min(1,dt*.8);if(Math.abs(Gfx.fogBoost-fogTo)<.02)Gfx.fogBoost=fogTo}
 for(const b of BADGES){if(b.got)continue;b.g.rotation.y+=dt*1.6;b.g.position.y+=Math.sin(T*2.2+b.ph)*.004;if(P.on&&b.g.position.distanceToSquared(P.p)<2.6*2.6){b.got=true;b.g.visible=false;P.badges++;Prog.badge(LV.id,P.badges,BADGES.length);msg(`Scout badge collected! ${P.badges}/${BADGES.length}`,2.5);thump(520,.18,.25)}}
 for(const it of items){const vis=it.position.distanceToSquared(cp)<150*150;it.visible=vis;if(vis){it.rotation.y+=dt*.9;it.position.y=it.userData.base+Math.sin(T*2+it.userData.ph)*.06}}
 for(const c of CAMPS)c.visible=c.userData.c.distanceToSquared(cp)<230*230;
 for(const f of FIRES){const near=f.pos.distanceToSquared(cp)<95*95;f.sparks.visible=near;if(near){f.sparks.userData.update(dt);f.flames.forEach((m,i)=>{const s=1+Math.sin(T*14+f.ph+i*2)*.14+Math.sin(T*23+i*1.7)*.08;m.scale.set(1+(s-1)*.45,s,1+(s-1)*.45);m.rotation.y=Math.sin(T*3+i)*.25})}}
 const cand=FIRES.map(f=>({f,d:f.pos.distanceToSquared(cp)})).filter(c=>c.d<85*85).sort((x,y)=>x.d-y.d);
 const UPL=Gfx.terrainMat.uniforms.uPL.value;
 FL.forEach((l,i)=>{const c=cand[i];if(c){l.position.set(c.f.pos.x,c.f.pos.y+1.1,c.f.pos.z);l.intensity=6*(1+Math.sin(T*17+i*3)*.12+Math.sin(T*31+c.f.ph)*.08)*Math.min(1,(85-Math.sqrt(c.d))/35);UPL[i].set(l.position.x,l.position.y,l.position.z,l.intensity*.6)}else{l.intensity=0;UPL[i].set(0,-999,0,0)}});

 Gfx.setAlt(cp.y,PEAK)}

// ================= SIMULATION =================
const SEG={sg:$('sg'),sgap:$('sgap'),sw:$('sw'),sh:$('sh'),sc:$('sc'),si:$('si')};
// one stamina bar; hunger, cold and injury eat into its maximum from the right (like the PEAK status bar)
function updateBar(){const A={w:Math.min(30,P.W*1.2),h:P.hu<70?(70-P.hu)/70*35:0,c:P.te<60?(60-P.te)/60*40:0,i:(100-P.hp)*.5},tot=A.w+A.h+A.c+A.i;
 if(tot>92){const f=92/tot;A.w*=f;A.h*=f;A.c*=f;A.i*=f}
 P.stMax=100-A.w-A.h-A.c-A.i;P.st=Math.min(P.st,P.stMax);
 const set=(el,w)=>{const v=Math.max(0,w);el.style.display=v>.4?'block':'none';el.style.width=v+'%'};
 set(SEG.sg,P.st);set(SEG.sgap,P.stMax-P.st);set(SEG.sw,A.w);set(SEG.sh,A.h);set(SEG.sc,A.c);set(SEG.si,A.i)}
let hintTxt='',tAcc=0,frame=0;
function update(dt){tAcc+=dt;frame++;
 const fwd=V(-Math.sin(P.yaw),0,-Math.cos(P.yaw)),right=V(Math.cos(P.yaw),0,-Math.sin(P.yaw));

 if(P.regrab>0)P.regrab-=dt;
 P.W=carried();P.binos=P.bag.some(k=>k!=null&&KINDS[k].m==='binoculars');if(invDirty)renderSlots();
 if(P.dig){P.dig.t-=dt;if(P.dig.t<=0){const i=P.dig.slot;P.dig=null;useSlot(i)}}
 if(P.grip&&!P.mantle&&!P.rag&&P.regrab<=0&&P.st>=3){if(P.hand[0]||P.hand[1])refreshHands(dt);else if(frame%2==0)tryGrip()}
 if(!P.grip&&(P.hand[0]||P.hand[1]))P.hand=[null,null];
 if(P.hand[0]||P.hand[1])P.hangT=.3;else P.hangT-=dt;
 // mantle: climbing up with a flat ledge just ahead & below eye level -> pull yourself over it
 if(P.grip&&P.hangT>0&&!P.mantle&&!P.rag&&keys[K.fwd]&&P.st>=24&&P.wn.y>-.3){let dx=-P.wn.x,dz=-P.wn.z;const L=Math.hypot(dx,dz);if(L<.25){dx=-Math.sin(P.yaw);dz=-Math.cos(P.yaw)}else{dx/=L;dz/=L}
  for(let dd=.5;dd<=2;dd+=.2){const ax=P.p.x+dx*dd,az=P.p.z+dz*dd,feet=P.p.y-EYE,lh=floorAt(ax,az,P.p.y+.4,feet-.3);
   if(lh!==null&&lh>feet+.3&&lh<feet+1.15&&sdf(ax,lh+.9,az)>.5&&sdf(ax,lh+1.7,az)>.5&&grad(ax,lh-.05,az)[1]>.85){const l2=floorAt(ax+dx*.5,az+dz*.5,lh+.6,lh-.6);
    if(l2!==null){P.mantle={t:0,f:P.p.clone(),t2:V(ax,lh+EYE+.15,az)};P.hand=[null,null];P.handLost=[0,0];P.regrab=1.1;P.st-=18*(1+P.W*.04);P.v.set(0,0,0);msg('Pull up!',.8);Evt.emit('mantle');break}}}}
 const hang=!!(P.hand[0]||P.hand[1]),two=!!(P.hand[0]&&P.hand[1]),moving=!!(keys[K.fwd]||keys[K.back]||keys[K.left]||keys[K.right]);
 const sub=4,sdt=dt/sub;let impact=0,lv=0;
 if(P.rag)stepRag(dt);
 for(let s=0;s<(P.rag?0:sub);s++){
  if(P.mantle){const m=P.mantle;m.t+=sdt/.8;const k=Math.min(1,m.t),up=1-Math.pow(1-Math.min(1,k*1.5),2),fw=ss(.25,1,k);
   P.p.y=m.f.y+(m.t2.y-m.f.y)*up;P.p.x=m.f.x+(m.t2.x-m.f.x)*fw;P.p.z=m.f.z+(m.t2.z-m.f.z)*fw;if(k>=1){P.mantle=null;P.v.set(0,0,0);P.groundT=.2;Evt.emit('mantleEnd')}continue}
  if(hang){ // surface climbing: slide over the wall in the plane of the rock, hugging it
   const[u,r]=wallBasis();let up=(keys[K.fwd]?1:0)-(keys[K.back]?1:0),sd=(keys[K.right]?1:0)-(keys[K.left]?1:0);const il=Math.hypot(up,sd)||1;up/=il;sd/=il;const k=two?1:.48,af=Math.min(1.25,Math.max(.35,1+P.wn.y*.6)),tgt=V().addScaledVector(u,up*(up>0?1.62*af:1.85)*k).addScaledVector(r,sd*1.35*Math.sqrt(af)*k);
   P.v.lerp(tgt,Math.min(1,10*sdt));P.p.addScaledVector(P.v,sdt);
   const cy=P.p.y-.3,d=sdf(P.p.x,cy,P.p.z);if(d<1.5){const n=nrm(P.p.x,cy,P.p.z);P.p.addScaledVector(n,(.58-d)*Math.min(1,14*sdt))}
   resolve(P.p,P.v);
  }else{
   const g=P.groundT>0;let mx=(keys[K.right]?1:0)-(keys[K.left]?1:0),mz=(keys[K.fwd]?1:0)-(keys[K.back]?1:0);if(P.tumble>0)mx=mz=0;
   let sl=1;if(g&&P.gn&&(mx||mz)){const hn=Math.hypot(P.gn.x,P.gn.z);if(hn>.02){const l0=Math.hypot(mx,mz)||1,wxn=(fwd.x*mz+right.x*mx)/l0,wzn=(fwd.z*mz+right.z*mx)/l0,upv=-(wxn*P.gn.x+wzn*P.gn.z)/hn,tn=hn/Math.max(.25,P.gn.y);sl=Math.min(1.25,Math.max(.3,1-upv*Math.min(.7,tn*.75)))}}
   const run=keys[K.run]&&P.st>5&&(mx||mz),sp=(run?9:5.5)*(1-Math.min(.25,P.W*.01))*sl,acc=g?28:4,len=Math.hypot(mx,mz)||1;
   const wx=(fwd.x*mz+right.x*mx)/len*sp*(mx||mz?1:0),wz=(fwd.z*mz+right.z*mx)/len*sp*(mx||mz?1:0);
   P.v.x+=(wx-P.v.x)*Math.min(1,acc*sdt);P.v.z+=(wz-P.v.z)*Math.min(1,acc*sdt);
   if(g&&keys[K.jump]&&P.st>8&&P.tumble<=0){P.v.y=7.8;P.st-=8*(1+P.W*.03)*Mod.d.stam;P.groundT=0;Evt.emit('jump')}
   if(run&&g)P.st-=sdt*(4+Math.max(0,1-sl)*8)*(1+P.W*.035)*Mod.d.stam;
   P.v.y-=22*sdt;P.p.addScaledVector(P.v,sdt);const vy=P.v.y,hit=resolve(P.p,P.v);
   if(hit&&hit.y>.55&&P.v.y<=.5){P.groundT=.12;P.gn=hit;if(!mx&&!mz&&hit.y>.6){P.v.x=P.v.z=0}}else P.groundT-=sdt;
   if(hit&&hit.y>.4&&vy<-4)lv=Math.max(lv,-vy);if(hit&&hit.y>.4&&vy<-13)impact=Math.max(impact,-vy)}}
 if(lv>4&&!P.rag&&!hang)Evt.emit('land',{v:lv});
 if(impact){const d=(impact-13)*6*Mod.d.dmg;P.hp-=d;msg(d>45?'OUCH!':'Hard landing',2);Evt.emit('hurt',{d});if(!P.rag){const hv=V(P.v.x*1.2+fwd.x*2.5,impact*.1,P.v.z*1.2+fwd.z*2.5);startRag(hv,.9+Math.min(2,(impact-13)*.12));P.rag.cd=.5}}
 else if(!P.rag&&!hang&&!P.mantle&&P.groundT<=0&&P.v.y<-17)startRag(P.v.clone().multiplyScalar(.9),1.2);
 if(P.tumble>0)P.tumble-=dt;if(P.rope>0)P.rope-=dt;if(P.compass>0)P.compass-=dt;if(P.slipT>0)P.slipT-=dt;
 if(!P.rag&&typeof Weather!=='undefined'){const wf=Weather.gust(dt,hang);P.v.x+=wf.x*dt;P.v.z+=wf.z*dt}
 {let nf=false;for(const f of FIRES)if(f.pos.distanceToSquared(P.p)<40){nf=true;break}
  if(nf){if(!P.cp||P.cp.distanceToSquared(P.p)>9)P.cp=P.p.clone();P.te+=(100-P.te)*dt*.6;if(!hang&&P.groundT>0&&!P.rag)P.st=Math.min(P.stMax,P.st+dt*9);if(!msgT)msg('Resting by the fire',.1)}}
 // stamina: hanging drains, resting on solid ground recovers
 if(hang){const held=sdf(P.p.x,P.p.y-EYE-.2,P.p.z)<.3&&!moving;
if(!held)P.st-=dt*(two?5.2:9.2)*(moving?1.55:1.12)*(P.rope>0?.65:1)*(1+Math.max(0,-P.wn.y)*1.6-Math.max(0,P.wn.y)*.35)*(1+P.W*.03)*gripX()*FX.H;if(P.st<=0){P.hand=[null,null];P.handLost=[0,0];P.regrab=1.5;msg('Out of stamina!',2)}
  if(P.on&&typeof Weather!=='undefined'&&Weather.slip(dt,two)){P.hand=[null,null];P.handLost=[0,0];P.regrab=.7;P.v.y-=1.5;msg('Slipped!',1.2);Evt.emit('slip')}}
 else if(P.groundT>0&&!P.mantle&&!P.rag){P.st=Math.min(P.stMax,P.st+dt*11*FX.R*(1-Math.min(.45,P.W*.012)));if(moving&&P.W>8)P.st-=dt*(P.W-8)*.35}P.st=Math.max(0,P.st);

 // survival
 P.time+=dt;fxTick(dt);const alt=Math.max(0,P.p.y);P.hu=Math.max(0,P.hu-dt*.13*Mod.d.hunger);let tte=biomeAt(alt).te;if((tte<60||LV.id===2)&&!(frame%6)){P.shel=covered(P.p.x,P.p.y,P.p.z,12)}
if(tte<60&&P.shel)tte+=26;if(FX.k==='blizzard')tte=Math.max(0,tte-30*FX.v);P.te+=(tte-(typeof Weather!=='undefined'?Weather.coldOffset():0)-P.te)*dt*.08;
 if(LAVA.length&&!P.rag){
const feet=P.p.y-EYE;for(const f of LAVA){let hit=false;if(f.kind==='lake')hit=Math.hypot(P.p.x-f.x,P.p.z-f.z)<f.r-3&&feet<f.y+1.3&&feet>f.y-8;else{const r=W.poly(P.p.x,P.p.z,f.pts);hit=r[0]<f.w/2+.3&&feet<f.y+1.4&&feet>f.y-10}if(hit){P.hp-=dt*55;msg('LAVA! Get out!',.3);if(frame%10==0)thump(60,.15,.4)}}}
 const cold=P.te<25;if(P.hu<=0||cold)P.hp-=dt*(cold?.5:1);

 if(Gear.dead()){msg('You fell… back to camp.',4);respawn()}
 if(!P.summit&&((SUMFIRE&&P.p.distanceToSquared(SUMFIRE.pos)<22)||alt>PEAK-4)){P.summit=true;
const res=Prog.complete(LV.id,P.time*1000,P.badges,BADGES.length),adv=LV.id<LEVELS.length&&(!Net.role||Net.role==='host');Evt.emit('summit',{camp:adv,res});
  if(adv)setTimeout(()=>{if(P.on)advanceCampaign()}
,1400)}
 // camera & hands
 if(P.rag){const c=rp[1],d=look(P.yaw,P.pitch);let dist=4.2;const h=march(c,d.clone().negate(),dist);if(h)dist=Math.max(.8,h.d-.4);camera.position.copy(c).addScaledVector(d,-dist);camera.rotation.set(P.pitch,P.yaw,0,'YXZ')}
 else{camera.position.set(P.p.x,P.p.y+(hang?Math.sin(tAcc*2)*.02:0),P.p.z);camera.rotation.set(P.pitch,P.yaw,hang?Math.sin(tAcc*1.7)*.015:0,'YXZ');updateArms(hang,moving)}
 if(!P.rag)Sys.run('animcam',()=>Anim.cam(dt,Ctx));
 let near=null,nd=2.7;for(const it of items){const d=it.position.distanceTo(P.p);if(d<nd){nd=d;near=it}}it_near=near;
 if(near&&!msgT)msg(near.userData.k.use==='crate'?`${keyName(K.pickup)}: open crate`:`${keyName(K.pickup)}: pick up ${near.userData.k.n}`,.1);
 if(frame%3==0){const can=!!(findGrab(0)&&!P.mantle);$('cross').style.background=can?'#7dff7d':'#fff';$('cross').style.transform=can?'scale(1.8)':'none'}
 const kn=keyName,ht=TouchUI.on()?(P.rag?'Ragdoll! Tap JUMP to get up once you stop moving':hang?'Stick: climb · JUMP: lunge · tap GRAB again to let go':'Tap GRAB to hold on · push the stick all the way to run · tap a slot to use an item'):P.rag?`Ragdoll! ${kn(K.jump)} or ${kn(K.limp)} to get up when you stop moving`:hang?`${kn(K.fwd)}/${kn(K.back)}/${kn(K.left)}/${kn(K.right)} climb · ${kn(K.jump)} lunge · let go of ${kn(K.grab)}/${kn(K.grab2)} to drop`:`Hold ${kn(K.grab)} or ${kn(K.grab2)} to grab · ${kn(K.jump)} jump · ${kn(K.run)} run · ${kn(K.pickup)} pick up · ${kn(K.s1)}-${kn(K.s3)} use · ${kn(K.s4)}-${kn(K.s7)} pack (slower) · ${kn(K.drop)}+slot drop · ${kn(K.swap)}+slot swap · ${kn(K.limp)} go limp`;if(ht!==hintTxt){hintTxt=ht;$('hint').textContent=ht}
 updateBar();
 const bio=alt>PEAK-9?'Summit':biomeAt(alt).n;$('alt').innerHTML=`${bio}<br>${Math.round(alt)} m<br><small>summit ${Math.round(PEAK)}
 m</small>${BADGES.length?`<br><small>\u2605 ${P.badges}/${BADGES.length}</small>`:''}`;
 if(msgT>0){msgT-=dt;if(msgT<=0)msgEl.textContent=''}
 {const zf=(keys[K.zoom]&&P.binos&&!P.rag)?26:(S.fov||75)+(typeof Anim!=='undefined'?Anim.fovBoost:0);if(Math.abs(camera.fov-zf)>.1){camera.fov+=(zf-camera.fov)*Math.min(1,dt*9);camera.updateProjectionMatrix()}}
 updateCompass();
 net(dt);updatePeers(dt)}
let it_near=null,last=performance.now();
let frameDt=.016;const gripX=()=>(typeof Gear!=='undefined'?Gear.gripMul():1)*(typeof Weather!=='undefined'?Weather.gripMul():1)*(typeof Social!=='undefined'?Social.gripMul():1)*Mod.d.stam;
function modules(dt){Sys.run('daynight',()=>DayNight.update(dt));Sys.run('gear',()=>Gear.update(dt));Sys.run('weather',()=>Weather.update(dt));Sys.run('sfx',()=>{if(typeof Sfx!=='undefined'&&Sfx.update)Sfx.update(dt)});Sys.run('life',()=>{if(Life.ready)Life.update(dt)});Sys.run('social',()=>Social.update(dt));Sys.run('exped',()=>Exped.update(dt))}
let pRy=0,pRx=0,fpsN=0,fpsT=0,fpsEl=null;
function tick(){requestAnimationFrame(tick);const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;frameDt=dt;Gfx.time.value=now/1000;Props.time.value=now/1000;
 if(P.on){update(dt);Sys.run('expcam',()=>{if(!Exped.camera(camera,dt))Gear.camera(camera,dt)})}else if(P.paused){updatePeers(dt);net(dt)}else{updatePeers(dt);net(dt);Sys.run('menucam',()=>{if(typeof Intro==='undefined'||!Intro.camera||!Intro.camera(camera,dt))Exped.menuCam(camera,dt)})}
 updateWorld(dt);modules(dt);Gfx.sky.position.copy(camera.position);Props.cull(camera);

 // subtle motion blur from camera turn rate (post-processed quality only)
 if(post&&post.setMB){let bx=0,by=0;if(P.on&&S.mblur>0&&!(Exped.cine||Exped.photoState)){const dy=Math.atan2(Math.sin(camera.rotation.y-pRy),Math.cos(camera.rotation.y-pRy)),dx=camera.rotation.x-pRx,fv=camera.fov*Math.PI/180,sh=S.mblur>1?.7:.35;
   bx=clamp(-dy/(fv*camera.aspect)*sh,-.03,.03);by=clamp(dx/fv*sh,-.03,.03)}post.setMB(bx,by)}pRy=camera.rotation.y;pRx=camera.rotation.x;
 if(post)post.render(scene,camera,Gfx.exposure*Gfx.expMul());else{renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=Gfx.exposure;renderer.render(scene,camera)}
 Sys.run('shot',()=>Exped.afterRender(renderer.domElement));
 fpsN++;fpsT+=dt;if(fpsT>.5){if(S.fps){if(!fpsEl){fpsEl=document.createElement('div');fpsEl.style.cssText='position:fixed;right:10px;bottom:4px;color:#fff;font:700 12px monospace;text-shadow:0 1px 0 #000;z-index:5;pointer-events:none';document.body.appendChild(fpsEl)}fpsEl.textContent=Math.round(fpsN/fpsT)+' fps'}else if(fpsEl){fpsEl.remove();fpsEl=null}fpsN=0;fpsT=0}}
// ================= INVENTORY: 3 hand slots (keys 1-3) + 4 backpack slots (keys 4-7, slower to reach) =================
let invDirty=true;
const carried=()=>{let w=0;for(const k of P.bag)if(k!=null)w+=KINDS[k].kg;return w};
const freeSlot=()=>P.bag.indexOf(null);
function renderSlots(){invDirty=false;const cell=i=>{const ki=P.bag[i],k=ki==null?null:KINDS[ki];return `<div class="sl${i>=3?' pk':''}${k?'':' em'}${P.dig&&P.dig.slot===i?' dig':''}"><i>${keyName(K['s'+(i+1)])}</i>${k?`<b>${k.e}</b><span>${k.n}</span>`:''}</div>`};
 const w=carried(),cls=w>22?'hv':w>14?'md':'';
 $('slots').innerHTML=`<div class="ld ${cls}">Load ${w.toFixed(1)} kg</div><div class="grp"><em class="gl">Backpack</em>${[3,4,5,6].map(cell).join('')}</div><div class="grp"><em class="gl">Hands</em>${[0,1,2].map(cell).join('')}</div>`}
function useSlot(i){invDirty=true;const ki=P.bag[i];if(ki==null)return;const k=KINDS[ki];
 if(k.use==='pass'){msg(k.msg,2.4);return}
 if(k.use()===false)return;P.bag[i]=null;invDirty=true;msg(k.msg,2.4);Evt.emit('item',{act:'use',name:k.n})}
function beginUse(i){if(P.rag||P.bag[i]==null){if(!P.rag)msg('Empty slot',.8);return}
 if(i<3){useSlot(i);return}
 if(P.dig)return;P.dig={slot:i,t:.9};invDirty=true;msg('Digging through your backpack…',.9)}
function dropSlot(i){const ki=P.bag[i];if(ki==null||P.rag)return;if(P.hand[0]||P.hand[1]){msg("Can't drop things while climbing",1.5);return}
 const fx=P.p.x-Math.sin(P.yaw)*1.3,fz=P.p.z-Math.cos(P.yaw)*1.3;let y=floorAt(fx,fz,P.p.y-.2,P.p.y-EYE-3);if(y===null)y=floorAt(P.p.x,P.p.z,P.p.y,P.p.y-EYE-3);
 if(y===null){msg('No room to drop that here',1.5);return}
 P.bag[i]=null;invDirty=true;if(P.dig&&P.dig.slot===i)P.dig=null;mkItem(ki,V(fx,y,fz));msg('Dropped '+KINDS[ki].n,1.5);Evt.emit('item',{act:'drop'})}
function moveSlot(i){if(P.rag||P.bag[i]==null)return;const lo=i<3?3:0,hi=i<3?7:3;let j=-1;for(let k=lo;k<hi;k++)if(P.bag[k]==null){j=k;break}
 if(j<0)j=lo;[P.bag[i],P.bag[j]]=[P.bag[j],P.bag[i]];P.dig=null;invDirty=true;msg(i<3?'Moved to backpack':'Moved to hands',1.2)}
function pickup(){const it=it_near;if(!it)return;const k=it.userData.k;
 if(k.use==='crate'){it.parent&&it.parent.remove(it);items.splice(items.indexOf(it),1);it_near=null;
  for(let i=0;i<2;i++){let ki;do{ki=pickKind(Math.random)}while(KINDS[ki].use==='crate');const a=Math.random()*6.283;mkItem(ki,V(it.position.x+Math.cos(a)*1.2,it.userData.base-.55,it.position.z+Math.sin(a)*1.2))}
  msg(k.msg,2.4);Evt.emit('item',{act:'pickup'});return}
 const slot=freeSlot();if(slot<0){msg(`Inventory full. Drop something: hold ${keyName(K.drop)} and press its slot key`,2.2);return}
 P.bag[slot]=it.userData.ki;invDirty=true;it.parent&&it.parent.remove(it);items.splice(items.indexOf(it),1);it_near=null;
 msg(`Picked up ${k.n} (${slot<3?'hands':'backpack'} ${slot+1})`,1.8);Evt.emit('item',{act:'pickup'})}
// ================= RAGDOLL: verlet skeleton that collides with the rock; third-person camera while limp =================
// 0 head 1 chest 2 pelvis 3 shoulderL 4 shoulderR 5 handL 6 handR 7 hipL 8 hipR 9 footL 10 footR
const RN=11,RR=[.17,.2,.2,.12,.12,.1,.1,.14,.14,.12,.12];
const TPL=[[0,1.62],[0,1.35],[0,.85],[-.22,1.38],[.22,1.38],[-.3,.75],[.3,.75],[-.14,.85],[.14,.85],[-.16,.12],[.16,.12]];
const RPAIR=[[0,1],[1,2],[1,3],[1,4],[3,4],[3,2],[4,2],[0,3],[0,4],[3,5],[4,6],[2,7],[2,8],[7,8],[7,1],[8,1],[7,9],[8,10]];
const RL=RPAIR.map(([a,b])=>Math.hypot(TPL[a][0]-TPL[b][0],TPL[a][1]-TPL[b][1]));
const rp=[],rq=[];for(let i=0;i<RN;i++){rp.push(V());rq.push(V())}
const RM={g:new THREE.Group(),sph:[],bone:[]};RM.g.visible=false;scene.add(RM.g);
{const mk=(c)=>new THREE.MeshStandardMaterial({color:c,roughness:.85,flatShading:true}),skin=mk(0xe8b890),pants=mk(0x2a3a4a),boot=mk(0x3a2a20),glove=mk(0x4a3426),sl=sleeveM;RM.hat=mk(0xf0a030);RM.pack=mk(0x8a4b2a);
 const sm=[skin,sl,pants,sl,sl,glove,glove,pants,pants,boot,boot];
 for(let i=0;i<RN;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(RR[i],10,8),sm[i]);RM.g.add(m);RM.sph.push(m)}
 const cg=new THREE.CylinderGeometry(1,1,1,8);
 for(const [a,b,r,mt] of [[0,1,.07,skin],[1,2,.19,sl],[1,3,.1,sl],[1,4,.1,sl],[3,5,.075,sl],[4,6,.075,sl],[2,7,.12,pants],[2,8,.12,pants],[7,9,.1,pants],[8,10,.1,pants]]){const m=new THREE.Mesh(cg,mt);RM.g.add(m);RM.bone.push({m,a,b,r})}
 RM.cap=new THREE.Mesh(new THREE.SphereGeometry(.19,10,6,0,6.28,0,1.2),RM.hat);RM.g.add(RM.cap);
 RM.bp=new THREE.Mesh(new THREE.BoxGeometry(.42,.55,.22),RM.pack);RM.g.add(RM.bp)}
const _ra=V(),_rb=V(),_rc=V(),_rm=new THREE.Matrix4();
function drawRag(){for(let i=0;i<RN;i++)RM.sph[i].position.copy(rp[i]);
 for(const {m,a,b,r} of RM.bone){_ra.copy(rp[b]).sub(rp[a]);const l=Math.max(.01,_ra.length());m.position.copy(rp[a]).addScaledVector(_ra,.5);m.scale.set(r,l,r);m.quaternion.setFromUnitVectors(UPV,_ra.multiplyScalar(1/l))}
 _ra.copy(rp[0]).sub(rp[1]).normalize();RM.cap.position.copy(rp[0]).addScaledVector(_ra,.05);RM.cap.quaternion.setFromUnitVectors(UPV,_ra);
 _ra.copy(rp[4]).sub(rp[3]).normalize();_rb.copy(rp[1]).sub(rp[2]).normalize();_ra.addScaledVector(_rb,-_ra.dot(_rb)).normalize();_rc.crossVectors(_ra,_rb);
 _rm.makeBasis(_ra,_rb,_rc);RM.bp.quaternion.setFromRotationMatrix(_rm);RM.bp.position.copy(rp[1]).add(rp[2]).multiplyScalar(.5).addScaledVector(_rc,.3).addScaledVector(_rb,.05)}
// ragdoll feel: RAG_TS slows the whole simulation clock (1 = original), RAG_G is its gravity (player gravity is 22)
const RAG_TS=.78,RAG_G=17;
function startRag(vel,minT=1.2){if(P.rag)return;Evt.emit('rag');const c=Math.cos(P.yaw),sn=Math.sin(P.yaw),fy=P.p.y-EYE,dt0=RAG_TS/240;
 for(let i=0;i<RN;i++){const jz=(Math.random()-.5)*.1,x=TPL[i][0],y=TPL[i][1];rp[i].set(P.p.x+c*x+sn*jz,fy+y,P.p.z-sn*x+c*jz);
  const k=1+(y-.85)*.6;rq[i].set(rp[i].x-vel.x*k*dt0+(Math.random()-.5)*.02,rp[i].y-vel.y*dt0,rp[i].z-vel.z*k*dt0+(Math.random()-.5)*.02)}
 P.rag={t:0,min:minT,cd:.2};P.hand=[null,null];P.handLost=[0,0];P.mantle=null;P.dig=null;P.v.set(0,0,0);P.st=Math.max(0,P.st-12);
 RM.hat.color.set(S.hat);RM.g.visible=true;arms.forEach(a=>{a.sl.visible=false;a.gl.visible=false});drawRag();thump(70,.2,.4)}
function endRag(silent){if(!P.rag)return;P.rag=null;RM.g.visible=false;arms.forEach(a=>{a.sl.visible=true;a.gl.visible=true})}
function getUp(){if(P.down)return;const pel=rp[2],fy=floorAt(pel.x,pel.z,pel.y+1.2,pel.y-3);P.p.set(pel.x,(fy!==null?fy+EYE+.05:pel.y+.9),pel.z);P.v.set(0,0,0);P.groundT=.15;P.regrab=.6;endRag();msg('Back on your feet',1.5)}
function stepRag(dt){const R=P.rag;R.t+=dt;R.cd-=dt;const sub=4,sdt=dt*RAG_TS/sub;let hit=0;
 for(let s=0;s<sub;s++){
  for(let i=0;i<RN;i++){const p=rp[i],q=rq[i],x=p.x,y=p.y,z=p.z;p.x+=(x-q.x)*.9995;p.y+=(y-q.y)*.9995-RAG_G*sdt*sdt;p.z+=(z-q.z)*.9995;q.set(x,y,z)}
  for(let it=0;it<4;it++){
   for(let k=0;k<RPAIR.length;k++){const a=rp[RPAIR[k][0]],b=rp[RPAIR[k][1]],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,f=(l-RL[k])/l*.5;a.x+=dx*f;a.y+=dy*f;a.z+=dz*f;b.x-=dx*f;b.y-=dy*f;b.z-=dz*f}
   if(it>=2)for(let i=0;i<RN;i++){const p=rp[i],r=RR[i],d=sdf(p.x,p.y,p.z);if(d<r){const n=nrm(p.x,p.y,p.z),q=rq[i],vx=p.x-q.x,vy=p.y-q.y,vz=p.z-q.z,vn=vx*n.x+vy*n.y+vz*n.z;p.addScaledVector(n,Math.min(1,r-d));
     if(vn<0){hit=Math.max(hit,(i<=2?1:.7)*-vn/sdt);const tx=vx-n.x*vn,ty=vy-n.y*vn,tz=vz-n.z*vn,fr=.93,bn=-vn*.12;q.set(p.x-(tx*fr+n.x*bn),p.y-(ty*fr+n.y*bn),p.z-(tz*fr+n.z*bn))}}}}}
 if(hit>13&&R.cd<=0){const d=(hit-12)*4*Mod.d.dmg;P.hp-=d;R.cd=.35;Evt.emit('hurt',{d});if(d>30)msg('OUCH!',1.2)}
 const pel=rp[2],pq=rq[2],spd=Math.hypot(pel.x-pq.x,pel.y-pq.y,pel.z-pq.z)/sdt;R.spd=spd;
 P.p.copy(rp[0]);drawRag();
 if((R.t>R.min&&spd<1.5)||R.t>7)getUp();
 else if(keys[K.limp]&&R.t>R.min)getUp()}
// ================= INPUT =================
function onInput(code,rep){keys[code]=1;if(code==='Escape'&&!rep){if(P.on){P.on=false;P.paused=true;show();if(Game.openPauseMenu)Game.openPauseMenu()}else if(Game.handlePauseEscape)Game.handlePauseEscape();return}if(!P.on)return;if((code==K.grab||code==K.grab2)&&!rep)gripDown(code);if(code==K.pickup&&!rep)pickup();
 const si=[1,2,3,4,5,6,7].findIndex(n=>code===K['s'+n]);if(si>=0&&!rep){const i=si;if(keys[K.drop])dropSlot(i);else if(keys[K.swap])moveSlot(i);else beginUse(i)}
 if(code==K.limp&&!rep){if(!P.rag&&!P.mantle)startRag(P.v.clone(),1.2)}
 if(code==K.jump&&!rep){if(P.rag){if(P.rag.t>.8&&P.rag.spd<4){keys[K.jump]=0;getUp()}}else if((P.hand[0]||P.hand[1])&&P.st>22)dyno()}}
function onRelease(code){keys[code]=0;if(code==K.grab||code==K.grab2){gripH[code]=0;if(!gripH[K.grab]&&!gripH[K.grab2]){P.grip=false;P.hand=[null,null];P.handLost=[0,0]}}}
addEventListener('keydown',e=>onInput(e.code,e.repeat));
addEventListener('keyup',e=>onRelease(e.code));
addEventListener('mousemove',e=>{if(!P.on)return;P.yaw-=e.movementX*.0022*S.sens;P.pitch=Math.max(-1.5,Math.min(1.5,P.pitch-e.movementY*.0022*S.sens))});
function gripDown(code){gripH[code]=1;P.grip=true;if(!P.hand[0]&&!P.hand[1]&&!P.mantle&&!P.rag&&P.st>=3&&P.regrab<=0&&!(P.hl&&P.hl[0]>0&&P.hl[1]>0)&&!tryGrip())msg('Nothing in reach',.7)}   // grab = whichever keys/buttons are bound to 'grab' / 'grab2' (default left + right mouse); holding either keeps both hands on
addEventListener('mousedown',e=>{if(!P.on)return;if(!document.pointerLockElement)renderer.domElement.requestPointerLock();e.preventDefault();onInput('Mouse'+e.button,false)});
addEventListener('mouseup',e=>onRelease('Mouse'+e.button));
addEventListener('auxclick',e=>e.preventDefault());
addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockerror',()=>msg('Click the game view to capture the mouse',3));
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&P.on){P.on=false;P.paused=true;show();if(Game.openPauseMenu)Game.openPauseMenu();return}show()});
function show(){const on=P.on;$('menu').classList.toggle('hide',on);['hud','alt','cross','slots','team','hint'].forEach(i=>$(i).classList.toggle('hide',!on));if(on)invDirty=true;if(!on){P.hand=[null,null];P.handLost=[0,0];P.grip=false;gripH[K.grab]=gripH[K.grab2]=0}}
function start(){
$('resume').classList.remove('hide');if(typeof Sfx!=='undefined'){try{Sfx.init&&Sfx.init();Sfx.resume&&Sfx.resume()}catch(e){console.warn('Audio unavailable; continuing without sound.',e)}}Sys.run('exp-begin',()=>Exped.begin());
P.paused=false;P.on=true;show();try{renderer.domElement.requestPointerLock()}catch(e){console.warn('Pointer lock unavailable; click the game view to capture the mouse.',e)}sleeveM.color.set(S.col).lerp(new THREE.Color(0x203040),.4);arms.forEach(a=>a.gl.children[1].material.color.set(S.hat))}
function resume(){P.paused=false;P.on=true;show();try{renderer.domElement.requestPointerLock()}catch(e){console.warn('Pointer lock unavailable; click the game view to capture the mouse.',e)}}
applyGfx();
const Ctx={THREE,V,P,S,K,keys,scene,camera,renderer,peers,items,FIRES,CAMPS,KINDS,SPAWN,floorAt,sdf,grad,march,nrm,biomeAt,EYE,msg,wallBasis,look,getUp,arms,makeHiker,mkItem,pickKind,startRag,respawn,dirty:()=>{invDirty=true},world:worldGroup,
 get SURF(){return SURF},get PEAK(){return PEAK},get PX(){return PX},get PZ(){return PZ},get SPAWN_R(){return SPAWN_R},get post(){return post},
 get menuBase(){return{pos:V(SPAWN.x-48,SPAWN.y+8,SPAWN.z+6),look:V(PX+6,SPAWN.y+(PEAK-SPAWN.y)*.42,PZ+8)}}};
Evt.on('slip',()=>{P.slipT=1});
// per-level modules rebuild whatever depends on the mountain when a level is ready (they add world objects to worldGroup, so clearWorld() disposes them)
function initMods(){Sys.run('life-init',()=>{Life.hazard=Mod.d.dmg>=1.3;Life.init()});Sys.run('exp-init',()=>Exped.init());Sys.run('gear-init',()=>Gear.init());Exped.selChall=Store.get('chall',[])}
tick();
// one summit: at the top fire the fog rolls in, the next mountain is built behind it, and the fog clears to reveal it (the host leads in multiplayer)
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function fogSwap(job){if(swapping||LV.busy)return;swapping=true;const mist=$('mist');fogTo=14;mist.style.transition='opacity 3s ease-in';mist.style.opacity=1;await sleep(3100);
 let ok=false;try{ok=await job()}catch(e){console.error(e)}
 Gfx.fogBoost=ok?14:1;fogTo=1;mist.style.transition='opacity 7s ease-out';mist.style.opacity=0;swapping=false}
async function advanceCampaign(){
const id=LV.id+1;if(!LEVELS[id-1]||LV.busy||swapping)return;const v=Math.floor(Math.random()*9000)+1;
 if(Net.role==='host'){Net.level=id;Net.variant=v;Net.setLevel(id,v)}
 await fogSwap(async()=>{const ok=await setLevel(id,v,null,true);if(ok&&Net.role==='host')Net.startGame({lvl:id,var:v,hash:WORLD_HASH});return ok});S.lvl=id;save()}
Game.fogSwap=fogSwap;
Game.inGame=()=>P.on;Game.start=start;Game.resume=resume;Game.leavePause=()=>{P.paused=false};
Game.applyGfx=applyGfx;Game.msg=msg;
Game.booted=()=>{Sys.run('init-mods',initMods);Game.loaded&&Game.loaded()};
Game.setLevel=setLevel;Game.busy=()=>LV.busy;
$('play').disabled=true;$('play').textContent='Loading…';
// boot: build the level the player last picked (or 1) so the menu has a live mountain behind it
(async()=>{const want=Prog.isUnlocked(S.lvl||1)?(S.lvl||1):1,v=Game.nextVariant=Math.floor(Math.random()*9000)+1;
 const ok=await setLevel(want,v);Game.ready=ok||Game.ready;if(!ok)Game.ready=true;$('play').disabled=false;
$('play').textContent='Play offline';Game.booted&&Game.booted()})();
