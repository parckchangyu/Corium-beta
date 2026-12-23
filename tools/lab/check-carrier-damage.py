"""Capture 4x4 carrier comparisons using only the real Three BETA runtime.
Example: CHROME_BIN=/path/to/chromium python check-carrier-damage.py release ships-review
The slots are staged in memory on a local, isolated page. No score is submitted.
"""
import argparse
import hashlib
from html import escape
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('build',type=Path)
parser.add_argument('out',type=Path)
parser.add_argument('--width',type=int,default=740)
parser.add_argument('--height',type=int,default=364)
parser.add_argument('--dpr',type=float,default=1)
parser.add_argument('--zoom',type=float,default=2.65,help='Inspection zoom, 1.42 for standard tactical scale')
parser.add_argument('--orbit',type=float,default=0,help='Camera in quarter turns')
parser.add_argument('--low',action='store_true')
parser.add_argument('--time',type=float,default=34.625)
parser.add_argument('--sink-age',type=float,default=.54)
parser.add_argument('--timeout',type=float,default=145,help='Browser readiness timeout in seconds')
args=parser.parse_args()
build=args.build.resolve()
out=args.out.resolve()
if not 0<args.sink_age<1.15 or args.width<=args.height: parser.error("use a landscape viewport and a sink age between 0 and 1.15 s")
if out.is_relative_to(build): parser.error('Choose an output directory outside the player build')
out.mkdir(parents=True,exist_ok=True)
houses={'union':'연합군','black_comet':'블랙코멧','astra':'아스트라','monarch':'모나크'}
scenarios={'normal':('평상',1.,0),'impact':('피격',.44,1),'crisis':('위기',.08,3),'sink':('격침',0.,4)}
version=json.loads((build/'three-build.json').read_text())['version']
base=build/'assets/three'
registry=json.loads((base/'carrier-glb-manifest.json').read_text())['models']
expected={item['id']:item['sha256'] for item in registry}
assert len(registry)==4 and set(expected)==set(houses)
for entry in registry:
    path=base/entry['file']
    assert entry['file']=='carriers/'+entry['id']+'.glb'
    assert entry['scope']=='beta' and path.stat().st_size==entry['bytes']
    assert hashlib.sha256(path.read_bytes()).hexdigest()==entry['sha256']
report={'version':version,'viewport':[args.width,args.height],'dpr':args.dpr,'low':args.low,'orbit':args.orbit,
        'fixedTime':args.time,'sinkAge':args.sink_age,'zoom':args.zoom,'approvedGLB':expected,'frames':[],'errors':[]}
class Local(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Local,directory=str(build)))
Thread(target=server.serve_forever,daemon=True).start()
def error(msg):
    report['errors'].append(str(msg)[:900])
    print('ERROR',str(msg)[:300],flush=True)
