// Social: everything that makes four players a team instead of four people on the same hill. Global `Social`.
//  emotes   : hold the emote key, move the mouse to a slice, release. Wave / cheer / point / clap / dance / high-five / thumbs-up / sit / look.
//  pings    : mark a route or hold for everyone (screen-edge markers with live distance)
//  rope     : tie in to a teammate; a taut rope catches falls and tugs you back toward them
//  help     : give a struggling climber a hand (restores some stamina, lowers their grip drain for a few seconds, hauls up a ragdolled friend)
//  high five: both players emote near each other = sparkle, sound and an achievement
//  voice    : proximity voice chat over WebRTC (louder as friends get closer, 3D positioned); push-to-talk or open mic
//  tags     : name tags with health, a mic icon when someone is talking, and a rope icon
// All traffic uses the generic {t:'x',k:kind,...} message (host relays it). Position/pose state still rides the regular 's' packet.
const Social=(()=>{
 const X={emote:null,rope:null,helpT:0,helpCd:0,helpRx:0,pings:[],ropeLine:null,wheelOn:false,talking:false,voiceOn:false};
 const EM=[['wave','\u{1F44B}','Wave'],['cheer','\u{1F64C}','Cheer'],['point','\u{1F449}','Point'],['clap','\u{1F44F}','Clap'],['dance','\u{1F57A}','Dance'],['highfive','\u270B','High five'],['thumbs','\u{1F44D}','Thumbs up'],['sit','\u{1FA91}','Sit'],];
 const DUR={reach:2,wave:3.6,cheer:6,point:4,clap:5,dance:9,highfive:6,thumbs:4,sit:600,look:5};
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);let wheelEl,pingBox,sel=-1,cur=V(),root;
 // ---------- UI scaffolding (injected so index.html stays small) ----------
 function ui(){if(wheelEl)return;const st=document.createElement('style');st.textContent=`
  #wheel{position:fixed;left:50%;top:50%;width:300px;height:300px;margin:-150px 0 0 -150px;pointer-events:none;z-index:6}
  #wheel .sl2{position:absolute;width:76px;height:76px;margin:-38px 0 0 -38px;border:3px solid var(--cream);border-radius:50%;background:#2b1a0ecc;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:30px;line-height:1;transition:transform .08s,background .08s}
  #wheel .sl2 small{font-size:10px;margin-top:2px;letter-spacing:.05em}#wheel .sl2.on{transform:scale(1.2);background:var(--wood);color:var(--ink)}
  #wheel .dot{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--note);box-shadow:0 0 0 2px #000a}
  #pings{position:fixed;inset:0;pointer-events:none;z-index:4;overflow:hidden}
  .ping{position:absolute;transform:translate(-50%,-50%);text-align:center;color:#fff;text-shadow:0 2px 0 #000a;font-size:12px;white-space:nowrap}
  .ping b{display:block;font-size:26px;line-height:1;filter:drop-shadow(0 2px 0 #000a)}
  .mic{position:fixed;left:18px;bottom:24px;padding:6px 12px;border-radius:14px;background:#0008;color:#fff;font-size:13px;pointer-events:none}.mic.on{background:#2fa84fcc}
  `;document.head.appendChild(st);
  wheelEl=document.createElement('div');wheelEl.id='wheel';wheelEl.className='hide';
  EM.forEach((e,i)=>{const a=i/EM.length*6.2832-1.5708,d=document.createElement('div');d.className='sl2';d.style.left=150+Math.cos(a)*105+'px';d.style.top=150+Math.sin(a)*105+'px';d.innerHTML=e[1]+'<small>'+e[2]+'</small>';wheelEl.appendChild(d)});
  const dot=document.createElement('div');dot.className='dot';dot.style.left=dot.style.top='150px';wheelEl.appendChild(dot);document.body.appendChild(wheelEl);
  pingBox=document.createElement('div');pingBox.id='pings';document.body.appendChild(pingBox);
  X.micEl=document.createElement('div');X.micEl.className='mic hide';document.body.appendChild(X.micEl)}
 // ---------- emotes ----------
 X.setEmote=k=>{if(!k){X.emote=null;return}X.emote={k,t0:performance.now()};Ctx.msg(EM.find(e=>e[0]===k)?EM.find(e=>e[0]===k)[1]+' '+k:k,1);if(typeof Sfx!=='undefined')Sfx.emote(null,k);Evt.emit('emote',{k})};
 X.curEmote=()=>{const e=X.emote;if(!e)return 0;if((performance.now()-e.t0)/1000>(DUR[e.k]||5)){X.emote=null;return 0}return e.k};
 function wheelMove(e){if(!X.wheelOn)return false;cur.x=clamp(cur.x+e.movementX*.9,-110,110);cur.y=clamp(cur.y+e.movementY*.9,-110,110);const d=wheelEl.querySelector('.dot');d.style.left=150+cur.x+'px';d.style.top=150+cur.y+'px';
  const slices=wheelEl.querySelectorAll('.sl2');sel=-1;if(Math.hypot(cur.x,cur.y)>40){const a=(Math.atan2(cur.y,cur.x)+1.5708+6.2832)%6.2832;sel=Math.round(a/6.2832*EM.length)%EM.length}slices.forEach((s,i)=>s.classList.toggle('on',i===sel));return true}
 // ---------- pings ----------
 function addPing(pos,id,name,col,life){const mine=X.pings.filter(p=>p.id===id);if(mine.length>=3){const o=mine[0];o.el.remove();X.pings.splice(X.pings.indexOf(o),1)}
  const el=document.createElement('div');el.className='ping';const ps=typeof Access!=='undefined'?Access.pingStyle(id,col):{g:'\u25C6',c:col};el.innerHTML='<b style="color:'+ps.c+'">'+ps.g+'</b><span></span>';pingBox.appendChild(el);X.pings.push({pos,id,name,col,el,t:0,life:life||40});if(typeof Sfx!=='undefined')Sfx.ping(pos)}
 X.addPing=(pos,id,name,col,life)=>addPing(pos,id,name,col,life);
 X.ping=()=>{const c=Ctx.camera,d=V(0,0,-1).transformDirection(c.matrixWorld),h=Ctx.march(c.position,d,500);if(!h){Ctx.msg('Nothing to ping there',1);return}
  const p=h.pt.clone().addScaledVector(h.n,.4);addPing(p,Net.myId,S.name,S.col);Net.open&&Net.send({t:'x',k:'ping',p:p.toArray().map(v=>+v.toFixed(1)),n:S.name,c:S.col});Evt.emit('ping',{pos:p})};
 const _p=V();
 function updatePings(dt){const cam=Ctx.camera,W=innerWidth,H=innerHeight;cam.updateMatrixWorld();
  for(let i=X.pings.length-1;i>=0;i--){const p=X.pings[i];p.t+=dt;if(p.t>(p.life||40)){p.el.remove();X.pings.splice(i,1);continue}
   _p.copy(p.pos).project(cam);const behind=_p.z>1;let x=(_p.x*.5+.5)*W,y=(-_p.y*.5+.5)*H;if(behind){x=W-x;y=H-y}
   const off=behind||x<30||x>W-30||y<40||y>H-60;x=clamp(x,30,W-30);y=clamp(y,40,H-70);p.el.style.left=x+'px';p.el.style.top=y+'px';p.el.style.opacity=clamp((40-p.t)/6,0,1);
   p.el.lastChild.textContent=p.name+' \u00B7 '+Math.round(p.pos.distanceTo(cam.position))+' m'+(off?'':'')}}
 // ---------- rope ----------
 const ROPE_L=11;
 function ropeTarget(){if(!X.rope)return null;const p=Ctx.peers.get(X.rope.id);return p?p:null}
 X.toggleRope=()=>{if(X.rope){const id=X.rope.id;X.rope=null;Net.open&&Net.send({t:'x',k:'rope',to:id,on:0});Ctx.msg('Rope untied',1.5);return}
  let best=null,bd=9;for(const [id,p] of Ctx.peers){const d=p.g.position.distanceTo(Ctx.P.p);if(d<bd){bd=d;best=id}}if(best===null){Ctx.msg('No teammate within 9 m to rope to',1.8);return}
  X.rope={id:best};Net.send({t:'x',k:'rope',to:best,on:1,n:S.name});Ctx.msg('Roped to '+Ctx.peers.get(best).n,2);if(typeof Sfx!=='undefined')Sfx.rope('click');Evt.emit('rope',{id:best})};
 function stepRope(dt){
  const t=ropeTarget(),P=Ctx.P;
  if(X.rope&&!t&&!Net.open)X.rope=null;
  if(!t){if(X.ropeLine)X.ropeLine.visible=false;X.tension=0;return}
  const my=V(P.p.x,P.p.y-.5,P.p.z),
        pr=t.g.position.clone().setY(t.g.position.y+1.1),
        delta=pr.clone().sub(my),dist=delta.length(),L=ROPE_L;
  const dir=dist>.001?delta.multiplyScalar(1/dist):V();
  const hang=!!(P.hand[0]||P.hand[1]);
  const excess=Math.max(0,dist-L);
  // A rope should feel slack until it catches, then stretch and damp the fall
  // rather than applying a sudden, frame-rate-dependent velocity impulse.
  X.tension=0;
  if(excess>0){
   const separating=Math.max(0,-P.v.dot(dir));
   const spring=Math.min(34,excess*15);
   const damping=Math.min(16,separating*2.1);
   const force=Math.min(42,spring+damping);
   X.tension=clamp(excess/2.4,0,1);
   const response=hang||P.groundT>0?.5:1;
   if(!P.rag){
    P.v.addScaledVector(dir,force*response*dt);
    // Small positional correction keeps the tether from stretching too far
    // after a long fall without teleporting the climber back to the partner.
    const correction=Math.min(excess*.12,1.25)*response;
    P.p.addScaledVector(dir,correction);
    if(P.v.y<-3&&pr.y>my.y-1)P.v.y*=Math.exp(-dt*(2.5+X.tension*2));
   }
   if(hang&&excess>.35)P.st-=Math.min(2.5,excess*.7)*dt;
   if(excess>2.5&&!X._tug){X._tug=1;if(typeof Sfx!=='undefined')Sfx.rope('creak')}
  }else X._tug=0;
  // Smooth 3D rope curve: slack hangs naturally, while a loaded line straightens.
  if(!X.ropeLine){
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(18*3),3));
   X.ropeLine=new THREE.Line(g,new THREE.LineBasicMaterial({color:0xd8c48a}));
   X.ropeLine.frustumCulled=false;Ctx.scene.add(X.ropeLine)
  }
  const a=X.ropeLine.geometry.attributes.position,
        from=my.clone().setY(my.y+.2),
        slack=Math.max(0,L-dist)*(.2+X.tension*.04),
        sway=Math.sin(performance.now()*.0018)*.035*(1-X.tension);
  X.ropeLine.visible=true;
  for(let i=0;i<18;i++){
   const u=i/17,curve=Math.sin(u*Math.PI),
         sag=slack*curve,
         lateral=sway*curve;
   a.setXYZ(i,
    from.x+(pr.x-from.x)*u+lateral,
    from.y+(pr.y-from.y)*u-sag,
    from.z+(pr.z-from.z)*u-lateral*.55)
  }
  a.needsUpdate=true
 }
 X.helpNearby=()=>{for(const [,p] of Ctx.peers){if(!p.dn&&(p.r||(p.h&&(p.h[0]||p.h[1])))&&p.g.position.distanceTo(Ctx.P.p)<3.6){X.help();return true}}return false};
 X.gripMul=()=>X.helpT>0?.2:1;   // a teammate's hand takes most of the strain off your grip
 X.steady=()=>X.helpT>0;        // 'steadied' by a teammate: gusts can't rip you off, ice/rain barely slips you (see hazards.js / weather.js)
 // ---------- help & high five ----------
 X.help=()=>{const P=Ctx.P;if(X.helpCd>0)return;let best=null,bd=3.6;for(const [id,p] of Ctx.peers){const d=p.g.position.distanceTo(P.p);const needs=!p.dn&&(p.r||(p.h&&(p.h[0]||p.h[1])));if(d<bd&&needs){bd=d;best=id}}
  if(best===null){Ctx.msg('No one nearby needs a hand',1.6);return}if(P.st<10){Ctx.msg('Too tired to help',1.5);return}P.st-=6;X.helpCd=1.5;Net.send({t:'x',k:'help',to:best,n:S.name});X.setEmote('reach');X.emote.k='reach';setTimeout(()=>{if(X.emote&&X.emote.k==='reach')X.emote=null},1300);Ctx.msg('You reach out a hand',1.5);Evt.emit('help',{id:best})};
 // ---------- voice ----------
 const V2={calls:new Map(),roster:[],stream:null};
 X.voiceStart=async()=>{if(X.voiceOn||!Net.open)return;if(typeof S.voiceMode==='undefined'||S.voiceMode==='off')return;
  try{V2.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false})}catch(e){Ctx.msg('Microphone unavailable: '+(e.message||e),3);return}
  X.voiceOn=true;if(S.voiceMode==='ptt')V2.stream.getAudioTracks().forEach(t=>t.enabled=false);
  const pr=Net.peer;if(pr&&!pr._ssVoice){pr._ssVoice=1;pr.on('call',c=>{c.answer(V2.stream);hook(c)})}callAll();Ctx.msg('Voice chat on ('+(S.voiceMode==='ptt'?'hold '+keyName(S.keys.voice)+' to talk':'open mic')+')',3)};
 X.voiceStop=()=>{X.voiceOn=false;for(const [id,c] of V2.calls){try{c.close()}catch{}if(typeof Sfx!=='undefined')Sfx.voiceOff(id)}V2.calls.clear();if(V2.stream){V2.stream.getTracks().forEach(t=>t.stop());V2.stream=null}X.talking=false};
 const idOf=pid=>{const r=V2.roster.find(r=>r.pid===pid);return r?r.id:null};
 function hook(c){c.on('stream',s=>{const id=idOf(c.peer);if(id!==null&&typeof Sfx!=='undefined')Sfx.voice(id,s);V2.calls.set(id,c)});c.on('close',()=>{const id=idOf(c.peer);if(typeof Sfx!=='undefined'&&id!==null)Sfx.voiceOff(id);V2.calls.delete(id)})}
 function callAll(){if(!X.voiceOn||!Net.peer)return;for(const r of V2.roster){if(r.id===Net.myId||V2.calls.has(r.id)||Net.myId>r.id)continue;try{const c=Net.peer.call(r.pid,V2.stream);hook(c);V2.calls.set(r.id,c)}catch(e){console.warn('call',e)}}}
 function sendRoster(){if(Net.role!=='host')return;const list=[{id:1,pid:Net.peer.id}];for(const s of Net.slots)if(!s.gone&&s.conn.open)list.push({id:s.id,pid:s.conn.peer});V2.roster=list;Net.send({t:'x',k:'roster',list});if(X.voiceOn)callAll()}
 X.onJoin=()=>{setTimeout(sendRoster,600)};
 // ---------- name tags ----------
 X.makeTag=name=>{const c=document.createElement('canvas');c.width=256;c.height=96;const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,fog:false,transparent:true}));s.scale.set(2.4,.9,1);s.position.y=2.55;s.renderOrder=950;s.userData={c,t,key:'',name};return s};
 X.tag=(p,tag)=>{const u=tag.userData,key=[p.n,Math.round((p.hp||100)/5),p.talk?1:0,p.dn?1:0,X.rope&&X.rope.id===p.id?1:0].join('|');const d=p.g.position.distanceTo(Ctx.camera.position);tag.material.opacity=clamp((90-d)/30,0,1);{const k=clamp(d/16,.7,2.4);tag.scale.set(2.4*k,.9*k,1)}
  if(key===u.key)return;u.key=key;const x=u.c.getContext('2d');x.clearRect(0,0,256,96);x.font='bold 36px sans-serif';x.textAlign='center';x.lineWidth=6;x.strokeStyle='#000';x.fillStyle='#fff';x.strokeText(p.n,128,38);x.fillText(p.n,128,38);
  x.fillStyle='#000a';x.fillRect(48,54,160,12);const h=clamp((p.hp||100)/100,0,1);x.fillStyle=h>.5?'#7fd22f':h>.25?'#f8c93c':'#f2501e';x.fillRect(50,56,156*h,8);
  if(p.talk){x.font='26px sans-serif';x.fillText('\u{1F3A4}',232,38)}if(p.dn){x.font='bold 28px sans-serif';x.fillStyle='#ff5a4a';x.fillText('DOWN',128,92)}if(X.rope&&X.rope.id===p.id){x.font='26px sans-serif';x.fillText('\u{1FAA2}',24,38)}u.t.needsUpdate=true};
 // ---------- incoming ----------
 X.recv=m=>{const P=Ctx.P,peer=Ctx.peers.get(m.id);
  switch(m.k){
   case 'ping':addPing(V(...m.p),m.id,m.n||'Scout',m.c||'#ffd27a');Ctx.msg((m.n||'Scout')+' pinged a spot',1.4);break;
   case 'rope':if(m.to===Net.myId){if(m.on){X.rope={id:m.id};Ctx.msg('Roped to '+(m.n||'a teammate'),2);if(typeof Sfx!=='undefined')Sfx.rope('click')}else if(X.rope&&X.rope.id===m.id){X.rope=null;Ctx.msg('Rope untied',1.5)}}break;
   case 'help':if(m.to===Net.myId){
    // A real boost: the refill scales with how spent you are (+30 when fresh .. +65 when empty), grip drain drops to 20% and you are 'steadied' for 12 s.
    // A second hand within 10 s of the last is only a small top-up, so two friends can't pass free stamina back and forth forever.
    const fresh=X.helpRx<=0,gain=fresh?30+Math.max(0,1-P.st/P.stMax)*35:8;
    P.st=Math.min(P.stMax,P.st+gain);
    if(fresh){X.helpT=12;X.helpRx=10;P.slipT=0;P.handLost=[0,0];if(!P.rag)P.regrab=0}else X.helpT=Math.max(X.helpT,4);
    Ctx.msg((m.n||'A teammate')+' gives you a hand! +'+Math.round(gain)+' stamina'+(fresh?', steady grip for 12 s':''),3);Evt.emit('helped',{});if(P.rag&&Ctx.getUp)Ctx.getUp()}break;
   case 'talk':if(peer)peer.talk=!!m.on;break;
   case 'roster':V2.roster=m.list;if(X.voiceOn)callAll();break;
   case 'summit':Evt.emit('peerSummit',m);break;
   case 'photo':Evt.emit('photo',m);break;
   case 'claw':if(typeof Claw!=='undefined')Claw.recv(m);break;
   default:if(typeof Gear!=='undefined')Gear.recv(m)
  }};
 // ---------- per frame ----------
 X.update=dt=>{if(!wheelEl)ui();const P=Ctx.P;X.helpT=Math.max(0,X.helpT-dt);X.helpCd=Math.max(0,X.helpCd-dt);X.helpRx=Math.max(0,X.helpRx-dt);
  if(P.on){const e=X.emote;if(e&&e.k!=='reach'){const moved=P.groundT<=0||P.hand[0]||P.hand[1]||P.rag||(typeof keys!=='undefined'&&(keys[S.keys.fwd]||keys[S.keys.back]||keys[S.keys.left]||keys[S.keys.right]))&&e.k!=='dance'&&e.k!=='clap';if(moved&&performance.now()-e.t0>400)X.emote=null}
   X.curEmote();updatePings(dt);stepRope(dt)}
  else if(X.ropeLine)X.ropeLine.visible=false;
  // high five: my emote + a teammate's within 3.3 m
  if(X.emote&&X.emote.k==='highfive'&&!X.hfDone)for(const p of Ctx.peers.values())if(p.a==='highfive'&&p.g.position.distanceTo(P.p)<3.3){X.hfDone=1;if(typeof Sfx!=='undefined')Sfx.emote(null,'highfive');if(typeof Life!=='undefined')Life.puff(P.p.clone().lerp(p.g.position,.5).setY(P.p.y+.3),'snow',14,2.2,.3);Evt.emit('highfive',{});Ctx.msg('High five!',1.6);break}
  if(!X.emote||X.emote.k!=='highfive')X.hfDone=0;
  // voice: 3D position per speaker, mic indicator
  if(X.voiceOn&&typeof Sfx!=='undefined')for(const [id,p] of Ctx.peers)Sfx.voicePos(id,p.g.position.clone().setY(p.g.position.y+1.5));
  X.micEl.classList.toggle('hide',!X.voiceOn||!P.on);if(X.voiceOn){X.micEl.textContent=S.voiceMode==='ptt'?(X.talking?'\u{1F3A4} Talking':'\u{1F3A4} Hold '+keyName(S.keys.voice)):'\u{1F3A4} Mic open';X.micEl.classList.toggle('on',X.talking||S.voiceMode==='open')}
  if(!Net.open&&X.voiceOn)X.voiceStop();if(!Net.open&&X.rope)X.rope=null};
 // ---------- input ----------
 function key(e,down){const P=Ctx.P;if(!P||!P.on||e.repeat&&down)return;const K=S.keys,c=e.code;
  if(c===K.emote){if(down){X._gT=performance.now();X.wheelOn=true;cur.set(0,0,0);sel=-1;wheelEl.classList.remove('hide');wheelEl.querySelectorAll('.sl2').forEach(s=>s.classList.remove('on'));const d=wheelEl.querySelector('.dot');d.style.left=d.style.top='150px'}
   else if(X.wheelOn){X.wheelOn=false;wheelEl.classList.add('hide');if(sel>=0)X.setEmote(EM[sel][0]);else if(performance.now()-X._gT<300)X.ping();else if(X.emote)X.setEmote(null)}}
  if(c===K.rope&&!down&&typeof Team!=='undefined')Team.ropeRelease();
  if(!down)return;
  if(c===K.ping)X.ping();else if(c===K.rope){if(typeof Team!=='undefined')Team.ropePress();else X.toggleRope()}else if(c===K.help)X.help();
  if(c===K.voice&&S.voiceMode==='ptt'&&V2.stream){X.talking=true;V2.stream.getAudioTracks().forEach(t=>t.enabled=true);Net.open&&Net.send({t:'x',k:'talk',on:1})}}
 addEventListener('keydown',e=>key(e,true));
 addEventListener('keyup',e=>{key(e,false);if(e.code===S.keys.voice&&S.voiceMode==='ptt'&&V2.stream){X.talking=false;V2.stream.getAudioTracks().forEach(t=>t.enabled=false);Net.open&&Net.send({t:'x',k:'talk',on:0})}});
 addEventListener('mousemove',e=>{if(wheelMove(e))e.stopImmediatePropagation()},true);
 if(document.body)ui();else document.addEventListener('DOMContentLoaded',ui);
 // peers joining => (host) publish the voice roster; leaving clears pings/ropes
 Evt.on('netjoin',()=>X.onJoin());
 return X})();
