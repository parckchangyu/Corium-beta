"""Check an uncompressed CORIUM 2.000 Web build in a fresh Chromium profile.

Install Pillow and playwright, then run python -m playwright install chromium
or point CORIUM_CHROMIUM at an existing Chromium executable. Run as a normal
user: python tools/unity-v2/verify-web.py unity/Corium/Build-Web evidence
"""
import argparse
import hashlib
from collections import Counter
import json
import os
import shutil
import struct
import sys
import threading
import time
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from urllib.parse import unquote, urlsplit

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

VERSION = "2.000"
MIME = {".wasm": "application/wasm", ".js": "text/javascript", ".html": "text/html",
        ".data": "application/octet-stream", ".glb": "model/gltf-binary"}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def staged_files(root):
    """Only these files will be reachable over HTTP."""
    files = {}

    def add(path):
        name = path.relative_to(root).as_posix()
        check(path.resolve() == path and path.is_file() and path.stat().st_size,
              f"Missing, empty or linked file: {name}")
        files["/" + name] = path

    add(root / "index.html")
    add(root / "CoriumGame.js")
    html = (root / "index.html").read_text(encoding="utf-8")
    check("{{{" not in html and "createUnityInstance" in html and VERSION in html,
          "Expected the processed CORIUM 2.000 Unity template")
    for suffix in (".loader.js", ".framework.js", ".data", ".wasm"):
        matches = list((root / "Build").glob("*" + suffix))
        check(len(matches) == 1, f"Expected one uncompressed Build/*{suffix}, got {len(matches)}")
        path = matches[0]
        add(path)
        check("Build/" + path.name in html, f"Unreferenced build file: {path.name}")
        if suffix == ".wasm":
            with path.open("rb") as f:
                check(f.read(8) == b"\0asm\x01\0\0\0", "Invalid WebAssembly header")

    folder = root / "StreamingAssets" / "Corium"
    models = list(folder.glob("*.glb"))
    check(len(models) == 168, f"Expected 168 GLBs, got {len(models)}")
    for path in models:
        add(path)
        with path.open("rb") as f:
            check(f.read(12) == struct.pack("<4sII", b"glTF", 2, path.stat().st_size),
                  f"Invalid GLB header or length: {path.name}")
    return files


@contextmanager
def serve(files):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            name = unquote(urlsplit(self.path).path)
            if name == "/favicon.ico":
                self.send_response(204)
                self.end_headers()
                return
            path = files.get(name)
            if path is None:
                self.send_error(404)
                return
            with path.open("rb") as src:
                self.send_response(200)
                self.send_header("Content-Type", MIME[path.suffix])
                self.send_header("Content-Length", str(path.stat().st_size))
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Security-Policy",
                                 "default-src 'self' blob: data:; script-src 'self' blob: 'unsafe-inline' 'unsafe-eval'; "
                                 "style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:")
                self.end_headers()
                shutil.copyfileobj(src, self.wfile)

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


# Observe a context acquired by Unity. Calling getContext on a blank canvas
# from the test itself would create a new WebGL context and mask boot failures.
OBSERVE = """() => {
  // Chromium can report ERR_ABORTED after Unity has drained a stream.
  // Observe the exact chunks read by the loader, without an extra fetch,
  // cloned body or a retry that might hide a broken transfer.
  window.modelReads = [];
  const body = Object.getOwnPropertyDescriptor(Response.prototype, "body");
  const modelStreams = new WeakMap();
  Object.defineProperty(Response.prototype, "body", {...body, get() {
    const stream = body.get.call(this);
    if (stream && this.ok && this.url && new URL(this.url).pathname.endsWith(".glb"))
      modelStreams.set(stream,decodeURIComponent(new URL(this.url).pathname));
    return stream;
  }});
  const getReader = ReadableStream.prototype.getReader;
  ReadableStream.prototype.getReader = function(...args) {
    const reader = getReader.apply(this,args), path = modelStreams.get(this);
    if (!path) return reader;
    const row = {path,bytes:0,sha256:null}, chunks = [], read = reader.read;
    window.modelReads.push(row);
    reader.read = async function(...input) {
      const result = await read.apply(this,input);
      if (!result.done) {
        chunks.push(result.value.slice()); row.bytes += result.value.byteLength;
      } else if (chunks.length) {
        const data = new Uint8Array(row.bytes);
        let pos = 0;
        for (const chunk of chunks) { data.set(chunk,pos); pos += chunk.byteLength; }
        chunks.length = 0;
        crypto.subtle.digest("SHA-256",data).then(hash => {
          row.sha256 = Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("");
        });
      }
      return result;
    };
    return reader;
  };
  // Observe actual buffers scheduled by the Unity player, including region
  // ambience and short impacts. A muted dummy clip cannot satisfy this test.
  window.cueStats = {loops:0,short:0};
  const startAudio = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function(...args) {
    const out=startAudio.apply(this,args);
    if (this.buffer && this.buffer.duration>0) {
      const data=this.buffer.getChannelData(0);
      if (data.some(v=>Math.abs(v)>.002)) {
        if (this.loop) window.cueStats.loops++;
        else if (this.buffer.duration<3) window.cueStats.short++;
      }
    }
    return out;
  };
  const contexts = new WeakMap(), original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(...args) {
    const ctx = original.apply(this, args);
    if (ctx instanceof WebGL2RenderingContext) contexts.set(this, ctx);
    return ctx;
  };
  window.readGameCanvas = () => {
    const c = document.querySelector('canvas#game'), gl = contexts.get(c);
    return gl && !gl.isContextLost() && c.clientWidth && c.clientHeight &&
      {width: gl.drawingBufferWidth, height: gl.drawingBufferHeight, version: gl.getParameter(gl.VERSION)};
  };
}"""