def checkpoint():
    (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    p=b.new_page(viewport={'width':args.width,'height':args.height},device_scale_factor=args.dpr,
                 is_mobile=True,has_touch=True,locale='ko-KR',reduced_motion='no-preference')
    p.set_default_timeout(args.timeout*1000)
    p.on('pageerror',lambda err:error(err.stack or str(err)))
    p.on('console',lambda msg:error(msg.text) if msg.type=='error' else None)
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'")
    p.locator('#homeStart').tap()
    if p.locator('[data-stage="1"]').is_visible():p.locator('[data-stage="1"]').tap()
    p.locator('#go').tap()
    p.evaluate("()=>{const s=document.getElementById('cinemaSkip');if(s?.offsetParent)s.click()}")
    p.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>=3")
    p.evaluate("""()=>{
      state.pause=true;frame=()=>{};tick=()=>{};mute=true;
      CoriumThree.prefetchElites([]);
    }""")
    p.wait_for_function("ids=>ids.every(f=>CoriumThree.carrierArtInfo()[f]?.external)",arg=list(houses))
    p.evaluate("""({viewport:[w,h],fixedTime:time,zoom,orbit,low,sinkAge,approvedGLB})=>{
      Object.assign(globalThis.CORIUM_VIEW,{particles:true,reduceMotion:false,quality:low?'low':'high'});
      const host=document.createElement('div');
      host.style.cssText='position:fixed;inset:0;z-index:99999;background:#082740';
      document.body.append(host);
      const canvas=document.createElement('canvas');
      canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%';
      host.append(canvas);
      const layout=seasonMap(1),maxHP=state.carrierMaxHP||state.economy?.carrierHP||800;
      const field={...state,site:[0,2],stageId:1,voyages:[],captains:[],troops:[],fallen:[],boarders:[],
        events:[],skillCues:[],castQueue:[],damageCues:[],environment:{},mines:layout.mines,
        mineFaces:mineWorkTiles(layout.mines,1),obstacles:layout.obstacles,carrierMaxHP:maxHP,elapsed:time};
      let team,cam;
      const envFor=(sc,camera)=>TerritosWorld.tacticalView(TerritosWorld.envFor(w,h,sc,1,false,camera,time));
      window.captureCarrier=(faction,key,ratio,tier)=>{
        const sunk=key==='sink',impact=key==='impact';
        const hp=Math.round(ratio*maxHP),hit=impact?{serial:1,at:time-.12,amount:Math.round(maxHP*.09),lost:0,from:{x:4,y:7}}:null;
        const sc={...field,phase:sunk?'ended':'action',winner:sunk?1:null,elapsed:time-(sunk?sinkAge:0),
          teams:[faction,faction==='astra'?'union':'astra'],carrierHP:[hp,maxHP],
          hullHits:[hit,null],hullImpacts:[hit?[hit]:[],[]]};
        if(team!==faction){
          if(key!=='normal')throw Error('Reference pose must be captured first');
          // Center on the intact craft just once. Preserve its subsequent
          // roll, loss of altitude and the direction of the incoming hit.
          team=faction;cam={zoom,orbit,dx:0,dy:0,pixelRatio:devicePixelRatio};
          const ref=TerritosWorld.pose(envFor(sc,cam),0);
          cam.dx=w*.47-ref.x;cam.dy=h*.54-ref.y;
        }
        const e=envFor(sc,cam);
        if(e.reduced||!e.master||e.sequence)throw Error('Unexpected camera override or low-motion mode');
        if(!CoriumThree.begin(canvas,w,h,devicePixelRatio,e,sc,time,false,[]))throw Error(CoriumThree.state().reason);
        const ships=CoriumThree.carrierInfo(),stats=CoriumThree.state(),fin=CoriumThree.finaleInfo();
        if(stats.mode!=='three'||stats.stage!==1||ships.length!==2)throw Error('Invalid stage');
        for(const ship of ships)if(!ship.external||ship.faction!==sc.teams[ship.side]||
          approvedGLB[ship.faction]!==ship.sourceSha256||!(ship.clearance>=.1199))throw Error('Hull mismatch '+JSON.stringify(ship));
        if(fin.tiers[0]!==tier||fin.tiers[1]!==0||Boolean(fin.count)!==Boolean(tier))
          throw Error('Damage tier or effects mismatch '+JSON.stringify(fin));
        const model=ships.find(v=>v.side===0);
        const hull=model.hull;
        if(!hull?.length||hull.some(v=>!(v.x>0&&v.x<w&&v.y>0&&v.y<h)))throw Error('Hull clipped '+JSON.stringify(hull));
        if(sunk&&Math.abs(model.rotation[0]-.22*sinkAge/1.15)>.001)throw Error('Sink angle mismatch');
        return {faction,key,hp,maxHP,hitAge:hit?time-hit.at:null,sinkAge:time-sc.elapsed,phase:sc.phase,
          art:model.art,sha256:model.sourceSha256,center:model.center,rotation:model.rotation,
          clearance:model.clearance,hull,tier:fin.tiers[0],damageInstances:fin.count,
          lights:stats.lighting?.mode,drawCalls:stats.drawCalls,triangles:stats.triangles};
      }
    }""",report)
    cards=[]
    for faction,name in houses.items():
        frames=set()
        for idx,(key,(title,ratio,tier)) in enumerate(scenarios.items()):
            frame=p.evaluate('r=>captureCarrier(...r)',[faction,key,ratio,tier])
            # Playwright can deserialize JS zero as -0.0. HP is an integer.
            frame['hp']=int(frame['hp'])
            assert frame['hp']==int(frame['maxHP']*ratio+.5)
            filename=f'{faction}-{idx+1}-{key}.png'
            data=p.screenshot(path=out/filename)
            digest=hashlib.sha256(data).hexdigest()
            assert digest not in frames,('repeated frame',filename)
            frames.add(digest)
            assert not report['errors'],report['errors'][:1]
            report['frames'].append({**frame,'file':filename,'imageSha256':digest})
            cards.append(f'<figure><img src="{filename}" alt="{name} {title}"><figcaption>{name} · {title}　{frame["hp"]}/{frame["maxHP"]}</figcaption></figure>')
        checkpoint()
        print(faction,[f['damageInstances'] for f in report['frames'][-4:]],flush=True)
    b.close()
    title='CORIUM '+escape(version)+' · 캐리어 상태 비교'
    html='''<!doctype html><html lang="ko"><meta charset="utf-8"><title>'''+title+'''</title>
<style>body{margin:2%;background:#081421;color:#effafa;font:15px sans-serif}h1{font-size:21px}
main{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 8px}img{display:block;width:100%}
figure{margin:0}figcaption{padding:.45em;background:#172a39}a{color:#8cecc8}</style><h1>'''+title+'''</h1>
<p>같은 시각과 카메라에서 비교한 실제 게임 렌더링입니다. 내구도와 피격 시점을 검사 장면에 지정했습니다. <a href="report.json">검증 기록</a></p><main>'''+''.join(cards)+'</main></html>'
    (out/'index.html').write_text(html,encoding='utf-8')
    report['passed']=len(report['frames'])==16 and not report['errors']
except Exception as exc:
    error(exc)
    report['passed']=False
    raise
finally:
    server.shutdown()
    server.server_close()
    checkpoint()
