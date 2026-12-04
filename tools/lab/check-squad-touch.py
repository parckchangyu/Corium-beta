"""Exercise deck editing, boarding roster, allied exchange and the final guardian on touch."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(browser, url, size, out):
    errors = []
    page = browser.new_page(viewport=dict(zip(('width', 'height'), size)), has_touch=True, is_mobile=True)
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(url)
    # Mutate a disposable browser profile, then exercise cancellation and reload persistence.
    page.evaluate("""()=>{stage=17;unlocked=19;profileData.credits=91;profileData.owned.union.push('U20');
      profileData.menuPrefs.musicVolume=12;profileData.master=true;save();
      localStorage.setItem('qa-other-channel','preserve');FieldMusic.setEnabled(false)}""")
    page.locator('[data-page=settings]').tap()
    page.once('dialog',lambda d:d.dismiss())
    page.locator('#resetProgress').tap()
    assert page.evaluate("unlocked===19&&profileData.owned.union.includes('U20')&&!FieldMusic.enabled")
    page.once('dialog',lambda d:d.accept())
    with page.expect_navigation():page.locator('#resetProgress').tap()
    assert page.evaluate("""stage===1&&unlocked===1&&profileData.credits===350&&deck.length===5&&
      !profileData.owned.union.includes('U20')&&!profileData.master&&FieldMusic.enabled&&profileData.menuPrefs.musicVolume===100&&
      localStorage.getItem('qa-other-channel')==='preserve'""")
    page.locator('[data-page=elites]').tap()
    locked=page.locator('.collectUnit.unowned').first
    owned=page.locator('.collectUnit:not(.unowned)').first
    assert '미보유' not in locked.inner_text() and '보유' not in owned.inner_text()
    assert '미보유' in locked.get_attribute('aria-label') and '보유' in owned.get_attribute('aria-label')
    assert locked.locator('.ownershipMark').count()==1 and owned.locator('.ownershipMark').count()==0
    assert 'grayscale' in locked.locator('img').evaluate('e=>getComputedStyle(e).filter')
    locked.tap()
    assert page.locator('.eliteSheet.unowned .ownershipMark').count()==1
    page.locator('#sheetBack').tap()
    page.locator('#menuDeck').tap()
    page.evaluate("profileData.master=true;deckScreen()")
    scroll = "document.getElementById('menuPanel').scrollTop"
    history = []
    for selector in ('.boardedGrid [data-pick]', '.crewGrid:not(.boardedGrid) [data-pick]:enabled', '.boardedGrid [data-pick]'):
        unit = page.locator(selector).last
        unit.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        page.wait_for_timeout(200)
        box=unit.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        assert unit.evaluate('(e,p)=>e.contains(document.elementFromPoint(...p))',[x,y]), (selector,box)
        before = page.evaluate(scroll)
        assert before >= 0
        page.touchscreen.tap(x,y)
        page.wait_for_timeout(90)
        after, limit = page.evaluate("[pane.scrollTop,pane.scrollHeight-pane.clientHeight]")
        assert abs(after-min(before,limit)) <= 1, (selector,before,after,limit)
        history.append((before,after))
    assert max(n for n,_ in history)>50,history
    page.locator('#autoFill').tap()
    page.locator('#homeLink').tap()
    page.locator('#homeStart').tap()
    page.locator('#go').tap()
    page.locator('[data-slot="0"]').tap()
    page.evaluate("""()=>{state.hand=['U05','B13','A08'];renderDrawer()}""")
    collection=page.locator('.handToken').evaluate_all("""bs=>bs.map(b=>{
        const name=b.querySelector('.handName'),face=b.querySelector('.tokenFront');
        const cost=b.querySelector('.handCost'),price=cost.getBoundingClientRect(),label=name.getBoundingClientRect();
        const art=face.getBoundingClientRect(),actions=document.querySelector('.drawerActions').getBoundingClientRect();
        return [name.textContent,cost.textContent.trim(),face.textContent.trim(),price.left>=label.right &&
          label.top>=art.bottom-1 && Math.abs(price.bottom-label.bottom)<3 && label.bottom<=actions.top+.5]
    })""")
    assert [r[0] for r in collection]==['가브리엘 모라이스','거머리','나이세라']
    assert all(not text and clear for _,_,text,clear in collection),collection
    assert [int(row[1]) for row in collection]==page.evaluate('state.hand.map(id=>deployCost(0,id))')
    assert page.locator('#tags button').count()==3
    if out:
        out.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(out/f'hand-{size[0]}.png'))
    page.locator('[data-deploy=U05]').tap()
    assert page.locator('.artifactRead h2').inner_text()=='가브리엘 모라이스'
    assert page.locator('.artifactArt .tokenFront').inner_text()==''
    assert page.locator('.artifactArt .tokenCost,.artifactArt .handCost').count()==0
    page.locator('#flipToken').tap()
    assert page.locator('.etchedID').inner_text()=='U05'
    page.locator('#inspectClose').tap()
    page.locator('#manifestBtn').tap()
    data = page.locator('.manifestList button').evaluate_all("""items=>items.map(e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.bottom]})""")
    assert len(data)==6 and len(set(row[0] for row in data))==3 and len(set(row[1] for row in data))==2
    assert all(0 < row[1] < row[2] <= size[1] for row in data)
    assert page.locator('[aria-label="명단 닫기"]').is_visible()
    if out:
        out.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(out/f'boarding-{size[0]}.png'))
    page.locator('[aria-label="명단 닫기"]').tap()
    # Seed a real command board; tap the portrait, move command and ally silhouette.
    page.evaluate("""() => {state.troops=[];state.mines=[];state.obstacles=[];
      const a=makeCaptain('U01',0,3,4),b=makeCaptain('U02',0,4,4);
      state.captains=[a,b];state.ready[1]=true;updateSlots()}""")
    page.locator('[data-slot="0"]').tap()
    page.locator('[data-mode=move]').tap()
    x,y=page.evaluate("""()=>{const p=worldPoint(4,4),r=c.getBoundingClientRect();return [r.left+p.x,r.top+p.y-18*viewEnv().scale]}""")
    page.touchscreen.tap(x,y)
    assert page.evaluate("selection.mode==='followup' && selection.route.at(-1).x===4")
    page.locator('#aimCancel').tap()
    page.locator('#readyBtn').tap()
    page.wait_for_function('state.captains[0].x===4&&state.captains[1].x===3')
    # Use the regular stage-20 seed, aim a legal strike, then inspect HP in the dock.
    hp=page.evaluate("""()=>{stage=20;start();if(state.captains.length)throw Error('free elite');const boss=makeCaptain('A01',1,4,3);state.captains.push(boss);
      const a=makeCaptain('U05',0,4,4);state.captains.push(a);planAttack(a,boss,boss);phaseAction();
      const hits=[];orderedStrike(a,resolveTile(a),boss,hits,100);settleHits(hits);showCaptain(boss);
      return [boss.hp,boss.curhp]}""")
    assert 0<hp[1]<hp[0] and '보스' not in page.locator('#modal .commandName').inner_text()
    assert not errors,errors
    print(browser.version,size,'deck scroll',history,'manifest 3×2, exchange via touch, Arbanok HP',hp,flush=True)
    page.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source');ap.add_argument('--engine',default='chromium');ap.add_argument('--executable');ap.add_argument('--output',type=Path)
    args=ap.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=args.source)) as http, sync_playwright() as pw:
        Thread(target=http.serve_forever,daemon=True).start()
        browser=getattr(pw,args.engine).launch(executable_path=args.executable)
        try:
            for size in [(568,320),(844,390)]:run(browser,f'http://127.0.0.1:{http.server_port}/',size,args.output)
        finally:
            browser.close();http.shutdown()
