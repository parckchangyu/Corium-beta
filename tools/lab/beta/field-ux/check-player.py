"""Three isolated, accelerated campaign finishes in one browser session.

This checks presentation and scene lifetimes. It cannot measure real handset
thermals, throttling or battery saver behavior.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, width, shots):
    def tap(css):
        page.locator(css).first.tap()

    def snap(key):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(shots / f"{width}-{key}.png"))

    # Pause wall-clock simulation for deterministic preview inputs. Presentation
    # and browser input still use the normal game and real touch events.
    page.evaluate("""() => {
      window.originalFrame=frame;frame=()=>{};document.documentElement.classList.add('reduceFx');
      if(!Training.start('02'))throw Error('No mining lesson');
      window.arrive=(index=0)=>{
        const t=activeTroops(0)[index],dock=border(state.site[0])[0];
        Object.assign(t,{x:dock.x,y:dock.y,carry:20,mode:'back',move:TROOP_STEP_SECONDS});
        troopStep(t,BATTLE_STEP,[],[]);updateHUD();
        return document.querySelector('.fieldArrival')?.innerText;
      };
    }""")
    assert page.evaluate("[arrive(),arrive(1)]") == ['입고 +20','입고 +40']
    snap('delivery')
    tap('#training [data-exit]')
    assert page.evaluate("!document.querySelector('.fieldArrival')")
    assert page.evaluate("Training.preview()&&!arrive()")
    tap('#training [data-exit]')
    print(width, 'First cargo handoff shown once', flush=True)

    for lesson in ['06', '07', '08B']:
        page.evaluate("showMenu('stages')")
        tap('[data-stage="1"]')
        tap('#go')
        page.wait_for_function("state?.phase==='command'")
        seen = page.evaluate("""lesson=>{
          BattleCinema.finish();updateHUD();
          const id=state.hand[0],p=border(state.site[0]).find(p=>deploymentCell(0,p));
          if(!deployElite(0,id,p))throw Error('No berth');
          const u=state.captains.find(v=>!v.side);
          const ally=makeCaptain('U17',0,4,4);
          const enemy=makeCaptain('B01',1,5,5);
          state.captains.push(ally,enemy);
          u.x=4;u.y=5;u.curhp-=1;
          state.elapsed+=1.2;state.passiveCues=[];state.skillCues=[];
          ally.feedback={at:state.elapsed,text:'차단'};
          DeploymentHUD.strike({source:enemy,target:u,result:'graze'},2);
          DeploymentHUD.strike({source:u,target:enemy,result:'predicted'},4);
          updateSlots();
          const result=[...document.querySelectorAll('[data-decision]')].map(el=>[el.dataset.decision,getComputedStyle(el,'::before').clipPath]);
          RolePassives.get('지원').events.actionEnd(ally);
          if(!CoriumFieldUX.role(state,0,'U17').includes('아군 회복 1'))throw Error('Overheal');
          state.captains=state.captains.filter(v=>v===u);
          const t=activeTroops(1)[0];
          t.x=5;t.y=5;t.mode='back';t.carry=13;t.hp=1;settleHits([{source:u,target:t,damage:2,rawPower:2}]);
          state.deposits[0]+=20;state.corium[0]+=20;
          if(lesson==='06'){
            u.order={kind:'attack'};tacticalFeedback(u,'miss',{x:1,y:1});
          }else if(lesson==='07'){
            for(let i=0;i<2;i++){
              u.commands=['attack'];u.order={kind:'attack'};
              if(!planGuard(u))throw Error('Guard failed');
            }
          }else CoriumFieldUX.struggle(state,u,lesson);
          state.carrierHP[1]=0;end();BattleCinema.finish();
          return result;
        }""",lesson)
        assert sorted(s[0] for s in seen) == ['blocked','graze','predicted'], seen
        assert len(set(s[1] for s in seen)) == 3
        page.wait_for_function('!!state.receipt')
        tap('#openBattleReport')
        credits = page.locator('.fieldCredit').all_text_contents()
        assert any('화물 저지 13' in txt for txt in credits), credits
        assert '20' in page.locator('.fieldReturn').inner_text()
        assert page.locator('[data-practice]').get_attribute('data-practice') == lesson
        before = page.evaluate("window.originalMatch=state;[deck,stage,prefFaction,profileData.credits]")
        if lesson == '06':
            snap('report')
            tap('[data-practice]')
            assert page.evaluate("Training.active()&&document.querySelector('#app').dataset.training==='06'")
            tap('#training [data-exit]')
            assert page.evaluate("state===originalMatch&&menu==='result'")
        else:
            tap('.fieldLesson button:last-child')
            page.evaluate("renderMenu()")
        assert not page.locator('[data-practice]').count()
        assert before == page.evaluate("[deck,stage,prefFaction,profileData.credits]")
        print(width, lesson, 'Report, role credit, shapes, lesson and saved squad OK', flush=True)
        if lesson == '06':
            tap('.vaultReport [data-vault-go]')
            offers=page.locator('.vaultDialog [data-focus]')
            assert offers.count()==3
            for index in range(3):
                offers.nth(index).tap()
                assert page.locator('.fieldMatch').inner_text().strip()
            outgoing = page.locator('.fieldMatch').inner_text().split(' 교체 · ')[0]
            assert outgoing in page.evaluate("deck.slice(1).map(id=>unitById(id).name)")
            snap('recruits')
            tap('.vaultDialog [data-ask]')
            tap('.vaultDialog [data-choose]')
            tap('#supplyReveal [data-next]')
            page.wait_for_function('!supplyPending')
            tap('[data-new-recruit]')
            page.locator('dialog.hangar[open]').wait_for()
            assert outgoing in page.locator('dialog.hangar .fgCompare').inner_text()
            snap('compare')
            tap('dialog.hangar [data-close]')
            assert before == page.evaluate("[deck,stage,prefFaction,profileData.credits]")
            print(width, 'Recruit comparison did not commit a swap', flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('build', type=Path)
    cli.add_argument('--shots', type=Path)
    cli.add_argument('--size', default='568x320')
    args = cli.parse_args()
    width,height = map(int,args.size.split('x'))
    handler = partial(Files, directory=str(args.build.resolve()))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server,sync_playwright() as pw:
        server.handle_error=lambda *args:None
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=[
            '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page=browser.new_page(viewport=dict(width=width,height=height),has_touch=True,is_mobile=True,locale='ko-KR')
        errors=[]
        page.on('pageerror',lambda e: (errors.append(e.stack),print(e.stack,flush=True)))
        page.set_default_timeout(20000)
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile",timeout=90000)
        check(page,width,args.shots)
        assert not errors,errors
        browser.close()
        server.shutdown()
