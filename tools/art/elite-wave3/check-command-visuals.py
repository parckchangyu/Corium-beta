"""Check real approved GLB movement ghosts, selection and saved attack lines on the field."""
import json,sys,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root,out=map(lambda p:Path(p).resolve(),sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
manifest=json.loads((root/"assets/three/elite-glb-manifest.json").read_text())
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def handle(self):
  try:super().handle()
  except (ConnectionResetError,BrokenPipeError):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
report={"passed":False}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
  page=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=1,has_touch=True,is_mobile=True)
  errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.on("console",lambda m:errors.append(m.text) if m.type=="error" and ("[CORIUM THREE]" in m.text or "THREE.WebGLProgram" in m.text or "Shader Error" in m.text) else None)
  page.goto(f"http://127.0.0.1:{srv.server_port}/");page.wait_for_function("CoriumThree.state().loadState==='ready'")
  page.locator("#homeStart").click()
  if page.locator('[data-stage="1"]').is_visible():page.locator('[data-stage="1"]').click()
  page.locator("#go").click()
  if page.locator("#cinemaSkip").is_visible():page.locator("#cinemaSkip").click()
  page.wait_for_function("CoriumThree.state().stage===1&&CoriumThree.state().frames>3")
  page.evaluate("""()=>{
    state.pause=true;state.phase='command';state.ready=[false,false];state.teams=['union','union'];state.site=[0,2];state.voyages=[null,null];
    state.mines=[];state.obstacles=[];state.wallCells=new Set();state.troops=[];state.fallen=[];state.boarders=[];
    state.captains=[makeCaptain('U01',0,2,5),makeCaptain('U04',0,4,5),makeCaptain('U06',1,4,2),makeCaptain('U08',0,5,4)];
    state.squadIds=[['U01','U04','U08'],['U06']];state.elapsed=10;state.time=0;
    const [a,b,foe,gunner]=state.captains;a.rng=2;a.mov=3;b.rng=2;b.mov=3;
    state.pause=false;
    if(!planMove(a,{x:2,y:4})||!planAttack(gunner,{x:5,y:3}))throw Error('Real reservation rejected');
    state.pause=true;
    selection=b;b.mode='move';pointer.preview=null;cam={...defaultBattleCamera(),zoom:1.42,dx:0,dy:0};
    TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);
  }""")
  page.wait_for_function("""()=>{TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);const a=CoriumThree.commandArtInfo();return a?.ghosts.some(g=>g.id==='U01'&&g.visible&&g.external&&g.styled)&&a.selected.some(s=>s.id==='U04'&&s.materialMeshes===0&&s.outlineOnly&&CoriumThree.pixelLayerInfo()?.outlined===1)}""",timeout=90000)
  def snapshot():
   return page.evaluate("""()=>{TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);return {art:CoriumThree.commandArtInfo(),orders:TerritosWorld.commandVisualInfo(),actors:CoriumThree.actorInfo(),pixel:CoriumThree.pixelLayerInfo(),mode:CoriumThree.state().mode}}""")
  data=snapshot();report["otherSelected"]=data
  assert data["mode"]=="three"
  assert data["orders"]["rangeMode"]=="move"
  assert data["orders"]["destinationTileFills"]==data["orders"]["attackTileFills"]==0
  assert len(data["orders"]["moveLines"])==len(data["orders"]["attackLines"])==1
  assert data["orders"]["moveLines"][0]["id"]=="U01" and data["orders"]["attackLines"][0]["id"]=="U08"
  assert data["orders"]["attackLines"][0]["from"]=={"x":5,"y":4} and data["orders"]["attackLines"][0]["to"]=={"x":5,"y":3}
  assert len(data["art"]["ghosts"])==1
  ghost=data["art"]["ghosts"][0];assert ghost["destination"]=={"x":2,"y":4} and ghost["opacity"]==.68 and ghost["visible"] and ghost["external"]
  assert ghost["signature"]==next(m["sha256"][:16] for m in manifest["models"] if m["id"]=="U01")
  assert len(data["art"]["selected"])==1 and data["art"]["selected"][0]["id"]=="U04" and data["art"]["selected"][0]["materialMeshes"]==0 and data["art"]["selected"][0]["outlineOnly"] and data["pixel"]["outlined"]==1
  assert len(data["actors"])==4,"Ghost must not enter the real actor map"
  page.screenshot(path=str(out/"command-other-selected.png"))
  page.evaluate("()=>{selection.mode=null;selection=state.captains[0];selection.mode='attack';pointer.preview=null;}")
  data=snapshot();report["ownerSelected"]=data
  assert [r["id"] for r in data["art"]["selected"]]==["U01"] and data["orders"]["rangeMode"]=="attack"
  assert not data["art"]["ghosts"] and not data["orders"]["moveLines"]
  assert page.evaluate("selection.commands.join()==='move'&&attackPreview(selection).origin===selection")
  page.screenshot(path=str(out/"command-owner-selected.png"))
  page.evaluate("()=>{selection.mode=null;}")
  assert snapshot()["art"]["ghosts"][0]["destination"]=={"x":2,"y":4}
  page.evaluate("""()=>{state.pause=false;
    if(!planAttack(selection,{x:2,y:3}))throw Error('Replacement rejected');
    state.pause=true;}""")
  data=snapshot();report["replaced"]=data
  assert not data["art"]["ghosts"] and not data["orders"]["moveLines"]
  attack=next(line for line in data["orders"]["attackLines"] if line["id"]=="U01")
  assert attack["from"]=={"x":2,"y":5} and attack["to"]=={"x":2,"y":3}
  page.evaluate("()=>{state.pause=false;cancelCommand(state.captains[3],'attack');cancelCommand(state.captains[0],'attack');state.pause=true;selection.mode=null;selection=null;}")
  data=snapshot();report["cancelled"]=data
  assert not data["art"]["ghosts"] and not data["art"]["selected"] and not data["orders"]["attackLines"] and not data["orders"]["moveLines"] and data["pixel"]["outlined"]==0
  page.evaluate("""()=>{state.pause=false;const a=state.captains[0];if(!planGuard(a))throw Error('Guard rejected');state.pause=true;selection=a;selection.mode=null}""")
  data=snapshot();report["guardSelected"]=data
  assert data["orders"]["rangeMode"]=="guard" and len(data["orders"]["guardCells"])==8
  assert all(max(abs(c["x"]-2),abs(c["y"]-5))==1 for c in data["orders"]["guardCells"])
  page.screenshot(path=str(out/"guard-selected.png"))
  page.evaluate("()=>{selection=state.captains[1];selection.mode=null}")
  data=snapshot();report["guardNotSelected"]=data
  assert not data["orders"]["guardCells"] and data["orders"]["rangeMode"] is None
  assert page.evaluate("state.captains[0].order.kind==='guard'")
  page.evaluate("""()=>{state.pause=false;selection=state.captains[2];if(!planGuard(selection))throw Error('Enemy guard rejected');state.pause=true}""")
  data=snapshot();report["enemyGuard"]=data
  assert not data["orders"]["guardCells"] and data["orders"]["rangeMode"] is None
  assert not errors,errors;report["passed"]=True;browser.close()
finally:
 srv.shutdown();(out/"command-art-report.json").write_text(json.dumps(report,indent=2)+"\n")
print("Actual GLB ghost, line-only reservations, outline-only selection and cancellation verified")
