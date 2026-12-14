"""Render face portraits and faction tokens from exact approved GLBs; no generative redraw."""
import os,sys,json,base64,hashlib,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from io import BytesIO
import numpy as np
from PIL import Image,ImageOps,ImageDraw,ImageChops,ImageFilter,ImageFont
from playwright.sync_api import sync_playwright
root,out=map(lambda p:Path(p).resolve(),sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
asset=root/"assets/three";manifest=json.loads((asset/"elite-glb-manifest.json").read_text());entries=manifest["models"]
full_roster=manifest.get("style")=="miniature-5" or "--full-roster" in sys.argv[3:]
prefixes="UBA" if full_roster else "U"
expected={f"{prefix}{i:02d}" for prefix in prefixes for i in range(1,21)}
assert len(entries)==len(expected) and {m["id"] for m in entries}==expected
assert len({m["sha256"] for m in entries})==len(expected)
portraits=root/"territos/v17/portraits";compat=root/"territos/v16/portraits";tokens=root/"territos/v17/tokens"
compat.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
royals=manifest.get("monarch",[]) if full_roster else []
royal_files={tokens/(m["id"]+".webp") for m in royals}
if royals:
 assert {m["id"] for m in royals}=={f"M{i:02d}" for i in range(1,21)}
 royal_files.add(tokens/"monarch-back.webp")
 royal_files.update(portraits/(e["id"]+".webp") for e in royals)
protected={p:sha(p) for d in (portraits,tokens) for p in d.glob("*.webp") if p not in royal_files and p.stem not in {m["id"] for m in entries}}
backs={p:Image.open(tokens/(f+"-back.webp")).convert("RGBA") for p,f in zip(prefixes,["union","black_comet","astra"])}
colors={
 "U":([10,22,36],[43,84,109],(89,204,233),"#162c3d","#8ba8b4","#d1e7e6"),
 "B":([30,13,19],[113,50,30],(255,153,85),"#3b191d","#c1704b","#ffe4ab"),
 "M":([16,16,27],[95,77,49],(255,208,122),"#281e14","#dca84f","#fff5d2"),
 "A":([6,27,28],[35,104,86],(132,240,178),"#153938","#70b99c","#f9f4c0")
}
materials=root/"_token-materials.js";materials.write_bytes((Path(__file__).parent/"token-materials.js").read_bytes())
preview=root/"_elite-identity-build.html";preview.write_text((Path(__file__).parent/"identity-render.html").read_text(),encoding="utf8")
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def handle(self):
  try:super().handle()
  except (ConnectionResetError,BrokenPipeError):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
def decode(s):
 im=Image.open(BytesIO(base64.b64decode(s))).convert("RGBA")
 assert im.size==(512,512) and im.getchannel("A").getbbox()
 assert np.count_nonzero(np.asarray(im.getchannel("A")))>10000
 return im
# Bake a shared pixel grid into the player files. Keep dimensions, alpha,
# identity hashes and the source GLB artwork independent of display density.
def dot(im,n):
 return im.resize((n,n),Image.Resampling.LANCZOS).resize(im.size,Image.Resampling.NEAREST)
# A 448 px face has roughly three display pixels per dot.
TOKEN_GRID=149
def press(path):
 with Image.open(path) as image: tok=dot(image.convert("RGBA"),TOKEN_GRID)
 tok.save(path,"WEBP",lossless=True,method=5)
 return tok
def portrait(raw,prefix):
 dark,light,edge,*_=colors[prefix]
 y,x=np.mgrid[:512,:512];t=np.clip(1-np.sqrt(((x-256)/350)**2+((y-196)/365)**2),0,1)
 a=(np.array(dark)*(1-t[...,None])+np.array(light)*t[...,None]).astype(np.uint8)
 b=Image.fromarray(a,"RGB").convert("RGBA")
 shadow=Image.new("RGBA",raw.size,(4,8,12,0));shadow.putalpha(raw.getchannel("A").filter(ImageFilter.GaussianBlur(5)).point(lambda n:int(n*.55)))
 b.alpha_composite(shadow,(5,5));b.alpha_composite(raw)
 d=ImageDraw.Draw(b);d.line([(18,56),(18,18),(56,18)],fill=edge,width=2);d.line([(456,494),(494,494),(494,456)],fill=edge,width=2)
 return dot(b.convert("RGB").resize((256,256),Image.Resampling.LANCZOS),64)
def token(raw,prefix):
 back=backs[prefix]
 _,_,_,dark,mid,light=colors[prefix]
 template=ImageOps.mirror(back).resize((448,448),Image.Resampling.LANCZOS)
 mask=Image.new("L",(448,448));ImageDraw.Draw(mask).polygon([(130,152),(162,150),(177,134),(181,114),(282,114),(317,146),(317,347),(280,380),(161,380),(130,349)],fill=255)
 if prefix!="U":
  # Respect the actual coin or leaf alpha, including the stem cutout.
  mask=Image.new("L",template.size)
  ImageDraw.Draw(mask).ellipse((82,82,366,366) if prefix=="B" else (116,108,332,352),fill=255)
  mask=ImageChops.multiply(mask,template.getchannel("A").filter(ImageFilter.MinFilter(9)))
 size=267 if prefix=="U" else 304 if prefix=="B" else 253
 src=raw.resize((size,size),Image.Resampling.LANCZOS)
 lum=ImageOps.autocontrast(ImageOps.grayscale(src),cutoff=1)
 tinted=ImageOps.colorize(lum,dark,light,mid=mid).convert("RGBA");tinted.putalpha(src.getchannel("A"))
 relief=Image.new("RGBA",template.size);relief.alpha_composite(tinted,(90,115) if prefix=="U" else ((448-size)//2,(448-size)//2+14))
 alpha=ImageChops.multiply(relief.getchannel("A"),mask);relief.putalpha(alpha)
 shadow=Image.new("RGBA",template.size,(8,9,7,0));shadow.putalpha(alpha.filter(ImageFilter.MaxFilter(3)).point(lambda v:int(v*.42)))
 outline=template.getchannel("A")
 template.alpha_composite(shadow,(1,2));template.alpha_composite(relief)
 if prefix!="U":template.putalpha(outline)
 return template
report={"schema":1,"render":"review GLBs" if manifest.get("reviewOnly") else "actual approved GLB geometry, source-preserving texture; no AI redraw","units":{},"passed":False}
sheet=Image.new("RGB",(1200,1250*len(prefixes)),(17,28,38));d=ImageDraw.Draw(sheet);font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",16)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
  page=browser.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto(f"http://127.0.0.1:{server.server_port}/{preview.name}");page.wait_for_function("window.ready===true",timeout=90000)
  for index,e in enumerate(sorted(entries,key=lambda m:m["id"])):
   uid=e["id"];r=page.evaluate("id=>capture(id)",uid);assert r["sha256"]==e["sha256"]
   raw=decode(r["portrait"]);full=decode(r["full"]);face=portrait(raw,uid[0])
   pp=portraits/(uid+".webp");tp=tokens/(uid+".webp");face.save(pp,"WEBP",lossless=True,method=5)
   if uid.startswith("A"):
    tp.write_bytes(base64.b64decode(r["token"]))
   else:
    tok=token(raw,uid[0]);tok.save(tp,"WEBP",lossless=True,method=5)
   tok=press(tp)
   (compat/(uid+".webp")).write_bytes(pp.read_bytes())
   assert face.size==(256,256) and tok.size==(448,448)
   report["units"][uid]={"modelSha256":r["sha256"],"portraitSha256":sha(pp),"tokenSha256":sha(tp),"head":r["head"],"bounds":r["bounds"]}
   x=(index%4)*300;y=(index//4)*250;d.rectangle((x+4,y+4,x+296,y+246),fill=(26,42,54))
   d.text((x+10,y+10),uid,font=font,fill=(214,230,239))
   full=full.resize((145,145),Image.Resampling.LANCZOS);sheet.paste(full,(x+4,y+42),full)
   sheet.paste(face.resize((112,112),Image.Resampling.LANCZOS),(x+155,y+24))
   tok=tok.resize((103,103),Image.Resampling.LANCZOS);sheet.paste(tok,(x+158,y+139),tok)
  report["monarch"]={}
  for e in royals:
   uid=e["id"];r=page.evaluate("id=>capture(id)",uid);assert r["sha256"]==e["sha256"]
   tp=tokens/(uid+".webp");tp.write_bytes(base64.b64decode(r["token"]))
   press(tp)
   pp=portraits/(uid+".webp")
   portrait(decode(r["portrait"]),"M").save(pp,"WEBP",lossless=True,method=5)
   (compat/pp.name).write_bytes(pp.read_bytes())
   if r["back"]:
    back=tokens/"monarch-back.webp";back.write_bytes(base64.b64decode(r["back"]))
    report["monarchBackSha256"]=sha(back)
   report["monarch"][uid]={"portraitSha256":sha(pp),"modelSha256":r["sha256"],"tokenSha256":sha(tp)}
  assert len({m["tokenSha256"] for m in report["monarch"].values()})==len(royals)
  for p in royal_files:
   with Image.open(p) as im:
    if p.parent==portraits:assert im.size==(256,256) and im.getbbox()
    else:assert im.size==(448,448) and im.mode=="RGBA" and im.getbbox()
  assert not errors,errors;browser.close()
 assert all(sha(p)==v for p,v in protected.items()),"Changed non-wave3 identity assets"
 if full_roster:
  for p in tokens.glob("*-back.webp"):press(p)
  report["monarchBackSha256"]=sha(tokens/"monarch-back.webp")
  report["dotPixels"]={"portraits":64,"tokens":TOKEN_GRID}
 assert len({v["portraitSha256"] for v in report["units"].values()})==len(expected)
 assert len({v["tokenSha256"] for v in report["units"].values()})==len(expected)
 report["passed"]=True;sheet.save(out/("roster-60-model-portrait-token.png" if full_roster else "union-20-model-portrait-token.png"))
 (asset/"elite-identity-manifest.json").write_text(json.dumps(report,indent=2)+"\n")
 # Refresh art provenance if the compatibility render already produced a report.
 p=asset/"unit-art-manifest-v1313.json"
 if p.exists():
  art=json.loads(p.read_text())
  for uid,r in report["units"].items():
   art["units"][uid].update(portraitHash=r["portraitSha256"],tokenHash=r["tokenSha256"],portraitStyle="actual-glb-bust",tokenStyle="actual-glb-relief",identityModelSha256=r["modelSha256"])
  p.write_text(json.dumps(art,ensure_ascii=False,indent=2)+"\n")
 build=root/"three-build.json"
 if build.exists():
  j=json.loads(build.read_text());j["portraitStyle"]="actual-glb-bust for Union U01-U20; legacy elsewhere";j["tokenStyle"]="actual-glb-relief for Union U01-U20; legacy elsewhere";j["eliteIdentityManifestHash"]=sha(asset/"elite-identity-manifest.json")
  if full_roster:j.update(portraitStyle="actual-glb-bust",tokenStyle="actual-glb-relief",dotPixels=report["dotPixels"])
  if "unitArtAssets" in j and p.exists():j["unitArtAssets"].update(manifestHash=sha(p),portraitStyle=j["portraitStyle"],tokenStyle=j["tokenStyle"])
  build.write_text(json.dumps(j,ensure_ascii=False,indent=2)+"\n")
finally:
 server.shutdown();materials.unlink(missing_ok=True);preview.unlink(missing_ok=True)
 (out/"identity-render-report.json").write_text(json.dumps(report,indent=2)+"\n")
print(f"{len(entries)} model-matched portraits and tokens rendered. Protected assets preserved.")
