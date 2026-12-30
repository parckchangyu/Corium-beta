"""Read-only motion check against an assembled CORIUM Pages checkout.

The Unity canvas runs on Chromium software WebGL. Controlled simulation
ticks measure pose continuity, not the frame rate of a physical device.
"""
import argparse
import base64
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import runpy
from threading import Thread

from playwright.sync_api import sync_playwright

GESTURES = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'unity-delivery' / 'check-gestures.py'))

# Exercise the public movement and automatic strike paths with a fresh
# temporary match. Keep a clear lane and an adjacent target on arrival.
PREPARE = """()=>{
  const w=document.getElementById('corium-match').contentWindow;
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>{
    if(fn!==frame)return raf(fn);
    window.frameHeld=true;
    return 0;
  };
  window.motionWindow=w;
}"""

FIXTURE = """()=>{
  const w=motionWindow;
  // The central crystal and the wall cache both block movement. Choose
  // legal cells from this mission instead of editing its terrain. A09
  // needs an axial shot, B16 can reach the diagonal from the next lane.
  const ids=['A09','B16'],candidates=[];
  for(let y=1;y<=7;y++)for(let x=1;x<=6;x++){
    if([0,1,2].every(d=>valid(x+d,y)&&valid(x+d,y+1)))
      candidates.push({x,y,cost:Math.abs(x-3.5)+Math.abs(y-4)});
  }
  if(!candidates.length)throw Error('No clear 3x2 area in this mission');
  const {x,y}=candidates.sort((a,b)=>a.cost-b.cost)[0];
  state.troops=[];
  state.captains=ids.map((id,i)=>makeCaptain(id,0,x,y+i));
  const target=makeCaptain('U01',1,x+2,y);
  state.captains.push(target);
  state.elapsed=3;
  for(const cp of state.captains){
    cp.entryAt=0;
    cp.deployedAt=0;
    cp.activeSkills=[];
  }
  state.formationDirty=true;
  state.ready=[false,false];
  state.pause=false;
  hidePanels();
  updateHUD();
  window.drawSample=t=>{
    cam.paintedAt=t;
    TerritosWorld.render(c,W,H,state,stage,cam,t,false,DPR);
  };
  const native=!!globalThis.CoriumStage;
  if(!native&&w.document.querySelector('meta[name="corium-native"]'))
    throw Error('Missing native parent renderer');
  // A 2.001 player receives the palettes with its camera. The new one
  // reports transforms after Unity has posed the actual glTF skeleton.
  // Never accept a stale measurement from a previous unit or frame.
  window.readRig=(s,cp)=>{
    const p=s.camera?.poses?.find(v=>v.id===cp.id&&v.side===cp.side&&v.member===-1);
    if(!p||p.serial!==cp.deployment)return null;
    let x=p.x,y=p.y,q=p.joints;
    if(native){
      if(!s.camera.inspect||q!=null)throw Error('Invalid inspection mode '+cp.id);
      const meta=w.coriumRigMeta?.[p.id];
      if(!meta||meta.side!==p.side||meta.serial!==p.serial||
         !Number.isFinite(meta.time)||Math.abs(meta.time-s.time)>.00002)return null;
      if(![meta.x,meta.y,meta.yaw,p.x,p.y].every(Number.isFinite)||
         Math.hypot(meta.x-p.x,meta.y-p.y)>.0001)throw Error('Unity root mismatch '+cp.id);
      x=meta.x;y=meta.y;
      q=w.coriumRigSample?.[p.id];
    }
    if(!q)return null;
    if(q.length!==63||!q.every(Number.isFinite))throw Error('Invalid pose '+cp.id);
    for(let k=0;k<60;k+=4){
      if(Math.abs(Math.hypot(q[k],q[k+1],q[k+2],q[k+3])-1)>.01)
        throw Error('Invalid joint '+cp.id+' '+k/4);
    }
    return {id:p.id,x,y,q};
  };
  window.motionReady=()=>{
    drawSample(3);
    const s=JSON.parse(w.CoriumGame.Snapshot());
    return s.camera?.poses?.filter(p=>p.member===-1).length===3&&
      state.captains.every(cp=>readRig(s,cp))&&
      w.coriumExpected>=5&&w.coriumExpected===w.coriumLoaded&&w.coriumBedReady;
  };
}"""

