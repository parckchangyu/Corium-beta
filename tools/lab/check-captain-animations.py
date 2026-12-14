"""Check captain signals and world attachments at fixed times on the 844 by 390 board.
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
        def open_field():
            browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),
                args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
            page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
            page.set_default_timeout(150000)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'")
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
            return browser, page, ids

        browser, page, ids = open_field()
        for i,(house,id,marks) in enumerate([('union','U09',[(.28,'reticle'),(1.66,'steelwing'),(2.09,'fire')]),
           ('black_comet','B08',[(.32,'breaker'),(.53,'freight')]),('astra','A05',[(.25,'arbor'),(.51,'rosette')]),('monarch','M01',[(.35,'diadem'),(3.2,'diadem')])]):
            page.evaluate("""([house,id,i])=>{
              state.phase='action';state.pause=true;state.round=CaptainOrders.unlock;state.teams=[house,'union'];state.squadIds=[[id],['U02']];
              state.elapsed=35+6*i;state.captains=[makeCaptain(id,0,2,3),makeCaptain('U02',1,4,3)];
              state.troops=[];state.corium=[1000,1000];state.winner=null;state.fallen=[];state.boarders=[];state.skillCues=[];
              state.castQueue=[];state.damageCues.clear();shots.length=0;state.mines=[[4,4],[2,5],[5,2]];state.formationDirty=true;
              state.tacticalStats=null;CaptainOrders.init();for(const u of state.captains)u.entryAt=0;
              paintFixture();
              window.gridSnapshot=()=>{
                const view=viewEnv();
                return Array.from({length:64},(_,n)=>{
                  const p=view.gridPoint(n%8,n>>3),cell=view.pick(p.x,p.y);
                  if(cell?.x!==n%8||cell?.y!==(n>>3))throw Error('Tile mismatch '+n);
                  return [p.x,p.y];
                });
              };
            }""",[house,id,i])
            page.wait_for_function("paintFixture().length===2",polling=240,timeout=35000)
            r=page.evaluate("""()=>{
              window.baseline=gridSnapshot();state.pause=false;const ok=CaptainOrders.issue(state.captains[0],{x:4,y:3});
              state.pause=true;window.release=state.elapsed;
              return {ok,cue:state.ultimateCues[0],id:state.captains[0].id}
            }""")
            print(r,flush=True)
            assert r['ok']
            for t,model in marks:
                d=page.evaluate("""t=>{
                  state.elapsed=release+t; CaptainOrders.tick();
                  const a=paintFixture();
                  if(JSON.stringify(gridSnapshot())!==JSON.stringify(baseline))throw Error('Captain order moved grid');
                  return {parts:CoriumThree.state().skillObjects,actors:a.map(w=>[w.side,w.motion,w.motionPolish?.accent]),amt:state.corium[1]}
                }""",t)
                print(id,t,d,flush=True)
                results.append([id,t,d])
                page.screenshot(path=out/f'{id}-{t}.png')
                fx = page.evaluate("CoriumThree.pixelLayerInfo().effects")
                assert fx['active'] and fx['depth'] and fx['bands'] == 20, (id, t, fx)
                if not d['parts'].get(model):errors.append(f'Missing {model} at {t}')
                if t<.4 and not any(k[2]=='command-'+id[0] for k in d['actors']):errors.append(f'Missing gesture {id}')
                if house=='union' and t<2:
                    assert d['parts']['reticle']==3 and not d['parts'].get('fire')
                    assert d['parts']['warningCell']==d['parts']['warningCorners']==3
                if house=='union' and t==1.66:
                    assert d['parts'].get('escort')==2
                    check=page.evaluate("""()=>{
                      const active=pointer.active;
                      try{
                        pointer.active=true;
                        state.elapsed+=.035;paintFixture();
                        const after=gridSnapshot();
                        return {count:after.length,held:JSON.stringify(after)===JSON.stringify(baseline)};
                      } finally {pointer.active=active}
                    }""")
                    print('Camera',check,flush=True)
                    assert check['count']==64 and check['held']
                if house=='monarch':
                    assert d['parts'].get('vane')==6
                if house=='astra' and t==.25:
                    assert d['parts'].get('bough')==2
                if house=='black_comet' and t==.32:
                    assert d['parts'].get('clampBand')==2
                if house=='union' and t>2:
                    assert not d['parts'].get('warningCell') and not d['parts'].get('warningCorners')
                    assert any(side==1 and motion=='death' for side,motion,_ in d['actors'])
                if house=='black_comet':
                    assert d['amt']==750
                if house=='astra':
                    assert any(side==1 and motion=='retreat' and accent=='recall' for side,motion,accent in d['actors'])
            if house=='monarch':
                assert page.evaluate("""()=>{state.round=CaptainOrders.unlock+3;CaptainOrders.newRound();paintFixture();return !CoriumThree.state().skillObjects.diadem}""")
        browser.close()
        print('End',errors,flush=True)
        assert not errors
finally:
    (out/'result.json').write_text(json.dumps(results))
    server.shutdown()
