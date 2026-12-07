// ===== levels.js - the six Summit Scouts expeditions. Each level = its own heightfield logic, carved features, rock tables, palette & atmosphere. =====
// (helpers shared by levels)
const LEVELS=[];
// ---- walking trails ----
// This is a climbing game, so the walking trails (a carved ramp, gravel/trodden paint, cleared headroom and bridges all the way up the mountain) are OFF.
// Set a level to true to bring its original trail back exactly as it was. (Level 2's canyons are geography, not a trail, and stay either way.)
const TRAILS={1:false,2:false,3:false,4:false,5:false};
const smoothPoly=(pts,sub=6)=>{const out=[];for(let i=0;i<pts.length-1;i++){const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
  for(let k=0;k<sub;k++){const t=k/sub,t2=t*t,t3=t2*t,f=(a,b,c,d)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);out.push([f(p0[0],p1[0],p2[0],p3[0]),f(p0[1],p1[1],p2[1],p3[1])])}}
  out.push(pts[pts.length-1].slice());return out};
// a route: smooth polyline + height ramp. at(t) -> [x,z]; dist(x,z) -> [d,t]
function makeRoute(pts,y0,y1,pw=1){const P=smoothPoly(pts,8),ls=[0];for(let i=1;i<P.length;i++)ls.push(ls[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const tot=ls[ls.length-1];
 const R={P,len:tot,y0,y1,arr:null,y:t=>{t=Math.max(0,Math.min(1,t));if(R.arr){const f=t*(R.arr.length-1),i=Math.floor(f),k=f-i;return R.arr[i]+((R.arr[Math.min(i+1,R.arr.length-1)])-R.arr[i])*k}return y0+(y1-y0)*Math.pow(t,pw)},
  // bake: floor height follows the ramp but never rises above cap(x,z) (e.g. the terrain), kept monotonic by a suffix-min so the route only climbs
  bake(cap){const n=Math.ceil(tot),a=[];for(let i=0;i<=n;i++){const t=i/n,[x,z]=R.at(t);a.push(Math.min(y0+(y1-y0)*Math.pow(t,pw),cap(x,z)))}for(let i=n-1;i>=0;i--)a[i]=Math.min(a[i],a[i+1]);R.arr=a},
  };Object.assign(R,{at(t){const s=t*tot;let i=1;while(i<ls.length-1&&ls[i]<s)i++;const k=(s-ls[i-1])/((ls[i]-ls[i-1])||1);return[P[i-1][0]+(P[i][0]-P[i-1][0])*k,P[i-1][1]+(P[i][1]-P[i-1][1])*k]},
  dist(x,z){const r=W.poly(x,z,P);return[r[0],r[1]]}});return R}
// route carved into a heightfield: cuts where terrain is above the trail, fills small dips, leaves big gaps (-> bridges)
function routeCarve(h0,x,z,R,core,blend){const[d,t]=R.dist(x,z);if(d>blend)return h0;const hr=R.y(t),w=1-ssm(core,blend,d),diff=hr-h0;
 if(diff<=0)return h0+(hr-h0)*w;if(diff<4)return h0+diff*w*(1-ssm(2,4,diff));return h0}
// Final route pass (run from a level's post hook, AFTER all rock passes): guarantees headroom along the route, then bridges every gap.
// Returns {bridges, cleared, blocked}. Feature records: {k:'bridge',a,b,len}.
function finishRoute(W,R,o={}){const hd=o.head||3.1,N=Math.ceil(R.len),spans=[];let g0=-1,cleared=0;
 const pass=()=>{for(let i=0;i<=N;i++){const t=i/N,[x,z]=R.at(t),hr=R.y(t);if(W.sdf(x,hr+1.2,z)<1.5||W.sdf(x,hr+2.3,z)<.9){W.ball(x,hr+2.2,z,hd);cleared++}}};
 pass();
 for(let i=0;i<=N;i++){const t=i/N,[x,z]=R.at(t),hr=R.y(t),f=W.floorAt(x,z,hr+2.4,hr-9),ok=f!==null&&Math.abs(f-hr)<2.4;
  if(!ok){if(g0<0)g0=Math.max(0,i-1)}else if(g0>=0){spans.push([g0,i]);g0=-1}}
 if(g0>=0)spans.push([g0,N]);
 let nb=0;for(const[a0,b0] of spans){const a=Math.max(0,a0-1),b=Math.min(N,b0+1),pts=[];
  const stp=Math.max(1,Math.min(3,(b-a)/4));for(let i=a;i<b+stp*.5;i+=stp){const ii=Math.min(i,b),t=ii/N,p=R.at(t);pts.push([p[0],R.y(t),p[1]])}
  let len=0;for(let k=1;k<pts.length;k++){W.plank(pts[k-1],pts[k],o.bw||2.4);len+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][2]-pts[k-1][2])}
  for(const E of [pts[0],pts[pts.length-1]]){const f=W.floorAt(E[0],E[2],E[1]+2.4,E[1]-40);if(f!==null&&f<E[1]-.4){const top=E[1]-.8;W.slab(E[0],(f-1.5+top)/2,E[2],1.5,(top-f+1.5)/2,1.5,0,.6)}}   // piers: anchor both ends to the ground
  if(len>4){W.feat({k:'bridge',a:pts[0],b:pts[pts.length-1],pts,len});nb++}}
 return{bridges:nb,cleared,spans:spans.length}}
// Level 5 only: with no trail the lava rift still splits the whole plain from the cone, so bridge it where the old route used to cross. Everything else is left to climb.
function riftBridges(W,R,inGap,bw){const N=Math.ceil(R.len),spans=[];let s0=-1;
 for(let i=0;i<=N;i++){const p=R.at(i/N),g=inGap(p[0],p[1]);if(g){if(s0<0)s0=i}else if(s0>=0){spans.push([s0,i-1]);s0=-1}}if(s0>=0)spans.push([s0,N]);
 for(const[a0,b0] of spans){const A=R.at(Math.max(0,a0-5)/N),B=R.at(Math.min(N,b0+5)/N),ya=W.hAt(A[0],A[1])+.3,yb=W.hAt(B[0],B[1])+.3,len=Math.hypot(B[0]-A[0],B[1]-A[1]),n=Math.max(2,Math.round(len/3)),pts=[];
  for(let k=0;k<=n;k++){const t=k/n;pts.push([A[0]+(B[0]-A[0])*t,ya+(yb-ya)*t,A[1]+(B[1]-A[1])*t])}
  for(let k=1;k<pts.length;k++)W.plank(pts[k-1],pts[k],bw);
  for(const E of [pts[0],pts[pts.length-1]]){const f=W.floorAt(E[0],E[2],E[1]+2.4,E[1]-40);if(f!==null&&f<E[1]-.4){const top=E[1]-.8;W.slab(E[0],(f-1.5+top)/2,E[2],1.5,(top-f+1.5)/2,1.5,0,.6)}}   // piers: anchor both ends
  W.feat({k:'bridge',a:pts[0],b:pts[pts.length-1],pts,len})}}
