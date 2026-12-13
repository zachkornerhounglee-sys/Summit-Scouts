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
      peerMsg('p1',0,2,0);sim(1);true""")
    R={}
    try:
        names=run(pg,"Ctx.KINDS.slice(Ctx.KINDS.length-%d).map(k=>k.n)"%run(pg,"Peak.added"))
        R['new_items']=len(names)
        # models: ground item + held model for every kind, new and old
        bad=run(pg,"""(()=>{const bad=[];Ctx.KINDS.forEach((k,i)=>{try{const o=Ctx.mkItem(i,P.p.clone().add(Ctx.V(3,-1.5,0)),null,'t'+i);const m=heldModel(i);const kids=o&&o.children?o.children.length:-1;
          let verts=0;if(o)o.traverse(c=>{if(c.isMesh)verts++});if(!o||verts===0)bad.push(k.n+':ground no mesh');if(!m)bad.push(k.n+':held model null')}catch(e){bad.push(k.n+':'+e.message)}});return bad})()""")
        R['model_problems']=bad
        # use each new item through the real useSlot path
        out={}
        for n in names:
            res=run(pg,f"""(()=>{{const k=Ctx.KINDS.findIndex(q=>q.n==={json.dumps(n)});P.hp=60;P.st=30;P.hu=50;P.te=60;P.down=null;P.rag=P.rag;Ctx.getUp&&0;P.bag[0]=k;P.uses[0]=null;P.cd={{}};
              const why=Ctx.KINDS[k].ok&&Ctx.KINDS[k].ok();let err=null;try{{useSlot(0);sim(.4)}}catch(e){{err=e.message}}
              return {{why,err,left:P.bag[0]===k,hp:Math.round(P.hp),st:Math.round(P.st),hu:Math.round(P.hu),te:Math.round(P.te)}}}})()""")
            out[n]=res
            run(pg,"P.death=null;P.down=null;try{Death.reset&&Death.reset()}catch(e){};if(P.hp<=0||P.rag)respawn();P.rag&&Ctx.getUp();P.rag=null;P.v.set(0,0,0);P.jet=P.rocket=P.lift=P.liftT=P.shield=P.energy=P.lolli=P.drowsy=P.faerie=P.bugleF=0;P.sac=false;P.skel=0;sim(.1)")
        R['items']=out
        # simple expectations
        ex={}
        ex['sports_stamina_up']=out['Sports Drink']['st']>=60
        ex['trailmix_food']=out['Trail Mix']['hu']>=65
        ex['bandages_not_present_here']=True
        ex['energy_sets_timer']=None
        R['err_items']=[n for n,v in out.items() if v['err']]
    except Exception as e: R['EXC']=str(e)[:500]
    finally:
        
        it=R.pop('items',{})
        print(json.dumps(R))
        for n,v in it.items(): print('%-22s why=%-34s err=%s consumed=%s hp=%s st=%s hu=%s te=%s'%(n,v['why'],v['err'],not v['left'],v['hp'],v['st'],v['hu'],v['te'])); print('PAGEERRORS',[l for l in logs if l[0]=='pageerror'][:3])
    b.close()
