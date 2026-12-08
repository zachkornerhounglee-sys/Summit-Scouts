// mp.js - multiplayer quality of life. Exposes a safe window.__SummitMP handoff. Everything rides the generic {t:'x',k:'$...'} message (the host relays it), so net.js needs no new message types.
//  chat      : Enter opens a chat box (works in the lobby too), Enter sends, Esc cancels. /me action, /invite (copy a join link), /help. A phone gets a chat button.
//  notices   : "Sam joined", "Sam left", "Sam is down" appear in the chat feed (also kept in the log while the feed fades)
//  player list: hold Tab for the room code, everybody's altitude, health and ping
//  markers   : teammates who are off-screen get an edge arrow with their name and distance
//  invite    : opening the game with ?room=1234 fills in (and joins) that room
const MP=(()=>{
 const X={};let box,logEl,inp,listEl,markEl,btn,typing=false,lastSent=0,pingT=0,listT=0,showList=false,joinedNote=0;
 const rtt=new Map(),held=new Set(),mk=new Map(),rate=new Map(),lines=[];
 const clean=s=>String(s==null?'':s).replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,140);
 const colOf=c=>/^#[0-9a-f]{3,8}$/i.test(c||'')?c:'#f2e6c9';
 const live=()=>{try{return !!Net.open}catch(e){return false}};
 const playing=()=>{const P=Ctx.P;return !!P&&(P.on||(typeof Lobby!=='undefined'&&Lobby.on))};
 const kn=c=>{try{return typeof keyName==='function'?keyName(c):String(c)}catch(e){return String(c)}};
 function ui(){if(box)return;
  const st=document.createElement('style');st.textContent=`
  #mpchat{position:fixed;left:14px;bottom:70px;width:min(420px,70vw);z-index:9;pointer-events:none;font:14px/1.35 system-ui,sans-serif;color:#fff}
  #mpchat .ln{padding:2px 8px;margin-top:2px;border-radius:6px;background:#000a;text-shadow:0 1px 0 #000;word-break:break-word;transition:opacity .4s}
  #mpchat .ln b{margin-right:6px}#mpchat .ln.sys{color:#ffe9a8;font-style:italic}#mpchat .ln.me{font-style:italic}
  #mpin{display:none;pointer-events:auto;width:100%;box-sizing:border-box;margin-top:4px;padding:6px 8px;border-radius:6px;border:2px solid #f2e6c9;background:#000c;color:#fff;font:14px system-ui,sans-serif;outline:none}
  #mpchat.typing #mpin{display:block}
  #mplist{position:fixed;left:50%;top:14%;transform:translateX(-50%);min-width:min(460px,90vw);z-index:9;pointer-events:none;display:none;background:#1b1209e6;border:2px solid #f2e6c9;border-radius:10px;padding:10px 14px;color:#fff;font:14px system-ui,sans-serif}
  #mplist h4{margin:0 0 6px;font-size:15px;letter-spacing:.04em}#mplist table{width:100%;border-collapse:collapse}#mplist td{padding:3px 8px 3px 0;white-space:nowrap}#mplist td.r{text-align:right}
  #mplist i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:7px;vertical-align:-1px;box-shadow:0 0 0 1px #000a}
  #mpmarks{position:fixed;inset:0;z-index:5;pointer-events:none;overflow:hidden}
  #mpmarks .mk{position:absolute;transform:translate(-50%,-50%);padding:3px 8px;border-radius:12px;background:#000b;color:#fff;font:12px system-ui,sans-serif;white-space:nowrap;border:2px solid #fff}
  #mpmarks .mk .ar{display:inline-block;margin-right:4px}
  #mpbtn{position:fixed;left:12px;top:64px;z-index:9;width:44px;height:44px;border-radius:50%;border:2px solid #f2e6c9;background:#000a;color:#fff;font-size:20px;display:none}`;
  document.head.appendChild(st);
  box=document.createElement('div');box.id='mpchat';logEl=document.createElement('div');inp=document.createElement('input');inp.id='mpin';inp.type='text';inp.maxLength=140;inp.autocomplete='off';inp.placeholder='Message your team… (Enter to send, Esc to cancel)';
  box.appendChild(logEl);box.appendChild(inp);document.body.appendChild(box);
  listEl=document.createElement('div');listEl.id='mplist';document.body.appendChild(listEl);
  markEl=document.createElement('div');markEl.id='mpmarks';document.body.appendChild(markEl);
  btn=document.createElement('button');btn.id='mpbtn';btn.textContent='\u{1F4AC}';btn.onclick=()=>open();document.body.appendChild(btn);
  const stop=e=>{e.stopPropagation()};
  inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();close(true)}else if(e.key==='Escape'){e.preventDefault();close(false)}});
  inp.addEventListener('keyup',stop);inp.addEventListener('keypress',stop);inp.addEventListener('blur',()=>{if(typing)close(false)})}
 // ---------- feed ----------
 function line(name,color,text,kind){ui();const d=document.createElement('div');d.className='ln'+(kind?' '+kind:'');
  if(name){const b=document.createElement('b');b.textContent=name;b.style.color=colOf(color);d.appendChild(b)}
  d.appendChild(document.createTextNode(text));logEl.appendChild(d);const o={d,t:performance.now()};lines.push(o);
  while(lines.length>40){const q=lines.shift();q.d.remove()}}
 const sys=t=>line('','',t,'sys');
 X.sys=sys;
 X.joined=p=>{if(p&&p.n)sys(p.n+' joined the climb');setTimeout(()=>{try{if(typeof Friends!=='undefined')Friends.hello()}catch(e){}},1500)};
 X.left=(name,why)=>{if(name)sys(name+' '+(why||'left'))};
 // ---------- typing ----------
 function releaseHeld(){try{for(const c of [...held])window.dispatchEvent(new KeyboardEvent('keyup',{code:c,bubbles:true}))}catch(e){}held.clear();try{for(const k in Ctx.keys)Ctx.keys[k]=0}catch(e){}}
 function open(){if(typing||!live()||!playing())return;ui();typing=true;releaseHeld();inp.value='';box.classList.add('typing');setTimeout(()=>{try{inp.focus({preventScroll:true})}catch(e){}},0)}
 function close(send){if(!typing)return;typing=false;const v=inp.value;inp.value='';box.classList.remove('typing');inp.blur();if(send&&v.trim())submit(v)}
 function link(){const c=Net.code;return c?location.origin+location.pathname+'?room='+c:null}
 function submit(raw){const now=performance.now();if(now-lastSent<700){sys('Slow down a little.');return}lastSent=now;let t=clean(raw);if(!t)return;
  if(t[0]==='/'){const w=t.split(/\s+/)[0].toLowerCase(),rest=t.slice(w.length).trim();
   if(w==='/help'){sys('Chat: Enter to talk, /me action, /invite copies a join link, /friends opens your friend list, hold Tab for the player list.');return}
   if(w==='/friends'||w==='/friend'){if(typeof Friends!=='undefined')Friends.command(rest);else sys('Friends are not available.');return}
   if(w==='/invite'){const l=link();if(!l){sys('Open a room first.');return}try{navigator.clipboard.writeText(l);sys('Invite link copied: '+l)}catch(e){sys('Invite link: '+l)}return}
   if(w==='/me'&&rest){send(rest,1);return}
   sys('Unknown command. Try /help');return}
  send(t,0)}
 function send(t,me){const S=Ctx.S;try{Net.send({t:'x',k:'$chat',n:S.name,c:S.col,m:t,me:me?1:0})}catch(e){}line(S.name,S.col,me?' '+t:t,me?'me':'')}
 // ---------- incoming ----------
 X.recv=m=>{try{
  if(m.k==='$chat'){const now=performance.now(),r=rate.get(m.id)||[];const rr=r.filter(x=>now-x<4000);if(rr.length>=6)return true;rr.push(now);rate.set(m.id,rr);
   const p=Ctx.peers.get(m.id),name=clean((p&&p.n)||m.n||'Player').slice(0,24),txt=clean(m.m);if(!txt)return true;line(name,(p&&p.c)||m.c,m.me?' '+txt:txt,m.me?'me':'');try{if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(900,.05,.08)}catch(e){}}
  else if(m.k==='$ping'){if(Net.role==='host')Net.send({t:'x',k:'$pong',to:m.id,s:m.s})}
  else if(m.k==='$pong'){if(m.to===Net.myId&&Number.isFinite(m.s)){const v=Math.max(1,Math.round(performance.now()-m.s));rtt.set(Net.myId,v);Net.send({t:'x',k:'$rtt',v})}}
  else if(m.k==='$fire'||m.k==='$flare'||m.k==='$whistle'){const p=Array.isArray(m.p)&&m.p.length===3&&m.p.every(Number.isFinite)?m.p:null,pe=Ctx.peers.get(m.id);if(p&&pe){
   if(m.k==='$fire'&&Ctx.placeFire)Ctx.placeFire(p[0],p[2],p[1],240);
   else if(m.k==='$flare'&&Ctx.spawnFlare)Ctx.spawnFlare(new Ctx.THREE.Vector3(p[0],p[1],p[2]),m.id,pe.n||'Scout');
   else if(m.k==='$whistle'&&Ctx.hearWhistle)Ctx.hearWhistle(new Ctx.THREE.Vector3(p[0],p[1],p[2]),m.id,pe.n||'Scout')}}
  else if(m.k==='$hi'){const p=Ctx.peers.get(m.id);if(p&&typeof Friends!=='undefined')Friends.onHi(m,p)}
  else if(m.k==='$rtt'){if(Number.isFinite(m.v))rtt.set(m.id,Math.min(9999,Math.max(0,m.v|0)))}
 }catch(e){}return true};
 // ---------- Tab list ----------
 function buildList(){const S=Ctx.S,P=Ctx.P;listEl.textContent='';const h=document.createElement('h4'),n=1+Ctx.peers.size;h.textContent=(Net.code?'Room '+Net.code+' \u00B7 ':'')+n+(n===1?' player':' players');listEl.appendChild(h);
  const tb=document.createElement('table'),row=(c,name,alt,hp,ping,dn)=>{const tr=document.createElement('tr'),cell=(t,cls)=>{const td=document.createElement('td');if(cls)td.className=cls;td.textContent=t;tr.appendChild(td);return td};
   const a=cell('');const i=document.createElement('i');i.style.background=colOf(c);a.appendChild(i);a.appendChild(document.createTextNode(name));cell(alt+' m','r');cell(dn?'DOWN':hp+' hp','r');cell(ping==null?'':ping+' ms','r');tb.appendChild(tr)};
  const alt=()=>{try{return Math.max(0,Math.round(P.p.y-Ctx.EYE))}catch(e){return 0}};
  row(S.col,S.name+' (you)',alt(),Math.round(P.hp),Net.role==='host'?0:(rtt.get(Net.myId)==null?null:rtt.get(Net.myId)),!!P.down);
  for(const [id,p] of Ctx.peers)row(p.c,p.n||'Player',Math.max(0,Math.round(p.g.position.y)),Math.round(p.hp==null?100:p.hp),id===1?(Net.role==='guest'&&rtt.has(Net.myId)?rtt.get(Net.myId):0):(rtt.has(id)?rtt.get(id):null),!!p.dn);
  listEl.appendChild(tb)}
 function setList(v){ui();showList=!!v&&live()&&playing();listEl.style.display=showList?'block':'none';if(showList){buildList();listT=0}}
 // ---------- edge markers for teammates you cannot see ----------
 let MV=null;
 function markers(){if(!MV)MV=[0,1,2].map(()=>new Ctx.THREE.Vector3());const cam=Ctx.camera,W=innerWidth,H=innerHeight,seen=new Set();const on=live()&&Ctx.P.on&&!typing;
  if(on)for(const [id,p] of Ctx.peers){const v=MV[0].set(p.g.position.x,p.g.position.y+1.2,p.g.position.z),c=MV[1].copy(v).applyMatrix4(cam.matrixWorldInverse),pr=MV[2].copy(v).project(cam),behind=c.z>0,inside=!behind&&Math.abs(pr.x)<.92&&Math.abs(pr.y)<.88;
   let el=mk.get(id);if(inside){if(el)el.style.display='none';continue}
   if(!el){el=document.createElement('div');el.className='mk';el.appendChild(document.createElement('span')).className='ar';el.appendChild(document.createElement('span'));markEl.appendChild(el);mk.set(id,el)}
   seen.add(id);el.style.display='block';let dx=c.x,dy=c.y;if(Math.hypot(dx,dy)<1e-3){dx=0;dy=-1}const l=Math.hypot(dx,dy);dx/=l;dy/=l;
   const hw=W/2-70,hh=H/2-40,s=Math.min(hw/Math.abs(dx||1e-6),hh/Math.abs(dy||1e-6));el.style.left=(W/2+dx*s)+'px';el.style.top=(H/2-dy*s)+'px';el.style.borderColor=p.dn?'#ff5a4a':colOf(p.c);
   const ang=Math.atan2(dx,dy),dist=Math.round(v.distanceTo(cam.position));el.firstChild.textContent=p.dn?'\u26A0':'\u27A4';el.firstChild.style.display='inline-block';el.firstChild.style.transform='rotate('+(Math.atan2(-dy,dx))+'rad)';
   el.lastChild.textContent=(p.n||'Player')+' '+dist+' m'}
  for(const [id,el] of mk)if(!seen.has(id)){el.style.display='none';if(!Ctx.peers.has(id)){el.remove();mk.delete(id)}}}
 // ---------- per frame (called from main.js updatePeers) ----------
 X.frame=dt=>{try{ui();const on=live();
  if(!on){if(showList)setList(false);if(typing)close(false);btn.style.display='none';if(mk.size)markers();return}
  btn.style.display=(matchMedia('(pointer:coarse)').matches&&playing()&&!typing)?'block':'none';
  pingT-=dt;if(pingT<=0){pingT=3;if(Net.role==='guest')Net.send({t:'x',k:'$ping',s:performance.now()});else rtt.set(1,0)}
  for(const [id,p] of Ctx.peers){if(p.dn&&!p._dnSeen){p._dnSeen=1;sys((p.n||'A teammate')+' is down! Get close and hold '+kn(Ctx.K.pickup)+' to revive')}else if(!p.dn)p._dnSeen=0}
  markers();
  const now=performance.now();for(const o of lines){const age=(now-o.t)/1000,a=(typing||showList)?1:age<9?1:Math.max(0,1-(age-9)/2);o.d.style.opacity=a;o.d.style.display=a<=0?'none':'block'}
  if(showList){listT-=dt;if(listT<=0){listT=.5;buildList()}}
 }catch(e){}};
 // ---------- keys ----------
 addEventListener('keydown',e=>{if(typing)return;if(!e.repeat)held.add(e.code);if(!live()||!playing())return;
  if(e.code==='Enter'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();open()}
  else if(e.code==='Tab'){e.preventDefault();if(!showList)setList(true)}},true);
 addEventListener('keyup',e=>{held.delete(e.code);if(e.code==='Tab'&&showList)setList(false)},true);
 addEventListener('blur',()=>{if(showList)setList(false);held.clear()});
 // ---------- invite links: ?room=1234 ----------
 try{const q=new URLSearchParams(location.search).get('room');if(q&&/^\d{4}$/.test(q)){const go=()=>{const jc=document.getElementById('jcode');if(!jc)return;jc.value=q;const st=document.getElementById('jst');if(st)st.textContent='Invite link: joining room '+q+'…';
   setTimeout(()=>{try{if(!Net.role){const b=document.getElementById('jgo');if(b)b.click()}}catch(e){}},1500)};
  if(document.readyState==='loading')addEventListener('DOMContentLoaded',go);else go()}}catch(e){}
 return X})();
// A window property avoids a temporal-dead-zone error when bundled files are concatenated.
window.__SummitMP=MP;
