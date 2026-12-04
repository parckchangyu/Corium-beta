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

def play(page, width, height, capture=None):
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
      state.hand=['U01','U09'];state.library=state.library.filter(id=>!state.hand.includes(id));state.ready=[false,false];updateHUD()""")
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
    # Flip and inspect without spending a deployment, then exercise pickup cancellation and drop.
    page.locator('[data-slot="0"]').tap()
    page.locator('[data-deploy="U01"]').tap()
    for face in ['front','back']:
        if face=='back':
            page.locator('#flipToken').tap()
            assert page.locator('.etchedStats span').filter(has_text='공속').locator('b').inner_text()=='12.4'
        assert page.locator('.materialLine').inner_text().split()==['연합군','수호']
    page.locator('[data-skill=passive]').tap()
    assert page.locator('.skillNote .passiveLayer').all_text_contents()==['세력','병과','개인'] and '희생' in page.locator('.skillNote').inner_text()
    assert page.locator('[data-skill]').count()==1 and '충격 분산' in page.locator('.skillNote').inner_text()
    page.locator('#inspectClose').tap()
    for uid,expected in [('U03',2),('A18',4)]:
        page.evaluate('id=>inspectToken(id)',uid)
        page.locator('#flipToken').tap()
        page.locator('[data-skill=passive]').tap()
        assert page.locator('.passiveRow').count()==expected and page.locator('[data-skill]').count()==(2 if uid=='A18' else 1)
        page.locator('.passiveRow').last.scroll_into_view_if_needed()
        box=page.locator('.passiveRow').last.bounding_box()
        assert box['y']>=0 and box['y']+box['height']<=height+1
        if capture and uid=='A18':page.screenshot(path=str(capture/'A18-token.png'))
        page.locator('#inspectClose').tap()
    page.locator('[data-deploy="U01"]').tap()
    assert page.locator('.artifactRead h2').inner_text()=='조너선 머서'
    assert page.locator('.artifactArt .handCost,.artifactArt .tokenCost').count()==0
    page.locator('#inspectClose').tap()
    assert page.evaluate("drawer&&selectedTag===null&&state.corium[0]===2000")
    chromium=page.context.browser.browser_type.name=='chromium'
    def pointer(kind,px,py):
        if chromium:
            points=[] if kind in ('touchEnd','touchCancel') else [{'x':px,'y':py,'id':1}]
            session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
        elif kind=='touchStart':
            page.mouse.move(px,py)
            page.mouse.down()
        elif kind=='touchMove':page.mouse.move(px,py)
        elif kind=='touchCancel':
            page.evaluate("window.dispatchEvent(new Event('blur'))")
            page.mouse.up()
        else:page.mouse.up()
    def drag(target, cancel=False):
        box=page.locator('[data-deploy="U01"]').bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        pointer('touchStart',x,y)
        pointer('touchMove',x,y-30)
        page.wait_for_function("document.querySelector('.heldToken') && selectedTag==='U01'")
        assert page.evaluate("getComputedStyle($('drawer')).pointerEvents==='none' && getComputedStyle(document.querySelector('.heldToken')).pointerEvents==='none'")
        point=page.evaluate('xy=>worldPoint(...xy)',target)
        pointer('touchMove',point['x'],point['y'])
        if capture and not cancel:page.screenshot(path=str(capture/'deploy-drag.png'))
        pointer('touchCancel' if cancel else 'touchEnd',point['x'],point['y'])
        assert page.locator('.heldToken').count()==0
    page.evaluate('state.corium[0]=0;updateHUD()')
    poor=page.locator('[data-deploy=U01]')
    poor.tap()
    assert page.locator('.artifactRead h2').inner_text()=='조너선 머서'
    page.locator('#inspectClose').tap()
    box=poor.bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    pointer('touchStart',x,y);pointer('touchMove',x,y-30);pointer('touchEnd',x,y-30)
    assert page.evaluate("!selectedTag&&drawer&&state.corium[0]===0&&state.hand.includes('U01')")
    assert not page.get_by_role('dialog').count()
    page.evaluate('state.corium[0]=2000;updateHUD()')
    drag([3,7],True)
    assert not page.get_by_role('dialog').count()
    drag([3,3])
    assert not page.get_by_role('dialog').count()
    assert page.evaluate("state.corium[0]===2000&&drawer&&state.hand.includes('U01')")
    drop=page.evaluate("""() => {
      const places=border(0).filter(t=>deploymentCell(0,t)).map(t=>({t,p:worldPoint(t.x,t.y)}))
        .filter(({p})=>p.x>0&&p.x<W&&p.y>0&&p.y<H);
      const hit=places.find(({p})=>document.elementFromPoint(p.x,p.y)?.closest('#drawer'));
      return hit?[hit.t.x,hit.t.y]:[3,7];
    }""")
    drag(drop)
    assert page.evaluate("state.corium[0]===1755&&state.captains.filter(c=>c.live&&c.id==='U01'&&!c.side).length===1")
    page.locator('[data-slot="0"]').tap()
    def hold_info(kind):
        button=page.locator(f'[data-info-elite={kind}]')
        box=button.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        pointer('touchStart',x,y)
        info=page.locator('#elitePopover')
        assert info.is_visible() and button.get_attribute('aria-expanded')=='true'
        tip=info.bounding_box()
        gap=page.locator('#modal').bounding_box()['y']-tip['y']-tip['height']
        assert abs(gap-max(8,min(32/3,height*.065/3)))<1 and tip['y']>=0,(gap,tip)
        return x,y

    def release_info(kind='touchEnd'):
        pointer(kind,10,10)
        assert page.locator('#elitePopover').count()==0

    stats=page.locator('[data-info-elite=stats]')
    stats.tap()
    assert page.locator('#elitePopover').count()==0
    hold_info('stats')
    speed=page.locator('.statLine').filter(has_text='공속').locator('b')
    assert speed.inner_text().strip()=='12.4'
    page.evaluate("selection.modifiers=[{source:'qa-haste',stat:'spd',flat:5}];updateHUD()")
    assert speed.inner_text().split()==['12.4','+0.5']
    page.evaluate("selection.modifiers=[];updateHUD()")
    assert speed.inner_text().strip()=='12.4'
    page.evaluate("""window.ally=makeCaptain('U02',0,selection.x,selection.y-1);
      state.captains.push(ally);updateHUD()""")
    assert '+' in page.locator('#elitePopover').inner_text()
    if capture:page.screenshot(path=str(capture/'elite-stats.png'))
    pointer('touchMove',10,10)
    release_info()
    hold_info('passive')
    assert page.locator('.passiveRow').count()==3
    if capture:page.screenshot(path=str(capture/'elite-passive.png'))
    page.evaluate("""for(const id of ['qa-a','qa-b'])FieldAbilities.registerPassive({id,name:id,icon:'link',describe:()=>id,scope:'personal'});
      selection.personalPassives=['qa-a'];updateHUD()""")
    assert page.locator('.passiveRow').count()==3
    page.evaluate("selection.personalPassives.push('qa-b');updateHUD()")
    assert page.locator('.passiveRow').count()==4
    box=page.locator('#elitePopover').bounding_box()
    assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=width+1
    release_info('touchCancel')
    for key in ['Space','Enter']:
        stats.focus()
        page.keyboard.down(key)
        assert page.locator('#elitePopover').is_visible()
        page.keyboard.up(key)
        assert page.locator('#elitePopover').count()==0
    assert page.locator('[data-skills]').count()==0
    before=page.locator('[data-mode=move]').bounding_box()
    portrait=page.get_by_role('button',name=page.evaluate("selection.name+' 토큰 살펴보기'"))
    portrait.tap()
    page.evaluate("state.captains=state.captains.filter(c=>c!==ally);const p=neighbors(selection.x,selection.y).find(p=>valid(p.x,p.y)&&!isBaseCell(1,p));window.practiceTarget=makeCaptain('B07',1,p.x,p.y);state.captains.push(practiceTarget);planAttack(selection,practiceTarget,practiceTarget);phaseAction()")
    assert page.get_by_role('dialog').is_visible()
    page.locator('#inspectClose').tap()
    assert portrait.evaluate('el=>el===document.activeElement')
    assert page.locator('[data-mode=move]').is_disabled()
    assert page.locator('[data-mode=attack]').is_disabled()
    assert page.evaluate("selection.id==='U01'&&popup==='captain'")
    after=page.locator('[data-mode=move]').bounding_box()
    assert abs(before['x']-after['x'])<=1 and abs(before['y']-after['y'])<=1
    page.evaluate("""for(const [id,cd] of [['qa-shield',1],['qa-beacon',3]])FieldAbilities.registerSkill({id,name:id,target:'self',cooldownRounds:cd,apply:()=>{}});
      selection.activeSkills=['qa-shield','qa-beacon'];renderCaptain();updateHUD()""")
    assert page.locator('[data-skills]').count()==2
    page.locator('[data-skills=qa-shield]').tap()
    page.evaluate("realTick(.05);realTick(.05)")
    assert page.locator('[data-skills=qa-beacon]').get_attribute('data-status')=='READY'
    button=page.locator('[data-skills=qa-shield]')
    assert button.get_attribute('data-status')=='COOLDOWN'
    first=button.evaluate("b=>b.style.getPropertyValue('--charge')")
    page.evaluate("for(let i=0;i<10;i++)realTick(.05)")
    assert button.evaluate("b=>b.style.getPropertyValue('--charge')")!=first
    page.evaluate("""state.captains=state.captains.filter(u=>u!==practiceTarget);commandStart();state.ready=[true,true];realTick(.05);
      if(FieldAbilities.status(selection).name!=='READY')throw Error('cooldown');commandStart();selection.activeSkills=[];
      state.hand=['U09'];hidePanels()""")
    touch_hull()
    ore=page.evaluate('state.corium[0]')
    assert page.locator('[data-carrier-page=recall],[data-recall]').count()==0
    page.locator('[data-slot="0"]').tap()
    if capture:page.screenshot(path=str(capture/'elite-recall.png'))
    page.locator('.eliteDock [data-recall=U01]').tap()
    assert page.evaluate("state.phase==='command'&&state.boarders.length===1&&!state.captains.some(c=>c.live&&c.id==='U01')&&state.hand.includes('U01')")
    assert page.evaluate('state.corium[0]')==ore
    page.locator('[data-slot="0"]').tap()
    token=page.locator('[data-deploy=U01]')
    assert token.get_attribute('data-waiting')=='true' and '다음 커맨드' in token.inner_text()
    token.tap()
    assert page.locator('.artifactRead h2').inner_text()=='조너선 머서'
    page.locator('#inspectClose').tap()
    page.locator('#drawerClose').tap()
    touch_hull()
    berth = page.evaluate("""() => {
      const xy=border(1).map(p=>worldPoint(p.x,p.y));
      return xy.reduce((s,p)=>[s[0]+p.x/4,s[1]+p.y/4],[0,0]);
    }""")
    page.touchscreen.tap(*berth)
    assert page.evaluate("state.events.some(e=>e.type==='carrier'&&e.site===1)")
    page.evaluate('state.ready[1]=true')
    page.locator('#readyBtn').tap()
    page.evaluate("realTick(.05)")
    assert page.evaluate("""state.boarders.length===1&&state.site[0]===1&&
      state.phase==='action'&&!canRedeploy(0,'U01')&&state.hand.includes('U01')&&!state.captains.find(c=>c.id==='U01').live""")
    # With all elites recalled, the next tick ends the action even while the carrier is flying.
    round_before=page.evaluate('state.round')
    page.evaluate("realTick(.05)")
    assert page.evaluate("state.phase==='command'&&state.left===30&&canRedeploy(0,'U01')")
    assert page.evaluate('state.round')==round_before+1
    assert '커맨드' in page.locator('#phaseLabel').inner_text()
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
    page.wait_for_function('state.elapsed-state.voyages[0].at>1.25')
    page.evaluate('tick=()=>{};void 0')
    touch_hull()
    assert page.locator('[data-recruit]').is_visible()
    routes=page.locator('[data-mine]')
    def assigned():
        return [int(el.inner_text().replace('기','')) for el in routes.locator('[data-assigned]').all()]
    assert sorted(assigned())==[0,0,3]
    assert sum(b.get_attribute('aria-pressed')=='true' for b in routes.all())==1
    for b in routes.all():
        if b.get_attribute('aria-pressed')!='true':b.tap()
    assert assigned()==[1,1,1]
    page.locator('[data-mine="2"]').tap()
    loads=assigned()
    assert loads[2]==0 and abs(loads[0]-loads[1])==1
    page.locator('[data-mine="1"]').tap()
    assert assigned()==[3,0,0]
    page.locator('[data-mine="1"]').tap()
    page.locator('[data-mine="2"]').tap()
    assert assigned()==[1,1,1]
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
    # Deploy the unlocked token in the new command at the carrier's new berth.
    page.evaluate("tick=()=>{};state.corium[0]=2000;hidePanels()")
    def play_returned_token():
        page.locator('[data-slot="0"]').tap()
        assert token.get_attribute('data-waiting')=='false'
        assert token.locator('.handCost').inner_text()=='75'
        tile=page.evaluate('''() => border(state.site[0]).filter(t=>deploymentCell(0,t))
            .find(t=>{const p=worldPoint(t.x,t.y);return p.x>0&&p.x<W&&p.y>0&&p.y<H})''')
        assert tile, 'no visible base cell'
        drag([tile['x'],tile['y']])
        assert page.evaluate("state.captains.some(c=>c.live&&!c.side&&c.id==='U01')")
    play_returned_token()
    assert page.evaluate("state.corium[0]===1925")
    assert page.evaluate("recallRemaining(state.captains.find(c=>c.live&&!c.side&&c.id==='U01'))") == 2
    page.evaluate("commandStart();commandStart();hidePanels()")
    page.evaluate("""window.returning=state.captains.find(c=>c.live&&!c.side&&c.id==='U01');
      window.homeCell={x:returning.x,y:returning.y};
      const entry=neighbors(returning.x,returning.y).find(p=>valid(p.x,p.y)&&!isBaseCell(0,p)&&!state.captains.some(u=>u.live&&cellKey(u)===cellKey(p)));
      Object.assign(returning,entry);if(!entry||!planMove(returning,homeCell))throw Error('no route to berth');phaseAction()""")
    page.locator('[data-slot="0"]').tap()
    recall=page.locator('.eliteDock [data-recall=U01]')
    # The selected elite's open command panel tracks the real berth as it moves.
    assert recall.is_disabled()
    page.evaluate("realTick(.05)")
    assert recall.is_enabled()
    recall.tap()
    assert page.evaluate("state.phase==='action'&&!returning.live&&canRedeploy(0,'U01')")
    play_returned_token()
    assert page.evaluate("state.corium[0]===1850")
    # Give a single move through the command UI. The round advances exactly on arrival.
    page.evaluate("realTick(.05);state.ready[1]=true")
    round_before=page.evaluate('state.round')
    page.locator('[data-slot="0"]').tap()
    page.locator('[data-mode=move]').tap()
    point=page.evaluate("""() => [...movementRoutes(selection).values()].filter(r=>r.length===1)
      .map(r=>worldPoint(r[0].x,r[0].y)).find(p=>document.elementFromPoint(p.x,p.y)===c)""")
    assert point, 'no visible adjacent tile'
    page.touchscreen.tap(point['x'],point['y'])
    assert page.evaluate("state.captains.find(c=>c.live&&!c.side).route.length===1")
    page.locator('#readyBtn').tap()
    page.evaluate("realTick(.05);for(let i=0;i<9;i++)realTick(.05)")
    assert page.evaluate("state.phase==='action'")
    page.evaluate("realTick(.05)")
    assert page.evaluate("state.phase==='command'&&state.report.moved===1&&state.left===30")
    assert page.evaluate('state.round')==round_before+1


def check_combined_orders(page,capture):
    # Exercise the automatic move → attack transition and the separate tap hitboxes.
    page.evaluate("""hidePanels();commandStart();state.captains=[];state.troops=[];state.passiveCues=[];
      cam=defaultBattleCamera();state.site=[0,2];state.voyages=[null,null];
      window.lead=makeCaptain('U01',0,2,4);lead.mov=3;lead.rng=1;
      window.wing=makeCaptain('U02',0,1,5);window.foe=makeCaptain('B01',1,4,5);
      state.captains.push(lead,wing,foe);state.formationDirty=true;realTick(.05);updateHUD()""")
    def move():
        page.locator('[data-slot="0"]').tap()
        page.locator('[data-mode=move]').tap()
    def tile(x,y):
        pos=page.evaluate('xy=>worldPoint(...xy)',[x,y])
        page.touchscreen.tap(pos['x'],pos['y'])
    def command_marks():
        return page.evaluate("""() => {
          const drawn=[],paint=ctx.fillText;
          ctx.fillText=function(t,...args){if(['#9bf2cf','#ffbd66'].includes(this.fillStyle))drawn.push(t);return paint.call(this,t,...args)};
          try{TerritosWorld.render(ctx,W,H,state,stage,cam,state.elapsed,false)}finally{ctx.fillText=paint}
          return drawn.sort()
        }""")
    assert command_marks()==['!','!']
    move()
    assert page.evaluate("lead.teamBonus===FieldAbilities.settings(lead).perAlly&&state.passiveCues.some(q=>q.type==='cooperation'&&q.unit===lead)")
    def range_paint():
        return page.evaluate("""() => {
          const paint=ctx.stroke,colors=new Set();ctx.stroke=function(...args){colors.add(this.strokeStyle);return paint.apply(this,args)};
          try{TerritosWorld.render(ctx,W,H,state,stage,cam,state.elapsed,false)}finally{ctx.stroke=paint}
          return [...colors]
        }""")
    colors=' '.join(range_paint())
    assert '108, 194, 255' in colors and '255, 173, 105' not in colors,colors
    if capture:page.screenshot(path=str(capture/'choose-move.png'))
    tile(4,5)
    assert page.evaluate("lead.mode==='move'&&!lead.order&&!lead.route.length")
    tile(3,4)
    assert page.evaluate("lead.mode==='followup'&&lead.route.length===1&&popup===''")
    assert page.evaluate("attackDistance(lead.route[0],foe)===1&&dist(lead.route[0],foe)===2")
    colors=' '.join(range_paint())
    assert '255, 173, 105' in colors and '108, 194, 255' not in colors,colors
    if capture:page.screenshot(path=str(capture/'choose-attack.png'))
    tile(4,5)
    assert page.evaluate("lead.order.originalId===foe.id&&lead.order.to.x===foe.x&&lead.order.to.y===foe.y&&lead.route.length===1&&lead.route[0].x===3&&lead.route[0].y===4")
    assert command_marks()==['!','✓']
    if capture:page.screenshot(path=str(capture/'command-status.png'))
    for uid,x,y in [('U01',2,4),('B01',4,5)]:
        tile(x,y)
        assert page.evaluate('selection.id')==uid
        name=page.evaluate('selection.name')
        portrait=page.get_by_role('button',name=name+' 토큰 살펴보기')
        assert page.locator('.eliteDock [data-recall]').count()==int(uid=='U01')
        bounds=portrait.bounding_box()
        assert min(bounds['width'],bounds['height'])>=44
        page.evaluate("selection.curhp=123;selection.modifiers=[{source:'fixture',stat:'atk',flat:25}];updateHUD()")
        assert page.locator('[data-health]').inner_text().startswith('123 / ')
        portrait.tap()
        dialog=page.get_by_role('dialog')
        assert dialog.locator('.artifactRead h2').inner_text()==name
        assert dialog.locator('.tokenFront strong').count()==0
        assert dialog.locator('.tokenFront img').get_attribute('src').endswith('/'+uid+'.webp')
        assert page.evaluate("document.getElementById('app').inert")
        dialog.locator('#flipToken').tap()
        assert dialog.locator('.etchedID').inner_text()==uid
        for label,key in [('체력','hp'),('공격','atk')]:
            assert dialog.locator('.etchedStats span').filter(has_text=label).locator('b').inner_text()==str(page.evaluate('id=>unitById(id[0])[id[1]]',[uid,key]))
        dialog.locator('[data-skill=passive]').tap()
        assert dialog.locator('.passiveRow').count()>=1
        dialog.locator('#inspectClose').tap()
        assert portrait.evaluate('el=>el===document.activeElement')
        portrait.press('Enter')
        assert dialog.locator('.tokenFront').is_visible()
        page.keyboard.press('Escape')
        assert dialog.count()==0 and page.evaluate("popup==='captain'&&!$('app').inert&&selection.id")==uid
        assert page.locator('[data-mode=move]').is_enabled()==(uid=='U01')
        assert page.evaluate("lead.order.originalId===foe.id&&lead.order.to.x===foe.x&&lead.order.to.y===foe.y&&lead.route.length===1")
    # Count the marker and bar paints in a real frame for both fleets.
    assert page.evaluate("""() => {
      for(const side of [0,1])for(const chief of [true,false])spawnTrooper(side,chief);
      const bar=[],badge=[],origFill=ctx.fillRect,origStroke=ctx.stroke,origMove=ctx.moveTo;
      let first;
      ctx.fillRect=function(x,y,w,h){if(this.fillStyle==='#101b23')bar.push(x+w/2);return origFill.call(this,x,y,w,h)};
      ctx.moveTo=function(x,y){first=x;return origMove.call(this,x,y)};
      ctx.stroke=function(...args){if(this.strokeStyle==='#ffe1a0')badge.push(first);return origStroke.apply(this,args)};
      try{TerritosWorld.render(ctx,W,H,state,stage,cam,state.elapsed,false)}
      finally{ctx.fillRect=origFill;ctx.stroke=origStroke;ctx.moveTo=origMove}
      const e=viewEnv(),scale=e.scale*CombatArt.troopSize,expected=state.troops.map(t=>CombatArt.foot(e,t.x,t.y,t.lane).x);
      return bar.length===2&&badge.length===2&&[0,2].every(i=>badge.some(x=>Math.abs(x+2.6*scale-expected[i])<.1))
        &&[1,3].every(i=>bar.some(x=>Math.abs(x-expected[i])<.1));
    }""")

    point=page.evaluate("""() => {const e=viewEnv(),h=TerritosWorld.pose(e,0);return [h.x,h.y-12*e.scale]}""")
    page.touchscreen.tap(*point)
    page.locator('[data-carrier-page=up]').tap()
    for i in range(3):
        b=page.locator(f'[data-up="{i}"]')
        assert b.locator('span').inner_text()=='Lv.'+str(1+page.evaluate('i=>state.upgrades[0][i]',i))
    for i in [0,1]:
        b=page.locator(f'[data-up="{i}"]');before=page.evaluate('i=>[state.upgrades[0][i],state.corium[0],troopUpgradePrice(0,i)]',i)
        page.evaluate("state.corium[0]+=1000;syncCarrier()")
        b.tap()
        assert b.locator('span').inner_text()=='Lv.'+str(before[0]+2)
        assert page.evaluate('state.corium[0]')==before[1]+1000-before[2]
    capacity=page.locator('[data-up="2"]')
    assert capacity.locator('small').inner_text()=='3 → 5기'
    before=page.evaluate('[state.corium[0],activeTroops(0).length]')
    capacity.tap()
    assert capacity.locator('small').inner_text()=='5 → 7기'
    assert page.evaluate('[state.corium[0],activeTroops(0).length,troopCapacity(0)]')==[before[0]-150,before[1],5]

    # The render pass paints the real hauler's deposited value, then removes it.
    assert page.evaluate("""() => {
      const miner=state.troops.find(t=>!t.side);Object.assign(miner,{...border(0)[0],carry:10,mode:'back'});
      const funds=state.corium[0];troopStep(miner,.72,new Map());
      const original=ctx.fillText;
      function labels(age){
        const values=[];ctx.fillText=function(value,...args){values.push(value);return original.call(this,value,...args)};
        try{TerritosWorld.render(ctx,W,H,state,stage,cam,state.elapsed+age,false)}finally{ctx.fillText=original}
        return values;
      }
      return state.corium[0]===funds+10&&labels(.15).includes('+10')&&!labels(1).includes('+10');
    }""")

    page.evaluate('phaseAction()')
    assert command_marks()==[]

def check_registry_menu(page):
    # Inject only into this isolated browser page. Old profile data is read through the real loader.
    page.evaluate("""() => {
      for(const [id,prefix,released] of [['qa_delta','D',true],['qa_eclipse','E',false]]){
        const originals=FactionRegistry.roster('union').slice(0,9);
        const rows=originals.map((u,i)=>({...u,id:prefix+(11+i),faction:id}));
        UNITS.push(...rows);FactionRegistry.register({...FactionRegistry.get('union'),id,elites:rows.map(u=>u.id),released});
      }
      loadProfile(activeProfile);showMenu('deck');
    }""")
    assert page.locator('[data-f=qa_delta]').count()==1 and page.locator('[data-f=qa_eclipse]').count()==0
    page.evaluate("showMenu('shop')")
    assert page.locator('[data-pack=qa_delta]').count()==2 and page.locator('[data-pack=qa_eclipse]').count()==0

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('browser',choices=['chromium','webkit'])
    parser.add_argument('--source',default=str(ROOT/'dist'))
    parser.add_argument('--executable')
    parser.add_argument('--capture',type=Path)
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
            if args.capture:args.capture.mkdir(parents=True,exist_ok=True)
            play(page,width,height,args.capture)
            # Isolated mock packages reuse shipped images through the test browser's routing.
            page.route('**/tokens/D*.webp',lambda route:route.fulfill(body=(ROOT/'dist/territos/v17/tokens/U01.webp').read_bytes(),content_type='image/webp'))
            check_combined_orders(page,args.capture)
            check_registry_menu(page)
            assert not errors,errors
            print(args.browser, width, height, page.locator('.version').text_content(),
                  'allied/enemy command portrait inspection, front/back, return focus across phases, drag/cancel/drop, press/hold/release, cooldown, instant recall and redeploy in both phases, early action completion, sequential move/attack taps and colors, +2 carrier capacity, diagonal cooperation, centered foreman markers and normal trooper bars passed')
            browser.close()
    finally:
        if server:server.shutdown()

if __name__=='__main__':
    main()
