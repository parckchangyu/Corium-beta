"""Verify field selection, mid-course resumption and real-time dodging in 04 / 08C."""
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


def verify(page):
    page.set_default_timeout(80000)
    page.locator('.homeLinks [data-page=training]').tap()
    page.locator('[data-topic="04"]').tap()
    page.locator('[data-lesson="04"]').tap()
    page.locator('#training [data-next]').tap()
    at = page.evaluate("""()=>{
      const u=state.captains.find(c=>c.side===0),p=viewEnv().gridPoint(u.x,u.y);
      return [p.x,p.y];
    }""")
    page.touchscreen.tap(*at)
    page.wait_for_function("selection?.id==='U10' && $('training').dataset.step==='2'")
    move, tile = '[data-mode="move"]', '#training [data-tile="0"]'
    for step, selector in enumerate([move, tile, '#training [data-next]', tile, move, move, tile], 3):
        page.locator(selector).tap()
        page.wait_for_function("n=>+$('training').dataset.step===n", arg=step)
    # Leave at 10/12. Only the second move should need to be planned again.
    page.locator('#training .trainTools [data-exit]').tap()
    page.wait_for_function("TrainingProfile.get().checkpoints?.['04']===7")
    page.locator('[data-lesson="04"]').tap()
    assert page.evaluate("""()=>$('training').dataset.step==='7' && selection?.id==='U10'
      && selection.y===7 && !selection.route.length && state.ready[1] && !state.ready[0]""")
    for selector in (move, tile, '#readyBtn'):
        page.locator(selector).tap()
    page.wait_for_function("$('training').dataset.step==='11'")
    assert page.evaluate("state.captains[0].y===5 && state.captains[1].y===3")
    page.locator('#training .trainTools [data-exit]').tap()

    # Timing depends on the fixed game clock, never the renderer frame rate.
    for seconds in (0, 1, 2.9, 3.1):
        outcome = page.evaluate("""seconds=>{
          Training.start('08C',true,true);
          document.querySelector('#training [data-next]').click();
          const [hero,enemy]=state.captains;
          for(let i=0;i<300&&Training.playing()&&state.time<seconds;i++)Training.step(BATTLE_STEP);
          if(Training.playing()){
            document.querySelector('[data-skills="C09"]').click();
            Training.step(BATTLE_STEP);
          }
          const label=document.querySelector('.trainCoach h3').textContent;
          const distance=dist(hero,enemy.order.to);
          const remaining=FieldAbilities.status(hero,'C09').remaining;
          document.querySelector('#training [data-exit]').click();
          return {label,distance,remaining};
        }""", seconds)
        if seconds<3:
            assert outcome['label']=='회피 성공' and outcome['distance']>0 and outcome['remaining']==3, (seconds,outcome)
        else:
            assert outcome['label']=='다시 도전해 볼까요?' and outcome['distance']==0 and not outcome['remaining'], outcome


if __name__ == '__main__':
    handler = partial(Files, directory=str(Path(sys.argv[1]).resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as web, sync_playwright() as pw:
        Thread(target=web.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        pg = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
        errors = []
        pg.on('pageerror', lambda err: errors.append(str(err)))
        pg.goto(f'http://127.0.0.1:{web.server_port}/', timeout=90000)
        pg.wait_for_function("CoriumThree.state().loadState==='ready' && !!activeProfile", timeout=90000)
        verify(pg)
        assert not errors, errors
        browser.close()
        web.shutdown()
        print('04 direct touch and resume, 08C early, late and missed manual dodge OK')
