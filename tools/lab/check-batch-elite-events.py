"""Review the candidate in a disposable Three.js player. Never use this on a deploy tree."""
import json,sys,hashlib
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
site,out=map(lambda p:Path(p).resolve(),sys.argv[1:3])
out.mkdir(parents=True,exist_ok=True)
unit=sys.argv[3]
assert unit in {f"U{i:02d}" for i in range(1,21)}
assert site.name=="three-batch-review", "Candidate QA must use disposable player"
manifest=site/"assets/three/elite-glb-manifest.json"
cfg=json.loads(manifest.read_text())
glb=site/f"assets/three/elites/{unit}.glb"
sha=hashlib.sha256(glb.read_bytes()).hexdigest()
approved="--approved" in sys.argv[4:]
if approved and cfg.get("style")=="miniature-5":
    intake=Path(__file__).resolve().parents[2]/"source-assets/three/roster-v4/approvals.json"
    rig=next(m for m in json.loads(intake.read_text())["approved"] if m["id"]==unit)
    assert rig["sha256"]==sha and rig["bytes"]==glb.stat().st_size
    assert not cfg.get("reviewOnly")
else:
    rig=json.loads(glb.with_suffix(".json").read_text())
    assert rig["sha256"]==sha and rig["bones"]==15 and not rig["approved"] and not rig["deployed"]
if approved:
    entry=next(m for m in cfg["models"] if m["id"]==unit)
    assert entry["sha256"]==sha and entry["triangles"]==rig["triangles"] and entry["bones"]==15 and len(entry["clips"])==13
