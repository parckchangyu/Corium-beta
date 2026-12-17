"""Real player checks for the Union GLB, motion envelope, clearance and airborne deployment."""
import json,math,sys,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root,out=map(lambda p:Path(p).resolve(),sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def handle(self):
  try:super().handle()
  except (BrokenPipeError,ConnectionResetError):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
report={"passed":False}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
  pg=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=1,has_touch=True,is_mobile=True)
  errors=[];pg.on("pageerror",lambda e:errors.append(str(e)))
  pg.goto(f"http://127.0.0.1:{srv.server_port}/")
  pg.wait_for_function("CoriumThree.state().loadState==='ready'",timeout=90000)
  assert pg.evaluate("CoriumThree.state().carrierLoadState")=="ready"
  meta=pg.evaluate("CoriumThree.carrierArtInfo()")
  assert meta["union"]["sourceSha256"]=="315f1816f239cadd23ed7f4fc12c10426d571f4b3f27566d1924e1f99232e4b0" and meta["union"]["triangles"]==18066 and meta["union"]["textureCount"]>=2
  assert meta["astra"]["external"] and meta["astra"]["triangles"]==17604
  manifest=json.loads((root/"assets/three/carrier-glb-manifest.json").read_text())
  assert [m['id'] for m in manifest['models']]==['union','black_comet','astra','monarch']
  for spec in manifest['models']:
   art=meta[spec["id"]]
   assert art["external"] and art["sourceSha256"]==spec["sha256"]
   assert art["triangles"]==spec["triangles"] and art["textureCount"]>=2
   assert art["front"]=="+Z" and abs(art["size"][2]-spec["length"])<.001
  report["models"]=meta
  pg.locator("#homeStart").click()
  if pg.locator('[data-stage="1"]').is_visible():pg.locator('[data-stage="1"]').click()
  pg.locator("#go").click()
  if pg.locator("#cinemaSkip").is_visible():pg.locator("#cinemaSkip").click()
  pg.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3",timeout=90000)
  report["clearance"]=pg.evaluate("""()=>{
   const times=[0,.10,.24,.40,.60,.86,1.02,1.19,1.20,1.32,1.50,1.70],cases=[],phases=new Set();
   for(let site=0;site<4;site++)for(const delta of [-1,1])for(const age of times){
    const sc={...state,teams:['union','black_comet'],site:[(site+delta+4)%4,(site+2)%4],voyages:[{from:site,delta,at:10-age},null]};
    const e=TerritosWorld.tacticalView(TerritosWorld.envFor(844,390,sc,1,false,{zoom:1.42,dx:0,dy:0},10));
    e.reduced=false;const p=TerritosWorld.pose(e,0),v=p.visual;
    if(!v||!v.flight||v.clearance<.1199||v.push>4||!v.rotation.every(Number.isFinite))throw Error('Carrier clearance '+JSON.stringify({site,delta,age,v}));
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){const q=e.gridPoint(x,y);if(CoriumThree.carrierHit(p,q.x,q.y))throw Error('Carrier covers cell '+JSON.stringify({site,delta,age,x,y}));}
    phases.add(v.flight.phase);cases.push({site,delta,age,phase:v.flight.phase,pitch:v.rotation[0],roll:v.rotation[2],clearance:v.clearance,center:[v.x,v.y,v.z]});
   }
   if(!['depart','transit','brake','settle','docked'].every(x=>phases.has(x)))throw Error('Missing phases '+[...phases]);
   return {cases:cases.length,phases:[...phases],min:Math.min(...cases.map(c=>c.clearance)),samples:cases};
  }""")
  # The wider flight deck and the high mast must both remain outside the command grid.
  report["fleet"]=pg.evaluate("""()=>{
   const stats={};
   for(const [id,other] of [['monarch','black_comet'],['black_comet','monarch'],['astra','union']]){
    const row=stats[id]={samples:0,min:Infinity};
    for(let site=0;site<4;site++)for(let turn=0;turn<8;turn++)for(const age of [0,.6,1.2]){
     const sc={...state,teams:[id,other],site:[site,(site+2)%4],voyages:[{from:(site+3)%4,delta:1,at:10-age},null]};
     const view={zoom:1.42,dx:0,dy:0,orbit:turn*Math.PI/4};
     const e=TerritosWorld.tacticalView(TerritosWorld.envFor(844,390,sc,1,false,view,10));
     const p=TerritosWorld.pose(e,0),v=p.visual;
     if(!v||v.clearance<.1199||!Number.isFinite(v.push))throw Error('Invalid carrier projection '+id);
     const expected=.86*(id==='black_comet'?1.085:1);
     if(Math.abs(v.scale-expected)>1e-6||!CoriumThree.carrierHit(p,p.x,p.y))throw Error('Carrier size or center '+id);
     for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const q=e.gridPoint(x,y);
      if(CoriumThree.carrierHit(p,q.x,q.y))throw Error('Carrier hit at '+[id,site,turn,age,x,y]);
     }
     row.samples++;row.min=Math.min(row.min,v.clearance);
    }
   }
   return stats;
  }""")
  for home in range(4):
   poses=pg.evaluate("""home=>{
    state.pause=true;state.phase='command';state.ready=[false,false];state.teams=['union','union'];state.site=[home,(home+2)%4];state.voyages=[null,null];state.carrierOrder=[null,null];
    state.obstacles=[];state.mines=[];state.wallCells=new Set();state.troops=[];state.captains=[];state.fallen=[];state.boarders=[];
    state.redeployRound=[{},{}];state.withdrawals=[{},{}];state.corium=[100000,100000];state.squadIds=[['U01'],['U20']];state.hand=['U01'];state.enemyHand=['U20'];
    state.elapsed=20+home*3;state.time=state.elapsed;const t=state.elapsed;
    state.pause=false;
    for(const side of [0,1]){if(!deployElite(side,side?'U20':'U01',border(state.site[side])[1]))throw Error('Real deploy rejected '+side);}
    state.pause=true;
    TerritosWorld.render(c,W,H,state,1,cam,t,false,DPR);
    const ships=CoriumThree.carrierInfo();
    if(ships.length!==2||ships.some(s=>!s.external||s.clearance<.1199))throw Error('Actual Union hull missing');
    const expected=state.captains.map(u=>{const sh=ships.find(s=>s.side===u.side);return {id:u.id,side:u.side,x:u.x,y:u.y,yaw:Math.atan2(u.x-sh.center.x-3.5,u.y-sh.center.z-3.5)}});
    return {t,expected};
   }""",home)
   pg.wait_for_function("CoriumThree.actorInfo().filter(r=>r.external&&['U01','U20'].includes(r.id)).length===2",timeout=90000)
   series=[]
   for age in [0,.12,.29,.45,.57,.58,.70,1.0]:
    obs=pg.evaluate("""([t,age])=>{TerritosWorld.render(c,W,H,state,1,cam,t+age,false,DPR);return {actors:CoriumThree.actorInfo(),effects:CoriumThree.state().effects,ships:CoriumThree.carrierInfo()}}""",[poses["t"],age])
    for want in poses["expected"]:
     got=next(r for r in obs["actors"] if r["id"]==want["id"] and r["side"]==want["side"])
     assert abs(math.atan2(math.sin(got["yaw"]-want["yaw"]),math.cos(got["yaw"]-want["yaw"])))<1e-6,(home,age,want,got)
     assert got["dropHeight"]>=0
     if age==0:assert got["dropHeight"]>=1.38
     if age>=.58:assert got["dropHeight"]<1e-8
     if age>=.58:assert abs(got["position"][0]-(want["x"]-3.5))<1e-5 and abs(got["position"][2]-(want["y"]-3.5))<1e-5
    if age in [.29,.45,.70]:pg.screenshot(path=str(out/f"site-{home}-drop-{age:.2f}.png"))
    series.append({"age":age,**obs})
   report.setdefault("drops",[]).append({"site":home,"samples":series})
  # Actual carrier command transition, not only static sample poses.
  journey=pg.evaluate("""()=>{
   state.pause=true;state.phase='command';state.ready=[false,false];state.captains=[];state.troops=[];state.fallen=[];state.boarders=[];state.site=[0,2];state.voyages=[null,null];state.events=[{type:'carrier',side:0,site:1}];state.elapsed=50;
   phaseAction();return {site:state.site[0],leg:state.voyages[0],t:state.elapsed}
  }""")
  assert journey["site"]==1 and journey["leg"]["from"]==0 and journey["leg"]["delta"]==1
  report["journey"]=[]
  for age in [.08,.44,.87,1.10,1.30,1.70]:
   v=pg.evaluate("""([t,a])=>{state.pause=true;TerritosWorld.render(c,W,H,state,1,cam,t+a,false,DPR);return CoriumThree.carrierInfo().find(s=>s.side===0)}""",[journey["t"],age])
   assert v["external"] and v["clearance"]>=.1199
   report["journey"].append(v);pg.screenshot(path=str(out/f"flight-{age:.2f}.png"))
  assert report["journey"][-1]["flight"]["phase"]=="docked"
  assert not errors,errors
  report["passed"]=True;browser.close()
finally:
 srv.shutdown();(out/"carrier-qa.json").write_text(json.dumps(report,indent=2)+"\n")
print("Union carrier exact GLB: 96 voyage samples, four dock pairs and eight airborne deployments passed")
