"""Review the candidate in a disposable Three.js player. Never use this on a deploy tree."""
import json,sys,hashlib
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
site,out=map(lambda p:Path(p).resolve(),sys.argv[1:3])
out.mkdir(parents=True,exist_ok=True)
approved="--approved" in sys.argv[3:]
assert site.name==("three-player" if approved else "three-u01-review"), "Use the correct review or release directory"
manifest=site/"assets/three/elite-glb-manifest.json"
cfg=json.loads(manifest.read_text())
glb=site/"assets/three/elites/U01.glb"
sha=hashlib.sha256(glb.read_bytes()).hexdigest()
if approved:
    model=next(m for m in cfg["models"] if m["id"]=="U01")
    assert sha==model["sha256"]=="b39e6c6e21cdf14788c37d2c88b983936afd9ea6ac36e0131b795bfc834ddf92"
    assert model["bones"]==15 and len(model["clips"])==13 and model["triangles"]==19826
else:
    assert cfg["models"]==[], "Do not replace approved assets in review"
    rig=json.loads(glb.with_suffix(".json").read_text())
    assert rig["sha256"]==sha and rig["bones"]==15 and not rig["approved"] and not rig["deployed"]
    cfg["models"]=[dict(id="U01",file="elites/U01.glb",sha256=sha,height=1.05,headBone="head",triangles=rig["triangles"],bones=15,clips=[c["name"] for c in rig["clips"]],bytes=glb.stat().st_size,style="miniature-3.5")]
    manifest.write_text(json.dumps(cfg))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(site)))
