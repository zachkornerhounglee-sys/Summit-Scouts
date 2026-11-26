// terrain.js - Summit Scouts terrain generator (v2: natural heightfield mountain with overhangs, ramps, buttes, arches).
// Pure numbers, no DOM or three.js. Builds: F (signed-distance grid), sdf/grad/floorAt/covered queries,
// HILLS/TIER/BIOMES tables, the spawner passes, PEAK/SURF, WORLD_HASH and MESH (positions, colours, indices).
// Needs only a daily seed. In the game seed.js defines DailySeed; standalone it falls back to a fixed seed.
const WORLD_SEED=typeof DailySeed!=='undefined'?DailySeed.seed:20260101;
// <<WORLDGEN  (pure numeric 3D rock volume: signed-distance grid, surface-nets mesh, surface sample points)
// DAILY MAP = static terraced base (a staircase of cliff bands + sloped treads, biome by altitude)
//           + 3 seeded spawner passes that attach to it (macro -> medium -> micro); pass 4 (items/camps) runs after the mesh, see main section below.
const GX0=-140,GZ0=-140,GY0=-6,NX=281,NZ=281,NY=232,NXZ=NX*NZ,TOPY=216;
const F=new Float32Array(NXZ*NY);
const ssm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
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
// is there rock straight above this point? (one ray up: caves, overhangs, shelter from weather)
// A wall the ray merely runs ALONG (a climber hugging a cliff) doesn't count: it has to be inside rock or meet the UNDERSIDE of something.
function covered(x,y,z,max=60){let t=.5;for(let i=0;i<64&&t<max;i++){const s=sdf(x,y+t,z);if(s<0)return true;if(s<.25&&grad(x,y+t,z)[1]<-.25)return true;t+=Math.max(.35,s<.25?.35:s*.85)}return false}
function edit(x0,x1,y0,y1,z0,z1,fn){const ax=Math.max(0,Math.floor(x0-GX0)),bx=Math.min(NX-1,Math.ceil(x1-GX0)),ay=Math.max(0,Math.floor(y0-GY0)),by=Math.min(NY-1,Math.ceil(y1-GY0)),az=Math.max(0,Math.floor(z0-GZ0)),bz=Math.min(NZ-1,Math.ceil(z1-GZ0));
 for(let iy=ay;iy<=by;iy++){const y=GY0+iy;for(let iz=az;iz<=bz;iz++){const z=GZ0+iz,row=NXZ*iy+NX*iz;for(let ix=ax;ix<=bx;ix++)fn(GX0+ix,y,z,row+ix)}}}
// add rock: rounded box (px,py,pz centre; hx along yaw ry, hz across it; tilt rolls it)
function slab(px,py,pz,hx,hy,hz,ry,rad,tilt=0){const c=Math.cos(ry),s=Math.sin(ry),ct=Math.cos(tilt),st=Math.sin(tilt),R=Math.sqrt(hx*hx+hz*hz)+4,ve=hy+hz*Math.abs(st)+4;
 edit(px-R,px+R,py-ve,py+ve,pz-R,pz+R,(x,y,z,i)=>{const dx=x-px,dz=z-pz,dy=y-py,l0=-dx*s+dz*c,lx=Math.abs(dx*c+dz*s)-hx+rad,lz=Math.abs(l0*ct+dy*st)-hz+rad,ly=Math.abs(-l0*st+dy*ct)-hy+rad,
  ax=lx>0?lx:0,ay=ly>0?ly:0,az=lz>0?lz:0,d=Math.sqrt(ax*ax+ay*ay+az*az)+Math.min(Math.max(lx,ly,lz),0)-rad;if(d<F[i])F[i]=d})}
function carve(x0,x1,y0,y1,z0,z1,fn){edit(x0,x1,y0,y1,z0,z1,(x,y,z,i)=>{const d=-fn(x,y,z);if(d>F[i])F[i]=d})}
function ball(px,py,pz,r){const p=r+3;carve(px-p,px+p,py-p,py+p,pz-p,pz+p,(x,y,z)=>{const dx=x-px,dy=(y-py)*1.25,dz=z-pz;return Math.sqrt(dx*dx+dy*dy+dz*dz)-r})}
function crack(px,py,pz,hx,hy,hz,ry){const c=Math.cos(ry),s=Math.sin(ry),R=Math.sqrt(hx*hx+hz*hz)+3;
 carve(px-R,px+R,py-hy-3,py+hy+3,pz-R,pz+R,(x,y,z)=>{const dx=x-px,dz=z-pz;return Math.max(Math.abs(dx*c+dz*s)-hx,Math.abs(y-py)-hy,Math.abs(-dx*s+dz*c)-hz)})}

