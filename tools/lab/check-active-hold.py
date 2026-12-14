"""Check long presses and short taps on real skill list and command buttons."""
import argparse
from pathlib import Path
from functools import partial
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument("player",type=Path)
parser.add_argument("--engine",default="chromium",choices=["chromium","webkit"])
parser.add_argument("--url")
args=parser.parse_args()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=args.player))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=getattr(pw,args.engine).launch(executable_path="/usr/bin/chromium" if args.engine=="chromium" else None)
    page=b.new_page(viewport={"width":920,"height":450},has_touch=True,is_mobile=True,ignore_https_errors=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(args.url or f"http://127.0.0.1:{server.server_port}/")
    page.locator("#homeStart").tap()
    page.locator("#menuSkills").tap()
    page.locator('.bookTabs [data-kind="active"]').click()
    cdp=page.context.new_cdp_session(page) if args.engine=="chromium" else None
    def hold(button,expected):
        button.scroll_into_view_if_needed()
        rect=button.bounding_box()
        x,y=rect["x"]+rect["width"]/2,rect["y"]+rect["height"]/2
        if cdp:cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
        else:page.mouse.move(x,y);page.mouse.down()
        tip=page.locator("#heldSkillTip")
        tip.wait_for(timeout=2500)
        assert expected in tip.inner_text(),tip.inner_text()
        if cdp:cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        else:page.mouse.up()
        tip.wait_for(state="detached")
    card=page.locator('[data-skill-key="active/C01"]')
    hold(card,"1.2")
    assert card.is_visible()
    card.tap();assert page.locator(".bookDetail").is_visible()
    page.evaluate("""()=>{start({skillSides:[]});tick=()=>{};state.captains=[];state.mines=[];state.obstacles=[];
      window.holder=makeCaptain('B08',0,3,4);holder.activeSkills=['SB01'];state.captains.push(holder);phaseAction();showCaptain(holder);updateHUD()}""")
    skill=page.locator('[data-skills=SB01]');hp=page.evaluate("holder.curhp")
    hold(skill,"12%")
    assert page.evaluate("holder.curhp")==hp and page.evaluate("Object.keys(state.cooldowns).length")==0
    skill.tap()
    assert page.evaluate("holder.curhp")<hp and page.evaluate("state.skillMetrics.SB01.casts")==1
    assert not errors,errors
    print(args.engine,"list hold and short tap, battle hold with no spending or cooldown, next tap cast once")
    b.close()
server.shutdown()
