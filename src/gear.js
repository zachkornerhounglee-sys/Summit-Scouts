// Gear: the "risk and teamwork" layer. Global `Gear`. Hooks into main.js through Ctx and a handful of one-line calls.
//  pitons     : hammer one into rock you are looking at (<= 3.2 m), then GRAB it (look at it, press grab) to hang on it: no stamina drain and stamina recovers fast. The nearest piton below you catches a fall (rope goes taut, you swing up
//               short). Each piton holds 3 catches and can rip out under a big shock. Pitons are shared with your teammates.
//  ice axe    : carry it in a hand slot. Icy rock (steep alpine/caldera rock in snow, fog, storm or high up) drains grip faster and slips
//               more, unless you hold the axe.
//  crumbling  : ~6% of the rock is loose. It trickles dust when you grab it, then gives way if you stay on it; wet rock goes faster.
//  forearm pump: each hand tires separately; one-handed hanging pumps the loaded hand twice as fast; a pumped hand opens and cannot re-grab for 4 s.
//  fire       : roast mushrooms for a bigger boost; resting beside a fire with teammates restores stamina faster (+25% per extra friend, and warmth).
//  gifts      : give your first hand item (or backpack item) to the nearest teammate.
//  downed     : (PEAK rules) in multiplayer, damage past the bar knocks you out: you drop your hands, a 60 s death timer runs, and a teammate must USE A HEALING ITEM on you
//               (Bandages, First Aid Kit, Cure-All, ...). Big damage needs more healing than one bandage. Space changes the view, hold E for 3 s to give up.
//               If nobody is left standing the team is wiped (death.js shows the run stats).
//  twin plates: at each camp, two stone plates. Stand on one and have a friend (or a heavy item) on the other to unlock a supply cache.
const Gear=(()=>{
 const D={anchors:[],plates:[],rv:null,broken:new Map(),strain:new Map(),slack:4,catches:0,pump:[0,0],icy:false,tether:null,_warned:{}};
 const rm=m=>m&&m.parent&&m.parent.remove(m),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),idx=n=>Ctx.KINDS.findIndex(k=>k.n===n),R=RNG(31337);
 const hasKind=(n,lo=0,hi=3)=>{const i=idx(n);for(let s=lo;s<hi;s++)if(Ctx.P.bag[s]===i)return true;return false};
 // ---------- procedural item models (about 1 unit tall, centred) ----------
 const MS=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.5,metalness:.08,flatShading:true},o||{}));
 D.proc=kind=>{const g=new THREE.Group(),b=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o};
  if(kind==='piton'){b(.12,.9,.12,MS(0xb8c2d0),0,.5,0);const r=new THREE.Mesh(new THREE.TorusGeometry(.22,.06,6,10),MS(0xd8dee8));r.position.set(0,.9,0);g.add(r)}
  else if(kind==='axe'){const s=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1,6),MS(0x6b4423,{metalness:0,roughness:.8}));s.position.y=.5;g.add(s);b(.5,.1,.14,MS(0xaab4c4),0,.96,0);b(.08,.2,.12,MS(0xaab4c4),.2,.88,0);b(.06,.14,.06,MS(0xaab4c4),0,.02,0)}
  else if(kind==='lamp'){const t=new THREE.Mesh(new THREE.TorusGeometry(.4,.07,6,14),MS(0x333a44,{metalness:0}));t.rotation.x=Math.PI/2;t.position.y=.25;g.add(t);b(.3,.22,.2,MS(0x2a2f38),0,.3,.4);b(.16,.12,.05,MS(0xfff2b0,{emissive:0xffe080,emissiveIntensity:1,metalness:0}),0,.3,.52)}
  else if(kind==='claw'){const m=MS(0x9aa4b4);b(.16,.5,.16,MS(0x4a3a2a,{metalness:0,roughness:.9}),0,.25,0);b(.34,.12,.34,m,0,.56,0);
   for(let i=0;i<3;i++){const a=i*2.094,c=new THREE.Mesh(new THREE.ConeGeometry(.07,.5,5),m);c.position.set(Math.cos(a)*.2,.86,Math.sin(a)*.2);c.rotation.z=-Math.cos(a)*.55;c.rotation.x=Math.sin(a)*.55;g.add(c)}
   const r=new THREE.Mesh(new THREE.TorusGeometry(.2,.04,5,10),MS(0xd8c48a,{metalness:0,roughness:.9}));r.position.set(0,.05,0);r.rotation.x=Math.PI/2;g.add(r)}
  else if(kind==='elixir'){const gl=MS(0xffd24a,{emissive:0xffa820,emissiveIntensity:.9,metalness:.2,roughness:.25});const bd=new THREE.Mesh(new THREE.CylinderGeometry(.24,.28,.55,8),gl);bd.position.y=.3;g.add(bd);
   const nk=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,.25,8),gl);nk.position.y=.72;g.add(nk);b(.14,.1,.14,MS(0x6b4423,{metalness:0,roughness:.9}),0,.88,0)}
  else if(kind==='charm'){const m=MS(0x7ff0e0,{emissive:0x30d8c8,emissiveIntensity:.9,metalness:.3,roughness:.3});const f=new THREE.Mesh(new THREE.OctahedronGeometry(.34,0),m);f.scale.set(.7,1.3,.35);f.position.y=.55;g.add(f);
   const r=new THREE.Mesh(new THREE.TorusGeometry(.14,.035,5,10),MS(0xd9b24a,{metalness:.7}));r.position.y=1;g.add(r)}
  else if(kind==='chalk'){const sk=new THREE.Mesh(new THREE.CylinderGeometry(.2,.3,.5,10),MS(0x6a6a72,{metalness:0,roughness:.9}));sk.position.y=.28;g.add(sk);const tp=new THREE.Mesh(new THREE.CylinderGeometry(.22,.2,.12,10),MS(0xf4f4f4,{metalness:0,roughness:1}));tp.position.y=.58;g.add(tp);const rn=new THREE.Mesh(new THREE.TorusGeometry(.2,.03,5,10),MS(0xd8c48a,{metalness:0}));rn.rotation.x=Math.PI/2;rn.position.y=.5;g.add(rn)}
  else if(kind==='whistle'){const bd=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.55,10),MS(0xc8d0dc,{metalness:.7,roughness:.3}));bd.rotation.z=Math.PI/2;bd.position.y=.2;g.add(bd);b(.16,.14,.2,MS(0xc8d0dc,{metalness:.7,roughness:.3}),.28,.24,0);const rn=new THREE.Mesh(new THREE.TorusGeometry(.1,.025,5,10),MS(0xff6a30,{metalness:0}));rn.position.set(-.3,.2,0);g.add(rn)}
  else if(kind==='flare'){const tb=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.9,10),MS(0xd8281c,{metalness:0,roughness:.6}));tb.position.y=.45;g.add(tb);b(.24,.1,.24,MS(0x222222,{metalness:0}),0,.02,0);const tp=new THREE.Mesh(new THREE.ConeGeometry(.09,.2,8),MS(0xffd060,{emissive:0xff7a20,emissiveIntensity:1,metalness:0}));tp.position.y=1;g.add(tp)}
  else if(kind==='firestarter'){b(.5,.14,.32,MS(0xd8801f,{metalness:0,roughness:.8}),0,.12,0);b(.5,.04,.12,MS(0x7a2a1a,{metalness:0}),0,.2,0);for(const z of[-.12,.12]){const lg=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.55,6),MS(0x6b4423,{metalness:0,roughness:.9}));lg.rotation.z=Math.PI/2;lg.position.set(0,.3,z);g.add(lg)}const fl=new THREE.Mesh(new THREE.ConeGeometry(.1,.3,6),MS(0xffb040,{emissive:0xff6a10,emissiveIntensity:1,metalness:0}));fl.position.set(0,.5,0);g.add(fl)}
  else if(kind==='crampons'){const m=MS(0xaab4c4,{metalness:.7,roughness:.35});b(.7,.06,.3,m,0,.4,0);b(.7,.04,.07,MS(0x2a2f38,{metalness:0}),0,.45,.0);for(let k=0;k<6;k++){const c=new THREE.Mesh(new THREE.ConeGeometry(.045,.3,5),m);c.rotation.x=Math.PI;c.position.set(-.27+(k%3)*.27,.2,k<3?-.09:.09);g.add(c)}}
  else if(kind==='boots'){const lt=MS(0x3a8f4a,{metalness:0,roughness:.7});b(.34,.28,.56,lt,0,.45,.06);b(.3,.5,.3,lt,0,.7,-.08);b(.36,.08,.6,MS(0x22262c,{metalness:0}),0,.28,.06);for(let k=0;k<3;k++){const t=new THREE.Mesh(new THREE.TorusGeometry(.12,.025,5,10),MS(0xd8dee8,{metalness:.8,roughness:.25}));t.rotation.x=Math.PI/2;t.position.set(0,.06+k*.07,.06);g.add(t)}}
  else if(kind==='chute'){b(.6,.7,.3,MS(0xff8a1f,{metalness:0,roughness:.8}),0,.45,0);b(.62,.14,.32,MS(0xd8281c,{metalness:0}),0,.84,0);b(.06,.7,.34,MS(0x222222,{metalness:0}),-.18,.45,0);b(.06,.7,.34,MS(0x222222,{metalness:0}),.18,.45,0);const rg=new THREE.Mesh(new THREE.TorusGeometry(.1,.025,5,10),MS(0xd8dee8,{metalness:.8}));rg.position.set(0,.5,.18);g.add(rg)}
  else if(kind==='dowse'){const wd=MS(0x8a5a2a,{metalness:0,roughness:.9});const h=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,.6,6),wd);h.position.y=.3;g.add(h);for(const s of[-1,1]){const a=new THREE.Mesh(new THREE.CylinderGeometry(.035,.04,.6,6),wd);a.position.set(s*.16,.82,0);a.rotation.z=-s*.5;g.add(a)}const gm=new THREE.Mesh(new THREE.OctahedronGeometry(.07,0),MS(0x8ff0ff,{emissive:0x30c8e8,emissiveIntensity:1,metalness:.2}));gm.position.set(0,.6,0);g.add(gm)}
  else if(kind==='salts'){const v=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.42,10),MS(0xe8f4ff,{metalness:.1,roughness:.15,transparent:true,opacity:.8}));v.position.y=.26;g.add(v);const cp=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.1,10),MS(0x2a6ad8,{metalness:0}));cp.position.y=.52;g.add(cp);b(.2,.02,.2,MS(0xffffff,{metalness:0}),0,.26,.0).scale.set(.01,1,1);b(.05,.14,.01,MS(0xd8281c,{metalness:0}),0,.26,.105);b(.14,.05,.01,MS(0xd8281c,{metalness:0}),0,.26,.105)}
  else if(kind==='lucky'){const cn=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.07,16),MS(0xf0c040,{emissive:0xc08a10,emissiveIntensity:.5,metalness:.8,roughness:.25}));cn.rotation.x=Math.PI/2;cn.position.y=.5;g.add(cn);for(let k=0;k<4;k++){const a=k*Math.PI/2+.4,lf=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),MS(0x3aa84a,{emissive:0x1a6a2a,emissiveIntensity:.6,metalness:0}));lf.position.set(Math.cos(a)*.1,.5+Math.sin(a)*.1,.05);g.add(lf)}}
  else if(kind==='apple'){const a=new THREE.Mesh(new THREE.SphereGeometry(.34,14,10),MS(0xd23a2e,{metalness:0,roughness:.45}));a.scale.y=.92;a.position.y=.34;g.add(a);const st=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.16,5),MS(0x5a3a1c,{metalness:0}));st.position.y=.7;g.add(st);const lf=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),MS(0x3aa84a,{metalness:0}));lf.scale.set(1.6,.35,.8);lf.position.set(.1,.72,0);lf.rotation.z=.4;g.add(lf)}
  else if(kind==='coconut'){const c=new THREE.Mesh(new THREE.SphereGeometry(.36,14,10),MS(0x5b3b22,{metalness:0,roughness:.95}));c.position.y=.36;g.add(c);for(let k=0;k<3;k++){const a=k*2.094+.5,e=new THREE.Mesh(new THREE.SphereGeometry(.05,6,5),MS(0x2b1a0e,{metalness:0}));e.position.set(Math.cos(a)*.14,.62,Math.sin(a)*.14);g.add(e)}}
  return g};
 // ---------- pitons ----------
 const pitonMesh=(p,n)=>{const m=D.proc('piton');m.scale.setScalar(.3);m.position.copy(p);m.quaternion.setFromUnitVectors(V(0,1,0),n.clone());Ctx.world.add(m);return m};
 function addAnchor(pos,n,mine,rope){   // rope: one rung of a Rope Cannon / Anti-Rope line. Rungs never rip out and don't use up the 8 piton slots (the oldest rungs go once 40 exist)
  const pit=D.anchors.filter(a=>!a.rope),rg=D.anchors.filter(a=>a.rope);
  if(!rope&&pit.length>=8){D.anchors.splice(D.anchors.indexOf(pit[0]),1);rm(pit[0].mesh)}
  if(rope&&rg.length>=40){D.anchors.splice(D.anchors.indexOf(rg[0]),1);rm(rg[0].mesh)}
  const a={pos:pos.clone(),n:n.clone(),mesh:pitonMesh(pos,n),holds:0,mine,rope:!!rope};D.anchors.push(a);return a}
 D.addAnchor=addAnchor;
 // a hanging (dir=-1) or floating (dir=+1) rope: `count` rungs, 1.6 m apart, starting at the hit point
 D.rope=(pt,n,dir,count,mine)=>{const T=Ctx.THREE,mat=new T.MeshStandardMaterial({color:dir>0?0xa070e8:0xc8a070,roughness:.9});
  for(let i=0;i<count;i++){const q=pt.clone().addScaledVector(n,.12);q.y+=dir*i*1.6;const a=addAnchor(q,n,mine,true);
   if(i<count-1&&a.mesh){const seg=new T.Mesh(new T.CylinderGeometry(.03,.03,1.6,6),mat),inv=a.mesh.quaternion.clone().invert();seg.quaternion.copy(inv);seg.position.set(0,dir*.8,0).applyQuaternion(inv);a.mesh.add(seg)}}
  if(mine&&Net.open)Net.send({t:'x',k:'ropeline',p:pt.toArray().map(v=>+v.toFixed(2)),n:n.toArray().map(v=>+v.toFixed(2)),d:dir,c:count})};
 // Hang from a piton: while you are gripping the wall within reach of one (yours or a teammate's) you clip in and rest: no stamina drain, stamina and forearm pump recover.
 D.rest=null;
 // The piton you are looking at (within reach): returns a grab point {pt,n,d,piton:true} so the normal GRAB key hangs you from it. Pitons are always solid holds.
 D.aimPiton=(o,d,reach)=>{let best=null,bt=1e9;for(const a of D.anchors){const v=_a.copy(a.pos).sub(o),t=v.dot(d);if(t<.2||t>reach)continue;if(v.addScaledVector(d,-t).length()>.85+t*.12)continue;if(t<bt){bt=t;best=a}}
  return best?{pt:best.pos.clone(),n:best.n.clone(),d:bt,piton:true}:null};
 const _a=V();
 D.pitonRest=()=>{const P=Ctx.P;if(!P.on||P.rag||!(P.hand[0]||P.hand[1]))return null;for(const a of D.anchors){if(P.p.distanceTo(a.pos)<1.3)return a;for(let i=0;i<2;i++){const h=P.hand[i];if(h&&h.pt.distanceTo(a.pos)<1.25)return a}}return null};
 D.canPiton=()=>{const c=Ctx.camera,d=V(0,0,-1).transformDirection(c.matrixWorld);return !!Ctx.march(c.position,d,3.2)};
 D.usePiton=()=>{const c=Ctx.camera,d=V(0,0,-1).transformDirection(c.matrixWorld),h=Ctx.march(c.position,d,3.2);if(!h){Ctx.msg('Aim at solid rock within reach',1.6);return false}
  addAnchor(h.pt.clone().addScaledVector(h.n,.03),h.n,true);Net.open&&Net.send({t:'x',k:'piton',p:h.pt.toArray().map(v=>+v.toFixed(2)),n:h.n.toArray().map(v=>+v.toFixed(2))});if(typeof Sfx!=='undefined'){Sfx.rope('click');Sfx.thump(900,.05,.2)}Evt.emit('piton',{})};
 const _t=V();
 function tetherUpdate(dt,hang){const P=Ctx.P,g=P.groundT>0;let best=null;for(const a of D.anchors){const dy=P.p.y-a.pos.y;if(dy<-1||dy>26)continue;const h=Math.hypot(a.pos.x-P.p.x,a.pos.z-P.p.z);if(h>14)continue;if(!best||a.pos.y>best.pos.y)best=a}
  D.tether=best;if(!best){if(D.line)D.line.visible=false;return}
  const dist=best.pos.distanceTo(P.p);if(hang||g){D.slack=Math.max(3,dist+2.4);D.fallen=false}
  if(!hang&&!g&&!P.rag&&P.v.y<-4&&dist>D.slack){const ex=dist-D.slack,dir=_t.copy(best.pos).sub(P.p).multiplyScalar(1/dist);P.v.addScaledVector(dir,Math.min(30,ex*16)*dt);P.v.y*=Math.exp(-dt*(3+ex*2));
   if(!D.fallen&&P.v.y>-6){D.fallen=true;best.holds++;Evt.emit('catch',{});Ctx.msg('Piton held!',1.6);if(typeof Sfx!=='undefined'){Sfx.rope('creak');Sfx.thump(60,.2,.5)}
    if(!best.rope&&(best.holds>=3||Math.random()<.18)){Ctx.msg('The piton ripped out!',2);rm(best.mesh);D.anchors.splice(D.anchors.indexOf(best),1)}}}
  if(!D.line){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(12*3),3));D.line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xe8b84a}));D.line.frustumCulled=false;Ctx.scene.add(D.line)}
  const a=D.line.geometry.attributes.position,from=V(P.p.x,P.p.y-.5,P.p.z),sag=Math.max(0,D.slack-dist)*.25;D.line.visible=true;for(let i=0;i<12;i++){const u=i/11;a.setXYZ(i,lerp(best.pos.x,from.x,u),lerp(best.pos.y,from.y,u)-Math.sin(u*Math.PI)*sag,lerp(best.pos.z,from.z,u))}a.needsUpdate=true}
 // ---------- icy rock + ice axe ----------
 const iceNow=(pt,n)=>{const b=Zone.at(Math.max(0,pt.y));if(b!=='alpine'&&b!=='caldera')return false;if(Zone.level===5||Zone.level===2)return false;if(n.y>.75)return false;const W=typeof Weather!=='undefined'?Weather:null;return(W&&(W.st.snow>.3||W.snowAmt>.25||W.st.storm>.5||W.st.fog>.7))||pt.y>Ctx.PEAK*.82};
 D.gripMul=()=>(D.icy?(D.axe?.8:1.5):1)*(D.tether&&D.hanging?.88:1);
 D.slipMul=()=>D.icy&&!D.axe?3:1;
 // ---------- crumbling holds ----------
 const cell=pt=>Math.floor(pt.x/1.4)+','+Math.floor(pt.y/1.4)+','+Math.floor(pt.z/1.4),loose=c=>hash32(c+'|'+(Mode.daily?Cal.day():'k'))%100<6;
 D.broken_=pt=>{const t=D.broken.get(cell(pt));return t&&t>performance.now()};
 D.isBroken=D.broken_;
 function crumble(dt,hang){const P=Ctx.P;if(!hang||D.rest||!Mod.rough()){D.strain.clear();return}const wet=typeof Weather!=='undefined'?1+Weather.wetAmt*1.2:1;
  for(let i=0;i<2;i++){const h=P.hand[i];if(!h)continue;const c=cell(h.pt);if(!loose(c))continue;if(D.broken.get(c)>performance.now())continue;
   let s=(D.strain.get(c)||0);if(s===0){Evt.emit('crumbleWarn',{pt:h.pt});if(typeof Sfx!=='undefined')Sfx.pebbles(h.pt.clone(),3);if(typeof Life!=='undefined')Life.puff(h.pt,'rock',4,.8,.3)}
   s+=dt*wet;D.strain.set(c,s);if(s>.55&&!D._warned[c]){D._warned[c]=1;Ctx.msg('The rock is crumbling!',1.4)}
   if(s>1.35){D.broken.set(c,performance.now()+9e4);D.strain.delete(c);for(let k=0;k<2;k++)if(P.hand[k]&&cell(P.hand[k].pt)===c){P.hl[k]=1.6;P.hand[k]=null}if(!P.hand[0]&&!P.hand[1])P.regrab=.5;
    Evt.emit('crumble',{pt:h.pt});if(typeof Sfx!=='undefined')Sfx.rockfall(h.pt.clone());if(typeof Life!=='undefined'){Life.puff(h.pt,'dust',10,1.8,.6);for(let k=0;k<4;k++)Life.spawnRock(h.pt.clone(),V((Math.random()-.5)*2,-1-Math.random(),(Math.random()-.5)*2),.06+Math.random()*.1)}Ctx.msg('The hold broke!',1.4);break}}}
 // ---------- forearm pump ----------
 function pump(dt,hang){const P=Ctx.P,f=D.pump,g=P.groundT>0;
  for(let i=0;i<2;i++){const held=!!P.hand[i],other=!!P.hand[1-i];if(P.hl[i]>0)P.hl[i]-=dt;
   if(held&&hang&&!D.rest){f[i]+=dt*(other?.014:.036)*gripX()*(typeof Mod!=='undefined'?Mod.d.stam:1)*(P.chalk>0?.55:1)}else f[i]=Math.max(0,f[i]-dt*(D.rest?.3:g?.35:.13));
   if(f[i]>=1&&held){P.hl[i]=4;P.hand[i]=null;f[i]=.8;Ctx.msg((i?'Right':'Left')+' forearm is pumped!',1.8);if(!P.hand[0]&&!P.hand[1])P.regrab=.6}}}
 // ---------- fire: hands-on cooking, warm rests and team recovery ----------
 D.nearFire=()=>{let b=null,bd=25;for(const f of Ctx.FIRES){if(f.cold)continue;const d=f.pos.distanceToSquared(Ctx.P.p);if(d<bd){bd=d;b=f}}return b};
 D.interactFire=()=>{const P=Ctx.P,f=D.nearFire();if(!f||f.pos.distanceToSquared(P.p)>3.6*3.6||P.rag||P.hand[0]||P.hand[1])return false;
  if(P.groundT<=0){Ctx.msg('Find a safe, flat spot beside the fire first',1.8);return true}
  const raw=Ctx.KINDS.findIndex(k=>k.n==='Mushroom'),cooked=Ctx.KINDS.findIndex(k=>k.n==='Roasted mushroom'),slot=P.bag.indexOf(raw);
  if(slot>=0&&cooked>=0){P.bag[slot]=cooked;P.uses[slot]=null;Ctx.dirty();D.restUntil=0;Ctx.msg('Mushroom roasted! Use it from your pack for a hearty meal',2.6);if(typeof Sfx!=='undefined'&&Sfx.cook)Sfx.cook();Evt.emit('item',{act:'cook',name:'Mushroom'});return true}
  D.restUntil=performance.now()+6500;D.restFire=f;Ctx.msg('Taking a breather by the fire… stamina and warmth recover',2.5);if(typeof Sfx!=='undefined'&&Sfx.camp)Sfx.camp();return true};
 function fireRest(dt){const P=Ctx.P,f=D.nearFire();D.atFire=!!f;if(!f||P.groundT<=0||P.rag)return;let n=0;for(const p of Ctx.peers.values())if(p.g.position.distanceToSquared(f.pos)<64&&!p.dn)n++;
  const resting=D.restUntil>performance.now()&&D.restFire===f;
  if(resting){P.st=Math.min(P.stMax,P.st+dt*13);P.te=Math.min(100,P.te+dt*9)}
  if(n>0){P.st=Math.min(P.stMax,P.st+dt*4.5*n);P.te=Math.min(100,P.te+dt*5*n);if(!D._warned.team){D._warned.team=1;Ctx.msg('Team rest: you recover faster together',2.2)}}
  if(!resting&&D.restUntil>0&&D.restUntil<=performance.now()){D.restUntil=0;D.restFire=null;Ctx.msg('Break finished. Back on the trail!',1.5)}}
 // ---------- gifts ----------
 D.give=()=>{const P=Ctx.P;let best=null,bd=4.6;for(const [id,p] of Ctx.peers){const d=p.g.position.distanceTo(P.p);if(d<bd&&!p.dn){bd=d;best=id}}if(best===null){Ctx.msg('No teammate within reach',1.5);return}
  let s=[0,1,2,3,4,5,6].find(i=>P.bag[i]!=null);if(s===undefined){Ctx.msg('You have nothing to give',1.5);return}const ki=P.bag[s],u=P.uses[s];P.bag[s]=null;P.uses[s]=null;Ctx.dirty();Net.send({t:'x',k:'gift',to:best,ki,u,n:S.name});Ctx.msg('You gave '+Ctx.KINDS[ki].n,1.8);if(typeof Sfx!=='undefined')Sfx.rustle(null,.5)};
 const addItem=(ki,u)=>{const P=Ctx.P;const s=P.bag.indexOf(null);if(s<0)return false;P.bag[s]=ki;P.uses[s]=u==null?null:u;Ctx.dirty();return true};
 // ---------- downed / revive (PEAK rules) ----------
 // Damage past the bar (0 health) knocks you out. You drop what is in your hands, cannot move or use items, and a 60 s death timer runs.
 // A teammate has to USE A HEALING ITEM on you (Bandages, First Aid Kit, Cure-All...) to bring you back: no free hold-to-revive.
 // P.down.over = how far past the bar the damage went. Each heal must beat it, so a big fall can take more than one bandage.
 // Hold E for 3 s to give up. If nobody is left standing, the timer collapses and the team is wiped.
 const alivePeers=()=>[...Ctx.peers.values()].filter(p=>!p.dn);
 D.DEATH_T=60;D.GIVEUP_T=3;
 D.kind='solo';   // why D.dead() last returned true: 'void' | 'giveup' | 'timeout' | 'sacrifice' | 'team' | 'solo'  (main.js passes it to Death.begin)
 D.dmgMul=()=>{const P=Ctx.P;return P.shield>0?0:P.skel>0?2:1};   // Fortified Milk / Ancient Idol-style shield, Book of Bones skeleton
 // knocked out: everything in your hands falls to the floor beside you (the backpack stays on, like PEAK)
 function dropHands(){const P=Ctx.P;let n=0;
  for(let i=0;i<3;i++){const ki=P.bag[i];if(ki==null)continue;const a=i*2.1+Math.random()*.6,x=P.p.x+Math.cos(a)*1.1,z=P.p.z+Math.sin(a)*1.1;
   let y=Ctx.floorAt(x,z,P.p.y,P.p.y-Ctx.EYE-3);if(y===null)y=Ctx.floorAt(P.p.x,P.p.z,P.p.y,P.p.y-Ctx.EYE-3);if(y===null)continue;
   const u=P.uses[i];P.bag[i]=null;P.uses[i]=null;const o=Ctx.mkItem(ki,V(x,y,z),u);if(o&&typeof Loot!=='undefined'&&Loot.live())Loot.sendDrop(o);n++}
  if(n)Ctx.dirty();return n}
 // Checkpoint Flag: when the timer would kill you, you get up at the flag instead with the statuses you had when you planted it
 function useFlag(){const P=Ctx.P,f=P.flag;if(!f)return false;P.flag=null;P.down=null;Ctx.getUp&&Ctx.getUp();P.p.set(f.p[0],f.p[1],f.p[2]);P.v.set(0,0,0);Object.assign(P,{hp:Math.max(40,f.hp),st:f.st,hu:f.hu,te:f.te});if(typeof ScoutShield!=='undefined')ScoutShield.reset();   // teleport + health jump are earned: tell the offline audit
  Ctx.msg('The checkpoint flag pulls you back to your feet!',3.5);return true}
 D.dead=()=>{const P=Ctx.P;if(P.p.y<-40||!isFinite(P.p.y)){P.down=null;D.kind='void';return true}
  if(P.sac){P.sac=false;P.down=null;D.kind='sacrifice';return true}
  const end=k=>{D.kind=k;return !useFlag()};
  if(P.down){if(P.hp<1){P.down.over=Math.min(100,(P.down.over||0)+(1-P.hp));P.hp=1}   // hurt while out cold: you need even more healing
   if(P.down.giveUp)return end('giveup');
   if(P.down.t>=D.DEATH_T)return end('timeout');
   if(!alivePeers().length)return end('team');
   return false}
  if(P.hp<=0&&typeof Wit!=='undefined'&&Wit.wipe())return false;   // Whatever It Takes: no knock-out, you wipe out and respawn
  if(P.hp<=0){if(P.carry)D.drop(true);if(Net.open&&alivePeers().length>0){P.down={t:0,spec:0,gu:0,giveUp:false,carry:null,over:Math.min(80,Math.max(0,-P.hp))};P.hp=1;D._dnMsg=0;Ctx.startRag(P.v.clone(),999);if(P.rag)P.rag.min=1e9;   // already ragdolled when you died? keep the body limp too
    const n=dropHands();Ctx.msg('You passed out! A teammate must use a healing item on you'+(n?' (you dropped what was in your hands)':''),4);Evt.emit('down',{});return false}
   D.kind=Net.open?'team':'solo';return !useFlag()}
  return false};
 // a teammate used a healing item on you. `h` is how much health it restores; it must beat the damage that put you over the bar
 D.revived=(h,who,item,from)=>{const P=Ctx.P;if(!P.down)return;h=+h>0?Math.min(+h,200):30;const over=P.down.over||0;
  const ack=(ok,left)=>{if(from!=null&&Net.open)try{Net.send({t:'x',k:'revack',to:from,ok,left,n:S.name})}catch(e){}};
  if(h<over){P.down.over=over-h;ack(false,Math.ceil(P.down.over));Ctx.msg((who||'A teammate')+' used '+(item||'a healing item')+' on you, but you are still out cold ('+Math.ceil(P.down.over)+' more healing needed)',3.5);return}
  P.down=null;P.hp=Math.max(12,Math.min(100,h-over));P.shield=Math.max(P.shield||0,2.5);   // a couple of seconds of grace so whatever hurt you can't knock you straight out again
  ack(true,0);Ctx.getUp();Ctx.msg((who||'A teammate')+' brought you back'+(item?' with '+item:'')+'!',3)};
 // nearest knocked-out teammate within reach (healing items are used on them automatically)
 // lock: an id you already chose (e.g. mid-animation), only checks they are still down and within reach. Otherwise: if you are hurt yourself and looking away from them, the item is for you.
 D.downedNear=lock=>{const P=Ctx.P;if(P.down||!Ctx.peers.size)return null;
  if(lock!=null){const p=Ctx.peers.get(lock);return p&&p.dn&&p.g.position.distanceTo(P.p)<5.6?lock:null}
  let best=null,bd=4.8;const fw=V(-Math.sin(P.yaw),0,-Math.cos(P.yaw)),v=V();
  for(const [id,p] of Ctx.peers){if(!p.dn)continue;const d=p.g.position.distanceTo(P.p);if(d>=bd)continue;
   if(P.hp<60){v.copy(p.g.position).sub(P.p);v.y=0;if(v.lengthSq()>.6&&v.normalize().dot(fw)<.35)continue}
   bd=d;best=id}
  return best};
 D.healDowned=(id,k)=>{const p=Ctx.peers.get(id);if(!p)return false;Net.send({t:'x',k:'revive',to:id,n:S.name,h:k.heal,it:k.n});Ctx.msg('You used '+k.n+' on '+(p.n||'your teammate'),2.6);Evt.emit('help',{id});return true};
 // pressing E next to a knocked-out teammate: explain what to do (there is no free revive any more)
 // E next to a knocked-out teammate (and no item to pick up) carries them; E again puts them down. (main.js pickup() calls this.)
 D.tryRevive=()=>{const P=Ctx.P;if(P.down||!Net.open)return false;if(P.carry){D.drop(false);return true}return D.carryToggle()};
 // ---------- carrying a knocked-out teammate (PEAK): E picks them up / puts them down. Their death timer pauses while they are on your back. ----------
 D._carried=new Map();   // teammate id -> carrier id, so everyone's prompt can say "being carried"
 const nearestDowned=r=>{const P=Ctx.P;let best=null,bd=r;for(const [id,p] of Ctx.peers){if(!p.dn)continue;const d=p.g.position.distanceTo(P.p);if(d<bd){bd=d;best=id}}return best};
 D.carryToggle=()=>{const P=Ctx.P;if(P.down||P.rag||!Net.open)return false;
  if(P.carry){D.drop(false);return true}
  const id=nearestDowned(3.4);if(id===null)return false;if(D._carried.has(id)){Ctx.msg('Someone is already carrying them',1.6);return true}
  const p=Ctx.peers.get(id);P.carry={id};D._carried.set(id,Net.myId);try{Net.send({t:'x',k:'carry',tid:id,on:1})}catch(e){}
  Ctx.msg('You picked up '+(p.n||'your teammate')+'. Their timer is paused. Press '+(typeof keyName==='function'?keyName(Ctx.K.pickup):'E')+' to put them down',4);return true};
 D.drop=quiet=>{const P=Ctx.P,c=P.carry;if(!c)return;P.carry=null;D._carried.delete(c.id);try{Net.send({t:'x',k:'carry',tid:c.id,on:0})}catch(e){}
  if(!quiet){const p=Ctx.peers.get(c.id);Ctx.msg('You put '+((p&&p.n)||'them')+' down',2)}};
 // where the carried body rides: over the carrier's shoulder, a little behind
 D.carryTarget=()=>{const P=Ctx.P;if(!P.down||!P.down.carry)return null;const c=Ctx.peers.get(P.down.carry);if(!c)return null;const g=c.g.position,ty=c.ty||0;return V(g.x+Math.sin(ty)*.3,g.y+1.15,g.z+Math.cos(ty)*.3)};
 // camera: you start out looking at your own body ("spectating: yourself"); Space cycles through teammates
 D.specName=()=>{const P=Ctx.P;if(!P.down)return'';const al=alivePeers();return P.down.spec===0||!al.length?'YOURSELF':String(al[(P.down.spec-1)%al.length].n||'TEAMMATE').toUpperCase()};
 D.camera=(cam,dt)=>{const P=Ctx.P;if(!P.down)return false;const al=alivePeers();if(!al.length){P.down.spec=0;return false}if(P.down.spec===0)return false;const p=al[(P.down.spec-1)%al.length],g=p.g.position,ty=p.ty||0;
  cam.position.lerp(V(g.x+Math.sin(ty)*5.5,g.y+2.8,g.z+Math.cos(ty)*5.5),Math.min(1,dt*4));cam.lookAt(g.x,g.y+1.2,g.z);return true};
 // ---------- twin plates ----------
 function buildPlates(){const S=Ctx.SURF;const saved=Store.get('plates_'+Zone.level+Mode.kind+(Mode.daily?Cal.day():''),[]);
  Ctx.FIRES.forEach((f,fi)=>{let a=null,b=null,tries=30000;while(tries-->0&&!(a&&b)){const s=S[(R()*S.length)|0];if(s.ny<.9)continue;const d=Math.hypot(s.x-f.pos.x,s.z-f.pos.z);if(d<7||d>34||Math.abs(s.y-f.pos.y)>4)continue;
    if(!a)a=s;else{const e=Math.hypot(s.x-a.x,s.z-a.z);if(e>6&&e<14&&Math.abs(s.y-a.y)<2)b=s}}
   if(!(a&&b))return;const mk=s=>{const g=new THREE.Group(),st=new THREE.Mesh(new THREE.CylinderGeometry(.95,1.05,.16,14),new THREE.MeshStandardMaterial({color:0x7d7468,roughness:1,flatShading:true})),ring=new THREE.Mesh(new THREE.TorusGeometry(.78,.05,6,20),new THREE.MeshStandardMaterial({color:0x222,emissive:0x7fd8ff,emissiveIntensity:.8}));ring.rotation.x=Math.PI/2;ring.position.y=.1;st.position.y=.05;g.add(st,ring);g.position.set(s.x,s.y,s.z);Ctx.world.add(g);return{g,ring,x:s.x,y:s.y,z:s.z,on:0}};
   D.plates.push({a:mk(a),b:mk(b),t:0,done:saved.includes(fi),fi,mid:V((a.x+b.x)/2,Math.max(a.y,b.y),(a.z+b.z)/2)})})}
 const occupied=p=>{const P=Ctx.P;if(Math.hypot(P.p.x-p.x,P.p.z-p.z)<1.15&&Math.abs(P.p.y-Ctx.EYE-p.y)<1.2)return 1;
  for(const q of Ctx.peers.values())if(Math.hypot(q.g.position.x-p.x,q.g.position.z-p.z)<1.15&&Math.abs(q.g.position.y-p.y)<1.5)return 2;
  for(const it of Ctx.items)if(it.userData.k.kg>=2.5&&Math.hypot(it.position.x-p.x,it.position.z-p.z)<1.1&&Math.abs(it.position.y-p.y)<1.6)return 3;return 0};
 D.occupied=occupied;
 function platesUpdate(dt){const cam=Ctx.camera.position,tt=performance.now()/400;
  for(const pl of D.plates){if(pl.done)continue;if(pl.mid.distanceToSquared(cam)>70*70)continue;const oa=occupied(pl.a),ob=occupied(pl.b);pl.a.ring.material.emissiveIntensity=oa?2.2:.5+.3*Math.sin(tt);pl.b.ring.material.emissiveIntensity=ob?2.2:.5+.3*Math.sin(tt+1.5);
   if(!pl._hint&&(pl.a.g.position.distanceToSquared(cam)<36||pl.b.g.position.distanceToSquared(cam)<36)){pl._hint=1;Ctx.msg('Twin plates: stand on one, a friend (or a heavy item) on the other',3.5)}
   if(oa&&ob&&(oa!==1||ob!==1)){pl.t+=dt;if(pl.t>1.2){pl.done=true;const s=Store.get('plates_'+Zone.level+Mode.kind+(Mode.daily?Cal.day():''),[]);s.push(pl.fi);Store.set('plates_'+Zone.level+Mode.kind+(Mode.daily?Cal.day():''),s);
     const y=pl.mid.y;Ctx.mkCase(V(pl.mid.x+1.6,y,pl.mid.z),['First Aid Kit','Piton','Piton'],'rare');Ctx.mkCase(V(pl.mid.x-1.6,y,pl.mid.z));Ctx.msg('The plates hum. A supply cache appears!',4);Evt.emit('plates',{});if(typeof Exped!=='undefined')Exped.award('plates');if(typeof Sfx!=='undefined')Sfx.fanfare()}}else pl.t=0}}
 // ---------- DOM ----------
 let hud;function ui(){if(hud||!document.body)return;const st=document.createElement('style');st.textContent=`#pump{position:fixed;left:calc(50% - min(33vw,310px) - 50px);bottom:26px;display:flex;gap:6px;pointer-events:none}#pump i{display:block;width:12px;height:34px;border:3px solid var(--cream);border-radius:8px;background:#0d1b1c;position:relative;overflow:hidden}#pump b{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(#f8c93c,#f2501e)}
 #dnb{position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,#0000 50%,#b3261e77 100%);color:#fff;text-align:center;font-size:15px;text-shadow:0 2px 0 #000a;z-index:6}#dnb .sp{position:absolute;left:50%;top:14px;transform:translateX(-50%);background:#0d2a2ccc;border:3px solid #f4ecd6;border-radius:12px;padding:5px 28px;min-width:160px;box-shadow:0 4px 0 #0006}#dnb .sp small{display:block;font-size:11px;opacity:.75;letter-spacing:.06em;text-transform:uppercase}#dnb .sp b{font-size:18px;color:#f7d95e;letter-spacing:.06em}#dnb .gu{position:absolute;left:50%;top:76px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;font-size:14px;background:#000a;border-radius:20px;padding:5px 12px}#dnb .gb{position:relative;width:min(34vw,260px);height:12px;border-radius:6px;background:#0008;border:2px solid #000;overflow:hidden}#dnb .gb i{position:absolute;left:0;top:0;bottom:0;background:#8a6cd8;transition:width .25s linear}#dnb .gb u{position:absolute;left:0;top:0;bottom:0;background:#e5483a;text-decoration:none}#dnb .sk{font-size:17px}#dnb kbd{background:#f4ecd6;color:#2b1a0e;border-radius:6px;padding:1px 7px;font-size:13px;font-weight:700;box-shadow:0 2px 0 #6b4423}#dnb .kt{position:absolute;left:0;right:0;top:24vh;font-size:34px;letter-spacing:.04em}#dnb .kt small{display:block;font-size:15px;letter-spacing:0;margin:6px auto 0;max-width:min(560px,90vw)}#dnb .pl{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:10px}#dnb .pl span{background:#000a;border-radius:16px;padding:3px 12px;font-size:13px}#dnb .pl .hot{background:#b3261eee}#rvb{position:fixed;left:50%;top:58%;width:200px;margin-left:-100px;height:14px;border:3px solid var(--cream);border-radius:9px;background:#0008;z-index:6;pointer-events:none}#rvb i{display:block;height:100%;background:#7fd22f}
 #lampb{position:fixed;left:18px;bottom:222px;color:#fff;font-size:13px;text-shadow:0 2px 0 #000a;pointer-events:none}`;document.head.appendChild(st);
  hud={p:document.createElement('div'),d:document.createElement('div'),r:document.createElement('div'),l:document.createElement('div')};hud.p.id='pump';hud.p.innerHTML='<i><b></b></i><i><b></b></i>';hud.d.id='dnb';hud.r.id='rvb';hud.r.innerHTML='<i></i>';hud.l.id='lampb';
  for(const k in hud){hud[k].classList.add('hide');document.body.appendChild(hud[k])}}
 // ---------- per frame ----------
 D.update=dt=>{if(!hud)ui();const P=Ctx.P;if(!P.hl)P.hl=[0,0];const hang=!!(P.hand[0]||P.hand[1]);D.hanging=hang;
  if(P.on&&!P.rag){D.axe=hasKind('Ice axe')||P.cramp>0;const h=P.hand[0]||P.hand[1];D.icy=!!(hang&&h&&iceNow(h.pt,h.n));if(D.icy&&!D._warned.ice){D._warned.ice=1;Ctx.msg(D.axe?'Icy rock: your ice axe bites':'Icy rock! An ice axe would help',2.4)}
   D.rest=hang?D.pitonRest():null;if(D.rest&&!D._wasRest)Ctx.msg('Hanging on the piton: stamina is recovering',2.2);D._wasRest=!!D.rest;
   if(!hang&&!D.rest&&((D._ph=(D._ph||0)+1)%8===0)){const cam=Ctx.camera,hp=D.aimPiton(V(P.p.x,P.p.y-.1,P.p.z),V(0,0,-1).transformDirection(cam.matrixWorld),2.6);if(hp&&!D._pitHint){D._pitHint=1;Ctx.msg('Press grab to hang on the piton and recover stamina',2.4)}else if(!hp)D._pitHint=0}
   tetherUpdate(dt,hang);crumble(dt,hang);pump(dt,hang);fireRest(dt);platesUpdate(dt);
   if(P.hand[0]===null&&P.hand[1]===null&&D.pump[0]<.3&&D.pump[1]<.3){}}
  else if(P.on&&D.line)D.line.visible=false;
  // knocked out: the death timer runs, hold E (or Enter) for 3 s to give up
  if(P.down){if(P.down.carry){const c=Ctx.peers.get(P.down.carry);if(!c||c.dn||!Net.open){P.down.carry=null}}if(!P.down.carry)P.down.t+=dt;const held=keys[Ctx.K.pickup]||keys['Enter']||keys['NumpadEnter'];P.down.gu=held?(P.down.gu||0)+dt:0;if(P.down.gu>=D.GIVEUP_T)P.down.giveUp=true;
   const left=Math.max(0,D.DEATH_T-P.down.t),hk=typeof keyName==='function'?keyName(Ctx.K.pickup):'E',over=Math.ceil(P.down.over||0);
   hud.d.classList.remove('hide');
   if(hud._ds!==D.specName()+'|'+hk){hud._ds=D.specName()+'|'+hk;hud.d.innerHTML='<div class="sp"><small>spectating:</small><b>'+D.specName()+'</b></div><div class="gu"><span class="sk">\u2620</span><div class="gb"><i></i><u></u></div><em>give up</em><kbd>'+hk+'</kbd></div><div class="kt">PASSED OUT<small>A teammate needs to use a healing item on you</small><div class="pl"><span class="o"></span><span class="t"></span><span>Space: change view</span></div></div>'}
   hud.d.querySelector('.gb i').style.width=(left/D.DEATH_T*100).toFixed(1)+'%';hud.d.querySelector('.gb u').style.width=Math.min(100,P.down.gu/D.GIVEUP_T*100).toFixed(1)+'%';
   {const o=hud.d.querySelector('.pl .o'),t=hud.d.querySelector('.pl .t');o.textContent=over>0?over+' health over the bar':'any healing will do';o.className='o'+(over>0?' hot':'');t.textContent=P.down.carry?'being carried: timer paused':Math.ceil(left)+' s left';t.className='t'+(left<15&&!P.down.carry?' hot':'')}
  }else hud.d.classList.add('hide');
  if(hud.r)hud.r.classList.add('hide');
  // helper prompt: a knocked-out teammate nearby, how long they have left, and what you can do about it
  {const now=performance.now(),since=D._since||(D._since=new Map());let near=null,nd=16;
   for(const [id,p] of Ctx.peers){if(p.dn){if(!since.has(id))since.set(id,now)}else since.delete(id);if(p.dn&&!P.down){const d=p.g.position.distanceTo(P.p);if(d<nd){nd=d;near=[id,p]}}}
   for(const id of [...since.keys()])if(!Ctx.peers.has(id))since.delete(id);
   let el=D._help;if(!el){el=D._help=document.createElement('div');el.id='dnhelp';el.style.cssText='position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:6;pointer-events:none;text-align:center;color:#fff;text-shadow:0 2px 0 #000a;font-size:16px;line-height:1.25;background:#1b1209e6;border:3px solid #f4ecd6;border-radius:14px;padding:8px 18px 9px;box-shadow:0 4px 0 #0006;display:none;max-width:86vw';document.body.appendChild(el)}
   if(!near||!P.on){if(el.style.display!=='none')el.style.display='none'}
   else{const left=Math.max(0,Math.ceil(D.DEATH_T-(now-since.get(near[0]))/1000)),nm=near[1].n||'Your teammate',K=Ctx.KINDS,REV=['Bandages','First Aid Kit','Cure-All','Scout Effigy','Ritual Dagger','Book of Bones','Faerie Lantern','Cursed Skull'];
    let hand=-1,pack=-1;for(let i=0;i<7;i++){const k=P.bag[i]!=null&&K[P.bag[i]];if(k&&REV.includes(k.n)){if(i<3&&hand<0)hand=i;else if(i>=3&&pack<0)pack=i}}
    const carrier=D._carried.get(near[0]);const hk=typeof keyName==='function'?keyName(Ctx.K.pickup):'E';
    let l2;if(carrier!==undefined)l2=carrier===Net.myId?'You are carrying them. '+hk+' puts them down':'Being carried by '+((Ctx.peers.get(carrier)||{}).n||'a teammate');else if(nd>=4.8)l2='Get closer ('+Math.round(nd)+' m away)';else if(hand>=0)l2='Use '+K[P.bag[hand]].n+' (slot '+(hand+1)+') on them';else if(pack>=0)l2=K[P.bag[pack]].n+' is in your backpack: dig it out first';else l2='No healing item on you. Check what they dropped, or open a suitcase';
    if(carrier===undefined&&nd<3.4&&Net.open&&!P.carry)l2+=' \u00B7 '+hk+' to carry them';
    const html='<b style="color:#ff9a8a">'+nm+' is out cold</b> <span style="background:'+(carrier===undefined&&left<15?'#b3261e':'#0008')+';border-radius:10px;padding:1px 8px;margin-left:6px;font-size:14px">'+(carrier===undefined?left+' s':'carried')+'</span><br><small style="font-size:14px;opacity:.92">'+l2+'</small>';
    if(el._h!==html){el._h=html;el.innerHTML=html}if(el.style.display==='none')el.style.display='block'}}
  // carrier side: let go if they got up, left, or you can no longer carry
  if(P.carry){const c=Ctx.peers.get(P.carry.id);if(!c||!c.dn||P.down||P.rag||!Net.open){const quiet=!c||P.down||P.rag;if(c&&!c.dn)Ctx.msg('They are back on their feet',2);D.drop(quiet||!c)}}
  for(const [tid,cid] of [...D._carried])if(tid!==Net.myId&&!Ctx.peers.has(tid)||(cid!==Net.myId&&!Ctx.peers.has(cid)))D._carried.delete(tid);
  // heartbeat while you are out cold (faster when time is short)
  if(P.down){D._hb=(D._hb||0)-dt;if(D._hb<=0){D._hb=D.DEATH_T-P.down.t<15?.65:1.15;try{if(typeof Sfx!=='undefined'&&Sfx.thump){Sfx.thump(52,.14,.35);setTimeout(()=>{try{Sfx.thump(44,.12,.25)}catch(e){}},170)}}catch(e){}}}
  if(typeof Peak!=='undefined')Peak.update(dt);
  // HUD: pump bars while climbing; lamp battery
  const showP=P.on&&(hang||D.pump[0]>.05||D.pump[1]>.05);hud.p.classList.toggle('hide',!showP);if(showP){const b=hud.p.querySelectorAll('b');b[0].style.height=Math.min(100,D.pump[0]*100)+'%';b[1].style.height=Math.min(100,D.pump[1]*100)+'%'}
  const dn=typeof DayNight!=='undefined'&&DayNight.src==='headlamp';hud.l.classList.toggle('hide',!(P.on&&dn));if(dn)hud.l.textContent='\u{1F526} '+Math.round(DayNight.battery()*100)+'%'};
 // ---------- messages from teammates ----------
 D.recv=m=>{switch(m.k){
  case 'piton':if(typeof Ctx.scene!=='undefined')addAnchor(V(...m.p),V(...m.n),false);break;
  case 'ropeline':if(typeof Ctx.scene!=='undefined')D.rope(V(...m.p),V(...m.n),m.d>0?1:-1,Math.min(20,m.c|0),false);break;
  case 'gift':if(m.to===Net.myId){const ok=addItem(m.ki,m.u);if(ok){Ctx.msg((m.n||'A teammate')+' gave you a '+Ctx.KINDS[m.ki].n,2.4);if(typeof Sfx!=='undefined')Sfx.rustle(null,.5)}else Net.send({t:'x',k:'giftback',to:m.id,ki:m.ki})}break;
  case 'giftback':if(m.to===Net.myId){addItem(m.ki);Ctx.msg('Their pack was full. Item returned',2)}break;
  case 'revive':if(m.to===Net.myId&&Ctx.P.down)D.revived(m.h,m.n,m.it,m.id);break;
  case 'carry':{const me=m.tid===Net.myId;if(m.on){D._carried.set(m.tid,m.id);if(me&&Ctx.P.down){Ctx.P.down.carry=m.id;const c=Ctx.peers.get(m.id);Ctx.msg((c&&c.n||'A teammate')+' picked you up: your death timer is paused',3.5)}}
   else{D._carried.delete(m.tid);if(me&&Ctx.P.down&&Ctx.P.down.carry===m.id){Ctx.P.down.carry=null;Ctx.msg('You were put down. The death timer is running again',3)}}break}
  case 'revack':if(m.to===Net.myId)Ctx.msg(m.ok?(m.n||'Your teammate')+' is back on their feet!':(m.n||'Your teammate')+' is still out cold: '+(m.left|0)+' more healing needed',3.2);break;
  default:if(typeof Peak!=='undefined')Peak.recv(m)}};
 D._cell=cell;D._loose=loose;
 D.buildWorld=()=>{D.anchors.length=0;D.plates.length=0;D.broken.clear();D.strain.clear();D.tether=null;D.restUntil=0;D.restFire=null;if(D.line)D.line.visible=false;Sys.run('plates',buildPlates)};
 D.init=()=>{ui();D.inited=true;D.buildWorld()};
 Evt.on('levelReady',()=>{if(D.inited)D.buildWorld()});
 // ---------- input ----------
 addEventListener('keydown',e=>{const P=Ctx.P;if(!P||!P.on||e.repeat)return;const K=S.keys;
  if(e.code===K.lamp&&typeof DayNight!=='undefined')DayNight.toggle();else if(e.code===K.give)D.give();else if(P.down&&e.code===K.jump)P.down.spec=(P.down.spec+1)%(alivePeers().length+1);
  else if(K.help&&e.code===K.help)D.tryRevive()});
 return D})();
