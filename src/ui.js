// Menu + settings + multiplayer pairing UI. Loaded BEFORE main.js so menus work even if the 3D world fails.
const $=id=>document.getElementById(id);
const S={sens:1,gfx:'medium',vol:.5,name:'Scout',col:'#2fb8b0',hat:'#f0a030'};
try{Object.assign(S,JSON.parse(localStorage.ss||'{}'))}catch{}
const save=()=>{try{localStorage.ss=JSON.stringify(S)}catch{}};
const Game={ready:false,error:null,start:null,applyGfx:null,msg:()=>{}};
function banner(t){let b=$('err');if(!b){b=document.createElement('div');b.id='err';b.style.cssText='position:fixed;left:0;right:0;top:0;z-index:9;background:#b3261e;color:#fff;padding:10px 16px;font:600 14px sans-serif';document.body.appendChild(b)}b.textContent=t}
addEventListener('error',e=>{const m=(e.error&&e.error.message)||e.message;Game.error=Game.error||m;banner('Error: '+m+' (press F12 for details)')});
addEventListener('unhandledrejection',e=>banner('Error: '+(e.reason&&e.reason.message||e.reason)));
const page=p=>{['home','pmp','phost','pjoin','pcust','pset'].forEach(i=>$(i).classList.toggle('hide',i!=p))};
function begin(){if(!Game.ready){banner('The 3D world did not start'+(Game.error?': '+Game.error:' (still loading? wait a moment, or press F12)'));return}Game.start()}
$('play').onclick=begin;$('mp').onclick=()=>page('pmp');$('cust').onclick=()=>page('pcust');$('set').onclick=()=>page('pset');
document.querySelectorAll('.back').forEach(b=>b.onclick=()=>{S.name=$('name').value||'Scout';S.col=$('col').value;S.hat=$('hat').value;save();page('home')});
document.querySelectorAll('.start').forEach(b=>b.onclick=begin);
$('hostb').onclick=()=>{page('phost');$('hst').textContent='Create an invite code for each friend (up to 3).'};
$('joinb').onclick=()=>page('pjoin');
let pending=null;
$('inv').onclick=async()=>{try{$('invc').value='';$('hst').textContent='Creating invite…';const r=await Net.invite();pending=r.slot;$('invc').value=r.code;$('repc').value='';$('hst').textContent='Send the invite code to a friend, then paste their reply code below.'}catch(e){$('hst').textContent=e.message}};
$('acc').onclick=async()=>{if(!pending)return;try{await Net.accept(pending,$('repc').value);$('hst').textContent='Connecting… (can take a few seconds)'}catch(e){$('hst').textContent='That reply code is not valid.'}};
$('mkr').onclick=async()=>{try{$('jst').textContent='Creating reply…';$('jout').value=await Net.join($('jin').value);$('jst').textContent='Send the reply code to the host and wait for it to connect.'}catch(e){$('jst').textContent='That invite code is not valid.'}};
Net.onstatus=t=>{$('hst').textContent=t;$('jst').textContent=t;if(Net.role=='guest'&&Net.open)$('jstart').disabled=false;Game.msg(t,3)};
const copyBtn=(b,f)=>b.onclick=()=>{$(f).select();try{navigator.clipboard.writeText($(f).value)}catch{document.execCommand('copy')}};copyBtn($('cpy'),'invc');copyBtn($('cpy2'),'jout');
$('sens').oninput=e=>{S.sens=+e.target.value;save()};$('vol').oninput=e=>{S.vol=+e.target.value;save()};$('gfx').onchange=e=>{S.gfx=e.target.value;save();Game.applyGfx&&Game.applyGfx()};
$('name').value=S.name;$('col').value=S.col;$('hat').value=S.hat;$('sens').value=S.sens;$('vol').value=S.vol;$('gfx').value=S.gfx;
