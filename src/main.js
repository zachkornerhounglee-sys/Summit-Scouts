if(!window.THREE){document.getElementById('menu').insertAdjacentHTML('afterbegin','<p style="color:#b3261e">Could not load three.js from the CDN (blocked network?). Menus work but the 3D world cannot start.</p>');Game.error='three.js failed to load from the CDN (network blocked?)';throw new Error(Game.error)}
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
let seed=1234;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
// ================= TERRAIN: a 3D rock volume (signed-distance grid) with overhangs, tunnels, arches, chimneys and a hiking trail =================
const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// <<WORLDGEN  (pure numeric 3D rock volume: signed-distance grid, surface-nets mesh, surface sample points)
const SUNV=(typeof Gfx!=='undefined'?Gfx.SUN.toArray():[.8,.19,.34]);
const GX0=-140,GZ0=-140,GY0=-6,NX=281,NZ=281,NY=232,NXZ=NX*NZ,TOPY=216;
const F=new Float32Array(NXZ*NY);
// radius profile: wide beach base, cliff bands with big shelves (smoothstep between keys), caldera rim, then a thin spire
const PROF=[[0,72],[25,70],[55,56],[80,66],[112,48],[140,58],[166,38],[190,22],[206,10],[216,3]];
const Rm=y=>{if(y<=0)return 72;for(let k=1;k<PROF.length;k++){const a=PROF[k-1],b=PROF[k];if(y<=b[0])return a[1]+(b[1]-a[1])*ss(0,1,(y-a[0])/(b[0]-a[0]))}return 3},
 cxy=y=>Math.sin(y*.031+.4)*9,czy=y=>Math.cos(y*.027)*9;
function hash3(x,y,z){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295}
function vn(x,y,z){const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),fx=x-xi,fy=y-yi,fz=z-zi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=fz*fz*(3-2*fz);
 const a=hash3(xi,yi,zi),b=hash3(xi+1,yi,zi),c=hash3(xi,yi+1,zi),d=hash3(xi+1,yi+1,zi),e=hash3(xi,yi,zi+1),f=hash3(xi+1,yi,zi+1),g=hash3(xi,yi+1,zi+1),h=hash3(xi+1,yi+1,zi+1);
 const x00=a+(b-a)*u,x10=c+(d-c)*u,x01=e+(f-e)*u,x11=g+(h-g)*u,y0=x00+(x10-x00)*v,y1=x01+(x11-x01)*v;return y0+(y1-y0)*w}
function sdf(x,y,z){let fy=y-GY0;if(fy<0)return -8;let oy=0;if(fy>NY-1.001){oy=fy-(NY-1.001);fy=NY-1.001}
 let fx=x-GX0,fz=z-GZ0;fx=fx<0?0:fx>NX-1.001?NX-1.001:fx;fz=fz<0?0:fz>NZ-1.001?NZ-1.001:fz;
 const ix=fx|0,iy=fy|0,iz=fz|0,tx=fx-ix,ty=fy-iy,tz=fz-iz,i=ix+NX*iz+NXZ*iy;
 const a=F[i],b=F[i+1],c=F[i+NX],d=F[i+NX+1],e=F[i+NXZ],f=F[i+NXZ+1],g=F[i+NXZ+NX],h=F[i+NXZ+NX+1];
 const x0=a+(b-a)*tx,x1=c+(d-c)*tx,x2=e+(f-e)*tx,x3=g+(h-g)*tx,y0=x0+(x1-x0)*tz,y1=x2+(x3-x2)*tz;return y0+(y1-y0)*ty+oy}
function grad(x,y,z){const e=.45;let gx=sdf(x+e,y,z)-sdf(x-e,y,z),gy=sdf(x,y+e,z)-sdf(x,y-e,z),gz=sdf(x,y,z+e)-sdf(x,y,z-e);const l=Math.sqrt(gx*gx+gy*gy+gz*gz);
 return l<1e-5?[0,1,0]:[gx/l,gy/l,gz/l]}
// first solid surface found walking DOWN a column (null if the start point is already inside rock)
function floorAt(x,z,yHi,yLo){if(sdf(x,yHi,z)<0)return null;let ya=yHi;for(let y=yHi-.15;y>=yLo;y-=.15){if(sdf(x,y,z)<0){let a=y,b=ya;for(let k=0;k<6;k++){const m=(a+b)/2;if(sdf(x,m,z)<0)a=m;else b=m}return(a+b)/2}ya=y}return null}
function edit(x0,x1,y0,y1,z0,z1,fn){const ax=Math.max(0,Math.floor(x0-GX0)),bx=Math.min(NX-1,Math.ceil(x1-GX0)),ay=Math.max(0,Math.floor(y0-GY0)),by=Math.min(NY-1,Math.ceil(y1-GY0)),az=Math.max(0,Math.floor(z0-GZ0)),bz=Math.min(NZ-1,Math.ceil(z1-GZ0));
 for(let iy=ay;iy<=by;iy++){const y=GY0+iy;for(let iz=az;iz<=bz;iz++){const z=GZ0+iz,row=NXZ*iy+NX*iz;for(let ix=ax;ix<=bx;ix++)fn(GX0+ix,y,z,row+ix)}}}
function slab(px,py,pz,hx,hy,hz,ry,rad,tilt=0){const c=Math.cos(ry),s=Math.sin(ry),ct=Math.cos(tilt),st=Math.sin(tilt),R=Math.sqrt(hx*hx+hz*hz)+4,ve=hy+hz*Math.abs(st)+4;
 edit(px-R,px+R,py-ve,py+ve,pz-R,pz+R,(x,y,z,i)=>{const dx=x-px,dz=z-pz,dy=y-py,l0=-dx*s+dz*c,lx=Math.abs(dx*c+dz*s)-hx+rad,lz=Math.abs(l0*ct+dy*st)-hz+rad,ly=Math.abs(-l0*st+dy*ct)-hy+rad,
  ax=lx>0?lx:0,ay=ly>0?ly:0,az=lz>0?lz:0,d=Math.sqrt(ax*ax+ay*ay+az*az)+Math.min(Math.max(lx,ly,lz),0)-rad;if(d<F[i])F[i]=d})}
function carve(x0,x1,y0,y1,z0,z1,fn){edit(x0,x1,y0,y1,z0,z1,(x,y,z,i)=>{const d=-fn(x,y,z);if(d>F[i])F[i]=d})}
function ball(px,py,pz,r){const p=r+3;carve(px-p,px+p,py-p,py+p,pz-p,pz+p,(x,y,z)=>{const dx=x-px,dy=(y-py)*1.25,dz=z-pz;return Math.sqrt(dx*dx+dy*dy+dz*dz)-r})}
function tube(ax,ay,az,bx,by,bz,r){const p=r+3,ex=bx-ax,ey=by-ay,ez=bz-az,den=ex*ex+ey*ey+ez*ez||1;
 carve(Math.min(ax,bx)-p,Math.max(ax,bx)+p,Math.min(ay,by)-p,Math.max(ay,by)+p,Math.min(az,bz)-p,Math.max(az,bz)+p,(x,y,z)=>{const qx=x-ax,qy=y-ay,qz=z-az,h=Math.max(0,Math.min(1,(qx*ex+qy*ey+qz*ez)/den)),dx=qx-ex*h,dy=qy-ey*h,dz=qz-ez*h;return Math.sqrt(dx*dx+dy*dy+dz*dz)-r})}
function crack(px,py,pz,hx,hy,hz,ry){const c=Math.cos(ry),s=Math.sin(ry),R=Math.sqrt(hx*hx+hz*hz)+3;
 carve(px-R,px+R,py-hy-3,py+hy+3,pz-R,pz+R,(x,y,z)=>{const dx=x-px,dz=z-pz;return Math.max(Math.abs(dx*c+dz*s)-hx,Math.abs(y-py)-hy,Math.abs(-dx*s+dz*c)-hz)})}
const ssm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// 1) core cone + sandy island skirt
for(let iy=0;iy<NY;iy++){const y=GY0+iy,cx=cxy(y),cz=czy(y),rc=Rm(y)*.6,base=iy*NXZ;
 for(let iz=0;iz<NZ;iz++){const z=GZ0+iz,dz=z-cz,row=base+iz*NX;for(let ix=0;ix<NX;ix++){const x=GX0+ix,dx=x-cx;
  const f=Math.max((Math.sqrt(dx*dx+dz*dz)-rc)*.85,(y-TOPY)*.9),r0=Math.sqrt(x*x+z*z);let hI=4-9.5*ssm(112,134,r0);if(y>hI-3&&y<hI+3)hI+=(vn(x*.05,3.3,z*.05)-.5)*1.5*ssm(88,100,r0);const fi=(y-hI)*.8;
  F[row+ix]=Math.max(-8,Math.min(8,Math.min(f,fi)))}}}
