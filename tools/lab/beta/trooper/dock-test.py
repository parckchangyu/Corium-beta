"""Exercise real touches on the packaged carrier dock, including both hands
of a roster, the short landscape layout and the guided squad lessons."""
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check_layout(page):
    failures = page.evaluate("""()=>{
      const m=$('modal'),r=m.getBoundingClientRect();
      const bad=[...m.querySelectorAll('button')].filter(b=>{
        if(b.closest('[hidden]'))return false;
        const t=b.getBoundingClientRect();
        return t.x<0||t.y<0||t.right>innerWidth+.1||t.bottom>innerHeight+.1||
          t.width<30||t.height<30||b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1||
          (!b.disabled&&document.elementFromPoint(t.x+t.width/2,t.y+t.height/2)?.closest('button')!==b);
      }).map(b=>[b.innerText,b.scrollWidth,b.clientWidth,b.scrollHeight,b.clientHeight]);
      if(r.x<0||r.right>innerWidth+1||r.bottom>innerHeight+1||r.height>innerHeight*.53)bad.push(r.toJSON());
      return bad;
    }""")
    assert not failures, failures

def exercise(page,out):
    page.set_default_timeout(24000)
    page.evaluate("""()=>{
      // Freeze the battle clock for viewport and accessibility assertions.
      frame=()=>{};mute=true;startBase({mode:'arena',sites:[0,2],openingFunds:[1400,1400],enemyDeck:SQUAD_STARTERS.astra.slice()},
        1,{deck:SQUAD_STARTERS.union.slice(),prefFaction:'union'});
      state.ready[1]=true;state.left=5000;showCarrier()
    }""")
    tap=lambda q:page.locator('#modal '+q).tap()
    page.wait_for_timeout(360)
    # Exercise static controls without rendering full 3D frames between
    # clicks on CI hardware. The live tutorial above uses the normal loop.
    page.evaluate("()=>{if(typeof BattleCinema!=='undefined')BattleCinema.finish()}")
    for w,h in [(844,390),(568,320),(667,375),(932,430),(1366,768)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.locator('#modal [data-carrier-page]').all_text_contents()==['채굴','생산','업그레이드','이동']
        for tab in ['ops','buy','up','sail']:
            tap('[data-carrier-page='+tab+']')
            if out and (w==844 or w==568 or w==1366):
                page.screenshot(path=out/f'dock-{w}-{tab}.png')
            check_layout(page)
            if tab=='ops':
                assert page.locator('#modal [data-mine]:visible').count()==3
                assert page.locator('#modal [data-corps-role]:visible').count()==0
                assert page.locator('#modal [data-corps-action=recall]').count()==0
            elif tab=='sail':
                assert page.locator('#modal [data-sail]:enabled').count()==2
                assert page.locator('#modal [data-berth-state=home]').is_disabled()
                assert page.locator('#modal [data-berth-state=enemy]').is_disabled()
            else:
                assert page.locator('#modal [data-corps-role]:visible').count()==7
    for site in (1,3):
        tap('[data-sail="'+str(site)+'"]')
        assert page.evaluate("state.events.find(e=>e.type==='carrier'&&!e.side).site")==site
    tap('[data-sail="3"]')
    assert page.evaluate("!state.events.some(e=>e.type==='carrier'&&!e.side)")
    tap('[data-carrier-page=buy]')
    assert page.locator('#modal [data-recruit]').is_disabled()
    # Combat squads only expose their automatic orders and optional recall.
    # Switching roles must never mutate the mining route.
    routes=page.evaluate('state.mineSelection[0].slice()')
    tap('[data-corps-role=fire]');tap('[data-recruit]')
    assert page.evaluate("TrooperCorps.info(0,'fire').count===1")
    tap('[data-carrier-page=up]');tap('[data-corps-action=cap]');tap('[data-corps-action=tier]')
    assert page.evaluate("TrooperCorps.info(0,'fire').tier===2&&TrooperCorps.info(0,'fire').cap===3")
    tap('[data-carrier-page=buy]');tap('[data-recruit]')
    for role in ['guard','rush','control','sniper','support','fire']:
        tap('[data-corps-role='+role+']')
        assert page.locator('#modal [data-target]').count()==0
        assert 'AI 자동 교전' in page.locator('#modal .squadNote').text_content()
        assert page.locator('#modal [data-corps-action=recall]').is_disabled()
    assert page.evaluate('state.mineSelection[0]')==routes
    if out:page.screenshot(path=out/'dock-combat.png')
    page.evaluate("TrooperCorps.hurt(state.troops.find(t=>t.role==='fire'),60);updateHUD()")
    tap('[data-corps-action=recall]')
    assert page.evaluate("TrooperCorps.info(0,'fire').repairing===1")
    tap('[data-carrier-page=ops]')
    tap('[data-target="0"]')
    assert page.evaluate('state.mineSelection[0]')==[not routes[0],*routes[1:]]
    tap('[data-carrier-page=up]');tap('[data-corps-role=sniper]')
    assert page.locator('#modal [data-target]').count()==0
    tap('.cmdClose')
    page.evaluate('showCarrier()')
    assert page.locator('#modal [data-corps-role]:visible').count()==0
    assert page.locator('#modal [data-target="0"]').get_attribute('aria-pressed')==str(not routes[0]).lower()
    tap('[data-hand]')
    assert page.evaluate("drawer")
    page.evaluate('inspectEnemyCarrier()')
    page.wait_for_timeout(250)
    assert page.locator('#modal [data-corps-role]:disabled').count()==7
    check_layout(page)
    page.evaluate('hidePanels();phaseAction();showCarrier()')
    assert page.locator('#modal [data-target]:enabled').count()==0
    tap('[data-carrier-page=sail]')
    assert page.locator('#modal [data-sail]:enabled').count()==0
    tap('[data-carrier-page=buy]');tap('[data-corps-role=guard]')
    tap('[data-recruit]')
    assert page.evaluate("TrooperCorps.info(0,'guard').count===1")
    assert page.locator('#modal [data-corps-action=recall]').is_disabled()
    tap('[data-hand]')
    assert page.evaluate("drawer&&state.phase==='action'")
    token=page.locator('#tags [data-deploy]').first.bounding_box()
    target=page.evaluate("""()=>{const p=viewEnv().gridPoint(4,9),r=c.getBoundingClientRect();
        return {x:r.left+p.x,y:r.top+p.y}}""")
    page.mouse.move(token['x']+token['width']/2,token['y']+token['height']/2)
    page.mouse.down()
    page.mouse.move(target['x'],target['y'],steps=8)
    page.mouse.up()
    assert page.evaluate("state.captains.some(cp=>!cp.side&&waitingForCommand(cp))")
    page.evaluate("showCaptain(state.captains.find(cp=>!cp.side))")
    assert page.locator('#modal [data-action-command]:enabled').count()==0
    assert '다음 커맨드' in page.locator('#modal').inner_text()
    print('Dock layout and controls passed',flush=True)

def train(page,names):
    # The training guide computes tap geometry on the loaded 3D map. Keep
    # those events and ticks live, but avoid redundant repaints in SwiftShader.
    page.evaluate("()=>{mute=true;scenePaintDue=()=>false}")
    page.locator('.homeLinks [data-page=training]').tap()
    for name,actions in [('09D',['next','next','tile','[data-carrier-page=sail]','[data-sail="1"]','next','play','tile','next','[data-mode=attack]',
                                'tile','next','play']),
                         ('09E',['produce','hold','answer0','play','answer1','answer0','play']),
                         ('09C',['[data-hand]','shuffle','next','answer0','next','[data-mode=move]','tile',
                                'answer0','next','play','deploy']),
                         ('01',['next','tile','next','tile','next','tile','tile','next','turn','next']),
                         ('09A',['tile','next','[data-carrier-page=buy]','[data-corps-role=fire]','[data-recruit]',
                                'next','[data-corps-action=recall]','play']),
                         ('09B',['[data-carrier-page=up]','[data-corps-action=cap]','[data-carrier-page=buy]',
                                '[data-recruit]','[data-carrier-page=up]','[data-corps-action=tier]',
                                '[data-carrier-page=ops]','[data-target="0"]']),
                         ('02',['next','next','next','play','play','next','play','next','tile','[data-target="0"]','[data-target="0"]'])]:
        if name not in names:continue
        page.evaluate("id=>Training.start(id,false,true)",name)
        page.wait_for_timeout(250)
        for i,q in enumerate(actions):
            if name=='09E' and i in (2,5):
                # Verify the losing branch as well as the retry checkpoint.
                option=lambda j:page.locator('#training [data-answer="'+str(j)+'"]').tap()
                option(1)
                page.evaluate("""()=>{for(let i=0;i<800&&Training.playing();i++)Training.step(BATTLE_STEP)}""")
                page.wait_for_function("n=>+$('training').dataset.step===n",arg=i+2)
                if i==2:assert page.evaluate("!activeTroops(0).length&&state.deposits[0]===0")
                if i==5:assert page.evaluate("state.winner===1")
                option(0)
                page.wait_for_function("n=>+$('training').dataset.step===n",arg=i)
            if q in ('play','hold'):
                page.evaluate("""n=>{for(let i=0;i<800&&Training.playing()&&+$('training').dataset.step===n;i++)Training.step(BATTLE_STEP)}""",i)
                if q=='hold':page.locator('#training [data-next]').tap()
            elif q=='produce':
                for _ in range(2):page.locator('#modal [data-recruit]').tap()
            elif q=='deploy':
                assert page.evaluate("deployElite(0,'U10',{x:4,y:9})")
            else:
                sel={'next':'#training [data-next]','turn':'#training [data-answer]', 'tile':'#training [data-tile="0"]',
                     'answer0':'#training [data-answer="0"]','answer1':'#training [data-answer="1"]',
                     'shuffle':'#shuffleBtn'}.get(q,'#modal '+q)
                page.locator(sel).tap()
            page.wait_for_function("n=>+$('training').dataset.step===n",arg=i+1)
            if name=='09E' and q=='play':
                if i==3:assert page.evaluate("state.deposits[0]===60")
                if i==6:assert page.evaluate("state.winner===0")
        page.locator('#training [data-exit]').tap()
        print('Training '+name+' passed',flush=True)

def main():
    root=Path(sys.argv[1]).resolve()
    out=Path(sys.argv[2]) if len(sys.argv)>2 else None
    if out:out.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True,executable_path=os.getenv('CORIUM_CHROMIUM'),
                args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist'])
            # Separate the two sessions so viewport swaps have no retained
            # tutorial state or GPU resources from the previous campaign.
            for scenario in (lambda p:train(p,('09D','09E')),lambda p:train(p,('09C','09A','09B')),
                             lambda p:train(p,('01','02')),lambda p:exercise(p,out)):
                check(browser,server,scenario,out)
            browser.close()
    finally:server.shutdown()
def check(browser,server,scenario,out):
    page=browser.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
    page.set_default_timeout(45000)
    errors=[]
    page.on('pageerror',lambda e: (errors.append(str(e)),print(e,flush=True)))
    page.on('console',lambda m: errors.append(m.text) if '[CORIUM THREE]' in m.text and m.type=='error' else None)
    try:
        page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='load')
        page.wait_for_function("()=>CoriumThree.state().loadState==='ready'",timeout=60000)
        scenario(page)
        assert not errors,errors
    except Exception:
        if errors:print(errors,flush=True)
        if out:
            try:page.screenshot(path=out/'dock-error.png',timeout=3000)
            except Exception:pass
        raise
    finally:
        page.close()
if __name__=='__main__':main()
