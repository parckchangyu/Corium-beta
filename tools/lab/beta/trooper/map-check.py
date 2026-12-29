"""Full WebGL smoke test for the emitted ten-square battlefield."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from PIL import Image,ImageStat
import json
import os
import sys

# An extra viewport makes the projection check independent of modal overlays.
INSTALL = r"""()=>{
  const host=document.createElement('div'),cv=document.createElement('canvas');
  host.style.cssText='position:fixed;inset:0;z-index:2147483646;background:#122';
  host.id='map-validation';cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;';
  document.body.append(host);host.append(cv);
  const check=(ok,note)=>{if(!ok)throw Error(note)};
  mute=true;
  startBase({mode:'campaign',test:true,sites:[0,2],campaignDifficulty:false,environmentSeed:343,
    openingFunds:[4000,4000],enemyDeck:SQUAD_STARTERS.astra.slice()},
    1,{deck:SQUAD_STARTERS.union.slice(),prefFaction:'union'});
  check(state?.boardSize===10&&state.mines.length===5,'Campaign map not installed');
  if(typeof BattleCinema!=='undefined')BattleCinema.finish();
  const seedState=state;
  state.pause=true;
  // Pause the regular loop while exercising a second forced viewport.
  document.getElementById('main').classList.remove('hide');
  window.inspectMap=([stage,turn,lesson])=>{
    const size=lesson?8:10,w=innerWidth,h=innerHeight;
    const map=seasonMap(stage,lesson),site=Math.floor(turn)%4;
    // Do not warm a full elite roster for every isolated terrain view.
    const sc={...seedState,...map,stageId:stage,site:[site,(site+2)%4],voyages:[],hand:[],enemyHand:[],squadIds:[],
      captains:[],troops:[],mineFaces:mineWorkTiles(map.mines,stage,site),
      environment:{kind:sectorFor(stage).mechanic,rocks:[],cues:[],rules:{period:3},revision:0}};
    if(sc.environment.kind==='vein'){sc.environment.current=4;sc.environment.next=3}
    if(stage===4||stage===5){
      sc.hullHits=[null,{at:sc.elapsed-.2,amount:56,from:{x:8,y:9}}];
      sc.carrierHP=[800,stage===4?744:0];
      if(stage===5){sc.phase='ended';sc.winner=0}
    }
    if(!lesson){
      sc.troops=seedState.troops.map(t=>{
        const p=border(sc.site[t.side])[1];
        return {...t,...p,ix:p.x,iy:p.y};
      });
    }
    const camera={zoom:null,dx:0,dy:0,pixelRatio:1,orbit:turn-site};
    const e=TerritosWorld.tacticalView(TerritosWorld.envFor(w,h,sc,stage,false,camera,sc.elapsed));
    check(e.boardSize===size&&e.master,'Bad board size or missing terrain at '+stage);
    const g=CoriumThree.begin(cv,w,h,1,e,sc,sc.elapsed,false,[]);
    check(g,'Renderer at '+stage+' / '+JSON.stringify(CoriumThree.state()));
    const grid=CoriumThree.gridInfo(),native=CoriumThree.state();
    const labels=sc.mineFaces.flatMap((ps,i)=>ps.map(p=>({x:p.x,y:p.y,number:i+1})));
    check(grid.columns===size&&grid.rows===size&&grid.cells===size**2,'Wrong dimensions');
    check(grid.segments===2*(size+1)&&grid.overlaySegments===grid.segments,'Missing grid edges');
    check(grid.points.length===grid.segments*2,'Incomplete line geometry');
    check(JSON.stringify(labels)===JSON.stringify(grid.miningTiles),'Wrong mining face coordinates');
    check(native.props===map.mines.length+map.obstacles.length,'Wrong world geometry count');
    if(stage>5)check(native.region?.key===sectorFor(stage).terrain,'Missing regional geometry '+stage);
    else check(native.nativeTriangles===63516,'Missing coastal relief');
    const ores=CoriumThree.mineInfo();
    check(ores.filter(x=>x.yield===20).length===1&&ores.filter(x=>x.yield===10).length===map.mines.length-1,'Wrong ore capacity');
    const ships=CoriumThree.carrierInfo();
    check(ships.length===2&&ships.every(c=>c.clearance>=.119),'A carrier overlaps a tactical square');
    const hulls=ships.map(c=>TerritosWorld.pose(e,c.side));
    for(const hull of hulls){
      const points=hull.visual.hull;
      const average=k=>points.reduce((sum,p)=>sum+p[k],0)/points.length;
      check(CoriumThree.carrierHit(hull,average('x'),average('y')),'Invalid carrier hitbox');
    }
    let maxError=0;
    for(let x=0;x<size;x++)for(let y=0;y<size;y++){
      const p=e.gridPoint(x,y),q=CoriumThree.projected(x,y),hit=e.pickGrid(p.x,p.y);
      check(hit.x===x&&hit.y===y,'Wrong pick '+x+','+y);
      check(hulls.every(hull=>!CoriumThree.carrierHit(hull,p.x,p.y)),'Carrier stole a tile tap');
      maxError=Math.max(maxError,Math.hypot(p.x-q.x,p.y-q.y));
      check(Number.isFinite(e.point(x,y).y),'Terrain height missing');
      if(!lesson)for(const p of e.tileOutline(x,y))
        check(p.x>=0&&p.x<w&&p.y>=0&&p.y<h,'Edge clipped at '+w+' × '+h);
    }
    for(const [x,y] of [[-.51,4],[size-.49,4],[3,-.51],[3,size-.49]]){
      const p=e.plane(x,y),hit=e.pickGrid(p.x,p.y);
      check(hit.x===-1&&hit.y===-1,'Picked decorative perimeter');
    }
    check(maxError<.001,'Camera projection error '+maxError);
    return {stage,turn,size,width:w,height:h,faces:labels.length,cells:grid.cells,maxError,
      carrierClearance:Math.min(...ships.map(c=>c.clearance))};
  };
}"""

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass
    def copyfile(self,source,target):
        try:
            super().copyfile(source,target)
        except (BrokenPipeError,ConnectionResetError):
            # Closing the viewport also cancels late speculative asset loads.
            pass

def run(root,out):
    out.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root.resolve())))
    Thread(target=server.serve_forever,daemon=True).start()
    report={'passed':False,'errors':[],'views':[]}
    try:
        with sync_playwright() as p:
            # Keep SwiftShader's per-process geometry and texture caches
            # bounded. The small-screen pass crosses all district boundaries.
            batches=[(844,390,[1]),(844,390,range(2,6)),(844,390,range(6,11)),
                     (844,390,range(11,16)),(844,390,range(16,21)),
                     (568,320,[6,11,16,1]),(1280,720,[1,11])]
            for width,height,stages in batches:
                browser=p.chromium.launch(headless=True,executable_path=os.getenv('CORIUM_CHROMIUM') or None,
                    args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist'])
                page=browser.new_page(viewport={'width':844,'height':390},device_scale_factor=1,has_touch=True,is_mobile=True)
                page.on('pageerror',lambda e:report['errors'].append(str(e)))
                page.on('console',lambda m:report['errors'].append(m.text) if m.type=='error' and
                        any(k in m.text for k in ('[CORIUM THREE]','THREE.WebGLProgram','Shader Error','GL_INVALID')) else None)
                page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='load',timeout=90000)
                page.wait_for_function("()=>globalThis.CoriumThree?.state()?.loadState==='ready'",timeout=90000)
                page.evaluate(INSTALL)
                page.set_viewport_size({'width':width,'height':height})
                for stage in stages:
                    turns=[(stage%4+.217*(stage%3),False)]
                    if stage==1 and width==844:
                        turns=[(0,False),(1,False),(2,False),(3,False),(0,True),(0,False)]
                    for turn,lesson in turns:
                        args=[stage,turn,lesson]
                        row=page.evaluate('args=>inspectMap(args)',args)
                        report['views'].append(row)
                        if width==844 and (stage in [6,11,16] or len(report['views'])==1):
                            page.wait_for_timeout(180)
                            page.evaluate('args=>inspectMap(args)',args)
                            target=out/f'field-{stage:02d}.png'
                            page.locator('#map-validation').screenshot(path=str(target),timeout=60000)
                            with Image.open(target) as im:
                                assert sum(ImageStat.Stat(im.convert('RGB')).stddev)>18, f'Empty render {stage}'
                browser.close()
                print('Verified',len(report['views']),'field views',flush=True)
            assert not report['errors'],report['errors']
            report['passed']=True
            print('WebGL field checks passed',len(report['views']),'views',sum(x['cells'] for x in report['views']),'cell picks')
    finally:
        (out/'field-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        server.shutdown()
        server.server_close()

if __name__=='__main__':
    run(*map(Path,sys.argv[1:3]))
