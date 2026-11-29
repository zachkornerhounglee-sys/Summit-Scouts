// Sfx: everything you hear, synthesised with Web Audio (no audio files). Global `Sfx`.
//  buses   : sfx (impacts, steps, breathing) | amb (wind, rain, water, birds, fire) | mus (generative score) | voice (proximity chat)
//  3D audio: pass a THREE.Vector3 as `pos` to any one-shot and it is spatialised (HRTF panner, distance roll-off).
//  emitters: persistent positional sources (waterfalls, campfires) are only instantiated while the player is within range.
const Sfx=(()=>{
 const X={on:false,surface:'rock'};
 let ac,master,comp,rev,lis,wind,rainL,wavesL,crick,mus,sum,thunderQ=[],emit=[],voices=new Map();const bus={},noise={};
 const R=Math.random,SV=k=>(typeof S!=='undefined'&&S[k]!==undefined)?S[k]:1,now=()=>ac.currentTime;
 // ---------- plumbing ----------
 function mkNoise(kind,sec=4){const n=ac.sampleRate*sec|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
  if(kind==='w')for(let i=0;i<n;i++)d[i]=R()*2-1;
  else if(kind==='p'){let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;for(let i=0;i<n;i++){const w=R()*2-1;b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;d[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11;b6=w*.115926}}
  else{let l=0;for(let i=0;i<n;i++){l=(l+.02*(R()*2-1))/1.02;d[i]=l*3.5}}
  return b}
 function impulse(sec,decay){const n=ac.sampleRate*sec|0,b=ac.createBuffer(2,n,ac.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(R()*2-1)*Math.pow(1-i/n,decay)}return b}
 const setPos=(p,v)=>{if(p.positionX){p.positionX.value=v.x;p.positionY.value=v.y;p.positionZ.value=v.z}else p.setPosition(v.x,v.y,v.z)};
 function pnode(pos,ref=4,roll=1.15){const p=ac.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=ref;p.rolloffFactor=roll;p.maxDistance=600;setPos(p,pos);return p}
 // route a source to a bus, through a panner if it has a world position (and a little reverb send for distant ones)
 function out(name,pos,ref){if(!pos)return bus[name];const p=pnode(pos,ref);p.connect(bus[name]);return p}
 function burst(o){const t0=now()+(o.t||0),s=ac.createBufferSource();s.buffer=noise[o.type||'w'];const f=ac.createBiquadFilter();f.type=o.ft||'bandpass';f.frequency.setValueAtTime(o.f,t0);
  if(o.f2)f.frequency.exponentialRampToValueAtTime(o.f2,t0+o.dur);f.Q.value=o.q||1;const g=ac.createGain();g.gain.setValueAtTime(.0001,t0);g.gain.linearRampToValueAtTime(o.g,t0+(o.a||.004));g.gain.exponentialRampToValueAtTime(.0001,t0+o.dur);
  s.connect(f);f.connect(g);g.connect(o.dest);s.start(t0,R()*3);s.stop(t0+o.dur+.05)}
 function tone(o){const t0=now()+(o.t||0),s=ac.createOscillator();s.type=o.type||'sine';s.frequency.setValueAtTime(o.f,t0);if(o.f2)s.frequency.exponentialRampToValueAtTime(o.f2,t0+o.dur);
  const g=ac.createGain();g.gain.setValueAtTime(.0001,t0);g.gain.linearRampToValueAtTime(o.g,t0+(o.a||.004));g.gain.exponentialRampToValueAtTime(.0001,t0+o.dur);let n=s;
  if(o.lp){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=o.lp;s.connect(f);n=f}n.connect(g);g.connect(o.dest);if(o.rev)g.connect(X.revIn);s.start(t0);s.stop(t0+o.dur+.05)}
 const loop=(kind,dest,ft,f,q,g)=>{const s=ac.createBufferSource();s.buffer=noise[kind];s.loop=true;const fl=ac.createBiquadFilter();fl.type=ft;fl.frequency.value=f;fl.Q.value=q;const gn=ac.createGain();gn.gain.value=g;s.connect(fl);fl.connect(gn);gn.connect(dest);s.start(0,R()*3);return{s,f:fl,g:gn}};
 const mtof=m=>440*Math.pow(2,(m-69)/12);
 // ---------- init ----------
 X.init=()=>{if(ac){if(ac.state==='suspended')ac.resume();return}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;ac=new AC();X.ac=ac;
  master=ac.createGain();comp=ac.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=4;master.connect(comp);comp.connect(ac.destination);
  for(const k of ['sfx','amb','mus','voice']){bus[k]=ac.createGain();bus[k].connect(master)}
  rev=ac.createConvolver();rev.buffer=impulse(3.4,2.4);const rg=ac.createGain();rg.gain.value=.55;rev.connect(rg);rg.connect(master);X.revIn=ac.createGain();X.revIn.gain.value=.5;X.revIn.connect(rev);
  noise.w=mkNoise('w');noise.p=mkNoise('p');noise.b=mkNoise('b');lis=ac.listener;
  // continuous layers (gains are driven in update)
  wind={lo:loop('b',bus.amb,'lowpass',350,.7,0),hi:loop('p',bus.amb,'bandpass',1400,5,0)};
  rainL=loop('w',bus.amb,'highpass',1800,.5,0);rainL.lp=ac.createBiquadFilter();wavesL=loop('b',bus.amb,'lowpass',520,.5,0);
  crick=ac.createGain();crick.gain.value=0;crick.connect(bus.amb);
  for(let i=0;i<5;i++){const o=ac.createOscillator();o.frequency.value=3900+i*310+R()*60;const am=ac.createGain();am.gain.value=0;const l=ac.createOscillator();l.frequency.value=17+i*3.3+R();const lg=ac.createGain();lg.gain.value=.02;l.connect(lg);lg.connect(am.gain);am.gain.value=.02;o.connect(am);am.connect(crick);o.start();l.start()}
  mus={bar:0,next:now()+.3,biome:'shore',lvl:0};sum=null;X.on=true;X.vol();ac.resume&&ac.resume()};
 X.resume=()=>{if(ac&&ac.state==='suspended')ac.resume()};
 X.vol=()=>{if(!ac)return;const t=now();master.gain.setTargetAtTime(Math.min(1.4,(typeof S!=='undefined'?S.vol:.5)*1.3),t,.05);bus.sfx.gain.setTargetAtTime(SV('sfx'),t,.05);bus.amb.gain.setTargetAtTime(SV('amb'),t,.05);bus.mus.gain.setTargetAtTime(SV('mus')*.9,t,.05);bus.voice.gain.setTargetAtTime(SV('voiceVol'),t,.05)};
 // ---------- one-shots ----------
 X.thump=(f=90,t=.12,v=.3,pos)=>{if(!ac)return;const d=out('sfx',pos);tone({dest:d,f:f*1.15,f2:Math.max(30,f*.55),dur:t+.05,g:v*.8});burst({dest:d,dur:t,ft:'lowpass',f:Math.max(300,f*5),g:v*.5,type:'b'})};
 X.step=(surf,run,pos,gm=1)=>{if(!ac)return;const d=out('sfx',pos),r=.85+R()*.3,g=gm*(run?1.3:1);
  switch(surf){
   case 'grass':burst({dest:d,dur:.1,f:2300*r,q:.7,g:.2*g,a:.01,type:'p'});burst({dest:d,dur:.07,ft:'lowpass',f:380,g:.2*g,type:'b'});break;
   case 'sand':burst({dest:d,dur:.16,ft:'lowpass',f:1300*r,g:.24*g,a:.02,type:'p'});burst({dest:d,t:.03,dur:.1,ft:'highpass',f:3500,g:.05*g});break;
   case 'dirt':burst({dest:d,dur:.09,f:950*r,q:1.1,g:.27*g,type:'p'});burst({dest:d,dur:.06,ft:'lowpass',f:260,g:.25*g,type:'b'});if(R()<.4)burst({dest:d,t:.04,dur:.04,f:3000,g:.07*g});break;
   case 'snow':for(let i=0;i<3;i++)burst({dest:d,t:i*.018,dur:.07,ft:'highpass',f:2600*r,g:.1*g,a:.006});burst({dest:d,dur:.16,f:4300,q:.6,g:.07*g,a:.03});break;
   case 'wet':burst({dest:d,dur:.14,f:1500*r,q:.8,g:.2*g,type:'p'});burst({dest:d,t:.02,dur:.11,ft:'highpass',f:3000,g:.09*g});break;
   default:burst({dest:d,dur:.05,f:1900*r,q:3,g:.2*g});tone({dest:d,f:240*r,f2:110,dur:.06,g:.16*g});if(R()<.35)burst({dest:d,t:.05,dur:.08,f:4200,q:2,g:.05*g})}};
 X.grab=(pos,surf)=>{if(!ac)return;const d=out('sfx',pos),r=.9+R()*.2;
  burst({dest:d,dur:.07,f:1300*r,q:2,g:.26});tone({dest:d,f:130*r,f2:70,dur:.1,g:.3});burst({dest:d,t:.02,dur:.18,f:500,f2:900,q:6,g:.05});  // glove leather creak
  burst({dest:d,t:.03,dur:.14,ft:'highpass',f:surf==='snow'?3000:2200,g:.08})};
 X.scrape=(pos,v)=>{if(!ac)return;const d=out('sfx',pos);burst({dest:d,dur:.2,f:1600+R()*900,f2:900,q:1.4,g:Math.min(.16,.04+v*.05),a:.04,type:'p'})};
 X.slip=(pos)=>{if(!ac)return;const d=out('sfx',pos);burst({dest:d,dur:.45,ft:'highpass',f:4200,f2:900,g:.3,a:.01});burst({dest:d,dur:.35,f:2000,f2:700,q:2,g:.2});X.gasp(pos)};
 X.gasp=(pos)=>{if(!ac)return;const d=out('sfx',pos);burst({dest:d,dur:.28,f:600,f2:1700,q:.8,g:.22,a:.1,type:'p'});burst({dest:d,t:.05,dur:.2,ft:'highpass',f:2800,g:.05})};
 X.land=(v,pos)=>{if(!ac)return;const k=Math.min(1,v/16);X.thump(70,.15+k*.25,.2+k*.6,pos);X.rustle(pos,k);if(k>.5)for(let i=0;i<4;i++)burst({dest:out('sfx',pos),t:.05+i*.06,dur:.08,f:2500+R()*2000,q:3,g:.06*k})};
 X.rustle=(pos,k=.5)=>{if(!ac)return;const d=out('sfx',pos);burst({dest:d,dur:.22+k*.2,f:2600,f2:1200,q:.7,g:.07+.1*k,a:.05,type:'p'})};
 X.pebbles=(pos,n=8)=>{if(!ac)return;const d=out('sfx',pos,6);let t=0,gap=.12;for(let i=0;i<n;i++){t+=gap;gap*=.82+R()*.12;burst({dest:d,t,dur:.04,f:1800+R()*3200,q:4,g:.12+R()*.08});if(R()<.4)tone({dest:d,t,f:900+R()*900,f2:400,dur:.03,g:.04})}};
 X.rockfall=(pos)=>{if(!ac)return;const d=out('sfx',pos,10);X.thump(60,.35,.6,pos);burst({dest:d,dur:.9,ft:'lowpass',f:900,f2:200,g:.4,type:'b',a:.05});X.pebbles(pos,14)};
 X.splash=(pos,k=1)=>{if(!ac)return;const d=out('sfx',pos,6);burst({dest:d,dur:.5,ft:'bandpass',f:1200,f2:500,q:.6,g:.35*k,type:'p'});burst({dest:d,t:.05,dur:.3,ft:'highpass',f:3000,g:.14*k});X.thump(110,.2,.25*k,pos)};
 X.rope=(act,pos)=>{if(!ac)return;const d=out('sfx',pos);
  if(act==='click'){tone({dest:d,f:2400,dur:.12,g:.1});tone({dest:d,t:.06,f:3300,dur:.14,g:.08})}
  else{const f=70+R()*30;tone({dest:d,f,f2:f*1.4,dur:.3,type:'sawtooth',g:.05,lp:500});burst({dest:d,dur:.3,f:900,q:5,g:.04,a:.1})}};
 X.use=(kind,pos)=>{if(!ac)return;const d=out('sfx',pos);X.rustle(pos,.4);
  if(/Bandage|Medkit/.test(kind)){burst({dest:d,t:.1,dur:.25,ft:'highpass',f:2000,f2:5000,g:.14});tone({dest:d,t:.35,f:660,dur:.4,g:.05,rev:1});tone({dest:d,t:.5,f:880,dur:.5,g:.05,rev:1})}
  else if(/Mushroom|Supply/.test(kind)){for(let i=0;i<3;i++)burst({dest:d,t:.1+i*.13,dur:.08,f:1400,q:2,g:.12})}
  else if(/Rope/.test(kind))X.rope('creak',pos);else if(/Lantern/.test(kind)){tone({dest:d,t:.1,f:520,dur:.5,g:.06,rev:1})}else tone({dest:d,t:.05,f:440,f2:660,dur:.25,g:.06})};
 X.pickup=()=>{if(!ac)return;X.rustle(null,.3);tone({dest:bus.sfx,f:700,f2:1000,dur:.12,g:.06})};
 X.ping=(pos)=>{if(!ac)return;const d=out('sfx',pos,12);tone({dest:d,f:1320,dur:.5,g:.12,rev:1});tone({dest:d,t:.12,f:1760,dur:.6,g:.1,rev:1})};
 X.emote=(pos,kind)=>{if(!ac)return;const d=out('sfx',pos,6);if(kind==='clap'){for(let i=0;i<3;i++)burst({dest:d,t:i*.22,dur:.06,f:1800,q:1.2,g:.22})}
  else if(kind==='highfive'){burst({dest:d,dur:.08,f:1500,q:1.2,g:.35});tone({dest:d,f:200,f2:90,dur:.08,g:.2})}
  else if(kind==='cheer'||kind==='dance'){tone({dest:d,f:520,f2:780,dur:.35,type:'triangle',g:.08,rev:1});tone({dest:d,t:.12,f:660,f2:990,dur:.35,type:'triangle',g:.07,rev:1})}
  else tone({dest:d,f:600,f2:800,dur:.15,g:.05})};
 X.heart=()=>{if(!ac)return;tone({dest:bus.sfx,f:62,f2:42,dur:.16,g:.45});tone({dest:bus.sfx,t:.17,f:55,f2:38,dur:.14,g:.3})};
 X.bird=(kind,pos)=>{if(!ac)return;const d=out('amb',pos,12),b=1+R()*.25;
  const chirp=(t,f0,f1,dur,g,ty='sine')=>tone({dest:d,t,f:f0,f2:f1,dur,g,type:ty,rev:1,a:.01});
  if(kind==='gull'){chirp(0,1500*b,1000*b,.35,.09,'sawtooth');chirp(.4,1400*b,900*b,.4,.08,'sawtooth');if(R()<.6)chirp(.85,1500*b,950*b,.3,.07,'sawtooth')}
  else if(kind==='tropical'){chirp(0,1800*b,3200*b,.14,.09);chirp(.17,3100*b,1500*b,.2,.09);if(R()<.5){chirp(.5,2200*b,3600*b,.12,.08);chirp(.64,3500*b,1700*b,.18,.08)}}
  else if(kind==='eagle'){chirp(0,3300*b,2000*b,.7,.07,'sawtooth');burst({dest:d,dur:.6,f:3000,q:2,g:.05})}
  else if(kind==='owl'){chirp(0,420*b,340*b,.45,.1);chirp(.6,400*b,320*b,.5,.1);if(R()<.5){chirp(1.4,420*b,330*b,.4,.08)}}
  else if(kind==='raven'){chirp(0,260*b,170*b,.25,.14,'sawtooth');chirp(.32,250*b,160*b,.28,.14,'sawtooth')}
  else{const n=3+(R()*4|0);for(let i=0;i<n;i++)chirp(i*.11,(2400+R()*1800)*b,(2800+R()*1800)*b,.08,.07)}};
 X.animal=(kind,pos)=>{if(!ac)return;const d=out('amb',pos,8);if(kind==='goat'){tone({dest:d,f:420,f2:360,dur:.7,type:'sawtooth',g:.07,lp:1500,rev:1,a:.05});tone({dest:d,t:.02,f:424,f2:350,dur:.7,type:'square',g:.03,lp:900})}else{tone({dest:d,f:110,f2:80,dur:.25,type:'sawtooth',g:.1,lp:400});burst({dest:d,dur:.2,f:300,g:.08})}};
 X.thunder=(dist=900)=>{if(!ac)return;const dly=Math.min(9,dist/340),k=Math.max(.25,1-dist/3500);const t=dly;
  burst({dest:bus.amb,t,dur:3.5+k*2,ft:'lowpass',f:260+k*900,f2:70,g:.6*k+.12,a:.12,type:'b'});if(k>.55)burst({dest:bus.amb,t,dur:.35,ft:'highpass',f:1200,g:.5*k,a:.002,type:'w'});
  for(let i=0;i<4;i++)burst({dest:bus.amb,t:t+.4+i*(.6+R()*.8),dur:1.6,ft:'lowpass',f:200+R()*200,g:.22*k,a:.2,type:'b'});X.thump(45,.8,.5*k)};
 // ---------- summit ----------
 X.summitLevel=x=>{if(!ac)return;if(x<=.01&&!sum)return;
  if(!sum){const g=ac.createGain();g.gain.value=0;const f=ac.createBiquadFilter();f.type='lowpass';f.Q.value=.8;f.connect(g);g.connect(bus.mus);g.connect(X.revIn);
   const oscs=[0,7,12,16,19,24].map((n,i)=>{const o=ac.createOscillator();o.type=i<3?'sawtooth':'triangle';o.frequency.value=mtof(40+n);o.detune.value=(R()-.5)*14;const og=ac.createGain();og.gain.value=.18;o.connect(og);og.connect(f);o.start();return o});sum={g,f,oscs,beat:0}}
  const t=now();sum.g.gain.setTargetAtTime(x*.22,t,.6);sum.f.frequency.setTargetAtTime(220+x*x*5200,t,.6);sum.x=x;
  if(x<=.005&&sum.g.gain.value<.002){sum.oscs.forEach(o=>{try{o.stop()}catch{}});sum=null}};
 X.fanfare=()=>{if(!ac)return;X.thump(45,1.2,.8);burst({dest:bus.mus,dur:3,ft:'highpass',f:4500,g:.28,a:.4});
  [0,7,12,16,19,24,28].forEach((n,i)=>{tone({dest:bus.mus,t:i*.07,f:mtof(55+n),dur:7,g:.09,type:i%2?'triangle':'sawtooth',lp:2600,a:.5,rev:1})})};
 // ---------- generative score ----------
 // root = MIDI note, scale = semitone offsets, pad = oscillator type, bpm, d = pluck density, p = pluck waveform
 const BIO={
  shore:{root:52,scale:[0,2,4,7,9],prog:[0,3,4,2],bpm:60,pad:'sine',cut:1100,d:.45,p:'sine',lvl:1},
  jungle:{root:50,scale:[0,2,3,5,7,9,10],prog:[0,4,3,5],bpm:76,pad:'triangle',cut:1300,d:.9,p:'triangle',lvl:1,perc:'wood'},
  desert:{root:45,scale:[0,1,4,5,7,8,10],prog:[0,0,3,0],bpm:68,pad:'sawtooth',cut:650,d:.6,p:'sawtooth',lvl:.9,perc:'drum',drone:1},
  alpine:{root:55,scale:[0,2,4,6,7,9,11],prog:[0,4,1,5],bpm:52,pad:'sine',cut:1500,d:.3,p:'sine',lvl:1,bell:1},
  caldera:{root:41,scale:[0,1,3,5,6,8,10],prog:[0,1,0,4],bpm:44,pad:'sawtooth',cut:420,d:.22,p:'sine',lvl:.95,perc:'taiko',drone:1,bell:1}};
 function playBar(t0){const B=BIO[mus.biome]||BIO.shore,beat=60/B.bpm,bar=beat*4,n=B.scale.length,deg=B.prog[mus.bar%B.prog.length];mus.bar++;
  const note=i=>B.root+B.scale[((i%n)+n)%n]+12*Math.floor(i/n);
  // pad: three chord tones, each doubled and slightly detuned, long overlapping envelope = the crossfade between biomes
  [deg,deg+2,deg+4].forEach((ci,k)=>{for(let j=0;j<2;j++){const o=ac.createOscillator();o.type=B.pad;o.frequency.value=mtof(note(ci)-(k?0:12));o.detune.value=(j?1:-1)*(5+R()*5);
   const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=B.cut*(.8+.4*R());const g=ac.createGain();const a=bar*.4,e=t0+bar*1.7;g.gain.setValueAtTime(.0001,t0);g.gain.linearRampToValueAtTime(.045*B.lvl,t0+a);g.gain.setValueAtTime(.045*B.lvl,t0+bar*.9);g.gain.exponentialRampToValueAtTime(.0001,e);
   o.connect(f);f.connect(g);g.connect(bus.mus);g.connect(X.revIn);o.start(t0);o.stop(e+.1)}});
  if(B.drone){const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=mtof(B.root-12);const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=160;const g=ac.createGain();g.gain.setValueAtTime(.0001,t0);g.gain.linearRampToValueAtTime(.05,t0+bar*.4);g.gain.exponentialRampToValueAtTime(.0001,t0+bar*1.5);o.connect(f);f.connect(g);g.connect(bus.mus);o.start(t0);o.stop(t0+bar*1.6)}
  // plucks / bells on the beat grid
  for(let s=0;s<8;s++)if(R()<B.d*(s%2?.5:1)){const t=t0+s*beat/2,nn=note(deg+[0,2,4,5,7,9][R()*6|0]+n)+(R()<.2?12:0);
   if(B.bell){tone({dest:bus.mus,t:t-t0+(t0-now()),f:mtof(nn+12),dur:4,g:.05,rev:1,a:.005});tone({dest:bus.mus,t:t-t0+(t0-now()),f:mtof(nn+12)*2.01,dur:2,g:.015,rev:1})}
   else tone({dest:bus.mus,t:t-t0+(t0-now()),f:mtof(nn),dur:B.p==='sawtooth'?.6:1.2,g:B.p==='sawtooth'?.04:.06,type:B.p,lp:B.p==='sawtooth'?1800:3500,rev:1,a:.004})}
  const rel=t0-now();
  if(B.perc==='wood')for(let s=0;s<8;s++)if(s%3===1||R()<.2)burst({dest:bus.mus,t:rel+s*beat/2,dur:.07,f:1700+R()*500,q:5,g:.07});
  if(B.perc==='drum')for(const s of [0,2.5,4,6])tone({dest:bus.mus,t:rel+s*beat/2,f:100,f2:60,dur:.35,g:.2,lp:400});
  if(B.perc==='taiko'&&R()<.7){const s=[0,4][R()*2|0];tone({dest:bus.mus,t:rel+s*beat/2,f:68,f2:34,dur:1.4,g:.35,lp:300,rev:1});burst({dest:bus.mus,t:rel+s*beat/2,dur:.3,ft:'lowpass',f:500,g:.2,type:'b'})}}
 // ---------- emitters: persistent positional sources that exist only while the player is close ----------
 X.emitter=(id,pos,kind,range=180)=>{emit.push({id,pos,kind,range,live:null})};
 X.clearEmitters=()=>{for(const e of emit)stopEmit(e);emit.length=0};
 function startEmit(e){const p=pnode(e.pos,e.kind==='water'?9:5,1.3);p.connect(bus.amb);let nodes;
  if(e.kind==='water'){nodes=[loop('p',p,'bandpass',900+R()*300,.45,.9),loop('w',p,'highpass',2600,.4,.12)]}
  else{nodes=[loop('b',p,'lowpass',700,.6,.6)];e.pop=0}
  return{p,nodes}}
 function stopEmit(e){if(!e.live)return;e.live.nodes.forEach(n=>{try{n.g.gain.setTargetAtTime(0,now(),.2);n.s.stop(now()+1)}catch{}});try{e.live.p.disconnect()}catch{}e.live=null}
 X.voice=(id,stream)=>{if(!ac)return null;try{const a=new Audio();a.srcObject=stream;a.muted=true;a.play().catch(()=>{});const src=ac.createMediaStreamSource(stream),p=pnode({x:0,y:0,z:0},3,1.4);src.connect(p);p.connect(bus.voice);voices.set(id,{p,src,a});return p}catch(e){console.warn('voice',e);return null}};
 X.voicePos=(id,v)=>{const o=voices.get(id);if(o)setPos(o.p,v)};X.voiceOff=id=>{const o=voices.get(id);if(o){try{o.src.disconnect();o.p.disconnect();o.a.srcObject=null}catch{}voices.delete(id)}};
 // ---------- per-frame ----------
 const _f=new THREE.Vector3(),_u=new THREE.Vector3(),_hv=new THREE.Vector3();let T={step:0,br:0,heart:0,bird:3,scr:0,thunder:0,lastBiome:'',ex:0,lx:0,lz:0,wasWater:false};
 // what are we standing/climbing on? (read by footsteps, grabs and Anim)
 X.surfaceAt=(y,ny)=>{const b=Zone.at(Math.max(0,y)),W=typeof Weather!=='undefined'?Weather.st:{rain:0,snow:0};
  if(y<2.5&&b==='shore')return 'sand';if(W.snow>.5&&ny>.7&&b!=='shore')return 'snow';if(W.rain>.5&&ny>.7)return 'wet';
  if(ny<.62)return 'rock';if(b==='shore')return 'sand';if(b==='jungle')return 'grass';if(b==='desert')return 'dirt';if(b==='alpine')return 'snow';return 'rock'};
 X.update=dt=>{if(!ac||!X.on)return;const cam=camera,t=now(),W=typeof Weather!=='undefined'?Weather.st:{wind:.2,rain:0,storm:0,snow:0,fog:0},alt=Math.max(0,P.p.y),bio=Zone.at(alt);
  // listener follows the camera
  cam.updateMatrixWorld();_hv.setFromMatrixPosition(cam.matrixWorld);_f.set(0,0,-1).transformDirection(cam.matrixWorld);_u.set(0,1,0).transformDirection(cam.matrixWorld);
  if(lis.positionX){lis.positionX.value=_hv.x;lis.positionY.value=_hv.y;lis.positionZ.value=_hv.z;lis.forwardX.value=_f.x;lis.forwardY.value=_f.y;lis.forwardZ.value=_f.z;lis.upX.value=_u.x;lis.upY.value=_u.y;lis.upZ.value=_u.z}
  else{lis.setPosition(_hv.x,_hv.y,_hv.z);lis.setOrientation(_f.x,_f.y,_f.z,_u.x,_u.y,_u.z)}
  // wind: louder with altitude, exposed ridges and weather; gusts via slow LFO-ish noise
  const gust=.5+.5*Math.sin(t*.37)*Math.sin(t*.91+1.3),wf=.05+Math.min(.5,alt/(PEAK||200)*.42)+W.wind*.4+W.storm*.3;
  wind.lo.g.gain.setTargetAtTime(wf*(.7+.5*gust),t,.4);wind.lo.f.frequency.setTargetAtTime(240+wf*700*(.6+gust*.6),t,.4);
  wind.hi.g.gain.setTargetAtTime(Math.max(0,wf-.18)*.35*(.4+gust),t,.4);wind.hi.f.frequency.setTargetAtTime(1000+wf*1800+gust*600,t,.5);
  rainL.g.gain.setTargetAtTime(W.rain*.16+W.storm*.08,t,.5);
  const shore=clamp(1-(alt-2)/16,0,1)*(bio==='shore'?1:.3);wavesL.g.gain.setTargetAtTime(shore*(.28+.12*Math.sin(t*.7)),t,.4);
  const nt=typeof DayNight!=='undefined'?DayNight.n:0;crick.gain.setTargetAtTime((bio==='jungle'?.8:bio==='shore'?.35:bio==='desert'?.25:0)*(1-W.rain)*(1-W.storm)*(1+nt*.8),t,1);
  // music follows the biome; ducked in storms; the summit layer takes over near the top
  if(bio!==mus.biome&&BIO[bio]){mus.biome=bio}
  bus.mus.gain.setTargetAtTime(SV('mus')*.9*(1-.45*W.storm)*(P.on?.8:1),t,1.2);
  let guard=0;while(mus.next<t+.7&&guard++<3){playBar(mus.next);mus.next+=60/(BIO[mus.biome]||BIO.shore).bpm*4}
  // emitters
  for(const e of emit){const d=e.pos.distanceTo(_hv);if(d<e.range&&!e.live)e.live=startEmit(e);else if(d>e.range*1.25&&e.live)stopEmit(e);
   if(e.live&&e.kind==='fire'){e.pop-=dt;if(e.pop<=0){e.pop=.05+R()*.5;burst({dest:e.live.p,dur:.03+R()*.04,f:1500+R()*3000,q:3,g:.12*(R()<.15?2.5:1)})}}}
  // exertion -> breathing / heartbeat
  const st=P.st/Math.max(20,P.stMax||100),hang=P.hand&&(P.hand[0]||P.hand[1]),run=typeof keys!=='undefined'&&keys[K.run]&&P.groundT>0;
  const target=clamp(1.2-st*1.25,0,1)*.9+(run?.22:0)+(hang?.12:0)+(P.W>8?.08:0);T.ex+=(target-T.ex)*Math.min(1,dt*.7);X.exert=T.ex;
  if(P.on&&!P.rag){T.br-=dt;if(T.br<=0){const ex=T.ex;T.br=lerp(4.4,.85,Math.pow(ex,.7))*(.9+R()*.2);if(ex>.22){const g=lerp(.03,.22,ex),du=lerp(.5,.22,ex);
    burst({dest:bus.sfx,dur:du,f:700,f2:1500,q:.9,g,a:du*.4,type:'p'});burst({t:du+.05,dest:bus.sfx,dur:du*1.2,f:1100,f2:480,q:.9,g:g*1.1,a:du*.2,type:'p'});if(ex>.7)burst({dest:bus.sfx,t:du+.05,dur:du,ft:'highpass',f:2600,g:g*.3})}}
   if(P.hp<35){T.heart-=dt;if(T.heart<=0){T.heart=.55+P.hp/35*.6;X.heart()}}}
  // footsteps by stride length
  if(P.on&&!P.rag&&!hang&&P.groundT>0&&!P.mantle){const dx=P.p.x-T.lx,dz=P.p.z-T.lz,d=Math.hypot(dx,dz);if(d<2)T.step+=d;const run2=run;if(T.step>(run2?2.5:1.85)){T.step=0;const g=P.gn?P.gn.y:1,sf=X.surfaceAt(P.p.y-EYE,g);X.surface=sf;X.step(sf,run2,null,1)}}
  else if(hang){const mv=keys[K.fwd]||keys[K.back]||keys[K.left]||keys[K.right];T.scr-=dt;if(mv&&T.scr<=0){T.scr=.28+R()*.15;X.scrape(null,Math.hypot(P.v.x,P.v.y,P.v.z))}}
  T.lx=P.p.x;T.lz=P.p.z;
  // splash when crossing the sea surface
  const wet=P.p.y-EYE<-.2;if(wet&&!T.wasWater&&P.on)X.splash(null,1);T.wasWater=wet;
  // ambient birds / critters, scattered around the player
  T.bird-=dt;if(T.bird<=0){const dens={shore:.6,jungle:1.5,desert:.35,alpine:.5,caldera:.2}[bio]||.5;T.bird=lerp(2.5,9,R())/dens/(1+W.storm*3+W.rain+nt*1.5);
   if(W.storm<.6){const a=R()*6.283,r=40+R()*90;_u.set(_hv.x+Math.cos(a)*r,_hv.y+8+R()*35,_hv.z+Math.sin(a)*r);X.bird(nt>.5&&R()<nt?'owl':({shore:'gull',jungle:'tropical',desert:'songbird',alpine:'eagle',caldera:'raven'}[bio]||'songbird'),_u.clone())}}
  // thunder scheduled by the weather system
  while(thunderQ.length){X.thunder(thunderQ.pop())}};
 Evt.on('lightning',e=>{if(ac)thunderQ.push(e.dist)});
 // game events -> sounds
 Evt.on('grab',e=>{X.grab(null,e.surf)});Evt.on('jump',()=>X.thump(160,.08,.2));Evt.on('dyno',()=>{X.thump(200,.1,.3);X.rustle(null,.7)});Evt.on('land',e=>X.land(e.v));
 Evt.on('slip',()=>X.slip());Evt.on('mantle',()=>{X.rustle(null,.9);X.thump(100,.15,.3)});Evt.on('hurt',e=>{X.thump(55,.3,Math.min(.9,.3+e.d/60));if(e.d>25)X.gasp()});
 Evt.on('item',e=>{if(e.act==='pickup')X.pickup();else if(e.act==='use')X.use(e.name);else if(e.act==='drop')X.rustle(null,.3)});
 Evt.on('summit',()=>X.fanfare());Evt.on('ping',e=>X.ping(e.pos));Evt.on('badge',()=>{tone({dest:bus.sfx,f:880,dur:.5,g:.09,rev:1});tone({dest:bus.sfx,t:.12,f:1320,dur:.7,g:.09,rev:1});tone({dest:bus.sfx,t:.26,f:1760,dur:.9,g:.08,rev:1})});
 Evt.on('checkpoint',()=>{if(ac){tone({dest:bus.sfx,f:523,dur:.6,g:.08,rev:1});tone({dest:bus.sfx,t:.15,f:784,dur:.8,g:.08,rev:1})}});
 return X})();