// ---------- seeded randomness ----------
// mulberry-style integer hashing only (no Math.sin / Math.random), so every browser gets identical numbers.
function mix32(a,b){let h=Math.imul((a^0x9E3779B9)>>>0,0x85EBCA6B)^Math.imul((b+0x7F4A7C15)|0,0xC2B2AE35);h^=h>>>15;h=Math.imul(h,0x2C1B3C6D);h^=h>>>12;h=Math.imul(h,0x297A2D39);h^=h>>>15;return h>>>0}
const hs=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};
function rngFor(name,pass=0){let s=mix32(mix32(WORLD_SEED,pass*7919+1),hs(name))|0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
// counter-based: attempt j of group gh ALWAYS gets the same 10 numbers, so one borderline reject can never reshuffle the rest of the map
function U(gh,j){const u=new Array(10);let h=mix32(gh,j);for(let i=0;i<10;i++){h=mix32(h,i+77);u[i]=h/4294967296}return u}
const OX=(mix32(WORLD_SEED,101)%4093)*.731,OZ=(mix32(WORLD_SEED,102)%4093)*.731;

// ================= 1) HEIGHTFIELD MOUNTAIN =================
// Instead of perfect stacked cones, the mountain is a continuous heightfield built from four chained hills (Jungle, Desert, Alpine, Caldera).
// Every cliff band of every hill has its OWN wandering outline, height, steepness and walkable-ramp gaps (so bands merge, split and leave gullies),
// the treads slope and roll, and a 3D noise pass bulges and undercuts the faces into real overhangs. Camps get a levelled shelf.
const HILLS=[
 {name:'Jungle',R:78,n:2,w:6,tr:5,top:50,tilt:.04,ax:1.15,te:90},
 {name:'Desert',R:44,n:2,w:5,tr:3,top:100,tilt:.04,ax:1.05,off:20,te:100},
 {name:'Alpine',R:28,n:2,w:4.5,tr:2,top:150,tilt:.04,ax:1,off:9,te:25},
 {name:'Caldera',R:17,n:1,w:5,tr:0,top:186,dome:4,tilt:.03,ax:1,off:4,te:45}];
const TIER=[];
function planHills(){HILLS.forEach((H,h)=>{const prev=HILLS[h-1];H.h=h;H.A=1.2+3.2*H.R/66;
 if(!h){H.cx=0;H.cz=-8;H.psi=(U(mix32(WORLD_SEED,556),0)[0]-.5)*.3}
 else{const u=U(mix32(WORLD_SEED,555),h),ang=h===1?-1.5708+(u[0]-.5)*1.5:u[0]*6.2832;H.cx=prev.cx+Math.cos(ang)*H.off;H.cz=prev.cz+Math.sin(ang)*H.off;H.psi=(u[1]-.5)*.5}
 H.cs=Math.cos(H.psi);H.sn=Math.sin(H.psi);H.p=H.R-H.n*H.w-(H.n-1)*H.tr;H.zone=H.R-H.p;
 H.g=h?prev.top:12;const dome=H.dome||0,tot=H.top-H.g-dome-H.tilt*H.zone,u=U(mix32(WORLD_SEED,777),h);
 const wt=[];let sw=0;for(let i=0;i<H.n;i++){wt[i]=.78+.44*u[i];sw+=wt[i]}H.rise=wt.map(v=>tot*v/sw);H.rOut=wt.map((v,i)=>H.R-i*(H.w+H.tr))})}
planHills();
// height this hill adds above the ground it stands on
function hillAdd(H,x,z){const WA=2+7*H.R/90,wx=(vn(x*.012+OX+500,3+H.h,z*.012+OZ)-.5)*2*WA,wz=(vn(x*.012+OX,9+H.h,z*.012+OZ+500)-.5)*2*WA,
 dx=x+wx-H.cx,dz=z+wz-H.cz,u=dx*H.cs+dz*H.sn,v=-dx*H.sn+dz*H.cs,ax=H.ax,lobe=(vn(Math.cos(Math.atan2(v,u))*1.5+OX+H.h*13+700,H.h,Math.sin(Math.atan2(v,u))*1.5+OZ)-.5)*2,
 d=Math.sqrt(Math.sqrt(u*u*u*u/(ax*ax*ax*ax)+v*v*v*v*ax*ax*ax*ax))*(1-.1*lobe);
 if(d>H.R*1.3+H.A*2+H.w*8)return 0;let s=0,d0=0;
 for(let k=0;k<H.n;k++){const kk=k*37.1+H.h*11,
  dl=H.A*((vn(x*.028+OX+kk,H.h*5.3+k*1.7,z*.028+OZ)-.5)*2+.35*(vn(x*.09+OX+kk,k*2.3+9,z*.09+OZ)-.5)*2);if(!k)d0=dl;
  const rm=ssm(.66,.8,vn(x*.021+OX+kk+90,k*2.9+H.h*7.1+40,z*.021+OZ+55)),   // walkable ramp gap in this band
   wk=Math.min(H.w*(.75+.7*vn(x*.05+OX+kk,k+3.3,z*.05+OZ))*(1+6*rm),H.w+H.rOut[k]*.35),q=(H.rOut[k]+dl-d)/wk;
  if(q>0)s+=H.rise[k]*(q>=1?1:q*q*(3-2*q))}
 const zt=H.R+d0*.5-d;s+=H.tilt*(zt<0?0:zt>H.zone?H.zone:zt);
 if(H.dome){const t=d/H.p;if(t<1)s+=H.dome*(1-t*t)}
 return s}
function groundH(x,z){const r=Math.hypot(x,z)+((vn(x*.012+OX+200,2,z*.012+OZ+200)-.5)*26+(vn(x*.04+OX+200,5,z*.04+OZ+200)-.5)*7)*(1-ssm(30,80,z));return r>=104?4-9.5*ssm(112,134,r):4+8*ssm(104,66,r)}
function heightAt(x,z){let s=groundH(x,z);for(const H of HILLS)s+=hillAdd(H,x,z);
 const rr=Math.hypot(x,z),f=Math.min(1,Math.max(0,(s-12)/200)),beach=ssm(112,100,rr);s+=(vn(x*.045+OX+300,7,z*.045+OZ)-.5)*2*3*ssm(40,60,rr)*ssm(110,98,rr)*(1-ssm(14,40,s-12));
 return s+((vn(x*.03+OX,.5,z*.03+OZ)-.5)*2*(2.4-1.3*f)+(vn(x*.09+OX,1.5,z*.09+OZ)-.5)*2*(.9-.4*f)+(vn(x*.27+OX,2.5,z*.27+OZ)-.5)*.5)*beach}
const HM=new Float32Array(NXZ),STAMP=new Float32Array(NXZ),CAMPAT=[];
for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++)HM[ix+NX*iz]=heightAt(GX0+ix,GZ0+iz);
// camp shelves: find the flattest spot on each of the first three plateaus (near the foot of the next hill) and level it
for(let h=0;h<3;h++){const H=HILLS[h],N=HILLS[h+1];let best=null,bs=1e9;
 for(let iz=6;iz<NZ-6;iz+=3)for(let ix=6;ix<NX-6;ix+=3){const x=GX0+ix,z=GZ0+iz,c=HM[ix+NX*iz];if(Math.abs(c-H.top)>4)continue;
  const dn=Math.hypot(x-N.cx,z-N.cz);if(dn<N.R*.6)continue;let lo=c,hi=c,sum=c;
  for(let a=0;a<8;a++){const ang=a*.7854,v=HM[(ix+Math.round(Math.cos(ang)*7))+NX*(iz+Math.round(Math.sin(ang)*7))];if(v<lo)lo=v;if(v>hi)hi=v;sum+=v}
  const sc=(hi-lo)+.04*Math.abs(dn-(N.R+9));if(sc<bs){bs=sc;best={x,z,y:sum/9}}}
 if(!best)best={x:N.cx,z:N.cz+N.R+8,y:H.top};
 for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const d=Math.hypot(GX0+ix-best.x,GZ0+iz-best.z);if(d>14)continue;const w=1-ssm(9,14,d),i=ix+NX*iz;HM[i]+=(best.y-HM[i])*w;if(w>STAMP[i])STAMP[i]=w}
 H.top=best.y;H.camp=best;CAMPAT.push(best);if(HILLS[h+1])HILLS[h+1].g=best.y}
