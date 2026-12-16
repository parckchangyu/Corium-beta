import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {makeBattleRead} from '../tools/art/battle-read.mjs';
import {installVolleyMotion} from '../tools/art/volley-motion.mjs';
import {recordVolley,layerVolley} from '../dist/territos/v17/volley-motion.js';
import {attackFitting} from '../dist/territos/v17/armament.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';

const tilePosition=({x,y})=>({x,y});
const victim={id:'B08',side:1,x:3,y:4,curhp:0,live:false,deployment:4};
const enemy={id:'B04',side:1,x:4,y:3,curhp:85,live:true,deployment:7};
const order=()=>({kind:'attack',occupied:true,to:tilePosition(victim),originalId:victim.id,
  originalDeployment:victim.deployment,remaining:2,budget:4});
const attack=(at,t=enemy)=>({at,result:'hit',sx:3,sy:3,tx:t.x,ty:t.y,beat:2,take:2,duration:.31});
const actor=(id='U03')=>({id,side:0,x:3,y:3,curhp:80,hp:100,deployment:1,role:'돌격',
  live:true,entryAt:0,rng:basicRange(id),order:order(),strike:attack(8)});
const hit=(source,target=enemy)=>({source,target,result:'hit',pursuing:!!source.pursuitAim});
const battle={phase:'action',winner:null,skillCues:[]};
const field={field:true,yaw:Math.PI/2};
const read=(u,age=.11,p=field,b=battle)=>{
  const plan={name:'attack',offsets:{},delivery:{...attackFitting(u.id,2),attack:true}};
  layerVolley(u.id,plan,u,p,u.strike.at+age,b);
  return plan.volley;
};

test('emitted hit hook distinguishes real assault and relock receipts, once per switch',async()=>{
  const u=actor();
  const state={...battle,elapsed:7,captains:[u,enemy],troops:[]};
  const ctx=vm.createContext({state,audio(){},CoriumThree:{recordVolley},tilePosition,
    FieldAbilities:{cue(){},registerPassive(){},stat:()=>1},
    targetAlive:t=>t.live,basicAttackInRange:()=>true,lineOfSight:()=>true,baseImmune:()=>false});
  const roles=readFileSync(new URL('../dist/territos/factions/roles.js',import.meta.url),'utf8');
  vm.runInContext(roles+'\nconst BattleRead=('+makeBattleRead.toString()+')();',ctx);
  let script;
  await installVolleyMotion((path,patch)=>{
    assert.equal(path,'territos/battle-v15.js');
    const body=patch('const presentation=BattleRead.receipt(hit,actual);');
    script=vm.runInContext('(hit,actual)=>{'+body+'return presentation}',ctx);
  },(s,a,b)=>{assert.equal(s,a);return b});
  u.pursuitMark=victim;u.strike=attack(7,victim);
  script(hit(u,victim),4);
  vm.runInContext('RolePassives.pursuit(state.captains[0])',ctx);
  assert.equal(u.pursuitMark,enemy);
  assert.equal(read(u),undefined); // A selection alone is not an attack.
  const shoot=(at,damage=3)=>{
    state.elapsed=at;u.strike=attack(at);
    const before=structuredClone(u);
    const label=script(hit(u),damage);
    assert.deepEqual(structuredClone(u),before);
    return label;
  };
  shoot(8,0);assert.equal(read(u),undefined);
  assert.equal(shoot(9),null);
  assert.equal(read(u).kind,'chain');assert.equal(read(u).side,1);
  shoot(10);assert.equal(read(u),undefined);
  const follow='BattleRead.reacquire(state.captains[0],state.captains[0].pursuitAim,state.captains[1])';
  vm.runInContext(follow,ctx);
  assert.equal(shoot(11),'relock');assert.equal(read(u).kind,'pursuit');
  assert.equal(shoot(12),'relock');assert.equal(read(u),undefined);
  vm.runInContext(follow,ctx);
  assert.equal(shoot(13),'relock');assert.equal(read(u).kind,'pursuit');
  assert.equal(u.order.remaining,2);
});

test('no gesture for collateral damage, replacements or unconfirmed pursuit, no late recurrence',()=>{
  const u=actor();
  u.pursuitAim={to:tilePosition(enemy),originalDeployment:enemy.deployment};u.pursuitMark=enemy;
  for(const extra of [{spread:true},{protecting:victim},{counter:true},{skill:true},{steelwing:true},
     {target:{...enemy,deployment:8}},{pursuing:false},{result:'intercept'}]){
    recordVolley({...hit(u),...extra},9,null,null,8);
    assert.equal(read(u),undefined);
  }
  recordVolley(hit(u),9,null,null,8);
  assert.equal(read(u).kind,'chain');
  for(const t of [-.05,0,.32])assert.equal(read(u,t),undefined);
  for(const patch of [{live:false},{hidden:true},{deployment:17},{order:order()},{impact:{at:8.05}},{stepAt:8.08}])
    assert.equal(read({...u,...patch}),undefined);
  for(const patch of [{miss:{}},{forced:{}},{relock:{}},{field:false}])
    assert.equal(read(u,.11,{...field,...patch}),undefined);
  assert.equal(read(u,.11,field,{phase:'command'}),undefined);
  assert.equal(read(u,.11,field,{...battle,winner:1}),undefined);
  u.strike=attack(9);
  recordVolley(hit(u),9,null,null,9);
  assert.equal(read(u),undefined);
});

test('80 fitted attacks keep contact, timing, grip and feet through both distinct follow-throughs',()=>{
  const durations={attack:.52,idle:2.4,guard:.4,hit:.24};
  const pose=(u,age,options={})=>{
    const now=u.strike.at+age;
    const motion=selectEliteMotion(u,field,now,battle,durations,options);
    return planMotion(u.id,u,field,now,battle,motion,durations,motionMemory(),options);
  };
  for(const id of Object.keys(ROSTER_MOTION)){
    const bodies=[];
    for(const kind of ['chain','pursuit']){
      const u=actor(id);
      const cue={kind:'relock',at:7.8,target:enemy,order:u.order};
      if(kind==='chain'){
        u.pursuitAim={to:tilePosition(enemy),originalDeployment:enemy.deployment};u.pursuitMark=enemy;
      }else Object.assign(u.order,{to:tilePosition(enemy),originalDeployment:enemy.deployment,originalId:enemy.id});
      const base=pose(u,.11),contact=pose(u,0);
      recordVolley(hit(u),7,kind==='pursuit'?'relock':null,cue,8);
      assert.deepEqual(pose(u,0),contact);
      const plan=pose(u,.11);
      assert.equal(plan.volley?.kind,kind,id);
      assert.deepEqual(plan,pose(u,.11));
      assert.equal(pose(u,.11,{reduced:true}).volley,undefined);
      assert.equal(pose(u,.11,{showcase:true}).volley,undefined);
      for(const key of ['t','phase','clip','shift','balance','delivery'])
        assert.deepEqual(plan[key],base[key],id);
      for(const [joint,angles] of Object.entries(plan.offsets)){
        assert.ok(angles.every(Number.isFinite));
        if(joint!=='head'&&joint!=='chest')assert.deepEqual(angles,base.offsets[joint],joint);
      }
      assert.notDeepEqual(plan.offsets.chest,base.offsets.chest);
      bodies.push(plan.offsets.chest);
    }
    assert.notDeepEqual(...bodies,id);
  }
});
