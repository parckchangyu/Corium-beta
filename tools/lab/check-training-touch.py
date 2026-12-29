"""Check the paused tutorial clock, touch hit areas and pressed positions in the packaged BETA prediction lesson."""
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


def assert_still(page):
    # Check both clocks across rendered frames. A paused simulation alone
    # still jitters if the fraction of the next step reaches the camera.
    page.wait_for_function("!Training.playing() && cam.paintedAt===state.elapsed")
    samples = page.evaluate("""async () => {
      const list=[];
      for(let i=0;i<8;i++){
        await new Promise(requestAnimationFrame);
        list.push([state.elapsed,cam.paintedAt,frameRemainder]);
      }
      return list;
    }""")
    assert all(elapsed == painted == samples[0][0] and fraction == 0
               for elapsed, painted, fraction in samples), samples
    return samples[0][0]


def verify(page):
    page.locator('.homeLinks [data-page=training]').tap()
    # Resume at the prediction exercise in a fresh, local browser profile.
    first = page.evaluate("""async () => {
      const step=TacticsTraining({})['06'].findLastIndex(s=>s.checkpoint);
      await TrainingProfile.save({cursor:{id:'06',step}});
      Training.start('06');
      return step;
    }""")
    start = assert_still(page)
    assert page.evaluate("CoriumEnergy.enabled() && CFG.command===30 && CFG.action===30")
    page.locator('[data-mode=attack]').tap()
    page.wait_for_function("n=>+$('training').dataset.step===n", arg=first+1)
    hits = page.evaluate("""() => [[4,3],[5,3],[4,4]].map(([col,row])=>{
      const {x,y}=viewEnv().gridPoint(col,row);
      return document.elementFromPoint(x,y)?.closest('[data-tile]')?.dataset.tile;
    })""")
    assert hits == ['0', '1', '2'], hits

    cdp = page.context.new_cdp_session(page)
    selector = '#training [data-tile="2"]'
    marker = page.locator(selector+' polygon')
    before = marker.bounding_box()
    x, y = before['x']+before['width']/2, before['y']+before['height']/2

    def touch(kind, *points):
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': list(points)})

    # Headless Chromium can defer :active until touchend. Also exercise the
    # pressed CSS during contact, as on devices that apply it immediately.
    cdp.send('DOM.enable')
    cdp.send('CSS.enable')
    root = cdp.send('DOM.getDocument')['root']['nodeId']
    node = cdp.send('DOM.querySelector', {'nodeId': root, 'selector': selector})['nodeId']
    touch('touchStart', dict(x=x, y=y))
    cdp.send('CSS.forcePseudoState', {'nodeId': node, 'forcedPseudoClasses': ['active']})
    page.wait_for_timeout(180)  # Hold past the global 130 ms button transition.
    page.wait_for_function("""el=>el.matches(':active') &&
      !el.getAnimations().some(a=>a.transitionProperty==='transform' && a.playState==='running')
    """, arg=page.locator(selector).element_handle())
    held = marker.bounding_box()
    assert max(abs(held[k]-v) for k, v in before.items()) < 0.5, (before, held)
    cdp.send('CSS.forcePseudoState', {'nodeId': node, 'forcedPseudoClasses': []})
    touch('touchMove', dict(x=x+4, y=y))
    touch('touchEnd')
    page.wait_for_function("n=>+$('training').dataset.step===n", arg=first+2)
    page.wait_for_timeout(200)
    result = page.evaluate("""() => {
      const hero=state.captains[0];
      return [+$('training').dataset.step,hero.commands,hero.order?.to];
    }""")
    assert result == [first+2, ['attack'], {'x': 4, 'y': 4}], result
    assert not page.locator('#readyBtn').count()
    page.locator('#training [data-next]').tap()
    # Require real playback to start, then finish the example using the same
    # fixed steps as the game. Software-rendered frames may take seconds.
    page.wait_for_function("""([n,t])=>+$('training').dataset.step===n &&
      state.phase==='action' && state.elapsed>t""", arg=[first+3, start])
    page.evaluate("""() => {
      for(let i=0; i<100 && Training.playing(); i++) Training.step(BATTLE_STEP);
    }""")
    next_button = page.locator('#training [data-next]')
    assert next_button.is_visible() and next_button.is_enabled()
    assert assert_still(page) > start
    assert page.evaluate("state.captains[0].order.result==='predicted'")
    page.locator('#training [data-review]').tap()
    page.wait_for_function("n=>+$('training').dataset.step===n", arg=first)
    assert page.evaluate("!state.captains[0].order && !state.captains[0].commands?.length")
    assert page.locator('[data-mode=attack]').is_enabled()


def check_energy(page):
    """Read the skill without casting, then observe the automatic release without a tap."""
    def step(n):
        page.wait_for_function("n=>+$('training').dataset.step===n", arg=n)

    page.evaluate("Training.start('08B',false,true)")
    step(0)
    assert page.evaluate("""()=>{
        const u=state.captains[0];
        return CoriumEnergy.skill(u)==='PU05' && u.energy===94 && !u.commands?.length;
    }""")
    assert not page.locator('[data-skills]').count()
    page.locator('[data-energy-skill="PU05"]').tap()
    step(1)
    assert page.evaluate("eliteInfo==='active/PU05' && !state.captains[0].commands?.length")
    page.locator('#training [data-next]').tap()
    step(2)
    assert not page.locator('#readyBtn').count()
    page.locator('#training [data-next]').tap()
    step(3)
    page.evaluate("""()=>{
        for(let i=0;i<180 && Training.playing();i++)Training.step(BATTLE_STEP);
    }""")
    assert_still(page)
    assert page.evaluate("""()=>{
        const [u,enemy]=state.captains;
        return u.energyPulse?.id==='PU05' && u.energy<100 && CoriumEnergy.stunned(enemy)
          && state.skillMetrics.PU05?.casts===1 && !u.commands?.includes('skill/PU05');
    }""")
    page.locator('#training [data-exit]').tap()
    page.evaluate("Training.start('08C',false,true)")
    step(0)
    page.locator('#training [data-next]').tap()
    step(1)
    assert page.locator('[data-skills]').count()==0
    assert page.locator('[data-action-command]').all_text_contents()==['긴급 회피','추격']
    assert page.locator('[data-action-command="pursue"]').is_disabled()
    page.locator('[data-action-command="evade"]').tap()
    step(2)
    assert page.evaluate("""()=>{
        const [u,enemy]=state.captains;
        return FieldAbilities.status(u,'C09').remaining===3 && dist(u,enemy.order.to)>0;
    }""")
    page.locator('#training [data-exit]').tap()


