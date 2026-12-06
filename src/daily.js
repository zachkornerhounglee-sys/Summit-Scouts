// Daily: leaderboard for the Daily Expedition (same routes, cairns, weather and gusts for everyone each UTC day). Global `Daily`.
// The seeded route itself already existed (Mode.daily, dailyVariant, Cal.day); this adds the scoreboard on top.
//  local board  : always on. Every daily summit is stored in this browser (best 20 per day / mountain / difficulty).
//  global board : optional. Deploy server/leaderboard-worker.js (Cloudflare Workers + KV, free tier) and put its URL in LB_URL below (or in S.lbUrl via the
//                 console: Store/settings). Without a URL the board is local only and the UI says so. Runs are submitted automatically when you summit.
//  share        : "Copy result" gives a text line you can paste to friends.
// Honest limit: a client-submitted time can be faked by anyone who edits the page. The worker rejects impossible times and keeps one best entry per device,
// but only a server that replays the climb could prove a run. Treat it as a friendly board.
const Daily=(()=>{
 const D={};
 const LB_URL='';               // e.g. 'https://summit-scouts-lb.YOURNAME.workers.dev'
 const url=()=>(typeof S!=='undefined'&&S.lbUrl)||LB_URL;
 const dev=(()=>{let d=Store.get('devid',null);if(!d){d=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');Store.set('devid',d)}return d})();
 const fmt=t=>{const s=Math.round(t/1000),m=Math.floor(s/60);return m+':'+String(s%60).padStart(2,'0')};
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const bkey=(day,lv,diff)=>'lb_'+day+'_'+lv+'_'+diff;
 D.local=(day,lv,diff)=>Store.get(bkey(day,lv,diff),[]);
 function saveLocal(rec){const k=bkey(rec.day,rec.lv,rec.diff),a=Store.get(k,[]);a.push({n:rec.n,t:rec.t,f:rec.f,me:1,at:Date.now()});a.sort((x,y)=>x.t-y.t);Store.set(k,a.slice(0,20));
  // prune old days (keep a week)
  try{const today=Cal.day();for(const key of Object.keys(localStorage)){const m=/^ss_lb_(\d+)_/.exec(key);if(m&&today-(+m[1])>20)localStorage.removeItem(key)}}catch{}}
 D.fetch=async(day,lv,diff)=>{const u=url();if(!u)return null;
  try{const r=await fetch(u.replace(/\/$/,'')+'/?day='+day+'&level='+lv+'&diff='+encodeURIComponent(diff),{cache:'no-store'});if(!r.ok)return null;const j=await r.json();return Array.isArray(j.top)?j.top:null}catch{return null}};
 D.submit=async rec=>{saveLocal(rec);const u=url();if(!u)return false;
  try{const r=await fetch(u.replace(/\/$/,'')+'/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({day:rec.day,level:rec.lv,diff:rec.diff,name:rec.n,t:rec.t,falls:rec.f,dev})});return r.ok}catch{return false}};
 // ---- result hook: expedition.js emits 'runDone' when a mountain is summited ----
 Evt.on('runDone',d=>{try{if(!d||!d.daily||d.unrecorded)return;const rec={day:Cal.day(),lv:d.level,diff:d.diff,n:(S.name||'Scout').slice(0,16),t:d.t,f:d.falls||0};
  D.submit(rec).then(ok=>{if(typeof Ctx!=='undefined'&&Ctx.msg)Ctx.msg(url()?(ok?'Time sent to the daily leaderboard':'Could not reach the leaderboard (saved locally)'):'Saved to your daily board',3)})}catch(e){console.warn('daily',e)}});
 D.shareLine=(day,lv,diff,t,f)=>'Summit Scouts Daily '+String(day).replace(/^(\d{4})(\d\d)(\d\d)$/,'$1-$2-$3')+' \u00B7 Mountain '+lv+' ('+diff+') \u00B7 '+fmt(t)+' \u00B7 '+f+' fall'+(f===1?'':'s');
 // ---- panel ----
 let box;
 function css(){if(document.getElementById('lbcss'))return;const s=document.createElement('style');s.id='lbcss';s.textContent=`
  #lbp{position:fixed;inset:0;z-index:30;background:#000a;display:none;align-items:center;justify-content:center}
  #lbp .c{width:min(460px,92vw);max-height:86vh;overflow:auto;background:#3a2412;color:#f4e9d0;border:3px solid #c9a56a;border-radius:14px;padding:16px 18px;font:600 14px sans-serif}
  #lbp h2{margin:0 0 8px;font-size:18px}#lbp select,#lbp button{font:600 13px sans-serif;margin:2px 4px 8px 0;padding:5px 9px;border-radius:8px;border:2px solid #7a5a2e;background:#5a3a1c;color:#f4e9d0;cursor:pointer}
  #lbp table{width:100%;border-collapse:collapse}#lbp td,#lbp th{padding:4px 6px;text-align:left;border-bottom:1px solid #fff2}#lbp tr.me td{color:#ffd27a}#lbp small{opacity:.75;font-weight:500}`;document.head.appendChild(s)}
 async function render(day,lv,diff){const body=box.querySelector('.bd');body.innerHTML='<small>Loading\u2026</small>';
  const remote=await D.fetch(day,lv,diff),mine=D.local(day,lv,diff),useRemote=Array.isArray(remote),rows=(useRemote?remote:mine).slice(0,10);
  let h='<table><tr><th>#</th><th>Scout</th><th>Time</th><th>Falls</th></tr>';
  rows.forEach((r,i)=>{const me=useRemote?r.n===S.name:r.me;h+='<tr class="'+(me?'me':'')+'"><td>'+(i+1)+'</td><td>'+esc(r.n)+'</td><td>'+fmt(r.t)+'</td><td>'+(r.f||r.falls||0)+'</td></tr>'});
  if(!rows.length)h+='<tr><td colspan="4"><small>No times yet today. Be the first summit!</small></td></tr>';h+='</table>';
  h+='<small>'+(url()?(useRemote?'Global board (UTC day '+day+').':'Could not reach the global board: showing your local times.'):'Local board only. Set up server/leaderboard-worker.js and its URL to share times with everyone.')+'</small>';
  const best=mine[0];if(best)h+='<br><button class="cp">Copy my best</button>';body.innerHTML=h;
  const cp=body.querySelector('.cp');if(cp)cp.onclick=()=>{const t=D.shareLine(day,lv,diff,best.t,best.f||0);try{navigator.clipboard.writeText(t);cp.textContent='Copied!'}catch{cp.textContent=t}}}
 D.show=(lv,diffId)=>{css();if(!box){box=document.createElement('div');box.id='lbp';box.innerHTML='<div class="c"><h2>\u{1F4C5} Daily leaderboard</h2><div class="sel"></div><div class="bd"></div><button class="x">Close</button></div>';document.body.appendChild(box);box.querySelector('.x').onclick=()=>{box.style.display='none'};box.onclick=e=>{if(e.target===box)box.style.display='none'}}
  const day=Cal.day(),sel=box.querySelector('.sel');
  sel.innerHTML='<select class="lv">'+[1,2,3,4,5,6].map(i=>'<option value="'+i+'">Mountain '+i+(typeof LEVELS!=='undefined'&&LEVELS[i-1]?' \u00B7 '+LEVELS[i-1].name:'')+'</option>').join('')+'</select><select class="df">'+DIFF.map(d=>'<option value="'+d.id+'">'+d.n+'</option>').join('')+'</select><small> '+Cal.dayLabel()+' (UTC)</small>';
  const L=sel.querySelector('.lv'),F=sel.querySelector('.df');L.value=lv||Zone.level||1;F.value=diffId||(typeof Mod!=='undefined'?Mod.d.id:'normal');
  const go=()=>render(day,+L.value,F.value);L.onchange=F.onchange=go;box.style.display='flex';go()};
 // add a button under the Expedition select note (ui.js calls Daily.attach after building the daily card)
 D.attach=host=>{if(!host||!host.parentNode)return;let b=document.getElementById('lbbtn');if(!b){b=document.createElement('button');b.id='lbbtn';b.type='button';b.className='alt';b.style.cssText='width:auto;margin:6px 0 0';b.textContent='\u{1F4C5} Daily leaderboard';b.onclick=()=>D.show()}
  host.parentNode.insertBefore(b,host.nextSibling)};
 return D})();
