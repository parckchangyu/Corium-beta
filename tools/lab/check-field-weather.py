"""Living battlefield regression. Use an isolated, built Three.js player."""
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root, output = (Path(p).resolve() for p in sys.argv[1:3])
output.mkdir(exist_ok=True, parents=True)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
errors, report = [], {}
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),
            args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
        page = browser.new_page(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda line: errors.append(line.text) if line.type == 'error' else None)
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'", timeout=85000)
        page.locator('#homeStart').tap()
        button = page.locator('[data-stage="1"]')
        if button.is_visible():
            button.tap()
        page.locator('#go').tap()
        if page.locator('#cinemaSkip').is_visible():
            page.locator('#cinemaSkip').tap()
        page.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3", timeout=60000)
        page.evaluate("""()=>{
          Object.assign(state,{pause:true,phase:'action',round:11,elapsed:30,site:[0,2],
            captains:[],troops:[],mines:[[3,3],[1,4],[5,2]],obstacles:[],teams:['union','black_comet'],
            skillCues:[],ultimateCues:[],fallen:[],castQueue:[],ready:[false,false],formationDirty:true});
          state.carrierHP=[.21*state.carrierMaxHP,.47*state.carrierMaxHP];
          state.captains=[makeCaptain('U03',0,3,4),makeCaptain('B08',1,4,4)];
          for(const u of state.captains)u.entryAt=0;
          window.sampleField=(t,area=1)=>{
            state.elapsed=t;
            TerritosWorld.render(c,W,H,state,area,cam,t,false,DPR);
            const s=CoriumThree.state();
            if(s.mode!=='three')throw Error(s.reason);
            return {weather:s.weather,draws:s.drawCalls,actors:CoriumThree.actorInfo().filter(u=>u.visible)
              .map(u=>[u.id,u.motionPolish?.cross,u.motionPolish?.recovery])}
          };
          sampleField(30);
        }""")
        page.wait_for_function("sampleField(30).actors.length===2", timeout=60000)
        report['exchange'] = page.evaluate("""()=>{
          const [a,b]=state.captains;
          for(const [u,v] of [[a,b],[b,a]])u.strike={at:30,duration:.31,sx:u.x,sy:u.y,tx:v.x,ty:v.y,melee:true,result:'hit'};
          return sampleField(30.095);
        }""")
        values = [row[1] for row in report['exchange']['actors']]
        assert values[0] and values[0] == -values[1], report
        page.screenshot(path=output/'exchange.png')
        for result in ['blocked', 'evade', 'miss']:
            info = page.evaluate("""kind=>{
              const [a,b]=state.captains;
              a.order={kind:'attack',to:{x:b.x,y:b.y}};
              state.elapsed+=1;
              tacticalFeedback(a,kind,b);
              return sampleField(state.elapsed+.12);
            }""", result)
            assert info['actors'][0][2] == result, info
            report[result] = info
        page.evaluate("""()=>{
          state.ultimateCues=[{at:34,side:0,faction:'union',owner:'U03',x:3,y:4,
            tiles:[{x:4,y:3},{x:4,y:2},{x:5,y:3}]}];
        }""")
        assert page.evaluate('sampleField(35.8).weather.history') == 0
        report['aftermath'] = page.evaluate("sampleField(36.8)")
        assert report['aftermath']['weather']['history'] == 3
        assert page.evaluate("sampleField(36.8)") == report['aftermath']
        page.screenshot(path=output/'wear.png')
        page.evaluate("""()=>{
          state.ultimateCues=[];
          state.skillCues=[{id:'C03',side:0,phase:'release',at:36.9,effect:'dash',
            caster:state.captains[0].deployment,src:{x:3,y:6},x:3,y:4}];
        }""")
        assert page.evaluate("sampleField(37.14).weather.history") == 4
        page.evaluate("state.skillCues=[]")
        for rounds in [1, 2, 3]:
            info = page.evaluate("k=>{state.round=11+k;return sampleField(37.5+k)}", rounds)
            assert info['weather']['history'] == (4 if rounds < 3 else 0), info
            page.screenshot(path=output/f'round-{rounds}.png')
        page.set_viewport_size({'width': 667, 'height': 308})
        page.evaluate("CORIUM_VIEW.quality='low'")
        for area in [1, 6, 11, 16]:
            info = page.evaluate("n=>sampleField(41+n/10,n)", area)
            assert 0 < info['weather']['air'] <= 23, info
            report[f'area-{area}'] = info
            page.wait_for_timeout(400)
            page.evaluate("n=>sampleField(41.02+n/10,n)", area)
            page.screenshot(path=output/f'area-{area}.png')
        page.evaluate("CORIUM_VIEW.reduceMotion=true")
        reduced = page.evaluate("sampleField(44)")
        assert reduced['weather']['ground'] == reduced['weather']['air'] == 0, reduced
        report['reduced'] = reduced
        page.evaluate("CORIUM_VIEW.reduceMotion=false;CORIUM_VIEW.particles=false")
        assert page.evaluate("sampleField(45).weather.air") == 0
        browser.close()
        assert not errors, errors
finally:
    server.shutdown()
    (output/'weather.json').write_text(json.dumps(dict(report, errors=errors), ensure_ascii=False, indent=2))
