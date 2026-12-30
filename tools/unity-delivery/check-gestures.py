"""Trusted mobile input on the staged account player. No account or network required.
Run python3 tools/unity-delivery/check-gestures.py /path/to/assembled-site
Set CORIUM_CHROMIUM to a local executable. A Unity release must actually present
the Unity frame. Silent compatibility fallback fails this test.
"""
import argparse
import json
import math
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from threading import Thread

from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm'}

    def log_message(self, *args):
        pass


# The active parent owns CSS input. The child uses the same name as a
# boolean flag, so always resolve methods against the top-level page.
READY = """()=>{
  const renderer=globalThis.CoriumStage??globalThis.CoriumThree;
  return renderer?.state()?.loadState==='ready'&&!document.querySelector('#coriumBoot');
}"""

SETUP = """number=>{
  stage=number;
  mute=true;
  // Suppress only redundant intermediate software-GPU paints. Input and
  // simulation run normally. Each checkpoint waits for a fresh real draw.
  if(!window.renderGate){
    const due=scenePaintDue;
    window.renderGate={pending:true};
    scenePaintDue=(now,rate)=>renderGate.pending && due(now,rate);
  }
  renderGate.pending=true;
  globalThis.CORIUM_VIEW.quality='low';
  startBase({mode:'arena',test:true,sites:[0,2],campaignDifficulty:false,environmentSeed:343,
    openingFunds:[4000,4000],enemyDeck:SQUAD_STARTERS.astra.slice()},stage,
    {deck:SQUAD_STARTERS.union.slice(),prefFaction:'union'});
  BattleCinema.finish();
  // Keep the actual game and painter running. Leave enough time for software
  // WebGL and the slowest device to finish a gesture before combat starts.
  state.ready[1]=true;state.left=5000;
  if(!deployElite(0,state.hand[0],{x:4,y:9}))throw Error('Fixture deployment failed');
  hidePanels();
  if(!window.touchLog){
    window.touchLog=[];
    for(const name of ['pointerdown','pointermove','pointerup','pointercancel'])
      c.addEventListener(name,e=>{
        const t=localPoint(e.offsetX,e.offsetY);
        touchLog.push({name,x:t.x,y:t.y,id:e.pointerId,trusted:e.isTrusted&&e.pointerType==='touch'});
      },{capture:true,passive:true});
  }
  touchLog.length=0;
}"""

# Compare against the renderer after a paint, not just against the environment
# recomputed by the input handlers. The projection is in CSS pixels.
SYNC = """unity=>{
  const renderer=globalThis.CoriumStage??globalThis.CoriumThree;
  const painted=renderer.state();
  if(!state||painted.stage!==state.stageId||painted.frames<1||!viewEnv().master||!W||!H||
     W!==c.clientWidth||H!==c.clientHeight||LandscapeGate.blocked())return false;
  const e=viewEnv(),a=e.plane(3,7),b=renderer.projected(3,7,0);
  if(!b||Math.hypot(a.x-b.x,a.y-b.y)>.05)return false;
  const el=document.getElementById('corium-match');
  if(!unity)return !el;
  if(!el||document.documentElement.dataset.coriumStage!=='unity')return false;
  const w=el.contentWindow,css=getComputedStyle(el);
  if(!w?.CoriumStage||w.coriumStageFailed||w.coriumView!=='battle'||!w.coriumLoaded||w.coriumLoaded!==w.coriumExpected||
      css.opacity!=='1'||css.pointerEvents!=='none')return false;
  const p=el.getBoundingClientRect(),r=c.getBoundingClientRect();
  if(['x','y','width','height'].some(k=>Math.abs(p[k]-r[k])>.5))throw Error('Unity frame misaligned');
  const frame=JSON.parse(w.CoriumGame.Snapshot()),lens=CoriumStageCamera(e,W,H);
  if(w.document.querySelector('meta[name="corium-native"]')&&!globalThis.CoriumStage)
    throw Error('Native player has no Unity field adapter');
  return frame.stage===state.stageId&&frame.boardSize===e.boardSize&&frame.camera&&
     ['turn','x','y','width','height'].every(k=>Math.abs(lens[k]-frame.camera[k])<.0001);
}"""