// signed field: tilted-plane distance + 3D noise that bulges, undercuts and strata-bands the cliffs; then an exact distance fix near steep faces
const CAP=10;
(function(){const nxz=NXZ,nx=NX,ox=OX,oz=OZ,noise=vn;
 for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const col=ix+nx*iz,h=HM[col],ixm=ix?ix-1:0,ixp=ix<NX-1?ix+1:ix,izm=iz?iz-1:0,izp=iz<NZ-1?iz+1:iz,
  gx=(HM[ixp+nx*iz]-HM[ixm+nx*iz])/((ixp-ixm)||1),gz=(HM[ix+nx*izp]-HM[ix+nx*izm])/((izp-izm)||1),inv=1/Math.sqrt(1+gx*gx+gz*gz),cw=ssm(.2,.7,1-inv),amp=(.18+.9*cw)*(1-STAMP[col]),x=GX0+ix,z=GZ0+iz;
  for(let iy=0;iy<NY;iy++){const y=GY0+iy;let f=(y-h)*inv;if(f>8)f=8;else if(f<-8)f=-8;
   else if(amp>.01){const af=f<0?-f:f,wt=af<2?1:af>9?0:.5+.5*Math.cos((af-2)/7*3.1416);
    f+=((1-Math.abs(2*noise(x*.06+ox,y*.06,z*.06+oz)-1)-.5)*4.4+(noise(x*.045+ox+31,y*.1,z*.045+oz+17)-.5)*2.6+(noise(x*.13,y*.13,z*.13)-.5)*1.2)*wt*amp}
   F[col+nxz*iy]=f<-8?-8:f>8?8:f}}
 // distance fix: seeds = cells next to a sign change; banded exact EDT; far cells are clamped to +-8 like before
 const N=F.length,D2=new Float32Array(N).fill(CAP*CAP),C2=CAP*CAP;
 for(let iy=0;iy<NY;iy++)for(let iz=0;iz<NZ;iz++){const row=iy*nxz+iz*nx;for(let ix=0;ix<NX;ix++){const i=row+ix,f=F[i];if(f>3||f<-3)continue;const s0=f<0;
  if(ix<NX-1&&(F[i+1]<0)!==s0){D2[i]=0;D2[i+1]=0}if(iz<NZ-1&&(F[i+nx]<0)!==s0){D2[i]=0;D2[i+nx]=0}if(iy<NY-1&&(F[i+nxz]<0)!==s0){D2[i]=0;D2[i+nxz]=0}}}
 const SEEDS=new Uint8Array(N);for(let i=0;i<N;i++)if(D2[i]===0)SEEDS[i]=1;
 // pass Y (layer by layer, cache friendly)
 const last=new Int32Array(nxz).fill(-1e6);
 for(let iy=0;iy<NY;iy++){const o=iy*nxz;for(let c=0;c<nxz;c++){if(SEEDS[o+c])last[c]=iy;const d=iy-last[c],d2=d*d;if(d2<D2[o+c])D2[o+c]=d2}}
 last.fill(1e6);
 for(let iy=NY-1;iy>=0;iy--){const o=iy*nxz;for(let c=0;c<nxz;c++){if(SEEDS[o+c])last[c]=iy;const d=last[c]-iy,d2=d*d;if(d2<D2[o+c])D2[o+c]=d2}}
 const L=Math.max(NX,NZ),v=new Int32Array(L+1),zz=new Float32Array(L+2),tmp=new Float32Array(L);
 function line(base,stride,n){let k=-1,first=-1,lastq=-1;
  for(let q=0;q<n;q++){const f=D2[base+q*stride];tmp[q]=f;if(f>=C2)continue;if(first<0)first=q;lastq=q;
   if(k<0){k=0;v[0]=q;zz[0]=-Infinity;zz[1]=Infinity;continue}
   let s;for(;;){const p=v[k];s=((f+q*q)-(tmp[p]+p*p))/(2*q-2*p);if(s<=zz[k])k--;else break}
   k++;v[k]=q;zz[k]=s;zz[k+1]=Infinity}
  if(k<0)return;const a=Math.max(0,first-CAP),b=Math.min(n-1,lastq+CAP);let j=0;
  for(let q=a;q<=b;q++){while(zz[j+1]<q)j++;const dq=q-v[j],d2=dq*dq+tmp[v[j]];D2[base+q*stride]=d2<C2?d2:C2}}
 for(let iy=0;iy<NY;iy++)for(let iz=0;iz<NZ;iz++)line(iy*nxz+iz*nx,1,NX);
 for(let iy=0;iy<NY;iy++)for(let ix=0;ix<NX;ix++)line(iy*nxz+ix,nx,NZ);
 for(let i=0;i<N;i++){if(SEEDS[i])continue;const f=F[i],af=f<0?-f:f,e=Math.sqrt(D2[i])+.3,m=af<e?af:e,mm=m>8?8:m;F[i]=f<0?-mm:mm}
})();
// ---------- spawner plumbing (surface points taken from the finished field) ----------
const STATS={macro:0,medium:0,micro:0,ruins:0},REST=[],ANCH=[[],[],[]],BDENS={Jungle:1,Desert:1.1,Alpine:1.2,Caldera:1.3};
const BIOMES=[{n:'Shore',y0:-99,te:100},...HILLS.map(H=>({n:H.name,y0:H.g-(H.h?4:1),te:H.te}))];BIOMES.forEach((b,i)=>b.y1=i<BIOMES.length-1?BIOMES[i+1].y0:999);
const biomeAt=y=>{for(let i=BIOMES.length-1;i>0;i--)if(y>=BIOMES[i].y0)return BIOMES[i];return BIOMES[0]};
const biomeIdx=y=>{for(let i=BIOMES.length-1;i>0;i--)if(y>=BIOMES[i].y0)return i-1;return -1};
function castRay(ox,oy,oz,dx,dy,dz,max){let t=.2;for(let i=0;i<90&&t<max;i++){const x=ox+dx*t,y=oy+dy*t,z=oz+dz*t,s=sdf(x,y,z);
  if(s<.08){const g=grad(x,y,z);return{x:x-g[0]*s,y:y-g[1]*s,z:z-g[2]*s,nx:g[0],ny:g[1],nz:g[2]}}t+=Math.max(.05,s*.85)}return null}
