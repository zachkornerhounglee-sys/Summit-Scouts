// Exped: the expedition as a journey. Global `Exped`.
//  run state   : clock, falls, slips, items used, camps, heaviest load, ascent, helps...  (everything persists into lifetime stats)
//  navigation  : checkpoints at every campfire (respawn there on easier tiers), minimap, full map (M), heading strip, altitude bar, compass item
//  discovery   : hidden cairns (deterministic from the seed) and waterfalls; collectible badges; special achievements that unlock cosmetics
//  challenges  : difficulty tiers (core.js DIFF), optional challenges, and a weekly challenge; personal rankings per mode/difficulty
//  summit      : music builds on the way up, then a cinematic reveal, flag planting, group photo, a unique summit badge and a results screen
const Exped=(()=>{
 const X={run:null,started:false,cairns:[],cine:null,photoState:null};
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),fmt=ms=>{const s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(r).padStart(2,'0')};X.fmt=fmt;
 // ---------- catalogue ----------
 const BADGES=[
  ['summit','Summit','Reach the top of the mountain','\u{1F3D4}\uFE0F'],['fast','Speed Scout','Summit in under 20 minutes','\u26A1'],['clean','Clean Climb','Summit without falling or going limp','\u{1F9D8}'],
  ['jungle_top','Foothill Crown','Reach a quarter of the way up any mountain','\u{1F334}'],['desert_top','Halfway Hero','Reach halfway up any mountain','\u{1F3DC}\uFE0F'],['alpine_top','High Ground','Reach three quarters of the way up','\u2744\uFE0F'],
  ['camp_all','Hearth Keeper','Rest at every campfire','\u{1F525}'],['cairn_1','Cairn Finder','Find your first hidden cairn','\u{1FAA8}'],['cairn_all','Cartographer','Find every hidden cairn','\u{1F9ED}'],['falls_all','Waterfall Hunter','Visit every waterfall','\u{1F4A7}'],
  ['storm','Storm Survivor','Climb 2 minutes in a storm above 60 m','\u26C8\uFE0F'],['helper','Good Teammate','Give a teammate a hand','\u{1F91D}'],['roped','Roped Up','Tie in to a teammate','\u{1FAA2}'],['highfive','High Five','Share a high five','\u270B'],
  ['photo','Group Photo','Take a summit photo','\u{1F4F8}'],['flag','Flag Planter','Plant your flag on the summit','\u{1F6A9}'],['mule','Pack Mule','Summit carrying 15 kg or more','\u{1F392}'],['grip','Iron Grip','Summit with 2 or fewer slips','\u{1F9E4}'],
  ['hard','Storm Season','Summit on Storm Season or harder','\u{1F327}\uFE0F'],['daily','Daily Climber','Summit a Daily Expedition','\u{1F4C5}'],['survivor','Close Call','Recover from under 10 health','\u{1FA79}'],['comeback','Never Quit','Fall 3 times and still summit','\u{1F4AA}']];
 X.BADGES=BADGES;
 const UNLOCK={hat:{2:'desert_top',3:'cairn_1',4:'jungle_top',5:'storm'},pack:{2:'summit',3:'alpine_top'},acc:{1:'camp_all',2:'alpine_top',3:'fast'}};
 X.unlockReq=(k,i)=>(UNLOCK[k]||{})[i]||null;X.unlocked=(k,i)=>{const r=X.unlockReq(k,i);return !r||!!X.badges[r]};
 const WEEKLY=[
  {id:'feather',n:'Featherweight',d:'Summit never carrying more than 8 kg',chk:r=>r.maxLoad<=8},{id:'grip2',n:'Iron Grip',d:'Summit with at most 1 slip',chk:r=>r.slips<=1},
  {id:'steady',n:'Steady Hands',d:'Summit without going limp even once',chk:r=>r.falls===0},{id:'marathon',n:'Sprint Week',d:'Summit in under 15 minutes',chk:r=>r.t<15*6e4},
  {id:'noitems',n:'Bare Essentials',d:'Summit without using any item',chk:r=>r.used===0},{id:'whiteout',n:'Whiteout Week',d:'Summit while snow or fog is falling at some point',chk:r=>r.badWx>60,wx:2.2}];
 const CHALL=[{id:'nofall',n:'Sure-footed',d:'Summit without going limp',chk:r=>r.falls===0},{id:'light',n:'Travel light',d:'Never carry more than 6 kg',chk:r=>r.maxLoad<=6},
  {id:'noitems',n:'Purist',d:'Use no items',chk:r=>r.used===0},{id:'speed',n:'Speed run',d:'Summit in under 20 minutes',chk:r=>r.t<20*6e4}];
 X.WEEKLY=WEEKLY;X.CHALL=CHALL;X.weekly=()=>WEEKLY[Cal.week()%WEEKLY.length];
 X.wxBias=()=>{const w=X.weekly();return Store.get('weeklyOn',false)&&w.wx?w.wx:1};
 // ---------- persistence ----------
 X.badges=Store.get('badges',{});X.stats=Store.get('stats',{climbs:0,summits:0,time:0,falls:0,grabs:0,slips:0,ascent:0,items:0,camps:0});X.best=Store.get('best',{});X.photos=Store.get('photos',[]);X.journal=Store.get('journal',[]);
 X.selChall=Store.get('chall',[]);const saveAll=()=>{Store.set('badges',X.badges);Store.set('stats',X.stats);Store.set('best',X.best);Store.set('journal',X.journal)};
 // ---------- DOM ----------
 let el={};function ui(){const st=document.createElement('style');st.textContent=`
 #xhud{position:fixed;left:18px;top:92px;color:#fff;text-shadow:0 2px 0 #0008;font-size:14px;pointer-events:none;line-height:1.5}#xhud b{font-size:20px}
 #mini{position:fixed;left:18px;bottom:64px;width:150px;height:150px;border-radius:50%;border:4px solid var(--cream);box-shadow:0 0 0 3px #0008,0 6px 0 #0006;background:#14202a;pointer-events:none}
 #head{position:fixed;top:56px;left:50%;transform:translateX(-50%);color:#fff;text-shadow:0 2px 0 #0008;font-size:15px;letter-spacing:.2em;pointer-events:none}
 #altbar{position:fixed;right:10px;top:22%;height:50%;width:8px;border-radius:5px;background:#0008;border:2px solid var(--cream);pointer-events:none}
 #altbar i{position:absolute;left:-7px;width:18px;height:3px;background:#ffd27a}#altbar u{position:absolute;left:-5px;width:14px;height:14px;margin-bottom:-7px;border-radius:50%;background:#7fd22f;border:3px solid #fff}
 #toasts{position:fixed;top:120px;right:18px;width:290px;pointer-events:none;z-index:7}
 .toast{display:flex;gap:10px;align-items:center;margin-bottom:8px;padding:10px 14px;background:var(--cream);border:3px solid var(--edge);border-radius:12px;box-shadow:4px 4px 0 #0005;animation:tin .4s ease-out;color:var(--ink)}.toast em{font-style:normal;font-size:28px}.toast small{display:block;font-weight:700;opacity:.75}
 @keyframes tin{from{transform:translateX(120%)}}
 .ov{position:fixed;inset:0;z-index:8;display:flex;align-items:center;justify-content:center;background:#0009;color:#fff;text-align:center}.ov.clear{background:transparent;pointer-events:none}
 #sumtxt{font-size:clamp(50px,11vw,130px);font-weight:900;letter-spacing:.12em;text-shadow:0 6px 0 #0007,0 0 40px #ffb04a;animation:sum 1.8s ease-out both}@keyframes sum{from{opacity:0;letter-spacing:.6em;transform:scale(.6)}}
 #sumsub{margin-top:10px;font-size:22px;text-shadow:0 2px 0 #000a}
 .panel{background:var(--cream);color:var(--ink);border:4px solid var(--edge);border-radius:16px;padding:20px 26px;box-shadow:6px 6px 0 #0006;max-width:min(92vw,640px);max-height:88vh;overflow:auto;text-align:left;pointer-events:auto}.panel h2{margin:0 0 8px;font-size:28px}
 .panel table{width:100%;border-collapse:collapse}.panel td{padding:3px 6px;border-bottom:2px dashed #b9a77a}.panel td:last-child{text-align:right}
 .panel button{display:inline-block;width:auto;margin:10px 8px 0 0;font-size:15px;padding:9px 16px}
 #polaroid{background:#fff;padding:14px 14px 48px;box-shadow:0 10px 40px #000a;transform:rotate(-1.5deg);position:relative;max-width:min(88vw,820px)}#polaroid img{display:block;width:100%}#polaroid p{position:absolute;left:0;right:0;bottom:12px;margin:0;text-align:center;color:#333;font:italic 600 17px Georgia,serif}
 #flash{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:9}
 #count{font-size:min(30vw,260px);font-weight:900;text-shadow:0 6px 0 #0008;animation:pop 1s infinite}@keyframes pop{from{transform:scale(1.4);opacity:0}to{transform:scale(1);opacity:1}}
 #bigmap{border:4px solid var(--edge);border-radius:14px;background:#14202a;max-width:90vw;max-height:80vh}
 .bd{display:inline-block;width:52px;height:52px;margin:4px;border-radius:50%;background:#e8dcc0;border:3px solid var(--edge);text-align:center;line-height:46px;font-size:26px}.bd.lock{filter:grayscale(1);opacity:.35}
 #prompt{position:fixed;bottom:150px;width:100%;text-align:center;color:#fff;font-size:18px;text-shadow:0 2px 0 #000a;pointer-events:none}`;document.head.appendChild(st);
  const mk=(tag,id,cls,html)=>{const e=document.createElement(tag);e.id=id;if(cls)e.className=cls;if(html)e.innerHTML=html;document.body.appendChild(e);return e};
  el.hud=mk('div','xhud','hide');el.mini=mk('canvas','mini','hide');el.mini.width=el.mini.height=150;el.head=mk('div','head','hide');el.alt=mk('div','altbar','hide');el.toasts=mk('div','toasts');el.flash=mk('div','flash');el.prompt=mk('div','prompt');
  el.ov=mk('div','xov','ov hide');el.ov.addEventListener('mousedown',e=>e.stopPropagation())}
 const toast=(icon,t,s)=>{if(!el.toasts)return;const d=document.createElement('div');d.className='toast';d.innerHTML='<em>'+icon+'</em><div><b>'+t+'</b><small>'+(s||'')+'</small></div>';el.toasts.appendChild(d);setTimeout(()=>d.remove(),5200)};X.toast=toast;
 const award=id=>{if(Game.antiCheatInvalid||X.badges[id])return false;X.badges[id]=Date.now();saveAll();const b=BADGES.find(b=>b[0]===id);if(b){toast(b[3],'Badge: '+b[1],b[2]);Evt.emit('badge',{id})}return true};X.award=award;
 // ---------- run ----------
 const fresh=()=>({t:0,falls:0,slips:0,used:0,maxLoad:0,camps:0,maxAlt:0,ascent:0,hurt:0,badWx:0,stormT:0,lowHp:false,cp:null,visited:new Set(),falls_seen:new Set(),found:0,highfives:0,helps:0,done:false,peers:{},lastY:null});
 X.begin=()=>{if(X.started)return;X.started=true;X.run=fresh();X.run.start=Date.now();Store.set('lastDiff',Mod.d.id);X.stats.climbs++;saveAll()};
 const R=()=>X.run;
 Evt.on('grab',()=>{X.stats.grabs++});Evt.on('slip',()=>{if(R()){R().slips++;X.stats.slips++}});Evt.on('hurt',e=>{if(R())R().hurt+=e.d});
 Evt.on('rag',()=>{if(R()&&!R().done){R().falls++;X.stats.falls++}});Evt.on('item',e=>{if(e.act==='use'&&R()){R().used++;X.stats.items++}});
 Evt.on('rope',()=>award('roped'));Evt.on('help',()=>{if(R())R().helps++;award('helper')});Evt.on('highfive',()=>{if(R())R().highfives++;award('highfive')});
 Evt.on('respawn',()=>{if(R())R().falls++});
 Evt.on('peerSummit',m=>{if(!R())return;R().peers[m.id]={n:m.n,t:m.t};toast('\u{1F3D4}\uFE0F',m.n+' reached the summit',fmt(m.t));if(m.p&&m.c)plantFlag(V(...m.p),m.c,m.n)});
 // checkpoints = campfires; hidden cairns; waterfalls
 function checkpoints(){const P=Ctx.P,r=R();if(!r)return;Ctx.FIRES.forEach((f,i)=>{if(!r.visited.has(i)&&f.pos.distanceToSquared(P.p)<36){r.visited.add(i);r.cp={i};r.camps=r.visited.size;X.stats.camps++;const names=['Jungle','Desert','Alpine'];toast('\u26FA','Checkpoint: '+(names[i]||'Camp')+' camp',Mod.d.id==='expert'?'No respawn here on No Mercy':'You will respawn here');Evt.emit('checkpoint',{i});if(r.visited.size>=Ctx.FIRES.length)award('camp_all')}});
  if(typeof Life!=='undefined')Life.falls.forEach((w,i)=>{if(!r.falls_seen.has(i)&&w.mist.distanceToSquared(P.p)<64){r.falls_seen.add(i);toast('\u{1F4A7}','Waterfall found',r.falls_seen.size+' of '+Life.falls.length);if(r.falls_seen.size>=Life.falls.length)award('falls_all')}});
  for(const c of X.cairns)if(!c.found&&c.pos.distanceToSquared(P.p)<5){c.found=true;c.mesh.visible=false;X.found=(X.found||0)+1;r.found++;Store.set('cairns_'+Zone.level+'_'+(typeof LV!=='undefined'?LV.variant:0)+Mode.kind+(Mode.daily?Cal.day():''),X.cairns.filter(c=>c.found).map(c=>c.i));toast('\u{1FAA8}','Hidden cairn found!',X.cairns.filter(c=>c.found).length+' of '+X.cairns.length);Evt.emit('badge',{});award('cairn_1');if(X.cairns.every(c=>c.found))award('cairn_all')}}
 function buildCairns(){const S=Ctx.SURF,K=Ctx.PEAK/200,rr=RNG(hash32('cairn'+Zone.level+(Mode.daily?Cal.day():'x')+Ctx.PEAK.toFixed(0)+(typeof LV!=='undefined'?LV.variant:0))),n=8,picks=[];let tries=40000;
  const tiers=[[3,45],[8,50],[52,98],[56,100],[104,148],[108,150],[150,Ctx.PEAK/K-10],[20,90]].map(([a,b])=>[a*K,b*K]);
  while(picks.length<n&&tries-->0){const s=S[(rr()*S.length)|0],t=tiers[picks.length];if(s.y<t[0]||s.y>t[1]||s.ny<.35||s.ny>.9)continue;if(picks.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<35))continue;
   if(Ctx.sdf(s.x,s.y+1,s.z)<0)continue;picks.push({x:s.x,y:s.y,z:s.z})}
  const sk='cairns_'+Zone.level+'_'+(typeof LV!=='undefined'?LV.variant:0)+Mode.kind+(Mode.daily?Cal.day():''),saved=Store.get(sk,[]);const glow=new THREE.SpriteMaterial({map:Props.glowTex,color:0x9fe8ff,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending,fog:false});
  picks.forEach((p,i)=>{const g=new THREE.Group(),sm=new THREE.MeshStandardMaterial({color:0x8d8578,roughness:1,flatShading:true});for(let k=0;k<4;k++){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(.34-k*.06,0),sm);m.position.set((Math.random()-.5)*.06,.2+k*.3,(Math.random()-.5)*.06);m.rotation.set(Math.random()*3,Math.random()*3,0);g.add(m)}
   const sp=new THREE.Sprite(glow);sp.scale.set(1.8,1.8,1);sp.position.y=.7;g.add(sp);g.position.set(p.x,p.y-.05,p.z);g.userData.sp=sp;Ctx.world.add(g);X.cairns.push({i,pos:V(p.x,p.y+.5,p.z),mesh:g,found:saved.includes(i)});if(saved.includes(i))g.visible=false})}
 // ---------- map ----------
 let mapCv,ext;function buildMap(){const S=Ctx.SURF;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const s of S){if(s.x<x0)x0=s.x;if(s.x>x1)x1=s.x;if(s.z<z0)z0=s.z;if(s.z>z1)z1=s.z}
  const N=224,sz=Math.max(x1-x0,z1-z0)+4,cx=(x0+x1)/2,cz=(z0+z1)/2;ext={N,sz,cx,cz,x0:cx-sz/2,z0:cz-sz/2};const h=new Float32Array(N*N).fill(-99);
  for(const s of S){const ix=((s.x-ext.x0)/sz*N)|0,iz=((s.z-ext.z0)/sz*N)|0;if(ix>=0&&ix<N&&iz>=0&&iz<N){const i=ix+iz*N;if(s.y>h[i])h[i]=s.y}}
  for(let pass=0;pass<2;pass++){const c=h.slice();for(let z=1;z<N-1;z++)for(let x=1;x<N-1;x++){const i=x+z*N;if(c[i]<-50){let m=-99;for(const d of [-1,1,-N,N])if(c[i+d]>m)m=c[i+d];if(m>-50)h[i]=m}}}
  mapCv=document.createElement('canvas');mapCv.width=mapCv.height=N;const g=mapCv.getContext('2d'),im=g.createImageData(N,N),PK=Ctx.PEAK,ramp=[[0,[222,205,150]],[.12,[120,160,80]],[.32,[84,128,64]],[.52,[190,150,96]],[.72,[150,144,140]],[1,[246,248,252]]];
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){const i=x+z*N,y=h[i],o=i*4;if(y<-50||y<.4){im.data.set([34,74,96,255],o);continue}const t=clamp(y/PK,0,1);let a=ramp[0],b=ramp[1];for(let k=1;k<ramp.length;k++)if(t<=ramp[k][0]){a=ramp[k-1];b=ramp[k];break}
   const u=(t-a[0])/(b[0]-a[0]||1),sh=(h[Math.min(N*N-1,i+1)]-h[Math.max(0,i-N)])*.22+(y%12<.7?-10:0);im.data.set([a[1][0]+(b[1][0]-a[1][0])*u+sh,a[1][1]+(b[1][1]-a[1][1])*u+sh,a[1][2]+(b[1][2]-a[1][2])*u+sh,255],o)}
  g.putImageData(im,0,0)}
 const w2m=(x,z)=>[(x-ext.x0)/ext.sz*ext.N,(z-ext.z0)/ext.sz*ext.N];
 function icons(g,sc,rot,cx,cy,mapScale){// draws markers; (sc) maps map-pixels->canvas pixels, transforms handled by caller
  const P=Ctx.P,pt=(x,z)=>{const [u,v]=w2m(x,z);return[u,v]};
  const dot=(x,z,col,r,sh)=>{const [u,v]=pt(x,z);g.beginPath();if(sh==='sq')g.rect(u-r,v-r,r*2,r*2);else if(sh==='di'){g.moveTo(u,v-r);g.lineTo(u+r,v);g.lineTo(u,v+r);g.lineTo(u-r,v)}else g.arc(u,v,r,0,6.283);g.fillStyle=col;g.fill();g.lineWidth=1;g.strokeStyle='#000b';g.stroke()};
  Ctx.FIRES.forEach((f,i)=>dot(f.pos.x,f.pos.z,R()&&R().visited.has(i)?'#ffb04a':'#e8dcc0',mapScale*3.2,'sq'));
  if(typeof Life!=='undefined')Life.falls.forEach((w,i)=>{if(R()&&R().falls_seen.has(i))dot(w.x,w.z,'#7ad0ff',mapScale*2.6)});
  for(const c of X.cairns)if(c.found)dot(c.pos.x,c.pos.z,'#9fe8ff',mapScale*2.4,'di');
  for(const p of X.pingsList())dot(p.x,p.z,p.col,mapScale*3,'di');
  for(const p of Ctx.peers.values())dot(p.g.position.x,p.g.position.z,'#ffffff',mapScale*2.6);
  {const [u,v]=pt(Ctx.PX,Ctx.PZ);g.fillStyle='#ffd27a';g.strokeStyle='#000';g.font='bold '+(mapScale*9)+'px sans-serif';g.textAlign='center';g.strokeText('\u2605',u,v+mapScale*3);g.fillText('\u2605',u,v+mapScale*3)}
  const [u,v]=pt(P.p.x,P.p.z);g.save();g.translate(u,v);g.rotate(-P.yaw+(rot||0));g.beginPath();g.moveTo(0,-mapScale*5);g.lineTo(mapScale*3.4,mapScale*3.4);g.lineTo(0,mapScale*1.6);g.lineTo(-mapScale*3.4,mapScale*3.4);g.closePath();g.fillStyle='#7fd22f';g.fill();g.lineWidth=1.2;g.strokeStyle='#000';g.stroke();g.restore()}
 X.pingsList=()=>(typeof Social!=='undefined'?Social.pings:[]).map(p=>({x:p.pos.x,z:p.pos.z,col:p.col}));
 function drawMini(){const c=el.mini.getContext('2d'),P=Ctx.P,N=150,view=130,ppm=ext.N/ext.sz,srcW=view*ppm;c.save();c.clearRect(0,0,N,N);c.beginPath();c.arc(N/2,N/2,N/2,0,6.283);c.clip();c.fillStyle='#14202a';c.fillRect(0,0,N,N);
  c.translate(N/2,N/2);c.rotate(P.yaw);const k=N/srcW;c.scale(k,k);const [u,v]=w2m(P.p.x,P.p.z);c.translate(-u,-v);c.imageSmoothingEnabled=true;c.drawImage(mapCv,0,0);icons(c,k,0,u,v,1/k*1.2);c.restore();
  c.fillStyle='#fff';c.font='bold 12px sans-serif';c.textAlign='center';const a=P.yaw;c.fillText('N',N/2-Math.sin(a)*60*-1*-1,N/2-Math.cos(a)*60*-1+4)}
 X.openMap=on=>{if(!el.ov)return;if(on===undefined)on=el.ov.dataset.k!=='map';if(!on){if(el.ov.dataset.k==='map'){el.ov.classList.add('hide');el.ov.dataset.k=''}return}
  const S=Math.min(innerHeight*.78,640);el.ov.dataset.k='map';el.ov.className='ov';el.ov.innerHTML='<div><canvas id="bigmap" width="'+S+'" height="'+S+'"></canvas><div style="margin-top:8px;font-size:14px">\u2605 summit \u00B7 \u25A0 camps \u00B7 \u25C6 pings / cairns \u00B7 press '+keyName(S_().keys.map)+' to close</div></div>';
  const c=$('bigmap'),g=c.getContext('2d'),k=S/ext.N;g.scale(k,k);g.imageSmoothingEnabled=true;g.drawImage(mapCv,0,0);icons(g,k,0,0,0,1/k*1.5)};
 const S_=()=>S;
 // ---------- cosmetics for the local player ----------
 X.cos=()=>({hat:S.hatStyle|0,pack:S.packStyle|0,acc:S.accStyle|0,hatCol:S.hat,packCol:S.packCol||'#a0522d',accCol:S.accCol||'#c8402a',
  lk:{sk:S.skinCol||'#37c6b3',ha:S.hairCol||null,sh:S.shirtCol||'#d7c48a',st:S.shortsCol||'#8fb8d8',so:S.socksCol||'#f4f1ea',bo:S.bootsCol||'#9a4a32',hs:S.hairStyle|0,ss:S.sashStyle|0,sl:S.sleeveStyle|0,lg:S.legStyle|0,fc:S.faceStyle|0,gl:S.glasses|0}});   // lk = the scout's look (see makeHiker)
 // ---------- flags ----------
 const flags=[];function plantFlag(pos,col,name){const g=new THREE.Group(),pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.04,2.2,6),new THREE.MeshStandardMaterial({color:0xcdbd9a}));pole.position.y=1.1;g.add(pole);
  const geo=new THREE.PlaneGeometry(1.1,.7,8,4),m=new THREE.MeshStandardMaterial({color:new THREE.Color(col),side:THREE.DoubleSide,roughness:.8});m.onBeforeCompile=sh=>{sh.uniforms.uTime=Props.time;sh.vertexShader='uniform float uTime;\n'+sh.vertexShader.replace('#include <begin_vertex>','vec3 transformed=vec3(position);float k=(position.x+0.55)/1.1;transformed.z+=sin(position.x*5.0-uTime*5.0)*0.1*k;')};
  const cl=new THREE.Mesh(geo,m);cl.position.set(.56,1.85,0);g.add(cl);
  let y=Ctx.floorAt(pos.x,pos.z,pos.y+2,pos.y-3);g.position.set(pos.x,(y===null?pos.y:y),pos.z);Ctx.world.add(g);flags.push(g);Evt.emit('flagPlanted',{name})}
 X.plantFlag=()=>{const P=Ctx.P;const p=V(P.p.x-Math.sin(P.yaw)*1.6,P.p.y-Ctx.EYE,P.p.z-Math.cos(P.yaw)*1.6);plantFlag(p,S.col,S.name);award('flag');Net.open&&Net.send({t:'x',k:'summit',n:S.name,t:R().t,p:p.toArray().map(v=>+v.toFixed(1)),c:S.col});if(typeof Sfx!=='undefined')Sfx.thump(90,.2,.4);Ctx.msg('Flag planted!',2.5)};
 // ---------- summit badge art (unique per expedition) ----------
 X.badgeArt=(cv,info)=>{const g=cv.getContext('2d'),W=cv.width,r=RNG(hash32(info.key||'x')),c=W/2;g.clearRect(0,0,W,W);
  const hue=(info.hue!==undefined?info.hue:r()*360)|0,grd=g.createRadialGradient(c,c*.8,10,c,c,c);grd.addColorStop(0,'hsl('+hue+',60%,62%)');grd.addColorStop(1,'hsl('+((hue+40)%360)+',55%,30%)');
  g.beginPath();for(let i=0;i<12;i++){const a=i/12*6.283,rr=i%2?c*.9:c*.97;g.lineTo(c+Math.cos(a)*rr,c+Math.sin(a)*rr)}g.closePath();g.fillStyle='#e8dcc0';g.fill();g.lineWidth=4;g.strokeStyle='#6b4423';g.stroke();
  g.beginPath();g.arc(c,c,c*.8,0,6.283);g.fillStyle=grd;g.fill();g.lineWidth=3;g.strokeStyle='#fff8';g.stroke();
  g.beginPath();g.moveTo(c*.28,c*1.35);let x=c*.28;const pts=[];for(let i=0;i<7;i++){x+=c*.74/7;pts.push([x,c*(1.35-(i===3?.8:.15+r()*.45)*(1-Math.abs(i-3)*.12))])}pts.forEach(p=>g.lineTo(p[0],p[1]));g.lineTo(c*1.02,c*1.35);g.closePath();g.fillStyle='#f4f0e4';g.fill();g.strokeStyle='#0004';g.lineWidth=2;g.stroke();
  g.fillStyle='#fff';g.font='bold '+(W*.1)+'px sans-serif';g.textAlign='center';g.fillText('SUMMIT',c,c*.5);g.font='bold '+(W*.075)+'px sans-serif';g.fillText(info.time||'',c,c*1.55);g.fillText('\u2605'.repeat(info.stars||1),c,c*1.72);
  g.font=(W*.05)+'px sans-serif';g.fillText(info.label||'',c,c*1.86)};
 // ---------- summit event ----------
 const _v=V(),ease=t=>t*t*(3-2*t);
 Evt.on('summit',e=>{if(e&&e.res)X.mapRes=e.res;const r=R();if(!r||r.done)return;r.done=true;r.t=Date.now()-r.start;X.finish(!!(e&&e.camp));});
