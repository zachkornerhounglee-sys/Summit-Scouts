// Anim: third-person character animation layer, cosmetics, and first-person "feel". Global `Anim`.
// The rigged hiker ships with 4 clips (idle, walk, wave, look_around). Everything else is a procedural pose layer driven in MODEL space
// (+Z forward, +X the character's left, +Y up): limbs are *aimed* at directions or solved with two-bone IK onto real hand/foot holds, so poses
// do not depend on the bones' local axes. States: climb (hands IK'd onto the holds, feet planted and re-stepped on the rock), one-hand hang,
// fall, landing crouch, slip, summit cheer, campfire sit, load carrying, run lean, emotes, breathing that deepens with exertion.
const Anim=(()=>{
 const A={exert:0,fovBoost:0,slipT:0,EMOTES:['wave','cheer','point','clap','dance','highfive','thumbs','sit','look']};
 const V3=THREE.Vector3,Q=THREE.Quaternion,E=THREE.Euler,UPV=new V3(0,1,0);
 const CHILD={upperarm_L:'forearm_L',forearm_L:'hand_L',thigh_L:'calf_L',calf_L:'foot_L',foot_L:'toe_L',upperarm_R:'forearm_R',forearm_R:'hand_R',thigh_R:'calf_R',calf_R:'foot_R',foot_R:'toe_R'};
 const ORDER=['upperarm_L','forearm_L','upperarm_R','forearm_R','thigh_L','calf_L','foot_L','thigh_R','calf_R','foot_R'];
 const tq=new Q(),tq2=new Q(),tv=new V3(),tv2=new V3(),tv3=new V3(),tm=new THREE.Matrix4();
 const relQ=(b,root,out)=>{out.copy(b.quaternion);for(let o=b.parent;o&&o!==root;o=o.parent)out.premultiply(o.quaternion);return out};
 // ---------- rig setup ----------
 A.attach=(H,root)=>{const N=root.userData.nodes;root.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(root.matrixWorld).invert();H.root=root;H.bind={};H.dir={};H.len={};
  for(const n in N){const b=N[n];H.bind[n]={q:relQ(b,root,new Q()),p:b.getWorldPosition(new V3()).applyMatrix4(inv)}}
  for(const a in CHILD){const c=CHILD[a];if(!H.bind[a]||!H.bind[c])continue;const d=H.bind[c].p.clone().sub(H.bind[a].p);H.len[a]=d.length();H.dir[a]=d.normalize()}
  H.aw={};H.ad={};H.fingerBase={};for(const n in N)if(/^(index|middle|ring|pinky|thumb)_0[1-3]_[LR]$/.test(n))H.fingerBase[n]=N[n].quaternion.clone();H.add={spine:new V3(),chest:new V3(),hips:new V3(),head:new V3(),neck:new V3()};H.hy=0;H.hz=0;H.t=Math.random()*9;H.plant={L:null,R:null};H.stepCd={L:0,R:0};H.landT=0;H.fingers=[.2,.2];H.mode='idle';H.sp=0;H.air=0;H.slip=0;H.lastY=0;H.emoteT=0;H.lastHang=false;H.cos=null;
  H.baseHip=N.hips?N.hips.position.clone():new V3();H.lq={};for(const n of ['spine','chest','hips','head','neck'])if(N[n])H.lq[n]=N[n].quaternion.clone();return H};
 // aim a bone so that its child direction points along dirModel (absolute orientation), blended by w
 function aim(H,name,dir,w){const b=H.root.userData.nodes[name];if(!b||!H.dir[name]||w<.002)return;tv3.copy(dir).normalize();tq.setFromUnitVectors(H.dir[name],tv3).multiply(H.bind[name].q);
  relQ(b.parent,H.root,tq2).invert();tq2.multiply(tq);if(w>=.999)b.quaternion.copy(tq2);else b.quaternion.slerp(tq2,w)}
 // additive rotation (model-space euler) on top of whatever the clip produced
 function addRot(H,name,e){const b=H.root.userData.nodes[name];if(!b||(!e.x&&!e.y&&!e.z))return;tq.setFromEuler(new E(e.x,e.y,e.z));relQ(b.parent,H.root,tq2);const cur=relQ(b,H.root,new Q());cur.premultiply(tq);tq2.invert().multiply(cur);b.quaternion.copy(tq2)}
 // two-bone IK: root bone s, mid bone m (named by `up`), target T (model space), pole direction pv
 function ik(H,up,T,pv,w){const N=H.root.userData.nodes,b=N[up];if(!b)return;const L1=H.len[up],L2=H.len[CHILD[up]];const S=b.getWorldPosition(tv).applyMatrix4(H._inv);
  const d0=tv2.copy(T).sub(S),dl=d0.length(),d=clamp(dl,Math.abs(L1-L2)+.02,L1+L2-.005),dn=d0.divideScalar(dl||1);
  const a=(L1*L1-L2*L2+d*d)/(2*d),h=Math.sqrt(Math.max(0,L1*L1-a*a)),perp=tv3.copy(pv).addScaledVector(dn,-pv.dot(dn));if(perp.lengthSq()<1e-6)perp.set(0,-1,0);perp.normalize();
  const el=new V3().copy(S).addScaledVector(dn,a).addScaledVector(perp,h),tgt=new V3().copy(T);if(dl>d)tgt.copy(S).addScaledVector(dn,d);
  aim(H,up,new V3().copy(el).sub(S),w);H.root.updateMatrixWorld(true);aim(H,CHILD[up],new V3().copy(tgt).sub(el),w)}
 // ---------- poses (model space) ----------
 const mir=a=>[-a[0],a[1],a[2]],V=(a)=>new V3(a[0],a[1],a[2]);
 function pose(mode,t,s){const bob=Math.sin(t*9),sw=Math.sin(t*1.7),o={};
  switch(mode){
   case 'cheer':Object.assign(o,{uL:[.55,.85+bob*.12,.1],fL:[.35,1,.1],uR:[-.55,.85-bob*.12,.1],fR:[-.35,1,.1],hy:.035*bob,sp:[-.1,0,0],tL:[.1,-1,.1],cL:[.1,-1,-.08],tR:[-.1,-1,.1],cR:[-.1,-1,-.08]});break;
   case 'point':Object.assign(o,{uR:[-.15,.12,1],fR:[-.1,.1,1],uL:[.3,-.9,.1],fL:[.25,-.85,.35]});break;
   case 'clap':{const c=Math.sin(t*14)*.22;Object.assign(o,{uL:[.35,-.45,.85],fL:[.2-c,.15,1],uR:[-.35,-.45,.85],fR:[-.2+c,.15,1]});break}
   case 'dance':{const b=Math.sin(t*6);Object.assign(o,{uL:[.6,.55+b*.5,.2],fL:[.5,.85,.2],uR:[-.6,.55-b*.5,.2],fR:[-.5,.85,.2],hy:.03*Math.abs(b),hp:[0,0,Math.sin(t*3)*.15],tL:[.15,-1,.28*b],cL:[.15,-1,-.1],tR:[-.15,-1,-.28*b],cR:[-.15,-1,-.1]});break}
   case 'highfive':Object.assign(o,{uR:[-.3,.9,.4],fR:[-.2,1,.25],uL:[.3,-.9,.1],fL:[.25,-.85,.35]});break;
   case 'thumbs':Object.assign(o,{uR:[-.35,-.25,.9],fR:[-.05,.55,.85],uL:[.3,-.9,.1],fL:[.25,-.85,.35],fr:[0,1]});break;
   case 'reach':Object.assign(o,{uR:[-.2,-.25,1],fR:[-.1,-.35,1],uL:[.3,-.9,.1],fL:[.25,-.85,.35]});break;
   case 'sit':Object.assign(o,{hy:-.42,hz:-.12,uL:[.2,-.9,.3],fL:[.15,-.35,.95],uR:[-.2,-.9,.3],fR:[-.15,-.35,.95],tL:[.12,-.05,1],cL:[.1,-1,-.12],tR:[-.12,-.05,1],cR:[-.1,-1,-.12],sp:[.08,0,0]});break;
   case 'fall':{const f=Math.sin(t*13);Object.assign(o,{uL:[.9,.35+f*.2,.15],fL:[.9,.8,.1],uR:[-.9,.35-f*.2,.15],fR:[-.9,.8,.1],tL:[.22,-.95,.25],cL:[.2,-.8,-.55],tR:[-.22,-.95,.1],cR:[-.2,-.85,-.5],sp:[-.12,0,0]});break}
   case 'slip':{const f=Math.sin(t*17);Object.assign(o,{uL:[.2,1,.3],fL:[.1,1,.2],uR:[-.9,.1+f*.3,.3],fR:[-1,.3,.2],tL:[.2,-1,.4+f*.4],cL:[.1,-.6,-.7],tR:[-.2,-1,.1-f*.4],cR:[-.2,-1,-.3],hp:[.1,0,.15*f]});break}
   case 'land':Object.assign(o,{hy:-.3*s.k,uL:[.3,-.6,.7],fL:[.2,-.5,.9],uR:[-.3,-.6,.7],fR:[-.2,-.5,.9],tL:[.12,-.55,.85],cL:[.1,-1,-.45],tR:[-.12,-.55,.85],cR:[-.1,-1,-.45],sp:[.25*s.k,0,0]});break;
   case 'hang1':{const s2=Math.sin(t*1.3);Object.assign(o,{legs:'dangle',sw:s2});if(s.hand===0)Object.assign(o,{uR:[-.22,-.92,.12+s2*.1],fR:[-.12,-.9,.25]});else Object.assign(o,{uL:[.22,-.92,.12-s2*.1],fL:[.12,-.9,.25]});break}
   case 'rag':{const f=Math.sin(t*7),g=Math.sin(t*5+1);Object.assign(o,{uL:[.9,.4+f*.5,.3],fL:[.7,.3,.5],uR:[-.9,.4-f*.5,.3],fR:[-.7,.3,.5],tL:[.3,-.8,.5+g*.4],cL:[.2,-.9,-.5],tR:[-.3,-.8,.5-g*.4],cR:[-.2,-.9,-.5],soft:.8});break}
   case 'carry':Object.assign(o,{uL:[.38,-.85,.12],fL:[.05,-.3,.95],uR:[-.38,-.85,.12],fR:[-.05,-.3,.95],sp:[.16,0,0],soft:.6});break;
  }return o}
 const NAME={uL:'upperarm_L',fL:'forearm_L',uR:'upperarm_R',fR:'forearm_R',tL:'thigh_L',cL:'calf_L',tR:'thigh_R',cR:'calf_R'};
 // ---------- per-frame drive ----------
 // s: {mode?,emote,hands:[worldPt|null,worldPt|null],rag,grounded,vy,speed,run,exert,load,hp,wall(worldDir)}
 A.drive=(H,pivot,s,dt)=>{if(!H||!H.root)return;const N=H.root.userData.nodes;H.t+=dt;const t=H.t;
  const hang=!!(s.hands[0]||s.hands[1]),two=!!(s.hands[0]&&s.hands[1]);H.sp+=((s.speed||0)-H.sp)*Math.min(1,dt*8);
  // state machine
  if(!s.grounded&&!hang&&s.vy<-4)H.air+=dt;else{if(H.air>.45&&s.grounded)H.landT=.38;H.air=0}
  if(H.lastHang&&!hang&&!s.grounded&&s.hint==='slip')H.slip=.9;H.lastHang=hang;H.slip=Math.max(0,H.slip-dt);H.landT=Math.max(0,H.landT-dt);
  let mode='idle',clip='idle',em=s.emote;
  if(s.rag)mode='rag';
  else if(em&&em!=='wave'&&em!=='look'){mode=em}
  else if(H.slip>0)mode='slip';else if(H.landT>0)mode='land';
  else if(hang)mode=two?'hang2':'hang1';
  else if(H.air>.3)mode='fall';
  else if(s.atFire&&s.speed<.3&&s.grounded&&s.sitAuto)mode='sit';
  else if(s.summit&&s.speed<.4&&s.grounded)mode='cheer';
  else if(s.load>14&&H.sp>.4)mode='carry';
  if(em==='wave')clip='wave';else if(em==='look')clip='look_around';else if(H.sp>.6&&!hang&&s.grounded)clip='walk';
  // clip selection (hanging/posed states hold the idle clip nearly still so the pose layer reads cleanly)
  const posed=!(mode==='idle'||mode==='carry'),want=posed&&clip==='idle'?'idle':clip;if(H.cur!==want&&H.acts[want]){const a=H.acts[want],b=H.acts[H.cur];a.reset().fadeIn(.25).play();if(b)b.fadeOut(.25);H.cur=want}
  if(H.acts.walk)H.acts.walk.timeScale=clamp(H.sp/1.6,.6,2.4);if(H.acts.idle)H.acts.idle.timeScale=posed?.15:1;
  // addRot()/hips.y are ADDITIVE on top of whatever the clip wrote. Bones the clip does not key keep last frame's result, so the offsets piled up every frame (hips twisting/spinning while moving). Reset them to rest first; keyed bones are simply overwritten by the mixer.
  {const N0=H.root.userData.nodes;for(const n in H.lq)if(N0[n])N0[n].quaternion.copy(H.lq[n]);if(N0.hips&&H.baseHip)N0.hips.position.copy(H.baseHip)}
  H.mixer.update(dt);H.mode=mode;
  // targets
  const k=Math.min(1,H.landT/.38),P=pose(mode==='hang2'?'':mode,t,{k:Math.sin(k*Math.PI*.5),hand:s.hands[0]?0:1});
  const breathRate=lerp(1.5,4,s.exert||0),amp=lerp(.012,.07,s.exert||0),br=Math.sin(t*breathRate)*amp;
  const lean=(s.run&&mode==='idle'?.14:0)+Math.min(.22,(s.load||0)*.008),idleK=mode==='idle'?1:0,gait=mode==='idle'&&s.grounded?clamp(H.sp/5,0,1):0;
  const addT={spine:new V3(0,0,0),chest:new V3(-br*1.1,0,0),hips:new V3(0,0,0),head:new V3(br*.6,0,0),neck:new V3()};
  if(P.sp){addT.spine.x+=P.sp[0];addT.chest.x+=P.sp[0]*.5}if(P.hp){addT.hips.x+=P.hp[0];addT.hips.y+=P.hp[1];addT.hips.z+=P.hp[2]}addT.spine.x+=lean;
  // Small idle fidgets stop a team of scouts looking like statues; the gait layer adds weight over the walk clip.
  addT.head.y+=Math.sin(t*.63+H.t*.07)*.035*idleK;addT.head.z+=Math.sin(t*.39+1.7)*.018*idleK;addT.neck.z+=Math.sin(t*.8)*.012*idleK;
  addT.hips.z+=Math.sin(t*8.2)*.045*gait;addT.chest.z-=Math.sin(t*8.2)*.022*gait;
  if(mode==='hang2'||mode==='hang1'){
    const climb=clamp((s.speed||0)/2.4,0,1),strain=clamp((s.exert||0)*.8+(s.load||0)*.012,0,1),pull=Math.sin(t*3.1);
    addT.spine.x+=.12+climb*.08;addT.spine.z+=pull*(.025+strain*.035);
    addT.chest.z+=Math.sin(t*3.1+1.2)*(.035+strain*.045);addT.hips.z-=Math.sin(t*3.1+1.2)*(.025+strain*.03);
    addT.head.x-=.2;addT.head.z+=Math.sin(t*2.2)*.025;addT.head.y+=Math.sin(t*1.55)*.018;
   }
  if((s.exert||0)>.6&&!hang){addT.head.x+=.18+Math.sin(t*breathRate)*.05}   // head hangs when exhausted
  if(s.look&&!s.rag){const lk=clamp(s.look,-1.2,1.2);addT.head.x-=lk*.55;addT.neck.x-=lk*.3}   // other players: the head follows their look pitch (up/down), so you can see where they are looking
  const ka=Math.min(1,dt*12);for(const n in addT){const c=H.add[n];c.lerp(addT[n],ka);addRot(H,n,c)}
  H.hy+=((P.hy||0)-H.hy)*ka;if(N.hips)N.hips.position.y+=H.hy;
  pivot.updateMatrixWorld(true);H._inv=new THREE.Matrix4().copy(H.root.matrixWorld).invert();
  // limb layer
  const want2={};for(const key in NAME)if(P[key])want2[NAME[key]]=P[key];
  const soft=P.soft||1;
  const useIK=mode==='hang2'||mode==='hang1';
  if(useIK){for(let i=0;i<2;i++){const hp=s.hands[i];if(!hp)continue;const side=i?'R':'L';const T=tv2.copy(hp).applyMatrix4(H._inv).clone();
    ik(H,'upperarm_'+side,T,new V3(i?-.35:.35,-.7,-.5),1);H.aw['upperarm_'+side]=1}}
  for(const bone in want2){if(useIK&&/arm/.test(bone)&&s.hands[/_R$/.test(bone)?1:0])continue;const target=V(want2[bone]);if(!H.ad[bone])H.ad[bone]=target.clone();H.ad[bone].lerp(target,ka);aim(H,bone,H.ad[bone],Math.min(1,(H.aw[bone]=Math.min(1,(H.aw[bone]||0)+dt*6))*soft))}
  for(const bone of ORDER)if(!want2[bone]&&!(useIK&&/arm/.test(bone)))H.aw[bone]=Math.max(0,(H.aw[bone]||0)-dt*6);
  // legs: planted feet on the rock while climbing
  if(useIK){legs(H,s,pivot,dt,P)}
  else H.plant.L=H.plant.R=null;
  // fingers: grip when hanging, relaxed otherwise
  const ft=[hang&&s.hands[0]?1:mode==='carry'?.55:.2,hang&&s.hands[1]?1:mode==='carry'?.55:.2];if(P.fr){ft[0]=P.fr[0]?1:.2;ft[1]=P.fr[1]?1:.2}
  for(let i=0;i<2;i++){H.fingers[i]+=(ft[i]-H.fingers[i])*Math.min(1,dt*(ft[i]>H.fingers[i]?14:7));curlBones(H,i,H.fingers[i])}
  // nudge the pivot upright / tilt for rag handled by caller
 };
 // finger bones curl about local X (verified against the rig); right hand mirrors the sign
 const FING=['index','middle','ring','pinky'];
 function curlBones(H,i,c){const N=H.root.userData.nodes,sd=i?'R':'L',sg=H.curlSign?H.curlSign[i]:-1;const a=sg*(.25+c*1.0);
  // Always rebuild the curl from the bind pose. Multiplying onto last frame's result
  // accumulates rotation indefinitely and makes fingers spin/flicker.
  for(const f of FING)for(let j=1;j<=3;j++){const b=N[f+'_0'+j+'_'+sd];if(!b)continue;const base=H.fingerBase[b.name];if(base)b.quaternion.copy(base);tq.setFromAxisAngle(new V3(1,0,0),a*(j===1?.8:1));b.quaternion.multiply(tq)}
  for(let j=1;j<=3;j++){const b=N['thumb_0'+j+'_'+sd];if(b){const base=H.fingerBase[b.name];if(base)b.quaternion.copy(base);tq.setFromAxisAngle(new V3(1,0,0),sg*c*.35);b.quaternion.multiply(tq)}}}
 function legs(H,s,pivot,dt,P){const N=H.root.userData.nodes;const hipsW=N.hips.getWorldPosition(tv).clone(),inv=H._inv;
  if(P.legs==='dangle'||(!s.wall)){const sw=P.sw||0;
   for(const [b,d] of [['thigh_L',[.1,-1,.14+sw*.12]],['calf_L',[.1,-.95,-.25]],['thigh_R',[-.1,-1,.14-sw*.12]],['calf_R',[-.1,-.95,-.25]]])aim(H,b,V(d),1);return}
  const W=s.wall.clone().setY(0).normalize(),side=new V3(W.z,0,-W.x);
  for(const sd of ['L','R']){const sg=sd==='L'?1:-1;H.stepCd[sd]=Math.max(0,H.stepCd[sd]-dt);let pl=H.plant[sd];const ideal=hipsW.clone().addScaledVector(side,-sg*.2).addScaledVector(W,.15).add(new V3(0,-.85,0));
   if(!pl||pl.distanceTo(hipsW)>1.05||pl.distanceTo(ideal)>.7){if(H.stepCd[sd]<=0||!pl){const o=hipsW.clone().addScaledVector(side,-sg*.2).add(new V3(0,-.7,0)),hit=Ctx.march(o,W,1.6);if(hit){H.plant[sd]=pl=hit.pt.clone().addScaledVector(hit.n,.1);H.stepCd[sd]=.2;pl.fresh=1}else if(!pl)pl=H.plant[sd]=ideal.clone()}}
   const foot=N['foot_'+sd],cur=pl.clone();if(H['f'+sd])H['f'+sd].lerp(cur,1-Math.exp(-dt*14));else H['f'+sd]=cur.clone();const T=tv2.copy(H['f'+sd]).applyMatrix4(inv).clone();
   ik(H,'thigh_'+sd,T,new V3(sg*.15,.1,1),1);aim(H,'foot_'+sd,new V3(0,.1,1),1)}}
 // ---------- cosmetics ----------
 A.HATS=['None','Scout cap','Beanie','Wide brim','Climbing helmet','Headlamp band'];A.PACKS=['Classic','Daypack','Expedition pack','Frame pack','Mini sack'];A.ACCS=['None','Scarf','Goggles','Scarf + goggles'];
 function mount(H,bone,obj,pos,rot){const b=H.root.userData.nodes[bone];if(!b)return;const qi=H.bind[bone].q.clone().invert();obj.position.copy(new V3(pos[0],pos[1],pos[2]).applyQuaternion(qi));obj.quaternion.copy(qi);if(rot)obj.quaternion.multiply(new Q().setFromEuler(new E(rot[0],rot[1],rot[2])));b.add(obj);H.cos.push(obj)}
 let _straw;const straw=()=>{if(_straw)return _straw;const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,64,64);x.strokeStyle='rgba(110,80,35,.5)';x.lineWidth=2;
  for(let i=-64;i<128;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i+64,64);x.stroke();x.beginPath();x.moveTo(i+64,0);x.lineTo(i,64);x.stroke()}
  _straw=new THREE.CanvasTexture(cv);_straw.wrapS=_straw.wrapT=THREE.RepeatWrapping;_straw.repeat.set(5,2);_straw.encoding=THREE.sRGBEncoding;return _straw};
 const mat=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.8,flatShading:true},o||{}));
 A.dress=(H,c)=>{if(!H||!H.root)return;if(H.glbPack)H.glbPack.visible=((c&&c.pack)|0)===0;if(H.cos)for(const o of H.cos)o.parent&&o.parent.remove(o);H.cos=[];c=c||{};const hc=new THREE.Color(c.hatCol||'#caa766'),pc=new THREE.Color(c.packCol||c.hatCol||'#a0522d');
  const g=(geo,m)=>new THREE.Mesh(geo,m);const hm=mat(hc);
  switch(c.hat|0){
   case 1:{const o=new THREE.Group(),d=g(new THREE.SphereGeometry(.13,10,6,0,6.283,0,1.6),hm),br=g(new THREE.CylinderGeometry(.1,.1,.012,10,1,false,-1.1,2.2),hm);br.position.set(0,.01,.1);br.scale.set(1,1,1.1);d.position.y=.01;o.add(d,br);mount(H,'head',o,[0,.1,.015]);break}
   case 2:{const o=new THREE.Group(),d=g(new THREE.SphereGeometry(.135,10,8,0,6.283,0,1.9),hm),pom=g(new THREE.SphereGeometry(.04,8,6),mat(0xffffff));pom.position.y=.14;o.add(d,pom);mount(H,'head',o,[0,.1,0]);break}
   case 3:{const o=new THREE.Group(),sm=mat(hc,{map:straw(),flatShading:false,roughness:.9}),band=mat(0x2a2218,{flatShading:false,roughness:.7}),   // woven straw hat with a dark band
    br=g(new THREE.CylinderGeometry(.205,.215,.012,28),sm),rim=g(new THREE.TorusGeometry(.21,.008,6,28),sm),cr=g(new THREE.CylinderGeometry(.108,.128,.085,20),sm),top=g(new THREE.SphereGeometry(.108,20,8,0,6.283,0,1.57),sm),bd=g(new THREE.CylinderGeometry(.131,.131,.026,20),band);
    cr.position.y=.045;top.position.y=.0875;bd.position.y=.022;rim.rotation.x=Math.PI/2;rim.position.y=.002;o.add(br,rim,cr,top,bd);mount(H,'head',o,[0,.178,0]);break}
   case 4:{const o=new THREE.Group(),d=g(new THREE.SphereGeometry(.145,12,8,0,6.283,0,1.7),mat(hc,{roughness:.3,metalness:.2})),st=g(new THREE.BoxGeometry(.03,.012,.29),mat(0xffffff));st.position.y=.14;o.add(d,st);mount(H,'head',o,[0,.1,0]);break}
   case 5:{const o=new THREE.Group(),b=g(new THREE.TorusGeometry(.125,.012,6,16),mat(0x222222));b.rotation.x=Math.PI/2;const l=g(new THREE.BoxGeometry(.05,.035,.03),mat(0x222222,{emissive:0xfff2b0,emissiveIntensity:.9}));l.position.set(0,0,.13);o.add(b,l);mount(H,'head',o,[0,.12,0]);break}}
  const acc=c.acc|0;if(acc&1){const sc=g(new THREE.TorusGeometry(.085,.03,6,12),mat(new THREE.Color(c.accCol||'#c8402a')));sc.rotation.x=Math.PI/2;const tail=g(new THREE.BoxGeometry(.05,.2,.015),mat(new THREE.Color(c.accCol||'#c8402a')));tail.position.set(.05,-.12,.085);sc.add(tail);tail.rotation.x=Math.PI/2;mount(H,'neck',sc,[0,0,.02])}
  if(acc&2){const o=new THREE.Group();for(const x of [-.045,.045]){const l=g(new THREE.TorusGeometry(.032,.008,6,10),mat(0x222222));l.position.x=x;const gl=g(new THREE.CircleGeometry(.03,10),mat(0x8ad8ff,{emissive:0x4aa0d0,emissiveIntensity:.4,roughness:.2}));gl.position.set(x,0,.003);o.add(l,gl)}mount(H,'head',o,[0,-.04,.19])}
  // backpacks (index 0 = the original model, added by makeHiker)
  const pk=c.pack|0;if(pk>0){const o=new THREE.Group(),pm=mat(pc),dk=mat(pc.clone().multiplyScalar(.6)),dm=mat(0x333333);const B=(w,h,d,m,x,y,z)=>{const q=g(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);o.add(q);return q};
   if(pk===1){B(.3,.38,.16,pm,0,-.05,0);B(.2,.16,.06,dk,0,-.1,-.1)}
   else if(pk===2){B(.34,.6,.24,pm,0,-.08,0);B(.26,.2,.1,dk,0,-.18,-.16);const roll=g(new THREE.CylinderGeometry(.075,.075,.38,8),mat(0x56708a));roll.rotation.z=Math.PI/2;roll.position.set(0,.3,-.02);o.add(roll);
    const axe=B(.015,.5,.015,mat(0x888888),.2,-.1,-.14);const hd=B(.1,.025,.02,mat(0xaaaaaa),.2,.15,-.14);const rope=g(new THREE.TorusGeometry(.08,.025,6,10),mat(0xe0d0a0));rope.position.set(-.2,-.05,-.1);rope.rotation.y=Math.PI/2;o.add(rope)}
   else if(pk===3){B(.36,.7,.12,dm,0,-.05,.0);B(.3,.5,.2,pm,0,-.02,-.12);const lan=g(new THREE.SphereGeometry(.035,8,6),mat(0xffc060,{emissive:0xffa030,emissiveIntensity:1}));lan.position.set(.22,-.25,-.15);o.add(lan)}
   else B(.2,.24,.12,pm,0,-.05,0);
   o.userData.pack=1;mount(H,'chest',o,[0,-.05,-.41])}
  H.cosKey=JSON.stringify(c)};
 // ---------- peers / local avatars ----------
 const _a=new V3();
 A.peer=(p,dt)=>{const H=p.g.userData.hiker;if(!H)return;const g=p.g,pos=g.position,prev=p.prevPos||(p.prevPos=pos.clone());const mv=Math.hypot(pos.x-prev.x,pos.z-prev.z)/Math.max(dt,1e-3);p.sp=(p.sp||0)*.8+mv*.2;
  const hang=!!(p.h&&(p.h[0]||p.h[1])),hands=[0,1].map(i=>p.h&&p.h[i]?_a.set(...p.h[i]).clone():null),vy=(pos.y-prev.y)/Math.max(dt,1e-3);prev.copy(pos);
  let wall=null;if(hang){const hp=hands.filter(Boolean),c=hp.reduce((a,b)=>a.add(b),new V3()).multiplyScalar(1/hp.length);wall=c.clone().sub(pos);wall.y=0;if(wall.lengthSq()<.01)wall=null}
  const alt=pos.y,summit=alt>Ctx.PEAK-5,atFire=Ctx.FIRES.some(f=>f.pos.distanceToSquared(pos)<30);
  const ex=p.ex!==undefined?p.ex:clamp(1.15-(p.s===undefined?100:p.s)/100*1.2,0,1);p.exv=(p.exv||0)+(ex-(p.exv||0))*Math.min(1,dt*.7);
  p.idleT=(p.sp<.3&&!hang&&Math.abs(vy)<1.5)?(p.idleT||0)+dt:0;A.drive(H,g,{emote:p.a||null,hands,rag:!!p.r,grounded:Math.abs(vy)<3.5||p.gd,vy,speed:p.sp,run:p.sp>6.5,exert:p.exv,load:p.w||0,wall,summit,atFire,sitAuto:p.idleT>3,hint:p.slipHint?'slip':'',look:p.lp||0},dt);p.slipHint=false;
  if(p.lm&&!p.lampSp){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:0xfff0c0,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));sp.scale.set(1.4,1.4,1);sp.position.set(0,1.75,-.25);g.add(sp);p.lampSp=sp}if(p.lampSp)p.lampSp.visible=!!p.lm;
  // 3D footsteps / grab sounds for other players
  if(typeof Sfx!=='undefined'&&Sfx.on&&!p.r){if(!hang&&p.sp>.8&&Math.abs(vy)<2.5){p.stride=(p.stride||0)+p.sp*dt;if(p.stride>(p.sp>6.5?2.5:1.85)){p.stride=0;Sfx.step(Sfx.surfaceAt(pos.y,.9),p.sp>6.5,pos.clone().setY(pos.y+.2),.8)}}
   const hs=!!(p.h&&(p.h[0]||p.h[1]));if(hs&&!p.hadHand)Sfx.grab(pos.clone().setY(pos.y+1.5));p.hadHand=hs}};
 A.mkAvatar=(col,hat,cos)=>{const h=Ctx.makeHiker(col,hat);if(!h)return null;A.dress(h,cos);const g=new THREE.Group();g.add(h.g);g.userData.hiker=h;return g};
 // ---------- first-person camera feel ----------
 let shake=0,roll=0,pitchK=0,mantleBump=0,stride=0,lx=0,lz=0,sideRoll=0,tt=0;
 Evt.on('land',e=>{shake=Math.max(shake,Math.min(1,e.v/18)*.9)});Evt.on('hurt',e=>{shake=Math.max(shake,Math.min(1,e.d/40))});
 Evt.on('slip',()=>{A.slipT=.9;roll=(Math.random()<.5?-1:1)*.14;pitchK=.12;shake=Math.max(shake,.5)});
 Evt.on('mantleEnd',()=>{mantleBump=1;shake=Math.max(shake,.25)});Evt.on('dyno',()=>{pitchK=-.05});
 A.cam=(dt,c)=>{const P=c.P,cam=c.camera,sh=(typeof S!=='undefined'&&S.shake!==undefined?S.shake:1),bobK=(typeof S!=='undefined'&&S.bob!==undefined?S.bob:1);tt+=dt;
  const hang=!!(P.hand[0]||P.hand[1]),one=hang&&!(P.hand[0]&&P.hand[1]),ex=typeof Sfx!=='undefined'&&Sfx.exert!==undefined?Sfx.exert:0;A.exert=ex;
  let oy=0,oz=0,ox=0,op=0;
  // breathing
  const br=lerp(1.5,4,ex);oy+=Math.sin(tt*br)*lerp(.004,.03,ex)*bobK;op+=Math.sin(tt*br+.6)*lerp(.0008,.008,ex)*bobK;
  // walking bob (distance based so it matches the footsteps)
  const dx=P.p.x-lx,dz=P.p.z-lz;lx=P.p.x;lz=P.p.z;const sp=Math.hypot(dx,dz)/Math.max(dt,1e-3);
  if(P.groundT>0&&!hang&&!P.mantle&&sp>.5&&sp<14){stride+=Math.hypot(dx,dz);const a=sp>7?.06:.035;oy+=Math.sin(stride*3.3)*a*bobK;ox+=Math.cos(stride*1.65)*a*.45*bobK;oz+=Math.cos(stride*1.65)*.006*bobK}
  // climbing: sway, tremble when tired, extra when hanging by one hand or from an overhang
  if(hang){const tr=Math.max(0,1-P.st/35,P.fat||(typeof Gear!=='undefined'?Math.max(0,Math.max(Gear.pump[0],Gear.pump[1])-.55)*2.2:0)),ov=Math.max(0,-P.wn.y);oz+=Math.sin(tt*1.7)*(one?.075:.022);ox+=Math.sin(tt*1.1)*(one?.065:.018);oy+=Math.sin(tt*2)*.022;
    // Each pull gives the camera a small body-weight shift; one-handed hangs swing wider.
    const pull=Math.sin(tt*3.2)*(one?.035:.018);oy+=Math.max(0,pull);oz+=pull*.7;
   const j=tr*(.006+ov*.006);ox+=Math.sin(tt*31)*j;oy+=Math.sin(tt*37+1)*j;oz+=Math.sin(tt*29)*j*3}
  // strafe lean (roll into the move) and hard-landing / hurt / slip shake
  const side=(typeof keys!=='undefined')?((keys[c.K.right]?1:0)-(keys[c.K.left]?1:0)):0;sideRoll+=((hang?side*-.025:side*-.012)-sideRoll)*Math.min(1,dt*6);
  shake=Math.max(0,shake-dt*2.6);pitchK*=Math.exp(-dt*5);roll*=Math.exp(-dt*5);mantleBump=Math.max(0,mantleBump-dt*2.5);A.slipT=Math.max(0,A.slipT-dt);
  const sk=shake*sh;oy+=Math.sin(tt*47)*sk*.07;ox+=Math.sin(tt*53+2)*sk*.04;
  let mp=0,my=0;if(P.mantle){const k=Math.min(1,P.mantle.t);mp=Math.sin(k*Math.PI)*.1;my=-Math.sin(k*Math.PI)*.12}
  cam.position.x+=ox*Math.cos(P.yaw);cam.position.z+=-ox*Math.sin(P.yaw);cam.position.y+=oy+my-mantleBump*Math.sin(mantleBump*Math.PI)*.1;cam.position.x+=oz*-Math.sin(P.yaw);cam.position.z+=oz*-Math.cos(P.yaw);
  cam.rotation.x+=op+pitchK+mp;cam.rotation.z+=sideRoll+roll+Math.sin(tt*37)*sk*.01;
  // FOV swells with speed (running, falling, lunging)
  const spd=Math.hypot(P.v.x,P.v.y,P.v.z),tgt=clamp((spd-6)*.9,0,14)*(typeof S!=='undefined'&&S.fovfx===0?0:1);A.fovBoost+=(tgt-A.fovBoost)*Math.min(1,dt*3)};
 // ---------- first-person gloves: per-finger grip ----------
 A.curl=(gl,i,gripping,dt,reaching)=>{const u=gl.userData;if(!u.fc){u.fc=[.2,.2,.2,.2,.2];u.gt=0;u.hold=false}
  if(gripping&&!u.hold)u.gt=0;u.hold=gripping;u.gt+=dt;const P=Ctx.P,tr=gripping?Math.max(0,1-P.st/40):0,t=performance.now()/1000;
  const fingers=[gl.children[2],gl.children[3],gl.children[4],gl.children[5]],th=gl.children[6];if(!fingers[0]||!th)return;
  for(let k=0;k<5;k++){let tg=gripping?1:reaching?0:.2+.1*Math.sin(t*2+i+k);const delay=k===4?.0:(k*.035+.03),on=gripping&&u.gt>delay;if(A.slipT>0)tg=.05;else if(gripping&&!on)tg=.35;
   tg+=tr*Math.sin(t*(7+k*.45)+i)*.012;const sp=tg>u.fc[k]?16:9;u.fc[k]+=(tg-u.fc[k])*Math.min(1,dt*sp)}
  for(let k=0;k<4;k++){const c=u.fc[k];fingers[k].rotation.x=-(.25+c*1.2);if(fingers[k].children[1])fingers[k].children[1].rotation.x=-(.3+c*1.15)}
  const c=u.fc[4];th.rotation.z=-.7+c*.45;th.rotation.x=-.2-c*.5};
 return A})();