function groundAt(x,z,yHi,yLo){const y=floorAt(x,z,yHi,yLo);if(y===null)return null;const g=grad(x,y,z);return{x,y,z,nx:g[0],ny:g[1],nz:g[2]}}
const jut=(p,hx,hy,hz,rad,tilt=0,lift=0)=>{const l=Math.hypot(p.nx,p.nz)||1,nx=p.nx/l,nz=p.nz/l,off=Math.max(0,hz-1.3);slab(p.x+nx*off,p.y+lift,p.z+nz*off,hx,hy,hz,Math.atan2(-nx,nz),rad,tilt)};
const pocket=(p,r,d)=>{const l=Math.hypot(p.nx,p.nz)||1;ball(p.x-p.nx/l*d,p.y,p.z-p.nz/l*d,r)};
const onTread=p=>p.ny>.85,onCliff=p=>Math.abs(p.ny)<.5,pick=(pool,u)=>pool[Math.floor(u*pool.length)%pool.length];
// surface points of the finished macro shape (every 2 m)
const SP0=[];for(let iz=3;iz<NZ-3;iz+=2)for(let ix=3;ix<NX-3;ix+=2){const x=GX0+ix,z=GZ0+iz;if(HM[ix+NX*iz]<9)continue;
 for(let iy=NY-2;iy>=0;iy--){const i=ix+NX*iz+NXZ*iy,a=F[i],b=F[i+NXZ];if(a<0&&b>=0){const y=GY0+iy+a/(a-b),g=grad(x,y,z),bi=biomeIdx(y);if(bi<0)break;
  SP0.push({x,y,z,nx:g[0],ny:g[1],nz:g[2],b:bi,k:g[1]<.5?0:g[1]<.85?1:2});break}}}
