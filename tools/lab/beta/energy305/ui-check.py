"""Exercise the packaged energy HUD. Run with the player directory and optional screenshot directory."""
import argparse
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def inspect(page, out):
    page.emulate_media(reduced_motion='reduce')
    page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
    # Freeze the clock, but use the real HUD, renderer, field inputs and controls.
    page.evaluate('frame=()=>{}')
    page.locator('#homeStart').tap()
    page.locator('[data-stage="1"]').first.tap()
    page.locator('#go').tap()
    page.wait_for_function("state?.phase==='command'")
    page.evaluate("""()=>{
      BattleCinema.finish();
      if(!CoriumEnergy.enabled()||CFG.command!==30||CFG.action!==30)throw Error('Live match required');
      state.obstacles=[];state.mines=[];state.troops=[];state.ready=[false,false];state.events=[];
      window.showUnit=(id,side=0)=>{
        hidePanels();
        state.teams[side]=unitById(id).faction;
        const u=makeCaptain(id,side,4,4);
        state.commanders[side].id=id;
        state.captains=[u];state.squadIds[side][0]=id;
        showCaptain(u);
        return u;
      };
      window.paint=()=>{
        resize();updateHUD();TerritosWorld.render(c,W,H,state,state.stageId,cam,state.elapsed,false,DPR);
      };
      window.measure=phase=>{
        state.phase=phase;state.actionBudget=30;state.time=4;state.left=30;
        const seen=new Set();
        for(const model of UNITS){
          const u=showUnit(model.id),id=CoriumEnergy.skill(u),s=FieldAbilities.skillFor(u,id);
          u.autoShotsLeft=4;u.autoMoveLeft=2;u.energy=64;syncCaptain();
          const dock=$('modal'),chip=dock.querySelector('[data-energy-skill]');
          const ensure=(b,msg)=>{if(!b)throw Error([phase,model.id,msg].join(' '))};
          ensure(chip&&s&&chip.dataset.energySkill===id,'auto skill');
          ensure(chip.dataset.energy==='64'&&chip.querySelector('span').textContent===s.name,'name & charge');
          ensure(dock.querySelector('[data-ultimate]'),'captain special');
          ensure(dock.querySelector('[data-info-elite=passive]'),'passives');
          const box=dock.getBoundingClientRect();
          ensure(box.x>=0&&box.right<=innerWidth&&dock.scrollWidth<=dock.clientWidth+1,'dock overflow');
          const buttons=[...dock.querySelectorAll('.commandActions>button')];
          const manual=buttons.map(b=>b.dataset.skills).filter(Boolean);
          ensure(manual.join('/')===(phase==='action'?'C09':''),'manual action');
          seen.add(id);
          for(const b of buttons){
            const r=b.getBoundingClientRect(),label=b.querySelector('span');
            ensure(r.x>=0&&r.right<=innerWidth&&b.scrollWidth<=b.clientWidth+1&&
              b.scrollHeight<=b.clientHeight+1&&label.scrollWidth<=label.clientWidth+1&&
              label.scrollHeight<=label.clientHeight+1,'overflow '+label.textContent);
          }
          chip.click();
          const text=$('elitePopover')?.innerText;
          ensure(text?.includes('에너지 100')&&!text.includes('재사용')&&!u.mode&&
            !u.commands?.length&&u.energy===64,'info click');
          chip.click();
          u.energy=100;syncCaptain();
          ensure(chip.dataset.energy==='100'&&chip.dataset.conditionState==='준비','ready state');
          ensure(!FieldAbilities.playerSkill(0,u,u,id),'manual cast blocked');
        }
        showUnit('B01',1);
        const d=$('modal');
        if(d.querySelector('[data-skills],.orderStrip')||d.querySelectorAll('[data-mode]:disabled').length!==3)
          throw Error('Opponent controls');
        const u=showUnit('U01');
        u.autoShotsLeft=4;u.autoMoveLeft=2;u.energy=76;u.stunEnd=phase==='action'?state.elapsed+1.5:0;
        paint();
        return [UNITS.length,seen.size,$('timerText').textContent];
      };
    }""")
    for width, height in [(568, 320), (844, 390)]:
        page.set_viewport_size(dict(width=width, height=height))
        for phase, timer in [('command', '00:30'), ('action', '00:26')]:
            assert page.evaluate("phase=>measure(phase)", phase) == [80, 34, timer]
            page.wait_for_function("CoriumThree.state().externalElites.U01?.status==='ready'")
            page.evaluate("paint()")
            if out:
                page.screenshot(path=out / f"energy-{width}-{phase}.png")
        assert page.locator('[data-energy-skill]').get_attribute('data-condition-state') == '기절'
        page.locator('[data-energy-skill]').tap()
        assert page.locator('#elitePopover').is_visible()
        page.locator('[data-energy-skill]').tap()
        print(width, height, '80 command + 80 action views, 34 automatic skills')

    page.evaluate("""()=>{
      state.phase='command';state.time=0;state.left=30;
      const u=showUnit('U01');paint();
      window.tile=(x,y)=>{
        const p=viewEnv().gridPoint(x,y),r=c.getBoundingClientRect();
        return [p.x+r.left,p.y+r.top];
      };
    }""")
    tap=lambda mode: page.locator('[data-mode='+mode+']').tap()
    tap('guard')
    tap('move')
    assert page.evaluate("selection.commands.join()") == 'guard'
    page.locator('#aimCancel').tap()
    assert page.evaluate("selection.commands.join()") == 'guard'
    tap('move')
    page.touchscreen.tap(*page.evaluate('tile(3,4)'))
    assert page.evaluate("selection.commands.join()") == 'move'
    tap('attack')
    assert page.evaluate("selection.commands.join()") == 'move'
    page.touchscreen.tap(*page.evaluate('tile(4,3)'))
    assert page.evaluate("""()=>selection.commands.join()==='attack'&&!selection.route.length&&
      selection.order.to.x===4&&selection.order.to.y===3&&!selection.order.occupied""")
    assert page.locator('.orderStrip span').count() == 1
    assert page.locator('#modal [data-order]').count() == 0
    tap('guard')
    assert page.evaluate("selection.commands.join()") == 'guard'
    page.evaluate("()=>{state.ready=[true,true];phaseAction();paint()}")
    assert page.locator('#timerText').text_content() == '00:30'
    page.locator('[data-skills=C09]').tap()
    assert page.evaluate("""()=>FieldAbilities.status(selection,'C09').name==='COOLDOWN'&&
      FieldAbilities.status(selection,'C09').remaining===3&&
      (selection.x!==4||selection.y!==4)""")
    print('Passed command replacement, tile aim, cancellation and manual dodge')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('player', type=Path)
    parser.add_argument('out', type=Path, nargs='?')
    args=parser.parse_args()
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1', 0), partial(Files, directory=str(args.player.resolve())))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=[
                '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage',
                '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
            page=browser.new_page(viewport=dict(width=844, height=390), has_touch=True, is_mobile=True, locale='ko-KR')
            errors=[]
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            inspect(page, args.out)
            assert not errors,errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
