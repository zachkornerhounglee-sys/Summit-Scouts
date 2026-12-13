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
 if(g!='low'){try{post=Gfx.makePost(Math.max(2,innerWidth*renderer.getPixelRatio()),Math.max(2,innerHeight*renderer.getPixelRatio()),{samples:0});if(post)post.setBloom(Gfx.bloom)}catch(e){console.warn('post-processing off:',e);post=null}}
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
function makeHiker(col,hat,cos){
 // HUMANOID rig, PEAK-style scout look (orange bean, hair bun, cream shirt, sash, shorts, white socks, boots). Same bone names as the old GLB hiker, so Anim.drive / Anim.dress / IK keep working.
 // Model space: +Z forward, +X = the character's left, +Y up. Bind pose is all-identity rotations: arms and legs hang straight down.
 // CUSTOMISABLE: every variant (hair styles, sash styles, sleeves, legs, mouths) is built once and toggled by H.look(cos), which also recolours the six colour slots.
 // cos.lk = {sk skin, ha hair (null = skin), sh shirt, st shorts, so socks, bo boots, hs hair style, ss sash style, sl sleeves, lg legs, fc face}. See Exped.cos().
 const C=new THREE.Color(col),W3=new THREE.Color(0xffffff),mk=(c,r=.75)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:0,flatShading:false});
 const mShirt=mk(0xe9e0b4),mPants=mk(0x8fb8d8),mBoot=mk(0x9a4a32,.85),mSkin=mk(0xffa21c,.7),mHair=mk(0xffa21c,.7),mSock=mk(0xf4f1ea,.9),mTie=mk(C.clone(),.7),mBlack=mk(0x101010,.5);
 const mJacket=mShirt,mSleeve=mShirt,mGlove=mSkin;
 const HIPY=.94,FINGERS=[['index',.03,.040,.035],['middle',0,.044,.038],['ring',-.03,.038,.032]];   // [name, z offset on the palm, segment-1 length, segment-2 length]
 const root=new THREE.Group(),N={};
 const bone=(n,par,x,y,z)=>{const b=new THREE.Bone();b.name=n;b.position.set(x,y,z);par.add(b);N[n]=b;return b};
 const mCheek=mk(0xf08a7a,.9),mMouth=mk(0x3a1f1a,.6),mEye=mk(0x14110f,.2),mWhite=new THREE.MeshBasicMaterial({color:0xffffff}),mStrap=mk(0x2b2118,.9);
 const GC=makeHiker.G||(makeHiker.G={});   // shared geometries: every scout reuses the same few meshes
 const ell=(par,rx,ry,rz,m,x,y,z)=>{const o=new THREE.Mesh(GC.s||(GC.s=new THREE.SphereGeometry(1,18,12)),m);o.scale.set(rx,ry,rz);o.position.set(x,y,z);par.add(o);return o};
 const cap=(par,r,len,m,x,y,z)=>{const k='c'+r+'_'+len,o=new THREE.Mesh(GC[k]||(GC[k]=new THREE.CapsuleGeometry(r,Math.max(.001,len),5,12)),m);o.position.set(x,y,z);par.add(o);return o};
 const cone=(par,r,h,m,x,y,z,rx,rz)=>{const o=new THREE.Mesh(GC.cone||(GC.cone=new THREE.ConeGeometry(1,1,6)),m);o.scale.set(r,h,r);o.position.set(x,y,z);o.rotation.set(rx||0,0,rz||0);par.add(o);return o};
 const V={hair:[[],[],[],[],[],[]],sash:[[],[],[]],longSl:[],longLg:[],mouth:[],glasses:[]};   // toggled variants
 const hips=bone('hips',root,0,HIPY,0),spine=bone('spine',hips,0,.16,0),chest=bone('chest',spine,0,.24,0),neck=bone('neck',chest,0,.09,0),head=bone('head',neck,0,.05,0);
 head.scale.setScalar(1.75);
 // the bean: round shorts bottom + waistband, fat belly in the shirt, puffy chest. The head overlaps the top of the chest, so there is no neck.
 ell(hips,.245,.3,.205,mPants,0,-.15,0);ell(hips,.255,.03,.205,mPants,0,.1,0);ell(spine,.27,.23,.215,mJacket,0,.06,0);ell(chest,.29,.22,.2,mJacket,0,-.03,0);
 // head: smooth ball, big glossy eyes with highlights, rosy cheeks (no ears or brows, like the reference). Hats mount on the head bone at ~.1 up.
 const hd=new THREE.Mesh(new THREE.SphereGeometry(.125,22,16),mSkin);hd.position.set(0,.1,0);hd.scale.set(1.04,1,1.02);head.add(hd);
 // reference-style face: cream eyes, big dark pupils with a highlight, lashes, blush in a darker shade of the skin, round dark-framed glasses (toggle), dark ink outline around the head
 const mSclera=mk(0xf3e6c4,.4),mInk=mk(0x10242b,.45),hl=new THREE.Mesh(GC.hs||(GC.hs=new THREE.SphereGeometry(.125,22,16)),new THREE.MeshBasicMaterial({color:0x10242b,side:THREE.BackSide}));
 hl.position.set(0,.1,0);hl.scale.set(1.04*1.05,1.05,1.02*1.05);head.add(hl);
 for(const sx of [-1,1]){
  ell(head,.037,.045,.02,mSclera,sx*.052,.112,.107);ell(head,.023,.033,.014,mEye,sx*.052,.112,.116);ell(head,.0085,.0085,.006,mWhite,sx*.052+.009,.128,.128);ell(head,.005,.005,.004,mWhite,sx*.052-.008,.098,.13);
  for(let k=0;k<3;k++){const l=ell(head,.012,.0028,.003,mEye,sx*(.052+.034+k*.003),.134+k*.0075,.112);l.rotation.z=sx*(.35+k*.35)}
  const ch=ell(head,.026,.016,.008,mCheek,sx*.08,.072,.101);ch.rotation.y=sx*.6;
  const rg=new THREE.Mesh(GC.ring||(GC.ring=new THREE.TorusGeometry(1,.125,8,28)),mInk);rg.scale.set(.052,.052,.052);rg.position.set(sx*.054,.112,.118);rg.rotation.y=sx*.5;head.add(rg);V.glasses.push(rg);
  const tp=cap(head,.0042,.075,mInk,sx*.118,.112,.04);tp.rotation.x=Math.PI/2;V.glasses.push(tp)}
 {const br=cap(head,.0042,.02,mInk,0,.118,.127);br.rotation.z=Math.PI/2;V.glasses.push(br)}
 // mouths: 0 smile, 1 open grin, 2 flat
 {const m0=new THREE.Mesh(new THREE.TorusGeometry(.03,.007,6,16,Math.PI),mMouth);m0.rotation.z=Math.PI;m0.position.set(0,.072,.121);head.add(m0);
  const pt=new THREE.Mesh(new THREE.TorusGeometry(.011,.0045,6,12,Math.PI*1.65),mMouth);pt.position.set(-.008,.066,.1245);pt.rotation.z=-.825*Math.PI;   // small 'kissy' pout
  V.mouth.push(m0,ell(head,.032,.02,.01,mMouth,0,.07,.12),ell(head,.022,.005,.008,mMouth,0,.068,.122),pt)}
 // hair: 0 bun (default) 1 ponytail 2 short 3 spiky 4 pigtails 5 none. A thin cap of hair over the skull is shared by styles 1-4.
 {const HV=V.hair,add=(i,o)=>{HV[i].push(o);return o},capH=i=>add(i,ell(head,.13,.085,.125,mHair,0,.15,-.015));
  add(0,ell(head,.05,.05,.05,mHair,0,.262,-.01));add(0,ell(head,.043,.014,.043,mTie,0,.226,-.01));                                                                    // bun + tie
  capH(1);add(1,ell(head,.04,.075,.04,mHair,0,.1,-.15));add(1,ell(head,.032,.012,.032,mTie,0,.168,-.128));                                                             // ponytail
  capH(2);add(2,ell(head,.134,.02,.128,mHair,0,.108,-.012));                                                                                                           // short hair
  capH(3);for(const [x,y,z,rx,rz] of [[0,.255,0,0,0],[.06,.24,0,0,-.6],[-.06,.24,0,0,.6],[0,.24,-.06,-.6,0],[0,.245,.05,.5,0]])add(3,cone(head,.03,.1,mHair,x,y,z,rx,rz));  // spiky tuft
  capH(4);for(const sx of [-1,1]){add(4,ell(head,.04,.04,.04,mHair,sx*.115,.19,-.03));add(4,ell(head,.026,.075,.026,mHair,sx*.128,.12,-.03));add(4,ell(head,.034,.012,.034,mTie,sx*.1,.195,-.03))}}   // pigtails
 for(const [sd,sx] of [['L',1],['R',-1]]){
  // arm: round shoulder, short shirt sleeve, bare sausage arm, round hand. Long sleeves are an extra shell that is only shown when chosen.
  const ua=bone('upperarm_'+sd,chest,sx*.29,.06,0),fa=bone('forearm_'+sd,ua,0,-.32,0),ha=bone('hand_'+sd,fa,0,-.29,0);
  ell(ua,.1,.095,.1,mJacket,0,-.01,0);cap(ua,.085,.1,mSleeve,0,-.1,0);cap(ua,.075,.1,mSkin,0,-.22,0);ell(fa,.078,.078,.078,mSkin,0,0,0);cap(fa,.076,.15,mSkin,0,-.145,0);ell(fa,.088,.05,.088,mGlove,0,-.262,0);
  V.longSl.push(cap(ua,.088,.2,mShirt,0,-.16,0),ell(fa,.082,.082,.082,mShirt,0,0,0),cap(fa,.08,.15,mShirt,0,-.145,0));
  // hand: ONE round blob mitten + a thumb bump on the inner side. The finger bones below still exist so grips still curl them.
  ell(ha,.095,.1,.095,mGlove,0,-.06,0);ell(ha,.036,.05,.042,mGlove,-sx*.08,-.03,.045);
  for(const [nm,z,l1,l2] of FINGERS){const f1=bone(nm+'_01_'+sd,ha,0,-.09,z);bone(nm+'_02_'+sd,f1,0,-l1,0)}
  const t1=bone('thumb_01_'+sd,ha,0,-.03,.058);t1.rotation.x=-.5;bone('thumb_02_'+sd,t1,0,-.045,0);
  // leg: shorts, bare knee, white sock, big round boot. Long trousers are an extra shell only shown when chosen.
  const th=bone('thigh_'+sd,hips,sx*.1,-.04,0),ca=bone('calf_'+sd,th,0,-.42,0),ft=bone('foot_'+sd,ca,0,-.38,0);bone('toe_'+sd,ft,0,-.03,.14);
  cap(th,.105,.2,mPants,0,-.17,0);cap(th,.09,.1,mSkin,0,-.34,0);ell(ca,.085,.085,.085,mSkin,0,0,0);cap(ca,.08,.07,mSkin,0,-.1,0);cap(ca,.088,.12,mSock,0,-.24,0);
  V.longLg.push(cap(th,.108,.12,mPants,0,-.34,0),ell(ca,.098,.098,.098,mPants,0,0,0),cap(ca,.096,.2,mPants,0,-.18,0));
  ell(ca,.115,.08,.115,mBoot,0,-.315,0);ell(ft,.115,.085,.19,mBoot,0,-.025,.05)}
 const pc=new THREE.Color(hat).lerp(W3,.3),pk=new THREE.Group(),pm=mk(pc,.8),pd=mk(pc.clone().multiplyScalar(.6),.8);
 ell(pk,.26,.3,.15,pm,0,0,0);ell(pk,.2,.12,.15,pd,0,.25,0);ell(pk,.14,.1,.055,pd,0,-.1,-.14);
 const roll=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.42,12),pd);roll.rotation.z=Math.PI/2;roll.position.set(0,-.34,0);pk.add(roll);   // bedroll
 pk.position.set(0,-.06,-.33);chest.add(pk);
 for(const sx of [-1,1])ell(chest,.02,.14,.015,mStrap,sx*.15,.02,.188);                                                                           // pack straps
 { // sash styles: 0 diagonal sash (default), 1 neckerchief, 2 none. All use the accent colour (Body colour in the menu).
  const g=new THREE.Group(),r=new THREE.Mesh(GC.sashG||(GC.sashG=new THREE.TorusGeometry(1,.12,8,40)),mTie);r.rotation.x=Math.PI/2;r.scale.set(.295,.215,.5);g.add(r);g.rotation.z=-.62;g.position.set(0,-.02,0);chest.add(g);V.sash[0].push(g);
  const sc=new THREE.Mesh(new THREE.TorusGeometry(.15,.035,8,20),mTie);sc.rotation.x=Math.PI/2;sc.scale.set(1.3,1,1);sc.position.set(0,-.02,0);neck.add(sc);V.sash[1].push(sc);
  const tg=new THREE.ConeGeometry(.08,.14,3);tg.rotateX(Math.PI);const tri=new THREE.Mesh(tg,mTie);tri.scale.z=.35;tri.position.set(0,-.08,.2);tri.rotation.x=.2;neck.add(tri);V.sash[1].push(tri)}
 const BN=['spine','chest','neck','head','upperarm_L','upperarm_R','forearm_L','forearm_R','thigh_L','thigh_R','calf_L','calf_R'],E=new THREE.Euler(),Q=new THREE.Quaternion();
 const clip=(name,dur,steps,f)=>{const ts=[],vs={},hy=[];BN.forEach(n=>vs[n]=[]);
  for(let i=0;i<=steps;i++){const w=i/steps*Math.PI*2,s=f(w)||{};ts.push(i/steps*dur);hy.push(0,HIPY+(s.hy||0),0);for(const n of BN){const e=s[n]||[0,0,0];Q.setFromEuler(E.set(e[0],e[1],e[2]));vs[n].push(Q.x,Q.y,Q.z,Q.w)}}
  const tr=BN.map(n=>new THREE.QuaternionKeyframeTrack(n+'.quaternion',ts,vs[n]));tr.push(new THREE.VectorKeyframeTrack('hips.position',ts,hy));return new THREE.AnimationClip(name,dur,tr)};
 const clips={
  idle:clip('idle',2.4,12,w=>({hy:Math.sin(w)*.006,chest:[Math.sin(w)*.02,0,0],head:[-Math.sin(w)*.01,0,0],upperarm_L:[0,0,.12],upperarm_R:[0,0,-.12]})),
  walk:clip('walk',.8,16,w=>{const s=Math.sin(w),c=Math.cos(w);return{hy:-Math.abs(s)*.04+.02,spine:[0,s*.12,0],chest:[0,-s*.1,0],thigh_L:[-.6*s,0,0],thigh_R:[.6*s,0,0],calf_L:[.8*Math.max(0,c),0,0],calf_R:[.8*Math.max(0,-c),0,0],upperarm_L:[.6*s,0,.12],upperarm_R:[-.6*s,0,-.12],forearm_L:[-.4,0,0],forearm_R:[-.4,0,0]}}),
  wave:clip('wave',1.2,16,w=>({chest:[0,Math.sin(w)*.05,0],upperarm_L:[0,0,.12],upperarm_R:[0,0,-2.5],forearm_R:[0,0,Math.sin(w*3)*.6-.3]})),
  look_around:clip('look_around',4,16,w=>({head:[0,Math.sin(w)*.6,0],chest:[0,Math.sin(w)*.2,0],upperarm_L:[0,0,.12],upperarm_R:[0,0,-.12]}))};
 root.userData.nodes=N;root.userData.clips=clips;
 const pivot=new THREE.Group();root.rotation.y=Math.PI;pivot.add(root);const mixer=new THREE.AnimationMixer(root),acts={};for(const k of Object.keys(clips))acts[k]=mixer.clipAction(clips[k]);
 Gfx.mark(pivot);acts.idle.play();
 // ---- customisation: recolour + switch variants. Safe to call any time, with any (even missing or hostile) cos.
 const LD={sk:'#37c6b3',ha:null,sh:'#d7c48a',st:'#8fb8d8',so:'#f4f1ea',bo:'#9a4a32',hs:5,ss:0,sl:0,lg:0,fc:3,gl:1},HX=/^#[0-9a-fA-F]{6}$/,hx=(v,d)=>(typeof v==='string'&&HX.test(v))?v:d,ix=(v,n)=>Math.max(0,Math.min(n-1,(+v)|0));
 const look=c=>{const k=Object.assign({},LD,(c&&c.lk)||{}),sk=hx(k.sk,LD.sk);
  mSkin.color.set(sk);mCheek.color.set(sk).multiplyScalar(.78);mHair.color.set(hx(k.ha,sk));mShirt.color.set(hx(k.sh,LD.sh));mPants.color.set(hx(k.st,LD.st));mSock.color.set(hx(k.so,LD.so));mBoot.color.set(hx(k.bo,LD.bo));
  const hs=ix(k.hs,6),ss=ix(k.ss,3),fc=ix(k.fc,4),sl=ix(k.sl,2),lg=ix(k.lg,2),gl=ix(k.gl,2);V.glasses.forEach(o=>o.visible=gl===1);
  V.hair.forEach((a,i)=>a.forEach(o=>o.visible=i===hs));V.sash.forEach((a,i)=>a.forEach(o=>o.visible=i===ss));V.mouth.forEach((o,i)=>o.visible=i===fc);
  V.longSl.forEach(o=>o.visible=sl===1);V.longLg.forEach(o=>o.visible=lg===1)};
 look(cos);
 const H={g:pivot,mixer,acts,cur:'idle',nodes:N,armT:0,root,glbPack:pk,curlAxis:'z',look,col:C};Anim.attach(H,root);return H}
function playAnim(h,name,fade=.3){if(h.cur===name)return;const a=h.acts[name],b=h.acts[h.cur];a.reset().fadeIn(fade).play();if(b)b.fadeOut(fade);h.cur=name}
const qUp=[new THREE.Quaternion().setFromEuler(new THREE.Euler(.2,0,1.42)),new THREE.Quaternion().setFromEuler(new THREE.Euler(.2,0,-1.42))];
function raiseArms(h,t){if(t<=.001)return;const L=h.nodes.upperarm_L,R=h.nodes.upperarm_R;if(L)L.quaternion.slerp(qUp[0],t);if(R)R.quaternion.slerp(qUp[1],t)}
// ---- items (GLB models) and what they do
const KINDS=[
 {n:'Mushroom',m:'mushroom',e:'\u{1F344}',kg:.5,s:.85,c:0xffa060,w:5,msg:'Tasty! Hunger and stamina restored',use:()=>{const f=Gear.nearFire();P.hu=Math.min(100,P.hu+(f?55:30));P.st=Math.min(P.stMax,P.st+(f?32:15));if(f)P.te=Math.min(100,P.te+12);KINDS[0].msg=f?'Roasted over the fire: a big hunger, stamina and warmth boost!':'Tasty! Hunger and stamina restored'}},
 {n:'Bandages',m:'medkit',e:'\u{1FA79}',kg:.3,s:.5,tint:0xd8ffd8,c:0xb0ffb0,w:6,heal:30,msg:'Bandages applied (+30 health)',use:()=>{if(P.hp>=100){msg('Already at full health',1.2);return false}P.hp=Math.min(100,P.hp+30)}},
 {n:'First Aid Kit',m:'medkit',e:'\u{1F9F0}',kg:2,s:.8,c:0x7dffb0,w:2,heal:100,msg:'First aid kit: fully healed',use:()=>{if(P.hp>=100){msg('Already at full health',1.2);return false}P.hp=100}},
 {n:'Lantern',m:'lantern',e:'\u{1F3EE}',kg:3,s:.9,c:0xffc060,w:2,reuse:true,cd:45,msg:'Warm glow: you feel warmer (reusable, 45 s to refuel)',use:()=>{P.te=Math.min(100,P.te+45);P.hu=Math.min(100,P.hu+5)}},
 {n:'Compass',m:'compass',e:'\u{1F9ED}',kg:.5,s:.6,c:0xffe070,w:1,reuse:true,msg:'Compass: the arrow points to the summit (reusable)',use:()=>{if(P.compass>20){msg('Compass is already pointing the way ('+Math.ceil(P.compass)+' s)',1.4);return false}P.compass=180}},
 {n:'Rope Spool',m:'rope',e:'\u{1FAA2}',kg:4,s:.85,c:0xf0e0b0,w:2,uses:3,msg:'Rope: climbing costs less stamina for 90 s',use:()=>{if(P.rope>20){msg('Already roped up',1.2);return false}P.rope=90}},
 {n:'Binoculars',m:'binoculars',e:'\u{1F52D}',kg:1.5,s:.6,c:0x90c0ff,w:1,msg:'Binoculars: hold Z to zoom (works from any slot)',use:'pass'},
 {n:'Supply pack',m:'backpack',e:'\u{1F392}',kg:5,s:1,c:0xff8060,w:1,uses:2,msg:'Supply pack: food and rest (no healing)',use:()=>{const f=Gear.nearFire();P.hu=Math.min(100,P.hu+(f?22:11));P.st=Math.min(P.stMax,P.st+(f?28:17));if(f)P.te=Math.min(100,P.te+11);KINDS[7].msg=f?'A hot meal by the fire: big recovery!':'Supply pack: food and rest (no healing)'}},
 {n:'Piton',m:'piton',proc:'piton',e:'\u{1F529}',kg:.4,s:.5,c:0xcfd8e8,w:5,msg:'Piton hammered in. Look at it and press grab to hang on it and recover stamina. It also catches falls',use:()=>Gear.usePiton()},
 {n:'Ice axe',m:'iceaxe',proc:'axe',e:'\u26CF\uFE0F',kg:1.4,s:.95,c:0x9fd8ff,w:2,msg:'Ice axe: keep it in a hand slot for icy rock',use:'pass'},
 {n:'Headlamp',m:'headlamp',proc:'lamp',e:'\u{1F526}',kg:.4,s:.45,c:0xfff0b0,w:3,msg:'Headlamp: press L to switch it on or off (battery)',use:'pass'},
 {n:'Rescue Claw',m:'claw',proc:'claw',e:'\u{1FA9D}',kg:2.2,s:.7,c:0xffd27a,w:2,uses:3,msg:'Rescue claw (3 uses): aim and press H. Hook rock to pull yourself up, or hook a teammate to reel to them (or haul them in if they are stuck). 5 s recharge',use:'pass'},
 {n:'Cure-All',m:'elixir',proc:'elixir',e:'\u{1F9EA}',kg:.6,s:.6,c:0xffd24a,w:0,heal:100,msg:'Cure-All: fully restored!',use:()=>{P.hp=100;P.st=P.stMax;P.hu=Math.min(100,P.hu+60);P.te=Math.min(100,P.te+40)}},
 {n:'Feather charm',m:'charm',proc:'charm',e:'\u{1FAB6}',kg:.2,s:.5,c:0x7ff0e0,w:0,msg:'Feather charm: no fall damage for 90 s',use:()=>{if(P.feather>25){msg('The charm is already active',1.2);return false}P.feather=90}},
 {n:'Roasted mushroom',m:'mushroom',e:'\u{1F344}',kg:.5,s:.85,c:0xffc078,w:0,msg:'A warm roasted mushroom: a hearty meal (+50 hunger, +35 stamina, +18 warmth)',use:()=>{P.hu=Math.min(100,P.hu+50);P.st=Math.min(P.stMax,P.st+35);P.te=Math.min(100,P.te+18)}},
 // ---- v2.1 items: every one does something different (appended, so existing item numbers never change). Timers live on P (chalk, cramp, boots, chuteArm, dowse, luck). ----
 {n:'Chalk bag',m:'chalk',proc:'chalk',e:'\u{1F4A8}',kg:.3,s:.6,c:0xf4f4f4,w:0,uses:2,msg:'Chalk bag (2 dips): for 75 s your hands never slip and your forearms tire much slower',use:()=>{if(P.chalk>20){msg('Your hands are already chalked',1.2);return false}P.chalk=75}},
 {n:'Whistle',m:'whistle',proc:'whistle',e:'\u{1F4EF}',kg:.1,s:.45,c:0xffe070,w:0,reuse:true,cd:30,msg:'Whistle: scares animals away and calls your team to you (reusable)',use:()=>{if(typeof Life!=='undefined'&&Life.scare)Life.scare(35);Net.open&&Net.send({t:'x',k:'$whistle',p:P.p.toArray().map(v=>+v.toFixed(1))});hearWhistle(P.p.clone(),Net.myId,S.name,true);msg('You blow the whistle: animals scatter and your team can see where you are',2.4)}},
 {n:'Flare',m:'flare',proc:'flare',e:'\u{1F6A8}',kg:.5,s:.7,c:0xff6a50,w:0,uses:2,msg:'Signal flare (2): a red beacon everyone can see for 75 s, plus a map ping',use:()=>{const p=P.p.clone();p.y-=EYE-.2;spawnFlare(p,Net.myId,S.name);Net.open&&Net.send({t:'x',k:'$flare',p:p.toArray().map(v=>+v.toFixed(1))});msg('Flare lit! Your team can see it from far away',2.2)}},
 {n:'Fire starter',m:'firestarter',proc:'firestarter',e:'\u{1F525}',kg:1,s:.7,c:0xffa040,w:0,msg:'Fire starter: lights a campfire right here for 4 minutes. Warm up, cook, and it sets your respawn point',use:()=>{const f=P.yaw,x=P.p.x-Math.sin(f)*1.8,z=P.p.z-Math.cos(f)*1.8,r=placeFire(x,z,P.p.y-EYE,240);if(!r){msg('No flat ground to light a fire here',1.6);return false}Net.open&&Net.send({t:'x',k:'$fire',p:r.toArray().map(v=>+v.toFixed(1))});msg('Campfire lit! Rest here to warm up and set your respawn point',2.6)}},
 {n:'Crampons',m:'crampons',proc:'crampons',e:'\u{1F9B6}',kg:1.2,s:.7,c:0x9fd8ff,w:0,msg:'Crampons: for 2.5 minutes icy rock grips like an ice axe is in your hand',use:()=>{if(P.cramp>20){msg('You are already wearing crampons',1.2);return false}P.cramp=150}},
 {n:'Spring boots',m:'boots',proc:'boots',e:'\u{1F462}',kg:1.6,s:.8,c:0x70e090,w:0,msg:'Spring boots: for 90 s you jump much higher and jumping costs half the stamina',use:()=>{if(P.boots>20){msg('You are already wearing the boots',1.2);return false}P.boots=90}},
 {n:'Parachute',m:'chute',proc:'chute',e:'\u{1FA82}',kg:3,s:.85,c:0xff8a40,w:0,msg:'Parachute: armed for 2.5 minutes. If you fall fast it opens by itself and floats you down safely (single use)',use:()=>{if(P.chuteArm>20){msg('Your parachute is already armed',1.2);return false}P.chuteArm=150}},
 {n:'Dowsing rod',m:'dowse',proc:'dowse',e:'\u{1F52E}',kg:.6,s:.8,c:0x8ff0ff,w:0,msg:'Dowsing rod: for 90 s every unopened suitcase glows through fog and far away',use:()=>{P.dowse=90;let n=0,best=1e9,rar={basic:0,rare:0,ancient:0};for(const it of items){const d=it.userData;if(d.k.use!=='case'||d.opening)continue;const r=it.position.distanceTo(P.p);if(r<420){n++;rar[d.rar||'basic']++;if(r<best)best=r}}msg(n?`The rod hums: ${n} suitcase${n>1?'s':''} within 420 m (${rar.basic} basic, ${rar.rare} rare, ${rar.ancient} ancient). Nearest ${Math.round(best)} m`:'The rod is silent: no suitcases nearby',4)}},
 {n:'Smelling salts',m:'salts',proc:'salts',e:'\u{1F48A}',kg:.1,s:.5,c:0xaad0ff,w:0,heal:25,msg:'Smelling salts: used on a knocked-out teammate they heal 25',use:()=>{P.st=Math.min(P.stMax,P.st+5)}},
 {n:'Lucky charm',m:'lucky',proc:'lucky',e:'\u{1F340}',kg:.1,s:.55,c:0x7fe08a,w:0,msg:'Lucky charm: the next suitcase you open drops one extra item',use:()=>{if(P.luck>0){msg('You already feel lucky',1.2);return false}P.luck=1}},
 // v2.9: foraged food (scarce, scattered around the mountain; not in suitcases)
 {n:'Apple',m:'apple',proc:'apple',e:'\u{1F34E}',kg:.3,s:.55,c:0xff6a5a,w:0,msg:'Crisp and sweet! A little hunger and stamina back',use:()=>{P.hu=Math.min(100,P.hu+16);P.st=Math.min(P.stMax,P.st+10)}},
 {n:'Coconut',m:'coconut',proc:'coconut',e:'\u{1F965}',kg:.6,s:.6,c:0xd9b48a,w:0,msg:'Fresh coconut water: some hunger and a good stamina boost',use:()=>{P.hu=Math.min(100,P.hu+14);P.st=Math.min(P.stMax,P.st+22)}}];
