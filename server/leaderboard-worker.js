// OPTIONAL global daily leaderboard (Cloudflare Workers + KV, free tier). Without it, the game keeps a local-only board.
// Setup:
//   1. Cloudflare dashboard > Workers & Pages > KV > create a namespace (e.g. summit-lb).
//   2. Create a Worker, paste this file, then Settings > Bindings > add KV namespace binding named LB.
//   3. Deploy, then put the Worker URL in LB_URL at the top of src/daily.js (e.g. 'https://summit-scouts-lb.you.workers.dev') and run node tools/build.js.
// API:  GET  /?day=20261206&level=3&diff=normal   ->  {top:[{n,t,f,dev?}...]} (best 25, device ids hashed)
//       POST /  {day,level,diff,name,t,falls,dev}  ->  {ok:true,rank}
// Checks: day must be today or yesterday (UTC), level 1-6, known difficulty, time between 45 s and 6 h, name cleaned to 16 chars, one best time per device,
//         one POST per device per minute. NOT cheat-proof: a client can still send a believable fake time. It stops mistakes and casual spam only.
const DIFFS=new Set(['easy','normal','hard','expert']);
const CORS={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type'};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json',...CORS}});
const utcDay=(off=0)=>{const d=new Date(Date.now()+off*864e5);return d.getUTCFullYear()*10000+(d.getUTCMonth()+1)*100+d.getUTCDate()};
const clean=s=>String(s||'Scout').replace(/[^\p{L}\p{N} _.\-]/gu,'').trim().slice(0,16)||'Scout';
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return Array.from(new Uint8Array(b).slice(0,8),x=>x.toString(16).padStart(2,'0')).join('')}
export default{async fetch(req,env){
 if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
 const u=new URL(req.url);
 if(req.method==='GET'){const day=+u.searchParams.get('day'),lv=+u.searchParams.get('level'),df=u.searchParams.get('diff');
  if(!(day>20200101)||!(lv>=1&&lv<=6)||!DIFFS.has(df))return J({error:'bad query'},400);
  const raw=await env.LB.get(`b:${day}:${lv}:${df}`,'json')||[];return J({top:raw.slice(0,25).map(r=>({n:r.n,t:r.t,f:r.f,dev:r.d}))})}
 if(req.method==='POST'){let b;try{b=await req.json()}catch{return J({error:'bad json'},400)}
  const day=+b.day,lv=+b.level,df=String(b.diff),t=+b.t,f=Math.max(0,Math.min(999,+b.falls|0)),dev=String(b.dev||'');
  if(![utcDay(),utcDay(-1)].includes(day))return J({error:'day not accepted'},400);
  if(!(lv>=1&&lv<=6)||!DIFFS.has(df)||!(t>=45e3&&t<=6*36e5)||!/^[0-9a-f]{24}$/.test(dev))return J({error:'rejected'},400);
  const d=await sha(dev),rl='rl:'+d;if(await env.LB.get(rl))return J({error:'slow down'},429);await env.LB.put(rl,'1',{expirationTtl:60});   // KV minimum TTL is 60 s
  const key=`b:${day}:${lv}:${df}`,arr=await env.LB.get(key,'json')||[],i=arr.findIndex(r=>r.d===d);
  if(i>=0){if(arr[i].t<=t){return J({ok:true,rank:i+1,kept:true})}arr.splice(i,1)}
  arr.push({n:clean(b.name),t:Math.round(t),f,d});arr.sort((x,y)=>x.t-y.t);const top=arr.slice(0,100);
  await env.LB.put(key,JSON.stringify(top),{expirationTtl:3*86400});return J({ok:true,rank:top.findIndex(r=>r.d===d)+1})}
 return J({error:'method'},405)}};
