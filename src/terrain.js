// terrain.js v3 - Summit Scouts world engine. Pure numbers (no DOM / three.js): runs in the browser and in node for testing.
// buildWorld(level, variant) rebuilds the signed-distance rock volume F IN PLACE, so every query (sdf/grad/floorAt/covered) the game uses
// keeps working. A level (see levels.js) supplies: heightfield, shelves (camps/spawn), carved features, rock-pass tables, palette, atmosphere.
// Determinism: geography depends only on level.seed (GEO_SEED); rock/feature placement also mixes in `variant` (shared by the whole room).
// Integer hashing only for placement, so every browser builds the same mountain.
// <<WORLDGEN
const GX0=-140,GZ0=-140,GY0=-6,NX=281,NZ=281,NY=232,NXZ=NX*NZ,TOPY=216;
const F=new Float32Array(NXZ*NY);
const POLYC=new WeakMap();
// Walkers: value noise sampled along ONE axis with the other two fixed (exactly how the big voxel loops run). Neighbouring samples share half their lattice
// hashes, so only the hashes of a newly entered cell layer are computed. Output is bit-identical to vn(); only the work is skipped.
const HA=374761393,HB=668265263,HC=1274126177,hfin=h=>{h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295};
class WalkY{constructor(){this.yi=NaN;this.u=this.w=0;this.p00=this.p10=this.p01=this.p11=0;this.la=this.lb=this.le=this.lf=this.ua=this.ub=this.ue=this.uf=0}
 col(xs,zs){const xi=Math.floor(xs),zi=Math.floor(zs),fx=xs-xi,fz=zs-zi,X0=Math.imul(xi,HA),X1=Math.imul(xi+1,HA),Z0=Math.imul(zi,HC),Z1=Math.imul(zi+1,HC);
  this.u=fx*fx*(3-2*fx);this.w=fz*fz*(3-2*fz);this.p00=X0^Z0;this.p10=X1^Z0;this.p01=X0^Z1;this.p11=X1^Z1;this.yi=NaN}
 at(ys){const yi=Math.floor(ys),fy=ys-yi,v=fy*fy*(3-2*fy);
  if(yi!==this.yi){if(yi===this.yi+1){this.la=this.ua;this.lb=this.ub;this.le=this.ue;this.lf=this.uf}
   else{const Y=Math.imul(yi,HB);this.la=hfin(this.p00^Y);this.lb=hfin(this.p10^Y);this.le=hfin(this.p01^Y);this.lf=hfin(this.p11^Y)}
   const Y1=Math.imul(yi+1,HB);this.ua=hfin(this.p00^Y1);this.ub=hfin(this.p10^Y1);this.ue=hfin(this.p01^Y1);this.uf=hfin(this.p11^Y1);this.yi=yi}
  const u=this.u,x00=this.la+(this.lb-this.la)*u,x10=this.ua+(this.ub-this.ua)*u,x01=this.le+(this.lf-this.le)*u,x11=this.ue+(this.uf-this.ue)*u,y0=x00+(x10-x00)*v,y1=x01+(x11-x01)*v;return y0+(y1-y0)*this.w}}
class WalkX{constructor(){this.xi=NaN;this.v=this.w=0;this.q00=this.q10=this.q01=this.q11=0;this.la=this.lc=this.le=this.lg=this.ub=this.ud=this.uf=this.uh=0}
 row(ys,zs){const yi=Math.floor(ys),zi=Math.floor(zs),fy=ys-yi,fz=zs-zi,Y0=Math.imul(yi,HB),Y1=Math.imul(yi+1,HB),Z0=Math.imul(zi,HC),Z1=Math.imul(zi+1,HC);
  this.v=fy*fy*(3-2*fy);this.w=fz*fz*(3-2*fz);this.q00=Y0^Z0;this.q10=Y1^Z0;this.q01=Y0^Z1;this.q11=Y1^Z1;this.xi=NaN}
 at(xs){const xi=Math.floor(xs),fx=xs-xi,u=fx*fx*(3-2*fx);
  if(xi!==this.xi){if(xi===this.xi+1){this.la=this.ub;this.lc=this.ud;this.le=this.uf;this.lg=this.uh}
   else{const X=Math.imul(xi,HA);this.la=hfin(this.q00^X);this.lc=hfin(this.q10^X);this.le=hfin(this.q01^X);this.lg=hfin(this.q11^X)}
   const X1=Math.imul(xi+1,HA);this.ub=hfin(this.q00^X1);this.ud=hfin(this.q10^X1);this.uf=hfin(this.q01^X1);this.uh=hfin(this.q11^X1);this.xi=xi}
  const v=this.v,x00=this.la+(this.ub-this.la)*u,x10=this.lc+(this.ud-this.lc)*u,x01=this.le+(this.uf-this.le)*u,x11=this.lg+(this.uh-this.lg)*u,y0=x00+(x10-x00)*v,y1=x01+(x11-x01)*v;return y0+(y1-y0)*this.w}}
const ssm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
function hash3(x,y,z){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295}
// vn: identical output to the textbook 8x hash3 version, but the three per-axis multiplies are done once per axis (6) instead of once per corner (24).
// Value noise is ~75% of world-build time, so this is the single biggest loading-time win. (Bit-exact: the world hash must not change.)
function vn(x,y,z){const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),fx=x-xi,fy=y-yi,fz=z-zi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=fz*fz*(3-2*fz);
 const X0=Math.imul(xi,374761393),X1=Math.imul(xi+1,374761393),Y0=Math.imul(yi,668265263),Y1=Math.imul(yi+1,668265263),Z0=Math.imul(zi,1274126177),Z1=Math.imul(zi+1,1274126177);
 let h=X0^Y0^Z0;h=Math.imul(h^(h>>>13),1274126177);const a=((h^(h>>>16))>>>0)/4294967295;
 h=X1^Y0^Z0;h=Math.imul(h^(h>>>13),1274126177);const b=((h^(h>>>16))>>>0)/4294967295;
 h=X0^Y1^Z0;h=Math.imul(h^(h>>>13),1274126177);const c=((h^(h>>>16))>>>0)/4294967295;
 h=X1^Y1^Z0;h=Math.imul(h^(h>>>13),1274126177);const d=((h^(h>>>16))>>>0)/4294967295;
 h=X0^Y0^Z1;h=Math.imul(h^(h>>>13),1274126177);const e=((h^(h>>>16))>>>0)/4294967295;
 h=X1^Y0^Z1;h=Math.imul(h^(h>>>13),1274126177);const f=((h^(h>>>16))>>>0)/4294967295;
 h=X0^Y1^Z1;h=Math.imul(h^(h>>>13),1274126177);const g=((h^(h>>>16))>>>0)/4294967295;
 h=X1^Y1^Z1;h=Math.imul(h^(h>>>13),1274126177);const hh=((h^(h>>>16))>>>0)/4294967295;
 const x00=a+(b-a)*u,x10=c+(d-c)*u,x01=e+(f-e)*u,x11=g+(hh-g)*u,y0=x00+(x10-x00)*v,y1=x01+(x11-x01)*v;return y0+(y1-y0)*w}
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
 // Big blocks used to be near-perfect boxes (flat faces, sharp edges). Anything with a thickness of 2 m or more now gets rounder corners and a rough, bulging surface;
 // thin holds / ledges / planks (< 2 m) keep their exact shape so the climbing holds are unchanged.
 const mn=Math.min(hx,hy,hz);let rk=0;if(mn>=2){rad=Math.min(Math.max(rad,mn*.42),mn*.95);rk=Math.min(1.7,.2*mn+.35)}
 const nx0=px*.37+3.1,nz0=pz*.37+9.7;
 edit(px-R,px+R,py-ve,py+ve,pz-R,pz+R,(x,y,z,i)=>{const dx=x-px,dz=z-pz,dy=y-py,l0=-dx*s+dz*c,lx=Math.abs(dx*c+dz*s)-hx+rad,lz=Math.abs(l0*ct+dy*st)-hz+rad,ly=Math.abs(-l0*st+dy*ct)-hy+rad,
  ax=lx>0?lx:0,ay=ly>0?ly:0,az=lz>0?lz:0;let d=Math.sqrt(ax*ax+ay*ay+az*az)+Math.min(Math.max(lx,ly,lz),0)-rad;
  if(rk&&d<3.2&&d>-3.2)d+=((vn(x*.19+nx0,y*.19,z*.19+nz0)-.5)*1.5+(vn(x*.52+7.7,y*.52,z*.52)-.5)*.6)*rk;
  if(d<F[i])F[i]=d})}
