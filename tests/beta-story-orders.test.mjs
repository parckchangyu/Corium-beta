import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function setup(stage,round=1){
  const state={captains:[],troops:[],round,stageId:stage,environment:{kind:['none','rockfall','vein','pulse'][Math.floor((stage-1)/5)],rules:{period:3}},
    mineSelection:[[],[false,true,false]],mineFaces:[[{x:0}],[{x:1}],[{x:2}]]};
  const script=readFileSync(new URL('../tools/lab/beta/story-orders.js',import.meta.url),'utf8');
  const rules=runInNewContext(script+';StoryOrders',{state,campaignSeat:side=>side===1&&!state.duel,missionNumber:n=>(n-1)%5+1,
    attackDistance:(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)),
    baseImmune:t=>!!t.docked,inHomeBerth:u=>!!u.docked,
    activeTroops:side=>state.troops.filter(t=>t.side===side&&t.hp>0),
    setMineRoute:(side,i,on)=>{state.mineSelection[side][i]=on},
    RegionEnvironment:{inside:t=>t.x===0}});
  const plan=(mode='contest',distance=1)=>({mode,target:2,profile:rules.profile({level:[1,3,5,7,10][(stage-1)%5]}),
    route:[0,1,2].map(i=>({i,distance:i===0?2:distance,blocked:false}))});
  return {state,rules,plan};
}
test('campaign restarts in every region and leaves duel and repeatable policies alone',()=>{
  for(let offset=0;offset<20;offset+=5){
    const {state,rules,plan}=setup(offset+1);
    const base={level:7,crew:8,escorts:2};
    assert.equal(plan().profile.escorts,0);
    state.round=5;
    assert.equal(plan().profile.escorts,1);
    assert.equal(rules.orders(plan('gather')).route[0].i,1);
    state.rival={picks:[0,1,2]};
    assert.equal(rules.profile(base),base);
    delete state.rival;state.duel=true;
    assert.equal(rules.profile(base),base);
    const duel=plan();
    assert.equal(rules.forUnit(duel,0),duel);
  }
});
test('reinforcements and route reviews respect the actual mine trip',()=>{
  for(let offset=0;offset<20;offset+=5){
    for(const [m,second,near,far] of [[3,9,16,28],[4,offset?5:8,12,24],[5,offset?2:3,8,20]]){
      const {state,rules,plan}=setup(offset+m,second-1);
      assert.equal(plan().profile.escorts,1);
      state.round++;
      assert.equal(plan().profile.escorts,2);
      for(const [d,when] of [[1,near],[3,far]]){
        state.round=when-1;assert.equal(rules.canReroute(plan('contest',d)),false);
        state.round++;assert.equal(rules.canReroute(plan('contest',d)),true);
      }
    }
  }
});
test('regional objectives follow announced hazards and observable routes',()=>{
  const coast=setup(3);
  assert.equal(coast.rules.orders(coast.plan()).target,0);
  const quarry=setup(8,3),rock=quarry.plan();rock.route[0].blocked=true;
  assert.equal(quarry.rules.orders(rock).target,1);
  const grove=setup(15,2);Object.assign(grove.state.environment,{current:0,next:1});
  assert.equal(grove.rules.orders(grove.plan()).target,0);
  grove.state.round++;
  assert.equal(grove.rules.orders(grove.plan()).target,1);
  const core=setup(19,3);core.state.environment.warning={};
  assert.equal(core.rules.orders(core.plan()).target,1);
});
test('final mission flank leaves one escort, and never overrides defense or banking',()=>{
  for(const [stage,first] of [[5,7],[10,9],[15,10],[20,7]]){
    const {state,plan,rules}=setup(stage);
    for(const delta of [-1,0,1,2,5,6,7]){
      state.round=first+delta;
      const original=plan();
      assert.equal(rules.forUnit(original,0).mode,[0,1,6,7].includes(delta)?'raid':'contest');
      assert.equal(rules.forUnit(original,1).mode,'contest');
      for(const mode of ['defend','bank'])assert.equal(rules.forUnit(plan(mode),0).mode,mode);
    }
  }
});
test('idle pressure ends on field deployment and the fourth miner is paid for only on short routes',()=>{
  for(const [stage,at] of [[1,10],[2,7]]){
    const {state,rules,plan}=setup(stage,at-1);
    assert.equal(rules.orders(plan('gather')).mode,'gather');
    state.round++;
    assert.equal(rules.orders(plan('gather')).mode,'raid');
    state.round=at+3;
    assert.equal(rules.orders(plan('gather')).profile.escorts,1);
    state.round++;
    assert.equal(rules.orders(plan('gather')).profile.escorts,2);
    state.captains.push({side:0,live:true});
    assert.equal(rules.orders(plan('gather')).profile.escorts,1);
    assert.equal(rules.orders(plan('gather')).mode,'gather');
  }
  const coast=setup(4,25);
  assert.equal(coast.rules.orders(coast.plan()).profile.crew,3);
  for(const [stage,at] of [[5,15],[9,15],[10,11],[14,15],[15,11],[19,15],[20,11]]){
    const {state,rules,plan}=setup(stage,at-1);
    assert.equal(rules.orders(plan()).profile.crew,3);
    state.round++;
    assert.equal(rules.orders(plan()).profile.crew,4);
    assert.equal(rules.orders(plan('contest',3)).profile.crew,3);
  }
});
test('all 20 stages show distinct tactical cues and correctly announce flank timing',()=>{
  const src=p=>readFileSync(new URL(p,import.meta.url),'utf8');
  const ctx={stage:0,regionBrief:zone=>zone.rule};
  const brief=runInNewContext(src('../dist/territos/v17/season.js')+'\n'+src('../tools/lab/beta/operations.js')+
    '\n;()=>storyBrief(sectorFor(stage))',ctx);
  const cues=new Set();
  for(let n=1;n<=20;n++){
    ctx.stage=n;
    const cue=brief().replace(/<span aria-hidden="true">[^<]*<\/span>/g,'').replace(/<[^>]*>/g,'');
    assert.ok(cue&&!/undefined|합류|단계/.test(cue));
    cues.add(cue);
    if(n%5===2)assert.match(cue,/7라운드.*중앙/);
    if(n%5===0){
      const {rules,state,plan}=setup(n);
      while(state.round<=50&&rules.forUnit(plan(),0).mode!=='raid')state.round++;
      assert.ok(cue.startsWith(state.round+'라운드부터'));
    }
  }
  assert.equal(cues.size,20);
});
test('respond to visible miners only, keep local supply and forget a stale push',()=>{
  const {state,plan,rules}=setup(5,4);
  const miner={side:0,hp:35,mine:0,mode:'mining'};
  state.troops=[miner,{...miner,mode:'to'},{...miner,hp:0},{...miner,mine:1},{...miner,side:1}];
  assert.equal(rules.orders(plan()).pressure,undefined);
  state.troops[1].mode='mining';
  const response=rules.orders(plan());
  assert.ok(response.pressure&&response.central);
  assert.equal(response.profile.crew,6);
  assert.equal(response.profile.escorts,3);
  assert.deepEqual(state.mineSelection[1],[true,true,false]);
  assert.equal(rules.canReroute(response),false);
  state.troops=[];
  state.round=8;
  assert.equal(rules.orders(plan()).pressure,true);
  state.round=9;
  assert.equal(rules.orders(plan()).pressure,undefined);
});
test('central reaction respects difficulty, blocked cells, home defense and arena',()=>{
  for(const [stage,round] of [[1,6],[2,6],[3,6],[4,8],[5,4]]){
    const {state,plan,rules}=setup(stage,round);
    state.troops=[1,2].map(()=>({side:0,hp:35,mine:0,mode:'mining'}));
    for(const mode of ['defend','bank'])assert.equal(rules.orders(plan(mode)).pressure,undefined);
    state.rival={};
    assert.equal(rules.orders(plan()).pressure,undefined);
    state.rival=null;
    const held=plan();held.route[0].blocked=true;
    assert.equal(rules.orders(held).central,undefined);
    state.round=round-1;
    assert.equal(rules.orders(plan()).central,undefined);
    state.round=round;
    const ordered=rules.orders(plan());
    assert.equal(!!ordered.pressure,stage>1);
    assert.equal(!!ordered.central,stage>=4);
    assert.equal(ordered.profile.crew,Math.max(3,stage+1));
    assert.equal(rules.orders(plan('raid')).mode,'raid');
  }
});

