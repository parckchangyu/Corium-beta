"""Touch-test training 11 on a built BETA, with a disposable local profile."""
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

    def handle(self):
        try:
            super().handle()
        except (ConnectionResetError, BrokenPipeError):
            pass


def check(page, out):
    def tap(selector):
        page.locator(selector).tap()

    def profile():
        # The training cursor and completion list are the only expected writes.
        return page.evaluate("""()=>{
          const copy=structuredClone(profileData);
          delete copy.rewardBook.training;
          return [prefFaction,deck,stage,activePreset,copy];
        }""")

    def shot(name):
        page.screenshot(path=out / f'{name}.png')

    def enter():
        tap('[data-topic="11"]')
        tap('[data-lesson="11"]')
        page.locator('#trainingMock[data-view=setup]').wait_for()

    def hub(won):
        page.locator('.trainHub').wait_for()
        assert page.evaluate("!state&&!selection&&!drawer&&!Training.active()&&!$('trainingMock')")
        assert page.evaluate("TrainingProfile.get().completed.includes('11')") == won
        assert profile() == before

    def report(outcome):
        page.locator(f'#trainingMock[data-view=report][data-outcome={outcome}]').wait_for(timeout=90000)
        assert page.locator('.mockReview li').count() == 4
        assert not page.locator('#outcomeLayer').is_visible()
        assert profile() == before
        shot(outcome)

    page.evaluate("showMenu('training')")
    before = profile()
    enter()
    roster = set()
    for team in ['union', 'black_comet', 'astra', 'monarch']:
        tap(f'[data-mock-team={team}]')
        ids = page.locator('[data-mock-unit]').evaluate_all("bs=>bs.map(b=>b.dataset.mockUnit)")
        assert len(ids) == 20 and all(id not in roster for id in ids)
        roster.update(ids)
    assert len(roster) == 80
    for uid in ids[:5]:
        tap(f'[data-mock-unit={uid}]')
    tap(f'[data-mock-unit={ids[5]}]')
    assert page.locator('[data-mock-captain]').count() == 5
    tap(f'[data-mock-unit={ids[1]}]')
    assert page.locator('[data-mock-go]').is_disabled()
    tap(f'[data-mock-unit={ids[5]}]')
    tap(f'[data-mock-captain={ids[5]}]')
    expected = [ids[5], ids[2], ids[3], ids[4], ids[0]]
    for w, h in [(568, 320), (844, 390)]:
        page.set_viewport_size(dict(width=w, height=h))
        assert page.locator('#trainingMock').evaluate("""root=>
          [root,...root.querySelectorAll('.mockSeats, .mockUnits')].every(el=>el.scrollWidth<=el.clientWidth+1)
          && [...root.querySelectorAll('aside button, header button, nav button')].every(el=>{
            const b=el.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight;
          })"""), w
        shot(f'formation-{w}')
    tap('[data-mock-go]')
    page.wait_for_function("state?.elapsed>0&&CoriumThree.state().stage===1", timeout=90000)
    assert page.evaluate("""()=>state.matchMode==='training-mock'&&state.stageId===1&&!state.attempt&&
      state.teams[0]==='monarch'&&state.teams[1]!=='monarch'&&campaignSeat(1)&&campaignLevel()===1&&
      !state.eliteStats&&state.corium[0]===200&&state.hand.length===2&&!state.handExchanges[0]&&
      state.troops.filter(u=>!u.side).length===3&&
      CFG.command===50&&CFG.goal===5000&&state.squadIds[0].some(id=>!profileData.owned.monarch.includes(id))""")
    assert page.locator('#score0 .oreGoal, #score1 .oreGoal').all_text_contents() == ['/ 5,000'] * 2
    assert page.evaluate("state.squadIds[0]") == expected
    assert page.evaluate("state.commanders[0].id") == expected[0]
    shot('battle')
    tap('#tacticsMenu')
    page.once('dialog', lambda dialog: dialog.accept())
    tap('#lobbyBtn')
    hub(False)

    enter()
    assert not page.locator('[data-mock-captain]').count()
    tap('[data-mock-team=monarch]')
    tap('[data-mock-fill]')
    tap('[data-mock-go]')
    # Use real command resolution and an in-action evade. Shorten only the
    # terminal conditions, then let the engine and result cinema run normally.
    page.evaluate("""()=>{
      const affordable=()=>state.hand.find(id=>deployCost(0,id)<=state.corium[0]);
      if(!affordable()&&!shuffleFieldHand())throw Error('free hand exchange');
      // A Monarch opening hand can still need a delivery after a free
      // exchange. Advance the normal mining clock before deployment.
      for(let i=0;i<CFG.command/BATTLE_STEP&&state.phase==='command'&&!affordable();i++)tick(BATTLE_STEP);
      const id=affordable();
      if(!id)throw Error('no affordable deployment');
      if(!border(state.site[0]).some(t=>deployElite(0,id,t)))throw Error('deploy');
      const u=state.captains.find(u=>!u.side);
      const path=[...movementRoutes(u).values()].find(p=>p.length&&!isBaseCell(0,p.at(-1)));
      if(!path||!planMove(u,path.at(-1)))throw Error('move');
      const cells=SeasonActives.evasionCells;
      if(!cells(path.at(-1)).some(t=>planAttack(u,t)))throw Error('attack');
      phaseAction();
      if(!FieldAbilities.playerSkill(0,u,null,'C09'))throw Error('evade');
      state.carrierHP[0]=0;
    }""")
    report('loss')
    summary = page.locator('.mockReview').inner_text()
    assert all(text in summary for text in ['출격 1회', '연속 명령 1회', '직접 사용한 스킬 1회'])
    tap('[data-mock-leave]')
    hub(False)

    enter()
    tap('[data-mock-fill]')
    tap('[data-mock-go]')
    page.evaluate('state.carrierHP=[0,0]')
    report('draw')
    tap('[data-mock-retry]')
    assert not page.evaluate("TrainingProfile.get().completed.includes('11')")
    tap('[data-mock-go]')
    page.evaluate('state.corium[0]=CFG.goal')
    report('win')
    # A victory belongs to the account even when the app is closed on the
    # report before tapping either button. Do not count a queued write as saved.
    page.evaluate("waitForProfileWrites(activeProfile)")
    assert page.evaluate("TrainingProfile.get().completed.includes('11') && !TrainingProfile.get().claimed")
    page.reload()
    page.wait_for_function("globalThis.TrainingProfile?.get().completed.includes('11')", timeout=90000)
    page.evaluate("showMenu('training')")
    hub(True)
    assert page.evaluate("!TrainingProfile.get().claimed && !TrainingProfile.get().cursor")

    # A subsequent loss must show this round's outcome, without revoking a win.
    enter()
    tap('[data-mock-fill]')
    tap('[data-mock-go]')
    page.evaluate('state.corium[0]=CFG.goal')
    report('win')
    tap('[data-mock-retry]')
    tap('[data-mock-go]')
    page.evaluate('state.carrierHP[0]=0')
    report('loss')
    assert page.locator('[data-mock-leave]').inner_text() == '훈련 목록'
    tap('[data-mock-leave]')
    hub(True)
    page.evaluate("showMenu('stages');launchCampaign()")
    assert page.evaluate("""()=>state?.matchMode==='campaign' && state.attempt?.mode==='campaign'
       && state.teams[0]===prefFaction && state.squadIds[0].join()===deck.join()""")


root, out = (Path(s).resolve() for s in sys.argv[1:3])
out.mkdir(exist_ok=True, parents=True)
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Files, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
        '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
        '--disable-dev-shm-usage', '--mute-audio'])
    page = browser.new_page(viewport=dict(width=844, height=390), is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(f'http://127.0.0.1:{server.server_port}/', timeout=90000)
    page.wait_for_function("CoriumThree.state().loadState==='ready'", timeout=90000)
    check(page, out)
    assert not errors, errors
    browser.close()
server.shutdown()
print('Mock formation, live orders, exits, evaluation, completion and profile isolation OK')
