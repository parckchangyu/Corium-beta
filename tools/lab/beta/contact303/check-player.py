"""Render a fixed combat instant on two isolated touch profiles, using the assembled player."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, origin, captures, width):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(90000)
    page.add_init_script("localStorage.setItem('beta_corium_music_v17','off')")
    page.goto(origin)
    page.wait_for_function("()=>CoriumThree.state().loadState==='ready'&&!!activeProfile")
    page.evaluate("""()=>{
      profileData.master=false;
      profileData.owned.union=FactionRegistry.roster('union').map(u=>u.id);
      prefFaction='union';deck=['U04','U07','U01','U03','U02'];showMenu('home')
    }""")
    for selector in ('#homeStart', '[data-stage="1"]', '#go'):
        page.locator(selector).first.tap()
    page.evaluate("BattleCinema.finish();updateHUD()")
    page.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3 && state?.phase==='command'")
    page.evaluate("""()=>{
      startBase({teams:['union','black_comet'],environmentSeed:9821},1,{deck,prefFaction:'union'});
      BattleCinema.finish();
      state.pause=true;state.phase='action';state.elapsed=2;
      globalThis.CORIUM_VIEW={...globalThis.CORIUM_VIEW,quality:'auto',particles:true,reduceMotion:false};
      state.captains=[makeCaptain('U04',0,2,3),makeCaptain('B01',1,4,3),makeCaptain('U07',0,4,4)];
      for(const u of state.captains){u.entryAt=.1;u.deployedAt=.1}
      const [a,b,d]=state.captains;
      animateStrike(a,b,false,null,'hit');animateStrike(d,b,false,null,'hit');
      b.impact={at:2,sx:4,sy:4,x:4,y:3,weaponId:'U07',stroke:0,result:'hit',loss:31};
      state.damageCues=new Map([[b,{at:2,amount:31,x:4,y:3}]]);
      state.skillCues=[{id:'FU03',at:2,side:0,x:4,y:3,src:{x:2,y:3},partner:{x:3,y:2},phase:'release'}];
      state.elapsed=2.105;for(const s of shots)s.life-=.105;
      updateHUD();
      window.paint270=(t=state.elapsed)=>{
        resize();cam.paintedAt=t;TerritosWorld.render(c,W,H,state,state.stageId,cam,t,false,DPR);
        const view=CoriumThree.state();
        if(view.mode!=='three')throw Error(view.reason||view.mode);
        return {
          poses:CoriumThree.actorInfo().filter(u=>u.visible).map(u=>u.motionPolish?.gripLoad).filter(Boolean),
          wake:CoriumThree.finaleInfo().wakeCount,props:view.skillObjects
        };
      };
      paint270()
    }""")

    page.wait_for_function("()=>paint270().poses.length>0")
    for key in ['hit','intercept','graze','predicted']:
        data = page.evaluate("""key=>{
          const u=state.captains[1], ev={...u.impact,result:key};
          state.damageCues.get(u).contacts={[key]:ev};u.impact=ev;
          if(key==='predicted'){
            const source=state.captains[2];
            source.order={kind:'attack',to:{x:u.x,y:u.y}};
            const restore=state.elapsed;state.elapsed=ev.at;
            if(BattleRead.receipt({source,target:u,result:key},ev.loss)!=='opening')throw Error('No opening');
            state.elapsed=restore;
          }
          const draw=(at,mode)=>{globalThis.CORIUM_VIEW={quality:'auto',particles:true,reduceMotion:false,...mode};
            paint270(at);return CoriumThree.state().contacts303};
          return [draw(2.10,{particles:false}),draw(2.10,{reduceMotion:true}),draw(2.35,{}),
             draw(1.97,{}),draw(2.06,{quality:'low'}),draw(2.06,{})]
        }""",key)
        print(width,key,data)
        assert data==[0,0,0,0,1,1]
        if captures:
            page.screenshot(path=captures / f'{width}-{key}.png')
    assert not errors,errors

if __name__ == '__main__':
    cli = ArgumentParser()
    cli.add_argument('build', type=Path)
    cli.add_argument('--captures', type=Path)
    args = cli.parse_args()
    if args.captures:
        args.captures.mkdir(parents=True, exist_ok=True)
    handler = partial(Quiet, directory=str(args.build.resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'),
                                     args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for w, h in [(568, 320), (844, 390)]:
            page = browser.new_page(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
            check(page, f'http://127.0.0.1:{host.server_port}/', args.captures, w)
            page.close()
        browser.close()
        host.shutdown()
