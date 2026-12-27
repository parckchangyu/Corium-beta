"""Exercise the packaged player against an isolated throwaway profile.

python tools/lab/beta/treasury/check-player.py ../built
Pass --pairs to play the 8 real 5×5 sequences and --shots path for local captures.
"""
import argparse
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def deploy_and_win(page):
    # Set the opposing hull to zero after a real deployment, using the
    # production payment path. No normal players or remote accounts involved.
    deployed = page.evaluate("""() => {
      BattleCinema.finish();updateHUD();
      const id=state.hand[0];
      const target=border(state.site[0]).find(p=>deploymentCell(0,p));
      if(!deployElite(0,id,target))throw Error('Could not deploy '+id);
      state.carrierHP[1]=0;
      end();BattleCinema.finish();
      return id;
    }""")
    page.wait_for_function("!!state.receipt")
    return deployed


def check(page, width, shots, pairs):
    def snap(key):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.wait_for_timeout(420)
            page.screenshot(path=str(shots / f"{width}-{key}.png"))

    def tap(selector):
        page.locator(selector).tap()

    def fit():
        assert page.evaluate("""() => {
          const box=document.querySelector('.vaultDialog');
          if(!box?.open)return false;
          return [box,...box.querySelectorAll('button,.vaultStage,output')].every(el=>
            el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1);
        }""")

    page.evaluate("showMenu('shop')")
    tap('[data-vault-go]')
    assert page.locator('.vaultDialog [data-ask]').count() == 0
    fit()
    tap('.vaultDialog nav [data-tab=roster]')
    tap('.vaultDialog [data-focus=U16]')
    tap('.vaultDialog [data-wish]')
    page.wait_for_function("CoriumTreasury.wanted('U16')")
    tap('.vaultDialog [data-filter]')
    assert page.locator('.vaultDialog [data-focus]').count() == 1
    fit()
    snap('wish')
    tap('.vaultDialog [data-close]')
    page.evaluate("showMenu('stages')")
    tap('[data-stage="1"]')
    tap('#go')
    deployed = deploy_and_win(page)
    tap('#openBattleReport')
    assert page.evaluate("profileData.rewardBook.treasury.wins") == {deployed: 1}
    before = page.evaluate("[profileData.credits,profileData.deck]")
    snap('report')
    tap('.vaultReport [data-vault-go]')
    assert page.locator('.vaultDialog [data-focus]').count() == 3
    for team in ('monarch', 'astra', 'black_comet', 'union'):
        tap(f'.vaultDialog [data-team={team}]')
        fit()
        snap(f'pick-{team}')
    tap('.vaultDialog [data-ask=U16]')
    fit()
    snap('confirm')
    tap('.vaultDialog [data-choose=U16]')
    page.locator('#supplyReveal [data-next]').wait_for()
    snap('arrival')
    tap('#supplyReveal [data-next]')
    page.wait_for_function('!supplyPending')
    assert page.evaluate("[profileData.credits,profileData.deck]") == before
    assert page.evaluate("profileData.rewardBook.treasury.picked==='U16'&&!CoriumTreasury.wanted('U16')")
    # An old ten-win record must not outrank the current rarity.
    page.evaluate("""async() => {
      await economicChange(activeProfile,profileData.rewardBook.epoch,d=>{
        d.owned.union.push('U05','U12');
        EliteGrowth.credit(d,'U16',1000);
        for(let i=0;i<10;i++)TreasuryBook.win(d,{faction:'union',result:'win',participants:['U16']});
        return true;
      });showMenu('shop');
    }""")
    tap('[data-vault-go]')
    fit()
    snap('milestones')
    tap('[data-bonus=union-8]')
    page.wait_for_function("document.querySelector('[data-bonus=union-8]')?.disabled")
    tap('[data-bonus=union-s0]')
    page.wait_for_function("document.querySelector('[data-bonus=union-s0]')?.disabled")
    assert page.evaluate("profileData.credits") == before[0] + 60
    tap('[data-view=U16]')
    assert page.locator('.vaultDisplay [data-coat]').count() == 0
    assert page.locator('.vaultDialog [data-finish]').count() == 7
    assert page.locator('[data-finish="0"]').get_attribute('aria-current') == 'true'
    tap('.vaultDialog [data-unit=U16]')
    assert page.locator('#sheetToken [data-coat]').count() == 0
    tap('#levelUp')
    page.wait_for_function("profileData.growth.U16.rarity==='언커먼' && document.querySelector('#sheetToken [data-coat]')?.dataset.coat==='1'")
    snap('foil')
    tap('#sheetBack')
    fit()
    assert page.locator('.vaultDisplay [data-coat="1"]').count() == 1
    # Inspect both alternatives. Neither changes the current rarity or the save.
    prior = page.evaluate('JSON.stringify([profileData,deck,localStorage.getItem(PROFILE_DB)])')
    page.emulate_media(reduced_motion='reduce')
    tap('.vaultDialog [data-finish="0"]')
    assert page.locator('.vaultDisplay [data-coat]').count() == 0
    tap('.vaultDialog [data-finish="6"]')
    assert page.locator('.vaultDisplay [data-coat="6"] .vaultEtch').count() == 1
    assert page.locator('.vaultDialog nav output').inner_text() == '인피니티 미리보기'
    assert page.locator('[data-finish="1"]').get_attribute('aria-current') == 'true'
    assert page.locator('.vaultPlinth').evaluate('el=>!el.getAnimations({subtree:true}).length&&!el.onpointermove')
    fit()
    snap('preview')
    tap('.vaultDialog [data-enlarge]')
    page.wait_for_selector('.mintViewer .tokenFront[data-minted][data-coat="6"]')
    assert page.locator('.mintCaption b').inner_text() == '인피니티'
    assert page.locator('.mintViewer .tokenFront').bounding_box()['height'] > 175
    fit()
    snap('enlarged')
    tap('.vaultDialog [data-finish="4"]')
    page.wait_for_selector('.mintViewer .tokenFront[data-minted][data-coat="4"]')
    assert page.locator('.mintCaption b').inner_text() == '레전더리'
    tap('.vaultDialog [data-enlarge]')
    assert page.locator('.vaultDisplay .tokenFront[data-coat="4"]').count() == 1
    assert page.locator('.vaultGrid [data-focus=U16] .tokenFront[data-coat="1"]').count() == 1
    assert page.evaluate('JSON.stringify([profileData,deck,localStorage.getItem(PROFILE_DB)])') == prior
    tap('.vaultDialog [data-sort]')
    assert page.locator('.vaultGrid [data-focus]').first.get_attribute('data-focus') == 'U16'
    assert page.locator('.vaultDisplay [data-coat="1"]').count() == 1
    assert page.evaluate('JSON.stringify([profileData,deck,localStorage.getItem(PROFILE_DB)])') == prior
    page.emulate_media(reduced_motion='no-preference')
    if pairs:
        previous = page.evaluate("JSON.stringify([profileData,deck,stage])")
        tap('.vaultDialog nav [data-tab=pair]')
        for team in ('union','black_comet','astra','monarch'):
            if team != 'union':
                tap(f'.vaultDialog [data-team={team}]')
            values = []
            for k in (0, 1):
                if k:
                    tap('.vaultDialog [data-order="1"]')
                page.wait_for_function("document.querySelector('.vaultDialog iframe')?.dataset.phase==='done'")
                label = page.locator('.vaultMetric').inner_text()
                print(width, team, k, label, flush=True)
                values.append(float(re.search(r'[0-9.]+$', label).group()))
                fit()
                snap(f'{team}-{k}')
            assert values[0] < values[1] if team in ('union','black_comet') else values[0] > values[1]
        assert page.evaluate("JSON.stringify([profileData,deck,stage])") == previous
    tap('.vaultDialog [data-close]')
    page.reload()
    page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
    assert page.evaluate("""() => {
      const d=profileData,b=d.rewardBook.treasury;
      return b.picked==='U16'&&b.paid.length===2&&TreasuryBook.unlocked(d,'U16')===1&&!b.finish.U16&&
        d.owned.union.length===8&&!TreasuryBook.ready(d)&&d.owned.union.includes('U16');
    }""")
    assert page.evaluate("profileData.credits") == before[0] + 60
    # Check the last promotion via the actual growth button. The 25th win still has no visual reward.
    page.evaluate("""async() => {
      await economicChange(activeProfile,profileData.rewardBook.epoch,d=>{
        for(let n=1;n<5;n++)if(!EliteGrowth.advance(d,unitById('U16'),EliteGrowth.ranks[n]))throw Error('Advance '+n);
        for(const id of deck){
          for(let n=d.rewardBook.treasury.wins[id]||0;n<24;n++)
            TreasuryBook.win(d,{faction:'union',result:'win',participants:[id]});
        }
        return true;
      });showMenu('shop');
    }""")
    tap('[data-vault-go]')
    tap('.vaultDialog nav [data-tab=roster]')
    tap('.vaultDialog [data-focus=U16]')
    tap('.vaultDialog [data-unit=U16]')
    assert page.locator('#sheetToken [data-coat="5"]').count() == 1
    tap('#levelUp')
    page.wait_for_function("profileData.growth.U16.rarity==='인피니티' && !!document.querySelector('#sheetToken .vaultEtch')")
    tap('#sheetBack')
    assert page.locator('.vaultDisplay [data-coat="6"] .vaultEtch').count() == 1
    assert page.locator('.vaultGrid [aria-pressed=true] [data-rank="6"]').count() == 1
    fit()
    snap('etch')
    tap('.vaultDialog [data-close]')
    page.evaluate("showMenu('stages')")
    tap('[data-stage="1"]')
    tap('#go')
    hero = deploy_and_win(page)
    tap('#openBattleReport')
    assert page.locator('.vaultReport [data-mastery]').count() == 0
    assert page.evaluate("""id=>{
      const u=unitById('U16');
      return profileData.rewardBook.treasury.wins[id]===25&&
        !tokenFront(unitById(id),true).includes('data-coat')&&
        tokenFront(u,true).includes('vaultEtch')&&!tokenFront(u,false).includes('data-coat');
    }""", hero)
    page.reload()
    page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
    assert page.evaluate("TreasuryBook.unlocked(profileData,'U16')===6&&profileData.growth.U16.rarity==='인피니티'")


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('build', type=Path)
    parser.add_argument('--pairs', action='store_true')
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    handler = partial(Files, directory=str(args.build.resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
            '--disable-dev-shm-usage', '--disable-background-networking',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        for width, height in [(568, 320), (844, 390)]:
            page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True, is_mobile=True, locale='ko-KR')
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('response', lambda response: errors.append(response.url) if response.status >= 400 else None)
            page.set_default_timeout(90000)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
            check(page, width, args.shots, args.pairs)
            assert not errors, errors
            print(f'{width} × {height} voucher, profile, milestones, wishlist and coating OK', flush=True)
            page.close()
        browser.close()
        server.shutdown()
