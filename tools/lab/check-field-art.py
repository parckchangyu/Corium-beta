"""Check isolated mobile Three scenes in a real BETA build. No account or simulation edits outside this browser."""
import argparse
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('build',type=Path)
parser.add_argument('out',type=Path)
parser.add_argument('--all',action='store_true')
parser.add_argument('--soak',type=int,default=0,help='Continuously render a crowded field for this many seconds')
parser.add_argument('--hero',action='store_true',help='Use the four showcase placements for direct comparisons')
parser.add_argument('--units',action='store_true')
parser.add_argument('--promotions',action='store_true')
parser.add_argument('--dpr',default=1,type=float)
parser.add_argument('--low',action='store_true')
parser.add_argument('--width',type=int,default=844)
parser.add_argument('--height',type=int,default=390)
a=parser.parse_args()
a.out.mkdir(exist_ok=True,parents=True)
class Local(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Local,directory=str(a.build.resolve())))
Thread(target=server.serve_forever,daemon=True).start()
errors=[]
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    p=b.new_page(viewport={'width':a.width,'height':a.height},device_scale_factor=a.dpr,is_mobile=True,has_touch=True,locale='ko-KR')
    p.set_default_timeout(85000)
    def error(err):
        print('ERROR',str(err)[:650],flush=True)
        errors.append(str(err))
    p.on('pageerror',lambda err:error(err.stack or str(err)))
    p.on('console',lambda m:error(m.text) if m.type=='error' else None)
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'")
    p.locator('#homeStart').tap()
    if p.locator('[data-stage="1"]').is_visible():p.locator('[data-stage="1"]').tap()
    p.locator('#go').tap()
    p.evaluate("()=>{const s=document.getElementById('cinemaSkip');if(s?.offsetParent)s.click()}")
    p.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>=3")
    roster=p.evaluate("""([w,h,low,hero])=>{
      state.pause=true;state.phase='command';state.elapsed=32;state.voyages=[];
      frame=()=>{};tick=()=>{};mute=true;
      if(low)globalThis.CORIUM_VIEW.quality='low';
      const host=document.createElement('div');host.style.cssText='position:fixed;inset:0;z-index:99999;background:#102334';document.body.append(host);
      const cv=document.createElement('canvas');cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;';host.append(cv);
      const units=['U01','U13','A01','A03','U06','A03','A09','U10','U13','A16'];
      let sc,visible,stamp,clock=34;
      window.sceneQA=(n,orbit,dense,ids,rank)=>{
        const key=JSON.stringify([n,dense,ids,rank]);
        if(key!==stamp){
          stamp=key;const layout=seasonMap(n),list=ids||(dense?units:dense===false?[]:units.slice(0,4));
          const blacklist=new Set([...layout.mines,...layout.obstacles].map(t=>t.join()));
          const positions=[[2,5],[1,4],[5,2],[4,5],[3,5],[5,3],[6,2],[1,3],[2,4],[4,2],[2,2],[4,1],[5,4],[6,4],[2,6],[5,5],[6,6],[3,6]];
          if(hero)positions.unshift([2,6],[0,4],[5,1],[5,6]);
          for(let y=1;y<7;y++)for(let x=1;x<7;x++)positions.push([x,y]);
          const available=positions.filter(x=>{
            if(blacklist.has(x.join()))return false;
            blacklist.add(x.join());return true;
          });
          const actors=list.map((id,j)=>{
            const side=ids?+(j>=Math.ceil(ids.length/2)):+(id[0]==='A');
            return {...makeCaptain(id,side,...available[j]),entryAt:0,promoted:rank??(!!ids&&j%2===1),isSquadCaptain:j===0||j===2};
          });
          const teams=ids?[actors[0].faction,actors.at(-1).faction]:['union','astra'];
          sc={...state,teams,stageId:n,mines:layout.mines,mineFaces:mineWorkTiles(layout.mines,n),obstacles:layout.obstacles,environment:{},site:[0,2],voyages:[],captains:actors,
            troops:dense?state.troops:[],fallen:[],boarders:[],events:[],castQueue:[],skillCues:[]};
          visible=list.length;
        }
        clock+=.041;sc.elapsed=clock;
        const e=TerritosWorld.tacticalView(TerritosWorld.envFor(w,h,sc,n,false,{zoom:hero?1.29:1.42,dx:0,dy:0,orbit},clock));
        if(!CoriumThree.begin(cv,w,h,devicePixelRatio,e,sc,clock,false,[]))throw Error('render '+CoriumThree.state().reason);
        const actors=CoriumThree.actorInfo().filter(r=>r.external&&r.visible&&r.id&&!r.id.startsWith('T-'));
        const s=CoriumThree.state();
        if(s.stage!==n||!s.triangles||CoriumThree.gridInfo().overlaySegments!==18)throw Error('wrong board');
        for(let y=0;y<8;y++)for(let x=0;x<8;x++){
          const p=e.gridPoint(x,y),hit=e.pickGrid(p.x,p.y);
          if(hit.x!==x||hit.y!==y)throw Error('tile mismatch');
        }
        const ships=CoriumThree.carrierInfo();
        if(ships.length!==2||ships.some(x=>x.clearance<.1199))throw Error('berth clearance');
        const px=CoriumThree.pixelLayerInfo();
        return {n,orbit,visible,loaded:actors.length,ids:actors.map(x=>x.id),stage:s.stage,lights:s.lighting,scenery:s.scenery?.zone,ratio:px.ratio,batches:s.drawCalls,triangles:s.triangles};
      };
      return UNITS.map(v=>v.id);
    }""",[a.width,a.height,a.low,a.hero])
    assert len(set(roster))==80
    rows=[]
    def render(key,args):
        row=p.evaluate('a=>sceneQA(...a)',args)
        if row['visible']!=row['loaded']:
            p.wait_for_function('a=>{const r=sceneQA(...a);return r.visible===r.loaded}',arg=args,timeout=85000)
            row=p.evaluate('a=>sceneQA(...a)',args)
        if not rows or rows[-1]['n']!=row['n']:
            p.wait_for_timeout(260)
            row=p.evaluate('a=>sceneQA(...a)',args)
        assert row['loaded']==row['visible'],row
        if row.get("lights"):
            assert row["lights"]["mode"]==('contact' if a.low else 'projected'),row
        p.screenshot(path=a.out/(key+'.png'))
        rows.append(row)
        assert not errors,errors[:1]
    if a.soak:
        render('soak-start',[1,0,True,None])
        p.evaluate('''()=>{
          let prev=performance.now(),started=prev,frames=0,when=0,windowStart=prev;
          const intervals=[],cpu=[];
          window.soakSample=()=>{
            const sorted=x=>x.slice().sort((a,b)=>a-b),pick=(arr,q)=>sorted(arr)[Math.ceil(q*arr.length)-1]??null;
            const now=performance.now(),s=CoriumThree.state();
            const data={frames,n:intervals.length,seconds:(now-started)/1000,
              p50:pick(intervals,.5),p95:pick(intervals,.95),submission95:pick(cpu,.95),
              triangles:s.triangles,actors:s.actors,stalled:s.mode!=='three',heap:performance.memory?.usedJSHeapSize??null};
            intervals.length=cpu.length=0;windowStart=now;return data;
          };
          function loop(t){
            if(frames)intervals.push(t-prev);
            prev=t;
            sceneQA(1,.15*Math.sin(t/7400),true,null);
            cpu.push(CoriumThree.state().lastSubmitMs);
            frames++;requestAnimationFrame(loop);
          }
          requestAnimationFrame(loop);
        }''')
        for j in range(0,a.soak,60):
            p.wait_for_timeout(1000*min(60,a.soak-j))
            sample=p.evaluate('soakSample()')
            assert sample['n']>0 and sample['actors']>=10 and not sample['stalled'] and not errors,(sample,errors)
            print(sample,flush=True)
            with (a.out/'intervals.jsonl').open('a') as stream:
                stream.write(json.dumps(sample)+'\n')
        p.screenshot(path=a.out/'soak-end.png')
    elif a.promotions:
        ordered=sorted(roster)
        for idx in range(0,len(ordered),10):
            ids=ordered[idx:idx+10]
            for tier in (False,True):
                render(f'promotion-{ids[0]}-{int(tier)}',[1,0,False,ids,tier])
                assert sorted(rows[-1]['ids'])==ids
    elif a.units:
        ordered=sorted(roster)
        for idx in range(0,len(ordered),10):
            ids=ordered[idx:idx+10]
            for angle in range(8):
                render(f'cast-{ids[0]}-{angle}',[1,angle*.5,False,ids])
                assert sorted(rows[-1]['ids'])==ids
            print('8 directions',ids,flush=True)
    elif a.all:
        for n in range(1,21):
            for direction in range(4):
                for dense in (False,True):
                    render(f'stage-{n:02d}-{direction}-{int(dense)}',[n,direction,dense,None])
            print('stage',n,'frames',len(rows),flush=True)
    else:
        for n in (1,6,11,16):
            render('region-'+str(n),[n,0,None,None])
            print(rows[-1],flush=True)
    b.close()
finally:
    server.shutdown()
    server.server_close()
    (a.out/'report.json').write_text(json.dumps(dict(errors=errors,shots=globals().get('rows',[])),ensure_ascii=False,indent=1))
