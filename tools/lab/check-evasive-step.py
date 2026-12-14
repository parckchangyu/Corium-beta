"""Exercise actual landscape touch input, demo directions, mission settlement and reward legibility."""
import argparse,json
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
    browser=getattr(pw,args.engine).launch(executable_path='/usr/bin/chromium' if args.engine=='chromium' else None)
    for width,height in [(844,390),(667,375)]:
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=True,is_mobile=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.locator('#homeStart').tap()
        page.locator('#menuSkills').tap()
        page.locator('.bookTabs [data-kind="active"]').click()
        page.locator('[data-skill-key="active/C09"]').tap()
        assert page.locator('.bookHolders button').count()==60 and '3라운드' in page.locator('.bookDetail dl').inner_text()
        frame=page.locator('#skillFrame').element_handle().content_frame()
        page.wait_for_function("document.querySelector('#skillFrame')?.dataset.phase==='playing'")
        assert page.locator('.demoBox button').count()==0
        for dx,dy in [[0,-1],[-1,0],[0,1],[1,0]]:
            pos=frame.evaluate("""([dx,dy])=>{const w=c.clientWidth,h=c.clientHeight,k=Math.min(w/448,h/296);
              return [w/2+(-1+dx-dy)*42*k,h/2+(19+(-1+dx+dy)*23)*k]}""",[dx,dy])
            frame.locator('canvas').tap(position={'x':pos[0],'y':pos[1]})
            frame.wait_for_function('state.skillMetrics.C09?.moves===1')
            assert frame.evaluate('[state.captains[0].x,state.captains[0].y]')==[2+dx,5+dy]
        page.locator('#menuStages').tap()
        button=page.locator('#rewardPreview')
        badge=button.locator('span').bounding_box()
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
        page.locator('#cinemaSkip').tap()
        page.evaluate("""()=>{tick=()=>{};state.phase='action';state.obstacles=[];state.mines=[];state.troops=[];state.time=2;state.elapsed=4;
          const u=makeCaptain(UNITS.find(q=>q.activeSkills.length===3).id,0,3,4);
          state.captains=[u];window.testUnit=u;showCaptain(u);updateHUD()}""")
        ids=page.locator('#modal [data-skills]').evaluate_all("ls=>ls.map(b=>b.dataset.skills)")
        assert ids[0]=='C09' and len(ids)==3
        for site,zoom,dx,dy in [(0,1,1,0),(1,1.7,-1,0),(2,1,0,-1),(3,1.8,0,1)]:
            page.evaluate("""([site,zoom])=>{state.site[0]=site;cam.zoom=zoom;testUnit.x=3;testUnit.y=4;
              state.round+=3;state.elapsed+=1;updateHUD();showCaptain(testUnit)}""",[site,zoom])
            page.locator('#modal [data-skills=C09]').tap()
            page.locator('#aimCancel').tap()
            assert page.evaluate("!testUnit.mode")
            page.locator('#modal [data-skills=C09]').tap()
            x,y=page.evaluate("""([dx,dy])=>{const pt=viewEnv().point(3+dx,4+dy),r=c.getBoundingClientRect();return [pt.x+r.left,pt.y+r.top]}""",[dx,dy])
            page.touchscreen.tap(x,y)
            assert page.evaluate("[testUnit.x,testUnit.y]")==[3+dx,4+dy],(site,x,y,ids)
            assert page.locator('#modal [data-skills=C09] em').text_content()=='3'
        page.evaluate("""()=>{state.site=[0,2];state.phase='command';state.corium[1]=1500;
          const id=state.squadIds[1][0];if(!state.enemyHand.includes(id))state.enemyHand=[id];
          deployElite(1,id,border(2)[0]);const enemy=state.captains.at(-1);enemy.x=4;enemy.y=4;
          settleHits([{source:testUnit,target:enemy,damage:9999,cue:'shot'}]);}""")
        page.wait_for_function("state.receipt&&state.endReason==='captain-fallen'")
        page.locator('#cinemaSkip').tap();page.locator('#openBattleReport').tap()
        assert '적 캡틴 전사' in page.locator('#menuPanel').inner_text()
        assert not errors,errors
        print(args.engine,width,height,'60 holders, 4 demo and 4 field directions, 3 slots, cancel, captain result and payout, badge',badge,'contrast',min(colors),flush=True)
        page.close()
    browser.close()
server.shutdown()
