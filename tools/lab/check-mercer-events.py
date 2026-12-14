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
      const paint=()=>{TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);return CoriumThree.actorInfo().filter(r=>r.id==='U01').sort((a,b)=>a.side-b.side).map(r=>r.motion)};
      const observations={idle:paint()};
      if(!planMove(a,{x:3,y:3})||!planAttack(a,b,b)||!planGuard(b))throw Error('Cannot schedule field commands');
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
    pg.evaluate("showMenu('skills')")
    pg.locator('.bookTabs [data-kind="active"]').click()
    pg.locator('[data-skill-key="active/C09"]').first.click()
    pg.wait_for_function("document.querySelector('#skillFrame')?.contentWindow?.CoriumThree?.state().actors>=2")
    frame=pg.locator('#skillFrame').element_handle().content_frame()
    data['skillActors']=frame.evaluate("CoriumThree.actorInfo().map(a=>[a.id,a.signature])")
    assert any(a[0]=='U01' for a in data['skillActors']),data
    pg.screenshot(path=str(out/'U01-skill-book.png'))
    data.update(modelRequests=len(calls),errors=errors)
    assert len(calls)==1 and not errors,data
    (out/'U01-events.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
    print(data)
