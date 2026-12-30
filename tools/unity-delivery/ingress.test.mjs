import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {installIngress} from './ingress-adapter.mjs';

const source=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const runtime=['ingress.js','native-poses.js','unity-field.js'].map(source).join('\n;\n');
function setup(faction='union'){
  const cues=[],ink=[],port=[{wx:4.5,wy:10.7},{wx:4.5,wy:-1.7}];
  const sandbox={
    queueMicrotask(){},audio:(kind,u)=>cues.push([kind,u.deployment]),
    TerritosWorld:{pose:(_,side)=>port[side]},
    CombatArt:{position:u=>({...u,moving:true,progress:.42})}
  };
  sandbox.window=sandbox;
  runInNewContext(runtime,sandbox);
  const unit={id:'A12',side:0,deployment:12,faction,awaitLaunch:true,live:true,x:3,y:9,
    hp:90,curhp:90,deployedAt:18,entryAt:15,deploymentCost:140};
  const view={stageId:1,site:[0,2],phase:'command',boardSize:10,elapsed:18,round:2,
    captains:[unit],troops:[],teams:[faction,'union']};
  const e={stage:1,scale:1,point:(x,y)=>({x:440+(x-y)*42,y:225+(x+y-9)*23})};
  const draw=(...args)=>{assert.ok(args.every(Number.isFinite));ink.push(args)};
  const g={save(){},restore(){},scale:draw,translate:draw,ellipse:draw,lineTo:draw,moveTo:draw,
    beginPath(){},stroke(){},fill(){},fillRect:draw,createRadialGradient(...arg){
      draw(...arg);return {addColorStop(){}}}};
  function frame(air,visible=true){
    const i={};
    const list=sandbox.CoriumStage.poses(i,e,view,view.elapsed,air);
    if(visible)sandbox.CoriumIngress.draw(g,e,view,i);
    return {p:list[0],h:i.hud.get(view.captains[0]),list};
  }
  return {view,unit,port,e,sandbox,frame,cues,ink};
}

test('four real order paths animate once on the command clock with an independent HUD and landing sound',()=>{
  const signatures=new Set();
  for(const faction of ['union','black_comet','astra','monarch']){
    const {unit,view,frame,cues,ink,sandbox}=setup(faction);
    const before=JSON.stringify(view),start=frame(0);
    assert.equal(start.h.ingressAlpha,0);
    assert.equal(start.p.member,-1);
    assert.ok(start.p.ingress>0&&start.p.ingress<.01);
    assert.ok(start.p.lift>0||start.p.scale<.01);
    let last=start.p,played=false;
    for(let j=1;j<=32;j++){
      const {p,h}=frame(j*.05);
      if(j===7)signatures.add([p.lift,p.roll,p.yaw,p.shellRelease].join('/'));
      if(p.ingress>0){
        assert.ok(p.ingress>=last.ingress&&p.ingress<=1);
        assert.ok(p.shellRelease>=last.shellRelease&&p.shellRelease<=1);
      }else{
        if(!played)assert.ok(last.shellRelease>.95,faction+' transport still attached at idle');
        played=true;
      }
      if(played)assert.equal(p.ingress,-1);
      if(p.lift>.01)assert.equal(h.ingressAlpha,0);
      last=p;
    }
    assert.ok(played&&ink.length>30);
    assert.deepEqual(cues.filter(([name])=>name==='landing'),[['landing',12]]);
    const sound={union:'boarding',black_comet:'thrust',astra:'resonance',monarch:'docking'}[faction];
    assert.deepEqual(cues.filter(([name])=>name===sound),[[sound,12]]);
    assert.equal(JSON.stringify(view),before);
    assert.equal(sandbox.CoriumIngress.owns(view,unit),true);
    // Exactly what phaseAction does when both players press ready.
    delete unit.awaitLaunch;view.phase='action';unit.entryAt=view.elapsed;
    const {p,h}=frame(1.65);
    assert.deepEqual([p.x,p.y,p.lift,p.ingress,h.ingressAlpha],[3,9,0,-1,1]);
    assert.equal(cues.length,2);
  }
  assert.equal(signatures.size,4);
});

test('a quick ready vote, camera turns, moving carrier and fresh public DTO do not restart or bend a launch',()=>{
  const a=setup('black_comet'),b=setup('black_comet');
  a.frame(0);b.frame(0);
  a.view.captains=[{...a.unit,entryAt:a.view.elapsed,awaitLaunch:undefined}];
  a.view.phase='action';a.e.turn=1.56;a.port[0]={wx:11.2,wy:4.5};
  assert.deepEqual(JSON.parse(JSON.stringify(a.frame(.2).p)),JSON.parse(JSON.stringify(b.frame(.2).p)));
  const old=a.frame(.35).p;
  a.view.captains[0]={...a.unit,deployment:22};
  const next=a.frame(.4).p;
  assert.equal(next.serial,22);assert.ok(next.ingress<old.ingress);
  assert.equal(next.x,11.2);
});

test('no invisible loading, paused or background time counts against the deployment',()=>{
  const {sandbox,frame,view}=setup();
  const child={coriumExpected:7,coriumLoaded:6};
  sandbox.document={getElementById:()=>({contentWindow:child})};
  const first=frame(0,false).p;
  assert.equal(frame(.5).p.ingress,first.ingress);
  child.coriumLoaded=7;
  view.pause=true;assert.equal(frame(.8).p.ingress,first.ingress);
  view.pause=false;sandbox.document.hidden=true;assert.equal(frame(1.1).p.ingress,first.ingress);
  sandbox.document.hidden=false;assert.ok(frame(1.2).p.ingress>first.ingress);
  const slow=setup();
  slow.sandbox.document={getElementById:()=>({contentWindow:{coriumExpected:7,coriumLoaded:6}})};
  for(let j=0;j<40;j++)slow.frame(j*.1);
  assert.equal(slow.frame(4.1).p.ingress,-1);
});