// Using an item takes time: a windup animation with a progress bar. [animation, seconds, label]. ok() returns a reason if the item can't be used right now (checked BEFORE the windup).
const USEFX={Mushroom:['eat',1.1,'Eating\u2026'],Apple:['eat',1,'Eating\u2026'],Coconut:['eat',1.5,'Drinking coconut water\u2026'],Bandages:['wrap',1.6,'Applying bandages\u2026'],'First Aid Kit':['open',3.2,'Using the first aid kit\u2026'],Lantern:['raise',1.2,'Warming up by the lantern\u2026'],Compass:['check',.8,'Checking compass\u2026'],'Rope Spool':['coil',1.8,'Tying in\u2026'],Binoculars:['binos',.7,'Raising binoculars\u2026'],'Supply pack':['eat',2.2,'Eating a meal\u2026'],Piton:['hammer',1.6,'Hammering in a piton\u2026'],'Ice axe':['inspect',.8,'Checking ice axe\u2026'],Headlamp:['lamp',.8,'Adjusting headlamp\u2026'],'Cure-All':['eat',1.4,'Drinking the elixir\u2026'],'Feather charm':['inspect',.9,'Activating the charm\u2026'],'Roasted mushroom':['eat',1.25,'Eating a roasted mushroom\u2026'],'Chalk bag':['raise',1.1,'Chalking up\u2026'],Whistle:['check',.8,'Blowing the whistle\u2026'],'Flare':['inspect',1,'Lighting the flare\u2026'],'Fire starter':['hammer',1.6,'Striking a spark\u2026'],Crampons:['coil',1.8,'Strapping on crampons\u2026'],'Spring boots':['coil',1.6,'Lacing up the boots\u2026'],Parachute:['open',1.7,'Packing the parachute\u2026'],'Dowsing rod':['inspect',1.2,'Reaching out with the rod\u2026'],'Smelling salts':['open',.8,'Snapping the smelling salts\u2026'],'Lucky charm':['inspect',.7,'Rubbing the charm\u2026']};
for(const k of KINDS){const f=USEFX[k.n];if(f){k.anim=f[0];k.t=f[1];k.lbl=f[2]}}
{const kf=n=>KINDS.find(k=>k.n===n);
 kf('Bandages').ok=kf('First Aid Kit').ok=()=>P.hp>=100&&!(typeof Gear!=='undefined'&&Gear.downedNear())?'Already at full health':null;
 kf('Compass').ok=()=>P.compass>20?'Compass is already pointing the way':null;
 kf('Rope Spool').ok=()=>P.rope>20?'Already roped up':null;
 kf('Feather charm').ok=()=>P.feather>25?'The charm is already active':null;
 kf('Piton').ok=()=>Gear.canPiton()?null:'Aim at solid rock within reach';
 kf('Chalk bag').ok=()=>P.chalk>20?'Your hands are already chalked':null;kf('Crampons').ok=()=>P.cramp>20?'You are already wearing crampons':null;kf('Spring boots').ok=()=>P.boots>20?'You are already wearing the boots':null;
 kf('Parachute').ok=()=>P.chuteArm>20?'Your parachute is already armed':null;kf('Lucky charm').ok=()=>P.luck>0?'You already feel lucky':null}
const KW=KINDS.reduce((a,k)=>a+k.w,0);
function pickKind(r=rnd){let x=r()*KW;for(let i=0;i<KINDS.length;i++){x-=KINDS[i].w;if(x<=0)return i}return 0}

// ---- temporary world effects made by items: campfires (4 min), flares (75 s). Cleared with the level. Other players get them through $fire / $flare / $whistle messages. ----
const TEMPFX=[];let TEMPFX_ID=0;
function removeTemp(t){const i=TEMPFX.indexOf(t);if(i>=0)TEMPFX.splice(i,1);worldGroup.remove(t.o);if(t.sp)worldGroup.remove(t.sp);if(t.f){const k=FIRES.indexOf(t.f);if(k>=0)FIRES.splice(k,1);try{Sfx.emitter(t.id,t.f.pos,'fire',0)}catch(e){}}}
function placeFire(x,z,yRef,secs){if(!Number.isFinite(x+z+yRef))return null;const y=floorAt(x,z,yRef+1.5,yRef-3);if(y===null)return null;const o=GLB.make('campfire');if(!o)return null;
 const old=TEMPFX.filter(t=>t.kind==='fire');if(old.length>=4)removeTemp(old[0]);
 fitTo(o,'campfire',2.1);o.position.set(x,y+o.userData.lift-.02,z);o.rotation.y=rnd()*6.28;worldGroup.add(o);const fl=[];o.traverse(c=>{if(c.isMesh&&/flame/.test(c.name)){c.visible=true;fl.push(c)}});
 const sp=Props.sparks(26,0xffa050);sp.position.set(x,y,z);worldGroup.add(sp);const f={pos:new THREE.Vector3(x,y+.2,z),flames:fl,sparks:sp,ph:rnd()*6};FIRES.push(f);
 const t={kind:'fire',o,sp,f,t:secs,id:'tf'+(TEMPFX_ID++)};TEMPFX.push(t);try{Sfx.emitter(t.id,f.pos,'fire',60)}catch(e){}return f.pos.clone()}
function spawnFlare(pos,id,name){const g=new THREE.Group();g.position.copy(pos);
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(.25,.9,70,10,1,true),new THREE.MeshBasicMaterial({color:0xff4a30,transparent:true,opacity:.35,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));beam.position.y=35;g.add(beam);
 const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:0xff5a3a,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));gl.scale.set(7,7,1);gl.position.y=1.2;g.add(gl);
 worldGroup.add(g);TEMPFX.push({kind:'flare',o:g,gl,t:75,ph:0,id:'fl'});
 try{Social.addPing(pos.clone().setY(pos.y+1.5),id,name+' (flare)','#ff5a3a',75)}catch(e){}}
function hearWhistle(pos,id,name,mine){try{Social.addPing(pos.clone(),id,name+' (whistle)','#ffe070',30)}catch(e){}if(!mine&&typeof Life!=='undefined'&&Life.scare&&pos.distanceTo(P.p)<80)Life.scare(35)}
// small status line for the timed item effects
let fxEl=null;const FXLIST=[['chalk','\u{1F4A8} Chalk'],['cramp','\u{1F9B6} Crampons'],['boots','\u{1F462} Spring boots'],['chuteArm','\u{1FA82} Parachute armed'],['dowse','\u{1F52E} Dowsing'],['luck','\u{1F340} Lucky']];
function tempFxTick(dt){for(let i=TEMPFX.length-1;i>=0;i--){const t=TEMPFX[i];t.t-=dt;if(t.kind==='flare'){t.ph+=dt;t.gl.material.opacity=.6+.3*Math.sin(t.ph*9)*Math.sin(t.ph*3.1);if(t.t<8)t.o.scale.setScalar(Math.max(.01,t.t/8))}if(t.t<=0)removeTemp(t)}
 if(!fxEl){fxEl=document.createElement('div');fxEl.style.cssText='position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:5;pointer-events:none;font:12px system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000;background:#0008;border-radius:10px;padding:2px 10px;display:none;white-space:nowrap';document.body.appendChild(fxEl)}
 const parts=[];for(const [k,l] of FXLIST){if(P[k]>0)parts.push(l+(k==='luck'?'':' '+Math.ceil(P[k])+'s'))}if(P.chute>0)parts.push('\u{1FA82} Gliding');const txt=parts.join('   ');if(fxEl.textContent!==txt){fxEl.textContent=txt;fxEl.style.display=txt?'block':'none'}}
let dropN=0;
function mkItem(ki,p,uses,id){const k=KINDS[ki],m=GLB.make(k.m)||(k.proc&&Gear.proc(k.proc));if(!m)return null;fitTo(m,k.m,k.s);m.position.y=m.userData.lift;if(k.tint)m.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.set(k.tint)}});
 const g=new THREE.Group();g.add(m);const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:k.c,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));glow.scale.set(2.2,2.2,1);glow.position.y=k.s*.5;g.add(glow);
 g.position.set(p.x,p.y+.55,p.z);g.userData={k,ki,uses:uses==null?null:uses,base:p.y+.55,ph:p.x*.7+p.z,id:id||('d'+Net.myId+'_'+(++dropN))};worldGroup.add(g);items.push(g);return g}

// ---- suitcases: the ONLY natural source of items. Open one (pick up key) and its contents spill out beside it.
const CASE_KIND={n:'Suitcase',kg:0,s:1,c:0xffd090,use:'case',msg:'Suitcase popped open!'};
// Three rarities. basic (white): 1 common item, 30% chance of a second. rare (orange): 2-3 better items. ancient (dark stone, glowing runes): ONE powerful relic.
// Rarity comes from the case position (hash), so every player sees the same cases; higher up the mountain means better odds. Rare/ancient cases show a light beam.
const RARITY={
 basic:{label:'basic',cols:[0xeeeae0,0xdad6ca],glow:0xffffff,glowA:.28,msg:'Suitcase popped open!',far:150},
 rare:{label:'rare',cols:[0xe2761f],glow:0xff9a3a,glowA:.6,msg:'RARE suitcase! Something good inside\u2026',far:210,beam:5},
 ancient:{label:'ancient',cols:[0x3b342c],glow:0x8ff0ff,glowA:.85,msg:'ANCIENT SUITCASE! A relic stirs\u2026',far:280,beam:12}};
const CASE_LOOT={
 basic:[['Bandages',6],['Piton',5],['Headlamp',3],['Rope Spool',1],['Compass',1],['Chalk bag',4],['Whistle',3],['Flare',3],['Fire starter',3],['Lucky charm',1]],
 rare:[['First Aid Kit',4],['Lantern',3],['Rope Spool',3],['Ice axe',3],['Supply pack',3],['Rescue Claw',3],['Binoculars',2],['Compass',2],['Headlamp',1],['Crampons',3],['Spring boots',3],['Parachute',3],['Dowsing rod',3],['Smelling salts',3],['Fire starter',2],['Lucky charm',2]],
 ancient:[['Cure-All',4],['Feather charm',4],['Rescue Claw',2],['First Aid Kit',2],['Parachute',2],['Spring boots',2]]};
const _caseMats={};
let _cg=null;
function caseParts(){if(_cg)return _cg;const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d);return _cg={base:B(.92,.2,.6),lid:B(.92,.14,.6),band:B(.94,.04,.62),latch:B(.07,.06,.03),cap:B(.09,.09,.09),hA:B(.04,.1,.04),hB:B(.3,.04,.05),strapB:B(.07,.205,.63),strapL:B(.07,.145,.63),plate:B(.17,.11,.025),wheel:new THREE.CylinderGeometry(.055,.055,.05,12).rotateZ(Math.PI/2),foot:B(.14,.08,.14),lining:B(.84,.022,.52),gem:new THREE.OctahedronGeometry(.085),crys:new THREE.OctahedronGeometry(.06).scale(1,2.4,1)}}
function caseMat(c,r=.7,m=0){const k=c+'_'+r+'_'+m;return _caseMats[k]||(_caseMats[k]=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,flatShading:true}))}
function emMat(c,e,ei,r=.5,m=.2){const k='e'+c+'_'+e+'_'+ei;return _caseMats[k]||(_caseMats[k]=new THREE.MeshStandardMaterial({color:c,emissive:e,emissiveIntensity:ei,roughness:r,metalness:m,flatShading:true}))}
function rollRarity(p){const u=hash32(Math.round(p.x*10)+','+Math.round(p.z*10))/4294967296,fr=clamp(p.y/Math.max(40,PEAK),0,1),a=.035+.04*fr,r=.22+.14*fr;return u<a?'ancient':u<a+r?'rare':'basic'}
// ---- case skins: every rarity has its own procedurally painted look (canvas textures, built once and cached) ----
//  basic   = woven canvas suitcase: stitched leather trim, straps and travel stickers (cream / grey variants)
//  rare    = glossy orange hard-shell: ribbing, gold frame, star badge, lock plate, rear wheels
//  ancient = cracked mossy stone: glowing cyan runes (emissive map), stone feet, crystals on the lid
const _skinC={},SKIN_SZ={top:[256,168],front:[256,64],side:[168,64]};
function skinRng(s){let a=s>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function skinTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t}
function skinStar(x,cx,cy,r,r2){x.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r2:r;x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath()}
function skinPaint(x,w,h,rar,col,face,rnd){
 if(rar==='ancient'){
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#52493d');g.addColorStop(1,'#2b261f');x.fillStyle=g;x.fillRect(0,0,w,h);
  for(let i=0;i<w*h/12;i++){const v=28+rnd()*52|0;x.fillStyle=`rgba(${v},${v-4},${v-10},${.12+rnd()*.25})`;x.fillRect(rnd()*w,rnd()*h,1+rnd()*3,1+rnd()*3)}
  x.fillStyle='rgba(78,112,64,.22)';for(let i=0;i<5;i++){x.beginPath();x.arc(rnd()*w,rnd()*h,4+rnd()*h*.18,0,6.3);x.fill()}   // moss
  x.strokeStyle='rgba(0,0,0,.6)';x.lineWidth=1.6;for(let i=0;i<4;i++){x.beginPath();let px=rnd()*w,py=rnd()*h;x.moveTo(px,py);for(let k=0;k<6;k++){px+=(rnd()-.5)*w*.18;py+=(rnd()-.3)*h*.3;x.lineTo(px,py)}x.stroke()}   // cracks
  const b=Math.max(3,h*.05);x.strokeStyle='rgba(255,255,255,.14)';x.lineWidth=b;x.strokeRect(b/2,b/2,w-b,h-b);x.strokeStyle='rgba(0,0,0,.5)';x.lineWidth=2;x.strokeRect(b+1,b+1,w-2*b-2,h-2*b-2);
 }else if(rar==='rare'){
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#f28c2e');g.addColorStop(1,'#b0500e');x.fillStyle=g;x.fillRect(0,0,w,h);
  for(let i=6;i<w;i+=face==='top'?16:14){x.fillStyle='rgba(0,0,0,.2)';x.fillRect(i,0,3,h);x.fillStyle='rgba(255,230,190,.16)';x.fillRect(i+3,0,2,h)}   // hard-shell ribs
  const gl=x.createLinearGradient(0,0,w,h);gl.addColorStop(0,'rgba(255,255,255,0)');gl.addColorStop(.42,'rgba(255,255,255,.3)');gl.addColorStop(.58,'rgba(255,255,255,0)');x.fillStyle=gl;x.fillRect(0,0,w,h);   // gloss
  const b=Math.max(4,h*.05);x.strokeStyle='#ffc23d';x.lineWidth=b;x.strokeRect(b/2,b/2,w-b,h-b);x.strokeStyle='rgba(80,35,0,.55)';x.lineWidth=1.5;x.strokeRect(b+2,b+2,w-2*b-4,h-2*b-4);
  if(face==='top'){x.fillStyle='#ffc23d';x.beginPath();x.arc(w/2,h/2,h*.21,0,6.3);x.fill();x.fillStyle='#7a3b00';skinStar(x,w/2,h/2+1,h*.16,h*.07);x.fill()}
 }else{
  x.fillStyle='#'+col.toString(16).padStart(6,'0');x.fillRect(0,0,w,h);
  x.globalAlpha=.08;x.fillStyle='#000';for(let i=0;i<w;i+=3)x.fillRect(i,0,1,h);for(let j=0;j<h;j+=3)x.fillRect(0,j,w,1);x.globalAlpha=1;   // canvas weave
  for(let i=0;i<w*h/80;i++){x.fillStyle=rnd()<.5?'rgba(0,0,0,.05)':'rgba(255,255,255,.09)';x.fillRect(rnd()*w,rnd()*h,2,2)}
  const lw=Math.max(5,h*.07);x.strokeStyle='#6b4a2b';x.lineWidth=lw;x.strokeRect(lw/2,lw/2,w-lw,h-lw);x.setLineDash([6,5]);x.strokeStyle='#ead9aa';x.lineWidth=1.5;x.strokeRect(lw+3,lw+3,w-2*lw-6,h-2*lw-6);x.setLineDash([]);   // stitched leather edge
  if(face==='top'){const C=['#d9433b','#3b7dd9','#3fae5a','#e8b82e'];for(let i=0;i<4;i++){const r=h*(.08+rnd()*.05);x.save();x.translate(w*(.18+rnd()*.64),h*(.24+rnd()*.52));x.rotate(rnd()*1.2-.6);x.fillStyle=C[i];if(i%2)x.fillRect(-r*1.5,-r,r*3,r*2);else{x.beginPath();x.arc(0,0,r*1.2,0,6.3);x.fill()}x.fillStyle='rgba(255,255,255,.88)';skinStar(x,0,0,r*.75,r*.32);x.fill();x.restore()}}   // travel stickers
 }}
function skinGlyphs(x,w,h,face,rnd){x.fillStyle='#000';x.fillRect(0,0,w,h);x.strokeStyle='#8ff5e8';x.shadowColor='#30d8c8';x.shadowBlur=9;x.lineCap='round';x.lineWidth=Math.max(2,h*.024);
 const rune=(cx,cy,s)=>{const gx=s*.3,gy=s*.34;x.beginPath();x.moveTo(cx,cy-gy*1.5);x.lineTo(cx,cy+gy*1.5);for(let i=0;i<3;i++){const y=cy+(rnd()*3-1.5)*gy,dx=(rnd()<.5?-1:1)*gx*(.6+rnd());x.moveTo(cx,y);x.lineTo(cx+dx,y+(rnd()-.5)*gy*1.4)}x.stroke()};
 x.globalAlpha=.55;x.strokeRect(7,7,w-14,h-14);x.globalAlpha=1;
 if(face==='top'){const cx=w/2,cy=h/2,R=h*.34;x.beginPath();x.arc(cx,cy,R,0,6.3);x.stroke();x.beginPath();x.moveTo(cx,cy-R*.45);x.lineTo(cx+R*.45,cy);x.lineTo(cx,cy+R*.45);x.lineTo(cx-R*.45,cy);x.closePath();x.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;rune(cx+Math.cos(a)*R*1.45,cy+Math.sin(a)*R*1.45,h*.17)}}
 else{const n=face==='front'?5:3;for(let i=0;i<n;i++)rune(w*(i+.5)/n,h/2,h*.5)}}
function caseSkin(rar,col){const k=rar+col;if(_skinC[k])return _skinC[k];
 const F={},E={};for(const f of ['top','front','side']){const[w,h]=SKIN_SZ[f],seed=(col*31+f.length*977+rar.length*13)>>>0;
  F[f]=skinTex(w,h,x=>skinPaint(x,w,h,rar,col,f,skinRng(seed)));if(rar==='ancient')E[f]=skinTex(w,h,x=>skinGlyphs(x,w,h,f,skinRng(seed+7)))}
 const mat=f=>new THREE.MeshStandardMaterial(Object.assign({map:F[f],flatShading:true,roughness:rar==='rare'?.3:rar==='ancient'?.95:.9,metalness:rar==='rare'?.35:0},rar==='ancient'?{emissive:0xffffff,emissiveMap:E[f],emissiveIntensity:1.6}:{})),
  M={top:mat('top'),front:mat('front'),side:mat('side')};
 return _skinC[k]={body:[M.side,M.side,M.top,M.front,M.front,M.front]}}   // BoxGeometry face order: +x -x +y -y +z -z
