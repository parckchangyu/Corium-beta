"""Two browser profiles against a loopback-only assembled lobby and WS --local server.

Build with FRIEND_URL=ws://127.0.0.1:9831/play. Run the complete test with
python3 tools/lab/beta/friends/check-match.py ../match --start-local.
Omit --start-local if the loopback service is already running.
"""
import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os
import re
import subprocess
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


@contextmanager
def service(build,port,start):
    if not start:
        yield
        return
    if os.getenv('RENDER'):
        raise SystemExit('Local test only')
    env={**os.environ,'CORIUM_PLAYER':str(build.resolve()),'PORT':port}
    process=subprocess.Popen(['node',str(Path(__file__).with_name('server.mjs')),'--local'],
                             env=env,stdout=subprocess.PIPE,text=True)
    try:
        if 'CORIUM friendly ready' not in process.stdout.readline():
            raise RuntimeError('Could not start the local test service')
        yield
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


class Files(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def tap(page,selector):
    page.locator(selector).first.tap()


def prepare(page,level):
    page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'&&!!activeProfile&&globalThis.FriendLink?.available()",timeout=90000)
    # Throwaway profile in this browser context only. The local test service
    # accepts client levels. Never send these fixtures to an account service.
    page.evaluate("""lv=>{
      if(location.hostname!=='127.0.0.1'||location.search)throw Error('Loopback only');
      for(const id of profileData.owned[prefFaction]){
        profileData.growth[id]={level:lv,tier:1,fragments:0};
      }
      window.accountStamp=()=>JSON.stringify([deck,stage,prefFaction,profileData.credits,profileData.growth,
        profileData.owned,profileData.rewardBook,profileData.xp]);
      window.initialAccount=accountStamp();
      window.deployFirst=()=>{
        const id=state.hand[0],p=border(state.site[0]).find(p=>deploymentCell(0,p));
        if(!id||!p||!deployElite(0,id,p))throw Error('Deploy failed');
        return id;
      };
    }""",level)


def check_tokens(page,rule):
    assert page.locator('#flFair').inner_text()=='등급별 능력치 차이 없음'
    assert page.locator('#flRule option:checked').text_content()==('내 토큰' if rule=='owned' else '기본 토큰')
    label=page.evaluate('EliteGrowth.status(profileData,deck[0]).rarity') if rule=='owned' else '기본 토큰'
    assert page.locator('.flLine .flUnit small').all_text_contents()==[label]*5


def play(host,guest,rule,shots):
    def snap(page,key):
        if shots:
            page.screenshot(path=shots/f'{rule}-{key}.png')

    if not host.locator('.friendLobby').is_visible():
        tap(host,'#homeStart')
        tap(host,'#friends')
    assert host.locator('#flRule').input_value()=='owned'
    best_of=3 if rule=='owned' else 1
    assert host.locator('#flFormat').input_value()=='1'
    if best_of==3:
        host.select_option('#flFormat','3')
    if rule=='equal':
        host.select_option('#flRule',rule)
    tap(host,'[data-seat="1"]')
    tap(host,'.flChooser [data-lead]')
    lead=host.locator('[data-seat="1"] b').text_content()
    tap(host,'[data-create]')
    host.wait_for_function("FriendLink.room()?.seat===0")
    print(rule, 'created local room',flush=True)
    code=host.evaluate("FriendLink.room().code")
    assert code
    tap(host,'[data-copy]')
    guest.evaluate("code=>location.hash='friend='+encodeURIComponent(code)",code)
    guest.wait_for_function("FriendLink.room()?.seat===null")
    assert all(guest.locator(key).is_disabled() for key in ('#flRule','#flMap','#flFormat'))
    assert guest.locator('#flFormat').input_value()==str(best_of)
    assert guest.locator('#flRule').input_value()==rule
    check_tokens(guest,rule)
    assert guest.locator('[data-join]').is_enabled()
    snap(guest,'preview')
    tap(guest,'[data-join]')
    guest.wait_for_function("FriendLink.room()?.seat===1")
    host.wait_for_function("FriendLink.room()?.occupied[1]")
    # First confirm one seat, then require explicit renewed consent after
    # changing the rule. Only a ready flag may be visible to the host.
    tap(guest,'[data-ready]')
    host.wait_for_function("FriendLink.room()?.ready[1]")
    assert host.evaluate("!JSON.stringify(FriendLink.room()).includes('squad')")
    for selected in [('equal' if rule=='owned' else 'owned'),rule]:
        host.select_option('#flRule',selected)
        for p in [host,guest]:
            p.wait_for_function("rule=>FriendLink.room()?.rule===rule&&!FriendLink.room().ready.some(Boolean)",arg=selected)
            check_tokens(p,selected)
    print(rule,'preview, private readiness and reconfirmation OK',flush=True)
    tap(host,'[data-ready]')
    guest.wait_for_function("FriendLink.room()?.ready[0]")
    tap(guest,'[data-ready]')
    for p in [host,guest]:
        p.wait_for_function("FriendField.active()&&state?.matchMode==='friend'&&state.phase==='command'",polling=100)
        assert p.evaluate("CoriumEnergy.enabled()&&CFG.command===30&&CFG.action===30&&state.left<=30")
        assert p.evaluate("""()=>state.squadIds[0].length===5&&state.squadIds[0].every(id=>{
          const model=unitById(id),shown=state.eliteStats[0][id];
          return ['hp','atk','defense','mov','rng','cost'].every(k=>model[k]===shown[k]);
        })""")
        assert p.evaluate("""rule=>state.squadIds[0].every(id=>{
          const box=document.createElement('div'),g=EliteGrowth.status(profileData,id);
          box.innerHTML=tokenFront(EliteGrowth.stats(unitById(id),g),true);
          const rank=Number(box.querySelector('.tokenFront').dataset.coat||0);
          return rule==='equal'?!rank&&!box.querySelector('.rankClasp'):rank===g.rank;
        })""",rule)
        assert p.evaluate("!state.enemyHand.length&&!state.enemyLibrary.length&&!state.receipt")
        p.wait_for_function("CFG.goal===8000&&['score0','score1'].every(id=>document.querySelector('#'+id+' .oreGoal')?.textContent.trim()==='/ 8,000')")
    assert host.evaluate("unitById(state.squadIds[0][0]).name")==lead
    first=host.evaluate("deployFirst()")
    second=guest.evaluate("deployFirst()")
    for p,own,foe in [(host,first,second),(guest,second,first)]:
        p.wait_for_function("state.captains.filter(u=>u.live).length===2")
        assert p.evaluate("""([own,foe])=>state.captains.some(u=>u.side===0&&u.id===own)&&
          state.captains.some(u=>u.side===1&&u.id===foe)""",[own,foe])
        assert p.evaluate("""()=>{const u=state.captains.find(u=>u.live&&!u.side);
          return u.energy===20&&u.activeSkills.length===2&&u.activeSkills.includes('C09')&&
            !!u.skillId&&u.skillId===CoriumEnergy.skill(u);
        }""")
        assert p.locator('#pauseBtn').is_disabled()
    print(rule,'both seats, applied stats, captain and deployments OK',flush=True)
    tap(host,'#readyBtn')
    guest.wait_for_function('state.ready[1]')
    tap(guest,'#readyBtn')
    for p in [host,guest]:
        p.wait_for_function("""state.phase==='action'&&state.captains.some(u=>u.live&&!u.side&&
          u.energy>20&&u.autoMoveLeft===Math.floor(FieldAbilities.stat(u,'mov'))&&u.autoShotsLeft===attackCount(u))""")
    tap(guest,'#tacticsMenu')
    tap(guest,'#lobbyBtn')
    tap(guest,'#friendBattleSheet button.danger')
    for p,outcome in [(host,'승리'),(guest,'패배')]:
        p.wait_for_function("FriendLink.room()?.status==='finished'")
        p.wait_for_function("outcome=>document.getElementById('friendHeadline')?.textContent===outcome",arg=outcome)
        assert '기권' in p.locator('#friendBattleSheet p').inner_text()
        assert p.evaluate("!state.receipt&&initialAccount===accountStamp()")
    snap(host,'win')
    # A single vote must never start a game. Both the same validated squad
    # and the accepted token rule survive the rematch, with fresh hands.
    vote='#friendBattleSheet [data-rematch]'
    tap(host,vote)
    guest.wait_for_function("FriendLink.room().votes?.[0]&&FriendLink.room().status==='finished'",polling=100)
    tap(host,vote)
    guest.wait_for_function("FriendLink.room().votes?.[0]===false",polling=100)
    tap(guest,vote)
    host.wait_for_function("FriendLink.room().votes?.[1]",polling=100)
    tap(host,vote)
    for p in [host,guest]:
        p.wait_for_function("""FriendLink.room().match===2&&FriendField.active()&&
          !document.querySelector('#friendBattleSheet')&&state.round===1""",polling=100)
        assert p.evaluate("FriendLink.room().score")==([1,0] if best_of==3 else [0,0])
        assert p.evaluate("""()=>!state.captains.length&&!state.receipt&&initialAccount===accountStamp()&&
          state.squadIds[0].every(id=>state.eliteStats[0][id].hp===unitById(id).hp)""")
    assert host.evaluate("unitById(state.squadIds[0][0]).name")==lead
    tap(guest,'#tacticsMenu')
    tap(guest,'#lobbyBtn')
    tap(guest,'#friendBattleSheet button.danger')
    for p,outcome in [(host,'승리'),(guest,'패배')]:
        title=('시리즈 ' if best_of==3 else '')+outcome
        p.wait_for_function("label=>document.getElementById('friendHeadline')?.textContent===label",arg=title,polling=100)
        assert p.evaluate("FriendLink.room().score")==([2,0] if best_of==3 else [1,0])
        assert p.locator(vote).inner_text()==('새 시리즈' if best_of==3 else '재대결')
    snap(guest,'rematch')
    print(rule,'rematch consent, score, fresh battle and token rule OK',flush=True)
    for p in [host,guest]:
        tap(p,'#friendBattleSheet button')
        p.wait_for_function("!FriendField.active()&&!FriendLink.room()&&!state&&!!document.querySelector('.friendLobby')")
        assert p.evaluate("!location.hash&&initialAccount===accountStamp()&&!document.getElementById('pauseBtn').disabled")
    print(rule,'PASS battle readiness, surrender, win/loss, exit and no rewards',flush=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('build',type=Path)
    cli.add_argument('--shots',type=Path)
    cli.add_argument('--start-local',action='store_true')
    cli.add_argument('--rule',choices=['owned','equal','both'],default='both')
    args=cli.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True,parents=True)
    endpoint=re.search(r'const endpoint="ws://127\.0\.0\.1:([0-9]+)/play";', (args.build/'beta-portal.js').read_text())
    if not endpoint:
        raise SystemExit('Use a local build with the loopback endpoint.')
    with service(args.build,endpoint[1],args.start_local),ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(args.build.resolve()))) as server,sync_playwright() as pw:
        server.handle_error=lambda *args:None
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=[
            '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
            '--disable-background-timer-throttling','--disable-renderer-backgrounding',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        pages=[];errors=[]
        for w,h in [(844,390),(568,320)]:
            page=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,locale='ko-KR')
            page.on('pageerror',lambda e:(errors.append(e.stack),print(e.stack[:450],flush=True)))
            page.set_default_timeout(90000)
            page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded')
            pages.append(page)
        try:
            for p,lv in zip(pages,[1,30]):
                prepare(p,lv)
                if not args.shots:
                    # Room snapshots drive the HUD. Keep the 30-second order
                    # window independent of two software WebGL canvases.
                    # field.test.py and --shots exercise the full renderer.
                    p.evaluate("frame=()=>{}")
            for rule in (['owned','equal'] if args.rule=='both' else [args.rule]):
                play(*pages,rule,args.shots)
            assert not errors,errors
        except Exception:
            for p in pages:
                print(p.evaluate("""()=>[menu,document.querySelector('.flNotice')?.textContent,
                  document.querySelector('#friendHeadline')?.textContent,globalThis.FriendLink?.room()?.status,
                  state?.phase,state?.round,document.getElementById('toast')?.textContent]"""),flush=True)
            raise
        finally:
            browser.close()
            server.shutdown()
