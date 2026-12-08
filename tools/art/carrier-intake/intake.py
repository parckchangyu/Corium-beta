"""Inspect the unmodified owner-supplied carrier GLB in actual Three.js."""
import sys,json,hashlib,struct,base64,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from io import BytesIO
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve();raw=(root/"union.glb").read_bytes()
assert raw[:4]==b"glTF" and struct.unpack_from("<I",raw,4)[0]==2
n=struct.unpack_from("<I",raw,12)[0];g=json.loads(raw[20:20+n])
assert not any(x.get("uri") for x in g.get("buffers",[])+g.get("images",[])),"External resources not allowed"
report={"sourceSha256":hashlib.sha256(raw).hexdigest(),"bytes":len(raw),"asset":g["asset"],"nodes":g["nodes"],"images":len(g.get("images",[])),"approved":False,"deployed":False}
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  page=browser.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto(f"http://127.0.0.1:{srv.server_port}/intake.html");page.wait_for_function("window.ready===true",timeout=90000)
  report["geometry"]=page.evaluate("window.info")
  sheet=Image.new("RGB",(1280,1600),(19,31,43));d=ImageDraw.Draw(sheet);font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",18)
  for i,(yaw,el) in enumerate([(0,0),(90,0),(180,0),(270,0),(45,30),(135,30),(225,30),(315,30),(0,89.9),(90,89.9)]):
   im=Image.open(BytesIO(base64.b64decode(page.evaluate("p=>render(...p)",[yaw,el])))).convert("RGBA");assert im.getbbox()
   im.save(root/f"view-{yaw}-{el}.png");im=im.resize((300,300),Image.Resampling.LANCZOS)
   x=(i%4)*320;y=(i//4)*320;sheet.paste(im,(x+10,y+19),im);d.text((x+10,y+3),f"yaw {yaw} / elev {el}",font=font,fill="white")
  sheet=sheet.crop((0,0,1280,960));sheet.save(root/"carrier-intake-sheet.png")
  assert not errors,errors;browser.close()
finally:
 srv.shutdown();(root/"intake-report.json").write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps({k:report[k] for k in ("sourceSha256","bytes","geometry")}))
