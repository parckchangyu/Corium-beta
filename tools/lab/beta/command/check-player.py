"""Touch, codex, playback isolation and opening hand checks on a packaged BETA."""
import argparse
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, ids, width, capture):
    def snap(name):
        if capture:
            page.screenshot(path=capture / f"{width}-{name}.png")

    def tap(selector):
        page.locator(selector).first.tap()

    read = page.evaluate
    profile = "()=>JSON.stringify([deck,profileData])"
    before = read(profile)
    read("()=>showMenu('skills')")
    tap('.bookTabs [data-kind="active"]')
    assert read("""()=>{
        const rows=SkillCatalog.entries().filter(e=>e.kind==='active');
        return rows.length===35 && rows.every(s=>s.brief?.length>0 && s.brief.length<=32)
            && rows.find(s=>s.id==='SM01').name==='왕실 호위'
    }""")
    for sid in ids:
        page.locator('#skillSearch').fill(sid)
        tap(f'[data-skill-key="active/{sid}"]')
        page.wait_for_function("()=>document.querySelector('#skillFrame')?.dataset.phase==='playing'")
        assert page.locator('.bookHolders button').count() == 2
        assert page.locator('.actionLine').inner_text().strip()
        assert not page.locator('.actionMore').evaluate('el=>el.open')
        assert page.locator('.bookDetail dl').evaluate('dl=>dl.scrollWidth<=dl.clientWidth+1')
        frame = page.locator('#skillFrame').element_handle().content_frame()
        tap('[data-cast="rate"]')
        tap('[data-cast="replay"]')
        assert page.locator('[data-cast="rate"]').inner_text() == '0.5×'
        frame.wait_for_function("id=>state.skillMetrics[id]?.casts>0 && state.elapsed>.72", arg=sid)
        # Pause via the visible control in a single browser task to catch a short gesture.
        page.locator('[data-cast="pause"]').evaluate('b=>b.click()')
        timer = frame.evaluate('()=>state.elapsed')
        snap(sid)
        page.wait_for_timeout(150)
        assert timer == frame.evaluate('()=>state.elapsed')
        assert frame.evaluate("id=>state.skillMetrics[id].casts", sid) == 1
        if sid in ['FU03', 'FB01', 'SA02', 'FM02']:
            assert frame.evaluate("id=>state.skillMetrics[id].chains", sid) == 1
        print(sid, page.locator('#demoRead').inner_text(), flush=True)
        tap('[data-cast="pause"]')
        frame.wait_for_function("value=>state.elapsed!==value", arg=timer)
        if sid == 'SM01':
            frame.wait_for_function("()=>state.skillMetrics.SM01?.ripostes===1")
            assert frame.evaluate("()=>state.skillMetrics.SM01.damage>0")
            tap('.actionMore summary')
            assert '반격' in page.locator('.actionMore').inner_text()
            tap('.actionMore summary')
        tap('#bookBack')
    assert read(profile) == before
    read("()=>showMenu('home')")
    tap('#homeStart')
    tap('[data-stage="1"]')
    tap('#go')
    if page.locator('#cinemaSkip').is_visible():
        tap('#cinemaSkip')
    page.wait_for_function("()=>state?.phase==='command'")
    read('()=>showDrawer()')
    snap('hand')
    selection = '()=>[state.hand.slice(),state.library.slice(),state.corium[0]]'
    hand, library, cost = read(selection)
    assert cost == 200 and len(hand) == 2 and not page.locator('#openingSwap').count()
    swap = page.locator('#shuffleBtn')
    assert swap.is_enabled() and '무료' in swap.inner_text()
    tap('#shuffleBtn')
    after, pile, funds = read(selection)
    assert len(after) == 2 and set(hand).isdisjoint(after) and funds == 200
    assert sorted(after + pile) == sorted(hand + library)
    assert swap.is_enabled() and '200' in swap.inner_text()
    tap('#shuffleBtn')
    last, pile, funds = read(selection)
    assert funds == 0 and set(after).isdisjoint(last) and sorted(last + pile) == sorted(hand + library)
    assert swap.is_disabled() and read('()=>drawer && state.handExchanges[0] === 2')
    snap('exchange')


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('build', type=Path)
    cli.add_argument('--shots', type=Path)
    cli.add_argument('--size', default='568x320')
    cli.add_argument('--ids', nargs='+', default='SM01 SA02 FU04 FB03 FU05 FB05 FA05 FM05 FU03 FB01 FM02 FB04 FA03 FA04 FM03 FM04'.split())
    options = cli.parse_args()
    if options.shots:
        options.shots.mkdir(parents=True, exist_ok=True)
    width, height = map(int, options.size.split('x'))
    handler = partial(Static, directory=str(options.build.resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        server.handle_error = lambda *_: None
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True, is_mobile=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(e.stack))
        page.set_default_timeout(90000)
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready' && !!activeProfile")
        check(page, options.ids, width, options.shots)
        assert not errors, errors
        print('PASS', width, height, 'touch, codex, playback, isolation and exchange')
        browser.close()
        server.shutdown()