def menu_stats(png):
    """Sample actual HUD regions in the same virtual coordinates as Hud.cs."""
    image = Image.open(BytesIO(png)).convert("RGB")
    width, height = image.size
    k = min(width / 1080, height / 535)
    w, h = width / k, height / k

    def region(*coords):
        return image.crop(tuple(round(a * k) for a in coords))

    def bright(area):
        hist = area.convert("L").histogram()
        return round(sum(hist[160:]) / sum(hist), 5)

    button = region(w - 240, h - 132, w - 30, h - 26)
    title = region(27, 0, 332, 67)
    deck = region(25, h - 134, 638, h - 24)
    return {"titleBright": bright(title), "deckBright": bright(deck), "deployBright": bright(button)}


def inspect_player(page, url, files, evidence, report):
    errors = report["errors"]
    fetched = set()
    model_requests = Counter()
    late_aborts = []

    def requested(r):
        path = unquote(urlsplit(r.url).path)
        if path.endswith(".glb"):
            model_requests[path] += 1

    def failed(r):
        path = unquote(urlsplit(r.url).path)
        if r.failure == "net::ERR_ABORTED" and path.endswith(".glb") and path in fetched:
            late_aborts.append(path)
        else:
            errors.append(f"{r.failure}: {path}")

    def response(r):
        name = unquote(urlsplit(r.url).path)
        if r.ok:
            fetched.add(name)
        else:
            errors.append(f"HTTP {r.status} {name}")

    def console(msg):
        if msg.type == "error":
            errors.append(msg.text[:1000])
        elif msg.type == "warning" and len(report["warnings"]) < 24:
            report["warnings"].append(msg.text[:500])

    page.on("response", response)
    page.on("request", requested)
    page.on("requestfailed", failed)
    page.on("pageerror", lambda exc: errors.append(str(exc)[:1000]))
    page.on("console", console)
    page.on("crash", lambda _: errors.append("Chromium renderer crashed"))
    page.add_init_script(f"({OBSERVE})()")
    page.goto(url + "/index.html", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_function("""() => window['coriumReady'] === '2.000' && window.coriumView === 'menu' &&
                           !document.querySelector('main') && !!window.readGameCanvas()""",
                           timeout=150000)
    report["ready"] = page.evaluate("window['coriumReady']")
    report["loaded"] = sorted(fetched)
    missing = {p for p in files if not p.endswith(".glb")} - fetched
    check(not missing, f"Unity did not load {sorted(missing)}")
    for width, height in ((844, 390), (1280, 720)):
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_function("""([w,h]) => {
          const gl = window.readGameCanvas();
          return gl && Math.abs(gl.width-w)<=2 && Math.abs(gl.height-h)<=2;
        }""", arg=[width, height], timeout=20000)
        name = f"menu-{width}x{height}.png"
        frame = {"file": name, "context": page.evaluate("window.readGameCanvas()")}
        report["screens"].append(frame)
        # The ready callback fires in Awake, before the first OnGUI paint.
        for _ in range(8):
            page.wait_for_timeout(350)
            png = page.screenshot(path=evidence / name, timeout=15000)
            stats = frame["pixels"] = menu_stats(png)
            if stats["titleBright"] > .002 and stats["deckBright"] > .003 and \
                    .55 < stats["deployBright"] < .999:
                break
        else:
            raise ValueError(f"Blank or incomplete menu in {name}: {stats}")
    # Exercise IMGUI with an actual press and release across multiple frames.
    check(not errors, "Browser errors during Unity boot")
    page.mouse.click(1120, 626, delay=220)
    page.wait_for_function("""() => window.coriumView === 'battle' &&
                           window.coriumLoaded === window.coriumExpected && window.coriumLoaded >= 8""",
                           timeout=90000)
    page.wait_for_timeout(500)
    name = "battle-1280x720.png"
    png = page.locator("canvas#game").screenshot(path=evidence / name, timeout=15000)
    field = Image.open(BytesIO(png)).convert("L").crop((260, 105, 1020, 590))
    battle = page.evaluate("""() => ({context:window.readGameCanvas(),
        loaded: window.coriumLoaded, expected:window.coriumExpected})""")
    battle.update(file=name, fieldDeviation=round(ImageStat.Stat(field).stddev[0], 2))
    report["screens"].append(battle)
    report["loaded"] = sorted(fetched)
    check(battle["context"] and battle["fieldDeviation"] > 4, "Missing or blank battlefield")
    check(any(path.endswith(".glb") for path in fetched), "No GLB requests during deployment")
    check(not errors, "Browser errors during battle entry")
    s=page.evaluate("JSON.parse(CoriumGame.Snapshot())")
    check(len(s["mines"])==3 and len(s["workFaces"])==4, "Wrong mine layout")
    # Trigger actual taps on the dock, then capture all four layouts.
    page.mouse.click(90,661,delay=200)
    page.wait_for_timeout(450)
    for i,tab in enumerate(["mining","production","upgrade","move"]):
        if i:
            page.mouse.click(round((236+146*i)*1280/1080),445,delay=210)
            page.wait_for_timeout(420)
        data = page.screenshot(path=evidence / f"carrier-{tab}.png")
        # The active tab has a light fill. Sample the clear part above its text.
        bar = Image.open(BytesIO(data)).convert("L")
        active = []
        for j in range(4):
            x = round((236+146*j)*1280/1080)
            active.append(round(ImageStat.Stat(bar.crop((x-32,419,x+32,426))).mean[0]))
        report.setdefault("carrierTabs", {})[tab] = active
        check(active.index(max(active)) == i and active[i] > 125, f"Missing {tab} panel: {active}")
    report["audio"]=page.evaluate("window.cueStats")
    check(report["audio"]["short"]>=1 and report["audio"]["loops"]>=1, "No audible field PCM scheduled")
    page.wait_for_function("()=>modelReads.length>0 && modelReads.every(r=>r.sha256)", timeout=12000)
    reads = report["modelReads"] = page.evaluate("window.modelReads")
    check(Counter(row["path"] for row in reads) == model_requests, "Missing GLB body")
    for row in reads:
        path = row["path"]
        check(path in fetched and path in files and row["bytes"] == files[path].stat().st_size
              and row["sha256"] == hashlib.sha256(files[path].read_bytes()).hexdigest(),
              f"Incomplete or corrupt GLB stream: {path}")
    if late_aborts:
        report["warnings"].append({"abortedAfterVerifiedRead": late_aborts})
    check(not errors, "Browser errors during carrier operation")


def verify(root, evidence, report):
    files = staged_files(root)
    report["models"] = sum(p.endswith(".glb") for p in files)
    if os.name == "nt":
        import ctypes
        check(not ctypes.windll.shell32.IsUserAnAdmin(), "Use a non-elevated account")
    else:
        check(os.geteuid() != 0, "Run as a non-root user")
    # GitHub's disposable Ubuntu runners may restrict unprivileged user namespaces.
    hosted = os.getenv("GITHUB_ACTIONS") == "true" and os.getenv("RUNNER_ENVIRONMENT") == "github-hosted"
    report["sandbox"] = not (hosted and sys.platform == "linux")
    with serve(files) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CORIUM_CHROMIUM") or None,
            chromium_sandbox=report["sandbox"], headless=True,
            args=["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader",
                  "--enable-unsafe-swiftshader"])
        report["chromium"] = browser.version
        context = browser.new_context(viewport={"width": 1280, "height": 720},
                                      device_scale_factor=1, has_touch=True,
                                      service_workers="block", accept_downloads=False)
        context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url + "/")
                      else r.abort("blockedbyclient"))
        page = context.new_page()
        try:
            inspect_player(page, url, files, evidence, report)
        except Exception:
            try:
                page.screenshot(path=evidence / "failure.png", timeout=5000)
            except Exception:
                pass  # Keep the original failure if the renderer crashed.
            raise
        finally:
            browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("web_directory", type=Path)
    parser.add_argument("evidence_dir", type=Path)
    args = parser.parse_args()
    root, evidence = args.web_directory.resolve(), args.evidence_dir.resolve()
    if root == evidence or root in evidence.parents:
        parser.error("Place evidence outside the staged player")
    evidence.mkdir(parents=True, exist_ok=True)
    report = {"ok": False, "errors": [], "warnings": [], "screens": []}
    start = time.monotonic()
    try:
        verify(root, evidence, report)
        report["ok"] = True
    except Exception as exc:
        report["errors"].append(str(exc)[:3000])
    report["seconds"] = round(time.monotonic() - start, 2)
    output = json.dumps(report, ensure_ascii=False, indent=2)
    (evidence / "report.json").write_text(output + "\n", encoding="utf-8")
    print(output)
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
