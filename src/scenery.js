// scenery.js - everything you SEE that isn't the rock itself, per level: atmosphere palettes, water, waterfalls, lava, bridges, forests, giant-tree canopies,
// clouds, weather particles. Loaded after gfx.js/props.js. Scenery.build(H) is called by main.js after the world is generated (H = helper bag from main.js).
const Scenery=(()=>{
 const S={evt:{k:'',v:0}};
 const D=[[.03,.025,.12],[.12,.08,.33],[.66,.2,.34],[1.45,.5,.19],[.22,.1,.15]];
 const pal=(zen,up,mid,hor,low,cl,cd,o)=>Object.assign({zen,up,mid,hor,low,cloudLit:cl,cloudDark:cd,sunK:1,stars:1,cloudCov:.52},o||{});
 // ---- atmosphere per level (sun direction is fixed by gfx.js; everything else changes)
 S.ATMOS={
  1:{sun:0xffb070,sunI:2.4,sky:0x9aa0d8,ground:0x7d6a48,amb:1.95,fill:0x587acb,fillI:.55,fog:0xd9a58a,fogD:.0009,fogHi:0x8a8cc0,rim:0xff9a50,exposure:.95,det:[.45,.45,1],
     pal:pal([.04,.05,.2],[.16,.22,.5],[.74,.42,.42],[1.55,.72,.3],[.25,.14,.18],[1.8,.78,.4],[.26,.16,.34],{cloudCov:.5})},
  2:{sun:0xffa860,sunI:2.7,sky:0xc08462,ground:0x8a4a30,amb:1.85,fill:0x8a6acb,fillI:.5,fog:0xdc8c62,fogD:.0012,fogHi:0xa87a8a,rim:0xff7a30,exposure:.97,det:[1,.6,.9],
     pal:pal([.06,.05,.16],[.3,.15,.3],[.92,.4,.28],[1.75,.7,.22],[.3,.14,.12],[2,.7,.3],[.34,.16,.22],{cloudCov:.6})},
  3:{sun:0xd8e4ff,sunI:1.7,sky:0x92aadc,ground:0x6a7a96,amb:2.25,fill:0x7a9aff,fillI:.8,fog:0xaec0dc,fogD:.0014,fogHi:0xc8d8f0,rim:0xbfd8ff,exposure:1.02,det:[.3,.5,.8],
     pal:pal([.05,.1,.28],[.2,.32,.62],[.55,.62,.84],[.95,.92,1.1],[.2,.25,.36],[1.15,1.08,1.2],[.36,.42,.58],{sunK:.4,stars:.5,cloudCov:.4})},
  4:{sun:0xffd9a0,sunI:1.8,sky:0x6a8a6a,ground:0x2e3a22,amb:1.5,fill:0x4a6a5a,fillI:.5,fog:0x6f8a78,fogD:.0030,fogHi:0x8aa090,fogThin:.3,rim:0xc8ff90,exposure:.9,det:[.5,.45,.9],
     pal:pal([.04,.07,.07],[.1,.2,.17],[.3,.42,.32],[.9,.78,.45],[.07,.1,.08],[.95,.92,.72],[.2,.28,.22],{sunK:.6,stars:0,cloudCov:.32})},
  5:{sun:0xff6a30,sunI:1.6,sky:0x5a2a28,ground:0x3a1a14,amb:1.3,fill:0xff5a28,fillI:.7,fog:0x4a2420,fogD:.0022,fogHi:0x6a2a20,rim:0xff5018,exposure:.98,det:[.4,.9,1],glow:[2.1,.62,.14],
     pal:pal([.02,.01,.015],[.1,.04,.05],[.4,.12,.1],[1.5,.38,.08],[.12,.04,.03],[1.6,.4,.12],[.12,.06,.07],{sunK:.5,stars:0,cloudCov:.3})},
  6:{sun:0xffc890,sunI:3.0,sky:0x7a8ad8,ground:0x8a7a8a,amb:2.0,fill:0x6a8aff,fillI:.7,fog:0xe0a8a0,fogD:.0006,fogHi:0x9a9ad0,rim:0xffaa70,exposure:.92,det:[.4,.5,1],
     pal:pal([.02,.04,.2],[.1,.16,.48],[.7,.4,.5],[1.6,.75,.35],[.3,.25,.4],[2,.9,.55],[.3,.2,.4],{cloudCov:.3})}};
 // per-level environment settings used by build()
 S.ENV={1:{groundY:1.6,ground:0x4f7a3a,far:0x6a6a90,clouds:40,cy:[90,330]},2:{groundY:3.4,ground:0xb27850,far:0x8a5a58,clouds:22,cy:[110,320]},3:{groundY:3.4,ground:0xdfe8f5,far:0x7a88b0,clouds:36,cy:[80,300]},
  4:{groundY:3.6,ground:0x2d4222,far:0x3a5a48,clouds:20,cy:[100,260]},5:{groundY:11,ground:0x2a2022,far:0x3a2428,clouds:30,cy:[90,260]},6:{groundY:null,ground:0,far:0x7a78a8,clouds:60,cy:[10,160]}};
 const C=a=>new THREE.Color(a),mx=(a,b,t)=>a+(b-a)*t;
 // ---------- generic builders ----------
 function ribbonV(pts,w,nx,nz){const n=pts.length,pos=new Float32Array(n*6),uv=new Float32Array(n*4),idx=[];let acc=0;
  for(let i=0;i<n;i++){const p=pts[i];if(i)acc+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1],p[2]-pts[i-1][2]);const sx=-nz*w/2,sz=nx*w/2;
   pos.set([p[0]-sx+nx*.06,p[1],p[2]-sz+nz*.06,p[0]+sx+nx*.06,p[1],p[2]+sz+nz*.06],i*6);uv.set([0,acc/5,1,acc/5],i*4);if(i<n-1){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);g.computeBoundingSphere();return g}
 function ribbonH(P,w,y){const n=P.length,pos=new Float32Array(n*6),uv=new Float32Array(n*4),idx=[];let acc=0;
  for(let i=0;i<n;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)];let dx=b[0]-a[0],dz=b[1]-a[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const sx=-dz*w/2,sz=dx*w/2;if(i)acc+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);
   pos.set([P[i][0]-sx,y,P[i][1]-sz,P[i][0]+sx,y,P[i][1]+sz],i*6);uv.set([0,acc/8,1,acc/8],i*4);if(i<n-1){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);g.computeBoundingSphere();return g}
 const fallMat=(kind)=>{const A={water:[[.5,.72,.9],[1.5,1.6,1.7],1,.85],ice:[[.55,.8,.95],[.92,.98,1.05],0,.92],lava:[[.9,.16,.02],[2.5,.9,.14],.5,1]}[kind]||[[.5,.72,.9],[1.5,1.6,1.7],1,.85];
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,uniforms:{uTime:Gfx.time,uA:{value:new THREE.Vector3(...A[0])},uB:{value:new THREE.Vector3(...A[1])},uFlow:{value:A[2]},uAl:{value:A[3]}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`varying vec2 vUv;uniform float uTime,uFlow,uAl;uniform vec3 uA,uB;\n${Gfx.NOISE}\nvoid main(){float edge=smoothstep(0.0,0.2,vUv.x)*smoothstep(1.0,0.8,vUv.x);float t=uTime*uFlow;
   float f=vnoise(vec2(vUv.x*7.0,vUv.y*.9-t*2.6))*.6+vnoise(vec2(vUv.x*17.0,vUv.y*2.2-t*4.1))*.4;gl_FragColor=vec4(mix(uA,uB,f),edge*uAl*(.6+.4*f));${Gfx.TAIL}}`})};
 const lavaMat=()=>new THREE.ShaderMaterial({fog:false,side:THREE.DoubleSide,uniforms:{uTime:Gfx.time},vertexShader:'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0);}',
  fragmentShader:`varying vec3 vW;uniform float uTime;\n${Gfx.NOISE}\nvoid main(){vec2 p=vW.xz*.11+vec2(uTime*.04,-uTime*.03);float f=fbm(p),g=fbm(p*2.3+f*1.4+uTime*.03);float cr=smoothstep(.42,.62,g);
   vec3 c=mix(vec3(.06,.015,.01),vec3(2.6,.78,.1),cr);c+=vec3(1.4,.4,.05)*pow(1.0-abs(vnoise(p*5.0+f*3.0)*2.0-1.0),8.0);gl_FragColor=vec4(c,1.0);${Gfx.TAIL}}`});
 const woodM=()=>new THREE.MeshStandardMaterial({color:0x7a5230,roughness:.9,flatShading:true}),ropeM=()=>new THREE.MeshStandardMaterial({color:0xc9b38a,roughness:1});
 function bridgeVisual(H,f){const P=f.pts,g=H.group,deck=[],post=[],rope=[];
  for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dy,dz),n=Math.max(1,Math.round(L/.6)),yaw=Math.atan2(dx,dz),pit=Math.atan2(dy,Math.hypot(dx,dz));
   for(let k=0;k<n;k++){const t=(k+.5)/n;deck.push([a[0]+dx*t,a[1]+dy*t+.03,a[2]+dz*t,yaw,pit])}
   const sx=Math.cos(yaw)*1.25,sz=-Math.sin(yaw)*1.25;for(const sd of [-1,1]){rope.push([a[0]+sx*sd,a[1]+1.0,a[2]+sz*sd,b[0]+sx*sd,b[1]+1.0,b[2]+sz*sd]);rope.push([a[0]+sx*sd,a[1]+.45,a[2]+sz*sd,b[0]+sx*sd,b[1]+.45,b[2]+sz*sd]);if(i%2===0)post.push([a[0]+sx*sd,a[1]+.5,a[2]+sz*sd])}}
  const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),pos=new THREE.Vector3(),sc=new THREE.Vector3(1,1,1);
  const im=new THREE.InstancedMesh(new THREE.BoxGeometry(2.5,.09,.5),woodM(),deck.length);deck.forEach((d,i)=>{e.set(-d[4],d[3],0,'YXZ');q.setFromEuler(e);m4.compose(pos.set(d[0],d[1],d[2]),q,sc.set(1,1,1));im.setMatrixAt(i,m4)});im.frustumCulled=false;g.add(im);
  const pm=new THREE.InstancedMesh(new THREE.BoxGeometry(.16,1.2,.16),woodM(),post.length);post.forEach((d,i)=>{m4.compose(pos.set(d[0],d[1],d[2]),q.identity(),sc.set(1,1,1));pm.setMatrixAt(i,m4)});pm.frustumCulled=false;g.add(pm);
  const rm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.035,.035,1,5),ropeM(),rope.length),up=new THREE.Vector3(0,1,0),dv=new THREE.Vector3();
  rope.forEach((r,i)=>{dv.set(r[3]-r[0],r[4]-r[1],r[5]-r[2]);const L=dv.length();q.setFromUnitVectors(up,dv.multiplyScalar(1/L));m4.compose(pos.set((r[0]+r[3])/2,(r[1]+r[4])/2,(r[2]+r[5])/2),q,sc.set(1,L,1));rm.setMatrixAt(i,m4)});rm.frustumCulled=false;g.add(rm)}
 function fallVisual(H,f,upd){const P=f.pool,last=f.pts[f.pts.length-1];let nx=P[0]-last[0],nz=P[2]-last[2];const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;
  const mesh=new THREE.Mesh(ribbonV(f.pts,f.w,nx,nz),fallMat(f.kind));mesh.frustumCulled=false;mesh.renderOrder=3;H.group.add(mesh);
  const col=f.kind==='lava'?0xff8a30:f.kind==='ice'?0xcfeaff:0xffffff;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:col,transparent:true,opacity:f.kind==='ice'?.25:.5,depthWrite:false,fog:false,blending:f.kind==='lava'?THREE.AdditiveBlending:THREE.NormalBlending}));sp.scale.set(8,5,1);sp.position.set(P[0],P[1]+1.6,P[2]);H.group.add(sp);
  if(f.kind==='water'){const pool=new THREE.Mesh(new THREE.CircleGeometry(3.4,20).rotateX(-Math.PI/2),Gfx.makeSea([.02,.12,.18],[.1,.32,.34]));pool.position.set(P[0],P[1]+.05,P[2]);H.group.add(pool)}
  upd.push((dt,T)=>{sp.scale.set(8+Math.sin(T*1.7+P[0])*.8,5+Math.sin(T*2.3)*.5,1)})}
 function weather(H,upd,o){const n=o.n,R=o.R||46,Hh=o.H||34,pos=new Float32Array(n*3),geo=new THREE.BufferGeometry();for(let i=0;i<n;i++){pos[i*3]=(H.rnd()-.5)*2*R;pos[i*3+1]=H.rnd()*Hh;pos[i*3+2]=(H.rnd()-.5)*2*R}
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));const pts=new THREE.Points(geo,new THREE.PointsMaterial({map:Props.glowTex,color:o.color,size:o.size,transparent:true,opacity:o.op||.8,depthWrite:false,blending:o.add?THREE.AdditiveBlending:THREE.NormalBlending,fog:false}));
  pts.frustumCulled=false;H.group.add(pts);let w=0;if(o.evt)pts.visible=false;
  upd.push((dt,T,cam)=>{if(o.evt){const on=S.evt.k===o.evt&&S.evt.v>.02;pts.visible=on;if(!on)return;pts.material.opacity=(o.op||.8)*S.evt.v}w+=dt;pts.position.set(cam.position.x,cam.position.y-6,cam.position.z);for(let i=0;i<n;i++){let x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];
   y-=o.fall*dt;x+=(o.dx||0)*dt+Math.sin(w*.9+i)*(o.sway||0)*dt;z+=(o.dz||0)*dt+Math.cos(w*.7+i*1.3)*(o.sway||0)*dt;
   const cx=cam.position.x,cz=cam.position.z;if(y<0)y+=Hh;if(y>Hh)y-=Hh;if(x>R)x-=2*R;if(x<-R)x+=2*R;if(z>R)z-=2*R;if(z<-R)z+=2*R;pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z}geo.attributes.position.needsUpdate=true})}
 // billboard-free vegetation geometry: a tuft is a clump of curved, tapered blades (not crossed cards). Each blade is 3 triangles (wide root, narrower waist, pointed tip) that leans and bends over,
 // with its own height, width, lean and shade. Colours run dark at the root (fake ambient occlusion) to bright at the tip, so the clump reads as grass from any angle. Wildflower tufts (bright tip colour)
 // keep green blades and add a few small star-shaped flower heads in that colour. `seed` makes every grass() call a different (but repeatable) clump shape.
 function tuft(c0,c1,h=.7,w=.34,seed=1,blades=9){
  let s=(seed*9301+49297)%233280;const R=()=>(s=(s*9301+49297)%233280)/233280;
  const p=[],c=[],ix=[],mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const flower=c1[0]>.9,tipG=flower?[.46,.68,.26]:c1,dry=[.78,.72,.3],base=mul(c0,.62),R2=w*.5;let nf=0;
  const tri=(a,b,d)=>{const n=p.length/3;ix.push(n,n+1,n+2);p.push(...a,...b,...d)};
  for(let k=0;k<blades;k++){
   const ang=R()*6.283,rad=Math.sqrt(R())*R2,bx=Math.cos(ang)*rad,bz=Math.sin(ang)*rad;           // root inside the clump
   const ld=ang+(R()-.5)*1.7,lx=Math.cos(ld),lz=Math.sin(ld),lean=(.2+R()*.55)*(.55+.45*rad/R2);       // lean mostly outward; outer blades lean more
   const hb=h*(.62+R()*.62),bw=h*(.042+R()*.03),px=-lz*bw,pz=lx*bw;                                   // height, half-width, width axis (perpendicular to the lean)
   const my=hb*.5,mxo=lx*lean*hb*.16,mzo=lz*lean*hb*.16,tx=lx*lean*hb*.58,tz=lz*lean*hb*.58,ty=hb*Math.cos(lean*.85);
   const j=.86+R()*.28,dryK=R()<.18?.25+R()*.35:0,isF=flower&&(k%4===0)&&nf<2;
   const tipC=mul(mix(tipG,dry,dryK),j),midC=mul(mix(c0,tipG,.5),j),rootC=mul(base,j);
   const b0=[bx-px,0,bz-pz],b1=[bx+px,0,bz+pz],m0=[bx+mxo-px*.72,my,bz+mzo-pz*.72],m1=[bx+mxo+px*.72,my,bz+mzo+pz*.72],t=[bx+tx,ty,bz+tz];
   tri(b0,b1,m1);tri(b0,m1,m0);tri(m0,m1,t);c.push(...rootC,...rootC,...midC,...rootC,...midC,...midC,...midC,...midC,...tipC);
   if(isF){nf++;const pr=h*.085,fy=ty+pr*.2,ctr=[bx+tx,fy,bz+tz],gold=[.95,.78,.2],fl=mul(c1,.95);
    for(let q=0;q<5;q++){const a0=q*1.2566,a1=a0+.9;tri(ctr,[ctr[0]+Math.cos(a0)*pr,fy+pr*.35,ctr[2]+Math.sin(a0)*pr],[ctr[0]+Math.cos(a1)*pr,fy+pr*.35,ctr[2]+Math.sin(a1)*pr]);c.push(...gold,...fl,...fl)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();return g}
 const tuftMat=()=>Props.windMat(Props.std({side:THREE.DoubleSide,roughness:1}),.5);
 function cactusGeo(){const parts=[],m=new THREE.MeshStandardMaterial({color:0x4f7a3a,roughness:.9,flatShading:true});const cy=(r,h,x,y,z,rz=0)=>{const g=new THREE.CylinderGeometry(r*.85,r,h,7);g.rotateZ(rz);g.translate(x,y,z);parts.push({geometry:g,material:m})};
  cy(.32,3.4,0,1.7,0);cy(.2,1.5,.7,2.0,0,1.57);cy(.2,1.3,.95,2.75,0);cy(.18,1.2,-.7,1.5,0,1.57);cy(.18,1.1,-.95,2.2,0);return Props.merge(parts).children[0].geometry}
 function gluePath(a){return a}
 // ---------- main entry ----------
 S.build=H=>{const L=H.L,id=L.id,E=S.ENV[id],upd=[],g=H.group,rnd=H.rnd,V=H.V;S.upd=upd;
  // distant ring of mountains + ground plane
  {const pts=[];for(let i=0;i<46;i++){const a=i/46*6.283+rnd()*.1,r=580+rnd()*280;pts.push(V(Math.cos(a)*r,0,Math.sin(a)*r))}pts.forEach(p=>{p.s=.6+rnd()*1.3;p.h=.8+rnd()*1.1;p.yaw=rnd()*6.28});
   Props.instanced(g,Props.rock(5),new THREE.MeshStandardMaterial({color:E.far,roughness:1,flatShading:true,vertexColors:true}),pts,(M,p)=>H.compose(M,p,p.s*36,p.yaw||0,id===6?-30:6,p.h*(id===6?2.4:1.6)),420);
   if(E.groundY!=null){const pl=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:E.ground,roughness:1}));pl.position.y=E.groundY;g.add(pl)}}
  // clouds
  {const cl=[];for(let i=0;i<E.clouds;i++){const a=rnd()*6.283,r=90+rnd()*640;cl.push({x:Math.cos(a)*r,y:E.cy[0]+rnd()*(E.cy[1]-E.cy[0]),z:Math.sin(a)*r,s:70+rnd()*120})}const cm=Gfx.makeClouds(cl);g.add(cm);upd.push(dt=>{cm.rotation.y+=dt*.0016})}
  // water bodies + falls + bridges + lava (from the world's feature list)
  for(const f of H.FEAT){
   if(f.k==='lake'){const m=new THREE.Mesh(new THREE.CircleGeometry(f.r,56).rotateX(-Math.PI/2),Gfx.makeSea(id===3?[.05,.15,.25]:[.02,.14,.2],id===3?[.15,.35,.45]:[.08,.34,.32]));m.position.set(f.x,f.y,f.z);g.add(m)}
   else if(f.k==='bridge')bridgeVisual(H,f);
   else if(f.k==='fall')fallVisual(H,f,upd);
  }
  // lava
  const LV=H.FEAT.filter(f=>f.k==='lava');for(const f of LV){const lm=lavaMat();
   if(f.kind==='river'){const m=new THREE.Mesh(ribbonH(f.pts,f.w,f.y),lm);g.add(m)}else{const m=new THREE.Mesh(new THREE.CircleGeometry(f.r,48).rotateX(-Math.PI/2),lm);m.position.set(f.x,f.y,f.z);g.add(m)}
   const pts=f.kind==='river'?f.pts.filter((p,i)=>i%7===0).map(p=>[p[0],f.y+3,p[1]]):[[f.x,f.y+4,f.z]];
   for(const p of pts){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:0xff7a20,transparent:true,opacity:.6,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));sp.scale.set(f.kind==='river'?22:70,f.kind==='river'?10:30,1);sp.position.set(p[0],p[1],p[2]);g.add(sp)}}
  H.lava=LV;
  // ---- vegetation, per level
  const inst=(geo,mat,pts,fn,cell,far)=>Props.instanced(g,geo,mat,pts,fn,cell||64,far||300);
  const scatter=(n,a,b,ny,sc)=>{const p=H.spots(n,a,b,ny);p.forEach(q=>{q.s=sc[0]+rnd()*(sc[1]-sc[0]);q.yaw=rnd()*6.28});return p};
  const pineMat=(c,snowy)=>{const m=Props.windMat(Props.std({flatShading:true}),.25);if(c)m.color.set(c);return m};
  const rocks=(n,a,b,tint)=>{const pts=H.spots(n,a,b,.7);pts.forEach((p,i)=>{p.s=.6+rnd()*1.8;p.yaw=rnd()*6.28;p.v=i%3});const rm=Props.std({flatShading:true});if(tint)rm.color.set(tint);[Props.rock(3),Props.rock(11),Props.rock(29)].forEach((gm,v)=>inst(gm,rm,pts.filter(p=>p.v==v),(M,p)=>H.compose(M,p,p.s,p.yaw,.15*p.s,.85),70,230))};
  const bush=(n,a,b,tint)=>{const pts=scatter(n,a,b,.8,[.9,2]);GLB.parts('bush').forEach(part=>{const m=Props.windMat(part.material.clone(),.3);if(tint)m.color.set(tint);inst(part.geometry,m,pts,(M,p)=>H.compose(M,p,p.s,p.yaw,-.05),70,150)})};
  // Grass is a meadow, not shrubs: the terrain surface samples sit on a fixed 2 m lattice (and there are fewer samples than tufts), so planting straight on them stacked many tufts on
 // identical spots. Instead every sample is jittered by up to +-1.1 m and re-snapped onto the real surface, so blades land at random positions and overlap into a continuous field.
 const nearFloor=(x,z,y0)=>{let a,b,k=0;   // sdf<0 is solid; start at a known surface height, bracket the surface within +-1.5 m, then bisect
  if(sdf(x,y0,z)<0){a=y0;b=y0+.3;while(sdf(x,b,z)<0){if(++k>5)return null;a=b;b+=.3}}else{b=y0;a=y0-.3;while(sdf(x,a,z)>=0){if(++k>5)return null;b=a;a-=.3}}
  for(let i=0;i<6;i++){const m=(a+b)/2;if(sdf(x,m,z)<0)a=m;else b=m}return(a+b)/2};
 const meadow=(n,a,b,ny)=>{const base=H.spots(n,a,b,ny,400000),out=[];for(const q of base){const x=q.x+(rnd()-.5)*2.3,z=q.z+(rnd()-.5)*2.3,y=nearFloor(x,z,q.y);if(y===null)continue;const v=V(x,y,z);v.s=.65+rnd()*.85;v.yaw=rnd()*6.28;out.push(v)}return out};
 const grass=(n,a,b,c0,c1,h,far)=>{n=Math.max(200,Math.round(n*(+S.grass||1)));const pts=meadow(n,a,b,.86),w=Math.max(.2,h*.36),bl=n>6000?8:10;
  // two clump shapes, mixed at random, so the field has no visible repeat
  [0,1].forEach(v=>inst(tuft(c0,c1,h,w,n+v*131,bl),tuftMat(),pts.filter((p,i)=>(i&1)===v),(M,p)=>H.compose(M,p,p.s,p.yaw,-.02),48,far||100).forEach(m=>m.userData.noShadow=1))};
  if(id===1){
   const pp=scatter(760,12,125,.84,[.8,1.5]);inst(Props.pine(false),pineMat(),pp.filter(p=>p.y<112),(M,p)=>H.compose(M,p,p.s,p.yaw,-.2),64,360);inst(Props.pine(true),pineMat(),pp.filter(p=>p.y>=112),(M,p)=>H.compose(M,p,p.s,p.yaw,-.2),64,360);
   bush(260,6,130);rocks(300,2,200);grass(20000,6,120,[.2,.42,.14],[.5,.72,.28],.7);grass(3500,6,100,[.2,.4,.14],[.95,.82,.3],.6);grass(2600,6,100,[.2,.4,.14],[.96,.5,.62],.6);grass(2000,8,110,[.2,.4,.14],[.96,.96,.98],.55);
   weather(H,upd,{n:140,size:.16,color:0xffe9b0,fall:-.15,sway:.7,op:.7,add:true});weather(H,upd,{evt:'rain',n:1100,R:40,H:30,size:.13,color:0xc4dcff,fall:19,dx:2.5,sway:0,op:.6})}
  else if(id===2){
   inst(cactusGeo(),new THREE.MeshStandardMaterial({color:0x4f7a3a,roughness:.9,flatShading:true}),scatter(260,6,120,.9,[.8,1.5]),(M,p)=>H.compose(M,p,p.s,p.yaw,-.1),64,300);
   bush(260,6,140,0xa08a50);rocks(520,2,200,0xd09070);grass(7000,6,120,[.5,.4,.2],[.85,.72,.4],.55);
   weather(H,upd,{n:200,size:.2,color:0xffc890,fall:-.05,dx:2.2,sway:1.2,op:.35});weather(H,upd,{evt:'sand',n:900,R:42,H:26,size:.3,color:0xe3b27c,fall:.3,dx:17,dz:5,sway:3,op:.6})}
  else if(id===3){
   const pp=scatter(520,8,110,.82,[.8,1.5]);inst(Props.pine(true),pineMat(0xdfe8ff),pp,(M,p)=>H.compose(M,p,p.s,p.yaw,-.2),64,360);
   rocks(300,2,200,0xcad8ee);
   const cp=scatter(150,10,190,.75,[.8,2.2]),cg=new THREE.ConeGeometry(.28,1.8,5).translate(0,.9,0),cm=new THREE.MeshStandardMaterial({color:0xaee8ff,emissive:0x3a8ac0,emissiveIntensity:.7,roughness:.15,metalness:.1,transparent:true,opacity:.86,flatShading:true});
   [[0,0,0,1],[.5,.2,.3,.7],[-.4,-.1,.4,.55]].forEach(([x,z,t,s])=>inst(cg,cm,cp,(M,p)=>H.compose(M,{x:p.x+x*p.s,y:p.y,z:p.z+z*p.s},p.s*s,p.yaw,-.05,1.2),64,260));
   weather(H,upd,{n:700,R:48,H:36,size:.2,color:0xffffff,fall:3.2,dx:3,sway:1.3,op:.85});weather(H,upd,{evt:'blizzard',n:1600,R:44,H:30,size:.26,color:0xffffff,fall:6,dx:16,dz:3,sway:4,op:.9})}
  else if(id===4){
   const pp=scatter(1500,10,125,.74,[.9,1.9]);inst(Props.pine(false),pineMat(0x56704a),pp,(M,p)=>H.compose(M,p,p.s*1.2,p.yaw,-.2,1.15),64,300);
   bush(500,6,130,0x5a7a48);rocks(300,2,200,0x6f7f66);grass(13000,6,125,[.08,.2,.07],[.2,.42,.15],.8);
   // giant canopies: dark foliage blobs crowning every giant tree, plus drooping skirts
   const blobs=[];for(const f of H.FEAT)if(f.k==='gtree'){for(let k=0;k<10;k++){const a=rnd()*6.28,d=rnd()*(8+f.r*2),yy=f.y+f.h+(rnd()-.4)*9;blobs.push({x:f.x+Math.cos(a)*d,y:yy,z:f.z+Math.sin(a)*d,s:6+rnd()*6,yaw:rnd()*6})}}
   if(blobs.length)inst(new THREE.IcosahedronGeometry(1,1),Props.windMat(new THREE.MeshStandardMaterial({color:0x2f5a2c,roughness:.95,flatShading:true}),.35),blobs.map(b=>{const v=V(b.x,b.y,b.z);v.s=b.s;v.yaw=b.yaw;return v}),(M,p)=>H.compose(M,p,p.s,p.yaw,0,.62),64,520);
   // glowing mushrooms in the caves + on the forest floor
   const mus=[];for(const f of H.FEAT)if(f.k==='cave'){const fy=floorAt(f.ex,f.ez,f.ey+2,f.ey-4);if(fy!==null)for(let k=0;k<7;k++)mus.push(V(f.ex+(rnd()-.5)*6,fy,f.ez+(rnd()-.5)*6))}
   for(const p of mus){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:0x60ffc0,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));sp.scale.set(2.2,2.2,1);sp.position.set(p.x,p.y+.5,p.z);g.add(sp)}
   // mist pooling in the low ground + crepuscular light shafts
   for(let i=0;i<70;i++){const q=H.spots(1,2,95,.8)[0];if(!q)continue;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:0xa8c0b0,transparent:true,opacity:.2+rnd()*.12,depthWrite:false,fog:false}));sp.scale.set(40+rnd()*40,16+rnd()*10,1);sp.position.set(q.x,q.y+5+rnd()*7,q.z);g.add(sp)}
   {const cv=document.createElement('canvas');cv.width=8;cv.height=64;const x=cv.getContext('2d'),gr=x.createLinearGradient(0,0,0,64);gr.addColorStop(0,'rgba(255,230,160,0)');gr.addColorStop(.35,'rgba(255,225,150,.9)');gr.addColorStop(1,'rgba(255,225,150,0)');x.fillStyle=gr;x.fillRect(0,0,8,64);const tx=new THREE.CanvasTexture(cv);
    const sm=new THREE.MeshBasicMaterial({map:tx,transparent:true,opacity:.1,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false});
    for(let i=0;i<14;i++){const q=H.spots(1,4,110,.85)[0];if(!q)continue;const m=new THREE.Mesh(new THREE.PlaneGeometry(7+rnd()*5,70),sm);m.position.set(q.x,q.y+30,q.z);m.rotation.order='YXZ';m.rotation.y=rnd()*3.14;m.rotation.z=.0;m.lookAt(q.x+Gfx.SUN.x*50,q.y+30+Gfx.SUN.y*50,q.z+Gfx.SUN.z*50);g.add(m)}}
   weather(H,upd,{n:160,size:.22,color:0xb0ffc0,fall:-.2,sway:1,op:.7,add:true});weather(H,upd,{evt:'mist',n:320,R:40,H:24,size:.5,color:0xc4e8cc,fall:-.25,dx:1.5,sway:1.5,op:.35})}
  else if(id===5){
   inst(Props.pine(false),pineMat(0x1a0e0c),scatter(110,12,110,.8,[.8,1.4]),(M,p)=>H.compose(M,p,p.s,p.yaw,-.2,.9),64,300);rocks(600,2,200,0x24191b);
   weather(H,upd,{n:520,R:46,H:34,size:.26,color:0x9a8a88,fall:1.1,dx:1.5,sway:1.2,op:.55});weather(H,upd,{n:130,R:40,H:30,size:.22,color:0xff8a30,fall:-1.4,dx:1,sway:2,op:.9,add:true});weather(H,upd,{evt:'tremor',n:700,R:40,H:30,size:.32,color:0x7a6a66,fall:8,sway:2.5,op:.8})}
  else if(id===6){
   // sea of cloud below the summit
   const cm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,uniforms:{uTime:Gfx.time,uSun:{value:Gfx.SUN},uLit:Gfx.SKYU.uCloudLit,uDark:Gfx.SKYU.uCloudDark,uBase:{value:.0}},
    vertexShader:'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0);}',
    fragmentShader:`varying vec3 vW;uniform float uTime,uBase;uniform vec3 uSun,uLit,uDark;\n${Gfx.NOISE}\nvoid main(){vec2 p=vW.xz*.011+vec2(uTime*.006,0.0);float n=fbm(p)*.7+fbm(p*3.1+3.0)*.3;float a=smoothstep(.28,.62,n);
     float lit=clamp(.55+.6*(n-.5)+uSun.y*1.4,0.0,1.0);vec3 c=mix(uDark*1.6,uLit,lit*lit);float d=length(vW.xz-cameraPosition.xz);gl_FragColor=vec4(c,a*.96*(1.0-smoothstep(300.0,900.0,d))+.04);${Gfx.TAIL}}`});
   for(const[y,s] of [[47,1],[44,1.3],[41,1.7]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(2600,2600).rotateX(-Math.PI/2),cm);m.position.y=y;m.renderOrder=-2+y*.01;g.add(m)}
   const base=Gfx.fogD0;upd.push((dt,T,cam)=>{Gfx.fogD0=base*(1+4*ssm(62,40,cam.position.y))});
   weather(H,upd,{n:380,R:46,H:34,size:.16,color:0xffffff,fall:.8,dx:6,sway:1,op:.6});weather(H,upd,{evt:'gust',n:800,R:44,H:30,size:.2,color:0xffffff,fall:1.2,dx:24,dz:7,sway:2,op:.7})}
  return upd};
 S.update=(dt,T,cam)=>{if(S.upd)for(const f of S.upd)f(dt,T,cam)};
 return S})();
