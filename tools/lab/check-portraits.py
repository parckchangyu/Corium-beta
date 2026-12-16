"""Force failed artwork requests in the packaged player, including 08A step 2."""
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


def check(page, address, out):
    failures = []
    def block(route):
        failures.append(route.request.url)
        route.abort('failed')

    page.set_default_timeout(90000)
    page.route('**/v17/portraits/U10.webp*', block)
    page.goto(address)
    page.wait_for_function("CoriumThree.state().loadState==='ready' && !!activeProfile")
    page.locator('.homeLinks [data-page=training]').tap()
    page.locator('[data-topic="08"]').tap()
    page.locator('[data-lesson="08A"]').tap()
    page.locator('[data-info-elite=passive]').tap()
    page.wait_for_function("""()=>{
      const images=document.querySelectorAll('#left [data-slot="0"] img, .commandPortrait img');
      return $('training').dataset.step==='1' && images.length===2 &&
        [...images].every(img=>img.naturalWidth===256 && img.src.includes('/v16/portraits/U10.webp'));
    }""")
    assert 1 <= len(failures) <= 4
    page.screenshot(path=out / '08A-passives.png')
    page.locator('#training [data-next]').tap()
    page.locator('#left [data-slot="1"]').tap()
    page.wait_for_function("""()=>document.querySelector('.commandPortrait img').src.includes('/U01.webp')""")
    page.locator('.trainTools [data-exit]').tap()

    # Open a fresh player with both routes blocked. Use real image elements
    # so decode, duplicate consumers and recovery are all tested.
    page.unroute('**/v17/portraits/U10.webp*')
    page.route('**/portraits/*.webp*', block)
    page.reload()
    page.wait_for_function("CoriumThree.state().loadState==='ready' && !!activeProfile")
    page.evaluate("""()=>{
      showMenu('training');Training.start('08A');
      const box=document.createElement('div');box.id='portraitProbe';box.hidden=true;
      for(const {id} of UNITS){
        const img=document.createElement('img');img.dataset.id=id;
        img.src=PortraitArt.url(id);box.append(img);
      }
      document.body.append(box);
    }""")
    page.locator('[data-info-elite=passive]').tap()
    page.wait_for_function("""()=>{
      const all=document.querySelectorAll('#portraitProbe img');
      const hud=document.querySelectorAll('#left [data-slot="0"] img, .commandPortrait img');
      return all.length===80 && new Set([...all].map(img=>img.src)).size===80 &&
        [...all].every(img=>img.src.startsWith('data:image/webp;') && img.naturalWidth===48) &&
        hud.length===2 && [...hud].every(img=>img.src===PortraitArt.url('U10') && img.naturalWidth===48);
    }""")
    page.screenshot(path=out / '08A-local.png')
    assert len(failures) <= 190, 'repeated retries'
    page.locator('#training [data-next]').tap()
    page.locator('#left [data-slot="1"]').tap()
    page.unroute('**/portraits/*.webp*')
    page.evaluate("window.dispatchEvent(new Event('online'))")
    page.wait_for_function("""()=>{
      const all=document.querySelectorAll('#portraitProbe img');
      const command=document.querySelector('.commandPortrait img');
      return [...all].every(img=>img.naturalWidth===256 && img.src.includes('/v17/portraits/'+img.dataset.id+'.webp')) &&
        command.naturalWidth===256 && command.src.includes('/U01.webp') &&
        document.querySelector('#left [data-slot="0"] img').src.includes('/U10.webp');
    }""")
    print('PASS 08A dock and roster, 80 local portraits and reconnection after changing selection')


if __name__ == '__main__':
    root, out = map(Path, sys.argv[1:3])
    out.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Files, directory=str(root))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        check(page, f'http://127.0.0.1:{server.server_port}/', out)
        assert not errors, errors
        browser.close()
        server.shutdown()