// 2) chunky slabs (ledges, overhangs, gaps between them), mesa blocks, long outcrops/arches. Size shrinks near the thin top.
const ang=()=>rnd()*6.283,SC=R=>Math.min(1,.35+R/45);
for(let y=-2;y<TOPY-7;y+=4+rnd()*3){const R=Rm(y),n=Math.max(4,Math.round(R/1.6)),sc=SC(R);
 for(let k=0;k<n;k++){const a=ang(),rr=R*(.5+rnd()*.68);
  slab(cxy(y)+Math.cos(a)*rr,y+rnd()*4-2,czy(y)+Math.sin(a)*rr,(3+rnd()*9)*sc,1.2+rnd()*3.6,(3+rnd()*9)*sc,rnd()*3.14,.45+rnd()*.7)}}
for(let k=0;k<70;k++){const y=4+rnd()*(TOPY-50),R=Rm(y),a=ang(),rr=R*(.55+rnd()*.55),sc=SC(R);
 slab(cxy(y)+Math.cos(a)*rr,y,czy(y)+Math.sin(a)*rr,(8+rnd()*12)*sc,(4+rnd()*8)*sc,(8+rnd()*12)*sc,rnd()*3.14,.8+rnd()*.9)}
for(let k=0;k<110;k++){const y=2+rnd()*(TOPY-20),R=Rm(y),a=ang(),rr=R*(.6+rnd()*.5),sc=SC(R);
 slab(cxy(y)+Math.cos(a)*rr,y,czy(y)+Math.sin(a)*rr,(7+rnd()*10)*sc,1+rnd()*.9,(6+rnd()*10)*sc,rnd()*3.14,.4)}
for(let k=0;k<90;k++){const y=3+rnd()*(TOPY-24),R=Rm(y),a=ang(),rr=R*(.6+rnd()*.5),sc=SC(R);
 slab(cxy(y)+Math.cos(a)*rr,y,czy(y)+Math.sin(a)*rr,(5+rnd()*6)*sc,1.1+rnd()*.7,(9+rnd()*8)*sc,rnd()*3.14,.7,(rnd()<.5?-1:1)*(.22+rnd()*.2))}
// long outcrops sticking out of the mountain (like the big arm on the right of the reference), a third get a window carved through them = arch
for(let k=0;k<40;k++){const y=10+rnd()*(TOPY-70),R=Rm(y),a=ang(),len=10+rnd()*17,rr=R*.75+len*.6,hz=3+rnd()*4,px=cxy(y)+Math.cos(a)*rr,pz=czy(y)+Math.sin(a)*rr;
 slab(px,y,pz,len,1.8+rnd()*2.4,hz,a,.8+rnd()*.5);if(k%3==0){const qx=-Math.sin(a)*(hz+3),qz=Math.cos(a)*(hz+3);tube(px-qx,y-.2,pz-qz,px+qx,y-.2,pz+qz,2.4)}}
// 3) holes: caverns, caves/dimples, tunnels through ledges, vertical chimneys, radial cracks
for(let k=0;k<12;k++){const y=10+rnd()*(TOPY-70),a=ang(),rr=Rm(y)*(.3+rnd()*.35);ball(cxy(y)+Math.cos(a)*rr,y,czy(y)+Math.sin(a)*rr,7+rnd()*5)}
for(let k=0;k<320;k++){const y=5+rnd()*TOPY*.9,a=ang(),rr=Rm(y)*(.5+rnd()*.62);ball(cxy(y)+Math.cos(a)*rr,y,czy(y)+Math.sin(a)*rr,2.6+rnd()*4.2)}
for(let k=0;k<200;k++){const y=5+rnd()*TOPY*.88,a=ang(),R=Rm(y),a2=a+(rnd()-.5)*.7,e=R*(.2+rnd()*.4);
 tube(cxy(y)+Math.cos(a)*R*1.2,y,czy(y)+Math.sin(a)*R*1.2,cxy(y)+Math.cos(a2)*e,y+(rnd()-.5)*8,czy(y)+Math.sin(a2)*e,2+rnd()*3.2)}
for(let k=0;k<60;k++){const y=4+rnd()*TOPY*.8,a=ang(),rr=Rm(y)*(.55+rnd()*.5),x=cxy(y)+Math.cos(a)*rr,z=czy(y)+Math.sin(a)*rr;tube(x,y,z,x+(rnd()-.5)*3,y+9+rnd()*16,z+(rnd()-.5)*3,1.5+rnd()*1)}
for(let k=0;k<70;k++){const y=8+rnd()*(TOPY-40),a=ang(),rr=Rm(y)*(.75+rnd()*.35);crack(cxy(y)+Math.cos(a)*rr,y,czy(y)+Math.sin(a)*rr,1.1+rnd()*.9,5+rnd()*6,6+rnd()*7,Math.atan2(-Math.cos(a),Math.sin(a)))}
// 4) rock surface noise
for(let iy=0;iy<NY;iy++){const y=GY0+iy;for(let iz=0;iz<NZ;iz++){const z=GZ0+iz,row=iy*NXZ+iz*NX;for(let ix=0;ix<NX;ix++){const f=F[row+ix];if(f>-6.5&&f<6.5){const x=GX0+ix;
 F[row+ix]=f+(vn(x*.07,y*.07,z*.07)-.5)*5+(vn(x*.19,y*.19,z*.19)-.5)*2.2+(vn(x*.5,y*.5,z*.5)-.5)*.7}}}}
const PILL=[];function pillar(px,pz,hw,h){const py=floorAt(px,pz,24,-6);if(py===null||py<2||py>7)return;PILL.push([px,pz,hw,py+h]);const y0=py-2,y1=py+h;
 edit(px-hw-2,px+hw+2,y0-1,y1+1,pz-hw-2,pz+hw+2,(x,y,z,i)=>{const d=Math.max(Math.abs(x-px)-hw,Math.abs(z-pz)-hw,y-y1,y0-y);if(d<F[i])F[i]=d})}
for(let k=0;k<16;k++){const a=rnd()*6.283,r=92+rnd()*22,cx=Math.cos(a)*r,cz=Math.sin(a)*r,n=4+Math.floor(rnd()*4);if(Math.hypot(cx,cz-112)<16)continue;
 for(let j=0;j<n;j++)pillar(cx+(rnd()-.5)*9,cz+(rnd()-.5)*9,.55+rnd()*.35,1.5+rnd()*5.5)}
// 5) (no hiking trail: every metre of this mountain is a climb)
// 6) summit
let PEAK=-99,PX=0,PZ=0;for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const x=GX0+ix,z=GZ0+iz;if(Math.abs(x)>50||Math.abs(z)>50)continue;
 for(let iy=NY-2;iy>=0;iy--){const i=ix+NX*iz+NXZ*iy;if(F[i]<0){const y=GY0+iy+F[i]/(F[i]-F[i+NXZ]);if(y>PEAK){PEAK=y;PX=x;PZ=z}break}}}
// 7) surface sample points (floors) used to place trees, boulders, camps and food
const SURF=[];for(let iz=1;iz<NZ-1;iz+=2)for(let ix=1;ix<NX-1;ix+=2)for(let iy=0;iy<NY-2;iy++){const i=ix+NX*iz+NXZ*iy,a=F[i],b=F[i+NXZ];
 if(a<0&&b>=0){const y=GY0+iy+a/(a-b),x=GX0+ix,z=GZ0+iz,g=grad(x,y,z);if(g[1]>.5&&sdf(x,y+2.6,z)>1)SURF.push({x,y,z,ny:g[1]})}}
