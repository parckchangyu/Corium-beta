"""Smoke-test the packaged mobile campaign, using isolated localhost profiles.

Run after render-identities.py and pack-portraits.py. No server-side rewards,
payments or account actions are involved.
"""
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


def inventory(page):
    page.evaluate("showMenu('shop')")
    page.locator('[data-pool=mixed]').tap()
    # Compare across factions at equal level, then return from a model and a skill.
    before = page.evaluate("""() => {
      const sheet=document.querySelector('.supplyCatalog'),roster=sheet.querySelector('.supplyRoster');
      const role=sheet.querySelector('select');
      role.value='수호';role.onchange();
      sheet.querySelector('[data-pin]').click();
      const last=[...roster.children].filter(b=>!b.hidden).at(-1);
      last.click();roster.scrollTop=roster.scrollHeight;
      return [last.dataset.eliteId,roster.scrollTop,sheet.querySelector('footer span').textContent,profileData.credits];
    }""")
    assert before[1] > 0 and "대비" in before[2], before
    page.locator('.supplyCatalog [data-inspect]').tap()
    page.wait_for_function("$('eliteExhibit')?.dataset.modelState==='ready'")
    page.wait_for_function("$('sheetToken').querySelector('img').naturalWidth>0")
    page.locator('#sheetInfo').tap()
    page.locator('#sheetSource').tap()
    assert page.locator('#rewardDialog').is_visible()
    page.locator('#rewardDialog .rewardClose').tap()
    page.locator('#eliteSkillLinks [data-skill-key]').first.tap()
    page.locator('#bookBack').tap()
    assert page.locator('.eliteUnitCode').inner_text() == before[0]
    page.locator('#sheetBack').tap()
    after = page.evaluate("""() => {
      const sheet=document.querySelector('.supplyCatalog'),roster=sheet.querySelector('.supplyRoster');
      if(sheet.querySelector('select').value!=='수호')throw Error('Lost role filter');
      return [roster.querySelector('[aria-pressed=true]').dataset.eliteId,roster.scrollTop,
              sheet.querySelector('footer span').textContent,profileData.credits];
    }""")
    assert after == before, (before, after)
    page.locator('.supplyCatalog [data-close]').tap()
    page.evaluate("showMenu('deck')")
    assert page.locator('.boardedGrid .crewTile').count() == 5
    captain = page.evaluate("deck[1]")
    page.locator('#squadCaptain').select_option(captain)
    page.wait_for_function("id=>deck[0]===id", arg=captain)
    scroll = page.evaluate("""() => {
      const list=pane.querySelector('.crewGrid:last-child');
      list.scrollTop=list.scrollHeight;
      const y=list.scrollTop;
      list.querySelector('[data-unit]').click();$('sheetBack').click();
      return [y,pane.querySelector('.crewGrid:last-child').scrollTop];
    }""")
    assert scroll[0] > 0 and scroll[0] == scroll[1], scroll


def campaign(page):
    page.evaluate("stage=11;showMenu('stages')")
    page.locator('#missionBrief').tap()
    page.locator('#missionCard [data-trial]').tap()
    assert page.evaluate("state.stageId===15 && $('training').dataset.step==='3'")
    page.locator('#training [data-exit]').tap()
    assert page.evaluate("stage===11 && $('missionCard').open")
    page.locator('#missionCard header button').tap()
    page.locator('[data-stage="1"]').tap()
    captain = page.locator('.briefPortrait').get_attribute('data-captain')
    # Opt into automatic guides in this throwaway profile, without opening a tour.
    page.evaluate("profileData.rewardBook.training={...TrainingProgress.read(),guides:true}")
    page.locator('#go').tap()
    assert page.evaluate("state.squadIds[1][0]") == captain
    assert page.evaluate("JSON.stringify(seasonMap(1).mines)===JSON.stringify(state.mines)")
    page.evaluate("BattleCinema.finish();updateHUD()")
    page.wait_for_function("$('app').dataset.cue==='deploy'")
    page.locator('[data-slot="0"]').tap()
    available = page.evaluate("state.hand.find(id=>deployCost(0,id)<=state.corium[0])")
    card = page.locator('[data-deploy="'+available+'"]')
    card.wait_for()
    page.wait_for_function("!$('drawer').getAnimations().some(a=>a.playState==='running')")
    rect = card.bounding_box()
    start = dict(x=rect['x']+rect['width']/2, y=rect['y']+rect['height']/2)
    end = page.evaluate("""() => {
      const p=border(state.site[0]).filter(p=>deploymentCell(0,p))[1];
      const {x,y}=viewEnv().gridPoint(p.x,p.y);
      return {x,y};
    }""")
    cdp = page.context.new_cdp_session(page)
    for name, points in [('touchStart', [start]), ('touchMove', [end]), ('touchEnd', [])]:
        cdp.send('Input.dispatchTouchEvent', dict(type=name, touchPoints=points))
    cdp.detach()
    page.wait_for_function("$('app').dataset.cue==='unit'")
    page.locator('[data-slot="0"]').tap()
    page.wait_for_function("$('app').dataset.cue==='order'")
    page.locator('[data-mode=move]').tap()
    page.wait_for_function("$('app').dataset.cue==='aim'")
    target = page.evaluate("""() => {
      const [p]=[...movementRoutes(selection).values()].find(r=>r.length===1&&!inHomeBerth(selection,r[0]));
      const {x,y}=viewEnv().gridPoint(p.x,p.y);
      return {x,y};
    }""")
    page.touchscreen.tap(**target)
    page.wait_for_function("$('app').dataset.cue==='ready'")
    page.locator('#readyBtn').tap()
    assert page.evaluate("state.ready[0]||state.phase==='action'||state.round>1")
    # Reproduce a single hull loss, then use the actual defeat and rematch UI.
    page.evaluate("""() => {
      const hp=state.carrierHP[0];state.carrierHP[0]=0;
      CoriumReview.shot(state,0,hp);end();BattleCinema.finish();
    }""")
    page.locator('#openBattleReport').tap()
    page.locator('#viewRounds').tap()
    assert "시작·끝 요약" in page.locator('.rrKey').inner_text()
    page.locator('.rrRetry').tap()
    assert page.evaluate("state.stageId===1&&state.winner===null&&state.carrierHP[0]>0")


if __name__ == '__main__':
    handler = partial(Files, directory=str(Path(sys.argv[1]).resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as web, sync_playwright() as pw:
        Thread(target=web.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        for w, h in [(568, 320), (844, 390)]:
            page = browser.new_page(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True)
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.on('response', lambda res: errors.append(res.url) if res.status >= 400 else None)
            page.set_default_timeout(90000)
            page.goto(f'http://127.0.0.1:{web.server_port}/')
            page.wait_for_function("CoriumThree.state().loadState==='ready' && !!activeProfile")
            inventory(page)
            campaign(page)
            assert not errors, errors
            page.close()
            print(f'{w} × {h} catalog, formation, first orders and rematch OK', flush=True)
        browser.close()
        web.shutdown()
