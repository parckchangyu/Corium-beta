"""Exercise the carrier, investment and captain lessons on an emitted BETA player."""
from contextlib import suppress
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import sys

from playwright.sync_api import Error, sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (ConnectionResetError, BrokenPipeError):
            pass


def check(page, out):
    cdp = page.context.new_cdp_session(page)
    coach = page.locator('#training .trainCoach')
    stage = page.locator('#training')

    def profile():
        return page.evaluate("""()=>{
          const copy=structuredClone(profileData);
          delete copy.rewardBook.training;
          return [prefFaction,deck,stage,activePreset,copy];
        }""")

    def shot(name):
        page.screenshot(path=out / f'{name}.png')

    def step(index):
        page.locator(f'#training[data-step="{index}"]').wait_for(timeout=15000)
        assert coach.evaluate('e=>e.clientWidth+2>=e.scrollWidth'), coach.inner_text()

    def tap(selector):
        page.locator(selector).tap()

    def enter(key):
        print('Checking', key, flush=True)
        tap(f'[data-topic="{key[:2]}"]')
        tap(f'[data-lesson="{key}"]')
        step(0)
        assert page.evaluate("state.matchMode==='tutorial' && !state.attempt")

    def finish(key):
        coach.locator('[data-exit]').tap()
        page.locator('.trainHub').wait_for()
        page.wait_for_function('k=>TrainingProfile.get().completed.includes(k)', arg=key)
        assert page.evaluate('!state && !selection && !drawer && !Training.active()')
        assert profile() == before

    def drag(start, end):
        for event, points in [('touchStart', [start]), ('touchMove', [end]), ('touchEnd', [])]:
            cdp.send('Input.dispatchTouchEvent', {'type': event, 'touchPoints': points})

    def withdraw(ghost):
        points = page.evaluate("""ghost=>{
          const unit=state.captains[0],p=ghost?unit.route.at(-1):unit,env=viewEnv();
          const a=env.point(p.x,p.y),b=TerritosWorld.pose(env,0);
          const from={x:a.x,y:a.y-(ghost?0:12*env.scale)};
          if(!onCarrierHull(b.x,b.y)||!CaptainHUD.pick(from.x,from.y))throw Error('bad withdrawal target');
          return [from,{x:b.x,y:b.y}];
        }""", ghost)
        drag(*points)

    def deploy(uid):
        token = page.locator(f'#tags [data-deploy="{uid}"]')
        token.tap(trial=True)
        box = token.bounding_box()
        start = dict(x=box['x']+box['width']/2, y=box['y']+box['height']/2)
        end = page.evaluate("""()=>{
          const p=viewEnv().gridPoint(4,7),r=c.getBoundingClientRect();
          return {x:r.left+p.x,y:r.top+p.y};
        }""")
        drag(start, end)

    def play(index):
        # Drive the same tutorial clock as requestAnimationFrame on slow software GPUs.
        page.evaluate("""index=>{
          const root=document.querySelector('#training');
          for(let i=0;i<600 && Number(root.dataset.step)<index;i++)Training.step(.05);
        }""", index)
        step(index)

    def answer(n):
        coach.locator(f'[data-answer="{n}"]').tap()

    def advance():
        coach.locator('[data-next]').tap()

    def tile():
        stage.locator('[data-tile]').tap()

    page.evaluate("showMenu('training')")
    before = profile()
    enter('09A')
    tile()
    step(1)
    advance()
    advance()
    play(4)
    assert page.evaluate('state.troops.filter(t=>t.hp<t.maxhp).length===2')
    advance()
    assert page.evaluate('activeTroops(0).length===3 && !state.coriumSpent[0]')
    advance()
    assert page.evaluate('activeTroops(0).length===2')
    tap('[data-recruit]')
    step(7)
    assert page.evaluate('activeTroops(0).length===3 && state.coriumSpent[0]===50')
    advance()
    finish('09A')

    enter('09B')
    tap('[data-carrier-page=up]')
    # Two purchases in a single frame must not skip the required capacity.
    page.evaluate("""()=>{for(let i=0;i<2;i++)document.querySelector('[data-up="2"]').click()}""")
    step(2)
    assert page.evaluate('troopCapacity(0)===5 && activeTroops(0).length===3 && state.corium[0]===350')
    tap('[data-carrier-page=ops]')
    tap('[data-recruit]')
    tap('[data-recruit]')
    tap('[data-carrier-page=up]')
    page.evaluate("""()=>{for(let i=0;i<2;i++)document.querySelector('[data-up="1"]').click()}""")
    step(6)
    tap('[data-up="0"]')
    step(7)
    assert page.evaluate('state.corium[0]===50 && state.upgrades[0].every(n=>n===1)')
    shot('upgrades')
    advance()
    finish('09B')

    enter('09C')
    tap('[data-hand]')
    step(1)
    assert page.evaluate("state.hand.length===2 && state.corium.every(n=>n===200) && state.handExchanges.every(n=>!n)")
    assert '무료' in page.locator('#shuffleBtn').inner_text()
    first_hand=set(page.evaluate('state.hand'))
    tap('#shuffleBtn')
    step(2)
    assert first_hand.isdisjoint(page.evaluate('state.hand'))
    assert page.evaluate("""state.hand.length===2 && state.corium[0]===200 && !state.coriumSpent[0] &&
        state.handExchanges[0]===1 && !state.handExchanges[1] && CFG.tokenSwapCost===200""")
    assert '200' in page.locator('#shuffleBtn').inner_text()
    advance()
    step(3)
    withdraw(False)
    step(4)
    assert page.evaluate("!canRedeploy(0,'U10') && state.hand.includes('U10')")
    advance()
    tap('[data-mode=move]')
    tile()
    step(7)
    shot('withdraw')
    withdraw(True)
    step(8)
    tap('#readyBtn')
    play(10)
    shot('redeploy')
    deploy('U10')
    step(11)
    assert page.evaluate("""()=>{
      const [before,after]=state.captains;
      return !before.live && before.curhp===52 && after.curhp===after.hp &&
        state.coriumSpent[0]===200 && recallRemaining(after)>0;
    }""")
    advance()
    finish('09C')

    enter('09D')
    advance()
    advance()
    tile()
    step(3)
    shot('berth')
    tile()
    tap('#readyBtn')
    play(6)
    assert page.evaluate('dockedSite(state,0)===1')
    tile()
    step(7)
    advance()
    tap('[data-mode=move]')
    tile()
    tap('[data-mode=attack]')
    step(11)
    assert page.evaluate('''()=>{
      const u=selection,aim=carrierAim(u,1),e=viewEnv();
      const mark=document.querySelector('#training [data-tile]').getBoundingClientRect();
      const floor=e.gridPoint(3,0);
      return u.id==='U10'&&attackOrigin(u).y===1&&aim?.y===-1&&
        onCarrierHull(mark.x+mark.width/2,mark.y+mark.height/2,1)&&!onCarrierHull(floor.x,floor.y,1);
    }''')
    shot('hull-pick')
    tile()
    assert page.evaluate("state.captains.some(u=>u.order?.structure==='carrier'&&u.order.to.y===-1)")
    tap('#readyBtn')
    play(14)
    assert page.evaluate("state.winner===0 && state.endReason==='carrier-destroyed'")
    advance()
    finish('09D')

    enter('09E')
    tap('[data-recruit]')
    tap('[data-recruit]')
    step(1)
    page.evaluate("""()=>{
      for(let n=0;n<600 && !document.querySelector('#training [data-next]');n++)
        Training.step(.05);
    }""")
    assert page.evaluate("""()=>activeTroops(0).length===5 && state.corium[0]===100 && state.coriumSpent[0]===100 &&
      activeTroops(0).every(t=>t.mine===0) && activeTroops(0).some(t=>t.mode==='mining')""")
    shot('central-mine')
    advance()
    for choice in (1, 0):
        step(2)
        answer(choice)
        play(4)
        assert page.evaluate('state.deposits[0]') == (20 if choice == 0 else 0)
        answer(int(choice == 0))
    for choice in (1, 0):
        step(5)
        assert page.evaluate('state.corium') == [7960, 7980]
        answer(choice)
        play(7)
        assert page.evaluate('state.winner') == choice
        assert page.evaluate('state.corium[0]') == [8000, 7800][choice]
        assert page.evaluate('state.endReason') == 'ore-goal'
        answer(int(choice == 0))
    finish('09E')

    enter('10A')
    coach.locator('select').select_option('U01')
    step(1)
    deploy('U01')
    step(2)
    assert page.evaluate('state.commanders[0].deployed')
    advance()
    step(3)
    assert coach.locator('[data-answer]').count() == 0
    advance()
    finish('10A')

    enter('10B')
    for n in (1, 5, 10):
        assert page.evaluate('state.round') == n
        advance()
    tap('[data-ultimate=union]')
    tile()
    step(5)
    assert page.evaluate('state.captains[0].ultimatePlan.tiles.length===3')
    tap('[data-ultimate=union]')
    step(6)
    assert page.evaluate('!state.captains[0].ultimatePlan && !state.commanders[0].spent')
    advance()
    finish('10B')

    enter('10C')
    tap('[data-ultimate=union]')
    tile()
    tap('#readyBtn')
    play(4)
    assert page.evaluate('state.commanders[0].spent && !state.captains.some(u=>u.side && u.live)')
    advance()
    tap('[data-ultimate=black_comet]')
    play(7)
    assert page.evaluate('state.corium') == [2600, 2400]
    advance()
    tap('[data-ultimate=astra]')
    play(10)
    assert page.evaluate('state.commanders[1].returns.U01.hp===120 && !state.captains[1].live')
    advance()
    tap('[data-ultimate=monarch]')
    tap('[data-mode=attack]')
    tile()
    tap('#readyBtn')
    play(16)
    assert page.evaluate("""()=>{
      const u=state.captains[0];
      return u.hp===3*unitById(u.id).hp && CaptainOrders.remaining(u)===3;
    }""")
    shot('monarch')
    advance()
    finish('10C')


root, out = (Path(s).resolve() for s in sys.argv[1:3])
width, height = map(int, sys.argv[3].split('x')) if len(sys.argv) > 3 else (844, 390)
out.mkdir(exist_ok=True, parents=True)
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Files, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
        '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
        '--disable-dev-shm-usage', '--mute-audio'])
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(f'http://127.0.0.1:{server.server_port}/', timeout=90000)
    page.wait_for_function("CoriumThree.state().loadState==='ready'", timeout=90000)
    try:
        check(page, out)
        assert not errors, errors
    except Exception:
        print(errors)
        with suppress(Error):
            page.screenshot(path=out / 'failure.png', timeout=5000)
        raise
    finally:
        browser.close()
server.shutdown()
print('Carrier, resource dilemmas, captain selection and four faction specials OK')
