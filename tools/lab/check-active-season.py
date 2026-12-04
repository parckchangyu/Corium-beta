"""Exercise BETA player controls on a landscape touch viewport and capture the live artifacts."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check(page, base, dest):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base, timeout=90000)
    page.wait_for_selector('#homeStart')
    assert '.' not in page.locator('.heroWords p').inner_text()
    page.locator('.homeLinks [data-page=settings]').tap()
    page.locator('#practiceCode').fill('1111')
    page.locator('#masterBtn').tap()
    assert page.locator('#practiceNote').inner_text()
    page.locator('#practiceCode').fill('0328')
    page.locator('#masterBtn').tap()
    assert page.locator('#creditReadout').inner_text() == '∞'
    page.reload()
    assert page.evaluate("stageLimit()===10&&FactionRegistry.active().every(f=>usableRoster(f.id).length===20)")
    page.locator('.homeLinks [data-page=elites]').tap()
    page.locator('[data-elite=U05]').tap()
    assert not page.locator('#sheetToken .tokenCost').count()
    assert page.locator('.eliteCost b').inner_text().endswith('196')
    assert page.locator('#sheetToken').bounding_box()['width'] > 155
    if dest: page.screenshot(path=dest/'elite.png')
    page.locator('#menuStages').tap()
    assert page.locator('[data-stage]:enabled').count()==10
    box=page.locator('#go').bounding_box()
    page.locator('#menuPanel').evaluate('el=>el.scrollTop=el.scrollHeight')
    assert page.locator('#go').bounding_box()==box and box['y']+box['height'] <= page.viewport_size['height']
    page.locator('#formationSwitch').tap()
    page.locator('#formationPicker [data-formation=astra][data-slot="1"]').tap()
    assert page.evaluate("prefFaction==='astra'&&deck.every(id=>id[0]==='A')")
    if dest: page.screenshot(path=dest/'operations.png')
    page.locator('#go').tap()
    page.evaluate("""() => {
      window.stepSeason=tick;tick=()=>{};state.skillSides=[];
      state.mines=[];state.obstacles=[];state.troops=[];
      const medic=makeCaptain('U02',0,3,3),enemy=makeCaptain('B01',1,4,3);
      state.captains=[medic,enemy];medic.curhp=medic.hp*.5;
      planAttack(medic,enemy,enemy);phaseAction();updateHUD();
    }""")
    assert page.locator('#left [data-slot-health=warning]').count()==1
    page.locator('#left [data-slot="0"]').tap()
    assert page.locator('[data-skills]').count()==2
    page.locator('[data-skills=FU02]').tap()
    page.evaluate("for(let i=0;i<5;i++)stepSeason(.05)")
    assert page.locator('#left .slotEffects [title="전술 엄호"]').count()==1
    page.evaluate("selection.curhp=selection.hp*.10;updateHUD()")
    assert page.locator('#left [data-slot-health=critical]').count()==1
    if dest: page.screenshot(path=dest/'active.png')
    page.evaluate("for(let i=0;i<83;i++)stepSeason(.05)")
    assert not page.locator('#left .slotEffects [title="전술 엄호"]').count()
    assert not errors,errors
    print('master code, stage access, 60 elites, 70% cost, fragment UI, fixed launch and squad switch, real cast, two HP warning thresholds and expiring cover verified')

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('source');a.add_argument('browser');a.add_argument('--capture',type=Path);args=a.parse_args()
    if args.capture:args.capture.mkdir(parents=True,exist_ok=True)
    server=None;base=args.source
    if not base.startswith('https://'):
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=base));Thread(target=server.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as pw:
            browser=getattr(pw,args.browser).launch(executable_path='/usr/bin/chromium' if args.browser=='chromium' else None)
            page=browser.new_page(viewport={'width':844 if args.browser=='chromium' else 667,'height':390 if args.browser=='chromium' else 375},has_touch=True,is_mobile=True)
            check(page,base,args.capture);browser.close()
    finally:
        if server:server.shutdown()