SERIES = """async()=>{
  const w=motionWindow,canvas=w.document.querySelector('canvas');
  const paint=()=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Unity stopped presenting')),15000);
    w.requestAnimationFrame(()=>{clearTimeout(timer);resolve()});
  });
  const probe=document.createElement('canvas');
  probe.width=320;probe.height=148;
  const ctx=probe.getContext('2d',{willReadFrequently:true});
  const frames=[],stills=[],timings=[];
  const strip=document.createElement('canvas');
  strip.width=4*192;strip.height=2*120;
  // CPU wall time for rendering the battle view and submitting the pose.
  // Excludes the software GPU, frame readback and PNG compression.
  for(const cp of state.captains.slice(0,2)){
    if(!planMove(cp,{x:cp.x+1,y:cp.y}))
      throw Error('Unexpected movement rejection '+[cp.id,cp.x,cp.y,state.phase,canPlan(cp),cp.mov]);
  }
  phaseAction();
  state.captains[2].autoShotsLeft=0;
  for(let n=0;n<90;n++){
    if(n&&n%3===0)tick(.05,1);
    if(state.phase!=='action')throw Error('Action ended before sample '+n);
    const previous=w.coriumRigSample;
    const start=performance.now();
    drawSample(3+n/60);
    timings.push(performance.now()-start);
    let poses;
    do{
      await paint();
      const s=JSON.parse(w.CoriumGame.Snapshot());
      if(document.documentElement.dataset.coriumStage!=='unity'||w.coriumStageFailed||
         !w.coriumBedReady||s.boardSize!==10)throw Error('Lost native stage '+n);
      if(Math.abs(s.time-(3+n/60))>.00002)throw Error('Wrong sample time '+n);
      // rAF may run before the player has consumed the new camera packet.
      // Wait for its sample without advancing time, redrawing or skipping.
      poses=state.captains.slice(0,2).map(cp=>readRig(s,cp));
      if(poses.every(Boolean)&&(!globalThis.CoriumStage||w.coriumRigSample!==previous))break;
      if(!globalThis.CoriumStage||performance.now()-start>15000)
        throw Error('Missing native pose at '+n);
    }while(true);
    const units=poses.map((p,i)=>{
      const cp=state.captains[i];
      const pixels=w.coriumFieldBed.contacts.pixels;
      const shadow=pixels[(Math.floor((p.y+3.5)*16)*256)+Math.floor((p.x+3.5)*16)];
      return {...p,shadow,shot:cp.strike?.at??null};
    });
    ctx.drawImage(canvas,0,0,320,148);
    // Track presentation independently of the palette and the HUD.
    const rgba=ctx.getImageData(64,26,192,96).data;
    let hash=2166136261;
    for(let i=0;i<rgba.length;i+=4)
      hash=Math.imul(hash^(rgba[i]+256*rgba[i+1]+65536*rgba[i+2]),16777619);
    if([0,22,39,44,48,55,72,88].includes(n)){
      const still=document.createElement('canvas');
      still.width=canvas.width;still.height=canvas.height;
      still.getContext('2d').drawImage(canvas,0,0);
      const aim=viewEnv().plane(state.captains[0].x+.5,state.captains[0].y+.5);
      const scale=canvas.width/W;
      strip.getContext('2d').drawImage(still,aim.x*scale-96*scale,
        aim.y*canvas.height/H-72*scale,192*scale,120*scale,
        stills.length%4*192,Math.floor(stills.length/4)*120,192,120);
      stills.push([n,still.toDataURL('image/png').split(',')[1]]);
    }
    frames.push({n,hash,units});
  }
  let peak=0;
  for(let i=1;i<frames.length;i++)for(let u=0;u<2;u++){
    const a=frames[i-1].units[u].q,b=frames[i].units[u].q;
    for(let k=12;k<36;k+=4){
      let dot=0,aa=0,bb=0;
      for(let j=k;j<k+4;j++){dot+=a[j]*b[j];aa+=a[j]*a[j];bb+=b[j]*b[j]}
      const angle=Math.acos(Math.min(1,Math.abs(dot)/Math.sqrt(aa*bb)))*360/Math.PI;
      if(!Number.isFinite(angle))throw Error('Invalid rotation');
      peak=Math.max(peak,angle);
    }
  }
  return {frames,stills,peak,timings,contact:strip.toDataURL('image/jpeg',.79)};
}"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('site', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    site = args.site.resolve(strict=True)
    output = args.output
    output.mkdir(parents=True, exist_ok=True)
    release = json.loads((site / 'release.json').read_text())
    print('Unity motion release', release['release'], release['art'], flush=True)
    assert release['renderer'] == 'unity' and release['eliteTempo'] == 1.5
    handler = partial(GESTURES['Files'], directory=str(site))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as http, sync_playwright() as pw:
        http.handle_error = lambda *_: None
        Thread(target=http.serve_forever, daemon=True).start()
        origin = f'http://127.0.0.1:{http.server_port}/'
        browser = pw.chromium.launch(executable_path=os.getenv('CORIUM_CHROMIUM'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage',
            '--disable-gpu-watchdog', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        try:
            page = browser.new_page(viewport=dict(width=844, height=390), is_mobile=True,
                                    has_touch=True, device_scale_factor=2, locale='ko-KR', service_workers='block')
            page.set_default_timeout(140000)
            page.route(re.compile('^(?!'+re.escape(origin)+'|data:|blob:).*'), lambda r: r.abort())
            page.route_web_socket(re.compile('.*'), lambda ws: ws.close(code=1008))
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)[:200]))
            page.on('console', lambda m: print(m.text[:300], flush=True)
                    if m.type == 'error' or 'shader error' in m.text.lower() else None)
            page.add_init_script('window.CoriumInspectJoints=true')
            page.goto(origin, wait_until='domcontentloaded')
            page.wait_for_function(GESTURES['READY'])
            # End on the same coastal mission that the motion fixture uses.
            picks = 0
            for region in [*range(2, 21), 1]:
                setup = GESTURES['SETUP']
                if region % 2 == 1:
                    setup = setup.replace("quality='low'", "quality='auto'")
                page.evaluate(setup, region)
                page.wait_for_function(GESTURES['SYNC'], arg=True, polling=160)
                page.wait_for_function("()=>document.getElementById('coriumEntry').hidden")
                assert page.evaluate("!!document.getElementById('corium-match').contentWindow.coriumBedReady")
                row = page.evaluate(GESTURES['INSPECT'])
                assert row['count'] == 300 and row['err'] < .05 and row['visible'] == 100, row
                picks += row['count']
                page.screenshot(path=output / f'region-{region}.png')
                print('Native 10x10 battlefield', region, 'visible', row['visible'],
                      'projection error', round(row['err'], 4), flush=True)
                if region in (1, 6, 11, 16):
                    # Review the complete battlefield including the cliff mesh,
                    # grid and combat overlay above the Unity surface.
                    thumb = page.screenshot(type='jpeg', quality=72, scale='css')
                    print('Unity sample', region, 'data:image/jpeg;base64,' +
                          base64.b64encode(thumb).decode('ascii'), flush=True)
            print('Native cell hit tests', picks, flush=True)
            page.evaluate(PREPARE)
            page.wait_for_function("()=>window.frameHeld")
            page.evaluate(FIXTURE)
            page.wait_for_function("()=>motionReady()", polling=180)
            result = page.evaluate(SERIES)
            frames = result['frames']
            print('Unity sample motion', result.pop('contact'), flush=True)
            for n, png in result.pop('stills'):
                (output / f'frame-{n:03d}.png').write_bytes(base64.b64decode(png))
            (output / 'poses.json').write_text(json.dumps(result))
            times = sorted(result['timings'])
            print('Battle view CPU submission on runner, ms, median and p95',
                  round(times[45], 2), round(times[85], 2), flush=True)
            distinct = len(set(f['hash'] for f in frames))
            print('90 samples at 1/60 s, distinct native frames', distinct,
                  'peak arm rotation', round(result['peak'], 2), flush=True)
            for i in range(2):
                unit = [f['units'][i] for f in frames]
                attacks = sorted(set(p['shot'] for p in unit if p['shot'] is not None))
                print(unit[0]['id'], 'contact minimum', min(p['shadow'] for p in unit),
                      'strikes', attacks, 'x', unit[0]['x'], unit[-1]['x'], flush=True)
                assert unit[-1]['x'] - unit[0]['x'] > .7 and attacks
                assert min(p['shadow'] for p in unit) > 150
            assert len(frames) == 90 and distinct >= 60 and result['peak'] < 55
            assert not errors, errors[:5]
        finally:
            browser.close()
            http.shutdown()


if __name__ == '__main__':
    main()
