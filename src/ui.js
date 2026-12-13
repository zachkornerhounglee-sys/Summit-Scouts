// Menu + settings + multiplayer pairing UI. Loaded BEFORE main.js so menus work even if the 3D world fails.
const $=id=>document.getElementById(id);
const S={sens:1,qolPerf:true,qolHud:true,qolTimer:false,invertY:false,grass:1,closeWarn:false,gfx:'medium',vol:.5,name:'Scout',col:'#2fb8b0',hat:'#caa766',mus:.7,sfx:1,amb:1,voiceVol:1,voiceMode:'off',fx:2,vfog:2,bloom:true,mblur:1,godrays:true,view:1,fov:75,shake:1,bob:1,fovfx:true,cine:true,fps:false,runToggle:false,warn:true,intro:true,tod:'normal',shadows:1,touchUI:'auto',tlook:1,tsize:1,tgrab:'toggle',lefty:false,summitEvent:false,hatStyle:3,packStyle:0,accStyle:0,packCol:'#a0522d',accCol:'#c8402a',skinCol:'#37c6b3',hairCol:null,shirtCol:'#d7c48a',shortsCol:'#8fb8d8',socksCol:'#f4f1ea',bootsCol:'#9a4a32',hairStyle:5,sashStyle:0,sleeveStyle:0,legStyle:0,faceStyle:3,glasses:1,cb:false,txt:1,grabToggle:false,reduceMotion:false,xh:1,xhHi:false,blurPause:true,hazards:true,nums:false};
// ---- rebindable keys (stored as KeyboardEvent.code). main.js reads S.keys live, so rebinding takes effect immediately.
const ACTIONS=[['grab','Grab, both hands (hold)','Mouse0'],['grab2','Grab, alt (hold)','Mouse2'],['fwd','Forward / climb up','KeyW'],['back','Back / climb down','KeyS'],['left','Left','KeyA'],['right','Right','KeyD'],['run','Run','ShiftLeft'],['jump','Jump / lunge / get up','Space'],
 ['pickup','Interact: pick up, open, help; hold 3 s when knocked out to give up','KeyE'],['limp','Go limp (ragdoll)','KeyC'],['zoom','Binocular zoom (hold)','KeyZ'],['drop','Drop: hold + slot key','KeyQ'],['swap','Swap hands/pack: hold + slot key','KeyR'],
 ...[1,2,3,4,5,6,7].map(n=>['s'+n,n<4?'Hand slot '+n:'Backpack slot '+(n-3),'Digit'+n]),
 ['emote','Ping (tap) / Emote wheel (hold)','KeyG'],['ping','Ping (extra key, optional)',null],['rope','Rope: tie in (tap), belay (hold), swing (in air)','KeyF'],['help','Help teammate (extra key, optional; E does this)',null],['map','Expedition map','KeyM'],['photo','Photo: group photo at summit, free camera elsewhere','KeyP'],['voice','Push to talk','KeyV'],['lamp','Headlamp / lantern on-off','KeyL'],['give','Give an item to a teammate','KeyY'],['shove','Shove a rival (Whatever It Takes)','KeyX'],['claw','Fire rescue claw (needs the item)','KeyH'],['stats','Expedition stats (hold)','Tab'],['swing','Rope swing (extra key, optional)',null],['belay','Belay (extra key, optional)',null],['pmode','Photo mode (extra key, optional; P does this)',null]];
