"""Read-only disposable browser QA of actual default Stage 1 BETA Pixi integration."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import sys,json
root,out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root.resolve())))
Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
try:
  with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    page=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=2,has_touch=True,is_mobile=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda msg:print("RENDERER:",msg.text,flush=True) if "[CORIUM" in msg.text else None)
    page.on("requestfailed",lambda req:print("REQUEST FAILED:",req.url,req.failure,flush=True))
    page.goto(url,wait_until="load",timeout=90000)
    assert page.evaluate("()=>!new URLSearchParams(location.search).has('coastalMaster')")
    page.wait_for_function("()=>CoriumCoastalMaster.requested&&CoriumCoastalMaster.state().status==='ready'",timeout=60000)
    page.locator("#homeStart").tap()
    stage_button=page.locator('[data-stage="1"]')
    if stage_button.is_visible():stage_button.tap()
    page.locator("#go").tap()
    skip=page.locator("#cinemaSkip")
    if skip.is_visible():skip.tap()
    try:
      page.wait_for_function("""()=>typeof state!=='undefined'&&state?.stageId===1&&CoriumPixi.state().mode==='pixi'&&
        CoriumPixi.state().directDisplay&&CoriumCoastalMaster.state().activeFrames>3&&CoriumCoastalMaster.state().propDraws===5""",timeout=90000)
    except Exception:
      page.screenshot(path=out/"stage1-failed.png")
      print(page.evaluate("()=>({master:globalThis.CoriumCoastalMaster?.state(),renderer:globalThis.CoriumPixi?.state(),stage:typeof state==='undefined'?null:state?.stageId})"),flush=True)
      raise
    projection=page.evaluate("""async()=>{
      const out=[];const expected=seasonMap(1);const stateBefore=JSON.stringify({mines:state.mines,obstacles:state.obstacles,site:state.site});
      for(let turn=0;turn<4;turn++){
        if(!await CoriumCoastalMaster.ensureHeading(turn))throw Error('HD heading unavailable '+turn);
        const scene={...state,site:[(4-turn)%4,(6-turn)%4],voyages:[]};
        const e=TerritosWorld.envFor(844,390,scene,1,false,{zoom:1.42,dx:0,dy:0},state.elapsed);
        if(!e.master)throw Error('master not active at heading '+turn);
        let checks=0;
        for(let y=0;y<8;y++)for(let x=0;x<8;x++){
          const p=e.gridPoint(x,y),foot=e.point(x,y),q=e.pickGrid(p.x,p.y),r=e.pickGrid(foot.x,foot.y);
          if(q.x!==x||q.y!==y||r.x!==x||r.y!==y)throw Error('pick '+turn+' '+x+','+y);
          const a=e.tileOutline(x,y);let area=0;for(let i=0;i<4;i++){const u=a[i],v=a[(i+1)%4];area+=u.x*v.y-u.y*v.x}
          if(Math.abs(Math.abs(area)/2-1932*e.scale**2)>.00001)throw Error('distorted cell');
          checks++;
        }
        for(const [x,y] of [[-1,3],[8,3],[3,-1],[3,8]]){const p=e.gridPoint(x,y),q=e.pickGrid(p.x,p.y);if(q.x!==-1||q.y!==-1)throw Error('exterior pick')}
        out.push({turn,cells:checks,scale:e.scale});
      }
      const old=TerritosWorld.envFor(844,390,{...state,site:[0,2],voyages:[]},2,false,{zoom:1.42,dx:0,dy:0},state.elapsed);
      if(old.master)throw Error('preview scope leakage');
      const travelling=CoriumCoastalMaster.resolveRotation(1,.5,state,state.elapsed,false,false);
      if(!CoriumCoastalMaster.modeFor(1,travelling,state,state.elapsed,false,false))throw Error('legacy art during orbit load');
      if(stateBefore!==JSON.stringify({mines:state.mines,obstacles:state.obstacles,site:state.site})||
          JSON.stringify(expected.mines)!==JSON.stringify(state.mines)||JSON.stringify(expected.obstacles)!==JSON.stringify(state.obstacles))throw Error('simulation layout changed');
      return {views:out,otherStageLegacy:true,transitLegacy:false,stage:state.stageId,grid:PresentationBridge.latest()?.map.size,mines:state.mines,obstacles:state.obstacles};
    }""")
    first=page.evaluate("()=>CoriumCoastalMaster.state()")
    page.wait_for_function("""a=>{const s=CoriumCoastalMaster.state();return s.activeFrames>a.activeFrames&&s.waterFrame!==a.waterFrame&&s.windFrame!==a.windFrame}""",arg=first,timeout=15000)
    page.screenshot(path=out/"stage1-pixi.png")
    stats=page.evaluate("()=>({master:CoriumCoastalMaster.state(),renderer:CoriumPixi.state()})")
    assert stats["renderer"]["mode"]=="pixi" and stats["renderer"]["directDisplay"]
    assert stats["renderer"]["rasterSlices"]==0 and stats["renderer"]["legacyContextAcquisitions"]==0
    assert stats["master"]["propDraws"]==5
    expected=sorted([f"{kind}:{x},{y}" for kind,key in (("mine","mines"),("obstacle","obstacles")) for x,y in projection[key]])
    assert sorted(stats["master"]["propCells"])==expected,(stats["master"],expected)
    assert stats["master"]["qualityRevision"]=="tiles-v022" and stats["master"]["landSize"]==[2240,1600]
    assert stats["master"]["propRenderSize"]==[288,288] and len(stats["master"]["loadedHeadings"])<=3
    assert stats["master"]["maxActiveTextureBytes"]<=48*1024*1024
    assert stats["renderer"]["textureBytes"]<=96*1024*1024
    before=stats["master"]["activeFrames"]
    page.evaluate("()=>setZoom(1.85)")
    page.wait_for_function("a=>CoriumCoastalMaster.state().activeFrames>a+2&&CoriumPixi.state().mode==='pixi'",arg=before,timeout=20000)
    page.screenshot(path=out/"stage1-pixi-zoom.png")
    page.evaluate("()=>resetBattleCamera()")
    # Actual own-side carrier move through phaseAction, with real frames.
    # Do not cheat by changing the map or replacing its renderer.
    voyage=page.evaluate("""async()=>{
      const startSite=state.site[0],enemy=state.site[1],target=[(startSite+1)%4,(startSite+3)%4].find(i=>i!==enemy);
      if(target===undefined)throw Error('no adjacent site');
      if(state.phase!=='command')commandStart();
      state.events=state.events.filter(e=>e.type!=='carrier');
      state.events.push({type:'carrier',side:0,site:target});
      const delta=((target-startSite+6)%4)-2,origin=((4-startSite)%4)*4;
      // Allow the command-phase prefetch to exercise the real loader.
      await CoriumCoastalMaster.ensureView((origin-Math.sign(delta)+16)%16);
      const start=state.elapsed,before=CoriumCoastalMaster.state().transitFrames;
      phaseAction();
      const samples=[];let invalid=0,legacy=0;
      return await new Promise((resolve,reject)=>{
        let n=0;
        const frame=()=>{
          const e=viewEnv(),m=CoriumCoastalMaster.state(),r=CoriumPixi.state(),age=state.elapsed-start;
          if(age<1.2){
            if(!e.master||m.activeView===null)legacy++;
            if(!Number.isInteger(e.rotation*4)||r.mode!=='pixi')invalid++;
            samples.push({age,view:m.activeView,rotation:e.rotation,master:e.master,renderer:r.mode});
          }
          if(age>=1.25&&m.activeView===((4-target)%4)*4){
            if(legacy||invalid||samples.length<3||m.transitFrames<=before)reject(Error('carrier transit validation '+JSON.stringify({legacy,invalid,samples:samples.length,transit:m.transitFrames-before})));
            else resolve({from:startSite,to:target,samples,legacyFrames:legacy,invalidFrames:invalid,transitFrames:m.transitFrames-before,arrived:true,intermediateViews:[...new Set(samples.map(s=>s.view).filter(i=>i%4!==0))]});
          }else if(++n>1800)reject(Error('carrier did not arrive at destination art'));
          else requestAnimationFrame(frame);
        };requestAnimationFrame(frame);
      });
    }""")
    assert voyage["legacyFrames"]==0 and voyage["invalidFrames"]==0 and voyage["arrived"]
    assert len(voyage["intermediateViews"])>=1,voyage
    page.screenshot(path=out/"stage1-after-carrier.png")
    assert not errors,errors
    (out/"integration-report.json").write_text(json.dumps({"projection":projection,"stats":stats,"actual_stage1_session":True,"carrier_voyage":voyage,"browser_errors":errors,"browser":"Chromium mobile viewport 844x390, not actual iPhone","scope":"default BETA URL, 16 real views and carrier voyage; no physical iPhone or mathematically continuous camera test","default_url_verified":True},indent=2)+"\n")
    # Verify comparison opt-out without touching the actual player's profile.
    old=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=2,has_touch=True,is_mobile=True)
    old.goto(url+"?coastalMaster=0",wait_until="load",timeout=90000)
    assert old.evaluate("()=>CoriumCoastalMaster.requested===false&&CoriumCoastalMaster.state().status==='disabled'")
    old.close()
    browser.close()
finally:server.shutdown()
print("V020 actual Stage 1 browser QA passed.")