function carve(x0,x1,y0,y1,z0,z1,fn){edit(x0,x1,y0,y1,z0,z1,(x,y,z,i)=>{const d=-fn(x,y,z);if(d>F[i])F[i]=d})}
function ball(px,py,pz,r){const p=r+3;carve(px-p,px+p,py-p,py+p,pz-p,pz+p,(x,y,z)=>{const dx=x-px,dy=(y-py)*1.25,dz=z-pz;return Math.sqrt(dx*dx+dy*dy+dz*dz)-r})}
function crack(px,py,pz,hx,hy,hz,ry){const c=Math.cos(ry),s=Math.sin(ry),R=Math.sqrt(hx*hx+hz*hz)+3;
 carve(px-R,px+R,py-hy-3,py+hy+3,pz-R,pz+R,(x,y,z)=>{const dx=x-px,dz=z-pz;return Math.max(Math.abs(dx*c+dz*s)-hx,Math.abs(y-py)-hy,Math.abs(-dx*s+dz*c)-hz)})}
// ---------- seeded randomness ----------
let WORLD_SEED=1,GEO_SEED=1,VARIANT=0,OX=0,OZ=0;
function mix32(a,b){let h=Math.imul((a^0x9E3779B9)>>>0,0x85EBCA6B)^Math.imul((b+0x7F4A7C15)|0,0xC2B2AE35);h^=h>>>15;h=Math.imul(h,0x2C1B3C6D);h^=h>>>12;h=Math.imul(h,0x297A2D39);h^=h>>>15;return h>>>0}
const hs=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};
function rngFor(name,pass=0){let s=mix32(mix32(WORLD_SEED,pass*7919+1),hs(name))|0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
// counter-based: attempt j of group gh ALWAYS gets the same 10 numbers, so one borderline reject can never reshuffle the rest of the map
function U(gh,j){const u=new Array(10);let h=mix32(gh,j);for(let i=0;i<10;i++){h=mix32(h,i+77);u[i]=h/4294967296}return u}
const VB=i=>(VARIANT>>i)&1;   // variant bit: levels use it to switch optional shortcuts/features per expedition

// ---------- landform toolkit for level authors (all return plain numbers) ----------
const W={vn,ssm,mix32,U,hash3,
 lerp:(a,b,t)=>a+(b-a)*t,clamp:(x,a,b)=>x<a?a:x>b?b:x,
 n2:(x,z,s=0,f=1)=>vn(x*f+OX,s+.5,z*f+OZ),                                   // 0..1 value noise (geography seed)
 fbm:(x,z,f,oct=3,s=0)=>{let a=.5,t=0,n=0;for(let i=0;i<oct;i++){t+=a*(vn(x*f+OX,s+i*3.7,z*f+OZ)-.5)*2;n+=a;f*=2.03;a*=.5}return t/n},   // -1..1
 ridge:(x,z,f,s=0)=>1-Math.abs(vn(x*f+OX,s+11.3,z*f+OZ)*2-1),                // 0..1, sharp crests
 smax:(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.max(a,b)+h*h*k*.25},
 // distance to segment a->b; returns [dist, t(0..1)]
 seg:(px,pz,ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1e-9;let t=((px-ax)*dx+(pz-az)*dz)/l2;t=t<0?0:t>1?1:t;const qx=ax+dx*t-px,qz=az+dz*t-pz;return[Math.sqrt(qx*qx+qz*qz),t]},
 // distance to a polyline [[x,z],...]; returns [dist, t along whole line (0..1 by length), segment index]
 // (speed: per-polyline lengths + segment bounding boxes are cached, and segments that cannot beat the best distance so far are skipped; results are bit-identical to the plain loop)
 poly:(px,pz,pts)=>{const n=pts.length;let c=POLYC.get(pts);const sg=n>1?pts[0][0]+pts[n-1][1]*3+pts[n>>1][0]*7:0;
  if(!c||c.n!==n||c.sg!==sg){const ls=[],ac=[],bb=new Float64Array(n*4);let tot=0;for(let i=0;i<n-1;i++){const l=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]);ls.push(l);ac.push(tot);tot+=l;const a=pts[i],b=pts[i+1];bb[i*4]=Math.min(a[0],b[0]);bb[i*4+1]=Math.max(a[0],b[0]);bb[i*4+2]=Math.min(a[1],b[1]);bb[i*4+3]=Math.max(a[1],b[1])}c={n,sg,ls,ac,bb,tot};POLYC.set(pts,c)}
  const {ls,ac,bb,tot}=c;let best=1e9,bt=0,bi=0;
  for(let i=0;i<n-1;i++){const o=i*4,ex=px<bb[o]?bb[o]-px:px>bb[o+1]?px-bb[o+1]:0,ez=pz<bb[o+2]?bb[o+2]-pz:pz>bb[o+3]?pz-bb[o+3]:0,lb=best+1e-6;if(ex*ex+ez*ez>lb*lb)continue;
   const a=pts[i],b=pts[i+1],ax=a[0],az=a[1],dx=b[0]-ax,dz=b[1]-az,l2=dx*dx+dz*dz||1e-9;let t=((px-ax)*dx+(pz-az)*dz)/l2;t=t<0?0:t>1?1:t;const qx=ax+dx*t-px,qz=az+dz*t-pz,d=Math.sqrt(qx*qx+qz*qz);
   if(d<best){best=d;bt=(ac[i]+t*ls[i])/tot;bi=i}}return[best,bt,bi]},
 // ridge profile: height H(t) along a polyline, falling off with distance; returns height contribution
 spur:(px,pz,pts,H0,H1,w0,w1,pw=1.2,sh=1.6)=>{const[d,t]=W.poly(px,pz,pts),H=H0+(H1-H0)*Math.pow(t,pw),w=w0+(w1-w0)*t,q=d/w;return q>=1?0:H*(1-Math.pow(q,sh))},
 // terraces: bands of treads and cliffs that wander, merge and split. period p (m), cliff share c (0..1), strength m (0..1 blend)
 terrace:(h,x,z,p,c,m,tilt=.1,s=0)=>{if(m<=.001)return h;const pp=p*(1+.35*W.fbm(x,z,.011,2,s+40)),t=(h+W.fbm(x,z,.02,2,s+50)*p*.9)/pp,fl=Math.floor(t),fr=t-fl,
   st=pp*(fl+ssm(1-c,1,fr))+tilt*pp*fr*(1-ssm(1-c,1,fr));return h+(st-h)*m},
 // flatten-to-level blend
 flat:(h,d,r0,r1,y)=>{const w=1-ssm(r0,r1,d);return h+(y-h)*w}
};

