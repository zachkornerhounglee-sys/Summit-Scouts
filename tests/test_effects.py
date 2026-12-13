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
      window.peerMsg=(id,dn,x,z)=>Net.onmsg({t:'s',id,c:0xff8800,k:0x2244ff,n:'Sam',p:[P.p.x+(x||0),P.p.y,P.p.z+(z||0)],y:0,h:[null,null],hp:dn?1:100,r:dn?1:0,dn:dn?1:0,lm:0});
      window.give=(slot,name)=>{const k=Ctx.KINDS.findIndex(q=>q.n===name);P.bag[slot]=k;P.uses[slot]=null;return k};
      window.reset=()=>{P.death=null;P.down=null;try{Death.reset&&Death.reset()}catch(e){};respawn();P.hp=100;P.cd={};P.rag&&Ctx.getUp();sim(.3)};
      peerMsg('p1',0,2,0);sim(1);true""")
    R={}
    try:
        # energy drink: speed multiplier then crash
        run(pg,"give(0,'Energy Drink');useSlot(0);sim(.1)"); R['energy_spd']=run(pg,"Peak.spd()")
        run(pg,"sim(31)"); R['energy_after_30s_drowsy']=round(run(pg,"P.drowsy"),1); R['drowsy_spd']=run(pg,"Peak.spd()")
        # lollipop: stamina cannot drain
        run(pg,"reset();give(0,'Big Lollipop');P.st=60;useSlot(0);sim(.1)"); 
        run(pg,"for(let i=0;i<120;i++){P.st-=1;update(1/30);updateWorld(1/30);modules(1/30)}"); R['lolli_st_after_drain_attempts']=round(run(pg,"P.st"))
        run(pg,"sim(16)"); R['lolli_end_drowsy']=run(pg,"P.drowsy>0")
        # balloon lifts a falling player
        run(pg,"reset();P.drowsy=0;give(0,'Balloon Bunch');useSlot(0);P.groundT=0;P.v.set(0,-8,0);P.p.y+=30;const y0=P.p.y;window.y0=y0;sim(2)"); R['balloon_vy_after_2s']=round(run(pg,"P.v.y"),1); R['balloon_lift']=run(pg,"P.lift")
        # jetpack
        run(pg,"reset();give(0,'Jetpack');useSlot(0);P.groundT=0;P.p.y+=20;window.y1=P.p.y;sim(1.5)"); R['jetpack_gain_m']=round(run(pg,"P.p.y-y1"),1)
        # glider and parasol: fall speed limited while held
        run(pg,"reset();give(0,'Parasol');P.groundT=0;P.p.y+=40;P.v.set(0,-12,0);sim(.5)"); R['parasol_vy']=round(run(pg,"P.v.y"),1)
        run(pg,"reset();give(0,'Glider');P.groundT=0;P.p.y+=40;P.v.set(0,-12,0);P.st=80;sim(.6)"); R['glider_vy']=round(run(pg,"P.v.y"),1); R['glider_horiz']=round(run(pg,"Math.hypot(P.v.x,P.v.z)"),1)
        # rocketpack explodes after flight
        run(pg,"reset();give(0,'Rocketpack');useSlot(0);P.groundT=0;P.p.y+=20;sim(.5)"); R['rocket_vy_midflight']=round(run(pg,"P.v.y"),1)
        run(pg,"sim(1.4)"); R['rocket_hp_after_blast']=round(run(pg,"P.hp")); R['rocket_ragdoll']=run(pg,"!!P.rag")
        # dynamite: damages and knocks back when close
        run(pg,"reset();give(0,'Dynamite');P.hp=100;useSlot(0);sim(3.3)"); R['dynamite_hp']=round(run(pg,"P.hp")); R['dynamite_msg_sent']=run(pg,"window.__sent.filter(m=>m.k==='boom').length")
        # fortified milk shield
        run(pg,"reset();give(0,'Fortified Milk');useSlot(0);sim(.1);P.hp=100;const ev=Gear.dmgMul();window.ev=ev;true"); R['milk_dmgMul']=run(pg,"Gear.dmgMul()")
        run(pg,"sim(26)"); R['milk_expired_dmgMul']=run(pg,"Gear.dmgMul()")
        # skeleton doubles damage
        run(pg,"reset();give(0,'Book of Bones');useSlot(0);sim(.1)"); R['bones_self_dmgMul']=run(pg,"Gear.dmgMul()")
        # --- peer messages ---
        run(pg,"reset()")
        run(pg,"Net.onmsg({t:'x',k:'drowsy',to:'me',s:15,n:'Sam',id:'p1'});true"); R['recv_drowsy']=run(pg,"P.drowsy>14")
        run(pg,"P.hp=100;P.st=10;Net.onmsg({t:'x',k:'bugleF',id:'p1'});sim(.1)"); R['recv_bugle_inf_stamina']=run(pg,"P.bugleF>9")
        run(pg,"P.st=5;Net.onmsg({t:'x',k:'smbugle',p:[P.p.x,P.p.y,P.p.z],id:'p1'});sim(.1)"); R['recv_smbugle_full_stamina']=run(pg,"P.st>=P.stMax-1")
        run(pg,"P.hp=-5;sim(1)"); R['down_for_bones']=run(pg,"!!P.down")
        run(pg,"Net.onmsg({t:'x',k:'bones',to:'me',n:'Sam',id:'p1'});sim(.3)"); R['recv_bones_revived_as_skeleton']=run(pg,"!P.down&&P.skel>0")
        run(pg,"P.skel=0;P.hp=-5;sim(1)");
        run(pg,"Net.onmsg({t:'x',k:'faerie',p:[P.p.x,P.p.y,P.p.z],h:6,n:'Sam',id:'p1'});sim(.1)"); R['faerie_pulse_reduces_over']=run(pg,"P.down?P.down.over:'revived'")
        run(pg,"Net.onmsg({t:'x',k:'skull',n:'Sam',id:'p1'});sim(.3)"); R['recv_skull_revives_and_restores']=run(pg,"!P.down&&P.hp===100")
        # --- cursed skull: I die, team gets revived ---
        run(pg,"reset();give(0,'Cursed Skull');window.__sent.length=0;useSlot(0);sim(.5)"); R['skull_sent']=run(pg,"window.__sent.filter(m=>m.k==='skull').length"); R['skull_kind']=run(pg,"Gear.kind")
        # scout effigy with a downed teammate
        run(pg,"reset();peerMsg('p1',1,5,0);sim(.1);give(0,'Scout Effigy');window.__sent.length=0;useSlot(0)"); R['effigy_revive_msg']=run(pg,"window.__sent.filter(m=>m.k==='revive').map(m=>[m.to,m.h])")
        # ritual dagger heals teammate fully
        run(pg,"reset();peerMsg('p1',1,2,0);P.hp=80;sim(.1);give(0,'Ritual Dagger');window.__sent.length=0;useSlot(0);sim(.1)"); R['dagger']=run(pg,"[window.__sent.filter(m=>m.k==='revive').map(m=>[m.to,m.h]),Math.round(P.hp)]")
        # rope: rope cannon creates rungs that don't use piton slots
        run(pg,"reset();Gear.anchors.length=0;const n=Ctx.V(0,0,1);Gear.rope(P.p.clone().add(Ctx.V(0,10,0)),n,-1,10,true);for(let i=0;i<8;i++)Gear.addAnchor(P.p.clone().add(Ctx.V(i,0,0)),n,true);true")
        R['rope_rungs']=run(pg,"Gear.anchors.filter(a=>a.rope).length"); R['pitons_kept']=run(pg,"Gear.anchors.filter(a=>!a.rope).length")
    except Exception as e: R['EXC']=str(e)[:500]
    finally:
        print(json.dumps(R,indent=1)); print('PAGEERRORS',[l for l in logs if l[0]=='pageerror'][:3])
    b.close()
