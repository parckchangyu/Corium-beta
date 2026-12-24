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
    page.evaluate("updateHUD()")
    assert page.locator('#left .slotHP').count()==0
    assert page.locator('#left button.filled').first.inner_text().strip()=='미지정'
    assert page.locator('.strikeRemaining').is_hidden()
    page.locator('[data-info-elite=stats]').tap()
    assert page.locator('#elitePopover').is_visible()
    page.locator('[data-info-elite=passive]').tap()
    assert page.locator('#elitePopover .passiveRow').first.is_visible()
    page.locator('.commandName').tap()
    assert not page.locator('#elitePopover').count()
    for r in range(1,11):
        page.evaluate("r=>{state.round=r;updateHUD()}",r)
        assert special.is_disabled() and special.locator('i .ultimateCount').inner_text()==str(11-r)
    page.evaluate("state.round=11;updateHUD()")
    assert special.is_enabled() and special.locator('.ultimateCount').is_hidden()
    special.tap()
    tile=page.evaluate("viewEnv().gridPoint(3,4)")
    page.touchscreen.tap(tile['x'],tile['y'])
    assert special.get_attribute('data-status')=='queued'
    assert page.locator('#left .orderMark').first.inner_text()=='✓'
    shot('wing')
    special.tap()
    assert page.locator('#left .orderMark').first.inner_text()=='미지정'
    page.evaluate("""()=>{const u=state.captains[0];u.y-=2;showCaptain(u);updateHUD()}""")
    # Re-selecting a portrait while paused used to leave Move disabled and
    # Attack and Guard inert even though they looked enabled after resuming.
    page.locator('#tacticsMenu').tap()
    page.locator('#pauseBtn').tap()
    assert page.locator('#modal [data-mode]:disabled').count()==3
    page.locator('#left [data-slot="0"]').tap()
    page.locator('#tacticsMenu').tap()
    page.locator('#pauseBtn').tap()
    assert page.locator('#modal [data-mode]:enabled').count()==3
    page.locator('#modal [data-mode=guard]').tap()
    assert page.evaluate("selection.commands.join()==='guard'")
    assert page.locator('#modal [data-mode=guard]').get_attribute('data-order') is None
    page.locator('#modal [data-mode=guard]').tap()
    for action in ('attack','move'):
        page.locator(f'#modal [data-mode={action}]').tap()
        assert page.evaluate('selection.mode')==action
        page.locator('#aimCancel').tap()
    page.evaluate("""()=>{hidePanels();const u=state.captains[0],t={x:u.x,y:u.y+2};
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
    # Run the real effects. A passive speed bonus is not an activeEffects entry.
    page.evaluate("""()=>{
      hidePanels();state.pause=false;state.elapsed=13;state.phase='action';state.time=1;state.round=11;
      state.teams=['monarch','union'];state.site=[0,2];state.voyages=[null,null];state.ready=[false,false];
      state.obstacles=[];state.captains=[];state.troops=[];state.fallen=[];state.damageCues.clear();
      state.squadIds=[['M01','M04','M14'],['U05']];CaptainOrders.init();state.tacticalStats=null;
      const a=makeCaptain('M01',0,3,4),b=makeCaptain('M04',0,4,3),c=makeCaptain('M14',0,4,5),d=makeCaptain('U05',1,3,3);
      state.captains=[a,b,c,d];
      if(!CaptainOrders.issue(a))throw Error('M00.EXE');
      Succession.enter(a,2);
      SeasonActives.entries.get('FM01').rule.apply(b,{x:4,y:4},[]);
      c.y=4;Succession.enter(c,0);
      for(const [k,src,to] of [['SM01',b,a],['C05',d,a],['FU01',d,a],['FU02',c,c],['C08',b,b]])
        SeasonActives.entries.get(k).rule.apply(src,to,[]);
      b.suppressedRound=state.round+1;
      state.pause=true;updateHUD();
    }""")
    assert page.locator('#left [data-enemy-slot].filled').count()==1
    assert 'M00.EXE' in page.locator('#left [data-side="0"] .slotReadout').first.inner_text()
    page.locator('#left [data-enemy-slot].filled').tap()
    assert page.evaluate('selection===state.captains[3]')
    page.locator('[data-info-elite=stats]').tap()
    assert page.locator('#elitePopover').is_visible()
    page.evaluate('hidePanels();inspectEnemyCarrier()')
    assert page.locator('.enemyLevel meter').evaluate_all('bars=>bars.map(b=>b.value)')==page.evaluate('state.upgrades[1]')
    assert page.locator('.enemyLevel meter').evaluate_all('bars=>bars.every(b=>b.max===9)')
    assert page.locator('.enemyLevel strong').evaluate_all("levels=>levels.every(v=>v.textContent.endsWith(' / 10'))")
    assert not page.locator('#modal [data-up],#modal [data-recruit]').count()
    page.evaluate('hidePanels()')
    row=page.locator('#left .slotWrap').first
    assert row.locator('button.positive').count()==4
    assert row.locator('button.negative').count()==2
    assert page.locator('#left [data-condition=suppression].negative').count()==1
    assert page.locator('#left [data-condition=succession]').count()==2
    assert page.evaluate("""()=>{const boxes=[...document.querySelectorAll('#left [data-condition]')].map(n=>n.getBoundingClientRect());
      return boxes.every((r,i)=>boxes.every((q,j)=>i===j||r.bottom<=q.top||r.top>=q.bottom||r.right<=q.left||r.left>=q.right))}""")
    row.locator('[data-condition=succession]').tap()
    tip=page.locator('#slotEffectInfo')
    assert '속도 +10' in tip.inner_text()
    assert tip.bounding_box()['x'] >= row.locator('.slotEffects').evaluate('el=>el.getBoundingClientRect().right')
    page.evaluate("""()=>{const [a,b]=state.captains;Succession.mark(b,a,0);Succession.enter(a,0);updateSlots()}""")
    assert '속도 +20' in tip.inner_text()
    assert row.locator('[data-condition=succession]').count()==1
    shot('monarch-effects')
    page.evaluate("state.phase='command';state.elapsed+=8;state.round++;CaptainOrders.newRound();updateHUD()")
    assert tip.count()==0
    assert page.locator('#left [data-condition=succession]').count()==0
    assert row.locator('[data-condition]').count()==1
    assert '2R' in row.locator('[data-condition=reign]').get_attribute('aria-label')
    page.evaluate("state.round+=2;CaptainOrders.newRound();updateSlots()")
    assert page.locator('#left [data-condition]').count()==0
    print('PASS · Monarch speed change, mixed conditions, touch, expiry',flush=True)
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
