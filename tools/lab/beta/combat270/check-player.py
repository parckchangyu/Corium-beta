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
    page.wait_for_function("""()=>{
      const p=paint270().poses;
      return ['deliver-shot','deliver-slam','yield-hit'].every(s=>p.includes(s));
    }""")
    scene = page.evaluate("paint270()")
    print('combat', width, scene, flush=True)
    if captures:
        page.screenshot(path=captures / f'combat-{width}.png')
    data = page.evaluate("""()=>{
      // The shared contact cell intentionally suppresses secondary props.
      // Keep the original U04 projectile alone to inspect the two cases.
      state.skillCues=[];shots.splice(1);
      const brass=paint270(state.elapsed+BATTLE_STEP).props.spentBrass||0;
      const view=globalThis.CORIUM_VIEW;
      state.voyages=[{from:state.site[0],delta:1,at:state.elapsed-.65},null];
      const wake=paint270().wake;
      globalThis.CORIUM_VIEW={...view,particles:false};const quiet=paint270();
      globalThis.CORIUM_VIEW={...view,quality:'low'};const low=paint270();
      globalThis.CORIUM_VIEW={...view,reduceMotion:true};const reduced=paint270();
      globalThis.CORIUM_VIEW=view;state.voyages=[null,null];
      state.carrierHP[1]=0;state.phase='ended';state.winner=0;
      const sinking=paint270(state.elapsed+.68).wake;
      const clear=paint270(state.elapsed+1.25).wake;
      return {brass,wake,quiet:quiet.wake,low:low.wake,reduced:reduced.wake,poses:reduced.poses,
        cases:quiet.props.spentBrass||0,sinking,clear}
    }""")
    print('carrier', width, data, flush=True)
    assert data['brass'] == 2, data
    assert data['wake'] > 0 and data['sinking'] > 0, data
    assert not any(data[k] for k in ('quiet', 'low', 'reduced', 'poses', 'cases', 'clear')), data
    assert not errors, errors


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
