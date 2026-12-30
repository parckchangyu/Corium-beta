"""Exercise actual roster gestures and Unity joint playback on an assembled site.

    CORIUM_CHROMIUM=/tmp/chromium python3 tools/unity-delivery/ingress-live.py SITE

Pass --frames DIR to save the rendered checkpoints. Old players that accept
camera coordinates but only show idle bones must fail this check.
"""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from itertools import combinations
import json
import math
import os
from pathlib import Path
import re
import runpy
from threading import Thread

from playwright.sync_api import sync_playwright


gestures = runpy.run_path(str(Path(__file__).with_name('check-gestures.py')))
STAGES = {'union': 1, 'black_comet': 6, 'astra': 11, 'monarch': 16}
TIMES = (0, .16, .32, .48, .62, .72, .83, .92, .98, 1.02, 1.08, 1.13, 1.19, 1.32, 1.56)

START = """([home,number])=>{
  stage=number;mute=true;
  globalThis.CoriumInspectJoints=true;
  globalThis.CORIUM_VIEW.quality='low';
  startBase({mode:'arena',test:true,sites:[0,2],campaignDifficulty:false,environmentSeed:343,
    openingFunds:[4000,4000],enemyDeck:SQUAD_STARTERS[home==='astra'?'monarch':'astra'].slice()},stage,
    {deck:SQUAD_STARTERS[home].slice(),prefFaction:home});
  BattleCinema.finish();
  BattleFrameClock.advance=()=>0;
  state.ready[1]=true;state.left=30;
  hidePanels();updateHUD();
}"""

# Hold the simulation edge, then sample only the presentation clock. Keep
# Unity's update, interpolation, rig loading and input handlers unmodified.
ARM = """()=>{
  scenePaintDue=()=>false;
  window.checkpoint=0;
  const original=CoriumStage.poses;
  CoriumStage.poses=(i,e,v,t)=>original(i,e,v,t,checkpoint);
}"""

TARGET = """()=>{
  const mark=border(state.site[0]).find(t=>deploymentCell(0,t));
  const p=viewEnv().plane(mark.x,mark.y),box=c.getBoundingClientRect();
  return {x:p.x+box.x,y:p.y+box.y,mark};
}"""

PAINT = """age=>{
  window.checkpoint=age;
  window.previousSample=document.getElementById('corium-match').contentWindow.coriumRigMeta;
  TerritosWorld.render(c,W,H,state,stage,cam,state.elapsed,false,DPR);
}"""

SAMPLE = """()=>{
  const w=document.getElementById('corium-match').contentWindow;
  if(!w?.coriumRigMeta||previousSample===w.coriumRigMeta||w.coriumExpected!==w.coriumLoaded)return;
  const frame=JSON.parse(w.CoriumGame.Snapshot()),u=state.captains.find(u=>!u.side);
  const pose=frame.camera.poses.find(p=>p.member===-1&&!p.side&&p.serial===u.deployment);
  const actor=frame.actors.find(a=>a.id===u.id&&!a.side);
  const native=w.coriumRigMeta[u.id];
  if(!pose||!native||native.serial!==pose.serial||Math.hypot(native.x-pose.x,native.y-pose.y)>.001||
      Math.abs((native.yaw-pose.yaw+540)%360-180)>.01)return;
  const hud=CoriumStage.unitHud(u),e=viewEnv();
  const lift=(e.point(pose.x,pose.y).y-hud.bar.y)/e.scale-(u.faction==='astra'?52:45);
  return {age:checkpoint,id:u.id,side:u.side,phase:state.phase,time:state.elapsed,position:[u.x,u.y],
    awaitLaunch:!!u.awaitLaunch,motion:actor.motion,pose,native,hudAlpha:hud.ingressAlpha,
    barHeight:lift,rig:Object.values(w.coriumRigSample[u.id])};
}"""


def excursion(samples, group):
    degrees = 0.0
    for first, second in combinations(samples, 2):
        for i in group:
            a = first['rig'][4*i:4*i+4]
            b = second['rig'][4*i:4*i+4]
            dot = abs(sum(x*y for x, y in zip(a, b)))
            degrees = max(degrees, 2*math.degrees(math.acos(min(1, dot))))
    return round(degrees, 1)


