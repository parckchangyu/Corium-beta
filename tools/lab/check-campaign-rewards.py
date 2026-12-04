"""Check the current player with a disposable account and deterministic battle finishes."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(browser, url, size, output):
    context = browser.new_context(viewport=dict(zip(('width', 'height'), size)), is_mobile=True,
                                  has_touch=True, reduced_motion='reduce', service_workers='block')
    errors = []
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(7000)
    page.goto(url)
    page.locator('#homeStart').tap()
    assert page.evaluate("Object.values(profileData.owned).every(ids=>ids.length===5)&&profileData.credits===350")
    page.locator('#menuDeck').tap()
    grid = page.locator('.boardedGrid')
    points = grid.locator('.crewTile').evaluate_all('rows=>rows.map(r=>[r.offsetLeft,r.offsetTop])')
    assert len(points)==5 and points[0][1]==points[1][1]==points[2][1]<points[3][1]==points[4][1]
    assert points[3][0]==points[1][0] and points[4][0]==points[2][0]
    assert page.locator('[data-p]').all_text_contents()==['A','B','C']
    page.locator('#squadCaptain').select_option('U17')
    page.wait_for_function("deck[0]==='U17'&&profileData.presets['union|1']?.[0]==='U17'")
    if output:
        grid.scroll_into_view_if_needed()
        grid.screenshot(path=output/'squad.png')
    page.reload()
    page.locator('#homeStart').tap()
    page.locator('#menuElites').tap()
    page.locator('#eliteQuery').fill('나디아')
    page.locator('[data-elite=U04]').tap()
    dialog = page.locator('#rewardDialog')
    assert '또는' in dialog.inner_text() and '120' in dialog.inner_text()
    dialog.get_by_text('능력·스킬 보기', exact=True).tap()
    assert page.locator('.sheetStats').evaluate('e=>e.open')
    page.locator('#eliteSkillLinks button').first.tap()
    page.locator('#bookBack').tap()
    page.locator('#sheetBack').tap()
    assert page.locator('#eliteQuery').input_value()=='나디아'
    page.locator('[data-elite=U04]').tap()
    dialog.get_by_text('연합군 보급 보기', exact=True).tap()
    assert page.locator('.featuredSupply [data-pack=union]').count()==2 and page.evaluate('profileData.credits')==350
    page.locator('.rewardReturn').tap()
    page.locator('[data-elite=U04]').tap()
    dialog.get_by_text('작전 보기', exact=True).tap()
    assert '07 노천 채굴장' in dialog.inner_text()
    dialog.get_by_text('이어서 진행', exact=True).tap()
    page.locator('#rewardPreview').tap()
    assert '◇40' in dialog.inner_text()
    page.keyboard.press('Escape')
    page.locator('#go').tap()
    assert page.evaluate("state.hand.length===2&&state.hand[0]==='U17'")
    page.evaluate("""async()=>{tick=()=>{};state.elapsed=2;
      const id=state.hand[0];deployElite(0,id,border(state.site[0])[0]);window.actor=state.captains[0];
      actor.entryAt=-5;await EliteMotion.preload('U').decode();showCaptain(actor)}""")
    page.wait_for_timeout(250)
    status=page.evaluate("""()=>{const cursor=selection,original=state.squadIds[0].slice(),time=state.elapsed;
      const at=viewEnv().point(actor.x,actor.y),size=viewEnv().scale;
      function colors(){
        TerritosWorld.render(ctx,W,H,state,stage,cam,time,false);
        const box=ctx.getImageData(Math.floor((at.x-35*size)*DPR),Math.floor((at.y-61*size)*DPR),
            Math.ceil(70*size*DPR),Math.ceil(57*size*DPR));
        let crown=0,edge=0;for(let i=0;i<box.data.length;i+=4){
          const [r,g,b]=box.data.subarray(i,i+3);
          if(r>244&&g>190&&g<217&&b>90&&b<125)crown++;
          if(r>232&&g>220&&g<249&&b>147&&b<185)edge++;
        }return {crown,edge}
      }
      const chosen=colors();selection=null;const unselected=colors();
      state.squadIds[0]=original.slice(1);const ordinary=colors();state.squadIds[0]=original;selection=cursor;colors();
      return [chosen.edge-unselected.edge,unselected.crown-ordinary.crown]}""")
    assert min(status)>0,status
    if output:
        page.screenshot(path=output/'selected-captain.png')
    page.evaluate("async()=>{state.corium[0]=CFG.goal;await end()}")
    page.locator('#openBattleReport').tap()
    assert '◇40' in page.locator('.reportReward').inner_text()
    page.locator('#nextMission').tap()
    assert page.evaluate("stage===2&&menu==='stages'")
    page.locator('#go').tap()
    page.evaluate("async()=>{state.corium[0]=CFG.goal;await end()}")
    page.locator('#openBattleReport').tap()
    assert page.locator('.reportReward .rewardMembers>div').count()==3
    assert page.evaluate("profileData.credits===440&&Object.values(profileData.owned).every(ids=>ids.length===6)")
    if output:
        page.screenshot(path=output/'settlement.png')
    page.locator('#editSquad').tap()
    page.locator('.boardedGrid [data-pick=U06]').tap()
    page.locator('[data-pick=U16]').tap()
    assert page.evaluate("canLaunch()&&deck.includes('U16')&&deck[0]==='U17'")
    page.locator('#menuArchive').tap()
    page.locator('[data-record=join-2-u16]').tap()
    assert '수송로' in page.locator('.recordText').inner_text()
    # Two documents, one browser profile. Both use the regular one-pack purchase path.
    other=context.new_page()
    other.goto(url)
    other.locator('#homeStart').tap()
    other.locator('#menuShop').tap()
    page.locator('#menuShop').tap()
    for tab in (other,page):
        tab.evaluate("Math.random=()=>0")
    other.evaluate("void packOffer('union',1)")
    page.evaluate("void packOffer('union',1)")
    page.bring_to_front()
    try:
        page.wait_for_function("JSON.parse(localStorage.getItem(PROFILE_DB))[activeProfile].data.credits===240",polling=100)
    except Exception as error:
        read="()=>({stored:JSON.parse(localStorage.getItem(PROFILE_DB))[activeProfile].data.credits,local:profileData.credits,pending:supplyPending,notice:document.getElementById('toast').textContent})"
        raise AssertionError((page.evaluate(read),other.evaluate(read),errors)) from error
    page.reload()
    assert page.evaluate("profileData.credits===240&&profileData.owned.union.includes('U02')&&missionLog().read.includes('join-2-u16')")
    if page.evaluate("document.documentElement.hasAttribute('data-beta-pages')"):
        page.goto(url+'transfer.html')
        with page.expect_download() as capture:
            page.locator('#save').tap()
        backup=capture.value.path()
        other.close()
        page.goto(url)
        page.evaluate("async()=>{await resetCurrentProfile()}")
        page.goto(url+'transfer.html')
        page.once('dialog',lambda dialog:dialog.accept())
        page.locator('#load').set_input_files({'name':'CORIUM.json','mimeType':'application/json','buffer':backup.read_bytes()})
        page.wait_for_function("typeof profileData!=='undefined'&&profileData?.credits===240")
        assert page.evaluate("deck[0]==='U17'&&profileData.rewardBook.first['s1/2']==='paid'&&missionLog().read.includes('join-2-u16')")
    # A purchase and a repeated settlement race in twelve rounds from each of two tabs.
    # Each receipt is shared across tabs and each purchase consumes a genuine duplicate.
    second=context.new_page()
    second.goto(url)
    page.evaluate("economicChange(activeProfile,profileData.rewardBook.epoch,d=>{d.credits=5000;return true})")
    stress="""async()=>{const epoch=profileData.rewardBook.epoch;
      const pool={unitCost:120,units:[unitById('U02')]};
      for(let i=0;i<12;i++){
        const outcome=await economicChange(activeProfile,epoch,d=>drawPack(d,pool,1));
        if(!outcome||outcome[0].refund!==40)throw Error('duplicate purchase');
        const receipt=await payAttempt({id:'cross-tab-'+i,profile:activeProfile,epoch,mode:'campaign',seasonId:'s1',stageId:1,version:1});
        if(receipt?.total!==20)throw Error('repeat settlement');
      }
      return true
    }"""
    for tab in (page,second):
        tab.evaluate("()=>{window.stressRun=("+stress+")()}")
    for tab in (page,second):
        assert tab.evaluate("window.stressRun")
    page.reload()
    assert page.evaluate("profileData.credits===3320&&Object.keys(profileData.rewardBook.attempts).filter(k=>k.startsWith('cross-tab-')).length===12")
    assert not errors,errors
    print(size,'five-seat layout, crown and silhouette',status,'rewards, unlock routes, archive and concurrent packs passed',flush=True)
    context.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('engine',choices=['chromium','webkit'])
    parser.add_argument('--source',type=Path,required=True)
    parser.add_argument('--out',type=Path)
    args=parser.parse_args()
    if args.out:args.out.mkdir(exist_ok=True,parents=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=args.source))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=getattr(pw,args.engine).launch(executable_path='/usr/bin/chromium' if args.engine=='chromium' else None)
            run(b,f'http://127.0.0.1:{server.server_port}/',(844,390) if args.engine=='chromium' else (667,375),args.out)
            b.close()
    finally:
        server.shutdown()
