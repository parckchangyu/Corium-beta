"""Exercise the real packaged mobile client, including simultaneous crossfire."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import sys
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=sys.argv[1]))
Thread(target=srv.serve_forever,daemon=True).start()
try:
    with sync_playwright() as w:
        br=w.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=br.new_page(viewport={'width':844,'height':390},device_scale_factor=1,has_touch=True,is_mobile=True)
        errors=[]
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/')
        pg.wait_for_function("CoriumThree.state().loadState==='ready'",timeout=90000)
        pg.evaluate("()=>showMenu('deck')")
        pg.locator('#orders400').tap(timeout=6000)
        pg.locator('[data-soldier] select').first.select_option('assist')
        pg.locator('[data-soldier] select').nth(1).select_option('line')
        pg.locator('[data-apply]').tap()
        assert pg.evaluate("()=>FieldDesk400.orders()[deck[0]].focus==='assist'")
        pg.locator('#orders400').tap()
        pg.locator('[data-history]').first.tap()
        assert pg.locator('.facts400 b').count()==9
        pg.locator('.fieldDesk400').last.locator('header button').tap()
        for width,height in [(568,320),(844,390)]:
            pg.set_viewport_size(dict(width=width,height=height))
            assert pg.evaluate("()=>{const d=document.querySelector('dialog.fieldDesk400[open]');return d.scrollWidth<=d.clientWidth+2}")
            pg.screenshot(path=out/f'orders-{width}.png')
        pg.locator('.fieldDesk400[open] header button').tap()
        pg.evaluate("()=>showMenu('home')")
        pg.locator("#homeStart").click()
        if pg.locator('[data-stage="1"]').is_visible():pg.locator('[data-stage="1"]').click()
        pg.locator("#go").click()
        if pg.locator("#cinemaSkip").is_visible():pg.locator("#cinemaSkip").click()
        pg.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3",timeout=90000)
        pg.evaluate("""()=>{
          Object.assign(state,{obstacles:[],mines:[],troops:[],phase:'command',site:[0,2],events:[],ready:[false,false]});
          state.captains=[makeCaptain('U01',0,3,3),makeCaptain('U02',1,4,3),makeCaptain('U03',1,2,3),makeCaptain('U04',1,3,4)];
          state.formationDirty=true;
          TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);
        }""")
        pg.wait_for_function("()=>CoriumThree.actorInfo().filter(r=>r.external&&r.id?.startsWith('U')).length===4",timeout=90000)
        result=pg.evaluate("""()=>{
          const [target,...attackers]=state.captains;
          state.elapsed+=2;state.phase='action';state.time=2;state.pause=true;
          const paint=()=>{
            TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);
            return CoriumThree.actorInfo().find(r=>r.side===0&&r.id==='U01').motionPolish;
          };
          const before=target.curhp;
          for(const v of attackers)v.windup={at:state.elapsed,duration:.18,tx:3,ty:3};
          paint();state.elapsed+=.14;paint();state.elapsed+=.04;
          for(const v of attackers)v.windup=null;
          settleHits(attackers.map((source,k)=>({source,target,damage:k+3,result:'hit',cue:'slash'})));
          const after=target.curhp;
          const counts=[],poses=new Set();
          for(let t=0;t<12;t++){
            state.elapsed+=1/30;
            const p=paint();
            if(!p?.signature.every(Number.isFinite))throw Error('Invalid rig');
            counts.push(p.pressure400||0);poses.add(JSON.stringify(p.signature));
          }
          return {counts,poses:poses.size,loss:before-after,stable:target.curhp===after};
        }""")
        print("Crossfire",result,errors,flush=True)
        assert result['stable'] and result['loss']>0 and max(result['counts'])==3 and result['poses']>3 and not errors
        pg.screenshot(path=out/'crossfire.png')
        br.close()
finally:
    srv.shutdown()
