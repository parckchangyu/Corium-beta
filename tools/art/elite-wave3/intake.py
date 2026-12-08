"""Inspect actual source mesh and WebGL orthographic views; no source edits."""
import sys,json,struct,hashlib,base64,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from io import BytesIO
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright
p=Path(sys.argv[1]).resolve()
src=(p/"source.glb").read_bytes()
assert src[:4]==b"glTF"
n=struct.unpack_from("<I",src,12)[0]
j=json.loads(src[20:20+n]);raw=src[28+n:]
report={"sourceSha256":hashlib.sha256(src).hexdigest(),"bytes":len(src),"nodes":j["nodes"],"skins":len(j.get("skins",[])),"animations":len(j.get("animations",[])),"images":len(j.get("images",[])),"meshes":len(j["meshes"]),"approved":False,"deployed":False}
assert len(j["meshes"])==1 and len(j["nodes"])==1 and not j.get("skins"),"Source topology differs; manual intake needed"
pr=j["meshes"][0]["primitives"][0]
def read(i):
 a=j["accessors"][i];v=j["bufferViews"][a["bufferView"]];start=v.get("byteOffset",0)+a.get("byteOffset",0)
 assert not v.get("byteStride") and a["componentType"]==5126 and a["type"]=="VEC3"
 return np.frombuffer(raw,dtype="<f4",count=a["count"]*3,offset=start).reshape(-1,3).copy()
v=read(pr["attributes"]["POSITION"]);v=v[:,[2,1,0]]*[-1,1,1];v-=np.array([(v[:,0].min()+v[:,0].max())/2,v[:,1].min(),(v[:,2].min()+v[:,2].max())/2]);v*=1.05/v[:,1].max()
report["meshBounds"]={"min":v.min(0).tolist(),"max":v.max(0).tolist()}
report["heightBands"]=[{"y":round(float(y),2),"count":int(len(b)),"min":b.min(0).tolist(),"max":b.max(0).tolist(),"median":np.median(b,0).tolist()} for y in np.arange(0,1.05,.05) if len(b:=v[(v[:,1]>=y)&(v[:,1]<y+.05)])]
np.savez_compressed(p/"vertices.npz",position=v)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(p)));threading.Thread(target=srv.serve_forever,daemon=True).start()
font=lambda n:ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",n)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
  page=browser.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto(f"http://127.0.0.1:{srv.server_port}/intake.html");page.wait_for_function("window.ready===true",timeout=90000)
  report["renderInfo"]=page.evaluate("window.info")
  sheet=Image.new("RGB",(1536,840),(25,34,43));d=ImageDraw.Draw(sheet)
  for i,(ang,el) in enumerate([(0,0),(90,0),(180,0),(270,0),(45,30),(135,30),(225,30),(315,30)]):
   im=Image.open(BytesIO(base64.b64decode(page.evaluate("a=>render(...a)",[ang,el,384])))).convert("RGBA")
   assert im.getbbox(),(ang,el)
   im.save(p/f"view-{ang:03}-{el:02}.png")
   x=(i%4)*384;y=(i//4)*420;sheet.paste(im,(x,y+26),im);d.text((x+12,y+5),f"{ang} deg / elevation {el}",font=font(16),fill="white")
  sheet.save(p/"intake-sheet.png");report["browserErrors"]=errors;assert not errors
  browser.close()
finally:
 srv.shutdown();(p/"intake-report.json").write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps({k:report[k] for k in ["sourceSha256","bytes","meshBounds","renderInfo"]}))
