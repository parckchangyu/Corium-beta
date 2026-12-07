"""Real Unity WebGL QA. No substitute renderer and no simulated pass.
Runs only on a genuine Unity WebGL player artifact.
"""
import functools
import hashlib
import http.server
import json
import pathlib
import sys
import threading
import time
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

player, output = map(pathlib.Path, sys.argv[1:3])
output.mkdir(parents=True, exist_ok=True)
assert (player / "index.html").is_file()
assert any(p.stat().st_size > 0 for p in (player / "Build").glob("*.wasm"))
report = {"type": "actual Unity WebGL software-rendered browser QA",
          "playerIndexSha256": hashlib.sha256((player / "index.html").read_bytes()).hexdigest(),
          "passed": False, "frames": [], "interaction": {}, "errors": []}
logs = []
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(player.resolve())))
threading.Thread(target=server.serve_forever, daemon=True).start()

def verify_frame(path, label):
    im = Image.open(path).convert("RGB")
    w,h = im.size
    # Exclude debug HUD, outer browser borders and empty sea at edges.
    crop = im.crop((int(w*.24), int(h*.31), int(w*.76), int(h*.79)))
    small = crop.resize((96,96))
    stat = ImageStat.Stat(small)
    colors = len(small.quantize(colors=128).getcolors())
    deviation = sum(stat.stddev)/3
    pink = sum(1 for r,g,b in small.getdata() if r>190 and b>150 and g<65)/9216
    row = {"label":label,"size":[w,h],"colors":colors,"stddev":deviation,
           "magentaFraction":pink,"sha256":hashlib.sha256(path.read_bytes()).hexdigest()}
    report["frames"].append(row)
    if colors < 24 or deviation < 8 or pink > .08:
        raise AssertionError(f"Blank, low-information or magenta shader-failure frame: {row}")
    return im

def wait_message(page, marker, timeout=180):
    deadline=time.monotonic()+timeout
    while time.monotonic()<deadline:
        if any(marker in x["text"] for x in logs):
            return
        if report["errors"]:
            raise AssertionError(report["errors"])
        page.wait_for_timeout(250)
    raise TimeoutError("Unity runtime marker not seen: "+marker)

try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=[
            "--use-angle=swiftshader","--enable-unsafe-swiftshader","--enable-webgl",
            "--ignore-gpu-blocklist","--disable-dev-shm-usage"])
        page=browser.new_page(viewport={"width":1280,"height":900},device_scale_factor=1)
        page.on("console",lambda m:logs.append({"type":m.type,"text":m.text[:3000]}))
        page.on("pageerror",lambda e:report["errors"].append(str(e)[:3000]))
        page.on("dialog",lambda d:(report["errors"].append("dialog: "+d.message[:500]),d.dismiss()))
        page.on("response",lambda r:report["errors"].append(f"HTTP {r.status}: {r.url}") if r.status>=400 and "/Build/" in r.url else None)
        page.goto(f"http://127.0.0.1:{server.server_port}/",wait_until="domcontentloaded",timeout=60000)
        canvas=page.locator("canvas").first
        canvas.wait_for(state="visible",timeout=180000)
        wait_message(page,"CORIUM_QA_READY")
        page.wait_for_timeout(1500)
        a_path=output/"unity-desktop-A.png"
        canvas.screenshot(path=str(a_path),timeout=60000)
        a=verify_frame(a_path,"desktop initial")
        # The Unity default desktop template uses a canvas in CSS pixels; scale
        # debug IMGUI button positions to its intrinsic render dimensions.
        box=canvas.bounding_box()
        dims=canvas.evaluate("(c) => ({w:c.width,h:c.height})")
        assert box and dims["w"]>0 and dims["h"]>0
        # Unity prototype: panel starts at (10,10), width 410, then 3 labels
        # and horizontal A/B/C/D row. Probe B region only, do not click A/C/D.
        found=False
        for y in (72,78,84,90,96,102,108):
            x=box["x"]+160*box["width"]/dims["w"]
            yy=box["y"]+y*box["height"]/dims["h"]
            page.mouse.click(x,yy)
            page.wait_for_timeout(100)
            if any("CORIUM_QA_SITE 1" in m["text"] for m in logs):
                found=True
                break
        if not found:
            raise AssertionError("B-site carrier relocation was not observed; inspect screenshot and HUD layout")
        report["interaction"]["carrierRelocatedToB"]=True
        page.wait_for_timeout(1800)
        b_path=output/"unity-desktop-B.png"
        canvas.screenshot(path=str(b_path),timeout=60000)
        b=verify_frame(b_path,"desktop relocated")
        diff=sum(ImageStat.Stat(ImageChops.difference(a.resize((192,144)),b.resize((192,144)))).mean)/3
        report["interaction"]["cameraMeanPixelDelta"]=diff
        if diff<2:
            raise AssertionError("Carrier relocation did not materially change the rendered frame")
        page.mouse.click(box["x"]+box["width"]*.5,box["y"]+box["height"]*.5)
        wait_message(page,"CORIUM_QA_CELL",timeout=12)
        report["interaction"]["cellSelected"]=True
        # Narrow viewport check is a separate browser configuration, not an iPhone.
        mobile=browser.new_page(viewport={"width":430,"height":932},device_scale_factor=1,
                                is_mobile=True,has_touch=True)
        mobile.on("console",lambda m:logs.append({"type":m.type,"text":m.text[:3000]}))
        mobile.on("pageerror",lambda e:report["errors"].append(str(e)[:3000]))
        mobile.on("dialog",lambda d:(report["errors"].append("mobile dialog: "+d.message[:500]),d.dismiss()))
        # Remove earlier readiness messages so this requires an independent boot.
        logs.append({"type":"info","text":"mobile test begins"})
        start=len(logs)
        mobile.goto(f"http://127.0.0.1:{server.server_port}/",wait_until="domcontentloaded",timeout=60000)
        mc=mobile.locator("canvas").first
        mc.wait_for(state="visible",timeout=180000)
        deadline=time.monotonic()+180
        while not any("CORIUM_QA_READY" in q["text"] for q in logs[start:]):
            if time.monotonic()>deadline:raise TimeoutError("narrow viewport Unity startup")
            mobile.wait_for_timeout(250)
        mobile.wait_for_timeout(1500)
        mobile_path=output/"unity-narrow-viewport.png"
        mc.screenshot(path=str(mobile_path),timeout=60000)
        verify_frame(mobile_path,"narrow viewport")
        if report["errors"]:raise AssertionError(report["errors"])
        if any("CORIUM_QA_READY" in x["text"] for x in logs if x["type"]=="error"):
            raise AssertionError("unexpected error marker")
        browser.close()
        report["passed"]=True
except Exception as exc:
    report["failure"]=str(exc)
    raise
finally:
    server.shutdown()
    (output/"browser-log.json").write_text(json.dumps(logs,indent=2),encoding="utf8")
    (output/"render-report.json").write_text(json.dumps(report,indent=2),encoding="utf8")
