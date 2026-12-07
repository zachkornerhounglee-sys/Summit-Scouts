// Sunset look: linear-light pipeline, procedural sky, terrain shader with baked sun shadow + AO, glittering sea, warm fog,
// billboard clouds and an HDR post pass (bloom, god rays, filmic grade). Falls back to direct tone-mapped rendering if HDR targets are unavailable.
THREE.ColorManagement.legacyMode=false; // colours below are sRGB hex; three converts them to linear for lighting
const Gfx=(()=>{
 const SUN=new THREE.Vector3(.80,.19,.34).normalize(); // direction TOWARD the sun (low, to the right of the start view)
 const G={SUN,time:{value:0},post:null,hdr:false,bloom:true,godRays:1,fogMul:1,fogTintAmt:0,flash:0};
 // weather hooks (driven by weather.js): shared uniform objects so every material sees the same value
 G.WX={wet:{value:0},snow:{value:0},over:{value:0},flash:{value:0},night:{value:0},aur:{value:0},hl:{value:new THREE.Vector4(0,-999,0,0)},hld:{value:new THREE.Vector3(0,0,-1)}};
 G.dayK=1;G.ambK=1;G.fillK=1;G.nightAmt=0;G.nightFog=new THREE.Color(0x0a1022);G.moonCol=new THREE.Color(0x6f8fe8);G.moonDir=new THREE.Vector3(-.55,.55,-.45).normalize();
 G.HF=new Float32Array(4); // height fog: [density at ref height, falloff per metre, ref height, unused]; zero density = off
 THREE.UniformsLib.fog.uHF={value:G.HF};for(const k in THREE.ShaderLib){const u=THREE.ShaderLib[k].uniforms;if(u&&u.fogColor)u.uHF={value:G.HF}}
 G.fogTint=new THREE.Color(0x8a8f9c);
 const v3=v=>`vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
 const COL={sun:new THREE.Color(0xffa45c),sky:new THREE.Color(0x9482c8),ground:new THREE.Color(0x7d5a48),fill:new THREE.Color(0x587acb),fog:new THREE.Color(0xc9786a),rim:new THREE.Color(0xff8a4a)};
 G.COL=COL;G.fogD0=.00105;G.fogHi=new THREE.Color(0x7a78b0);G.exposure=.92;G.SUN_INT=2.3;G.AMB_INT=1.9;G.FILL_INT=.55;
 // ---- warm in-scatter fog: replaces three's fog chunks so every material gets sun-ward orange haze
 const C=THREE.ShaderChunk;
 C.fog_pars_vertex='#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vFogDirW;\n#endif';
 C.fog_vertex='#ifdef USE_FOG\n vFogDepth=-mvPosition.z;\n vFogDirW=(vec4(mvPosition.xyz,0.0)*viewMatrix).xyz;\n#endif';
 C.fog_pars_fragment='#ifdef USE_FOG\n uniform float uHF[4];\n uniform vec3 fogColor;\n varying float vFogDepth;\n varying vec3 vFogDirW;\n #ifdef FOG_EXP2\n  uniform float fogDensity;\n #else\n  uniform float fogNear;\n  uniform float fogFar;\n #endif\n#endif';
 C.fog_fragment='#ifdef USE_FOG\n #ifdef FOG_EXP2\n  float fogFactor=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);\n #else\n  float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);\n #endif\n vec3 fogD=normalize(vFogDirW);\n if(uHF[0]>0.0){float kk=uHF[1],ee=clamp(kk*fogD.y*vFogDepth,-30.0,30.0),den=kk*fogD.y;float tt=abs(den)<1e-5?vFogDepth:(1.0-exp(-ee))/den;float hf=1.0-exp(-uHF[0]*exp(-clamp(kk*(cameraPosition.y-uHF[2]),-20.0,20.0))*tt);fogFactor=1.0-(1.0-fogFactor)*(1.0-hf);}\n float fogS=max(dot(fogD,'+v3(SUN)+'),0.0);\n vec3 fogC=fogColor*(0.82+0.3*fogD.y)+vec3(1.7,0.62,0.2)*pow(fogS,6.0)*0.55;\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogC,fogFactor);\n#endif';
 // ---- shared GLSL
 const NOISE=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm(vec2 p){float a=0.5,s=0.0;for(int i=0;i<5;i++){s+=a*vnoise(p);p=p*2.03+vec2(17.1,9.2);a*=0.5;}return s;}`;
 const SKYFN=`uniform vec3 uZen,uUp,uMid,uHor,uLow;uniform float uSunK;vec3 skyCol(vec3 d,vec3 sun){float y=d.y,sd=max(dot(d,sun),0.0);
 vec3 zen=uZen,up=uUp,mid=uMid,hor=uHor,low=uLow;
 float t=clamp(y,0.0,1.0);vec3 c=mix(hor,mid,smoothstep(0.0,0.2,t));c=mix(c,up,smoothstep(0.14,0.58,t));c=mix(c,zen,smoothstep(0.5,1.0,t));
 c=mix(c,low,1.0-smoothstep(-0.28,0.0,y));
 c+=vec3(1.15,0.42,0.12)*pow(sd,3.0)*exp(-abs(y)*5.0)*0.95*uSunK;
 c+=(vec3(1.0,0.72,0.4)*pow(sd,900.0)*20.0+vec3(1.0,0.55,0.22)*pow(sd,40.0)*1.2+vec3(1.0,0.4,0.15)*pow(sd,6.0)*0.3)*uSunK;return c;}`;
 const DEF=[['uZen',[.03,.025,.12]],['uUp',[.12,.08,.33]],['uMid',[.66,.2,.34]],['uHor',[1.45,.5,.19]],['uLow',[.22,.1,.15]],['uCloudDark',[.2,.1,.28]],['uCloudLit',[1.8,.62,.28]]];
 G.SKYU={uSunK:{value:1},uStars:{value:1},uCloudCov:{value:.52}};DEF.forEach(([k,v])=>G.SKYU[k]={value:new THREE.Color().setRGB(v[0],v[1],v[2])});
 const SKY_V='varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}';
 const TAIL='\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n';
 G.NOISE=NOISE;G.TAIL=TAIL;
 G.makeSky=()=>{const M=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:true,uniforms:Object.assign({uSun:{value:SUN},uTime:G.time,uAlt:{value:0}
,uWx:G.WX.over,uFlash:G.WX.flash,uNight:G.WX.night,uAur:G.WX.aur},G.SKYU),vertexShader:SKY_V,
  fragmentShader:`varying vec3 vDir;uniform vec3 uSun,uCloudDark,uCloudLit;uniform float uTime,uAlt,uStars,uCloudCov,uWx,uFlash,uNight,uAur;
\n${NOISE}\n${SKYFN}
void main(){vec3 d=normalize(vDir);float y=d.y,sd=max(dot(d,uSun),0.0);vec3 c=skyCol(d,uSun);
 if(y>0.008){vec2 cp=d.xz/(y+0.14)*0.85+vec2(uTime*0.004,0.0);float n=fbm(cp*1.35);float cov=smoothstep(uCloudCov,uCloudCov+0.28,n)*smoothstep(0.0,0.1,y)*(1.0-smoothstep(0.55,0.95,y)*0.65);
  vec3 cc=mix(uCloudDark,uCloudLit,clamp(pow(sd,1.4)*1.4+(1.0-y)*0.22,0.0,1.0));c=mix(c,cc,cov*0.88);}

 {float nt=uNight;if(nt>0.001){vec3 ns=mix(vec3(0.03,0.05,0.12),vec3(0.004,0.007,0.03),smoothstep(0.0,0.7,y));ns+=vec3(0.06,0.03,0.07)*pow(sd,3.0)*exp(-abs(y)*5.0)*0.5;c=mix(c,ns,smoothstep(0.0,0.85,nt)*0.97);
  float md=max(dot(d,vec3(-0.55,0.55,-0.45)),0.0);c+=vec3(0.85,0.9,1.0)*smoothstep(0.9993,0.9997,md)*nt*2.4+vec3(0.3,0.4,0.7)*pow(md,70.0)*nt*0.3;}}
 float sa=mix(smoothstep(0.35,0.9,y),smoothstep(0.04,0.5,y),uNight)*(0.4+uAlt+uNight*1.6)*max(uStars,uNight);
vec2 sq=d.xz/(y+0.25)*90.0,sc=floor(sq),sf=fract(sq)-0.5+(vec2(h21(sc+3.1),h21(sc+7.7))-0.5)*0.5;c+=vec3(0.85,0.9,1.0)*step(0.992,h21(sc))*smoothstep(0.09,0.0,length(sf))*sa*1.1;
 {vec3 ov=vec3(0.27,0.29,0.35)*(0.45+0.55*smoothstep(-0.1,0.7,y))*(1.0-0.45*uWx)+vec3(0.5,0.3,0.2)*pow(sd,5.0)*(1.0-uWx*0.6)*exp(-abs(y)*4.0)*0.5;c=mix(c,ov*(1.0-0.93*uNight),uWx*0.93);}
 c+=vec3(0.7,0.75,1.0)*uFlash*(0.35+0.65*max(y,0.0))*3.0;
 if(uNight>0.25&&y>0.1){vec2 ap=d.xz/(y+0.35)*1.1;float w=fbm(ap*1.6+vec2(uTime*0.01,0.0));float rib=pow(max(0.0,1.0-abs(sin(ap.x*2.4+w*6.0))),5.0);float vert=smoothstep(0.1,0.3,y)*(1.0-smoothstep(0.5,0.9,y));vec3 ac=mix(vec3(0.1,1.0,0.55),vec3(0.55,0.2,1.0),fbm(ap*2.0+3.0));c+=ac*rib*vert*(0.35+0.65*w)*smoothstep(0.25,0.8,uNight)*uAur*1.4;}
 gl_FragColor=vec4(c,1.0);${TAIL}}`});
  const m=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),M);m.frustumCulled=false;m.renderOrder=-1000;return m};
 // ---- terrain: vertex colours + baked sun shadow/AO, flat shaded, wrap-lit, warm rim
 G.terrainMaterial=()=>{const M=new THREE.ShaderMaterial({fog:true,lights:true,extensions:{derivatives:true},
  uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,THREE.UniformsLib.lights,{uSun:{value:SUN},uSunCol:{value:COL.sun.clone().multiplyScalar(G.SUN_INT)},uSky:{value:COL.sky.clone().multiplyScalar(G.AMB_INT)},uGround:{value:COL.ground.clone().multiplyScalar(G.AMB_INT)},uRim:{value:COL.rim.clone()},uFill:{value:COL.fill.clone().multiplyScalar(G.FILL_INT)},uPL:{value:[new THREE.Vector4(0,-999,0,0),new THREE.Vector4(0,-999,0,0)]},uPLc:{value:new THREE.Color(0xff8a40)},uTime:G.time,uGlowCol:{value:new THREE.Color(1.6,.55,.12)},uDet:{value:new THREE.Vector3(.5,.5,.9)}}]),
  vertexShader:`attribute vec3 aCol;attribute vec2 aShade;attribute float aGlow;varying vec3 vCol;varying vec2 vShade;varying vec3 vWorld;
\n#include <common>\n#include <shadowmap_pars_vertex>\nvarying float vGlow;\n#include <fog_pars_vertex>\nvoid main(){
vCol=aCol;vShade=aShade;vGlow=aGlow;vec4 wp=modelMatrix*vec4(position,1.0);vWorld=wp.xyz;vec4 worldPosition=wp;vec3 transformedNormal=(viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;
\n#include <shadowmap_vertex>\n#include <fog_vertex>\n}`,
  fragmentShader:`uniform float uTime,uWet,uSnow;uniform vec4 uHL;uniform vec3 uHLd;uniform vec3 uSun,uSunCol,uSky,uGround,uRim,uFill,uPLc,uGlowCol,uDet;
uniform vec4 uPL[2];\n#include <common>\n#include <packing>\n#include <shadowmap_pars_fragment>\nvarying vec3 vCol;varying vec2 vShade;varying vec3 vWorld;varying float vGlow;\n${NOISE}\n#include <fog_pars_fragment>
void main(){vec3 N=normalize(cross(dFdx(vWorld),dFdy(vWorld)));vec3 V=normalize(cameraPosition-vWorld);vec3 alb=pow(vCol,vec3(2.2));
 float dn=vnoise(vWorld.xz*0.9+vWorld.y*0.7)*0.55+vnoise(vWorld.xz*3.3+vWorld.y*2.1)*0.45;alb*=0.86+0.28*dn;
 // grass: on green, standable ground break the flat paint up into lush and sun-dried patches, clumps and fine blade streaks. The fine detail fades with distance so it cannot shimmer.
 float grn=clamp((vCol.g-max(vCol.r,vCol.b*0.9))*7.0,0.0,1.0)*smoothstep(0.45,0.72,N.y)*(1.0-uSnow);
 if(grn>0.0){float gd=length(cameraPosition-vWorld),gn=1.0-smoothstep(14.0,48.0,gd);
  float pa=vnoise(vWorld.xz*0.21+3.7)*0.65+vnoise(vWorld.xz*0.85+11.0)*0.35;
  alb*=mix(vec3(1.0),mix(vec3(0.84,1.02,0.86),vec3(1.2,1.1,0.64),smoothstep(0.38,0.72,pa)),grn*0.6);
  float cl=vnoise(vWorld.xz*3.7);
  float bl=vnoise(vec2(vWorld.x*9.0+vWorld.z*3.0,vWorld.z*11.0-vWorld.x*2.0))*0.6+vnoise(vWorld.xz*13.0)*0.4;
  alb*=1.0+grn*gn*((bl-0.5)*0.5-0.16*smoothstep(0.55,0.9,cl));}

 float steep=1.0-clamp(N.y,0.0,1.0);
 float st=sin(vWorld.y*1.7+vnoise(vWorld.xz*0.06)*5.0)*0.5+0.5;alb*=1.0-uDet.x*0.16*steep*st;                       // geological strata
 float rv=1.0-abs(2.0*vnoise(vWorld.xz*1.9+vWorld.y*1.4)-1.0);alb*=1.0-uDet.y*0.55*smoothstep(0.9,0.985,rv)*(0.3+steep);   // cracks
 float gr=vnoise(vWorld.xz*7.0+vWorld.y*5.0);alb*=1.0+uDet.z*0.12*(gr-0.5)*N.y;                                          // fine grain
 alb*=1.0-0.4*uWet;alb=mix(alb,vec3(0.86,0.9,0.97),uSnow*smoothstep(0.42,0.82,N.y)*(0.62+0.38*dn));
 float ndl=dot(N,uSun),wrap=clamp((ndl+0.22)/1.22,0.0,1.0);
 float shd=1.0;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
 shd=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
#endif
 vec3 direct=uSunCol*wrap*vShade.y*mix(1.0,shd,0.85);

 vec3 amb=mix(uGround,uSky,N.y*0.5+0.5)*vShade.x;
 vec3 fd=normalize(vec3(-uSun.x,0.35,-uSun.z));vec3 fill=uFill*max(dot(N,fd),0.0)*vShade.x;
 vec3 col=alb*(direct+amb+fill+vec3(0.035,0.03,0.05)*(0.3+0.7*vShade.x));
 for(int i=0;i<2;i++){vec3 Ld=uPL[i].xyz-vWorld;float d2=dot(Ld,Ld);col+=alb*uPLc*(uPL[i].w/(1.0+d2*0.045))*max(dot(N,normalize(Ld)),0.0);}
 float rim=pow(1.0-clamp(dot(N,V),0.0,1.0),3.0)*clamp(ndl*0.7+0.45,0.0,1.0);col+=uRim*rim*0.32*vShade.x*(0.4+0.6*vShade.y);

 col+=uGlowCol*vGlow*(0.75+0.25*sin(uTime*2.3+vWorld.x*0.2+vWorld.z*0.17));
 if(uHL.w>0.0){vec3 Ld=uHL.xyz-vWorld;float d2=dot(Ld,Ld);vec3 Ln=normalize(Ld);float cone=smoothstep(0.62,0.9,dot(-Ln,uHLd));col+=alb*vec3(1.0,0.93,0.78)*(uHL.w/(1.0+d2*0.012))*cone*max(dot(N,Ln),0.0);col+=alb*vec3(1.0,0.9,0.7)*uHL.w*0.05/(1.0+d2*0.05);}
 {vec3 Hh=normalize(uSun+V);col+=uSunCol*pow(max(dot(N,Hh),0.0),40.0)*uWet*0.3*vShade.y;}

 gl_FragColor=vec4(col,1.0);\n#include <fog_fragment>${TAIL}}`});M.uniforms.uWet=G.WX.wet;M.uniforms.uSnow=G.WX.snow;M.uniforms.uHL=G.WX.hl;M.uniforms.uHLd=G.WX.hld;G.terrainMat=M;return M};
 // ---- sunset sea with glitter path
 G.makeSea=(deep=[.015,.075,.12],shallow=[.04,.2,.22])=>{const M=new THREE.ShaderMaterial({transparent:true,fog:true,
  uniforms:Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uSun:{value:SUN},uTime:G.time,uDeep:{value:new THREE.Vector3(...deep)},uShallow:{value:new THREE.Vector3(...shallow)}}]),G.SKYU),
  vertexShader:'varying vec3 vWorld;\n#include <fog_pars_vertex>\nvoid main(){vec4 wp=modelMatrix*vec4(position,1.0);vWorld=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
  fragmentShader:`varying vec3 vWorld;
uniform vec3 uSun,uDeep,uShallow;uniform float uTime,uNight;
\n${SKYFN}\n#include <fog_pars_fragment>
vec3 wn(vec2 p){float t=uTime;vec2 g=vec2(cos(p.x*0.31+t*0.9)*0.45+cos((p.x+p.y)*0.7+t*1.7)*0.2+cos(p.x*2.1+t*2.5)*0.06,sin(p.y*0.27+t*0.7)*0.45+cos((p.x-p.y)*0.9-t*1.3)*0.2+sin(p.y*2.3-t*2.9)*0.06);return normalize(vec3(-g.x*0.28,1.0,-g.y*0.28));}
void main(){vec3 V=normalize(cameraPosition-vWorld);vec3 N=wn(vWorld.xz);vec3 R=reflect(-V,N);R.y=abs(R.y);
 float fr=pow(1.0-max(dot(N,V),0.0),4.0)*0.9+0.06;vec3 deep=uDeep,shallow=uShallow;
 vec3 body=mix(deep,shallow,0.25+0.2*N.x)*(0.5+0.6*max(uSun.y,0.0));vec3 sky=skyCol(R,uSun);
 vec3 col=mix(body,sky,fr);float sg=max(dot(R,uSun),0.0);col+=vec3(1.0,0.6,0.28)*(pow(sg,350.0)*7.0+pow(sg,40.0)*0.5);
 col=mix(col,vec3(0.01,0.02,0.05)+vec3(0.6,0.7,1.0)*pow(max(dot(R,vec3(-0.55,0.55,-0.45)),0.0),300.0)*1.5,uNight*0.95);gl_FragColor=vec4(col,mix(0.8,0.97,fr));\n#include <fog_fragment>${TAIL}}`});M.uniforms.uTime=G.time;M.uniforms.uNight=G.WX.night;return M};
 // ---- billboard clouds (one draw call): soft puffs, lit orange on the sun side, violet in shadow
 G.makeClouds=(list)=>{const geo=new THREE.PlaneGeometry(2,2),M=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,
  uniforms:{uSun:{value:SUN}
,uTime:G.time,uCloudDark:G.SKYU.uCloudDark,uCloudLit:G.SKYU.uCloudLit,uWx:G.WX.over,uNight:G.WX.night}
,
  vertexShader:`varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0);float s=length(instanceMatrix[0].xyz);vec4 mv=c+vec4(position.x*s,position.y*s*0.45,0.0,0.0);vW=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 vUv;varying vec3 vW;
uniform vec3 uSun,uCloudDark,uCloudLit;uniform float uTime,uWx,uNight;
\n${NOISE}
void main(){vec2 p=vUv*2.0-1.0;float r=length(p*vec2(1.0,1.5));float n=fbm(vUv*3.0+vW.xz*0.01+uTime*0.01);float a=smoothstep(1.0,0.2,r)*smoothstep(0.25,0.75,n+0.35-r*0.4);
 float lit=clamp(0.5+0.5*dot(normalize(vec3(p.x,p.y*0.6,0.4)),uSun)+0.25,0.0,1.0);
vec3 c=mix(uCloudDark*1.5,uCloudLit*1.05,lit*lit)*(0.8+0.4*n);
 c=mix(c,vec3(0.2,0.21,0.26)*(0.7+0.5*n),uWx*0.85);c*=1.0-0.93*uNight;gl_FragColor=vec4(c,min(1.0,a*(0.62+uWx*0.55)));
\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}`});
  const im=new THREE.InstancedMesh(geo,M,list.length),m4=new THREE.Matrix4();list.forEach((c,i)=>{m4.makeScale(c.s,c.s,c.s).setPosition(c.x,c.y,c.z);im.setMatrixAt(i,m4)});im.frustumCulled=false;im.renderOrder=-500;return im};

 // ---- per-level atmosphere. A = {sun,sunI,sky,ground,amb,fill,fillI,fog,fogD,fogHi,fogThin,rim,exposure,bloom,glow,det:[strata,crack,grain],pal:{zen,up,mid,hor,low,cloudLit,cloudDark,sunK,stars,cloudCov}}
 const hx=h=>new THREE.Color(h);
 G.applyAtmo=A=>{const P=A.pal||{};
  COL.sun.set(A.sun);COL.sky.set(A.sky);COL.ground.set(A.ground);COL.fill.set(A.fill);COL.fog.set(A.fog);COL.rim.set(A.rim);
  G.SUN_INT=A.sunI;G.AMB_INT=A.amb;G.FILL_INT=A.fillI;G.fogD0=A.fogD;G.fogHi.set(A.fogHi);G.fogThin=A.fogThin;G.exposure=A.exposure;G.bloom=A.bloom!==0;
  const sk=G.SKYU;for(const k of ['zen','up','mid','hor','low']){const c=P[k],u=sk['u'+k[0].toUpperCase()+k.slice(1)].value;u.setRGB(c[0],c[1],c[2])}
  sk.uCloudLit.value.setRGB(...P.cloudLit);sk.uCloudDark.value.setRGB(...P.cloudDark);sk.uSunK.value=P.sunK;sk.uStars.value=P.stars;sk.uCloudCov.value=P.cloudCov;
  if(G.sunL){G.sunL.color.copy(COL.sun);G.sunL.intensity=G.SUN_INT;G.hemi.color.copy(COL.sky);G.hemi.groundColor.copy(COL.ground);G.hemi.intensity=G.AMB_INT;G.fill.color.copy(COL.fill);G.fill.intensity=G.FILL_INT}
  const M=G.terrainMat;if(M){const u=M.uniforms;u.uSunCol.value.copy(COL.sun).multiplyScalar(G.SUN_INT);u.uSky.value.copy(COL.sky).multiplyScalar(G.AMB_INT);u.uGround.value.copy(COL.ground).multiplyScalar(G.AMB_INT);u.uFill.value.copy(COL.fill).multiplyScalar(G.FILL_INT);u.uRim.value.copy(COL.rim);
   u.uDet.value.set(...(A.det||[.5,.5,.9]));if(A.glow)u.uGlowCol.value.setRGB(...A.glow)}
  if(G.scene&&G.scene.fog){G.scene.fog.color.copy(COL.fog);G.scene.fog.density=G.fogD0}
  if(G.post)G.post.setBloom(G.bloom)};
 // ---- renderer / scene setup
 G.init=(renderer,scene,camera)=>{G.renderer=renderer;
  renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;
  scene.fog=new THREE.FogExp2(COL.fog.getHex(),G.fogD0);
  const sunL=new THREE.DirectionalLight(COL.sun.getHex(),G.SUN_INT);sunL.position.copy(SUN).multiplyScalar(400);scene.add(sunL);scene.add(sunL.target);
  const hemi=new THREE.HemisphereLight(COL.sky.getHex(),COL.ground.getHex(),G.AMB_INT);scene.add(hemi);
  const fill=new THREE.DirectionalLight(COL.fill.getHex(),G.FILL_INT);fill.position.set(-SUN.x,.35,-SUN.z).multiplyScalar(300);scene.add(fill);
  const head=new THREE.SpotLight(0xfff0d0,0,48,.55,.6,1.6);scene.add(head);scene.add(head.target);G.headL=head;
  G.sunL=sunL;G.hemi=hemi;G.fill=fill;G.scene=scene;G.camera=camera;
  G.sky=G.makeSky();scene.add(G.sky);return G};
 // ---- HDR post pipeline
 const FS_V='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
 G.makePost=(w,h,{samples=0,force=false}={})=>{const r=G.renderer,gl2=r.capabilities.isWebGL2;
  const hdr=gl2&&(r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float'));G.hdr=hdr;if(!hdr&&!force)return null;
  const o={type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true,stencilBuffer:false};
  if(gl2&&samples)o.samples=samples;
  const rt=(W,H,d)=>new THREE.WebGLRenderTarget(Math.max(2,W|0),Math.max(2,H|0),Object.assign({},o,d?{}:{depthBuffer:false,samples:0}));
  const P={w,h,scene:rt(w,h,true),a:rt(w/2,h/2),b:rt(w/4,h/4),c:rt(w/4,h/4),d:rt(w/8,h/8),e:rt(w/8,h/8),hdr};
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;
  const mk=(fs,u)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:FS_V,fragmentShader:fs,depthTest:false,depthWrite:false,toneMapped:false});
  const bright=mk('varying vec2 vUv;uniform sampler2D t;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(max(c.r,c.g),c.b);gl_FragColor=vec4(c*smoothstep(1.3,3.2,l),1.0);}',{t:{value:null}});
  const blur=mk('varying vec2 vUv;uniform sampler2D t;uniform vec2 dir;void main(){vec3 s=texture2D(t,vUv).rgb*0.227;vec2 o1=dir*1.3846,o2=dir*3.2308;s+=(texture2D(t,vUv+o1).rgb+texture2D(t,vUv-o1).rgb)*0.3162+(texture2D(t,vUv+o2).rgb+texture2D(t,vUv-o2).rgb)*0.0703;gl_FragColor=vec4(s,1.0);}',{t:{value:null},dir:{value:new THREE.Vector2()}});
  const fin=mk(`varying vec2 vUv;uniform sampler2D tS,tA,tB;uniform vec2 uSunUV,uRes,uMB;uniform float uSunAmt,uExp,uTime,uBloom,uHdr,uAA;\n${NOISE}
float lu(vec3 c){c=c/(1.0+c);return dot(c,vec3(0.299,0.587,0.114));}
vec3 fxaa(sampler2D tex,vec2 uv,vec2 px){vec3 cM=texture2D(tex,uv).rgb;
 vec3 cNW=texture2D(tex,uv+vec2(-1.0,-1.0)*px).rgb,cNE=texture2D(tex,uv+vec2(1.0,-1.0)*px).rgb,cSW=texture2D(tex,uv+vec2(-1.0,1.0)*px).rgb,cSE=texture2D(tex,uv+vec2(1.0,1.0)*px).rgb;
 float lM=lu(cM),lNW=lu(cNW),lNE=lu(cNE),lSW=lu(cSW),lSE=lu(cSE);
 float lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE))),lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
 if(lMax-lMin<max(0.03,lMax*0.12))return cM;
 vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),((lNW+lSW)-(lNE+lSE)));
 float dirReduce=max((lNW+lNE+lSW+lSE)*0.03125,0.0078125);float rcp=1.0/(min(abs(dir.x),abs(dir.y))+dirReduce);
 dir=clamp(dir*rcp,vec2(-8.0),vec2(8.0))*px;
 vec3 rgbA=0.5*(texture2D(tex,uv+dir*(1.0/3.0-0.5)).rgb+texture2D(tex,uv+dir*(2.0/3.0-0.5)).rgb);
 vec3 rgbB=rgbA*0.5+0.25*(texture2D(tex,uv+dir*-0.5).rgb+texture2D(tex,uv+dir*0.5).rgb);
 float lB=lu(rgbB);return(lB<lMin||lB>lMax)?rgbA:rgbB;}
void main(){vec3 col;if(dot(uMB,uMB)>1e-8){vec3 acc=vec3(0.0);for(int i=0;i<7;i++)acc+=texture2D(tS,vUv+uMB*(float(i)/6.0-0.5)).rgb;col=acc/7.0;}else col=uAA>0.5?fxaa(tS,vUv,1.0/uRes):texture2D(tS,vUv).rgb;vec3 bl=(texture2D(tA,vUv).rgb*0.6+texture2D(tB,vUv).rgb*0.9)*uBloom;
 vec3 gr=vec3(0.0);if(uSunAmt>0.001){vec2 dl=(uSunUV-vUv)/28.0*0.92;vec2 p=vUv;float w=1.0;for(int i=0;i<28;i++){p+=dl;gr+=texture2D(tA,p).rgb*w;w*=0.945;}gr*=uSunAmt*0.05;}
 col+=bl+gr*vec3(1.0,0.72,0.46);col*=uExp;
 if(uHdr>0.5)col=(col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14);
 float lum=dot(col,vec3(0.2126,0.7152,0.0722));
 col=mix(col*vec3(0.93,0.89,1.08),col,smoothstep(0.0,0.32,lum));col=mix(col,col*vec3(1.09,0.98,0.88),smoothstep(0.28,0.85,lum));col=mix(vec3(lum),col,1.1);
 vec2 q=vUv-0.5;col*=clamp(1.0-dot(q,q)*1.35,0.0,1.0);
 col=pow(max(col,0.0),vec3(1.0/2.2));col+=(h21(vUv*uRes+uTime)-0.5)*0.012;gl_FragColor=vec4(col,1.0);}`,
  {tS:{value:P.scene.texture},tA:{value:P.a.texture},tB:{value:P.d.texture},uMB:{value:new THREE.Vector2()},uSunUV:{value:new THREE.Vector2(.5,.5)},uRes:{value:new THREE.Vector2(w,h)},uSunAmt:{value:0},uExp:{value:.95},uTime:G.time,uBloom:{value:G.bloom?.5:0},uHdr:{value:hdr?1:0},uAA:{value:(gl2&&samples)?0:1}});   // uAA: FXAA only where the scene target has no MSAA
  const pass=(mat,target)=>{quad.material=mat;r.setRenderTarget(target);r.render(quad,oc)};
  const sv=new THREE.Vector3();
  P.render=(scene,camera,tm)=>{r.toneMapping=THREE.NoToneMapping;r.setRenderTarget(P.scene);r.clear();r.render(scene,camera);
   bright.uniforms.t.value=P.scene.texture;pass(bright,P.a);
   blur.uniforms.t.value=P.a.texture;blur.uniforms.dir.value.set(1/P.a.width,0);pass(blur,P.b);blur.uniforms.t.value=P.b.texture;blur.uniforms.dir.value.set(0,1/P.b.height);pass(blur,P.c);
   blur.uniforms.t.value=P.c.texture;blur.uniforms.dir.value.set(1/P.c.width,0);pass(blur,P.d);blur.uniforms.t.value=P.d.texture;blur.uniforms.dir.value.set(0,1/P.d.height);pass(blur,P.e);
   fin.uniforms.tB.value=P.e.texture;fin.uniforms.tA.value=P.c.texture;
   sv.copy(camera.position).addScaledVector(SUN,1000).project(camera);const front=sv.z<1,edge=Math.max(Math.abs(sv.x),Math.abs(sv.y));
   fin.uniforms.uSunUV.value.set(sv.x*.5+.5,sv.y*.5+.5);fin.uniforms.uSunAmt.value=front?Math.max(0,1-edge/2.4)*G.godRays:0;fin.uniforms.uExp.value=tm;
   pass(fin,null)};
  P.resize=(W,H)=>{P.scene.setSize(W,H);P.a.setSize(W/2,H/2);P.b.setSize(W/4,H/4);P.c.setSize(W/4,H/4);P.d.setSize(W/8,H/8);P.e.setSize(W/8,H/8);fin.uniforms.uRes.value.set(W,H)};
  P.setBloom=b=>{fin.uniforms.uBloom.value=b?.5:0};P.setMB=(x,y)=>fin.uniforms.uMB.value.set(x,y);P.dispose=()=>[P.scene,P.a,P.b,P.c,P.d,P.e].forEach(t=>t.dispose());
  return P};
   // thinner, cooler air as you climb
 const MISTC=new THREE.Color(0xdfe6ee);G.fogBoost=1;
 G.setAlt=(alt,peak)=>{const f=Math.max(0,Math.min(1,alt/peak));if(G.scene&&G.scene.fog){


G.scene.fog.density=G.fogD0*(1-.38*f*(G.fogThin==null?1:G.fogThin))*(G.fogBoost||1)*(G.fogEvt||1)*(G.fogHaz||1)*G.fogMul;G.scene.fog.color.copy(COL.fog).lerp(G.fogHi,f*.55).lerp(MISTC,Math.min(1,((G.fogBoost||1)*(G.fogEvt||1)*(G.fogHaz||1)-1)/6)).lerp(G.fogTint,G.fogTintAmt)}
if(G.sky)G.sky.material.uniforms.uAlt.value=f;if(G.hemi)G.hemi.intensity=G.AMB_INT*(1-.12*f)*G.ambK;if(G.scene&&G.scene.fog&&G.nightAmt>0)G.scene.fog.color.lerp(G.nightFog,G.nightAmt*.92)}
;
 G.expMul=()=>(1+G.WX.flash.value*.35)*(1+G.nightAmt*.75);
 // real sun shadows that follow the player. level 0 off, 1 = 1024 map, 2 = 2048 map
 G.setShadows=(lv,renderer)=>{const r=renderer||G.renderer,L=G.sunL;if(!r||!L)return;const on=lv>0;r.shadowMap.enabled=on;r.shadowMap.type=THREE.PCFSoftShadowMap;if(on){const sz=lv>1?2048:1024;if(L.shadow.mapSize.x!==sz){L.shadow.mapSize.set(sz,sz);if(L.shadow.map){L.shadow.map.dispose();L.shadow.map=null}}
   const c=L.shadow.camera;c.left=c.bottom=-46;c.right=c.top=46;c.near=1;c.far=420;c.updateProjectionMatrix();L.shadow.bias=-.0006;L.shadow.normalBias=.35}
  if(L.castShadow!==on){L.castShadow=on;G.scene.traverse(o=>{if(o.material)o.material.needsUpdate=true})}G.shadowLv=lv;if(typeof Props!=='undefined')Props.shadowOn=on};
 G.followShadow=p=>{const L=G.sunL;if(!L||!L.castShadow)return;const q=92/L.shadow.mapSize.x;L.target.position.set(Math.round(p.x/q)*q,Math.round(p.y/q)*q,Math.round(p.z/q)*q);L.position.copy(L.target.position).addScaledVector(SUN,200);L.target.updateMatrixWorld()};
 G.mark=(root,cast=true)=>{root.traverse(o=>{if(o.isMesh){o.castShadow=cast;o.receiveShadow=true}})}
;
 return G})();
