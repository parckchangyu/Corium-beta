from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import json, sys
site, out = [Path(arg).resolve() for arg in sys.argv[1:3]]
out.mkdir(parents=True, exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(site)))
Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    br=pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=br.new_page(viewport={'width':844,'height':390},device_scale_factor=1)
    calls=[];errors=[]
    pg.on('pageerror',lambda error:errors.append(str(error)))
    pg.on('request',lambda req:calls.append(req.url) if '.glb?' in req.url else None)
    pg.goto(f'http://127.0.0.1:{srv.server_port}/')
    pg.wait_for_function("CoriumThree.state().loadState==='ready'")
    pg.locator('#homeStart').click()
    if pg.locator('[data-stage="1"]').is_visible():pg.locator('[data-stage="1"]').click()
    pg.locator('#go').click()
    if pg.locator('#cinemaSkip').is_visible():pg.locator('#cinemaSkip').click()
    pg.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3")
    data=pg.evaluate("""()=>{
      state.obstacles=[];state.mines=[];state.troops=[];state.ready=[false,false];state.phase='command';state.site=[0,2];state.events=[];
      const a=makeCaptain('U01',0,2,3), b=makeCaptain('U01',1,4,3);
      state.captains=[a,b]; state.formationDirty=true;
      // Exercise the actual dock and accessible names in an isolated round,
      // without requesting a second model in this fallback-manifest check.
      const previous=state;
      try{
        state={...previous,teams:['union','union'],round:11,commanders:previous.commanders.map(r=>({...r,id:'U01'}))};
        const ally=makeCaptain('U01',0,2,3),enemy=makeCaptain('U01',1,3,3);
        state.captains=[ally,enemy];
        const center={x:2,y:4};
        if(!planAttack(enemy,ally,ally)||!CaptainOrders.issue(enemy,center))
          throw Error('Could not queue hidden orders');
        if(!planMove(ally,center))throw Error('Could not queue local move');
        if(FieldAbilities.playerSkill(1,enemy,ally,CoriumEnergy.skill(enemy)))throw Error('Manual active accepted');
        updateSlots();
        const panel=$('modal');
        $('left').querySelector('[data-enemy-slot="0"]').click();
        if(selection!==enemy||panel.querySelector('[data-health]')||!panel.querySelector('[data-battle-level]')?.textContent.startsWith('Lv. ')||!panel.querySelector('[data-ultimate]')||
           panel.querySelector('.orderStrip,[data-order],[data-skills],[data-mode][aria-pressed="true"],[data-status="QUEUED"],[data-status="queued"],[aria-label*="번째"],[aria-label*="예약"]'))
          throw Error('Enemy plan leaked through the dock');
        $('left').querySelector('[data-slot="0"]').click();
        const move=panel.querySelector('[data-mode="move"][aria-pressed="true"]');
        if(!move||!panel.querySelector('[data-energy-skill]')||panel.querySelector('[data-skills],[data-order]'))
          throw Error('Move reservation or automatic skill missing');
        if(planAttack(ally,{x:7,y:7})||ally.commands.join()!=='move')throw Error('Rejected attack erased move');
        if(!planAttack(ally,enemy,enemy)||ally.route.length||ally.commands.join()!=='attack')
          throw Error('Attack did not replace move');
        renderCaptain();
        const attack=panel.querySelector('[data-mode="attack"][aria-pressed="true"][aria-label^="공격 · 남은 타격 "]');
        if(!attack||attack.querySelector('span').textContent!=='공격'||attack.querySelector('em').textContent!==String(attackCount(ally))||panel.querySelectorAll('.orderStrip span').length!==1)throw Error('Expected one selected order');
        attack.click();
        if(ally.order||hasFieldOrder(ally)||panel.querySelector('[data-order],[data-mode][aria-pressed="true"]')||
           !$('toast').textContent.includes('공격 예약 취소'))throw Error('Stale attack after cancellation');
      }finally{hidePanels();state=previous;updateSlots()}
      const paint=()=>{TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);return CoriumThree.actorInfo().filter(r=>r.id==='U01').sort((a,b)=>a.side-b.side).map(r=>r.motion)};
      const observations={idle:paint()};
      if(!planMove(a,{x:3,y:3})||!planGuard(b))throw Error('Cannot schedule field commands');
      phaseAction();
      for(let i=0;i<190 && !observations.attack;i++){
        tick(BATTLE_STEP);
        const poses=paint();
        if(poses[0]==='walk')observations.walk=poses;
        if(poses[1]==='guard')observations.guard=poses;
        if(poses[0]==='attack')observations.attack=poses;
      }
      if(!observations.walk||!observations.attack||!observations.guard)throw Error(JSON.stringify(observations));
      state.elapsed+=.5;observations.settled=paint();
      animateStrike(b,a);observations.hit=paint();
      state.elapsed+=.5;
      if(!FieldAbilities.playerSkill(0,a,{x:a.x,y:a.y+1},'C09'))throw Error('C09 release');
      observations.dodge=paint(); observations.field=CoriumThree.state();observations.cue=state.skillCues.filter(q=>q.id==='C09').at(-1);
      if(observations.hit[0]!=='hit'||observations.dodge[0]!=='dodge'||observations.dodge[1]==='dodge'||observations.settled[0]!=='idle')throw Error(JSON.stringify(observations));
      return observations
    }""")
    pg.screenshot(path=str(out/'U01-field-combat.png'))
    # Exercise the live button after an enemy leaves its target cell.
    pg.evaluate("""()=>{
      Object.assign(state,{phase:'command',captains:[],troops:[],skillSides:[],cooldowns:{},castQueue:[],
        energyCombat:true,ready:[false,false],pause:false,events:[],tacticalStats:null});
      state.wallCells.clear();state.environment.rocks=[];
      const a=makeCaptain('U01',0,2,3),b=makeCaptain('U01',1,3,3);
      state.captains=[a,b];
      if(!planAttack(a,b,b)||!planGuard(b))throw Error('Pursuit setup');
      phaseAction();battleTick(BATTLE_STEP);b.x=4;
      showCaptain(a);
      const panel=$('modal'),keys=[...panel.querySelectorAll('.commandActions>button')].map(b=>
        b.dataset.mode||b.dataset.actionCommand||b.dataset.energySkill);
      if(keys.slice(2,8).join()!=='move,attack,guard,evade,pursue,PU01')throw Error('Action order '+keys);
      const cmd=k=>panel.querySelector('[data-action-command='+k+']');
      if(cmd('pursue').disabled||a.shotsFired!==1)throw Error('Missing pursuit target');
      const left=a.autoShotsLeft;
      cmd('pursue').click();
      if(a.chase786?.deployment!==b.deployment||a.autoShotsLeft!==left||cmd('evade').disabled||
        !cmd('pursue').disabled||cmd('pursue').querySelector('em').textContent!=='3')throw Error('Action cooldown');
      for(let i=0;i<15;i++){state.elapsed+=BATTLE_STEP;battleTick(BATTLE_STEP)}
      if(a.x!==3||attackDistance(a,b)!==1)throw Error('No pursuit step');
      hidePanels();
    }""")
    pg.evaluate("showMenu('skills')")
    pg.locator('.bookTabs [data-kind="active"]').click()
    pg.locator('[data-skill-key="active/PU01"]').first.click()
    pg.wait_for_function("document.querySelector('#skillFrame')?.contentWindow?.CoriumThree?.state().actors>=2")
    frame=pg.locator('#skillFrame').element_handle().content_frame()
    data['skillActors']=frame.evaluate("CoriumThree.actorInfo().map(a=>[a.id,a.signature])")
    assert any(a[0]=='U01' for a in data['skillActors']),data
    pg.screenshot(path=str(out/'U01-skill-book.png'))
    data.update(modelRequests=len(calls),errors=errors)
    assert len(calls)==1 and not errors,data
    (out/'U01-events.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
    print(data)
