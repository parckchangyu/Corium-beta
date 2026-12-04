"""Exercise the touch controls and camera transition against a local or hosted BETA player."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def play(page, width, height):
    page.locator('#homeStart').tap()
    page.locator('#go').tap()
    page.wait_for_function('state.elapsed > .1')

    def touch_hull():
        point = page.evaluate("""() => {
          const env=viewEnv(), hull=TerritosWorld.pose(env,0);
          return [hull.x,hull.y-12*env.scale]
        }""")
        page.touchscreen.tap(*point)

    # Supply a known hand and ore. All player commands below use the normal controls.
    page.evaluate("""window.realTick=tick;tick=()=>{};state.left=29;state.corium[0]=2000;
      state.hand=['U01','U09'];state.ready=[false,false];updateHUD()""")
    floor=page.evaluate('currentZoom()')
    page.locator('#tacticsMenu').tap()
    assert page.locator('#zoomOut').is_disabled()
    page.locator('#zoomIn').tap()
    page.locator('#zoomIn').tap()
    enlarged=page.evaluate('currentZoom()')
    page.locator('#zoomOut').tap()
    assert floor<page.evaluate('currentZoom()')<enlarged
    page.locator('#zoomOut').tap()
    assert page.locator('#zoomOut').is_disabled()
    page.locator('#tacticsMenu').tap()
    if page.context.browser.browser_type.name=='chromium':
        session=page.context.new_cdp_session(page)
        def pinch(start,end):
            for event,radius in [('touchStart',start),('touchMove',end)]:
                points=[{'x':width/2+direction*radius,'y':height/2,'id':i+1} for i,direction in enumerate([-1,1])]
                session.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':points})
            session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        pinch(45,90)
        assert page.evaluate('currentZoom()')>floor
        pinch(100,30)
        assert page.evaluate('currentZoom()')==floor
        page.mouse.move(width/2,height/2)
        page.mouse.wheel(0,-120)
        page.wait_for_function('minimum=>currentZoom()>minimum',arg=floor)
        page.mouse.wheel(0,120)
        page.wait_for_function('minimum=>currentZoom()===minimum',arg=floor)
    else:
        # Mobile WebKit's Playwright driver exposes single-touch taps. Exercise its two-touch
        # DOM handler separately from the native Chromium multi-touch input above.
        assert page.evaluate("""()=>{
          const before=currentZoom(),dispatch=(type,r)=>{
            const e=new Event(type,{bubbles:true,cancelable:true});
            Object.defineProperty(e,'touches',{value:r?[{clientX:180-r,clientY:150},{clientX:180+r,clientY:150}]:[]});
            c.dispatchEvent(e);
          };
          dispatch('touchstart',35);dispatch('touchmove',70);dispatch('touchend',0);
          const zoomed=currentZoom();
          dispatch('touchstart',80);dispatch('touchmove',30);dispatch('touchend',0);
          return zoomed>before&&currentZoom()===before
        }""")
    for selector in ['[data-slot="0"]','[data-info="U01"]','#flipToken','#inspectClose','[data-deploy="U01"]']:
        page.locator(selector).tap()
    foot=page.evaluate('worldPoint(3,7)')
    page.touchscreen.tap(foot['x'],foot['y'])
    assert page.evaluate("state.corium[0]===1650&&state.captains.some(c=>c.live&&c.id==='U01'&&!c.side)")
    touch_hull()
    for selector in ['[data-carrier-page=recall]','[data-recall=U01]','[data-carrier-page=ops]']:
        page.locator(selector).tap()
    berth = page.evaluate("""() => {
      const xy=border(1).map(p=>worldPoint(p.x,p.y));
      return xy.reduce((s,p)=>[s[0]+p.x/4,s[1]+p.y/4],[0,0]);
    }""")
    page.touchscreen.tap(*berth)
    assert page.evaluate("state.events.some(e=>e.type==='carrier'&&e.site===1)")
    page.evaluate('state.ready[1]=true')
    page.locator('#readyBtn').tap()
    page.evaluate("for(let n=0;n<8;n++)realTick(.05)")
    assert page.evaluate("""state.boarders.length===1&&state.site[0]===1&&
      state.hand.includes('U01')&&!state.captains.find(c=>c.id==='U01').live""")
    page.locator('#pauseBtn').tap()
    page.evaluate('tick=realTick')
    fixed=page.evaluate('state.left')
    page.wait_for_timeout(300)
    assert page.evaluate('state.left')==fixed
    page.set_viewport_size({'width':height,'height':width})
    page.wait_for_function('LandscapeGate.blocked()')
    page.evaluate('state.pause=false')
    page.wait_for_timeout(450)
    assert page.evaluate('state.left')==fixed
    page.set_viewport_size({'width':width,'height':height})
    page.wait_for_function('!LandscapeGate.blocked()')
    page.wait_for_function('state.time>1.25')
    touch_hull()
    assert page.locator('[data-recruit]').is_visible()
    assert page.evaluate("""async () => {
      for(const f of ['union','black_comet','astra']){
        await ShipArt.preload(f).decode();await FigureArt.preloadCrew(f,6).decode()
      }
      for(const f of ['U','B','A'])await EliteMotion.preload(f).decode();
      const saved=cam.paintedAt;
      try{
        for(let t=0;t<1.25;t+=.025){
          cam.paintedAt=state.voyages[0].at+t;
          const e=viewEnv(),h=TerritosWorld.pose(e,0);
          if(!onCarrierHull(h.x,h.y-14*e.scale))return false;
          for(let x=0;x<8;x++)for(let y=0;y<8;y++){
            const q=e.point(x,y),p=localPoint(q.x,q.y);
            if(x!==p.x||y!==p.y)return false
          }
        }
        return true
      }finally{cam.paintedAt=saved}
    }""")
    page.emulate_media(reduced_motion='reduce')
    page.wait_for_function('viewEnv().reduced')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('browser',choices=['chromium','webkit'])
    parser.add_argument('--source',default=str(ROOT/'dist'))
    parser.add_argument('--executable')
    args=parser.parse_args()
    source=args.source
    server=None
    if not source.startswith(('http://','https://')):
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=source))
        Thread(target=server.serve_forever,daemon=True).start()
        source=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as pw:
            browser=getattr(pw,args.browser).launch(executable_path=args.executable)
            width,height=(844,390) if args.browser=='chromium' else (667,375)
            page=browser.new_page(viewport={'width':width,'height':height},has_touch=True,is_mobile=True)
            errors=[]
            page.on('pageerror',lambda exc: errors.append(str(exc)))
            page.on('response',lambda r: errors.append(f'{r.status} {r.url}') if r.status>=400 and 'favicon' not in r.url else None)
            page.goto(source,timeout=60000)
            play(page,width,height)
            assert not errors,errors
            print(args.browser, width, height, page.locator('.version').text_content(),
                  'zoom bounds, deployment, withdrawal, relocation, assets, pause, rotation and picking passed')
            browser.close()
    finally:
        if server:server.shutdown()

if __name__=='__main__':
    main()
