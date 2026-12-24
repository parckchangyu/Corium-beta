"""Exercise the shipped menu and an existing commander at two mobile touch sizes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import argparse,json,tempfile

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def test_transfer_and_recruit(page,ctx,base):
    # Load a real legacy shape from this BETA's existing commander storage key.
    page.evaluate("""() => {
      const db=JSON.parse(localStorage.getItem(PROFILE_DB)),old=db[activeProfile].data;
      for(const k of ['menuPrefs','journal','growth','progressVersion'])delete old[k];
      old.stage=4;old.unlocked=6;old.credits=814;old.activePreset=2;old.presets['union|2']=old.deck.slice();
      localStorage.setItem(PROFILE_DB,JSON.stringify(db));
    }""")
    page.goto(base)
    assert page.evaluate("stage===6&&unlocked===9&&activePreset===2&&profileData.credits===814&&missionLog().completed.length===0")
    page.evaluate("""() => {
      profileData.menuPrefs.musicVolume=37;FieldMusic.setEnabled(false);
      profileData.growth.U01={tier:2,level:12};recordMission(3);missionLog().read.push('intro');save();
    }""")
    expected=page.evaluate("JSON.stringify([profileData.owned,deck,profileData.presets,profileData.credits,profileData.growth])")
    page.goto(base+'transfer.html')
    with tempfile.TemporaryDirectory() as folder:
        target=Path(folder)/'save.json'
        with page.expect_download() as download:page.locator('#save').tap()
        download.value.save_as(target)
        doc=json.loads(target.read_text())
        assert doc['music']=='off' and doc['formation']['journal']['s1']['completed']==[3]
        doc['formation']['master']=True
        target.write_text(json.dumps(doc))
        page.evaluate("localStorage.clear();sessionStorage.clear()")
        page.on('dialog',lambda d:d.accept())
        page.locator('#load').set_input_files(target)
        page.wait_for_function("typeof menu!=='undefined'&&menu==='stages'")
    assert page.evaluate("JSON.stringify([profileData.owned,deck,profileData.presets,profileData.credits,profileData.growth])")==expected
    assert page.evaluate("!profileData.master&&!FieldMusic.enabled&&profileData.menuPrefs.musicVolume===37&&missionLog().read.includes('intro')&&stage===6&&unlocked===9&&activePreset===2")
    page.locator('#menuShop').tap()
    # Force a duplicate draw, then send a second order while the reveal is open.
    page.evaluate("Math.random=()=>0;packOffer('mixed',1);packOffer('mixed',1)")
    assert page.evaluate('profileData.credits===774')
    assert '중복 확보' in page.locator('.found').inner_text()
    page.locator('#inspectClose').tap()
    page.locator('#inspectClose').wait_for(state='detached')
    before=page.evaluate('JSON.stringify([profileData.credits,profileData.owned])')
    page.evaluate("""() => {
      const put=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){if(k===PROFILE_DB)throw Error('storage full');return put.call(this,k,v)};
    }""")
    page.locator('[data-pack=astra][data-count="1"]').tap()
    assert page.evaluate('JSON.stringify([profileData.credits,profileData.owned])')==before
    assert not page.locator('#recruitOverlay').evaluate("el=>el.classList.contains('open')")
    print('legacy migration, portable save, music/formation/journal restore, duplicate touch and failed-write refund passed',flush=True)

def run(source,engine,output,exe):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=source))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=getattr(pw,engine).launch(executable_path=exe)
            for w,h in [(844,390),(667,375)]:
                ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
                p=ctx.new_page();errors=[]
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
                p.goto(f'http://127.0.0.1:{server.server_port}/')
                original=p.evaluate("JSON.stringify([prefFaction,deck,activePreset,profileData.credits])")
                if output and w==844:p.screenshot(path=output/'home-after.png')
                p.locator('.homeLinks [data-page=elites]').tap()
                assert p.locator('.collectUnit').count()==20
                assert p.get_by_role('combobox',name='티어').count()==0 and '티어' not in p.locator('#menuPanel').inner_text()
                p.locator('[data-house-tab=astra]').tap();assert p.locator('.collectUnit').count()==20
                p.locator('#eliteRole').select_option('지원');p.locator('#eliteQuery').fill('아일메라')
                assert p.locator('.collectUnit').count()==1
                p.locator('#eliteQuery').fill('');p.locator('#eliteRole').select_option('');p.locator('#eliteSort').select_option('cost')
                if output and w==844:p.screenshot(path=output/'collection.png')
                p.locator('[data-elite=A17]').tap()
                assert p.locator('.eliteLevel b').inner_text()=='1 / 30' and p.locator('.fragmentRead b').inner_text()=='0 조각' and not p.locator('#sheetToken .tokenCost').count() and '티어' not in p.locator('.eliteSheet').inner_text()
                p.locator('#sheetToken').tap();p.locator('#flipToken').tap();p.locator('[data-skill=passive]').tap()
                assert '구호' in p.locator('.skillNote').inner_text()
                p.touchscreen.tap(3,h//2);p.locator('#inspectClose').wait_for(state='detached',timeout=1200);p.locator('#sheetLore').tap()
                assert '아스트라' in p.locator('.factionFile').inner_text()
                p.locator('#fileReturn').tap();assert '아일메라' in p.locator('.eliteSheet').inner_text()
                assert p.evaluate("JSON.stringify([prefFaction,deck,activePreset,profileData.credits])")==original
                p.locator('#menuDeck').tap();p.locator('.formationFacts summary').tap();assert '평균 ◆' in p.locator('.formationFacts').inner_text()
                p.locator('#menuShop').tap();assert p.locator('[data-pack]').count()==8
                p.locator('#menuStages').tap()
                picker=p.locator('.seasonPicker');picker.locator('summary').tap()
                assert picker.locator('[data-season=s1]').is_visible()
                p.keyboard.press('Escape');assert picker.get_attribute('open') is None
                picker.locator('summary').tap();picker.locator('[data-season=s1]').tap()
                assert p.locator('#backSingle').get_attribute('aria-pressed')=='true' and picker.get_attribute('open') is None
                p.locator('#friends').tap();assert p.locator('#friends').get_attribute('aria-pressed')=='true'
                assert p.locator('.friendLobby').is_visible() and p.locator('[data-create]').count()==1
                p.locator('#backSingle').tap();assert p.locator('[data-stage]').count()==20
                p.locator('#menuSettings').tap();vol=p.locator('[data-volume=musicVolume]');vol.fill('63');vol.dispatch_event('change')
                p.locator('#menuArchive').tap();p.locator('[data-archive=chronicles]').tap()
                assert p.locator('[data-record=epilogue]').is_disabled()
                p.locator('[data-record=intro]').tap()
                if output and w==844:p.screenshot(path=output/'archive.png')
                p.evaluate("unlocked=20;save()");p.reload();p.locator('.homeLinks [data-page=archive]').tap()
                assert p.locator('[data-record=epilogue]').is_disabled()
                assert p.evaluate("profileData.menuPrefs.musicVolume===63&&missionLog().read.includes('intro')&&missionLog().completed.length===0")
                p.locator('#menuStages').tap();p.locator('[data-stage="20"]').tap();p.locator('#go').tap()
                p.evaluate('state.corium[0]=CFG.goal;end()')
                p.locator('#menuArchive').tap();p.locator('[data-archive=chronicles]').tap();p.locator('[data-record=epilogue]').tap()
                assert p.evaluate('missionLog().completed.includes(20)&&missionLog().read.includes("epilogue")')
                for _ in range(3):
                    for key in ('menuElites','menuArchive','menuDeck','menuShop','menuStages','menuSettings'):p.locator('#'+key).tap()
                assert p.locator('.menuLeft button:visible').count()==6
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
                p.set_viewport_size({'width':h,'height':w});p.wait_for_function('LandscapeGate.blocked()');p.set_viewport_size({'width':w,'height':h});p.wait_for_function('!LandscapeGate.blocked()')
                if w==844:test_transfer_and_recruit(p,ctx,f'http://127.0.0.1:{server.server_port}/')
                assert not errors,errors
                print(engine,w,h,'six menus, 60 elites, navigation, settings, profile and final-clear unlock passed',flush=True)
                ctx.close()
            browser.close()
    finally:server.shutdown()
if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('source');a.add_argument('engine');a.add_argument('--output',type=Path);a.add_argument('--executable');v=a.parse_args()
    if v.output:v.output.mkdir(parents=True,exist_ok=True)
    run(v.source,v.engine,v.output,v.executable)