// ---------- signed field: tilted-plane distance + 3D noise that bulges/undercuts/strata-bands the cliffs; then an exact distance fix near steep faces ----------
const CAP=10;
const WALLR=1;   // strength of the extra relief on sheer walls (0 = off)
function fieldFromHM(NA,OV){const nxz=NXZ,nx=NX,ox=OX,oz=OZ,WY1=new WalkY(),WY2=new WalkY(),WY3=new WalkY(),WY4=new WalkY();
 for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const col=ix+nx*iz,h=HM[col],ixm=ix?ix-1:0,ixp=ix<NX-1?ix+1:ix,izm=iz?iz-1:0,izp=iz<NZ-1?iz+1:iz,
  gx=(HM[ixp+nx*iz]-HM[ixm+nx*iz])/((ixp-ixm)||1),gz=(HM[ix+nx*izp]-HM[ix+nx*izm])/((izp-izm)||1),inv=1/Math.sqrt(1+gx*gx+gz*gz),cw=ssm(.2,.7,1-inv),amp=(.18+.9*cw)*(1-STAMP[col])*NA,x=GX0+ix,z=GZ0+iz;
  const wl=ssm(.3,.8,1-inv)*(1-STAMP[col])*WALLR;   // 0 on gentle ground .. 1 on sheer walls: these get the extra relief below
  if(amp>.01){WY1.col(x*.06+ox,z*.06+oz);WY2.col(x*.045+ox+31,z*.045+oz+17);WY3.col(x*.13,z*.13)}
  if(wl>.01){WY4.col(x*.034+ox+57,z*.034+oz+91)}
  for(let iy=0;iy<NY;iy++){const y=GY0+iy;let f=(y-h)*inv;if(f>8)f=8;else if(f<-8)f=-8;
   else if(amp>.01){const af=f<0?-f:f,wt=af<2?1:af>9?0:.5+.5*Math.cos((af-2)/7*3.1416);
    const a2=WY2.at(y*.1);f+=((1-Math.abs(2*WY1.at(y*.06)-1)-.5)*4.4*OV+(a2-.5)*2.6+(WY3.at(y*.13)-.5)*1.2)*wt*amp
    // sheer walls: big slow bulges and grooves (30 m scale) plus rock layers that step in and out, so a cliff is a stack of ledges and a rough face, not one flat plane.
    // Layer spacing and depth wander with height and position (some bands are bare, some strongly stepped) so it doesn't look like a layer cake.
    if(wl>.01){const g=WY4.at(y*.021),ph=(y+g*16)/(4.8+g*4.2),fr=ph-Math.floor(ph),sa=1.9*Math.min(1.4,Math.max(.15,(a2-.2)*2.2));f+=((g-.5)*5.2+(fr*fr*(3-2*fr)-.5)*sa)*wt*wl}}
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
}

// ---------- per-build state (reassigned by buildWorld; main.js reads these live) ----------
const HM=new Float32Array(NXZ),STAMP=new Float32Array(NXZ);let FT=null;
let LEVEL=null,CAMPAT=[],SHELVES=[],KEEP=[],STATS={},REST=[],ANCH=[[],[],[]],BANDS=[],BIOMES=[],FEAT=[],RH=new Map(),SP0=[],POOL=[],GRID=new Map(),PILL=[],
 PEAK=-99,PX=0,PZ=0,SURF=[],WORLD_HASH='',MESH=null,SPAWNP={x:0,z:0,y:0};
const biomeAt=y=>{for(let i=BIOMES.length-1;i>0;i--)if(y>=BIOMES[i].y0)return BIOMES[i];return BIOMES[0]};
const biomeIdx=y=>{for(let i=BIOMES.length-1;i>0;i--)if(y>=BIOMES[i].y0)return i;return 0};
function castRay(ox,oy,oz,dx,dy,dz,max){let t=.2;for(let i=0;i<90&&t<max;i++){const x=ox+dx*t,y=oy+dy*t,z=oz+dz*t,s=sdf(x,y,z);
  if(s<.08){const g=grad(x,y,z);return{x:x-g[0]*s,y:y-g[1]*s,z:z-g[2]*s,nx:g[0],ny:g[1],nz:g[2]}}t+=Math.max(.05,s*.85)}return null}
function groundAt(x,z,yHi,yLo){const y=floorAt(x,z,yHi,yLo);if(y===null)return null;const g=grad(x,y,z);return{x,y,z,nx:g[0],ny:g[1],nz:g[2]}}
const jut=(p,hx,hy,hz,rad,tilt=0,lift=0)=>{const l=Math.hypot(p.nx,p.nz)||1,nx=p.nx/l,nz=p.nz/l,off=Math.max(0,hz-1.3);slab(p.x+nx*off,p.y+lift,p.z+nz*off,hx,hy,hz,Math.atan2(-nx,nz),rad,tilt)};
const pocket=(p,r,d)=>{const l=Math.hypot(p.nx,p.nz)||1;ball(p.x-p.nx/l*d,p.y,p.z-p.nz/l*d,r)};
const onTread=p=>p.ny>.85,onCliff=p=>Math.abs(p.ny)<.5,pick=(pool,u)=>pool[Math.floor(u*pool.length)%pool.length];
const KIND={cliff:0,slope:1,tread:2},rk=(x,y,z)=>(x>>3)+','+(y>>3)+','+(z>>3),gk=(x,z)=>Math.floor(x/10)+','+Math.floor(z/10);
const nearCamp=(x,z,r)=>KEEP.some(c=>(c.x-x)**2+(c.z-z)**2<(c.fixed?c.r:Math.max(r,c.r))**2);
function addRest(x,y,z,k){const r={x,y,z,k};REST.push(r);const key=rk(Math.floor(x),Math.floor(y),Math.floor(z));if(!RH.has(key))RH.set(key,[]);RH.get(key).push(r)}
function nearRest(x,y,z,r){const cx=Math.floor(x)>>3,cy=Math.floor(y)>>3,cz=Math.floor(z)>>3;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){const l=RH.get((cx+a)+','+(cy+b)+','+(cz+c));if(l)for(const q of l)if((q.x-x)**2+(q.y-y)**2+(q.z-z)**2<r*r)return true}return false}
function snap(c,kind){if(kind==='cliff'){const l=Math.hypot(c.nx,c.nz)||1,hx=c.nx/l,hz=c.nz/l;return castRay(c.x+hx*5,c.y,c.z+hz*5,-hx,0,-hz,12)}return groundAt(c.x,c.z,c.y+6,c.y-6)}
// natural caves / tunnels: a chain of carved balls with wobbling radius. pts [[x,y,z],...]
function tunnel(pts,r0,r1,wob=.25,s=0){let n=0;for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),st=Math.max(1,Math.ceil(L/1.1));
  for(let k=0;k<=st;k++){const t=k/st,tt=(i+t)/(pts.length-1),r=(r0+(r1-r0)*tt)*(1+wob*((vn(i*7.1+t*3+s,1.3,n*.31+OX)-.5)*2));ball(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,r);n++}}}
