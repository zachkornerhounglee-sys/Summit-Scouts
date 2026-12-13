import sys,os,time,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _lib import *
srv,port=serve(); logs=[]
def run(pg,js): return pg.evaluate(js)
with sync_playwright() as p:
    b,pg=launch(p,port,logs)
    for i in range(45):
        time.sleep(2)
        try:
            if pg.evaluate("typeof Game!=='undefined'&&Game.ready&&typeof Peak!=='undefined'"): break
        except: pass
    run(pg,"Game.start()"); time.sleep(2)
    run(pg,"""window.sim=s=>{const n=Math.round(s*30);for(let i=0;i<n;i++){update(1/30);updateWorld(1/30);modules(1/30)}return true};
      window.__sent=[];Net.role='host';Net.myId='me';Net.slots=[{gone:false,conn:{open:true,send(){}}}];Net.send=o=>{window.__sent.push(JSON.parse(JSON.stringify(o)))};
      window.peerMsg=(id,dn,x,z,ty)=>{Net.onmsg({t:'s',id,c:0xff8800,k:0x2244ff,n:id==='p1'?'Sam':'Ann',p:[P.p.x+(x||0),P.p.y,P.p.z+(z||0)],y:ty||0,h:[null,null],hp:dn?1:100,r:dn?1:0,dn:dn?1:0,lm:0})};
      window.give=(slot,name)=>{const k=Ctx.KINDS.findIndex(q=>q.n===name);P.bag[slot]=k;P.uses[slot]=null;return k};
      window.key=c=>{dispatchEvent(new KeyboardEvent('keydown',{code:c}));dispatchEvent(new KeyboardEvent('keyup',{code:c}));keys[c]=0};window.peerAbs=(id,dn,x,y,z,ty)=>Net.onmsg({t:'s',id,c:0xff8800,k:0x2244ff,n:'Sam',p:[x,y,z],y:ty||0,h:[null,null],hp:dn?1:100,r:dn?1:0,dn:dn?1:0,lm:0});
      window.reset=()=>{P.death=null;P.down=null;P.carry=null;P.flag=null;P.use=null;try{Death.reset&&Death.reset()}catch(e){};respawn();P.hp=100;P.cd={};P.rag&&Ctx.getUp();Gear._carried.clear();sim(.3)};
      peerMsg('p1',0,2,0);peerMsg('p2',0,-3,0);sim(1);true""")
    R={}
    try:
        # ---- CARRIER SIDE ----
        run(pg,"peerMsg('p1',1,1.5,0);sim(.2)")
        R['c1_prompt']=run(pg,"(document.getElementById('dnhelp')||{}).innerText").replace('\n',' | ')
        run(pg,"window.__sent.length=0;key(S.keys.pickup);sim(.1)")
        R['c2_carry_started']=run(pg,"P.carry&&P.carry.id"); R['c2_sent']=run(pg,"window.__sent.filter(m=>m.k==='carry').map(m=>[m.tid,m.on])")
        R['c2_weight_added']=run(pg,"P.W>=30"); R['c2_speed_mul']=run(pg,"Peak.spd()")
        R['c3_prompt_when_carrying']=run(pg,"(document.getElementById('dnhelp')||{}).innerText").replace('\n',' | ')
        # can still heal the carried teammate with an item
        run(pg,"give(0,'Bandages');window.__sent.length=0;useSlot(0)"); R['c4_heal_while_carrying']=run(pg,"window.__sent.filter(m=>m.k==='revive').map(m=>[m.to,m.h])")
        # put down
        run(pg,"window.__sent.length=0;key(S.keys.pickup);sim(.1)"); R['c5_dropped']=run(pg,"!P.carry"); R['c5_sent_off']=run(pg,"window.__sent.filter(m=>m.k==='carry').map(m=>[m.tid,m.on])")
        # auto release when the teammate stands up
        run(pg,"key(S.keys.pickup);sim(.1)"); R['c6_carrying_again']=run(pg,"!!P.carry")
        run(pg,"peerMsg('p1',0,1.5,0);sim(.3)"); R['c6_auto_released_on_revive']=run(pg,"!P.carry")
        # can't pick up someone another player is carrying
        run(pg,"peerMsg('p1',1,1.5,0);Gear._carried.set('p1','p2');sim(.1);key(S.keys.pickup);sim(.1)"); R['c7_blocked_if_carried']=run(pg,"!P.carry")
        run(pg,"Gear._carried.clear()")
        # I get knocked out while carrying -> let go
        run(pg,"peerMsg('p2',0,-3,0);peerMsg('p1',1,1.5,0);sim(.1);key(S.keys.pickup);sim(.1)"); R['c8_carry_on']=run(pg,"!!P.carry")
        run(pg,"P.hp=-5;sim(.6)"); R['c8_down_releases']=run(pg,"!P.carry&&!!P.down")
        # ---- CARRIED SIDE ----
        run(pg,"reset();peerMsg('p1',0,2,0);peerMsg('p2',0,-3,0);sim(.3);P.hp=-10;sim(.6)")
        R['d0_down']=run(pg,"!!P.down")
        t0=run(pg,"P.down.t")
        run(pg,"Net.onmsg({t:'x',k:'carry',tid:'me',on:1,id:'p1'});sim(.1)")
        R['d1_carry_flag']=run(pg,"P.down.carry")
        # carrier walks: move p1 in a line while sim runs; the body must follow
        run(pg,"window.B={x:P.p.x,y:P.p.y-1.6,z:P.p.z};window.walk=(n)=>{for(let i=0;i<n;i++){peerAbs('p1',0,B.x+2+i*.12,B.y,B.z,0);update(1/30);updateWorld(1/30);modules(1/30)}}; walk(90)")
        R['d2_timer_paused']=round(run(pg,"P.down.t")-t0,2)
        R['d3_body_follows_carrier']=run(pg,"(()=>{const c=Ctx.peers.get('p1').g.position;return +Math.hypot(P.p.x-c.x,P.p.z-c.z).toFixed(2)})()")
        R['d3_height_over_carrier']=run(pg,"(()=>{const c=Ctx.peers.get('p1').g.position;return +(P.p.y-c.y).toFixed(2)})()")
        R['d4_no_damage_while_carried']=run(pg,"P.down.over<=11&&P.hp===1")
        # death timer would normally have ticked > 3 s over that walk
        # put down: timer resumes
        run(pg,"Net.onmsg({t:'x',k:'carry',tid:'me',on:0,id:'p1'});sim(1)"); R['d5_released']=run(pg,"P.down.carry===null"); R['d5_timer_resumes']=run(pg,"P.down.t>%f"%(t0+.5))
        # carrier disappears -> auto release
        run(pg,"Net.onmsg({t:'x',k:'carry',tid:'me',on:1,id:'p1'});sim(.2);Ctx.peers.delete('p1');sim(.3)"); R['d6_release_when_carrier_gone']=run(pg,"P.down.carry===null")
        # revive while carried works
        run(pg,"peerMsg('p1',0,2,0);Net.onmsg({t:'x',k:'carry',tid:'me',on:1,id:'p1'});sim(.2);Gear.recv({k:'revive',to:'me',n:'Sam',h:100,it:'Bandages',id:'p1'});sim(.3)"); R['d7_revived_while_carried']=run(pg,"!P.down&&!P.rag")
        # heartbeat ran without errors
        run(pg,"reset();peerMsg('p1',0,2,0);P.hp=-5;sim(4)"); R['e_heartbeat_ok']=run(pg,"!!P.down")
    except Exception as e: R['EXC']=str(e)[:500]
    finally:
        print(json.dumps(R,indent=1)); print('PAGEERRORS',[l for l in logs if l[0]=='pageerror'][:3])
    b.close()