test('impact, skill, movement and reduced motion immediately return control to the combat pose',()=>{
  for(const reason of ['impact','strike','windup','step','cast','skill','reduced']){
    const {view,unit,frame,e,cues}=setup('monarch');
    frame(0);frame(.13);
    if(reason==='step'){unit.stepAt=18;unit.sx=3;unit.sy=9;unit.x=4}
    else if(reason==='reduced')e.reduced=true;
    else if(reason==='cast')view.castQueue=[{unit}];
    else if(reason==='skill')view.skillCues=[{side:0,caster:12,phase:'release',at:18}];
    else unit[reason]={at:18,tx:4,ty:9};
    const {p,h}=frame(.18);
    assert.deepEqual([p.x,p.y,p.lift,p.ingress,h.ingressAlpha],[unit.x,9,0,-1,1]);
    assert.equal(cues.length,0);
    assert.equal(frame(.85).p.ingress,-1);
  }
});

test('a live-phase purchase plays, exhibitions and ordinary existing officers stay untouched',()=>{
  const {view,unit,frame}=setup();
  delete unit.awaitLaunch;delete unit.deploymentCost;
  assert.equal(frame(0).p.ingress,undefined);
  view.phase='action';unit.entryAt=18;unit.waitingRound=2;
  assert.ok(frame(.1).p.ingress>0);
  const exhibit=setup();exhibit.e.preview=true;
  assert.equal(exhibit.frame(.1).p.ingress,undefined);
});

test('public deployment serials stay independent across seats, including a reveal without cost information',()=>{
  const {view,unit,frame,cues}=setup('union');
  view.matchMode='friend';
  const enemy={...unit,side:1,y:0,hidden:true};
  delete enemy.deploymentCost;delete enemy.awaitLaunch;
  view.captains.push(enemy);
  assert.equal(frame(0).list[1].ingress,undefined);
  frame(.32);
  enemy.hidden=false;enemy.entryAt=view.elapsed;
  view.phase='action';view.castQueue=[null];view.skillCues=[null];
  const {list}=frame(.4);
  assert.ok(list[0].ingress>list[1].ingress&&list[1].ingress>0);
  for(let n=5;n<=22;n++)frame(n/10);
  assert.equal(cues.filter(([k])=>k==='landing').length,2);
});

test('binding chooses the same native rig score once, never overwrites confirmed hits or other serials',()=>{
  const files={
    'territos/v16/stage-view.js':'function drawNativeUnitHud(g,u,h,time,trooper,e){}',
    'territos/battle-v15.js':"if(e.kind==='landing'&&(!u.live||u.stepAt!=null||u.impact||u.strike))continue;",
    'unity-beta/battle.js':'if(camera?.authored&&!camera.unityActor){}'
  };
  const original={...files},writes=[];
  const install=()=>installIngress(k=>files[k],(k,v)=>{files[k]=v;writes.push(k)});
  install();
  const packed={...files};
  writes.length=0;install();
  assert.deepEqual(writes,[]);
  for(const key of Object.keys(files)){
    files[key]=original[key];writes.length=0;install();
    assert.deepEqual(writes,[key]);
    assert.deepEqual(files,packed);
  }
  const root={id:'B03',side:1,serial:2,member:-1,ingress:.5};
  const actor={id:root.id,side:1,serial:2,motion:'idle'};
  const other={...actor,serial:12};
  const data={camera:{poses:[root]},time:30,actors:[actor,other]};
  const bind=()=>runInNewContext(files['unity-beta/battle.js'],data);
  bind();
  assert.equal(actor.motion,'deploy');assert.equal(actor.motionAt,29.65);
  assert.equal(other.motion,'idle');
  actor.motion='hit';bind();assert.equal(actor.motion,'hit');
  actor.motion='deploy';root.ingress=-1;bind();assert.equal(actor.motion,'idle');
  let count=0;
  const context={paintDeployedHud:()=>count++};
  runInNewContext(files['territos/v16/stage-view.js'],context);
  for(const ingressAlpha of [0,.5,1]){
    context.drawNativeUnitHud({save(){},restore(){},globalAlpha:1},actor,{ingressAlpha},18,false,{});
  }
  assert.equal(count,2);
});

test('native squad centres separate once without displacing a matching enemy serial or changing the route',()=>{
  const files={
    'territos/v16/stage-view.js':'function drawNativeUnitHud(g,u,h,time,trooper,e){}',
    'territos/battle-v15.js':"if(e.kind==='landing'&&(!u.live||u.stepAt!=null||u.impact||u.strike))continue;",
    'unity-beta/battle.js':'if(camera?.authored&&!camera.unityActor){}'
  };
  installIngress(k=>files[k],(k,v)=>{files[k]=v});
  const anchor={id:'',side:1,serial:8,x:3,y:9,cx:3,cy:9,heading:47,step:.23};
  const enemy={...anchor,side:0},elite={...anchor,id:'U01'};
  const actors=[{...anchor},{...enemy},{...elite}];
  const camera={crewOffsets:[{side:1,serial:8,x:3.2,y:8.8}]};
  for(let i=0;i<2;i++)runInNewContext(files['unity-beta/battle.js'],{actors,camera});
  assert.deepEqual(actors,[{...anchor,x:3.2,y:8.8},enemy,elite]);
});
