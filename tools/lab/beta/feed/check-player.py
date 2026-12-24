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
      state.deposits[0]+=20;state.corium[0]+=20;
      state.environment.cues.push({type:'fall',x:4,y:2,at:state.elapsed});
      state.skillCues.push({caster:source.deployment,side:0,id:'C03',phase:'release',at:state.elapsed});
      state.skillCues.push({caster:target.deployment,side:1,id:'SB02',phase:'release',at:state.elapsed});
      updateHUD();showCaptain(source);
      state.elapsed+=.1;settleHits([{source,target,damage:target.hp*2,rawPower:target.hp*2}]);updateHUD();
      for(let i=0;i<15;i++)CoriumFeed.observe(state);
      window.rows=document.getElementById('battleFeedRows');
      window.feed=document.getElementById('battleFeed');
      window.flood=n=>{for(let i=0;i<n;i++){state.deposits[0]+=1;state.corium[0]+=1;CoriumFeed.observe(state)}};
      resize();cam.paintedAt=state.elapsed;TerritosWorld.render(c,W,H,state,state.stageId,cam,cam.paintedAt,false,DPR);
    }""")
    page.wait_for_function("rows.children.length>=8")
    contents=page.locator('#battleFeedRows').text_content()
    print(contents,flush=True)
    for item in ['스침','회피','입고 +20','낙석','출격','돌진','전사','→']:
        assert item in contents,item
    assert '지뢰' not in contents and contents.count('입고 +20')==1
    tabs=page.locator('#feedTabs [data-feed-tab]')
    assert tabs.all_text_contents()==['전체','전투','자원']
    assert page.locator('#battleFeed').get_attribute('aria-label')=='로그'
    assert '코리움' not in contents,contents
    for w,h in [(568,320),(844,390),(1536,864)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(230)
        assert page.locator('#battleFeed').is_visible()
        box=page.locator('#battleFeed').bounding_box()
        assert box['width']<=max(132,min(w*.18,237))*.85+1
        assert box['height']<=max(112,min(h*.39,300))*.85+1
        assert page.evaluate("""()=>[...feed.querySelectorAll('[role=tab]')].every(button=>{
          const b=button.getBoundingClientRect();
          return b.width>=32&&b.height>=24&&button.scrollWidth<=button.clientWidth+1&&
            document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===button;
        })"""),w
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
    page.wait_for_function("rows.lastElementChild.textContent.includes('입고 +1') && rows.children.length>20")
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
    # One noisy category does not evict a quiet category's events.
    tabs.nth(1).tap()
    contents=page.locator('#battleFeedRows').text_content()
    assert '스침' in contents and '회피' in contents and '입고' not in contents,contents
    tabs.nth(2).tap()
    assert page.evaluate("rows.innerText.includes('입고')&&!rows.innerText.includes('출격')")
    page.locator('[data-feed-fold]').tap()
    assert not page.locator('#battleFeedRows').is_visible()
    assert not tabs.first.is_visible()
    page.locator('[data-feed-fold]').tap()
    assert page.locator('#battleFeedRows').is_visible()
    assert tabs.nth(2).get_attribute('aria-selected')=='true'
    # Deployment IDs are global. Trooper serials restart on each side.
    page.evaluate("""()=>{
      CoriumFeed.reset();
      window.matchLog={matchMode:'campaign',elapsed:1,round:1,deposits:[0,0],
        captains:[{id:'U01',deployment:1,side:0,live:true,evadedAt:1},
          {id:'U02',deployment:2,side:0,live:false,curhp:0,removedAt:1},
          {id:'U03',deployment:3,side:0,live:false,curhp:100,boardAt:1}],
        damageCues:new Map([0,1].map(side=>[{side,serial:2,hp:0,removedAt:1},{at:1}])),
        hullHits:[{serial:1,amount:10,at:1},null]};
      for(let i=0;i<4;i++)CoriumFeed.observe(matchLog);
    }""")
    page.wait_for_function("rows.textContent.includes('적군 트루퍼 전사')")
    contents=page.locator('#battleFeedRows').text_content()
    for label in ['아군 트루퍼 전사','적군 트루퍼 전사','철수','회피','캐리어']:
        assert contents.count(label)==1,(label,contents)
    assert contents.count('전사')==3
    # Exceed the transient-event deduplication limit. Old deployments and
    # permanent hull receipts must not suddenly enter the log a second time.
    page.evaluate("""()=>{
      matchLog.damageCues.clear();
      for(let i=0;i<790;i++){
        matchLog.elapsed+=1;
        matchLog.skillCues=[{caster:1,side:0,id:'C03',phase:'release',at:matchLog.elapsed}];
        CoriumFeed.observe(matchLog);
      }
    }""")
    page.wait_for_function("rows.lastElementChild.textContent.includes('돌진')")
    contents=page.locator('#battleFeedRows').text_content()
    assert not any(label in contents for label in ['전사','철수','회피','캐리어']),contents
    # Fill the history with individually identifiable entries. Page backwards
    # without moving the reader's current line, then test live round changes.
    page.evaluate("""()=>{
      matchLog.skillCues=[];
      for(let i=1;i<=320;i++){
        matchLog.deposits[0]+=i;matchLog.elapsed+=.1;CoriumFeed.observe(matchLog);
      }
    }""")
    page.wait_for_function("rows.lastElementChild.textContent.endsWith('+320')")
    assert page.evaluate('rows.childElementCount<=64')
    page.evaluate("""()=>{
      rows.scrollTop=60;
      const mark=rows.children[4],before=mark.getBoundingClientRect().top;
      rows.onscroll();
      if(Math.abs(mark.getBoundingClientRect().top-before)>1)throw Error('History scrolled away');
      for(let i=0;i<5;i++){rows.scrollTop=1;rows.onscroll()}
      if(rows.childElementCount!==240||!rows.firstElementChild.textContent.endsWith('+81'))throw Error('History gap');
      rows.scrollTop=0;rows.onscroll();
      matchLog.round=50;CoriumFeed.observe(matchLog);
    }""")
    latest.wait_for()
    # Marker follows the visible historical round, not the latest snapshot.
    # A switch to the combat tab and back must keep the same clipped row.
    mark="""()=>{
      const first=[...rows.children].find(n=>n.offsetTop+n.offsetHeight>rows.scrollTop);
      return [first.textContent,first.offsetTop-rows.scrollTop];
    }"""
    # The new round header evicts +81 from the 240-entry buffer.
    # An expired anchor restores the oldest available entry.
    assert page.evaluate(mark)[0].endswith('+81')
    tabs.nth(1).tap()
    tabs.first.tap()
    assert page.evaluate(mark)[0].endswith('+82')
    page.evaluate("rows.scrollTop=rows.children[8].offsetTop+6;rows.onscroll()")
    anchored=page.evaluate(mark)
    assert anchored[0].endswith('+90') and anchored[1]==-6
    page.evaluate("matchLog.deposits[0]++;CoriumFeed.observe(matchLog)")
    tabs.nth(1).tap()
    tabs.first.tap()
    assert page.evaluate(mark)==anchored
    for w,h in [(568,320),(844,390),(1536,864)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(120)
        assert page.evaluate("""()=>{
          const head=feed.querySelector('header'),tag=head.querySelector('[data-feed-round]');
          const a=head.getBoundingClientRect(),b=feed.getBoundingClientRect(),before=a.top;
          rows.scrollTop+=80;
          return tag.textContent==='R01'&&tag.hasAttribute('data-history')&&
            tag.getAttribute('aria-label').includes('현재 50 라운드')&&head.getBoundingClientRect().top===before&&
            a.top>=b.top&&a.bottom<=rows.getBoundingClientRect().top+1&&
            [...head.children].every(n=>{const r=n.getBoundingClientRect();
              return r.width>0&&r.left>=b.left&&r.right<=b.right&&getComputedStyle(n).visibility==='visible'});
        }"""),w
        if shots:page.screenshot(path=shots/f'{w}-reading.png')
    latest.tap()
    page.wait_for_function("rows.lastElementChild.textContent.endsWith('+1')&&rows.innerText.includes('50 라운드')&&rows.childElementCount<=64")
    assert page.locator('[data-feed-round]').text_content()=='R50'
    page.evaluate("""()=>{
      CoriumFeed.reset();
      const u={id:'U01',deployment:31,side:0,live:true,hp:180,curhp:125,damageTaken:0};
      const s={matchMode:'friend',elapsed:4,round:1,deposits:[0,0],captains:[u]};
      CoriumFeed.observe(structuredClone(s));
      u.curhp=119;u.damageTaken=16;s.elapsed=5;
      s.hullHits=[null,{at:5,serial:2,amount:23}];
      s.hullImpacts=[[],[{at:5,serial:1,amount:9},s.hullHits[1]]];
      s.skillCues=[{id:'FU03',phase:'release',at:5,side:0,caster:31,label:'표식 전파'},
        {id:'FB01',phase:'release',at:5,side:0,caster:31,label:'갈고리'}];
      for(let i=0;i<4;i++)CoriumFeed.observe(structuredClone(s));
      u.hp=200;u.curhp=139;CoriumFeed.observe(s);
    }""")
    page.wait_for_function("rows.textContent.includes('캐리어')")
    log=page.locator('#battleFeedRows').text_content()
    assert log.count('회복 +10')==log.count('회복')==1 and log.count('캐리어 −32')==1,log
    assert log.count('표식 전파')==1 and '지뢰 속박' not in log,log
    page.evaluate("""()=>{
      CoriumFeed.reset();
      const s={...state,matchMode:'friend'};
      CoriumFeed.observe(s);
      CoriumFeed.observe({...s,deposits:[s.deposits[0],7]});
      CoriumFeed.observe({...s,deposits:[s.deposits[0],7]});
    }""")
    page.wait_for_function("rows.innerText.includes('적군 입고 +7')")
    assert page.locator('#battleFeedRows').text_content().count('적군 입고 +7')==1
    page.evaluate("""()=>{
      CoriumFeed.reset();
      const bank={matchMode:'friend',elapsed:1,round:1,captains:[],troops:[],
        deposits:[0,0],corium:[100,100],coriumSpent:[0,0],plundered:[0,0]};
      CoriumFeed.observe(bank);
      bank.troops=[0,1].map(side=>({side,serial:7,carry:side?10:25,loadedAt:2}));
      bank.elapsed=2;
      CoriumFeed.observe(bank);
      bank.elapsed=3;bank.round=2;
      bank.deposits[0]+=20;bank.coriumSpent[0]+=7;bank.plundered[0]+=3;
      bank.corium[0]+=16;bank.corium[1]-=5;
      bank.captains=[{id:'U01',deployment:1,side:0,live:true,evadedAt:3}];
      for(let i=0;i<4;i++)CoriumFeed.observe(structuredClone(bank));
    }""")
    page.wait_for_function("rows.innerText.includes('코리움')")
    assert tabs.first.get_attribute('aria-selected')=='true'
    tabs.nth(2).tap()
    contents=page.locator('#battleFeedRows').text_content()
    for label in ['1 라운드','2 라운드','아군 채굴 25','적군 채굴 10','아군 입고 +20',
                  '아군 지출 −7','아군 약탈 +3','적군 코리움 −5']:
        assert contents.count(label)==1,(label,contents)
    assert '회피' not in contents and '아군 코리움' not in contents,contents
    tabs.nth(2).press('ArrowLeft')
    assert tabs.nth(1).get_attribute('aria-selected')=='true'
    assert page.evaluate("rows.innerText.includes('회피')&&!rows.innerText.includes('입고')")
    tabs.first.tap()
    assert page.evaluate("rows.innerText.includes('회피')&&rows.innerText.includes('입고')")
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