function mkCaseMesh(col,rar='basic'){const G=caseParts(),A=rar==='ancient',R=rar==='rare',body=caseSkin(rar,col).body,
 leather=caseMat(0x6b4a2b,.9),trim=A?caseMat(0x1d1a16,.9):R?caseMat(0x3a2410,.7):leather,
 gold=A?emMat(0x40e0d0,0x30d8c8,1.6,.3,.4):R?caseMat(0xffc040,.35,.7):caseMat(0xd9b24a,.4,.6),
 band=A?emMat(0x7ff0e0,0x30d8c8,.9,.4,.2):R?caseMat(0xffc040,.4,.6):leather,g=new THREE.Group();
 const put=(geo,m,x,y,z,par=g)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);par.add(o);return o};
 put(G.base,body,0,.1,0);put(G.band,band,0,.2,0);put(G.lining,A?emMat(0x0c1110,0x30d8c8,.16,.95,0):R?caseMat(0x4a0d12,.95):caseMat(0x6e5538,.95),0,.224,0);   // interior lining, seen when the case is open
 const lid=new THREE.Group();lid.position.set(0,.2,-.3);g.add(lid);put(G.lid,body,0,.07,.3,lid);
 put(G.latch,gold,-.22,.2,.31);put(G.latch,gold,.22,.2,.31);
 for(const sx of [-1,1])for(const sz of [-1,1])put(G.cap,A||R?gold:trim,sx*.45,.1,sz*.29);
 put(G.hA,trim,-.13,.3,.3,lid);put(G.hA,trim,.13,.3,.3,lid);put(G.hB,trim,0,.36,.3,lid);
 if(!A&&!R)for(const sx of [-.28,.28]){put(G.strapB,leather,sx,.1,0);put(G.strapL,leather,sx,.07,.3,lid)}   // basic: leather straps
 if(R){put(G.plate,gold,0,.2,.315);for(const sx of [-.36,.36])put(G.wheel,caseMat(0x222222,.6),sx,.05,-.3)}   // rare: lock plate + rear wheels
 if(A){const gm=emMat(0x7ff0e0,0x30d8c8,2,.2,.2);for(const sx of [-1,1])for(const sz of [-1,1])put(G.foot,trim,sx*.43,.04,sz*.26);   // ancient: stone feet, lid gem + crystals
  put(G.gem,gm,0,.2,.3,lid);for(const sx of [-.36,.36])put(G.crys,gm,sx,.2,.1,lid)}
 if(A||R)g.scale.setScalar(A?1.15:1.05);
 g.userData.lid=lid;return g}
// contents: optional list of item NAMES (forces a basic look unless rar is given); otherwise rolled from the rarity's loot table when opened
function mkCase(p,contents,rar){rar=rar||(contents?'basic':rollRarity(p));const R=RARITY[rar]||RARITY.basic,col=R.cols[(Math.random()*R.cols.length)|0],m=mkCaseMesh(col,rar),g=new THREE.Group();g.add(m);
 const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:R.glow,transparent:true,opacity:R.glowA,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));const gs=rar==='ancient'?3.6:rar==='rare'?2.8:2.2;glow.scale.set(gs,gs,1);glow.position.y=.3;g.add(glow);
 let beam=null;if(R.beam){const w=rar==='ancient'?.45:.3;beam=new THREE.Mesh(new THREE.CylinderGeometry(w*.6,w,R.beam,10,1,true),new THREE.MeshBasicMaterial({color:R.glow,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));beam.position.y=R.beam/2;g.add(beam)}
 g.position.set(p.x,p.y+.01,p.z);g.rotation.y=Math.random()*6.28;
 g.userData={k:Object.assign({},CASE_KIND,{msg:R.msg}),ki:-1,uses:null,base:p.y+.01,ph:p.x*.3+p.z,contents:contents||null,mesh:m,glow,glowS:gs,beam,rar,rarLabel:R.label,far:R.far};{const b0='c'+Math.round(p.x*2)+','+Math.round(p.z*2);let id=b0,n=0;while(items.some(o=>o.userData.id===id))id=b0+'_'+(++n);g.userData.id=id}worldGroup.add(g);items.push(g);return g}
function placeCase(x,z,yRef,contents,rar){const f=floorAt(x,z,yRef+3,yRef-4);if(f===null)return null;return mkCase(V(x,f,z),contents,rar)}
// where item i of an opened case lands: derived from the case id, so every player sees it in the same place
function caseSpot(it,d,i){const a=hash32(String(d.id)+':'+i)/4294967296*6.283+i*2.1,x=it.position.x+Math.cos(a)*1.15,z=it.position.z+Math.sin(a)*1.15,fy=floorAt(x,z,d.base+1.6,d.base-2.5);return V(x,fy===null?d.base:fy,z)}
function lootPick(pool,n){const bag=pool.map(([nm,w])=>[KINDS.findIndex(q=>q.n===nm),w]).filter(a=>a[0]>=0),out=[];
 for(let i=0;i<n&&bag.length;i++){const tot=bag.reduce((t,a)=>t+a[1],0);let x=Math.random()*tot,j=0;for(;j<bag.length-1;j++){x-=bag[j][1];if(x<=0)break}out.push(bag[j][0]);bag.splice(j,1)}return out}
function rollList(it,lk){const d=it.userData,rar=d.rar||'basic',names=d.contents;let list=[];
 if(names){for(const n of names){const i=KINDS.findIndex(q=>q.n===n);if(i>=0)list.push(i)}}
 else if(typeof Peak!=='undefined'){list=Peak.roll(it.position.y,rar,!!Net.open);if(lk)list.push(...Peak.roll(it.position.y,rar,!!Net.open,1))}   // v2.12: PEAK luggage tables
 else{list=lootPick(CASE_LOOT[rar]||CASE_LOOT.basic,rar==='ancient'?1:rar==='rare'?2+(Math.random()<.5?1:0):1+(Math.random()<.3?1:0));
  if(lk)list.push(...lootPick(CASE_LOOT[rar]||CASE_LOOT.basic,1))}
 return list}
function openCase(it,fixed){const d=it.userData;let list;
 if(fixed)list=fixed;else{const lk=P.luck>0&&!d.contents;list=rollList(it,lk);if(lk){P.luck=0;msg('Lucky charm: an extra item!',2.2)}}
 CaseFx.start(it,list,d.rar||'basic')}
// ---- opening animations: basic = quick pop; rare = shake, glow swell, burst of orange light; ancient = long rumble, runes flare, slow lid, shockwave and the relic floats out
const CaseFx=(()=>{const F={list:[],pops:[]};
 const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
 F.start=(it,list,rar)=>{const d=it.userData,A=rar==='ancient',R=rar==='rare';
  const S={it,d,rar,list,t:0,lid:d.mesh&&d.mesh.userData.lid,spawned:0,burst:false,sp:null,ring:null,
   openT:A?2.0:R?.8:.2,openD:A?1.1:R?.2:.25,spawnT:A?2.5:R?.8:.35,dur:A?3.4:R?1.6:.75};
  if(!d.beam&&(A||R)){}                                                     // (opened by another route: nothing to do)
  if(A||R){S.sp=Props.sparks(A?40:24,RARITY[rar].glow);S.sp.material.size=A?.38:.3;it.add(S.sp)}
  d.glow.visible=true;F.list.push(S);
  if(typeof thump==='function')thump(A?55:R?110:160,A?.5:.12,A?.45:.25)};
 function burst(S){S.burst=true;const it=S.it,d=S.d,A=S.rar==='ancient',R=S.rar==='rare';
  if(A||R){const ring=new THREE.Mesh(new THREE.RingGeometry(.8,1,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:RARITY[S.rar].glow,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));ring.position.y=.25;it.add(ring);S.ring=ring}
  S.flash=1;if(typeof thump==='function')thump(A?90:R?140:200,A?.3:.15,A?.5:.3);
  if(typeof Life!=='undefined'&&Life.puff)try{Life.puff(it.position.clone().setY(it.position.y+.4),'snow',A?22:R?16:8,A?3:2.2,.3)}catch(e){}}
 function spawnOne(S,ki,i){const it=S.it,d=S.d,o=mkItem(ki,caseSpot(it,d,i),null,d.id+':'+i);if(!o)return;
  const from=V(it.position.x,d.base+.55,it.position.z),to=o.position.clone(),A=S.rar==='ancient';
  o.userData.pop={t:0,dur:A?1.25:.55,from,to,h:A?2.5:S.rar==='rare'?1.8:1.1};o.position.copy(from);o.userData.base=from.y;F.pops.push(o)}
 F.update=dt=>{const T=performance.now()/1000;
  // idle shimmer on rare / ancient cases that are still closed
  for(const it of items){const d=it.userData;if(!d.beam||d.opening)continue;if(it.position.distanceToSquared(P.p)>d.far*d.far)continue;
   d.beam.material.opacity=.18+.09*Math.sin(T*2+d.ph);d.glow.material.opacity=RARITY[d.rar].glowA*(.8+.2*Math.sin(T*3+d.ph));const g=d.glowS*(1+.06*Math.sin(T*3+d.ph));d.glow.scale.set(g,g,1)}
  for(let i=F.list.length-1;i>=0;i--){const S=F.list[i],it=S.it,d=S.d,A=S.rar==='ancient',R=S.rar==='rare';S.t+=dt;
   const pre=Math.min(1,S.t/S.openT),amp=S.t<S.openT?pre*(A?.05:R?.035:.012):0;
   it.rotation.x=(Math.random()-.5)*amp*2;it.rotation.z=(Math.random()-.5)*amp*2;
   if(S.lid)S.lid.rotation.x=-1.9*ease((S.t-S.openT)/S.openD);
   // glow swells while charging, flashes on the burst, then fades
   const gs=d.glowS*(1+(S.t<S.openT?pre*.9:0)+(S.flash||0)*1.6);d.glow.scale.set(gs,gs,1);d.glow.material.opacity=Math.min(1,RARITY[S.rar].glowA*(.7+pre*.6)+(S.flash||0)*.5)*(S.t>S.dur?Math.max(0,1-(S.t-S.dur)*2):1);
   if(d.beam){d.beam.visible=true;const k=S.t<S.openT?.25+pre*.55:S.burst?Math.max(.1,1-(S.t-S.openT)*.5):0;d.beam.material.opacity=k;d.beam.scale.set(1+(S.flash||0)*1.5,S.burst?1+(S.flash||0)*.6:1,1+(S.flash||0)*1.5)}
   if(S.t>=S.openT&&!S.burst)burst(S);
   if(S.flash)S.flash=Math.max(0,S.flash-dt*1.8);
   if(S.ring){const k=Math.min(1,(S.t-S.openT)/(A?1.4:.8));S.ring.scale.setScalar(.5+k*(A?9:5));S.ring.material.opacity=.9*(1-k);if(k>=1){it.remove(S.ring);S.ring=null}}
   if(S.sp)S.sp.userData.update(dt);
   while(S.spawned<S.list.length&&S.t>=S.spawnT+S.spawned*.14){spawnOne(S,S.list[S.spawned],S.spawned);S.spawned++}
   if(S.t>S.dur+.6&&S.spawned>=S.list.length){if(S.sp)it.remove(S.sp);if(S.ring)it.remove(S.ring);if(d.beam)d.beam.visible=false;d.glow.visible=false;it.rotation.x=it.rotation.z=0;F.list.splice(i,1)}}
  for(let i=F.pops.length-1;i>=0;i--){const o=F.pops[i],pp=o.userData.pop;if(!pp||!o.parent){F.pops.splice(i,1);continue}
   pp.t+=dt;const u=Math.min(1,pp.t/pp.dur),y=pp.from.y+(pp.to.y-pp.from.y)*u+Math.sin(u*Math.PI)*pp.h;
   o.position.set(pp.from.x+(pp.to.x-pp.from.x)*u,y,pp.from.z+(pp.to.z-pp.from.z)*u);o.userData.base=y;
   if(u>=1){o.userData.base=pp.to.y;delete o.userData.pop;F.pops.splice(i,1)}}};
 F.safe=dt=>{try{F.update(dt)}catch(e){console.warn('[casefx]',e);F.list.length=0;F.pops.length=0}};
 return F})();

// ---- everything that needs the GLB models (async: textures decode first), per level
let glbReady=false,glbJob=null;   // glbJob: model unpacking started early (see setLevel) so texture decoding overlaps the terrain build
function makeCamp(p,lit){const yaw=rnd()*6.28,grp=new THREE.Group();worldGroup.add(grp);grp.userData.c=p.clone();CAMPS.push(grp);
 const at=(name,size,ang,dist,rot)=>{for(let k=0;k<12;k++){const a=ang+Math.ceil(k/2)*.55*(k%2?-1:1),d=dist+(k>>2)*.7,o=prop(name,size,p.x+Math.cos(a)*d,p.z+Math.sin(a)*d,p.y,rot,1.3);if(o){worldGroup.remove(o);grp.add(o);return o}}return null};
 at('tent',4.4,yaw,0,yaw+1.57);
 const fa=yaw+2.2,fo=at('campfire',2.1,fa,4.6,rnd()*6.28),fx=fo?fo.position.x:p.x,fz=fo?fo.position.z:p.z;
 if(fo){const fl=[];fo.traverse(o=>{if(o.isMesh&&/flame/.test(o.name))fl.push(o)});
  if(lit){const sp=Props.sparks(26,0xffa050);sp.position.set(fx,fo.position.y,fz);grp.add(sp);FIRES.push({pos:new THREE.Vector3(fx,fo.position.y+.2,fz),flames:fl,sparks:sp,ph:rnd()*6})}
  else fl.forEach(m=>m.visible=false)}                      // abandoned camp: a cold fire ring
 at('lantern',.9,yaw+.6,3.1,0);at('backpack',.95,yaw-.9,3.0,rnd()*6);{const ca=yaw+3.1;placeCase(p.x+Math.cos(ca)*3.6,p.z+Math.sin(ca)*3.6,p.y)}at('rope',.9,yaw-1.8,3.4,rnd()*6);return grp}
function mkBadge(f){const m=new THREE.Mesh(new THREE.OctahedronGeometry(.42,0),new THREE.MeshStandardMaterial({color:0xffd24a,emissive:0xffa820,emissiveIntensity:1.3,metalness:.6,roughness:.25,flatShading:true}));m.scale.y=1.4;
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:0xffc040,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));sp.scale.set(3.2,3.2,1);
 const g=new THREE.Group();g.add(m);g.add(sp);g.position.set(f.x,f.y+.2,f.z);worldGroup.add(g);BADGES.push({g,m,got:false,ph:f.x*.3+f.z})}
async function buildProps(){
 if(!glbReady){loadPg(.66,'Unpacking 3D models…');await nextFrame();await(glbJob||(glbJob=GLB.loadAll()));glbReady=true}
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
 // v2.0: no camps along the climb. Only the start camp (above) and the summit fire exist; the flat shelves stay as plain ledges.

 // abandoned camps: cold fire rings on flat ground at mid altitudes (lootable)
 {const lo=SPAWNP.y;for(const f of [.2,.42,.64]){const a=lo+(PEAK-lo)*(f-.06),b=lo+(PEAK-lo)*(f+.06),p=flat(a,b,30000,true);if(p&&!CAMPS.some(c=>c.userData.c.distanceToSquared(p)<30*30)){const q=flat(a,b);if(q)mkCase(q)}}}   // (the abandoned camps are gone; the supply case stays)
 // items on the flat shelves of every tier + in the caves
 TIERS.forEach(([a,b])=>{for(let i=0;i<5;i++){const p=flat(a,b);if(!p)continue;mkCase(p)}});
 for(const f of FEAT)if(f.k==='cave'){const y=floorAt(f.ex+1.5,f.ez+1.5,f.ey+2,f.ey-4);if(y!==null)mkCase(V(f.ex+1.5,y,f.ez+1.5),null,hash32('cave'+Math.round(f.ex)+','+Math.round(f.ez))%100<40?'ancient':'rare')}
 // luggage scattered around the landing zone: the first supplies (incl. healing) for a rough arrival
 {const ct=[['Bandages','Bandages','Mushroom'],['First Aid Kit','Mushroom'],null];ct.forEach((c,k)=>{const a=k*2.1+.6,d=7+k*2.6;placeCase(SPAWN.x+Math.cos(a)*d,SPAWN.z+Math.sin(a)*d,SPAWN.y-1.8,c)})}
 for(const f of FEAT)if(f.k==='badge')mkBadge(f);
 // the campfire at the very top
 {const sf=FEAT.find(f=>f.k==='summitfire');SUMFIRE=null;if(sf){const y=floorAt(sf.x,sf.z,sf.y+3,sf.y-4);if(y!==null){const o=prop('campfire',2.1,sf.x,sf.z,y,rnd()*6.28,1.5),fl=[];if(o)o.traverse(c=>{if(c.isMesh&&/flame/.test(c.name))fl.push(c)});const py=o?o.position.y:y,sp=Props.sparks(26,0xffa050);sp.position.set(sf.x,py,sf.z);worldGroup.add(sp);
   const fr={pos:new THREE.Vector3(sf.x,py+.2,sf.z),flames:fl,sparks:sp,ph:rnd()*6};
   if(LEVEL.id<LEVELS.length){fr.cold=true;fl.forEach(m=>{m.visible=false});sp.visible=false}   // the summit beacon is UNLIT: the whole team has to be up here, then someone lights it to move on (last level: no next map, it stays lit)
   FIRES.push(fr);SUMFIRE=fr}}}
}
function clearWorld(){P.down=null;if(typeof Death!=='undefined')Death.abort();endRag&&P&&endRag(true);for(const o of [...worldGroup.children]){worldGroup.remove(o);o.traverse(c=>{if(c.geometry)c.geometry.dispose()})}
 Props.chunks.length=0;items.length=0;Loot.reset();FIRES.length=0;TEMPFX.length=0;CAMPS.length=0;BADGES.length=0;LAVA=[];terrainMesh=null;Scenery.upd=null;SUMFIRE=null;it_near=null;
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
  if(!glbReady&&!glbJob)glbJob=GLB.loadAll();   // starts model parsing + async texture decoding now: the images decode on other threads while buildWorld() hogs this one
  buildWorld(L,variant);
  say2('Lighting the rock…',.4);await nextFrame();bakeShade();loadPg(.55,'Building the terrain mesh…');
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(MESH.pos,3));geo.setAttribute('aCol',new THREE.BufferAttribute(MESH.col,3));geo.setAttribute('aShade',new THREE.BufferAttribute(MESH.shade,2));geo.setAttribute('aGlow',new THREE.BufferAttribute(MESH.glow,1));geo.setIndex(new THREE.BufferAttribute(MESH.idx,1));geo.computeBoundingSphere();
  terrainMesh=new THREE.Mesh(geo,terrainMat);terrainMesh.receiveShadow=true;worldGroup.add(terrainMesh);
  Gfx.applyAtmo(Scenery.ATMOS[id]);if(post)post.setBloom(Gfx.bloom);renderer.toneMappingExposure=Gfx.exposure;
  FLATS=SURF.filter(s=>s.ny>.92);const lo=SPAWNP.y-2;TIERS=[[lo,.1],[.1,.25],[.25,.42],[.42,.6],[.6,.8],[.8,1.01]].map(([a,b],i)=>[i?lo+(PEAK-lo)*a:lo,lo+(PEAK-lo)*b]);
  SPAWN.set(SPAWNP.x,SPAWNP.y+1.8,SPAWNP.z);SPAWN_R=SPAWNP.z;
  {const fy=floorAt(SPAWN.x,SPAWN.z,SPAWN.y+30,SPAWN.y-30);if(fy!==null)SPAWN.y=fy+1.8}   // always spawn on the actual ground, never in the air
  // The old summit is hundreds of metres up. Move the player to the new spawn NOW (not after the build): during the build the old position is empty air in the new world, which is how people fell to their death on arrival.
  P.p.copy(SPAWN);P.v.set(0,0,0);P.noFall=performance.now()+10000;
  seed=1234+id*977+variant*31;say2('Planting the world…',.62);await nextFrame();
  await buildProps();
  FX.t=0;FX.v=0;LV.id=id;LV.variant=variant;LV.hash=WORLD_HASH;Game.level=id;Game.variant=variant;Game.hash=WORLD_HASH;
  Evt.emit('levelReady',{id,variant});
  if(keep)Object.assign(P,{hp:Math.max(P.hp,75),st:100,te:100,tumble:0,mantle:null,summit:false,time:0,badges:0,cp:null,compass:0,rope:0});   // one continuous run: you keep your pack, hunger and most of your health
  else Object.assign(P,{inv:[],hp:100,st:100,hu:100,te:100,tumble:0,hand:[null,null],mantle:null,summit:false,time:0,badges:0,cp:null,compass:0,rope:0,bag:new Array(7).fill(null),uses:new Array(7).fill(null),cd:{}});P.dig=null;P.p.copy(SPAWN);P.v.set(0,0,0);invDirty=true;if(typeof ScoutShield!=='undefined')ScoutShield.reset();
  if(keep){P.yaw=Math.atan2(-(PX-SPAWN.x),-(PZ-SPAWN.z));P.pitch=0}   // continuing the run: you arrive facing the next mountain, as if it rose out of the mist in front of you
  if(typeof Summit!=='undefined')Summit.reset();
  menuCam();
 }catch(e){console.error(e);Game.error=String(e&&e.message||e);banner('Level failed to build: '+Game.error);LV.busy=false;ld.classList.add('hide');return false}
 loadPg(.98,'Ready');LV.busy=false;ld.classList.add('hide');return true}
// ================= AUDIO: see audio.js (Sfx). main.js only emits game events (Evt) and keeps these two names for old call sites =================
function audio(){if(typeof Sfx!=='undefined'&&Sfx.init)Sfx.init()}