INSPECT = """()=>{
  const renderer=globalThis.CoriumStage??globalThis.CoriumThree;
  const e=viewEnv(),n=e.boardSize,r=c.getBoundingClientRect(),g=renderer.gridInfo();
  // The native adapter returns the CSS plane directly. Independently
  // reconstruct Battlefield.Pose from the camera received by Unity.
  const child=document.getElementById('corium-match')?.contentWindow;
  const lens=child?JSON.parse(child.CoriumGame.Snapshot()).camera:null;
  if(child&&!lens)throw Error('No painted camera');
  const angle=Math.PI/4-(lens?.turn||0)*Math.PI/2,mid=(n-1)/2;
  const cs=Math.cos(angle),sn=Math.sin(angle);
  const project=(x,y)=>({
    x:W*(lens.x+((x-mid)*cs-(y-mid)*sn)/lens.width),
    y:H*(lens.y+((x-mid)*sn+(y-mid)*cs)*(23/42)/lens.height)
  });
  if(n!==10||g?.overlaySegments!==2*(n+1))throw Error('Missing straight overlay');
  let err=0,count=0,visible=0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const p=e.plane(x,y),drawn=renderer.projected(x,y,0);
    err=Math.max(err,Math.hypot(p.x-drawn.x,p.y-drawn.y));
    if(document.elementFromPoint(p.x+r.left,p.y+r.top)===c)visible++;
    for(const [u,v] of [[0,0],[-.43,.38],[.43,-.38]]){
      const q=e.gridPoint(x+u,y+v),flat=e.plane(x+u,y+v),hit=localPoint(q.x,q.y);
      err=Math.max(err,Math.hypot(q.x-flat.x,q.y-flat.y));
      if(lens){
        const target=project(x+u,y+v);
        err=Math.max(err,Math.hypot(q.x-target.x,q.y-target.y));
      }
      if(hit.x!==x||hit.y!==y)throw Error('Wrong cell '+[x,y]+' -> '+[hit.x,hit.y]);
      count++;
    }
  }
  return {w:W,h:H,zoom:currentZoom(),dx:cam.dx,dy:cam.dy,orbit:cam.orbit||0,err,count,visible,
          pivot:e.gridPoint(4,4),left:r.left,top:r.top,pageScale:visualViewport.scale,
          touched:touchLog.length,busy:CoriumFieldBusy(),selected:selection?.id??null};
}"""


def exercise(page, session, size, stage, unity):
    page.set_viewport_size(dict(zip(('width', 'height'), size)))
    page.evaluate(SETUP, stage)
    total, maximum = 0, 0

    def inspect(label):
        nonlocal total, maximum
        page.evaluate('renderGate.pending=true')
        page.wait_for_function(SYNC, arg=unity, polling=120, timeout=145000 if not total else 30000)
        # A synchronized Unity frame can still be under the launch cover
        # until the next animation frame. Test real hit targets once exposed.
        page.wait_for_function("()=>document.getElementById('coriumEntry').hidden", timeout=12000)
        if unity:
            assert page.evaluate("!!document.getElementById('corium-match').contentWindow.coriumBedReady")
        page.evaluate("renderGate.pending=false")
        row = page.evaluate(INSPECT)
        assert row['err'] < .05 and row['visible'] > 10, row
        if not total:
            assert row['visible'] == 100, ('HUD overlaps the initial field', size, row)
        assert row['pageScale'] == 1 and not row['busy'] and not row['selected'], row
        total += row['count']
        maximum = max(maximum, row['err'])
        print(size, label, {k: round(row[k], 3) for k in ('zoom', 'dx', 'dy', 'orbit', 'visible')}, flush=True)
        return row

    initial = inspect('initial')
    cx = initial['left'] + initial['pivot']['x']
    cy = initial['top'] + initial['pivot']['y']
    radius = 45

    def touch(kind, coords=()):
        points = [dict(x=x, y=y, id=i+1) for i, (x, y) in enumerate(coords)]
        session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=points))

    def stroke(start, finish, cancel=False):
        assert page.evaluate('ps=>ps.every(([x,y])=>document.elementFromPoint(x,y)===c)', start), start
        touch('touchStart', start)
        for i in range(1, 6):
            touch('touchMove', [(a+(x-a)*i/5, b+(y-b)*i/5)
                               for (a,b),(x,y) in zip(start, finish)])
        touch('touchCancel' if cancel else 'touchEnd')

    def pair(dx, dy):
        return [(cx-dx, cy-dy), (cx+dx, cy+dy)]

    def pivot(row):
        assert math.hypot(row['pivot']['x']+row['left']-cx, row['pivot']['y']+row['top']-cy) < 2, row

    stroke(pair(radius, 0), pair(72, 0))
    zoomed = inspect('pinch out')
    assert abs(zoomed['zoom']/initial['zoom']-1.6) < .02, zoomed
    pivot(zoomed)
    stroke(pair(radius, 0), pair(36, 27))
    rotated = inspect('twist')
    turn = -math.atan2(27,36)/(math.pi/2)
    assert abs(rotated['orbit']-turn) < .01 and abs(rotated['zoom']-zoomed['zoom']) < .025, rotated
    pivot(rotated)
    stroke([(cx, cy)], [(cx+42, cy-19)])
    dragged = inspect('one finger drag')
    assert abs(dragged['dx']-rotated['dx']-42)<2 and abs(dragged['dy']-rotated['dy']+19)<2, dragged
    assert abs(dragged['orbit']-turn)<.01, dragged
    stroke(pair(radius, 0), [(x-27,y+14) for x,y in pair(radius,0)], cancel=True)
    shifted = inspect('two finger drag and cancel')
    assert abs(shifted['dx']-dragged['dx']+27)<2 and abs(shifted['dy']-dragged['dy']-14)<2, shifted
    stroke(pair(76,0),pair(27,0))
    reset = inspect('pinch in')
    assert abs(reset['zoom']-initial['zoom'])<.01 and reset['dx']==reset['dy']==0, reset
    assert abs(reset['orbit']-turn)<.01, reset
    events=page.evaluate('touchLog')
    assert all(event['trusted'] for event in events)
    assert sum(event['name']=='pointerdown' for event in events)==9
    assert sum(event['name']=='pointercancel' for event in events)==2
    assert page.evaluate("!state.captains[0].commands?.length&&!popup&&!selectedTag")
    # Actual post-rotation touches, followed by a game order to a neighbouring cell.
    def tap_tile(x,y):
        point = page.evaluate("""([x,y])=>{
            const p=viewEnv().gridPoint(x,y),r=c.getBoundingClientRect();
            if(document.elementFromPoint(p.x+r.left,p.y+r.top)!==c)throw Error('Tile obscured '+[x,y]);
            return [p.x+r.left,p.y+r.top];
        }""", [x,y])
        page.touchscreen.tap(*point)
        hit=page.evaluate('touchLog.at(-1)')
        assert (hit['x'],hit['y'],hit['name'],hit['trusted'])==(x,y,'pointerup',True), hit

    page.evaluate("renderGate.pending=true")
    tap_tile(4,9)
    page.locator('#modal [data-mode=move]').tap(timeout=10000)
    page.wait_for_function("selection?.mode==='move'")
    tap_tile(4,8)
    page.wait_for_function("state.captains[0].route?.at(-1)?.x===4 && state.captains[0].route.at(-1).y===8", timeout=5000)
    print(f'{size}: {total} inverse checks, largest projection error {maximum:.6f} CSS px, move (4,9) -> (4,8) OK', flush=True)


