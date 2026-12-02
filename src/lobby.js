// Lobby: the jump plane you wait in while friends join. Global `Lobby`.
//  - A little cargo-plane cabin is built once, high above the island (the island is right below the open door). The menu camera sits inside it while you
//    are in a room (host: after "Host a game"; guest: once connected). Everyone's scout stands in the aisle with a name tag.
//  - START THE GAME BY INTERACTING WITH THE DOOR: click it (or press E, or use the "Open the door" button). The host opens it and the climb begins;
//    guests can use it once the host has started. The old Start climbing buttons are hidden while you are in the lobby (the door presses them).
//  - Each client broadcasts a small {t:'x',k:'lobby'} heartbeat (name, colours, cosmetics, ready, emote); the host's relay forwards it to the others.
//  Uses Anim.mkAvatar/Anim.drive (the same calls the menu's scout preview uses) when available, and a simple built-in scout otherwise.
const Lobby=(()=>{
 const L={on:false,pg:null,ready:false,emote:null,members:new Map(),jump:null},_q=new THREE.Quaternion();
 const W=2.7,HT=2.5,Z0=-7.5,Z1=7.5,ZD=1.4,DW=1.0;       // cabin half-width, height, ends; door centre z and half-width (door is on the RIGHT wall)
 let LG=null,CAB=null,base=null,doorSlide=null,doorHit=[],lamp=null,handle=null,prompt=null,promptKey='',clouds=[],screen=null,screenKey='',ui=null,fade=null,
  t=0,hb=0,fov0=75,rosterKey='',nonce=0,doorOpen=0,hover=false,ray=null,ndc=null,wired=false;
 const EMO=[['wave','\u{1F44B}','Wave'],['cheer','\u{1F64C}','Cheer'],['dance','\u{1F57A}','Dance'],['thumbs','\u{1F44D}','Thumbs up'],['sit','\u{1FA91}','Sit']];
 const DUR={wave:3.6,cheer:6,dance:9,thumbs:4,sit:1e9,point:4,clap:5};
 const rng=(s=>()=>{s|=0;s=s+0x6D2B79F5|0;let r=Math.imul(s^s>>>15,1|s);r=r+Math.imul(r^r>>>7,61|r)^r;return((r^r>>>14)>>>0)/4294967296})(90210);
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const myKey=()=>String(Net.myId||1);
 const cos=()=>{try{return(typeof Exped!=='undefined'&&Exped.cos)?Exped.cos():{}}catch(e){return{}}};
 const clamp01=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=clamp01(x);return x*x*(3-2*x)};
 const host=()=>Net.role==='host';
 const canOpen=()=>host()||(Net.role==='guest'&&!!Net.started);

 // ---------- the plane ----------
 // camera-facing quad with a canvas texture (THREE.Sprite renders as a black box in this game's render pipeline, so we don't use it)
 function billboard(ct,w,h){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:ct.tex,transparent:true,depthTest:false,depthWrite:false,fog:false}));m.userData=ct;m.renderOrder=11;m.onBeforeRender=(r,sc,cam)=>{if(m.parent){m.parent.getWorldQuaternion(_q);m.quaternion.copy(_q.invert()).multiply(cam.quaternion)}};return m}
 function canvasTex(w,h,draw){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);return{cv,tex:t}}
 function build(){
  const M=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.85,metalness:.05,flatShading:true,fog:false},o||{}));
  const B=(c)=>new THREE.MeshBasicMaterial({color:c,fog:false});
  const g=new THREE.Group(),cab=new THREE.Group();g.add(cab);
  const box=(w,h,d,m,x,y,z,p)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);(p||cab).add(o);return o};
  const wall=M(0xe4dfd0),dark=M(0x4a4f57),org=M(0xd9702a),red=M(0xc23b22);
  // floor, centre stripe
  box(W*2,.2,Z1-Z0,dark,0,-.1,0);box(.4,.012,Z1-Z0,M(0xf08a24),0,.006,0);
  // walls: left solid; right has the door gap (z from ZD-DW to ZD+DW, up to 2.1 m)
  box(.15,HT,Z1-Z0,wall,-W,HT/2,0);
  const fl=(ZD-DW)-Z0,rl=Z1-(ZD+DW);box(.15,HT,fl,wall,W,HT/2,Z0+fl/2);box(.15,HT,rl,wall,W,HT/2,ZD+DW+rl/2);box(.15,HT-2.1,DW*2,wall,W,2.1+(HT-2.1)/2,ZD);
  box(W*2+.3,HT,.15,wall,0,HT/2,Z0);box(W*2+.3,HT,.15,wall,0,HT/2,Z1);       // bulkheads
  // arched ceiling
  const cg=new THREE.CylinderGeometry(W,W,Z1-Z0,20,1,true,Math.PI/2,Math.PI);cg.rotateX(Math.PI/2);const ceil=new THREE.Mesh(cg,new THREE.MeshStandardMaterial({color:0xd9d4c4,roughness:.9,side:THREE.BackSide,flatShading:true,fog:false}));ceil.scale.y=.42;ceil.position.y=HT;cab.add(ceil);
  // ribs + ceiling lights + jump line
  for(let z=Z0+1;z<Z1;z+=2){const r=new THREE.Mesh(new THREE.TorusGeometry(W-.02,.06,5,20,Math.PI),M(0x9a9588));r.rotation.z=0;r.scale.y=.42;r.position.set(0,HT,z);cab.add(r)}
  for(const z of [-5,-1.5,2,5.5])box(.9,.05,.35,B(0xfff4d6),0,HT+.36,z);
  box(.1,.06,Z1-Z0-1,M(0xf2c230,{emissive:0x8a6a00,emissiveIntensity:.6}),.9,HT+.34,0);
  for(const z of [-3.5,3.5]){const l=new THREE.PointLight(0xfff0d0,1.5,13,1.4);l.position.set(0,HT+.1,z);cab.add(l)}
  // benches (left wall + right wall front), crates, chutes
  box(.65,.12,Z1-Z0-2,org,-W+.45,.5,0);box(.1,.7,Z1-Z0-2,org,-W+.15,.85,0);box(.6,.5,Z1-Z0-2,dark,-W+.45,.25,0);
  box(.65,.12,fl-1.4,org,W-.45,.5,Z0+(fl)/2);box(.1,.7,fl-1.4,org,W-.15,.85,Z0+fl/2);box(.6,.5,fl-1.4,dark,W-.45,.25,Z0+fl/2);
  for(const [x,z,c] of [[-W+.5,-5.2,0xa0522d],[-W+.5,-4.6,0x3a6b3a],[-W+.5,4.4,0x2f7fd6]]){const b=box(.5,.55,.45,M(c),x,.9,z);b.rotation.y=rng()*.6}
  for(const z of [-6.2,5.6])box(1.1,1.1,1.1,M(0x7a5a38),-W+.7,.55,z);
  // windows
  const wm=new THREE.MeshBasicMaterial({color:0xa8dcff}),fm=M(0x555a63);
  const win=(x,z,rot)=>{const c=new THREE.Mesh(new THREE.CircleGeometry(.3,20),wm);c.rotation.y=rot;c.position.set(x,1.55,z);cab.add(c);const r=new THREE.Mesh(new THREE.TorusGeometry(.3,.05,6,20),fm);r.rotation.y=rot;r.position.set(x,1.55,z);cab.add(r)};
  for(const z of [-6,-4,-2,0,2,4,6])win(-W+.09,z,Math.PI/2);
  for(const z of [-6,-4,-2.2])win(W-.09,z,-Math.PI/2);win(W-.09,5.2,-Math.PI/2);win(W-.09,6.5,-Math.PI/2);
  // info screen on the front bulkhead
  box(3.6,1.55,.08,M(0x1b1d22),0,1.75,Z0+.1);screen=canvasTex(512,224,()=>{});
  const sp=new THREE.Mesh(new THREE.PlaneGeometry(3.4,1.35),new THREE.MeshBasicMaterial({map:screen.tex}));sp.position.set(0,1.75,Z0+.15);cab.add(sp);
  // ---------- the jump door (right wall) ----------
  const dg=new THREE.Group();dg.position.set(W,0,ZD);cab.add(dg);
  const jam=(z,h,y)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(.3,h,.18),red);o.position.set(0,y,z);dg.add(o)};jam(-DW-.09,2.3,1.15);jam(DW+.09,2.3,1.15);
  const hd=new THREE.Mesh(new THREE.BoxGeometry(.3,.22,DW*2+.36),red);hd.position.set(0,2.2,0);dg.add(hd);const th=new THREE.Mesh(new THREE.BoxGeometry(.3,.08,DW*2),M(0x9a9588));th.position.set(0,.04,0);dg.add(th);
  doorSlide=new THREE.Group();dg.add(doorSlide);
  const dt=canvasTex(256,512,(c,w,h)=>{c.fillStyle='#d9702a';c.fillRect(0,0,w,h);c.fillStyle='#1b1d22';for(let i=-4;i<12;i++){c.beginPath();c.moveTo(i*60,0);c.lineTo(i*60+30,0);c.lineTo(i*60+30+h*.4,h);c.lineTo(i*60+h*.4,h);c.fill()}
   c.fillStyle='#f4ecd6';c.fillRect(30,170,w-60,170);c.fillStyle='#1b1d22';c.font='900 60px Arial';c.textAlign='center';c.fillText('JUMP',w/2,250);c.font='800 30px Arial';c.fillText('DOOR',w/2,300);c.strokeStyle='#1b1d22';c.lineWidth=8;c.strokeRect(14,14,w-28,h-28)});
  const dm=[M(0xd9702a),M(0xd9702a),M(0xd9702a),M(0xd9702a),M(0xd9702a),M(0xd9702a)];dm[1]=new THREE.MeshStandardMaterial({map:dt.tex,roughness:.8});   // -x face = the cabin side of a door in the right wall
  const panel=new THREE.Mesh(new THREE.BoxGeometry(.1,2.1,DW*2-.04),dm);panel.position.set(-.02,1.05,0);doorSlide.add(panel);doorHit.push(panel);
  handle=new THREE.Mesh(new THREE.BoxGeometry(.14,.14,.8),new THREE.MeshStandardMaterial({color:0xffd23a,emissive:0xffb400,emissiveIntensity:.6}));handle.position.set(-.12,1.1,DW*.45);doorSlide.add(handle);doorHit.push(handle);
  for(const m of doorHit)m.userData.door=true;
  lamp=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),new THREE.MeshBasicMaterial({color:0xff3b2b}));lamp.position.set(-.1,2.5,0);dg.add(lamp);
  const lampBox=new THREE.Mesh(new THREE.BoxGeometry(.2,.3,.5),M(0x222222));lampBox.position.set(-.05,2.5,0);dg.add(lampBox);
  const pc=canvasTex(512,128,()=>{});prompt=billboard(pc,2.6,.65);prompt.position.set(-.9,.75,0);prompt.renderOrder=11;dg.add(prompt);
  // ---------- outside: drifting clouds + wing ----------
  const cm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9});
  for(let i=0;i<46;i++){const side=i%2?1:-1,c=new THREE.Mesh(new THREE.SphereGeometry(3+rng()*7,8,6),cm);c.scale.set(1.5,.4,1.2);c.position.set(side*(26+rng()*70),-10+rng()*14,Z0*4+rng()*(Z1-Z0)*4);g.add(c);clouds.push(c)}
  const wing=new THREE.Mesh(new THREE.BoxGeometry(14,.22,3.4),M(0xb9bcc4));wing.position.set(-W-8,.2,-1.5);wing.rotation.z=.02;g.add(wing);
  g.visible=false;LG=g;CAB=cab;Ctx.scene.add(g);
  // door interaction: click the door / press E
  ray=new THREE.Raycaster();ndc=new THREE.Vector2();
  if(!wired){wired=true;
   const skip=e=>e.target&&e.target.closest&&e.target.closest('.card,#lobbyui,.wrap,button,a,input,select,label,#note');
   addEventListener('pointermove',e=>{if(!L.on||L.jump)return;setHover(!skip(e)&&pick(e))});
   addEventListener('click',e=>{if(L.on&&!skip(e)&&pick(e))L.interact()});
   addEventListener('keydown',e=>{if(L.on&&e.code==='KeyE'&&!e.repeat&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName||'')){e.preventDefault();L.interact()}})}}
 function pick(e){const cam=Ctx.camera,r=Ctx.renderer.domElement.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);cam.updateMatrixWorld(true);ray.setFromCamera(ndc,cam);return ray.intersectObjects(doorHit,false).length>0}
 function setHover(h){if(h===hover)return;hover=h;document.body.style.cursor=h?'pointer':''}

 function drawScreen(){
  if(!screen)return;const lv=(typeof LEVELS!=='undefined'&&LEVELS[(Net.level||1)-1])||null,key=(lv?lv.name:'')+'|'+(Net.code||'')+'|'+L.members.size;if(key===screenKey)return;screenKey=key;
  const c=screen.cv.getContext('2d'),w=512,h=224;c.fillStyle='#0f2a3a';c.fillRect(0,0,w,h);c.strokeStyle='#58c4ff';c.lineWidth=4;c.strokeRect(6,6,w-12,h-12);c.textAlign='center';c.fillStyle='#58c4ff';c.font='800 24px Arial';c.fillText('SUMMIT SCOUTS  \u00B7  JUMP FLIGHT',256,46);
  c.fillStyle='#f4ecd6';c.font='900 42px Arial';let n=lv?lv.name:'Expedition';while(c.measureText(n).width>470&&n.length>4)n=n.slice(0,-2);c.fillText(n,256,108);
  c.fillStyle='#ffd23a';c.font='800 28px Arial';c.fillText((Net.code?'ROOM '+Net.code+'  \u00B7  ':'')+L.members.size+'/4 aboard',256,160);c.fillStyle='#8dff8d';c.font='700 20px Arial';c.fillText('Use the jump door to begin',256,198);screen.tex.needsUpdate=true}
 function drawPrompt(){
  if(!prompt)return;const ok=canOpen(),txt=L.jump?'':ok?(host()?'E \u00B7 Open the door':'E \u00B7 Jump!'):(host()?'':'Waiting for the host\u2026'),key=txt;if(key===promptKey)return;promptKey=key;prompt.visible=!!txt;if(!txt)return;
  const c=prompt.userData.cv.getContext('2d');c.clearRect(0,0,512,128);c.fillStyle=ok?'rgba(20,60,20,.85)':'rgba(40,30,20,.85)';c.beginPath();c.roundRect?c.roundRect(8,14,496,100,26):c.rect(8,14,496,100);c.fill();c.fillStyle=ok?'#8dff8d':'#f4ecd6';c.font='800 46px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,256,66);prompt.userData.tex.needsUpdate=true}

 // ---------- people ----------
 function basic(col,hat){
  const g=new THREE.Group(),m=c=>new THREE.MeshStandardMaterial({color:c,roughness:.8,flatShading:true});
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.32,.5,5,12),m(col));body.position.y=1.0;g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.34,16,12),m(0xf1c9a0));head.position.y=1.72;g.add(head);
  for(const x of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),m(0x14110f));e.scale.set(.8,1.3,.6);e.position.set(x*.12,.04,.31);head.add(e);const c=new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),m(0xf08a7a));c.scale.set(1,.6,.3);c.position.set(x*.2,-.08,.28);head.add(c)}
  const sm=new THREE.Mesh(new THREE.TorusGeometry(.07,.016,6,12,Math.PI),m(0x3a1f1a));sm.rotation.z=Math.PI;sm.position.set(0,-.1,.32);head.add(sm);
  const cap=new THREE.Mesh(new THREE.ConeGeometry(.34,.3,10),m(hat));cap.position.y=2.03;g.add(cap);
  const leg=new THREE.CylinderGeometry(.11,.12,.6,8);for(const x of[-.14,.14]){const l=new THREE.Mesh(leg,m(0x33405a));l.position.set(x,.3,0);g.add(l)}
  const pk=new THREE.Mesh(new THREE.BoxGeometry(.5,.65,.28),m(0xa0522d));pk.position.set(0,1.05,.3);g.add(pk);
  const arm=new THREE.CylinderGeometry(.08,.09,.7,8),arms=[];for(const x of[-1,1]){const a=new THREE.Mesh(arm,m(col)),pv=new THREE.Group();pv.position.set(x*.42,1.35,0);a.position.y=-.3;pv.add(a);g.add(pv);arms.push(pv)}
  g.userData.basic={arms,body};return g}
 function mkAv(m){let g=null;if(typeof Anim!=='undefined'&&Anim.mkAvatar){try{g=Anim.mkAvatar(m.c,m.h,m.cs||{})}catch(e){g=null}}if(!g)g=basic(m.c,m.h);return g}
 function tagFor(){const cv=document.createElement('canvas');cv.width=320;cv.height=80;const sp=billboard({cv,tex:new THREE.CanvasTexture(cv)},2.2,.55);sp.position.y=2.45;sp.renderOrder=10;sp.userData.key='';return sp}
 function drawTag(m){const sp=m.tag,u=sp.userData,key=m.n+'|'+(m.ready?1:0)+'|'+(m.host?1:0);if(u.key===key)return;u.key=key;
  const c=u.cv.getContext('2d');c.clearRect(0,0,320,80);c.fillStyle='rgba(20,12,8,.72)';c.beginPath();c.roundRect?c.roundRect(10,10,300,60,16):c.rect(10,10,300,60);c.fill();
  c.fillStyle=m.ready||m.host?'#8dff8d':'#f4ecd6';c.font='800 30px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText((m.host?'\u{1F451} ':m.ready?'\u2714 ':'')+m.n,160,41);u.tex.needsUpdate=true}
 function upsert(id,d){
  let m=L.members.get(id);const key=JSON.stringify([d.c,d.h,d.cs]);
  if(!m){m={id,n:'Scout',c:'#2fb8b0',h:'#f0a030',cs:{},ready:false,host:false,me:false,seen:0,g:null,tag:null,key:'',emote:null,et:-1,pos:null};L.members.set(id,m)}
  Object.assign(m,{n:String(d.n||'Scout').slice(0,12),c:d.c||m.c,h:d.h||m.h,cs:d.cs||m.cs,ready:!!d.ready,host:String(id)==='1',seen:performance.now()});
  if(!m.g||m.key!==key){m.key=key;if(m.g)CAB.remove(m.g);m.g=mkAv(m);CAB.add(m.g);if(!m.tag)m.tag=tagFor();m.g.add(m.tag);if(m.pos)m.g.position.copy(m.pos)}
  return m}
 function selfData(){return{n:S.name,c:S.col,h:S.hat,cs:cos(),ready:L.ready||host()}}
 function beat(){if(!Net.role||!(Net.open||host()))return;const d=selfData(),e=L.emote;Net.send({t:'x',k:'lobby',n:d.n,c:d.c,h:d.h,cs:d.cs,r:d.ready?1:0,em:e?e.k:0,et:e?e.n:0});hb=0}
 L.recv=m=>{if(!LG)return;const id=String(m.id);if(id===myKey())return;const x=upsert(id,{n:m.n,c:m.c,h:m.h,cs:m.cs,ready:!!m.r});
  if(m.em&&m.et!==x.et)x.emote={k:m.em,t0:performance.now()};if(!m.em)x.emote=null;x.et=m.et};
 L.left=id=>{if(id==='*'){for(const k of [...L.members.keys()])if(k!==myKey())drop(k);return}drop(String(id))};
 function drop(k){const m=L.members.get(k);if(!m)return;if(m.g&&CAB)CAB.remove(m.g);L.members.delete(k)}
 Evt.on('netjoin',()=>beat());

 // ---------- panel ----------
 function css(){if(document.getElementById('lobbycss'))return;const s=document.createElement('style');s.id='lobbycss';s.textContent=`
 #menu.lobby #note,#menu.lobby #hstart,#menu.lobby #jstart{display:none!important}
 #lobbyui{position:fixed;right:3vw;bottom:3.5vh;width:min(540px,52vw);z-index:3;background:rgba(24,14,8,.78);border:3px solid #6b4423;border-radius:16px;padding:12px 14px;color:#f4ecd6;font-family:"Fredoka","Arial Rounded MT Bold",system-ui,sans-serif;box-shadow:0 14px 40px #000a;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
 #lobbyui.hide{display:none}
 #lobbyui .lh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:8px}#lobbyui .lh b{font-size:19px;letter-spacing:.05em}#lobbyui .lh span{font-size:13px;opacity:.8;font-weight:700}
 #lobbyui .lr{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
 #lobbyui .lc{display:flex;align-items:center;gap:6px;padding:4px 10px 4px 6px;border-radius:20px;background:#ffffff14;font-size:14px;font-weight:700}#lobbyui .lc i{width:14px;height:14px;border-radius:50%;border:2px solid #f4ecd6}#lobbyui .lc em{font-style:normal;opacity:.9}
 #lobbyui .lb{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
 #lobbyui .lbb{cursor:pointer;user-select:none;padding:7px 12px;border-radius:10px;border:2px solid #6b4423;background:linear-gradient(#cf9a55,#b17a3c);color:#2b1a0e;font-weight:800;font-size:14px;box-shadow:0 3px 0 #3a230e}#lobbyui .lbb:hover{filter:brightness(1.1)}#lobbyui .lbb:active{transform:translateY(2px);box-shadow:0 1px 0 #3a230e}
 #lobbyui .lbb.on{background:linear-gradient(#8dff8d,#52c552)}#lobbyui .lbb.em{padding:6px 10px;font-size:18px;background:linear-gradient(#e6d9b4,#d3c394)}
 #lobbyui .lbb.door{flex:1 1 100%;text-align:center;font-size:17px;padding:10px;background:linear-gradient(#ffd23a,#f0a800);margin-bottom:4px}#lobbyui .lbb.door.off{background:linear-gradient(#bdb39a,#9a9078);opacity:.8;cursor:default}
 #lobbyui .hint{flex:1 1 100%;font-size:12px;opacity:.75;margin-top:2px;font-weight:600}
 #lbfade{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:4;transition:opacity .7s ease}
 @media(max-width:900px){#lobbyui{left:3vw;right:3vw;width:auto;bottom:2vh}}`;document.head.appendChild(s)}
 function buildUI(){
  css();ui=document.createElement('div');ui.id='lobbyui';ui.className='hide';
  ui.innerHTML='<div class="lh"><b>Jump plane</b><span id="lbsub"></span></div><div class="lr" id="lbr"></div><div class="lb"><div class="lbb door" id="lbdoor" role="button" tabindex="0">Open the door</div><div class="lbb" id="lbready" role="button" tabindex="0">Ready</div>'+EMO.map(e=>'<div class="lbb em" role="button" tabindex="0" data-e="'+e[0]+'" title="'+e[2]+'">'+e[1]+'</div>').join('')+'</div><div class="hint" id="lbhint"></div>';
  document.body.appendChild(ui);fade=document.createElement('div');fade.id='lbfade';document.body.appendChild(fade);
  for(const b of ui.querySelectorAll('.lbb')){b.addEventListener('mousedown',e=>e.stopPropagation());b.addEventListener('click',()=>{
   if(b.id==='lbdoor'){L.interact();return}
   if(b.id==='lbready'){L.ready=!L.ready;beat();return}
   const k=b.dataset.e,cur=L.emote;L.emote=(cur&&cur.k===k&&k==='sit')?null:{k,t0:performance.now(),n:++nonce};beat()})}}
 function refreshUI(){
  const h=host(),lv=(typeof LEVELS!=='undefined'&&LEVELS[(Net.level||1)-1])||null,arr=[...L.members.values()].sort((a,b)=>(+a.id)-(+b.id)),ok=canOpen();
  const key=arr.map(m=>m.id+m.n+m.ready+m.c).join(',')+'|'+h+'|'+(lv?lv.name:'')+'|'+Net.code+'|'+L.ready+'|'+ok+'|'+(L.jump?1:0);if(key===rosterKey)return;rosterKey=key;
  ui.querySelector('#lbsub').textContent=(lv?lv.name+' \u00B7 ':'')+arr.length+'/4 scouts'+(Net.code?' \u00B7 room '+Net.code:'');
  ui.querySelector('#lbr').innerHTML=arr.map(m=>'<div class="lc"><i style="background:'+esc(m.c)+'"></i>'+esc(m.n)+'<em>'+(m.host?'\u{1F451}':m.ready?'\u2714':'')+'</em></div>').join('');
  const rb=ui.querySelector('#lbready');rb.style.display=h?'none':'';rb.classList.toggle('on',L.ready);rb.textContent=L.ready?'Ready \u2714':'Ready';
  const db=ui.querySelector('#lbdoor');db.classList.toggle('off',!ok||!!L.jump);db.textContent=L.jump?'Jumping\u2026':ok?(h?'\u{1F6AA} Open the door and jump':'\u{1F6AA} Jump!'):'\u{1F6AA} Waiting for the host to open the door';
  const ready=arr.filter(m=>m.ready||m.host).length;ui.querySelector('#lbhint').textContent=h?(arr.length<2?'Waiting for friends. Share the room code shown on the screen.':ready+' of '+arr.length+' ready. Click the door (or press E) when everyone is set.'):'The host opens the door. Press Ready so they know you are set.'}

 // ---------- door interaction + start sequence ----------
 L.interact=()=>{
  if(!L.on||L.jump)return;
  if(!canOpen()){if(typeof Game!=='undefined')Game.msg('Only the host can open the door. You can jump once they have started.',3);return}
  const b=document.getElementById(host()?'hstart':'jstart');
  if(!b||b.disabled){if(typeof Game!=='undefined')Game.msg(host()?'The expedition is still loading, try again in a moment.':'Still connecting\u2026',2.5);return}
  setHover(false);L.jump={t:0,pressed:false};rosterKey='';if(fade)fade.style.background='#fff';cine(true)}
 function cine(on){const m=document.getElementById('menu');if(ui)ui.classList.toggle('hide',on);if(m)m.classList.toggle('cinematic-hidden',on)}
 function jumpStep(dt){
  const J=L.jump;J.t+=dt;doorOpen=sm(J.t/1.0);
  if(J.t>2.2&&fade&&fade.style.opacity!=='1'){fade.style.transition='opacity .6s ease';fade.style.opacity=1}
  if(J.t>2.9&&!J.pressed){J.pressed=true;const b=document.getElementById(host()?'hstart':'jstart');if(b&&!b.disabled)b.click();else J.t=99}
  if(J.t>14||(J.pressed&&J.t>9&&!Ctx.P.on)){L.jump=null;rosterKey='';cine(false);if(fade){fade.style.transition='opacity .6s ease';fade.style.opacity=0;setTimeout(()=>{if(fade&&!L.jump)fade.style.background='#000'},700)}}   // the start never happened: close the door and carry on
 }

 // ---------- per frame ----------
 const isActive=()=>{const P=Ctx.P;if(P.on||P.paused)return false;if(L.pg!=='phost'&&L.pg!=='pjoin')return false;return(Net.role==='host'&&!!Net.code)||(Net.role==='guest'&&!!Net.open)};
 L.page=p=>{L.pg=p};
 L.leave=()=>{if(L.on){L.on=false;toggle(false)}};   // main.js calls this the moment P.on turns true (the camera hook is not called while playing)
 function toggle(on){
  const cam=Ctx.camera,menu=document.getElementById('menu');
  if(on){if(!LG){build();buildUI()}base=new THREE.Vector3(Ctx.PX,Ctx.PEAK+320,Ctx.PZ);LG.position.copy(base);LG.visible=true;ui.classList.remove('hide');fov0=cam.fov;cam.fov=66;cam.updateProjectionMatrix();
   upsert(myKey(),selfData()).me=true;hb=9;rosterKey='';screenKey='';promptKey='';doorOpen=0;L.jump=null;
   if(fade){fade.style.background='#000';fade.style.transition='none';fade.style.opacity=1;requestAnimationFrame(()=>requestAnimationFrame(()=>{fade.style.transition='opacity .8s ease';fade.style.opacity=0}))}}
  else{if(LG)LG.visible=false;if(ui)ui.classList.add('hide');cam.fov=fov0;cam.updateProjectionMatrix();setHover(false);for(const k of [...L.members.keys()])drop(k);L.ready=false;L.emote=null;L.jump=null;doorOpen=0;{const m=document.getElementById('menu');if(m)m.classList.remove('cinematic-hidden')}
   if(fade){fade.style.transition='opacity .9s ease';fade.style.opacity=0;setTimeout(()=>{if(fade&&!L.on)fade.style.background='#000'},1000)}}
  if(menu)menu.classList.toggle('lobby',on)}
 const _p=new THREE.Vector3(),_l=new THREE.Vector3();
 L.camera=(cam,dt)=>{
  const on=isActive();if(on!==L.on){L.on=on;toggle(on)}if(!on)return false;
  t+=dt;hb+=dt;const now=performance.now(),h=host();
  const me=upsert(myKey(),selfData());me.me=true;me.host=h;
  if(hb>1.2)beat();
  for(const [k,m] of [...L.members])if(!m.me&&now-m.seen>6000)drop(k);
  if(L.emote&&now-L.emote.t0>(DUR[L.emote.k]||5)*1000){L.emote=null;beat()}me.emote=L.emote?{k:L.emote.k,t0:L.emote.t0}:null;
  if(L.jump)jumpStep(dt);else doorOpen+=(0-doorOpen)*Math.min(1,dt*3);
  // players stand in a row toward the front, facing the camera
  const arr=[...L.members.values()].sort((a,b)=>(+a.id)-(+b.id)),n=arr.length,asp=cam.aspect||1.6,wide=asp>1.25,cx=wide?-1.25:0,cz=5.6;
  arr.forEach((m,i)=>{const x=(i-(n-1)/2)*1.15+(wide?.25:0),z=-1.9;
   if(!m.pos)m.pos=new THREE.Vector3(x,0,z);else m.pos.lerp(_p.set(x,0,z),1-Math.exp(-dt*4));
   m.g.position.copy(m.pos);m.g.rotation.y=Math.atan2(cx-m.pos.x,cz-m.pos.z)+Math.PI;drawTag(m);animate(m,dt,now)});
  // plane: turbulence, door slide, jump lamp, outside clouds streaming past
  CAB.rotation.z=Math.sin(t*.9)*.006+Math.sin(t*2.3)*.003+doorOpen*Math.sin(t*17)*.004;CAB.position.y=Math.sin(t*1.7)*.02;
  doorSlide.position.z=-doorOpen*(DW*2-.1);
  const ok=canOpen();lamp.material.color.setHex(L.jump?0x39ff6a:ok?(Math.sin(t*4)>0?0x39ff6a:0x1f8a3a):0xff3b2b);handle.material.emissiveIntensity=hover?1.8:ok?.6+Math.sin(t*4)*.25:.15;
  const sp=(14+doorOpen*26)*dt;for(const c of clouds){c.position.z+=sp;if(c.position.z>Z1*4)c.position.z-=(Z1-Z0)*8}
  drawScreen();drawPrompt();refreshUI();
  // camera: stands near the left, looking down the aisle (the door is on the right); the jump pushes it out of the door and tips it down at the island
  _p.set(cx+Math.sin(t*.3)*.05,1.62+Math.sin(t*1.7)*.02,cz);_l.set(cx+1.0,1.3,-1.9);
  if(L.jump){const u=sm((L.jump.t-.6)/1.6),v=sm((L.jump.t-1.7)/1.1);_p.lerp(new THREE.Vector3(W-1.3,1.55,ZD),u);_l.lerp(new THREE.Vector3(W+10,1.0-v*9,ZD),u)}
  cam.position.set(base.x+_p.x,base.y+_p.y,base.z+_p.z);cam.lookAt(base.x+_l.x,base.y+_l.y,base.z+_l.z);
  if(L.jump){const k=doorOpen*.012;cam.position.x+=Math.sin(t*41)*k;cam.position.y+=Math.sin(t*37)*k}
  return true};
 function animate(m,dt,now){
  const e=m.emote&&now-m.emote.t0<(DUR[m.emote.k]||5)*1000?m.emote.k:null;if(!e)m.emote=null;
  const hk=m.g.userData.hiker;
  if(hk&&typeof Anim!=='undefined'&&Anim.drive){try{Anim.drive(hk,hk.g,{emote:e,hands:[null,null],rag:false,grounded:true,vy:0,speed:0,exert:0,load:0},dt);return}catch(err){}}
  const b=m.g.userData.basic;if(!b)return;const ph=now/1000;b.body.position.y=1.0+Math.sin(ph*2+(+m.id))*.012;
  b.arms[0].rotation.z=.1;b.arms[1].rotation.z=-.1;b.arms[0].rotation.x=b.arms[1].rotation.x=0;
  if(e==='wave')b.arms[1].rotation.z=-2.4+Math.sin(ph*9)*.4;else if(e==='cheer'){b.arms[0].rotation.z=2.7;b.arms[1].rotation.z=-2.7;m.g.position.y=Math.abs(Math.sin(ph*6))*.18}
  else if(e==='dance')m.g.rotation.z=Math.sin(ph*6)*.14;else if(e==='thumbs')b.arms[1].rotation.z=-1.4;if(e!=='cheer')m.g.position.y=0;if(e!=='dance')m.g.rotation.z=0}
 return L
})();
