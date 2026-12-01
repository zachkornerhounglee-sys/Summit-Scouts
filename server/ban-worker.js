// OPTIONAL remote ban list (Cloudflare Workers, free tier). This is what makes a ban survive clearing browser data / incognito.
// Setup: create a KV namespace, bind it to the Worker as BANS, add secrets UNLOCK_SALT and UNLOCK_HASH (the same two values as in CFG in src/ban.js),
// deploy, then put the Worker's URL in CFG.SERVER in src/ban.js.
// Limits: bans are keyed by a browser+hardware fingerprint (not a person or IP): a different browser or machine is a new identity, and identical
// hardware/browser setups can collide. Anyone can POST /ban for a fingerprint, so treat this as a deterrent, not a security boundary.
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
export default{async fetch(req,env){
 const cors={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
 const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...cors,'content-type':'application/json'}});
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 const u=new URL(req.url);
 if(u.pathname==='/check'){const fp=u.searchParams.get('fp')||'';return J({banned:/^[0-9a-f]{16,64}$/.test(fp)&&!!(await env.BANS.get(fp))})}
 if(req.method==='POST'){
  const b=await req.json().catch(()=>({})),fp=String(b.fp||'');if(!/^[0-9a-f]{16,64}$/.test(fp))return J({ok:false},400);
  if(u.pathname==='/ban'){await env.BANS.put(fp,JSON.stringify({id:String(b.id||'').slice(0,16),r:String(b.r||'').slice(0,80),t:Date.now()}));return J({ok:true})}
  if(u.pathname==='/unban'){const ok=(await sha(env.UNLOCK_SALT+String(b.code||'')))===env.UNLOCK_HASH;if(ok)await env.BANS.delete(fp);return J({ok},ok?200:403)}}
 return J({ok:false},404)}}
