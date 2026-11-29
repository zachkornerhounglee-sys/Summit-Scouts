// DayNight: the expedition starts at sunset and (optionally) slides into dusk and a moonlit, aurora night. Global `DayNight`.
// The sun direction stays put (the mountain's shadows are baked), so "night" is the sun's light fading out while a cool moon fill,
// stars, the moon disc and aurora come in. Light sources matter: Headlamp (battery) or Lantern (heavy, no battery); toggle with the lamp key.
// Settings: S.tod = off | slow | normal | fast (minutes of play until full night). A "Night expedition" locks it to night from the start.
const DayNight=(()=>{
 const D={n:0,target:0,lamp:false,bat:900,mins:{off:0,slow:50,normal:26,fast:13},startMin:4,L:{kind:null,w:0}};
 const idx=n=>Ctx.KINDS.findIndex(k=>k.n===n);
 D.has=()=>{const b=Ctx.P.bag,h=idx('Headlamp'),l=idx('Lantern');if(b.includes(l))return'lantern';if(b.includes(h)&&D.bat>0)return'headlamp';return null};
 D.nightMode=()=>!!Store.get('nightMode',false);
 D.toggle=()=>{const k=D.has();if(!k){Ctx.msg(Ctx.P.bag.includes(idx('Headlamp'))?'Headlamp battery is flat':'You need a headlamp or a lantern',2);return}D.lamp=!D.lamp;Ctx.msg(D.lamp?'Light on':'Light off',1)};
 const _f=new THREE.Vector3(),_p=new THREE.Vector3();
 D.update=dt=>{const P=Ctx.P,G=Gfx,el=typeof Exped!=='undefined'&&Exped.run?Exped.run.t/6e4:0,mode=(typeof S!=='undefined'&&S.tod)||'normal';
  D.target=D.nightMode()?1:(D.mins[mode]?clamp((el-D.startMin)/D.mins[mode],0,1):0);D.n+=(D.target-D.n)*Math.min(1,dt*(D.nightMode()?.25:.5));const n=D.n,k=n*n*(3-2*n);
  G.nightAmt=n;G.WX.night.value=n;G.WX.aur.value=n*(.45+.55*clamp(P.p.y/(Ctx.PEAK||150),0,1))*(Weather&&Weather.st?1-Weather.st.over:1);
  G.dayK=1-.93*k;G.ambK=1-.8*k;G.fillK=1+3.8*k;G.fill.color.copy(G.COL.fill).lerp(G.moonCol,k);G.fill.intensity=G.FILL_INT*G.fillK;
  // headlamp / lantern
  const src=D.has();if(!src)D.lamp=false;const on=D.lamp&&!!src;
  if(on&&src==='headlamp'){D.bat-=dt;if(D.bat<=0){D.bat=0;D.lamp=false;Ctx.msg('Headlamp battery died',2.5)}}
  const w=on?(src==='lantern'?1.5:2.4):0;D.L.w+=(w-D.L.w)*Math.min(1,dt*8);const cam=Ctx.camera;cam.updateMatrixWorld();_p.setFromMatrixPosition(cam.matrixWorld);_f.set(0,0,-1).transformDirection(cam.matrixWorld);
  G.WX.hl.value.set(_p.x,_p.y+.1,_p.z,D.L.w);G.WX.hld.value.copy(_f);
  if(G.headL){G.headL.intensity=D.L.w*1.3;G.headL.position.copy(_p);G.headL.target.position.copy(_p).addScaledVector(_f,12);G.headL.target.updateMatrixWorld();G.headL.angle=src==='lantern'?.95:.55}
  D.src=on?src:null;
  G.followShadow(P.on?P.p:cam.position)};
 D.battery=()=>D.bat/900;
 return D})();