function thump(f=90,t=.12,v=.3){if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(f,t,v)}
// ================= PLAYER & CLIMBING =================
const EYE=1.55,ARM=1.75,REACH=2.05,BODY=[[-1.55,.18],[-.85,.42],[-.15,.36]];
const P={
p:SPAWN.clone(),v:V(),yaw:0,pitch:0,hp:100,st:100,hu:100,te:100,on:false,paused:false,inv:[],hand:[null,null],handLost:[0,0],bag:new Array(7).fill(null),uses:new Array(7).fill(null),cd:{},W:0,dig:null,rag:null,binos:false,stMax:100,grip:false,regrab:0,hangT:0,wn:V(0,0,1),tumble:0,groundT:0,mantle:null,summit:false,slipT:0,time:0,badges:0,cp:null,compass:0,rope:0};
const ScoutShield=(()=>{
 const coreFns={update,tick,pickup,useSlot,respawn,onInput};
 const state={last:null,flags:0,hard:[],invalid:false,allow:{hp:false,st:false,hu:false,te:false,rope:false,compass:false},inventoryEvent:false,lastApiCheck:0,seenScripts:new WeakSet()};
 const pack=()=>({
  p:[P.p.x,P.p.y,P.p.z],v:[P.v.x,P.v.y,P.v.z],
  hp:P.hp,st:P.st,hu:P.hu,te:P.te,time:P.time,rope:P.rope,compass:P.compass,
  bag:Array.isArray(P.bag)?P.bag.slice():[],uses:Array.isArray(P.uses)?P.uses.slice():[]
 });
 const invKey=(s)=>s.bag.map((id,i)=>id==null?null:String(id)+':'+String(s.uses[i]==null?'':s.uses[i])).filter(Boolean).sort().join('|');
 const notify=()=>{if(state.invalid)return;state.invalid=true;Game.antiCheatInvalid=true;try{msg('Integrity warning: this expedition will not count. Restore the original game files and reload.',5)}catch(e){} };
 // flag(why, weight, banWeight): weight voids the run (3 = voided). banWeight (optional) only counts for TAMPER signals that real play can't cause;
 // banWeight goes into the shared suspicion score in ban.js (automation flags and replaced browser functions count too); 8 within the window = ban, so one odd glitch never bans anyone. Physics/lag checks never ban.
 const flag=(why,weight=1,ban=0)=>{state.flags+=weight;try{console.warn('[Summit Scouts integrity]',why)}catch(e){}if(state.flags>=3)notify();
  if(ban){try{window.__Ban&&window.__Ban.signal(why,ban,true)}catch(e){}}};   // ban.js adds it to the shared score (60 s window, BAN_AT = 8)
 const reset=()=>{state.last=pack();state.allow={hp:false,st:false,hu:false,te:false,rope:false,compass:false};state.inventoryEvent=false};
 Evt.on('item',e=>{if(e&&['pickup','drop','use','cook'].includes(e.act)){state.inventoryEvent=true;if(e.act==='use'){const n=e.name||'';if(n==='Bandages'||n==='First Aid Kit')state.allow.hp=true;if(n==='Cure-All'){state.allow.hp=state.allow.hu=state.allow.st=state.allow.te=true}if(n==='Mushroom'||n==='Roasted mushroom'||n==='Supply pack'){state.allow.hu=true;state.allow.st=true;state.allow.te=true}if(n==='Lantern'){state.allow.hu=true;state.allow.te=true}if(n==='Rope Spool')state.allow.rope=true;if(n==='Compass')state.allow.compass=true;{const kk=KINDS.find(q=>q.n===n);if(kk&&kk.al)for(const a of kk.al)state.allow[a]=true}}}});
 const apiCheck=()=>{
  try{if(typeof window.__ssNativeCheck==='function'&&!window.__ssNativeCheck())flag('a native browser API was replaced',1)}catch(e){flag('browser API integrity check failed',1)}
 };
 const verify=()=>{
  if(Net.open)return;
  if(update!==coreFns.update||tick!==coreFns.tick||pickup!==coreFns.pickup||useSlot!==coreFns.useSlot||respawn!==coreFns.respawn||onInput!==coreFns.onInput)flag('a core game function was replaced',2,8);
  if((++state.lastApiCheck%90)===0)apiCheck();
 };
 // Detect injected script elements. CSP blocks inline scripts and unapproved script origins as a second layer.
 try{
  const allowed=new Set([location.origin,'https://cdn.jsdelivr.net']);
  const mo=new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes){
   if(!n||n.nodeType!==1)continue;
   const scripts=[];if(n.tagName==='SCRIPT')scripts.push(n);if(n.querySelectorAll)scripts.push(...n.querySelectorAll('script'));
   for(const el of scripts){if(state.seenScripts.has(el))continue;state.seenScripts.add(el);const src=el.getAttribute('src');
    if(!src){flag('an inline script was injected after boot',3,4);continue}
    try{const u=new URL(src,location.href);if(!allowed.has(u.origin))flag('an unapproved script origin was injected',1)}catch(e){flag('a malformed script was injected',2)}
   }
  }});
  mo.observe(document.documentElement,{childList:true,subtree:true});
  document.querySelectorAll('script').forEach(el=>state.seenScripts.add(el));
 }catch(e){}
 function audit(dt){
  if(Net.open){reset();return} // This build's protections are intentionally for offline/single-player runs.
  if(!state.last)reset();
  const last=state.last,now=pack();
  if(!P.p||!P.v||!now.p.every(Number.isFinite)||!now.v.every(Number.isFinite)){
   flag('non-finite player physics state',3);P.p.set(...last.p);P.v.set(0,0,0);reset();return;
  }
  if(Math.abs(P.p.x-PX)>Math.max(600,PEAK*5)||Math.abs(P.p.z-PZ)>Math.max(600,PEAK*5)||P.p.y<-60||P.p.y>PEAK+110){
   flag('player moved outside the expedition bounds',3);P.p.set(...last.p);P.v.set(0,0,0);reset();return;
  }
  {
   const dx=P.p.x-last.p[0],dy=P.p.y-last.p[1],dz=P.p.z-last.p[2];
   const horizontal=Math.hypot(dx,dz);
   const hLimit=P.rag?Math.max(3.6,24*dt+2.4):Math.max(1.2,14*dt+.55);
   const vLimit=P.rag?Math.max(4.5,Math.abs(last.v[1])*dt+2.5+40*dt):Math.abs(last.v[1])*dt+1.25;
   if(horizontal>hLimit||Math.abs(dy)>vLimit){
    flag('impossible player displacement',3);P.p.set(...last.p);P.v.set(0,0,0);P.hand=[null,null];P.handLost=[0,0];P.grip=false;P.mantle=null;reset();return;
   }
   if(P.rag&&typeof rp!=='undefined'&&rp[0]&&P.p.distanceTo(rp[0])>.12){flag('player position did not match ragdoll physics',2);P.p.copy(rp[0])}
  }
  if(!P.rag){const hs=Math.hypot(P.v.x,P.v.z);if(hs>18){flag('impossible horizontal velocity',2);P.v.x*=12/hs;P.v.z*=12/hs}}
  // Clamp corrupted values immediately; large unearned refills also invalidate the run.
  for(const [key,max] of [['hp',100],['st',100],['hu',100],['te',100]]){
   const value=P[key];if(!Number.isFinite(value)){flag('invalid '+key+' value',3);P[key]=last[key];continue}
   if(value<0||value>max){flag('out-of-range '+key+' value',2);P[key]=clamp(value,0,max)}
  }
  if(P.hp-last.hp>.15&&!state.allow.hp){flag('health increased without a used healing item',2,2);P.hp=last.hp}
  if(P.hu-last.hu>.15&&!state.allow.hu){flag('hunger increased without a used food item',2,2);P.hu=last.hu}
  const stGainLimit=dt*28+.65;if(P.st-last.st>stGainLimit&&!state.allow.st){flag('stamina refill exceeded normal recovery',2,2);P.st=last.st+stGainLimit}
  if(P.te-last.te>3.6&&!state.allow.te){flag('warmth increased faster than normal recovery',2,2);P.te=last.te+3.6}
  if(!Number.isFinite(P.rope)||P.rope<-.08||P.rope>90.2){flag('invalid rope boost timer',2);P.rope=clamp(Number.isFinite(P.rope)?P.rope:0,0,90)}else if(P.rope<0)P.rope=0
  else if(P.rope-last.rope>dt+.2&&!state.allow.rope){flag('rope boost timer was extended without using a rope',2);P.rope=last.rope-dt}
  else if(last.rope>dt+.2&&P.rope>last.rope-.001){flag('rope boost timer was frozen',2);P.rope=Math.max(0,last.rope-dt)}
  if(!Number.isFinite(P.compass)||P.compass<-.08||P.compass>180.2){flag('invalid compass timer',2);P.compass=clamp(Number.isFinite(P.compass)?P.compass:0,0,180)}else if(P.compass<0)P.compass=0
  else if(P.compass-last.compass>dt+.2&&!state.allow.compass){flag('compass timer was extended without using a compass',2);P.compass=last.compass-dt}
  else if(last.compass>dt+.2&&P.compass>last.compass-.001){flag('compass timer was frozen',2);P.compass=Math.max(0,last.compass-dt)}
  if(dt>.001&&last.hu>.05&&P.hu>.01&&!state.allow.hu){const expected=dt*.13*Mod.d.hunger;if(last.hu-P.hu<expected*.45){flag('hunger drain was bypassed',2);P.hu=Math.max(0,last.hu-expected)}}
  if(dt>.001&&(P.hand[0]||P.hand[1])&&!Gear.rest&&last.st>1&&P.st>0&&!state.allow.st){const movingHang=!!(keys[K.fwd]||keys[K.back]||keys[K.left]||keys[K.right]),held=sdf(P.p.x,P.p.y-EYE-.2,P.p.z)<.3&&!movingHang;if(!held){const minDrain=dt*.12;if(last.st-P.st<minDrain){flag('stamina drain was bypassed while climbing',2);P.st=Math.max(0,last.st-minDrain)}}}
  if(!Number.isFinite(P.time)||P.time<last.time-.01||P.time-last.time>dt+.12||P.time-last.time<dt*.5){flag('expedition timer was modified or paused',2);P.time=last.time+dt}
  const badUses=Array.isArray(P.bag)&&Array.isArray(P.uses)&&P.bag.length===7&&P.uses.length===7&&P.uses.some((u,i)=>{if(P.bag[i]==null)return u!=null;if(u==null)return false;const max=KINDS[P.bag[i]]&&KINDS[P.bag[i]].uses;return !Number.isInteger(u)||!max||u<1||u>max});
  if(!Array.isArray(P.bag)||P.bag.length!==7||!Array.isArray(P.uses)||P.uses.length!==7||P.bag.some(k=>k!=null&&(!Number.isInteger(k)||k<0||k>=KINDS.length))||badUses){
   flag('invalid inventory structure',3,4);P.bag=last.bag.slice(0,7);while(P.bag.length<7)P.bag.push(null);P.uses=last.uses.slice(0,7);while(P.uses.length<7)P.uses.push(null);
  }else if(invKey(now)!==invKey(last)&&!state.inventoryEvent){
   flag('inventory changed without a real pickup, drop or use',3,4);P.bag=last.bag.slice();P.uses=last.uses.slice();invDirty=true;
  }
  state.last=pack();state.allow={hp:false,st:false,hu:false,te:false,rope:false,compass:false};state.inventoryEvent=false;
 }
 reset();return Object.freeze({audit,reset,verify,get invalid(){return state.invalid}});
})();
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
 if(typeof Gear!=='undefined'&&Gear.aimPiton){const pg=Gear.aimPiton(o,look(P.yaw,P.pitch),REACH+.55);if(pg)return pg}   // looking at a piton: grab IT (hang on it to recover stamina)
 for(const [dy,dp] of CONE){const d=look(P.yaw+dy+(i?-.05:.05),Math.max(-1.5,Math.min(1.5,P.pitch+dp))),h=march(o,d,REACH);
  if(h){const s=h.d+Math.hypot(dy,dp)*1.2;if(s<bs){bs=s;best=h}}}
 return best}
const okHold=h=>h.piton||(h.n.y<.7||h.pt.y>P.p.y-.5)&&!(typeof Gear!=='undefined'&&Gear.isBroken(h.pt)); // no clinging to the floor under your feet
function tryGrip(){const a=findGrab(0),b=findGrab(1),h0=a||b,h1=b||a;if(!h0||!(okHold(h0)||okHold(h1)))return false;
 P.hand[0]={pt:h0.pt.clone(),n:h0.n.clone()};P.hand[1]={pt:h1.pt.clone(),n:h1.n.clone()};P.handLost=[0,0];
 const t=V().crossVectors(UP,h0.n);if(h0===h1&&t.lengthSq()>.01){t.normalize();P.hand[0].pt.addScaledVector(t,-.22);P.hand[1].pt.addScaledVector(t,.22)}
 P.wn.copy(h0.n).add(h1.n).normalize();P._wu=null;
P.v.multiplyScalar(.3);Evt.emit('grab',{pt:h0.pt,n:h0.n,surf:typeof Sfx!=='undefined'&&Sfx.surfaceAt?Sfx.surfaceAt(h0.pt.y,h0.n.y):'rock'});
return true}
function wallBasis(){const n=P.wn;let u=V(0,1,0).addScaledVector(n,-n.y);
 if(u.lengthSq()<.12){ // near-flat surface: 'up the wall' is undefined. Keep the previous direction (re-projected onto the plane) instead of snapping to the camera direction, which made the player lurch sideways.
  const pv=P._wu;let ok=false;if(pv){u=pv.clone().addScaledVector(n,-pv.dot(n));ok=u.lengthSq()>.05}
  if(!ok){const f=look(P.yaw,P.pitch);u=f.addScaledVector(n,-f.dot(n))}}
 u.normalize();P._wu=u.clone();return[u,V().crossVectors(u,n).normalize()]}
// hands slide along the wall with you: re-find a hold in front of each shoulder every frame
function refreshHands(dt){const[u,r]=wallBasis(),n0=V();let cnt=0;
 for(let i=0;i<2;i++){const old=P.hand[i],blocked=P.hl&&P.hl[i]>0,o=P.p.clone().addScaledVector(r,i?.3:-.3).addScaledVector(u,.45).addScaledVector(P.wn,.25),h=(sdf(o.x,o.y,o.z)<.15&&o.addScaledVector(P.wn,.4),march(o,P.wn.clone().negate(),1.9));
  if(h&&okHold(h)&&!blocked){const a=1-Math.exp(-dt*9),pt=old?old.pt.clone().lerp(h.pt,a):h.pt.clone(),normal=old?old.n.clone().lerp(h.n,a).normalize():h.n.clone();P.hand[i]={pt,n:normal};P.handLost[i]=0;n0.add(normal);cnt++}
  else if(old&&!blocked){P.handLost[i]=(P.handLost[i]||0)+dt;if(P.handLost[i]<.4){n0.add(old.n);cnt++}else{P.hand[i]=null;P.handLost[i]=0}}
  else{P.hand[i]=null;P.handLost[i]=0}}
 if(cnt&&n0.lengthSq()>.001)P.wn.lerp(n0.normalize(),1-Math.exp(-dt*13)).normalize()}
// ---- mantle (pull up onto a ledge) ----
// A ledge counts if its top is STANDABLE (same limit the ground uses, WALK_NY=.5; MANTLE_NY a touch above it). Flatness is measured from four floor probes around the spot instead of one
// noisy sdf gradient, and the old "must be flatter than 32 degrees" rule is gone, so sloped, lumpy grass lips and shallow shelves work. It also probes along the look direction and a
// little to each side of the wall direction, because the wall normal is noisy where a grassy lip meets the rock.
const MANTLE_NY=.56;
function mantleSpot(ax,az,feet,hiY){
 const lh=floorAt(ax,az,hiY,feet-.3);if(lh===null||lh<feet+.2||lh>feet+EYE+.4)return null;      // top within reach: from the knees to a little above the eyes
 const r=.32,hs=[];for(const o of [[r,0],[-r,0],[0,r],[0,-r]]){const h=floorAt(ax+o[0],az+o[1],lh+.8,lh-.8);if(h===null)return null;hs.push(h)}   // solid on all sides = not a spike or the very edge of a drop
 const gx=(hs[0]-hs[1])/(2*r),gz=(hs[2]-hs[3])/(2*r);if(1/Math.sqrt(1+gx*gx+gz*gz)<MANTLE_NY)return null;   // upward normal of the top
 if(sdf(ax,lh+.85,az)<.35||sdf(ax,lh+1.7,az)<.35)return null;                                      // room for a body
 return lh}
function findMantle(){
 let wx=-P.wn.x,wz=-P.wn.z;const L=Math.hypot(wx,wz);if(L<.25){wx=-Math.sin(P.yaw);wz=-Math.cos(P.yaw)}else{wx/=L;wz/=L}
 const lx=-Math.sin(P.yaw),lz=-Math.cos(P.yaw),feet=P.p.y-EYE,hi=P.p.y+.5,dirs=[[wx,wz]];if(Math.hypot(wx-lx,wz-lz)>.35)dirs.push([lx,lz]);
 for(const d of dirs)for(const side of [0,.45,-.45])for(let dd=.45;dd<=2.2;dd+=.2){
  const ax=P.p.x+d[0]*dd-d[1]*side,az=P.p.z+d[1]*dd+d[0]*side,lh=mantleSpot(ax,az,feet,hi);if(lh!==null)return{x:ax,y:lh,z:az}}
 return null}
function dyno(){const dir=look(P.yaw,P.pitch);P.hand=[null,null];P.handLost=[0,0];P.regrab=.45;P.st-=19*FX.D*(1+P.W*.03);P.v.set(dir.x*6.5,5.5+Math.max(0,dir.y)*4,dir.z*6.5);Evt.emit('dyno')}
function respawn(){P.down=null;endRag(true);P.dig=null;cancelUse(true);Object.assign(P,{hp:100,st:100,hu:Math.max(P.hu,60),te:100,tumble:0,hand:[null,null],mantle:null});
P.p.copy(Mod.d.id==='expert'?SPAWN:(P.cp||SPAWN));P.v.set(0,0,0);if(typeof ScoutShield!=='undefined')ScoutShield.reset();Evt.emit('respawn')}   // back to the last campfire you rested at
// ================= MULTIPLAYER (state sync; transport in net.js) =================
const peers=new Map();
function mkAvatarBasic(col,hat){const g=new THREE.Group(),mat=c=>new THREE.MeshLambertMaterial({color:c,flatShading:true});
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.4,.7,4,8),mat(col));body.position.y=.9;const head=new THREE.Mesh(new THREE.SphereGeometry(.45,10,8),mat(col));head.position.y=1.8;
 const cap=new THREE.Mesh(new THREE.SphereGeometry(.47,10,6,0,6.28,0,1.2),mat(hat));cap.position.y=1.85;const pack=new THREE.Mesh(new THREE.BoxGeometry(.7,.9,.35),mat(0x8a4b2a));pack.position.set(0,1,.45);
 const hands=[0,1].map(()=>{const h=new THREE.Mesh(new THREE.SphereGeometry(.14),mat(col));g.add(h);return h});g.add(body);g.add(head);g.add(cap);g.add(pack);g.userData.hands=hands;scene.add(g);return g}
function mkAvatar(col,hat,cos){const h=makeHiker(col,hat,cos);if(!h)return mkAvatarBasic(col,hat);const g=new THREE.Group();g.add(h.g);g.userData.hiker=h;scene.add(g);Anim.dress(h,cos||{});h.look(cos);if(typeof Life!=='undefined')Life.blob(g,.75);return g}
try{const d0=Anim.dress;if(typeof d0==='function'&&!d0.__lk){const f=function(h,c){const r=d0.apply(this,arguments);try{if(h&&h.look)h.look(c)}catch(e){}return r};f.__lk=1;Anim.dress=f}}catch(e){}   // every dress() call (menu preview, lobby, summit pose) also applies the customised look
function tag(name){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='bold 36px sans-serif';x.textAlign='center';x.fillStyle='#fff';x.strokeStyle='#000';x.lineWidth=6;x.strokeText(name,128,44);x.fillText(name,128,44);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:(()=>{const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t})(),depthTest:false,fog:false}));s.scale.set(2.4,.6,1);s.position.y=2.5;return s}
Net.onmsg=m=>{if(m.t==='x'){if(m.k==='lobby'){if(typeof Lobby!=='undefined')Lobby.recv(m);return}if(m.k==='sumask'||m.k==='sumlit'||m.k==='sumno'){if(typeof Summit!=='undefined')Summit.recv(m);return}if(typeof m.k==='string'&&m.k[0]==='$'){if(m.k[1]==='L'){Sys.run('loot-recv',()=>Loot.recv(m));return}if(m.k[1]==='W'){if(typeof Wit!=='undefined')Sys.run('wit-recv',()=>Wit.recv(m));return}if(typeof MP!=='undefined')MP.recv(m);return}Sys.run('social-recv',()=>{if(!Team.recv(m))Social.recv(m)});return}let p=peers.get(m.id);if(!p){const g=mkAvatar(new THREE.Color(m.c),new THREE.Color(m.k),m.cs);const tg=Social.makeTag(m.n);g.add(tg);p={g,tag:tg,tp:V(),ty:0,h:[null,null],n:m.n,c:m.c,hp:100,csKey:m.cs?JSON.stringify(m.cs):''};g.position.set(m.p[0],m.p[1]-EYE,m.p[2]);g.rotation.y=wrapA(m.y);p.ty=g.rotation.y;peers.set(m.id,p);if(typeof MP!=='undefined')MP.joined(p)}
 p.seen=performance.now();p.tp.set(m.p[0],m.p[1]-EYE,m.p[2]);p.ty=wrapA(m.y);p.h=m.h;p.hp=m.hp;p.n=m.n;p.r=m.r;p.dn=m.dn||0;p.lm=m.lm||0;p.a=m.a||null;p.s=m.s;p.w=m.w;p.gd=m.gd;p.pt=+m.pt||0;if(m.sl)p.slipHint=true;if(m.cs){const k=JSON.stringify(m.cs);if(k!==p.csKey){p.csKey=k;const H=p.g.userData.hiker;if(H){Anim.dress(H,m.cs);H.look(m.cs)}}}};
Net.onleft=id=>{if(typeof Lobby!=='undefined')Lobby.left(id);const kill=i=>{const p=peers.get(i);if(p){scene.remove(p.g);peers.delete(i);if(id!=='*'&&typeof MP!=='undefined')MP.left(p.n)}};if(id==='*')[...peers.keys()].forEach(kill);else kill(id)};
let sendT=0,pkN=0,netYawV=0;
// heading other players see. Normally the camera yaw (wrapped). While ragdolled the camera yaw is just mouse-look on top of a tumbling camera (it swings around y0 +/- 1.5 rad),
// so use the direction the body is actually lying (pelvis -> head, flattened), low-passed so a tumble can't flick everyone else's view of you around.
function netYaw(dt){if(P.rag&&typeof rp!=='undefined'&&rp[0]&&rp[2]){const hx=rp[0].x-rp[2].x,hz=rp[0].z-rp[2].z;if(P.rag.hy===undefined)P.rag.hy=wrapA(P.rag.y0!==undefined?P.rag.y0:P.yaw);
  if(Math.hypot(hx,hz)>.35){const t=Math.atan2(-hx,-hz);P.rag.hy=wrapA(P.rag.hy+wrapA(t-P.rag.hy)*(1-Math.exp(-4*dt)))}netYawV=P.rag.hy;return netYawV}
 netYawV=wrapA(P.yaw);return netYawV}
let netKey='',netIdle=0,netCsT=0;
function net(dt){sendT+=dt;const ny=netYaw(dt);if(!Net.open||sendT<.066)return;netIdle+=sendT;sendT=0;
 const o={t:'s',n:S.name,c:S.col,k:S.hat,p:P.p.toArray().map(v=>+v.toFixed(2)),y:+ny.toFixed(2),h:P.hand.map(h=>h&&h.pt.toArray().map(v=>+v.toFixed(2))),hp:Math.round(P.hp),r:P.rag?1:0,a:Social.curEmote(),s:Math.round(P.st),w:+P.W.toFixed(1),gd:P.groundT>0?1:0,sl:P.slipT>0?1:0,dn:P.down?1:0,pt:+(P.rag?0:P.pitch||0).toFixed(2),lm:(typeof DayNight!=='undefined'&&DayNight.src)?1:0};
 // standing still (waiting at the summit, in the lobby, resting): nothing changed, so only send a heartbeat twice a second instead of 15 packets a second
 const key=JSON.stringify(o);if(key===netKey&&netIdle<.5)return;netKey=key;netIdle=0;
 {const nw=performance.now();if(nw-netCsT>1500){netCsT=nw;o.cs=Exped.cos();o.md=Mode.kind}}Net.send(o)}
