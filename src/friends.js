// friends.js - friend list with live presence, requests and invites. Global `Friends`.
// There is no game server, so this runs on the same free peer-to-peer signalling service the rooms use:
//  * every player has a permanent friend code (8 characters, saved on this device) and a small second connection listening on it
//  * adding a friend sends them a request; once they accept, you can see each other's status (offline / menu / climbing / hosting room 1234) and use Join / Invite
//  * "Appear offline" makes you ignore presence checks. Only people you've accepted can see your status or room code.
// Add friends by code, or with one click from the "In this room" list (your teammates' codes are exchanged automatically while you play together). In chat: /friends, /friend add <name|code>, /friend accept <name>, /friend remove <name>, /friend code
const Friends=(()=>{
 const X={},AL='23456789ABCDEFGHJKMNPQRSTUVWXYZ',pend=new Map(),lastReq=new Map();
 const gen=()=>{let s='';const a=new Uint8Array(8);try{crypto.getRandomValues(a)}catch(e){for(let i=0;i<8;i++)a[i]=Math.random()*256}for(let i=0;i<8;i++)s+=AL[a[i]%AL.length];return s};
 let db=Store.get('fr',null);if(!db||typeof db.uid!=='string'||db.uid.length!==8){db={uid:gen(),list:[],req:[],hide:false}}db.list=Array.isArray(db.list)?db.list:[];db.req=Array.isArray(db.req)?db.req:[];
 const save=()=>{Store.set('fr',{uid:db.uid,hide:!!db.hide,list:db.list.map(f=>({u:f.u,n:f.n,c:f.c,ok:!!f.ok,seen:f.seen||0})),req:db.req})};save();
 const cu=s=>{s=String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return /^[A-Z0-9]{8}$/.test(s)?s:null};
 const fmt=u=>u.slice(0,4)+'-'+u.slice(4);
 const cn=s=>String(s==null?'':s).replace(/[\u0000-\u001f\u007f<>]/g,'').trim().slice(0,24)||'Scout';
 const cc=c=>/^#[0-9a-f]{3,8}$/i.test(c||'')?c:'#bbbbbb';
 let pp=null,ppState='off',retry=0,panel,body,stEl,open=false,pollT=0,polling=false,toastEl;
 X.code=()=>fmt(db.uid);
 X.list=()=>db.list.map(f=>({n:f.n,ok:f.ok,st:f.st,room:f.room,np:f.np}));
 const say=t=>{try{if(typeof MP!=='undefined'&&MP.sys)MP.sys(t)}catch(e){}if(stEl)stEl.textContent=t};
 // ---------- presence connection ----------
 function mystate(){let st='menu',room=null,n=1;try{if(Net.role==='host'&&Net.code){st='host';room=Net.code;n=1+Net.count}else if(Net.role==='guest'&&Net.open)st='guest';else if(typeof Game!=='undefined'&&Game.inGame&&Game.inGame())st='solo'}catch(e){}return{st,room,np:n}}
 function start(){if(pp||typeof Peer==='undefined'||typeof Net==='undefined')return;
  try{pp=new Peer(Net.PFX+'u-'+db.uid,Net.opts);
   pp.on('open',()=>{ppState='open';retry=0;if(open)poll()});
   pp.on('connection',c=>{c.on('data',d=>{try{handle(c,d)}catch(e){}});setTimeout(()=>{try{c.close()}catch(e){}},15000)});
   pp.on('disconnected',()=>{try{pp.reconnect()}catch(e){}});
   pp.on('error',e=>{if(e.type==='peer-unavailable'){const m=/u-([A-Z0-9]{8})/.exec(e.message||'');if(m&&pend.has(m[1]))pend.get(m[1])(null);return}
    if(e.type==='unavailable-id'){ppState='dup';try{pp.destroy()}catch(x){}pp=null;if(retry++<6)setTimeout(start,9000);else say('Friends: this code is already online in another tab.');return}
    if(e.type==='network'||e.type==='server-error'||e.type==='socket-error'||e.type==='socket-closed'){ppState='fail'}})}
  catch(e){ppState='fail';pp=null}}
 // ask a friend something over a short-lived connection; resolves with their reply or null (offline / no answer)
 function ask(uid,msg,wait=7000){return new Promise(res=>{if(!pp||ppState!=='open'){res(null);return}let done=false,c=null,tm=null;
  const fin=r=>{if(done)return;done=true;clearTimeout(tm);if(pend.get(uid)===fin)pend.delete(uid);try{c&&c.close()}catch(e){}res(r)};
  try{c=pp.connect(Net.PFX+'u-'+uid,{reliable:true,serialization:'json'})}catch(e){res(null);return}
  tm=setTimeout(()=>fin(null),wait);pend.set(uid,fin);
  c.on('open',()=>{try{c.send(Object.assign({u:db.uid},msg))}catch(e){}});c.on('data',d=>fin(d&&typeof d==='object'?d:null));c.on('error',()=>fin(null));c.on('close',()=>setTimeout(()=>fin(null),50))})}
 function upd(f,d){if(d.n)f.n=cn(d.n);if(d.c)f.c=cc(d.c)}
 function handle(c,d){if(!d||typeof d!=='object')return;const u=cu(d.u);if(!u||u===db.uid)return;const f=db.list.find(x=>x.u===u),send=o=>{try{c.send(o)}catch(e){}};
  if(d.k==='who'){if(f&&f.ok){if(db.hide)return;upd(f,d);send(Object.assign({k:'pres',n:S.name,c:S.col},mystate()))}else send({k:'nofr'})}
  else if(d.k==='freq'){if(f&&f.ok){upd(f,d);save();send({k:'facc',n:S.name,c:S.col});return}
   if(f&&!f.ok){upd(f,d);f.ok=true;f.seen=Date.now();save();send({k:'facc',n:S.name,c:S.col});say(f.n+' is now your friend.');render();return}
   const now=Date.now();if(now-(lastReq.get(u)||0)<30000)return;lastReq.set(u,now);
   if(!db.req.find(r=>r.u===u)){if(db.req.length>=20)return;db.req.push({u,n:cn(d.n),c:cc(d.c),t:now});save();say(cn(d.n)+' sent you a friend request. Type /friends to answer.');toast(cn(d.n)+' sent you a friend request',[['Open',()=>X.open()]])}
   send({k:'ack'});render()}
  else if(d.k==='facc'){if(f&&!f.ok){upd(f,d);f.ok=true;f.seen=Date.now();save();say(f.n+' accepted your friend request!');render()}}
  else if(d.k==='inv'){if(f&&f.ok&&!db.hide){const room=String(d.room||'').replace(/\D/g,'').slice(0,4);if(room.length===4){const nm=f.n;say(nm+' invited you to room '+room);toast(nm+' invited you to a game',[['Join',()=>X.join(room)]],30000)}}send({k:'ack'})}
  else if(d.k==='rm'){if(f){db.list=db.list.filter(x=>x!==f);save();render()}db.req=db.req.filter(r=>r.u!==u);save()}}
 // ---------- actions ----------
 X.join=code=>{try{close();if(typeof Net!=='undefined'&&Net.role)throw new Error('Leave your current game first (Multiplayer > Leave current game), then press Join again.');
   const j=document.getElementById('joinb'),jc=document.getElementById('jcode'),g=document.getElementById('jgo');if(!j||!jc||!g)return;j.click();jc.value=code;g.click();say('Joining room '+code+'…')}catch(e){say(e.message||'Could not join.')}}
 async function add(raw,nameHint){const u=cu(raw);if(!u){say('That is not a friend code (8 letters/numbers, like ABCD-2345).');return}
  if(u===db.uid){say('That is your own code.');return}
  let f=db.list.find(x=>x.u===u);if(f){say(f.ok?f.n+' is already your friend.':'Request already sent to '+f.n+'.');return}
  f={u,n:cn(nameHint)||'Friend',c:'#bbbbbb',ok:false,seen:0};if(!nameHint)f.n='Friend '+fmt(u);db.list.push(f);save();render();
  say('Sending request…');const r=await ask(u,{k:'freq',n:S.name,c:S.col});
  if(r&&r.k==='facc'){upd(f,r);f.ok=true;f.seen=Date.now();save();say(f.n+' is now your friend!')}
  else if(r&&r.k==='ack')say('Request sent to '+f.n+'. They need to accept it.');
  else say('Request saved. They look offline, so it will be delivered the next time you both open Friends.');
  render()}
 async function accept(u){const r=db.req.find(x=>x.u===u);if(!r)return;db.req=db.req.filter(x=>x!==r);let f=db.list.find(x=>x.u===u);
  if(!f){f={u,n:r.n,c:r.c,ok:true,seen:Date.now()};db.list.push(f)}else{f.ok=true;upd(f,r)}save();render();say(f.n+' is now your friend.');await ask(u,{k:'facc',n:S.name,c:S.col})}
 function decline(u){db.req=db.req.filter(x=>x.u!==u);save();render()}
 async function remove(u){const f=db.list.find(x=>x.u===u);db.list=db.list.filter(x=>x.u!==u);save();render();if(f)say('Removed '+f.n+'.');await ask(u,{k:'rm'},4000)}
 async function invite(f){if(!(Net.role==='host'&&Net.code)){say('Host a game first (Multiplayer > Host a game), then invite your friends.');return}
  const r=await ask(f.u,{k:'inv',n:S.name,room:Net.code});say(r?'Invite sent to '+f.n+'.':f.n+' did not answer. They may be offline.')}
 async function poll(){if(polling||ppState!=='open')return;polling=true;pollT=25;
  try{for(const f of db.list.slice()){if(!db.list.includes(f))continue;
    if(!f.ok){const r=await ask(f.u,{k:'freq',n:S.name,c:S.col},5000);if(r&&r.k==='facc'){upd(f,r);f.ok=true;f.seen=Date.now();save();say(f.n+' accepted your friend request!')}}
    else{const r=await ask(f.u,{k:'who',n:S.name},5000);if(r&&r.k==='pres'){upd(f,r);f.st=r.st;f.room=r.room;f.np=r.np;f.seen=Date.now();save()}else f.st=(r&&r.k==='nofr')?'nofr':'off'}
    render();await new Promise(r=>setTimeout(r,150))}}catch(e){}polling=false}
 // ---------- teammates' codes ----------
 X.hello=()=>{try{if(Net.open)Net.send({t:'x',k:'$hi',u:db.uid})}catch(e){}};
 X.onHi=(m,p)=>{const u=cu(m.u);if(p&&u&&u!==db.uid){p.u=u;if(open)render()}};
 setInterval(()=>{if(typeof Net!=='undefined'&&Net.open)X.hello()},20000);
 // ---------- chat commands ----------
 X.command=rest=>{const a=String(rest||'').trim().split(/\s+/),w=(a[0]||'').toLowerCase(),arg=a.slice(1).join(' ');
  const byName=n=>{n=n.toLowerCase();return n?[...Ctx.peers.values()].find(p=>p.n&&p.n.toLowerCase().startsWith(n)):null};
  if(!w||w==='list'||w==='open'){X.open();return}
  if(w==='code'){say('Your friend code: '+X.code()+' (share it so friends can add you)');return}
  if(w==='add'){const p=byName(arg);if(p){if(p.u)add(p.u,p.n);else say(p.n+"'s code hasn't arrived yet. Try again in a few seconds.")}else add(arg);return}
  if(w==='accept'){const q=arg.toLowerCase(),r=db.req.find(x=>!q||x.n.toLowerCase().startsWith(q));if(r)accept(r.u);else say('No matching friend request.');return}
  if(w==='remove'){const q=arg.toLowerCase(),f=db.list.find(x=>x.n.toLowerCase().startsWith(q));if(f&&q)remove(f.u);else say('No friend with that name.');return}
  say('Friends: /friends, /friend add <name or code>, /friend accept <name>, /friend remove <name>, /friend code')};
 // ---------- UI ----------
 function mk(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
 function btn(txt,fn,cls){const b=mk('button','fb '+(cls||''),txt);b.onclick=fn;return b}
 function toast(text,btns,ms){buildUI();toastEl.textContent='';toastEl.appendChild(mk('span','',text));for(const [t,fn] of (btns||[]))toastEl.appendChild(btn(t,()=>{toastEl.style.display='none';fn()}));toastEl.appendChild(btn('\u00D7',()=>{toastEl.style.display='none'},'x'));toastEl.style.display='flex';clearTimeout(toast._t);toast._t=setTimeout(()=>{toastEl.style.display='none'},ms||15000)}
 function ago(t){if(!t)return'';const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'}
 function statusOf(f){if(!f.ok)return['#e0a030','Request pending'];
  if(f.st==='host')return['#40d060','Hosting room '+f.room+' ('+(f.np||1)+'/4 players)'];if(f.st==='guest')return['#d0c040','In a multiplayer game'];if(f.st==='solo')return['#d0c040','Online \u00B7 climbing'];if(f.st==='menu')return['#40d060','Online'];
  if(f.st==='nofr')return['#888','Offline'];if(f.st==='off')return['#777','Offline'+(f.seen?' \u00B7 seen '+ago(f.seen):'')];return['#888','Checking\u2026']}
 function buildUI(){if(panel)return;
  // The game styles every <button> and <input> globally (full width, big padding, uppercase, decorative ::before), which squashed this panel.
  // Everything here resets those first (`all:unset`) and scopes under #frp / #frtoast.
  const st=mk('style','',`#frp,#frtoast{font:600 14px/1.3 "Fredoka","Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif;color:#2b1a0e;letter-spacing:0}
  #frp{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:#000b;padding:12px;box-sizing:border-box}
  #frp *,#frtoast *{box-sizing:border-box}
  #frp .card2{width:min(480px,100%);max-height:calc(100vh - 24px);overflow:auto;background:#f4ecd6;border:4px solid #6b4423;border-radius:16px;padding:16px 18px 14px;box-shadow:0 8px 0 #3a230e,0 24px 40px #000a;scrollbar-width:thin}
  #frp h2{margin:0 0 12px;font-size:26px;line-height:1;display:flex;justify-content:space-between;align-items:center;font-weight:700}
  #frp h3{margin:16px 0 6px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#8f6338;font-weight:700}
  #frp button,#frtoast button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;height:34px;min-width:34px;padding:0 14px;border-radius:10px;background:#cf9a55;color:#2b1a0e;font:700 14px/1 "Fredoka","Arial Rounded MT Bold",system-ui,sans-serif;text-transform:none;letter-spacing:0;cursor:pointer;white-space:nowrap;box-shadow:0 3px 0 #6b4423,inset 0 2px 0 #ffffff55;transition:filter .1s,transform .1s;user-select:none}
  #frp button::before,#frtoast button::before{content:none!important}
  #frp button:hover,#frtoast button:hover{filter:brightness(1.08);transform:none}
  #frp button:active,#frtoast button:active{transform:translateY(2px);box-shadow:0 1px 0 #6b4423,inset 0 2px 0 #ffffff55}
  #frp button:focus-visible,#frtoast button:focus-visible{outline:3px solid #f7d95e;outline-offset:2px}
  #frp button.go,#frtoast button.go{background:#5fbf63;color:#10300f;box-shadow:0 3px 0 #2f7a35,inset 0 2px 0 #ffffff55}
  #frp button.x,#frtoast button.x{width:34px;padding:0;background:#e8dcc0;box-shadow:0 3px 0 #b7a67f,inset 0 2px 0 #ffffff88;font-size:20px}
  #frp button.sm{height:30px;padding:0 10px;font-size:13px}
  #frp .code{display:flex;align-items:center;gap:10px;background:#fffaf0;border:3px solid #6b4423;border-radius:12px;padding:8px 10px 8px 14px;box-shadow:inset 0 3px 0 #00000018}
  #frp .code .lab{flex:1;min-width:0;color:#8f6338;font-size:12px;letter-spacing:.08em;text-transform:uppercase;line-height:1.1}
  #frp .code .lab b{display:block;margin-top:3px;font:700 22px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.14em;color:#2b1a0e;user-select:all}
  #frp label.opt{display:flex;align-items:flex-start;gap:8px;margin-top:10px;color:#6b4423;font-size:12.5px;font-weight:600;cursor:pointer}
  #frp label.opt input{all:revert;flex:none;width:18px;height:18px;margin:0;padding:0;box-shadow:none;accent-color:#5fbf63}
  #frp .row{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:2px solid #6b44231f;min-width:0}
  #frp .row:last-of-type{border-bottom:0}
  #frp .row.add{border:0;padding:0}
  #frp .av{flex:none;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;color:#fff;text-shadow:0 1px 0 #0006;border:3px solid #6b4423;box-shadow:inset 0 -3px 0 #0003}
  #frp .nm{flex:1;min-width:0;font-size:15px;font-weight:700;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #frp .nm small{display:flex;align-items:center;gap:6px;margin-top:3px;color:#8f6338;font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #frp .nm small i{flex:none;width:8px;height:8px;border-radius:50%;display:inline-block}
  #frp .acts{display:flex;gap:6px;flex:none;align-items:center}
  #frp input[type=text]{all:unset;box-sizing:border-box;flex:1;min-width:0;height:38px;padding:0 12px;border-radius:10px;border:3px solid #6b4423;background:#fffaf0;color:#2b1a0e;font:700 15px "Fredoka",system-ui,sans-serif;text-transform:uppercase;box-shadow:inset 0 3px 0 #00000018}
  #frp input[type=text]::placeholder{color:#b49a74;text-transform:none;font-weight:600}
  #frp input[type=text]:focus{border-color:#cf9a55;outline:0}
  #frp .note{color:#8f6338;font-size:12px;font-weight:600;margin-top:10px;line-height:1.35}
  #frp .empty{padding:12px 4px;color:#8f6338;font-weight:600;font-size:13px;text-align:center}
  #frp .st{min-height:18px;margin-top:8px;color:#2f7a35;font-size:13px;font-weight:700}
  #frp .foot{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-top:6px}
  #frtoast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:80;display:none;align-items:center;gap:8px;padding:8px 8px 8px 14px;border-radius:12px;background:#f4ecd6;border:3px solid #6b4423;box-shadow:0 5px 0 #3a230e,0 14px 24px #0008;max-width:min(560px,94vw);font-weight:700}
  #frtoast button{height:30px;font-size:13px}#frtoast button.x{width:30px}
  #frbtn{margin-top:6px}
  @media(max-width:420px){#frp .card2{padding:14px 12px}#frp .code .lab b{font-size:18px}#frp .acts button.sm{padding:0 8px}}`);
  document.head.appendChild(st);
  panel=mk('div');panel.id='frp';panel.addEventListener('mousedown',e=>{if(e.target===panel)close()});body=mk('div','card2');panel.appendChild(body);document.body.appendChild(panel);
  toastEl=mk('div');toastEl.id='frtoast';document.body.appendChild(toastEl);
  panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')close()});panel.addEventListener('keyup',e=>e.stopPropagation());
  const mp=document.getElementById('mp');if(mp){const b=mk('button','alt','Friends');b.id='frbtn';b.onclick=()=>X.open();mp.insertAdjacentElement('afterend',b)}
  const pm=document.getElementById('pmp');if(pm){const b=mk('button','alt','Friends');b.onclick=()=>X.open();const l=document.getElementById('leaveb');if(l)l.insertAdjacentElement('beforebegin',b)}}
 function render(){if(!open||!body)return;body.textContent='';
  const av=(n,c)=>{const d=mk('div','av',(String(n||'?').trim()[0]||'?').toUpperCase());d.style.background=cc(c);return d};
  const h=mk('h2','','Friends');h.appendChild(btn('\u00D7',close,'x'));body.appendChild(h);
  const me=mk('div','code'),lab=mk('div','lab','Your friend code');lab.appendChild(mk('b','',X.code()));me.appendChild(lab);
  me.appendChild(btn('Copy',()=>{try{navigator.clipboard.writeText(X.code());say('Code copied.')}catch(e){say('Your code: '+X.code())}},'sm'));body.appendChild(me);
  const hid=mk('label','opt');const cb=mk('input');cb.type='checkbox';cb.checked=!!db.hide;cb.onchange=()=>{db.hide=cb.checked;save()};hid.appendChild(cb);hid.appendChild(mk('span','','Appear offline (friends can\u2019t see when you\u2019re online or your room)'));body.appendChild(hid);
  body.appendChild(mk('h3','','Add a friend'));const ar=mk('div','row add'),inp=mk('input');inp.type='text';inp.maxLength=12;inp.placeholder='Friend code (ABCD-2345)';inp.autocomplete='off';inp.spellcheck=false;ar.appendChild(inp);const go=()=>{const v=inp.value;inp.value='';add(v)};ar.appendChild(btn('Add',go,'go'));inp.addEventListener('keydown',e=>{if(e.key==='Enter')go()});body.appendChild(ar);
  const here=[...(typeof Ctx!=='undefined'?Ctx.peers.values():[])].filter(p=>p.u&&!db.list.find(f=>f.u===p.u));
  if(here.length){body.appendChild(mk('h3','','In this room'));for(const p of here){const r=mk('div','row');r.appendChild(av(p.n,p.c));r.appendChild(mk('div','nm',p.n||'Player'));const a=mk('div','acts');a.appendChild(btn('Add friend',()=>add(p.u,p.n),'go sm'));r.appendChild(a);body.appendChild(r)}}
  if(db.req.length){body.appendChild(mk('h3','','Requests ('+db.req.length+')'));for(const q of db.req){const r=mk('div','row');r.appendChild(av(q.n,q.c));r.appendChild(mk('div','nm',q.n));const a=mk('div','acts');a.appendChild(btn('Accept',()=>accept(q.u),'go sm'));a.appendChild(btn('Decline',()=>decline(q.u),'sm'));r.appendChild(a);body.appendChild(r)}}
  body.appendChild(mk('h3','','Friends ('+db.list.filter(f=>f.ok).length+')'));
  if(!db.list.length)body.appendChild(mk('div','empty','No friends yet. Share your code, or add people you play with from \u201CIn this room\u201D.'));
  const order=f=>!f.ok?3:f.st==='host'?0:(f.st==='menu'||f.st==='solo'||f.st==='guest')?1:2;
  for(const f of db.list.slice().sort((a,b)=>order(a)-order(b)||a.n.localeCompare(b.n))){const [col,txt]=statusOf(f),r=mk('div','row');r.appendChild(av(f.n,f.c));
   const n=mk('div','nm',f.n);n.title=f.n;const sm=mk('small'),dot=mk('i');dot.style.background=col;sm.appendChild(dot);sm.appendChild(document.createTextNode(txt));n.appendChild(sm);r.appendChild(n);
   const a=mk('div','acts');
   if(f.ok&&f.st==='host'&&f.room&&(f.np||1)<4)a.appendChild(btn('Join',()=>X.join(f.room),'go sm'));
   if(f.ok&&(f.st==='menu'||f.st==='solo')&&Net.role==='host'&&Net.code)a.appendChild(btn('Invite',()=>invite(f),'sm'));
   a.appendChild(btn('\u00D7',()=>{if(confirm('Remove '+f.n+' from your friends?'))remove(f.u)},'x sm'));r.appendChild(a);body.appendChild(r)}
  stEl=mk('div','st');body.appendChild(stEl);
  const foot=mk('div','foot'),fn=mk('div','note');fn.style.margin='0';fn.textContent=ppState==='open'?'Status refreshes every few seconds while this window is open.':ppState==='dup'?'This friend code is already online in another tab, so presence is off here.':'Connecting to the friend service\u2026 (needs an internet connection)';foot.appendChild(fn);foot.appendChild(btn('Refresh',()=>{pollT=0;poll()},'sm'));body.appendChild(foot)}
 function close(){open=false;if(panel)panel.style.display='none'}
 X.open=()=>{buildUI();start();open=true;panel.style.display='flex';try{if(document.pointerLockElement)document.exitPointerLock()}catch(e){}render();poll()};
 X.frame=dt=>{if(open&&ppState==='open'){pollT-=dt;if(pollT<=0)poll()}};
 setInterval(()=>X.frame(1),1000);
 // build the buttons once the menu exists, and bring the presence connection up shortly after load
 const init=()=>{buildUI();setTimeout(start,2500)};if(document.readyState==='loading')addEventListener('DOMContentLoaded',init);else init();
 return X})();