// plank/ramp: a chain of thin slabs from a to b (a sloped bridge deck that collides like the visible planks)
function plank(a,b,w=1.1,th=.8){const L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),st=Math.max(1,Math.ceil(L/.9)),yaw=Math.atan2(-(b[2]-a[2]),b[0]-a[0]);
  for(let k=0;k<=st;k++){const t=k/st;slab(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-th,a[2]+(b[2]-a[2])*t,.8,th,w/2,-yaw,.35)}}
// a column of rock (rounded pillar). x,z centre; y0 base, y1 top, r radius
function column(x,z,y0,y1,r,tilt=0){slab(x,(y0+y1)/2,z,r,(y1-y0)/2,r,0,r*.85,tilt)}
function onBridge(x,y,z,r=1.9){for(const f of FEAT){if(f.k!=='bridge')continue;const P=f.pts||[f.a,f.b];for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l2=dx*dx+dy*dy+dz*dz||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/l2)),
  qx=a[0]+dx*t-x,qy=a[1]+dy*t-y-.8,qz=a[2]+dz*t-z;if(qx*qx+qy*qy*.7+qz*qz<r*r)return true}}return false}
Object.assign(W,{onBridge,KEEPADD:k=>KEEP.push(k),tunnel,plank,column,slab,carve,ball,crack,edit,castRay,groundAt,floorAt,sdf,grad,jut,pocket,pillar:null,snap,addRest,nearRest,biomeIdx,SP:()=>SP0,feat:f=>FEAT.push(f)});

// ---------- PASS LIBRARY: every entry is reusable by any level; a level lists {id, n:[per band counts], ...overrides} ----------
const BSC=[1,.85,.7,.6,.5,.5];
const chunk=(p,u,s)=>{s*=BSC[Math.min(5,biomeIdx(p.y))];const l=Math.hypot(p.nx,p.nz)||1,nx=p.nx/l,nz=p.nz/l,off=s*.5;slab(p.x+nx*off,p.y+(u[3]-.5)*s*.7,p.z+nz*off,s*(.8+.6*u[2]),s*(.55+.5*u[3]),s*(.8+.5*u[4]),Math.atan2(-nx,nz)+(u[5]-.5)*1.2,s*.3,(u[6]-.5)*.9)};
function blob(p,r,u){const n=2+(u[7]>.5?1:0);for(let k=0;k<n;k++){const a=u[3]*6.28+k*2.1,off=k?r*.55:0,rr=r*(k?.6+.25*u[4+k]:1);slab(p.x+Math.cos(a)*off,p.y+rr*.55,p.z+Math.sin(a)*off,rr*1.1,rr*.8,rr,u[5]*3.14+k,rr*.8)}}
function pillarRow(p,u){const a=u[5]*3.14,dx=Math.cos(a),dz=Math.sin(a);for(let k=-1;k<=1;k++){const x=p.x+dx*k*6.6,z=p.z+dz*k*6.6,g=floorAt(x,z,p.y+6,p.y-6);if(g===null)continue;const hy=5+U(mix32(7,k+9),Math.floor(u[6]*1000))[0]*5;slab(x,g+hy-1.3,z,2.2+u[2],hy,2.2+u[3],a+k,1)}}
function archAt(p,u,sc=1){const hx=(6+u[2]*3)*sc,hy=(5+u[3]*2)*sc,hz=(2.6+u[4]*1.2)*Math.max(1,sc*.8),ry=u[5]*3.14,c=Math.cos(ry),s=Math.sin(ry),cy=p.y+hy*.35,rx=hx*.52,rr=hy*.8,R=hx+hz+4;
 slab(p.x,p.y+hy-1.5,p.z,hx,hy,hz,ry,1.8);
 carve(p.x-R,p.x+R,p.y-1,cy+rr+3,p.z-R,p.z+R,(x,y,z)=>{const dx=x-p.x,dz=z-p.z,lx=dx*c+dz*s,lz=-dx*s+dz*c,ex=lx/rx,ey=(y-cy)/rr;return Math.max((Math.sqrt(ex*ex+ey*ey)-1)*Math.min(rx,rr),Math.abs(lz)-hz-3,p.y-.2-y)});FEAT.push({k:'arch',x:p.x,y:p.y+hy*1.4,z:p.z})}
