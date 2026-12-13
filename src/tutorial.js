// Tutorial: a guided first climb that teaches the controls in order. Global `Tutorial`.
// It runs on top of Mountain 1 (no separate terrain): a checklist card appears, each step completes when the game reports the action (Evt events), and a
// practice suitcase with pitons appears next to you. Weather hazards are switched off while it runs, and nothing here is saved except "done".
//  Auto-starts on the very first offline run. Replay any time: Settings > Access > Tutorial climb. Skip a step with the Period key, quit with Comma.
const Tutorial=(()=>{
 const T={on:false,i:0,pending:false};
 const kn=a=>keyName(S.keys[a]);
 const STEPS=[
  {id:'move',t:()=>'Walk around: '+kn('fwd')+' '+kn('left')+' '+kn('back')+' '+kn('right')+', and look with the mouse. Hold '+kn('run')+' to run.',chk:()=>T.moved>5},
  {id:'jump',t:()=>'Jump with '+kn('jump')+'.',ev:'jump'},
  {id:'case',t:()=>'Walk up to the practice suitcase and press '+kn('pickup')+' to open it. Press '+kn('pickup')+' again at an item to pick it up.',ev:'item',when:d=>d&&d.act==='pickup'},
  {id:'grab',t:()=>'Face a rock wall within arm\u2019s reach and HOLD '+kn('grab')+' to grab it with both hands. The crosshair turns green when you can grab.',ev:'grab'},
  {id:'climb',t:()=>'While hanging, climb up with '+kn('fwd')+'. Get 5 m above where you started grabbing. Hanging drains stamina: watch the green bar.',chk:()=>T.gain>=5},
  {id:'lunge',t:()=>'Lunge to a hold farther away: while hanging, look where you want to go and press '+kn('jump')+'.',ev:'dyno'},
  {id:'piton',t:()=>'Hammer a piton: press the number of the slot that holds one while aiming at rock within 3 m. Hang on it to rest.',ev:'piton'},
  {id:'swing',t:()=>'Rope swing: with a piton above you (within 18 m), press '+kn('rope')+' in the air or while hanging, pump with '+kn('fwd')+'/'+kn('back')+', then press '+kn('jump')+' to let go.',ev:'swing',when:d=>d&&d.start,solo:true},
  {id:'rope',t:()=>'Rope up: stand near a teammate and tap '+kn('rope')+' to tie in. A taut rope catches falls. Hold '+kn('rope')+' on the ground to belay them.',ev:'rope',needsTeam:true},
  {id:'ping',t:()=>'Ping a spot for your team: look at it and tap '+kn('emote')+'.',ev:'ping'},
  {id:'emote',t:()=>'Hold '+kn('emote')+', move the mouse to a slice, and release to emote.',ev:'emote'}];
 let el,hooked=false;
 function ui(){if(el||!document.body)return;const s=document.createElement('style');s.textContent=`
  #tut{position:fixed;left:14px;top:14px;width:290px;z-index:6;pointer-events:none;background:#2b1a0ecc;color:#fff;border:2px solid var(--cream,#f4e9d0);border-radius:12px;padding:10px 12px;font:600 13px/1.4 sans-serif;display:none}
  #tut h4{margin:0 0 4px;font-size:12px;letter-spacing:.08em;color:#ffd27a}#tut .bar{height:5px;border-radius:3px;background:#fff3;margin:6px 0}#tut .bar i{display:block;height:100%;background:#7bdc7b;border-radius:3px;transition:width .3s}
  #tut small{opacity:.75;font-weight:500}`;document.head.appendChild(s);el=document.createElement('div');el.id='tut';document.body.appendChild(el)}
 function hook(){if(hooked)return;hooked=true;
  for(const ev of new Set(STEPS.filter(s=>s.ev).map(s=>s.ev)))Evt.on(ev,d=>{if(!T.on)return;const s=STEPS[T.i];if(s&&s.ev===ev&&(!s.when||s.when(d)))next()})}
 function draw(){ui();if(!T.on){if(el)el.style.display='none';return}const s=STEPS[T.i];if(!s)return;el.style.display='block';
  el.innerHTML='<h4>TUTORIAL CLIMB \u00B7 STEP '+(T.i+1)+' / '+STEPS.length+'</h4>'+s.t()+'<div class="bar"><i style="width:'+Math.round(T.i/STEPS.length*100)+'%"></i></div><small>Skip step: '+keyName('Period')+' \u00B7 Quit tutorial: '+keyName('Comma')+'</small>'}
 function next(){const P=Ctx.P;T.i++;T.gain=0;T.base=null;if(typeof Sfx!=='undefined'&&Sfx.rope)Sfx.rope('click');
  // skip steps that cannot be done right now
  while(STEPS[T.i]&&STEPS[T.i].needsTeam&&!Net.open)T.i++;
  if(T.i>=STEPS.length){finish();return}
  Ctx.msg('Nice!',.8);draw()}
 function finish(){T.on=false;Store.set('tut_done',true);draw();Ctx.msg('Tutorial complete! Head up the mountain.',4);Evt.emit('tutorial',{done:1})}
 T.start=()=>{const P=Ctx.P;hook();ui();
  if(!P.on||Zone.level!==1){T.pending=true;if(typeof Game!=='undefined'&&Game.msg)Game.msg('The tutorial starts when you press Play on Mountain 1',3);return}
  T.on=true;T.pending=false;T.i=0;T.moved=0;T.gain=0;T.base=null;T.start0=P.p.clone();
  // practice suitcase (pitons + a bandage) a few metres in front of you
  try{const f=Ctx.V(-Math.sin(P.yaw),0,-Math.cos(P.yaw)),pos=P.p.clone().addScaledVector(f,3.2);pos.y=Ctx.floorAt?Ctx.floorAt(pos.x,pos.z):pos.y;Ctx.mkCase(pos,['Piton','Piton','Bandages'],'rare')}catch(e){console.warn('tutorial case',e)}
  draw();Ctx.msg('Tutorial climb: follow the checklist',3)};
 T.stop=()=>{if(!T.on)return;T.on=false;draw();Ctx.msg('Tutorial closed',1.5)};
 T.input=code=>{if(!T.on)return;if(code==='Period'){Ctx.msg('Step skipped',.8);next()}else if(code==='Comma'){Store.set('tut_done',true);T.stop()}};
 T.update=dt=>{const P=Ctx.P;ui();hook();
  if(!P.on){if(T.on&&el)el.style.display='none';return}
  // first-ever offline run on mountain 1: start automatically
  if(!T.on&&!T._auto&&Zone.level===1&&!Net.open&&!Store.get('tut_done',false)&&!(typeof Skydive!=='undefined'&&Skydive.active&&Skydive.active())&&P.groundT>0){T._auto=1;T.start()}
  if(!T.on&&T.pending&&Zone.level===1&&P.groundT>0)T.start();
  if(!T.on)return;if(el&&el.style.display==='none')draw();
  const s=STEPS[T.i];if(!s)return;
  if(s.id==='move'){const d=Math.hypot(P.p.x-T.start0.x,P.p.z-T.start0.z);T.moved=Math.max(T.moved,d)}
  if(s.id==='climb'){const hang=!!(P.hand[0]||P.hand[1]);if(hang){if(T.base==null)T.base=P.p.y;T.gain=Math.max(T.gain,P.p.y-T.base)}}
  if(s.chk&&s.chk())next();
  // gentle safety net: a fall or respawn during the tutorial just resets the climb step
  if(P.rag&&s.id==='climb'){T.base=null;T.gain=0}};
 return T})();