const UP=V(0,1,0);
let teamTxt='';
function updatePeers(dt){const k=1-Math.exp(-12*dt);let txt='';const nowT=performance.now();
 for(const [id,p] of peers)if(p.seen&&nowT-p.seen>6000){scene.remove(p.g);peers.delete(id);if(typeof MP!=='undefined')MP.left(p.n,'lost connection')}
 if(typeof MP!=='undefined')MP.frame(dt);
 for(const p of peers.values()){
  // lying bodies: network position is the HEAD, so head-minus-EYE puts the model's pivot ~1.4 m below the floor. Lift it onto the surface (floor probe throttled per peer).
  if(p.r||p.dn){p._fc=(p._fc||0)-dt;if(p._fc<=0){p._fc=.12+Math.random()*.06;let f=floorAt(p.tp.x,p.tp.z,p.tp.y+EYE+.35,p.tp.y-3);if(f===null)f=floorAt(p.tp.x,p.tp.z,p.tp.y+EYE+1.6,p.tp.y-3);p._fl=f}
   if(p._fl!=null&&p.tp.y<p._fl+.3)p.tp.y=p._fl+.3}else p._fl=null;
  p.lp=(p.lp||0)+((p.pt||0)-(p.lp||0))*k;p.g.position.lerp(p.tp,k);{const dyw=wrapA(p.ty-p.g.rotation.y),mx=(p.r?5:22)*dt;p.g.rotation.y=wrapA(p.g.rotation.y+clamp(dyw*(p.r?1-Math.exp(-6*dt):k),-mx,mx))}p.g.rotation.order='YXZ';p.g.rotation.x+=((p.r?-1.45:0)-p.g.rotation.x)*k;const H=p.g.userData.hiker;
  if(H){// far-away players animate at a lower rate (every 2nd / 4th frame with the accumulated time): same motion, a fraction of the cost
   const dd=p.g.position.distanceToSquared(camera.position),ev=dd>110*110?4:dd>45*45?2:1;p._ad=(p._ad||0)+dt;p._af=(p._af||0)+1;if(ev===1||p._af%ev===0){const adt=p._ad;p._ad=0;Sys.run('peeranim',()=>Anim.peer(p,adt))}}
  else p.g.userData.hands.forEach((h,i)=>{if(p.h[i])h.position.copy(V(...p.h[i])).sub(p.g.position).applyAxisAngle(UP,-p.g.rotation.y);else h.position.set(i?.55:-.55,1.1+Math.sin(performance.now()/300+i)*.05,-.3)});
  if(p.tag)Social.tag(p,p.tag);txt+=`${p.n}: ${p.hp} hp<br>`}
 if(txt!==teamTxt){teamTxt=txt;$('team').innerHTML=txt}}
// ================= WORLD LIFE: fires, light, NPCs, items, first-person arms, compass =================
const FL=[0,1].map(()=>{const l=new THREE.PointLight(0xff9a50,0,30,2);scene.add(l);return l});
const _m=new THREE.Matrix4(),_a=V(),_b=V(),_c=V(),_X=V(),_Y=V(),_Z=V();
const sleeveM=new THREE.MeshStandardMaterial({color:new THREE.Color(S.col).lerp(new THREE.Color(0x203040),.4),roughness:.85,flatShading:true});
const arms=[0,1].map(i=>{const sl=new THREE.Mesh(new THREE.CylinderGeometry(.045,.062,1,8),sleeveM),gl=Props.glove(0xd9b48a,new THREE.Color(S.hat).getHex());gl.scale.set(i?-1.25:1.25,1.25,1.25);camera.add(sl);camera.add(gl);return{sl,gl}});
function fpLook(){let c={};try{c=Exped.cos().lk||{}}catch(e){}const long=(c.sl|0)===1,sk=c.sk||'#37c6b3';sleeveM.color.set(long?(c.sh||'#e9e0b4'):sk);arms.forEach(a=>{a.gl.children[0].material.color.set(sk);a.gl.children[1].material.color.set(long?(c.sh||'#e9e0b4'):sk)})}   // first-person arms follow the skin colour / sleeve choice
// arms reach from the shoulders to the holds; gloves face the rock and curl closed while you grip
function updateArms(hang,moving){camera.updateMatrixWorld(true);const inv=camera.matrixWorldInverse,u=hang?wallBasis()[0]:null;
 const pz=(P.use&&!P.rag)?usePose(P.use):null;
 for(let i=0;i<2;i++){const{sl,gl}=arms[i],a=P.hand[i],sx=i?.25:-.25,sh=_a.set(sx,-.38,-.1),ov=(pz&&pz.arm[i]&&(!a||i===1))?pz.pos[i]:null;let tgt;
  if(ov)tgt=_b.set(ov[0],ov[1],ov[2]);else if(a)tgt=_b.copy(a.pt).applyMatrix4(inv);else{const at=Props.time.value,reach=P.grip&&!hang?1:0,phase=at*3.4+i*Math.PI; tgt=_b.set(sx*1.05+Math.sin(phase)*(.018+reach*.09),-.33+Math.sin(phase+1.1)*(.014+reach*.12),-.6-Math.max(0,Math.sin(phase))*(reach?.24:.015));}
  const dir=_c.copy(tgt).sub(sh),len=Math.max(.05,dir.length());sl.position.copy(sh).addScaledVector(dir,.5);sl.scale.set(1,len,1);sl.quaternion.setFromUnitVectors(UPV,dir.multiplyScalar(1/len));
  gl.position.copy(tgt);
  if(a&&u&&!ov){_Y.copy(u).transformDirection(inv);_Z.copy(a.n).transformDirection(inv);_X.crossVectors(_Y,_Z).normalize();_Z.crossVectors(_X,_Y)}else{if(ov)_Y.set(pz.dir[i][0],pz.dir[i][1],pz.dir[i][2]).normalize();else _Y.set(i?-.12:.12,.3,-1).normalize();_X.set(1,0,0);_Z.crossVectors(_X,_Y).normalize();_X.crossVectors(_Y,_Z)}
  _m.makeBasis(_X,_Y,_Z);gl.quaternion.setFromRotationMatrix(_m);Sys.run('curl',()=>Anim.curl(gl,i,ov?!!pz.grip[i]:!!a,frameDt,!ov&&P.grip&&!a))}
 if(pz)placeHeld(pz)}
// ================= ITEM USE: windup animation, held model, progress bar =================
// The arm poses live in camera space (x right, y up, -z forward). Each animation = where the hands go + what they hold.
const UH0=[-.26,-.33,-.6],UH1=[.26,-.33,-.6];
function heldModel(ki){const k=KINDS[ki];let m=null;try{m=GLB.make(k.m)||(k.proc&&Gear.proc(k.proc))}catch(e){}if(!m)return null;
 fitTo(m,k.m,.3+.12*k.s);const c=new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());m.position.sub(c);
 const g=new THREE.Group();g.add(m);g.traverse(o=>{o.frustumCulled=false});return g}
function mkHammer(){const g=new THREE.Group(),wd=new THREE.MeshStandardMaterial({color:0x6b4423,roughness:.8,flatShading:true}),mt=new THREE.MeshStandardMaterial({color:0x9aa4b4,metalness:.7,roughness:.4,flatShading:true});
 const h=new THREE.Mesh(new THREE.BoxGeometry(.035,.3,.035),wd);h.position.y=.1;g.add(h);const hd=new THREE.Mesh(new THREE.BoxGeometry(.17,.07,.07),mt);hd.position.y=.26;g.add(hd);g.traverse(o=>{o.frustumCulled=false});return g}
function usePose(U){const T=U.t,p=Math.min(1,T/U.dur),w=sstep(0,.2,p)*(1-sstep(.9,1,p)),act=sstep(.2,.3,p)*(1-sstep(.88,.96,p)),env=sstep(0,.15,p)*(1-sstep(.93,1,p)),S=Math.sin,C=Math.cos;
 let L=UH0,R=UH1,arm=[0,0],grip=[1,1],dl=[.12,.3,-1],dr=[-.12,.3,-1],hold='r',off=[0,.06,-.03],ir=[0,0,0],is=1,mid=null,tool=null;
 switch(U.k.anim){
  case 'eat':R=[.09,-.14+S(T*16)*.012*act,-.36];arm=[0,1];dr=[-.35,.8,-.45];ir=[.4,0,0];is=1-.85*sstep(.35,.9,p);break;                                        // hand to mouth, chewing bob, food shrinks
  case 'wrap':{const a=T*11;L=[-.08,-.22,-.52];R=[-.08+C(a)*.09*act,-.22+S(a)*.04*act,-.47];arm=[1,1];dl=[.3,.5,-1];ir=[.2,T*6*act,0];is=.9;break}   // wind the bandage round the forearm
  case 'open':{const lid=sstep(.25,.4,p)*(1-sstep(.5,.62,p));L=[-.11,-.27,-.48];R=[.11-.08*sstep(.55,.7,p)+S(T*9)*.02*sstep(.62,.9,p),-.27+.1*lid,-.48];arm=[1,1];hold='mid';mid=[0,-.32,-.52];ir=[-.55*sstep(.25,.4,p),0,0];break}  // lid lifts, then dab dab
  case 'raise':R=[.17,-.05+S(T*6)*.012*act,-.5];arm=[0,1];off=[0,.1,0];ir=[0,0,S(T*5)*.2*act];break;                                                              // lift the lantern, gentle swing
  case 'check':L=[-.12,-.2,-.42];R=[.12,-.32+S(T*10)*.012*act,-.46];arm=[1,1];hold='l';dl=[.2,.9,-.4];ir=[.9,0,0];break;                                          // compass in the left palm, tap the glass
  case 'coil':{const a=T*10;L=[-.17,-.3+S(a)*.1*act,-.45];R=[.17,-.3+S(a+Math.PI)*.1*act,-.45];arm=[1,1];hold='mid';mid=[0,-.36,-.45];ir=[0,T*5*act,0];break}        // hand over hand rope work
  case 'hammer':{const q=Math.max(0,(p-.2)/.8),f=.5-.5*C(q*Math.PI*4),ra=[.27,0,-.36],rh=[0,-.06,-.68];L=[-.06,-.08,-.7];R=[ra[0]+(rh[0]-ra[0])*f,ra[1]+(rh[1]-ra[1])*f,ra[2]+(rh[2]-ra[2])*f];arm=[1,1];dl=[0,.1,-1];dr=[0,.3,-1];hold='l';off=[0,.02,-.07];ir=[-1.45,0,0];tool=[.6-1.5*f,0,-.15];break} // left hand holds the piton on the rock, right hand hammers twice
  case 'inspect':R=[.2,-.12,-.5];arm=[0,1];off=[0,.12,0];ir=[0,T*4*act,-.3+S(T*3)*.1*act];break;
  case 'binos':L=[-.07,-.04,-.34];R=[.07,-.04,-.34];arm=[1,1];hold='mid';mid=[0,-.03,-.4];dl=[.3,.2,-1];dr=[-.3,.2,-1];break;                                      // up to the eyes
  case 'lamp':R=[.03,.13+S(T*12)*.008*act,-.28];arm=[0,1];dr=[-.1,.5,-.8];off=[0,-.02,-.05];break;                                                               // adjust the headband
  default:R=[.15,-.2,-.45];arm=[0,1]}
 const mx=(a,b)=>[a[0]+(b[0]-a[0])*w,a[1]+(b[1]-a[1])*w,a[2]+(b[2]-a[2])*w],fl=mx(UH0,L),fr=mx(UH1,R);
 let ip=hold==='mid'?[mid[0]*w,UH0[1]+(mid[1]-UH0[1])*w,UH0[2]+(mid[2]-UH0[2])*w]:(hold==='l'?fl:fr).map((v,i)=>v+off[i]*(i===1&&hold==='l'&&U.k.anim==='check'?-.5:1));
 const o={arm,grip,pos:[fl,fr],dir:[dl,dr],item:{p:ip,r:ir,s:is*env}};if(tool)o.tool={p:fr,r:tool,s:env};return o}
function placeHeld(pz){const U=P.use;if(!U)return;if(U.item){U.item.position.set(pz.item.p[0],pz.item.p[1],pz.item.p[2]);U.item.rotation.set(pz.item.r[0],pz.item.r[1],pz.item.r[2]);U.item.scale.setScalar(Math.max(.001,pz.item.s))}
 if(U.tool&&pz.tool){U.tool.position.set(pz.tool.p[0],pz.tool.p[1],pz.tool.p[2]);U.tool.rotation.set(pz.tool.r[0],pz.tool.r[1],pz.tool.r[2]);U.tool.scale.setScalar(Math.max(.001,pz.tool.s))}}
function cancelUse(quiet){const U=P.use;if(!U)return;P.use=null;invDirty=true;for(const o of [U.item,U.tool])if(o)camera.remove(o)}
function startUse(i){const ki=P.bag[i];if(ki==null||P.rag||P.use)return;const k=KINDS[ki];
 if(!k.anim){useSlot(i);return}
 const now=performance.now()/1000;if(k.cd&&(P.cd[ki]||0)>now){msg(k.n+' not ready ('+Math.ceil(P.cd[ki]-now)+' s)',1.2);return}
 const why=k.ok&&k.ok();if(why){msg(why,1.4);return}
 const item=heldModel(ki),tool=k.anim==='hammer'?mkHammer():null;if(item)camera.add(item);if(tool)camera.add(tool);
 P.use={slot:i,ki,k,t:0,dur:k.t||1,item,tool,tgt:k.heal&&typeof Gear!=='undefined'?Gear.downedNear():null};invDirty=true;if(typeof Sfx!=='undefined'&&Sfx.rustle)Sfx.rustle(null,.5)}
function tickUse(dt){const U=P.use;if(!U)return;if(P.rag||P.bag[U.slot]!==U.ki){cancelUse();return}
 if(U.tgt!=null&&Gear.downedNear(U.tgt)!==U.tgt){cancelUse();msg('They are no longer in reach',1.4);return}
 U.t+=dt;const p=U.t/U.dur;
 if(U.k.anim==='hammer'){if(!U.a&&p>=.415){U.a=1;thump(800,.05,.22)}if(!U.b&&p>=.805){U.b=1;thump(800,.05,.22)}}
 if(U.t>=U.dur){const i=U.slot;P._tgt=U.tgt;cancelUse(true);useSlot(i);P._tgt=null}}
const UB={el:$('usebar'),l:$('usel'),f:$('usef')};
function updateUseBar(){let f=-1,l='';if(P.use){f=P.use.t/P.use.dur;l=P.use.tgt!=null&&peers.get(P.use.tgt)?'Treating '+(peers.get(P.use.tgt).n||'your teammate')+'\u2026':P.use.k.lbl||'Using\u2026'}else if(P.dig){f=1-P.dig.t/.9;l='Digging through your backpack\u2026'}
 if(f<0){if(!UB.el.classList.contains('hide'))UB.el.classList.add('hide');return}
 UB.el.classList.remove('hide');if(UB.l.textContent!==l)UB.l.textContent=l;UB.f.style.width=Math.min(100,Math.max(0,f*100)).toFixed(1)+'%'}
function updateCompass(){const el=$('compass'),on=P.on&&P.compass>0;el.classList.toggle('hide',!on);if(!on)return;
 const dx=PX-P.p.x,dz=PZ-P.p.z,rel=Math.atan2(-dx,-dz)-P.yaw;$('needle').style.transform=`rotate(${(-rel*180/Math.PI).toFixed(1)}deg)`;$('ctext').textContent=`Summit ${Math.round(Math.hypot(dx,dz))} m away, ${Math.max(0,Math.round(PEAK-P.p.y))} m up`}
