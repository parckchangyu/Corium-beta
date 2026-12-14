"""Render all approved elite attacks and equipped skills in the built Three.js player.
Use disposable, isolated battle fixtures. Run after building the BETA player.
"""
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

site, out = [Path(p).resolve() for p in sys.argv[1:3]]
out.mkdir(parents=True, exist_ok=True)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(site)))
Thread(target=server.serve_forever, daemon=True).start()
errors = []
results = []
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),
            args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
        page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("CoriumThree.state().loadState==='ready'")
        page.locator('#homeStart').tap()
        button = page.locator('[data-stage="1"]')
        if button.is_visible():
            button.tap()
        page.locator('#go').tap()
        if page.locator('#cinemaSkip').is_visible():
            page.locator('#cinemaSkip').tap()
        page.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3")
        ids = page.evaluate("""()=>{
          state.pause=true;state.phase='action';state.events=[];state.troops=[];state.captains=[];
          state.obstacles=[];state.mines=[];state.fallen=[];state.boarders=[];state.site=[0,2];
          state.castQueue=[];state.ready=[false,false];state.skillCues=[];state.elapsed=30;
          window.paintFixture=()=>{TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);
            return CoriumThree.actorInfo().filter(r=>r.external&&r.visible)};
          return UNITS.map(u=>u.id);
        }""")
        assert len(set(ids)) == 80
        for start in range(0, 80, 5):
            group = ids[start:start+5]
            page.evaluate("""ids=>{
              shots.length=0;state.skillCues=[];state.teams[0]=UNITS.find(u=>u.id===ids[0]).faction;
              state.captains=ids.map((id,i)=>{
                const u=makeCaptain(id,0,i+1,5-i);
                u.entryAt=0;u.deployment=i+1;return u;
              });state.formationDirty=true;state.elapsed+=2;paintFixture()
            }""", group)
            page.wait_for_function('paintFixture().length===5', timeout=60000)
            for i in range(3):
                batch = page.evaluate("""()=>{
                  state.elapsed+=1;shots.length=0;
                  for(const u of state.captains){
                    const target={x:u.x+1,y:u.y,sx:u.x+1,sy:u.y,side:1};
                    animateStrike(u,target,false,target,'hit');
                  }
                  const rows=paintFixture();
                  return rows.map(a=>[a.id,a.motion,a.motionPolish?.variant,a.motionPolish?.signature]);
                }""")
                assert len(batch) == 5 and all(a[1] == 'attack' and a[2] and a[3] for a in batch), batch
                results.extend(batch)
            if start % 20 == 0:
                page.locator('canvas.corium-three-world').first.screenshot(path=out/f'{group[0]}-strike.png')
            page.evaluate("""()=>{
              shots.length=0;state.elapsed+=1;
              for(const u of state.captains)u.strike=null;
            }""")
            for slot in range(3):
                checks = page.evaluate("""slot=>{
                  state.elapsed+=1;
                  state.skillCues=state.captains.filter(u=>u.activeSkills[slot]).map(u=>{
                    const id=u.activeSkills[slot],s=SeasonActives.entries.get(id).rule;
                    const dst={x:u.x+(s.target==='self'?0:1),y:u.y};
                    const arrival=s.effect==='push'?{...dst,x:dst.x+1}:s.effect==='pull'?{...dst,x:dst.x-.5}:undefined;
                    return {id,effect:s.effect,side:0,phase:'release',caster:u.deployment,
                      src:{x:u.x,y:u.y},...dst,at:state.elapsed-.10,radius:s.radius,arrival};
                  });
                  const rows=paintFixture();
                  return state.skillCues.map(cue=>{
                    const unit=state.captains.find(u=>u.deployment===cue.caster);
                    const info=rows.find(a=>a.id===unit.id);
                    return [unit.id,cue.id,info?.motionPolish?.skillId,info?.motionPolish?.variant];
                  });
                }""", slot)
                assert all(a[1]==a[2] and a[3] for a in checks), checks
                results.extend(checks)
            print(group, len(results), flush=True)
        assert len(results) == 80*3+192
        assert len({(a[0],a[2]) for a in results if a[1]=='attack'}) == 240
        assert len({a[1] for a in results if a[1]!='attack'}) == 23
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
    (out/'performance.json').write_text(json.dumps(dict(errors=errors, results=results)))