// ===================== LEVEL 1 - THE GREEN HIGHLANDS =====================
// Geography: a ridge-and-valley massif (not a cone). Four spurs radiate from the summit crest (West Shoulder, East Buttress, South Ridge, North Wall),
// a twin tooth stands off to the north-west across a col, and cliff bands wander across every spur. A switch-backing HIGHLAND TRAIL spiral-climbs the
// whole massif at ~22 deg (beginner route); where it crosses a ravine it becomes a wooden bridge. Harder routes: the faces, caves with chimney exits, the arch.
(()=>{
const SUM={x:6,z:-34},TOP=190;
const TRAIL=makeRoute([[10,98],[46,72],[80,38],[80,-2],[54,-38],[22,-52],[-12,-60],[-46,-36],[-54,0],[-30,24],[4,12],[14,-16]],8,172,1);
const SPURS=[
 {p:[[6,-70],[6,-34],[16,-6]],H0:132,H1:111,w0:36,w1:34},                                  // summit crest, N-S
 {p:[[6,-34],[-30,-22],[-62,12],[-80,56]],H0:130,H1:38,w0:34,w1:44,pw:1.1},               // West Shoulder
 {p:[[10,-32],[46,-36],[84,-12],[104,34]],H0:123,H1:44,w0:30,w1:42,pw:1.1},               // East Buttress
 {p:[[12,-8],[24,26],[30,62],[22,94]],H0:111,H1:12,w0:38,w1:46,pw:.95},                   // South Ridge
 {p:[[6,-40],[-6,-72],[-32,-98]],H0:124,H1:52,w0:30,w1:40},                                // North Wall
 {p:[[-50,-60],[-44,-38]],H0:111,H1:81,w0:24,w1:26,sh:1.0}];                                      // Twin Tooth
const LAKES=[{x:-64,z:68,r:25,y:5.2}];
function ground(x,z){const r=Math.hypot(x,z+4),rim=ssm(112,138,r);return 8+W.fbm(x,z,.012,3,5)*3-rim*6}
function base(x0,z0){const x=x0+W.fbm(x0,z0,.014,2,21)*15,z=z0+W.fbm(x0,z0,.014,2,22)*15;let m=0;for(const s of SPURS){const v=W.spur(x,z,s.p,s.H0,s.H1,s.w0,s.w1,s.pw||1,s.sh||1.5);m=m>0?W.smax(m,v,26):v}
 // broad grassy foothill skirt: gentle slopes that spread the massif out and give the lower mountain real volume
 const sd=Math.hypot((x-4)*.9,(z+16)*1.05),skirt=46*Math.pow(ssm(132,22,sd+W.fbm(x,z,.02,2,12)*16),1.5);
 const g=ground(x,z)+skirt,det=(W.ridge(x,z,.03,3)*.7+W.ridge(x,z,.09,4)*.3)*Math.min(1,m/60);
 return g+m*(.84+.16*W.n2(x,z,6,.02))+det*18*ssm(15,80,m)+W.ridge(x,z,.055,7)*24*ssm(70,125,m)*(.5+.5*W.n2(x,z,9,.03))}
function height(x,z){let h=base(x,z);
 // wandering cliff bands on the rocky upper massif, none on the lower grass; band strength drops near the trail so it stays a smooth walkable ramp
 const rock=ssm(62,118,h)*(.5+.5*W.n2(x,z,9,.025));
 h=W.terrace(h,x,z,24,.2,rock,.12,2);
 if(TRAILS[1])h=routeCarve(h,x,z,TRAIL,3.2,9.5);
 for(const L of LAKES){const d=Math.hypot(x-L.x,z-L.z)+W.fbm(x,z,.07,2,8)*5;if(d<L.r*1.9){const fl=L.y-3.4+(3.4+1.4)*ssm(L.r*.5,L.r*1.15,d);h=h+(Math.min(h,fl)-h)*(1-ssm(L.r*1.15,L.r*1.9,d))}}
 return h}
const camp=t=>{const[x,z]=TRAIL.at(t);return Object.assign({x,z,r:13,camp:true,id:'camp'+t},TRAILS[1]?{y:TRAIL.y(t)+.2}:{})};   // no trail: the camp levels itself into whatever the mountain is there
const L1={id:1,name:'The Green Highlands',sub:'Expedition 1',diff:1,diffName:'Beginner',seed:710201,
 desc:'Grassy ridges, pine forest and tarns under a golden sky. There is no easy way up: every metre is climbed, over faces, chimneys, caves and ledges, from the meadows to the summit.',
 bands:[{n:'Meadows',y0:-99,te:100},{n:'Pine Forest',y0:46,te:92},{n:'Alpine Meadow',y0:100,te:68},{n:'Summit Crags',y0:150,te:42}],
 height,trail:TRAILS[1]?TRAIL:null,lakes:LAKES,
 shelves:[{id:'spawn',x:-8,z:108,r:16,y:7.4},camp(.26),camp(.55),camp(.80)],
 spawn:{x:-8,z:106},summit:{x:SUM.x,z:SUM.z,r:34},passMinY:10,
 noise:{amp:1,ovh:1,rough:1},flatTop:{area:1500},
 macro:[{id:'chunkC',n:[10,14,14,10]},{id:'chunkS',n:[8,8,6,3]},{id:'boulder',n:[22,14,7,2]},{id:'buttress',n:[4,3,2,0]},{id:'bigRoof',n:[0,2,4,3]},{id:'arch',n:[0,3,3,1],sp:30},
  {id:'shard',n:[0,0,4,5]},{id:'nose',n:[5,6,5,3]},{id:'chasm',n:[3,2,1,0]}],
 medium:[{id:'ledge',n:[10,12,10,6]},{id:'ramp',n:[3,5,4,2]},{id:'roof',n:[4,5,4,2]},{id:'alcove',n:[10,8,5,2]},{id:'rockpile',n:[12,8,4,2]}],
 micro:[{id:'nubNear',n:[22,22,14,8]}],

 // authored features: clear the trail, tunnel it through rock, bridge it over ravines
 carve(W){if(TRAILS[1])for(let i=0;i<=Math.ceil(TRAIL.len);i+=7){const[x,z]=TRAIL.at(i/Math.ceil(TRAIL.len));W.KEEPADD({x,z,r:6.5,fixed:true})}},   // rock passes keep clear of the trail
 post(W){  W.caves(4,{y0:22,y1:165,id:'c1',len:18});W.falls(3,{y0:50,y1:150,id:'f1',minDrop:16});W.ledgeBadges(3,60,185);
  if(TRAILS[1]){const r=finishRoute(W,TRAIL);W.feat({k:'trail',bridges:r.bridges,cleared:r.cleared})}
  for(const L of LAKES)W.feat({k:'lake',x:L.x,z:L.z,y:L.y,r:L.r*1.6})},
 paint(x,y,z,ny,nz,b,out,g){
  const sh0=n=>ssm(.5,.75,n),rock=[.52,.47,.41],dark=[.36,.33,.3],grass=[.3,.52,.2],lush=[.22,.45,.17],alp=[.46,.58,.3],mx=(a,c,t)=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t];
  let c=mx(rock,dark,ssm(.45,.2,Math.abs(Math.sin(y*.55+nz*6)))*.55*(1-ny)*(1-sh0(ny)));                       // geological layers on the faces
  const grassy=mx(lush,grass,ssm(20,70,y)),grassy2=mx(grassy,alp,ssm(90,150,y)),sh=ssm(.36,.6,ny+(nz-.5)*.2)*(1-.6*ssm(150,185,y));                  // grass wherever it's gentle enough to hold soil
  c=mx(c,grassy2,sh);
  c=mx(c,[.28,.38,.2],ssm(.55,.2,ny)*ssm(.5,.75,nz)*.5*ssm(160,60,y));                               // moss patches on shaded faces
  if(TRAILS[1]){const[d]=TRAIL.dist(x,z);if(d<4.2&&ny>.75)c=mx(c,[.64,.57,.45],ssm(4.2,2.2,d)*.85)}                  // gravel trail
  if(y>PEAK-12&&ny>.7)c=mx(c,[.93,.95,.97],ssm(PEAK-12,PEAK-4,y)*ssm(.7,.9,ny)*.8);
  if(y<12&&ny>.6)c=mx(c,[.7,.66,.5],ssm(12,6,y)*.6);                                                     // lake shore sand
  if(W.onBridge(x,y,z)){const pl=.5+.5*Math.sin((x+z)*3.1+y*.2);c=[.5+.06*pl,.34+.04*pl,.2+.03*pl]}                                 // timber bridge decks
  return c}};
LEVELS.push(L1);
})();
// ===================== LEVEL 2 - THE RED CANYONS =====================
// Geography: a plateau that climbs north, chopped into sandstone mesas by hard terracing (near-vertical bands), then three winding canyons CARVED DOWN into it:
// the walls start a few metres high at the mouth and reach ~90 m at the head. Canyon floors rise (6 m -> 78 m) and form the walkable main route; a huge butte
// stands at the head for the vertical finish. Stone bridges span the canyons, caves are bored into the walls, arches and pillars crowd the mesas.
(()=>{
const SUM={x:-6,z:-52};
const C1=makeRoute([[0,120],[-24,94],[-6,64],[28,46],[44,16],[22,-12],[-12,-16],[-30,-30]],6,80,1);
const C2=makeRoute([[72,114],[80,72],[64,42],[44,16]],8,62,1);
const C3=makeRoute([[-76,106],[-66,62],[-52,26],[-34,2],[-12,-16]],8,72,1);
const CAN=[[C1,13],[C2,9],[C3,10]];
function plateau(x,z){const zz=z+W.fbm(x,z,.015,2,3)*20,e=ssm(98,-40,zz);return 6+84*e+W.fbm(x,z,.03,3,4)*9*ssm(95,10,zz)}
function hPre(x,z){let h=plateau(x,z);
 const bx=(x-SUM.x+W.fbm(x,z,.02,2,5)*8)/46,bz=(z-SUM.z+W.fbm(x,z,.02,2,6)*8)/38,bd=Math.sqrt(bx*bx+bz*bz);h+=92*ssm(1.02,.7,bd)*(.92+.2*W.n2(x,z,7,.05));
 return W.terrace(h,x,z,27,.09,ssm(14,45,h)*.97,.07,1)}
function height(x,z){let h=hPre(x,z);
 for(const[R,wd] of CAN){const[d,t]=R.dist(x,z);if(d<wd+8){const fl=R.y(t)+(W.fbm(x,z,.06,2,9)*.6),w=1-ssm(wd,wd+5.5,d);h=h+(Math.min(h,fl)-h)*w}}
 const rim=ssm(112,134,Math.max(Math.abs(x),Math.abs(z)));return h+(5-h)*rim}
const camp=(R,t)=>{const[x,z]=R.at(t);return{x,z,y:R.y(t)+.2,r:13,camp:true,id:'camp'+t}};
const dx3=-30-SUM.x,dz3=-30-SUM.z,dl=Math.hypot(dx3,dz3);
const L2={id:2,name:'The Red Canyons',sub:'Expedition 2',diff:2,diffName:'Intermediate',seed:820417,
 desc:'Enormous sandstone cliffs and winding canyons under a blazing dusk. Follow the canyon floor into the heart of the mesas, then face a vertical wall of red rock, with stone bridges, arches and hidden caves along the way.',
 bands:[{n:'Dunes',y0:-99,te:100},{n:'Canyon',y0:34,te:96},{n:'Mesa Top',y0:88,te:84},{n:'Spires',y0:142,te:62}],
 height,route:C1,cap:190,
 init(){for(const[R] of CAN)R.bake((x,z)=>hPre(x,z)-5)},
 shelves:[{id:'spawn',x:0,z:112,r:16,y:6.2},camp(C1,.3),camp(C1,.66),{id:'campHigh',x:SUM.x+dx3/dl*40,z:SUM.z+dz3/dl*33,r:12,camp:true}],
 spawn:{x:0,z:112},summit:{x:SUM.x,z:SUM.z,r:36},passMinY:9,
 noise:{amp:.9,ovh:1.25,rough:1.1},flatTop:{area:1700},
 macro:[{id:'chunkC',n:[6,10,10,8]},{id:'pillarRow',n:[4,6,3,0]},{id:'hoodoo',n:[12,9,7,2]},{id:'butte',n:[6,3,1,0]},{id:'spire',n:[5,6,5,3],maxY:118},{id:'bigArch',n:[1,2,2,1]},{id:'arch',n:[2,3,3,1],sp:26},
  {id:'boulder',n:[14,8,4,0]},{id:'bigRoof',n:[0,3,7,6]},{id:'nose',n:[3,6,6,4]},{id:'chasm',n:[3,2,1,0]}],
 medium:[{id:'ledgeRun',n:[2,18,26,18]},{id:'ledge',n:[8,14,12,8]},{id:'ramp',n:[2,4,4,3]},{id:'roof',n:[4,6,6,3]},{id:'alcove',n:[6,10,8,4]},{id:'rockpile',n:[10,6,3,1]}],
 micro:[{id:'nubNear',n:[16,26,22,12]}],
 carve(W){if(TRAILS[2])for(let i=0;i<=Math.ceil(C1.len);i+=7){const[x,z]=C1.at(i/Math.ceil(C1.len));W.KEEPADD({x,z,r:7,fixed:true})}
  // natural stone bridges: a slab spanning each canyon where the rims are close to the same height
  for(const[R,wd,tt] of [[C1,13,[.34,.7]],[C3,10,[.5]]]){for(const t of tt){const[x,z]=R.at(t),[x2,z2]=R.at(Math.min(1,t+.01)),tx=x2-x,tz=z2-z,tl=Math.hypot(tx,tz)||1,nx=-tz/tl,nz=tx/tl,
    ax=x+nx*(wd+6),az=z+nz*(wd+6),bx=x-nx*(wd+6),bz=z-nz*(wd+6),y=Math.min(W.hAt(ax,az),W.hAt(bx,bz))-.2;
    if(y>R.y(t)+14){W.slab(x,y-1.9,z,wd+9,1.9,3.2,Math.atan2(-nz,nx)*-1+0,1.2);W.feat({k:'natbridge',x,y,z})}}}},
 post(W){  W.caves(5,{y0:20,y1:180,id:'c2',len:20});W.ledgeBadges(4,60,190);if(TRAILS[2]){const r=finishRoute(W,C1);W.feat({k:'trail',bridges:r.bridges,cleared:r.cleared})}},
 paint(x,y,z,ny,nz,b,out,g){const mx=(a,c,t)=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t];
  const L=[[.74,.34,.2],[.88,.52,.3],[.62,.27,.19],[.92,.7,.44],[.55,.24,.18]],q=Math.sin(y*.33+nz*2.6+Math.sin(y*.07)*2),q2=Math.sin(y*.9+x*.02+nz*4);
  let c=mx(L[0],L[1],ssm(-.6,.6,q));c=mx(c,L[2],ssm(.55,1,q2)*.6);c=mx(c,L[3],ssm(.75,1,Math.sin(y*.12+3))*.7);c=mx(c,L[4],ssm(.4,.95,-q)*.5);
  const sand=mx([.9,.72,.46],[.8,.6,.36],nz);c=mx(c,sand,ssm(.5,.82,ny));
  c=mx(c,[.5,.55,.25],ssm(.8,.95,ny)*ssm(.62,.8,nz)*.45*ssm(30,10,Math.abs(y-48)*.3));                         // dry scrub on flat ground
  if(y>PEAK-8&&ny>.75)c=mx(c,[.95,.85,.7],ssm(PEAK-8,PEAK-2,y)*.5);
  if(W.onBridge(x,y,z)){const pl=.5+.5*Math.sin((x+z)*3.1+y*.2);c=[.5+.06*pl,.34+.04*pl,.2+.03*pl]}
  return c}};
LEVELS.push(L2);
})();
// ===================== LEVEL 3 - THE FROZEN PEAKS =====================
// Geography: a summit pyramid with five razor arêtes (triangular spurs + ridged crags), a broad GLACIER valley climbing from the south (the main route; crevasses are carved
// across it and the route bridges them), serac terraces, ice-sheathed faces, ice-falls, caves for shelter. It is cold: the cold bar fills fast away from fires and caves.
(()=>{
const SUM={x:10,z:-42};
const G=makeRoute([[-2,120],[24,98],[30,72],[2,56],[-22,42],[-16,18],[14,6],[28,-8],[10,-18],[-10,-14],[4,-28]],8,122,1);
const SPURS=[
 {p:[[10,-42],[0,-80],[-30,-112]],H0:186,H1:70,w0:30,w1:34,sh:1.0},
 {p:[[10,-42],[50,-54],[92,-30],[112,12]],H0:182,H1:64,w0:30,w1:38,sh:1.0},
 {p:[[10,-42],[-30,-32],[-66,-8],[-92,40]],H0:176,H1:56,w0:30,w1:38,sh:1.0},
 {p:[[10,-42],[44,-6],[62,40],[58,88]],H0:150,H1:38,w0:34,w1:44,sh:1.1},
 {p:[[10,-42],[-14,-2],[-36,40],[-44,88]],H0:150,H1:34,w0:34,w1:44,sh:1.1}];
function base(x0,z0){const x=x0+W.fbm(x0,z0,.013,2,31)*14,z=z0+W.fbm(x0,z0,.013,2,32)*14;let m=0;for(const s of SPURS){const v=W.spur(x,z,s.p,s.H0,s.H1,s.w0,s.w1,1.0,s.sh);m=m>0?W.smax(m,v,22):v}
 const rim=ssm(114,138,Math.hypot(x0,z0+8));
 return 8+W.fbm(x,z,.012,3,5)*3+m*.82+W.ridge(x,z,.05,7)*40*ssm(50,140,m)*(.55+.45*W.n2(x,z,9,.03))+W.ridge(x,z,.12,8)*8*ssm(30,100,m)-rim*6}
function hPre(x,z){let h=base(x,z);return W.terrace(h,x,z,32,.3,ssm(30,100,h)*.4,.08,3)}
function height(x,z){return TRAILS[3]?routeCarve(hPre(x,z),x,z,G,9,24):hPre(x,z)}
const camp=t=>{const[x,z]=G.at(t);return Object.assign({x,z,r:13,camp:true,id:'camp'+t},TRAILS[3]?{y:G.y(t)+.2}:{})};
const L3={id:3,name:'The Frozen Peaks',sub:'Expedition 3',diff:3,diffName:'Hard',seed:930551,
 desc:'Razor ridges, glaciers and ice-sheathed walls under a cold blue dusk. Cross the crevassed glacier, shelter in ice caves and fight the cold; the summit is the highest point yet.',
 bands:[{n:'Glacier Foot',y0:-99,te:62},{n:'Ice Fall',y0:52,te:42},{n:'Frozen Ridge',y0:108,te:30},{n:'Death Zone',y0:158,te:20}],
 height,route:G,cap:204,restGap:8,
 shelves:[{id:'spawn',x:-2,z:112,r:16,y:7.6},camp(.3),camp(.62),camp(.86)],
 spawn:{x:-2,z:112},summit:{x:SUM.x,z:SUM.z,r:36},passMinY:10,
 noise:{amp:1.1,ovh:1.1,rough:1},flatTop:{area:600},
 init(){G.bake((x,z)=>hPre(x,z)+1.5)},
 macro:[{id:'chunkC',n:[6,10,12,10]},{id:'boulder',n:[10,6,3,0]},{id:'crevasse',n:[10,12,5,0],sp:22},{id:'shard',n:[0,6,8,6]},{id:'spire',n:[2,4,6,5],maxY:118},{id:'bigRoof',n:[0,3,6,6]},{id:'nose',n:[3,6,6,5]},{id:'arch',n:[0,2,3,1],sp:30},{id:'chasm',n:[2,2,1,0]}],
 medium:[{id:'ledge',n:[8,12,12,8]},{id:'ramp',n:[2,4,4,3]},{id:'roof',n:[4,6,6,4]},{id:'alcove',n:[8,10,6,3]},{id:'rockpile',n:[8,6,3,1]}],
 micro:[{id:'nubNear',n:[18,24,20,12]}],
 carve(W){if(TRAILS[3])for(let i=0;i<=Math.ceil(G.len);i+=7){const[x,z]=G.at(i/Math.ceil(G.len));W.KEEPADD({x,z,r:7,fixed:true})}},
 post(W){  W.caves(5,{y0:30,y1:170,id:'c3',len:20});W.falls(3,{y0:55,y1:175,id:'f3',kind:'ice',minDrop:18});W.ledgeBadges(4,70,200);
  if(TRAILS[3]){const r=finishRoute(W,G,{bw:3});W.feat({k:'trail',bridges:r.bridges,cleared:r.cleared})}},
 paint(x,y,z,ny,nz,b,out,g){const mx=(a,c,t)=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t];
  const slate=mx([.3,.33,.4],[.42,.45,.52],nz),snow=mx([.92,.95,.99],[.84,.9,.98],nz*.8),ice=mx([.55,.78,.93],[.7,.88,.98],nz);
  let c=mx(slate,[.22,.24,.3],ssm(.45,.2,Math.abs(Math.sin(y*.5+nz*5)))*.5*(1-ny));
  const wet=ssm(.3,.75,nz+ (y-80)*.002);c=mx(c,ice,wet*ssm(.25,.65,ny)*(1-ssm(.7,.95,ny))*ssm(30,70,y)*.8);      // verglas on the steep faces
  c=mx(c,snow,ssm(.5,.78,ny+(nz-.5)*.2));                                                                          // snow on everything that holds it
  c=mx(c,ice,ssm(-.1,-.5,ny)*.8);                                                                                 // icicle-blue undersides / cave ceilings
  if(TRAILS[3]){const[d]=G.dist(x,z);if(d<14&&ny>.8)c=mx(c,[.8,.9,.98],ssm(14,6,d)*.5)}
  if(W.onBridge(x,y,z))c=mx([.85,.92,.98],[.6,.8,.95],.5+.5*Math.sin((x+z)*2.2));                                  // snow-and-ice bridges
  return c}};
LEVELS.push(L3);
})();
// ===================== LEVEL 4 - THE DARK FOREST =====================
// Geography: a concave forested dome cut by a web of deep ravines, mossy cliff bands, and ~two dozen GIANT TREES (trunk + root flare + boughs are part of the
// climbable rock field, so you really climb around them). Fallen logs span the ravines, waterfalls spill off the mossy bands, caves honeycomb the dome.
// The main route is a faint game trail that spirals the dome; where it crosses a ravine the trail becomes a log bridge. Mist fills the valleys.
(()=>{
const C={x:-14,z:-34};let TREES=[];
const pts=[];for(let k=0;k<=14;k++){const th=1.5708-k*.46,r=142-k*8.6;pts.push([C.x+Math.cos(th)*r,C.z+Math.sin(th)*r])}
const T=makeRoute(pts,8,132,1);
function dome(x0,z0){const x=x0+W.fbm(x0,z0,.012,2,41)*16,z=z0+W.fbm(x0,z0,.012,2,42)*16,d=Math.hypot(x-C.x,(z-C.z)*1.05),u=Math.max(0,1-d/112);
 return 9+W.fbm(x,z,.015,3,5)*4+176*Math.pow(u,1.45)+W.ridge(x,z,.05,7)*16*ssm(15,110,176*Math.pow(u,1.45))-ssm(112,138,Math.hypot(x0,z0+10))*5}
function hSmooth(x,z){const h=dome(x,z);return W.terrace(h,x,z,22,.17,ssm(46,100,h)*.85,.1,4)}
function height(x,z){let h=hSmooth(x,z);
 const rv=W.ridge(x,z,.021,40),dp=ssm(.84,.965,rv)*ssm(26,70,h);                                    // ravines: only on the dome, deepest high up
 h-=dp*(38+W.fbm(x,z,.06,2,9)*6);
 return TRAILS[4]?routeCarve(h,x,z,T,2.6,7.5):h}
const camp=t=>{const[x,z]=T.at(t);return Object.assign({x,z,r:12,camp:true,id:'camp'+t},TRAILS[4]?{y:T.y(t)+.2}:{})};
function giantTree(x,z,y0,h,r,u){W.column(x,z,y0-2,y0+h,r);
 for(let k=0;k<4;k++){const a=u[k]*6.28+k*1.57;W.slab(x+Math.cos(a)*r*1.1,y0+1.4,z+Math.sin(a)*r*1.1,r*1.5,1.7,1.2,a,.9)}                    // buttress roots
 for(let yb=y0+13+u[4]*5,k=0;yb<y0+h-8;yb+=12+u[5]*4,k++){const a=u[(k+2)%10]*6.28+k*2.4,L=5.5+u[(k+3)%10]*3.5;W.slab(x+Math.cos(a)*(r+L*.8),yb,z+Math.sin(a)*(r+L*.8),L,.85,1.5,a,.7,(u[(k+5)%10]-.5)*.2)}  // boughs = ledges
 TREES.push({x,z,y:y0,h,r});W.feat({k:'gtree',x,y:y0,z,h,r})}
const L4={id:4,name:'The Dark Forest',sub:'Expedition 4',diff:3,diffName:'Hard',seed:441907,
 desc:'Colossal trees, moss-choked cliffs and mist-filled ravines. Climb the moss-choked cliff bands between the giant trees, cross fallen-log bridges, explore the caves beneath the roots, and break out above the canopy.',
 bands:[{n:'Forest Floor',y0:-99,te:84},{n:'Giant Trees',y0:44,te:72},{n:'Moss Cliffs',y0:98,te:60},{n:'Canopy Crown',y0:148,te:48}],
 height,route:T,cap:196,
 init(){TREES=[];T.bake((x,z)=>hSmooth(x,z)+1)},
 shelves:[{id:'spawn',x:pts[0][0],z:pts[0][1]-4,r:16,y:8.4},camp(.3),camp(.58),camp(.84)],
 spawn:{x:pts[0][0],z:pts[0][1]-4},summit:{x:C.x,z:C.z,r:34},passMinY:10,
 noise:{amp:1,ovh:1.15,rough:1.05},flatTop:{area:800},
 macro:[{id:'chunkC',n:[10,16,14,8]},{id:'chunkS',n:[10,10,6,2]},{id:'boulder',n:[30,18,8,2]},{id:'buttress',n:[6,4,2,0]},{id:'bigRoof',n:[0,3,5,4]},{id:'nose',n:[5,7,6,3]},{id:'chasm',n:[3,3,2,0]},{id:'arch',n:[1,3,3,1],sp:30}],
 medium:[{id:'ledge',n:[10,14,12,6]},{id:'ramp',n:[3,5,4,2]},{id:'roof',n:[5,7,5,3]},{id:'alcove',n:[10,10,6,3]},{id:'rockpile',n:[14,10,5,2]}],
 micro:[{id:'nubNear',n:[22,26,18,10]}],
 carve(W){if(TRAILS[4])for(let i=0;i<=Math.ceil(T.len);i+=6){const[x,z]=T.at(i/Math.ceil(T.len));W.KEEPADD({x,z,r:7,fixed:true})}},
 post(W){  // giant trees: spread over the forested treads (kept 13 m off the trail when there is one)
  {const gh=mix32(WORLD_SEED,hs('gtree')),pool=W.SP().filter(p=>p.k===2&&p.y>12&&p.y<150&&p.ny>.88),got=[];const nT=Math.ceil(T.len);
   for(let j=0;j<4000&&got.length<26&&pool.length;j++){const u=U(gh,j),p=pool[Math.floor(u[0]*pool.length)%pool.length];if(got.some(q=>(q.x-p.x)**2+(q.z-p.z)**2<26*26))continue;
    let bad=false;if(TRAILS[4])for(let i=0;i<=nT;i+=4){const[x,z]=T.at(i/nT);if((x-p.x)**2+(z-p.z)**2<14*14){bad=true;break}}if(bad)continue;if(!TRAILS[4]&&L4.shelves.some(s=>(s.x-p.x)**2+(s.z-p.z)**2<(s.r+14)**2))continue;   /* no trail: keep trees off the camps and spawn */
    if(Math.hypot(p.x-C.x,p.z-C.z)<44)continue;
    got.push(p);giantTree(p.x,p.z,p.y,Math.min(48+u[1]*58,184-p.y),2.6+u[2]*1.8,u)}}
  // fallen-log bridges across ravines: find ~20 m spans whose ends are level and whose middle is deep
  {const gh=mix32(WORLD_SEED,hs('logs')),logs=[];for(let j=0;j<3000&&logs.length<7;j++){const u=U(gh,j),x=-110+u[0]*220,z=-110+u[1]*220,a=u[2]*3.14,L=9+u[3]*4,ax=x+Math.cos(a)*L,az=z+Math.sin(a)*L,bx=x-Math.cos(a)*L,bz=z-Math.sin(a)*L,ha=W.hAt(ax,az),hb=W.hAt(bx,bz),hm=W.hAt(x,z);
    if(ha<40||Math.abs(ha-hb)>3||hm>Math.min(ha,hb)-12||logs.some(q=>(q.x-x)**2+(q.z-z)**2<40*40))continue;
    const y=Math.min(ha,hb)+.3;W.slab(x,y-1.3,z,L+3,1.5,1.5,a,1.3);logs.push({x,z});W.feat({k:'log',x,y,z,a,L:L+3})}}
  W.caves(6,{y0:25,y1:165,id:'c4',len:22});W.falls(4,{y0:45,y1:170,id:'f4',minDrop:16});W.ledgeBadges(4,50,190);
  if(TRAILS[4]){const r=finishRoute(W,T,{bw:2.6});W.feat({k:'trail',bridges:r.bridges,cleared:r.cleared})}},
 paint(x,y,z,ny,nz,b,out,g){const mx=(a,c,t)=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t];
  for(const t of TREES){const dx=x-t.x,dz=z-t.z;if(dx*dx+dz*dz<(t.r+2.2)**2&&y<t.y+t.h+8){const st=.5+.5*Math.sin(Math.atan2(dz,dx)*9+nz*4+y*.08);return mx([.27,.18,.11],[.4,.28,.17],st*.8)}}   // bark
  const rock=mx([.3,.3,.28],[.2,.22,.2],nz),moss=mx([.16,.3,.12],[.26,.42,.16],nz),floor=mx([.16,.26,.1],[.3,.24,.12],ssm(.35,.65,nz));
  let c=mx(rock,[.14,.16,.14],ssm(.45,.2,Math.abs(Math.sin(y*.5+nz*6)))*.5*(1-ny));
  c=mx(c,moss,ssm(.1,.5,nz*.8+(1-ny)*.35+.15)*ssm(0,.35,ny+.6)*.85);              // moss swallows the faces, darker where wet
  c=mx(c,floor,ssm(.55,.82,ny));
  if(TRAILS[4]){const[d]=T.dist(x,z);if(d<3.4&&ny>.8)c=mx(c,[.34,.26,.17],ssm(3.4,1.6,d)*.8)}     // trodden trail
  if(y>PEAK-10&&ny>.7)c=mx(c,[.5,.6,.4],ssm(PEAK-10,PEAK-3,y)*.4);
  if(W.onBridge(x,y,z)){const pl=.5+.5*Math.sin(Math.atan2(z,x)*30+y*.3);c=[.3+.05*pl,.2+.04*pl,.12+.03*pl]}
  return c}};
LEVELS.push(L4);
})();
// ===================== LEVEL 5 - THE VOLCANIC RIFT =====================
// Geography: black ash plains split by a LAVA RIFT (a deep fissure with a molten river; the route crosses it on bridges), rising to a flat-topped cone, basalt-column fields, lava-lit caves, lava-falls and glowing veins (per-vertex glow). Touching lava hurts a lot.
(()=>{
const C={x:4,z:-34},RIFT=smoothPoly([[-150,58],[-90,44],[-40,62],[20,50],[80,68],[150,54]],8),LAVA_RIFT=3,LAKE_Y=123,LAKE_R=-99;
const pts=[];for(let k=0;k<=12;k++){const th=1.5708-k*.5,r=146-k*9.2;pts.push([C.x+Math.cos(th)*r,C.z+Math.sin(th)*r])}
const T=makeRoute(pts,12,168,1);
function cone(x0,z0){const x=x0+W.fbm(x0,z0,.012,2,51)*13,z=z0+W.fbm(x0,z0,.012,2,52)*13,d=Math.hypot(x-C.x,(z-C.z)*1.04),u=Math.max(0,1-d/120),th=Math.atan2(z-C.z,x-C.x);
 const ribs=W.ridge(Math.cos(th)*40,Math.sin(th)*40,.09,5)*.5+.5;                                    // radial lava-flow ribs: jagged spurs and gullies down the flanks
 return{h:14+W.fbm(x,z,.014,3,5)*5+W.ridge(x,z,.04,6)*10*ssm(120,70,d)+206*Math.pow(u,1.12)*(.8+.3*ribs),d,th}}
function hSmooth(x,z){const c=cone(x,z);return W.terrace(c.h,x,z,20,.16,ssm(40,110,c.h)*.7,.1,6)}
function height(x,z){const c=cone(x,z);let h=W.terrace(c.h,x,z,20,.16,ssm(40,110,c.h)*.7,.1,6);
 // the rift
 const[d]=W.poly(x,z,RIFT);if(d<22){const wd=7+W.fbm(x,z,.05,2,11)*2.5,w=1-ssm(wd,wd+4.5,d),fl=-1+W.n2(x,z,3,.2)*3.5;h=h+(Math.min(h,fl)-h)*w}
 return TRAILS[5]?routeCarve(h,x,z,T,3.2,9):h}
const camp=t=>{const[x,z]=T.at(t);return Object.assign({x,z,r:12,camp:true,id:'camp'+t},TRAILS[5]?{y:T.y(t)+.2}:{})};
const L5={id:5,name:'The Volcanic Rift',sub:'Expedition 5',diff:4,diffName:'Very Hard',seed:559013,
 desc:'Black rock, ash and rivers of fire. A lava rift splits the plain, a smouldering cone rises beyond it. Cross on narrow bridges, climb jagged basalt, and look down into the crater from the rim.',
 bands:[{n:'Ash Plain',y0:-99,te:92},{n:'Lava Fields',y0:44,te:88},{n:'Basalt Ridges',y0:100,te:80},{n:'Crater Rim',y0:150,te:70}],
 height,route:T,cap:200,restGap:8,
 init(){T.bake((x,z)=>hSmooth(x,z)+1)},
 shelves:[{id:'spawn',x:pts[0][0],z:pts[0][1]-2,r:16,y:14.4},camp(.3),camp(.6),camp(.86)],
 spawn:{x:pts[0][0],z:pts[0][1]-2},summit:{x:C.x,z:C.z,r:46},passMinY:16,
 noise:{amp:1.15,ovh:1.2,rough:1.2},flatTop:{area:1500},
 macro:[{id:'chunkC',n:[8,14,14,10]},{id:'columns',n:[10,12,8,3]},{id:'spire',n:[3,6,7,4],maxY:118},{id:'boulder',n:[20,12,6,2]},{id:'bigRoof',n:[0,4,6,5]},{id:'shard',n:[2,6,8,6]},{id:'nose',n:[4,7,7,4]},{id:'arch',n:[1,3,3,1],sp:28},{id:'chasm',n:[3,3,2,0]}],
 medium:[{id:'ledge',n:[8,14,12,8]},{id:'ramp',n:[2,4,4,3]},{id:'roof',n:[4,6,6,4]},{id:'alcove',n:[8,10,6,3]},{id:'rockpile',n:[10,8,4,2]}],
 micro:[{id:'nubNear',n:[18,24,20,12]}],
 carve(W){if(TRAILS[5])for(let i=0;i<=Math.ceil(T.len);i+=6){const[x,z]=T.at(i/Math.ceil(T.len));W.KEEPADD({x,z,r:7,fixed:true})}},
 post(W){
  W.caves(5,{y0:25,y1:160,id:'c5',len:22});W.falls(2,{y0:60,y1:170,id:'f5',kind:'lava',minDrop:18});W.ledgeBadges(4,60,190);
  if(TRAILS[5]){const r=finishRoute(W,T,{bw:2.8});W.feat({k:'trail',bridges:r.bridges,cleared:r.cleared})}
  else riftBridges(W,T,(x,z)=>W.poly(x,z,RIFT)[0]<26&&W.hAt(x,z)<hSmooth(x,z)-4,2.8);   // no trail: just bridge the lava rift where the old route crossed it
  W.feat({k:'lava',kind:'river',pts:RIFT,w:9.5,y:LAVA_RIFT});},
 paint(x,y,z,ny,nz,b,out,g){const mx=(a,c,t)=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t];
  const basalt=mx([.1,.095,.105],[.19,.175,.185],nz),ash=mx([.24,.235,.25],[.33,.32,.33],nz),ox=[.36,.15,.1];
  let c=mx(basalt,[.06,.055,.065],ssm(.45,.2,Math.abs(Math.sin(y*.6+nz*5)))*.6*(1-ny));
  c=mx(c,ox,ssm(.6,.9,nz)*ssm(.2,.7,1-ny)*.45*ssm(50,150,y));                      // oxidised red crusts
  c=mx(c,ash,ssm(.5,.82,ny));                                                        // ash settles on the flats
  let gl=0;const dx=x-C.x,dz=z-C.z,dd=Math.sqrt(dx*dx+dz*dz);
  if(y<LAKE_Y+9&&dd<LAKE_R+14)gl=Math.max(gl,ssm(LAKE_Y+9,LAKE_Y+1,y)*.95);                           // crater lake shore glows
  if(y<22){const[rd]=W.poly(x,z,RIFT);if(rd<24)gl=Math.max(gl,ssm(22,5,y)*ssm(24,9,rd)*.95)}       // rift walls glow near the lava
  const v=1-Math.abs(2*W.vn(x*.07+31,y*.07,z*.07)-1);if(v>.965&&y>20)gl=Math.max(gl,ssm(.965,.992,v)*.75*(1-ny*.5));   // glowing veins
  if(gl<.4&&W.near('cave',x,y,z,6))gl=Math.max(gl,.5*(1-ny*.3));
  out.g=gl;c=mx(c,[1,.45,.12],Math.min(1,gl)*.9);
  if(W.onBridge(x,y,z)){const pl=.5+.5*Math.sin((x+z)*3+y*.2);c=[.17+.04*pl,.12+.03*pl,.09+.02*pl]}
  return c}};
LEVELS.push(L5);
})();
// ===================== LEVEL 6 - THE SKYLINE SUMMIT =====================
// Geography: a cirque of enormous granite spires standing in a sea of cloud (cloud deck at y~46; you start above it on a high shelf). The summit massif rises
// from narrow, exposed ridges that link the other peaks; slots are cut through the ridges (jumpable gaps = shortcuts) and a ring of giant walls closes the horizon.
// No trail: several climbing lines, long vertical faces and a sparse rest guarantee (restGap 10). The hardest expedition.
(()=>{
const SUM={x:4,z:-68};
const RS=makeRoute([[-24,52],[-22,12],[-4,-24],[4,-68]],56,150,1);                       // south ridge (also the usual line up)
const RW=[[-60,-34],[-34,-52],[4,-68]],RE=[[62,-30],[36,-50],[4,-68]],RN=[[4,-68],[-8,-104],[-30,-124]];
const PEAKS=[{x:-60,z:-34,H:100},{x:62,z:-30,H:108},{x:-30,z:12,H:70},{x:50,z:30,H:60}];
const SLOTS=[[[-30,-48],[-26,-44],[-22,-40]],[[40,-46],[36,-48],[32,-50]],[[-6,-6],[0,-10],[4,-14]]];
function base(x0,z0){const x=x0+W.fbm(x0,z0,.013,2,61)*10,z=z0+W.fbm(x0,z0,.013,2,62)*10;let m=W.spur(x,z,RS.P,24,150,24,34,1.5,1.0);   // rises gently from the south shelf to the summit crown
 const add=v=>{m=m>0?W.smax(m,v,14):v};
 add(W.spur(x,z,RW,112,150,20,26,1.0,1.0));add(W.spur(x,z,RE,118,150,20,26,1.0,1.0));add(W.spur(x,z,RN,150,70,24,30,1.0,1.0));
 for(const p of PEAKS){const d=Math.hypot(x-p.x,z-p.z);add(p.H*Math.max(0,1-d/26))}
 const r=Math.hypot(x0,z0+10),ring=70*ssm(98,130,r)*(.55+.9*W.ridge(x,z,.045,4)),g=48+W.fbm(x,z,.012,3,5)*5-ssm(60,110,r)*6;
 return g+m*.98+ring+W.ridge(x,z,.06,7)*26*ssm(40,130,m)+W.ridge(x,z,.14,8)*7*ssm(20,100,m)}
function height(x,z){let h=base(x,z);h=W.terrace(h,x,z,36,.34,ssm(60,130,h)*.3,.06,5);
 for(const s of SLOTS){const[d]=W.poly(x,z,s);if(d<9){const w=1-ssm(2.4,5.2,d);h-=w*55*ssm(70,110,h)}}   // slots cut through the ridges
 return h}
const camp=(R,t)=>{const[x,z]=R.at(t);return{x,z,r:11,camp:true,id:'camp'+t}};
const L6={id:6,name:'The Skyline Summit',sub:'Expedition 6',diff:5,diffName:'Extreme',seed:663221,
 desc:'Giant granite spires above a sea of cloud. Narrow ridges, slots you must leap, vertical walls with few places to rest, and an enormous final summit. The ultimate test.',
 bands:[{n:'Cloud Deck',y0:-99,te:60},{n:'Granite Walls',y0:70,te:42},{n:'High Ridges',y0:125,te:30},{n:'Skyline',y0:170,te:18}],
 height,cap:186,restGap:8,
 shelves:[{id:'spawn',x:-22,z:104,r:16,y:57},camp(RS,.28),camp(RS,.6),camp(RS,.88)],
 spawn:{x:-22,z:104},summit:{x:SUM.x,z:SUM.z,r:34},passMinY:56,
 noise:{amp:1.05,ovh:1.25,rough:1.1},
 macro:[{id:'chunkC',n:[4,10,12,10]},{id:'spire',n:[2,8,9,6]},{id:'shard',n:[2,6,8,8]},{id:'bigRoof',n:[0,4,8,7]},{id:'nose',n:[2,7,8,6]},{id:'boulder',n:[10,6,3,0]},{id:'arch',n:[0,3,3,1],sp:30},{id:'chasm',n:[2,2,1,0]}],
 medium:[{id:'ledge',n:[6,12,14,10]},{id:'ramp',n:[1,3,3,2]},{id:'roof',n:[2,6,6,4]},{id:'alcove',n:[4,8,6,3]},{id:'rockpile',n:[6,5,3,1]}],
 micro:[{id:'nubNear',n:[10,22,20,12]}],
 carve(W){for(let i=0;i<=40;i+=4){const[x,z]=RS.at(i/40);W.KEEPADD({x,z,r:6,fixed:true})}},
 post(W){const y=W.floorAt(SUM.x,SUM.z,236,150);if(y!==null){W.slab(SUM.x,y+4.5,SUM.z,2,6,1.7,.4,1.4,.1)}
  W.caves(4,{y0:70,y1:190,id:'c6',len:22,sp:45});W.ledgeBadges(5,80,205,40);
  for(const s of SLOTS)W.feat({k:'slot',x:s[1][0],z:s[1][1]})},
 paint(x,y,z,ny,nz,b,out,g){const mx=(a,c,t)=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t];
  const gr=mx([.46,.45,.5],[.58,.56,.58],nz),dk=[.26,.26,.3];
  let c=mx(gr,dk,ssm(.4,.15,Math.abs(Math.sin(y*.42+nz*5)))*.55*(1-ny));
  c=mx(c,[.99,.88,.8],ssm(.52,.8,ny+(nz-.5)*.2)*ssm(70,130,y)*.9);                   // snow with an alpenglow tint
  c=mx(c,[.6,.66,.4],ssm(.7,.92,ny)*ssm(100,60,y)*.5*nz);                               // a little grass on the lowest shelves
  if(y>PEAK-14&&ny>.6)c=mx(c,[1,.93,.86],ssm(PEAK-14,PEAK-4,y)*.9);
  return c}};
LEVELS.push(L6);
})();
