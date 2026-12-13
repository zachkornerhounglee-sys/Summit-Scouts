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
      window.resetMe=()=>{P.death=null;P.down=null;P.flag=null;try{Death.reset&&Death.reset()}catch(e){};respawn();P.hp=100;sim(.2)};
      peerMsg('p1',0,2,0);sim(1);true""")
    R={}
    try:
        R['net_open']=run(pg,"Net.open"); R['frames_ran']=run(pg,"frame")
        # A: knocked out with 30 hp of damage over the bar; hands drop, backpack stays
        run(pg,"give(0,'Bandages');give(1,'Piton');give(4,'Trail Mix');P.hp=-30;sim(1)")
        R['A_down']=run(pg,"!!P.down"); R['A_over']=run(pg,"P.down&&P.down.over"); R['A_hp']=run(pg,"P.hp")
        R['A_hands_after']=run(pg,"P.bag.slice(0,3)"); R['A_pack_kept']=run(pg,"P.bag[4]===Ctx.KINDS.findIndex(q=>q.n==='Trail Mix')")
        R['A_dropped_in_world']=run(pg,"Ctx.items.filter(o=>o.userData.k&&['Bandages','Piton'].includes(o.userData.k.n)&&o.position.distanceTo(P.p)<4).map(o=>o.userData.k.n)")
        R['A_hud']=run(pg,"(document.getElementById('dnb')||{}).innerText||''").replace('\n',' | ')
        R['A_spec']=run(pg,"Gear.specName()")
        R['A_rag']=run(pg,"!!P.rag")
        # B: 30 heal on 30 over = not enough; another 30 gets you up
        run(pg,"Gear.recv({k:'revive',to:'me',n:'Sam',h:30,it:'Bandages',id:'p1'});sim(.3)")
        R['B_30_still_down']=run(pg,"!!P.down"); R['B_over_left']=run(pg,"P.down&&P.down.over")
        run(pg,"Gear.recv({k:'revive',to:'me',n:'Sam',h:30,it:'Bandages',id:'p1'});sim(.5)")
        R['B_second_heal_up']=run(pg,"!P.down"); R['B_hp']=round(run(pg,"P.hp"))
        # B2: damage taken while out cold raises the bar
        run(pg,"P.hp=-10;sim(.5)"); o1=run(pg,"P.down.over"); run(pg,"P.hp-=25;sim(.2)"); o2=run(pg,"P.down.over"); R['B2_over_before_after_extra_hit']=[round(o1),round(o2)]
        run(pg,"Gear.recv({k:'revive',to:'me',n:'Sam',h:200,it:'Scout Effigy',id:'p1'});sim(.3)")
        R['B2_effigy_up']=run(pg,"!P.down")
        # C: no free hold-revive: E near a downed mate only explains
        run(pg,"peerMsg('p1',1,2,0);sim(.2)")
        R['C_near']=run(pg,"Gear.downedNear()"); R['C_has_old_rv_channel']=run(pg,"'rv' in Gear&&Gear.rv!=null")
        run(pg,"window.__sent.length=0;Gear.tryRevive();sim(.1)"); R['C_E_sends_revive']=run(pg,"window.__sent.filter(m=>m.k==='revive').length")
        # D: healing items are used on the downed teammate even at full health
        run(pg,"P.hp=100;give(0,'Bandages');window.__sent.length=0;true")
        R['D_ok_allows_use']=run(pg,"Ctx.KINDS.find(k=>k.n==='Bandages').ok()")
        run(pg,"useSlot(0)"); R['D_sent']=run(pg,"window.__sent.filter(m=>m.k==='revive').map(m=>[m.to,m.h,m.it])")
        R['D_consumed']=run(pg,"P.bag[0]===null"); R['D_my_hp']=run(pg,"P.hp")
        # D2: item numbers
        for nm in ['First Aid Kit','Cure-All']:
            run(pg,f"give(0,'{nm}');window.__sent.length=0;useSlot(0)"); R['D_'+nm]=run(pg,"window.__sent.filter(m=>m.k==='revive').map(m=>m.h)")
        run(pg,"give(0,'Trail Mix');P.hu=40;window.__sent.length=0;useSlot(0)"); R['D_trailmix_redirected']=run(pg,"window.__sent.filter(m=>m.k==='revive').length"); R['D_trailmix_ate']=run(pg,"P.hu>40")
        run(pg,"peerMsg('p1',1,30,0);sim(.1)"); R['D_far_near']=run(pg,"Gear.downedNear()")
        run(pg,"give(0,'Bandages');P.hp=50;window.__sent.length=0;useSlot(0)"); R['D_far_selfheal_hp']=run(pg,"P.hp")
        # E: 60 s death timer
        run(pg,"peerMsg('p1',0,2,0);P.hp=-5;sim(1)"); R['E_down']=run(pg,"!!P.down")
        run(pg,"sim(30)"); R['E_t_after_30s']=round(run(pg,"P.down?P.down.t:-1"))
        run(pg,"sim(31)"); R['E_kind']=run(pg,"Gear.kind"); R['E_down_cleared_or_death']=run(pg,"!P.down||!!P.death")
        # F: checkpoint flag
        run(pg,"resetMe();peerMsg('p1',0,2,0);sim(.2)")
        run(pg,"give(0,'Checkpoint Flag');useSlot(0);P.hp=-1;sim(1)"); R['F_flag_planted_and_down']=run(pg,"!!P.flag&&!!P.down")
        run(pg,"sim(61)"); R['F_flag_saved_me']=run(pg,"!P.down&&!P.flag&&P.hp>=40&&!P.death")
        # G: give up with E held for 3 s
        run(pg,"resetMe();peerMsg('p1',0,2,0);P.hp=-1;sim(1)")
        run(pg,"keys[K.pickup]=true;sim(1.5)"); R['G_progress_1.5s']=run(pg,"P.down?+P.down.gu.toFixed(1):-1")
        run(pg,"sim(2)"); R['G_kind']=run(pg,"Gear.kind"); run(pg,"keys[K.pickup]=false;true")
        # H: nobody alive: collapses to team wipe immediately
        run(pg,"resetMe();Ctx.peers.get('p1').dn=1;P.hp=-1;sim(1)"); R['H_team_kind']=run(pg,"Gear.kind"); R['H_not_down']=run(pg,"!P.down")
        # I: solo (no room): death is instant, no knock-out
        run(pg,"resetMe();Net.role=null;Net.slots=[];Ctx.peers.clear();P.hp=-1;sim(.5)"); R['I_solo_kind']=run(pg,"Gear.kind"); R['I_solo_no_down']=run(pg,"!P.down")
    except Exception as e:
        R['EXC']=str(e)[:400]
    finally:
        print(json.dumps(R,indent=1)); print('PAGEERRORS',[l for l in logs if l[0]=='pageerror'])
    b.close()
