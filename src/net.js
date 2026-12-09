// Multiplayer: the HOST'S BROWSER IS THE SERVER (star topology: every guest connects to the host, the host relays to the others, up to 3 friends).
// A game is a 4-digit room code. PeerJS (loaded from a CDN in index.html) is only a free matchmaking lookup that turns the code into a
// connection; all game traffic then flows directly between the players' browsers over WebRTC. No server program to run.
const Net={
  role:null,myId:1,slots:[],conn:null,peer:null,nextId:2,started:false,code:null,full:false,
  onmsg:()=>{},onleft:()=>{},onstatus:()=>{},onstart:()=>{},onlevel:()=>{},level:1,variant:1,hash:'',
  PFX:'summitscouts-',
  opts:{config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]}},
  get open(){return this.role==='host'?this.slots.some(s=>!s.gone&&s.conn.open):!!(this.conn&&this.conn.open)},
  get count(){return this.slots.filter(s=>!s.gone&&s.conn.open).length},
  _peer(id){if(typeof Peer==='undefined')throw new Error('The multiplayer library did not load. Check your internet connection and reload.');return new Peer(id,this.opts)},
  _err(e){const t=e&&e.type;if(t==='peer-unavailable')return new Error('No game found with that code. Check the numbers and that the host is still waiting.');
    if(['timeout','network','server-error','socket-error','socket-closed'].includes(t))return new Error('Could not reach the matchmaking service. Check your internet and try again.');
    return e instanceof Error?e:new Error(String(t||e))},
  // HOST: reserve a random 4-digit room code. Resolves with the code.
  async host(){
    if(this.role==='host'&&this.code&&this.peer&&!this.peer.destroyed)return this.code;
    this.leave();this.role='host';this.myId=1;
    for(let i=0;i<20;i++){const code=String(1000+Math.floor(Math.random()*9000));
      try{await this._claim(code);this.code=code;return code}catch(e){if(e&&e.type==='unavailable-id')continue;this.leave();throw this._err(e)}}
    this.leave();throw new Error('Could not get a free room code. Try again.')},
  _claim(code){return new Promise((res,rej)=>{let done=false;const p=this._peer(this.PFX+code);this.peer=p;
    const to=setTimeout(()=>{if(!done){done=true;try{p.destroy()}catch{}rej({type:'timeout'})}},10000);
    p.on('open',()=>{if(done)return;done=true;clearTimeout(to);res()});
    p.on('error',e=>{if(!done){done=true;clearTimeout(to);try{p.destroy()}catch{}rej(e)}else this.onstatus('Connection problem: '+((e&&e.type)||e))});
    p.on('disconnected',()=>{if(!p.destroyed)try{p.reconnect()}catch{}}); // keep the room alive if the lookup connection blips
    p.on('connection',c=>this._accept(c))})},
  _accept(conn){
    if(this.slots.filter(s=>!s.gone).length>=3){conn.on('open',()=>{conn.send({t:'full'});setTimeout(()=>conn.close(),400)});return}
    const slot={id:this.nextId++,conn,gone:false};this.slots.push(slot);
    const others=()=>this.slots.filter(o=>o!==slot&&!o.gone&&o.conn.open);
    conn.on('open',()=>{conn.send({t:'welcome',id:slot.id,go:this.started,lvl:this.level,var:this.variant,hash:this.hash,dif:this.hostDiff(),mode:this.hostMode()});this.onstatus('Player '+slot.id+' joined ('+this.count+'/3 friends)');if(typeof Evt!=='undefined')Evt.emit('netjoin',{id:slot.id})});
    conn.on('data',m=>{if(!m||(m.t!=='s'&&m.t!=='x'))return;m.id=slot.id;for(const o of others()){try{o.conn.send(m)}catch(e){}}this.onmsg(m)}); // host relays to the other guests
    const gone=()=>{if(slot.gone)return;slot.gone=true;for(const o of others()){try{o.conn.send({t:'left',id:slot.id})}catch(e){}}this.onleft(slot.id);this.onstatus('Player '+slot.id+' left')};
    conn.on('close',gone);conn.on('error',gone)},
  // HOST: tell everyone the climb has started
  startGame(info){if(this.role!=='host')return;if(info){this.level=info.lvl;this.variant=info.var;this.hash=info.hash||''}this.started=true;for(const s of this.slots)if(!s.gone&&s.conn.open)s.conn.send({t:'go',lvl:this.level,var:this.variant,hash:this.hash,dif:this.hostDiff(),mode:this.hostMode()})},
  // the HOST decides the difficulty and daily/classic mode for the whole room; guests adopt them (in memory only, their saved choice comes back on leaving)
  hostDiff(){return typeof DIFF!=='undefined'&&typeof Mod!=='undefined'?DIFF.indexOf(Mod.d):1},hostMode(){return typeof Mode!=='undefined'?Mode.kind:'classic'},
  adoptHost(m){try{if(typeof DIFF!=='undefined'&&m.dif!=null&&DIFF[m.dif])Mod.d=DIFF[m.dif];if(m.mode==='daily'||m.mode==='classic'||m.mode==='wit')Mode.kind=m.mode}catch(e){}},
  // HOST: pick the expedition (level + variant) while friends are still in the lobby; guests are told straight away
  setLevel(lvl,variant){if(this.role!=='host')return;this.level=lvl;this.variant=variant;this.hash='';for(const s of this.slots)if(!s.gone&&s.conn.open)s.conn.send({t:'lvl',lvl,var:variant})},
  // GUEST: join a room by its 4-digit code
  join(code){code=String(code).replace(/\D/g,'');if(code.length!==4)return Promise.reject(new Error('Enter the 4-digit room code.'));
    this.leave();this.role='guest';this.full=false;
    return new Promise((res,rej)=>{let done=false,to;const fail=e=>{if(done)return;done=true;clearTimeout(to);this.leave();rej(this._err(e))};
      let p;try{p=this._peer(undefined)}catch(e){this.leave();return rej(e)}this.peer=p;to=setTimeout(()=>fail({type:'timeout'}),15000);
      p.on('error',e=>done?this.onstatus('Connection problem: '+((e&&e.type)||e)):fail(e));
      p.on('open',()=>{const c=p.connect(this.PFX+code,{reliable:true,serialization:'json'});this.conn=c;
        c.on('data',m=>{if(!m)return;
          if(m.t==='welcome'){this.myId=m.id;this.adoptHost(m);if(m.lvl){this.level=m.lvl;this.variant=m.var;this.hash=m.hash||'';this.onlevel()}if(!done){done=true;clearTimeout(to);this.code=code;this.onstatus('Connected to host!');res()}if(m.go){this.started=true;this.onstart()}}
          else if(m.t==='go'){this.adoptHost(m);if(m.lvl){this.level=m.lvl;this.variant=m.var;this.hash=m.hash||''}this.started=true;this.onstart()}
          else if(m.t==='lvl'){this.level=m.lvl;this.variant=m.var;this.hash='';this.onlevel()}
          else if(m.t==='full'){this.full=true;fail(new Error('That game is full (4 players max).'))}
          else if(m.t==='left')this.onleft(m.id);else if(m.t==='s'||m.t==='x')this.onmsg(m)});
        c.on('close',()=>{if(this.full||!this.role)return;this.onstatus('Disconnected from host');this.onleft('*')});
        c.on('error',e=>fail(e))})})},
  leave(){const was=this.role;for(const s of this.slots)try{s.conn.close()}catch{}
    try{this.conn&&this.conn.close()}catch{}try{this.peer&&this.peer.destroy()}catch{}
    this.slots=[];this.peer=null;this.conn=null;this.role=null;this.code=null;this.started=false;this.hash='';this.nextId=2;this.myId=1;if(was){try{Mod.restore()}catch(e){}this.onleft('*')}},
  send(obj){obj.id=this.myId;
    if(this.role==='host'){for(const s of this.slots)if(!s.gone&&s.conn.open){try{s.conn.send(obj)}catch(e){}}}
    else if(this.conn&&this.conn.open){try{this.conn.send(obj)}catch(e){}}}
};