const LIB={
 chunkC:{kind:'cliff',sp:7,ok:onCliff,make:(p,u)=>chunk(p,u,5.5+u[7]*4.5)},
 chunkS:{kind:'slope',sp:8,camp:16,ok:p=>p.ny>.4&&p.ny<.88,make:(p,u)=>chunk(p,u,5+u[7]*4)},
 pillarRow:{kind:'tread',sp:22,camp:20,ok:onTread,make:pillarRow},
 bigRoof:{kind:'cliff',sp:16,ok:onCliff,make:(p,u)=>{jut(p,6+u[2]*2,1.3,5+u[3]*1.5,1,(u[4]-.5)*.2);pocket({x:p.x,y:p.y-3,z:p.z,nx:p.nx,nz:p.nz},3.4,2.6)}},
 boulder:{kind:'tread',sp:10,ok:p=>p.ny>.8,make:(p,u)=>blob(p,(p.y<14?4.5:2.8)+u[2]*2.6,u)},
 buttress:{kind:'tread',sp:16,ok:onTread,make:(p,u)=>{const hy=4+u[3]*6;slab(p.x,p.y+hy-1.3,p.z,5+u[2]*4,hy,4+u[4]*4,u[5]*3.14,2.4+u[6]);slab(p.x+Math.cos(u[7]*6.28)*5,p.y+hy*.6-1.3,p.z+Math.sin(u[7]*6.28)*5,3+u[8]*2,hy*.65,3,u[9]*3.14,2.2,(u[6]-.5)*.2)}},
 butte:{kind:'tread',sp:15,ok:onTread,make:(p,u)=>{const hy=8+u[3]*7;slab(p.x,p.y+hy-1.3,p.z,3.5+u[2]*3,hy,3+u[4]*2,u[5]*3.14,1.2)}},
 hoodoo:{kind:'tread',sp:9,ok:onTread,make:(p,u)=>{const hy=5+u[3]*4;slab(p.x,p.y+hy-1.3,p.z,1.4+u[2]*.8,hy,1.4+u[4]*.8,u[5]*3.14,1,(u[6]-.5)*.18)}},
 arch:{kind:'tread',sp:22,camp:24,ok:p=>p.ny>.9,make:archAt},
 bigArch:{kind:'tread',sp:34,camp:30,ok:p=>p.ny>.9,make:(p,u)=>archAt(p,u,1.9)},
 shard:{kind:'tread',sp:8,ok:p=>p.ny>.8,make:(p,u)=>{const hy=6+u[3]*5;slab(p.x,p.y+hy-1.5,p.z,2+u[2]*1.5,hy,1.1+u[4]*.7,u[5]*3.14,.7,(u[6]<.5?-1:1)*(.22+u[7]*.2))}},
 spire:{kind:'tread',sp:20,camp:20,ok:onTread,make:(p,u)=>{const hy=12+u[3]*16,r=1.6+u[2]*1.4;slab(p.x,p.y+hy-1.5,p.z,r,hy,r*(.8+u[4]*.4),u[5]*3.14,r*.9,(u[6]-.5)*.12)}},
 nose:{kind:'cliff',sp:16,ok:onCliff,make:(p,u)=>jut(p,3+u[2]*2.5,5+u[3]*4,4+u[4]*3,2.2+u[5]*1.2,(u[6]-.5)*.2)},
 chasm:{kind:'tread',d:.8,sp:20,ok:onTread,make:(p,u)=>{const hy=3.5+u[2]*1.5;crack(p.x,p.y-hy+.8,p.z,6+u[3]*5,hy,1.4+u[4],u[5]*3.14)}},
 crevasse:{kind:'tread',sp:26,camp:20,ok:p=>p.ny>.8,make:(p,u)=>{const hy=7+u[2]*6;crack(p.x,p.y-hy+1,p.z,10+u[3]*14,hy,.9+u[4]*.9,u[5]*3.14)}},
 columns:{kind:'tread',sp:12,ok:onTread,make:(p,u)=>{const n=5+Math.floor(u[2]*5);for(let k=0;k<n;k++){const a=k*2.4+u[3]*6,d=k?1.6+k*.55:0,x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d,g=floorAt(x,z,p.y+8,p.y-8);if(g===null)continue;const h=3+u[(k%8)+1]*9+(n-k)*.9;column(x,z,g-1.5,g+h,1+u[(k+3)%10]*.8)}}},
 ledge:{kind:'cliff',near:true,sp:6,ok:onCliff,make:(p,u)=>jut(p,2.2+u[2]*2.3,1+u[3]*.5,2+u[4]*1.6,.8+u[5]*.3,u[8]>.5?(u[9]<.5?-.25:.25):0)},
 ledgeRun:{kind:'cliff',sp:13,ok:onCliff,make:(p,u)=>jut(p,8+u[2]*8,.75+u[3]*.3,1.6+u[4]*.8,.6,(u[5]-.5)*.1)},
 ramp:{kind:'cliff',near:true,sp:8,ok:onCliff,make:(p,u)=>jut(p,2.5+u[2]*1.8,1+u[3]*.3,3.5+u[4]*1.5,.85,(u[5]<.5?-1:1)*(.28+u[6]*.12))},
 roof:{kind:'cliff',near:true,sp:14,ok:onCliff,make:(p,u)=>{jut(p,4+u[2]*3,1+u[3]*.4,3.5+u[4]*2,.6);pocket({x:p.x,y:p.y-2.6,z:p.z,nx:p.nx,nz:p.nz},2.6+u[5],2)}},
 alcove:{kind:'cliff',rest:false,sp:10,ok:onCliff,make:(p,u)=>pocket(p,2.4+u[2]*1.4,1.4+u[3])},
 rockpile:{kind:'tread',near:true,sp:4,ok:p=>p.ny>.75,make:(p,u)=>{const r=1.3+u[2]*1.6;slab(p.x,p.y+r*.4,p.z,r,r*.7,r*1.1,u[5]*3.14,r*.7)}},
 nubNear:{kind:'cliff',near:true,sp:3.5,ok:onCliff,make:(p,u)=>nub(p,u)}};
const nub=(p,u)=>jut(p,.9+u[2]*.8,.75+u[3]*.3,1.3+u[4]*.9,.6+u[5]*.15,(u[6]-.5)*.3);
W.LIB=LIB;
const hAt=(x,z)=>{const ix=Math.round(x-GX0),iz=Math.round(z-GZ0);return ix<0||iz<0||ix>=NX||iz>=NZ?0:HM[ix+NX*iz]};
// collectible "scout badge" resting on the floor near (x,z)
function badge(x,z,yHi,yLo,note){const y=floorAt(x,z,yHi,yLo);if(y===null)return false;FEAT.push({k:'badge',x,y:y+.9,z,note:note||''});return true}
// natural caves bored into cliff faces: entrance -> bending passage -> chamber (holds a badge) -> chimney that breaks out above (so every cave is a through-route).
function caves(n,o={}){const gh=mix32(WORLD_SEED,hs('caves'+(o.id||''))),pool=SP0.filter(p=>p.k===0&&p.y>=(o.y0||15)&&p.y<=(o.y1||190)&&(!o.ok||o.ok(p))),placed=[];let made=0;
 for(let j=0;j<n*60&&made<n&&pool.length;j++){const u=U(gh,j),c=pick(pool,u[0]);if(nearCamp(c.x,c.z,10))continue;if(placed.some(q=>(q.x-c.x)**2+(q.y-c.y)**2+(q.z-c.z)**2<(o.sp||34)**2))continue;
  const p=snap(c,'cliff');if(!p||!onCliff(p))continue;const l=Math.hypot(p.nx,p.nz)||1,dx=-p.nx/l,dz=-p.nz/l,len=(o.len||18)+u[2]*10,r=(o.r||2.3)+u[3]*.7,bend=(u[4]-.5)*1.4;
  let ang=Math.atan2(dz,dx),x=p.x,y=p.y+.4,z=p.z;const pts=[[p.x-dx*1.5,p.y+.3,p.z-dz*1.5],[x,y,z]];
  for(let k=1;k<=4;k++){ang+=bend*.25;x+=Math.cos(ang)*len/4;z+=Math.sin(ang)*len/4;y+=.3;pts.push([x,y,z])}
  let top=null;for(let yy=y+r*2.4;yy<y+r*2.4+40;yy+=1){if(sdf(x,yy,z)>3.2){top=yy;break}}
  if(top===null||top-y>(o.maxShaft||26))continue;
  tunnel(pts,r,r*1.25,.22,j);ball(x,y+1,z,r*2.3);for(let cy=y+2;cy<top;cy+=1.3)ball(x,cy,z,r*.92);
  placed.push(p);made++;FEAT.push({k:'cave',x:p.x,y:p.y,z:p.z,ex:x,ey:y,ez:z,tx:x,ty:top,tz:z,r});
  if(o.badge!==false)badge(x,z,y+2.5,y-4,'cave');}
 return made}
