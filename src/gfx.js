// Sunset look: linear-light pipeline, procedural sky, terrain shader with baked sun shadow + AO, glittering sea, warm fog,
// billboard clouds and an HDR post pass (bloom, god rays, filmic grade). Falls back to direct tone-mapped rendering if HDR targets are unavailable.
THREE.ColorManagement.legacyMode=false; // colours below are sRGB hex; three converts them to linear for lighting
const Gfx=(()=>{
 const SUN=new THREE.Vector3(.80,.19,.34).normalize(); // direction TOWARD the sun (low, to the right of the start view)
 const G={SUN,time:{value:0},post:null,hdr:false,bloom:true};
 const v3=v=>`vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
 const COL={sun:new THREE.Color(0xffa45c),sky:new THREE.Color(0x9482c8),ground:new THREE.Color(0x7d5a48),fill:new THREE.Color(0x587acb),fog:new THREE.Color(0xc9786a),rim:new THREE.Color(0xff8a4a)};
 G.COL=COL;G.SUN_INT=2.3;G.AMB_INT=1.9;G.FILL_INT=.55;
 // ---- warm in-scatter fog: replaces three's fog chunks so every material gets sun-ward orange haze
 const C=THREE.ShaderChunk;
 C.fog_pars_vertex='#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vFogDirW;\n#endif';
 C.fog_vertex='#ifdef USE_FOG\n vFogDepth=-mvPosition.z;\n vFogDirW=(vec4(mvPosition.xyz,0.0)*viewMatrix).xyz;\n#endif';
 C.fog_pars_fragment='#ifdef USE_FOG\n uniform vec3 fogColor;\n varying float vFogDepth;\n varying vec3 vFogDirW;\n #ifdef FOG_EXP2\n  uniform float fogDensity;\n #else\n  uniform float fogNear;\n  uniform float fogFar;\n #endif\n#endif';
 C.fog_fragment='#ifdef USE_FOG\n #ifdef FOG_EXP2\n  float fogFactor=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);\n #else\n  float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);\n #endif\n vec3 fogD=normalize(vFogDirW);float fogS=max(dot(fogD,'+v3(SUN)+'),0.0);\n vec3 fogC=fogColor*(0.82+0.3*fogD.y)+vec3(1.7,0.62,0.2)*pow(fogS,6.0)*0.55;\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogC,fogFactor);\n#endif';
 // ---- shared GLSL
 const NOISE=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm(vec2 p){float a=0.5,s=0.0;for(int i=0;i<5;i++){s+=a*vnoise(p);p=p*2.03+vec2(17.1,9.2);a*=0.5;}return s;}`;
 const SKYFN=`vec3 skyCol(vec3 d,vec3 sun){float y=d.y,sd=max(dot(d,sun),0.0);
 vec3 zen=vec3(0.03,0.025,0.12),up=vec3(0.12,0.08,0.33),mid=vec3(0.66,0.2,0.34),hor=vec3(1.45,0.5,0.19),low=vec3(0.22,0.1,0.15);
 float t=clamp(y,0.0,1.0);vec3 c=mix(hor,mid,smoothstep(0.0,0.2,t));c=mix(c,up,smoothstep(0.14,0.58,t));c=mix(c,zen,smoothstep(0.5,1.0,t));
 c=mix(c,low,1.0-smoothstep(-0.28,0.0,y));
 c+=vec3(1.15,0.42,0.12)*pow(sd,3.0)*exp(-abs(y)*5.0)*0.95;
 c+=vec3(1.0,0.72,0.4)*pow(sd,900.0)*20.0+vec3(1.0,0.55,0.22)*pow(sd,40.0)*1.2+vec3(1.0,0.4,0.15)*pow(sd,6.0)*0.3;return c;}`;
 const SKY_V='varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}';
 const TAIL='\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n';
 G.makeSky=()=>{const M=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:true,uniforms:{uSun:{value:SUN},uTime:G.time,uAlt:{value:0}},vertexShader:SKY_V,
  fragmentShader:`varying vec3 vDir;uniform vec3 uSun;uniform float uTime,uAlt;\n${NOISE}\n${SKYFN}
void main(){vec3 d=normalize(vDir);float y=d.y,sd=max(dot(d,uSun),0.0);vec3 c=skyCol(d,uSun);
 if(y>0.008){vec2 cp=d.xz/(y+0.14)*0.85+vec2(uTime*0.004,0.0);float n=fbm(cp*1.35);float cov=smoothstep(0.52,0.8,n)*smoothstep(0.0,0.1,y)*(1.0-smoothstep(0.55,0.95,y)*0.65);
  vec3 cc=mix(vec3(0.2,0.1,0.28),vec3(1.8,0.62,0.28),clamp(pow(sd,1.4)*1.4+(1.0-y)*0.22,0.0,1.0));c=mix(c,cc,cov*0.88);}
 float sa=smoothstep(0.35,0.9,y)*(0.4+uAlt);vec2 sq=d.xz/(y+0.25)*90.0,sc=floor(sq),sf=fract(sq)-0.5+(vec2(h21(sc+3.1),h21(sc+7.7))-0.5)*0.5;c+=vec3(0.85,0.9,1.0)*step(0.992,h21(sc))*smoothstep(0.09,0.0,length(sf))*sa*1.1;
 gl_FragColor=vec4(c,1.0);${TAIL}}`});
  const m=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),M);m.frustumCulled=false;m.renderOrder=-1000;return m};
 // ---- terrain: vertex colours + baked sun shadow/AO, flat shaded, wrap-lit, warm rim
 G.terrainMaterial=()=>{const M=new THREE.ShaderMaterial({fog:true,extensions:{derivatives:true},
  uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uSun:{value:SUN},uSunCol:{value:COL.sun.clone().multiplyScalar(G.SUN_INT)},uSky:{value:COL.sky.clone().multiplyScalar(G.AMB_INT)},uGround:{value:COL.ground.clone().multiplyScalar(G.AMB_INT)},uRim:{value:COL.rim.clone()},uFill:{value:COL.fill.clone().multiplyScalar(G.FILL_INT)},uPL:{value:[new THREE.Vector4(0,-999,0,0),new THREE.Vector4(0,-999,0,0)]},uPLc:{value:new THREE.Color(0xff8a40)},uTime:G.time}]),
  vertexShader:`attribute vec3 aCol;attribute vec2 aShade;varying vec3 vCol;varying vec2 vShade;varying vec3 vWorld;\n#include <fog_pars_vertex>\nvoid main(){vCol=aCol;vShade=aShade;vec4 wp=modelMatrix*vec4(position,1.0);vWorld=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
  fragmentShader:`uniform vec3 uSun,uSunCol,uSky,uGround,uRim,uFill,uPLc;uniform vec4 uPL[2];varying vec3 vCol;varying vec2 vShade;varying vec3 vWorld;\n${NOISE}\n#include <fog_pars_fragment>