function updateWorld(dt){const cp=camera.position,T=Props.time.value;if(FX.k==='tremor'&&FX.v>.03&&P.on){cp.x+=(Math.random()-.5)*.11*FX.v;cp.y+=(Math.random()-.5)*.09*FX.v;cp.z+=(Math.random()-.5)*.11*FX.v}
 Scenery.update(dt,T,camera);if(Gfx.fogBoost!==fogTo){Gfx.fogBoost+=(fogTo-Gfx.fogBoost)*Math.min(1,dt*.8);if(Math.abs(Gfx.fogBoost-fogTo)<.02)Gfx.fogBoost=fogTo}
 for(const b of BADGES){if(b.got)continue;b.g.rotation.y+=dt*1.6;b.g.position.y+=Math.sin(T*2.2+b.ph)*.004;if(P.on&&b.g.position.distanceToSquared(P.p)<2.6*2.6){b.got=true;b.g.visible=false;P.badges++;Prog.badge(LV.id,P.badges,BADGES.length);msg(`Scout badge collected! ${P.badges}/${BADGES.length}`,2.5);thump(520,.18,.25)}}
 for(const it of items){const isCase=it.userData.k.use==='case',dz=P.dowse>0&&isCase,fr=dz?420:(it.userData.far||150),vis=it.position.distanceToSquared(cp)<fr*fr;it.visible=vis;if(isCase&&it.userData.glow&&it.userData.glowS){const gs=it.userData.glowS*(dz?2.6:1);if(it.userData.glow.scale.x!==gs)it.userData.glow.scale.set(gs,gs,1)}if(vis&&it.userData.k.use!=='case'){it.rotation.y+=dt*.9;it.position.y=it.userData.base+Math.sin(T*2+it.userData.ph)*.06}}
 for(const c of CAMPS)c.visible=c.userData.c.distanceToSquared(cp)<230*230;
 for(const f of FIRES){if(f.cold){f.sparks.visible=false;continue}const near=f.pos.distanceToSquared(cp)<95*95;f.sparks.visible=near;if(near){f.sparks.userData.update(dt);f.flames.forEach((m,i)=>{const s=1+Math.sin(T*14+f.ph+i*2)*.14+Math.sin(T*23+i*1.7)*.08;m.scale.set(1+(s-1)*.45,s,1+(s-1)*.45);m.rotation.y=Math.sin(T*3+i)*.25})}}
 const cand=FIRES.map(f=>({f,d:f.pos.distanceToSquared(cp)})).filter(c=>!c.f.cold&&c.d<85*85).sort((x,y)=>x.d-y.d);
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
 if(LV.busy){P.v.set(0,0,0);return}   // a level is being built: hold still, no falling, no damage
 const fwd=V(-Math.sin(P.yaw),0,-Math.cos(P.yaw)),right=V(Math.cos(P.yaw),0,-Math.sin(P.yaw));
 if(typeof Skydive!=='undefined'&&Skydive.active){Skydive.update(dt,fwd,right);if(msgT>0){msgT-=dt;if(msgT<=0)msgEl.textContent=''}return}   // skydive prologue (hard / no mercy)

 if(P.regrab>0)P.regrab-=dt;
 P.W=carried();P.binos=P.bag.some(k=>k!=null&&KINDS[k].m==='binoculars');if(invDirty)renderSlots();
 if(P.dig){P.dig.t-=dt;if(P.dig.t<=0){const i=P.dig.slot;P.dig=null;startUse(i)}}
 if(P.use)tickUse(dt);updateUseBar();
 if(P.grip&&!P.mantle&&!P.rag&&P.regrab<=0&&P.st>=3){if(P.hand[0]||P.hand[1])refreshHands(dt);else if(frame%2==0)tryGrip()}
 if(!P.grip&&(P.hand[0]||P.hand[1]))P.hand=[null,null];
 if(P.hand[0]||P.hand[1])P.hangT=.3;else P.hangT-=dt;
 // mantle: pressing forward while hanging with a standable ledge just ahead -> pull yourself over it (detection: findMantle, above)
 if(P.grip&&P.hangT>0&&!P.mantle&&!P.rag&&keys[K.fwd]&&!Claw.st&&P.st>=12&&P.wn.y>-.3&&(frame&1)===0){const mt=findMantle();
  if(mt){P.mantle={t:0,f:P.p.clone(),t2:V(mt.x,mt.y+EYE+.15,mt.z)};P.hand=[null,null];P.handLost=[0,0];P.regrab=1.1;P.st-=14*(1+P.W*.04);P.v.set(0,0,0);msg('Pull up!',.8);Evt.emit('mantle')}}
 const hang=!!(P.hand[0]||P.hand[1]),two=!!(P.hand[0]&&P.hand[1]),moving=!!(keys[K.fwd]||keys[K.back]||keys[K.left]||keys[K.right]);
 const sub=4,sdt=dt/sub;let impact=0,lv=0;
 if(P.rag)stepRag(dt);
 for(let s=0;s<(P.rag?0:sub);s++){
  if(Claw.pull)Claw.pullStep(sdt);if(Claw.reel){Claw.step(sdt);continue}
  if(P.mantle){const m=P.mantle;m.t+=sdt/.8;const k=Math.min(1,m.t),up=1-Math.pow(1-Math.min(1,k*1.5),2),fw=ss(.25,1,k);
   P.p.y=m.f.y+(m.t2.y-m.f.y)*up;P.p.x=m.f.x+(m.t2.x-m.f.x)*fw;P.p.z=m.f.z+(m.t2.z-m.f.z)*fw;if(k>=1){P.mantle=null;P.v.set(0,0,0);P.groundT=.2;Evt.emit('mantleEnd')}continue}
  if(hang){ // surface climbing: slide over the wall in the plane of the rock, hugging it
   const[u,r]=wallBasis();let up=(keys[K.fwd]?1:0)-(keys[K.back]?1:0),sd=(keys[K.right]?1:0)-(keys[K.left]?1:0);const il=Math.hypot(up,sd)||1;up/=il;sd/=il;const k=two?1:.75,af=Math.min(1.25,Math.max(.35,1+P.wn.y*.6)),tgt=V().addScaledVector(u,up*(up>0?1.62*af:1.85)*k).addScaledVector(r,sd*1.35*Math.sqrt(af)*k);
   P.v.lerp(tgt,Math.min(1,10*sdt));P.p.addScaledVector(P.v,sdt);
   const cy=P.p.y-.3,d=sdf(P.p.x,cy,P.p.z);if(d<1.5){const n=nrm(P.p.x,cy,P.p.z);P.p.addScaledVector(n,(.58-d)*Math.min(1,14*sdt))}
   resolve(P.p,P.v);
  }else{
   const g=P.groundT>0;let mx=(keys[K.right]?1:0)-(keys[K.left]?1:0),mz=(keys[K.fwd]?1:0)-(keys[K.back]?1:0);if(P.tumble>0)mx=mz=0;
   let sl=1;if(g&&P.gn&&(mx||mz)){const hn=Math.hypot(P.gn.x,P.gn.z);if(hn>.02){const l0=Math.hypot(mx,mz)||1,wxn=(fwd.x*mz+right.x*mx)/l0,wzn=(fwd.z*mz+right.z*mx)/l0,upv=-(wxn*P.gn.x+wzn*P.gn.z)/hn,tn=hn/Math.max(.25,P.gn.y);sl=Math.min(1.25,Math.max(.62,1-upv*Math.min(.45,tn*.5)))}}
   const run=keys[K.run]&&P.st>5&&(mx||mz),sp=(run?9:5.5)*(1-Math.min(.25,P.W*.01))*sl*(P.use?.6:1)*(typeof Peak!=='undefined'?Peak.spd():1),acc=g?28:4,len=Math.hypot(mx,mz)||1;
   const wx=(fwd.x*mz+right.x*mx)/len*sp*(mx||mz?1:0),wz=(fwd.z*mz+right.z*mx)/len*sp*(mx||mz?1:0);
   if(g&&(mx||mz)&&P.v.y<=.5&&!P.tumble){const l2=Math.hypot(wx,wz)||1,ax=P.p.x+wx/l2*.55,az=P.p.z+wz/l2*.55,ft=P.p.y-EYE,fl=floorAt(ax,az,ft+.62,ft-.05);if(fl!==null&&fl>ft+.08&&fl<ft+.55&&sdf(ax,fl+1,az)>.45)P.p.y=Math.min(fl+EYE+.02,P.p.y+7*sdt)}
   P.v.x+=(wx-P.v.x)*Math.min(1,acc*sdt);P.v.z+=(wz-P.v.z)*Math.min(1,acc*sdt);
   if(g&&keys[K.jump]&&P.st>8&&P.tumble<=0){const bt=P.boots>0;P.v.y=bt?11:7.8;P.st-=(bt?4:8)*(1+P.W*.03)*Mod.d.stam;P.groundT=0;Evt.emit('jump')}
   if(run&&g)P.st-=sdt*(4+Math.max(0,1-sl)*8)*(1+P.W*.035)*Mod.d.stam;
   P.v.y-=22*sdt;
   if(P.chuteArm>0&&!(P.chute>0)&&P.v.y<-15&&!P.rag&&!P.groundT){P.chute=22;P.chuteArm=0;msg('PARACHUTE OPENS!',2.2);try{thump(70,.3,.4)}catch(e){}}   // armed parachute: opens by itself on a fast fall
   if(P.chute>0&&P.v.y<-6){P.v.y=-6;P.v.x*=Math.max(0,1-sdt*.8);P.v.z*=Math.max(0,1-sdt*.8)}
   P.p.addScaledVector(P.v,sdt);const vy=P.v.y,hit=resolve(P.p,P.v);
   if(hit&&hit.y>WALK_NY&&P.v.y<=.5){P.groundT=.12;P.gn=hit;if(!mx&&!mz){P.v.x=P.v.z=0}if(P.v.y<-1.5&&P.v.y>-12)P.v.y=-1.5}else P.groundT-=sdt;
   if(hit&&hit.y>.4&&vy<-4)lv=Math.max(lv,-vy);if(hit&&hit.y>.4&&vy<-10)impact=Math.max(impact,-vy)}}
 if(!P.mantle&&!P.rag){const by=P.p.y-.85,dd=sdf(P.p.x,by,P.p.z);if(dd<-.15){const n=nrm(P.p.x,by,P.p.z);P.p.addScaledVector(n,Math.min(1.5,.5-dd));const vn=P.v.dot(n);if(vn<0)P.v.addScaledVector(n,-vn)}}   // unstick
 if(lv>4&&!P.rag&&!hang)Evt.emit('land',{v:lv});
 if(impact){const d=(P.feather>0?0:fallApply(impact))*Gear.dmgMul();P.hp-=d;msg(d>0?(d>45?'OUCH!':'Hard landing')+'  -'+Math.round(d)+' hp':'Feather charm: soft landing',2);if(d>0)Evt.emit('hurt',{d});if(!P.rag){const hv=V(P.v.x*1.2+fwd.x*2.5,impact*.1,P.v.z*1.2+fwd.z*2.5);startRag(hv,.9+Math.min(2,(impact-10)*.12));P.rag.cd=.5}}
 else if(!P.rag&&!hang&&!P.mantle&&P.groundT<=0&&P.v.y<-15)startRag(P.v.clone().multiplyScalar(.9),1.2);
 fallFx(dt,hang);Claw.safe(dt);CaseFx.safe(dt);
 if(P.tumble>0)P.tumble-=dt;if(P.rope>0)P.rope-=dt;if(P.compass>0)P.compass-=dt;
  for(const [k,t] of [['chalk','Your chalk wore off'],['cramp','Your crampons are worn out'],['boots','The spring boots wore off'],['chuteArm','Your parachute is no longer armed'],['dowse','The dowsing rod goes quiet']])if(P[k]>0){P[k]-=dt;if(P[k]<=0){P[k]=0;msg(t,1.8)}}
  if(P.chute>0){P.chute-=dt;if(P.groundT>0||P.rag)P.chute=0}tempFxTick(dt);if(P.slipT>0)P.slipT-=dt;
 if(!P.rag&&typeof Weather!=='undefined'){const wf=Weather.gust(dt,hang);P.v.x+=wf.x*dt;P.v.z+=wf.z*dt}
 {let nf=false;for(const f of FIRES)if(f.pos.distanceToSquared(P.p)<40){nf=true;break}
  if(nf){if(!P.cp||P.cp.distanceToSquared(P.p)>9)P.cp=P.p.clone();P.te+=(100-P.te)*dt*.6;if(!hang&&P.groundT>0&&!P.rag)P.st=Math.min(P.stMax,P.st+dt*9);if(!msgT)msg('Resting by the fire',.1)}}
 // stamina: hanging drains, resting on solid ground recovers
 if(hang){const rest=!!Gear.rest,held=sdf(P.p.x,P.p.y-EYE-.2,P.p.z)<.3&&!moving;
if(rest)P.st=Math.min(P.stMax,P.st+dt*16*FX.R*(1-Math.min(.45,P.W*.012)));else if(!held)P.st-=dt*(two?5.2:7.4)*(moving?1.55:1.12)*(P.rope>0?.65:1)*(1+Math.max(0,-P.wn.y)*1.6-Math.max(0,P.wn.y)*.35)*(1+P.W*.03)*gripX()*FX.H;if(P.st<=0){P.hand=[null,null];P.handLost=[0,0];P.regrab=1;msg('Out of stamina!',2)}
  if(!rest&&P.on&&!(P.chalk>0)&&Mod.rough()&&typeof Weather!=='undefined'&&Weather.slip(dt,two)){P.hand=[null,null];P.handLost=[0,0];P.regrab=.4;P.v.y-=1.5;msg('Slipped!',1.2);Evt.emit('slip')}}
 else if(P.groundT>0&&!P.mantle&&!P.rag){P.st=Math.min(P.stMax,P.st+dt*11*FX.R*(1-Math.min(.45,P.W*.012)));if(moving&&P.W>8)P.st-=dt*(P.W-8)*.35}P.st=Math.max(0,P.st);

 // survival
 P.time+=dt;fxTick(dt);const alt=Math.max(0,P.p.y);P.hu=Math.max(0,P.hu-dt*.13*Mod.d.hunger);let tte=biomeAt(alt).te;if((tte<60||LV.id===2)&&!(frame%6)){P.shel=covered(P.p.x,P.p.y,P.p.z,12)}
if(tte<60&&P.shel)tte+=26;if(FX.k==='blizzard')tte=Math.max(0,tte-30*FX.v);P.te+=(tte-(typeof Weather!=='undefined'?Weather.coldOffset():0)-P.te)*dt*.08;
 if(LAVA.length){
const bp=P.rag?rp[2]:P.p,bx=bp.x,bz=bp.z,feet=P.rag?rp[2].y-.85:P.p.y-EYE;for(const f of LAVA){let hit=false;if(f.kind==='lake')hit=Math.hypot(bx-f.x,bz-f.z)<f.r-3&&feet<f.y+1.3&&feet>f.y-8;else{const r=W.poly(bx,bz,f.pts);hit=r[0]<f.w/2+.3&&feet<f.y+1.4&&feet>f.y-10}if(hit){P.hp-=dt*38;if(typeof Death!=='undefined')Death.note('lava');msg('LAVA! Get out!',.3);if(frame%10==0)thump(60,.15,.4)}}}
 const cold=P.te<25;if(P.hu<=0||cold)P.hp-=dt*(cold?.3:.6)*Gear.dmgMul();

 if(P.death){ScoutShield.reset();Death.tick(dt)}   // dead: death.js owns the camera and the stats card; nothing is audited or drained meanwhile
 else{ScoutShield.audit(dt);
  if(Gear.dead()&&(typeof Death==='undefined'||!Death.begin(Gear.kind))){msg('You fell… back to camp.',4);respawn()}}
 if(!P.summit&&((SUMFIRE&&P.p.distanceToSquared(SUMFIRE.pos)<22)||alt>PEAK-4)){P.summit=true;
const res=ScoutShield.invalid?null:Prog.complete(LV.id,P.time*1000,P.badges,BADGES.length),adv=!ScoutShield.invalid&&LV.id<LEVELS.length;   // everyone now waits at the beacon for the next map, so nobody gets the full celebration screen in the way
Evt.emit('summit',{camp:adv,res});
  }
 if(P.summit&&typeof Summit!=='undefined')Summit.tick(dt)
 // camera & hands
 if(P.rag)ragCam(dt);
 else{camera.position.set(P.p.x,P.p.y+(hang?Math.sin(tAcc*2)*.02:0),P.p.z);camera.rotation.set(P.pitch,P.yaw,hang?Math.sin(tAcc*1.7)*.015:0,'YXZ');updateArms(hang,moving)}
 if(!P.rag)Sys.run('animcam',()=>Anim.cam(dt,Ctx));
 let near=null,nd=2.7;for(const it of items){const d=it.position.distanceTo(P.p);if(d<nd){nd=d;near=it}}it_near=near;
 if(near&&!msgT)msg(near.userData.k.use==='case'?`${keyName(K.pickup)}: open ${near.userData.rarLabel||''} suitcase`:`${keyName(K.pickup)}: pick up ${near.userData.k.n}`,.1);
 if(frame%3==0){const can=!!(findGrab(0)&&!P.mantle);$('cross').style.background=can?'#7dff7d':'#fff';$('cross').style.transform=can?'scale(1.8)':'none'}
 const kn=keyName,fireNear=!near&&typeof Gear!=='undefined'&&Gear.nearFire&&Gear.nearFire()&&Gear.nearFire().pos.distanceToSquared(P.p)<3.6*3.6,
 ht=TouchUI.on()?(P.rag?'Ragdoll! Tap JUMP to get up once you stop moving':hang?'Stick: climb · JUMP: lunge · tap GRAB again to let go':fireNear?'Tap interact to cook or rest at the fire':'Tap GRAB to hold on · push the stick all the way to run · tap a slot to use an item'):P.rag?`Ragdoll! ${kn(K.jump)} or ${kn(K.limp)} to get up when you stop moving`:hang?`${kn(K.fwd)}/${kn(K.back)}/${kn(K.left)}/${kn(K.right)} climb · ${kn(K.jump)} lunge · let go of ${kn(K.grab)}/${kn(K.grab2)} to drop`:fireNear?`${kn(K.pickup)} cook a mushroom or rest at the campfire · ${kn(K.s1)}-${kn(K.s7)} use items`:`Hold ${kn(K.grab)} or ${kn(K.grab2)} to grab · ${kn(K.jump)} jump · ${kn(K.run)} run · ${kn(K.pickup)} pick up · ${kn(K.s1)}-${kn(K.s3)} use · ${kn(K.s4)}-${kn(K.s7)} pack (slower) · ${kn(K.drop)}+slot drop · ${kn(K.swap)}+slot swap · ${kn(K.limp)} go limp`;if(ht!==hintTxt){hintTxt=ht;$('hint').textContent=ht}
 updateBar();Sys.run('ragui',ragUI);
 const bio=alt>PEAK-9?'Summit':biomeAt(alt).n;$('alt').innerHTML=`${bio}<br>${Math.round(alt)} m<br><small>summit ${Math.round(PEAK)}
 m</small>${BADGES.length?`<br><small>\u2605 ${P.badges}/${BADGES.length}</small>`:''}`;
 if(msgT>0){msgT-=dt;if(msgT<=0)msgEl.textContent=''}
 {const zf=(keys[K.zoom]&&P.binos&&!P.rag)?26:(S.fov||75)+(typeof Anim!=='undefined'?Anim.fovBoost:0)+(P.rag?14:0);if(Math.abs(camera.fov-zf)>.1){camera.fov+=(zf-camera.fov)*Math.min(1,dt*9);camera.updateProjectionMatrix()}}
 updateCompass();
 net(dt);updatePeers(dt)}
let it_near=null,last=performance.now();
let frameDt=.016;const gripX=()=>(typeof Gear!=='undefined'?Gear.gripMul():1)*(typeof Weather!=='undefined'?Weather.gripMul():1)*(typeof Social!=='undefined'?Social.gripMul():1)*Mod.d.stam;
function modules(dt){Sys.run('daynight',()=>DayNight.update(dt));Sys.run('gear',()=>Gear.update(dt));Sys.run('weather',()=>Weather.update(dt));Sys.run('sfx',()=>{if(typeof Sfx!=='undefined'&&Sfx.update)Sfx.update(dt)});Sys.run('life',()=>{if(Life.ready)Life.update(dt)});Sys.run('social',()=>Social.update(dt));Sys.run('exped',()=>Exped.update(dt));Sys.run('hazards',()=>Hazards.update(dt));Sys.run('team',()=>Team.update(dt));Sys.run('access',()=>Access.update(dt));Sys.run('qol',()=>QoL.update(dt));Sys.run('loot',()=>Loot.tick(dt));Sys.run('wit',()=>Wit.update(dt));Sys.run('tutorial',()=>Tutorial.update(dt))}
let pRy=0,pRx=0,fpsN=0,fpsT=0,fpsEl=null;
function tick(){requestAnimationFrame(tick);const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;frameDt=dt;Gfx.time.value=now/1000;Props.time.value=now/1000;
 ScoutShield.verify();
 if(P.on){if(typeof Lobby!=='undefined'&&Lobby.on)Lobby.leave();update(dt);Sys.run('expcam',()=>{if(typeof Death!=='undefined'&&Death.camera(camera,dt))return;if(typeof PhotoMode!=='undefined'&&PhotoMode.camera(camera,dt))return;if(!Exped.camera(camera,dt))Gear.camera(camera,dt)})}else if(P.paused){updatePeers(dt);net(dt)}else{updatePeers(dt);net(dt);Sys.run('menucam',()=>{if(typeof Intro!=='undefined'&&Intro.camera&&Intro.camera(camera,dt))return;if(typeof Lobby!=='undefined'&&Lobby.camera(camera,dt))return;Exped.menuCam(camera,dt)})}
 updateWorld(dt);modules(dt);Gfx.sky.position.copy(camera.position);Props.cull(camera);

 // subtle motion blur from camera turn rate (post-processed quality only)
 if(post&&post.setMB){let bx=0,by=0;if(P.on&&!P.rag&&S.mblur>0&&!(Exped.cine||Exped.photoState)){const dy=Math.atan2(Math.sin(camera.rotation.y-pRy),Math.cos(camera.rotation.y-pRy)),dx=camera.rotation.x-pRx,fv=camera.fov*Math.PI/180,sh=S.mblur>1?.7:.35;
   bx=clamp(-dy/(fv*camera.aspect)*sh,-.03,.03);by=clamp(dx/fv*sh,-.03,.03)}post.setMB(bx,by)}pRy=camera.rotation.y;pRx=camera.rotation.x;
 if(post)post.render(scene,camera,Gfx.exposure*Gfx.expMul());else{renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=Gfx.exposure;renderer.render(scene,camera)}
 Sys.run('shot',()=>Exped.afterRender(renderer.domElement));
 fpsN++;fpsT+=dt;if(fpsT>.5){if(S.fps){if(!fpsEl){fpsEl=document.createElement('div');fpsEl.style.cssText='position:fixed;right:10px;bottom:4px;color:#fff;font:700 12px monospace;text-shadow:0 1px 0 #000;z-index:5;pointer-events:none';document.body.appendChild(fpsEl)}fpsEl.textContent=Math.round(fpsN/fpsT)+' fps'}else if(fpsEl){fpsEl.remove();fpsEl=null}fpsN=0;fpsT=0}}
// ================= INVENTORY: 3 hand slots (keys 1-3) + 4 backpack slots (keys 4-7, slower to reach) =================
let invDirty=true;
const carried=()=>{let w=0;for(const k of P.bag)if(k!=null)w+=KINDS[k].kg;return w+(P.carry?30:0)};   // carrying a knocked-out teammate weighs like a heavy pack
const freeSlot=()=>P.bag.indexOf(null);
function renderSlots(){invDirty=false;const cell=i=>{const ki=P.bag[i],k=ki==null?null:KINDS[ki];return `<div class="sl${i>=3?' pk':''}${k?'':' em'}${(P.dig&&P.dig.slot===i)||(P.use&&P.use.slot===i)?' dig':''}"><i>${keyName(K['s'+(i+1)])}</i>${k?`<b>${k.e}</b><span>${k.n}${k.uses?' \u00D7'+(P.uses[i]==null?k.uses:P.uses[i]):''}</span>`:''}</div>`};
 const w=carried(),cls=w>22?'hv':w>14?'md':'';
 $('slots').innerHTML=`<div class="ld ${cls}">Load ${w.toFixed(1)} kg</div><div class="grp"><em class="gl">Backpack</em>${[3,4,5,6].map(cell).join('')}</div><div class="grp"><em class="gl">Hands</em>${[0,1,2].map(cell).join('')}</div>`}
function useSlot(i){invDirty=true;const ki=P.bag[i];if(ki==null)return;const k=KINDS[ki];
 if(k.use==='pass'){msg(k.msg,2.4);return}
 const now=performance.now()/1000;if(k.cd&&(P.cd[ki]||0)>now){msg(k.n+' not ready ('+Math.ceil(P.cd[ki]-now)+' s)',1.2);return}
 {const dn=k.heal&&typeof Gear!=='undefined'?Gear.downedNear(P._tgt):null;if(dn!==null){if(Gear.healDowned(dn,k)===false)return}else if(k.use()===false)return}if(k.cd)P.cd[ki]=now+k.cd;
 if(k.reuse){msg(k.msg,2.4);Evt.emit('item',{act:'use',name:k.n});return}                       // reusable tool: stays in your slot
 if(k.uses){const left=(P.uses[i]==null?k.uses:P.uses[i])-1;if(left>0){P.uses[i]=left;invDirty=true;msg(k.msg+' ('+left+' use'+(left>1?'s':'')+' left)',2.4);Evt.emit('item',{act:'use',name:k.n});return}}  // limited charges
 P.bag[i]=null;P.uses[i]=null;invDirty=true;msg(k.msg,2.4);Evt.emit('item',{act:'use',name:k.n})}
function beginUse(i){if(P.rag||P.bag[i]==null){if(!P.rag)msg('Empty slot',.8);return}
 if(P.use){const same=P.use.slot===i;cancelUse();if(same){msg('Cancelled',.8);return}}
 if(i<3){startUse(i);return}
 if(P.dig)return;P.dig={slot:i,t:.9};invDirty=true;msg('Digging through your backpack…',.9)}
function dropSlot(i){const ki=P.bag[i];if(ki==null||P.rag)return;if(P.hand[0]||P.hand[1]){msg("Can't drop things while climbing",1.5);return}
 const fx=P.p.x-Math.sin(P.yaw)*1.3,fz=P.p.z-Math.cos(P.yaw)*1.3;let y=floorAt(fx,fz,P.p.y-.2,P.p.y-EYE-3);if(y===null)y=floorAt(P.p.x,P.p.z,P.p.y,P.p.y-EYE-3);
 if(y===null){msg('No room to drop that here',1.5);return}
 const du=P.uses[i];P.bag[i]=null;P.uses[i]=null;invDirty=true;if(P.dig&&P.dig.slot===i)P.dig=null;if(P.use&&P.use.slot===i)cancelUse();{const o=mkItem(ki,V(fx,y,fz),du);if(o&&Loot.live())Loot.sendDrop(o)}msg('Dropped '+KINDS[ki].n,1.5);Evt.emit('item',{act:'drop'})}
function moveSlot(i){if(P.rag||P.bag[i]==null)return;const lo=i<3?3:0,hi=i<3?7:3;let j=-1;for(let k=lo;k<hi;k++)if(P.bag[k]==null){j=k;break}
 if(j<0)j=lo;[P.bag[i],P.bag[j]]=[P.bag[j],P.bag[i]];[P.uses[i],P.uses[j]]=[P.uses[j],P.uses[i]];P.dig=null;cancelUse();invDirty=true;msg(i<3?'Moved to backpack':'Moved to hands',1.2)}
function pickup(){if(P.carry&&typeof Gear!=='undefined'&&Gear.tryRevive())return;const it=it_near;if(!it){if(typeof Summit!=='undefined'&&Summit.tryLight())return;if(typeof Gear!=='undefined'&&Gear.interactFire&&Gear.interactFire())return;if(typeof Gear!=='undefined'&&Gear.tryRevive&&Gear.tryRevive())return;if(typeof Social!=='undefined'&&Social.helpNearby&&Social.helpNearby())return;return}const k=it.userData.k;
 if(k.use==='case'){if(Loot.live()){Loot.open(it);return}items.splice(items.indexOf(it),1);it_near=null;openCase(it);msg(k.msg,2.4);Evt.emit('item',{act:'pickup'});return}
 const slot=freeSlot();if(slot<0){msg(`Inventory full. Drop something: hold ${keyName(K.drop)} and press its slot key`,2.2);return}
 if(Loot.live()){Loot.take(it);return}   // multiplayer: the host decides who got it, so two players can never both take the same item
 P.bag[slot]=it.userData.ki;P.uses[slot]=it.userData.uses==null?null:it.userData.uses;invDirty=true;it.parent&&it.parent.remove(it);items.splice(items.indexOf(it),1);it_near=null;
 msg(`Picked up ${k.n} (${slot<3?'hands':'backpack'} ${slot+1})`,1.8);Evt.emit('item',{act:'pickup'})}