// 8) surface-nets mesh (low-poly look via flat shading) + vertex colours
const SAND=[.94,.82,.58],GRASS=[.38,.62,.27],SNOW=[.95,.97,.99];
function buildMesh(){const CX=NX-1,CZ=NZ-1,CY=NY-1,cell=new Int32Array(CX*CZ*CY).fill(-1),pos=[],idx=[],v=new Float32Array(8),
 co=[0,1,2,3,4,5,6,7].map(k=>[k&1,(k>>2)&1,(k>>1)&1]),ed=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
 for(let iy=0;iy<CY;iy++)for(let iz=0;iz<CZ;iz++)for(let ix=0;ix<CX;ix++){const i=ix+NX*iz+NXZ*iy;
  v[0]=F[i];v[1]=F[i+1];v[2]=F[i+NX];v[3]=F[i+NX+1];v[4]=F[i+NXZ];v[5]=F[i+NXZ+1];v[6]=F[i+NXZ+NX];v[7]=F[i+NXZ+NX+1];
  let m=0;for(let k=0;k<8;k++)if(v[k]<0)m|=1<<k;if(m===0||m===255)continue;
  let sx=0,sy=0,sz=0,n=0;for(const e of ed){const a=v[e[0]],b=v[e[1]];if((a<0)!==(b<0)){const t=a/(a-b),p=co[e[0]],q=co[e[1]];sx+=p[0]+(q[0]-p[0])*t;sy+=p[1]+(q[1]-p[1])*t;sz+=p[2]+(q[2]-p[2])*t;n++}}
  cell[ix+CX*(iz+CZ*iy)]=pos.length/3;pos.push(GX0+ix+sx/n,GY0+iy+sy/n,GZ0+iz+sz/n)}
 const cid=(x,y,z)=>cell[x+CX*(z+CZ*y)],quad=(a,b,c,d,o)=>{if(o)idx.push(a,b,c,a,c,d);else idx.push(a,c,b,a,d,c)};
 for(let iy=0;iy<NY;iy++)for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const i=ix+NX*iz+NXZ*iy,s0=F[i]<0;
  if(ix<CX&&iy>0&&iy<CY&&iz>0&&iz<CZ&&s0!==(F[i+1]<0))quad(cid(ix,iy-1,iz-1),cid(ix,iy,iz-1),cid(ix,iy,iz),cid(ix,iy-1,iz),s0);
  if(iy<CY&&ix>0&&ix<CX&&iz>0&&iz<CZ&&s0!==(F[i+NXZ]<0))quad(cid(ix-1,iy,iz-1),cid(ix-1,iy,iz),cid(ix,iy,iz),cid(ix,iy,iz-1),s0);
  if(iz<CZ&&ix>0&&ix<CX&&iy>0&&iy<CY&&s0!==(F[i+NX]<0))quad(cid(ix-1,iy-1,iz),cid(ix,iy-1,iz),cid(ix,iy,iz),cid(ix-1,iy,iz),s0)}
 const P=new Float32Array(pos),C=new Float32Array(pos.length),SH=new Float32Array(pos.length/3*2),mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 for(let k=0;k<P.length;k+=3){const x=P[k],y=P[k+1],z=P[k+2],g=grad(x,y,z),ny=g[1],rel=y/Math.max(PEAK,1),nz=vn(x*.13,y*.13,z*.13);
  let c=mix([.66,.5,.38],[.52,.52,.56],ssm(.2,.5,rel));c=mix(c,[.34,.5,.56],ssm(.45,.7,rel));c=mix(c,[.3,.22,.22],ssm(.68,.78,rel));c=mix(c,[.7,.72,.78],ssm(.88,.95,rel));                                  // warm grey rock, cooler higher up
  c=mix(c,[.45,.38,.32],ssm(.45,.2,Math.abs(Math.sin(y*.9+nz*5)))*.35*(1-ny));          // strata streaks on cliffs
  if(ny>.72){const top=rel<.1?[.9,.74,.5]:rel<.3?(nz>.4?GRASS:[.5,.65,.3]):rel<.5?[.88,.56,.3]:rel<.7?(nz>.45?SNOW:[.5,.62,.66]):rel<.88?[.36,.26,.26]:SNOW;c=mix(c,top,ssm(.72,.9,ny))}
  if(y<5.2&&ny>.35)c=mix(c,SAND,ssm(.35,.6,ny)*ssm(5.2,3.4,y));
  if(y<14&&x*x+z*z>7000){for(const q of PILL){if(Math.abs(x-q[0])<q[2]+.7&&Math.abs(z-q[1])<q[2]+.7&&y<q[3]+.7){c=[.93,.9,.8];break}}}
  const j=(nz-.5)*.14+(vn(x*.8,y*.8,z*.8)-.5)*.06;C[k]=Math.min(1,Math.max(0,c[0]+j));C[k+1]=Math.min(1,Math.max(0,c[1]+j));C[k+2]=Math.min(1,Math.max(0,c[2]+j));
  // baked lighting: ambient occlusion (taps along the normal) + soft sun shadow (sphere-traced toward the sun)
  const nx=g[0],nyy=g[1],nzz=g[2],q=(t)=>{const d=sdf(x+nx*t,y+nyy*t,z+nzz*t)/t;return d<0?0:d>1?1:d};
  const ao=Math.pow(q(.9)*.45+q(2.4)*.35+q(5.5)*.2,1.5);
  let vis=1,ox=x+nx*.9,oy=y+nyy*.9,oz=z+nzz*.9,t=1.0;
  for(let s=0;s<34;s++){const px=ox+SUNV[0]*t,py=oy+SUNV[1]*t,pz=oz+SUNV[2]*t;if(py>PEAK+6)break;const d=sdf(px,py,pz);if(d<.08){vis=0;break}const f=7*d/t;if(f<vis)vis=f;t+=Math.max(1.1,d*.85,t*.05);if(t>320)break}
  SH[(k/3)*2]=Math.max(.14,ao);SH[(k/3)*2+1]=vis<0?0:vis>1?1:vis}
 return{pos:P,col:C,idx:new Uint32Array(idx),shade:SH}}
const MESH=buildMesh();
// WORLDGEN>>

const nrm=(x,y,z)=>{const g=grad(x,y,z);return V(g[0],g[1],g[2])};
let SPAWN_R=128;while(SPAWN_R>40){const h=floorAt(0,SPAWN_R,20,-6);if(h!==null&&h>1.2)break;SPAWN_R--}
const SPAWN=V(0,floorAt(0,SPAWN_R,20,-6)+1.8,SPAWN_R);
// ================= RENDERER / SCENE (sunset look: see gfx.js) =================
if(typeof Gfx==='undefined'||typeof Props==='undefined'||typeof GLB==='undefined'){Game.error='A script failed to load (gfx.js / props.js / gltf.js / models.js)';throw new Error(Game.error)}
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}catch(e){Game.error='WebGL is not available (try Chrome/Edge/Firefox and enable hardware acceleration)';throw new Error(Game.error)}
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(75,1,.1,1800);scene.add(camera);
Gfx.init(renderer,scene,camera);
let post=null,FOV=75;
function resize(){const pr=renderer.getPixelRatio();renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(post)post.resize(Math.max(2,innerWidth*pr),Math.max(2,innerHeight*pr))}
function applyGfx(){const g=S.gfx;renderer.setPixelRatio(g=='low'?.6:g=='medium'?1:Math.min(devicePixelRatio,2));if(post){post.dispose();post=null}
 if(g!='low'){try{post=Gfx.makePost(Math.max(2,innerWidth*renderer.getPixelRatio()),Math.max(2,innerHeight*renderer.getPixelRatio()),{samples:g=='high'?4:0})}catch(e){console.warn('post-processing off:',e);post=null}}
 resize()}
addEventListener('resize',resize);
{const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(MESH.pos,3));geo.setAttribute('aCol',new THREE.BufferAttribute(MESH.col,3));geo.setAttribute('aShade',new THREE.BufferAttribute(MESH.shade,2));geo.setIndex(new THREE.BufferAttribute(MESH.idx,1));geo.computeBoundingSphere();
 scene.add(new THREE.Mesh(geo,Gfx.terrainMaterial()))}
