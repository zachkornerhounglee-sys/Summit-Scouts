// wit.js - "Whatever It Takes": a race to the summit where you may shove your friends down the hill. Global `Wit`. Mode.kind === 'wit'.
//  Flow     : everybody starts together (host start). Once every player has loaded the mountain the host sends $Wgo, everyone is held at the start for a 3-2-1, then the clock runs.
//  Winning  : the first player to stand at the summit fire wins. Everybody else can keep racing for 2nd, 3rd...: 60 s after the first finish (or when everyone is up) the race ends and results are shown.
//             Players who are not up yet are ranked by how high they got. After the results the summit fire can be lit to move on to the next mountain (the next race).
//  Shoving  : press the Shove key (default X, bindable; a Shove button on touch). Hits the nearest rival within ~3 m in front of you: it knocks them off their holds and sends them tumbling. Costs 12 stamina, 1.4 s cooldown.
//             Players who have reached the summit are safe from shoves. The victim's machine checks the shove (sender really is near, not spammed) before accepting it.
//  Wipeout  : hit 0 health and you are not "knocked out": you wipe out and respawn at your last camp with full health (see Gear.dead).
//  Messages : $Wready (guest -> host), $Wgo (host -> all), $Wfin {ft,n} (finisher -> all), $Wpush {to,dx,dz} (pusher -> victim). All ride the generic {t:'x'} message the host relays.
const Wit=(()=>{
 const W={},HOST=1;
 const on=()=>typeof Mode!=='undefined'&&Mode.kind==='wit';
 const fmt=s=>{s=Math.max(0,s);const m=Math.floor(s/60),r=Math.floor(s%60),c=Math.floor((s%1)*10);return m+':'+String(r).padStart(2,'0')+'.'+c};
 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 let st,bar,ban,res,hudT=0,banT=0,btn,wins=0;const ready=new Set();   // guests that finished loading (kept across levelReady: a guest can be ready before the host is)
 const fresh=()=>({go:false,counting:false,count:0,waitT:0,start:null,t:0,cd:0,fin:{},firstT:0,endT:0,over:false,myFin:false,shoves:0,pushIn:{},best:0});
 st=fresh();
 const net=()=>!!(Net.open&&Net.role),host=()=>Net.role==='host',snd=o=>{o.t='x';try{Net.send(o)}catch(e){}};
 const name=id=>{if(id===Net.myId)return S.name||'You';const p=Ctx.peers.get(id);return p&&p.n?p.n:'Player'};
 // ---- ui ----
 function ui(){if(bar)return;const css=document.createElement('style');css.textContent=`
  #witbar{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;min-width:190px;max-width:80vw;padding:6px 12px;border-radius:12px;background:#000a;color:#fff;font:600 13px system-ui,sans-serif;text-shadow:0 1px 2px #000;display:none}
  #witbar .tm{font:700 20px system-ui,sans-serif;text-align:center;letter-spacing:.04em}#witbar .tm small{display:block;font:600 11px system-ui,sans-serif;color:#ffd890}
  #witbar .rw{display:flex;align-items:center;gap:6px;margin-top:4px;white-space:nowrap}#witbar .rw.me{color:#ffe28a}#witbar .rw b{width:14px;text-align:right}
  #witbar .bg{flex:1;min-width:70px;height:7px;border-radius:4px;background:#fff3;overflow:hidden}#witbar .bg i{display:block;height:100%;background:#7fe08a}#witbar .rw.me .bg i{background:#ffc23d}
  #witban{position:fixed;left:50%;top:30%;transform:translate(-50%,-50%);z-index:8;pointer-events:none;text-align:center;color:#fff;font:800 64px system-ui,sans-serif;text-shadow:0 3px 0 #000,0 0 24px #000a;display:none}
  #witban small{display:block;font:700 20px system-ui,sans-serif;margin-top:6px;color:#ffe9a8}
  #witres{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9;min-width:min(380px,90vw);padding:16px 20px;border-radius:14px;background:#1b1209ee;border:2px solid #f2e6c9;color:#fff;font:15px system-ui,sans-serif;display:none}
  #witres h3{margin:0 0 8px;font-size:20px}#witres .r{display:flex;justify-content:space-between;gap:16px;padding:3px 0}#witres .r.me{color:#ffe28a;font-weight:700}#witres small{display:block;margin-top:8px;color:#d8c8a8}
  #witres button{margin-top:12px;width:100%;padding:8px;border-radius:8px;border:0;background:#f2e6c9;color:#2a1c08;font:700 15px system-ui,sans-serif;cursor:pointer}
  #witbtn{position:fixed;right:18px;bottom:150px;z-index:7;width:64px;height:64px;border-radius:50%;border:2px solid #f2e6c9;background:#000a;color:#fff;font-size:28px;display:none}`;document.head.appendChild(css);
  bar=document.createElement('div');bar.id='witbar';ban=document.createElement('div');ban.id='witban';res=document.createElement('div');res.id='witres';btn=document.createElement('button');btn.id='witbtn';btn.textContent='\u{1F91C}';
  btn.addEventListener('touchstart',e=>{e.preventDefault();W.shove()},{passive:false});btn.addEventListener('click',()=>W.shove());
  document.body.append(bar,ban,res,btn);res.addEventListener('click',e=>{if(e.target.id==='witgo')res.style.display='none'})}
 const banner=(t,sub,ms)=>{ui();ban.innerHTML=esc(t)+(sub?'<small>'+esc(sub)+'</small>':'');ban.style.display='block';banT=ms||2.2};
 // ---- standings ----
 function standings(){const P=Ctx.P,lo=Ctx.SPAWN.y,pk=Math.max(lo+10,Ctx.PEAK),pct=y=>clamp((y-lo)/(pk-lo),0,1),rows=[];
  rows.push({id:Net.myId,n:S.name||'You',pct:pct(P.p.y-Ctx.EYE),me:true});
  for(const [id,p] of Ctx.peers)rows.push({id,n:p.n||'Player',pct:pct(p.g.position.y)});
  for(const r of rows){const f=st.fin[r.id];if(f){r.fin=f.t;r.pct=1}}
  rows.sort((a,b)=>(a.fin!=null&&b.fin!=null)?a.fin-b.fin:a.fin!=null?-1:b.fin!=null?1:b.pct-a.pct);return rows}
 function drawBar(){if(!st.go){bar.style.display=st.counting||st.start?'block':'none';bar.innerHTML='<div class="tm">Whatever It Takes<small>Race to the summit. Shove to win.</small></div>';return}
  const rows=standings();let h='<div class="tm">'+fmt(st.t)+(st.firstT&&!st.over?'<small>Race ends in '+Math.max(0,Math.ceil(st.endT))+' s</small>':st.over?'<small>Race over</small>':'')+'</div>';
  rows.slice(0,6).forEach((r,i)=>{h+='<div class="rw'+(r.me?' me':'')+'"><b>'+(i+1)+'</b><span style="min-width:64px;overflow:hidden;text-overflow:ellipsis">'+esc(r.n)+'</span><span class="bg"><i style="width:'+Math.round(r.pct*100)+'%"></i></span><span>'+(r.fin!=null?fmt(r.fin):Math.round(r.pct*100)+'%')+'</span></div>'});
  bar.innerHTML=h;bar.style.display='block'}
 // ---- race flow ----
 function startCount(){if(st.counting||st.go)return;st.counting=true;st.count=4}
 function release(){st.go=true;st.counting=false;st.t=0;banner('GO!',on()?'Whatever it takes':'',1.2)}
 function allDone(){if(!st.myFin)return false;for(const id of Ctx.peers.keys())if(!st.fin[id])return false;return true}
 function onFin(id,t){if(!st.firstT){st.firstT=1;st.endT=allDoneSolo()?0:60;banner('\u{1F3C6} '+name(id)+' made it!',fmt(t),3.2);}else banner(name(id)+' finished',fmt(t),2)}
 const allDoneSolo=()=>Ctx.peers.size===0;
 function finishMe(){st.myFin=true;st.fin[Net.myId]={t:st.t,n:S.name};snd({k:'$Wfin',ft:+st.t.toFixed(2),n:S.name});onFin(Net.myId,st.t)}
 function endRace(){if(st.over)return;st.over=true;const rows=standings();ui();
  const me=rows.find(r=>r.me),won=rows[0]&&rows[0].me&&rows[0].fin!=null;if(won){wins=(Store.get('witWins',0)|0)+1;Store.set('witWins',wins)}else wins=Store.get('witWins',0)|0;
  let h='<h3>\u{1F3C1} Race results</h3>';rows.forEach((r,i)=>{h+='<div class="r'+(r.me?' me':'')+'"><span>'+(i+1)+'. '+esc(r.n)+'</span><span>'+(r.fin!=null?fmt(r.fin):'did not finish ('+Math.round(r.pct*100)+'%)')+'</span></div>'});
  h+='<small>Shoves landed: '+st.shoves+'  \u00B7  Race wins: '+wins+(won?'  \u{1F3C6}':'')+'</small><button id="witgo">Continue</button>';res.innerHTML=h;res.style.display='block';
  if(document.pointerLockElement&&document.exitPointerLock)try{document.exitPointerLock()}catch(e){}}
 W.on=on;W.over=()=>on()&&st.over;
 W.wipe=()=>{const P=Ctx.P;if(!on()||P.hp>0||P.death)return false;Ctx.msg('Wiped out! Back to your last camp',2.5);Ctx.respawn();return true};
 Evt.on('levelReady',()=>{st=fresh();ui();res.style.display='none';ban.style.display='none';
  if(!on()){bar.style.display='none';btn.style.display='none';return}
  if(typeof Skydive!=='undefined'&&Skydive.active){st.go=true;st.t=0}   // hard difficulties start with a skydive: no hold, the clock just runs
  else if(!net())startCount();
  else if(host())ready.add(Net.myId);
  else snd({k:'$Wready'})});
 W.update=dt=>{ui();const P=Ctx.P;
  if(banT>0){banT-=dt;if(banT<=0)ban.style.display='none'}
  if(!on()||!P.on||P.death){bar.style.display='none';btn.style.display='none';return}
  btn.style.display=(typeof TouchUI!=='undefined'&&TouchUI.on())?'block':'none';
  if(!st.go){   // held at the start until the countdown ends
   if(!st.start)st.start=P.p.clone();P.v.set(0,0,0);P.p.copy(st.start);
   if(!st.counting){st.waitT+=dt;
    if(host()){const need=((Net.slots||[]).filter(s=>!s.gone)).map(s=>s.id);if(need.every(i=>ready.has(i))||st.waitT>12){snd({k:'$Wgo'});ready.clear();startCount()}}
    else if(st.waitT>25)startCount()}
   else{st.count-=dt;const n=Math.ceil(st.count)-1;if(n>=1){banner(String(n),'',.4)}if(st.count<=1)release()}
  }else{
   st.t+=dt;
   if(!st.myFin&&typeof Summit!=='undefined'&&Summit.fire){const f=Summit.fire();if(f&&Math.hypot(P.p.x-f.pos.x,P.p.z-f.pos.z)<8&&Math.abs(P.p.y-Ctx.EYE-f.pos.y)<6)finishMe()}
   if(st.firstT&&!st.over){if(st.endT>0)st.endT-=dt;if(st.endT<=0||allDone())endRace()}}
  st.cd=Math.max(0,st.cd-dt);hudT-=dt;if(hudT<=0){hudT=.25;drawBar()}};
 // ---- shoving ----
 W.shove=()=>{const P=Ctx.P;if(!on()||!P.on||!st.go||st.cd>0||P.rag||P.down||P.death)return;
  if(P.st<12){Ctx.msg('Too tired to shove',1.2);return}
  const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),fy=P.p.y-Ctx.EYE;let best=null,bd=2.9;
  for(const [id,p] of Ctx.peers){if(p.dn||p.r||st.fin[id])continue;const q=p.g.position,dx=q.x-P.p.x,dz=q.z-P.p.z,d=Math.hypot(dx,dz);
   if(d<bd&&d>.01&&Math.abs(q.y-fy)<2.4&&(dx*fx+dz*fz)/d>.3){bd=d;best=id}}
  if(best===null){st.cd=.6;Ctx.msg('You shove at thin air',.8);try{if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(60,.08,.2)}catch(e){}return}
  P.st-=12;st.cd=1.4;st.shoves++;snd({k:'$Wpush',to:best,dx:+fx.toFixed(3),dz:+fz.toFixed(3)});
  Ctx.msg('You shoved '+name(best)+'!',1.4);try{if(typeof Sfx!=='undefined'&&Sfx.thump)Sfx.thump(110,.15,.35)}catch(e){}}
 function gotPushed(m){const P=Ctx.P;if(m.to!==Net.myId||!on()||!st.go||st.myFin||P.rag||P.down||P.death)return;
  const p=Ctx.peers.get(m.id);if(!p)return;const dx=p.g.position.x-P.p.x,dz=p.g.position.z-P.p.z;if(Math.hypot(dx,dz)>5.5)return;   // the shover has to really be next to you
  const now=performance.now(),last=st.pushIn[m.id];if(last!==undefined&&now-last<700)return;st.pushIn[m.id]=now;
  let a=+m.dx,b=+m.dz;if(!isFinite(a)||!isFinite(b))return;const l=Math.hypot(a,b);if(l<.01)return;a/=l;b/=l;
  Ctx.msg(name(m.id)+' shoved you!',1.6);Ctx.startRag(Ctx.V(a*9.5,4.8,b*9.5),1.8)}
 W.recv=m=>{const k=m.k;
  if(k==='$Wready'){if(host())ready.add(m.id)}
  else if(k==='$Wgo'){if(m.id===HOST&&!st.counting&&!st.go)startCount()}
  else if(k==='$Wfin'){const t=+m.ft;if(!isFinite(t)||t<0||t>7200||st.fin[m.id])return;st.fin[m.id]={t,n:String(m.n||'').slice(0,16)};if(on()&&st.go)onFin(m.id,t)}
  else if(k==='$Wpush')gotPushed(m)};
 addEventListener('keydown',e=>{if(e.repeat||(e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)))return;if(S.keys&&e.code===S.keys.shove)W.shove()});
 return W})();
