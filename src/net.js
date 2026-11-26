// Serverless multiplayer: the host's browser acts as the server (star topology over WebRTC data channels).
// Players exchange two copy/paste codes (invite -> reply). No signalling server required.
const Net={
  role:null,myId:1,slots:[],dc:null,nextId:2,onmsg:()=>{},onleft:()=>{},onstatus:()=>{},
  cfg:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]},
  enc:d=>btoa(JSON.stringify({type:d.type,sdp:d.sdp})),
  dec(s){return JSON.parse(atob(String(s).replace(/\s+/g,'')))},
  gather(pc){return new Promise(r=>{if(pc.iceGatheringState==='complete')return r();
    pc.addEventListener('icegatheringstatechange',()=>pc.iceGatheringState==='complete'&&r());setTimeout(r,5000)})},
  get open(){return this.role==='host'?this.slots.some(s=>s.dc&&s.dc.readyState==='open'):!!(this.dc&&this.dc.readyState==='open')},
  get count(){return this.slots.filter(s=>s.dc&&s.dc.readyState==='open').length},
  // HOST: create an invite for one friend (max 3). Returns {slot, code}
  async invite(){
    this.role='host';this.myId=1;
    const live=this.slots.filter(s=>s.pc.connectionState!=='closed'&&s.pc.connectionState!=='failed');
    if(live.length>=3)throw new Error('Room is full (4 players max).');
    const slot={id:this.nextId++,pc:new RTCPeerConnection(this.cfg)};this.slots.push(slot);
    slot.dc=slot.pc.createDataChannel('game');
    slot.dc.onopen=()=>{slot.dc.send(JSON.stringify({t:'welcome',id:slot.id}));this.onstatus('Player '+slot.id+' connected ('+this.count+'/3 friends)')};
    slot.dc.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.t!=='s')return;m.id=slot.id;
      const out=JSON.stringify(m);for(const o of this.slots)if(o!==slot&&o.dc.readyState==='open')o.dc.send(out);this.onmsg(m)};
    const gone=()=>{if(slot.gone)return;slot.gone=true;const out=JSON.stringify({t:'left',id:slot.id});
      for(const o of this.slots)if(o!==slot&&o.dc.readyState==='open')o.dc.send(out);this.onleft(slot.id);this.onstatus('Player '+slot.id+' left')};
    slot.dc.onclose=gone;slot.pc.onconnectionstatechange=()=>{if(['failed','closed','disconnected'].includes(slot.pc.connectionState))gone()};
    await slot.pc.setLocalDescription(await slot.pc.createOffer());await this.gather(slot.pc);
    return {slot,code:this.enc(slot.pc.localDescription)};
  },
  // HOST: paste the friend's reply code
  async accept(slot,code){await slot.pc.setRemoteDescription(this.dec(code))},
  // GUEST: paste the host's invite code, returns reply code to send back
  async join(code){
    this.role='guest';const pc=new RTCPeerConnection(this.cfg);this.pc=pc;
    pc.ondatachannel=e=>{const dc=e.channel;this.dc=dc;
      dc.onopen=()=>this.onstatus('Connected to host!');
      dc.onclose=()=>{this.onstatus('Disconnected from host');this.onleft('*')};
      dc.onmessage=ev=>{let m;try{m=JSON.parse(ev.data)}catch{return}
        if(m.t==='welcome')this.myId=m.id;else if(m.t==='left')this.onleft(m.id);else if(m.t==='s')this.onmsg(m)}};
    await pc.setRemoteDescription(this.dec(code));await pc.setLocalDescription(await pc.createAnswer());await this.gather(pc);
    return this.enc(pc.localDescription);
  },
  send(obj){obj.id=this.myId;const s=JSON.stringify(obj);
    if(this.role==='host'){for(const o of this.slots)if(o.dc.readyState==='open')o.dc.send(s)}
    else if(this.dc&&this.dc.readyState==='open')this.dc.send(s)}
};
