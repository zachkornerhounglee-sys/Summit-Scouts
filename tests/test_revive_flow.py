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
      window.peerMsg=(id,dn,x,z)=>Net.onmsg({t:'s',id,c:0xff8800,k:0x2244ff,n:id==='p1'?'Sam':'Ann',p:[P.p.x+(x||0),P.p.y,P.p.z+(z||0)],y:0,h:[null,null],hp:dn?1:100,r:dn?1:0,dn:dn?1:0,lm:0});
      window.give=(slot,name)=>{const k=Ctx.KINDS.findIndex(q=>q.n===name);P.bag[slot]=k;P.uses[slot]=null;return k};
      window.reset=()=>{P.death=null;P.down=null;P.flag=null;P.use=null;try{Death.reset&&Death.reset()}catch(e){};respawn();P.hp=100;P.cd={};P.rag&&Ctx.getUp();sim(.3)};
      peerMsg('p1',0,2,0);sim(1);true""")
    R={}
    try:
        # 1. equal heal now revives (hp 12), under heal does not
        run(pg,"give(0,'Bandages');P.hp=-30;sim(1)")
        run(pg,"Gear.recv({k:'revive',to:'me',n:'Sam',h:29,it:'Bandages',id:'p1'});sim(.2)"); R['1_29_vs_30_still_down']=run(pg,"!!P.down")
        run(pg,"window.__sent.length=0;Gear.recv({k:'revive',to:'me',n:'Sam',h:30,it:'Bandages',id:'p1'});sim(.2)"); R['1_30_vs_over1_up']=run(pg,"!P.down")
        R['1_ack_sent']=run(pg,"window.__sent.filter(m=>m.k==='revack').map(m=>[m.to,m.ok])")
        R['1_grace_shield']=run(pg,"P.shield>2")
        # grace: damage right after revive does nothing for 2.5 s, then counts
        run(pg,"const h0=P.hp;P.hp-=20*Gear.dmgMul();window.h0=h0;true"); R['1_grace_blocks_dmg']=run(pg,"P.hp===h0")
        run(pg,"sim(3)"); R['1_grace_ends']=run(pg,"Gear.dmgMul()")
        # 2. revack received by the helper
        run(pg,"Ctx.msg=m=>{window.__last=m};Gear.recv({t:'x',k:'revack',to:'me',ok:false,left:12,n:'Sam'});true"); R['2_helper_msg_partial']=run(pg,"window.__last")
        run(pg,"Gear.recv({k:'revack',to:'me',ok:true,n:'Sam'});true"); R['2_helper_msg_ok']=run(pg,"window.__last")
        # 3. target lock: start a bandage on Sam, then Sam gets revived -> cancelled, item kept, not used on me
        run(pg,"reset();peerMsg('p1',1,2,0);sim(.2);give(0,'Bandages');P.hp=100;beginUse(0);sim(.3)")
        R['3_locked']=run(pg,"P.use&&P.use.tgt"); R['3_bar_label']=run(pg,"(document.getElementById('usel')||{}).textContent")
        run(pg,"peerMsg('p1',0,2,0);sim(.3)"); R['3_cancelled']=run(pg,"!P.use"); R['3_item_kept']=run(pg,"P.bag[0]===Ctx.KINDS.findIndex(q=>q.n==='Bandages')")
        # 4. completes on the locked teammate
        run(pg,"reset();peerMsg('p1',1,2,0);sim(.2);give(0,'Bandages');P.hp=100;window.__sent.length=0;beginUse(0);sim(2)")
        R['4_sent']=run(pg,"window.__sent.filter(m=>m.k==='revive').map(m=>[m.to,m.h])"); R['4_consumed']=run(pg,"P.bag[0]===null")
        # 5. hurt + looking away -> self heal; hurt + looking at them -> teammate
        run(pg,"reset();peerMsg('p1',1,3,0);sim(.2);P.hp=40;P.yaw=Math.PI/2;sim(.1)")   # yaw so that forward is -x? teammate at +x
        a=run(pg,"Gear.downedNear()")
        run(pg,"P.yaw=-Math.PI/2;sim(.1)"); b2=run(pg,"Gear.downedNear()")
        R['5_facing_toggles_target']=[a,b2]
        run(pg,"P.hp=100;P.yaw=Math.PI/2;sim(.1)"); R['5_full_hp_ignores_facing']=run(pg,"Gear.downedNear()")
        # 6. helper prompt
        run(pg,"reset();peerMsg('p1',1,2,0);give(1,'First Aid Kit');sim(.5)")
        R['6_prompt_near']=run(pg,"(document.getElementById('dnhelp')||{}).innerText").replace('\n',' | ')
        run(pg,"peerMsg('p1',1,12,0);sim(.3)"); R['6_prompt_far']=run(pg,"(document.getElementById('dnhelp')||{}).innerText").replace('\n',' | ')
        run(pg,"peerMsg('p1',0,2,0);sim(.3)"); R['6_prompt_hidden_after_revive']=run(pg,"document.getElementById('dnhelp').style.display")
        # 7. E while downed does not open/pick things; hint spam guarded
        run(pg,"reset();peerMsg('p1',0,2,0);P.hp=-1;sim(1)"); R['7_tryRevive_when_down']=run(pg,"Gear.tryRevive()")
        # 8. buff strip
        run(pg,"reset();give(0,'Energy Drink');useSlot(0);sim(.5)"); R['8_buffs']=run(pg,"(document.getElementById('pkbuffs')||{}).innerText").replace('\n',' | ')
        # 9. rope visual: segments are attached
        run(pg,"Gear.anchors.length=0;Gear.rope(P.p.clone().add(Ctx.V(0,12,0)),Ctx.V(0,0,1),-1,6,true);true")
        R['9_rope_segments']=run(pg,"Gear.anchors.filter(a=>a.rope&&a.mesh.children.length>0&&a.mesh.children.some(c=>c.geometry&&c.geometry.type==='CylinderGeometry'&&Math.abs(c.geometry.parameters.height-1.6)<.01)).length")
        # 10. balloon does not peel you off a wall
        run(pg,"reset();give(0,'Balloon Bunch');useSlot(0);P.grip=true;P.groundT=0;P.v.set(0,0,0);Peak.update(.05);window.vy=P.v.y;true"); R['10_balloon_gripping_no_lift']=run(pg,"vy===0")
        # 11. nobody to help but items on me: prompt says what to do when empty-handed
        run(pg,"reset();P.bag=[null,null,null,null,null,null,null];peerMsg('p1',1,2,0);sim(.5)"); R['11_no_item_prompt']=run(pg,"(document.getElementById('dnhelp')||{}).innerText").replace('\n',' | ')
    except Exception as e: R['EXC']=str(e)[:400]
    finally:
        print(json.dumps(R,indent=1)); print('PAGEERRORS',[l for l in logs if l[0]=='pageerror'][:3])
    b.close()