const sea=new THREE.Mesh(new THREE.PlaneGeometry(5000,5000).rotateX(-Math.PI/2),Gfx.makeSea());sea.position.y=-.3;scene.add(sea);
const seabed=new THREE.Mesh(new THREE.PlaneGeometry(5000,5000).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0x24525f,roughness:1}));seabed.position.y=-5.8;scene.add(seabed);
// ---- scenery helpers (seeded so every player sees the same world)
function spots(n,hmin,hmax,minY,tries=30000){const out=[];while(out.length<n&&tries-->0){const s=SURF[Math.floor(rnd()*SURF.length)];if(s.y>=hmin&&s.y<=hmax&&s.ny>=minY)out.push(V(s.x,s.y,s.z))}return out}
const UPV=V(0,1,0),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_p=new THREE.Vector3();
const compose=(M,p,s,yaw,dy=0,sy=1)=>M.compose(_p.set(p.x,p.y+dy,p.z),_q.setFromAxisAngle(UPV,yaw),_s.set(s,s*sy,s));
const clouds=[];for(let i=0;i<46;i++){const a=rnd()*6.283,r=90+rnd()*640;clouds.push({x:Math.cos(a)*r,y:70+rnd()*320,z:Math.sin(a)*r,s:70+rnd()*120})}
const cloudM=Gfx.makeClouds(clouds);scene.add(cloudM);
{const pts=[];for(let i=0;i<40;i++){const a=i/40*6.283+rnd()*.1,r=560+rnd()*260;pts.push(V(Math.cos(a)*r,0,Math.sin(a)*r))}
 pts.forEach(p=>{p.s=.6+rnd()*1.2;p.h=.7+rnd()*.8;p.yaw=rnd()*6.28});
 Props.instanced(scene,Props.rock(5),new THREE.MeshStandardMaterial({color:0x6a5878,roughness:1,flatShading:true,vertexColors:true}),pts,(M,p)=>compose(M,p,p.s*34,p.yaw||0,6,p.h*1.5),400)}
const FLATS=SURF.filter(s=>s.ny>.92);
function flat(hmin,hmax,tries=20000,big=false){while(tries-->0){const s=FLATS[Math.floor(rnd()*FLATS.length)];if(s.y<hmin||s.y>hmax)continue;
  if(big){let ok=true;for(const [ox,oz] of [[2.6,2.6],[-2.6,2.6],[2.6,-2.6],[-2.6,-2.6]]){const f=floorAt(s.x+ox,s.z+oz,s.y+.9,s.y-.9);if(f===null||sdf(s.x+ox,s.y+1.8,s.z+oz)<.3){ok=false;break}}if(!ok)continue}
  return V(s.x,s.y,s.z)}return null}
const TIERS=[[1.5,.1],[.1,.25],[.25,.42],[.42,.6],[.6,.8],[.8,1.01]].map(([a,b])=>[a<1?a*PEAK:a,b*PEAK]);
const items=[],FIRES=[],NPCS=[],CAMPS=[];
const fitTo=(o,name,size)=>{const b=GLB.box(name),d=b.getSize(new THREE.Vector3()),s=size/Math.max(d.x,d.y,d.z,1e-3);o.scale.setScalar(s);o.userData.lift=-b.min.y*s;return s};
function prop(name,size,x,z,yRef,yaw=0,tol=1.4){const o=GLB.make(name);if(!o)return null;const f=floorAt(x,z,yRef+tol+1,yRef-tol-1);if(f===null||Math.abs(f-yRef)>tol)return null;fitTo(o,name,size);o.position.set(x,f+o.userData.lift-.02,z);o.rotation.y=yaw;scene.add(o);return o}
// ---- hiker rig (teammates + survivors): skinned model, tinted per player, backpack on the chest bone
function makeHiker(col,hat){const root=GLB.make('hiker');if(!root)return null;const tint=new THREE.Color(col).lerp(new THREE.Color(0xffffff),.45);
 root.traverse(o=>{if(o.isSkinnedMesh){o.material=o.material.clone();o.material.color.copy(tint);o.frustumCulled=false}});
 const pack=GLB.make('backpack');if(pack){fitTo(pack,'backpack',.62);pack.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.copy(new THREE.Color(hat).lerp(new THREE.Color(0xffffff),.3))}});pack.position.set(0,-.1,-.24);pack.rotation.y=Math.PI;root.userData.nodes.chest.add(pack)}
 const pivot=new THREE.Group();root.rotation.y=Math.PI;pivot.add(root);const mixer=GLB.mixer(root),acts={};for(const k of Object.keys(root.userData.clips)){acts[k]=mixer.clipAction(root.userData.clips[k])}
 acts.idle.play();return{g:pivot,mixer,acts,cur:'idle',nodes:root.userData.nodes,armT:0}}
function playAnim(h,name,fade=.3){if(h.cur===name)return;const a=h.acts[name],b=h.acts[h.cur];a.reset().fadeIn(fade).play();if(b)b.fadeOut(fade);h.cur=name}
const qUp=[new THREE.Quaternion().setFromEuler(new THREE.Euler(.2,0,1.42)),new THREE.Quaternion().setFromEuler(new THREE.Euler(.2,0,-1.42))];
function raiseArms(h,t){if(t<=.001)return;const L=h.nodes.upperarm_L,R=h.nodes.upperarm_R;if(L)L.quaternion.slerp(qUp[0],t);if(R)R.quaternion.slerp(qUp[1],t)}
// ---- items (GLB models) and what they do
const KINDS=[
 {n:'Mushroom',m:'mushroom',s:.85,c:0xffa060,w:5,msg:'Tasty! Hunger and stamina restored',use:()=>{P.hu=Math.min(100,P.hu+30);P.st=Math.min(P.stMax,P.st+15)}},
 {n:'Medkit',m:'medkit',s:.8,c:0x7dffb0,w:2,msg:'Patched up',use:()=>{P.hp=Math.min(100,P.hp+45)}},
 {n:'Lantern',m:'lantern',s:.9,c:0xffc060,w:2,msg:'Warm glow: you feel warmer',use:()=>{P.te=Math.min(100,P.te+45);P.hu=Math.min(100,P.hu+5)}},
 {n:'Compass',m:'compass',s:.6,c:0xffe070,w:1,msg:'Compass: the arrow points to the summit',use:()=>{P.compass=180}},
 {n:'Rope',m:'rope',s:.85,c:0xf0e0b0,w:2,msg:'Rope: climbing costs less stamina for 90 s',use:()=>{P.rope=90}},
 {n:'Binoculars',m:'binoculars',s:.6,c:0x90c0ff,w:1,msg:'Binoculars: hold Z to zoom',use:()=>{P.binos=true}},
 {n:'Supply pack',m:'backpack',s:1,c:0xff8060,w:1,msg:'Supply pack: a bit of everything',use:()=>{P.hu=Math.min(100,P.hu+15);P.hp=Math.min(100,P.hp+15);P.st=Math.min(P.stMax,P.st+30)}},
 {n:'Crate',m:'crate',s:1.1,c:0xffd090,w:2,msg:'Crate cracked open!',use:'crate'}];
const KW=KINDS.reduce((a,k)=>a+k.w,0);
function pickKind(r=rnd){let x=r()*KW;for(let i=0;i<KINDS.length;i++){x-=KINDS[i].w;if(x<=0)return i}return 0}
function mkItem(ki,p){const k=KINDS[ki],m=GLB.make(k.m);if(!m)return null;fitTo(m,k.m,k.s);m.position.y=m.userData.lift;
 const g=new THREE.Group();g.add(m);const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:Props.glowTex,color:k.c,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));glow.scale.set(2.2,2.2,1);glow.position.y=k.s*.5;g.add(glow);
 g.position.set(p.x,p.y+.55,p.z);g.userData={k,ki,base:p.y+.55,ph:p.x*.7+p.z};scene.add(g);items.push(g);return g}
