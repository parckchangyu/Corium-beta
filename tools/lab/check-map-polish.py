"""Capture deterministic map fixtures from a built Three.js player.
CHROME_BIN=/tmp/chromium python tools/lab/check-map-polish.py PLAYER OUTPUT
MAP_FAST=1 checks each region opener. MAP_DPR=2 enables Retina captures.
MAP_TURN=1 records 36 world-space headings and one close view per region.

"""
import base64
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# The built game's scenario API supplies actual stage layouts, environment rules,
# carriers and crews. Use an isolated local browser profile and no account.
SETUP = """()=>{
  prefFaction='union';
  deck=SQUAD_STARTERS.union.slice();
  window.setupMap=(n,low)=>{
    stage=n;
    Object.assign(CORIUM_VIEW,{reduceMotion:low,quality:low?'low':'normal',particles:!low});
    start({teams:['union','black_comet'],sites:[0,2],environmentSeed:523,
      deckRandom:[()=>.1,()=>.2]},n);
    // Leave the menu on top to suspend the page's regular battle tick. Capture
    // the two battlefield canvases together at the same explicit timestamp.
    $('main').classList.remove('hide');
    Object.assign(state,{pause:true,hand:[],enemyHand:[],squadIds:[['U01'],['B01']]});
    const occupied=[...state.mineFaces.flat(),...state.troops];
    for(const [side,id] of ['U01','B01'].entries()){
      const options=[];
      for(let x=1;x<=6;x++)for(let y=1;y<=6;y++){
        if(!valid(x,y)||occupied.some(p=>p.x===x&&p.y===y))continue;
        const dx=x-(side?5:2),dy=y-(side?3:4);
        options.push({x,y,cost:dx*dx+dy*dy+Math.abs(x+y-7)*.3});
      }
      const p=options.sort((a,b)=>a.cost-b.cost)[0];
      const u=makeCaptain(id,side,p.x,p.y);
      u.entryAt=0;state.captains.push(u);occupied.push(p);
    }
    state.elapsed=12;
    if(!resize())throw Error('Missing battlefield dimensions');
    window.renderMap=()=>TerritosWorld.render(c,W,H,state,n,cam,state.elapsed,false,DPR);
  };
  window.readyMap=orbit=>{
    cam.orbit=orbit||undefined;
    renderMap();
    const info=CoriumThree.state();
    if(info.mode!=='three')throw Error(info.reason||'Renderer unavailable');
    return info.stage===stage && info.inlayReady && (stage<=5?info.nativeTriangles===63516:
      info.region?.ready && info.region.view===Math.floor(orbit+.5)%4) &&
      CoriumThree.actorInfo().filter(r=>r.visible).length===8;
  };
  window.captureMap=wide=>{
    if(wide){
      BattleCinema.begin('launch');
      BattleCinema.at(state).age=.86;
    }
    renderMap();
    const r=CoriumThree.state(),grid=CoriumThree.gridInfo(),ships=CoriumThree.carrierInfo();
    const env=TerritosWorld.envFor(W,H,state,stage,false,cam,state.elapsed);
    const actors=CoriumThree.actorInfo().filter(a=>a.visible).map(a=>a.id);
    if(r.mode!=='three'||r.stage!==stage||!actors.includes('U01')||!actors.includes('B01')||
       actors.length!==8||ships.length!==2||grid.cells!==64||grid.segments!==18||
       grid.overlaySegments!==18||grid.miningTiles.length!==4||r.props!==state.obstacles.length+3){
      throw Error('Incomplete battlefield '+JSON.stringify({stage,actors,grid,props:r.props,ships:ships.length,reason:r.reason}));
    }
    let err=0;
    for(let x=0;x<8;x++)for(let y=0;y<8;y++){
      const p=CoriumThree.projected(x,y),g=env.gridPoint(x,y),pick=env.pickGrid(p.x,p.y);
      if(pick.x!==x||pick.y!==y)throw Error('Cell selection shifted');
      const foot=env.point(x,y),cell=env.pickGrid(foot.x,foot.y);
      if(cell.x!==x||cell.y!==y)throw Error('Projected feet left their cell');
      err=Math.max(err,Math.hypot(p.x-g.x,p.y-g.y));
    }
    if(!(err<.001))throw Error('Projection drift '+err);
    const canvas=document.createElement('canvas');
    canvas.width=c.width;canvas.height=c.height;
    const ctx=canvas.getContext('2d');
    for(const layer of [c.previousElementSibling,c])ctx.drawImage(layer,0,0,c.width,c.height);
    const png=canvas.toDataURL().split(',')[1];
    if(wide)BattleCinema.finish();
    return {png,stage,actors,viewport:[W,H],zoom:env.zoom,rotation:env.rotation,reduced:env.reduced,
      draws:r.drawCalls,triangles:r.triangles,props:r.props,weather:r.weather,atmosphere:r.atmosphere??null,
      sites:state.site,mines:state.mines,obstacles:state.obstacles,maxError:err,
      clearance:ships.map(s=>s.clearance)};
  };
}"""


