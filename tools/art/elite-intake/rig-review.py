import base64,json,sys,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from io import BytesIO
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from playwright.sync_api import sync_playwright
p=Path(sys.argv[1]).resolve()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
s=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(p)))
threading.Thread(target=s.serve_forever,daemon=True).start()
report={"approved":False,"deployed":False,"renderer":"actual Three.js WebGL","warnings":[]}
expected=["idle","walk","attack","guard","hit","dodge","critical","heal","death","deploy","retreat","cast","skill"]
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
        page=b.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{s.server_port}/rig-review.html")
        page.wait_for_function("window.ready===true",timeout=90000)
        info=page.evaluate("window.info");report["info"]=info
        assert len(info["bones"])==15 and info["independentSkeleton"] and info["triangles"]==19572 and all(info["materialMaps"])
        assert [c["name"] for c in info["clips"]]==expected
        def render(name,f,angle=45,res=256):
            im=Image.open(BytesIO(base64.b64decode(page.evaluate("a=>render(...a)",[name,f,angle,res])))).convert("RGBA")
            assert im.getbbox(),(name,f,angle)
            return im
        # The source and rigged rest pose must have equal visual silhouettes and color.
        parity=[]
        for angle in range(0,360,45):
            a=np.asarray(render("source",0,angle)).astype(float)/255
            c=np.asarray(render("rest",0,angle)).astype(float)/255
            u=(a[:,:,3]>.25)|(c[:,:,3]>.25)
            parity.append({"angle":angle,"mae":float(np.abs(a-c)[u].mean()),"iou":float(((a[:,:,3]>.25)&(c[:,:,3]>.25)).sum()/u.sum())})
        report["restParity"]=parity
        assert all(x["mae"]<.018 and x["iou"]>.985 for x in parity),parity
        font=lambda n:ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",n)
        sheet=Image.new("RGB",(1152,7*206+60),(25,34,43));d=ImageDraw.Draw(sheet)
        d.text((12,12),"CORIUM | U01 TRIPO - 13 motion candidate / actual GLB",font=font(24),fill="white")
        rows={}
        for i,name in enumerate(expected):
            samples=[]
            for f in np.linspace(0,1,13):
                samples.append(page.evaluate("a=>metrics(...a)",[name,float(f)]))
            rows[name]={"peakMovedVertices":max(m["movedVertices"] for m in samples),"peakMotion":max(m["maxMotion"] for m in samples),"minY":min(m["minY"] for m in samples),"maxY":max(m["maxY"] for m in samples),"worstMeanEdgeDistortion":max(m["meanEdgeDistortion"] for m in samples),"worstSevereEdgeFraction":max(m["severeEdgeFraction"] for m in samples)}
            assert rows[name]["peakMovedVertices"]>10,name
            if rows[name]["minY"]<-.025:report["warnings"].append(name+": non-foot mesh may penetrate ground")
            if rows[name]["worstSevereEdgeFraction"]>.025:report["warnings"].append(name+": inspect fused armor/equipment deformation")
            x=(i%2)*576;y=54+(i//2)*206
            d.text((x+8,y),name,font=font(19),fill=(213,234,245))
            for k,f in enumerate([0,.25,.5,.75,.99]):
                im=render(name,f,45,112);sheet.paste(im,(x+5+k*114,y+30),im)
            # Distinct side and 56px samples, for the real pixel readability gate.
            for angle in [0,45,90,180,270]:
                render(name,.45,angle,256).save(p/f"motion-{name}-{angle:03d}.png")
            render(name,.45,45,56).resize((224,224),Image.Resampling.NEAREST).save(p/f"pixel-{name}.png")
        report["motions"]=rows;sheet.save(p/"U01-13-motion-review.png")
        report["browserErrors"]=errors;assert not errors
        report["mechanicalPass"]=True;report["visualApprovalPending"]=True
        b.close()
finally:
    s.shutdown();(p/"rig-render-report.json").write_text(json.dumps(report,indent=2)+"\n")
