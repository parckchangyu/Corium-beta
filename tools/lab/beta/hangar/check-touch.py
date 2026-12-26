"""Exercise formation preview, persistence, undo and sharing on a disposable player."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify(browser, url, width, height, output):
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(url, timeout=120000)
    page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready' && !!activeProfile", timeout=120000)
    ev = page.evaluate
    tap = lambda selector: page.locator(selector).first.tap(timeout=12000)
    wait = lambda source: page.wait_for_function(source, timeout=15000)

    def frame(label):
        rects = ev("""()=>[...document.querySelectorAll('dialog.hangar, .hangar *')]
          .filter(el=>el.offsetWidth&&el.scrollWidth>el.clientWidth+2&&!el.matches('input,select'))
          .map(el=>[el.tagName,el.className,el.scrollWidth-el.clientWidth])""")
        assert not rects, (label, rects)
        if output:
            output.mkdir(exist_ok=True, parents=True)
            page.wait_for_timeout(400)
            page.screenshot(path=output / f'formation-{width}-{label}.png')

    ev("showMenu('deck')")
    original = ev("deck.slice()")
    assert len(original) == 5 and original[0] == 'U01' and 'U15' not in original
    assert ev("profileShape({...profileData,rewardBook:{...profileData.rewardBook,hangar:{'union|1':{name:'<b>',token:'B02'}}}}).rewardBook.hangar===undefined")
    tap('#hangarStudy')
    frame('study')
    assert page.locator('.fgLead').count() == 1
    assert page.locator('.fgBalance [data-need]').count() == 4
    tap('.hangar [data-complete]')
    assert page.locator('.fgChain').count() == 1
    assert ev('deck') == original
    frame('complete')
    tap('.hangar [data-reset]')
    tap('.fgBalance [data-need="원거리"]')
    assert page.locator('.fgCompare').count() == 1
    assert ev('deck') == original
    frame('reinforce')
    tap('.hangar [data-reset]')
    tap('.hangar [data-nav=study]')
    tap('.hangar [data-tag]')
    assert ev("document.querySelector('dialog.hangar select').value.startsWith('#')")
    page.locator('.hangar [data-role]').select_option('')
    tap('.hangar [data-add=U15]')
    frame('locked')
    assert page.locator('.hangar [data-apply]').is_disabled()
    assert not page.locator('.hangar [data-equal]').count()
    base_stats=page.locator('.fgStats b').all_text_contents()
    assert len(base_stats)==6
    if ev('!!globalThis.CoriumTreasury'):
        tap('.hangar [data-wish=U15]')
        wait("globalThis.CoriumTreasury.wanted('U15')")
    tap('.hangar [data-reset]')
    tap('.hangar [data-nav=hand]')
    assert page.locator('.fgPairs button').count() == 10
    tap('.hangar [data-pair="0"]')
    frame('hand')
    tap('.hangar [data-nav=share]')
    share = page.locator('.hangar [data-code]').input_value()
    assert share == 'CR1-U0104061017'
    page.locator('.hangar [data-name]').fill('새벽호위')
    page.locator('.hangar [data-cover]').select_option('U04')
    tap('.hangar [data-save]')
    wait("profileData.rewardBook.hangar?.['union|1']?.name==='새벽호위'")
    frame('share')
    # A borrowed captain and a locked second seat must be replaced independently.
    page.locator('.hangar [data-input]').fill('CR1-U1516061017')
    tap('.hangar [data-load]')
    assert page.locator('.hangar [data-apply]').is_disabled()
    for i, unit in enumerate(['U04','U01']):
        tap('.hangar [data-replace-missing]')
        assert page.locator(f'.hangar [data-seat="{i}"]').get_attribute('aria-pressed') == 'true'
        assert page.locator('.hangar [data-mine]').get_attribute('aria-pressed') == 'true'
        assert not page.locator('.hangar [data-add=U15]').count()
        tap(f'.hangar [data-add={unit}]')
        assert ev('deck') == original
    assert not page.locator('.hangar [data-replace-missing]').count()
    assert page.locator('.hangar [data-apply]').is_enabled()
    tap('.hangar [data-nav=share]')
    assert page.locator('.hangar [data-code]').input_value() == 'CR1-U0401061017'
    tap('.hangar [data-reset]')
    page.locator('.hangar [data-input]').fill('CR1-U0101010101')
    tap('.hangar [data-load]')
    assert '올바른' in page.locator('.hangar [role=status]').inner_text()
    tap('.hangar [data-close]')
    wait("document.querySelector('#hangarStudy b')?.textContent==='새벽호위'")
    assert ev('deck') == original and ev('Hangar.portraits()[0]') == 'U04'
    # Grant one roster seat and a rare token through the normal isolated IDB transaction.
    assert ev("""async()=>{
      await waitForProfileWrites(activeProfile);
      return await economicChange(activeProfile,profileData.rewardBook.epoch,d=>{
        d.owned.union.push('U15');d.growth.U15={level:30,tier:1,fragments:0};return true;
      })
    }""")
    ev("renderMenu(true)")
    tap('[data-pick=U15]')
    tap('.hangar [data-seat="0"]')
    assert ev("EliteGrowth.status(profileData,'U15').rarity") in page.locator('.fgCompare').inner_text()
    assert page.locator('.fgStats b').all_text_contents()==base_stats
    assert ev('deck') == original
    frame('swap')
    tap('.hangar [data-apply]')
    wait("!document.querySelector('dialog.hangar')&&deck[0]==='U15'&&!pendingSquad")
    assert ev("readProfiles()[activeProfile].data.deck") == ['U15', *original[1:]]
    assert ev("profileShape(readProfiles()[activeProfile].data).rewardBook.hangar['union|1'].token") == 'U04'
    tap('#hangarStudy')
    tap('.hangar [data-nav=share]')
    page.locator('.hangar [data-input]').fill(share)
    tap('.hangar [data-load]')
    # Simulate denied storage, keep the selected captain and let the user retry.
    ev("window.originalSave=savePreset; savePreset=()=>false")
    tap('.hangar [data-apply]')
    assert '저장 실패' in page.locator('.hangar [role=status]').inner_text()
    assert ev("deck[0]==='U15'&&profileData.presets['union|1'][0]==='U15'")
    ev("savePreset=window.originalSave")
    tap('.hangar [data-apply]')
    wait("!document.querySelector('dialog.hangar')&&!pendingSquad")
    assert ev('deck') == original
    for faction in ['black_comet', 'astra', 'monarch']:
        tap(f'[data-f="{faction}"]')
        wait(f"prefFaction==='{faction}'&&!pendingSquad")
        tap('#hangarStudy')
        tap('.hangar [data-theme="0"]')
        frame(faction)
        assert page.locator('.hangar [data-apply]').is_disabled()
        tap('.hangar [data-fit="0"]')
        assert ev("document.querySelectorAll('.hangar .fgLineup .fgLocked').length===0")
        tap('.hangar [data-close]')
        wait("!document.querySelector('dialog.hangar')")
    assert not errors, errors
    page.close()
    print('PASS', width, height, 'all factions, tags, locked, pairs, swap, metadata, storage failure, share', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source')
    parser.add_argument('--executable')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=args.source)) as web, sync_playwright() as pw:
        Thread(target=web.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=args.executable, args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--no-sandbox'])
        try:
            for size in [(568, 320), (844, 390)]:
                verify(browser, f'http://127.0.0.1:{web.server_port}/', *size, args.output)
        finally:
            browser.close()
            web.shutdown()