// ================= SHARED LOOT (multiplayer) =================
// One world, one set of items. The HOST is the referee: it rolls what a suitcase holds and decides who got an item first, then tells everybody. Guests only ask.
//   $Lask  guest -> host   {a:'open'|'take', i:itemId, lk}   open a suitcase / take an item
//   $Lopen host -> all     {i, l:[kinds], by, lk}            that suitcase is open and holds these items (everyone sees the same ones in the same places)
//   $Ltaken host -> all    {i, by}                           that item is gone; `by` is the player who got it
//   $Ldrop anyone -> all   {i, ki, x, y, z, u}               an item was dropped / grew back (host-validated)
//   $Lreq / $Lsnap         a player who loaded late asks the host for what has already been opened / taken / dropped
// Item ids are deterministic (cases: from their position; case contents: caseId:n; foraged food: seed + order), so every machine names the same item the same way.
// Foraged food (mushrooms, apples, coconuts) is scarce and scattered at random from a seed the host picks (the daily seed in daily mode), and one more grows back every 2-4 minutes while fewer than 16 are left.
const Loot=(()=>{const L={led:{opened:{},gone:new Set(),drops:new Map()},fseed:0,cand:{},fN:0,regT:150,req:0,reqT:0,haveSnap:false,pendReq:false};
 const HOST=1,live=()=>!!(Net.open&&Net.role),isHost=()=>Net.role==='host',snd=o=>{o.t='x';try{Net.send(o)}catch(e){}};
 const find=id=>{for(const it of items)if(it.userData.id===id)return it;return null};
 const unlist=it=>{const j=items.indexOf(it);if(j>=0)items.splice(j,1);if(it_near===it)it_near=null};
 const rm=it=>{if(!it)return;it.parent&&it.parent.remove(it);unlist(it)};
 const okId=v=>typeof v==='string'&&v.length>0&&v.length<48,num=v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<5000;
 L.live=live;
 L.reset=()=>{L.led={opened:{},gone:new Set(),drops:new Map()};L.fseed=0;L.cand={};L.haveSnap=false;L.pendReq=false;L.req=0;L.reqT=0;L.regT=120+Math.random()*120};
 // ---- foraged food ----
 const PLAN=[['Coconut',6,0,.22],['Apple',8,.05,.5],['Mushroom',10,.12,.7]];
 function spawnForage(seed){const fr=skinRng(seed>>>0),lo=SPAWNP.y,span=PEAK-lo,placed=[];L.fseed=seed;
  for(const [name,n,f0,f1] of PLAN){const ki=KINDS.findIndex(q=>q.n===name);if(ki<0)continue;const a=lo+span*f0,b=lo+span*f1,cand=SURF.filter(q=>q.ny>=.9&&q.y>=a&&q.y<=b);L.cand[name]=cand;if(!cand.length)continue;
   let made=0,tries=0;while(made<n&&tries++<600){const q=cand[(fr()*cand.length)|0],x=q.x+(fr()-.5)*1.6,z=q.z+(fr()-.5)*1.6;if(placed.some(o=>(o.x-x)*(o.x-x)+(o.z-z)*(o.z-z)<196))continue;   // at least 14 m apart
    const y=floorAt(x,z,q.y+1,q.y-1.5);if(y===null)continue;placed.push({x,z});mkItem(ki,V(x,y,z),null,'f'+name[0]+made);made++}}}
 function regrow(){const alive=items.filter(o=>/^f/.test(o.userData.id)).length;if(alive>=16)return;
  const pick=Math.random()*12,name=pick<5?'Mushroom':pick<9?'Apple':'Coconut',cand=L.cand[name],ki=KINDS.findIndex(q=>q.n===name);if(!cand||!cand.length||ki<0)return;
  const who=[P.p,...[...peers.values()].map(p=>p.g.position)];
  for(let t=0;t<40;t++){const q=cand[(Math.random()*cand.length)|0],x=q.x+(Math.random()-.5)*1.6,z=q.z+(Math.random()-.5)*1.6;
   if(who.some(w=>(w.x-x)*(w.x-x)+(w.z-z)*(w.z-z)<900))continue;if(items.some(o=>(o.position.x-x)*(o.position.x-x)+(o.position.z-z)*(o.position.z-z)<196))continue;   // not next to anyone, not on top of another item
   const y=floorAt(x,z,q.y+1,q.y-1.5);if(y===null)continue;const o=mkItem(ki,V(x,y,z),null,'fr'+(++L.fN)+'_'+Net.myId);if(o&&live())L.sendDrop(o);return}}
 L.tick=dt=>{if(!P.on)return;
  if(live()&&!isHost()&&!L.haveSnap&&L.req<12){L.reqT-=dt;if(L.reqT<=0){L.reqT=3;L.req++;snd({k:'$Lreq'})}}
  if(!live()||isHost()){L.regT-=dt;if(L.regT<=0){L.regT=120+Math.random()*120;if(L.fseed)regrow()}}}
 Evt.on('levelReady',()=>{const pr=L.pendReq;L.reset();L.pendReq=pr;   // a guest's request that arrived while this world was still building is answered below
  if(!live()||isHost()){L.fseed=(Mode.daily?hash32('forage'+Cal.day()):((Math.random()*4e9)>>>0))||1;spawnForage(L.fseed);if(L.pendReq){L.pendReq=false;snapshot()}}
  else L.reqT=.6});
 // ---- taking / opening ----
 function grant(it){const d=it.userData,slot=freeSlot();
  if(slot<0){msg('Your pack filled up: it was dropped at your feet',2);let y=floorAt(P.p.x,P.p.z,P.p.y,P.p.y-EYE-3);const o=mkItem(d.ki,V(P.p.x,y===null?d.base-.55:y,P.p.z),d.uses);if(o&&live())L.sendDrop(o);return}
  P.bag[slot]=d.ki;P.uses[slot]=d.uses==null?null:d.uses;invDirty=true;msg(`Picked up ${d.k.n} (${slot<3?'hands':'backpack'} ${slot+1})`,1.8);Evt.emit('item',{act:'pickup'})}
 L.take=it=>{const d=it.userData;
  if(isHost()){if(L.led.gone.has(d.id)){rm(it);return}L.led.gone.add(d.id);L.led.drops.delete(d.id);snd({k:'$Ltaken',i:d.id,by:Net.myId});grant(it);rm(it)}
  else{if(d.pend&&performance.now()-d.pend<2500)return;d.pend=performance.now();snd({k:'$Lask',a:'take',i:d.id})}}
 function applyOpen(it,list,by,lk){if(!it)return;unlist(it);L.led.opened[it.userData.id]=list;
  if(by===Net.myId){if(lk&&P.luck>0){P.luck=0;msg('Lucky charm: an extra item!',2.2)}msg(it.userData.k.msg,2.4);Evt.emit('item',{act:'pickup'})}
  CaseFx.start(it,list,it.userData.rar||'basic')}
 L.open=it=>{const d=it.userData,lk=(P.luck>0&&!d.contents)?1:0;
  if(isHost()){if(L.led.opened[d.id]){unlist(it);return}const list=rollList(it,!!lk);L.led.opened[d.id]=list;snd({k:'$Lopen',i:d.id,l:list,by:Net.myId,lk});applyOpen(it,list,Net.myId,lk)}
  else{if(d.pend&&performance.now()-d.pend<2500)return;d.pend=performance.now();snd({k:'$Lask',a:'open',i:d.id,lk})}}
 L.sendDrop=o=>{const d=o.userData,x=+o.position.x.toFixed(2),y=+(d.base-.55).toFixed(2),z=+o.position.z.toFixed(2);
  if(isHost())L.led.drops.set(d.id,{ki:d.ki,x,y,z,u:d.uses});snd({k:'$Ldrop',i:d.id,ki:d.ki,x,y,z,u:d.uses})}
 function snapshot(){const dr=[];for(const [i,v] of L.led.drops)dr.push([i,v.ki,v.x,v.y,v.z,v.u]);snd({k:'$Lsnap',fs:L.fseed,op:L.led.opened,g:[...L.led.gone],dr})}
 function applySnap(m){if(!L.fseed&&typeof m.fs==='number'&&isFinite(m.fs)&&m.fs>0){spawnForage(m.fs>>>0)}L.haveSnap=true;
  const gone=new Set(Array.isArray(m.g)?m.g.filter(okId):[]);for(const i of gone)L.led.gone.add(i);
  for(const i in (m.op&&typeof m.op==='object'?m.op:{})){const list=m.op[i];if(!okId(i)||!Array.isArray(list))continue;L.led.opened[i]=list;const it=find(i);if(!it)continue;const d=it.userData;
   list.forEach((ki,j)=>{const id=i+':'+j;if(!KINDS[ki]||gone.has(id)||find(id))return;mkItem(ki,caseSpot(it,d,j),null,id)});rm(it)}
  for(const i of gone){const it=find(i);if(it)rm(it)}
  for(const r of Array.isArray(m.dr)?m.dr:[]){const [i,ki,x,y,z,u]=r;if(okId(i)&&KINDS[ki]&&num(x)&&num(y)&&num(z)&&!gone.has(i)&&!find(i)){mkItem(ki,V(x,y,z),u==null?null:u,i);L.led.drops.set(i,{ki,x,y,z,u})}}}
 L.recv=m=>{const k=m.k,from=m.id;
  if(isHost()){   // the host only acts on asks; everything else it either sent itself or does not need
   if(k==='$Lask'){const it=okId(m.i)?find(m.i):null;if(!it)return;
    if(m.a==='take'){if(it.userData.k.use==='case'||L.led.gone.has(m.i))return;L.led.gone.add(m.i);L.led.drops.delete(m.i);snd({k:'$Ltaken',i:m.i,by:from});rm(it)}
    else if(m.a==='open'){if(it.userData.k.use!=='case'||L.led.opened[m.i])return;const lk=m.lk&&!it.userData.contents?1:0,list=rollList(it,!!lk);L.led.opened[m.i]=list;snd({k:'$Lopen',i:m.i,l:list,by:from,lk});applyOpen(it,list,from,lk)}}
   else if(k==='$Ldrop')acceptDrop(m);
   else if(k==='$Lreq'){if(L.fseed)snapshot();else L.pendReq=true}
   return}
  if(k==='$Ldrop'){acceptDrop(m);return}
  if(from!==HOST)return;   // guests only believe the host
  if(k==='$Ltaken'){if(!okId(m.i))return;L.led.gone.add(m.i);const it=find(m.i);if(it){if(m.by===Net.myId)grant(it);rm(it)}}
  else if(k==='$Lopen'){if(!okId(m.i)||!Array.isArray(m.l)||m.l.length>6||!m.l.every(q=>KINDS[q]))return;const it=find(m.i);L.led.opened[m.i]=m.l;if(it)applyOpen(it,m.l,m.by,m.lk)}
  else if(k==='$Lsnap')applySnap(m)}
 function acceptDrop(m){const id=m.i;if(!okId(id)||!KINDS[m.ki]||!num(m.x)||!num(m.y)||!num(m.z)||L.led.gone.has(id)||find(id))return;
  if(!(m.id===HOST&&/^f/.test(id))&&!id.startsWith('d'+m.id+'_'))return;   // a player may only create items under their own name; the host also grows food
  mkItem(m.ki,V(m.x,m.y,m.z),m.u==null?null:m.u,id);if(isHost())L.led.drops.set(id,{ki:m.ki,x:m.x,y:m.y,z:m.z,u:m.u})}
 return L})();
// ================= RAGDOLL: verlet skeleton that collides with the rock; third-person camera while limp =================
// 0 head 1 chest 2 pelvis 3 shoulderL 4 shoulderR 5 handL 6 handR 7 hipL 8 hipR 9 footL 10 footR
const RN=11,RR=[.2,.26,.28,.12,.12,.1,.1,.14,.14,.12,.12];
const TPL=[[0,1.62],[0,1.35],[0,.85],[-.22,1.38],[.22,1.38],[-.3,.75],[.3,.75],[-.14,.85],[.14,.85],[-.16,.12],[.16,.12]];
const RPAIR=[[0,1],[1,2],[1,3],[1,4],[3,4],[3,2],[4,2],[0,3],[0,4],[3,5],[4,6],[2,7],[2,8],[7,8],[7,1],[8,1],[7,9],[8,10]];
const RL=RPAIR.map(([a,b])=>Math.hypot(TPL[a][0]-TPL[b][0],TPL[a][1]-TPL[b][1]));
const rp=[],rq=[];for(let i=0;i<RN;i++){rp.push(V());rq.push(V())}
const RM={g:new THREE.Group(),sph:[],bone:[]};RM.g.visible=false;scene.add(RM.g);
{// bean ragdoll: fat capsule pelvis->head (the camera sits inside it so it never blocks the view), noodle arms/legs, round mitts and shoes
 const mk=(c)=>new THREE.MeshStandardMaterial({color:c,roughness:.6}),BR=.32;
 RM.body=mk(S.col);RM.limb=mk(0x808080);RM.hand=mk(0xffffff);RM.hat=mk(0xf0a030);RM.pack=mk(0x8a4b2a);const boot=mk(0x3a2a20);
 const DR=[BR,0,BR,0,0,.11,.11,0,0,.12,.12],sm=[RM.body,null,RM.body,null,null,RM.hand,RM.hand,null,null,boot,boot];
 for(let i=0;i<RN;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(DR[i]||.01,12,10),sm[i]||RM.body);m.visible=DR[i]>0;RM.g.add(m);RM.sph.push(m);if(i===9||i===10)m.scale.set(1,.8,1.5)}
 const cg=new THREE.CylinderGeometry(1,1,1,12);
 for(const [a,b,r,mt] of [[2,0,BR,RM.body],[3,5,.075,RM.limb],[4,6,.075,RM.limb],[7,9,.1,RM.limb],[8,10,.1,RM.limb]]){const m=new THREE.Mesh(cg,mt);RM.g.add(m);RM.bone.push({m,a,b,r})}
 RM.bp=new THREE.Mesh(new THREE.BoxGeometry(.4,.5,.2),RM.pack);RM.g.add(RM.bp)}
const _ra=V(),_rb=V(),_rc=V(),_rm=new THREE.Matrix4();
function drawRag(){for(let i=0;i<RN;i++)RM.sph[i].position.copy(rp[i]);
 for(const {m,a,b,r} of RM.bone){_ra.copy(rp[b]).sub(rp[a]);const l=Math.max(.01,_ra.length());m.position.copy(rp[a]).addScaledVector(_ra,.5);m.scale.set(r,l,r);m.quaternion.setFromUnitVectors(UPV,_ra.multiplyScalar(1/l))}
 _ra.copy(rp[4]).sub(rp[3]).normalize();_rb.copy(rp[1]).sub(rp[2]).normalize();_ra.addScaledVector(_rb,-_ra.dot(_rb)).normalize();_rc.crossVectors(_ra,_rb);
 _rm.makeBasis(_ra,_rb,_rc);RM.bp.quaternion.setFromRotationMatrix(_rm);RM.bp.position.copy(rp[1]).add(rp[2]).multiplyScalar(.5).addScaledVector(_rc,.42).addScaledVector(_rb,.1)}
// ragdoll feel: RAG_TS slows the whole simulation clock (1 = original), RAG_G is its gravity (player gravity is 22)
const RAG_TS=.78,RAG_G=17;
// ONE fall-damage formula for every landing (standing or ragdolled). v = impact speed in standing-player units (player gravity 22).
// The ragdoll sim runs at lower gravity + a verlet solver that soaks up speed, so its body speed is converted back (RAG_DMGV) to what the same fall would hit at standing.
const RAG_DMGV=Math.sqrt(22/RAG_G)*1.05;
// damage was nerfed in v2.0: you can land ~2 m/s harder before it hurts, and each point over the limit costs about a third less
// v2.8: a little harder (4.2 -> 4.9 hp per m/s over 12) and consistent: one fall is charged ONCE for its hardest impact. Bounces and tumbles in the 0.8 s after a damaging hit only add the extra
// damage if they hit harder than that first impact, so a landing + ragdoll roll costs the same as the fall itself, whatever the slope or frame rate.
const FALL_HP=4.9,FALL_V0=12,FALL_CHAIN=800;let fallChain={t:-1e9,d:0};
function fallDmg(v){return(v>FALL_V0&&performance.now()>=(P.noFall||0))?(v-FALL_V0)*FALL_HP*Mod.d.dmg:0}
function fallApply(v){const d=fallDmg(v);if(d<=0)return 0;const now=performance.now();
 if(now-fallChain.t<FALL_CHAIN){const extra=d-fallChain.d;if(extra<=0)return 0;fallChain.d=d;return extra}
 fallChain.t=now;fallChain.d=d;return d}
function startRag(vel,minT=1.2){if(P.rag)return;Evt.emit('rag');const c=Math.cos(P.yaw),sn=Math.sin(P.yaw),fy=P.p.y-EYE,dt0=RAG_TS/240;
 // Give each fall a little angular momentum as well as its linear impact: the scouts tumble, flail and roll instead of translating as a rigid plank.
 const omega=V(Math.random()-.5,Math.random()-.5,Math.random()-.5);if(omega.lengthSq()<.02)omega.set(0,1,0);omega.normalize().multiplyScalar(1.25+Math.min(3.1,vel.length()*.14));const centre=V(P.p.x,fy+.85,P.p.z),rel=V(),spin=V();
 for(let i=0;i<RN;i++){const jz=(Math.random()-.5)*.1,x=TPL[i][0],y=TPL[i][1];rp[i].set(P.p.x+c*x+sn*jz,fy+y,P.p.z-sn*x+c*jz);
  rel.copy(rp[i]).sub(centre);spin.crossVectors(omega,rel);const k=1+(y-.85)*.6;rq[i].set(rp[i].x-(vel.x*k+spin.x)*dt0+(Math.random()-.5)*.02,rp[i].y-(vel.y*k+spin.y)*dt0+(Math.random()-.5)*.02,rp[i].z-(vel.z*k+spin.z)*dt0+(Math.random()-.5)*.02)}
 P.rag={t:0,min:minT,cd:.2,y0:P.yaw,q:null};P.hand=[null,null];P.handLost=[0,0];P.mantle=null;P.dig=null;cancelUse(true);P.v.set(0,0,0);P.st=Math.max(0,P.st-12);
 RM.pack.color.set(new THREE.Color(S.hat).lerp(new THREE.Color(0xffffff),.3));{let c={};try{c=Exped.cos().lk||{}}catch(e){}RM.body.color.set(c.sh||'#d7c48a');RM.limb.color.set(c.sk||'#37c6b3');RM.hand.color.set(c.sk||'#37c6b3')}RM.g.visible=true;arms.forEach(a=>{a.sl.visible=false;a.gl.visible=false});drawRag();thump(70,.2,.4)}
function endRag(silent){if(!P.rag)return;P.rag=null;RM.g.visible=false;arms.forEach(a=>{a.sl.visible=true;a.gl.visible=true})}
function getUp(){if(P.down||P.death)return;{const f=V(0,0,-1).applyQuaternion(camera.quaternion);if(Math.hypot(f.x,f.z)>.3)P.yaw=Math.atan2(-f.x,-f.z);P.pitch=0}const pel=rp[2],fy=(()=>{for(const up of [1.2,2.4,4]){const f=floorAt(pel.x,pel.z,pel.y+up,pel.y-3);if(f!==null)return f}return null})();P.p.set(pel.x,(fy!==null?fy+EYE+.05:pel.y+.9),pel.z);if(fy===null){const d=sdf(P.p.x,P.p.y-EYE,P.p.z);if(d<.5){const g=grad(P.p.x,P.p.y-EYE,P.p.z);P.p.x+=g[0]*(.6-d);P.p.y+=g[1]*(.6-d);P.p.z+=g[2]*(.6-d)}}P.v.set(0,0,0);P.groundT=.15;P.regrab=.6;endRag();if(typeof ScoutShield!=='undefined')ScoutShield.reset();msg('Back on your feet',1.5)}
// first-person ragdoll camera: welded to the bean's head, so it tumbles, rolls and slams with the body. Mouse still looks around (clamped) on top.
const _cu=V(),_cr=V(),_cf=V(),_cm=new THREE.Matrix4(),_cq=new THREE.Quaternion(),_cl=new THREE.Quaternion(),_ce=new THREE.Euler();
function ragCam(dt){const R=P.rag;_cu.copy(rp[0]).sub(rp[2]).normalize();_cr.copy(rp[4]).sub(rp[3]);_cr.addScaledVector(_cu,-_cr.dot(_cu));if(_cr.lengthSq()<1e-6)_cr.set(Math.cos(P.yaw),0,-Math.sin(P.yaw));_cr.normalize();_cf.crossVectors(_cu,_cr);
 _cm.makeBasis(_cr,_cu,_cf.clone().negate());_cq.setFromRotationMatrix(_cm);if(!R.q)R.q=_cq.clone();else R.q.slerp(_cq,1-Math.exp(-dt*(TouchUI.on()?6:10)));
 const dy=clamp(P.yaw-R.y0,-1.5,1.5);P.yaw=R.y0+dy;_cl.setFromEuler(_ce.set(clamp(P.pitch,-1.3,1.3),dy,0,'YXZ'));camera.quaternion.copy(R.q).multiply(_cl);
 camera.position.copy(rp[0]).addScaledVector(_cf,.1).addScaledVector(_cu,.04);const d=sdf(camera.position.x,camera.position.y,camera.position.z);if(d<.14){const n=nrm(camera.position.x,camera.position.y,camera.position.z);camera.position.addScaledVector(n,.14-d)}}
// "you are ragdolled" overlay: pulsing red edge vignette, wobbling banner, and a bar that fills as you settle (green = you can get up now)
const RUI={el:null,on:false,sub:null,bar:null};
function ragUI(){if(!RUI.el){const st=document.createElement('style');st.textContent=`
  #ragfx{position:fixed;inset:0;z-index:7;pointer-events:none;opacity:0;transition:opacity .15s}#ragfx.on{opacity:1}
  #ragfx .vg{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,transparent 38%,rgba(255,60,30,.28) 72%,rgba(200,20,10,.62) 100%);animation:ragp .9s ease-in-out infinite alternate}
  #ragfx.ready .vg{background:radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(80,220,90,.18) 78%,rgba(40,170,70,.42) 100%);animation:none}
  @keyframes ragp{from{opacity:.55}to{opacity:1}}
  #ragfx .bn{position:absolute;left:50%;top:11%;transform:translateX(-50%);text-align:center;color:#fff;font-family:system-ui,sans-serif;text-shadow:0 3px 0 #000a,0 0 18px #000a;min-width:260px}
  #ragfx .bn b{display:block;font:900 clamp(26px,5vw,46px)/1 system-ui,sans-serif;letter-spacing:.12em;color:#ff6a4a;animation:ragw .5s steps(2) infinite}
  #ragfx.ready .bn b{color:#8dff8d;animation:none}
  @keyframes ragw{from{transform:rotate(-1.5deg)}to{transform:rotate(1.5deg)}}
  #ragfx .bn small{display:block;margin-top:8px;font-size:14px;font-weight:700;letter-spacing:.05em}
  body.touch #ragfx .bn{top:calc(max(52px,env(safe-area-inset-top) + 44px) + 78px);min-width:0;max-width:60vw}body.touch #ragfx .bn b{font-size:22px}body.touch #ragfx .bn small{font-size:11px;margin-top:4px}body.touch #ragfx .br{width:150px;height:8px;margin-top:6px}
  #tjump.getup{animation:ragj .55s ease-in-out infinite alternate;outline:4px solid #8dff8d;outline-offset:2px}@keyframes ragj{from{transform:scale(1)}to{transform:scale(1.18)}}
  #ragfx .br{margin:10px auto 0;width:220px;height:10px;border-radius:6px;background:#0008;overflow:hidden;box-shadow:0 0 0 2px #000a}#ragfx .br i{display:block;height:100%;width:0;background:#ff6a4a}#ragfx.ready .br i{background:#8dff8d}`;
  document.head.appendChild(st);RUI.el=document.createElement('div');RUI.el.id='ragfx';RUI.el.innerHTML='<div class="vg"></div><div class="bn"><b>\u{1F4AB} RAGDOLLED</b><small></small><div class="br"><i></i></div></div>';document.body.appendChild(RUI.el);RUI.sub=RUI.el.querySelector('small');RUI.bar=RUI.el.querySelector('i')}
 const on=!!(P.rag&&P.on&&!P.down&&!P.death);if(on!==RUI.on){RUI.on=on;RUI.el.classList.toggle('on',on);if(!on){const j=document.getElementById('tjump');if(j)j.classList.remove('getup')}}
 if(on){const R=P.rag,spd=R.spd===undefined?99:R.spd,ready=R.t>.8&&spd<4,fill=ready?1:clamp(1-(spd-4)/14,0,.95);RUI.el.classList.toggle('ready',ready);{const j=document.getElementById('tjump');if(j)j.classList.toggle('getup',ready)}RUI.bar.style.width=(fill*100)+'%';
  const k=TouchUI.on()?'JUMP':keyName(K.jump),t=ready?'Press '+k+' to get up':'Tumbling\u2026 wait until you stop moving';if(RUI.sub.textContent!==t)RUI.sub.textContent=t}}
function stepRag(dt){const R=P.rag;R.t+=dt;R.cd-=dt;
 // being carried by a teammate: no physics, the whole skeleton rides on their back (no fall damage, no tumbling)
 if(P.down&&P.down.carry){const t=Gear.carryTarget();if(t){const k=Math.min(1,dt*14),pel=rp[2],dx=(t.x-pel.x)*k,dy=(t.y-pel.y)*k,dz=(t.z-pel.z)*k;for(let i=0;i<RN;i++){rp[i].x+=dx;rp[i].y+=dy;rp[i].z+=dz;rq[i].copy(rp[i])}R.t=0;R.spd=0;P.p.copy(rp[0]);drawRag();return}}
 const sub=4,sdt=dt*RAG_TS/sub;let hit=0;
 for(let s=0;s<sub;s++){
  for(let i=0;i<RN;i++){const p=rp[i],q=rq[i],x=p.x,y=p.y,z=p.z;p.x+=(x-q.x)*.9995;p.y+=(y-q.y)*.9995-RAG_G*sdt*sdt;p.z+=(z-q.z)*.9995;q.set(x,y,z)}
  let cvx=0,cvy=0,cvz=0;for(let i=0;i<RN;i++){cvx+=rp[i].x-rq[i].x;cvy+=rp[i].y-rq[i].y;cvz+=rp[i].z-rq[i].z}cvx/=RN*sdt;cvy/=RN*sdt;cvz/=RN*sdt;   // body velocity this sub-step (before contacts and bones slow parts of it)
  for(let it=0;it<4;it++){
   for(let k=0;k<RPAIR.length;k++){const a=rp[RPAIR[k][0]],b=rp[RPAIR[k][1]],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,f=(l-RL[k])/l*.5;a.x+=dx*f;a.y+=dy*f;a.z+=dz*f;b.x-=dx*f;b.y-=dy*f;b.z-=dz*f}
   if(it>=2)for(let i=0;i<RN;i++){const p=rp[i],r=RR[i],d=sdf(p.x,p.y,p.z);if(d<r){const n=nrm(p.x,p.y,p.z),q=rq[i],vx=p.x-q.x,vy=p.y-q.y,vz=p.z-q.z,vn=vx*n.x+vy*n.y+vz*n.z;p.addScaledVector(n,Math.min(1,r-d));
     if(vn<0){hit=Math.max(hit,n.y>.4?-cvy:-(cvx*n.x+cvy*n.y+cvz*n.z));const tx=vx-n.x*vn,ty=vy-n.y*vn,tz=vz-n.z*vn,fr=.93,bn=-vn*.12;q.set(p.x-(tx*fr+n.x*bn),p.y-(ty*fr+n.y*bn),p.z-(tz*fr+n.z*bn))}}}}}
 const hv=hit*RAG_DMGV;if(hv>10&&R.cd<=0){R.cd=.35;if(P.feather>0)msg('Feather charm: soft landing',1.2);else{const d=fallApply(hv)*Gear.dmgMul();if(d>0){P.hp-=d;Evt.emit('hurt',{d});msg((d>45?'OUCH!':'Hard landing')+'  -'+Math.round(d)+' hp',1.4)}}}   // ragdoll impacts use the same formula as a standing landing (they used to hurt far less)
 const pel=rp[2],pq=rq[2],spd=Math.hypot(pel.x-pq.x,pel.y-pq.y,pel.z-pq.z)/sdt;R.spd=spd;
 P.p.copy(rp[0]);drawRag();
 if((R.t>R.min&&spd<1.5)||R.t>7)getUp();
 else if(keys[K.limp]&&R.t>R.min)getUp()}
