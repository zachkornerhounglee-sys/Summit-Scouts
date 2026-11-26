// Menu + settings + multiplayer pairing UI. Loaded BEFORE main.js so menus work even if the 3D world fails.
const $=id=>document.getElementById(id);
const S={sens:1,gfx:'medium',vol:.5,name:'Scout',col:'#2fb8b0',hat:'#f0a030'};
// ---- rebindable keys (stored as KeyboardEvent.code). main.js reads S.keys live, so rebinding takes effect immediately.
const ACTIONS=[['grab','Grab, both hands (hold)','Mouse0'],['grab2','Grab, alt (hold)','Mouse2'],['fwd','Forward / climb up','KeyW'],['back','Back / climb down','KeyS'],['left','Left','KeyA'],['right','Right','KeyD'],['run','Run','ShiftLeft'],['jump','Jump / lunge / get up','Space'],
 ['pickup','Pick up item','KeyE'],['limp','Go limp (ragdoll)','KeyC'],['zoom','Binocular zoom (hold)','KeyZ'],['drop','Drop: hold + slot key','KeyQ'],['swap','Swap hands/pack: hold + slot key','KeyR'],
 ...[1,2,3,4,5,6,7].map(n=>['s'+n,n<4?'Hand slot '+n:'Backpack slot '+(n-3),'Digit'+n])];
const DEFAULT_KEYS=Object.fromEntries(ACTIONS.map(a=>[a[0],a[2]]));
const keyName=c=>/^Mouse\d/.test(c)?({Mouse0:'Left Click',Mouse1:'Middle Click',Mouse2:'Right Click'}[c]||'Mouse '+(+c.slice(5)+1)):({Space:'Space',ShiftLeft:'L-Shift',ShiftRight:'R-Shift',ControlLeft:'L-Ctrl',ControlRight:'R-Ctrl',AltLeft:'L-Alt',AltRight:'R-Alt',Tab:'Tab',Backquote:'`',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',Enter:'Enter',CapsLock:'Caps'}[c])||(/^Key/.test(c)?c.slice(3):/^Digit/.test(c)?c.slice(5):/^Numpad/.test(c)?'Num '+c.slice(6):c);
try{Object.assign(S,JSON.parse(localStorage.ss||'{}'))}catch{}
S.keys=Object.assign({},DEFAULT_KEYS,S.keys||{});
const save=()=>{try{localStorage.ss=JSON.stringify(S)}catch{}};
const Game={ready:false,error:null,start:null,applyGfx:null,msg:()=>{}};
function banner(t){let b=$('err');if(!b){b=document.createElement('div');b.id='err';b.style.cssText='position:fixed;left:0;right:0;top:0;z-index:9;background:#b3261e;color:#fff;padding:10px 16px;font:600 14px sans-serif';document.body.appendChild(b)}b.textContent=t}
addEventListener('error',e=>{const m=(e.error&&e.error.message)||e.message;Game.error=Game.error||m;banner('Error: '+m+' (press F12 for details)')});
addEventListener('unhandledrejection',e=>banner('Error: '+(e.reason&&e.reason.message||e.reason)));
const page=p=>{['home','pmp','phost','pjoin','pcust','pset','pkeys'].forEach(i=>$(i).classList.toggle('hide',i!=p))};
function begin(){if(!Game.ready){banner('The 3D world did not start'+(Game.error?': '+Game.error:' (still loading? wait a moment, or press F12)'));return}Game.start()}
$('play').onclick=begin;$('mp').onclick=()=>{$('leaveb').classList.toggle('hide',!Net.role);page('pmp')};$('cust').onclick=()=>page('pcust');$('set').onclick=()=>page('pset');
document.querySelectorAll('.back').forEach(b=>b.onclick=()=>{S.name=$('name').value||'Scout';S.col=$('col').value;S.hat=$('hat').value;save();page('home')});
document.querySelectorAll('.start').forEach(b=>b.onclick=begin);
// ---- multiplayer: the host's browser is the server; a game is a 4-digit room code
const showHost=()=>{$('hcode').textContent=Net.code;$('hst').textContent=Net.count?Net.count+' friend'+(Net.count==1?'':'s')+' connected.':'Waiting for friends… tell them this code.';$('hstart').disabled=false};
$('hostb').onclick=async()=>{page('phost');if(Net.role==='host'&&Net.code){showHost();return}
 $('hcode').textContent='····';$('hstart').disabled=true;$('hst').textContent='Creating room…';
 try{await Net.host();showHost()}catch(e){$('hcode').textContent='----';$('hst').textContent=e.message}};
$('hstart').onclick=()=>{Net.startGame();begin()};
$('joinb').onclick=()=>{page('pjoin');const on=Net.role==='guest'&&Net.open;$('jstart').disabled=!on;$('jst').textContent=on?'Connected to host!':''};
$('jgo').onclick=async()=>{$('jgo').disabled=true;$('jst').textContent='Connecting…';$('jstart').disabled=true;
 try{await Net.join($('jcode').value);$('jstart').disabled=false;$('jst').textContent=Net.started?'The host has started! Click Start climbing.':'Connected! Wait for the host to start (or click Start climbing).'}catch(e){$('jst').textContent=e.message}$('jgo').disabled=false};
$('jcode').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,4)};
$('jcode').onkeydown=e=>{if(e.key==='Enter')$('jgo').click()};
$('leaveb').onclick=()=>{Net.leave();$('leaveb').classList.add('hide');$('hst').textContent='';$('jst').textContent='';$('jstart').disabled=true;Game.msg('Left multiplayer',2)};
Net.onstart=()=>{$('jst').textContent='The host has started! Click Start climbing.';Game.msg('The host started the climb. Open the menu and press Play.',5)};
Net.onstatus=t=>{if(Net.role==='host'){$('hst').textContent=t}else{$('jst').textContent=t}$('leaveb').classList.toggle('hide',!Net.role);if(Net.role==='guest'&&Net.open)$('jstart').disabled=false;Game.msg(t,3)};
$('sens').oninput=e=>{S.sens=+e.target.value;save()};$('vol').oninput=e=>{S.vol=+e.target.value;save()};$('gfx').onchange=e=>{S.gfx=e.target.value;save();Game.applyGfx&&Game.applyGfx()};
$('name').value=S.name;$('col').value=S.col;$('hat').value=S.hat;$('sens').value=S.sens;$('vol').value=S.vol;$('gfx').value=S.gfx;
// ---- key rebinding page
let listening=null;
function buildKeys(){const box=$('kbl');box.innerHTML='';
 for(const [id,label] of ACTIONS){const r=document.createElement('div');r.className='kr';const t=document.createElement('span');t.textContent=label;const b=document.createElement('button');b.className='kb';b.textContent=keyName(S.keys[id]);b.onclick=()=>listen(id,b);r.append(t,b);box.appendChild(r)}}
