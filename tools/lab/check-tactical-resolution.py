"""Replay the same blocked route and two-sided damage against either packaged player."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source')
    ap.add_argument('--baseline',action='store_true')
    ap.add_argument('--browser',choices=('chromium','webkit'),default='chromium')
    ap.add_argument('--executable')
    ap.add_argument('--capture',type=Path)
    args=ap.parse_args()
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=args.source))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=getattr(pw,args.browser).launch(executable_path=args.executable)
            page=browser.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.locator('#homeStart').tap()
            page.locator('#go').tap()
            page.wait_for_function('state.elapsed>.1')
            page.evaluate("""window.advanceTest=tick;tick=()=>{};hidePanels();state.troops=[];
              state.site=[0,2];state.obstacles=[];state.mines=[[1,3],[5,5],[6,2]];
              window.a=makeCaptain('U01',0,2,4);window.b=makeCaptain('B01',1,5,3);
              a.mov=4;a.rng=1;a.deployedAt=b.deployedAt=-10;state.captains=[a,b];cam=defaultBattleCamera();
              planMove(a,{x:4,y:4});planAttack(a,b,b);phaseAction();state.obstacles.push([3,4]);
              for(let n=0;n<59;n++)advanceTest(.05);
              cam.paintedAt=state.elapsed;updateHUD();""")
            position=page.evaluate('[a.x,a.y]')
            assert position==([2,4] if args.baseline else [4,4]),position
            page.evaluate("""window.drawTest=()=>TerritosWorld.render(ctx,W,H,state,stage,cam,state.elapsed,false);
              state.pause=true;$('toast').classList.remove('show');updateHUD();drawTest()""")
            if args.capture:
                args.capture.mkdir(parents=True,exist_ok=True)
                page.screenshot(path=str(args.capture/('before-route.png' if args.baseline else 'after-route.png')))
            page.evaluate("""settleHits([{source:a,target:b,damage:10,cue:'shot'},{source:b,target:a,damage:10,cue:'shot'}]);
              window.paints=[];const realText=ctx.fillText;ctx.fillText=function(t,...rest){paints.push([t,this.fillStyle]);return realText.call(this,t,...rest)};
              drawTest();ctx.fillText=realText;void 0;""")
            if not args.baseline:assert page.evaluate("paints.filter(([t,c])=>t==='-10'&&c==='#ff686d').length===2")
            if args.capture:
                page.screenshot(path=str(args.capture/('before-damage.png' if args.baseline else 'after-damage.png')))
            # Restore the native ticker and test a real orientation change in battle.
            page.evaluate("state.pause=false;tick=advanceTest;void 0")
            page.set_viewport_size({'width':390,'height':844})
            page.wait_for_function('LandscapeGate.blocked()')
            clock=page.evaluate('state.elapsed')
            page.wait_for_timeout(1100)
            assert page.evaluate('state.elapsed')==clock
            page.set_viewport_size({'width':844,'height':390})
            page.wait_for_function('t=>state.elapsed>t',arg=clock)
            print(args.browser,position,'damage labels and rotation passed')
            browser.close()
    finally:server.shutdown()

if __name__=='__main__':main()
