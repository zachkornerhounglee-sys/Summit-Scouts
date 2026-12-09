// profiles.js - local profiles. Global `Profiles`. Several players can share one browser, each with their own settings, look, progress, unlocks, best times, journal and stats.
//  Storage: the ACTIVE profile lives in the normal localStorage keys (`ss` and every `ss_*`), exactly as before, so nothing else in the game changed. The other profiles are parked as one JSON
//  string each under `ssp_d_<id>`; the list and the active id are in `ssp_idx`. Switching = park the live keys, restore the target's keys, reload the page.
//  Device-level keys are NOT part of a profile (the anti-cheat record `ss_k7q*` and the leaderboard device id `ss_devid`), so switching profiles cannot be used to dodge a ban.
//  Export / import: a profile can be saved as a .json file and imported as a new profile (backup, or moving to another browser).
const Profiles=(()=>{
 const P={},IDX='ssp_idx',DAT='ssp_d_',KEEP=new Set(['ss_k7q','ss_k7qt','ss_devid']),MAX=8;
 const live=()=>{const o={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^ss(_|$)/.test(k)&&!KEEP.has(k))o[k]=localStorage.getItem(k)}}catch{}return o};
 const wipe=()=>{try{for(const k of Object.keys(live()))localStorage.removeItem(k)}catch{}};
 const rd=()=>{try{const j=JSON.parse(localStorage.getItem(IDX)||'null');if(j&&Array.isArray(j.l)&&j.l.length&&j.l.some(p=>p.id===j.a))return j}catch{}return null};
 const wr=j=>{try{localStorage.setItem(IDX,JSON.stringify(j))}catch{}};
 const uid=()=>'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
 const clean=n=>String(n||'').replace(/[<>&"']/g,'').trim().slice(0,16);
 // first run: whatever is saved now becomes profile 1
 let idx=rd();if(!idx){const id=uid();let nm='Scout';try{nm=clean(JSON.parse(localStorage.ss||'{}').name)||'Scout'}catch{}idx={a:id,l:[{id,n:nm}]};wr(idx)}
 P.list=()=>idx.l.map(p=>({id:p.id,n:p.n,active:p.id===idx.a}));
 P.active=()=>idx.l.find(p=>p.id===idx.a)||idx.l[0];
 const park=()=>{try{if(typeof save==='function')save()}catch{}try{localStorage.setItem(DAT+idx.a,JSON.stringify(live()))}catch(e){console.warn('[profiles] could not save the profile',e);return false}return true};
 function load(id){let d={};try{d=JSON.parse(localStorage.getItem(DAT+id)||'{}')||{}}catch{}wipe();for(const k in d){if(/^ss(_|$)/.test(k)&&!KEEP.has(k)&&typeof d[k]==='string'){try{localStorage.setItem(k,d[k])}catch{}}}}
 function go(id,fresh){if(!park())return false;window.__profSwitch=true;idx.a=id;wr(idx);if(fresh){wipe();try{localStorage.setItem('ss',JSON.stringify({name:fresh}))}catch{}}else load(id);location.reload();return true}
 P.switchTo=id=>{if(id===idx.a||!idx.l.some(p=>p.id===id))return false;return go(id)};
 P.create=name=>{if(idx.l.length>=MAX)return 'Up to '+MAX+' profiles.';const n=clean(name);if(!n)return 'Give the profile a name.';if(idx.l.some(p=>p.n.toLowerCase()===n.toLowerCase()))return 'That name is already used.';
  const id=uid();idx.l.push({id,n});wr(idx);go(id,n);return ''};
 P.rename=(id,name)=>{const n=clean(name),p=idx.l.find(q=>q.id===id);if(!p||!n)return false;p.n=n;wr(idx);return true};
 P.remove=id=>{if(id===idx.a||idx.l.length<2)return false;idx.l=idx.l.filter(p=>p.id!==id);wr(idx);try{localStorage.removeItem(DAT+id)}catch{}return true};
 // summary of a profile for the list (runs, highest unlocked mountain), read from its saved settings blob
 P.info=id=>{let raw=null;try{raw=id===idx.a?localStorage.getItem('ss'):(JSON.parse(localStorage.getItem(DAT+id)||'{}')||{}).ss}catch{}let s={};try{s=JSON.parse(raw||'{}')}catch{}const pr=s.prog||{};return{runs:pr.runs|0,unlocked:pr.unlocked|0,name:s.name||''}};
 P.exportActive=()=>{park();const p=P.active(),blob=new Blob([JSON.stringify({summitScoutsProfile:1,name:p.n,data:live()})],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='summit-scouts-'+p.n.replace(/[^\w\-]+/g,'_')+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
 P.importFile=async f=>{if(idx.l.length>=MAX)return 'Up to '+MAX+' profiles.';let j;try{j=JSON.parse(await f.text())}catch{return 'That file is not a profile.'}
  if(!j||j.summitScoutsProfile!==1||!j.data||typeof j.data!=='object')return 'That file is not a Summit Scouts profile.';
  const d={};for(const k in j.data){if(/^ss(_|$)/.test(k)&&!KEEP.has(k)&&typeof j.data[k]==='string'&&j.data[k].length<2e6)d[k]=j.data[k]}if(!d.ss)return 'That profile has no saved game.';
  let n=clean(j.name)||'Imported';while(idx.l.some(p=>p.n.toLowerCase()===n.toLowerCase()))n=clean(n.slice(0,13)+' '+(Math.random()*90+10|0));
  const id=uid();try{localStorage.setItem(DAT+id,JSON.stringify(d))}catch{return 'Not enough browser storage for that profile.'}idx.l.push({id,n});wr(idx);return ''};
 // ---- UI: a button on the home menu and a Profiles page (markup is in index.html, id pprof) ----
 const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let msg='',confirmId=null,renameId=null;
 function render(){const box=$('profl');if(!box)return;
  box.innerHTML=P.list().map(p=>{const i=P.info(p.id),sub=(i.runs?i.runs+' run'+(i.runs==1?'':'s')+' \u00B7 ':'')+'mountain '+Math.max(1,i.unlocked)+' unlocked';
   const ren=renameId===p.id;
   return '<div class="prow'+(p.active?' on':'')+'" style="display:flex;align-items:center;gap:8px;margin:6px 0;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.08)">'+
    '<div style="flex:1;min-width:0;text-align:left">'+(ren?'<input data-r="'+p.id+'" value="'+esc(p.n)+'" maxlength="16" style="width:100%">':'<b>'+esc(p.n)+'</b>'+(p.active?' <small>(playing)</small>':''))+'<br><small>'+sub+'</small></div>'+
    (ren?'<button class="alt" data-a="rsave" data-id="'+p.id+'" style="width:auto;margin:0">Save</button>':
     (p.active?'':'<button data-a="sw" data-id="'+p.id+'" style="width:auto;margin:0">Play</button>')+'<button class="alt" data-a="ren" data-id="'+p.id+'" style="width:auto;margin:0">Rename</button>'+
     (p.active?'':'<button class="alt" data-a="del" data-id="'+p.id+'" style="width:auto;margin:0">'+(confirmId===p.id?'Sure?':'Delete')+'</button>'))+'</div>'}).join('');
  const m=$('profmsg');if(m)m.textContent=msg;const hb=$('profb');if(hb)hb.textContent='Profile: '+P.active().n}
 function wire(){const pg=$('pprof');if(!pg||pg._w)return;pg._w=1;
  const hb=$('profb');if(hb)hb.onclick=()=>{msg='';confirmId=renameId=null;if(typeof page==='function')page('pprof');render()};
  pg.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
   if(a==='sw'){P.switchTo(id)}else if(a==='del'){if(confirmId===id){P.remove(id);confirmId=null;msg='Profile deleted.'}else{confirmId=id;setTimeout(()=>{if(confirmId===id){confirmId=null;render()}},3500)}render()}
   else if(a==='ren'){renameId=id;render();const i=pg.querySelector('[data-r]');if(i){i.focus();i.select()}}
   else if(a==='rsave'){const i=pg.querySelector('[data-r="'+id+'"]');msg=i&&P.rename(id,i.value)?'':'Could not rename.';renameId=null;render()}
   else if(a==='new'){const i=$('profnew'),r=P.create(i?i.value:'');if(r){msg=r;render()}}
   else if(a==='exp'){P.exportActive();msg='Saved your profile as a file.';render()}
   else if(a==='imp'){const f=$('profimp');if(f)f.click()}});
  const f=$('profimp');if(f)f.onchange=async()=>{const file=f.files&&f.files[0];f.value='';if(!file)return;msg=(await P.importFile(file))||'Imported. Press Play next to it to switch.';render()};
  const n=$('profnew');if(n)n.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();pg.querySelector('[data-a="new"]').click()}};
  render()}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire);else wire();
 return P})();