function listen(id,b){if(listening)buildKeys();const nb=[...$('kbl').querySelectorAll('button')][ACTIONS.findIndex(a=>a[0]===id)];listening={id};nb.textContent='Key or click…';nb.classList.add('wait')}
// capture phase on window: swallow the next key press OR mouse click before the game sees it. Esc cancels. A binding already used elsewhere is swapped.
// Mouse buttons are stored as 'Mouse0' (left), 'Mouse1' (middle), 'Mouse2' (right), 'Mouse3'/'Mouse4' (side buttons). Click on an empty part of the page, not on a button.
function bindCode(code){const id=listening.id;listening=null;
 if(code!=='Escape'){const old=S.keys[id];for(const k in S.keys)if(k!==id&&S.keys[k]===code)S.keys[k]=old;S.keys[id]=code;save()}buildKeys()}
addEventListener('keydown',e=>{if(!listening)return;e.preventDefault();e.stopImmediatePropagation();bindCode(e.code)},true);
addEventListener('mousedown',e=>{if(!listening||(e.target.closest&&e.target.closest('button,input,select,label')))return;e.preventDefault();e.stopImmediatePropagation();bindCode('Mouse'+e.button)},true);
$('kbo').onclick=()=>{buildKeys();page('pkeys')};
$('kback').onclick=()=>{listening=null;page('pset')};
$('kreset').onclick=()=>{Object.assign(S.keys,DEFAULT_KEYS);listening=null;save();buildKeys()};