const POOL=[0,1,2,3].map(()=>[[],[],[]]),GRID=new Map(),gk=(x,z)=>Math.floor(x/10)+','+Math.floor(z/10);
SP0.forEach(p=>{POOL[p.b][p.k].push(p);const k=gk(p.x,p.z);if(!GRID.has(k))GRID.set(k,[]);GRID.get(k).push(p)});
const nearCamp=(x,z,r)=>CAMPAT.some(c=>(c.x-x)**2+(c.z-z)**2<r*r);
const RH=new Map(),rk=(x,y,z)=>(x>>3)+','+(y>>3)+','+(z>>3);
function addRest(x,y,z,k){REST.push({x,y,z,k});const key=rk(Math.floor(x),Math.floor(y),Math.floor(z));if(!RH.has(key))RH.set(key,[]);RH.get(key).push(REST[REST.length-1])}
function nearRest(x,y,z,r){const cx=Math.floor(x)>>3,cy=Math.floor(y)>>3,cz=Math.floor(z)>>3;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){const l=RH.get((cx+a)+','+(cy+b)+','+(cz+c));if(l)for(const q of l)if((q.x-x)**2+(q.y-y)**2+(q.z-z)**2<r*r)return true}return false}
// re-find the surface at a candidate point (earlier passes may have changed it)
function snap(c,kind){if(kind==='cliff'){const l=Math.hypot(c.nx,c.nz)||1,hx=c.nx/l,hz=c.nz/l;return castRay(c.x+hx*5,c.y,c.z+hz*5,-hx,0,-hz,12)}return groundAt(c.x,c.z,c.y+6,c.y-6)}
const KIND={cliff:0,slope:1,tread:2};
// one entry: n=[jungle,desert,alpine,caldera] counts; near=true clusters 70% of attempts around the previous pass's anchors
function runPass(idx,name,entries){const anchors=idx>0?ANCH[idx-1]:[];
 for(const e of entries){const placed=[];
  for(let b=0;b<4;b++){const cnt=Math.round((e.n[b]||0)*(e.d||1));if(!cnt)continue;const gh=mix32(mix32(WORLD_SEED,idx*131+7),hs(e.id)+b*977),kind=e.kind,pool=POOL[b][KIND[kind]],apool=anchors.filter(q=>biomeIdx(q.y)===b);let made=0;
   if(!pool.length)continue;
   for(let j=0;j<cnt*(e.tries||6)&&made<cnt;j++){const u=U(gh,j);let c;
    if(e.near&&apool.length&&u[7]<.7){const q=pick(apool,u[6]),cx=Math.floor(q.x/10),cz=Math.floor(q.z/10),cand=[];
     for(let a=-1;a<=1;a++)for(let d=-1;d<=1;d++){const l=GRID.get((cx+a)+','+(cz+d));if(l)for(const s of l)if(s.k===KIND[kind]&&Math.abs(s.y-q.y)<10&&(s.x-q.x)**2+(s.z-q.z)**2<144)cand.push(s)}
     if(!cand.length)continue;c=pick(cand,u[0])}else c=pick(pool,u[0]);
    if(nearCamp(c.x,c.z,kind==='cliff'?17:Math.max(e.camp||15,17)))continue;
    const p=snap(c,kind);if(!p||!e.ok(p)||biomeIdx(p.y)!==b)continue;
    if(e.sp&&placed.some(q=>(q.x-p.x)**2+(q.y-p.y)**2+(q.z-p.z)**2<e.sp*e.sp))continue;
    e.make(p,u);placed.push(p);made++;ANCH[idx].push({x:p.x,y:p.y,z:p.z});if(e.rest!==false)addRest(p.x,p.y+.4,p.z,0);STATS[name]++}}}}
function archAt(p,u){const hx=6+u[2]*3,hy=5+u[3]*2,hz=2.6+u[4]*1.2,ry=u[5]*3.14,c=Math.cos(ry),s=Math.sin(ry),cy=p.y+hy*.35,rx=hx*.52,rr=hy*.8,R=hx+hz+4;
 slab(p.x,p.y+hy-1.5,p.z,hx,hy,hz,ry,1.8);
 carve(p.x-R,p.x+R,p.y-1,cy+rr+3,p.z-R,p.z+R,(x,y,z)=>{const dx=x-p.x,dz=z-p.z,lx=dx*c+dz*s,lz=-dx*s+dz*c,ex=lx/rx,ey=(y-cy)/rr;return Math.max((Math.sqrt(ex*ex+ey*ey)-1)*Math.min(rx,rr),Math.abs(lz)-hz-3,p.y-.2-y)})}