void main(){vec3 N=normalize(cross(dFdx(vWorld),dFdy(vWorld)));vec3 V=normalize(cameraPosition-vWorld);vec3 alb=pow(vCol,vec3(2.2));
 float dn=vnoise(vWorld.xz*0.9+vWorld.y*0.7)*0.55+vnoise(vWorld.xz*3.3+vWorld.y*2.1)*0.45;alb*=0.86+0.28*dn;
 float ndl=dot(N,uSun),wrap=clamp((ndl+0.22)/1.22,0.0,1.0);
 vec3 direct=uSunCol*wrap*vShade.y;
 vec3 amb=mix(uGround,uSky,N.y*0.5+0.5)*vShade.x;
 vec3 fd=normalize(vec3(-uSun.x,0.35,-uSun.z));vec3 fill=uFill*max(dot(N,fd),0.0)*vShade.x;
 vec3 col=alb*(direct+amb+fill+vec3(0.035,0.03,0.05)*(0.3+0.7*vShade.x));
 for(int i=0;i<2;i++){vec3 Ld=uPL[i].xyz-vWorld;float d2=dot(Ld,Ld);col+=alb*uPLc*(uPL[i].w/(1.0+d2*0.045))*max(dot(N,normalize(Ld)),0.0);}
 float rim=pow(1.0-clamp(dot(N,V),0.0,1.0),3.0)*clamp(ndl*0.7+0.45,0.0,1.0);col+=uRim*rim*0.32*vShade.x*(0.4+0.6*vShade.y);
 gl_FragColor=vec4(col,1.0);\n#include <fog_fragment>${TAIL}}`});G.terrainMat=M;return M};
 // ---- sunset sea with glitter path
 G.makeSea=()=>{const M=new THREE.ShaderMaterial({transparent:true,fog:true,
  uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uSun:{value:SUN},uTime:G.time}]),
  vertexShader:'varying vec3 vWorld;\n#include <fog_pars_vertex>\nvoid main(){vec4 wp=modelMatrix*vec4(position,1.0);vWorld=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
  fragmentShader:`varying vec3 vWorld;uniform vec3 uSun;uniform float uTime;\n${SKYFN}\n#include <fog_pars_fragment>
vec3 wn(vec2 p){float t=uTime;vec2 g=vec2(cos(p.x*0.31+t*0.9)*0.45+cos((p.x+p.y)*0.7+t*1.7)*0.2+cos(p.x*2.1+t*2.5)*0.06,sin(p.y*0.27+t*0.7)*0.45+cos((p.x-p.y)*0.9-t*1.3)*0.2+sin(p.y*2.3-t*2.9)*0.06);return normalize(vec3(-g.x*0.28,1.0,-g.y*0.28));}
void main(){vec3 V=normalize(cameraPosition-vWorld);vec3 N=wn(vWorld.xz);vec3 R=reflect(-V,N);R.y=abs(R.y);
 float fr=pow(1.0-max(dot(N,V),0.0),4.0)*0.9+0.06;vec3 deep=vec3(0.015,0.075,0.12),shallow=vec3(0.04,0.2,0.22);
 vec3 body=mix(deep,shallow,0.25+0.2*N.x)*(0.5+0.6*max(uSun.y,0.0));vec3 sky=skyCol(R,uSun);
 vec3 col=mix(body,sky,fr);float sg=max(dot(R,uSun),0.0);col+=vec3(1.0,0.6,0.28)*(pow(sg,350.0)*7.0+pow(sg,40.0)*0.5);
 gl_FragColor=vec4(col,mix(0.8,0.97,fr));\n#include <fog_fragment>${TAIL}}`});return M};
 // ---- billboard clouds (one draw call): soft puffs, lit orange on the sun side, violet in shadow
 G.makeClouds=(list)=>{const geo=new THREE.PlaneGeometry(2,2),M=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,
  uniforms:{uSun:{value:SUN},uTime:G.time},
  vertexShader:`varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0);float s=length(instanceMatrix[0].xyz);vec4 mv=c+vec4(position.x*s,position.y*s*0.45,0.0,0.0);vW=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 vUv;varying vec3 vW;uniform vec3 uSun;uniform float uTime;\n${NOISE}
void main(){vec2 p=vUv*2.0-1.0;float r=length(p*vec2(1.0,1.5));float n=fbm(vUv*3.0+vW.xz*0.01+uTime*0.01);float a=smoothstep(1.0,0.2,r)*smoothstep(0.25,0.75,n+0.35-r*0.4);
 float lit=clamp(0.5+0.5*dot(normalize(vec3(p.x,p.y*0.6,0.4)),uSun)+0.25,0.0,1.0);vec3 c=mix(vec3(0.34,0.17,0.3),vec3(1.9,0.78,0.42),lit*lit)*(0.8+0.4*n);
 gl_FragColor=vec4(c,a*0.62);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}`});
  const im=new THREE.InstancedMesh(geo,M,list.length),m4=new THREE.Matrix4();list.forEach((c,i)=>{m4.makeScale(c.s,c.s,c.s).setPosition(c.x,c.y,c.z);im.setMatrixAt(i,m4)});im.frustumCulled=false;im.renderOrder=-500;return im};
 // ---- renderer / scene setup
 G.init=(renderer,scene,camera)=>{G.renderer=renderer;
  renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;
  scene.fog=new THREE.FogExp2(COL.fog.getHex(),.00105);
  const sunL=new THREE.DirectionalLight(COL.sun.getHex(),G.SUN_INT);sunL.position.copy(SUN).multiplyScalar(400);scene.add(sunL);scene.add(sunL.target);
  const hemi=new THREE.HemisphereLight(COL.sky.getHex(),COL.ground.getHex(),G.AMB_INT);scene.add(hemi);
  const fill=new THREE.DirectionalLight(COL.fill.getHex(),G.FILL_INT);fill.position.set(-SUN.x,.35,-SUN.z).multiplyScalar(300);scene.add(fill);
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
  const fin=mk(`varying vec2 vUv;uniform sampler2D tS,tA,tB;uniform vec2 uSunUV,uRes;uniform float uSunAmt,uExp,uTime,uBloom,uHdr;\n${NOISE}
void main(){vec3 col=texture2D(tS,vUv).rgb;vec3 bl=(texture2D(tA,vUv).rgb*0.6+texture2D(tB,vUv).rgb*0.9)*uBloom;
 vec3 gr=vec3(0.0);if(uSunAmt>0.001){vec2 dl=(uSunUV-vUv)/28.0*0.92;vec2 p=vUv;float w=1.0;for(int i=0;i<28;i++){p+=dl;gr+=texture2D(tA,p).rgb*w;w*=0.945;}gr*=uSunAmt*0.05;}
 col+=bl+gr*vec3(1.0,0.72,0.46);col*=uExp;
 if(uHdr>0.5)col=(col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14);
 float lum=dot(col,vec3(0.2126,0.7152,0.0722));
 col=mix(col*vec3(0.93,0.89,1.08),col,smoothstep(0.0,0.32,lum));col=mix(col,col*vec3(1.09,0.98,0.88),smoothstep(0.28,0.85,lum));col=mix(vec3(lum),col,1.1);
 vec2 q=vUv-0.5;col*=clamp(1.0-dot(q,q)*1.35,0.0,1.0);
 col=pow(max(col,0.0),vec3(1.0/2.2));col+=(h21(vUv*uRes+uTime)-0.5)*0.012;gl_FragColor=vec4(col,1.0);}`,
  {tS:{value:P.scene.texture},tA:{value:P.a.texture},tB:{value:P.d.texture},uSunUV:{value:new THREE.Vector2(.5,.5)},uRes:{value:new THREE.Vector2(w,h)},uSunAmt:{value:0},uExp:{value:.95},uTime:G.time,uBloom:{value:G.bloom?.5:0},uHdr:{value:hdr?1:0}});
  const pass=(mat,target)=>{quad.material=mat;r.setRenderTarget(target);r.render(quad,oc)};
  const sv=new THREE.Vector3();
  P.render=(scene,camera,tm)=>{r.toneMapping=THREE.NoToneMapping;r.setRenderTarget(P.scene);r.clear();r.render(scene,camera);
   bright.uniforms.t.value=P.scene.texture;pass(bright,P.a);
   blur.uniforms.t.value=P.a.texture;blur.uniforms.dir.value.set(1/P.a.width,0);pass(blur,P.b);blur.uniforms.t.value=P.b.texture;blur.uniforms.dir.value.set(0,1/P.b.height);pass(blur,P.c);
   blur.uniforms.t.value=P.c.texture;blur.uniforms.dir.value.set(1/P.c.width,0);pass(blur,P.d);blur.uniforms.t.value=P.d.texture;blur.uniforms.dir.value.set(0,1/P.d.height);pass(blur,P.e);
   fin.uniforms.tB.value=P.e.texture;fin.uniforms.tA.value=P.c.texture;
   sv.copy(camera.position).addScaledVector(SUN,1000).project(camera);const front=sv.z<1,edge=Math.max(Math.abs(sv.x),Math.abs(sv.y));
   fin.uniforms.uSunUV.value.set(sv.x*.5+.5,sv.y*.5+.5);fin.uniforms.uSunAmt.value=front?Math.max(0,1-edge/2.4):0;fin.uniforms.uExp.value=tm;
   pass(fin,null)};
  P.resize=(W,H)=>{P.scene.setSize(W,H);P.a.setSize(W/2,H/2);P.b.setSize(W/4,H/4);P.c.setSize(W/4,H/4);P.d.setSize(W/8,H/8);P.e.setSize(W/8,H/8);fin.uniforms.uRes.value.set(W,H)};
  P.setBloom=b=>{fin.uniforms.uBloom.value=b?.5:0};P.dispose=()=>[P.scene,P.a,P.b,P.c,P.d,P.e].forEach(t=>t.dispose());
  return P};
  const COLD=new THREE.Color(0x7a78b0);
 // thinner, cooler air as you climb
 G.setAlt=(alt,peak)=>{const f=Math.max(0,Math.min(1,alt/peak));if(G.scene&&G.scene.fog){G.scene.fog.density=.00105-.0004*f;G.scene.fog.color.copy(COL.fog).lerp(COLD,f*.55)}if(G.sky)G.sky.material.uniforms.uAlt.value=f;if(G.hemi)G.hemi.intensity=G.AMB_INT*(1-.12*f)};
 return G})();
