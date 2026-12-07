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
      const travelling=CoriumCoastalMaster.modeFor(1,.5,state,state.elapsed,false,false);
      if(old.master||travelling)throw Error('preview scope leakage');
      if(stateBefore!==JSON.stringify({mines:state.mines,obstacles:state.obstacles,site:state.site})||
          JSON.stringify(expected.mines)!==JSON.stringify(state.mines)||JSON.stringify(expected.obstacles)!==JSON.stringify(state.obstacles))throw Error('simulation layout changed');
      return {views:out,otherStageLegacy:true,transitLegacy:true,stage:state.stageId,grid:PresentationBridge.latest()?.map.size,mines:state.mines,obstacles:state.obstacles};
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
    assert stats["master"]["qualityRevision"]=="hd-v021" and stats["master"]["landSize"]==[2240,1600]
    assert stats["master"]["propRenderSize"]==[288,288] and len(stats["master"]["loadedHeadings"])<=2
    assert stats["master"]["maxActiveTextureBytes"]<=48*1024*1024
    assert stats["renderer"]["textureBytes"]<=96*1024*1024
    before=stats["master"]["activeFrames"]
    page.evaluate("()=>setZoom(1.85)")
    page.wait_for_function("a=>CoriumCoastalMaster.state().activeFrames>a+2&&CoriumPixi.state().mode==='pixi'",arg=before,timeout=20000)
    page.screenshot(path=out/"stage1-pixi-zoom.png")
    page.evaluate("()=>resetBattleCamera()")
    assert not errors,errors
    (out/"integration-report.json").write_text(json.dumps({"projection":projection,"stats":stats,"actual_stage1_session":True,"browser_errors":errors,"browser":"Chromium mobile viewport 844x390, not actual iPhone","scope":"default BETA URL, fixed headings; no real iPhone or continuous master rotation test","default_url_verified":True},indent=2)+"\n")
    # Verify comparison opt-out without touching the actual player's profile.
    old=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=2,has_touch=True,is_mobile=True)
    old.goto(url+"?coastalMaster=0",wait_until="load",timeout=90000)
    assert old.evaluate("()=>CoriumCoastalMaster.requested===false&&CoriumCoastalMaster.state().status==='disabled'")
    old.close()
    browser.close()
finally:server.shutdown()
print("V020 actual Stage 1 browser QA passed.")
