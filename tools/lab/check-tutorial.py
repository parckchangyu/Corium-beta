"""Practice deployment, orders, passives and active skills on the packaged BETA using real touch input."""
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


def check_tutorial(page, out, timed):
    page.set_default_timeout(80000)
    cdp = page.context.new_cdp_session(page)
    width = page.viewport_size['width']
    def tap(selector):
        page.locator(selector).first.tap()
    def profile():
        return page.evaluate("""()=>{
          const copy=structuredClone(profileData);
          delete copy.rewardBook.training;
          return [prefFaction,deck,stage,activePreset,copy.gold,copy.roster,copy.rewardBook]
        }""")
    def drop(x, y):
        token = page.locator('#tags [data-deploy="U10"]')
        token.tap(trial=True)
        box = token.bounding_box()
        start = dict(x=box['x']+box['width']/2, y=box['y']+box['height']/2)
        dest = page.evaluate("([x,y])=>{const p=viewEnv().gridPoint(x,y);return {x:p.x,y:p.y}}", [x,y])
        for kind, points in [('touchStart', [start]), ('touchMove', [dest]), ('touchEnd', [])]:
            cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})
        page.wait_for_function('!tokenGesture && !selectedTag')
    def step(i):
        page.wait_for_function("n=>+document.querySelector('#training').dataset.step===n",arg=i)
    def shot(key):
        page.screenshot(path=out/f'{width}-{key}.png')
    def advance(n):
        # Fast-forward the live clock between decisions without changing game state.
        page.evaluate("""n=>{
          const root=$('training');
          for(let i=0; i<CFG.command/BATTLE_STEP && +root.dataset.step===n && !root.querySelector('[data-next]'); i++)
            Training.step(BATTLE_STEP);
        }""",n)
        if page.evaluate("n=>+$('training').dataset.step===n && !!$('training').querySelector('[data-next]')", n):
            tap(next_btn)
    page.wait_for_function("typeof Training!=='undefined' && !!activeProfile")
    tap('.homeLinks [data-page=training]')
    before = profile()
    shot('hub')
    slot='#left [data-slot="0"]'
    enemy='#left [data-enemy-slot="0"]'
    tile='#training [data-tile="0"]'
    move='[data-mode=move]'
    fire='[data-mode=attack]'
    energy='[data-energy-skill]'
    evade='[data-skills=C09]'
    ready='#readyBtn'
    passive='[data-info-elite=passive]'
    next_btn='#training [data-next]'
    scripts={
      '02':[next_btn,next_btn,next_btn,'clock','clock',next_btn,'clock',next_btn,tile,
            '[data-mine="0"]','[data-mine="0"]',next_btn,next_btn],
      '03':[next_btn,slot,next_btn,'[data-deploy=U10]','#flipToken','#inspectClose',next_btn,'drop',next_btn],
      '04':[next_btn,slot,move,tile,next_btn,tile,move,move,tile,ready,'clock',next_btn],
      '05':[enemy,'[data-info-elite=stats]',next_btn,slot,fire,tile,ready,'clock',next_btn,
           move,tile,fire,tile,next_btn,ready,'clock',move,tile,ready,'clock',next_btn],
      '08A':[passive,next_btn,'#left [data-slot="1"]',passive,next_btn,energy,next_btn,next_btn]+
            [next_btn,'clock']*5+[next_btn,fire,tile,ready,'clock',next_btn],
      '08B':[energy,next_btn,ready,'clock',next_btn],
      '08C':[next_btn,evade,'clock',next_btn,evade,next_btn],
    }
    for course,actions in scripts.items():
        tap(f'[data-topic="{course[:2]}"]')
        tap(f'[data-lesson="{course}"]')
        for i,action in enumerate(actions):
            if action=='clock' and page.evaluate("+$('training').dataset.step")>i:
                continue
            step(i)
            if (course,i) in [('02',5),('03',6)]:
                assert page.locator('#training [data-answer]').count()==0
                assert page.evaluate("CFG.openingCorium===200 && state.corium[0]===CFG.openingCorium")
            if course=='02' and i==7:
                assert page.evaluate("state.corium[0]===CFG.openingCorium+10 && state.deposits[0]===10")
            if course=='03' and i==7:
                drop(1,1)
                assert page.evaluate("state.hand.includes('U10') && !state.coriumSpent[0] && !state.attempt")
            if course=='04' and i==9:
                # A missed touch should point to Ready without growing the card.
                card=page.locator('.trainCoach')
                rect=card.bounding_box()
                for _ in range(2):
                    page.touchscreen.tap(width*.37, page.viewport_size['height']*.54)
                    assert page.evaluate("""()=>{
                      const hint=document.querySelector('.trainPointer'),r=hint.getBoundingClientRect(),
                        target=$('readyBtn').getBoundingClientRect();
                      return !hint.hidden && hint.textContent==='여기를 누르세요' &&
                        getComputedStyle(hint).pointerEvents==='none' &&
                        r.bottom<=target.top && r.top>=0 && r.left>=0 && r.right<=innerWidth &&
                        Math.abs(r.left+r.width/2-target.left-target.width/2)<2 &&
                        !document.querySelector('.trainNote').textContent;
                    }""")
                    assert card.bounding_box()==rect
                shot('04-ready-hint')
            if course=='04' and i==10:
                assert page.locator('.trainPointer').is_hidden()
            if course=='05' and i==9:
                tap('#training .trainTools [data-exit]')
                page.wait_for_function("TrainingProfile.get().cursor?.step===9")
                tap('[data-lesson="05"]')
                step(i)
            if course=='05' and i==13:
                assert page.evaluate("state.captains[0].commands.join()==='attack' && !state.captains[0].route.length")
            if course=='05' and i==20:
                assert page.evaluate("state.captains[0].x===5 && state.captains[1].curhp<state.captains[1].hp")
            if course=='08A' and i==6:
                assert page.evaluate("eliteInfo==='active/FU03' && !selection.commands?.length")
            if course=='08B' and i==4:
                assert page.evaluate("selection.energyPulse?.id==='C01' && selection.energy<100 && state.skillMetrics.C01.casts===1")
            if course=='08C' and i==2:
                assert page.evaluate("""()=>{
                  const [hero,enemy]=state.captains;
                  return attackDistance(hero,{x:4,y:5})===1&&!basicAttackInRange(enemy,hero,FieldAbilities.stat(enemy,'rng'))&&
                    !hero.targetSkillId&&$('aimCancel').hidden&&!$('training').querySelector('[data-tile]')&&
                    FieldAbilities.status(hero,'C09').remaining===3;
                }""")
            if course=='08C' and i==5:
                assert page.evaluate("FieldAbilities.status(state.captains[0],'C09').remaining===3")
            if (course,i) in [('03',4),('03',7),('04',5),('05',8),('08A',6),('08B',4),('08C',5)]:
                shot(f'{course}-{i}')
            if action=='clock':
                advance(i)
            elif action=='drop':
                drop(4,7)
            else:
                tap(action)
        step(len(actions))
        tap('#training .trainCoach [data-exit]')
        page.wait_for_function('id=>TrainingProfile.get().completed.includes(id)',arg=course)
        assert page.evaluate('!state && !selection && !drawer && !tokenGesture') and before==profile()
        print(width,course,'OK',flush=True)
    if timed:
        tap('[data-topic="08"]')
        tap('[data-timed]')
        tap(next_btn)
        advance(1)
        step(3)
        tap('[data-answer="0"]')
        step(1)
        tap('#training .trainTools [data-exit]')
    assert page.locator('#training').is_hidden()


if __name__ == '__main__':
    root, dest = map(Path, sys.argv[1:3])
    dest.mkdir(exist_ok=True, parents=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Files, directory=str(root))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        for w, h, timed in [(844, 390, True), (568, 320, False)]:
            pg = browser.new_page(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True)
            errors = []
            pg.on('pageerror', lambda e: errors.append(str(e)))
            pg.goto(f'http://127.0.0.1:{server.server_port}/', timeout=90000)
            pg.wait_for_function("CoriumThree.state().loadState==='ready'", timeout=90000)
            try:
                check_tutorial(pg, dest, timed)
                assert not errors, errors
                print(f'{w} × {h} tutorial OK', flush=True)
            except Exception:
                print(pg.locator('#training').all_inner_texts(), errors, flush=True)
                pg.screenshot(path=dest/f'{w}-failed.png')
                raise
            finally:
                pg.close()
        browser.close()
        server.shutdown()
