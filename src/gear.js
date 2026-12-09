// Gear: the "risk and teamwork" layer. Global `Gear`. Hooks into main.js through Ctx and a handful of one-line calls.
//  pitons     : hammer one into rock you are looking at (<= 3.2 m), then GRAB it (look at it, press grab) to hang on it: no stamina drain and stamina recovers fast. The nearest piton below you catches a fall (rope goes taut, you swing up
//               short). Each piton holds 3 catches and can rip out under a big shock. Pitons are shared with your teammates.
//  ice axe    : carry it in a hand slot. Icy rock (steep alpine/caldera rock in snow, fog, storm or high up) drains grip faster and slips
//               more, unless you hold the axe.
//  crumbling  : ~6% of the rock is loose. It trickles dust when you grab it, then gives way if you stay on it; wet rock goes faster.
//  forearm pump: each hand tires separately; one-handed hanging pumps the loaded hand twice as fast; a pumped hand opens and cannot re-grab for 4 s.
//  fire       : roast mushrooms for a bigger boost; resting beside a fire with teammates restores stamina faster (+25% per extra friend, and warmth).
//  gifts      : give your first hand item (or backpack item) to the nearest teammate.
//  downed     : in multiplayer, hitting 0 health knocks you out (no timer, nothing teleports you); a teammate holds the help key for 2.5 s to revive you.
//               Spectate teammates with Space. Hold Enter for 2 s to give up. If nobody is left standing the team is wiped (death.js shows the run stats).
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
 function addAnchor(pos,n,mine){if(D.anchors.length>=8){const o=D.anchors.shift();rm(o.mesh)}D.anchors.push({pos:pos.clone(),n:n.clone(),mesh:pitonMesh(pos,n),holds:0,mine})}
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
    if(best.holds>=3||Math.random()<.18){Ctx.msg('The piton ripped out!',2);rm(best.mesh);D.anchors.splice(D.anchors.indexOf(best),1)}}}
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
 // ---------- downed / revive ----------
 const alivePeers=()=>[...Ctx.peers.values()].filter(p=>!p.dn);
 D.kind='solo';   // why D.dead() last returned true: 'void' | 'giveup' | 'team' | 'solo'  (main.js passes it to Death.begin)
 D.dead=()=>{const P=Ctx.P;if(P.p.y<-40||!isFinite(P.p.y)){P.down=null;D.kind='void';return true}
  if(P.down){if(P.hp<=0)P.hp=1;if(P.down.giveUp){D.kind='giveup';return true}if(!alivePeers().length){D.kind='team';return true}return false}   // knocked out: wait for a revive, no timer
  if(P.hp<=0&&typeof Wit!=='undefined'&&Wit.wipe())return false;   // Whatever It Takes: no knock-out, you wipe out and respawn
  if(P.hp<=0){if(Net.open&&alivePeers().length>0){P.down={t:0,spec:0,gu:0,giveUp:false};P.hp=5;D._dnMsg=0;Ctx.startRag(P.v.clone(),999);if(P.rag)P.rag.min=1e9;   // already ragdolled when you died? keep the body limp too
    Ctx.msg('You are knocked out! A teammate can revive you',3);Evt.emit('down',{});return false}D.kind=Net.open?'team':'solo';return true}return false};
 D.revived=()=>{const P=Ctx.P;P.down=null;P.hp=Math.max(P.hp,35);Ctx.getUp();Ctx.msg('You were revived!',2.5)};
 D.tryRevive=()=>{const P=Ctx.P;for(const [id,p] of Ctx.peers)if(p.dn&&p.g.position.distanceTo(P.p)<3.6){D.rv={id,t:0};return true}return false};
 D.camera=(cam,dt)=>{const P=Ctx.P;if(!P.down)return false;const al=alivePeers();if(!al.length){P.down.t=0;return false}const p=al[P.down.spec%al.length],g=p.g.position,ty=p.ty||0;
  cam.position.lerp(V(g.x+Math.sin(ty+3.14)*0+Math.sin(ty)*5.5,g.y+2.8,g.z+Math.cos(ty)*5.5),Math.min(1,dt*4));cam.lookAt(g.x,g.y+1.2,g.z);return true};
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
     const y=pl.mid.y;Ctx.mkCase(V(pl.mid.x+1.6,y,pl.mid.z),['Medkit','Piton','Piton'],'rare');Ctx.mkCase(V(pl.mid.x-1.6,y,pl.mid.z));Ctx.msg('The plates hum. A supply cache appears!',4);Evt.emit('plates',{});if(typeof Exped!=='undefined')Exped.award('plates');if(typeof Sfx!=='undefined')Sfx.fanfare()}}else pl.t=0}}
 // ---------- DOM ----------
 let hud;function ui(){if(hud||!document.body)return;const st=document.createElement('style');st.textContent=`#pump{position:fixed;left:calc(50% - min(33vw,310px) - 50px);bottom:26px;display:flex;gap:6px;pointer-events:none}#pump i{display:block;width:12px;height:34px;border:3px solid var(--cream);border-radius:8px;background:#0d1b1c;position:relative;overflow:hidden}#pump b{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(#f8c93c,#f2501e)}
 #dnb{position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,#0000 40%,#b3261e99 100%);color:#fff;text-align:center;padding-top:16vh;font-size:30px;text-shadow:0 3px 0 #000a;z-index:6}#dnb small{display:block;font-size:15px;margin-top:6px}#rvb{position:fixed;left:50%;top:58%;width:200px;margin-left:-100px;height:14px;border:3px solid var(--cream);border-radius:9px;background:#0008;z-index:6;pointer-events:none}#rvb i{display:block;height:100%;background:#7fd22f}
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
  // downed countdown + revive channel
  if(P.down){P.down.t+=dt;P.down.gu=(keys['Enter']||keys['NumpadEnter'])?(P.down.gu||0)+dt:0;if(P.down.gu>=2)P.down.giveUp=true;
   const mm=Math.floor(P.down.t/60),ss=String(Math.floor(P.down.t%60)).padStart(2,'0'),hk=typeof keyName==='function'?keyName(Ctx.K.help):'F';
   hud.d.classList.remove('hide');hud.d.innerHTML='KNOCKED OUT<small>A teammate can revive you: they hold '+hk+' next to you  ('+mm+':'+ss+')</small><small>Space: watch a teammate \u00B7 Hold Enter: give up'+(P.down.gu>0?'  ('+Math.max(0,Math.ceil(2-P.down.gu))+')':'')+'</small>'}else hud.d.classList.add('hide');
  if(D.rv){const p=Ctx.peers.get(D.rv.id),held=keys[Ctx.K.help]||keys[Ctx.K.pickup];if(!p||!p.dn||!held||p.g.position.distanceTo(P.p)>4){D.rv=null;hud.r.classList.add('hide')}else{D.rv.t+=dt;hud.r.classList.remove('hide');hud.r.firstChild.style.width=Math.min(100,D.rv.t/2.5*100)+'%';
    if(D.rv.t>=2.5){Net.send({t:'x',k:'revive',to:D.rv.id,n:S.name});Ctx.msg('You revived '+p.n+'!',2.5);Evt.emit('help',{id:D.rv.id});D.rv=null;hud.r.classList.add('hide')}}}else hud.r.classList.add('hide');
  // HUD: pump bars while climbing; lamp battery
  const showP=P.on&&(hang||D.pump[0]>.05||D.pump[1]>.05);hud.p.classList.toggle('hide',!showP);if(showP){const b=hud.p.querySelectorAll('b');b[0].style.height=Math.min(100,D.pump[0]*100)+'%';b[1].style.height=Math.min(100,D.pump[1]*100)+'%'}
  const dn=typeof DayNight!=='undefined'&&DayNight.src==='headlamp';hud.l.classList.toggle('hide',!(P.on&&dn));if(dn)hud.l.textContent='\u{1F526} '+Math.round(DayNight.battery()*100)+'%'};
 // ---------- messages from teammates ----------
 D.recv=m=>{switch(m.k){
  case 'piton':if(typeof Ctx.scene!=='undefined')addAnchor(V(...m.p),V(...m.n),false);break;
  case 'gift':if(m.to===Net.myId){const ok=addItem(m.ki,m.u);if(ok){Ctx.msg((m.n||'A teammate')+' gave you a '+Ctx.KINDS[m.ki].n,2.4);if(typeof Sfx!=='undefined')Sfx.rustle(null,.5)}else Net.send({t:'x',k:'giftback',to:m.id,ki:m.ki})}break;
  case 'giftback':if(m.to===Net.myId){addItem(m.ki);Ctx.msg('Their pack was full. Item returned',2)}break;
  case 'revive':if(m.to===Net.myId&&Ctx.P.down)D.revived();break}};
 D._cell=cell;D._loose=loose;
 D.buildWorld=()=>{D.anchors.length=0;D.plates.length=0;D.broken.clear();D.strain.clear();D.tether=null;D.restUntil=0;D.restFire=null;if(D.line)D.line.visible=false;Sys.run('plates',buildPlates)};
 D.init=()=>{ui();D.inited=true;D.buildWorld()};
 Evt.on('levelReady',()=>{if(D.inited)D.buildWorld()});
 // ---------- input ----------
 addEventListener('keydown',e=>{const P=Ctx.P;if(!P||!P.on||e.repeat)return;const K=S.keys;
  if(e.code===K.lamp&&typeof DayNight!=='undefined')DayNight.toggle();else if(e.code===K.give)D.give();else if(P.down&&e.code===K.jump)P.down.spec++;
  else if(e.code===K.help||(e.code===K.pickup&&!e.repeat))D.tryRevive()});
 return D})();
