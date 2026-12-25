"""Offline integration test with a disposable local profile and end-of-battle fixture."""
import sys
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

root=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve()
out.mkdir(exist_ok=True,parents=True)
host=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=host.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for w,h in [(568,320),(844,390)]:
        p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
        p.set_default_timeout(20000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto('http://127.0.0.1:%d/'%host.server_port,wait_until='load')
        p.wait_for_function("()=>CoriumThree.state().loadState==='ready'",timeout=60000)
        assert p.evaluate("()=>CoriumLog250.owner()===null")
        p.evaluate("""async()=>{
          await waitForProfileWrites(activeProfile);
          const id=':beta:fixture';
          profileDb[id]={data:SESSION_DEFAULT()};
          localStorage.setItem(PROFILE_DB,JSON.stringify(profileDb));
          loadProfile(id);showMenu('home');
        }""")
        def open_log():
            p.locator('.seasonTrack').tap()
            p.wait_for_selector('[data-sortie=week]')
        def screen(name):
            assert p.evaluate("""()=>['#s250Desk','.s250Scroll','#s250Desk footer'].every(q=>{
              const e=document.querySelector(q);return e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().bottom<=innerHeight+1;
            })""")
            p.screenshot(path=out/('log-%d-%s.png'%(w,name)))
        open_log()
        screen('missions')
        p.locator('[data-review-stage="1"]').tap()
        p.wait_for_selector('#missionCard[open]')
        p.locator('#missionCard header button').tap()
        p.locator('#homeLink').tap()
        open_log()
        p.locator('[data-sortie=week]').tap()
        assert p.evaluate("()=>state.stageId===CoriumLog250.schedule().special&&state.encounter.keys.terrain===CoriumLog250.schedule().keys.terrain")
        p.evaluate("""async()=>{
          BattleCinema.finish();
          const id=state.hand[0],cell=border(state.site[0]).find(v=>deploymentCell(0,v));
          state.corium[0]=1000;
          if(!deployElite(0,id,cell))throw Error('fixture deployment');
          state.richDeposits[0]=240;
          state.corium[0]=CFG.goal;
          await end();
          BattleCinema.finish();
          $('outcomeLayer').close();showMenu('home');
        }""")
        assert p.evaluate("async()=>{const rows=await CoriumLog250.read(CoriumLog250.owner());return rows.length===1&&rows[0].weekly&&rows[0].u.length===1}")
        open_log()
        for i in [1,2,3]:
            p.locator('[data-tab250="%d"]'%i).tap()
            screen(str(i))
        p.locator('[data-title250="0"]').tap()
        assert p.locator('#s250Desk header b').inner_text()=='첫 출항'
        p.locator('#s250Desk [data-close]').tap()
        open_log()
        assert p.locator('#s250Desk header b').inner_text()=='첫 출항'
        p.locator('#s250Desk [data-close]').tap()
        assert p.evaluate("""async()=>{
          const owner=CoriumLog250.owner(),rows=await CoriumLog250.read(owner);
          const a={...state.attempt,result:'win'};
          CoriumLog250.record(a,state.receipt,rows[0]);
          const idem=(await CoriumLog250.read(owner)).length===1;
          profileData.master=true;const denied=CoriumLog250.owner()===null;profileData.master=false;
          profileData.rewardBook.epoch='changed';const fresh=(await CoriumLog250.read(CoriumLog250.owner())).length===0;
          activeProfile=':beta:second';profileData.rewardBook.epoch=a.epoch;
          return idem&&denied&&fresh&&(await CoriumLog250.read(CoriumLog250.owner())).length===0;
        }""")
        assert not errors,errors
        print('Season log pass',w)
        p.close()
    b.close()
host.shutdown()
