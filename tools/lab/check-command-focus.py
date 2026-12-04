"""Exercise the round transition and each Done/Ready button on an installed BETA artifact."""
import argparse
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser()
p.add_argument("player",type=Path)
p.add_argument("--engine",choices=["chromium","webkit"],default="chromium")
p.add_argument("--url")
args=p.parse_args()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=args.player))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=getattr(pw,args.engine).launch(executable_path="/usr/bin/chromium" if args.engine=="chromium" else None)
    page=b.new_page(viewport={"width":844,"height":390},has_touch=True,is_mobile=True,ignore_https_errors=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(args.url or f"http://127.0.0.1:{server.server_port}/")
    page.locator("#homeStart").tap()
    page.evaluate("""()=>{start({skillSides:[]});tick=()=>{};
      state.mines=[];state.obstacles=[];state.captains=[makeCaptain('U01',0,2,4),makeCaptain('U02',0,3,4),makeCaptain('U03',0,4,4),
      makeCaptain('B02',1,4,3),makeCaptain('U04',0,2,5)];state.captains[4].live=false;commandStart()}""")
    visited=[]
    ready=page.locator("#readyBtn")
    assert ready.is_enabled()
    ready.tap();assert page.evaluate("state.ready[0]&&state.captains.filter(u=>!u.side&&u.live).every(u=>!u.commandComplete)")
    ready.tap();page.evaluate("focusPendingElite(true)")
    for _ in range(3):
        assert ready.is_enabled()
        unit=page.evaluate("selection.id")
        assert unit not in visited and unit in ("U01","U02","U03")
        visited.append(unit)
        if len(visited)==1:
            page.locator('[data-mode=guard]').tap()
            assert page.evaluate("selection.order?.kind==='guard'")
            assert ready.is_enabled()
        page.locator(".unitDone").tap()
    assert ready.is_enabled() and page.evaluate("selection===null&&!state.ready[0]&&state.phase==='command'")
    ready.tap();assert page.evaluate("state.ready[0]")
    ready.tap();assert page.evaluate("!state.ready[0]")
    page.evaluate("showCaptain(state.captains[0])");page.locator(".unitDone").tap()
    assert ready.is_enabled()
    ready.tap()
    assert page.evaluate("state.ready[0]&&state.captains[0].commandComplete===false")
    assert not errors,errors
    print(args.engine,visited,"early ready, cancellation, optional completion and automatic selection passed")
    b.close()
server.shutdown()