// ---- everything that needs the GLB models (async: textures decode first)
async function buildProps(){
 await GLB.loadAll();
 // palms, pines, boulders, bushes (instanced + chunked so far cells are skipped)
 const palmPts=spots(200,1.5,45,.85).concat(spots(100,6,95,.85));palmPts.forEach(p=>{p.s=.8+rnd()*.6;p.yaw=rnd()*6.28});
 Props.instanced(scene,Props.palm(7.5),Props.windMat(Props.std({side:THREE.DoubleSide}),.9),palmPts,(M,p)=>compose(M,p,p.s,p.yaw,-.15),64,300);
 const pinePts=spots(160,60,185,.88);pinePts.forEach(p=>{p.s=.8+rnd()*.7;p.yaw=rnd()*6.28});
 const lo=pinePts.filter(p=>p.y<110),hi=pinePts.filter(p=>p.y>=110);
 Props.instanced(scene,Props.pine(false),Props.windMat(Props.std({flatShading:true}),.25),lo,(M,p)=>compose(M,p,p.s,p.yaw,-.2),64,340);
 Props.instanced(scene,Props.pine(true),Props.windMat(Props.std({flatShading:true}),.25),hi,(M,p)=>compose(M,p,p.s,p.yaw,-.2),64,340);
 const rockPts=spots(420,1.5,200,.7);rockPts.forEach((p,i)=>{p.s=.6+rnd()*1.8;p.yaw=rnd()*6.28;p.v=i%3});
 const rg=[Props.rock(3),Props.rock(11),Props.rock(29)],rm=Props.std({flatShading:true});
 rg.forEach((g,v)=>Props.instanced(scene,g,rm,rockPts.filter(p=>p.v==v),(M,p)=>compose(M,p,p.s,p.yaw,.15*p.s,.85),70,230));
 const bushPts=spots(150,1.5,120,.8);bushPts.forEach(p=>{p.s=.9+rnd()*1.1;p.yaw=rnd()*6.28});
 GLB.parts('bush').forEach(part=>Props.instanced(scene,part.geometry,Props.windMat(part.material,.3),bushPts,(M,p)=>compose(M,p,p.s,p.yaw,-.05),70,150));
 // ---- summit flag
 {const f=Props.flag();f.position.set(PX,PEAK-.2,PZ);scene.add(f);window.__flag=f}
 // ---- crash site on the beach near the spawn: wrecked aircraft, hut, rafts... merged by material (8 draw calls)
 {let cx=-32,cz=SPAWN_R-24,yaw=.55;for(const [ax,az] of [[-32,-24],[30,-26],[-48,-20],[46,-18],[-20,-34]]){let ok=true;for(const q of PILL)if(Math.hypot(q[0]-(ax),q[1]-(SPAWN_R+az))<16)ok=false;if(ok){cx=ax;cz=SPAWN_R+az;break}}
  let fy=0,n=0;for(const [ox,oz] of [[0,0],[8,6],[-8,6],[8,-6],[-8,-6],[0,9],[0,-9]]){const f=floorAt(cx+ox,cz+oz,12,-4);if(f!==null){fy+=f;n++}}fy=n?fy/n:3;
  const site=Props.merge(GLB.parts('crash'));site.position.set(cx,fy-.12,cz);site.rotation.y=yaw;scene.add(site);
  // solid collision for the big pieces (local x,y,z, half-extents)
  const cs=Math.cos(yaw),sn=Math.sin(yaw),W=(lx,lz)=>[cx+lx*cs+lz*sn,cz-lx*sn+lz*cs];
  for(const [lx,ly,lz,hx,hy,hz] of [[-3.9,1.1,-1.3,1.7,.85,2.8],[5,1.9,-3.8,1.5,1.6,1.75],[-5,1.1,-5,1.4,.85,1.15],[-2,1,2.2,.8,.7,.4]]){const [wx,wz]=W(lx,lz);slab(wx,fy-.12+ly,wz,hx,hy,hz,-yaw,.2)}
  const spots2=[[-1,6,'wave'],[2.5,-1,'look_around']];spots2.forEach(([lx,lz,an],i)=>{const h=makeHiker(i?0x5aa0e0:0xe0905a,i?0xe0c040:0x40a0e0);if(!h)return;const [wx,wz]=W(lx,lz),f=floorAt(wx,wz,fy+4,fy-4)||fy;h.g.position.set(wx,f,wz);h.g.rotation.y=i?2.4:3.4;scene.add(h.g);playAnim(h,an,0);h.mode=an;h.home=h.g.position.clone();NPCS.push(h)});
  CAMPS.push(site);site.userData.c=new THREE.Vector3(cx,fy,cz)}
 // ---- camps: a tent, a campfire with flickering flames + sparks, lantern, pack, crate and a friendly hiker
 TIERS.forEach(([a,b],t)=>{if(t==0)return;const p=flat(a,b,20000,true);if(!p)return;const yaw=rnd()*6.28,grp=new THREE.Group();scene.add(grp);grp.userData.c=p.clone();CAMPS.push(grp);
  const at=(name,size,ang,dist,rot)=>{for(let k=0;k<12;k++){const a=ang+Math.ceil(k/2)*.55*(k%2?-1:1),d=dist+(k>>2)*.7,o=prop(name,size,p.x+Math.cos(a)*d,p.z+Math.sin(a)*d,p.y,rot,1.3);if(o){scene.remove(o);grp.add(o);return o}}return null};
  at('tent',4.4,yaw,0,yaw+1.57);
  const fa=yaw+2.2,fo=at('campfire',2.1,fa,4.6,rnd()*6.28),fx=fo?fo.position.x:p.x,fz=fo?fo.position.z:p.z;
  if(fo){const fl=[];fo.traverse(o=>{if(o.isMesh&&/flame/.test(o.name))fl.push(o)});const sp=Props.sparks(26,0xffa050);sp.position.set(fx,fo.position.y,fz);scene.add(sp);
   FIRES.push({pos:new THREE.Vector3(fx,fo.position.y+.2,fz),flames:fl,sparks:sp,ph:rnd()*6})}
  at('lantern',.9,yaw+.6,3.1,0);at('backpack',.95,yaw-.9,3.0,rnd()*6);at('crate',1.1,yaw+3.1,3.6,rnd()*6);at('rope',.9,yaw-1.8,3.4,rnd()*6);
  const h=makeHiker([0xe0905a,0x5aa0e0,0x9a6ad0,0x60c080,0xd05a70][t%5],[0x40a0e0,0xe0c040,0xe06040,0x60d0d0,0xf0a030][t%5]);
  if(h){const hx=fx+Math.cos(fa+1.3)*1.7,hz=fz+Math.sin(fa+1.3)*1.7,f=floorAt(hx,hz,p.y+2,p.y-2)||p.y;h.g.position.set(hx,f,hz);scene.add(h.g);h.mode='camp';h.home=h.g.position.clone();h.fire=new THREE.Vector3(fx,f,fz);NPCS.push(h);playAnim(h,'look_around',0)}});
 // ---- items on the flat shelves of every tier
 TIERS.forEach(([a,b],t)=>{for(let i=0;i<14;i++){const p=flat(a,b);if(!p)continue;mkItem(pickKind(),p)}});
}

// ================= AUDIO =================
let AC,wind,windG;function audio(){if(AC)return;AC=new AudioContext();const b=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 wind=AC.createBufferSource();wind.buffer=b;wind.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=500;windG=AC.createGain();wind.connect(f);f.connect(windG);windG.connect(AC.destination);wind.start()}
function thump(f=90,t=.12,v=.3){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.value=v*S.vol;g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+t);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+t)}
// ================= PLAYER & CLIMBING =================
const EYE=1.55,ARM=1.75,REACH=2.3,BODY=[[-1.55,.18],[-.85,.42],[-.15,.36]];
const P={p:SPAWN.clone(),v:V(),yaw:0,pitch:0,hp:100,st:100,hu:100,te:100,on:false,inv:[],hand:[null,null],stMax:100,grip:false,regrab:0,hangT:0,wn:V(0,0,1),tumble:0,groundT:0,mantle:null,summit:false};
const keys={},mb=[0,0,0];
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
 for(const [dy,dp] of CONE){const d=look(P.yaw+dy+(i?-.05:.05),Math.max(-1.5,Math.min(1.5,P.pitch+dp))),h=march(o,d,REACH);
  if(h){const s=h.d+Math.hypot(dy,dp)*1.2;if(s<bs){bs=s;best=h}}}
 return best}
const okHold=h=>h.n.y<.7||h.pt.y>P.p.y-.5; // no clinging to the floor under your feet
function tryGrip(){const a=findGrab(0),b=findGrab(1),h0=a||b,h1=b||a;if(!h0||!(okHold(h0)||okHold(h1)))return false;
 P.hand[0]={pt:h0.pt.clone(),n:h0.n};P.hand[1]={pt:h1.pt.clone(),n:h1.n};
 const t=V().crossVectors(UP,h0.n);if(h0===h1&&t.lengthSq()>.01){t.normalize();P.hand[0].pt.addScaledVector(t,-.22);P.hand[1].pt.addScaledVector(t,.22)}
 P.wn.copy(h0.n).add(h1.n).normalize();P.v.multiplyScalar(.3);thump(130,.1,.35);return true}
function wallBasis(){const n=P.wn;let u=V(0,1,0).addScaledVector(n,-n.y);if(u.lengthSq()<.12){const f=look(P.yaw,P.pitch);u=f.addScaledVector(n,-f.dot(n))}
 u.normalize();return[u,V().crossVectors(u,n).normalize()]}