test('mission 2 contests visible unescorted convoys and pays for reinforcements only after expansion',()=>{
  for(const stage of [2,7,12,17]){
    const {state,plan,rules}=setup(stage,2);
    state.mineFaces=[[{x:3,y:3}],[{x:1,y:6}],[{x:6,y:1}]];
    state.troops=Array.from({length:5},(_,i)=>({side:0,hp:35,x:1,y:6,mode:'back',docked:i>1}));
    const order=()=>rules.orders(plan('gather'));
    assert.equal(order().mode,'gather');
    state.round=3;
    assert.equal(order().target,1);
    assert.equal(order().profile.escorts,stage===17?0:1);
    state.round=5;
    const rally=order();
    assert.ok(rally.pressure&&rally.intercept);
    assert.equal(rally.profile.escorts,2);
    state.troops.pop();
    assert.equal(order().profile.escorts,1);
    state.troops[0].docked=true;
    assert.equal(order().mode,'gather');
    state.troops[0].docked=false;
    state.captains.push({side:0,live:true,x:3,y:5});
    assert.equal(order().mode,'gather');
    state.captains[0].x=7;
    assert.equal(order().mode,'contest');
    assert.equal(order().profile.escorts,1);
    for(const mode of ['defend','raid','bank'])assert.equal(rules.orders(plan(mode)).mode,mode);
    const blocked=plan('gather');blocked.route[1].blocked=true;
    assert.equal(rules.orders(blocked).intercept,undefined);
    state.rival={};
    assert.equal(order().mode,'gather');
  }
});

