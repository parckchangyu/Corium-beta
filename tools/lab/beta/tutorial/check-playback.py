"""Run against an emitted BETA player, using a fresh local profile only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import sys

from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify(page, width, height):
    page.set_viewport_size(dict(width=width, height=height))
    evaluate = page.evaluate

    def tap(selector):
        page.locator('#training ' + selector).first.tap()

    def hull(side):
        x, y = evaluate("""side=>{
          const mark=document.querySelector('#training .hullGuide'),r=mark.getBoundingClientRect();
          const x=r.x+r.width/2,y=r.y+r.height/2;
          if(!onCarrierHull(x,y,side)||document.elementFromPoint(x,y)?.closest('.hullGuide')!==mark)
            throw Error('Carrier touch target does not match the hull');
          return [x,y];
        }""", side)
        page.touchscreen.tap(x, y)
        assert evaluate('popup') == ('enemyCarrier' if side else 'carrier')

    evaluate("Training.start('01')")
    tap('[data-next]')
    hull(0)
    tap('[data-next]')
    hull(1)
    tap('.trainTools [data-exit]')
    evaluate("Training.start('09A')")
    hull(0)
    tap('[data-next]')
    tap('[data-next]')
    assert evaluate("""()=>{
      for(let n=0;n<500&&Training.playing();n++)Training.step(BATTLE_STEP);
      return [state.troops.filter(t=>t.hp<t.maxhp).length,$('training').dataset.step];
    }""") == [2, '4']
    tap('.trainTools [data-exit]')
    evaluate("Training.start('06')")
    tap('[data-next]')
    baseline = evaluate('Training.frameSeconds(.04)')
    tap('[data-pace]')
    assert evaluate('Training.frameSeconds(.04)') == baseline / 2
    tap('[data-playback]')
    assert evaluate("""()=>{
      const t=state.elapsed,step=$('training').dataset.step;
      for(let i=0;i<100;i++)Training.step(BATTLE_STEP);
      const box=document.querySelector('.trainCoach');
      return !Training.playing() && t===state.elapsed && step===$('training').dataset.step &&
        !frameRemainder && box.scrollWidth<=box.clientWidth+1 && box.scrollHeight<=box.clientHeight+1;
    }""")
    tap('[data-playback]')
    assert evaluate('Training.playing()')
    evaluate("()=>{for(let i=0;i<200&&Training.playing();i++)Training.step(BATTLE_STEP)}")
    tap('[data-review]')
    assert evaluate("Training.playing() && Training.frameSeconds(.04)") == baseline / 2
    tap('.trainTools [data-exit]')
    evaluate("Training.start('08C',true)")
    tap('[data-next]')
    assert evaluate("!document.querySelector('#training [data-playback]') && Training.frameSeconds(.04)===.04")
    tap('.trainTools [data-exit]')
    print(width, height, 'hull, playback, review and real-time drill OK', flush=True)


if __name__ == '__main__':
    handler = partial(Files, directory=str(Path(sys.argv[1]).resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as web, sync_playwright() as pw:
        Thread(target=web.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
            '--disable-dev-shm-usage', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page = browser.new_page(viewport={'width': 568, 'height': 320}, has_touch=True, is_mobile=True)
        page.set_default_timeout(160000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.goto(f'http://127.0.0.1:{web.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready' && !!activeProfile")
        # Advance the real engine manually to keep playback reproducible on software GPUs.
        page.evaluate("()=>{frame=()=>{};showMenu('training')}")
        for size in [(568, 320), (844, 390)]:
            verify(page, *size)
        assert not errors, errors
        browser.close()
        web.shutdown()
