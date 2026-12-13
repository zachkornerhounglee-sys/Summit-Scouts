import sys,os,time,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _lib import *
srv,port=serve(); logs=[]
def run(pg,js): return pg.evaluate(js)
with sync_playwright() as p:
    b,pg=launch(p,port,logs)
    time.sleep(8)   # ban.js scan() runs on a timer: webdriver + HeadlessChrome signals fire here
    R={}
    R['A_headless_alone_not_banned']=not run(pg,"__Ban.banned")
    R['A_warned_in_console']=any('webdriver' in t or 'headless' in t for k,t in logs if k=='console.warning')
    run(pg,"__Ban.signal('x-flag-1',4);__Ban.signal('x-flag-2',4);__Ban.signal('x-flag-3',3);__Ban.signal('x-flag-4',2);true")
    R['B_ambient_flood_not_banned']=not run(pg,"__Ban.banned")
    run(pg,"localStorage.removeItem('ss_k7q_w');__Ban.signal('tamper-1',8,true);true")
    R['C_first_evidence_is_warning']=not run(pg,"__Ban.banned"); R['C_strike_stored']=bool(run(pg,"localStorage.getItem('ss_k7q_w')"))
    R['C_warning_shown']=run(pg,"[...document.body.children].some(e=>/unusual activity/.test(e.textContent))")
    run(pg,"__Ban.signal('tamper-2',2,true);true"); R['D_small_evidence_after_strike_not_enough']=not run(pg,"__Ban.banned")
    run(pg,"__Ban.signal('tamper-3',8,true);true"); R['E_second_evidence_bans']=run(pg,"__Ban.banned")
    b.close()
    # strike expiry in a fresh browser
    b,pg=launch(p,port,logs); time.sleep(4)
    run(pg,"localStorage.setItem('ss_k7q_w',String(Date.now()-8*864e5));__Ban.signal('tamper-1',8,true);true")
    R['F_old_strike_expired_so_warning_again']=not run(pg,"__Ban.banned")
    # evidence + ambient combine: ambient capped at 5, so evidence 3 + ambient 5 = 8
    b.close()
    b,pg=launch(p,port,logs); time.sleep(4)
    run(pg,"localStorage.setItem('ss_k7q_w',String(Date.now()));__Ban.signal('a1',4);__Ban.signal('a2',4);__Ban.signal('tamper-small',3,true);true")
    R['G_ambient_5_plus_evidence_3_bans_after_strike']=run(pg,"__Ban.banned")
    # decoy-style weight-8 non-repeat signal counts as evidence
    b.close()
    b,pg=launch(p,port,logs); time.sleep(4)
    run(pg,"localStorage.setItem('ss_k7q_w',String(Date.now()));__Ban.signal('decoy-global',8);true")
    R['H_decoy_weight8_is_evidence']=run(pg,"__Ban.banned")
    b.close()
    for k,v in R.items(): print('%-48s %s'%(k,'PASS' if v else 'FAIL'))