def capture(page, output, report, name, wide=False):
    frame = page.evaluate('wide=>captureMap(wide)', wide)
    path = output / (name + '.png')
    path.write_bytes(base64.b64decode(frame.pop('png')))
    with Image.open(path) as im:
        frame['size'] = im.size
        frame['contrast'] = sum(ImageStat.Stat(im.convert('RGB').resize((96, 48))).stddev)/3
    assert frame['contrast'] > 7, ('blank field', name)
    if wide:
        assert frame['zoom'] < 1.42, frame
    if 'small' in name:
        assert frame['reduced'] and frame['viewport'] == [667, 308], frame
        assert frame['weather']['air'] == frame['weather']['ground'] == 0, frame
    elif 'orbit' in name:
        assert frame['viewport']==[844,570], frame
    else:
        assert frame['viewport'] == [844, 390], frame
    report['frames'][name] = frame
    print(name, frame['actors'][:2], frame['draws'], flush=True)


def run(root, output):
    turn = os.getenv('MAP_TURN') == '1'
    fast = turn or os.getenv('MAP_FAST') == '1'
    dpr = float(os.getenv('MAP_DPR', '1'))
    openers = [1, 6, 11, 16]
    stages = openers if fast else range(1, 21)
    output.mkdir(parents=True, exist_ok=True)
    report = dict(passed=False, fast=fast, turn=turn, errors=[], frames={}, otherMissing=[])
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()

    def response(r):
        if r.status >= 400:
            path = urlsplit(r.url).path
            bucket = 'errors' if '/assets/three/' in path or path.endswith(('.js','.mjs')) else 'otherMissing'
            if path not in report[bucket]:
                report[bucket].append(path)

    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),
                args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader',
                      '--disable-dev-shm-usage', '--ignore-gpu-blocklist'])
            page = browser.new_page(viewport={'width':844,'height':390},
                                    device_scale_factor=dpr,has_touch=True,is_mobile=True)
            page.on('pageerror', lambda e: report['errors'].append(str(e)))
            page.on('response', response)
            page.on('console', lambda m: report['errors'].append(m.text) if m.type=='error'
                    and 'Failed to load resource' not in m.text else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/',timeout=90000)
            page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'",timeout=90000)
            page.evaluate(SETUP)
            for n in stages:
                page.evaluate('n=>{setupMap(n,false);cam.zoom=null;}', n)
                page.wait_for_function('()=>readyMap(0)',timeout=120000,polling=160)
                capture(page, output, report, f'stage-{n:02}')
                if turn:
                    page.evaluate('cam.zoom=2.08')
                    capture(page, output, report, f'stage-{n:02}-close')
                    page.set_viewport_size({'width':844,'height':570})
                    page.evaluate("()=>{cam.zoom=null;if(!resize())throw Error('Turntable size')}")

                    for step in range(36):
                        angle = step/9
                        if step%9 in (0,5):
                            page.wait_for_function('q=>readyMap(q)',arg=angle,timeout=60000,polling=110)
                        else:
                            page.evaluate('q=>{cam.orbit=q}',angle)
                        key = f'stage-{n:02}-orbit-{step:02}'
                        capture(page,output,report,key)
                        assert abs(report['frames'][key]['rotation']-angle)<.0001
                    page.set_viewport_size({'width':844,'height':390})
                else:
                    capture(page, output, report, f'stage-{n:02}-wide', True)
            page.set_viewport_size({'width':667,'height':308})
            for idx,n in enumerate([] if turn else openers):
                page.evaluate('n=>setupMap(n,true)',n)
                for angle in ([idx] if fast else range(4)):
                    page.wait_for_function('q=>readyMap(q)',arg=angle,timeout=120000,polling=160)
                    capture(page, output, report, f'stage-{n:02}-small-{angle}')
            browser.close()
            assert not report['errors'], report['errors']
            names = [f['atmosphere'] for k, f in report['frames'].items() if len(k) == 8]
            if any(names):
                assert None not in names and len(set(names)) == len(stages), names
            report['passed'] = True
    finally:
        server.shutdown()
        server.server_close()
        (output/'map-polish.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))


if __name__ == '__main__':
    run(*[Path(p).resolve() for p in sys.argv[1:3]])
