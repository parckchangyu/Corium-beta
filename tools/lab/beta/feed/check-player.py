"""Check event provenance, scroll retention, bounded updates and mock seat snapshots."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def check(page,shots):
    page.evaluate('frame=()=>{}')
    page.locator('#homeStart').tap()
    page.locator('[data-stage="1"]').first.tap()
    page.locator('#go').tap()
    page.wait_for_function("state?.phase==='command'")
    page.evaluate("""()=>{
      BattleCinema.finish();document.documentElement.classList.add('reduceFx');
      const id=state.hand[0],p=border(state.site[0]).find(p=>deploymentCell(0,p));
      if(!deployElite(0,id,p))throw Error('No berth');
      const source=state.captains[0],target=makeCaptain('B01',1,4,5);
      source.x=4;source.y=4;
      state.captains.push(target);
      target.evadedAt=state.elapsed;
      settleHits([{source,target,damage:3,rawPower:3,result:'graze'}]);
      state.deposits[0]+=20;
      state.environment.cues.push({type:'fall',x:4,y:2,at:state.elapsed});
      state.skillCues.push({caster:source.deployment,side:0,id:'C03',phase:'release',at:state.elapsed});
      state.skillCues.push({caster:target.deployment,side:1,id:'SB02',phase:'release',at:state.elapsed});
      updateHUD();showCaptain(source);
      state.elapsed+=.1;settleHits([{source,target,damage:target.hp*2,rawPower:target.hp*2}]);updateHUD();
      for(let i=0;i<15;i++)CoriumFeed.observe(state);
      window.rows=document.getElementById('battleFeedRows');
      window.feed=document.getElementById('battleFeed');
      window.flood=n=>{for(let i=0;i<n;i++){state.deposits[0]+=1;CoriumFeed.observe(state)}};
      resize();cam.paintedAt=state.elapsed;TerritosWorld.render(c,W,H,state,state.stageId,cam,cam.paintedAt,false,DPR);
    }""")
    page.wait_for_function("rows.children.length>=8")
    contents=page.locator('#battleFeedRows').text_content()
    print(contents,flush=True)
    for item in ['스침','회피','입고 +20','낙석','출격','돌진','전사','→']:
        assert item in contents,item
    assert '지뢰' not in contents and contents.count('입고 +20')==1
    for w,h in [(568,320),(844,390),(1536,864)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(230)
        assert page.locator('#battleFeed').is_visible()
        overlap=page.evaluate("""()=>{
          const a=feed.getBoundingClientRect();
          return ['#toolbar','#readyBtn','#modal'].filter(id=>{
            const b=document.querySelector(id).getBoundingClientRect();
            return a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y;
          });
        }""")
        print(w,overlap,flush=True)
        if shots:
            shots.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=shots/f'{w}-feed.png')
        assert not overlap
    page.evaluate("state.round++;flood(50)")
    page.wait_for_function('rows.children.length>50')
    page.evaluate("rows.scrollTop=20")
    latest=page.locator('[data-feed-latest]')
    latest.wait_for()
    before=page.evaluate('[rows.scrollTop,rows.firstElementChild.textContent]')
    page.evaluate('flood(330)')
    page.wait_for_timeout(130)
    assert page.evaluate('[rows.scrollTop,rows.firstElementChild.textContent]')==before
    assert page.evaluate("rows.children.length<=240")
    latest.tap()
    page.wait_for_function("rows.scrollHeight-rows.scrollTop-rows.clientHeight<5")
    page.locator('[data-feed-fold]').tap()
    assert not page.locator('#battleFeedRows').is_visible()
    page.locator('[data-feed-fold]').tap()
    assert page.locator('#battleFeedRows').is_visible()
    page.evaluate("""()=>{
      CoriumFeed.reset();
      const s={...state,matchMode:'friend'};
      CoriumFeed.observe(s);
      CoriumFeed.observe({...s,deposits:[s.deposits[0],7]});
      CoriumFeed.observe({...s,deposits:[s.deposits[0],7]});
    }""")
    page.wait_for_function("rows.innerText.includes('적군 입고 +7')")
    assert page.locator('#battleFeedRows').text_content().count('적군 입고 +7')==1
    page.evaluate("CoriumFeed.observe({...state,matchMode:'tutorial'})")
    assert not page.locator('#battleFeed').is_visible()
    print('PASS observed outcomes, scrolling, fold, remote snapshots and tutorial exclusion',flush=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('build',type=Path)
    cli.add_argument('--shots',type=Path)
    args=cli.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(args.build.resolve()))) as server,sync_playwright() as pw:
        server.handle_error=lambda *args:None
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=[
            '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page=browser.new_page(viewport=dict(width=568,height=320),has_touch=True,is_mobile=True,locale='ko-KR')
        errors=[]
        page.on('pageerror',lambda e:errors.append(e.stack))
        page.set_default_timeout(60000)
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile")
        check(page,args.shots)
        assert not errors,errors
        browser.close()
        server.shutdown()
