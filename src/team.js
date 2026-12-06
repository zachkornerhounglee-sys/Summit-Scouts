// Team: rope moments built on pitons (the "anchor point" you place for everyone: pitons are already shared with teammates, see gear.js). Global `Team`.
//  rope swing : press the swing key (default B) with a piton above you and within 18 m. You clip a swing line to it and pendulum from it:
//               W/S/A/D pump the swing, Jump (or the swing key) lets go with your speed, and grabbing rock mid-swing catches you. Costs a little stamina,
//               and the piton takes a catch (3 per piton, like a fall). Teammates see your line.
//  belay      : hold the belay key (default N) while a teammate climbs near you. While you belay, THEIR falls are damped hard (a soft catch instead of a
//               hard stop), but you pay stamina for every catch and while the line is loaded. You cannot belay while hanging without a piton, limp, or far away.
// Messages ride the generic {t:'x',k:kind} channel (host relays). main.js calls Team.input / Team.release for key + mouse bindings and Team.update(dt) each frame.
const Team=(()=>{
 const T={swing:null,belaying:null,belayedBy:new Map(),remote:new Map()};
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const MAXR=18,MINR=2.2,V_MAX=15;   // speed stays under main.js's anti-cheat limits (18 m/s horizontal, small per-frame displacement)
 let line,rline=new Map(),catchCd=0,lastLoad=0;
 function lineMat(c){return new THREE.LineBasicMaterial({color:c||0xe8d9a0})}
 function mkLine(c){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(14*3),3));const l=new THREE.Line(g,lineMat(c));l.frustumCulled=false;Ctx.scene.add(l);return l}
 function fillLine(l,a,b,slack){const pos=l.geometry.attributes.position;for(let i=0;i<14;i++){const u=i/13,sag=Math.sin(u*Math.PI)*slack;pos.setXYZ(i,a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u-sag,a.z+(b.z-a.z)*u)}pos.needsUpdate=true;l.visible=true}
 const anchors=()=>(typeof Gear!=='undefined'&&Gear.anchors)||[];
 const send=o=>{try{if(Net.open)Net.send(Object.assign({t:'x'},o))}catch{}};
 // ---------- rope swing ----------
 function pickAnchor(){const P=Ctx.P,c=Ctx.camera,d=V(0,0,-1).transformDirection(c.matrixWorld),eye=V(P.p.x,P.p.y,P.p.z);let best=null,bs=-1e9;
  for(const a of anchors()){const v=a.pos.clone().sub(eye),dist=v.length();if(dist>MAXR||dist<MINR)continue;if(a.pos.y<P.p.y+1.0)continue;            // must be above you to pendulum
   const aim=v.clone().normalize().dot(d),sc=aim*3-dist*.05+(a.pos.y-P.p.y)*.04;if(aim<.1)continue;
   // line of sight: do not clip through rock
   const h=Ctx.march(eye,v.clone().normalize(),dist-.4);if(h)continue;
   if(sc>bs){bs=sc;best=a}}
  return best}
 T.startSwing=()=>{const P=Ctx.P;if(T.swing||P.rag||P.mantle||P.death)return;
  if(P.st<12){Ctx.msg('Too tired to swing',1.2);return}
  const a=pickAnchor();if(!a){Ctx.msg(anchors().length?'Look toward a piton above you (within 18 m) to swing':'Hammer a piton into rock above you first',2.2);return}
  const L=clamp(P.p.distanceTo(a.pos),MINR,MAXR);
  T.swing={a,L,t:0,boost:0};P.hand=[null,null];P.handLost=[0,0];P.regrab=.35;P.st-=6;
  // initial nudge so you leave the wall instead of hanging dead straight
  const c=Ctx.camera,f=V(0,0,-1).transformDirection(c.matrixWorld).setY(0).normalize();P.v.addScaledVector(f,2.2);
  if(!line)line=mkLine(0xf0e2a8);send({k:'swing',on:1,a:a.pos.toArray().map(v=>+v.toFixed(2))});
  Ctx.msg('Swinging! W/A/S/D to pump, Jump to let go',2);if(typeof Sfx!=='undefined'&&Sfx.rope)Sfx.rope('click');Evt.emit('swing',{start:1})};
 T.endSwing=(why)=>{const P=Ctx.P,s=T.swing;if(!s)return;T.swing=null;if(line)line.visible=false;send({k:'swing',on:0});
  // let-go bonus: keep your speed, with a little extra if you are rising and swinging out
  if(why==='jump'){const sp=P.v.length();if(P.v.y>0&&sp>3)P.v.multiplyScalar(1.12);P.regrab=.1}
  const sp=P.v.length();if(sp>V_MAX)P.v.multiplyScalar(V_MAX/sp);
  Evt.emit('swing',{end:1,why,speed:sp})};
 function stepSwing(dt){const s=T.swing,P=Ctx.P;if(!s)return;
  s.t+=dt;const anchorGone=!anchors().includes(s.a);
  if(P.rag||P.death||anchorGone||P.st<=0){if(anchorGone)Ctx.msg('The piton is gone!',1.4);T.endSwing('lost');return}
  const hang=!!(P.hand[0]||P.hand[1]);if(hang&&s.t>.45){T.endSwing('caught');Ctx.msg('Caught a hold',1);return}      // grabbing rock ends the swing
  if(P.groundT>0&&s.t>.6&&P.v.y<=.5){T.endSwing('ground');return}
  const eye=V(P.p.x,P.p.y,P.p.z),r=eye.clone().sub(s.a.pos),d=r.length();
  // pumping: input in camera yaw frame, pushed along the swing's tangent
  const K=S.keys,k=Ctx.keys,fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),rx=Math.cos(P.yaw),rz=-Math.sin(P.yaw);
  let ix=0,iz=0;if(k[K.fwd]){ix+=fx;iz+=fz}if(k[K.back]){ix-=fx;iz-=fz}if(k[K.right]){ix+=rx;iz+=rz}if(k[K.left]){ix-=rx;iz-=rz}
  if(ix||iz){const m=Math.hypot(ix,iz);P.v.x+=ix/m*6.5*dt;P.v.z+=iz/m*6.5*dt;P.st-=1.2*dt}
  if(d>s.L){      // rope is taut: project back onto the sphere and cancel outward velocity (a rigid rope, with a little give)
   const n=r.multiplyScalar(1/d),out=P.v.dot(n);
   if(out>0){const vOut=n.clone().multiplyScalar(out);P.v.sub(vOut.multiplyScalar(1.0))}
   const over=d-s.L;P.p.addScaledVector(n,-Math.min(over*.4,.22));      // small corrections only: the audit in main.js flags big per-frame jumps
   // shock when the rope snaps taut at speed
   if(out>9&&!s._shock){s._shock=1;P.st-=out*.6;if(typeof Sfx!=='undefined'&&Sfx.rope)Sfx.rope('creak')}else if(out<4)s._shock=0}
  P.v.multiplyScalar(Math.exp(-dt*.12));        // a touch of air drag so it settles
  const sp=P.v.length();if(sp>V_MAX)P.v.multiplyScalar(V_MAX/sp);
  if(P.p.y>s.a.pos.y+.3){P.p.y-=Math.min(P.p.y-s.a.pos.y-.3,.2);if(P.v.y>0)P.v.y=0}      // cannot swing over the top of the piton
  // piton wear: each swing uses up one catch like a fall does
  if(!s.used&&s.t>.5){s.used=1;s.a.holds=(s.a.holds||0)+.5;if(s.a.holds>=3){Ctx.msg('The piton ripped out!',1.6);try{const i=anchors().indexOf(s.a);if(i>=0)anchors().splice(i,1);if(s.a.mesh&&s.a.mesh.parent)s.a.mesh.parent.remove(s.a.mesh)}catch{}}}
  fillLine(line,s.a.pos,V(P.p.x,P.p.y-.15,P.p.z),Math.max(0,s.L-d)*.15)}
 // ---------- belay ----------
 function nearestMate(maxd){let best=null,bd=maxd;for(const [id,p] of Ctx.peers){const d=p.g.position.distanceTo(Ctx.P.p);if(d<bd&&!p.dn){bd=d;best=id}}return best}
 T.startBelay=()=>{const P=Ctx.P;if(T.belaying!==null||P.rag||P.death)return;
  const hang=!!(P.hand[0]||P.hand[1]),safe=P.groundT>0||(hang&&typeof Gear!=='undefined'&&Gear.pitonRest&&Gear.pitonRest());
  if(!safe){Ctx.msg('Belay from solid ground or clipped to a piton',1.8);return}
  let id=(typeof Social!=='undefined'&&Social.rope)?Social.rope.id:null;if(id==null||!Ctx.peers.get(id))id=nearestMate(14);
  if(id==null){Ctx.msg('No teammate within 14 m to belay',1.8);return}
  T.belaying=id;send({k:'belay',to:id,on:1,n:S.name});Ctx.msg('Belaying '+(Ctx.peers.get(id).n||'teammate')+' (hold to keep the line)',1.6);if(typeof Sfx!=='undefined'&&Sfx.rope)Sfx.rope('click');Evt.emit('belay',{on:1,id})};
 T.stopBelay=()=>{if(T.belaying===null)return;const id=T.belaying;T.belaying=null;send({k:'belay',to:id,on:0});Ctx.msg('Belay released',1);Evt.emit('belay',{on:0,id})};
 function stepBelay(dt){const P=Ctx.P;
  if(T.belaying!==null){const p=Ctx.peers.get(T.belaying);const hang=!!(P.hand[0]||P.hand[1]),safe=P.groundT>0||(hang&&typeof Gear!=='undefined'&&Gear.pitonRest&&Gear.pitonRest());
   if(!p||P.rag||!safe||p.g.position.distanceTo(P.p)>22||P.st<2){T.stopBelay();if(p&&P.st<2)Ctx.msg('Too tired to hold the belay!',1.6)}
   else{P.st-=.35*dt;T.belayPartnerY=p.g.position.y}}
  // am I being belayed? Then my falls are damped.
  if(T.belayedBy.size&&!P.rag&&P.v.y<-4&&catchCd<=0){let bp=null;for(const [id] of T.belayedBy){const p=Ctx.peers.get(id);if(p&&p.g.position.distanceTo(P.p)<24){bp=p;break}}
   if(bp){const k=Math.exp(-dt*(3.2+Math.min(3,-P.v.y*.15)));P.v.y*=k;P.v.x*=Math.exp(-dt*1.2);P.v.z*=Math.exp(-dt*1.2);
    if(P.v.y>-5.5&&!T._caught){T._caught=1;catchCd=2.5;Ctx.msg('Belay caught you!',1.6);if(typeof Sfx!=='undefined'&&Sfx.rope)Sfx.rope('creak');send({k:'belayCatch',to:null});Evt.emit('belayCatch',{})}}}
  else if(P.v.y>-2)T._caught=0}
 T.recv=m=>{
  if(m.k==='swing'){const id=m.id;if(id==null)return;if(m.on&&m.a){T.remote.set(id,{a:V(...m.a)})}else{T.remote.delete(id);const l=rline.get(id);if(l)l.visible=false}return true}
  if(m.k==='belay'){const id=m.id;if(m.to===Net.myId||(m.to==null&&id!=null)){if(m.on){T.belayedBy.set(id,1);Ctx.msg((m.n||'A teammate')+' is belaying you',1.6)}else T.belayedBy.delete(id)}return true}
  if(m.k==='belayCatch'){return true}
  return false};
 T.leave=()=>{T.endSwing('leave');T.stopBelay();T.belayedBy.clear();T.remote.clear()};
 T.input=(code,rep)=>{if(rep)return;const K=S.keys,P=Ctx.P;if(!P.on||P.death)return;
  if(code===K.swing){if(T.swing)T.endSwing('key');else T.startSwing()}
  else if(code===K.belay)T.startBelay();
  else if(code===K.jump&&T.swing)T.endSwing('jump')};
 // F: in the air / hanging with a piton above = swing; otherwise tap = tie in / untie, hold = belay. Social.key calls these.
 let ropeDown=0,ropeBel=false;
 T.ropePress=()=>{const P=Ctx.P;if(T.swing){T.endSwing('key');ropeDown=0;return}const air=P.groundT<=0||!!(P.hand[0]||P.hand[1]);if(air&&!P.rag&&pickAnchor()){T.startSwing();ropeDown=0;return}ropeDown=performance.now();ropeBel=false};
 T.ropeRelease=()=>{if(ropeDown&&!ropeBel&&performance.now()-ropeDown<400&&typeof Social!=='undefined')Social.toggleRope();ropeDown=0;if(ropeBel){T.stopBelay();ropeBel=false}};
 T.release=code=>{if(code===S.keys.belay)T.stopBelay()};
 T.update=dt=>{const P=Ctx.P;catchCd=Math.max(0,catchCd-dt);
  if(!P.on){if(T.swing||T.belaying!==null)T.leave();return}
  stepSwing(dt);stepBelay(dt);if(ropeDown&&!ropeBel&&performance.now()-ropeDown>=400){ropeBel=true;T.startBelay()}
  // draw teammates' swing lines to their avatars
  for(const [id,r] of T.remote){const p=Ctx.peers.get(id);let l=rline.get(id);if(!l){l=mkLine(0xe0d0a0);rline.set(id,l)}if(!p){l.visible=false;continue}fillLine(l,r.a,V(p.g.position.x,p.g.position.y+1.1,p.g.position.z),.4)}
  for(const [id,l] of rline)if(!T.remote.has(id))l.visible=false};
 Evt.on('levelReady',()=>{try{if(line){line.parent&&line.parent.remove(line);line=null}for(const l of rline.values())l.parent&&l.parent.remove(l);rline.clear();T.swing=null;T.belaying=null;T.belayedBy.clear();T.remote.clear()}catch{}});
 Evt.on('respawn',()=>{try{T.leave()}catch{}});Evt.on('rag',()=>{try{if(T.swing)T.endSwing('lost')}catch{}});
 return T})();