Object.assign(W,{hAt,badge,caves,HM});
// hidden badges on remote cliff ledges (picked from the rest-spot list, spaced apart)
function ledgeBadges(n,y0,y1,sp=45,id='lb'){const gh=mix32(WORLD_SEED,hs(id)),pool=REST.filter(r=>r.y>=y0&&r.y<=y1),got=[];let made=0;
 for(let j=0;j<n*50&&made<n&&pool.length;j++){const r=pick(pool,U(gh,j)[0]);if(got.some(q=>(q.x-r.x)**2+(q.y-r.y)**2+(q.z-r.z)**2<sp*sp))continue;if(badge(r.x,r.z,r.y+1.2,r.y-1.2,'ledge')){got.push(r);made++}}return made}
Object.assign(W,{ledgeBadges});
// waterfalls (or ice-falls / lava-falls: the level decides how they look): trace a real cliff face from its lip down to the base. FEAT {k:'fall',pts,pool,w}
function falls(n,o={}){const gh=mix32(WORLD_SEED,hs('falls'+(o.id||''))),pool=SP0.filter(p=>p.k===0&&p.y>=(o.y0||30)&&p.y<=(o.y1||170)&&(!o.ok||o.ok(p))),out=[];let made=0;
 for(let j=0;j<n*120&&made<n&&pool.length;j++){const u=U(gh,j),c=pick(pool,u[0]);if(nearCamp(c.x,c.z,8))continue;if(out.some(q=>(q.x-c.x)**2+(q.z-c.z)**2<(o.sp||44)**2))continue;
  const p=snap(c,'cliff');if(!p||!onCliff(p))continue;const l=Math.hypot(p.nx,p.nz)||1,nx=p.nx/l,nz=p.nz/l;let lip=null;
  for(let s=0;s<90;s++){const yy=p.y+s*.7,h=castRay(p.x+nx*4,yy,p.z+nz*4,-nx,0,-nz,10);if(!h){break}if(h.ny>.5){lip=h;break}}
  if(!lip)continue;const wall=[];let bottom=null;
  for(let s=0;s<130;s++){const yy=lip.y-.4-s*.7,h=castRay(lip.x+nx*3.5,yy,lip.z+nz*3.5,-nx,0,-nz,9);if(!h){break}
   if(h.ny>.72&&s>2){bottom=h;break}wall.push([h.x+h.nx*.35,h.y,h.z+h.nz*.35])}
  if(!bottom||lip.y-bottom.y<(o.minDrop||16))continue;
  const up=[];for(let k=3;k>=1;k--){const x=lip.x-nx*k*2.2,z=lip.z-nz*k*2.2,f=floorAt(x,z,lip.y+5,lip.y-5);up.push([x,f===null?lip.y:f+.1,z])}
  const pts=up.concat([[lip.x,lip.y+.1,lip.z]],wall,[[bottom.x+nx*.8,bottom.y+.1,bottom.z+nz*.8]]);
  out.push(p);made++;FEAT.push({k:'fall',pts,pool:[bottom.x+nx*2.5,bottom.y,bottom.z+nz*2.5],w:o.w||2.8,drop:lip.y-bottom.y,kind:o.kind||'water'})}
 return made}
function near(kind,x,y,z,r){for(const f of FEAT){if(f.k!==kind)continue;const fx=f.x!==undefined?f.x:f.pts[0][0],fy=f.y!==undefined?f.y:f.pts[0][1],fz=f.z!==undefined?f.z:f.pts[0][2];if((fx-x)**2+(fy-y)**2+(fz-z)**2<r*r)return true}return false}
Object.assign(W,{falls,near});



// ---------- rock passes ----------
const resolvePass=list=>(list||[]).map(e=>Object.assign({},LIB[e.id]||{},e));
function runPass(idx,name,entries){const anchors=idx>0?ANCH[idx-1]:[],B=BANDS.length;
 for(const e of entries){const placed=[];
  for(let b=0;b<B;b++){const cnt=Math.round((e.n[b]||0)*(e.d||1));if(!cnt)continue;const gh=mix32(mix32(WORLD_SEED,idx*131+7),hs(e.id)+b*977),kind=e.kind,pool=POOL[b][KIND[kind]],apool=anchors.filter(q=>biomeIdx(q.y)===b);let made=0;
   if(!pool.length)continue;
   for(let j=0;j<cnt*(e.tries||6)&&made<cnt;j++){const u=U(gh,j);let c;
    if(e.near&&apool.length&&u[7]<.7){const q=pick(apool,u[6]),cx=Math.floor(q.x/10),cz=Math.floor(q.z/10),cand=[];
     for(let a=-1;a<=1;a++)for(let d=-1;d<=1;d++){const l=GRID.get((cx+a)+','+(cz+d));if(l)for(const s of l)if(s.k===KIND[kind]&&Math.abs(s.y-q.y)<10&&(s.x-q.x)**2+(s.z-q.z)**2<144)cand.push(s)}
     if(!cand.length)continue;c=pick(cand,u[0])}else c=pick(pool,u[0]);
    if(nearCamp(c.x,c.z,kind==='cliff'?17:Math.max(e.camp||15,17)))continue;
    if(e.zone&&!e.zone(c))continue;
    const p=snap(c,kind);if(!p||!e.ok(p)||biomeIdx(p.y)!==b||p.y>(e.maxY||(e.kind==='tread'?170:192)))continue;
    if(e.sp&&placed.some(q=>(q.x-p.x)**2+(q.y-p.y)**2+(q.z-p.z)**2<e.sp*e.sp))continue;
    e.make(p,u);placed.push(p);made++;ANCH[idx].push({x:p.x,y:p.y,z:p.z});if(e.rest!==false)addRest(p.x,p.y+.4,p.z,0);STATS[name]++}}}}