const DEFAULT_KEYS=Object.fromEntries(ACTIONS.map(a=>[a[0],a[2]]));
const keyName=c=>c==null||c===''?'Unbound':/^Wheel/.test(c)?(c==='WheelUp'?'Wheel Up':'Wheel Down'):/^Mouse\d/.test(c)?({Mouse0:'Left Click',Mouse1:'Middle Click',Mouse2:'Right Click',Mouse3:'Back Button',Mouse4:'Forward Button'}[c]||'Mouse '+(+c.slice(5)+1)):({Space:'Space',ShiftLeft:'L-Shift',ShiftRight:'R-Shift',ControlLeft:'L-Ctrl',ControlRight:'R-Ctrl',AltLeft:'L-Alt',AltRight:'R-Alt',Tab:'Tab',Backquote:'`',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',Enter:'Enter',CapsLock:'Caps',Backspace:'Backspace',Minus:'-',Equal:'=',Comma:',',Period:'.',Slash:'/',Backslash:'\\',Semicolon:';',Quote:"'",BracketLeft:'[',BracketRight:']',Insert:'Insert',Home:'Home',End:'End',PageUp:'Page Up',PageDown:'Page Down'}[c])||(/^Key/.test(c)?c.slice(3):/^Digit/.test(c)?c.slice(5):/^Numpad/.test(c)?'Num '+c.slice(6):c);
// ---- touch devices: detected once; S.touchUI (auto | on | off) can override it. First launch on a phone starts on light graphics.
const IS_TOUCH=(()=>{try{return matchMedia('(pointer:coarse)').matches||('ontouchstart' in window&&!matchMedia('(pointer:fine)').matches)}catch{return false}})();
const TouchUI={on:()=>S.touchUI==='on'||(S.touchUI!=='off'&&IS_TOUCH)};
{let first=true;try{first=!localStorage.ss}catch{}if(first&&IS_TOUCH)Object.assign(S,{gfx:'low',fx:1,vfog:0,mblur:0,bloom:false,godrays:false,view:.7,shake:.6,bob:.6,fovfx:false})}
try{Object.assign(S,JSON.parse(localStorage.ss||'{}'))}catch{}
S.keys=Object.assign({},DEFAULT_KEYS,S.keys||{});
if(S.ctlv!==2){const OLD={ping:'KeyX',help:'KeyT',swing:'KeyB',belay:'KeyN',pmode:'KeyK'};for(const id in OLD)if(S.keys[id]===OLD[id])S.keys[id]=null;S.ctlv=2}document.body.classList.toggle('touch',TouchUI.on());
S.prog=Object.assign({unlocked:1,best:{},badges:{},done:{},runs:0},S.prog||{});S.lvl=S.lvl||1;
if(S.lookv!==3){Object.assign(S,{skinCol:'#37c6b3',hairCol:null,shirtCol:'#d7c48a',hairStyle:5,faceStyle:3,glasses:1,hatStyle:3,hat:'#caa766'});S.lookv=3}   // one-time switch to the cartoon scout look (teal, round glasses, pout, straw hat); Customise > Look can change anything

const save=()=>{if(window.__profSwitch)return;try{localStorage.ss=JSON.stringify(S)}catch{}};
const Game={ready:false,error:null,start:null,applyGfx:null,msg:()=>{},level:0,variant:0,hash:'',played:false,showResult:()=>{},inGame:()=>false};
// ---- progression (saved in localStorage with the settings). Level 1 is open; finishing an expedition unlocks the next. Multiplayer: whoever reaches a summit unlocks the next level for themselves.
const NLV=()=>typeof LEVELS!=='undefined'?LEVELS.length:6;
const Prog={isUnlocked:id=>id<=S.prog.unlocked,
 complete(id,ms,badges,total){const p=S.prog,first=!p.done[id],best=p.best[id],nb=!best||ms<best;if(nb)p.best[id]=Math.round(ms);p.done[id]=1;p.runs++;p.badges[id]=Math.max(p.badges[id]||0,badges);let unlocked=false;if(id===p.unlocked&&id<NLV()){p.unlocked=id+1;unlocked=true}save();return{id,ms,first,newBest:nb,unlocked,badges,total}},
 badge(id,n,total){S.prog.badges[id]=Math.max(S.prog.badges[id]||0,n);save()},
 fmt(ms){if(!ms)return'--:--';const t=Math.round(ms/1000),h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')}};
// error bar: red strip at the top with a cross to dismiss it. A dismissed message stays hidden if it repeats; a different error shows the bar again.
const bannerSeen=new Set();let bannerCur='',bannerN=1;
function banner(t){t=String(t);try{Game.failBoot&&Game.failBoot(t)}catch{}
 if(bannerSeen.has(t))return;let b=$('err');
 if(!b){b=document.createElement('div');b.id='err';b.setAttribute('role','alert');
  b.style.cssText='position:fixed;left:0;right:0;top:0;z-index:40;display:flex;align-items:flex-start;gap:8px;background:#b3261e;color:#fff;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) 8px max(16px,env(safe-area-inset-left));font:600 14px/1.35 sans-serif;box-shadow:0 3px 0 #0006';
  const m=document.createElement('span');m.id='errt';m.style.cssText='flex:1;min-width:0;word-break:break-word;padding-top:9px';
  const x=document.createElement('span');x.id='errx';x.setAttribute('role','button');x.setAttribute('tabindex','0');x.setAttribute('aria-label','Hide this error');x.title='Hide';x.textContent='\u2715';
  x.style.cssText='flex:none;width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;line-height:1;cursor:pointer;background:#ffffff26;user-select:none;-webkit-tap-highlight-color:transparent';
  const close=e=>{e.preventDefault();e.stopPropagation();bannerSeen.add(bannerCur);b.style.display='none';bannerN=1};
  x.addEventListener('click',close);x.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')close(e)});
  x.addEventListener('mouseenter',()=>x.style.background='#ffffff55');x.addEventListener('mouseleave',()=>x.style.background='#ffffff26');
  b.addEventListener('mousedown',e=>e.stopPropagation());b.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});
  b.append(m,x);document.body.appendChild(b)}
 if(b.style.display==='none'||t!==bannerCur)bannerN=1;else bannerN++;
 bannerCur=t;b.style.display='flex';$('errt').textContent=t+(bannerN>1?'  (\u00D7'+bannerN+')':'')}
addEventListener('error',e=>{const m=(e.error&&e.error.message)||e.message;Game.error=Game.error||m;banner('Error: '+m+(IS_TOUCH?'':' (press F12 for details)'))});
addEventListener('unhandledrejection',e=>banner('Error: '+(e.reason&&e.reason.message||e.reason)));
let pauseContext=false;
let settingsReturn='home';
const page=p=>{
['home','pmp','phost','pjoin','pcust','pprof','pset','pkeys','plevels','presult','pexp','pjournal','plog','ppause'].forEach(i=>$(i).classList.toggle('hide',i!=p));
const menu=$('menu');menu.classList.toggle('pause-mode',p==='ppause'||((p==='pset'||p==='pkeys')&&pauseContext));menu.classList.toggle('keys',p==='pkeys');try{Rebind.stop();if(p==='pkeys')Rebind.render()}catch{}
document.querySelector('#menu .wrap').classList.toggle('wide',p==='plevels'||p==='presult'||p==='pset');
$('menu').classList.toggle('widepage',p==='plevels'||p==='presult'||p==='pset'||p==='pkeys');   // the Tip note would sit on top of wide pages
if(typeof Lobby!=='undefined')Lobby.page(p);   // the 3D lobby shows while you are on the room (host/join) pages
try{Exped.preview(p==='pcust')}catch{}if(p==='pexp')buildExp();if(p==='pcust')buildCust();if(p==='pjournal')buildJournal()}
;
Game.openPauseMenu=()=>{pauseContext=true;page('ppause')};
Game.handlePauseEscape=()=>{if(!pauseContext)return false;if(!$('ppause').classList.contains('hide')){pauseContext=false;if(Game.resume)Game.resume()}else page('ppause');return true};
Game.returnToMainMenu=()=>{pauseContext=false;if(Game.leavePause)Game.leavePause();page('home')};
async function playIntroWithoutMenu(){const menu=$('menu');menu.classList.add('cinematic-hidden');try{return await Intro.play()}finally{menu.classList.remove('cinematic-hidden')}}

const rv=()=>Math.floor(Math.random()*9000)+1;
// start (or resume) a run. o.id = start that expedition fresh (new random variant); no args = resume what is loaded; guests/hosts always use the room's expedition
async function begin(o){if(!Game.ready){banner('The 3D world did not start'+(Game.error?': '+Game.error:' (still loading? wait a moment, or press F12)'));return}

 if(Game.busy&&Game.busy())return;let id=Game.level,v=Game.variant;
 if(o&&o.id)Game.camp=o.campaign?{on:true,t:0}:null;
 if(Net.role&&Net.level){id=Net.level;v=Net.variant;if(Net.role==='host'&&!(Game.camp&&Game.camp.on))Game.camp={on:true,t:0}}else if(o&&o.id){id=o.id;v=(id===Game.level&&!Game.played)?Game.variant:(Mode.daily?dailyVariant(id):rv())}
 if(id!==Game.level||v!==Game.variant){const ok=await Game.setLevel(id,v);if(!ok)return}
 if(Net.role==='guest'&&Net.hash&&Game.hash&&Net.hash!==Game.hash)Game.msg('Warning: your mountain differs from the host\'s (different browser?). Climbing together may look odd.',8);
 const fresh=(o&&o.campaign&&id===1)||(Net.role&&!Game.played&&id===1);
 if(fresh&&S.intro!==false&&typeof Intro!=='undefined')await playIntroWithoutMenu();   // hide the front-end menu during the cinematic
 Game.played=true;Game.start();try{if(Net.open&&S.voiceMode!=='off')Social.voiceStart()}catch{}}
$('play').onclick=()=>page('pexp');$('single').onclick=()=>openLevels('play');$('resume').onclick=()=>begin();
$('mp').onclick=()=>{$('leaveb').classList.toggle('hide',!Net.role);page('pmp')};$('cust').onclick=()=>page('pcust');$('set').onclick=()=>{pauseContext=false;settingsReturn='home';page('pset')};
$('pauseResume').onclick=()=>{pauseContext=false;if(Game.resume)Game.resume()};
$('pauseSettings').onclick=()=>{pauseContext=true;settingsReturn='ppause';page('pset')};
$('pauseMain').onclick=()=>Game.returnToMainMenu();
$('setback').onclick=()=>{const target=settingsReturn;settingsReturn='home';if(target==='ppause')page('ppause');else page('home')};
document.querySelectorAll('.back').forEach(b=>b.onclick=()=>{S.name=$('name').value||'Scout';S.col=$('col').value;S.hat=$('hat').value;save();page('home')});

['name','col','hat','packCol','accCol'].forEach(i=>{const e=$(i);if(e)e.addEventListener('input',()=>{if(i==='name')S.name=e.value||'Scout';else if(i==='packCol'||i==='accCol')S[i]=e.value;else S[i]=e.value;save();try{Exped.refreshPreview()}catch{}})});
// ---- scout look (skin, hair, outfit colours + style pickers). Ids: lkSkin, lkHair, lkShirt, lkShorts, lkSocks, lkBoots / lkHairStyle, lkSash, lkSleeves, lkLegs, lkFace
const LOOK_COL={lkSkin:'skinCol',lkHair:'hairCol',lkShirt:'shirtCol',lkShorts:'shortsCol',lkSocks:'socksCol',lkBoots:'bootsCol'},LOOK_SEL={lkHairStyle:'hairStyle',lkSash:'sashStyle',lkSleeves:'sleeveStyle',lkLegs:'legStyle',lkFace:'faceStyle',lkGlasses:'glasses'};
const LOOK_DEF={skinCol:'#37c6b3',hairCol:null,shirtCol:'#d7c48a',shortsCol:'#8fb8d8',socksCol:'#f4f1ea',bootsCol:'#9a4a32',hairStyle:5,sashStyle:0,sleeveStyle:0,legStyle:0,faceStyle:3,glasses:1};
function lookSync(){for(const id in LOOK_COL){const e=$(id);if(e)e.value=S[LOOK_COL[id]]||(id==='lkHair'?S.skinCol:'#ffffff')}for(const id in LOOK_SEL){const e=$(id);if(e)e.value=S[LOOK_SEL[id]]|0}}
function lookChanged(){save();try{Exped.refreshPreview()}catch{}}
for(const id in LOOK_COL){const e=$(id);if(e)e.addEventListener('input',()=>{S[LOOK_COL[id]]=e.value;if(id==='lkSkin'&&!S.hairCol){const h=$('lkHair');if(h)h.value=e.value}lookChanged()})}
for(const id in LOOK_SEL){const e=$(id);if(e)e.addEventListener('change',()=>{S[LOOK_SEL[id]]=+e.value;lookChanged()})}
{const r=$('lkReset');if(r)r.onclick=()=>{Object.assign(S,LOOK_DEF);lookSync();lookChanged()}}
{const r=$('lkRandom');if(r)r.onclick=()=>{const pick=a=>a[Math.random()*a.length|0],hsl=(h,s,l)=>{const c=new (window.THREE?THREE.Color:Object)();if(c.setHSL){c.setHSL(h,s,l);return '#'+c.getHexString()}return '#ffa21c'},
 skins=['#ffa21c','#f4c28a','#e0a070','#c68642','#8d5524','#ffd9b3','#7ed6a8','#8fb8ff','#ff8fb0'];
 Object.assign(S,{skinCol:pick(skins),hairCol:Math.random()<.5?null:hsl(Math.random(),.55,.3+Math.random()*.3),shirtCol:hsl(Math.random(),.45,.7+Math.random()*.2),shortsCol:hsl(Math.random(),.45,.4+Math.random()*.3),socksCol:pick(['#f4f1ea','#f4f1ea','#d8e8ff','#ffd0d0','#2b2b2b']),bootsCol:hsl(.05+Math.random()*.08,.5,.25+Math.random()*.2),
  hairStyle:Math.random()*6|0,sashStyle:Math.random()*3|0,sleeveStyle:Math.random()*2|0,legStyle:Math.random()<.3?1:0,faceStyle:Math.random()*4|0,glasses:Math.random()<.5?1:0});lookSync();lookChanged()}}

document.querySelectorAll('.start').forEach(b=>b.onclick=()=>begin());

// ---- multiplayer: the host's browser is the server; a game is a 4-digit room code
const showHost=()=>{const L=LEVELS[(Net.level||1)-1];$('hexp').textContent='Expedition: '+(L?L.name:'?');$('hcode').textContent=Net.code;$('hst').textContent=Net.count?Net.count+' friend'+(Net.count==1?'':'s')+' connected.':'Waiting for friends… tell them this code.';$('hstart').disabled=false};
$('hostb').onclick=async()=>{page('phost');if(Net.role==='host'&&Net.code){showHost();return}
 $('hcode').textContent='····';$('hstart').disabled=true;$('hst').textContent='Creating room…';
 try{await Net.host();Net.level=1;Net.variant=rv();showHost()}catch(e){$('hcode').textContent='----';$('hst').textContent=e.message}};
$('hstart').onclick=async()=>{if(Game.busy&&Game.busy())return;$('hstart').disabled=true;$('hst').textContent='Building the mountain…';
 const ok=await Game.setLevel(Net.level||1,Net.variant||1);$('hstart').disabled=false;if(!ok)return;Net.startGame({lvl:Game.level,var:Game.variant,hash:Game.hash});begin()};
$('hchg').onclick=()=>openLevels('host');
$('joinb').onclick=()=>{page('pjoin');const on=Net.role==='guest'&&Net.open;$('jstart').disabled=!on;$('jst').textContent=on?'Connected to host!':''};
$('jgo').onclick=async()=>{$('jgo').disabled=true;$('jst').textContent='Connecting…';$('jstart').disabled=true;
 try{await Net.join($('jcode').value);$('jstart').disabled=false;$('jst').textContent=Net.started?'The host has started! Click Start climbing.':'Connected! Wait for the host to start (or click Start climbing).'}catch(e){$('jst').textContent=e.message}$('jgo').disabled=false};
$('jcode').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,4)};
$('jcode').onkeydown=e=>{if(e.key==='Enter')$('jgo').click()};
$('leaveb').onclick=()=>{Net.leave();$('leaveb').classList.add('hide');$('hst').textContent='';$('jst').textContent='';$('jstart').disabled=true;Game.msg('Left multiplayer',2)};
let autoGo=false;   // guards against the duplicate 'go' (welcome + go) starting a guest twice
Net.onstart=async()=>{const L=LEVELS[(Net.level||1)-1];$('jst').textContent='The host has started '+(L?L.name:'')+'! Starting your climb\u2026';
 if(Game.inGame()){if(Game.level===Net.level&&Game.variant===Net.variant)return;   // already on this map (duplicate 'go'): don't roll the mist in for nothing
  await Game.fogSwap(()=>Game.setLevel(Net.level,Net.variant,null,true))}
 else if(Net.role==='guest'&&!autoGo){   // host pressed start: everyone starts with them, no need to click Play / walk to the door
  autoGo=true;setTimeout(()=>{autoGo=false},20000);Game.msg('The host started the climb!',3);
  const inLobby=typeof Lobby!=='undefined'&&Lobby.on;if(inLobby&&!Lobby.jump)Lobby.start();   // plays the door-jump cinematic, then begins
  if(!(inLobby&&Lobby.jump)){try{await begin()}catch(e){console.warn('auto start failed',e);autoGo=false}}}};
