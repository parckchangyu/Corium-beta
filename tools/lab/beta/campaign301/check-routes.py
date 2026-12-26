"""Local Chromium touch checks on the assembled BETA. Arguments: PLAYER OUT."""
import os
import sys
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

maps = runpy.run_path(str(Path(__file__).resolve().parent.parent / 'maps280/check-maps.py'))
root, dest = (Path(v).resolve() for v in sys.argv[1:3])
dest.mkdir(parents=True, exist_ok=True)
errors = []

def check(page, width, height):
    page.set_viewport_size(dict(width=width, height=height))
    page.evaluate(maps['OPEN'], 11)
    page.evaluate('showCarrier()')
    buttons = page.locator('#modal [data-mine]')
    buttons.first.wait_for(state='visible')
    page.wait_for_timeout(300)
    page.evaluate("paintMap()")
    for frame in range(3):
        expected = page.evaluate('()=>[state.environment.current,state.environment.next]')
        for i in range(3):
            item = buttons.nth(i)
            tag = '공명 ' if expected[0] == i else '다음 ' if expected[1] == i else ''
            assert item.locator('b').text_content() == tag+str(i+1)
            if tag:
                assert item.get_attribute('aria-label').startswith(tag.strip())
            assert item.evaluate("""el => {
                const r=el.getBoundingClientRect(),b=el.querySelector('b').getBoundingClientRect();
                return r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight+1 &&
                    b.left>=r.left-1 && b.right<=r.right+1 && r.height>=43.9;
            }"""), (item.bounding_box(),item.locator('b').bounding_box())
        if frame == 0:
            page.screenshot(path=dest/f'carrier-{width}.png')
        # No other UI invalidation. Both mine labels must still advance.
        page.evaluate("""()=>{const e=state.environment;e.current=e.next;e.next=e.order[(e.order.indexOf(e.current)+1)%3];syncCarrier()}""")
    chosen = page.evaluate('state.environment.next')
    old = page.evaluate('state.mineSelection[0].slice()')
    buttons.nth(chosen).tap()
    new = page.evaluate('state.mineSelection[0].slice()')
    assert new == [not on if i==chosen else on for i,on in enumerate(old)]
    assert buttons.nth(chosen).get_attribute('aria-pressed') == str(new[chosen]).lower()
    page.locator('[data-carrier-page=up]').tap()
    page.locator('[data-carrier-page=ops]').tap()
    assert page.locator('#modal .routePhase301').count() == 2
    page.evaluate('hidePanels()')
    page.evaluate(maps['OPEN'], 4)
    page.evaluate('showCarrier()')
    assert buttons.locator('b').all_text_contents() == ['1','2','3']
    page.evaluate('hidePanels()')
    print(width, 'current and next mines, rotation, route tap, tabs and normal map OK', flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(maps['Quiet'],directory=str(root))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,
        args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    page=browser.new_page(viewport={'width':568,'height':320},is_mobile=True,has_touch=True)
    page.on('pageerror',lambda err: errors.append(str(err)))
    page.on('response',lambda r: errors.append(r.url) if r.status>=400 else None)
    page.add_init_script("localStorage.setItem('beta_corium_music_v17','off')")
    page.goto(f'http://127.0.0.1:{host.server_port}/')
    page.wait_for_function("()=>CoriumThree.state().loadState==='ready'&&!!activeProfile",timeout=90000)
    page.evaluate(maps['PREPARE'])
    for w,h in [(568,320),(844,390)]:
        check(page,w,h)
    browser.close()
    host.shutdown()
assert not errors, errors