else:
    assert not any(m["id"]==unit for m in cfg["models"]), "Do not replace approved models"
    cfg["models"].append(dict(id=unit,file=f"elites/{unit}.glb",sha256=sha,height=1.05,headBone="head",triangles=rig["triangles"],bones=15,clips=[c["name"] for c in rig["clips"]],bytes=glb.stat().st_size,style="miniature-3.5"))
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
        }""".replace("U01",unit))
        pg.wait_for_function("CoriumThree.state().externalElites.U01?.status==='ready' && CoriumThree.actorInfo().filter(r=>r.id==='U01'&&r.external).length===2".replace("U01",unit),timeout=90000)
        data=pg.evaluate("""()=>{
          const [a,b]=state.captains;
          const paint=()=>{TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);return CoriumThree.actorInfo().filter(r=>r.id==='U01'&&r.external).sort((a,b)=>a.side-b.side).map(r=>r.motion)};
          const observations={idle:paint()};
          function requireMotion(n,side=0){const poses=paint();observations[n]=poses;if(poses[side]!==n)throw Error(n+': '+JSON.stringify(poses));}
          // A single move order must reach the cell and then engage the guard autonomously.
          if(!planMove(a,{x:3,y:3}))throw Error('Cannot schedule movement');
          const guardScheduled=planGuard(b);
          if(!guardScheduled)throw Error('Cannot schedule guard on unobstructed test field');
          phaseAction();
          // Before any tick can trigger an intercept or hit (higher-priority
          // motion), sample the actual scheduled guard command at phase entry.
          const phaseEntry=paint();
          if(phaseEntry[1]==='guard')observations.guard=phaseEntry;
          for(let i=0;i<190&&!observations.attack;i++){
            tick(BATTLE_STEP);
            const poses=paint();
            if(poses[0]==='walk')observations.walk=poses;
            if(poses[1]==='guard')observations.guard=poses;
            if(poses[0]==='attack')observations.attack=poses;
          }
          if(!observations.walk||!observations.attack)throw Error(JSON.stringify(observations));
          if(!observations.guard)throw Error('Scheduled guard missing at phase entry or during action: '+JSON.stringify({phaseEntry,observations,commands:b.commands,actionIndex:b.actionIndex}));
          const clear=(keepBeat=false)=>{state.elapsed+=1.5;state.phase='action';state.skillCues=[];state.castQueue=[];state.cooldowns={};for(const u of [a,b]){u.stepAt=null;if(!keepBeat||u!==a)u.strike=null;u.impact=null;u.entryAt=null;u.healedAt=null;u.commands=[];u.route=[];u.order=null;u.mode=null;}};
          const polished=[];
          // Four consecutive real impact cues per unit must use four distinct
          // authored variants and actual different bone rotations.
          for(let i=0;i<4;i++){
            clear(i>0);a.windup=null;animateStrike(a,b,false,null,'hit');requireMotion('attack');
            if(a.strike.beat!==i)throw Error('Wrong attack beat '+a.strike.beat);
            const r=CoriumThree.actorInfo().find(r=>r.id===a.id&&r.side===0),m=r.motionPolish;
            if(!m||m.revision!=='union-action-v1321'||m.phase!=='impact'||!m.variant||!m.signature.every(Number.isFinite)||Math.abs(m.groundCorrection)>.17001)throw Error('Motion polish '+JSON.stringify(r));
            polished.push(m);
          }
          if(new Set(polished.map(m=>m.variant)).size!==4||new Set(polished.map(m=>JSON.stringify(m.signature))).size!==4)throw Error('Repeated attack '+JSON.stringify(polished));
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
          state.captains=state.captains.filter(u=>u!==medic);paint();
          clear();a.entryAt=state.elapsed;requireMotion('deploy');
          // Controlled terminal snapshots: observe actual renderer lifetimes
          // independently of an entire match's damage and recall eligibility.
          clear();a.live=false;a.curhp=0;leaveBody(a,b);
          const permanent=state.boardSize===10;
          if(permanent){
            if(state.boarders.includes(a)||!state.fallen.some(f=>f.id===a.id&&f.side===a.side)||
                !TrooperCorps.fallen(a.side,a.id)||canRedeploy(a.side,a.id))
              throw Error('Lost elite must remain a casualty');
            requireMotion('death');
            state.elapsed+=1.5;
            if(paint().includes('death'))throw Error('Death animation persisted');
            state.captains=state.captains.filter(u=>u!==a);
            state.round++;
            if(canRedeploy(a.side,a.id))throw Error('Casualty became redeployable');
            // A surviving elite on the opposing side can still board by choice.
            Object.assign(b,border(state.site[b.side])[1]);state.phase='action';state.ready=[false,false];
            if(!withdrawElite(b.side,b))throw Error('Withdrawal command rejected');
            requireMotion('retreat');
          }else{
            if(a.disabledAt!==state.elapsed||!state.boarders.includes(a)||state.fallen.some(f=>f.id===a.id&&f.side===a.side))
              throw Error('Knocked out elite must board without leaving a body');
            observations.evacuation=paint();
            if(observations.evacuation[0]!=='retreat')throw Error('Automatic recall '+JSON.stringify(observations.evacuation));
            state.elapsed+=1.5;paint();
            state.captains=state.captains.filter(u=>u!==a);
            const cell=border(state.site[0])[1],r=makeCaptain('U01',0,cell.x,cell.y);
            state.captains.push(r);state.phase='action';state.ready=[false,false];
            if(!withdrawElite(0,r))throw Error('Withdrawal command rejected');requireMotion('retreat');
          }
          state.elapsed+=.65;if(CoriumThree.actorInfo().length===0)throw Error('Unexpected empty field');
          const after=paint();if(after.includes('retreat'))throw Error('Retired actor retained');
          return {observations,polished,after,boardSize:state.boardSize??8,field:CoriumThree.state(),scope:'actual guard sampled at phase entry before intercept/hit; actual commands and controlled prediction/deployment/terminal presentation cues; temporary C07 grant, roster restored'};
        }""".replace("U01",unit))
        pg.screenshot(path=str(out/f"{unit}-field-review.png"),timeout=120000)
        data.update(errors=errors,sha256=sha,approved=approved,deployed=False)
        (out/f"{unit}-field-events.json").write_text(json.dumps(data,ensure_ascii=False,indent=2))
        print("Field motions:",json.dumps(data["observations"],ensure_ascii=False),flush=True)
        assert not errors,errors
        terminal="death" if data["boardSize"]==10 else "evacuation"
        assert set(data["observations"])=={"idle","walk","guard","attack","hit","dodge","critical","cast","skill","heal","deploy",terminal,"retreat"}
        br.close()
finally:srv.shutdown()