// ================= BUILD A LEVEL =================
function buildWorld(L,variant=0){
 LEVEL=L;VARIANT=variant|0;GEO_SEED=L.seed|0;WORLD_SEED=mix32(GEO_SEED,VARIANT+1);OX=(mix32(GEO_SEED,101)%4093)*.731;OZ=(mix32(GEO_SEED,102)%4093)*.731;
 if(L.init)L.init(W);
 F.fill(8);STAMP.fill(0);REST=[];ANCH=[[],[],[]];RH=new Map();FEAT=[];PILL=[];STATS={macro:0,medium:0,micro:0};CAMPAT=[];KEEP=[];SHELVES=[];
 BANDS=L.bands;BIOMES=BANDS.map((b,i)=>Object.assign({},b,{y0:i?b.y0:-99}));BIOMES.forEach((b,i)=>b.y1=i<BIOMES.length-1?BIOMES[i+1].y0:999);
 // 1) heightfield (the level's own geography)
 for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++)HM[ix+NX*iz]=L.height(GX0+ix,GZ0+iz);
 if(L.fixHM)L.fixHM(HM,W);
 {const cp=L.cap||196;for(let i=0;i<NXZ;i++){const h=HM[i];if(h>cp)HM[i]=cp+12*Math.tanh((h-cp)/12)}}   // soft ceiling: the grid tops out at y=226
 // 1b) flat top (levels 1-5): shave the summit mass to a broad plateau; the final fire sits in its middle. Level 6 keeps a real peak.
 FT=null;if(L.flatTop){const sr=L.summit.r||30,list=[];for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const x=GX0+ix,z=GZ0+iz;if(Math.abs(x-L.summit.x)<=sr&&Math.abs(z-L.summit.z)<=sr)list.push(HM[ix+NX*iz])}
  list.sort((a,b)=>b-a);const topY=list[Math.min(list.length-1,L.flatTop.area||1500)];let sx=0,sz=0,c=0;
  for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const i=ix+NX*iz;if(HM[i]>topY){HM[i]=topY+(vn((GX0+ix)*.2+OX,3.3,(GZ0+iz)*.2+OZ)-.5)*.5;}
   if(HM[i]>=topY-.6){STAMP[i]=1;const x=GX0+ix,z=GZ0+iz;if(Math.abs(x-L.summit.x)<=sr&&Math.abs(z-L.summit.z)<=sr){sx+=x;sz+=z;c++}}}
  FT={y:topY,x:sx/c,z:sz/c};KEEP.push({x:FT.x,z:FT.z,r:Math.sqrt((L.flatTop.area||1500)/Math.PI)+6,fixed:true})}
 // 2) shelves: levelled spots for the spawn and camps (the flattest-looking terrain is made, not hoped for)
 for(const s0 of L.shelves||[]){const s=Object.assign({r:13},s0),r=s.r;
  if(s.y==null){let sum=0,n=0;for(let a=0;a<9;a++){const ang=a*.698,d=a?r*.5:0,x=s.x+Math.cos(ang)*d,z=s.z+Math.sin(ang)*d,ix=Math.round(x-GX0),iz=Math.round(z-GZ0);if(ix>=0&&ix<NX&&iz>=0&&iz<NZ){sum+=HM[ix+NX*iz];n++}}s.y=n?sum/n:0}
  for(let iz=Math.max(0,Math.floor(s.z-GZ0-r-1));iz<=Math.min(NZ-1,Math.ceil(s.z-GZ0+r+1));iz++)for(let ix=Math.max(0,Math.floor(s.x-GX0-r-1));ix<=Math.min(NX-1,Math.ceil(s.x-GX0+r+1));ix++){const d=Math.hypot(GX0+ix-s.x,GZ0+iz-s.z);if(d>r)continue;const w=1-ssm(r*.62,r,d),i=ix+NX*iz;HM[i]+=(s.y-HM[i])*w;if(w>STAMP[i])STAMP[i]=w}
  SHELVES.push(s);KEEP.push({x:s.x,z:s.z,r:s.keep||(s.camp?17:12)});if(s.camp)CAMPAT.push(s)}
 // 3) signed field with overhang noise, exact distance fix
 fieldFromHM((L.noise&&L.noise.amp)||1,(L.noise&&L.noise.ovh)||1);
 // 4) authored features: caves, arches, tunnels, chasms, bridges ... (level.carve)
 if(L.carve)L.carve(W);
 // 5) passes
 SP0=[];POOL=BANDS.map(()=>[[],[],[]]);GRID=new Map();const pmy=L.passMinY==null?9:L.passMinY;
 for(let iz=3;iz<NZ-3;iz+=2)for(let ix=3;ix<NX-3;ix+=2){const x=GX0+ix,z=GZ0+iz;if(HM[ix+NX*iz]<pmy)continue;
  for(let iy=NY-2;iy>=0;iy--){const i=ix+NX*iz+NXZ*iy,a=F[i],b=F[i+NXZ];if(a<0&&b>=0){const y=GY0+iy+a/(a-b),g=grad(x,y,z),bi=biomeIdx(y);
   SP0.push({x,y,z,nx:g[0],ny:g[1],nz:g[2],b:bi,k:g[1]<.5?0:g[1]<.85?1:2});break}}}
 // wall faces: horizontal crossings anywhere in the volume (the column scan above only sees the top-most surface, so sheer walls were almost invisible to it)
 for(let iy=2;iy<NY-2;iy+=3){const y=GY0+iy;if(y<pmy)continue;for(let iz=3;iz<NZ-3;iz+=2)for(let ix=3;ix<NX-3;ix+=2){const i=ix+NX*iz+NXZ*iy,a=F[i];
  for(let ax=0;ax<2;ax++){const b=F[i+(ax?NX:1)];if((a<0)===(b<0))continue;const t=a/(a-b),x=GX0+ix+(ax?0:t),z=GZ0+iz+(ax?t:0),g=grad(x,y,z);if(Math.abs(g[1])<.5&&sdf(x+g[0]*1.8,y,z+g[2]*1.8)>1.2)SP0.push({x,y,z,nx:g[0],ny:g[1],nz:g[2],b:biomeIdx(y),k:0,face:true})}}}
 SP0.forEach(p=>{POOL[p.b][p.k].push(p);const k=gk(p.x,p.z);if(!GRID.has(k))GRID.set(k,[]);GRID.get(k).push(p)});
 runPass(0,'macro',resolvePass(L.macro));runPass(1,'medium',resolvePass(L.medium));
 // fine rock noise after the big shapes (roughens boulders/buttes too), not on the shelves
 {const Fa=F,nx=NX,nxz=NXZ,ox=OX,oz=OZ,WX1=new WalkX(),WX2=new WalkX(),WX3=new WalkX(),rg=(L.noise&&L.noise.rough)||1;for(let iy=0;iy<NY;iy++){const y=GY0+iy;for(let iz=0;iz<NZ;iz++){const z=GZ0+iz,row=iy*nxz+iz*nx;WX1.row(y*.075,z*.075+oz);WX2.row(y*.2,z*.2);WX3.row(y*.5,z*.5);for(let ix=0;ix<NX;ix++){const f=Fa[row+ix],af=f<0?-f:f;if(af<3.4){const st=STAMP[ix+nx*iz];if(st>.3)continue;const x=GX0+ix;
   Fa[row+ix]=f+((WX1.at(x*.075+ox)-.5)*1.6+(WX2.at(x*.2)-.5)*.8+(WX3.at(x*.5)-.5)*.25)*rg*(af<2.2?1:(3.4-af)/1.2)*(1-st)}}}}}
 runPass(2,'micro',resolvePass(L.micro));
 // guarantee: every steep patch of wall gets a foothold if no rest spot is within ~7 m
 {const cl=SP0.filter(p=>p.k===0),gh=mix32(WORLD_SEED,9000),order=cl.map((p,i)=>[mix32(gh,i),i]).sort((a,b)=>a[0]-b[0]);
  for(const [h,i] of order){const c=cl[i];if(nearRest(c.x,c.y,c.z,L.restGap||7))continue;const p=snap(c,'cliff');if(!p||!onCliff(p))continue;if(nearRest(p.x,p.y,p.z,6))continue;
   nub(p,U(gh,i));addRest(p.x,p.y+.4,p.z,0);STATS.micro++}}
 // 6) post features (summit crown, extra bridges...) then cleanup of floating specks
 if(L.post)L.post(W);
 {const N=F.length;let solid=0;for(let i=0;i<N;i++)if(F[i]<0)solid++;const vis=new Uint8Array(N),st=new Int32Array(solid+NXZ);let sp=0;
  for(let i=0;i<NXZ;i++)if(F[i]<0){vis[i]=1;st[sp++]=i}
  while(sp){const i=st[--sp],ix=i%NX,iz=((i/NX)|0)%NZ,iy=(i/NXZ)|0;let j;
   if(ix>0&&!vis[j=i-1]&&F[j]<0){vis[j]=1;st[sp++]=j}if(ix<NX-1&&!vis[j=i+1]&&F[j]<0){vis[j]=1;st[sp++]=j}
   if(iz>0&&!vis[j=i-NX]&&F[j]<0){vis[j]=1;st[sp++]=j}if(iz<NZ-1&&!vis[j=i+NX]&&F[j]<0){vis[j]=1;st[sp++]=j}
   if(iy>0&&!vis[j=i-NXZ]&&F[j]<0){vis[j]=1;st[sp++]=j}if(iy<NY-1&&!vis[j=i+NXZ]&&F[j]<0){vis[j]=1;st[sp++]=j}}
  for(let i=0;i<N;i++)if(F[i]<0&&!vis[i])F[i]=.6}
 // summit ledge: a wide platform tucked against the top crag, where the final campfire goes
 if(FT){const fy=floorAt(FT.x,FT.z,TOPY,GY0);if(fy!==null)FEAT.push({k:'summitfire',x:FT.x,y:fy,z:FT.z})}
 else {let ty=-99,tx=L.summit.x,tz=L.summit.z;const sr=L.summit.r||30;for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const x=GX0+ix,z=GZ0+iz;if(Math.abs(x-L.summit.x)>sr||Math.abs(z-L.summit.z)>sr)continue;
   for(let iy=NY-2;iy>=0;iy--){const i=ix+NX*iz+NXZ*iy;if(F[i]<0){const y=GY0+iy;if(y>ty){ty=y;tx=x;tz=z}break}}}
  for(let a=0;a<12&&ty>0;a++){const an=a*.5236+.3,dx=Math.cos(an),dz=Math.sin(an);if(sdf(tx+dx*6.5,ty-1.5,tz+dz*6.5)>3&&sdf(tx+dx*3.5,ty+1.5,tz+dz*3.5)>1.5){
    slab(tx+dx*4.3,ty-3.4,tz+dz*4.3,3.5,.9,3.5,an,.8);addRest(tx+dx*4.3,ty-2.3,tz+dz*4.3,0);FEAT.push({k:'summitfire',x:tx+dx*4.6,y:ty-2.4,z:tz+dz*4.6});break}}}
 // 7) summit, surface samples, hash
 PEAK=-99;const SX=FT?FT.x:L.summit.x,SZ=FT?FT.z:L.summit.z;PX=SX;PZ=SZ;{const sr=FT?14:(L.summit.r||30);for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){const x=GX0+ix,z=GZ0+iz;if(Math.abs(x-SX)>sr||Math.abs(z-SZ)>sr)continue;
  for(let iy=NY-2;iy>=0;iy--){const i=ix+NX*iz+NXZ*iy;if(F[i]<0){const y=GY0+iy+Math.max(0,Math.min(1,F[i]/(F[i]-F[i+NXZ])));if(y>PEAK){PEAK=y;PX=x;PZ=z}break}}}}
 SURF=[];for(let iz=1;iz<NZ-1;iz+=2)for(let ix=1;ix<NX-1;ix+=2)for(let iy=0;iy<NY-2;iy++){const i=ix+NX*iz+NXZ*iy,a=F[i],b=F[i+NXZ];
  if(a<0&&b>=0){const y=GY0+iy+a/(a-b),x=GX0+ix,z=GZ0+iz,g=grad(x,y,z);if(g[1]>.5&&sdf(x,y+2.6,z)>1)SURF.push({x,y,z,ny:g[1]})}}
 {const sp=L.spawn,y=floorAt(sp.x,sp.z,TOPY,GY0);SPAWNP={x:sp.x,z:sp.z,y:y===null?HM[Math.round(sp.x-GX0)+NX*Math.round(sp.z-GZ0)]:y}}
 WORLD_HASH=(()=>{let h=mix32(GEO_SEED,VARIANT+1);for(let i=0;i<F.length;i+=997)h=mix32(h,Math.round(F[i]*4)|0);return h.toString(16).toUpperCase().padStart(8,'0')})();
 MESH=buildMesh(L);
 return{level:L,variant:VARIANT,hash:WORLD_HASH,peak:PEAK};
}
// WALK_NY: surfaces whose upward normal is at least this are standable (main.js grounding uses the same number), so the paint matches the gameplay:
// green/grassy colours only survive on standable ground, anything steeper is repainted rock-brown.
const WALK_NY=.5;
function unstandable(c,ny){const r=c[0],g=c[1],b=c[2],grn=g-Math.max(r,b*.9);if(grn<=.012)return c;
 const t=Math.min(1,Math.max(0,(ny-(WALK_NY-.04))/.08)),w=(1-t*t*(3-2*t))*Math.min(1,grn*40);if(w<=0)return c;
 const lum=.3*r+.59*g+.11*b,k=Math.min(1.25,Math.max(.7,lum/.42)),br=[.47*k,.35*k,.23*k];
 return[r+(br[0]-r)*w,g+(br[1]-g)*w,b+(br[2]-b)*w]}
const DEFPAL={rock:[.5,.48,.46],top:[.5,.6,.35]};
function buildMesh(L){const CX=NX-1,CZ=NZ-1,CY=NY-1,cell=new Int32Array(CX*CZ*CY).fill(-1),pos=[],idx=[],v=new Float32Array(8),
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
 const P=new Float32Array(pos),C=new Float32Array(pos.length),G=new Float32Array(pos.length/3),out={g:0};
 for(let k=0;k<P.length;k+=3){const x=P[k],y=P[k+1],z=P[k+2],g=grad(x,y,z),ny=g[1],nz=vn(x*.13,y*.13,z*.13);out.g=0;
  const c=unstandable(L.paint(x,y,z,ny,nz,biomeIdx(y),out,g),ny),j=(nz-.5)*.14+(vn(x*.8,y*.8,z*.8)-.5)*.06;
  C[k]=Math.min(1,Math.max(0,c[0]+j));C[k+1]=Math.min(1,Math.max(0,c[1]+j));C[k+2]=Math.min(1,Math.max(0,c[2]+j));G[k/3]=out.g}
 return{pos:P,col:C,glow:G,idx:new Uint32Array(idx)}}
// WORLDGEN>>