Net.onlevel=()=>{const L=LEVELS[(Net.level||1)-1];if(Net.role==='guest')$('jst').textContent='Host picked: '+(L?L.name:'')};
Net.onstatus=t=>{if(Net.role==='host'){$('hst').textContent=t}else{$('jst').textContent=t}$('leaveb').classList.toggle('hide',!Net.role);if(Net.role==='guest'&&Net.open)$('jstart').disabled=false;Game.msg(t,3)};
$('name').value=S.name;$('col').value=S.col;$('hat').value=S.hat;

// ================= EXPEDITION SELECT (level select + previews + results) =================
const prng=s=>{s=s>>>0;return()=>(s=(s*1664525+1013904223)>>>0)/4294967296};
// painted preview of each expedition (procedural 2D scene in that level's palette; no assets)
function drawPreview(cv,id,locked){const x=cv.getContext('2d'),W=cv.width,H=cv.height,r=prng(id*7919+3),u=W/640;
 const grad=(stops,y0=0,y1=H)=>{const g=x.createLinearGradient(0,y0,0,y1);stops.forEach(([o,c])=>g.addColorStop(o,c));return g};
 const sky={1:[[0,'#2a3f95'],[.55,'#c9807e'],[1,'#ffd08a']],2:[[0,'#3a2a6a'],[.5,'#d9704a'],[1,'#ffc070']],3:[[0,'#1c2f6a'],[.6,'#7c9ad0'],[1,'#dbe8ff']],4:[[0,'#16301f'],[.6,'#5a7a58'],[1,'#d8e0a0']],5:[[0,'#120808'],[.55,'#5a1c16'],[1,'#ff7a28']],6:[[0,'#0a1450'],[.55,'#7a5aa8'],[1,'#ffb878']]}[id];
 x.fillStyle=grad(sky);x.fillRect(0,0,W,H);
 const sx=[.72,.3,.25,.7,.5,.28][id-1]*W,sy=[.5,.45,.4,.35,.52,.5][id-1]*H;let g=x.createRadialGradient(sx,sy,0,sx,sy,H*.7);g.addColorStop(0,id===5?'rgba(255,120,40,.9)':'rgba(255,230,170,.95)');g.addColorStop(.12,id===3?'rgba(220,235,255,.5)':'rgba(255,190,120,.45)');g.addColorStop(1,'rgba(255,160,90,0)');x.fillStyle=g;x.fillRect(0,0,W,H);
 if(id===3||id===6)for(let i=0;i<70;i++){x.fillStyle=`rgba(255,255,255,${.2+r()*.6})`;x.fillRect(r()*W,r()*H*.45,1.4*u,1.4*u)}
 const ridge=(col,base,amp,f,ph,jag=0)=>{x.fillStyle=col;x.beginPath();x.moveTo(0,H);for(let i=0;i<=W;i+=4){const t=i/W*f+ph;let y=base+Math.sin(t*6.28)*amp+Math.sin(t*14.1+ph*3)*amp*.45+Math.sin(t*31+ph)*amp*.12*(1+jag);x.lineTo(i,y*H)}x.lineTo(W,H);x.fill()};
 const poly=(col,pts)=>{x.fillStyle=col;x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.fill()};
 if(id===1){ridge('#7a74a8',.58,.05,1.3,.2);ridge('#5a7a58',.66,.06,.9,.5);poly('#3f6a45',[[W*.18,H*.82],[W*.5,H*.2],[W*.62,H*.3],[W*.9,H*.82]]);poly('#d8e8d0',[[W*.5,H*.2],[W*.46,H*.3],[W*.54,H*.3]]);ridge('#2f5a3a',.78,.05,1.1,.9);
  for(let i=0;i<60;i++){const px=r()*W,py=H*(.6+r()*.25),s=(6+r()*9)*u;poly('#1e4a30',[[px,py],[px-s*.5,py+s*1.6],[px+s*.5,py+s*1.6]])}
  x.fillStyle=grad([[0,'#6aa0c0'],[1,'#ffb88a']],H*.86,H);x.beginPath();x.ellipse(W*.3,H*.92,W*.25,H*.06,0,0,6.3);x.fill();x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=3*u;x.beginPath();x.moveTo(W*.66,H*.34);x.lineTo(W*.67,H*.62);x.stroke()}
 else if(id===2){ridge('#a86a5a',.6,.03,1.2,.3);for(let i=0;i<9;i++){const bx=W*(.03+i*.115)+r()*20,bw=W*(.08+r()*.07),bh=H*(.25+r()*.4),by=H*.92;const tiers=3+Math.floor(r()*3);for(let k=0;k<tiers;k++){const w=bw*(1-k*.14),h=bh/tiers;x.fillStyle=['#b4492c','#c9603a','#9a3a24','#d9803f'][(i+k)%4];x.fillRect(bx+(bw-w)/2,by-(k+1)*h,w,h+1)}}
  x.fillStyle='#c85a34';x.fillRect(W*.4,H*.3,W*.2,H*.62);x.fillStyle='#d9803f';x.fillRect(W*.4,H*.3,W*.2,H*.05);x.globalCompositeOperation='destination-out';x.beginPath();x.ellipse(W*.5,H*.8,W*.05,H*.14,0,0,6.3);x.fill();x.globalCompositeOperation='source-over';
  x.fillStyle=grad([[0,'rgba(40,10,10,0)'],[1,'rgba(40,10,10,.55)']]);x.fillRect(0,H*.6,W,H*.4)}
 else if(id===3){const pk=(cx,w,h,c1,c2)=>{poly(c1,[[cx-w,H],[cx,H-h],[cx+w*.15,H-h*.8],[cx+w,H]]);poly(c2,[[cx,H-h],[cx+w*.15,H-h*.8],[cx+w,H],[cx+w*.3,H]])};
  pk(W*.2,W*.2,H*.55,'#e8f0ff','#9ab4e0');pk(W*.8,W*.22,H*.5,'#dfe9ff','#8aa4d4');pk(W*.5,W*.26,H*.82,'#f4f8ff','#8ea8dc');poly('#8aa0c8',[[0,H*.88],[W*.5,H*.7],[W,H*.9],[W,H],[0,H]]);poly('#eaf2ff',[[0,H*.95],[W*.5,H*.8],[W,H*.96],[W,H],[0,H]]);
  x.strokeStyle='rgba(60,90,150,.6)';x.lineWidth=2*u;for(let i=0;i<5;i++){x.beginPath();x.moveTo(W*(.3+i*.1),H*.97);x.lineTo(W*(.34+i*.1),H*.84);x.stroke()}
  for(let i=0;i<90;i++){x.fillStyle='rgba(255,255,255,.8)';x.fillRect(r()*W,r()*H,2*u,2*u)}}
 else if(id===4){ridge('#2a4a38',.6,.05,1.4,.1);ridge('#1f3a2c',.7,.05,1.1,.7);for(let i=0;i<9;i++){const tx=W*(.04+i*.115)+r()*18,tw=(16+r()*18)*u,top=H*(.05+r()*.2);x.fillStyle=grad([[0,'#3a2a1c'],[1,'#1a1410']],top,H);x.fillRect(tx,top,tw,H-top);x.fillStyle='#173a22';x.beginPath();x.ellipse(tx+tw/2,top,tw*3.2,H*.1,0,0,6.3);x.fill();x.fillStyle='#235a30';x.beginPath();x.ellipse(tx+tw/2-8*u,top-6*u,tw*2.2,H*.06,0,0,6.3);x.fill()}
  for(let i=0;i<5;i++){x.fillStyle=`rgba(255,230,150,${.05+r()*.07})`;x.beginPath();const bx=W*(.1+i*.2);x.moveTo(bx,0);x.lineTo(bx+40*u,0);x.lineTo(bx-80*u,H);x.lineTo(bx-130*u,H);x.fill()}
  x.fillStyle=grad([[0,'rgba(200,225,205,0)'],[1,'rgba(200,225,205,.55)']],H*.6,H);x.fillRect(0,H*.6,W,H*.4)}
 else if(id===5){ridge('#2a1214',.7,.04,1.6,.2,1);poly('#0e0809',[[W*.1,H],[W*.4,H*.38],[W*.45,H*.34],[W*.55,H*.34],[W*.6,H*.38],[W*.9,H]]);g=x.createRadialGradient(W*.5,H*.34,2,W*.5,H*.34,W*.2);g.addColorStop(0,'rgba(255,200,80,1)');g.addColorStop(.3,'rgba(255,110,20,.8)');g.addColorStop(1,'rgba(255,60,0,0)');x.fillStyle=g;x.fillRect(0,0,W,H);
  x.strokeStyle='#ff7a20';x.lineWidth=4*u;x.shadowColor='#ff6a10';x.shadowBlur=14*u;x.beginPath();x.moveTo(W*.5,H*.36);x.bezierCurveTo(W*.47,H*.55,W*.56,H*.7,W*.5,H);x.stroke();x.beginPath();x.moveTo(0,H*.9);x.bezierCurveTo(W*.3,H*.84,W*.6,H*.96,W,H*.88);x.stroke();x.shadowBlur=0;
  for(let i=0;i<60;i++){x.fillStyle=`rgba(255,${120+r()*100|0},40,${.4+r()*.5})`;x.fillRect(r()*W,r()*H*.9,2*u,2*u)}}
 else{x.fillStyle=grad([[0,'#f4d8d0'],[1,'#c8a8d0']],H*.72,H);x.fillRect(0,H*.72,W,H*.28);for(let i=0;i<14;i++){x.fillStyle=`rgba(255,${210+r()*40|0},${190+r()*40|0},.8)`;x.beginPath();x.ellipse(r()*W,H*(.74+r()*.22),W*(.08+r()*.1),H*.05,0,0,6.3);x.fill()}
  const sp=(cx,w,h,c)=>{poly(c,[[cx-w,H*.9],[cx-w*.5,H-h*.55],[cx,H-h],[cx+w*.4,H-h*.5],[cx+w,H*.9]]);poly('#fff4e8',[[cx-w*.18,H-h*.78],[cx,H-h],[cx+w*.16,H-h*.8]])};
  sp(W*.18,W*.09,H*.6,'#46486a');sp(W*.82,W*.1,H*.66,'#3e4060');sp(W*.62,W*.08,H*.5,'#50527a');sp(W*.38,W*.13,H*.96,'#383a5c');sp(W*.5,W*.05,H*.55,'#4a4c70');
  for(let i=0;i<10;i++){x.fillStyle=`rgba(255,${210+r()*40|0},${190+r()*40|0},.85)`;x.beginPath();x.ellipse(r()*W,H*(.86+r()*.12),W*(.1+r()*.1),H*.05,0,0,6.3);x.fill()}}
 const v=x.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,W*.7);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.4)');x.fillStyle=v;x.fillRect(0,0,W,H);
 if(locked){x.fillStyle='rgba(18,14,30,.72)';x.fillRect(0,0,W,H);x.fillStyle='#e9dcb4';x.font=`bold ${H*.3}px sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText('\u{1F512}',W/2,H/2)}}
let lvSel=1,pickMode='play';
function openLevels(mode){pickMode=mode;lvSel=(mode==='host'?Net.level:S.lvl)||1;if(!Prog.isUnlocked(lvSel)&&mode!=='host')lvSel=1;buildLevels();page('plevels')}
function buildLevels(){const box=$('lvlist');box.innerHTML='';
 LEVELS.forEach(L=>{const un=Prog.isUnlocked(L.id)||(pickMode==='host'&&false),d=document.createElement('div');d.className='lvc'+(L.id===lvSel?' on':'')+(un?'':' lock');
  const cv=document.createElement('canvas');cv.width=192;cv.height=108;drawPreview(cv,L.id,!un);const t=document.createElement('div');t.className='lvt';
  t.innerHTML=`<b>${L.id}. ${L.name.replace('The ','')}</b><span>${'\u25CF'.repeat(L.diff)}${'\u25CB'.repeat(5-L.diff)} ${L.diffName}</span><em>${!un?'\u{1F512} Locked':S.prog.done[L.id]?'\u2713 Completed '+Prog.fmt(S.prog.best[L.id]):'Not climbed yet'}</em>`;
  d.append(cv,t);d.onclick=()=>{lvSel=L.id;buildLevels()};box.appendChild(d)});
 const L=LEVELS[lvSel-1],un=Prog.isUnlocked(L.id);drawPreview($('lvpv'),L.id,!un);
 $('lvname').textContent=L.name;$('lvsub').textContent=L.sub+' \u00B7 '+L.diffName;$('lvdesc').textContent=L.desc;
 $('lvstat').innerHTML=un?`<span>Best time <b>${Prog.fmt(S.prog.best[L.id])}</b></span><span>Scout badges <b>${S.prog.badges[L.id]||0}</b></span><span>Status <b>${S.prog.done[L.id]?'Completed':'Not climbed'}</b></span>`:`<span>Reach the summit of <b>${LEVELS[L.id-2].name}</b> to unlock this expedition.</span>`;
 const go=$('lvgo');go.disabled=!un;go.textContent=pickMode==='host'?'Choose this expedition':'Start expedition';
 $('lvwarn').textContent=pickMode==='play'&&Net.role?'Leave your multiplayer room first (Multiplayer > Leave current game) to play a different expedition alone.':''}
$('lvgo').onclick=()=>{const L=LEVELS[lvSel-1];if(!Prog.isUnlocked(L.id))return;S.lvl=L.id;save();
 if(pickMode==='host'){Net.setLevel(L.id,rv());showHost();page('phost')}
 else if(Net.role){page('home')}else begin({id:L.id})};
$('lvback').onclick=()=>page(pickMode==='host'?'phost':'home');
Game.showResult=res=>{const L=LEVELS[res.id-1],nx=LEVELS[res.id];page('presult');
 $('rtitle').textContent=res.final?'ALL SIX SUMMITS CONQUERED!':'Summit reached!';$('rlevel').textContent=L.name;
 $('rstat').innerHTML=`<span>Time <b>${Prog.fmt(res.ms)}</b>${res.newBest?' <i>new best!</i>':''}</span><span>Best <b>${Prog.fmt(S.prog.best[res.id])}</b></span><span>Scout badges <b>${res.badges}${res.total?'/'+res.total:''}</b></span>${res.final?`<span>Total run time <b>${Prog.fmt(res.camp*1000)}</b></span>`:''}`;
 $('rmsg').textContent=nx?(res.unlocked?'Unlocked: '+nx.name+'!':'Next: '+nx.name):'You have conquered every expedition.';
 const guest=Net.role==='guest';$('rnext').classList.toggle('hide',!nx);$('rnext').disabled=!nx||guest||!Prog.isUnlocked(res.id+1);$('rnext').textContent=guest?'Host chooses the next expedition':'Next expedition: '+(nx?nx.name.replace('The ',''):'')};
$('rnext').onclick=async()=>{const id=Game.level+1;if(!LEVELS[id-1])return;S.lvl=id;save();
 if(Net.role==='host'){Net.level=id;Net.variant=rv();Net.setLevel(id,Net.variant);const ok=await Game.setLevel(id,Net.variant);if(!ok)return;Net.startGame({lvl:id,var:Net.variant,hash:Game.hash});Game.played=true;Game.start()}else begin({id})};
$('rreplay').onclick=()=>begin({id:Game.level});
$('rkeep').onclick=()=>begin();
$('rmenu').onclick=()=>page('home');


// ---------- generic settings binding: any element with data-s="key" edits S[key] live ----------
document.querySelectorAll('[data-s]').forEach(e=>{const k=e.dataset.s,cb=e.type==='checkbox',rg=e.type==='range',num=e.dataset.n==='1';
 if(cb)e.checked=!!S[k];else e.value=S[k];
 e.addEventListener('input',()=>{S[k]=cb?e.checked:rg||num?+e.value:e.value;save();try{if(typeof Sfx!=='undefined'&&Sfx.vol)Sfx.vol()}catch{}Game.applyGfx&&Game.applyGfx();
  if(k==='voiceMode'){try{if(S.voiceMode==='off')Social.voiceStop();else if(Net.open)Social.voiceStart()}catch{}}});});
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t===b));document.querySelectorAll('.tabp').forEach(p=>p.classList.toggle('on',p.id==='t'+b.dataset.t))});
// ---------- rebind keys (Settings > Controls): any keyboard key, any mouse button (left / right / middle / side) and the mouse wheel ----------
// Bindings live in S.keys (same object every module reads), so changes apply instantly and are saved with the other settings. Always mutate S.keys in place.
const KEY_GROUPS=[['Movement',['fwd','back','left','right','run','jump']],['Climbing & items',['grab','grab2','pickup','limp','zoom','drop','swap','claw']],['Inventory slots',['s1','s2','s3','s4','s5','s6','s7']],['Team & social',['emote','ping','rope','help','give','shove','voice','photo']],['Interface',['map','lamp','stats']]];
const KEY_RESERVED=new Set(['Escape','F5','F11','F12','MetaLeft','MetaRight','ContextMenu']);
const Rebind=(()=>{const list=$('kbl'),note=$('kbn');if(!list)return{stop(){}};
 const label=Object.fromEntries(ACTIONS.map(a=>[a[0],a[1]]));let listening=null,swallowClick=0;
 const say=t=>{if(note)note.textContent=t||''};
 function stop(){if(!listening)return;const l=listening;listening=null;removeEventListener('keydown',l.kd,true);removeEventListener('mousedown',l.md,true);removeEventListener('wheel',l.wh,true);removeEventListener('contextmenu',l.cm,true);l.btn.classList.remove('wait');l.btn.textContent=keyName(S.keys[l.id])}
 function assign(id,code){const K=S.keys,old=K[id];let t;
  if(code==null){K[id]=null;t='"'+label[id]+'" is now unbound'}
  else{const other=Object.keys(K).find(k=>k!==id&&label[k]&&K[k]===code);K[id]=code;t=keyName(code)+'  \u2192  '+label[id];
   if(other){K[other]=old==null?null:old;t+='   (swapped: "'+label[other]+'" now '+(old==null?'unbound':keyName(old))+')'}}
  save();render();say(t)}
 function listen(id,btn){if(listening){const same=listening.id===id;stop();if(same){say('');return}}
  const done=(c,mouse)=>{stop();if(mouse)swallowClick=performance.now()+400;assign(id,c)},eat=e=>{e.preventDefault();e.stopImmediatePropagation()};
  const l={id,btn,
   kd:e=>{eat(e);if(e.repeat||!e.code)return;if(e.code==='Escape'){stop();say('Cancelled');return}
    if(e.code==='Backspace'||e.code==='Delete'){done(null);return}
    if(KEY_RESERVED.has(e.code)){say(keyName(e.code)+' is reserved. Pick another key.');return}done(e.code)},
   md:e=>{eat(e);done('Mouse'+e.button,true)},
   wh:e=>{eat(e);if(!e.deltaY)return;done(e.deltaY<0?'WheelUp':'WheelDown')},
   cm:e=>eat(e)};
  listening=l;addEventListener('keydown',l.kd,true);addEventListener('mousedown',l.md,true);addEventListener('wheel',l.wh,{capture:true,passive:false});addEventListener('contextmenu',l.cm,true);
  btn.classList.add('wait');btn.textContent='Press a key\u2026';say('Press a key, click any mouse button, or scroll the wheel.   Esc = cancel   Backspace = unbind')}
 function render(){list.innerHTML='';const seen=new Set(),groups=KEY_GROUPS.map(g=>[g[0],g[1].filter(i=>label[i])]);
  groups.forEach(g=>g[1].forEach(i=>seen.add(i)));const rest=ACTIONS.map(a=>a[0]).filter(i=>!seen.has(i));if(rest.length)groups.push(['Other',rest]);
  for(const[title,ids]of groups){const h=document.createElement('div');h.className='kg';h.textContent=title;list.appendChild(h);
   for(const id of ids){const row=document.createElement('div');row.className='kr';const lb=document.createElement('span');lb.textContent=label[id];
    const w=document.createElement('div');w.className='kbw';
    const b=document.createElement('button');b.type='button';b.className='alt kb';b.textContent=keyName(S.keys[id]);b.title='Click, then press a key / mouse button / wheel';b.onclick=()=>listen(id,b);
    if(S.keys[id]!==DEFAULT_KEYS[id]){b.classList.add('chg');const r=document.createElement('button');r.type='button';r.className='alt kb kbr';r.textContent='\u21BA';r.title='Reset to '+keyName(DEFAULT_KEYS[id]);r.onclick=()=>{stop();S.keys[id]=DEFAULT_KEYS[id];save();render();say('"'+label[id]+'" reset to '+keyName(DEFAULT_KEYS[id]))};w.append(r)}
    w.append(b);row.append(lb,w);list.appendChild(row)}}}
 list.addEventListener('click',e=>{if(swallowClick&&performance.now()<swallowClick){swallowClick=0;e.stopImmediatePropagation();e.preventDefault()}swallowClick=0},true);   // the click that finishes a mouse-button bind must not re-open the capture
 const rs=$('kbreset');if(rs)rs.onclick=()=>{stop();Object.assign(S.keys,DEFAULT_KEYS);save();render();say('All controls reset to default')};
 {const o=$('rebindb');if(o)o.onclick=()=>page('pkeys');const bk=$('kbback');if(bk)bk.onclick=()=>{stop();say('');page('pset')}}
 render();return{stop,render}})();
// ---------- expedition selection ----------
const xsel={mode:Mode.kind,diff:DIFF.indexOf(Mod.d),ch:new Set(Store.get('chall',[])),weekly:Store.get('weeklyOn',false)};
function buildExp(){const card=(on,html,fn)=>{const d=document.createElement('div');d.className='xc'+(on?' sel':'');d.innerHTML=html;d.onclick=fn;return d};
 const B=$('xmode');B.innerHTML='';
 B.append(card(xsel.mode==='classic','<b>\u{1F3DD}\uFE0F Classic run</b><small>A fresh random route variant on every mountain.</small>',()=>{xsel.mode='classic';buildExp()}),
  card(xsel.mode==='daily','<b>\u{1F4C5} Daily expedition</b><small>'+Cal.dayLabel()+': the same route variants, cairns and weather for everyone today.</small>',()=>{xsel.mode='daily';buildExp()}),
  card(xsel.mode==='wit','<b>\u{1F94A} Whatever It Takes</b><small>Race your friends to the summit and shove them down the hill to get ahead. First to the top wins.</small>',()=>{xsel.mode='wit';buildExp()}));
 const D=$('xdiff');D.innerHTML='';DIFF.forEach((d,i)=>{const key=(xsel.mode==='daily'?'daily'+Cal.day():xsel.mode==='wit'?'wit':'classic')+':'+d.id,best=(Exped.best[key]||[])[0];
  D.append(card(xsel.diff===i,'<b>'+d.n+' <span class="st">'+'\u2605'.repeat(d.stars)+'</span></b><small>'+d.desc+'</small><small>'+(best?'Best: '+Exped.fmt(best):'No summit yet')+'</small>',()=>{xsel.diff=i;buildExp()}))});
 $('xch').innerHTML=Exped.CHALL.map(c=>'<label class="chk"><input type="checkbox" data-c="'+c.id+'" '+(xsel.ch.has(c.id)?'checked':'')+'><span><b>'+c.n+'</b> <small>'+c.d+'</small></span></label>').join('');
 $('xch').querySelectorAll('input').forEach(i=>i.onchange=()=>{i.checked?xsel.ch.add(i.dataset.c):xsel.ch.delete(i.dataset.c)});
 const wk=Exped.weekly();$('xwk').innerHTML='<b>Weekly challenge: '+wk.n+'</b> <small>'+wk.d+(wk.wx?' (weather gets rough)':'')+'</small>';$('xweekly').checked=xsel.weekly;$('xweekly').onchange=e=>xsel.weekly=e.target.checked;
 $('xnote').textContent=xsel.mode==='daily'?'Daily: every mountain uses today\'s route variant, so everyone climbs the same routes today.':xsel.mode==='wit'?'Whatever It Takes is best with friends: host a room, everyone starts together after a 3-2-1, and X shoves the rival in front of you. Alone it is a plain race against the clock.':'';if(typeof Daily!=='undefined'){Daily.attach($('xnote'));const lb=$('lbbtn');if(lb)lb.style.display=xsel.mode==='daily'?'':'none'}}
$('xstart').onclick=()=>{Mod.set(xsel.diff);Store.set('chall',[...xsel.ch]);Exped.selChall=[...xsel.ch];Store.set('weeklyOn',xsel.weekly);
 Mode.kind=xsel.mode;Store.set('mode',Mode.kind);begin({id:1,campaign:true})};
// ---------- customise (locked cosmetics show what unlocks them) ----------
function buildCust(){const fill=(id,names,kind)=>{const sel=$(id);sel.innerHTML='';names.forEach((n,i)=>{const o=document.createElement('option'),req=Exped.unlockReq(kind,i),ok=Exped.unlocked(kind,i);o.value=i;
  const b=req&&Exped.BADGES.find(b=>b[0]===req);o.textContent=ok?n:'\u{1F512} '+n+' ('+(b?b[1]:req)+')';o.disabled=!ok;sel.appendChild(o)});sel.value=S[id];if(sel.selectedOptions[0]&&sel.selectedOptions[0].disabled){S[id]=0;sel.value=0}
  sel.onchange=()=>{S[id]=+sel.value;save();try{Exped.refreshPreview()}catch{}}};
 fill('hatStyle',Anim.HATS,'hat');fill('packStyle',Anim.PACKS,'pack');fill('accStyle',Anim.ACCS,'acc');$('packCol').value=S.packCol;$('accCol').value=S.accCol;lookSync();try{Exped.preview(true)}catch{}}
// ---------- journal: badges, rankings, photos, climbs ----------
function buildJournal(){const E=Exped,have=k=>!!E.badges[k],st=E.stats,B=$('jbody');
 const rank=Object.entries(E.best).map(([k,v])=>'<tr><td>'+k.replace(':',' \u00B7 ')+'</td><td>'+v.map(E.fmt).join(' \u00B7 ')+'</td></tr>').join('');
 B.innerHTML='<h2>Badges '+Object.keys(E.badges).filter(k=>E.BADGES.some(b=>b[0]===k)).length+'/'+E.BADGES.length+'</h2><div class="bdgrid">'+E.BADGES.map(b=>'<span class="bd'+(have(b[0])?'':' lock')+'" title="'+b[1]+': '+b[2]+'">'+b[3]+'</span>').join('')+'</div>'
  +'<h2>Lifetime</h2><div style="font-size:14px">'+st.summits+' summits \u00B7 '+st.climbs+' expeditions \u00B7 '+Math.round(st.ascent)+' m climbed by hand \u00B7 '+st.falls+' falls \u00B7 '+st.slips+' slips \u00B7 '+st.camps+' camps \u00B7 '+Exped.fmt(st.time)+' on the clock</div>'
  +'<h2>Personal rankings (best 5 per mode)</h2>'+(rank?'<table style="width:100%;font-size:13px">'+rank+'</table>':'<div class="lockn">Summit to set a time.</div>')
  +'<h2>Summit badges</h2><div id="jr">'+(E.journal.length?'':'<div class="lockn">None yet.</div>')+'</div><h2>Group photos</h2><div class="photos">'+(E.photos.length?E.photos.map(p=>'<img src="'+p.url+'" title="'+p.names+'">').join(''):'<div class="lockn">Press P near the summit.</div>')+'</div>';
 E.journal.slice(0,8).forEach(j=>{const r=document.createElement('div');r.className='jr';const c=document.createElement('canvas');c.width=c.height=108;r.appendChild(c);const t=document.createElement('div');t.textContent=new Date(j.date).toLocaleDateString()+' \u00B7 '+j.diff+' \u00B7 '+E.fmt(j.t)+' \u00B7 '+j.falls+' falls'+(j.done&&j.done.length?' \u00B7 '+j.done.join(', '):'');r.appendChild(t);$('jr').appendChild(r);E.badgeArt(c,{key:j.key,hue:j.hue,time:E.fmt(j.t),stars:j.stars,label:j.label})})}
$('jour').onclick=()=>page('pjournal');
// ---------- update log (newest first). To add an entry: put a new object at the TOP of UPDATE_LOG, and add the same text to CHANGELOG.md ----------
const UPDATE_LOG=[{"v":"1.7.7","t":"No more walking path","n":["The walking trails are gone. It's a climbing game, so there is no longer a carved, gravel-painted, bridged path up the mountain. In level 1 you used to be able to simply walk to the summit; now you stall in the foothills (about 95 m of 174) and the rest is climbed.","Levels 3, 4 and 5 lose their carved trail ramps, gravel/trodden paint, cleared headroom and trail bridges too. Level 2 keeps its canyons (they are the level's geography) but loses the cleared path through them.","Camps and the spawn stay where they were, now levelled into the natural slope instead of sitting on a trail. Giant trees in level 4 are kept clear of them. Level 5 keeps one bridge over the lava rift, since the rift splits the whole map.","Every summit and camp was re-checked as reachable by climbing, and flipping TRAILS back to true in levels.js restores the original trails exactly."]},{"v":"1.7.6","t":"Ledges and grass","n":["Pulling up onto ledges is much more reliable, especially grassy ones. Any standable top now counts (the old rule needed it flatter than about 32 degrees, so green slopes almost never worked). Flatness is measured from four probes instead of one noisy reading, the game also looks in the direction you are facing and slightly to either side, and ledges a little above eye level work too.","New grass: tufts are now clumps of curved, tapered blades that run from dark roots to bright tips, with varied height, lean and shade, instead of crossed cards. Wildflower tufts get small flower heads. Ground tufts on gentle slopes are denser and use the same blades.","Grassy ground now has lush and sun-dried patches, clumps and fine blade streaks up close, fading with distance.","Smoother edges on the Medium graphics preset: a cheap FXAA pass now runs wherever MSAA isn't (High already had MSAA), which calms thin grass blades and distant ridgelines."]},{"v":"1.7.5","t":"Stronger helping hand","n":["Giving a teammate a hand is now a real boost. It refills 30 to 65 stamina depending on how spent they are (was a flat 18): the emptier they are, the more it gives.","The helped player's grip drain drops to 20% for 12 s (was 50% for 5 s) and they are steadied for that time: gusts can't rip them off the wall, icy and wet rock barely slips them, and they can regrab straight away.","To stop two friends passing free stamina back and forth, a second hand within 10 s of the last is only a small top-up. Giving a hand costs 6 stamina and has a short cooldown."]},{"v":"1.7.4","t":"Multiplayer spin fix","n":["Fixed other players spinning around rapidly in multiplayer: facing angles are now wrapped and smoothed the short way round, so turning across the +/-180 degree seam, getting up from a ragdoll, or joining a game after the host has turned a lot no longer makes a teammate whirl.","Fixed ragdolled teammates looking like they spin: a downed scout now lies in the direction the body is actually lying (smoothed) instead of following the player's free mouse-look, and turns more gently."]},{"v":"1.7.3","t":"Swim fix","n":["Swim cutscene no longer goes through the ground: a route is planned from the splash point to the landing zone that stays in water or over ground, the camera follows the seabed and shore height, and where the landing ledge is a cliff the camera glides up and over it instead of through it."]},{"v":"1.7.1","t":"Walkable lobby","n":["Walkable lobby: click the plane to capture the mouse, then WASD / Shift to walk the cabin. Everyone sees everyone else walk, with their facing and emotes. 1-5 emote, R ready (guests), Esc for the menu.", "The jump door is now the run menu: walk to it and press E (or click it). The host gets a Run settings panel (expedition, classic/daily, difficulty, challenges, weekly) and a Jump button.", "The host controls the difficulty and daily/classic mode for the whole room: it is sent with the start message, guests cannot change it while in a room, and their own saved setting returns when they leave."]},{"v": "1.7", "t": "Team moments, hazards and access", "n": ["Rope swing (B): clip a swing line to a piton above you (within 18 m), pump with W/A/S/D, Jump to let go with your speed, or grab rock to catch yourself. Teammates see your line. Each swing wears the piton.", "Belay (hold N): while you belay a nearby teammate their falls are damped into a soft catch; it costs you stamina. You need solid ground or a piton to belay.", "Weather hazards: gusts are announced about 1.5 s early and can rip a hand (or you) off the wall unless you brace (hold back) or clip to a piton; icy rock is slipperier in snow and cold; whiteouts close the fog in during blizzards. Turn off under Settings > Access.", "Daily leaderboard: daily summits are saved to a local board and can be sent to a global board (see server/leaderboard-worker.js). Open it from the Daily expedition card.", "Tutorial climb: a guided checklist on Mountain 1 (grab, climb, lunge, pitons, swing, rope, ping, emotes). Auto-starts on a first offline run; replay from Settings > Access.", "Photo mode (K): free camera anywhere, 8 filters, 5 frames, FOV zoom, hide HUD, saves a PNG.", "New Settings > Access tab: colorblind-safe pings (shapes + Okabe-Ito colours), text size, tap-to-hold grab, reduce motion, crosshair size and contrast, health/stamina numbers, pause on focus loss."]},{"v":"1.6","t":"Mountain life and camp cooking","n":["Campfires now have an interact action: press E nearby with a Mushroom in your pack to roast it, or rest to recover stamina and warmth.","Roasted mushrooms have their own eating animation and give a larger food, stamina and warmth boost.","Mountain rams now warn before charging; a hit can knock you into a ragdoll, so watch their horns.","Scouts have extra idle fidgets, weighted movement and more visible body shifts while climbing; falls now start with angular momentum for more natural tumbling.","Wind and campfire ambience respond to weather, distance and the ambience volume setting; cooking, resting and ram encounters have new sound cues."]}, {"v": "1.5", "t": "Rope physics", "n": ["Teammate ropes now tighten progressively under load instead of snapping into a sudden pull.", "The rope line has smoother 3D sag and straightens as it catches a fall.", "Tether tension is damped and capped for more controlled co-op climbing."]}, {"v": "1.4", "t": "Pitons", "n": ["Pitons are now handholds: hammer one into rock, look at it and press grab to hang on it.", "Hanging on a piton costs no stamina and recovers about 16 per second, and loose or slippery rock can't shake you off.", "Pitons still catch falls (3 catches each)."]}, {"v": "1.3", "t": "Rescue claw", "n": ["The rescue claw now has 3 uses; the last launch uses it up. Messages show how many are left.", "Fixed the claw showing as black blocks: the cord is now a visible tan rope and the head is no longer metallic.", "Shiny metal gear (piton, ice axe, claw item) no longer renders near-black."]}, {"v": "1.2", "t": "Custom scouts", "n": ["New scout look based on the orange bean character: hair bun, cream shirt, sash, shorts, white socks and boots.", "Customise > Scout > Look: skin, hair, shirt, shorts, socks and boots colours; hair style, sash, sleeves, legs and face options; Random and Reset buttons.", "Your look is shared with teammates, the lobby and the summit photo.", "New saves start without a hat."]}, {"v": "1.1", "t": "Skydive", "n": ["No more parachute: you free-fall all the way into the sea.", "A headwind wall stops you flying toward the island, so you always splash down and swim ashore."]}];
function buildLog(){const b=$('logbody');b.innerHTML='';for(const e of UPDATE_LOG){const h=document.createElement('h2'),u=document.createElement('ul');h.style.margin='12px 0 4px';h.textContent='v'+e.v+' \u00B7 '+e.t;u.style.cssText='margin:0 0 6px;padding-left:20px;text-align:left;font-size:14px';for(const n of e.n){const li=document.createElement('li');li.textContent=n;u.appendChild(li)}b.append(h,u)}}
$('logb').onclick=()=>{buildLog();page('plog')};
// ---------- loading screen ----------
const TIPS_T=['Tap GRAB once to hold on, tap it again to let go. Your thumbs stay free.','Push the stick all the way out to run.','Tap the item slots at the top of the screen to use what you carry.','The ... button opens ping, rope, emotes, map and more.','Camps are checkpoints. Rest by the fire and you respawn there.','Wet rock is slippery: rain makes grips cost more stamina.','Heavy loads drain stamina. Drop what you do not need.'];
const TIPS=['Camps are checkpoints. Rest by the fire and you respawn there.','Wet rock is slippery: rain makes grips cost more stamina.','A taut rope catches a falling friend. Press F near a teammate.','Hold G for emotes. Press X to ping a route for your team.','Heavy loads drain stamina. Drop what you do not need.','Hidden cairns glow faintly when you are close. Find them all.','Storms hit harder up high. Look for the forecast under the clock.','Press M for the expedition map. Waterfalls make good landmarks.'];
// progress bar + status text live in the inline loader in index.html (window.__bootSet), so it works before this file even runs
Game.setLoad=(p,t,reset)=>{if(window.__bootSet)window.__bootSet(p,t,reset)};
Game.bootDone=false;
Game.loaded=()=>{if(Game.bootDone)return;Game.bootDone=true;const l=$('boot');Game.setLoad(1,'Ready',true);if(l){setTimeout(()=>l.classList.add('done'),350);setTimeout(()=>l.remove(),1400)}};
// something went wrong while booting: say so and uncover the menu (the red bar above explains) instead of hanging on the loading screen
Game.failBoot=t=>{const l=$('boot');if(!l||Game.bootDone||l._failing)return;l._failing=1;const st=$('lstage');if(st)st.textContent='Something went wrong. The menu will open in a moment.';setTimeout(()=>{if(!Game.bootDone){Game.bootDone=true;l.classList.add('done');setTimeout(()=>l.remove(),900)}},2500)};
{const TP=TouchUI.on()?TIPS_T:TIPS;let i=Math.floor(Math.random()*TP.length);$('ltip').textContent='Tip: '+TP[i];const iv=setInterval(()=>{if(!$('boot')||$('boot').classList.contains('done'))return clearInterval(iv);i=(i+1)%TP.length;$('ltip').textContent='Tip: '+TP[i]},3500)}
{const tb=$('tutb');if(tb)tb.onclick=()=>{if(typeof Tutorial==='undefined')return;if(Game.inGame&&Game.inGame()){Tutorial.start()}else{Tutorial.pending=true;tb.textContent='Queued: starts on Mountain 1'}}}
$('introb').onclick=async()=>{if(!Game.ready){banner('The world is still loading');return}await playIntroWithoutMenu()};
