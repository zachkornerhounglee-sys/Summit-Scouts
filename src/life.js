// Life: everything that makes the island feel inhabited. Global `Life`. Needs Ctx (set by main.js) and uses only the terrain API
// (sdf / grad / floorAt / SURF / biomeAt / PEAK / PX / PZ). All placement uses its own seeded RNG so it never disturbs main.js's props.
//  birds      flocks that cross between the peaks (shader-flapped, instanced, call out in 3D)
//  fields     camera-relative particle volumes: falling leaves (jungle), dust (desert), light snow (alpine), fireflies (dusk in the jungle)
//  grass      wind-swayed tufts
//  waterfalls cliff streams with mist, a reflective pool and a positional audio emitter
//  wildlife   goats and deer that graze, wander and bolt when you get close
//  rockfall   real simulated rocks that bounce off the terrain, rattle, and (on harder difficulties) can hurt
//  puffs      dust / splash / snow kick-ups for landings, impacts and water
const Life=(()=>{
 const L={falls:[],rocks:[],animals:[],edges:[],hazard:false,ready:false};
 const TAIL='\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n';
 let scene,R=RNG(90210),tAcc=0;const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 // ---------- camera-relative particle volumes ----------
 const FV='attribute vec3 aSeed;uniform vec3 uCam,uVel,uBox,uC1,uC2;uniform float uTime,uAmt,uSize,uScale,uSway;varying float vA;varying vec3 vC;varying float vR;varying float vS;void main(){vec3 b=aSeed*uBox;vec3 p=b+uVel*uTime*(0.6+aSeed.x*0.8)+vec3(sin(uTime*0.9+aSeed.y*50.0),sin(uTime*1.3+aSeed.x*30.0)*0.4,cos(uTime*0.8+aSeed.z*50.0))*uSway;p=mod(p-uCam,uBox)-uBox*0.5;vec4 mv=viewMatrix*vec4(uCam+p,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(uSize*uScale/max(0.2,-mv.z),1.5,22.0);vA=step(aSeed.z,uAmt)*(1.0-smoothstep(6.0,uBox.x*0.5,length(p)))*smoothstep(0.4,2.0,-mv.z);vC=mix(uC1,uC2,fract(aSeed.x*7.13));vR=uTime*(1.0+aSeed.y)+aSeed.z*6.28;vS=aSeed.y;}';
 const FF='uniform float uShape,uPulse,uTime;varying float vA;varying vec3 vC;varying float vR;varying float vS;void main(){vec2 c=gl_PointCoord-0.5;float cs=cos(vR),sn=sin(vR);c=vec2(cs*c.x-sn*c.y,sn*c.x+cs*c.y);float m=uShape>0.5?smoothstep(0.5,0.25,length(c*vec2(1.0,2.8))):smoothstep(0.5,0.08,length(c));float pu=uPulse>0.5?(0.5+0.5*sin(uTime*2.2+vS*40.0)):1.0;gl_FragColor=vec4(vC,vA*m*pu*0.9);'+TAIL+'}';
 function field(o){const n=o.n,g=new THREE.BufferGeometry(),seed=new Float32Array(n*3);for(let i=0;i<n*3;i++)seed[i]=Math.random();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('aSeed',new THREE.BufferAttribute(seed,3));
  const u={uCam:{value:V()},uTime:{value:0},uAmt:{value:0},uVel:{value:V(0,-1,0)},uBox:{value:V(o.box,o.box*.7,o.box)},uC1:{value:new THREE.Color(o.c1)},uC2:{value:new THREE.Color(o.c2)},uSize:{value:o.size},uScale:{value:500},uSway:{value:o.sway||1},uShape:{value:o.shape||0},uPulse:{value:o.pulse||0}};
  const p=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:u,vertexShader:FV,fragmentShader:FF,transparent:true,depthWrite:false,blending:o.add?THREE.AdditiveBlending:THREE.NormalBlending,fog:false}));p.frustumCulled=false;p.visible=false;p.renderOrder=899;scene.add(p);return{p,u}}
 let leaves,dust,flakes,flies;
 // ---------- puffs (CPU pool for impacts) ----------
 const PN=220;let puffG,puffA,pp,pv,pl,pt,ps;
 function buildPuffs(){puffG=new THREE.BufferGeometry();pp=new Float32Array(PN*3);pv=new Float32Array(PN*3);pl=new Float32Array(PN).fill(9);pt=new Float32Array(PN).fill(1);ps=new Float32Array(PN);const col=new Float32Array(PN*3),al=new Float32Array(PN);
  puffG.setAttribute('position',new THREE.BufferAttribute(pp,3));puffG.setAttribute('aS',new THREE.BufferAttribute(ps,1));puffG.setAttribute('aC',new THREE.BufferAttribute(col,3));puffG.setAttribute('aA',new THREE.BufferAttribute(al,1));
  const m=new THREE.ShaderMaterial({uniforms:{uScale:{value:500}},transparent:true,depthWrite:false,fog:false,vertexShader:'attribute float aS,aA;attribute vec3 aC;uniform float uScale;varying float vA;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aS*uScale/max(0.3,-mv.z),1.0,60.0);vA=aA;vC=aC;}',
   fragmentShader:'varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-0.5);gl_FragColor=vec4(vC,vA*smoothstep(0.5,0.05,d));'+TAIL+'}'});
  puffA=new THREE.Points(puffG,m);puffA.frustumCulled=false;puffA.renderOrder=898;scene.add(puffA);L.puffA=puffA}
 let pi=0;const PC={dust:[.62,.52,.4],water:[.8,.9,1],snow:[.95,.97,1],leaf:[.4,.6,.2],rock:[.55,.5,.46]};
 L.puff=(pos,kind='dust',n=8,spd=1.5,size=.5)=>{if(!puffG)return;const c=PC[kind]||PC.dust,col=puffG.attributes.aC.array;for(let k=0;k<n;k++){const i=pi++%PN,a=Math.random()*6.283,s=spd*(.4+Math.random());pp[i*3]=pos.x+(Math.random()-.5)*.4;pp[i*3+1]=pos.y+.1;pp[i*3+2]=pos.z+(Math.random()-.5)*.4;pv[i*3]=Math.cos(a)*s;pv[i*3+1]=(kind==='water'?2.5:.8)*(.5+Math.random());pv[i*3+2]=Math.sin(a)*s;pl[i]=0;pt[i]=.7+Math.random()*.8;ps[i]=size*(.7+Math.random()*.6);col[i*3]=c[0];col[i*3+1]=c[1];col[i*3+2]=c[2]}};
 function stepPuffs(dt){const al=puffG.attributes.aA.array;for(let i=0;i<PN;i++){if(pl[i]>=pt[i]){al[i]=0;continue}pl[i]+=dt;const k=pl[i]/pt[i];pv[i*3+1]-=(k>.0?2.2:0)*dt;pv[i*3]*=1-dt*1.6;pv[i*3+2]*=1-dt*1.6;pp[i*3]+=pv[i*3]*dt;pp[i*3+1]+=pv[i*3+1]*dt;pp[i*3+2]+=pv[i*3+2]*dt;al[i]=(1-k)*(1-k)*.55;ps[i]*=1+dt*.9}
  puffG.attributes.position.needsUpdate=puffG.attributes.aA.needsUpdate=puffG.attributes.aS.needsUpdate=puffG.attributes.aC.needsUpdate=true}
 // ---------- birds ----------
 let birds,bflocks=[],bm=new THREE.Matrix4(),bo=new THREE.Object3D();
 function buildBirds(){const g=new THREE.BufferGeometry(),v=[0,0,.55, -.12,0,-.2, .12,0,-.2,  0,0,.15, -.9,0,-.05, -.15,0,-.3,  0,0,.15, .15,0,-.3, .9,0,-.05];
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));const N=30,ph=new Float32Array(N),col=new Float32Array(N*3);g.setAttribute('aPh',new THREE.InstancedBufferAttribute(ph,1));g.setAttribute('aCol',new THREE.InstancedBufferAttribute(col,3));
  const m=new THREE.ShaderMaterial({uniforms:{uTime:Gfx.time},side:THREE.DoubleSide,fog:false,vertexShader:'attribute float aPh;attribute vec3 aCol;uniform float uTime;varying vec3 vC;void main(){vec3 p=position;p.y+=sin(uTime*8.0+aPh)*abs(p.x)*0.55;vC=aCol*(0.7+0.5*clamp(p.y*2.0+0.5,0.0,1.0));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.0);}',fragmentShader:'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.0);'+TAIL+'}'});
  birds=new THREE.InstancedMesh(g,m,N);birds.frustumCulled=false;birds.count=0;scene.add(birds);
  const kinds=[['gull',[.92,.92,.95],1.1,6,[14,60]],['gull',[.9,.9,.92],1,6.5,[14,55]],['songbird',[.1,.1,.14],.6,9,[60,170]],['songbird',[.16,.14,.12],.6,9.5,[50,160]],['eagle',[.22,.15,.1],1.7,7,[110,240]]];
  let idx=0;kinds.forEach(([kind,c,sz,sp,hr],f)=>{const n=kind==='eagle'?2:kind==='songbird'?7:6,F={kind,sp,sz,hr,c:V(),wp:V(),dir:V(0,0,1),birds:[],t:R()*9};
   for(let i=0;i<n;i++){const k=Math.ceil(i/2);F.birds.push({i:idx,side:(i%2?1:-1)*k*2.3*sz,back:-k*2*sz,ph:R()*6});ph[idx]=R()*6;col.set(c,idx*3);idx++}
   wp(F);F.c.copy(F.wp);wp(F);bflocks.push(F)});birds.count=idx;g.attributes.aPh.needsUpdate=g.attributes.aCol.needsUpdate=true}
 function wp(F){const a=R()*6.283,r=40+R()*230,hh=(F.hr[0]+R()*(F.hr[1]-F.hr[0]))*Math.max(.4,Ctx.PEAK/200);F.wp.set(Ctx.PX+Math.cos(a)*r,hh,Ctx.PZ+Math.sin(a)*r)}
 function stepBirds(dt){const W=typeof Weather!=='undefined'?Weather.st:{storm:0};birds.visible=W.storm<.7;if(!birds.visible)return;
  for(const F of bflocks){const d=F.dir.copy(F.wp).sub(F.c);if(d.length()<14)wp(F);d.normalize();F.c.addScaledVector(d,F.sp*dt);F.t+=dt;
   const right=V(d.z,0,-d.x);for(const b of F.birds){bo.position.copy(F.c).addScaledVector(right,b.side).addScaledVector(d,b.back);bo.position.y+=Math.sin(F.t*1.3+b.ph)*.7;bo.lookAt(bo.position.x+d.x,bo.position.y+d.y,bo.position.z+d.z);bo.rotateZ(Math.sin(F.t*.6+b.ph)*.25);bo.scale.setScalar(F.sz);bo.updateMatrix();birds.setMatrixAt(b.i,bo.matrix)}
   F.call=(F.call||R()*8)-dt;if(F.call<=0){F.call=6+R()*12;if(F.c.distanceTo(Ctx.camera.position)<160&&typeof Sfx!=='undefined')Sfx.bird(F.kind==='songbird'&&F.c.y<60?'tropical':F.kind,F.c.clone())}}
  birds.instanceMatrix.needsUpdate=true}
 // ---------- grass tufts ----------
 function buildGrass(){const pts=[];const S=Ctx.SURF;if(![1,4].includes(Zone.level))return;let tries=70000;while(pts.length<2200&&tries-->0){const s=S[(R()*S.length)|0];if(s.ny>.86&&s.y>1.4&&s.y<.55*Ctx.PEAK){const p=V(s.x,s.y,s.z);p.s=.8+R()*.9;p.yaw=R()*6.28;pts.push(p)}}
  const v=[],c=[];
  // 12 curved blades per tuft (root -> waist -> tip), each with its own height, lean and shade; dark at the root, bright at the tip
  for(let b=0;b<12;b++){const a=R()*6.283,r=.04+Math.sqrt(R())*.22,h=.5+R()*.6,x=Math.cos(a)*r,z=Math.sin(a)*r,bw=.03+R()*.022,ld=a+(R()-.5)*1.6,lx=Math.cos(ld),lz=Math.sin(ld),lean=.18+R()*.4,px=-lz*bw,pz=lx*bw,j=.85+R()*.3,dr=R()<.15?.3:0;
   const mx=lx*lean*h*.16,mz=lz*lean*h*.16,tx=lx*lean*h*.58,tz=lz*lean*h*.58,ty=h*Math.cos(lean*.85),my=h*.5;
   v.push(x-px,0,z-pz, x+px,0,z+pz, x+mx+px*.7,my,z+mz+pz*.7,  x-px,0,z-pz, x+mx+px*.7,my,z+mz+pz*.7, x+mx-px*.7,my,z+mz-pz*.7,  x+mx-px*.7,my,z+mz-pz*.7, x+mx+px*.7,my,z+mz+pz*.7, x+tx,ty,z+tz);
   const rc=[.07*j,.19*j,.05*j],mc=[.17*j,.4*j,.11*j],tc=[(.45+dr)*j,(.7-dr*.3)*j,.22*j];c.push(...rc,...rc,...mc, ...rc,...mc,...mc, ...mc,...mc,...tc)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();
  const M=Props.windMat(Props.std({side:THREE.DoubleSide,roughness:1}),30),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),pp2=new THREE.Vector3(),Y=V(0,1,0);
  Props.instanced(Ctx.world,g,M,pts,(M4,p)=>M4.compose(pp2.set(p.x,p.y-.04,p.z),q.setFromAxisAngle(Y,p.yaw),sc.setScalar(p.s)),48,90)}
 // ---------- waterfalls ----------
 const WFV='varying vec2 vUv;varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.0);vW=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}';
 const WFF='varying vec2 vUv;varying vec3 vW;uniform float uTime,uLen,uWx;\n#include <fog_pars_fragment>\nfloat h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}\nvoid main(){float x=vUv.x,y=vUv.y*uLen;float edge=smoothstep(0.0,0.18,x)*smoothstep(1.0,0.82,x);float s=n(vec2(x*9.0,y*0.7+uTime*5.0))*0.6+n(vec2(x*21.0+3.0,y*1.3+uTime*8.5))*0.4;float foam=smoothstep(0.15,0.0,vUv.y)+smoothstep(0.96,1.0,vUv.y)*0.3;float a=edge*(0.45+0.5*s)*(0.75+uWx);vec3 c=mix(vec3(0.45,0.62,0.75),vec3(0.95,0.98,1.0),s*0.8+foam);gl_FragColor=vec4(c*1.15,min(0.92,a+foam*edge));\n#include <fog_fragment>'+TAIL+'}';
 // cliff edges: ledge-top surface points (SURF only holds up-facing points) that drop away in one of 8 directions
 function findEdges(){const S=Ctx.SURF,out=[];let tries=40000;while(out.length<800&&tries-->0){const s=S[(R()*S.length)|0];if(s.ny<.8||s.y<4)continue;
   for(let a=0;a<8;a++){const dx=Math.cos(a*.7854),dz=Math.sin(a*.7854);if(Ctx.sdf(s.x+dx*2.4,s.y-3.5,s.z+dz*2.4)>1.8&&Ctx.sdf(s.x+dx*1.2,s.y-.4,s.z+dz*1.2)>.2){out.push({x:s.x,y:s.y,z:s.z,dx,dz});break}}}return out}
 function buildFalls(){L.falls.length=0;if(typeof FEAT==='undefined'||typeof Sfx==='undefined')return;FEAT.forEach((f,i)=>{if(f.k!=='fall'||!f.pool)return;const p=f.pool;L.falls.push({x:p[0],y:p[1],z:p[2],mist:V(p[0],p[1]+.3,p[2]),kind:f.kind||'water'});Sfx.emitter('wf'+i,V(p[0],p[1]+2,p[2]),f.kind==='lava'?'fire':'water',190)})}
 // ---------- wildlife ----------
 function mkAnimal(kind){const ram=kind==='ram',goat=kind==='goat'||ram,g=new THREE.Group(),col=ram?[.62,.57,.45]:kind==='goat'?[.88,.85,.76]:[.52,.36,.22],M=c=>new THREE.MeshStandardMaterial({color:new THREE.Color(c[0],c[1],c[2]),roughness:1,flatShading:true});
  const mb=M(col),md=M(col.map(v=>v*.6)),sc=goat?.88:1.15,box=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o};
  g.add(box(.5,.42,1,mb,0,.8,0));g.add(box(.1,.1,.22,md,0,.98,-.58));
  const neck=new THREE.Group();neck.position.set(0,.95,.45);neck.add(box(.2,.5,.2,mb,0,.2,.1));const head=box(.2,.22,.38,mb,0,.5,.28);neck.add(head);
  if(goat){for(const side of [-1,1]){if(ram){const h=new THREE.Mesh(new THREE.TorusGeometry(.14,.035,5,10,Math.PI*1.25),md);h.position.set(side*.13,.69,.22);h.rotation.set(.15,side*.2,side*-.85);h.scale.set(1.15,1.25,1);neck.add(h)}else{const h=new THREE.Mesh(new THREE.ConeGeometry(.04,.34,5),md);h.position.set(side*.07,.7,.2);h.rotation.x=-.5;neck.add(h)}}const b=box(.06,.14,.06,mb,0,.38,.45);neck.add(b)}
  else{for(const side of [-1,1]){const a=new THREE.Mesh(new THREE.ConeGeometry(.025,.4,4),md);a.position.set(side*.08,.78,.22);a.rotation.z=side*-.4;neck.add(a)}}
  g.add(neck);const legs=[];for(const [x,z] of [[-.17,.38],[.17,.38],[-.17,-.38],[.17,-.38]]){const l=new THREE.Group();l.position.set(x,.62,z);l.add(box(.11,.62,.11,md,0,-.31,0));g.add(l);legs.push(l)}
  g.scale.setScalar(sc);g.userData={legs,neck};return g}
 function buildAnimals(){const S=Ctx.SURF,K=Ctx.PEAK/200,lv=Zone.level,plan=({1:[['deer',6,6,48],['goat',4,55,96],['goat',5,104,148],['ram',2,92,142]],2:[['goat',5,10,90]],3:[['goat',4,40,150],['ram',2,80,160]],4:[['deer',8,6,90],['goat',3,100,170]],5:[],6:[['goat',4,40,150],['ram',2,78,145]]}[lv]||[]).map(([k,n,a,b])=>[k,n,a*K,b*K]);
  for(const [kind,n,y0,y1] of plan){let tries=30000,made=0;while(made<n&&tries-->0){const s=S[(R()*S.length)|0];if(s.ny<.9||s.y<y0||s.y>y1)continue;const g=mkAnimal(kind);g.position.set(s.x,s.y,s.z);Ctx.world.add(g);
    L.animals.push({g,kind,p:V(s.x,s.y,s.z),tgt:V(s.x,s.y,s.z),st:'idle',t:R()*5,sp:0,yaw:R()*6.28,ph:R()*6,home:V(s.x,s.y,s.z),call:10+R()*30,hitCd:0});made++}}}
 function stepAnimals(dt){const cp=Ctx.camera.position,P=Ctx.P;
  for(const a of L.animals){const dc=a.p.distanceToSquared(cp);a.g.visible=dc<170*170;if(dc>150*150)continue;
   const dp=Math.hypot(a.p.x-P.p.x,a.p.z-P.p.z),sameBand=Math.abs(a.p.y-(P.p.y-1.5))<8,ram=a.kind==='ram';
   if(L.scareT>0&&dp<75&&a.st!=='flee'){a.st='flee';a.t=3;const dx=a.p.x-P.p.x,dz=a.p.z-P.p.z,l=Math.hypot(dx,dz)||1;a.tgt.set(a.p.x+dx/l*22,a.p.y,a.p.z+dz/l*22)}   // whistle: everything nearby bolts, rams included
   if(ram){a.hitCd=Math.max(0,(a.hitCd||0)-dt);
    if((a.st==='idle'||a.st==='graze'||a.st==='walk')&&dp<11&&sameBand){a.st='warn';a.t=.95;const dx=P.p.x-a.p.x,dz=P.p.z-a.p.z,l=Math.hypot(dx,dz)||1;a.tgt.set(a.p.x+dx/l*3,a.p.y,a.p.z+dz/l*3);if(typeof Sfx!=='undefined'&&Sfx.ramWarning)Sfx.ramWarning();if(dp<45)Ctx.msg('A mountain ram is lowering its horns!',1.5)}
    if(a.st==='warn'){a.t-=dt;if(a.t<=0){a.st='charge';a.t=1.9;if(typeof Sfx!=='undefined'&&Sfx.ramCharge)Sfx.ramCharge()}}
    else if(a.st==='charge'){a.t-=dt;a.tgt.set(P.p.x,a.p.y,P.p.z);if(dp<1.45&&sameBand&&!a.hitCd&&!P.rag&&!P.down&&P.on){a.hitCd=4;a.st='recover';a.t=3.1;const dx=P.p.x-a.p.x,dz=P.p.z-a.p.z,l=Math.hypot(dx,dz)||1;P.v.x+=dx/l*8;P.v.z+=dz/l*8;P.v.y=Math.max(P.v.y,3.8);P.hp=Math.max(1,P.hp-4);if(Ctx.startRag)Ctx.startRag(P.v.clone(),1.05);Evt.emit('hurt',{d:4,src:'ram'});Ctx.msg('The ram bowled you over! Give it space while it recovers',2.2);if(typeof Sfx!=='undefined'&&Sfx.ramImpact)Sfx.ramImpact()}
     else if(a.t<=0){a.st='recover';a.t=2.6}}
    else if(a.st==='recover'){a.t-=dt;if(a.t<=0){a.st='idle';a.t=2+R()*3}}
   }else{
    const scared=dp<(a.kind==='goat'?9:13)&&sameBand;if(scared&&a.st!=='flee'){a.st='flee';a.t=2.5;const dx=a.p.x-P.p.x,dz=a.p.z-P.p.z,l=Math.hypot(dx,dz)||1;a.tgt.set(a.p.x+dx/l*14,a.p.y,a.p.z+dz/l*14)}
    a.t-=dt;if(a.t<=0){if(a.st==='idle'||a.st==='flee'){a.st='walk';a.t=3+R()*5;const an=R()*6.283,r=3+R()*9;a.tgt.set(a.home.x+Math.cos(an)*r,a.p.y,a.home.z+Math.sin(an)*r)}else{a.st=R()<.6?'graze':'idle';a.t=3+R()*7}}
   }
   let v=0;if(a.st==='walk'||a.st==='flee'||a.st==='charge'){const dx=a.tgt.x-a.p.x,dz=a.tgt.z-a.p.z,l=Math.hypot(dx,dz);if(l<.6&&a.st!=='charge'){a.st='idle';a.t=2}else{v=a.st==='charge'?8.3:a.st==='flee'?6:1.4;const ty=Math.atan2(dx,dz);let dy=ty-a.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));a.yaw+=dy*Math.min(1,dt*(a.st==='charge'?10:a.st==='flee'?8:3));
     const nx=a.p.x+Math.sin(a.yaw)*v*dt,nz=a.p.z+Math.cos(a.yaw)*v*dt,f=Ctx.floorAt(nx,nz,a.p.y+1.2,a.p.y-1.6);if(f!==null&&Math.abs(f-a.p.y)<.9&&f>-.2){a.p.set(nx,f,nz)}else if(a.st==='charge'){a.st='recover';a.t=2.2;v=0}else{a.st='idle';a.t=1.5;v=0}}}
   a.sp+=(v-a.sp)*Math.min(1,dt*6);a.ph+=dt*a.sp*3.4;const u=a.g.userData;u.legs.forEach((l,i)=>{l.rotation.x=Math.sin(a.ph+(i===0||i===3?0:Math.PI))*Math.min(.7,a.sp*.3)});
   const targetNeck=a.st==='graze'?1.05:a.st==='warn'?.48:a.st==='charge'?.18:a.st==='flee'?-.15:.12;u.neck.rotation.x+=(targetNeck-u.neck.rotation.x)*Math.min(1,dt*(a.st==='warn'?9:3));a.g.position.copy(a.p);a.g.rotation.y=a.yaw;
   a.call-=dt;if(a.call<=0){a.call=25+R()*50;if(dc<90*90&&typeof Sfx!=='undefined')Sfx.animal(a.kind==='goat'||ram?'goat':'boar',a.p.clone().setY(a.p.y+.8))}}}
 // ---------- rockfall ----------
 let rockM,rockN=48;const rq=new THREE.Matrix4(),rqq=new THREE.Quaternion(),rsc=new THREE.Vector3(),rpos=new THREE.Vector3();
 function buildRocks(){const g=new THREE.IcosahedronGeometry(1,0);rockM=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:0x7a6a5c,roughness:1,flatShading:true}),rockN);rockM.count=0;rockM.frustumCulled=false;scene.add(rockM)}
 L.spawnRock=(pos,vel,r=.18,big=false)=>{if(L.rocks.length>=rockN)L.rocks.shift();L.rocks.push({p:pos.clone(),v:vel.clone(),r,b:0,t:0,q:new THREE.Quaternion(),w:V((Math.random()-.5)*6,(Math.random()-.5)*6,(Math.random()-.5)*6),big,hit:false})};
 let rockT=6;
 function ambientRockfall(dt){if(typeof Mod!=='undefined'&&!Mod.rough())return;const P=Ctx.P,W=typeof Weather!=='undefined'?Weather.st:{storm:0,rain:0,wind:0};rockT-=dt;if(rockT>0)return;rockT=(P.p.y<12?40:9+R()*14)/(1+W.storm*2.5+W.rain*.8+W.wind*.4);
  for(let k=0;k<160;k++){const e=L.edges[(R()*L.edges.length)|0];if(!e||e.y<P.p.y+5||e.y>P.p.y+60)continue;const d=Math.hypot(e.x-P.p.x,e.z-P.p.z);if(d<8||d>75)continue;
   const p=V(e.x+e.dx*1.1,e.y+.3,e.z+e.dz*1.1);L.spawnRock(p,V(e.dx*(.8+R()),.4,e.dz*(.8+R())),.12+R()*(L.hazard?.22:.1),false);
   if(R()<.45)for(let j=0;j<3;j++)L.spawnRock(p,V(e.dx*(.5+R()),R()*.5,e.dz*(.5+R())),.06+R()*.06);break}}
 function stepRocks(dt){const cp=Ctx.camera.position,P=Ctx.P;let n=0;
  for(let i=L.rocks.length-1;i>=0;i--){const r=L.rocks[i];r.t+=dt;const sub=2,sd=dt/sub;
   for(let s=0;s<sub;s++){r.v.y-=22*sd;r.p.addScaledVector(r.v,sd);const d=Ctx.sdf(r.p.x,r.p.y,r.p.z);
    if(d<r.r){const nn=Ctx.nrm(r.p.x,r.p.y,r.p.z),vn=r.v.dot(nn);r.p.addScaledVector(nn,r.r-d);
     if(vn<0){const sp=-vn;r.v.addScaledVector(nn,-(1+.38)*vn);r.v.multiplyScalar(.92);r.b++;
      if(sp>2.5&&r.p.distanceToSquared(cp)<110*110){if(typeof Sfx!=='undefined')Sfx.pebbles(r.p.clone(),r.r>.2?4:2);if(sp>5)L.puff(r.p,'rock',3,1,.35)}}}
    }
   // hazard: a fast rock close to the player hurts (only if the difficulty allows)
   if(L.hazard&&!r.hit&&r.r>.17&&r.v.length()>7&&r.p.distanceTo(P.p)<.8+r.r&&P.on){r.hit=true;const dmg=Math.round(4+r.v.length()*.55)*(Mod.d.dmg||1)*(typeof Gear!=='undefined'?Gear.dmgMul():1);P.hp-=dmg;Evt.emit('hurt',{d:dmg,src:'rock'});Ctx.msg('Rockfall!',1.5)}
   if(r.b>7||r.t>10||r.p.y<-8||(r.v.lengthSq()<.04&&r.b>1)){L.rocks.splice(i,1);continue}
   rqq.setFromAxisAngle(r.w.clone().normalize(),r.w.length()*dt);r.q.premultiply(rqq);rq.compose(r.p,r.q,rsc.setScalar(r.r));rockM.setMatrixAt(n++,rq)}
  rockM.count=n;rockM.instanceMatrix.needsUpdate=true}
 // ---------- blob shadows (cheap dynamic shadows for characters and animals) ----------
 let blobTex,blobs=[];
 L.blob=(obj,rad=.7)=>{if(!blobTex){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);blobTex=new THREE.CanvasTexture(c)}
  const m=new THREE.Mesh(new THREE.PlaneGeometry(rad*2,rad*2).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:blobTex,transparent:true,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2}));m.renderOrder=3;scene.add(m);const b={m,o:obj,rad};blobs.push(b);return b};
 L.unblob=b=>{scene.remove(b.m);blobs=blobs.filter(x=>x!==b)};
 function stepBlobs(){const cp=Ctx.camera.position;for(const b of blobs){const o=b.o,vis=o.visible!==false&&o.parent;b.m.visible=!!vis&&o.position.distanceToSquared(cp)<120*120;if(!b.m.visible)continue;const p=o.getWorldPosition(rpos),f=Ctx.floorAt(p.x,p.z,p.y+1.2,p.y-4);if(f===null){b.m.visible=false;continue}b.m.position.set(p.x,f+.06,p.z);b.m.scale.setScalar(1-clamp((p.y-f)/6,0,.7))}}
 // ---------- low clouds that sweep across the peaks ----------
 let lowClouds;function buildClouds(){const list=[];for(let i=0;i<16;i++){const a=R()*6.283,r=35+R()*190;list.push({x:Math.cos(a)*r,y:Ctx.PEAK*(.35+R()*.7),z:Math.sin(a)*r,s:36+R()*70})}
  lowClouds=Gfx.makeClouds(list);lowClouds.position.set(Ctx.PX,0,Ctx.PZ);Ctx.world.add(lowClouds)}
 // ---------- main ----------
 L.init=()=>{scene=Ctx.scene;Sys.run('life-build',()=>{
   leaves=field({n:900,box:34,c1:0x6a8f2a,c2:0xd9a23a,size:.28,shape:1,sway:1.6});dust=field({n:1100,box:40,c1:0xd8b58a,c2:0xf2d7a8,size:.12,sway:.6});
   flakes=field({n:1400,box:38,c1:0xffffff,c2:0xdfe9ff,size:.07,sway:1});flies=field({n:140,box:30,c1:0xd8ff60,c2:0xffe770,size:.16,add:true,pulse:1,sway:2.2});
   buildPuffs();buildRocks();buildBirds();});L.inited=true;L.buildWorld()};
 // everything that depends on the mountain; called again by main.js ('levelReady') whenever a new level has been built
 L.buildWorld=()=>{L.rocks.length=0;L.animals.length=0;L.falls.length=0;L.edges=[];lowClouds=null;if(typeof Sfx!=='undefined'){Sfx.clearEmitters();Ctx.FIRES.forEach((f,i)=>{if(!f.cold)Sfx.emitter('fire'+i,f.pos,'fire',60)})}
  Sys.run('life-clouds',buildClouds);Sys.run('life-edges',()=>{L.edges=findEdges()});Sys.run('life-grass',buildGrass);Sys.run('life-falls',buildFalls);Sys.run('life-animals',buildAnimals);L.ready=true};
 Evt.on('levelReady',()=>{if(L.inited)L.buildWorld()});
 const fv=(f,amt,vel,cam,t,hd,vis=true)=>{f.p.visible=vis&&amt>.02;if(!f.p.visible)return;const u=f.u;u.uCam.value.copy(cam);u.uTime.value=t;u.uAmt.value=amt;u.uVel.value.copy(vel);u.uScale.value=hd*.5};
 L.scare=s=>{L.scareT=Math.max(L.scareT||0,s)};
 L.update=dt=>{if(!L.ready)return;tAcc+=dt;if(L.scareT>0)L.scareT-=dt;const cam=Ctx.camera.position,hd=Ctx.renderer.domElement.height,W=typeof Weather!=='undefined'?Weather.st:{wind:.2,rain:0,snow:0,pr:0,ps:0,storm:0},q=[0,.35,.7,1][typeof S!=='undefined'&&S.fx!==undefined?S.fx:2];
  const alt=Math.max(0,Ctx.P.p.y),wd=W.wind*5+1,wx=Math.cos(.7)*wd,wz=Math.sin(.7)*wd;
  const zn=Zone.at(alt),A=L.amt||(L.amt={j:0,d:0,a:0}),ez=Math.min(1,dt*.7);A.j+=((zn==='jungle'?1:zn==='shore'?.35:0)-A.j)*ez;A.d+=((zn==='desert'?1:0)-A.d)*ez;A.a+=((zn==='alpine'||zn==='caldera'?1:0)-A.a)*ez;
  const jungle=Zone.level===5?0:A.j,desert=A.d,alp=Zone.level===5?0:A.a;
  fv(leaves,jungle*q*(1-W.rain*.6),V(wx*.5,-.8,wz*.5),cam,tAcc,hd);fv(dust,desert*q*(.3+W.wind*.9)*(1-W.rain),V(wx*2.2,-.1,wz*2.2),cam,tAcc,hd);
  fv(flakes,alp*q*.45*(1-W.ps),V(wx*.6,-1.1,wz*.6),cam,tAcc,hd);fv(flies,jungle*q*(1-W.rain)*(1-W.storm)*(typeof Weather!=='undefined'&&W.over>.5?.3:1),V(0,.05,0),cam,tAcc,hd);
  Sys.run('life-puff',()=>{puffA.material.uniforms.uScale.value=hd*.5;stepPuffs(dt)});Sys.run('life-birds',()=>stepBirds(dt));Sys.run('life-animals-step',()=>stepAnimals(dt));
  Sys.run('life-rocks',()=>{ambientRockfall(dt);stepRocks(dt)});Sys.run('life-blobs',stepBlobs);
  if(lowClouds&&lowClouds.parent)lowClouds.rotation.y+=dt*.0035*(1+W.wind*3);
  for(const f of L.falls){if(f.kind!=='lava'&&f.mist.distanceToSquared(cam)<80*80&&Math.random()<dt*10*q)L.puff(f.mist,f.kind==='ice'?'snow':'water',1,.9,.9)}};
 // gameplay events -> particles / rocks
 Evt.on('land',e=>{if(!L.ready)return;const P=Ctx.P,f=V(P.p.x,P.p.y-Ctx.EYE,P.p.z),sf=typeof Sfx!=='undefined'?Sfx.surfaceAt(f.y,.9):'dirt';L.puff(f,sf==='snow'?'snow':sf==='wet'?'water':'dust',Math.min(16,3+e.v),1.4+e.v*.12,.45+e.v*.03)});
 Evt.on('grab',e=>{if(!L.ready||Math.random()>.5)return;if(e.pt&&Math.random()<.5)L.spawnRock(e.pt.clone().addScaledVector(e.n||V(0,1,0),.15),V(0,-.5,0),.04+Math.random()*.05)});
 Evt.on('slip',()=>{if(!L.ready)return;const P=Ctx.P;for(let i=0;i<4;i++)L.spawnRock(V(P.p.x+(Math.random()-.5)*.5,P.p.y-.8,P.p.z+(Math.random()-.5)*.5),V((Math.random()-.5),-1,(Math.random()-.5)),.05+Math.random()*.06)});
 Evt.on('mantle',()=>{if(!L.ready)return;const P=Ctx.P;L.puff(V(P.p.x,P.p.y-1,P.p.z),'dust',6,1,.4)});
 return L})();
