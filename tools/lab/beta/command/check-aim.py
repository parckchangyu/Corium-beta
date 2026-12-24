"""Field-level regression checks using the packaged BETA and actual touch events."""
import argparse
import os
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, width, shots):
    cdp = page.context.new_cdp_session(page)
    # Freeze engine time only in the test, so the two positions are comparable.
    page.evaluate("window.originalFrame=frame;frame=()=>{}")
    page.evaluate("""()=>{
      startBase({mode:'training-mock',test:true,skillSides:[],
        enemyDeck:SQUAD_STARTERS.black_comet.slice()},1,
        {deck:SQUAD_STARTERS.union.slice(),prefFaction:'union'});
      BattleCinema.finish();
    }""")
    page.wait_for_function("state?.phase==='command'")
    page.evaluate("""()=>{
      window.aimScene=(id,phase='command')=>{
        hidePanels();
        Object.assign(state,{phase,ready:[false,false],left:CFG.command,time:0,pause:false,obstacles:[],mines:[],
          captains:[],troops:[],zones:[],castQueue:[],royalMarks:[],wallCells:new Set(),
          skillSides:[],skillMetrics:{},passiveMetrics:{},cooldowns:{}});
        state.environment.rocks=[];
        const holder=UNITS.find(u=>u.activeSkills.includes(id)),f=holder.faction;
        state.teams=[f,f==='union'?'black_comet':'union'];
        window.add=(k,side,x,y)=>{
          const cp=makeCaptain(k,side,x,y);
          cp.commands=[];cp.skillTargets={};cp.entryAt=-1;
          state.captains.push(cp);return cp;
        };
        window.hero=add(holder.id,0,3,4);
        state.squadIds[0]=[hero.id,...SQUAD_STARTERS[f].filter(k=>k!==hero.id)].slice(0,5);
        window.skill=FieldAbilities.skillFor(hero,id);
        updateHUD();showCaptain(hero);
      };
      window.redraw=()=>{resize();cam.paintedAt=state.elapsed;
        TerritosWorld.render(c,W,H,state,state.stageId,cam,cam.paintedAt,false,DPR)};
      window.aimSnapshot=()=>JSON.stringify([state.skillMetrics,state.passiveMetrics,state.skillCues,
        state.cooldowns,state.zones,state.passiveCues,hero.commands,hero.skillTargets,hero.curhp,hero.x,hero.y],
        (key,v)=>key==='mode'||key==='targetSkillId'?undefined:v);
      aimScene('SM01');redraw();
    }""")
    page.wait_for_timeout(400)

    def button(skill):
        return page.locator('#modal [data-skills="'+skill+'"]')

    def event(name, pos=None, extra=None):
        points = [] if pos is None else [dict(x=pos[0], y=pos[1], id=1)]
        if extra:
            points.append(dict(x=extra[0], y=extra[1], id=2))
        cdp.send('Input.dispatchTouchEvent', dict(type=name, touchPoints=points))

    def tile(x, y):
        return page.evaluate("""([x,y])=>{
          const at=viewEnv().gridPoint(x,y),r=c.getBoundingClientRect();
          return [at.x+r.left,at.y+r.top]
        }""",[x,y])

    def pull(skill, pos, expected, name=None):
        rect = button(skill).bounding_box()
        assert rect
        start = (rect['x']+rect['width']/2, rect['y']+rect['height']/2)
        before = page.evaluate('aimSnapshot()')
        event('touchStart', start)
        event('touchMove', pos)
        page.wait_for_function("()=>document.querySelector('#aimCancel').dataset.drag", timeout=3500)
        page.evaluate('redraw()')
        actual = page.locator('#aimCancel').inner_text()
        assert expected in actual, (skill, expected, actual, page.evaluate("pointer.preview?.x"))
        assert page.evaluate("""([x,y])=>{
          const node=document.querySelector('.fieldForecast');
          const r=node?.getBoundingClientRect(),c=$('aimCancel').getBoundingClientRect();
          return r&&r.left>=0&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&
            (r.bottom<=c.top||r.top>=c.bottom||r.right<=c.left||r.left>=c.right)&&
            (r.bottom<y-20||r.top>y+20||r.right<x-20||r.left>x+20)&&
            getComputedStyle(node).pointerEvents==='none';
        }""",list(pos)),(skill,pos)
        after = page.evaluate('aimSnapshot()')
        if after != before:
            mismatch = next((i for i,(a,b) in enumerate(zip(before,after)) if a!=b),min(len(before),len(after)))
            raise AssertionError(('Preview changed the match',before[mismatch-60:mismatch+60],after[mismatch-60:mismatch+60]))
        assert page.locator('#aimCancel').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        if name and shots:
            page.screenshot(path=shots/f'{width}-{name}.png')
        return start

    page.evaluate("add('M05',0,4,4);add('M03',0,3,3);redraw()")
    pull('SM01', tile(4,4), '보호막', 'escort')
    assert page.evaluate("document.querySelector('.fieldForecast').innerText.includes(unitById('M05').name)")
    event('touchEnd')
    assert page.evaluate("hero.skillTargets['skill/SM01']?.id==='M05'")
    original = page.evaluate('aimSnapshot()')
    pull('SM01', tile(3,3), '예약 변경')
    page.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))")
    event('touchEnd')
    assert original == page.evaluate('aimSnapshot()')
    assert page.evaluate("!document.querySelector('.fieldForecast') && !pointer.preview && !$('aimCancel').dataset.drag")
    page.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
    pull('SM01', tile(3,3), '예약 변경')
    event('touchCancel')
    assert original == page.evaluate('aimSnapshot()')
    pull('SM01', tile(3,3), '예약 변경')
    event('touchEnd')
    assert page.evaluate("hero.skillTargets['skill/SM01'].id==='M03'&&hero.commands.join()==='skill/SM01'")
    button('SM01').tap()
    assert page.evaluate('!hero.commands.length')
    page.evaluate("aimScene('FM05');add('U06',1,4,4);redraw()")
    pull('FM05',tile(3,2),'다른 기사 계승','backstep')
    event('touchEnd')
    assert page.evaluate("hero.skillTargets['skill/FM05'].y===2 && hero.y===4")
    page.evaluate("aimScene('FB01');add('U06',1,5,4);state.zones.push({effect:'trap',s:{radius:0,power:1.3},x:4,y:4,source:hero,until:state.elapsed+6});redraw()")
    pull('FB01', tile(5,4), '지뢰 속박', 'hook')
    event('touchEnd')
    assert page.evaluate("hero.commands.join()==='skill/FB01'")
    page.evaluate("aimScene('C03');hero.rng=1;add('B03',1,5,4);redraw()")
    pull('C03', tile(4,4), '돌진')
    event('touchEnd')
    assert page.evaluate("planAttack(hero,{x:5,y:4})")
    pull('C03', tile(2,4), '예약 변경')
    event('touchEnd')
    assert page.evaluate("hero.skillTargets['skill/C03'].x===2 && !hero.order")
    page.evaluate("aimScene('C09')")
    button('C09').tap()
    assert page.evaluate("eliteInfo==='active/C09' && !hero.mode && !hero.commands.length")
    page.evaluate("aimScene('C09','action');redraw()")
    assert button('C09').get_attribute('aria-label') == '긴급 회피'
    assert '자동' in button('C09').get_attribute('aria-description')
    rect = button('C09').bounding_box()
    start = (rect['x']+rect['width']/2, rect['y']+rect['height']/2)
    before = page.evaluate('aimSnapshot()')
    event('touchStart',start)
    event('touchMove',tile(4,4))
    assert page.evaluate("!hero.mode && !pointer.preview && $('aimCancel').hidden")
    event('touchMove',start)
    event('touchEnd')
    assert page.evaluate('aimSnapshot()') == before
    event('touchStart',start)
    event('touchStart',start,tile(3,3))
    event('touchEnd')
    assert page.evaluate('aimSnapshot()') == before
    page.evaluate("state.obstacles=SeasonActives.evasionCells(hero).map(t=>[t.x,t.y])")
    button('C09').tap()
    assert page.evaluate('aimSnapshot()') == before
    assert page.evaluate("!hero.mode && $('aimCancel').hidden && $('toast').textContent.includes('빈칸')")
    page.evaluate("state.obstacles=state.obstacles.filter(([x,y])=>x!==4||y!==4)")
    button('C09').tap()
    assert page.evaluate("""hero.x===4 && hero.y===4 && state.skillMetrics.C09.casts===1 &&
      FieldAbilities.status(hero,'C09').remaining===3 && !hero.mode && !hero.targetSkillId &&
      !pointer.preview && $('aimCancel').hidden && !$('aimCancel').dataset.skill""")
    button('C09').tap()
    assert page.evaluate("state.skillMetrics.C09.casts===1 && !hero.mode")
    for key in ['Enter','Space']:
        page.evaluate("aimScene('C09','action')")
        button('C09').press(key)
        assert page.evaluate("""state.skillMetrics.C09.casts===1 && attackDistance(hero,{x:3,y:4})===1
          && !hero.mode && document.activeElement.dataset.skills==='C09'""")

    for sid in ['C01','FA03','FB04','SA01']:
        setup = "add('A01',0,4,4).curhp=1" if sid=='FA03' else "add(state.teams[1]==='union'?'U03':'B05',1,4,4)"
        page.evaluate("aimScene('"+sid+"','action')")
        before = page.evaluate("aimSnapshot()")
        button(sid).tap()
        assert page.evaluate("aimSnapshot()") == before
        assert page.evaluate("!hero.mode && $('aimCancel').hidden && $('toast').textContent.includes('대상 없음')")
        page.evaluate(setup)
        assert '자동' in button(sid).get_attribute('aria-description')
        rect = button(sid).bounding_box()
        event('touchStart',(rect['x']+rect['width']/2,rect['y']+rect['height']/2))
        event('touchMove',tile(4,4))
        assert page.evaluate("!hero.mode && !pointer.preview && $('aimCancel').hidden")
        event('touchEnd')
        assert page.evaluate("id=>!state.skillMetrics[id]?.casts",sid)
        button(sid).tap()
        assert page.evaluate("""id=>state.skillMetrics[id].casts===1 && !hero.mode &&
          !hero.targetSkillId && $('aimCancel').hidden && !pointer.preview""",sid)
        assert page.evaluate("id=>id==='FA03'?state.captains[1].curhp>1:state.captains[1].curhp<state.captains[1].hp",sid)
        page.evaluate("aimScene('"+sid+"');"+setup)
        button(sid).tap()
        assert page.evaluate("id=>eliteInfo==='active/'+id && !hero.mode && !hero.commands.length",sid)
        assert button(sid).get_attribute('aria-description') == '액션 전용'
    page.evaluate("aimScene('SB01','action');redraw()")
    pull('SB01',tile(3,4),'공격력')
    event('touchEnd')
    assert page.evaluate("state.skillMetrics.SB01.casts===1 && Math.abs(hero.curhp-hero.hp*.88)<.001")
    page.evaluate("aimScene('FB02','action');add('B05',1,4,4);redraw()")
    pull('FB02',tile(4,4),'예상 피해','strike')
    event('touchEnd')
    assert page.evaluate("state.skillMetrics.FB02.casts===1")
    page.evaluate("aimScene('C03');redraw()")
    pull('C03',tile(4,4),'돌진')
    page.evaluate("state.phase='action';phasePanels();updateHUD()")
    event('touchEnd')
    assert page.evaluate("hero.x===3 && !hero.commands.length && !state.skillMetrics.C03")

    page.evaluate("aimScene('C03');redraw()")
    def mouse_drag(x, y):
        box = button('C03').bounding_box()
        page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
        page.mouse.down()
        page.mouse.move(*tile(x,y),steps=3)
        page.wait_for_function("()=>!!document.querySelector('#aimCancel').dataset.drag",timeout=3500)
    mouse_drag(4,4)
    page.mouse.up()
    assert page.evaluate("hero.skillTargets['skill/C03'].x===4 && hero.commands.length===1")
    mouse_drag(2,4)
    page.keyboard.press('Escape')
    page.mouse.up()
    assert page.evaluate("hero.skillTargets['skill/C03'].x===4 && hero.commands.length===1")
    print('PASS', width, 'touch, mouse, preview, re-aim, suffix, abort, two-finger, self, instant, phase change and Escape', flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('build', type=Path)
    cli.add_argument('--shots', type=Path)
    cli.add_argument('--size',default='568x320')
    args = cli.parse_args()
    w,h = map(int,args.size.split('x'))
    if args.shots:
        args.shots.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(args.build.resolve()))) as srv,sync_playwright() as pw:
        srv.handle_error = lambda *args:None
        Thread(target=srv.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
        errors=[]
        page.on('pageerror',lambda e: errors.append(e.stack))
        page.set_default_timeout(90000)
        page.goto(f'http://127.0.0.1:{srv.server_port}/')
        page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready' && !!activeProfile")
        check(page,w,args.shots)
        assert not errors, errors
        browser.close()
        srv.shutdown()