// hands slide along the wall with you: re-find a hold in front of each shoulder every frame
function refreshHands(){const[u,r]=wallBasis(),n0=V();let cnt=0;
 for(let i=0;i<2;i++){const o=P.p.clone().addScaledVector(r,i?.3:-.3).addScaledVector(u,.45).addScaledVector(P.wn,.25),h=march(o,P.wn.clone().negate(),1.5);
  if(h&&okHold(h)){const old=P.hand[i];P.hand[i]={pt:old?old.pt.lerp(h.pt,.4):h.pt,n:h.n};n0.add(h.n);cnt++}else P.hand[i]=null}
 if(cnt)P.wn.lerp(n0.normalize(),.35).normalize()}
function dyno(){const dir=look(P.yaw,P.pitch);P.hand=[null,null];P.regrab=.45;P.st-=14;P.v.set(dir.x*6.5,5.5+Math.max(0,dir.y)*4,dir.z*6.5);thump(200,.1,.3)}
function respawn(){Object.assign(P,{hp:100,st:100,hu:Math.max(P.hu,60),te:100,tumble:0,hand:[null,null],mantle:null});P.p.copy(SPAWN);P.v.set(0,0,0)}
// ================= MULTIPLAYER (state sync; transport in net.js) =================
const peers=new Map();
function mkAvatarBasic(col,hat){const g=new THREE.Group(),mat=c=>new THREE.MeshLambertMaterial({color:c,flatShading:true});
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.4,.7,4,8),mat(col));body.position.y=.9;const head=new THREE.Mesh(new THREE.SphereGeometry(.45,10,8),mat(col));head.position.y=1.8;
 const cap=new THREE.Mesh(new THREE.SphereGeometry(.47,10,6,0,6.28,0,1.2),mat(hat));cap.position.y=1.85;const pack=new THREE.Mesh(new THREE.BoxGeometry(.7,.9,.35),mat(0x8a4b2a));pack.position.set(0,1,.45);
 const hands=[0,1].map(()=>{const h=new THREE.Mesh(new THREE.SphereGeometry(.14),mat(col));g.add(h);return h});g.add(body);g.add(head);g.add(cap);g.add(pack);g.userData.hands=hands;scene.add(g);return g}
function mkAvatar(col,hat){const h=makeHiker(col,hat);if(!h)return mkAvatarBasic(col,hat);const g=new THREE.Group();g.add(h.g);g.userData.hiker=h;scene.add(g);return g}
function tag(name){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='bold 36px sans-serif';x.textAlign='center';x.fillStyle='#fff';x.strokeStyle='#000';x.lineWidth=6;x.strokeText(name,128,44);x.fillText(name,128,44);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:(()=>{const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t})(),depthTest:false,fog:false}));s.scale.set(2.4,.6,1);s.position.y=2.5;return s}
Net.onmsg=m=>{let p=peers.get(m.id);if(!p){const g=mkAvatar(new THREE.Color(m.c),new THREE.Color(m.k));g.add(tag(m.n));p={g,tp:V(),ty:0,h:[null,null],n:m.n,hp:100};g.position.set(m.p[0],m.p[1]-EYE,m.p[2]);peers.set(m.id,p)}
 p.seen=performance.now();p.tp.set(m.p[0],m.p[1]-EYE,m.p[2]);p.ty=m.y;p.h=m.h;p.hp=m.hp;p.n=m.n};
Net.onleft=id=>{const kill=i=>{const p=peers.get(i);if(p){scene.remove(p.g);peers.delete(i)}};if(id==='*')[...peers.keys()].forEach(kill);else kill(id)};
let sendT=0;function net(dt){sendT+=dt;if(!Net.open||sendT<.066)return;sendT=0;
 Net.send({t:'s',n:S.name,c:S.col,k:S.hat,p:P.p.toArray().map(v=>+v.toFixed(2)),y:+P.yaw.toFixed(2),h:P.hand.map(h=>h&&h.pt.toArray().map(v=>+v.toFixed(2))),hp:Math.round(P.hp)})}
const UP=V(0,1,0);
function updatePeers(dt){const k=1-Math.exp(-12*dt);let txt='';const nowT=performance.now();
 for(const [id,p] of peers)if(p.seen&&nowT-p.seen>6000){scene.remove(p.g);peers.delete(id)}
 for(const p of peers.values()){const prev=p.g.position.clone();p.g.position.lerp(p.tp,k);p.g.rotation.y+=(p.ty-p.g.rotation.y)*k;const H=p.g.userData.hiker;
  if(H){const hang=!!(p.h[0]||p.h[1]);H.sp=(H.sp||0)*.8+prev.distanceTo(p.g.position)/Math.max(dt,1e-3)*.2;
   if(hang){playAnim(H,'idle');H.armT+=(1-H.armT)*Math.min(1,dt*8)}else{H.armT+=(0-H.armT)*Math.min(1,dt*8);playAnim(H,H.sp>.6?'walk':'idle');H.acts.walk.timeScale=Math.max(.6,Math.min(2.2,H.sp/1.6))}
   H.mixer.update(dt);raiseArms(H,H.armT)}
  else p.g.userData.hands.forEach((h,i)=>{if(p.h[i])h.position.copy(V(...p.h[i])).sub(p.g.position).applyAxisAngle(UP,-p.g.rotation.y);else h.position.set(i?.55:-.55,1.1+Math.sin(performance.now()/300+i)*.05,-.3)});
  txt+=`${p.n}: ${p.hp} hp<br>`}
 $('team').innerHTML=txt}
// ================= WORLD LIFE: fires, light, NPCs, items, first-person arms, compass =================
const FL=[0,1].map(()=>{const l=new THREE.PointLight(0xff9a50,0,30,2);scene.add(l);return l});
const _m=new THREE.Matrix4(),_a=V(),_b=V(),_c=V(),_X=V(),_Y=V(),_Z=V();
const sleeveM=new THREE.MeshStandardMaterial({color:new THREE.Color(S.col).lerp(new THREE.Color(0x203040),.4),roughness:.85,flatShading:true});
const arms=[0,1].map(i=>{const sl=new THREE.Mesh(new THREE.CylinderGeometry(.045,.062,1,8),sleeveM),gl=Props.glove(0x4a3426,new THREE.Color(S.hat).getHex());gl.scale.setScalar(1.25);camera.add(sl);camera.add(gl);return{sl,gl}});
// arms reach from the shoulders to the holds; gloves face the rock and curl closed while you grip
function updateArms(hang,moving){camera.updateMatrixWorld(true);const inv=camera.matrixWorldInverse,u=hang?wallBasis()[0]:null;
 for(let i=0;i<2;i++){const{sl,gl}=arms[i],a=P.hand[i],sx=i?.25:-.25,sh=_a.set(sx,-.38,-.1);let tgt;
  if(a)tgt=_b.copy(a.pt).applyMatrix4(inv);else tgt=_b.set(sx*1.05,-.33+Math.sin(Props.time.value*(moving&&P.groundT>0?9:2)+i*2.1)*.014,-.6);
  const dir=_c.copy(tgt).sub(sh),len=Math.max(.05,dir.length());sl.position.copy(sh).addScaledVector(dir,.5);sl.scale.set(1,len,1);sl.quaternion.setFromUnitVectors(UPV,dir.multiplyScalar(1/len));
  gl.position.copy(tgt);
  if(a&&u){_Y.copy(u).transformDirection(inv);_Z.copy(a.n).transformDirection(inv);_X.crossVectors(_Y,_Z).normalize();_Z.crossVectors(_X,_Y)}else{_Y.set(i?-.12:.12,.3,-1).normalize();_X.set(1,0,0);_Z.crossVectors(_X,_Y).normalize();_X.crossVectors(_Y,_Z)}
  _m.makeBasis(_X,_Y,_Z);gl.quaternion.setFromRotationMatrix(_m);gl.userData.curl(a?1:.2+.1*Math.sin(Props.time.value*2+i))}}
function updateCompass(){const el=$('compass'),on=P.on&&P.compass>0;el.classList.toggle('hide',!on);if(!on)return;
 const dx=PX-P.p.x,dz=PZ-P.p.z,rel=Math.atan2(-dx,-dz)-P.yaw;$('needle').style.transform=`rotate(${(-rel*180/Math.PI).toFixed(1)}deg)`;$('ctext').textContent=`Summit ${Math.round(Math.hypot(dx,dz))} m away, ${Math.max(0,Math.round(PEAK-P.p.y))} m up`}