def check_challenges(page):
    page.locator('#training [data-exit]').tap()
    before = page.evaluate('JSON.stringify(TrainingProfile.get())')
    page.locator('[data-challenge]').tap()
    # Run all six alternative orders through the real fixed-step engine.
    outcomes = page.evaluate("""() => {
      const answer=n=>document.querySelector('#training [data-answer="'+n+'"]').click();
      const rows=[];
      for(const options of [[0,1,2],[2,0,1]]){
        for(const [i,n] of options.entries()){
          answer(n);
          for(let frame=0;frame<220&&Training.playing();frame++)Training.step(BATTLE_STEP);
          const results=document.querySelectorAll('#training .oneResults dd');
          rows.push([+$('training').dataset.step,results.length,+results[i].textContent]);
          answer(i===2?1:0);
        }
      }
      return rows;
    }""")
    assert [x[:2] for x in outcomes] == [[step, n] for step in [2, 5] for n in [1, 2, 3]], outcomes
    assert [x[2] > 0 for x in outcomes] == [True, True, False, False, False, True], outcomes
    assert page.evaluate("!state && !Training.active() && JSON.stringify(TrainingProfile.get())") == before


def check_districts(page):
    before = page.evaluate("JSON.stringify([TrainingProfile.get(),profileData.rewardBook,stage,deck])")
    page.locator('[data-district-trial]').tap()
    rows = page.evaluate("""() => {
      const answer=n=>document.querySelector('#training [data-answer="'+n+'"]').click();
      const rows=[];
      for(let zone=0;zone<3;zone++){
        for(let option=0;option<2;option++){
          const id=state.stageId;
          answer(option);
          for(let i=0;i<260&&Training.playing();i++)Training.step(BATTLE_STEP);
          const outcomes=[...document.querySelectorAll('.oneResults dd')].map(e=>e.textContent);
          rows.push([id,+$('training').dataset.step,outcomes]);
          answer(option);
        }
      }
      return rows;
    }""")
    assert rows == [
        [6, 2, ['개방']], [6, 2, ['개방', '막힘']],
        [15, 5, ['0/3']], [15, 5, ['0/3', '3/3']],
        [16, 8, ['30']], [16, 8, ['30', '0']],
    ], rows
    assert page.evaluate("!state && !Training.active() && JSON.stringify([TrainingProfile.get(),profileData.rewardBook,stage,deck])") == before

    # Resolve actual deliveries on a disposable field. No profile submission,
    # and a miner reassigned in transit still earns credit for its original load.
    readings = page.evaluate("""() => {
      const foe=CampaignRewards.opponent(prefFaction,15),mission=CampaignMissions.plan(15,foe);
      startBase({mode:'campaign',test:true,campaignMission:true,enemyDeck:mission.deck,
        teams:[prefFaction,foe],sites:[0,2],environmentSeed:7,campaignDifficulty:false,skillSides:[]},15);
      state.troops=activeTroops(0);
      const read=()=>{
        updateHUD();
        const list=$('cargoTrack');
        return [list.dataset.status,CampaignMissions.progress(state).value,
          $('missionMeter').textContent,state.deposits[0],!list.hidden&&list.scrollWidth<=list.clientWidth+1];
      };
      const rows=[read()];
      for(const [i,t] of state.troops.entries()){
        Object.assign(t,{x:2+i,y:7,mode:'back',mine:(i+1)%3,carry:coriumMineYield(i),
          cargoOrigin:i,move:TROOP_STEP_SECONDS-BATTLE_STEP});
      }
      rows.push(read());state.phase='action';
      for(const t of state.troops){troopStep(t,BATTLE_STEP,[],[]);rows.push(read())}
      return rows;
    }""")
    assert readings == [
        ['000', 0, '☆ 광산 입고 0/3', 0, True], ['111', 0, '☆ 광산 입고 0/3', 0, True],
        ['211', 1, '☆ 광산 입고 1/3', 20, True], ['221', 2, '☆ 광산 입고 2/3', 30, True],
        ['222', 3, '✓ 광산 입고 3/3', 40, True],
    ], readings


if __name__ == '__main__':
    handler = partial(Files, directory=str(Path(sys.argv[1]).resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as web, sync_playwright() as pw:
        Thread(target=web.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        for w, h in [(844, 390), (568, 320)]:
            page = browser.new_page(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True)
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.goto(f'http://127.0.0.1:{web.server_port}/', timeout=90000)
            page.wait_for_function("CoriumThree.state().loadState==='ready' && !!activeProfile", timeout=90000)
            verify(page)
            check_challenges(page)
            check_energy(page)
            check_districts(page)
            assert not errors, errors
            page.close()
            print(f'{w} × {h} prediction, auto skill, manual dodge, tutorial freeze, district trials and receipts OK', flush=True)
        browser.close()
        web.shutdown()
