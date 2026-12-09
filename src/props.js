// Procedural models + helpers (global Props). Everything is generated in code: no external assets.
const Props=(()=>{
 const P={time:{value:0},wind:{value:1},viewMul:1,shadowOn:false,shadowFar:80,chunks:[]};
 const col=(r,g,b)=>[r,g,b];
 // ---- tiny geometry builder (positions/colours/indices) so many parts merge into ONE draw call
 class B{constructor(){this.p=[];this.c=[];this.i=[]}
  v(x,y,z,c){this.p.push(x,y,z);this.c.push(c[0],c[1],c[2]);return this.p.length/3-1}
  tri(a,b,c){this.i.push(a,b,c)}quad(a,b,c,d){this.i.push(a,b,c,a,c,d)}
  geo(flat){let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);
   if(flat){g=g.toNonIndexed()}g.computeVertexNormals();g.computeBoundingSphere();return g}}
 const lerp=(a,b,t)=>a+(b-a)*t,mixc=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
 // tapered tube along a polyline; returns nothing, appends to builder
 function tube(b,pts,rad,sides,cf){const rings=[];pts.forEach((p,k)=>{const t=k/(pts.length-1),r=rad(t),ring=[];
   // frame: tangent -> any perpendicular pair
   const q=pts[Math.min(k+1,pts.length-1)],o=pts[Math.max(k-1,0)],tx=q[0]-o[0],ty=q[1]-o[1],tz=q[2]-o[2],tl=Math.hypot(tx,ty,tz)||1,T=[tx/tl,ty/tl,tz/tl];
   let ax=Math.abs(T[1])<.9?[0,1,0]:[1,0,0],U=[T[1]*ax[2]-T[2]*ax[1],T[2]*ax[0]-T[0]*ax[2],T[0]*ax[1]-T[1]*ax[0]],ul=Math.hypot(...U);U=U.map(v=>v/ul);const Vv=[T[1]*U[2]-T[2]*U[1],T[2]*U[0]-T[0]*U[2],T[0]*U[1]-T[1]*U[0]];
   for(let s=0;s<sides;s++){const a=s/sides*6.2832,cx=Math.cos(a)*r,cy=Math.sin(a)*r;ring.push(b.v(p[0]+U[0]*cx+Vv[0]*cy,p[1]+U[1]*cx+Vv[1]*cy,p[2]+U[2]*cx+Vv[2]*cy,cf(t,k,s)))}rings.push(ring)});
  for(let k=0;k<rings.length-1;k++)for(let s=0;s<sides;s++){const s2=(s+1)%sides;b.quad(rings[k][s],rings[k][s2],rings[k+1][s2],rings[k+1][s])}}
 // ---- palm tree: curved ringed trunk, 11 drooping serrated fronds, coconuts
 P.palm=(H=7.5)=>{const b=new B(),pts=[];for(let k=0;k<=8;k++){const t=k/8;pts.push([Math.sin(t*1.3)*.9*t,t*H,Math.sin(t*2.1)*.25*t])}
  tube(b,pts,t=>lerp(.42,.2,t)+(1-t)*.08,7,(t,k)=>mixc(k%2?[.46,.32,.2]:[.38,.26,.16],[.55,.4,.26],t*.6));
  const top=pts[8],fr=11;
  for(let f=0;f<fr;f++){const az=f/fr*6.2832+(f%2?.2:0),L=4.4+(f%3)*.4,el=.5-(f%2)*.28,seg=10,L1=[],R1=[];const dx=Math.cos(az),dz=Math.sin(az),px=-dz,pz=dx;
   for(let s=0;s<=seg;s++){const t=s/seg,d=t*L,sx=top[0]+dx*d*Math.cos(el),sz=top[2]+dz*d*Math.cos(el),sy=top[1]+Math.sin(el)*d-t*t*L*.75+.1;
    const w=(Math.sin(Math.PI*Math.min(1,t*1.05+.05))**.7)*.95*(s%2?.9:1),c=mixc([.13,.4,.12],[.5,.8,.24],t*(f%2?.85:1)),fold=.16*w;
    L1.push(b.v(sx-px*w,sy+fold,sz-pz*w,c));R1.push(b.v(sx+px*w,sy+fold,sz+pz*w,c))}
   const mid=[];for(let s=0;s<=seg;s++){const t=s/seg,d=t*L;mid.push(b.v(top[0]+dx*d*Math.cos(el),top[1]+Math.sin(el)*d-t*t*L*.75+.1+.04,top[2]+dz*d*Math.cos(el),mixc([.08,.26,.08],[.3,.6,.16],t)))}
   for(let s=0;s<seg;s++){b.quad(L1[s],mid[s],mid[s+1],L1[s+1]);b.quad(mid[s],R1[s],R1[s+1],mid[s+1])}}
  for(let c=0;c<3;c++){const a=c*2.1,cx=top[0]+Math.cos(a)*.32,cz=top[2]+Math.sin(a)*.32,cy=top[1]-.32,n0=b.p.length/3,cc=[.3,.2,.1];
   for(let s=0;s<6;s++)for(let r=0;r<2;r++){const aa=s/6*6.28,y=r?-.2:.2,rr=r?.12:.2;b.v(cx+Math.cos(aa)*rr,cy+y,cz+Math.sin(aa)*rr,cc)}
   for(let s=0;s<6;s++){const s2=(s+1)%6;b.quad(n0+s*2,n0+s2*2,n0+s2*2+1,n0+s*2+1)}}
  return b.geo(false)};
 // ---- pine: trunk + 4 stacked cones; optional snow caps
 P.pine=(snow)=>{const b=new B(),H=9;
  tube(b,[[0,0,0],[0,H*.25,0],[0,H*.5,0]],t=>.32-t*.1,5,()=>[.3,.2,.14]);
  const tiers=[[0,2.7,4.4],[1.7,2.25,3.7],[3.4,1.8,3.0],[5.0,1.25,2.3]];
  tiers.forEach(([y0,r,h],ti)=>{const n=7,base=[],tipI=b.v(0,y0+h,0,snow?[.94,.97,1]:[.2,.5,.3]);
   for(let s=0;s<n;s++){const a=s/n*6.2832,jr=r*(1+(s%2?.08:-.04));base.push(b.v(Math.cos(a)*jr,y0,Math.sin(a)*jr,snow?mixc([.16,.42,.42],[.82,.9,.95],.35):[.12,.34,.2]))}
   const ctr=b.v(0,y0-.1,0,[.1,.25,.15]);
   for(let s=0;s<n;s++){b.tri(base[(s+1)%n],base[s],tipI);b.tri(base[s],base[(s+1)%n],ctr)}
   // snow lip: a lighter ring a third of the way down
   if(snow){const lip=[];for(let s=0;s<n;s++){const a=s/n*6.2832,k=.62;lip.push(b.v(Math.cos(a)*r*k,y0+h*.4,Math.sin(a)*r*k,[.96,.98,1]))}for(let s=0;s<n;s++){b.tri(lip[(s+1)%n],lip[s],tipI)}}});
  return b.geo(true)};
 // ---- boulder: displaced icosahedron, flat shaded, light on top
 P.rock=(seed)=>{const g=new THREE.IcosahedronGeometry(1,1),pos=g.attributes.position,n=pos.count,cols=new Float32Array(n*3);let s=seed||7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const disp=new Map();for(let i=0;i<n;i++){const k=pos.getX(i).toFixed(3)+','+pos.getY(i).toFixed(3)+','+pos.getZ(i).toFixed(3);if(!disp.has(k))disp.set(k,.78+r()*.4);const d=disp.get(k);pos.setXYZ(i,pos.getX(i)*d,pos.getY(i)*d*.82,pos.getZ(i)*d)}
  for(let i=0;i<n;i++){const y=pos.getY(i),t=Math.max(0,Math.min(1,y*.5+.55));cols[i*3]=lerp(.4,.62,t);cols[i*3+1]=lerp(.36,.56,t);cols[i*3+2]=lerp(.34,.5,t)}
  g.setAttribute('color',new THREE.BufferAttribute(cols,3));const f=g.toNonIndexed();f.computeVertexNormals();return f};
 // ---- materials with wind sway (patched vertex shader); amount ~ metres of tip travel
 P.windMat=(base,amount)=>{base.onBeforeCompile=sh=>{sh.uniforms.uTime=P.time;sh.uniforms.uWind=P.wind;sh.vertexShader='uniform float uTime;uniform float uWind;\n'+sh.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=vec3(position);
#ifdef USE_INSTANCING
 float ph=instanceMatrix[3].x*0.07+instanceMatrix[3].z*0.11;
#else
 float ph=0.0;
#endif
 float sw=sin(uTime*1.4+ph)*0.6+sin(uTime*2.9+ph*1.7)*0.3;float hh=max(position.y,0.0);
 transformed.x+=sw*uWind*${amount.toFixed(3)}*hh*hh*0.02;transformed.z+=cos(uTime*1.1+ph)*uWind*${amount.toFixed(3)}*hh*hh*0.012;`)};return base};
 P.std=(o)=>new THREE.MeshStandardMaterial(Object.assign({vertexColors:true,roughness:.85,metalness:0},o||{}));
 // ---- chunked instancing: many instances grouped per spatial cell so far-away cells can be hidden
 P.instanced=(scene,geo,mat,pts,place,cell=64,far=420)=>{const cells=new Map(),m4=new THREE.Matrix4();
  pts.forEach((p,i)=>{const k=Math.floor(p.x/cell)+','+Math.floor(p.y/50)+','+Math.floor(p.z/cell);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p)});
  const out=[];for(const list of cells.values()){const im=new THREE.InstancedMesh(geo,mat,list.length);const c=new THREE.Vector3();
   list.forEach((p,i)=>{place(m4,p,i);im.setMatrixAt(i,m4);c.add(p)});c.multiplyScalar(1/list.length);let r=0;list.forEach(p=>r=Math.max(r,p.distanceTo(c)));
   im.frustumCulled=false;im.castShadow=false;im.receiveShadow=true;im.userData={c:c.clone(),r:r+(geo.boundingSphere?geo.boundingSphere.radius*2:4),far};scene.add(im);P.chunks.push(im);out.push(im)}
  return out};
 const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),sph=new THREE.Sphere();
 // Culling only has to be redone when the camera has actually moved or turned (or the view distance / shadow state changed), so a still camera skips it, and anything else is re-checked at least every 8 frames.
 // Grass chunks (userData.noShadow) never cast shadows: thousands of blades in the shadow pass cost a lot and are barely visible in it.
 const lc=new THREE.Vector3(1e9,0,0),lq=new THREE.Quaternion();let lt=99,lv=0,ls=null,ln=0;
 P.cull=(camera,far=420)=>{
  if(++lt<8&&ln===P.chunks.length&&lv===P.viewMul&&ls===P.shadowOn&&camera.position.distanceToSquared(lc)<.04&&Math.abs(camera.quaternion.dot(lq))>.99997)return;
  lt=0;ln=P.chunks.length;lv=P.viewMul;ls=P.shadowOn;lc.copy(camera.position);lq.copy(camera.quaternion);
  camera.updateMatrixWorld();pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);fr.setFromProjectionMatrix(pm);
  for(const m of P.chunks){const u=m.userData;sph.center.copy(u.c);sph.radius=u.r;const dd=camera.position.distanceTo(u.c)-u.r;m.visible=dd<(u.far||far)*P.viewMul&&fr.intersectsSphere(sph);m.castShadow=P.shadowOn&&!u.noShadow&&dd<P.shadowFar}};
 // ---- soft glow sprite texture + sparks
 P.glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t})();
 P.sparks=(n,color)=>{const geo=new THREE.BufferGeometry(),pos=new Float32Array(n*3),vel=new Float32Array(n*3),life=new Float32Array(n);geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({map:P.glowTex,color,size:.22,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true,fog:false}));pts.frustumCulled=false;
  const reset=i=>{pos[i*3]=(Math.random()-.5)*.35;pos[i*3+1]=.35+Math.random()*.2;pos[i*3+2]=(Math.random()-.5)*.35;vel[i*3]=(Math.random()-.5)*.5;vel[i*3+1]=.8+Math.random()*1.4;vel[i*3+2]=(Math.random()-.5)*.5;life[i]=Math.random()*1.6};
  for(let i=0;i<n;i++){reset(i);life[i]=Math.random()*1.6}
  pts.userData.update=dt=>{for(let i=0;i<n;i++){life[i]-=dt;if(life[i]<=0){reset(i);life[i]=1+Math.random()*1.3}pos[i*3]+=vel[i*3]*dt+Math.sin(life[i]*9+i)*.004;pos[i*3+1]+=vel[i*3+1]*dt;pos[i*3+2]+=vel[i*3+2]*dt;vel[i*3+1]*=.995}geo.attributes.position.needsUpdate=true};return pts};
 // ---- first-person hand: chunky cartoon mitten (big round palm, four fat rounded fingers, stubby thumb), smooth shaded. LEFT hand; main.js mirrors the right one with a negative X scale.
 // Child order matters to Anim.curl / fpLook: [0] palm, [1] cuff, [2..5] fingers (each: [0] capsule, [1] second joint group), [6] thumb. Palm, fingers and thumb share one material so the skin colour recolours them all.
 P.glove=(leather,cuff)=>{const g=new THREE.Group(),L=new THREE.MeshStandardMaterial({color:leather,roughness:.7,metalness:0}),C=new THREE.MeshStandardMaterial({color:cuff,roughness:.6,metalness:0});
  const palm=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),L);palm.scale.set(.064,.058,.04);palm.position.set(0,.048,0);g.add(palm);
  const cf=new THREE.Mesh(new THREE.CylinderGeometry(.046,.054,.06,12),C);cf.position.set(0,-.012,0);g.add(cf);
  const cap=(r,len,mat)=>{const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,4,8),mat);m.position.y=len/2+r*.4;return m};
  // x offset, length, radius, outward splay (rad): a slight fan, outer fingers shorter, like the cartoon hands
  [[-.037,.036,.0165,.13],[-.0125,.046,.0175,.03],[.0125,.044,.0175,-.03],[.037,.032,.0155,-.12]].forEach(([x,len,r,sp])=>{
   const j1=new THREE.Group();j1.position.set(x,.088,0);j1.rotation.z=sp;j1.add(cap(r,len,L));
   const j2=new THREE.Group();j2.position.set(0,len+r*.8,0);j2.add(cap(r*.92,len*.7,L));j1.add(j2);g.add(j1)});
  const th=new THREE.Group();th.position.set(.056,.03,.006);th.rotation.z=-.7;th.add(cap(.019,.03,L));const th2=new THREE.Group();th2.position.y=.045;th2.add(cap(.0175,.022,L));th.add(th2);g.add(th);
  g.userData.nf=4;return g};
 // ---- summit flag: pole + waving cloth (vertex shader wave)
 P.flag=()=>{const g=new THREE.Group(),pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,15,8),new THREE.MeshStandardMaterial({color:0xcdbd9a,roughness:.6,metalness:.2}));pole.position.y=7.5;g.add(pole);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.3,10,8),new THREE.MeshStandardMaterial({color:0xffd27a,emissive:0xffa030,emissiveIntensity:.8,roughness:.4,metalness:.5}));ball.position.y=15.2;g.add(ball);
  const geo=new THREE.PlaneGeometry(7,4,14,8),cols=[],p=geo.attributes.position;for(let i=0;i<p.count;i++){const v=(p.getY(i)+2)/4,stripe=v>.38&&v<.62;const c=stripe?[.95,.92,.85]:[.9,.18,.16];cols.push(...c)}geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.8,metalness:0});
  mat.onBeforeCompile=sh=>{sh.uniforms.uTime=P.time;sh.uniforms.uWind=P.wind;sh.vertexShader='uniform float uTime;uniform float uWind;\n'+sh.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=vec3(position);float k=(position.x+3.5)/7.0;transformed.z+=(sin(position.x*1.6-uTime*5.0)*0.45*k+sin(position.y*2.0-uTime*3.0)*0.12*k)*(0.55+0.45*uWind);transformed.y+=sin(position.x*1.2-uTime*4.0)*0.12*k;`)};
  const cloth=new THREE.Mesh(geo,mat);cloth.position.set(3.7,12.8,0);g.add(cloth);return g};
  // merge baked parts that share a material into one mesh each (hundreds of nodes -> a handful of draw calls)
 P.merge=parts=>{const by=new Map();parts.forEach(p=>{if(!by.has(p.material))by.set(p.material,[]);by.get(p.material).push(p.geometry)});const grp=new THREE.Group();
  for(const [mat,list] of by){let n=0,ni=0;const uvOk=list.every(l=>l.attributes.uv);list.forEach(l=>{n+=l.attributes.position.count;ni+=l.index?l.index.count:l.attributes.position.count});
   const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=uvOk?new Float32Array(n*2):null,idx=new Uint32Array(ni);let vo=0,io=0;
   list.forEach(l=>{const c=l.attributes.position.count;pos.set(l.attributes.position.array,vo*3);nor.set(l.attributes.normal.array,vo*3);if(uvOk)uv.set(l.attributes.uv.array,vo*2);
    if(l.index){for(let k=0;k<l.index.count;k++)idx[io+k]=l.index.array[k]+vo;io+=l.index.count}else{for(let k=0;k<c;k++)idx[io+k]=vo+k;io+=c}vo+=c});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));if(uvOk)g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeBoundingSphere();grp.add(new THREE.Mesh(g,mat))}
  return grp};
 return P})();
