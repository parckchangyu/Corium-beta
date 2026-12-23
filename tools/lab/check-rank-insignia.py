"""Check the promoted-unit decoration in a packaged build on loopback only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse
import os
import sys

from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        # Closing a test page cancels any unfinished audio or atlas prefetch.
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass


def validate(p, width):
    def shot(name):
        if len(sys.argv) > 2:
            out = Path(sys.argv[2])
            out.mkdir(parents=True, exist_ok=True)
            p.screenshot(path=out / f'{name}-{width}.png')

    # Exercise a real promotion, a level reset and dismissal in a local profile.
    p.evaluate("""async () => {
      await economicChange(activeProfile,profileData.rewardBook.epoch,data=>{
        data.growth.U01={tier:1,level:30,fragments:0,invested:810,promoted:false};
        return true;
      });
      Expedition.openElite('U01')
    }""")
    p.wait_for_function("$('eliteExhibit').dataset.modelState==='ready'")
    assert p.locator('#sheetToken .rankClasp').count() == 0
    shot('before')
    p.locator('#levelUp').tap()
    p.wait_for_function("profileData.growth.U01.promoted && $('eliteExhibit').dataset.modelState==='ready' && $('eliteExhibit').dataset.promoted==='true'")
    assert p.locator('#sheetToken .rankClasp').count() == 1
    assert p.evaluate("profileData.growth.U01.level===30&&profileData.growth.U01.invested===810")
    shot('after')
    p.locator('#sheetInfo').tap()
    p.once("dialog", lambda d: d.accept())
    p.locator('#resetGrowth').tap()
    p.wait_for_function("profileData.growth.U01.level===1 && $('eliteExhibit').dataset.modelState==='ready'")
    assert p.locator('#sheetToken .rankClasp').count() == 1
    assert p.evaluate("profileData.growth.U01.fragments===810")
    p.evaluate("Expedition.collectionFor('union')")
    assert p.locator('#collectionList .rankClasp').count() == 1
    shot('collection')
    p.evaluate("showMenu('deck')")
    assert p.locator('.boardedGrid .rankClasp').count() == 1
    shot('deck')
    p.locator('#autoFill').tap()
    assert p.locator('.squadPreview .rankClasp').count() == 1
    shot('proposal')
    p.locator('#cancelSquad').tap()
    p.evaluate("showMenu('shop')")
    p.locator('[data-pool=union]').tap()
    p.locator('[data-elite-id=U01]').scroll_into_view_if_needed()
    assert p.locator('.supplyRoster .rankClasp').count() == 1
    shot('shop')
    p.locator('.supplyCatalog [data-close]').tap()
    p.evaluate("()=>{SupplyReveal.open([{id:'U01',duplicate:true,fragments:10}],'union')}")
    p.locator('#supplyReveal .supplyTile .rankClasp').wait_for()
    shot('supply')
    p.locator('#supplyReveal [data-next]').tap()
    p.evaluate("""()=>{
      showMenu('stages');
      profileData.owned.union.push('U02');
      profileData.growth.U02={tier:1,level:30,fragments:0,invested:810,promoted:true};
      RewardUI.preview(5,null,'union')
    }""")
    assert p.locator('.stageTokenReward .rankClasp').count() == 1
    shot('reward')
    p.locator('.rewardClose').tap()
    # Compare the actual loaded mesh palette to both the menu and field for
    # every faction. A mirror opponent never inherits the account's pin.
    p.evaluate("""async ()=>{
      const {insignia}=await import('./assets/three/elite-glb-loader-v1.js');
      const span=document.createElement('div');
      function check(markup,id,unlocked){
        span.innerHTML=markup;
        const pin=span.querySelector('.rankClasp');
        if(!!pin!==unlocked||pin&&parseInt(pin.style.getPropertyValue('--enamel').slice(1),16)!==insignia(id))
          throw Error('Rank mismatch '+id+' '+markup);
      }
      if(UNITS.length!==80)throw Error('Missing elite');
      for(const u of UNITS){
        const id=u.id;
        profileData.growth[id]={level:30,tier:1,promoted:true};
        check(RankInsignia.token(u),id,true);
        check(RankInsignia.portrait(id,'<img>'),id,true);
        check(tokenFront(u),id,false);
        check(tokenFront({...u,promoted:true}),id,true);
        profileData.growth[id].promoted=false;
        check(RankInsignia.token(u),id,false);
        check(RankInsignia.portrait(id,'<img>'),id,false);
      }
    }""")


if __name__ == '__main__':
    handler = partial(Files, directory=str(Path(sys.argv[1]).resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as web, sync_playwright() as pw:
        Thread(target=web.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
            '--disable-dev-shm-usage', '--disable-background-networking',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        for w, h in [(568, 320), (844, 390)]:
            p = browser.new_page(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True, locale='ko-KR')
            p.route('**/*', lambda r: r.continue_() if urlparse(r.request.url).hostname == '127.0.0.1' else r.abort())
            errors = []
            p.on('pageerror', lambda err: errors.append(str(err)))
            p.on('response', lambda res: errors.append(res.url) if res.status >= 400 else None)
            p.set_default_timeout(90000)
            p.goto(f'http://127.0.0.1:{web.server_port}/')
            p.wait_for_function("CoriumThree.state().loadState==='ready' && !!activeProfile")
            validate(p, w)
            assert not errors, errors
            print(f'{w} × {h} promotion, level reset, lists, tokens and 80 enamel colors OK', flush=True)
            p.close()
        browser.close()
        web.shutdown()
