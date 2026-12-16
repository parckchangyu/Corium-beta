"""Touch QA, run with a packaged Three.js BETA directory and a screenshot path.

    python tools/lab/beta/supply1500/check.py <player> <output>

All account data is created in the isolated browser on localhost.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_supply(p, out):
    dialog = p.locator('#supplyReveal')
    stage = p.locator('#supplyReveal .supplyStage')
    next_button = dialog.locator('[data-next]')
    skip = dialog.locator('[data-skip]')

    def phase(name):
        p.locator(f'#supplyReveal[data-phase="{name}"]').wait_for()

    def shot(name):
        p.wait_for_timeout(700)
        p.screenshot(path=str(out/f'{name}.png'))

    p.evaluate("""()=>{
        for(const dialog of document.querySelectorAll('dialog')) dialog.close();
        const name='supplyLocal',data=profileShape({...SESSION_DEFAULT(),credits:2400,sound:true});
        profileDb[name]={data};localStorage.setItem(PROFILE_DB,JSON.stringify(profileDb));
        loadProfile(name);document.getElementById('main').classList.remove('hide');
        globalThis.supplyCues=[];
        const play=Howl.prototype.play;
        Howl.prototype.play=function(...args){
          if(String(this._src).includes('/audio/supply/'))supplyCues.push(String(this._src).split('/').at(-1));
          return play.apply(this,args);
        };
        showMenu('shop');
    }""")
    images = p.locator('.packArt img')
    assert images.count() == 5
    assert p.locator('.packs h3').all_inner_texts() == [
        '통합 상자', '연합군 상자', '블랙코멧 상자', '아스트라 상자', '모나크 상자']
    assert images.evaluate_all("""images=>new Set(images.map(x=>x.src)).size===5&&
      images.every(x=>x.src.startsWith('data:image/png')&&x.alt.includes('상자'))""")
    shot('supply-store')
    p.locator('[data-pack="union"][data-count="10"]').tap()
    phase('opening')
    assert stage.locator('canvas').count() == 1
    phase('token')
    shot('supply-token')
    assert p.evaluate('profileData.credits') == 1200
    stage.locator('[data-detail]').tap()
    p.locator('#flipToken').tap()
    p.locator('#recruitOverlay .tokenReverse').wait_for()
    p.locator('#inspectClose').tap()
    p.locator('#recruitOverlay.open').wait_for(state='detached')
    ordered = []
    for i in range(10):
        assert dialog.locator('.supplyCount').inner_text() == f'{i+1} / 10'
        assert stage.locator('.supplyTile').count() == 1
        assert stage.locator('.tokenFront img').evaluate('x=>x.naturalWidth>0')
        label = stage.locator('strong').inner_text()
        assert label in ['신규 영입', '조각 +10']
        ordered.append((stage.locator('.recruitName').inner_text(), label))
        assert next_button.inner_text() == ('다음' if i < 9 else '결과 보기')
        next_button.tap()
    phase('summary')
    assert list(zip(stage.locator('.recruitName').all_inner_texts(),
                    stage.locator('strong').all_inner_texts())) == ordered
    for width, height in [(568,320), (1280,720), (844,390)]:
        p.set_viewport_size({'width':width, 'height':height})
        shot(f'supply-summary-{width}')
        assert stage.locator('.supplyTile').evaluate_all("""nodes=>{
          const rect=x=>x.getBoundingClientRect(),cells=nodes.map(rect);
          return nodes.length===10&&new Set(cells.map(x=>x.left)).size===5&&
            new Set(cells.map(x=>x.top)).size===2&&nodes.every(cell=>{
              const badge=rect(cell.querySelector('strong')),img=rect(cell.querySelector('.tokenFront'));
              return badge.bottom<=img.top+1&&rect(cell).bottom<=innerHeight&&
                rect(cell).left>=0&&rect(cell).right<=innerWidth;
            });
        }""")
    cues = p.evaluate('supplyCues')
    assert cues.count('open.mp3') == cues.count('summary.mp3') == 1, cues
    assert cues.count('new.mp3') + cues.count('shards.mp3') == 10
    next_button.tap()
    dialog.wait_for(state='detached')
    assert p.evaluate('profileData.credits===1200&&!supplyPending&&!SupplyReveal.busy')

    # One real paid duplicate, a repeated order from the same faction, and a
    # master-only trial all use the same path. No sound when muted.
    p.evaluate("""()=>{mute=true;globalThis.supplyCues=[];CORIUM_VIEW.reduceMotion=true;
      const pool=Supply.pools().find(x=>x.id==='union');
      const i=pool.units.findIndex(x=>profileData.owned.union.includes(x.id));
      Math.random=()=>(i+.5)/pool.units.length}""")
    p.locator('[data-pack="union"][data-count="1"]').tap()
    phase('token')
    assert stage.locator('strong').inner_text() == '조각 +10'
    assert skip.is_hidden() and next_button.inner_text() == '확인'
    next_button.tap()
    assert p.evaluate('profileData.credits') == 1080
    p.evaluate("""()=>{CORIUM_VIEW.reduceMotion=false;
        const pool=Supply.pools()[0],i=pool.units.findIndex(x=>x.faction==='union');
        Math.random=()=>(i+.5)/pool.units.length}""")
    p.locator('[data-pack="mixed"][data-count="10"]').tap()
    phase('opening')
    skip.tap()
    phase('summary')
    p.wait_for_timeout(2000)
    assert dialog.get_attribute('data-phase') == 'summary'
    assert stage.locator('.supplyTile').count() == 10
    next_button.tap()
    assert p.evaluate('profileData.credits') == 280
    p.evaluate("""()=>{CORIUM_VIEW.reduceMotion=true;
        const unit=Supply.pools()[0].units.find(u=>u.faction==='black_comet'&&
          !profileData.owned.black_comet.includes(u.id));
        const trial=drawPack(profileData,{units:[unit],unitCost:120},1,true);
        SupplyReveal.open(trial,'mixed')}""")
    phase('token')
    assert stage.locator('strong').inner_text() == '마스터 체험'
    p.keyboard.press('Escape')
    dialog.wait_for(state='detached')
    assert p.evaluate('profileData.credits===280&&supplyCues.length===0')
    assert p.evaluate("document.getElementById('recruitOverlay').parentElement===document.body")


if __name__ == '__main__':
    root, out = map(Path, sys.argv[1:3])
    out.mkdir(exist_ok=True, parents=True)
    web = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root.resolve())))
    Thread(target=web.serve_forever, daemon=True).start()
    errors = []
    try:
        with sync_playwright() as tools:
            browser = tools.chromium.launch(headless=True, args=['--use-angle=swiftshader',
                '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--ignore-gpu-blocklist'])
            page = browser.new_page(viewport={'width':844, 'height':390}, has_touch=True, is_mobile=True)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{web.server_port}/', wait_until='load', timeout=90000)
            page.wait_for_function("()=>CoriumThree.state().loadState==='ready'", timeout=60000)
            check_supply(page, out)
            assert not errors, errors
            browser.close()
    finally:
        web.shutdown()
    print('PASS: five supply chests, single and ten, receipts, details, audio, skip and trial')