Thread(target=srv.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        br=pw.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        pg=br.new_page(viewport={"width":844,"height":390},device_scale_factor=1,has_touch=approved,is_mobile=approved)
        errors=[];pg.on("pageerror",lambda e:errors.append(str(e)))
        pg.goto(f"http://127.0.0.1:{srv.server_port}/")
        pg.wait_for_function("CoriumThree.state().loadState==='ready'")
        pg.locator("#homeStart").click()
        if pg.locator('[data-stage="1"]').is_visible():pg.locator('[data-stage="1"]').click()
        pg.locator("#go").click()
        if pg.locator("#cinemaSkip").is_visible():pg.locator("#cinemaSkip").click()
        pg.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3")
        pg.evaluate("""()=>{
          state.obstacles=[];state.mines=[];state.troops=[];state.ready=[false,false];state.phase='command';state.site=[0,2];state.events=[];
          const a=makeCaptain('U01',0,2,3), b=makeCaptain('U01',1,4,3);
          state.captains=[a,b];state.formationDirty=true;
          TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);
        }""")
        pg.wait_for_function("CoriumThree.state().externalElites.U01?.status==='ready' && CoriumThree.actorInfo().filter(r=>r.id==='U01'&&r.external).length===2",timeout=90000)
        data=pg.evaluate("""()=>{
          const [a,b]=state.captains;
          const paint=()=>{TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);return CoriumThree.actorInfo().filter(r=>r.id==='U01'&&r.external).sort((a,b)=>a.side-b.side).map(r=>r.motion)};
          const observations={idle:paint()};
          function requireMotion(n,side=0){const poses=paint();observations[n]=poses;if(poses[side]!==n)throw Error(n+': '+JSON.stringify(poses));}
          // A single move order must reach the cell and then engage the guard autonomously.
          if(!planMove(a,{x:3,y:3})||!planGuard(b))throw Error('Cannot schedule commands');
          phaseAction();
          for(let i=0;i<190&&!observations.attack;i++){
            tick(BATTLE_STEP);
            const poses=paint();
            if(poses[0]==='walk')observations.walk=poses;
            if(poses[1]==='guard')observations.guard=poses;
            if(poses[0]==='attack')observations.attack=poses;
          }
          if(!observations.walk||!observations.attack||!observations.guard)throw Error(JSON.stringify(observations));
          const clear=()=>{state.elapsed+=1.5;state.phase='action';state.skillCues=[];state.castQueue=[];state.cooldowns={};for(const u of [a,b]){u.stepAt=null;u.strike=null;u.impact=null;u.entryAt=null;u.healedAt=null;u.commands=[];u.route=[];u.order=null;u.mode=null;}};
          clear();animateStrike(b,a);requireMotion('hit');
          clear();if(!FieldAbilities.playerSkill(0,a,{x:a.x,y:a.y+1},'C09'))throw Error('C09');requireMotion('dodge');
          clear();state.economy.tactics.predicted=2;animateStrike(a,b,false,null,'predicted');requireMotion('critical');
          // Give this disposable actor one automatic cast, without changing the roster.
          clear();const originalSkills=a.activeSkills;
          Object.assign(a,{x:3,y:3,activeSkills:['C09','C07'],energy:100});
          Object.assign(b,{x:4,y:3});
          try{
            if(CoriumEnergy.skill(a)!=='C07'||!CoriumEnergy.attempt(a))throw Error('C07 fixture cast '+JSON.stringify(FieldAbilities.status(a,'C07')));
            requireMotion('cast');
            state.elapsed+=.26;FieldAbilities.flush([]);requireMotion('skill');
          }finally{a.activeSkills=originalSkills;}
          clear();a.curhp=a.hp*.4;const spec=FactionRegistry.roster('astra').find(u=>u.activeSkills?.includes('PA17'));
          if(!spec)throw Error('No Astra healer');
          const medic=makeCaptain(spec.id,0,a.x,a.y-1);state.captains.push(medic);
          medic.energy=100;
          if(CoriumEnergy.skill(medic)!=='PA17'||!CoriumEnergy.attempt(medic))throw Error('PA17');
          state.elapsed+=.26;FieldAbilities.flush([]);
          if(!(a.curhp>a.hp*.4))throw Error('PA17 did not heal');
          requireMotion('heal');
          clear();a.entryAt=state.elapsed;requireMotion('deploy');
          // Controlled terminal snapshots: observe actual renderer lifetimes
          // independently of an entire match's damage and recall eligibility.
          clear();a.live=false;a.curhp=0;leaveBody(a,b);
          if(a.disabledAt!==state.elapsed||!state.boarders.includes(a)||state.fallen.some(f=>f.id===a.id&&f.side===a.side))
            throw Error('Knocked out elite must board without leaving a body');
          observations.evacuation=paint();
          if(observations.evacuation[0]!=='retreat')throw Error('Automatic recall '+JSON.stringify(observations.evacuation));
          state.elapsed+=1.5;paint();
          state.captains=state.captains.filter(u=>u!==a);
          const cell=border(state.site[0])[1],r=makeCaptain('U01',0,cell.x,cell.y);
          state.captains.push(r);state.phase='action';state.ready=[false,false];
          if(!withdrawElite(0,r))throw Error('Withdrawal command rejected');requireMotion('retreat');
          state.elapsed+=.65;if(CoriumThree.actorInfo().length===0)throw Error('Unexpected empty field');
          const after=paint();if(after.includes('retreat'))throw Error('Retired actor retained');
          return {observations,after,field:CoriumThree.state(),scope:'actual commands and controlled prediction/deployment/evacuation presentation cues; temporary C07 grant to test generic cast/skill on U01, roster restored'};
        }""")
        pg.screenshot(path=str(out/"U01-field-review.png"))
        data.update(errors=errors,sha256=sha,approved=approved,deployed=False)
        (out/"U01-field-events.json").write_text(json.dumps(data,ensure_ascii=False,indent=2))
        print("Field motions:",json.dumps(data["observations"],ensure_ascii=False),flush=True)
        pg.evaluate("showMenu('skills')")
        pg.locator('.bookTabs [data-kind="active"]').click()
        pg.locator('[data-skill-key="active/PU01"]').first.click()
        try:
            pg.wait_for_function("""()=>{
              const t=document.querySelector('#skillFrame')?.contentWindow?.CoriumThree;
              return t&&(t.actorInfo().some(a=>a.id==='U01'&&a.external)||t.state().externalElites?.U01?.status==='failed'||t.state().mode==='failed');
            }""",timeout=45000)
        finally:
            pg.screenshot(path=str(out/"U01-skill-book-review.png"))
            frame=pg.locator("#skillFrame").element_handle().content_frame()
            if frame:
                diag=frame.evaluate("({state:globalThis.CoriumThree?.state(),actors:globalThis.CoriumThree?.actorInfo(),cache:!!parent.coriumModelDownloads})")
                (out/"U01-skill-book-diagnostics.json").write_text(json.dumps(diag,ensure_ascii=False,indent=2))
                print("Skill frame:",json.dumps(diag,ensure_ascii=False),flush=True)
        assert frame and frame.evaluate("CoriumThree.actorInfo().some(a=>a.id==='U01'&&a.external)"), "External U01 skill preview did not promote"
        data["skillActors"]=frame.evaluate("CoriumThree.actorInfo().map(a=>[a.id,a.sourceSha256,a.motion])")
        pg.screenshot(path=str(out/"U01-skill-book-review.png"))
        data.update(errors=errors,sha256=sha,approved=approved,deployed=False)
        (out/"U01-field-events.json").write_text(json.dumps(data,ensure_ascii=False,indent=2))
        print(json.dumps(data,ensure_ascii=False))
        assert not errors,errors
        br.close()
finally:srv.shutdown()
