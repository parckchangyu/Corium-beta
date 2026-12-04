"""Verify the actual local soundtrack before input and after the first accepted gesture."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('source');ap.add_argument('--engine',default='chromium');ap.add_argument('--executable')
    args=ap.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=args.source)) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        for policy in (['no-user-gesture-required','document-user-activation-required'] if args.engine=='chromium' else ['native']):
            br=getattr(pw,args.engine).launch(executable_path=args.executable,args=[] if policy=='native' else ['--autoplay-policy='+policy])
            page=br.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
            page.add_init_script("""window.musicAttempts=[];const A=Audio;window.Audio=function(...args){const a=new A(...args);window.bgm=a;const play=a.play.bind(a);a.play=()=>{musicAttempts.push(a.src);return play()};return a}""")
            page.goto(f'http://127.0.0.1:{server.server_port}/');page.wait_for_function("musicAttempts.some(s=>s.includes('beyond-the-unknown.m4a'))")
            if policy=='no-user-gesture-required':page.wait_for_function('!bgm.paused&&bgm.currentTime>.1')
            if policy=='document-user-activation-required':assert page.evaluate('bgm.paused')
            page.touchscreen.tap(5,20)
            page.wait_for_function('!bgm.paused&&bgm.currentTime>.1',timeout=10000)
            page.locator('#homeStart').tap();page.locator('#go').tap()
            page.wait_for_function("bgm.src.includes('violet-horizon')&&!bgm.paused&&bgm.currentTime>.1")
            page.locator('#tacticsMenu').tap();page.locator('#musicBtn').tap();assert page.evaluate("bgm.paused&&!FieldMusic.enabled")
            page.reload();page.wait_for_timeout(350);assert page.evaluate('!musicAttempts.length&&!FieldMusic.enabled')
            print(args.engine,policy,'launch, first touch, sector playback and saved OFF passed',flush=True);br.close()
        server.shutdown()
if __name__=='__main__':main()
