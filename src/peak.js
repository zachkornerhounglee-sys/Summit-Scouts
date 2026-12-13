// ================= PEAK LOOT + ITEMS (v2.12) =================
// Suitcases now roll from PEAK's real luggage tables (weights copied from peak.wiki.gg "Module:Loot table"):
//   basic suitcase   = Regular Luggage    1 item, 1 in 3 chance of a 2nd (never the same item twice), table depends on the biome
//   rare  suitcase   = Explorer's Luggage exactly 2 items (the same item can show up twice)
//   ancient suitcase = Ancient Luggage    1 item
// Solo runs drop the items PEAK removes from solo (Ritual Dagger, Cursed Skull, Scout Effigy, Bugle of Friendship, Fanny Pack, Blowgun).
// Biome comes from the zone at the suitcase's height: shore -> Shore, jungle -> Tropics (low) / Roots (high), desert -> Mesa, alpine -> Alpine,
// caldera -> Caldera/Kiln (and Gloom/Citadel in the top 8 %).
// Items that PEAK has and this game didn't are appended to KINDS (never inserted, so existing item numbers stay valid).
// Healing items (`heal:`) are used on a knocked-out teammate automatically when one is within reach, see gear.js.
const Peak=(()=>{const X={};let C=null;
 // ---------- loot tables ----------
 const T=s=>s.trim().split(/\s*\|\s*/).map(x=>{const i=x.lastIndexOf(':');return[x.slice(0,i),+x.slice(i+1)]});
 const CORE=T(`Bandages:50|Sports Drink:50|Trail Mix:50|Energy Drink:35|Granola Bar:35|Rope Spool:35|Balloon:20|First Aid Kit:20|Fortified Milk:20|Piton:20|Airline Food:15|Big Lollipop:15|Chain Launcher:15|Fanny Pack:15|Flare:15|Rescue Claw:15|Rope Cannon:15|Scout Cookies:15|Balloon Bunch:6|Blowgun:6|Checkpoint Flag:6|Glider:6|Jetpack:6|Rocketpack:6|Scout Cannon:6|Pirate's Compass:3`);
 const add=(l,...e)=>l.concat(T(e.join('|'))),drop=(l,...n)=>l.filter(a=>!n.includes(a[0]));
 const REGULAR={
  shore:CORE,
  tropics:add(CORE,'Antidote:35','Lantern:20','Portable Stove:15'),
  roots:add(CORE,'Antidote:35','Parasol:15','Portable Stove:15'),
  alpine:add(CORE,'Heat Pack:100','Lantern:20','Portable Stove:15'),
  mesa:add(drop(CORE,'Big Lollipop'),'Sunscreen:20','Parasol:20','Dynamite:15','Portable Stove:15','Big Lollipop:6'),
  caldera:CORE,
  gloom:add(drop(CORE,"Pirate's Compass"),'Candlestick:50')};
 const EXPLORER=T(`Energy Drink:35|Rope Spool:35|First Aid Kit:20|Piton:20|Chain Launcher:15|Fanny Pack:15|Glider:6|Jetpack:6|Rescue Claw:15|Rope Cannon:15`);
 const ANCIENT=T(`Anti-Rope Cannon:15|Anti-Rope Spool:15|Anti-Zooka:15|Book of Bones:15|Bugle of Friendship:15|Cure-All:15|Cursed Skull:15|Faerie Lantern:15|Pandora's Lunchbox:15|Ritual Dagger:15|Scout Effigy:15|Scoutmaster's Bugle:6`);
 const SOLO_OUT=['Ritual Dagger','Cursed Skull','Scout Effigy','Bugle of Friendship','Fanny Pack','Blowgun'];
 X.tables={REGULAR,EXPLORER,ANCIENT,SOLO_OUT};
 X.biome=y=>{const z=Zone.at(y);return z==='jungle'?(Zone.rel(y)<.3?'tropics':'roots'):z==='desert'?'mesa':z==='alpine'?'alpine':z==='caldera'?(Zone.rel(y)>.92?'gloom':'caldera'):'shore'};
 const idx=n=>C.KINDS.findIndex(k=>k.n===n);
 function draw(list,n,dupes,solo){let pool=list.filter(a=>!(solo&&SOLO_OUT.includes(a[0])));const out=[];
  for(let i=0;i<n&&pool.length;i++){const tot=pool.reduce((t,a)=>t+a[1],0);let x=Math.random()*tot,j=0;for(;j<pool.length-1;j++){x-=pool[j][1];if(x<0)break}
   const k=idx(pool[j][0]);if(k>=0)out.push(k);if(!dupes)pool=pool.filter((_,q)=>q!==j)}
  return out}
 // y: the suitcase's height, rar: 'basic'|'rare'|'ancient', multi: multiplayer room, only: force this many slots (Lucky charm bonus)
 X.roll=(y,rar,multi,only)=>{const solo=!multi;
  if(rar==='ancient')return draw(ANCIENT,only||1,false,solo);
  if(rar==='rare')return draw(EXPLORER,only||2,true,solo);
  return draw(REGULAR[X.biome(y)]||CORE,only||(Math.random()<1/3?2:1),false,solo)};
 // ---------- procedural models (tiny primitives: [shape,color,a,b,c,x,y,z,rx,rz]) ----------
 // b: box(w,h,d)  c: cylinder(r,h)  s: sphere(r)  k: cone(r,h)
 const RC={
  sports:[['c',0x2f7fe0,.085,.3,0,0,.15,0],['c',0xffffff,.05,.06,0,0,.33,0]],
  trailmix:[['b',0x8a5a2e,.26,.34,.08,0,.17,0],['b',0xf0c040,.18,.12,.09,0,.17,0]],
  energy:[['c',0x8aff3a,.085,.26,0,0,.13,0],['c',0xc8c8c8,.087,.025,0,0,.27,0],['c',0x222222,.088,.06,0,0,.13,0]],
  granola:[['b',0xd8b070,.3,.05,.12,0,.03,0],['b',0xc0392b,.1,.054,.125,0,.03,0]],
  antidote:[['c',0x4cd964,.06,.2,0,0,.1,0],['c',0x6b3f1d,.035,.05,0,0,.22,0]],
  balloon:[['s',0xe84a3a,.22,0,0,0,.55,0],['c',0xffffff,.004,.4,0,0,.2,0]],
  balloons:[['s',0xe84a3a,.2,0,0,-.18,.6,0],['s',0x3a8ae8,.2,0,0,.18,.65,0],['s',0xf0d040,.2,0,0,0,.75,.1],['c',0xffffff,.004,.45,0,0,.22,0]],
  milk:[['b',0xffffff,.14,.24,.14,0,.12,0],['b',0x3a6fd0,.14,.07,.14,0,.27,0]],
  airline:[['b',0x9aa0a8,.32,.04,.22,0,.03,0],['b',0xe08a3a,.2,.06,.12,0,.08,0],['b',0x6ab04c,.08,.05,.08,.1,.08,.05]],
  lollipop:[['c',0xffffff,.012,.32,0,0,.16,0],['s',0xff6ab0,.14,0,0,0,.4,0]],
  chain:[['b',0x6a7078,.14,.14,.4,0,.1,0],['c',0x333333,.04,.34,0,0,.1,.3,1.57,0],['b',0xffc030,.16,.04,.1,0,.19,-.1]],
  fanny:[['b',0x3a9a5a,.34,.18,.1,0,.09,0],['b',0xc8c8c8,.3,.02,.11,0,.15,0]],
  cookies:[['b',0xc0392b,.24,.1,.18,0,.05,0],['s',0xc8924a,.07,0,0,0,.12,0]],
  stove:[['b',0x7a8088,.22,.12,.22,0,.06,0],['c',0x222222,.08,.02,0,0,.13,0],['k',0xff8a20,.04,.09,0,0,.18,0]],
  parasol:[['c',0x6b3f1d,.015,.55,0,0,.28,0],['k',0xe84a3a,.32,.14,0,0,.6,0]],
  heatpack:[['b',0xff8a3a,.18,.04,.26,0,.025,0],['b',0xffffff,.12,.045,.05,0,.025,0]],
  sunscreen:[['c',0xffd030,.06,.2,0,0,.1,0],['c',0xffffff,.04,.05,0,0,.22,0]],
  dynamite:[['c',0xd03a2a,.035,.26,0,-.05,.13,0],['c',0xd03a2a,.035,.26,0,.05,.13,0],['c',0xd03a2a,.035,.26,0,0,.13,.06],['c',0x222222,.008,.1,0,0,.3,0]],
  candlestick:[['c',0xd8b040,.08,.03,0,0,.015,0],['c',0xd8b040,.02,.2,0,0,.13,0],['c',0xfff4d0,.03,.1,0,0,.28,0],['k',0xffa030,.02,.05,0,0,.36,0]],
  blowgun:[['c',0x8a5a2e,.02,.55,0,0,.06,0,0,1.57],['c',0x333333,.026,.05,0,.2,.06,0,0,1.57]],
  flag:[['c',0xeeeeee,.015,.6,0,0,.3,0],['b',0xe84a3a,.22,.14,.012,.12,.5,0]],
  glider:[['b',0x2ab0a0,.7,.02,.28,0,.22,0],['c',0x333333,.02,.3,0,0,.1,0]],
  jetpack:[['c',0x8a9098,.07,.32,0,-.08,.16,0],['c',0x8a9098,.07,.32,0,.08,.16,0],['k',0xff8a20,.05,.1,0,-.08,.02,0],['k',0xff8a20,.05,.1,0,.08,.02,0]],
  rocketpack:[['c',0xd03a2a,.07,.34,0,-.08,.17,0],['c',0xd03a2a,.07,.34,0,.08,.17,0],['k',0xffffff,.07,.1,0,-.08,.39,0],['k',0xffffff,.07,.1,0,.08,.39,0]],
  scoutcannon:[['c',0x6b4a2a,.1,.4,0,0,.12,0,1.2,0],['c',0x333333,.1,.04,0,0,.08,0.1,0,1.57],['s',0x333333,.1,0,0,.0,.06,-.12]],
  pirate:[['c',0xd8b040,.1,.03,0,0,.03,0],['b',0xd03a2a,.012,.02,.09,0,.05,0]],
  ropecannon:[['b',0xe08a3a,.14,.14,.45,0,.1,0],['c',0x333333,.05,.2,0,0,.1,.3,1.57,0]],
  antirope:[['b',0x8a4ad8,.14,.14,.45,0,.1,0],['c',0x222244,.05,.2,0,0,.1,.3,1.57,0]],
  antispool:[['c',0x8a4ad8,.14,.1,0,0,.05,0],['c',0xeeeeff,.1,.12,0,0,.05,0]],
  zooka:[['c',0x8a4ad8,.08,.6,0,0,.1,0,0,1.57],['c',0x222244,.1,.06,0,.3,.1,0,0,1.57]],
  bones:[['b',0x6a4a2a,.26,.06,.2,0,.03,0],['s',0xf0f0e0,.06,0,0,0,.09,0]],
  bugle:[['c',0xd8b040,.03,.34,0,0,.1,0,0,1.57],['k',0xd8b040,.1,.14,0,.2,.1,0,0,-1.57]],
  skull:[['s',0xe8e0d0,.13,0,0,0,.14,0],['s',0xd03a2a,.03,0,0,-.05,.16,.11],['s',0xd03a2a,.03,0,0,.05,.16,.11],['b',0xe8e0d0,.1,.06,.08,0,.05,.04]],
  faerie:[['c',0xd8b040,.06,.03,0,0,.015,0],['s',0x8afff0,.1,0,0,0,.14,0],['c',0xd8b040,.05,.03,0,0,.27,0]],
  pandora:[['b',0x8a4ad8,.26,.14,.2,0,.07,0],['b',0xd8b040,.27,.04,.21,0,.16,0]],
  dagger:[['b',0xc8d0d8,.03,.3,.012,0,.2,0],['c',0x2a2a2a,.02,.1,0,0,.03,0],['b',0xd8b040,.1,.02,.03,0,.07,0]],
  effigy:[['c',0xc8a070,.08,.2,0,0,.1,0],['s',0xc8a070,.07,0,0,0,.27,0],['b',0xc8a070,.22,.04,.04,0,.18,0]],
  smbugle:[['c',0xffd040,.04,.4,0,0,.1,0,0,1.57],['k',0xffd040,.13,.18,0,.26,.1,0,0,-1.57]]};
 const mdl=(rec,tint)=>{const g=new THREE.Group();for(const [sh,col,a,b,c,x,y,z,rx,rz] of rec){const m=new THREE.MeshStandardMaterial({color:col,flatShading:true,roughness:.7,metalness:.12});
   const geo=sh==='b'?new THREE.BoxGeometry(a,b,c):sh==='c'?new THREE.CylinderGeometry(a,a,b,12):sh==='s'?new THREE.SphereGeometry(a,12,8):new THREE.ConeGeometry(a,b,12);
   const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);if(rx)o.rotation.x=rx;if(rz)o.rotation.z=rz;g.add(o)}return g};
 // ---------- item definitions ----------
 // helpers used by the effects. `P` is read lazily because it only exists once the game has started.
 const nearestCase=()=>{const P=C.P;let b=null,bd=1e9;for(const it of C.items){const d=it.userData;if(!d.k||d.k.use!=='case'||d.opened)continue;const q=it.position.distanceToSquared(P.p);if(q<bd){bd=q;b=it}}return b?{it:b,d:Math.sqrt(bd)}:null};
 const look=()=>{const P=C.P;return C.V(-Math.sin(P.yaw),0,-Math.cos(P.yaw))};
 const aimDir=()=>C.V(0,0,-1).transformDirection(C.camera.matrixWorld);
 const aim=(range)=>C.march(C.camera.position,aimDir(),range);
 const food=(hu,st)=>{const P=C.P;P.hu=Math.min(100,P.hu+hu);P.st=Math.min(P.stMax,P.st+st)};
 function defs(){const P=C.P,msg=C.msg,S=C.S,V=C.V;
  const peersNear=r=>[...C.peers.entries()].filter(([id,p])=>p.g.position.distanceTo(P.p)<r);
  const send=o=>{o.t='x';try{Net.send(o)}catch(e){}};
  const launch=(v,safe)=>{if(P.rag)return;P.grip=false;P.hand=[null,null];P.mantle=null;P.shield=Math.max(P.shield||0,safe||0);C.startRag(v,1.4)};
  const L=[
  // ---- food and drink ----
  {n:'Sports Drink',proc:'pk_sports',e:'\u{1F964}',kg:.5,s:.7,c:0x4aa0ff,w:0,al:['st','hu'],anim:'eat',t:1.2,lbl:'Drinking\u2026',msg:'Sports Drink: stamina restored',ok:()=>P.st>=P.stMax-1?'Stamina is already full':null,use:()=>{food(4,40)}},
  {n:'Trail Mix',proc:'pk_trailmix',e:'\u{1F95C}',kg:.3,s:.7,c:0xc8924a,w:0,al:['hu','st'],anim:'eat',t:1,lbl:'Eating trail mix\u2026',msg:'Trail Mix: a little hunger and energy back',use:()=>{food(18,10)}},
  {n:'Energy Drink',proc:'pk_energy',e:'\u26A1',kg:.4,s:.65,c:0x9aff4a,w:0,al:['st'],anim:'eat',t:1.1,lbl:'Chugging an energy drink\u2026',msg:'Energy Drink: faster for 30 s, then you crash',use:()=>{P.st=Math.min(P.stMax,P.st+25);P.energy=30}},
  {n:'Granola Bar',proc:'pk_granola',e:'\u{1F36B}',kg:.2,s:.6,c:0xd8b070,w:0,al:['hu','st'],anim:'eat',t:1,lbl:'Eating a granola bar\u2026',msg:'Granola Bar: hunger and stamina back',use:()=>{food(22,15)}},
  {n:'Antidote',proc:'pk_antidote',e:'\u{1F9EA}',kg:.3,s:.6,c:0x4cd964,w:0,uses:3,al:['hp','hu'],anim:'eat',t:1.1,lbl:'Drinking the antidote\u2026',msg:'Antidote: settles your stomach (+12 health)',ok:()=>P.hp>=100&&P.hu>=100?'You feel fine':null,use:()=>{P.hp=Math.min(100,P.hp+12);P.hu=Math.min(100,P.hu+6)}},
  {n:'Fortified Milk',proc:'pk_milk',e:'\u{1F95B}',kg:.5,s:.7,c:0xffffff,w:0,al:['hu'],anim:'eat',t:1.2,lbl:'Drinking fortified milk\u2026',msg:'Fortified Milk: you take no damage for 25 s',use:()=>{P.hu=Math.min(100,P.hu+8);P.shield=25;P.fortified=true}},
  {n:'Airline Food',proc:'pk_airline',e:'\u{1F371}',kg:.6,s:.7,c:0xe08a3a,w:0,al:['hu','st'],anim:'eat',t:2,lbl:'Eating airline food\u2026',msg:'Airline Food: a proper meal',use:()=>{food(45,15)}},
  {n:'Big Lollipop',proc:'pk_lollipop',e:'\u{1F36D}',kg:.3,s:.75,c:0xff6ab0,w:0,al:['st'],anim:'eat',t:1,lbl:'Licking the lollipop\u2026',msg:'Big Lollipop: infinite stamina for 15 s, then you get drowsy',use:()=>{P.lolli=15;X._st=P.st}},
  {n:'Scout Cookies',proc:'pk_cookies',e:'\u{1F36A}',kg:.3,s:.65,c:0xc8924a,w:0,uses:4,al:['hu','st'],anim:'eat',t:.9,lbl:'Eating a scout cookie\u2026',msg:'Scout Cookies',use:()=>{food(10,6)}},
  // ---- survival ----
  {n:'Heat Pack',proc:'pk_heatpack',e:'\u{1F9E3}',kg:.3,s:.65,c:0xff8a3a,w:0,al:['te'],anim:'wrap',t:1.2,lbl:'Cracking the heat pack\u2026',msg:'Heat Pack: warmed right up',ok:()=>P.te>=95?'You are warm enough':null,use:()=>{P.te=Math.min(100,P.te+60)}},
  {n:'Sunscreen',proc:'pk_sunscreen',e:'\u{1F9F4}',kg:.3,s:.65,c:0xffd030,w:0,uses:3,al:['te'],anim:'wrap',t:1,lbl:'Putting on sunscreen\u2026',msg:'Sunscreen: protected from the sun',use:()=>{P.te=Math.min(100,P.te+12)}},
  {n:'Candlestick',proc:'pk_candlestick',e:'\u{1F56F}',kg:.8,s:.8,c:0xffb040,w:0,reuse:true,cd:30,al:['te','hu'],anim:'raise',t:1,lbl:'Lighting the candle\u2026',msg:'Candlestick: a little warmth (reusable, 30 s to relight)',use:()=>{P.te=Math.min(100,P.te+25);P.hu=Math.min(100,P.hu+4)}},
  {n:'Portable Stove',proc:'pk_stove',e:'\u{1F373}',kg:1.2,s:.8,c:0xff8a20,w:0,al:['te'],anim:'hammer',t:1.4,lbl:'Setting up the stove\u2026',msg:'Portable Stove: a fire for 60 s. Warm up and cook here',use:()=>{const f=P.yaw,x=P.p.x-Math.sin(f)*1.8,z=P.p.z-Math.cos(f)*1.8,r=C.placeFire(x,z,P.p.y-C.EYE,60);if(!r){msg('No flat ground for the stove here',1.6);return false}Net.open&&send({k:'$fire',p:r.toArray().map(v=>+v.toFixed(1))})}},
  {n:'Parasol',proc:'pk_parasol',e:'\u2602',kg:1,s:.9,c:0xe84a3a,w:0,reuse:true,anim:'inspect',t:.5,lbl:'Holding the parasol\u2026',msg:'Parasol: keep it in your hands (slots 1-3). While you fall you drift down slowly',use:()=>{}},
  // ---- movement gear ----
  {n:'Balloon',proc:'pk_balloon',e:'\u{1F388}',kg:.2,s:.9,c:0xe84a3a,w:0,anim:'raise',t:.9,lbl:'Holding the balloon\u2026',msg:'Balloon: you feel lighter for 60 s',use:()=>{P.lift=Math.min(.9,(P.lift||0)+.18);P.liftT=60}},
  {n:'Balloon Bunch',proc:'pk_balloons',e:'\u{1F388}',kg:.4,s:1,c:0x3a8ae8,w:0,anim:'raise',t:1.1,lbl:'Grabbing the balloons\u2026',msg:'Balloon Bunch: you are much lighter for 60 s',use:()=>{P.lift=Math.min(.9,(P.lift||0)+.54);P.liftT=60}},
  {n:'Glider',proc:'pk_glider',e:'\u{1FA82}',kg:2,s:1,c:0x2ab0a0,w:0,reuse:true,anim:'inspect',t:.5,lbl:'Opening the glider\u2026',msg:'Glider: keep it in your hands (slots 1-3). While you fall you glide forward (costs stamina)',use:()=>{}},
  {n:'Jetpack',proc:'pk_jetpack',e:'\u{1F680}',kg:2.5,s:1,c:0xff8a20,w:0,uses:2,anim:'inspect',t:.7,lbl:'Firing the jetpack\u2026',msg:'Jetpack: 5 s of lift',use:()=>{if(P.rag){msg('Not while tumbling',1.2);return false}P.grip=false;P.hand=[null,null];P.mantle=null;P.jet=5}},
  {n:'Rocketpack',proc:'pk_rocketpack',e:'\u{1F680}',kg:2.5,s:1,c:0xd03a2a,w:0,anim:'inspect',t:.7,lbl:'Lighting the fuse\u2026',msg:'Rocketpack: hold on\u2026 it explodes at the end of the flight',use:()=>{if(P.rag){msg('Not while tumbling',1.2);return false}P.grip=false;P.hand=[null,null];P.mantle=null;P.rocket=1.6}},
  {n:'Scout Cannon',proc:'pk_scoutcannon',e:'\u{1F4A5}',kg:3,s:1,c:0x6b4a2a,w:0,anim:'open',t:1.2,lbl:'Loading yourself\u2026',msg:'Scout Cannon: BOOM',use:()=>{const d=aimDir();launch(V(d.x*21,Math.max(6,d.y*21+7),d.z*21),3)}},
  {n:'Chain Launcher',proc:'pk_chain',e:'\u26D3',kg:2,s:.9,c:0x9aa0a8,w:0,uses:3,anim:'inspect',t:.6,lbl:'Aiming\u2026',msg:'Chain Launcher: pulled you in',use:()=>{const h=aim(45);if(!h){msg('Aim at rock within 45 m',1.6);return false}const d=h.pt.clone().sub(P.p),l=d.length();d.multiplyScalar(1/Math.max(1,l));launch(V(d.x*19,d.y*19+3,d.z*19),2.5)}},
  {n:'Rope Cannon',proc:'pk_ropecannon',e:'\u{1FA62}',kg:2.5,s:1,c:0xe08a3a,w:0,uses:2,anim:'inspect',t:.7,lbl:'Firing the rope cannon\u2026',msg:'Rope Cannon: a rope hangs from the anchor point, climb it',use:()=>{const h=aim(40);if(!h){msg('Aim at rock within 40 m',1.6);return false}Gear.rope(h.pt.clone(),h.n.clone(),-1,10,true)}},
  {n:'Anti-Rope Spool',proc:'pk_antispool',e:'\u{1FAA2}',kg:3,s:1,c:0x8a4ad8,w:0,anim:'coil',t:1.4,lbl:'Unspooling\u2026',msg:'Anti-Rope Spool: a rope that rises upward from here',use:()=>{const h=aim(3.6);if(!h){msg('Aim at a wall within reach',1.6);return false}Gear.rope(h.pt.clone(),h.n.clone(),1,12,true)}},
  {n:'Anti-Rope Cannon',proc:'pk_antirope',e:'\u{1FA62}',kg:3,s:1,c:0x8a4ad8,w:0,uses:2,anim:'inspect',t:.7,lbl:'Firing the anti-rope cannon\u2026',msg:'Anti-Rope Cannon: a rope rises from the target',use:()=>{const h=aim(40);if(!h){msg('Aim at rock within 40 m',1.6);return false}Gear.rope(h.pt.clone(),h.n.clone(),1,12,true)}},
  {n:'Anti-Zooka',proc:'pk_zooka',e:'\u{1F52B}',kg:3,s:1,c:0x8a4ad8,w:0,uses:3,anim:'inspect',t:.8,lbl:'Taking aim\u2026',msg:'Anti-Zooka: climbing holds appear at the target',use:()=>{const h=aim(25);if(!h){msg('Aim at rock within 25 m',1.6);return false}const n=h.n.clone();for(let i=0;i<5;i++){const a=i*1.26,q=h.pt.clone().addScaledVector(n,.1);q.x+=Math.cos(a)*1.1;q.z+=Math.sin(a)*1.1;q.y+=i*.9-1.2;Gear.addAnchor(q,n,true,true)}Net.open&&send({k:'ropeline',p:h.pt.toArray().map(v=>+v.toFixed(2)),n:n.toArray().map(v=>+v.toFixed(2)),d:1,c:5})}},
  {n:'Fanny Pack',proc:'pk_fanny',e:'\u{1F45D}',kg:.5,s:.8,c:0x3a9a5a,w:0,anim:'open',t:1,lbl:'Unzipping\u2026',msg:'Fanny Pack: a couple of supplies inside',ok:()=>C.P.bag.filter(x=>x==null).length<1?'You need a free slot':null,use:()=>{const pool=['Bandages','Trail Mix','Granola Bar','Sports Drink','Piton','Scout Cookies'];let n=0;
    for(let q=0;q<2;q++){const s=C.P.bag.findIndex(x=>x==null);if(s<0)break;const k=idx(pool[(Math.random()*pool.length)|0]);if(k<0)continue;C.P.bag[s]=k;C.P.uses[s]=null;n++}C.dirty()}},
  // ---- tools ----
  {n:'Checkpoint Flag',proc:'pk_flag',e:'\u{1F6A9}',kg:.6,s:.85,c:0xe84a3a,w:0,anim:'hammer',t:1.4,lbl:'Planting the flag\u2026',msg:'Checkpoint planted: if you would die, you get up here instead',use:()=>{const g=Gear.proc('pk_flag');g.position.set(P.p.x,P.p.y-C.EYE,P.p.z);C.world.add(g);if(P.flagMesh)P.flagMesh.parent&&P.flagMesh.parent.remove(P.flagMesh);P.flagMesh=g;P.flag={p:[P.p.x,P.p.y,P.p.z],hp:P.hp,st:P.st,hu:P.hu,te:P.te}}},
  {n:"Pirate's Compass",proc:'pk_pirate',e:'\u{1F9ED}',kg:.4,s:.7,c:0xd8b040,w:0,reuse:true,cd:20,anim:'check',t:.8,lbl:'Checking the compass\u2026',msg:"Pirate's Compass: points to the nearest sealed suitcase",use:()=>{const r=nearestCase();if(!r){msg('Every suitcase nearby is open',2);return false}const d=r.it.position.clone().sub(P.p),h=Math.round(d.y);P.dowse=Math.max(P.dowse||0,20);
    const ang=((Math.atan2(-d.x,-d.z)-P.yaw)*180/Math.PI+540)%360-180,dir=Math.abs(ang)<30?'ahead':Math.abs(ang)>150?'behind you':ang>0?'to your left':'to your right';msg('Nearest sealed suitcase: '+Math.round(r.d)+' m, '+dir+(Math.abs(h)>3?(h>0?', '+h+' m up':', '+(-h)+' m down'):''),4)}},
  {n:'Dynamite',proc:'pk_dynamite',e:'\u{1F9E8}',kg:1,s:.8,c:0xd03a2a,w:0,anim:'hammer',t:1,lbl:'Lighting the fuse\u2026',msg:'Dynamite: 3 s fuse, get clear!',use:()=>{const p=P.p.clone().addScaledVector(look(),2.2);p.y=P.p.y-C.EYE;send({k:'boom',p:p.toArray().map(v=>+v.toFixed(1)),t:3});X.boomAt(p,3)}},
  {n:'Blowgun',proc:'pk_blowgun',e:'\u{1F3AF}',kg:.8,s:.8,c:0x8a5a2e,w:0,reuse:true,cd:8,anim:'inspect',t:.6,lbl:'Aiming the blowgun\u2026',msg:'Blowgun: a dart makes your teammate drowsy for 15 s',ok:()=>C.peers.size?null:'No teammate to shoot',use:()=>{const d=aimDir();let b=null,bt=30;for(const [id,p] of C.peers){const v=p.g.position.clone();v.y+=1;v.sub(C.camera.position);const t=v.dot(d);if(t<1||t>bt)continue;if(v.addScaledVector(d,-t).length()>1.2)continue;bt=t;b=id}if(!b){msg('Missed: line up a teammate within 30 m',1.8);return false}send({k:'drowsy',to:b,s:15,n:S.name})}},
  // ---- ancient ----
  {n:'Book of Bones',proc:'pk_bones',e:'\u{1F4D6}',kg:1.5,s:.9,c:0xf0f0e0,w:0,anim:'open',t:2,lbl:'Reading the Book of Bones\u2026',msg:'Book of Bones: a living skeleton (immune to hunger and cold, takes double damage)',use:()=>{const dn=[...C.peers.entries()].filter(([id,p])=>p.dn&&p.g.position.distanceTo(P.p)<12)[0];if(dn){send({k:'bones',to:dn[0],n:S.name});msg('You raised '+(dn[1].n||'your teammate')+' as a living skeleton',3)}else{P.skel=240}}},
  {n:'Bugle of Friendship',proc:'pk_bugle',e:'\u{1F4EF}',kg:1,s:.9,c:0xffd040,w:0,uses:3,anim:'check',t:1,lbl:'Blowing the bugle\u2026',msg:'Bugle of Friendship: infinite stamina for everyone, 10 s',ok:()=>C.peers.size?null:'There is nobody to play for',use:()=>{send({k:'bugleF'});P.bugleF=10;X._st=P.st}},
  {n:'Cursed Skull',proc:'pk_skull',e:'\u{1F480}',kg:1,s:.9,c:0xe8e0d0,w:0,anim:'inspect',t:2.2,lbl:'Whispering to the skull\u2026',msg:'Cursed Skull: you gave everything for your team',ok:()=>C.peers.size?null:'Nobody to sacrifice yourself for',use:()=>{send({k:'skull',n:S.name});P.sac=true;P.hp=-1}},
  {n:'Faerie Lantern',proc:'pk_faerie',e:'\u{1F9DA}',kg:1.5,s:.9,c:0x8afff0,w:0,reuse:true,cd:60,al:['hp','te','st'],anim:'raise',t:1.4,lbl:'Raising the faerie lantern\u2026',msg:'Faerie Lantern: a healing glow around you for 15 s (reusable, 60 s)',use:()=>{P.hp=Math.min(100,P.hp+30);P.te=Math.min(100,P.te+30);P.faerie=15;X._pulse=0}},
  {n:"Pandora's Lunchbox",proc:'pk_pandora',e:'\u{1F381}',kg:1,s:.9,c:0x8a4ad8,w:0,al:['hp','hu','st','te'],anim:'open',t:1.6,lbl:'Opening the lunchbox\u2026',msg:"Pandora's Lunchbox: your body is a gamble now",use:()=>{const r=lo=>Math.round(lo+Math.random()*(100-lo));P.hp=Math.max(P.hp,r(25));P.hu=r(25);P.st=Math.min(P.stMax,r(10));P.te=r(25)}},
  {n:'Ritual Dagger',proc:'pk_dagger',e:'\u{1F5E1}',kg:.6,s:.8,c:0xc8d0d8,w:0,reuse:true,cd:30,anim:'inspect',t:1.2,lbl:'Raising the dagger\u2026',msg:'Ritual Dagger: you traded 30 health to fully heal a teammate',ok:()=>peersNear(8).length?(P.hp<=35?'You are too hurt to pay the price':null):'No teammate within 8 m',use:()=>{const n=peersNear(8).sort((a,b)=>a[1].g.position.distanceTo(P.p)-b[1].g.position.distanceTo(P.p))[0];send({k:'revive',to:n[0],n:S.name,h:100,it:'Ritual Dagger'});P.hp=Math.max(5,P.hp-30*Gear.dmgMul())}},
  {n:'Scout Effigy',proc:'pk_effigy',e:'\u{1F5FF}',kg:1.5,s:.9,c:0xc8a070,w:0,anim:'open',t:2.4,lbl:'Placing the effigy\u2026',msg:'Scout Effigy: a knocked-out teammate is revived anywhere on the mountain',ok:()=>[...C.peers.values()].some(p=>p.dn)?null:'Nobody is knocked out',use:()=>{const n=[...C.peers.entries()].filter(([id,p])=>p.dn)[0];if(!n)return false;send({k:'revive',to:n[0],n:S.name,h:200,it:'Scout Effigy'})}},
  {n:"Scoutmaster's Bugle",proc:'pk_smbugle',e:'\u{1F4EF}',kg:1,s:.9,c:0xffd040,w:0,anim:'check',t:1.2,lbl:'Blowing the bugle\u2026',msg:"Scoutmaster's Bugle: everyone nearby is at max stamina",al:['st'],use:()=>{P.st=P.stMax;send({k:'smbugle',p:P.p.toArray().map(v=>+v.toFixed(1))});if(typeof Life!=='undefined'&&Life.scare)Life.scare(60)}}
  ];
  return L}
 // ---------- dynamite ----------
 X.booms=[];
 X.boomAt=(p,t)=>{X.booms.push({p:C.V(p.x,p.y,p.z),t});C.msg('Dynamite! Get away!',1.5)};
 // ---------- install: add the kinds, hook models ----------
 X.install=ctx=>{C=ctx;
  const have=new Set(C.KINDS.map(k=>k.n));let added=0;
  for(const k of defs()){if(have.has(k.n))continue;C.KINDS.push(k);added++}
  const old=Gear.proc;Gear.proc=kind=>{const r=typeof kind==='string'&&kind.startsWith('pk_')?RC[kind.slice(3)]:null;if(r)return mdl(r);return old(kind)};
  X.added=added};
 // ---------- per-frame effects (called from Gear.update) ----------
 X.spd=()=>{const P=C&&C.P;if(!P)return 1;return (P.energy>0?1.3:1)*(P.drowsy>0?.75:1)*(P.carry?.8:1)};
 const held=n=>{const P=C.P,k=idx(n);return k>=0&&P.bag.slice(0,3).includes(k)};
 // small status strip: what is active on you and for how long
 const BUFFS=[['shield','\u{1F6E1}','Protected',1],['energy','\u26A1','Energy',1],['lolli','\u{1F36D}','Infinite stamina',1],['bugleF','\u{1F4EF}','Infinite stamina',1],['liftT','\u{1F388}','Floating',1],['jet','\u{1F680}','Jetpack',1],['rocket','\u{1F680}','Rocket',1],['skel','\u{1F480}','Skeleton',1],['faerie','\u{1F9DA}','Healing glow',1],['drowsy','\u{1F634}','Drowsy',0]];
 X.hud=()=>{const P=C.P;let el=X._hud;if(!el){el=X._hud=document.createElement('div');el.id='pkbuffs';el.style.cssText='position:fixed;left:10px;top:42%;z-index:5;pointer-events:none;display:flex;flex-direction:column;gap:5px;font-size:13px;color:#fff;text-shadow:0 1px 0 #000a';document.body.appendChild(el)}
  const on=P.on&&!P.down;let h='';if(on)for(const [k,ic,nm,good] of BUFFS){const v=k==='shield'&&P.shield<3&&!P.fortified?0:P[k];if(v>0)h+='<div style="background:#1b1209cc;border-left:5px solid '+(good?'#5fbf63':'#e5483a')+';border-radius:8px;padding:3px 10px 3px 8px">'+ic+' '+nm+' <b>'+Math.ceil(v)+' s</b></div>'}
  if(on&&P.flag)h+='<div style="background:#1b1209cc;border-left:5px solid #4a9eff;border-radius:8px;padding:3px 10px 3px 8px">\u{1F6A9} Checkpoint set</div>';
  if(el._h!==h){el._h=h;el.innerHTML=h}};
 X.update=dt=>{if(!C)return;const P=C.P;if(!P||!P.on)return;X._ht=(X._ht||0)-dt;if(X._ht<=0){X._ht=.25;X.hud()}
  for(const t of ['shield','skel','drowsy','faerie','bugleF'])if(P[t]>0)P[t]=Math.max(0,P[t]-dt);if(!(P.shield>0))P.fortified=false;
  if(P.energy>0){P.energy-=dt;if(P.energy<=0){P.energy=0;P.drowsy=Math.max(P.drowsy||0,20);C.msg('The energy drink wears off: you crash',2.4)}}
  if(P.lolli>0){P.lolli-=dt;if(P.lolli<=0){P.lolli=0;P.drowsy=Math.max(P.drowsy||0,15);C.msg('Sugar crash: you feel drowsy',2.4)}}
  // infinite stamina (Big Lollipop / Bugle of Friendship): drain is undone each frame, normal regeneration still counts
  if((P.lolli>0||P.bugleF>0)&&!P.down){if(X._st!=null&&P.st<X._st)P.st=X._st;X._st=P.st}
  if(P.drowsy>0&&P.st>P.stMax*.6)P.st=Math.max(P.stMax*.6,P.st-dt*3);
  if(P.liftT>0){P.liftT-=dt;if(P.liftT<=0){P.lift=0;C.msg('The balloons let go',1.6)}else if(!P.rag&&P.lift>0&&P.groundT<=0&&!P.grip&&!(P.hand&&(P.hand[0]||P.hand[1])))P.v.y=Math.min(P.v.y+22*P.lift*dt,P.lift>.4?6:3.5)}
  // the offline anti-tamper audit rejects horizontal speeds over 18 m/s, so the packs never push past 11
  const cap=()=>{const h=Math.hypot(P.v.x,P.v.z);if(h>11){P.v.x*=11/h;P.v.z*=11/h}};
  if(P.jet>0){P.jet-=dt;if(!P.rag){P.v.y=Math.min(P.v.y+34*dt,9);const f=look();P.v.x+=f.x*6*dt;P.v.z+=f.z*6*dt;cap()}}
  if(P.rocket>0){P.rocket-=dt;if(!P.rag){P.v.y=Math.min(P.v.y+50*dt,16);const f=look();P.v.x+=f.x*10*dt;P.v.z+=f.z*10*dt;cap()}
   if(P.rocket<=0){P.rocket=0;if(!P.rag)C.startRag(P.v.clone().multiplyScalar(.8),1.2);P.hp-=12*Gear.dmgMul();C.msg('BOOM! The rocketpack blew up',2)}}
  const air=!P.rag&&!P.down&&P.groundT<=0&&!P.grip&&!(P.hand&&(P.hand[0]||P.hand[1]));
  if(air&&P.v.y<-4){if(held('Parasol'))P.v.y=Math.max(P.v.y,-5);
   else if(held('Glider')&&P.st>2){P.v.y=Math.max(P.v.y,-3.2);const f=look(),sp=Math.hypot(P.v.x,P.v.z);if(sp<9){P.v.x+=f.x*14*dt;P.v.z+=f.z*14*dt}P.st=Math.max(0,P.st-dt*5)}}
  // faerie lantern: heals players around you (teammates get a pulse every second)
  if(P.faerie>0){X._pulse=(X._pulse||0)-dt;if(X._pulse<=0){X._pulse=1;if(Net.open)try{Net.send({t:'x',k:'faerie',p:P.p.toArray().map(v=>+v.toFixed(1)),h:6})}catch(e){}}}
  // dynamite
  for(let i=X.booms.length-1;i>=0;i--){const b=X.booms[i];b.t-=dt;if(b.t<=0){X.booms.splice(i,1);const d=b.p.distanceTo(P.p);
    if(d<7){const push=P.p.clone().sub(b.p).normalize();push.y=Math.abs(push.y)+.4;if(d<4.5){P.hp-=Math.round(30*(1-d/7)+8)*Gear.dmgMul()}if(!P.rag&&!P.down){P.grip=false;P.hand=[null,null];C.startRag(push.multiplyScalar(13*(1-d/9)+4),1.2)}}
    C.msg(d<7?'BOOM!':'You hear an explosion',1.4);if(typeof Sfx!=='undefined'&&Sfx.thump)try{Sfx.thump(60,.5,.9)}catch(e){}}}
  };
 // ---------- messages from other players ----------
 X.recv=m=>{if(!C)return;const P=C.P,mine=m.to===Net.myId,peer=C.peers.get(m.id);
  switch(m.k){
   case 'drowsy':if(mine){P.drowsy=Math.max(P.drowsy||0,Math.min(30,+m.s||15));C.msg((m.n||'A teammate')+' hit you with a dart: drowsy!',2.5)}break;
   case 'bugleF':if(peer&&peer.g.position.distanceTo(P.p)<60){P.bugleF=10;X._st=P.st;C.msg('Bugle of Friendship: infinite stamina!',2)}break;
   case 'smbugle':if(Array.isArray(m.p)&&C.V(...m.p).distanceTo(P.p)<40){P.st=P.stMax;C.msg("Scoutmaster's Bugle: full stamina",2)}break;
   case 'boom':if(Array.isArray(m.p)&&m.p.length===3&&m.p.every(Number.isFinite))X.boomAt(C.V(...m.p),Math.min(5,+m.t||3));break;
   case 'bones':if(mine&&P.down){P.skel=240;Gear.revived(60,m.n,'the Book of Bones')}break;
   case 'faerie':if(Array.isArray(m.p)&&C.V(...m.p).distanceTo(P.p)<9){const h=Math.min(10,+m.h||6);if(P.down)Gear.revived(h,m.n||'A faerie lantern','its glow');else P.hp=Math.min(100,P.hp+h)}break;
   case 'skull':if(peer&&peer.g.position.distanceTo(P.p)<70){if(P.down)Gear.revived(200,m.n,'a Cursed Skull sacrifice');P.hp=100;P.st=P.stMax;P.hu=Math.max(P.hu,70);P.te=Math.max(P.te,70);C.msg((m.n||'A teammate')+' sacrificed themselves for the team!',3.5)}break}};
 return X})();
