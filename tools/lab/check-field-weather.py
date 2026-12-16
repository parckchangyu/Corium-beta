"""Living battlefield regression. Use an isolated, built Three.js player."""
import json
import math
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
          Object.assign(state,{pause:true,phase:'action',round:11,elapsed:29,site:[0,2],
            captains:[],troops:[],mines:[[3,3],[1,4],[5,2]],obstacles:[],teams:['union','black_comet'],
            skillCues:[],ultimateCues:[],fallen:[],castQueue:[],ready:[false,false],formationDirty:true});
          state.carrierHP=[.21*state.carrierMaxHP,.47*state.carrierMaxHP];
          state.captains=[makeCaptain('U03',0,3,4),makeCaptain('B08',1,4,4)];
          for(const u of state.captains)u.entryAt=28;
          window.sampleField=(t,area=1)=>{
            state.elapsed=t;
            TerritosWorld.render(c,W,H,state,area,cam,t,false,DPR);
            const s=CoriumThree.state();
            if(s.mode!=='three')throw Error(s.reason);
            return {weather:s.weather,draws:s.drawCalls,actors:CoriumThree.actorInfo().filter(u=>u.visible)
              .map(u=>[u.id,u.motionPolish?.cross,u.motionPolish?.recovery])}
          };
          sampleField(29);
        }""")
        page.wait_for_function("sampleField(29).actors.length===2", timeout=60000)
        # A miss on the first command releases the launch heading. A skill
        # during the same recovery must turn toward its own target.
        report['recoveryAim'] = page.evaluate("""()=>{
          const [a,b]=state.captains, read=()=>CoriumThree.actorInfo().find(r=>r.id===a.id);
          const locked=read().launchReleased===false;
          a.order={kind:'attack',to:{x:a.x,y:a.y+1}};
          tacticalFeedback(a,'miss',a.order.to);
          sampleField(29.06);
          const miss=read();
          const cue={id:'C01',effect:'damage',side:a.side,x:b.x,y:b.y,src:{x:a.x,y:a.y},radius:0};
          state.castQueue=[{unit:a,id:cue.id,target:b,at:29.27}];
          state.skillCues=[{...cue,phase:'cast',at:29.07}];
          sampleField(29.15);
          const cast=read();
          state.castQueue=[];
          state.skillCues=[{...cue,phase:'release',at:29.27,caster:a.deployment}];
          sampleField(29.29);
          const release=read();
          a.order=null;state.skillCues=[];
          return {locked,unlocked:miss.launchReleased,miss:miss.yaw,cast:cast.yaw,release:release.yaw};
        }""")
        aim = report['recoveryAim']
        assert aim['locked'] and aim['unlocked'] and abs(aim['miss']) < 1e-6, aim
        assert all(abs(aim[phase]-math.pi/2) < 1e-6 for phase in ('cast', 'release')), aim
        report['exchange'] = page.evaluate("""()=>{
          const [a,b]=state.captains;
          for(const [u,v] of [[a,b],[b,a]])u.strike={at:30,duration:.31,sx:u.x,sy:u.y,tx:v.x,ty:v.y,melee:true,result:'hit'};
          return sampleField(30.095);
        }""")
        values = [row[1] for row in report['exchange']['actors']]
        assert values[0] and values[0] == -values[1], report
        page.screenshot(path=output/'exchange.png')
        # Counting submitted quads misses an air layer hidden behind the hull.
        # Compare the same rendered frame with and without critical damage.
        report['hullFirePixels'] = page.evaluate("""()=>{
          const world=c.previousElementSibling, surface=document.createElement('canvas');
          surface.width=W;surface.height=H;
          const ctx=surface.getContext('2d',{willReadFrequently:true});
          const capture=hp=>{
            state.carrierHP[0]=hp;
            sampleField(30.095);
            ctx.drawImage(world,0,0,W,H);
            return ctx.getImageData(0,0,W,H).data;
          };
          const hp=state.carrierHP[0],before=capture(state.carrierMaxHP),after=capture(hp);
          let lit=0;
          for(let j=0;j<before.length;j+=4){
            if(after[j]-before[j]>60 && after[j]-after[j+2]>50)lit++;
          }
          return lit;
        }""")
        assert report['hullFirePixels'] > 0, report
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
            # The menu reads stage, while even a paused game repaints from
            # state.stageId. Keep both on this area until its textures load.
            page.evaluate("""n=>{
              stage=state.stageId=n;
              $('fieldName').textContent=missionTitle(stage);
              updateHUD();
              sampleField(41+n/10,n);
            }""", area)
            page.wait_for_function("""n=>{
              const s=CoriumThree.state();
              return s.stage===n && (n===1 ? s.nativeTriangles>0 :
                s.region?.key===sectorFor(n).terrain && s.region.ready);
            }""", arg=area, timeout=60000)
            info = page.evaluate("n=>sampleField(41.02+n/10,n)", area)
            assert 0 < info['weather']['air'] <= 23, info
            report[f'area-{area}'] = info
            page.screenshot(path=output/f'area-{area}.png')
            assert page.evaluate("CoriumThree.state().stage") == area
        page.evaluate("stage=state.stageId=1;CORIUM_VIEW.reduceMotion=true")
        reduced = page.evaluate("sampleField(44)")
        assert reduced['weather']['ground'] == reduced['weather']['air'] == 0, reduced
        report['reduced'] = reduced
        page.evaluate("CORIUM_VIEW.reduceMotion=false;CORIUM_VIEW.particles=false")
        assert page.evaluate("sampleField(45).weather.air") == 0
        # Both last walked east. Once at rest they face one another. A local
        # order can override that direction. A hidden order cannot. A visible
        # strike takes priority until the attacker has recovered.
        for reduce in [False, True]:
            turns = page.evaluate("""reduced=>{
              CORIUM_VIEW.reduceMotion=reduced;
              const [ally,enemy]=state.captains, start=reduced?51:46;
              const read=dt=>{
                sampleField(start+dt);
                const actors=CoriumThree.actorInfo();
                return [ally,enemy].map(u=>actors.find(r=>r.id===u.id&&r.visible).yaw);
              };
              const plan=(u,dy)=>({kind:'attack',to:{x:u.x,y:u.y+dy}});
              Object.assign(state,{phase:'command',skillCues:[],castQueue:[],troops:[]});
              for(const [i,u] of [ally,enemy].entries()){
                Object.assign(u,{x:3+i,y:4,sx:2+i,sy:4,order:null,strike:null,impact:null,commands:[],
                  actionIndex:0,locomotion:null,stepAt:start-.8,stepDuration:.3});
              }
              read(0);
              const idle=read(.38);
              ally.order=plan(ally,1);enemy.order=plan(enemy,1);
              const begin=read(.39),mid=read(.46),paused=read(.46),queued=read(.60);
              ally.order=null;enemy.order=plan(enemy,-1);
              const cancel=read(.61),returning=read(.68),retarget=read(.93);
              state.phase='action';
              enemy.order=plan(enemy,1);
              const waiting=read(.95);
              enemy.strike={at:start+1,sx:enemy.x,sy:enemy.y,tx:enemy.x,ty:enemy.y+1,duration:.31,result:'hit'};
              const hit=read(1),held=read(1.22),recover=read(1.56),settle=read(1.93);
              state.phase='command';state.round++;enemy.order=null;
              const next=read(2),repeat=read(2);
              return {idle,begin,mid,paused,queued,cancel,returning,retarget,waiting,hit,held,recover,settle,next,repeat};
            }""", reduce)
            east = math.pi/2
            assert turns['mid'] == turns['paused'] and turns['next'] == turns['repeat'], turns
            for name, pair in turns.items():
                if not reduce and name in ['mid', 'paused', 'returning']:
                    assert 0 < pair[0] < east and abs(pair[1]+east) < 1e-6, turns
                    continue
                aimed = name == 'queued' or (name in ['begin', 'mid', 'paused'] if reduce else name == 'cancel')
                attacking = name in ['hit', 'held'] or (name == 'recover' and not reduce)
                expected = [0 if aimed else east, 0 if attacking else -east]
                assert all(abs(a-b) < 1e-6 for a, b in zip(pair, expected)), (reduce, name, turns)
            report['facingReduced' if reduce else 'facing'] = turns
        # A shield fired late in a step still has a release cue when its
        # caster walks on. That cue's origin is not a target behind the unit.
        shield = page.evaluate("""()=>{
          CORIUM_VIEW.reduceMotion=false;
          state.phase='action';
          const a=state.captains[0],read=t=>{
            sampleField(t);
            const r=CoriumThree.actorInfo().find(r=>r.id===a.id&&r.visible);
            return [r.yaw,r.motion,r.motionPolish.clip];
          };
          const step=(at,y,index)=>Object.assign(a,{sx:a.x,sy:y-1,y,stepAt:at,stepDuration:.3,
            locomotion:{at,index,entry:index>0,exit:index===0}});
          step(54,5,0);
          read(54.18);
          state.skillCues=[{id:'C07',effect:'shield',side:a.side,phase:'release',caster:a.deployment,
            at:54.24,x:a.x,y:a.y,src:{x:a.x,y:a.y}}];
          const first=read(54.26);
          step(54.3,6,1);
          return [first,read(54.35),read(54.48),read(54.58)];
        }""")
        assert all(abs(yaw) < 1e-6 and name == 'skill' and clip == 'walk'
                   for yaw, name, clip in shield), shield
        report['movingShield'] = shield
        browser.close()
        assert not errors, errors
finally:
    server.shutdown()
    (output/'weather.json').write_text(json.dumps(dict(report, errors=errors), ensure_ascii=False, indent=2))