test('deployment in the berth does not protect exposed routes or stop mission 2 raids',()=>{
  for(const id of [2,7,12,17]){
    const {state,rules,plan}=setup(id,5);
    state.mineFaces=[[{x:3,y:3},{x:3,y:5}],[{x:1,y:1}],[{x:6,y:6}]];
    state.troops=Array.from({length:5},()=>({side:0,hp:35,x:3,y:3,mode:'back'}));
    const guard={side:0,live:true,docked:true,x:7,y:3};
    state.captains=[guard,{...guard,side:1,docked:false},{...guard,live:false,docked:false}];
    const order=()=>rules.orders(plan('gather'));
    assert.equal(order().profile.escorts,2);
    guard.docked=false; // In the field but still too far from the convoy.
    assert.equal(order().profile.escorts,2);
    Object.assign(guard,{x:3,y:6}); // Covers the second face of the same mine.
    assert.equal(order().profile.escorts,1);
    assert.equal(order().intercept,undefined);
    Object.assign(guard,{docked:true,x:7,y:3});
    state.troops=[];state.round=6;
    assert.equal(order().mode,'gather');
    state.round=7;
    assert.equal(order().mode,'raid');
    state.round=11;
    assert.equal(order().profile.escorts,2);
    guard.docked=false;
    assert.equal(order().mode,'gather');
    assert.equal(order().profile.escorts,1);
    guard.live=false;
    assert.equal(order().mode,'raid');
    state.rival={};
    assert.equal(order().mode,'gather');
    const intro=setup(id-1,14);
    intro.state.captains=[{side:0,live:true,docked:true}];
    assert.equal(intro.rules.orders(intro.plan('gather')).mode,'gather');
  }
});

test('mission 2 flanks an exposed central crossing only while a convoy is visible',()=>{
  for(const stage of [2,7,12,17]){
    const {state,rules,plan}=setup(stage,6);
    state.mineFaces=[[{x:3,y:3},{x:3,y:5}],[{x:1,y:1}],[{x:6,y:6}]];
    const guard={side:0,live:true,x:3,y:1};
    const crew=[3,5].map(y=>({side:0,hp:35,mode:'back',x:3,y}));
    // Neither queued movement nor a private route selection is observable.
    Object.defineProperty(guard,'route',{get(){throw Error('read player order')}});
    Object.defineProperty(state.mineSelection,0,{get(){throw Error('read player assignment')}});
    state.captains=[guard];
    state.troops=crew;
    const order=(mode='gather')=>rules.orders(plan(mode));
    assert.equal(order().mode,'gather');
    state.round=7;
    assert.equal(order().mode,'raid');
    assert.equal(order().profile.escorts,1);
    for(const mode of ['bank','defend'])assert.equal(order(mode).mode,mode);
    state.round=11;
    assert.equal(order().profile.escorts,2);
    for(const y of [2,6]){
      guard.y=y;
      assert.equal(order().mode,'gather','escort on either face screens the crossing');
      assert.equal(order().profile.escorts,1);
    }
    guard.y=1;
    for(const change of [{side:1},{hp:0},{docked:true},{x:1,y:1}]){
      state.troops=[crew[0],{...crew[1],...change}];
      assert.equal(order().mode,'gather');
    }
    state.troops=crew;
    state.rival={};
    assert.equal(order().mode,'gather');
    delete state.rival;
    state.duel=true;
    assert.equal(order().mode,'gather');
  }
});