function blob(p,r,u){const n=2+(u[7]>.5?1:0);for(let k=0;k<n;k++){const a=u[3]*6.28+k*2.1,off=k?r*.55:0,rr=r*(k?.6+.25*u[4+k]:1);slab(p.x+Math.cos(a)*off,p.y+rr*.55,p.z+Math.sin(a)*off,rr*1.1,rr*.8,rr,u[5]*3.14+k,rr*.8)}}
const BSC=[1,.85,.7,.6],chunk=(p,u,s)=>{s*=BSC[Math.max(0,biomeIdx(p.y))];const l=Math.hypot(p.nx,p.nz)||1,nx=p.nx/l,nz=p.nz/l,off=s*.5;slab(p.x+nx*off,p.y+(u[3]-.5)*s*.7,p.z+nz*off,s*(.8+.6*u[2]),s*(.55+.5*u[3]),s*(.8+.5*u[4]),Math.atan2(-nx,nz)+(u[5]-.5)*1.2,s*.3,(u[6]-.5)*.9)};
function pillarRow(p,u){const a=u[5]*3.14,dx=Math.cos(a),dz=Math.sin(a);for(let k=-1;k<=1;k++){const x=p.x+dx*k*6.6,z=p.z+dz*k*6.6,g=floorAt(x,z,p.y+6,p.y-6);if(g===null)continue;const hy=5+U(mix32(7,k+9),Math.floor(u[6]*1000))[0]*5;slab(x,g+hy-1.3,z,2.2+u[2],hy,2.2+u[3],a+k,1)}}
// PASS 1 - MACRO: boulders, buttresses, buttes, hoodoos, arches, shards, noses and chasms that force detours
const MACRO=[
 {id:'chunkC',kind:'cliff',n:[70,45,26,12],sp:7,ok:onCliff,make:(p,u)=>chunk(p,u,5.5+u[7]*4.5)},
 {id:'chunkS',kind:'slope',n:[40,22,10,5],sp:8,camp:16,ok:p=>p.ny>.4&&p.ny<.88,make:(p,u)=>chunk(p,u,5+u[7]*4)},
 {id:'pillarRow',kind:'tread',n:[0,5,3,0],sp:22,camp:20,ok:onTread,make:pillarRow},
 {id:'bigRoof',kind:'cliff',n:[0,0,6,3],sp:16,ok:onCliff,make:(p,u)=>{jut(p,6+u[2]*2,1.3,5+u[3]*1.5,1,(u[4]-.5)*.2);pocket({x:p.x,y:p.y-3,z:p.z,nx:p.nx,nz:p.nz},3.4,2.6)}},
 {id:'boulder',kind:'tread',n:[22,14,7,2],sp:10,ok:p=>p.ny>.8,make:(p,u)=>blob(p,(biomeIdx(p.y)===0?4.5:2.8)+u[2]*2.6,u)},
 {id:'buttress',kind:'tread',n:[5,3,2,0],sp:16,ok:onTread,make:(p,u)=>{const hy=4+u[3]*6;slab(p.x,p.y+hy-1.3,p.z,5+u[2]*4,hy,4+u[4]*4,u[5]*3.14,2.4+u[6]);slab(p.x+Math.cos(u[7]*6.28)*5,p.y+hy*.6-1.3,p.z+Math.sin(u[7]*6.28)*5,3+u[8]*2,hy*.65,3,u[9]*3.14,2.2,(u[6]-.5)*.2)}},
 {id:'butte',kind:'tread',n:[0,8,0,0],sp:15,ok:onTread,make:(p,u)=>{const hy=8+u[3]*7;slab(p.x,p.y+hy-1.3,p.z,3.5+u[2]*3,hy,3+u[4]*2,u[5]*3.14,1.2)}},
 {id:'hoodoo',kind:'tread',n:[0,7,5,0],sp:9,ok:onTread,make:(p,u)=>{const hy=5+u[3]*4;slab(p.x,p.y+hy-1.3,p.z,1.4+u[2]*.8,hy,1.4+u[4]*.8,u[5]*3.14,1,(u[6]-.5)*.18)}},
 {id:'arch',kind:'tread',n:[0,3,0,0],sp:22,camp:24,ok:p=>p.ny>.9,make:archAt},
 {id:'shard',kind:'tread',n:[0,0,9,6],sp:8,ok:p=>p.ny>.8,make:(p,u)=>{const hy=6+u[3]*5;slab(p.x,p.y+hy-1.5,p.z,2+u[2]*1.5,hy,1.1+u[4]*.7,u[5]*3.14,.7,(u[6]<.5?-1:1)*(.22+u[7]*.2))}},
 {id:'nose',kind:'cliff',n:[10,8,6,3],sp:16,ok:onCliff,make:(p,u)=>jut(p,3+u[2]*2.5,5+u[3]*4,4+u[4]*3,2.2+u[5]*1.2,(u[6]-.5)*.2)},
 {id:'chasm',kind:'tread',n:[4,2,0,0],d:.8,sp:20,ok:onTread,make:(p,u)=>{const hy=3.5+u[2]*1.5;crack(p.x,p.y-hy+.8,p.z,6+u[3]*5,hy,1.4+u[4],u[5]*3.14)}}];