function updateWorld(dt){const cp=camera.position,T=Props.time.value;cloudM.rotation.y+=dt*.0016;
 for(const it of items){const vis=it.position.distanceToSquared(cp)<150*150;it.visible=vis;if(vis){it.rotation.y+=dt*.9;it.position.y=it.userData.base+Math.sin(T*2+it.userData.ph)*.06}}
 for(const c of CAMPS)c.visible=c.userData.c.distanceToSquared(cp)<230*230;
 for(const f of FIRES){const near=f.pos.distanceToSquared(cp)<95*95;f.sparks.visible=near;if(near){f.sparks.userData.update(dt);f.flames.forEach((m,i)=>{const s=1+Math.sin(T*14+f.ph+i*2)*.14+Math.sin(T*23+i*1.7)*.08;m.scale.set(1+(s-1)*.45,s,1+(s-1)*.45);m.rotation.y=Math.sin(T*3+i)*.25})}}
 const cand=FIRES.map(f=>({f,d:f.pos.distanceToSquared(cp)})).filter(c=>c.d<85*85).sort((x,y)=>x.d-y.d);
 const UPL=Gfx.terrainMat.uniforms.uPL.value;
 FL.forEach((l,i)=>{const c=cand[i];if(c){l.position.set(c.f.pos.x,c.f.pos.y+1.1,c.f.pos.z);l.intensity=6*(1+Math.sin(T*17+i*3)*.12+Math.sin(T*31+c.f.ph)*.08)*Math.min(1,(85-Math.sqrt(c.d))/35);UPL[i].set(l.position.x,l.position.y,l.position.z,l.intensity*.6)}else{l.intensity=0;UPL[i].set(0,-999,0,0)}});
 for(const h of NPCS){const dx=cp.x-h.g.position.x,dz=cp.z-h.g.position.z,d=Math.hypot(dx,dz);if(d>140)continue;const near=d<18;
  playAnim(h,h.mode=='wave'||near?'wave':h.mode=='camp'?'look_around':'idle');
  let ty=h.g.rotation.y;if(near)ty=Math.atan2(-dx,-dz);else if(h.fire)ty=Math.atan2(-(h.fire.x-h.g.position.x),-(h.fire.z-h.g.position.z));
  let df=ty-h.g.rotation.y;df=Math.atan2(Math.sin(df),Math.cos(df));h.g.rotation.y+=df*Math.min(1,dt*3);h.mixer.update(dt)}
 Gfx.setAlt(cp.y,PEAK)}

// ================= SIMULATION =================
const SEG={sg:$('sg'),sgap:$('sgap'),sw:$('sw'),sh:$('sh'),sc:$('sc'),si:$('si')};
// one stamina bar; hunger, cold and injury eat into its maximum from the right (like the PEAK status bar)
function updateBar(){const A={w:Math.min(25,P.inv.length*5),h:P.hu<70?(70-P.hu)/70*35:0,c:P.te<60?(60-P.te)/60*40:0,i:(100-P.hp)*.5},tot=A.w+A.h+A.c+A.i;
 if(tot>92){const f=92/tot;A.w*=f;A.h*=f;A.c*=f;A.i*=f}
 P.stMax=100-A.w-A.h-A.c-A.i;P.st=Math.min(P.st,P.stMax);
 const set=(el,w)=>{const v=Math.max(0,w);el.style.display=v>.4?'block':'none';el.style.width=v+'%'};
 set(SEG.sg,P.st);set(SEG.sgap,P.stMax-P.st);set(SEG.sw,A.w);set(SEG.sh,A.h);set(SEG.sc,A.c);set(SEG.si,A.i)}
let hintTxt='',tAcc=0,frame=0;
function update(dt){tAcc+=dt;frame++;
 const fwd=V(-Math.sin(P.yaw),0,-Math.cos(P.yaw)),right=V(Math.cos(P.yaw),0,-Math.sin(P.yaw));

 if(P.regrab>0)P.regrab-=dt;
 if(P.grip&&!P.mantle&&P.regrab<=0&&P.st>=3){if(P.hand[0]||P.hand[1])refreshHands();else if(frame%2==0)tryGrip()}
 if(!P.grip&&(P.hand[0]||P.hand[1]))P.hand=[null,null];
 if(P.hand[0]||P.hand[1])P.hangT=.3;else P.hangT-=dt;
 // mantle: climbing up with a flat ledge just ahead & below eye level -> pull yourself over it
 if(P.grip&&P.hangT>0&&!P.mantle&&keys.KeyW&&P.st>=14&&P.wn.y>-.3){let dx=-P.wn.x,dz=-P.wn.z;const L=Math.hypot(dx,dz);if(L<.25){dx=-Math.sin(P.yaw);dz=-Math.cos(P.yaw)}else{dx/=L;dz/=L}
  for(let dd=.5;dd<=2;dd+=.2){const ax=P.p.x+dx*dd,az=P.p.z+dz*dd,feet=P.p.y-EYE,lh=floorAt(ax,az,P.p.y+.4,feet-.3);
   if(lh!==null&&lh>feet+.3&&lh<feet+1.15&&sdf(ax,lh+.9,az)>.5&&sdf(ax,lh+1.7,az)>.5&&grad(ax,lh-.05,az)[1]>.85){const l2=floorAt(ax+dx*.5,az+dz*.5,lh+.6,lh-.6);
    if(l2!==null){P.mantle={t:0,f:P.p.clone(),t2:V(ax,lh+EYE+.15,az)};P.hand=[null,null];P.regrab=1.1;P.st-=14;P.v.set(0,0,0);msg('Pull up!',.8);break}}}}
 const hang=!!(P.hand[0]||P.hand[1]),two=!!(P.hand[0]&&P.hand[1]),moving=!!(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD);
 const sub=3,sdt=dt/sub;let impact=0;
 for(let s=0;s<sub;s++){
  if(P.mantle){const m=P.mantle;m.t+=sdt/.8;const k=Math.min(1,m.t),up=1-Math.pow(1-Math.min(1,k*1.5),2),fw=ss(.25,1,k);
   P.p.y=m.f.y+(m.t2.y-m.f.y)*up;P.p.x=m.f.x+(m.t2.x-m.f.x)*fw;P.p.z=m.f.z+(m.t2.z-m.f.z)*fw;if(k>=1){P.mantle=null;P.v.set(0,0,0);P.groundT=.2}continue}
  if(hang){ // surface climbing: slide over the wall in the plane of the rock, hugging it
   const[u,r]=wallBasis(),up=(keys.KeyW?1:0)-(keys.KeyS?1:0),sd=(keys.KeyD?1:0)-(keys.KeyA?1:0),k=two?1:.6,af=Math.min(1.25,Math.max(.35,1+P.wn.y*.6)),tgt=V().addScaledVector(u,up*(up>0?2.05*af:2.2)*k).addScaledVector(r,sd*1.7*Math.sqrt(af)*k);
   P.v.lerp(tgt,Math.min(1,10*sdt));P.p.addScaledVector(P.v,sdt);
   const cy=P.p.y-.3,d=sdf(P.p.x,cy,P.p.z);if(d<1.5){const n=nrm(P.p.x,cy,P.p.z);P.p.addScaledVector(n,(.58-d)*Math.min(1,14*sdt))}
   resolve(P.p,P.v);
  }else{
   const g=P.groundT>0;let mx=(keys.KeyD?1:0)-(keys.KeyA?1:0),mz=(keys.KeyW?1:0)-(keys.KeyS?1:0);if(P.tumble>0)mx=mz=0;
   let sl=1;if(g&&P.gn&&(mx||mz)){const hn=Math.hypot(P.gn.x,P.gn.z);if(hn>.02){const l0=Math.hypot(mx,mz)||1,wxn=(fwd.x*mz+right.x*mx)/l0,wzn=(fwd.z*mz+right.z*mx)/l0,upv=-(wxn*P.gn.x+wzn*P.gn.z)/hn,tn=hn/Math.max(.25,P.gn.y);sl=Math.min(1.25,Math.max(.3,1-upv*Math.min(.7,tn*.75)))}}
   const run=keys.ShiftLeft&&P.st>5&&(mx||mz),sp=(run?9:5.5)*(1-Math.min(.3,P.inv.length*.05))*sl,acc=g?28:4,len=Math.hypot(mx,mz)||1;
   const wx=(fwd.x*mz+right.x*mx)/len*sp*(mx||mz?1:0),wz=(fwd.z*mz+right.z*mx)/len*sp*(mx||mz?1:0);
   P.v.x+=(wx-P.v.x)*Math.min(1,acc*sdt);P.v.z+=(wz-P.v.z)*Math.min(1,acc*sdt);
   if(g&&keys.Space&&P.st>8&&P.tumble<=0){P.v.y=7.8;P.st-=8;P.groundT=0;thump(160,.08,.2)}
   if(run&&g)P.st-=sdt*(4+Math.max(0,1-sl)*8);
   P.v.y-=22*sdt;P.p.addScaledVector(P.v,sdt);const vy=P.v.y,hit=resolve(P.p,P.v);
   if(hit&&hit.y>.55&&P.v.y<=.5){P.groundT=.12;P.gn=hit;if(!mx&&!mz&&hit.y>.6){P.v.x=P.v.z=0}}else P.groundT-=sdt;
   if(hit&&hit.y>.4&&vy<-13)impact=Math.max(impact,-vy)}}
 if(impact){const d=(impact-13)*6;P.hp-=d;P.tumble=1.6;msg(d>45?'OUCH!':'Hard landing',2);thump(55,.3,.7)}
 if(P.tumble>0)P.tumble-=dt;if(P.rope>0)P.rope-=dt;if(P.compass>0)P.compass-=dt;
 {let nf=false;for(const f of FIRES)if(f.pos.distanceToSquared(P.p)<40){nf=true;break}
  if(nf){P.te+=(100-P.te)*dt*.6;P.hp=Math.min(100,P.hp+dt*1.5);if(!hang&&P.groundT>0)P.st=Math.min(P.stMax,P.st+dt*9);if(!msgT)msg('Resting by the fire',.1)}}
 // stamina: hanging drains, resting on solid ground recovers
 if(hang){const held=sdf(P.p.x,P.p.y-EYE-.2,P.p.z)<.3&&!moving;if(!held)P.st-=dt*(two?3.8:7)*(moving?1.4:1)*(P.rope>0?.65:1)*(1+Math.max(0,-P.wn.y)*1.6-Math.max(0,P.wn.y)*.35);if(P.st<=0){P.hand=[null,null];P.regrab=1.5;msg('Out of stamina!',2)}}else if(P.groundT>0&&!P.mantle)P.st=Math.min(P.stMax,P.st+dt*11);P.st=Math.max(0,P.st);
 // survival
 const alt=Math.max(0,P.p.y);P.hu=Math.max(0,P.hu-dt*.13);P.te+=((alt>PEAK*.88?15:alt>PEAK*.7?60:alt>PEAK*.5?25:alt>PEAK*.3?65:alt>PEAK*.1?85:100)-P.te)*dt*.08;
 const cold=P.te<25;if(P.hu>40&&!cold&&P.hp<100)P.hp=Math.min(100,P.hp+dt*.5);if(P.hu<=0||cold)P.hp-=dt*(cold?.5:1);
 if(P.hp<=0||P.p.y<-40||!isFinite(P.p.y)){msg('You fell… back to the beach.',4);respawn()}
 if(alt>PEAK-4&&!P.summit){P.summit=true;msg('SUMMIT! You made it!',6)}
 // camera & hands
 camera.position.set(P.p.x,P.p.y-(P.tumble>0?.8*Math.min(1,P.tumble):0)+(hang?Math.sin(tAcc*2)*.02:0),P.p.z);
 camera.rotation.set(P.pitch,P.yaw,P.tumble>0?Math.sin(tAcc*11)*.5*P.tumble:(hang?Math.sin(tAcc*1.7)*.015:0),'YXZ');
 updateArms(hang,moving);
 let near=null,nd=2.7;for(const it of items){const d=it.position.distanceTo(P.p);if(d<nd){nd=d;near=it}}it_near=near;
 if(near&&!msgT)msg(`E: ${near.userData.k.n}`,.1);
 if(frame%3==0){const can=!!(findGrab(0)&&!P.mantle);$('cross').style.background=can?'#7dff7d':'#fff';$('cross').style.transform=can?'scale(1.8)':'none'}
 const ht=hang?'W/S/A/D climb · Space lunge · let go of the mouse to drop':'Hold a mouse button to grab with BOTH hands · Space jump · Shift run · E use item';if(ht!==hintTxt){hintTxt=ht;$('hint').textContent=ht}
 updateBar();
 const fr=alt/PEAK,bio=fr<.1?'Shore':fr<.3?'Tropics':fr<.5?'Mesa':fr<.7?'Alpine':fr<.88?'Caldera':'Peak';$('alt').innerHTML=`${bio}<br>${Math.round(alt)} m<br><small>summit ${Math.round(PEAK)} m</small>`;$('slots').innerHTML=P.inv.slice(0,4).map((k,i)=>`<div>${i+1}<br>${k[0]}</div>`).join('');
 if(windG)windG.gain.value=S.vol*(.05+Math.min(.5,alt/300));if(msgT>0){msgT-=dt;if(msgT<=0)msgEl.textContent=''}
 {const zf=(keys.KeyZ&&P.binos)?26:75;if(Math.abs(camera.fov-zf)>.1){camera.fov+=(zf-camera.fov)*Math.min(1,dt*9);camera.updateProjectionMatrix()}}
 updateCompass();
 net(dt);updatePeers(dt)}
