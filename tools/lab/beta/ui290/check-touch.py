"""Exercise a disposable assembled BETA over loopback with mobile touch events.
Usage: CHROMIUM=/tmp/chromium python check-touch.py <player folder> <output folder>
Requires Python Playwright and Chromium with software WebGL.
"""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def verify(browser, host, width, height, out):
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=True, has_touch=True)
    page.set_default_timeout(60000)
    cdp = page.context.new_cdp_session(page)
    errors = []
    page.on("pageerror", lambda e: (errors.append(str(e)), print(e,flush=True)))
    page.add_init_script("localStorage.setItem('beta_corium_music_v17','off')")
    page.goto(f'http://127.0.0.1:{host.server_port}/')
    page.wait_for_function("()=>CoriumThree.state().loadState==='ready'&&!!activeProfile",timeout=90000)
    print(width,"player ready",flush=True)
    node = page.locator
    js = page.evaluate

    def tap(selector):
        node(selector).tap()

    def center(selector):
        rect = node(selector).bounding_box()
        return (rect['x']+rect['width']/2,rect['y']+rect['height']/2)

    def drag(source,target,cancel=False):
        x,y = center(source)
        dx,dy = center(target)
        def point(kind,pts):
            cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=pts))
        point('touchStart',[dict(x=x,y=y)])
        for i in [.25,.65,1]:
            point('touchMove',[dict(x=x+(dx-x)*i,y=y+(dy-y)*i)])
        point('touchCancel' if cancel else 'touchEnd',[])
        page.wait_for_timeout(150)

    def snap(name):
        page.wait_for_timeout(340)
        page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())) )")
        page.screenshot(path=out/f'{name}-{width}.png')

    try:
        js("""()=>{
          profileData.master=false;
          profileData.owned.union=FactionRegistry.roster('union').map(u=>u.id);
          prefFaction='union';deck=['U01','U02','U03','U04','U05'];
          for(const k of ['U07','U08'])profileData.growth[k]={level:1,tier:1,fragments:EliteGrowth.status({},k).cost+35};
          window.fixture=JSON.stringify([profileData.growth,deck,profileData.presets]);
          showMenu('deck');showMenu('home');
        }""")
        snap('home')
        tap('.homeLinks [data-page=deck][data-recent]')
        grip = '.reserveGrip[data-pick="U07"]'
        seat = '.aboard [data-unit="U03"]'
        node(grip).wait_for()
        snap('formation')
        drag(grip,seat,cancel=True)
        assert not node('dialog.hangar').count()
        drag(grip,'.aboard [data-unit="U01"]')
        assert not node('dialog.hangar').count()
        drag(grip,seat)
        node('.hangar[open] [data-seat="2"][aria-pressed=true]').wait_for()
        assert node('.hangar [data-add="U07"][aria-pressed=true]').count()==1
        snap('swap')
        assert node('.hangar .fgStats b').count()==6
        tap('.hangar [data-close]')
        tap(grip)
        tap('.hangar [data-close]')
        assert js("fixture===JSON.stringify([profileData.growth,deck,profileData.presets])")
        print(width,"drag, cancel, captain and tap OK",flush=True)

        js("showMenu('elites')")
        node('#eliteSort').select_option('ready')
        assert node('#collectionList [data-elite]').count()==2
        tap('[data-elite=U07]')
        snap('growth')
        assert '35' in node('[data-fragment-label]').inner_text()
        tap('#sheetBack')
        node('#eliteQuery').fill('U17')
        tap('[data-reset-house]')
        assert node('#collectionList [data-elite]').count()==20

        js("""()=>{showMenu('shop');SupplyReveal.open(Array.from({length:10},(_,i)=>({
          id:i===3?'U07':'U06',duplicate:true,fragments:10})));}""")
        tap('#supplyReveal [data-skip]')
        tap('[data-merge-shards]')
        assert node('.supplyTile').count()==2
        assert '+90' in node('.supplyTile[data-detail=U06]').inner_text()
        snap('grouped')
        tap('[data-merge-shards]')
        assert node('.supplyTile').count()==10
        snap('receipt')
        tap('[data-arrival]')
        tap('[data-next-growth]')
        tap('#sheetBack')
        assert js("fixture===JSON.stringify([profileData.growth,deck,profileData.presets])")
        print(width,"filter, growth, receipt OK",flush=True)

        js("showMenu('training')")
        tap('[data-lesson="01"]')
        tap('#training [data-next]')
        tap('[data-point-now]')
        node('.trainPointer:not([hidden])').wait_for()
        snap('hint')
        tap('#training .trainTools [data-exit]')
        node('.quickDrill').wait_for()
        snap('resume')
        tap('.quickDrill')
        assert js("document.querySelector('#app').dataset.training==='01'")
        tap('#training .trainTools [data-exit]')
        print(width,"hint and resume OK",flush=True)

        js("""()=>{
          stage=2;
          window.startFixture=()=>{
            startBase({mode:'campaign',campaignMission:true,test:true,teams:['union','black_comet'],
              campaignDifficulty:true,skillSides:[],enemyDeck:SQUAD_STARTERS.black_comet.slice(),environmentSeed:17});
            BattleCinema.finish();state.pause=false;
          };
          startFixture();
          const u=makeCaptain('U01',0,3,4),v=makeCaptain('B02',1,4,4);
          u.curhp=Math.floor(u.hp*.47);v.curhp=Math.floor(v.hp*.08);
          state.captains.push(u,v);updateHUD();
        }""")
        tap('[data-slot="0"]')
        assert node('[data-enemy-slot="0"]').get_attribute('data-alert')=='!!'
        assert node('[data-slot="0"]').get_attribute('data-alert')=='!'
        snap('command')
        tap('#modal [data-mode=move]')
        node('#aimCancel[data-intent=move]').wait_for()
        tap('#aimCancel')
        tap('#modal [data-mode=attack]')
        snap('attack')
        tap('#aimCancel')
        js("""()=>{const u=state.captains[0];u.commands=['move','attack'];u.route=[{x:3,y:3}];
          u.order={kind:'attack',x:4,y:4};showCaptain(u);updateHUD()}""")
        assert node('#modal .orderStrip span').count()==2
        snap('queue')
        tap('#modal [data-mode=attack]')
        assert js("!state.captains[0].commands.includes('attack')")
        tap('[data-enemy-slot="0"]')
        assert node('#modal .orderStrip').count()==0
        print(width,"roster, orders and targeting OK",flush=True)

        js("""()=>{
          stage=1;startFixture();
          for(let k=0;k<6000&&state.winner===null&&state.round<5;k++){
             if(state.phase==='command'&&!state.ready[0])AIplan(0);tick(BATTLE_STEP);
          }
          const hp=state.carrierHP[0];state.carrierHP[0]=0;CoriumReview.shot(state,0,hp);end();
          BattleCinema.finish();window.history290=JSON.stringify([state.fieldRecord,state.corium,state.spending250]);
        }""")
        node('[data-quick-review]').wait_for()
        snap('outcome')
        tap('[data-quick-review]')
        node('.roundReview[open] .rrRetry').wait_for()
        snap('review')
        tap('.rrCompare')
        tap('.rrBack')
        assert js("history290===JSON.stringify([state.fieldRecord,state.corium,state.spending250])")
        assert js("accessStage(state.stageId)&&canLaunch()")
        tap('#viewRounds')
        tap('.rrRetry')
        page.wait_for_function("()=>state.winner===null&&state.round===1")
        assert not errors,errors
        print(width,"result, review and retry OK",flush=True)
    except Exception:
        print(js("document.body.innerText.slice(-420)"),flush=True)
        snap('error')
        raise
    finally:
        page.close()


if __name__=='__main__':
    root=Path(sys.argv[1]).resolve()
    out=Path(sys.argv[2]).resolve()
    out.mkdir(parents=True,exist_ok=True)
    host=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=host.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,
            args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
        for size in [(568,320),(844,390)]:
            verify(browser,host,*size,out)
        browser.close()
    host.shutdown()
