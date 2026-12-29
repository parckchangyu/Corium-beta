// Identical fixed-tick scenarios against the actual composed player and AI.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {seeded} from '../../sim.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
const factions=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
const player=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
  'territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');

function runtime(worker){
  const el={classList:{add(){},remove(){}},style:{},getContext(){return {}},addEventListener(){}};
  const source=worker?read('campaign-study.js'):'function updateHUD(){}function renderMenu(){}function uiSound(){}\n'+player;
  return vm.runInNewContext('(function(){\n'+source+'\nreturn ('+exercise.toString()+')();\n})()',
    {self:{},window:{},document:{getElementById:()=>el},assert,seeded,performance:{now:()=>0},setTimeout(){}});
}

function exercise(){
  function field(id='U01',side=0,x=3,y=4){
    mute=true;Math.random=seeded(1756);stage=1;
    prefFaction='union';deck=SQUAD_STARTERS.union.slice();
    const launch=typeof startBase==='function'?startBase:start;
    launch({mode:'campaign',teams:['union','astra'],sites:[0,2],enemyDeck:SQUAD_STARTERS.astra.slice(),skillSides:[]});
    Object.assign(state,{phase:'command',energyCombat:true,captains:[],troops:[],mines:[],obstacles:[]});
    state.environment.rocks=[];state.wallCells=new Set();
    const add=(key,x,y,seat=1-side)=>{
      const unit=makeCaptain(key,seat,x,y);
      state.captains.push(unit);
      return unit;
    };
    const u=add(id,x,y,side);
    assert.ok(CoriumEnergy.enabled());
    const hold=(...args)=>{
      const v=add(...args);
      v.commands=['attack'];v.order={kind:'attack',to:{x:v.x,y:v.y-1},occupied:false};
      v.curhp=v.hp=10000;
      return v;
    };
    return {s:state,u,add,hold};
  }
  function run(n){
    for(let k=0;k<n;k++){
      state.elapsed+=BATTLE_STEP;
      battleTick(BATTLE_STEP);
    }
  }
  function idleAndMove(side){
    const {u,add}=field('U01',side);
    const enemy=add('A01',4,4);
    phaseAction();run(1);
    assert.ok(u.order.autoAdvance&&enemy.order.autoAdvance);
    assert.equal(u.commands.length,0);
    assert.equal(currentCommand(u),undefined);
    assert.ok(enemy.curhp<enemy.hp&&u.curhp<u.hp);
    const out=[u.curhp,enemy.curhp];
    {
      const {u,add}=field('U01',side);
      const enemy=add('A01',5,4);
      u.route=[{x:4,y:4}];u.commands=['move'];
      phaseAction();run(1);
      assert.equal(u.shotsFired,0);
      run(16);
      assert.ok(u.motion.arrived);
      assert.ok(u.order?.autoAdvance);
      assert.equal(u.commands.join(','),'move');
      assert.equal(u.x,4);assert.equal(u.y,4);
      assert.ok(enemy.curhp<enemy.hp);
      out.push(u.curhp,enemy.curhp);
    }
    return out;
  }
  function priorities(){
    for(const cmd of ['hold','guard','withdraw','miss']){
      const {u,add}=field();
      add('A01',4,4);
      if(cmd==='hold')assert.ok(planMove(u,tilePosition(u)))
      if(cmd==='withdraw')u.commands=['withdraw'];
      if(cmd==='guard')u.order={kind:'guard'};
      if(cmd==='miss')u.order={kind:'attack',to:{x:3,y:5},occupied:false,originalId:null};
      phaseAction();run(8);
      if(cmd==='hold'){assert.ok(u.order?.autoAdvance&&u.shotsFired>0);continue}
      assert.ok(!u.order?.autoAdvance,cmd);
      if(cmd==='miss')assert.equal(u.order.to.y,5);
      else assert.equal(u.shotsFired,0);
      if(cmd==='guard')assert.ok(u.intercepts>0);
    }
    {
      const {u,add}=field('U01',0,3,7);
      add('A01',3,6);
      phaseAction();run(1);
      assert.equal(u.order,null);
    }
    {
      const {u,add}=field();
      const v=add('A01',4,4);
      v.commands=['attack'];v.order={kind:'attack',to:{x:5,y:4},occupied:false};
      phaseAction();run(1);
      assert.ok(FieldAbilities.playerSkill(u.side,u,null,'C09'));
      assert.ok(u.motion.freeAimCancelled);
      const shots=u.shotsFired,position=cellKey(u);
      run(200);
      assert.equal(currentCommand(u),undefined);
      assert.equal(u.shotsFired,shots);
      assert.equal(cellKey(u),position);
      v.x=u.x+1;v.y=u.y;
      run(5);
      assert.ok(u.shotsFired>shots);
      assert.equal(cellKey(u),position);
    }
  }
  function sight(){
    for(const [id,x,y,expect] of [['U04',5,4,false],['U09',6,4,true],['U09',6,5,false],['U09',7,4,false]]){
      const {u,add}=field(id);
      add('A01',x,y);
      add('U02',4,4,0);
      phaseAction();run(1);
      assert.equal(!!u.order?.autoAdvance,expect,id+' '+x+','+y);
    }
  }
  function chain(id,reverse){
    const {s,u,add}=field(id);
    const first=add('A06',4,4),next=add('A07',3,5),last=add('A08',2,4);
    first.curhp=next.curhp=1;
    last.curhp=last.hp=10000;
    for(const v of [first,next,last]){v.commands=['attack'];v.order={kind:'attack',to:{x:v.x,y:v.y+1},occupied:false}}
    if(reverse)s.captains.reverse();
    phaseAction();run(1);
    assert.equal(first.live,false);
    assert.equal(next.live,true);
    assert.equal(u.shotsFired,1);
    const budget=attackCount(u);
    run(1);
    assert.equal(u.order.originalId,next.id);
    assert.equal(u.shotsFired,1);
    run(598);
    assert.equal(next.live,false);
    assert.ok(last.curhp<last.hp);
    assert.equal(u.shotsFired,budget);
    assert.equal(u.autoShotsLeft,0);
    assert.equal(u.order.remaining,0);
    assert.equal(currentCommand(u),undefined);
    assert.equal(u.commands.length,0);
    assert.equal(u.x,3);assert.equal(u.y,4);
    return [last.curhp,u.shotsFired];
  }
  function walk(){
    const {s,u,hold}=field('U01',0,1,4);
    const enemy=hold('A01',6,4);
    u.route=[{x:2,y:4},{x:3,y:4}];u.commands=['move'];
    const mov=FieldAbilities.stat(u,'mov');
    assert.equal(mov,u.route.length);
    phaseAction();
    const initial=attackCount(u),shots=[];
    for(let i=0;i<600;i++){
      const fired=u.shotsFired;
      run(1);
      if(u.shotsFired!==fired)shots.push(i);
      assert.equal(u.shotsFired+u.autoShotsLeft,initial);
      assert.equal(u.autoMoveLeft+(u.motion.autoSteps?.length||0),mov);
    }
    assert.ok(u.motion.arrived);
    assert.equal(u.motion.remaining,0);
    assert.equal(u.motion.actual.length,mov);
    assert.equal(u.motion.autoSteps.length,mov);
    assert.equal(u.autoMoveLeft,0);
    assert.equal(u.x,5);
    assert.equal(u.y,4);
    assert.ok(enemy.curhp<enemy.hp&&shots.length>1);
    assert.ok(shots.every((x,i)=>!i||x-shots[i-1]>=Math.floor(600/initial)));
    assert.equal(u.commands.join(','),'move');
    const result=[u.x,u.y,shots,enemy.curhp];
    commandStart();phaseAction();
    assert.equal(u.shotsFired,0);
    assert.equal(u.autoShotsLeft,attackCount(u));
    assert.equal(u.autoMoveLeft,mov);
    assert.equal(u.order,null);
    return result;
  }
  function approach(){
    // A wall on the direct approach and an allied body to the south.
    const {s,u,hold}=field('U01',0,2,4);
    s.wallCells.add(4*8+3);
    hold('U02',2,5,0);
    hold('A01',6,4);
    phaseAction();run(60);
    assert.equal(u.motion.autoSteps.length,2);
    assert.equal(u.motion.autoSteps[0].y,3);
    assert.equal(u.x,3);
    assert.equal(u.y,3);
    assert.equal(u.shotsFired,0);
    assert.equal(u.autoMoveLeft,0);
    // No further movement. A target entering range still starts an attack.
    const foe=s.captains.find(v=>v.side===1);
    foe.x=4;foe.y=3;
    run(1);
    assert.equal(u.shotsFired,1);
    assert.equal(u.order.originalId,foe.id);
    return [u.x,u.y,u.autoMoveLeft,foe.curhp];
  }
  function contest(reverse){
    const {s,u,add}=field('U01',0,3,4);
    const v=add('A01',5,4);
    if(reverse)s.captains.reverse();
    phaseAction();run(1);
    assert.equal(u.x,3);assert.equal(v.x,4);
    assert.equal(u.autoMoveLeft,FieldAbilities.stat(u,'mov'));
    assert.equal(v.autoMoveLeft,FieldAbilities.stat(v,'mov')-1);
    return [u.x,v.x,u.autoMoveLeft,v.autoMoveLeft];
  }
  function controls(){
    const {s,u,hold}=field();
    const v=hold('A01',5,4);
    phaseAction();
    const mov=u.autoMoveLeft;
    u.stunEnd=s.elapsed+1;
    run(10);
    assert.equal(u.autoMoveLeft,mov);
    v.x=4;
    run(5);
    assert.equal(u.shotsFired,0);
    u.activeEffects={bind:{until:s.elapsed+3}};
    run(10);
    assert.equal(u.shotsFired,1);
    v.x=5;
    run(30);
    assert.ok(!u.order);
    assert.equal(u.shotsFired,1);
    assert.equal(u.autoMoveLeft,mov);
    assert.equal(canPursue786(u),false);
    run(40);
    assert.equal(u.autoMoveLeft,mov);
    assert.equal(u.shotsFired,1);
    assert.equal(pursue786(u),true);
    run(12);
    assert.equal(u.autoMoveLeft,mov-1);
    assert.equal(u.shotsFired,2);
    assert.equal(u.autoShotsLeft,attackCount(u)-2);
    return [u.x,u.y,u.autoMoveLeft,u.autoShotsLeft,v.curhp];
  }
  function noRedirect(){
    const {u,hold}=field('U05');
    const a=hold('A06',4,4),b=hold('A07',3,5);
    a.curhp=1;
    u.order={kind:'attack',to:tilePosition(a),occupied:true,originalId:a.id,originalDeployment:a.deployment};
    phaseAction();run(600);
    assert.equal(a.live,false);
    assert.equal(b.curhp,b.hp);
    assert.equal(u.shotsFired,1);
    assert.equal(u.autoMoveLeft,FieldAbilities.stat(u,'mov'));
    assert.equal(u.order.to.x,4);
    assert.equal(u.order.to.y,4);
    assert.ok(!u.order.autoAdvance);
  }
  function empty(){
    const {u}=field();
    phaseAction();run(200);
    assert.equal(u.autoMoveLeft,FieldAbilities.stat(u,'mov'));
    assert.equal(u.autoShotsLeft,attackCount(u));
    assert.equal(u.order,null);
  }
  function campaign(){
    mute=true;Math.random=seeded(1756);stage=5;
    prefFaction='union';deck=SQUAD_STARTERS.union.slice();
    const launch=typeof startBase==='function'?startBase:start;
    launch({mode:'campaign',teams:['union','astra'],sites:[0,2],enemyDeck:SQUAD_STARTERS.astra.slice(),skillSides:[0,1]});
    // Let both actual planners deploy immediately, then run the whole combat
    // clock with AI dodges, movement casts, troopers and scenery enabled.
    state.corium=[3500,3500];
    const trace=[],movingShots=new Set(),approaches=new Set();
    assert.ok(CoriumEnergy.enabled());
    // Include reshuffled deployments, which change which side advances first.
    for(let round=0;round<12;round++){
      AIplan(0);AIplan(1);
      phaseAction();
      const units=state.captains.filter(u=>u.live).map(u=>({u,moves:u.autoMoveLeft,shots:u.autoShotsLeft}));
      for(let i=0;i<599;i++)battleStep(BATTLE_STEP);
      assert.equal(state.phase,'action');
      for(const {u,moves,shots} of units){
        const m=u.motion,steps=m.autoSteps?.length||0;
        assert.ok(steps<=moves&&u.autoMoveLeft>=0&&u.autoMoveLeft+steps<=moves);
        assert.ok(u.autoShotsLeft>=0&&u.shotsFired+u.autoShotsLeft<=shots);
        if(m.arrived&&u.shotsFired>0)movingShots.add(u.side);
        if(steps&&u.shotsFired>0)approaches.add(u.side);
        trace.push([round,u.side,u.id,m.actual.length,steps,u.shotsFired,u.curhp,u.energyPulse?.id]);
      }
      battleStep(BATTLE_STEP);
      assert.equal(state.phase,'command');
      for(const side of [0,1]){
        const pile=side?state.enemyLibrary:state.library,hand=side?state.enemyHand:state.hand;
        const live=state.captains.filter(u=>u.live&&u.side===side).map(u=>u.id);
        assert.deepEqual([...pile,...hand,...live].sort(),[...state.squadIds[side]].sort());
        trace.push([round,side,...pile,'/',...hand]);
      }
    }
    assert.equal(movingShots.size,2);
    assert.equal(approaches.size,2);
    assert.ok(trace.some(row=>row.length===8&&!row.includes('/')&&row.at(-1)));
    return trace;
  }
  function pursuit(){
    const trace=[];
    // A second target on the next square cannot steal the lock. Switching
    // from commanded fire also cannot reset the volley timer.
    for(const manual of [true,false]){
      const {s,u,hold}=field(),v=hold('A03',4,4);
      if(manual)assert.ok(planAttack(u,v,v));
      assert.equal(pursue786(u),false);
      phaseAction();run(1);
      assert.equal(u.shotsFired,1);
      const saved=u.autoShotsLeft,energy=u.energy,first=cellKey(u);
      const due=manual?u.tileNextAt:u.motion.nextShot;
      v.x=6;
      run(3);
      assert.equal(cellKey(u),first);
      assert.equal(u.shotsFired,1);
      s.orders400={U01:{focus:'elite',posture:'hold'}};
      assert.ok(pursue786(u));
      assert.equal(pursue786(u),false);
      assert.equal(u.motion.nextShot,due);
      assert.equal(u.autoShotsLeft,saved);
      assert.equal(pursuitLeft786(u),3);
      assert.equal(u.energy,energy);
      const other=hold('A01',3,5);
      other.motion=motionPlan(other);other.autoShotsLeft=0;
      run(75);
      assert.ok(u.shotsFired>1&&u.shotsFired+u.autoShotsLeft===attackCount(u));
      assert.equal(u.order.originalDeployment,v.deployment);
      assert.equal(other.curhp,other.hp);
      assert.equal(u.motion.autoSteps.length,2);
      assert.equal(u.autoMoveLeft,0);
      assert.equal(cellKey(u.post785),first);
      trace.push([u.shotsFired,u.x,u.y,v.curhp]);
      assert.ok(FieldAbilities.playerSkill(0,u,null,'C09'));
      assert.equal(u.chase786,null);
      assert.equal(pursuitLeft786(u),3);
      commandStart();
      assert.equal(cellKey(u),first);
      const replacement=makeCaptain(u.id,u.side,u.x,u.y);
      for(let i=2;i<=4;i++){
        s.round=i;assert.equal(pursuitLeft786(replacement),4-i);
      }
    }
    {
      const {s,u,hold}=field(),v=hold('A01',4,4);
      phaseAction();run(1);
      v.live=false;
      hold(v.id,4,4);
      assert.equal(pursue786(u),false);
      assert.equal(pursuitLeft786(u),0);
      assert.equal(u.chase786,null);
    }
    {
      const {s,u}=field();
      spawnTrooper(0);spawnTrooper(1);
      const [ally,foe]=s.troops;
      Object.assign(ally,{x:1,y:1,serial:7});
      Object.assign(foe,{x:4,y:4,serial:7,hp:9999});
      assert.ok(planAttack(u,foe,foe));phaseAction();run(1);
      assert.equal(pursuitTarget786(u),foe);
      foe.x=5;
      assert.ok(pursue786(u));
      assert.equal(resolveFoe786(u,u.chase786),foe);
    }
    return trace;
  }
  return {pursuit,idleAndMove,priorities,sight,chain,walk,approach,contest,controls,noRedirect,empty,campaign};
}