X.finish=(quick)=>{if(Game.antiCheatInvalid){toast('🛡️','Expedition not recorded','Integrity checks detected modified game state');return}const r=R(),P=Ctx.P,d=Mod.d,ch=X.selChall.map(id=>CHALL.find(c=>c.id===id)).filter(Boolean),wk=X.weekly(),weeklyOn=Store.get('weeklyOn',false);
  r.maxLoad=Math.max(r.maxLoad,P.W||0);X.stats.summits++;X.stats.time+=r.t;award('summit');if(r.t<20*6e4)award('fast');if(r.falls===0)award('clean');if(r.maxLoad>=15||P.W>=15)award('mule');if(r.slips<=2)award('grip');if(d.stars>=3)award('hard');if(Mode.daily)award('daily');if(r.falls>=3)award('comeback');
  const done=ch.filter(c=>c.chk(r)).map(c=>c.n),wkOK=weeklyOn&&wk.chk(r);if(wkOK)award('weekly_'+Cal.week());
  const key=(Mode.daily?'daily'+Cal.day():Mode.kind==='wit'?'wit':'classic')+':'+d.id+':L'+Zone.level,arr=(X.best[key]||[]).concat(r.t).sort((a,b)=>a-b).slice(0,5),rank=arr.indexOf(r.t)+1;X.best[key]=arr;
  const hue=hash32(Cal.day()+'|'+r.t)%360,info={key:key+r.t,hue,time:fmt(r.t),stars:d.stars+done.length,label:Mode.daily?Cal.dayLabel().slice(5):d.n};
  X.journal.unshift({t:r.t,date:Date.now(),diff:d.n,mode:Mode.kind,key:info.key,hue,stars:info.stars,label:info.label,done,falls:r.falls,slips:r.slips});X.journal=X.journal.slice(0,30);saveAll();Evt.emit('runDone',{daily:Mode.daily,level:Zone.level,diff:d.id,t:r.t,falls:r.falls,slips:r.slips,unrecorded:!!(typeof Game!=='undefined'&&Game.antiCheatInvalid)});
  r.summary={info,done,wkOK,wk,rank,best:arr[0],key};
  Net.open&&Net.send({t:'x',k:'summit',n:S.name,t:r.t,p:null,c:S.col});if(typeof Sfx!=='undefined')Sfx.summitLevel(0);
  if(!S.summitEvent)return;   // the base game ends a mountain at its fire with no screen or text; the celebration is opt-in (Settings > Game)
  if(quick){toast('\u{1F3D4}\uFE0F','Summit! '+fmt(r.t),'Gather the team and light the summit fire');return}
  if(S.cine===false){X.results();return}
  X.cine={t:0,pos:Ctx.P.p.clone(),a0:Math.atan2(Ctx.camera.position.z-Ctx.PZ,Ctx.camera.position.x-Ctx.PX)};el.ov.className='ov clear';el.ov.dataset.k='sum';el.ov.innerHTML='<div><div id="sumtxt">SUMMIT</div><div id="sumsub">'+fmt(r.t)+' \u00B7 '+Math.round(Ctx.PEAK)+' m \u00B7 '+Mod.d.n+'</div></div>'};
 X.results=()=>{const r=R(),s=r.summary;el.ov.className='ov';el.ov.dataset.k='res';if(document.pointerLockElement)document.exitPointerLock();
  const rows=[['Time',fmt(r.t)+(s.rank===1?' \u2B50 personal best':' (rank '+s.rank+' of your top '+Math.min(5,(X.best[s.key]||[]).length)+')')],['Difficulty',Mod.d.n+' '+'\u2605'.repeat(Mod.d.stars)],['Falls / slips',r.falls+' / '+r.slips],['Items used',r.used],['Heaviest load',r.maxLoad.toFixed(1)+' kg'],['Camps reached',r.visited.size+' of '+Ctx.FIRES.length],['Hidden cairns',X.cairns.filter(c=>c.found).length+' of '+X.cairns.length],['Gave a hand',r.helps+'x']];
  const team=Object.values(r.peers).concat([{n:S.name+' (you)',t:r.t}]).sort((a,b)=>a.t-b.t).map((p,i)=>'<tr><td>#'+(i+1)+' '+p.n+'</td><td>'+fmt(p.t)+'</td></tr>').join('');
  el.ov.innerHTML='<div class="panel"><div style="display:flex;gap:18px;align-items:center"><canvas id="sbadge" width="150" height="150"></canvas><div><h2>Summit reached!</h2><div>Your unique badge for this climb</div></div></div><table>'+rows.map(x=>'<tr><td>'+x[0]+'</td><td>'+x[1]+'</td></tr>').join('')+'</table>'
   +(Object.keys(r.peers).length?'<h3 style="margin:10px 0 2px">Team ranking</h3><table>'+team+'</table>':'')
   +(X.selChall.length?'<h3 style="margin:10px 0 2px">Optional challenges</h3>'+X.selChall.map(id=>{const c=CHALL.find(c=>c.id===id);return c?'<div>'+(s.done.includes(c.n)?'\u2705':'\u274C')+' '+c.n+' <small>'+c.d+'</small></div>':''}).join(''):'')
   +(Store.get('weeklyOn',false)?'<h3 style="margin:10px 0 2px">Weekly: '+s.wk.n+'</h3><div>'+(s.wkOK?'\u2705 completed':'\u274C not this time')+' <small>'+s.wk.d+'</small></div>':'')
   +'<button id="rmapres">Map results</button><button id="rcont">Keep exploring</button><button id="rphoto">Group photo ('+keyName(S.keys.photo)+')</button><button id="rflag">Plant flag ('+keyName(S.keys.pickup)+')</button><button id="rnew">New expedition</button></div>';
  X.badgeArt($('sbadge'),s.info);$('rmapres').onclick=()=>{el.ov.className='ov hide';el.ov.dataset.k='';if(X.mapRes)Game.showResult(X.mapRes)};$('rcont').onclick=()=>{el.ov.className='ov hide';el.ov.dataset.k='';Game.start()};$('rphoto').onclick=()=>{el.ov.className='ov hide';el.ov.dataset.k='';Game.start();X.photo()};
  $('rflag').onclick=()=>{el.ov.className='ov hide';el.ov.dataset.k='';Game.start();X._flagged=1;X.plantFlag()};$('rnew').onclick=()=>{el.ov.className='ov hide';el.ov.dataset.k='';if(X.mapRes)Game.showResult(X.mapRes);else location.reload()}};
 // main.js asks (2.6 s after a summit) whether this event is already showing; if so the map result screen is reached through its button
 X.takeOver=res=>{X.mapRes=res;return !!X.cine||(!!el.ov&&el.ov.dataset.k==='res')};
 // camera override (cinematic / photo). returns true when it has taken the camera
 X.camera=(cam,dt)=>{
  if(X.cine){const c=X.cine;c.t+=dt;const T=9,k=clamp(c.t/T,0,1),e=ease(k),cx=Ctx.PX,cz=Ctx.PZ,top=Ctx.PEAK,a=c.a0+c.t*.32,rad=lerp(7,36,e),hgt=lerp(2.5,24,e);
   cam.position.set(cx+Math.cos(a)*rad,top+hgt,cz+Math.sin(a)*rad);_v.set(cx,top+lerp(2.2,-14,e),cz);cam.lookAt(_v);cam.fov=lerp(62,82,e);cam.updateProjectionMatrix();
   Ctx.P.p.copy(c.pos);Ctx.P.v.set(0,0,0);if(typeof Sfx!=='undefined')Sfx.summitLevel(1-e*.6);
   if(c.t>T||(c.skip)){X.cine=null;Ctx.arms.forEach(a=>{a.sl.visible=a.gl.visible=true});cam.fov=75;cam.updateProjectionMatrix();el.ov.className='ov hide';X.results()}else Ctx.arms.forEach(a=>{a.sl.visible=a.gl.visible=false});return true}
  const ph=X.photoState;if(ph){return photoCam(cam,dt,ph)}return false};
 // ---------- group photo ----------
 let avatar=null,blob=null;
 X.photo=()=>{const P=Ctx.P;if(X.photoState||X.cine)return;const dx=P.p.x-Ctx.PX,dz=P.p.z-Ctx.PZ;if(Math.hypot(dx,dz)>45||P.p.y<Ctx.PEAK-30){if(typeof PhotoMode!=='undefined')PhotoMode.enter();else Ctx.msg('Group photos are taken near the summit',2.2);return}
  X.photoState={t:0,shot:false,cen:V(),cam:null,pos:P.p.clone()};Net.open&&Net.send({t:'x',k:'photo'});Evt.emit('photoStart')};
 Evt.on('photo',()=>{if(!X.photoState&&Ctx.P.on&&Math.hypot(Ctx.P.p.x-Ctx.PX,Ctx.P.p.z-Ctx.PZ)<45)X.photo()});
 function photoCam(cam,dt,ph){const P=Ctx.P;ph.t+=dt;P.p.copy(ph.pos);P.v.set(0,0,0);
  const group=[P.p.clone().setY(P.p.y-Ctx.EYE)];for(const p of Ctx.peers.values())if(p.g.position.distanceTo(P.p)<30)group.push(p.g.position.clone());
  ph.cen.set(0,0,0);group.forEach(g=>ph.cen.add(g));ph.cen.multiplyScalar(1/group.length);let spread=0;group.forEach(g=>spread=Math.max(spread,g.distanceTo(ph.cen)));
  const sun=Gfx.SUN,az=Math.atan2(-sun.z,-sun.x)+1.2,dist=clamp(5.5+spread*1.5,6,16);
  const goal=V(ph.cen.x+Math.cos(az)*dist,ph.cen.y+1.5+dist*.08,ph.cen.z+Math.sin(az)*dist);if(!ph.cam)ph.cam=goal.clone();ph.cam.lerp(goal,Math.min(1,dt*3));cam.position.copy(ph.cam);_v.copy(ph.cen);_v.y+=1.2+spread*.05;cam.lookAt(_v);cam.fov=48;cam.updateProjectionMatrix();
  // local avatar + teammates face the camera and cheer for the last seconds
  if(!avatar&&Ctx.makeHiker){avatar=Anim.mkAvatar(S.col,S.hat,X.cos());if(avatar){Ctx.scene.add(avatar);blob=Life.blob(avatar,.8)}}
  Ctx.arms.forEach(a=>{a.sl.visible=a.gl.visible=false});
  const faceYaw=(p)=>Math.atan2(-(cam.position.x-p.x),-(cam.position.z-p.z)),cheer=ph.t>2.8;
  if(avatar){avatar.visible=true;avatar.position.set(P.p.x,P.p.y-Ctx.EYE,P.p.z);avatar.rotation.y=faceYaw(avatar.position);Anim.drive(avatar.userData.hiker,avatar.userData.hiker.g,{emote:cheer?'cheer':null,hands:[null,null],rag:false,grounded:true,vy:0,speed:0,exert:.1,load:0,summit:true},dt)}
  for(const p of Ctx.peers.values()){p.ty=faceYaw(p.g.position);if(cheer)p.a='cheer'}
  const n=Math.ceil(5-ph.t);if(ph.t<5){el.ov.className='ov clear';el.ov.dataset.k='cnt';el.ov.innerHTML='<div id="count">'+Math.max(1,n)+'</div>'}
  else if(!ph.shot){ph.shot=true;X.capture=true;el.flash.style.transition='none';el.flash.style.opacity='.95';setTimeout(()=>{el.flash.style.transition='opacity .6s';el.flash.style.opacity='0'},40);if(typeof Sfx!=='undefined')Sfx.thump(1200,.05,.15)}
  return true}
 X.afterRender=canvas=>{if(!X.capture)return;X.capture=false;const w=1280,h=Math.round(w*canvas.height/canvas.width),cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');g.drawImage(canvas,0,0,w,h);
  const names=[S.name].concat([...Ctx.peers.values()].map(p=>p.n)).join(', '),r=R();g.fillStyle='#000a';g.fillRect(0,h-54,w,54);g.fillStyle='#fff';g.font='600 22px Georgia,serif';g.textAlign='left';g.fillText(names,18,h-20);g.textAlign='right';g.fillText('Summit \u00B7 '+Math.round(Ctx.PEAK)+' m \u00B7 '+(r?fmt(r.t||Date.now()-r.start):'')+' \u00B7 '+new Date().toLocaleDateString(),w-18,h-20);
  const url=cv.toDataURL('image/jpeg',.88);const th=document.createElement('canvas');th.width=320;th.height=Math.round(320*h/w);th.getContext('2d').drawImage(cv,0,0,th.width,th.height);X.photos.unshift({url:th.toDataURL('image/jpeg',.7),date:Date.now(),names});X.photos=X.photos.slice(0,6);Store.set('photos',X.photos);award('photo');
  X.photoState=null;if(avatar){avatar.visible=false}Ctx.arms.forEach(a=>{a.sl.visible=a.gl.visible=true});Ctx.camera.fov=75;Ctx.camera.updateProjectionMatrix();if(document.pointerLockElement)document.exitPointerLock();
  el.ov.className='ov';el.ov.dataset.k='pho';el.ov.innerHTML='<div><div id="polaroid"><img src="'+url+'"><p>'+names+' \u2014 summit, '+new Date().toLocaleDateString()+'</p></div><button id="pdl" class="alt" style="margin:12px 8px 0 0;display:inline-block;width:auto">Download</button><button id="pcl" class="alt" style="margin:12px 0 0;display:inline-block;width:auto">Close</button></div>';
  $('pdl').onclick=()=>{const a=document.createElement('a');a.href=url;a.download='summit-scouts-'+Date.now()+'.jpg';a.click()};$('pcl').onclick=()=>{el.ov.className='ov hide';el.ov.dataset.k='';Game.start()}};
 // ---------- menu camera + preview ----------
 let prev=null,mt=0;X.menuCam=(cam,dt)=>{const b=Ctx.menuBase;if(!b)return;mt+=dt;const a=mt*.045;cam.position.set(b.pos.x+Math.sin(a)*16,b.pos.y+Math.sin(mt*.07)*3.5,b.pos.z+Math.cos(a*.9)*10);_v.set(b.look.x+Math.sin(mt*.03)*20,b.look.y+Math.sin(mt*.05)*6,b.look.z);cam.lookAt(_v);
  if(prev&&prev.visible){const f=V(0,0,-1).transformDirection(cam.matrixWorld),r=V(1,0,0).transformDirection(cam.matrixWorld);prev.position.copy(cam.position).addScaledVector(f,6.2).addScaledVector(r,1.9);prev.position.y-=1.55;prev.rotation.y=Math.atan2(cam.position.x-prev.position.x,cam.position.z-prev.position.z)*-1+Math.PI+Math.sin(mt*.6)*.5;Anim.drive(prev.userData.hiker,prev.userData.hiker.g,{emote:X.previewEmote||null,hands:[null,null],rag:false,grounded:true,vy:0,speed:0,exert:0,load:0},dt)}};
 X.preview=on=>{if(!Ctx.makeHiker)return;if(on){if(prev){Ctx.scene.remove(prev)}prev=Anim.mkAvatar(S.col,S.hat,X.cos());if(prev){Ctx.scene.add(prev);prev.visible=true}}else if(prev)prev.visible=false};
 X.refreshPreview=()=>{if(prev&&prev.visible)X.preview(true)};
 // ---------- per frame ----------
 let tH=0,tMap=0;
 X.update=dt=>{const P=Ctx.P,r=R();if(!el.hud&&document.body)ui();if(!el.hud)return;const on=P.on&&!!r;for(const k of ['hud','mini','head','alt'])el[k].classList.toggle('hide',!on||!!X.cine||!!X.photoState);if(!r){return}
  if(typeof Skydive!=='undefined'&&Skydive.active){r.start+=dt*1000;return}   // the skydive is a prologue: no clock, no altitude records
  if(P.on&&!r.done&&!X.cine){r.t=Date.now()-r.start;{const y=P.p.y;if(r.lastY!==null&&y>r.lastY&&(P.hand[0]||P.hand[1])){const up=y-r.lastY;r.ascent+=up;X.stats.ascent+=up}r.lastY=y}
   r.maxAlt=Math.max(r.maxAlt,P.p.y);r.maxLoad=Math.max(r.maxLoad,P.W||0);if(P.hp<10)r.lowHp=true;else if(r.lowHp&&P.hp>=10){r.lowHp=false;award('survivor')}
   if(typeof Weather!=='undefined'){if(Weather.state==='storm'&&P.p.y>60){r.stormT+=dt;if(r.stormT>120)award('storm')}if(['snow','fog'].includes(Weather.state))r.badWx+=dt}
   const t=P.p.y/Math.max(40,Ctx.PEAK);if(t>.25)award('jungle_top');if(t>.5)award('desert_top');if(t>.75)award('alpine_top')}
  if(P.on){checkpoints();for(const c of X.cairns){const d=c.pos.distanceTo(Ctx.camera.position);c.mesh.visible=!c.found&&d<60;if(c.mesh.visible)c.mesh.userData.sp.material.opacity=.25+.45*clamp(1-d/40,0,1)*(.7+.3*Math.sin(performance.now()/300+c.i))}}
  // summit approach: music swells as you close in
  if(typeof Sfx!=='undefined'&&P.on&&!r.done){const d=Math.hypot(P.p.x-Ctx.PX,P.p.z-Ctx.PZ),h=Ctx.PEAK-P.p.y,x=clamp(1-(h+d*.5)/60,0,1);Sfx.summitLevel(x*x)}
  // freeze + skip controls
  if(X.cine&&X.cine.t>1.2&&typeof keys!=='undefined'&&(keys[S.keys.jump]||keys.Enter))X.cine.skip=true;
  if(!on||X.cine||X.photoState)return;
  tH-=dt;if(tH<=0){tH=.25;const wf=typeof Weather!=='undefined'?Weather.label():null,fc=typeof Weather!=='undefined'?Weather.forecast(1):[],nx=fc[1];const camp=r.cp?['Jungle','Desert','Alpine'][r.cp.i]+' camp':'Beach';
   const ch=X.selChall.map(id=>CHALL.find(c=>c.id===id)).filter(Boolean).map(c=>'<div>'+(c.chk(Object.assign({},r,{t:r.t}))?'\u25CB':'\u2715')+' '+c.n+'</div>').join('');
   el.hud.innerHTML='<b>'+fmt(r.t)+'</b><br>'+(wf?wf.icon+' '+wf.n+(nx?' <small>\u2192 '+Weather.PRE[nx.state].icon+' in '+fmt(nx.in*1000)+'</small>':''):'')+'<br>\u26FA '+camp+'<br>'+Mod.d.n+' '+'\u2605'.repeat(Mod.d.stars)+ch;
   const alt=clamp(P.p.y/Ctx.PEAK,0,1),H=el.alt.clientHeight||200;el.alt.innerHTML=Ctx.FIRES.map(f=>'<i style="bottom:'+clamp(f.pos.y/Ctx.PEAK,0,1)*100+'%"></i>').join('')+'<u style="bottom:'+alt*100+'%"></u>';
   const deg=(((-P.yaw*180/Math.PI)%360)+360)%360,card=['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8];el.head.textContent=card+'  '+String(Math.round(deg)).padStart(3,'0')+'\u00B0'}
  tMap-=dt;if(tMap<=0&&mapCv){tMap=.07;drawMini()}};
 // ---------- input ----------
 addEventListener('keydown',e=>{const P=Ctx&&Ctx.P;if(!P||!P.on||e.repeat)return;const K=S.keys;
  if(e.code===K.map){X.openMap();e.preventDefault()}else if(e.code===K.photo)X.photo();else if(e.code===K.pickup&&R()&&R().done&&!X.cine&&Math.hypot(P.p.x-Ctx.PX,P.p.z-Ctx.PZ)<30&&!X._flagged){X._flagged=1;X.plantFlag()}
  if(e.code===K.stats){e.preventDefault();X.stats_(true)}});
 addEventListener('keyup',e=>{if(e.code===S.keys.stats)X.stats_(false)});
 X.stats_=on=>{if(!el.ov)return;if(!on){if(el.ov.dataset.k==='stats'){el.ov.className='ov hide';el.ov.dataset.k=''}return}if(el.ov.dataset.k&&el.ov.dataset.k!=='stats')return;const r=R();if(!r)return;const s=X.stats;
  el.ov.className='ov clear';el.ov.dataset.k='stats';el.ov.innerHTML='<div class="panel" style="background:#f4ecd6ee"><h2>Expedition</h2><table><tr><td>Time</td><td>'+fmt(r.t)+'</td></tr><tr><td>Highest point</td><td>'+Math.round(r.maxAlt)+' m</td></tr><tr><td>Climbed (hands)</td><td>'+Math.round(r.ascent)+' m</td></tr><tr><td>Falls / slips</td><td>'+r.falls+' / '+r.slips+'</td></tr><tr><td>Camps / cairns / falls</td><td>'+r.visited.size+' / '+X.cairns.filter(c=>c.found).length+' / '+r.falls_seen.size+'</td></tr><tr><td>Lifetime summits</td><td>'+s.summits+'</td></tr><tr><td>Badges</td><td>'+Object.keys(X.badges).filter(k=>BADGES.some(b=>b[0]===k)).length+' / '+BADGES.length+'</td></tr></table></div>'};
 X.buildWorld=()=>{X.cairns.length=0;flags.length=0;if(X.started){X.run=fresh();X.run.start=Date.now()}X._flagged=0;Sys.run('exp-map',buildMap);Sys.run('exp-cairns',buildCairns)};
 X.init=()=>{if(!el.hud)ui();X.inited=true;X.buildWorld();X.ready=true};
 Evt.on('levelReady',()=>{if(X.inited)X.buildWorld()});
 if(document.body)ui();else document.addEventListener('DOMContentLoaded',()=>{if(!el.hud)ui()});
 X.spawn=()=>{const r=R();if(!r||!r.cp||Mod.d.id==='expert')return Ctx.SPAWN.clone();const f=Ctx.FIRES[r.cp.i];if(!f)return Ctx.SPAWN.clone();const x=f.pos.x+2.6,z=f.pos.z+.5;let y=Ctx.floorAt(x,z,f.pos.y+4,f.pos.y-4);if(y===null)y=f.pos.y;return V(x,y+Ctx.EYE+.1,z)};
 X.card=()=>{const key=(Mode.daily?'daily'+Cal.day():Mode.kind==='wit'?'wit':'classic')+':'+Mod.d.id+':L'+Zone.level;return{best:(X.best[key]||[])[0]}};
 return X})();
