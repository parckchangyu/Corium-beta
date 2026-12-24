"""Touch-play the published player layout and inspect match-clock effects at native canvas draw calls."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def verify(page, base, output=None):
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base,timeout=90000)
    page.locator('.homeLinks [data-page=settings]').tap()
    assert '보급 크레딧' not in page.locator('#practiceForm').inner_text()
    page.locator('#practiceCode').fill('0328')
    page.locator('#masterBtn').tap()
    page.locator('#menuDeck').tap()
    cards=page.locator('.boardedGrid .crewTile')
    assert cards.count()==5
    assert page.locator('.crewInspect small').evaluate_all("nodes=>nodes.every(el=>el.textContent===unitById(el.closest('button').dataset.unit).role)")
    positions=cards.evaluate_all('rows=>rows.map(row=>row.offsetTop)')
    assert positions[:3]==[positions[0]]*3 and positions[3:]==[positions[3]]*2 and positions[3]>positions[0]
    minus=cards.first.locator('.crewPick')
    assert minus.evaluate("el=>getComputedStyle(el).color==='rgb(255, 133, 137)'&&el.offsetWidth>=44")
    elite=minus.get_attribute('data-pick')
    if output:
        page.locator('.boardedGrid').evaluate("e=>e.scrollIntoView({block:'center'})")
        page.screenshot(path=output/'formation.png')
    minus.tap()
    assert cards.count()==4
    page.locator(f'.crewTile:not(.aboard) [data-pick="{elite}"]').tap()
    assert cards.count()==5
    page.locator('#menuStages').tap()
    assert page.locator('.routeRow').count()==4
    initial=page.viewport_size
    for width,height in [(568,320),(667,320),(844,390),(1280,399),(1280,720)]:
        page.set_viewport_size({'width':width,'height':height})
        for number in [1,6,11,20]:
            page.locator(f'[data-stage="{number}"]').tap()
            rect=page.locator('#menuPanel').evaluate('p=>[p.scrollTop,p.scrollHeight,p.clientHeight,p.scrollWidth,p.clientWidth,p.querySelector(".routes").getBoundingClientRect().bottom,innerHeight]')
            gap=page.locator('.operationBar').evaluate("bar=>bar.nextElementSibling.getBoundingClientRect().top-bar.getBoundingClientRect().bottom")
            assert gap>=8,(width,height,gap)
            assert rect[0]==0 and rect[1]<=rect[2]+1 and rect[3]<=rect[4]+1 and rect[5]<=rect[6],(width,height,number,rect)
    page.set_viewport_size(initial)
    assert '선취' not in page.locator('#menuPanel').inner_text()
    for n in range(1,21):
        page.locator(f'[data-stage="{n}"]').tap()
        name=page.locator('#menuPanel h2').inner_text()
        if output and n==11:page.screenshot(path=output/'operations.png')
        page.locator('#go').tap()
        assert name in page.locator('#fieldName').inner_text()
        assert page.locator('#hud .oreRead b').all_text_contents()==page.evaluate("state.corium.map(n=>Math.floor(n).toLocaleString('ko-KR'))")
        assert '/3,000' not in page.locator('#hud').inner_text() and '선취' not in page.locator('#hud').inner_text()
        if n==1:
            colors=page.evaluate("""()=>{const scores=state.corium.slice(),read=()=>Array.from(document.querySelectorAll('.oreRead b'),b=>getComputedStyle(b).color);
              state.corium=[300,2999];updateHUD();const a=read();state.corium.reverse();updateHUD();const b=read();
              state.corium=scores;updateHUD();return [a,b]}""")
            assert colors[0][0]!=colors[0][1] and colors[0]==list(reversed(colors[1])),colors
        assert page.locator('#regionStatus').is_visible()==(n>5)
        assert page.locator('.hullRead').count()==2
        if n==1:
            page.evaluate('showCarrier()')
            assert '3 / 3' in page.locator('[data-crew]').inner_text() and page.locator('[data-recruit]').is_disabled()
            page.locator('[data-carrier-page=up]').tap()
            page.locator('[data-up="2"]').tap()
            assert '3 / 5' in page.locator('[data-crew]').inner_text()
            page.locator('[data-carrier-page=ops]').tap()
            page.locator('[data-recruit]').tap()
            assert '4 / 5' in page.locator('[data-crew]').inner_text()
            assert page.evaluate('state.corium[0]===CFG.openingCorium-state.coriumSpent[0]')
            page.locator('.cmdClose').tap()
        if n==2:
            page.locator('#left [data-slot="0"]').tap()
            swap=page.locator('#shuffleBtn')
            assert swap.is_enabled() and '무료' in swap.inner_text()
            initial=page.evaluate('state.hand.slice()')
            swap.tap()
            assert page.evaluate("old=>state.corium[0]===200&&state.hand.every(id=>!old.includes(id))",initial)
            assert swap.is_enabled() and '200' in swap.inner_text()
            swap.tap()
            assert swap.is_disabled() and page.evaluate('state.corium[0]===0&&new Set([...state.library,...state.hand]).size===DECK_SIZE')
        if n in [6,11,16]:
            page.evaluate('commandStart();commandStart()')
            if output:page.screenshot(path=output/f'region-{n}.png')
        if n<20:page.evaluate("state=null;showMenu('stages')")
    page.evaluate("""() => {
      window.manualStep=tick;tick=()=>{};
      state.skillSides=[];state.mines=[];state.obstacles=[];state.troops=[];
      const a=makeCaptain('U02',0,3,3),b=makeCaptain('U02',1,4,3);
      state.captains=[a,b];planAttack(a,b);phaseAction();
      FieldAbilities.request(0,a,a,'FU02');FieldAbilities.request(1,b,b,'C07');
      for(let i=0;i<12;i++)manualStep(.05);
      // Put both casters on the same projection to exercise overlap handling.
      b.x=a.x;b.y=a.y;
      const expected=state.skillCues.filter(c=>c.label).map(c=>c.label);
      window.castReads={};const fill=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...rest){
        if(this.canvas.id==='stage'&&expected.includes(text))castReads[text]=[x,y];
        return fill.call(this,text,x,y,...rest);
      };
    }""")
    page.wait_for_function('Object.keys(castReads).length===2',timeout=4000)
    coords=page.evaluate('Object.values(castReads)')
    assert abs(coords[0][1]-coords[1][1])>=12
    if output:page.screenshot(path=output/'active-names.png')
    page.evaluate("for(let i=0;i<36;i++)manualStep(.05)")
    assert page.evaluate("!state.skillCues.some(c=>c.label)")
    page.evaluate("""() => {
      state=null;stage=1;startBase({skillSides:[]});state.mines=[];state.obstacles=[];state.troops=[];
      const u=makeCaptain('U01',0,3,1);state.captains=[u];u.rng=3;u.spd=10;
      state.carrierHP[1]=1;showCaptain(u);u.mode='attack';
      const e=viewEnv(),p=TerritosWorld.pose(e,1);
      handleTap(p.x,p.y-(14+p.lift)*e.scale);
      if(u.order?.structure!=='carrier')throw Error('hull picking');
      phaseAction();state.time=7.98;manualStep(.05);
    }""")
    assert '적 캐리어 격침' in page.locator('#menuPanel').inner_text()
    assert not errors,errors
    print('20 stage entries, environmental HUD, both hulls, two separate cast labels, expiration and a hull-tap victory verified',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('source');parser.add_argument('engine');parser.add_argument('--output',type=Path);args=parser.parse_args()
    if args.output:args.output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=args.source))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=getattr(pw,args.engine).launch(executable_path='/usr/bin/chromium' if args.engine=='chromium' else None)
            page=browser.new_page(viewport={'width':844 if args.engine=='chromium' else 667,'height':390 if args.engine=='chromium' else 375},is_mobile=True,has_touch=True)
            verify(page,f'http://127.0.0.1:{server.server_port}/',args.output)
            if args.engine=='chromium':assert page.evaluate("navigator.serviceWorker.ready.then(r=>!!r.active)")
            browser.close()
    finally:
        server.shutdown()
