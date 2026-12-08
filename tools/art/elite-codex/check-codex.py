"""Real menu QA: locked and owned dossiers, real GLBs, rotation, token and cleanup."""
import sys,json,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root,out=map(lambda p:Path(p).resolve(),sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
manifest=json.loads((root/"assets/three/elite-glb-manifest.json").read_text())
identity=json.loads((root/"assets/three/elite-identity-manifest.json").read_text())
assert identity["passed"] and len(identity["units"])==20
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def handle(self):
  try:super().handle()
  except (ConnectionResetError,BrokenPipeError):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
report={"passed":False,"units":{}}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
  page=browser.new_page(viewport={"width":844,"height":390},device_scale_factor=1,has_touch=True,is_mobile=True)
  errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto(f"http://127.0.0.1:{srv.server_port}/");page.wait_for_function("CoriumThree.state().loadState==='ready'")
  # On the home screen the navbar is intentionally hidden; use its visible shortcut.
  page.locator('.homeLinks [data-page="elites"]').click()
  for uid in ["U01","U13","U20","B01"]:
   page.locator(f'[data-elite="{uid}"]').click()
   stage=page.locator("#eliteExhibit");stage.wait_for()
   page.wait_for_function("document.querySelector('#eliteExhibit')?.dataset.modelState==='ready'",timeout=90000)
   assert stage.locator("canvas").count()==1
   kind=stage.get_attribute("data-model-kind");expected=next((m for m in manifest["models"] if m["id"]==uid),None)
   if expected:
    assert kind=="external" and stage.get_attribute("data-model-sha")==expected["sha256"]
    assert identity["units"][uid]["modelSha256"]==expected["sha256"]
   else:assert kind=="legacy"
   page.locator("[data-model-reset]").click()
   a=float(stage.get_attribute("data-yaw"))
   for _ in range(8):page.locator("[data-model-right]").click()
   b=float(stage.get_attribute("data-yaw"));assert abs(b-a-6.283185307179586)<1e-6,(a,b)
   canvas=stage.locator("canvas");bounds=canvas.bounding_box()
   page.mouse.move(bounds["x"]+bounds["width"]*.3,bounds["y"]+bounds["height"]*.5);page.mouse.down();page.mouse.move(bounds["x"]+bounds["width"]*.7,bounds["y"]+bounds["height"]*.5,steps=5);page.mouse.up()
   c=float(stage.get_attribute("data-yaw"));assert abs(c-b)>.1,(b,c)
   assert stage.locator(".eliteBust").evaluate("im=>im.complete&&im.naturalWidth>0")
   assert stage.locator("#sheetToken img").evaluate("im=>im.complete&&im.naturalWidth>0")
   page.screenshot(path=str(out/f"{uid}-dossier.png"))
   report["units"][uid]={"kind":kind,"modelSha256":stage.get_attribute("data-model-sha"),"rotation360":True,"drag":True,"portrait":True,"token":True}
   page.locator("#sheetBack").click();assert page.locator("#eliteExhibit canvas").count()==0
  assert not errors,errors;browser.close()
 report["passed"]=True
finally:
 srv.shutdown();(out/"codex-qa.json").write_text(json.dumps(report,indent=2)+"\n")