// PASS 2 - MEDIUM: ledges, ramps, roofs, alcoves and rock piles clustered around the macro pieces
const MEDIUM=[
 {id:'ledge',kind:'cliff',near:true,n:[10,12,9,5],sp:6,ok:onCliff,make:(p,u)=>jut(p,2.2+u[2]*2.3,1+u[3]*.5,2+u[4]*1.6,.8+u[5]*.3,u[8]>.5?(u[9]<.5?-.25:.25):0)},
 {id:'ramp',kind:'cliff',near:true,n:[3,5,3,1],sp:8,ok:onCliff,make:(p,u)=>jut(p,2.5+u[2]*1.8,1+u[3]*.3,3.5+u[4]*1.5,.85,(u[5]<.5?-1:1)*(.28+u[6]*.12))},
 {id:'roof',kind:'cliff',near:true,n:[8,6,3,1],sp:14,ok:onCliff,make:(p,u)=>{jut(p,4+u[2]*3,1+u[3]*.4,3.5+u[4]*2,.6);pocket({x:p.x,y:p.y-2.6,z:p.z,nx:p.nx,nz:p.nz},2.6+u[5],2)}},
 {id:'alcove',kind:'cliff',n:[14,9,4,2],rest:false,sp:10,ok:onCliff,make:(p,u)=>pocket(p,2.4+u[2]*1.4,1.4+u[3])},
 {id:'rockpile',kind:'tread',near:true,n:[16,9,4,1],sp:4,ok:p=>p.ny>.75,make:(p,u)=>{const r=1.3+u[2]*1.6;slab(p.x,p.y+r*.4,p.z,r,r*.7,r*1.1,u[5]*3.14,r*.7)}}];
const nub=(p,u)=>jut(p,.9+u[2]*.8,.75+u[3]*.3,1.3+u[4]*.9,.6+u[5]*.15,(u[6]-.5)*.3);
const MICRO=[{id:'nubNear',kind:'cliff',near:true,n:[30,26,13,6],sp:3.5,ok:onCliff,make:nub}];
runPass(0,'macro',MACRO);runPass(1,'medium',MEDIUM);
// fine rock noise after the big shapes (roughens boulders/buttes too), not on the camp shelves
(function(){const Fa=F,nx=NX,nxz=NXZ,ox=OX,oz=OZ,noise=vn;for(let iy=0;iy<NY;iy++){const y=GY0+iy;for(let iz=0;iz<NZ;iz++){const z=GZ0+iz,row=iy*nxz+iz*nx;for(let ix=0;ix<NX;ix++){const f=Fa[row+ix],af=f<0?-f:f;if(af<3.4){const st=STAMP[ix+nx*iz];if(st>.3)continue;const x=GX0+ix;
  Fa[row+ix]=f+((noise(x*.075+ox,y*.075,z*.075+oz)-.5)*1.6+(noise(x*.2,y*.2,z*.2)-.5)*.8+(noise(x*.5,y*.5,z*.5)-.5)*.25)*(af<2.2?1:(3.4-af)/1.2)*(1-st)}}}}})();
runPass(2,'micro',MICRO);
// PASS 3b - guarantee: every steep patch of wall gets a foothold if no rest spot is within ~7 m
{const cl=SP0.filter(p=>p.k===0),gh=mix32(WORLD_SEED,9000);const order=cl.map((p,i)=>[mix32(gh,i),i]).sort((a,b)=>a[0]-b[0]);
 for(const [h,i] of order){const c=cl[i];if(nearRest(c.x,c.y,c.z,7))continue;const p=snap(c,'cliff');if(!p||!onCliff(p))continue;if(nearRest(p.x,p.y,p.z,6))continue;
  nub(p,U(gh,i));addRest(p.x,p.y+.4,p.z,0);STATS.micro++}}
// summit spire (a lean crag so the top is a real point, not a dome)
{const H=HILLS[3],y=floorAt(H.cx,H.cz,240,150);if(y!==null)slab(H.cx,y+4.2,H.cz,1.9,5.5,1.7,.6,1.4,.12)}
// beach ruins (daily layout)
const PILL=[];function pillar(px,pz,hw,h){const py=floorAt(px,pz,24,-6);if(py===null||py<2||py>7)return;PILL.push([px,pz,hw,py+h]);STATS.ruins++;const y0=py-2,y1=py+h;
 edit(px-hw-2,px+hw+2,y0-1,y1+1,pz-hw-2,pz+hw+2,(x,y,z,i)=>{const d=Math.max(Math.abs(x-px)-hw,Math.abs(z-pz)-hw,y-y1,y0-y);if(d<F[i])F[i]=d})}
{const gh=mix32(WORLD_SEED,4242);for(let k=0;k<16;k++){const u=U(gh,k),a=u[0]*6.283,r=111+u[1]*7,cx=Math.cos(a)*r,cz=Math.sin(a)*r,n=4+Math.floor(u[2]*4),far=Math.hypot(cx,cz-120)>=16;
 for(let j=0;j<n;j++){const v=U(gh,1000+k*10+j);if(far)pillar(cx+(v[0]-.5)*9,cz+(v[1]-.5)*9,.55+v[2]*.35,1.5+v[3]*5.5)}}}