let it_near=null,last=performance.now();
function tick(){requestAnimationFrame(tick);const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;Gfx.time.value=now/1000;Props.time.value=now/1000;
 if(P.on)update(dt);else{updatePeers(dt);net(dt)}
 updateWorld(dt);Gfx.sky.position.copy(camera.position);Props.cull(camera);
 if(post)post.render(scene,camera,.92);else{renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.render(scene,camera)}}
function eat(){const it=it_near;if(!it)return;const k=it.userData.k;scene.remove(it);items.splice(items.indexOf(it),1);it_near=null;
 if(k.use==='crate'){for(let i=0;i<2;i++){let ki;do{ki=pickKind(Math.random)}while(KINDS[ki].use==='crate');const a=Math.random()*6.283;mkItem(ki,V(it.position.x+Math.cos(a)*1.2,it.userData.base-.55,it.position.z+Math.sin(a)*1.2))}}else k.use();
 msg(k.msg,2.4);thump(300,.1,.2)}
// ================= INPUT =================
addEventListener('keydown',e=>{keys[e.code]=1;if(!P.on)return;if(e.code=='KeyE')eat();if(e.code=='Escape'){P.on=false;show()}
 if(e.code=='Space'&&!e.repeat&&(P.hand[0]||P.hand[1])&&P.st>14)dyno()});
addEventListener('keyup',e=>keys[e.code]=0);
addEventListener('mousemove',e=>{if(!P.on)return;P.yaw-=e.movementX*.0022*S.sens;P.pitch=Math.max(-1.5,Math.min(1.5,P.pitch-e.movementY*.0022*S.sens))});
addEventListener('mousedown',e=>{if(!P.on)return;if(!document.pointerLockElement)renderer.domElement.requestPointerLock();if(e.button!=0&&e.button!=2)return;
 mb[e.button]=1;P.grip=true;if(!P.hand[0]&&!P.hand[1]&&!P.mantle&&P.st>=3&&P.regrab<=0&&!tryGrip())msg('Nothing in reach',.7)});
addEventListener('mouseup',e=>{if(e.button==0||e.button==2){mb[e.button]=0;if(!mb[0]&&!mb[2]){P.grip=false;P.hand=[null,null]}}});
addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockerror',()=>msg('Click the game view to capture the mouse',3));
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&P.on){P.on=false}show()});
function show(){const on=P.on;$('menu').classList.toggle('hide',on);['hud','alt','cross','slots','team','hint'].forEach(i=>$(i).classList.toggle('hide',!on));if(!on){P.hand=[null,null];P.grip=false;mb[0]=mb[2]=0}}
function start(){$('play').textContent='Resume';$('play').disabled=false;audio();AC.resume();P.on=true;show();renderer.domElement.requestPointerLock();sleeveM.color.set(S.col).lerp(new THREE.Color(0x203040),.4);arms.forEach(a=>a.gl.children[1].material.color.set(S.hat))}
applyGfx();camera.position.set(-58,SPAWN.y+8,SPAWN_R+10);camera.lookAt(12,PEAK*.36,0);tick();
Game.start=start;Game.applyGfx=applyGfx;Game.msg=msg;
$('play').textContent='Loading models…';$('play').disabled=true;
buildProps().then(()=>{Game.ready=true;$('play').disabled=false;$('play').textContent='Play offline'}).catch(e=>{console.error(e);Game.error=String(e&&e.message||e);banner('Some models failed to load ('+Game.error+'); starting without them.');Game.ready=true;$('play').disabled=false;$('play').textContent='Play offline'});