// ================= INPUT =================
// ---- quality of life: (S.warn) red vignette + hint while you fall fast, low health / stamina hints; (S.runToggle) press the run key to toggle sprint
let fallEl=null,fallMsgT=0,lowSt=0,lowHp=0,runLatched=false;
function fallFx(dt,hang){
 if(P.feather>0)P.feather-=dt;
 if(!S.warn||!P.on){if(fallEl)fallEl.style.opacity=0;return}
 if(!fallEl){fallEl=document.createElement('div');fallEl.style.cssText='position:fixed;inset:0;z-index:5;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,#0000 40%,#d3202ccc 100%);transition:opacity .12s';document.body.appendChild(fallEl)}
 const fast=(!hang&&!P.rag&&!P.mantle)?-P.v.y:0;fallEl.style.opacity=Math.max(0,Math.min(.75,(fast-9)/14)).toFixed(2);
 fallMsgT-=dt;if(fast>13&&fallMsgT<=0){msg(fast>19?'Grab something!':'Brace for impact!',1);fallMsgT=2.5}
 lowSt-=dt;lowHp-=dt;
 if(P.st<20&&hang&&lowSt<=0){msg('Low stamina: find a ledge to rest',2);lowSt=12}
 if(P.hp<30&&P.hp>0&&lowHp<=0){msg('Low health: use a bandage or medkit',2.5);lowHp=20}}
function onInput(code,rep){keys[code]=1;if(P.death)return;if(runLatched&&!S.runToggle){runLatched=false;keys[K.run]=0}if(code==='Escape'){runLatched=false;keys[K.run]=0}if(code===K.run&&S.runToggle&&!rep&&P.on){if(runLatched){runLatched=false;keys[code]=0}else runLatched=true}if(code==='Escape'&&!rep){if(P.on){P.on=false;P.paused=true;show();if(Game.openPauseMenu)Game.openPauseMenu()}else if(Game.handlePauseEscape)Game.handlePauseEscape();return}if(!P.on)return;if(typeof PhotoMode!=='undefined'&&PhotoMode.input(code))return;Sys.run('team-in',()=>{Team.input(code,rep);Tutorial.input(code)});if((code==K.grab||code==K.grab2)&&!rep){const lc=Access.grabPress(code);if(lc!==null){onRelease(lc,true);return}gripDown(code)}if(code==K.pickup&&!rep)pickup();
 const si=[1,2,3,4,5,6,7].findIndex(n=>code===K['s'+n]);if(si>=0&&!rep){const i=si;if(keys[K.drop])dropSlot(i);else if(keys[K.swap])moveSlot(i);else beginUse(i)}
 if(code==K.limp&&!rep){if(!P.rag&&!P.mantle)startRag(P.v.clone(),1.2)}
 if(code==K.jump&&!rep){if(P.rag){if(P.rag.t>.8&&P.rag.spd<4){keys[K.jump]=0;getUp()}}else if(P.hand[0]||P.hand[1]){if(P.st>22)dyno();else msg('Too tired to lunge',.8)}}}
function onRelease(code,force){if(code===K.run&&S.runToggle&&runLatched)return;keys[code]=0;if(typeof PhotoMode!=='undefined')PhotoMode.release(code);if(typeof Team!=='undefined')Team.release(code);if((code==K.grab||code==K.grab2)&&!force&&Access.grabRelease(code))return;if(code==K.grab||code==K.grab2){gripH[code]=0;if(!gripH[K.grab]&&!gripH[K.grab2]){P.grip=false;P.hand=[null,null];P.handLost=[0,0]}}}
addEventListener('keydown',e=>onInput(e.code,e.repeat));
addEventListener('keyup',e=>onRelease(e.code));
const clearKeys=()=>{for(const k in keys)keys[k]=0;runLatched=false};addEventListener('blur',clearKeys);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearKeys()});
addEventListener('mousemove',e=>{if(!P.on)return;P.yaw-=e.movementX*.0022*S.sens;P.pitch=Math.max(-1.5,Math.min(1.5,P.pitch-e.movementY*.0022*S.sens*(S.invertY?-1:1)))});
function gripDown(code){gripH[code]=1;P.grip=true;if(!P.hand[0]&&!P.hand[1]&&!P.mantle&&!P.rag&&P.st>=3&&P.regrab<=0&&!(P.hl&&P.hl[0]>0&&P.hl[1]>0)&&!tryGrip())msg('Nothing in reach',.7)}   // grab = whichever keys/buttons are bound to 'grab' / 'grab2' (default left + right mouse); holding either keeps both hands on
// Mouse buttons are dispatched as ordinary key events (code 'Mouse0'...), so EVERY module's keydown/keyup listener (emote, ping, rope, map, lamp, voice, pickup, help...) honours mouse-bound actions, not just main.js.
function fireMouseKey(type,code){try{window.dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true}))}catch(err){type==='keydown'?onInput(code,false):onRelease(code)}}
addEventListener('mousedown',e=>{if(!P.on||P.death)return;if(!document.pointerLockElement)renderer.domElement.requestPointerLock();e.preventDefault();fireMouseKey('keydown','Mouse'+e.button)});
addEventListener('mouseup',e=>fireMouseKey('keyup','Mouse'+e.button));
addEventListener('auxclick',e=>e.preventDefault());
// Mouse wheel is bindable too: a notch fires a short press of 'WheelUp' / 'WheelDown' through the same key events.
{let wt=0;addEventListener('wheel',e=>{if(!P.on||P.death||!e.deltaY)return;e.preventDefault();const t=performance.now();if(t-wt<120)return;wt=t;const c=e.deltaY<0?'WheelUp':'WheelDown';fireMouseKey('keydown',c);setTimeout(()=>fireMouseKey('keyup',c),90)},{passive:false})}
addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockerror',()=>msg('Click the game view to capture the mouse',3));
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&P.on&&!P.death){P.on=false;P.paused=true;show();if(Game.openPauseMenu)Game.openPauseMenu();return}show()});
function show(){const on=P.on;$('menu').classList.toggle('hide',on);['hud','alt','cross','slots','team','hint'].forEach(i=>$(i).classList.toggle('hide',!on));if(on)invDirty=true;if(!on){$('usebar').classList.add('hide');P.hand=[null,null];P.handLost=[0,0];P.grip=false;gripH[K.grab]=gripH[K.grab2]=0}}
function start(){
$('resume').classList.remove('hide');if(typeof Sfx!=='undefined'){try{Sfx.init&&Sfx.init();Sfx.resume&&Sfx.resume()}catch(e){console.warn('Audio unavailable; continuing without sound.',e)}}Sys.run('exp-begin',()=>Exped.begin());
P.paused=false;P.on=true;show();try{renderer.domElement.requestPointerLock()}catch(e){console.warn('Pointer lock unavailable; click the game view to capture the mouse.',e)}fpLook();Sys.run('dive',()=>{if(typeof Skydive!=='undefined')Skydive.tryStart()})}
function resume(){P.paused=false;P.on=true;show();try{renderer.domElement.requestPointerLock()}catch(e){console.warn('Pointer lock unavailable; click the game view to capture the mouse.',e)}}
applyGfx();
// ================= RESCUE CLAW =================
// Item "Rescue claw" (any slot). Press the claw key (H) while aiming:
//   rock / wall / ledge  -> the claw flies out, then reels you in. Flat ground = you land standing, steep rock = you latch on and hang there.
//   teammate (healthy)   -> you reel yourself to them
//   teammate (stuck: ragdolled, hanging or down) -> you HAUL them to you (they get a small stamina boost)
// 5 s recharge, 8 stamina. Reel speed is capped at 18 m/s so the single-player integrity monitor never sees an impossible move.
const Claw=(()=>{
 const C={st:null,pull:null,cd:0,reel:false,RANGE:42,CD:5};
 const kindIdx=()=>KINDS.findIndex(k=>k.n==='Rescue Claw'),has=()=>P.bag.includes(kindIdx());
 let line=null,head=null;const remote=new Map(),rl=new Map();
 // the string is a thin tan cylinder stretched between two points (visible in any light; a 1px Line or a metal material renders black here because the game has no environment map)
 const CORD={},UPV=V(0,1,0),_cd=V();
 const mkLine=()=>{const l=new THREE.Mesh(CORD.g||(CORD.g=new THREE.CylinderGeometry(1,1,1,6,1,true)),CORD.m||(CORD.m=new THREE.MeshStandardMaterial({color:0xe2cf93,emissive:0x6a5a2c,roughness:.9,metalness:0})));l.frustumCulled=false;l.visible=false;scene.add(l);return l};
 const setLine=(l,a,b)=>{_cd.copy(b).sub(a);const len=_cd.length()||.001;l.position.copy(a).addScaledVector(_cd,.5);l.scale.set(.03,len,.03);l.quaternion.setFromUnitVectors(UPV,_cd.multiplyScalar(1/len));l.visible=true};
 function mk(){if(line)return;line=mkLine();head=new THREE.Group();
  const M=new THREE.MeshStandardMaterial({color:0xcfd8e4,emissive:0x3a4558,metalness:0,roughness:.45,flatShading:true});   // not metallic: metal renders black without an env map
  head.add(new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),M));
  for(let i=0;i<3;i++){const pr=new THREE.Group();pr.rotation.z=i*2.094;const c=new THREE.Mesh(new THREE.ConeGeometry(.05,.42,5).rotateX(Math.PI/2),M);c.position.set(0,.13,.2);c.rotation.x=-.3;pr.add(c);head.add(pr)}
  head.visible=false;scene.add(head)}
 const handPos=()=>{camera.updateMatrixWorld();return camera.localToWorld(V(.28,-.25,-.5))};
 const peerOf=id=>peers.get(id);
 const peerPt=(id,up)=>{const p=peerOf(id);return p?p.g.position.clone().setY(p.g.position.y+up):null};
 function hide(){if(line)line.visible=false;if(head)head.visible=false}
 function end(){C.st=null;C.reel=false;hide()}
 // each launch costs one of the claw's 3 charges. P.uses[slot]==null means a fresh claw (full charges). The last launch uses the claw up.
 function spend(){const ki=kindIdx(),i=P.bag.indexOf(ki);if(i<0)return 0;const max=KINDS[ki].uses||3,left=(P.uses[i]==null?max:P.uses[i])-1;
  if(left>0)P.uses[i]=left;else{P.bag[i]=null;P.uses[i]=null}
  invDirty=true;Evt.emit('item',{act:'use',name:'Rescue Claw'});return Math.max(0,left)}
 C.fire=()=>{
  if(!P.on||P.rag||P.down||P.mantle||P.use||C.st)return;
  if(!has()){msg('You need a Rescue claw',1.4);return}
  if(C.cd>0){msg('Claw recharging ('+Math.ceil(C.cd)+' s)',1);return}
  if(P.st<10){msg('Too tired to fire the claw',1.4);return}
  const o=P.p.clone(),d=look(P.yaw,P.pitch),h=march(o,d,C.RANGE);
  let fr=null,ft=1e9;
  for(const [id,p] of peers){const c=p.g.position.clone();c.y+=1;const t=c.clone().sub(o).dot(d);if(t<1||t>C.RANGE)continue;if(c.distanceTo(o.clone().addScaledVector(d,t))<1.3&&t<ft){ft=t;fr={id,p,t}}}
  if(fr&&h&&h.pt&&h.pt.distanceTo(o)<fr.t-.5)fr=null;
  if(!fr&&!h){msg('Nothing in range to hook',1.2);return}
  const need=!!(fr&&(fr.p.r||fr.p.dn||(fr.p.h&&(fr.p.h[0]||fr.p.h[1]))));
  mk();P.st-=8;C.cd=C.CD;const left=spend();
  const hand=handPos(),n=!fr&&h&&h.n?h.n.clone():null,pt=fr?peerPt(fr.id,1):h.pt.clone();
  C.st={phase:'fly',t:0,kind:fr?(need?'haul':'friend'):'wall',id:fr?fr.id:null,pt,n,tp:n?pt.clone().addScaledVector(n,.85).add(V(0,.1,0)):null,pos:hand.clone(),stuck:0,name:fr?fr.p.n:''};
  if(Net.open)Net.send({t:'x',k:'claw',a:'hook',p:pt.toArray().map(v=>+v.toFixed(1))});
  msg((need?'Claw away: hauling '+fr.p.n:fr?'Claw away: reeling to '+fr.p.n:'Claw away!')+(left>0?'  ('+left+' use'+(left>1?'s':'')+' left)':'  (that was the last use: the claw is spent)'),1.8);if(typeof thump==='function')thump(300,.06,.2);Evt.emit('claw',{kind:C.st.kind})};
 function arrive(){const s=C.st;
  if(s.kind==='haul'){if(Net.open)Net.send({t:'x',k:'claw',a:'haul',to:s.id,p:P.p.toArray().map(v=>+v.toFixed(1))});s.phase='wait';s.t=0;msg('Hauling '+s.name+'\u2026',1.4);return}
  s.phase='reel';s.t=0;s.stuck=0;C.reel=true;P.hand=[null,null];P.handLost=[0,0];P.v.set(0,0,0);P.regrab=.4;P.mantle=null;msg(s.kind==='friend'?'Reeling in\u2026':'Reeling in\u2026',.8)}
 function finish(blocked){const s=C.st;
  if(s.kind==='wall'&&!blocked&&s.n){
   if(s.n.y>=WALK_NY){const fl=floorAt(P.p.x,P.p.z,P.p.y+1,P.p.y-4);if(fl!==null)P.p.y=fl+EYE+.05;P.v.set(0,0,0);P.groundT=.25;msg('Claw landing',.8)}
   else{const a=s.pt.clone(),b=s.n.clone();P.hand=[{pt:a.clone(),n:b.clone()},{pt:a,n:b}];P.handLost=[0,0];P.grip=true;P.wn.copy(b);P.regrab=0;P.v.set(0,0,0);msg('Hooked on!',.8)}}
  else{P.v.set(0,0,0);if(!blocked&&s.kind==='friend')msg('Reached '+s.name,.8)}
  end()}
 // called every physics substep while reeling (the player is moved directly, no gravity)
 C.step=sdt=>{try{const s=C.st;if(!s||s.phase!=='reel'){C.reel=false;return}
  s.t+=sdt;P.regrab=Math.max(P.regrab,.3);
  const tp=s.kind==='wall'?s.tp:peerPt(s.id,EYE);if(!tp){end();return}
  const d=tp.clone().sub(P.p),dist=d.length(),stop=s.kind==='wall'?.35:2;
  if(dist<=stop){finish(false);return}
  const speed=Math.min(18,5+s.t*26),stepLen=Math.min(speed*sdt,dist-stop*.5),prev=P.p.clone();
  P.p.addScaledVector(d.multiplyScalar(1/dist),stepLen);P.v.set(0,0,0);resolve(P.p,P.v);
  s.stuck=prev.distanceTo(P.p)<stepLen*.3?s.stuck+sdt:0;
  if(s.stuck>.35||s.t>3.4)finish(true)}catch(e){console.warn('[claw step]',e);end()}};
 // a teammate's claw is hauling ME: fly toward them (called every physics substep)
 C.pullStep=sdt=>{const pl=C.pull;pl.t+=sdt;const tg=peerPt(pl.from,EYE)||pl.to,d=tg.clone().sub(P.p),dist=d.length();
  if(dist<2.2||pl.t>3.2){C.pull=null;P.v.multiplyScalar(.25);return}
  d.multiplyScalar(Math.min(14,4+pl.t*14)/dist);d.y+=2;P.v.lerp(d,Math.min(1,10*sdt));P.hand=[null,null];P.handLost=[0,0];P.regrab=Math.max(P.regrab,.3)};
 C.recv=m=>{if(m.a==='hook'&&m.p)remote.set(m.id,{pt:V(...m.p),t:0});
  else if(m.a==='haul'&&m.to===Net.myId&&m.p){if(P.rag&&typeof getUp==='function')getUp();C.pull={from:m.id,to:V(...m.p),t:0};P.st=Math.min(P.stMax,P.st+10);msg('Hauled in by a teammate!',1.5);Evt.emit('hauled',{})}};
 C.frame=dt=>{C.cd=Math.max(0,C.cd-dt);
  const s=C.st;
  if(s&&(P.rag||P.down||!P.on)){end()}
  else if(s){s.t+=s.phase==='reel'?0:dt;const hand=handPos();
   if(s.phase==='fly'){const tgt=s.kind==='wall'?s.pt:(peerPt(s.id,1)||s.pt),d=tgt.clone().sub(s.pos),dist=d.length(),mv=80*dt;
    if(dist<=mv+.3||s.t>1.4){s.pos.copy(tgt);arrive()}else s.pos.addScaledVector(d,mv/dist)}
   else if(s.phase==='wait'&&s.t>1.8){end();return}
   if(C.st){const tip=s.phase==='reel'?(s.kind==='wall'?s.pt:(peerPt(s.id,1)||s.pt)):(s.phase==='wait'?(peerPt(s.id,1)||s.pos):s.pos);
    setLine(line,hand,tip);head.visible=true;head.position.copy(tip);head.lookAt(tip.x+(tip.x-hand.x),tip.y+(tip.y-hand.y),tip.z+(tip.z-hand.z))}}
  // other players' claws (visual only)
  for(const [id,r] of remote){r.t+=dt;const peer=peerOf(id);let ln=rl.get(id);if(!ln){ln=mkLine();rl.set(id,ln)}
   if(r.t>2.4||!peer){ln.visible=false;remote.delete(id);continue}setLine(ln,peer.g.position.clone().setY(peer.g.position.y+1.3),r.pt)}};
 C.safe=dt=>{try{C.frame(dt)}catch(e){console.warn('[claw]',e);C.st=null;C.reel=false;C.pull=null;hide()}};
 addEventListener('keydown',e=>{if(!e.repeat&&K&&e.code===K.claw){try{C.fire()}catch(er){console.warn('[claw fire]',er)}}});
 return C})();
const Ctx={placeFire,spawnFlare,hearWhistle,THREE,V,P,S,K,keys,scene,camera,renderer,peers,items,FIRES,CAMPS,KINDS,SPAWN,floorAt,sdf,grad,march,nrm,biomeAt,EYE,msg,wallBasis,look,getUp,arms,makeHiker,mkItem,mkCase,pickKind,startRag,respawn,show,dirty:()=>{invDirty=true},world:worldGroup,
 get SURF(){return SURF},get rp(){return rp},get PEAK(){return PEAK},get PX(){return PX},get PZ(){return PZ},get SPAWN_R(){return SPAWN_R},get post(){return post},
 get menuBase(){return{pos:V(SPAWN.x-48,SPAWN.y+8,SPAWN.z+6),look:V(PX+6,SPAWN.y+(PEAK-SPAWN.y)*.42,PZ+8)}}};
if(typeof Peak!=='undefined')Peak.install(Ctx);   // v2.12: PEAK's extra items (appended to KINDS) and model hooks
Evt.on('slip',()=>{P.slipT=1});
// per-level modules rebuild whatever depends on the mountain when a level is ready (they add world objects to worldGroup, so clearWorld() disposes them)
function initMods(){Sys.run('life-init',()=>{Life.hazard=Mod.rough();Life.init()});Sys.run('exp-init',()=>Exped.init());Sys.run('gear-init',()=>Gear.init());Exped.selChall=Store.get('chall',[])}
tick();
// one summit: at the top fire the fog rolls in, the next mountain is built behind it, and the fog clears to reveal it (the host leads in multiplayer)
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function fogSwap(job){if(swapping||LV.busy)return;swapping=true;const mist=$('mist');fogTo=14;mist.style.transition='opacity 3s ease-in';mist.style.opacity=1;await sleep(3100);
 let ok=false;try{ok=await job()}catch(e){console.error(e)}
 Gfx.fogBoost=ok?14:1;fogTo=1;mist.style.transition='opacity 7s ease-out';mist.style.opacity=0;swapping=false}
// ===== SUMMIT BEACON: nobody is teleported when they reach the top. The whole team gathers at the unlit fire, then one of them lights it. =====
// Lighting makes the mist roll in around the summit, the next mountain is built behind it, and the mist clears with that mountain in front of you.
var Summit={lighting:false,hintT:0,R:11,
 fire(){return SUMFIRE},
 reset(){this.lighting=false;this.hintT=0},
 // me + every connected teammate: are they all standing around the fire? (a knocked-out teammate does not hold the team up)
 status(){const f=SUMFIRE;if(!f)return{here:0,total:1,ok:false};const near=(x,y,z)=>Math.hypot(x-f.pos.x,z-f.pos.z)<this.R&&Math.abs(y-f.pos.y)<7;
  let total=1,here=near(P.p.x,P.p.y-EYE,P.p.z)?1:0;for(const p of peers.values()){if(p.dn)continue;total++;const q=p.g.position;if(near(q.x,q.y,q.z))here++}
  if(typeof Wit!=='undefined'&&Wit.over())return{here,total:here,ok:true};   // Whatever It Takes: once the race is over nobody has to wait for stragglers
  return{here,total,ok:here===total}},
 canLight(){return !!SUMFIRE&&!!SUMFIRE.cold&&!this.lighting&&!swapping&&!LV.busy&&LV.id<LEVELS.length},
 tick(dt){if(!this.canLight())return;const f=SUMFIRE;if(f.pos.distanceToSquared(P.p)>14*14||msgT>0)return;this.hintT-=dt;if(this.hintT>0)return;this.hintT=.2;
  const s=this.status();msg(s.ok?`${keyName(K.pickup)}: light the summit fire to continue`:`Wait for the whole team at the top (${s.here}/${s.total})`,.4)},
 tryLight(){if(!this.canLight())return false;const f=SUMFIRE;if(f.pos.distanceToSquared(P.p)>4.2*4.2||P.rag||P.hand[0]||P.hand[1])return false;
  const s=this.status();if(!s.ok){msg(`Everyone has to be at the top first (${s.here}/${s.total})`,2.4);return true}
  if(Net.role==='guest'){Net.send({t:'x',k:'sumask'});msg('Lighting the summit fire…',2);return true}
  this.start();return true},
 // host / single player: light it for everyone, give the flames a moment, then build the next mountain
 start(){if(!this.canLight())return;this.lighting=true;if(Net.role==='host')Net.send({t:'x',k:'sumlit'});this.ignite();setTimeout(()=>{if(LV.id<LEVELS.length)advanceCampaign()},2800)},
 ignite(){const f=SUMFIRE;if(!f||!f.cold)return;f.cold=false;f.flames.forEach(m=>{m.visible=true});f.sparks.visible=true;this.lighting=true;
  try{if(typeof Sfx!=='undefined'){if(Sfx.emitter)Sfx.emitter('fire'+FIRES.indexOf(f),f.pos,'fire',60);Sfx.thump(110,.4,.5)}}catch(e){}
  msg('The summit fire is lit!',3)},
 recv(m){if(m.k==='sumask'){if(Net.role!=='host'||!this.canLight())return;const s=this.status();if(s.ok)this.start();else Net.send({t:'x',k:'sumno',h:s.here,n:s.total})}
  else if(m.k==='sumlit'){if(Net.role==='guest')this.ignite()}
  else if(m.k==='sumno'){if(Net.role==='guest')msg(`Everyone has to be at the top first (${m.h}/${m.n})`,2.4)}}};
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
