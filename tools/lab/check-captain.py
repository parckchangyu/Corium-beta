"""Touch and autoplay regression tests for the built Three.js BETA player."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import os, sys

root, out = (Path(s).resolve() for s in sys.argv[1:3])
out.mkdir(exist_ok=True, parents=True)

class Files(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def handle(self):
        try: super().handle()
        except (ConnectionResetError, BrokenPipeError): pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':844,'height':390},is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(f'http://127.0.0.1:{server.server_port}/',timeout=90000)
    page.wait_for_function("CoriumThree.state().loadState==='ready'",timeout=90000)
    page.locator('#homeStart').tap()
    if page.locator('[data-stage="1"]').is_visible():page.locator('[data-stage="1"]').tap()
    page.locator('#go').tap()
    if page.locator('#cinemaSkip').is_visible():page.locator('#cinemaSkip').tap()
    page.wait_for_function("state?.stageId===1&&CoriumThree.state().stage===1&&CoriumThree.state().frames>3",timeout=90000)
    cdp=page.context.new_cdp_session(page)
    def drag(ghost):
        pts=page.evaluate("""ghost=>{
          const u=state.captains[0],q=ghost?u.route.at(-1):u,e=viewEnv(),p=e.point(q.x,q.y),ship=TerritosWorld.pose(e,0);
          const a={x:p.x,y:p.y-(ghost?0:12*e.scale)},b={x:ship.x,y:ship.y};
          if(!onCarrierHull(b.x,b.y))throw Error('missed hull '+JSON.stringify(b));
          if(!CaptainHUD.pick(a.x,a.y))throw Error('empty pick '+JSON.stringify({a,ghost}));
          return [a,b];
        }""",ghost)
        for kind,seq in [('touchStart',pts[:1]),('touchMove',pts[1:]),('touchEnd',[])]:
            cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':seq})
        page.wait_for_timeout(150)
    def shot(name):
        page.screenshot(path=out/(name+'.png'))
        assert not errors,errors
    page.evaluate("""()=>{
      mute=true;state.phase='command';state.left=200;state.round=9;state.ready=[false,false];
      state.teams[0]='union';state.site=[0,2];state.voyages=[null,null];state.corium=[2000,1000];
      state.troops=[];state.obstacles=[];state.captains=[];state.hand=['U01','U02'];
      state.squadIds[0]=state.hand.slice();CaptainOrders.init();
      if(!deployElite(0,'U01',border(0)[1])||!deployElite(0,'U02',border(0)[3]))throw Error('deploy');
      showCaptain(state.captains[1]);
    }""")
    assert page.locator('.unitDone,[data-recall],[data-ultimate]').count()==0
    page.evaluate("showCaptain(state.captains[0])")
    special=page.locator('[data-ultimate]')
    assert special.get_attribute('data-status')=='locked'
    page.evaluate("state.round=10;updateHUD()")
    special.tap()
    tile=page.evaluate("viewEnv().gridPoint(3,4)")
    page.touchscreen.tap(tile['x'],tile['y'])
    assert special.get_attribute('data-status')=='queued'
    assert page.locator('#left .orderMark').first.inner_text()=='✓'
    shot('wing')
    special.tap()
    assert page.locator('#left .orderMark').first.inner_text()=='미지정'
    page.evaluate("""()=>{hidePanels();const u=state.captains[0],t={x:u.x,y:u.y};u.y-=2;
      if(!planMove(u,t))throw Error('move');updateHUD()}""")
    page.wait_for_timeout(460)
    drag(True)
    assert page.evaluate("state.captains[0].commands.includes('withdraw')")
    drag(True)
    assert page.evaluate("!state.captains[0].commands.includes('withdraw')")
    page.evaluate("""()=>{const u=state.captains[0];cancelCommand(u,'move');u.y=7;updateHUD()}""")
    drag(False)
    assert page.evaluate("!state.captains[0].live&&state.hand.includes('U01')")
    print('Touch, borders, queue, undo and withdrawal OK',flush=True)
    for w,h in [(568,320),(844,390)]:
        page.set_viewport_size({'width':w,'height':h})
        page.evaluate("""()=>{
          const u=UNITS.find(u=>u.faction==='astra'&&FieldAbilities.activeList(u).length===3);
          state.teams[0]='astra';state.captains=[];state.hand=[u.id];state.squadIds[0]=[u.id];CaptainOrders.init();
          if(!deployElite(0,u.id,border(0)[1]))throw Error('deploy astra');
          showCaptain(state.captains[0]);updateHUD();
        }""")
        page.wait_for_timeout(400)
        shot('dock'+str(w))
        assert page.locator('.commandActions button').count()==9
        assert page.evaluate("""()=>[...document.querySelectorAll('.eliteDock button')].every(b=>{
          const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+.1&&r.top>=0&&r.bottom<=innerHeight+.1})""")
    page.evaluate("hidePanels();state.pause=true;showMenu('elites')")
    for faction in ['union','black_comet','astra','monarch']:
        page.locator(f'[data-house-tab="{faction}"]').tap()
        page.evaluate("async()=>{await Promise.all([...document.querySelectorAll('.houseShip,.collectUnit img')].slice(0,6).map(i=>i.decode()))}")
        page.wait_for_timeout(240)
        shot(faction)
    page.evaluate("showMenu('skills')")
    page.locator('[data-kind=ultimate]').tap()
    assert page.locator('.skillCard').count()==4
    for faction in ['union','black_comet','astra','monarch']:
        page.locator(f'[data-skill-key="ultimate/{faction}"]').tap()
        page.wait_for_function("document.querySelector('#skillFrame')?.dataset.phase==='playing'",timeout=45000)
        frame=page.locator('#skillFrame').element_handle().content_frame()
        frame.wait_for_function('state.commanders?.[0]?.spent',timeout=30000)
        shot('special-'+faction)
        page.wait_for_function("Number(document.querySelector('#skillFrame')?.dataset.cycle)>1",timeout=45000)
        page.locator('#bookBack').tap()
    assert not errors,errors
    browser.close()
server.shutdown()
print('PASS · both dock sizes, four houses and four real looping specials')
