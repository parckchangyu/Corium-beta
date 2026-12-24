"""Inspect the released campaign brief and report at two touch sizes."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def check(browser,url,width,height,shots):
    page=browser.new_page(viewport=dict(width=width,height=height),has_touch=True,is_mobile=True,
                          locale='ko-KR',reduced_motion='reduce' if width==568 else 'no-preference')
    errors=[]
    page.on('pageerror',lambda exc: errors.append(str(exc)))
    page.goto(url)
    page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile",timeout=90000)
    tap=lambda selector:page.locator(selector).first.tap()

    def snap(key):
        if shots:
            shots.mkdir(parents=True,exist_ok=True)
            page.wait_for_timeout(650)
            page.screenshot(path=str(shots/f'{width}-{key}.png'))

    page.evaluate("showMenu('stages')")
    tap('[data-stage="1"]')
    tap('#missionBrief')
    assert '수송 호위 · 광산 선점' in page.locator('.missionRosterTitle').inner_text()
    assert page.evaluate('document.querySelector("#missionCard").scrollWidth<=document.querySelector("#missionCard").clientWidth')
    snap('brief')
    tap('#missionCard header button')
    tap('#go')
    page.wait_for_function("state?.phase==='command'")
    # Force measured totals, then use the normal victory and reward path.
    names=page.evaluate("""async ()=>{
      BattleCinema.finish();
      const s=state;
      s.round=10;s.corium=[CFG.goal-80,CFG.goal];s.deposits=[CFG.goal-70,CFG.goal-70];
      s.coriumSpent=[210,130];s.richDeposits=[0,100];
      const units=s.squadIds.map(([id],side)=>makeCaptain(id,side,2+side,4));
      units[0].damageBlocked=105;units[1].damageDealt=150;
      s.captains.push(...units);
      await end();BattleCinema.finish();
      await waitForProfileWrites(activeProfile);
      return units.map(u=>u.name);
    }""")
    tap('#openBattleReport')
    page.wait_for_selector('.meritBanner')
    assert '지출 80' in page.locator('.reportNote').inner_text()
    assert '중앙 광산' not in page.locator('.reportNote').inner_text()
    assert page.locator('.reportNote').evaluate('el=>el.parentElement.firstElementChild===el')
    for side,name in enumerate(names):
        if side:tap(f'[data-report-side="{side}"]')
        banner=page.locator('.meritBanner')
        assert name in banner.inner_text()
        assert banner.evaluate("el=>el.scrollWidth<=el.clientWidth")
        if width==568:assert banner.evaluate("el=>getComputedStyle(el).animationName")== 'none'
        snap('side'+str(side))
    assert not errors,errors
    print(width,'brief, spending loss, both MVPs OK',flush=True)
    page.close()


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('build',type=Path)
    cli.add_argument('--shots',type=Path)
    args=cli.parse_args()
    handler=partial(Files,directory=str(args.build.resolve()))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server,sync_playwright() as pw:
        server.handle_error=lambda *args:None
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=[
            '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        for size in [(568,320),(844,390)]:
            check(browser,f'http://127.0.0.1:{server.server_port}/',*size,args.shots)
        browser.close()
        server.shutdown()