// cleanup: delete any bit of rock not connected to the ground (floating specks left by carving/noise)
(function(){const N=F.length;let solid=0;for(let i=0;i<N;i++)if(F[i]<0)solid++;const vis=new Uint8Array(N),st=new Int32Array(solid+NXZ);let sp=0;
 for(let i=0;i<NXZ;i++)if(F[i]<0){vis[i]=1;st[sp++]=i}
 while(sp){const i=st[--sp],ix=i%NX,iz=((i/NX)|0)%NZ,iy=(i/NXZ)|0;let j;
  if(ix>0&&!vis[j=i-1]&&F[j]<0){vis[j]=1;st[sp++]=j}if(ix<NX-1&&!vis[j=i+1]&&F[j]<0){vis[j]=1;st[sp++]=j}
  if(iz>0&&!vis[j=i-NX]&&F[j]<0){vis[j]=1;st[sp++]=j}if(iz<NZ-1&&!vis[j=i+NX]&&F[j]<0){vis[j]=1;st[sp++]=j}
  if(iy>0&&!vis[j=i-NXZ]&&F[j]<0){vis[j]=1;st[sp++]=j}if(iy<NY-1&&!vis[j=i+NXZ]&&F[j]<0){vis[j]=1;st[sp++]=j}}
 for(let i=0;i<N;i++)if(F[i]<0&&!vis[i])F[i]=.6})();
// summit
let PEAK=-99,PX=0,PZ=0;for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const x=GX0+ix,z=GZ0+iz;if(Math.abs(x)>50||Math.abs(z)>50)continue;
 for(let iy=NY-2;iy>=0;iy--){const i=ix+NX*iz+NXZ*iy;if(F[i]<0){const y=GY0+iy+F[i]/(F[i]-F[i+NXZ]);if(y>PEAK){PEAK=y;PX=x;PZ=z}break}}}
const SURF=[];for(let iz=1;iz<NZ-1;iz+=2)for(let ix=1;ix<NX-1;ix+=2)for(let iy=0;iy<NY-2;iy++){const i=ix+NX*iz+NXZ*iy,a=F[i],b=F[i+NXZ];
 if(a<0&&b>=0){const y=GY0+iy+a/(a-b),x=GX0+ix,z=GZ0+iz,g=grad(x,y,z);if(g[1]>.5&&sdf(x,y+2.6,z)>1)SURF.push({x,y,z,ny:g[1]})}}
const WORLD_HASH=(()=>{let h=mix32(WORLD_SEED,1);for(let i=0;i<F.length;i+=997)h=mix32(h,Math.round(F[i]*4)|0);return h.toString(16).toUpperCase().padStart(8,'0')})();
// 8) surface-nets mesh (low-poly look via flat shading) + vertex colours
const SAND=[.94,.82,.58],GRASS=[.38,.62,.27],SNOW=[.95,.97,.99];
const BPAL=[{rock:[.66,.5,.38],top:()=>[.9,.74,.5]},{rock:[.5,.48,.46],top:nz=>nz>.64?[.5,.65,.3]:[.93,.74,.45]},{rock:[.8,.47,.28],top:()=>[.92,.66,.36]},{rock:[.5,.58,.63],top:nz=>nz>.45?SNOW:[.5,.62,.66]},{rock:[.27,.2,.2],top:()=>[.36,.25,.22]}];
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
 const P=new Float32Array(pos),C=new Float32Array(pos.length),mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 for(let k=0;k<P.length;k+=3){const x=P[k],y=P[k+1],z=P[k+2],g=grad(x,y,z),ny=g[1],nz=vn(x*.13,y*.13,z*.13);
  let c=BPAL[0].rock,top=BPAL[0].top(nz);for(let b=1;b<BPAL.length;b++){const t=ssm(BIOMES[b].y0-4,BIOMES[b].y0+4,y);if(t>0){c=mix(c,BPAL[b].rock,t);top=mix(top,BPAL[b].top(nz),t)}}   // each hill has its own rock and ground colour
  c=mix(c,[.45,.38,.32],ssm(.45,.2,Math.abs(Math.sin(y*.9+nz*5)))*.35*(1-ny));          // strata streaks on cliffs
  if(ny>.72)c=mix(c,top,ssm(.72,.9,ny));
  if(y>PEAK-9&&ny>.6)c=mix(c,SNOW,ssm(PEAK-9,PEAK-3,y)*ssm(.6,.85,ny));                    // snowy summit cap
  if(y<5.2&&ny>.35)c=mix(c,SAND,ssm(.35,.6,ny)*ssm(5.2,3.4,y));
  if(y<14&&x*x+z*z>7000){for(const q of PILL){if(Math.abs(x-q[0])<q[2]+.7&&Math.abs(z-q[1])<q[2]+.7&&y<q[3]+.7){c=[.93,.9,.8];break}}}
  const j=(nz-.5)*.14+(vn(x*.8,y*.8,z*.8)-.5)*.06;C[k]=Math.min(1,Math.max(0,c[0]+j));C[k+1]=Math.min(1,Math.max(0,c[1]+j));C[k+2]=Math.min(1,Math.max(0,c[2]+j))}
 return{pos:P,col:C,idx:new Uint32Array(idx)}}
const MESH=buildMesh();
// WORLDGEN>>
