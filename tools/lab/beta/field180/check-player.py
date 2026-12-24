"""Check promotion colours on a real GLB without changing any saved profile."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import sys
from threading import Thread

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(page):
    page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
    page.evaluate("""()=>{
      window.savedGrowth=JSON.stringify(profileData.growth);
      Expedition.collectionFor('union');Expedition.openElite('U01')
    }""")
    page.wait_for_function("['ready','failed'].includes(document.querySelector('#eliteExhibit')?.dataset.modelState)")
    assert page.locator('#eliteExhibit').get_attribute('data-model-state') == 'ready'
    page.evaluate("window.originalCanvas=document.querySelector('#eliteExhibit canvas');void 0")
    images = set()
    for level in [1, 10, 20, 30]:
        page.evaluate("""level=>{
          document.querySelector('#eliteExhibit').dataset.uniformLevel=level;
        }""", level)
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
        assert page.evaluate("originalCanvas===document.querySelector('#eliteExhibit canvas')")
        images.add(page.locator('#eliteExhibit canvas').screenshot())
    assert len(images) == 4, 'missing material grade'
    assert page.evaluate('savedGrowth===JSON.stringify(profileData.growth)')
    page.evaluate("""()=>{
      profileData.growth.U01={tier:1,level:30,promoted:true,fragments:0};
      Expedition.openElite('U01');
    }""")
    page.wait_for_selector('#eliteExhibit[data-model-state=ready][data-promoted=true] .rankSeal')
    images.add(page.locator('#eliteExhibit canvas').screenshot())
    assert len(images) == 5, 'missing promotion'


if __name__ == '__main__':
    root = Path(sys.argv[1]).resolve()
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(root))) as server, sync_playwright() as pw:
        server.handle_error = lambda *_: None
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
        errors = []
        page.on('pageerror', lambda e: (errors.append(e.stack), print(e.stack, flush=True)))
        page.on('console', lambda m: (errors.append(m.text), print(m.text, flush=True)) if 'Shader Error' in m.text or '[Elite viewer]' in m.text else None)
        page.set_default_timeout(90000)
        page.add_init_script("localStorage.setItem('beta_corium_music_v17','off')")
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        check(page)
        assert not errors, errors
        print('PASS 4 distinct level trims, one promoted uniform, stable model and profile')
        browser.close()
        server.shutdown()
