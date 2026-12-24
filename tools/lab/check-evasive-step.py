"""Exercise one-touch action skills, their demos, mission settlement and reward legibility."""
import argparse,os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser()
p.add_argument('site',type=Path)
p.add_argument('out',type=Path)
p.add_argument('--engine',default='chromium',choices=['chromium','webkit'])
args=p.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=args.site))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    options=dict(executable_path=os.getenv('CHROME_BIN','/usr/bin/chromium'),args=[
        '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']) if args.engine=='chromium' else {}
    browser=getattr(pw,args.engine).launch(**options)
    for width,height in [(844,390),(667,375)]:
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=True,is_mobile=True)
        page.set_default_timeout(100000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready' && !!activeProfile")
        page.evaluate("frame=()=>{}")
        page.locator('#homeStart').tap()
        page.locator('#menuSkills').tap()
        page.locator('.bookTabs [data-kind="active"]').click()
        for code in ['C09','C01','FA03','FB04','SA01']:
            page.locator(f'[data-skill-key="active/{code}"]').tap()
            assert '액션 전용' in page.locator('.actionMore summary').inner_text()
            assert '예약' not in page.locator('.bookDetail dl').inner_text()
            frame=page.locator('#skillFrame').element_handle().content_frame()
            frame.wait_for_function("id=>typeof state!=='undefined'&&state?.skillMetrics?.[id]?.casts===1",arg=code)
            if code=='C09':
                assert page.locator('.bookHolders button').count()==page.evaluate('SkillCatalog.publicUnits().length')
                assert '3라운드' in page.locator('.bookDetail dl').inner_text()
                assert frame.evaluate("""()=>{
                  const current=state;
                  document.querySelector('#stage').click();
                  return current===state&&state.skillMetrics.C09.moves===1&&state.captains[0].x===1;
                }""")
            page.locator('#bookBack').tap()
        page.locator('#menuStages').tap()
        button=page.locator('#rewardPreview')
        badge=button.bounding_box()
        button.tap()
        dialog=page.locator('#rewardDialog')
        colors=dialog.evaluate(r"""el=>{
          const luminance=rgb=>rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
          const bg=luminance(getComputedStyle(el).backgroundColor);
          return [...el.querySelectorAll('h2,h3,p,small,b,button')].filter(n=>n.textContent.trim()).map(n=>{const fg=luminance(getComputedStyle(n).color);return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)})
        }""")
        assert colors and min(colors)>=4.5,colors
        if width==844 and args.engine=='chromium':page.screenshot(path=str(args.out/'rewards.png'))
        page.locator('.rewardClose').tap();page.locator('#go').tap()
        page.evaluate('BattleCinema.finish()')
        page.evaluate("""()=>{tick=()=>{};state.phase='action';state.obstacles=[];state.mines=[];state.troops=[];state.time=2;state.elapsed=4;
          const u=makeCaptain(UNITS.find(q=>q.activeSkills.length===3).id,0,3,4);
          state.captains=[u];window.testUnit=u;showCaptain(u);updateHUD()}""")
        ids=page.locator('#modal [data-skills]').evaluate_all("ls=>ls.map(b=>b.dataset.skills)")
        assert ids[0]=='C09' and len(ids)==3
        for site,zoom,dx,dy in [(0,1,1,0),(1,1.7,-1,0),(2,1,0,-1),(3,1.8,0,1)]:
            page.evaluate("""([site,zoom,dx,dy])=>{state.site[0]=site;cam.zoom=zoom;testUnit.x=3;testUnit.y=4;
              state.obstacles=[];state.obstacles=SeasonActives.evasionCells(testUnit)
                .filter(t=>t.x!==3+dx||t.y!==4+dy).map(t=>[t.x,t.y]);
              state.round+=3;state.elapsed+=1;updateHUD();showCaptain(testUnit)}""",[site,zoom,dx,dy])
            page.locator('#modal [data-skills=C09]').tap()
            assert page.evaluate("!testUnit.mode&&!testUnit.targetSkillId&&$('aimCancel').hidden")
            assert page.evaluate("[testUnit.x,testUnit.y]")==[3+dx,4+dy],(site,dx,dy,ids)
            assert page.locator('#modal [data-skills=C09] em').text_content()=='3'
        page.evaluate("""()=>{state.site=[0,2];state.obstacles=[];state.carrierHP[1]=0;end();BattleCinema.finish()}""")
        page.wait_for_function("state.endReason==='carrier-destroyed'")
        page.locator('#openBattleReport').tap()
        assert '적 캐리어 격침' in page.locator('#menuPanel').inner_text()
        assert not errors,errors
        print(args.engine,width,height,'5 automatic demos, 4 forced exits, 3 slots, carrier result, badge',badge,'contrast',min(colors),flush=True)
        page.close()
    browser.close()
server.shutdown()