const engines=[runtime(false),runtime(true)];
test('Free fire uses actual movement arrival and keeps the one-command queue intact',()=>{
  for(const side of [0,1])assert.equal(...engines.map(e=>JSON.stringify(e.idleAndMove(side))));
});
test('Placement here, overwatch, boarding, missed predictions, manual dodge and home berth preserve intent',()=>{
  for(const e of engines)e.priorities();
});
test('Free fire obeys the existing sight and orthogonal sniper footprint',()=>{
  for(const e of engines)e.sight();
});
test('Multiple kills chain inside the original budget; assault pursuit keeps the next shot',()=>{
  for(const id of ['U01','U05']){
    const out=engines.flatMap(e=>[false,true].map(reverse=>JSON.stringify(e.chain(id,reverse))));
    assert.equal(new Set(out).size,1);
  }
});

test('A full move leaves a fresh action movement stat and a single attack budget, refreshed next phase',()=>{
  assert.equal(...engines.map(e=>JSON.stringify(e.walk())));
});
test('Approaches use legal orthogonal steps and never exceed the movement stat',()=>{
  assert.equal(...engines.map(e=>JSON.stringify(e.approach())));
  for(const e of engines)e.empty();
});
test('The faster contender takes a contested cell without spending the loser’s movement',()=>{
  const out=engines.flatMap(e=>[false,true].map(reverse=>JSON.stringify(e.contest(reverse))));
  assert.equal(new Set(out).size,1);
});
test('Stun prevents both actions, bind only walking, and a resumed lock cannot bank a burst',()=>{
  assert.equal(...engines.map(e=>JSON.stringify(e.controls())));
});
test('A commanded tile stays fixed after a kill even for assault units',()=>{
  for(const e of engines)e.noRedirect();
});
test('Live AI in both seats moves, approaches and engages under identical player and study clocks',()=>{
  assert.equal(...engines.map(e=>JSON.stringify(e.campaign())));
});

test('Manual pursuit shares ammo, pace and regroup point across player and worker, tracks one deployment and respects cooldowns',()=>{
  assert.equal(...engines.map(e=>JSON.stringify(e.pursuit())));
});
