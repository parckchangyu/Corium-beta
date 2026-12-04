"""Replay a legal two-order crossing with each release in the mobile landscape player."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def check(source,browser_name,exe,output,legacy):
    output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=source))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            args={'executable_path':exe}
            if browser_name=='chromium':args['args']=['--autoplay-policy=no-user-gesture-required']
            browser=getattr(pw,browser_name).launch(**args)
            context=browser.new_context(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
            page=context.new_page()
            faults=[]
            page.on('pageerror',lambda e:faults.append(str(e)))
            page.add_init_script("""const NativeAudio=Audio;window.tracks=[];window.Audio=function(...args){const a=new NativeAudio(...args);tracks.push(a);return a}""")
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            if not legacy:
                page.wait_for_function("tracks.some(a=>a.src.includes('first-light'))")
                if browser_name=='chromium':page.wait_for_function("tracks.some(a=>a.currentTime>.1&&!a.paused)")
            page.locator('#homeStart').tap();page.locator('#go').tap()
            page.wait_for_function('state?.elapsed>.1')
            if not legacy:
                x,y=page.evaluate("""() => {const e=viewEnv(),h=TerritosWorld.pose(e,0);return [h.x,h.y-12*e.scale]}""")
                page.touchscreen.tap(x,y)
                routes=page.locator('[data-mine]')
                assert routes.count()==3
                selected=page.locator('[data-mine][aria-pressed=true]')
                assert selected.count()==1 and selected.locator('[data-assigned]').inner_text()=='3기'
                assert page.evaluate("state.mineSelection.every(routes=>routes.filter(Boolean).length===1)")
                page.screenshot(path=output/'v110-opening-mine.png')
                page.evaluate('hidePanels()')
            page.evaluate("""window.advanceTick=tick;tick=()=>{};hidePanels();state.troops=[];
              window.viewer=makeCaptain('U07',0,3,4);viewer.curhp=345;
              window.ally=makeCaptain('U09',0,4,6);window.foe=makeCaptain('B01',1,4,4);
              state.captains=[viewer,ally,foe];state.formationDirty=true;advanceTick(.05);updateHUD();
              window.paint=()=>TerritosWorld.render(ctx,W,H,state,stage,cam,state.elapsed,false);paint()""")
            prefix='v100' if legacy else 'v110'
            page.locator('[data-slot="0"]').tap()
            page.locator('.commandPortrait').tap();page.locator('#flipToken').tap()
            page.wait_for_timeout(350)
            assert page.locator('.etchedStats span').filter(has_text='체력').locator('b').inner_text()==('345/735' if legacy else '735')
            if not legacy: assert page.locator('.combatType').count()==0 and page.locator('.eliteStory span').count()==3
            page.screenshot(path=output/(prefix+'-token.png'))
            page.locator('#inspectClose').tap()
            if not legacy:
                page.locator('[data-mode=guard]').tap()
                assert page.evaluate("viewer.order.kind==='guard'")
                page.wait_for_timeout(120)
                page.screenshot(path=output/'v110-guard.png')
            page.evaluate("""planMove(foe,{x:4,y:5});planAttack(viewer,foe,foe);planAttack(ally,{x:4,y:5});
              hidePanels();$('toast').classList.remove('show');paint()""")
            if not legacy:assert page.evaluate('viewer.order?.to?.x===4&&ally.order?.to?.y===5&&foe.route.length===1'),page.evaluate('[viewer.order,ally.order,foe.route]')
            page.screenshot(path=output/(prefix+'-orders.png'))
            # Render simulated time at a fixed video cadence; every displayed frame comes from the player.
            frames=output/(prefix+'-frames');frames.mkdir(exist_ok=True)
            page.evaluate('phaseAction();updateHUD()')
            for i in range(76):
                page.evaluate("""for(let i=0;i<2;i++)advanceTick(.05);updateHUD();paint()""")
                page.locator('#stage').screenshot(path=frames/f'{i:03d}.png',timeout=10000)
                if i==39:page.screenshot(path=output/(prefix+'-combat.png'))
            if not legacy:
                assert page.evaluate("viewer.order.result==='graze'&&ally.order.result==='predicted'"),page.evaluate('[viewer.order,ally.order]')
                page.evaluate("commandStart();state.round=CFG.roundLimit;state.corium=[920,910];phaseAction();advanceTick(.05)")
                assert page.evaluate("state.winner===0&&state.endReason==='round-score'")
                assert page.get_by_text(str(page.evaluate('CFG.roundLimit'))+'라운드 종료 · 보유 코리움 판정').is_visible()
                page.screenshot(path=output/'v110-score.png')
                page.evaluate("FieldMusic.setEnabled(false)")
                page.reload();page.wait_for_timeout(300)
                assert page.evaluate("!tracks.some(a=>!a.paused)&&!FieldMusic.enabled")
            assert not faults,faults
            print(browser_name,prefix,'gameplay frames, token, command and audio passed',flush=True)
            browser.close()
    finally:server.shutdown()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source');parser.add_argument('output',type=Path)
    parser.add_argument('--browser',choices=['chromium','webkit'],default='chromium')
    parser.add_argument('--executable');parser.add_argument('--legacy',action='store_true')
    a=parser.parse_args();check(a.source,a.browser,a.executable,a.output,a.legacy)