def check_entry(page):
    """Exercise the real recovery modal with a slow field, failure and retry."""
    page.set_viewport_size(dict(width=874,height=402))
    page.evaluate("""()=>{
        window.fieldStatus='loading';
        const adapter=window.CoriumStage?'CoriumStage':'CoriumThree';
        window[adapter]={...window[adapter],fieldAvailability:()=>fieldStatus,
           retryField:()=>{window.fieldStatus='loading'}};
    }""")
    page.evaluate(SETUP,1)
    modal=page.locator('dialog.fieldRecovery[open]')
    modal.locator('.fieldLoading').wait_for(state='attached')
    modal.focus()
    for width,height in [(874,402),(568,320)]:
        page.set_viewport_size(dict(width=width,height=height))
        shell=modal.evaluate("""d=>{
            const s=getComputedStyle(d);
            return [d.matches(':modal'),!document.querySelector('#coriumEntry').hidden,
                    d.getBoundingClientRect().height,s.outlineStyle,s.backgroundImage,
                    s.boxShadow,s.backdropFilter,getComputedStyle(d,'::backdrop').backgroundColor];
        }""")
        assert shell==[True,True,0,'none','none','none','none','rgba(0, 0, 0, 0)'],shell
    page.evaluate("window.fieldStatus='failed'")
    retry=modal.get_by_role('button',name='다시 시도')
    retry.wait_for()
    assert modal.get_by_role('button',name='작전 선택').is_visible()
    page.evaluate("state.convoyTrial=true")
    retry.tap()
    cancel=modal.get_by_role('button',name='체험 종료')
    cancel.wait_for()
    assert cancel.bounding_box()['height']>=44
    page.keyboard.press('Tab')
    assert cancel.evaluate("b=>b===document.activeElement")
    cancel.tap()
    modal.wait_for(state='detached')
    page.wait_for_function("()=>!state&&document.querySelector('#coriumEntry').hidden")
    print('Loading modal, retry and trial exit OK',flush=True)


def run(site, executable):
    release=json.loads((site/'release.json').read_text())
    unity=release['renderer']=='unity'
    print('Release',release['release'],release['renderer'],flush=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(site))) as http, sync_playwright() as pw:
        http.handle_error=lambda *_:None
        thread=Thread(target=http.serve_forever,daemon=True)
        thread.start()
        origin=f'http://127.0.0.1:{http.server_port}/'
        browser=pw.chromium.launch(executable_path=executable,args=['--use-angle=swiftshader',
             '--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-features=GamepadPolling',
             '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        errors=[]
        try:
            page=browser.new_page(viewport=dict(width=844,height=390),has_touch=True,is_mobile=True,
                                  locale='ko-KR',service_workers='block')
            page.route(re.compile('^(?!'+re.escape(origin)+'|data:|blob:).*'),lambda r:r.abort())
            page.route_web_socket(re.compile('.*'),lambda ws:ws.close(code=1008))
            page.on('pageerror',lambda e:errors.append(str(e)[:300]))
            page.goto(origin,wait_until='domcontentloaded')
            page.wait_for_function(READY,timeout=90000)
            session=page.context.new_cdp_session(page)
            for size, stage in [((844,390),1),((568,320),11)]:
                exercise(page,session,size,stage,unity)
            check_entry(page)
            assert not errors,errors
        finally:
            browser.close()
            http.shutdown()
            thread.join()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site',type=Path,nargs='?',default=os.getenv('SITE','.'))
    args=parser.parse_args()
    run(args.site.resolve(),os.getenv('CORIUM_CHROMIUM') or ('/tmp/chromium' if Path('/tmp/chromium').is_file() else None))