def verify(rows, mark):
    command, ready = rows[:-1], rows[-1]
    unit = rows[0]['id']
    for row in rows:
        assert row['id'] == unit and row['time'] == rows[0]['time'], row
        assert row['position'] == [mark['x'], mark['y']], row
        assert len(row['rig']) == 63 and all(map(math.isfinite, row['rig'])), row
        assert abs(row['barHeight'] - row['pose']['lift']*math.sqrt(2*(42**2-23**2))) < .12, row
    assert all(r['phase']=='command' and r['awaitLaunch'] for r in command)
    assert command[0]['hudAlpha'] == 0 and command[-1]['hudAlpha'] == 1
    assert max(r['pose']['lift'] for r in command) > .25
    assert ready['phase']=='action' and not ready['awaitLaunch']
    for row in [command[-1], ready]:
        assert row['pose']['ingress'] == -1 and row['pose']['lift'] == 0
        assert row['motion']!='deploy' and row['hudAlpha']==1
    moving = [r for r in command if r['pose']['ingress']>0]
    assert len(moving)>=8 and all(r['motion']=='deploy' for r in moving), unit
    assert moving[0]['pose']['shellRelease']==0 and moving[-1]['pose']['shellRelease']>.95
    arms, legs = excursion(moving, range(3,9)), excursion(moving, range(9,15))
    assert arms>9 and legs>8, f'{unit} stayed idle in flight: arms {arms}°, legs {legs}°'
    print(f'{unit}  arms {arms}°  legs {legs}°  grounded before ready', flush=True)


def exercise(page, origin, faction, captures):
    page.goto(origin, wait_until='domcontentloaded')
    page.wait_for_function(gestures['READY'], timeout=90000)
    page.evaluate(START, [faction, STAGES[faction]])
    page.wait_for_function(gestures['SYNC'], arg=True, timeout=120000)
    page.evaluate(ARM)
    page.locator('button[aria-label^="아군 빈 출격 슬롯"]').first.click()
    card = page.locator('#tags [data-deploy]').first
    card.hover()
    bounds = card.bounding_box()
    target = page.evaluate(TARGET)
    page.mouse.move(bounds['x']+bounds['width']/2, bounds['y']+bounds['height']/2)
    page.mouse.down()
    page.mouse.move(target['x'], target['y'], steps=5)
    page.mouse.up()
    assert page.evaluate('()=>state.captains.some(u=>!u.side&&u.awaitLaunch)'), faction
    rows = []
    for age in (*TIMES, 1.72):
        if age > TIMES[-1]:
            page.locator('#readyBtn').click()
        page.evaluate(PAINT, age)
        sample = page.wait_for_function(SAMPLE, timeout=30000)
        rows.append(sample.json_value())
        sample.dispose()
        if captures:
            page.screenshot(path=captures/f'{faction}-{age:04.2f}.png')
    if captures:
        (captures/f'{faction}.json').write_text(json.dumps(rows), encoding='utf-8')
    verify(rows, target['mark'])


def run(site, captures, factions):
    if captures:
        captures.mkdir(parents=True, exist_ok=True)
    serve = partial(gestures['Files'], directory=str(site))
    with ThreadingHTTPServer(('127.0.0.1',0), serve) as http, sync_playwright() as pw:
        http.handle_error = lambda *_: None
        thread = Thread(target=http.serve_forever, daemon=True)
        thread.start()
        origin = f'http://127.0.0.1:{http.server_port}/'
        errors = []
        browser = pw.chromium.launch(executable_path=os.environ.get('CORIUM_CHROMIUM'),
            args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
                  '--disable-gpu-watchdog','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        try:
            for faction in factions:
                page = browser.new_page(viewport=dict(width=844,height=390), has_touch=True,
                                        is_mobile=True, locale='ko-KR', service_workers='block')
                page.route(re.compile('^(?!'+re.escape(origin)+'|data:|blob:).*'), lambda r:r.abort())
                page.route_web_socket(re.compile('.*'), lambda ws:ws.close(code=1008))
                page.on('pageerror', lambda e:errors.append(str(e)[:300]))
                exercise(page, origin, faction, captures)
                assert not errors, errors
                page.close()
        finally:
            browser.close()
            http.shutdown()
            thread.join()


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', type=Path)
    parser.add_argument('--frames', type=Path)
    parser.add_argument('--faction', choices=STAGES)
    args = parser.parse_args()
    run(args.site.resolve(), args.frames, [args.faction] if args.faction else STAGES)
