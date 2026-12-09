// Shared plumbing for the gameplay systems (loaded first). Nothing here touches the world generator.
// Evt   : tiny event bus (main.js emits 'grab','land','slip','summit'...; audio/camera/stats/achievements listen)
// Store : localStorage wrapper for settings, stats, badges, best times, unlocks
// Sys   : runs each subsystem inside try/catch so one broken system can never freeze the whole game
const Evt={h:{},on(n,f){(this.h[n]||(this.h[n]=[])).push(f);return f},emit(n,d){const a=this.h[n];if(a)for(const f of a){try{f(d)}catch(e){console.warn('[evt '+n+']',e)}}}};
const Store={get(k,d){try{const v=localStorage['ss_'+k];return v===undefined?d:JSON.parse(v)}catch{return d}},set(k,v){if(window.__profSwitch)return;try{localStorage['ss_'+k]=JSON.stringify(v)}catch{}}};
const Sys={off:{},err:{},run(n,f){if(this.off[n])return;try{f()}catch(e){this.err[n]=(this.err[n]||0)+1;console.error('[system '+n+']',e);if(this.err[n]>=3){this.off[n]=1;try{banner('"'+n+'" was switched off after repeated errors: '+(e&&e.message))}catch{}}}}};
const RNG=seed=>{let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}};
const hash32=str=>{let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const wrapA=a=>{a=+a;return isFinite(a)?a-Math.PI*2*Math.floor((a+Math.PI)/(Math.PI*2)):0};   // any angle -> (-PI, PI]; use for yaw that is sent over the network or lerped
const Cal={
  day(){const d=new Date();return d.getUTCFullYear()*10000+(d.getUTCMonth()+1)*100+d.getUTCDate()},
  week(){const d=new Date(),t=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()),y=Date.UTC(d.getUTCFullYear(),0,1);return d.getUTCFullYear()*100+Math.floor((t-y)/6048e5)},
  dayLabel(){return new Date().toUTCString().slice(0,16)}};
// Expedition mode is chosen on the menu and read at page load (props, weather schedule and, if the terrain supports it, the world seed depend on it).
const Mode={kind:Store.get('mode','classic'),get daily(){return this.kind==='daily'},get wit(){return this.kind==='wit'},
  propSeed(){return this.daily?(hash32('props'+Cal.day())%2147483000)+1:1234}};
// Difficulty tiers: multipliers read by main.js (hunger, stamina drain, damage, cold) and by the weather system (how often bad weather comes).
const DIFF=[
 {id:'easy',n:'Day Hike',stars:1,hunger:.6,stam:.8,dmg:.6,cold:.5,wx:.4,desc:'Gentle weather, slow hunger, forgiving falls.'},
 {id:'normal',n:'Expedition',stars:2,hunger:1,stam:1,dmg:1,cold:1,wx:1,desc:'The intended experience.'},
 {id:'hard',n:'Storm Season',stars:3,hunger:1.2,stam:1.2,dmg:1.3,cold:1.4,wx:1.8,dive:true,desc:'Frequent storms, thinner stamina, harder landings. Starts with a skydive.'},
 {id:'expert',n:'No Mercy',stars:4,hunger:1.5,stam:1.45,dmg:1.7,cold:1.8,wx:2.6,dive:true,desc:'Near-constant bad weather and brutal falls. The only difficulty where holds crumble, hands slip and gusts rip you off the wall. Starts with a faster skydive.'}];
const dailyVariant=id=>hash32('v'+Cal.day()+'|'+id)%9000+1;
const Mod={d:DIFF[Store.get('diff',1)]||DIFF[1],
  // v2.11: random mishaps (crumbling holds, slips, gusts that rip you off the wall, hurtful rockfall) only exist on the hardest difficulty, No Mercy
  rough(){return !!this.d&&this.d.id==='expert'},set(i){if(typeof Net!=='undefined'&&Net.role==='guest')return;this.d=DIFF[i];Store.set('diff',i)},restore(){this.d=DIFF[Store.get('diff',1)]||DIFF[1];Mode.kind=Store.get('mode','classic')}};
// Zone: which ambience family (shore | jungle | desert | alpine | caldera) is at height y on the CURRENT level. Levels change biomes, so audio, wildlife,
// icy-rock rules and particles ask this instead of hard-coding a mountain. Uses relative altitude (y / PEAK).
const Zone={at(y){const id=(typeof LV!=='undefined'&&LV.id)||1,pk=Math.max(40,typeof PEAK!=='undefined'?PEAK:200),t=clamp(y/pk,0,1.2);
  switch(id){case 2:return t<.05?'shore':t<.85?'desert':'alpine';case 3:return t<.7?'alpine':'caldera';case 4:return t<.04?'shore':t<.88?'jungle':'alpine';case 5:return t<.3?'desert':'caldera';case 6:return t<.5?'alpine':'caldera';default:return t<.06?'shore':t<.55?'jungle':'alpine'}},
 get level(){return(typeof LV!=='undefined'&&LV.id)||1},rel(y){return clamp(y/Math.max(40,typeof PEAK!=='undefined'?PEAK:200),0,1.3)}};
