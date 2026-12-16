"""Check all skill objects on a disposable landscape player using real rules and a fixed pair of actors."""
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
        page.set_default_timeout(120000)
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
        page.evaluate("""()=>{
          state.pause=true;state.phase='action';state.events=[];state.troops=[];state.captains=[];
          state.obstacles=[];state.mines=[];state.fallen=[];state.boarders=[];state.site=[0,2];
          state.castQueue=[];state.ready=[false,false];state.skillCues=[];state.elapsed=30;
          window.frameAt=(d=0)=>{
            state.elapsed+=d;
            TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);
            return CoriumThree.state().skillObjects;
          };
          window.arrange=(id,side=0)=>{
            state.zones=[];state.skillCues=[];state.wallCells.clear();state.royalMarks=[];
            state.elapsed+=4;state.round=2;state.formationDirty=true;
            const {rule}=SeasonActives.entries.get(id),ally=rule.target==='ally';
            const u=makeCaptain('A01',side,2,4),target=makeCaptain('U01',ally?side:1-side,4,4);
            for(const actor of [u,target])actor.entryAt=0;
            state.captains=[u,target];shots.length=0;
            return {u,target,rule};
          };
          window.use=(id,side)=>{
            const {u,target,rule}=arrange(id,side);
            const tile={x:3,y:4};
            rule.apply(u,rule.target==='self'?u:['ally','enemy'].includes(rule.target)?target:tile,[]);
            return frameAt();
          };
          arrange('FA02');frameAt();
        }""")
        page.wait_for_function("frameAt()&&CoriumThree.actorInfo().filter(a=>a.external&&a.visible).length===2",timeout=120000)
        groups = dict(FA02='root', FB02='bomb', FU01='scanner', SU01='orbiter', FA01='petal',
                      FB01='link', FM01='mast', SM01='aegis', SM02='bell', SB01='motor',
                      SB02='mine', SA01='sprig', SA02='petal', FU02='mantlet', SU02='lift',
                      FM02='wing', C01='slab', C03='shock', C04='shock', C05='chain', C07='shell',
                      C08='fire', C09='feather')
        for key,shape in groups.items():
            frame=page.evaluate("""id=>{
              use(id,0);
              return frameAt(id==='SU01'?.94:id==='FA02'?.86:id==='FB02'?.23:.142);
            }""", key)
            print(key, frame, flush=True)
            assert frame.get(shape), (key,shape,frame)
            pixel = page.evaluate("CoriumThree.pixelLayerInfo()")
            fx = pixel['effects']
            assert fx['active'] and fx['depth'] and fx['ratio'] == pixel['ratio'] and fx['bands'] == 20, (key, pixel)
            results.append([key,frame])
            if key in ('FA02','FU01','FB02','SU01','SM02','C07'):
                page.locator('canvas.corium-three-world').first.screenshot(path=out/f'{key}.png',timeout=90000)
        flags=page.evaluate("""()=>{
          use('FA02',0);
          state.skillCues=[];state.round++;
          const wall=frameAt(8).root===5;
          state.round++;SeasonActives.expireRoundZones();
          const clear=!frameAt().root&&!state.wallCells.size;
          use('FB02',0);
          const hold=frameAt(.70).bomb===1;
          state.elapsed+=.11;SeasonActives.tickZones([]);
          const boom=frameAt(.1);
          const secret=Object.keys(use('SB02',1)).length===0&&!frameAt(.4).mine;
          state.captains[1].x=3;SeasonActives.tickZones([]);
          const trigger=!!frameAt(.13).flare;
          use('C07',0);state.captains[0].activeEffects.shield.strength=0;
          const absorb=!frameAt().shell;
          use('FU01',0);const expiry=!frameAt(4.1).scanner;
          return {wall,clear,hold,impact:!!boom.flare&&!boom.bomb,secret,trigger,absorb,expiry};
        }""")
        print(flags,flush=True)
        assert all(flags.values()), flags
        results.append(flags)
        # Two releases and an already revealed trap. Count the actual Three.js
        # instances on the same tick, changing only the actors' impact tiles.
        overlap=page.evaluate("""()=>{
          arrange('FB02');
          state.damageCues.clear();state.passiveCues=[];state.wings=[];
          const cast=(xs)=>{
            state.skillCues=xs.map((x,j)=>({x,y:4,id:['FB02','SU01','SB02'][j],
              side:j%2,at:state.elapsed-.145,phase:'impact',radius:j===2?0:1}));
            const {plasma,flare,ash}=frameAt();
            return {plasma,flare,ash};
          };
          return {apart:cast([1,4,6]),together:cast([4,4,4])};
        }""")
        for layer in ('plasma','flare','ash'):
            assert 0 < overlap['together'][layer] < overlap['apart'][layer], overlap
        print('Simultaneous impacts',overlap,flush=True)
        results.append(overlap)
        page.locator('canvas.corium-three-world').first.screenshot(path=out/'simultaneous.png',timeout=90000)
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
    (out/'skill-objects.json').write_text(json.dumps(dict(errors=errors,results=results)))
