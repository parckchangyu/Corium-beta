import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import './choreography.js';
import './combat-motion.js';
import './elite-action.js';

const base=process.env.CORIUM_PLAYER||'.';
const {planMotion,motionMemory}=await import(pathToFileURL(join(base,'assets/three/stage-action.js')));
const roster=Object.values(CoriumChoreography);
const field={field:true,x:2,y:2,yaw:0,moving:false};
const durations={attack:.41,idle:2.4};

function gesture(spec,cast,t){
  const joints={};
  CoriumCombatMotion.pose(spec.skill,cast,t,{arms:[1,1]},(name,...angles)=>joints[name]=angles,()=>{});
  return joints;
}
test('a cut continues through release, with matching tangents and no frozen wrist samples',()=>{
  const h=1e-6;
  for(const spec of roster){
    const before=gesture(spec,true,1-h),key=gesture(spec,false,0),after=gesture(spec,false,h);
    for(const [name,angles] of Object.entries(key))for(const [i,v] of angles.entries()){
      const input=(v-before[name][i])/h,output=(after[name][i]-v)/h;
      assert.ok(Math.abs(input-output)<.1,spec.id+' '+name+' '+i);
    }
    const arm=spec.hand===1?'left_hand':'right_hand';
    assert.notDeepEqual(key[arm],gesture(spec,false,.058)[arm],spec.id);
    if(spec.style==='sweep'||spec.style==='spin'){
      assert.ok(Math.abs(key.chest[1]-before.chest[1])/h>10,spec.id);
    }
  }
});

function strike(spec,elapsed,guard,phase='action',reduced=false,result=null){
  const {id,range:rng,role,melee}=spec;
  const u={id,rng,role,side:0,entryAt:0,live:true,x:2,y:2,hp:100,curhp:100,deployment:3,
    strike:{at:2,duration:melee?.31:.26,sx:2,sy:2,tx:2,ty:3,result,beat:0,take:0}};
  if(guard)Object.assign(u,{commands:['guard'],actionIndex:0});
  const battle={phase,elapsed:2+elapsed,round:1,winner:null,captains:[u],troops:[],skillCues:[]};
  const before=structuredClone(battle);
  const plan=planMotion(id,u,field,battle.elapsed,battle,{name:'attack',time:elapsed},
    durations,motionMemory(),{reduced});
  assert.deepEqual(battle,before);
  return plan;
}
test('a public auto-fire stamp plants both boots through the clip tail and loads the guard stance',()=>{
  for(const spec of roster){
    const first=strike(spec,.063,false),tail=strike(spec,.402,false);
    assert.equal(first.balance.back,0);
    assert.equal(first.balance.front>0,spec.melee);
    assert.equal(tail.balance.back,0);
    assert.equal(tail.balance.front,0);
    assert.equal(tail.balance.support,0);
    const guard=strike(spec,.063,true);
    assert.ok(!guard.balance&&guard.delivery.brace.depth<=.206);
    assert.deepEqual(guard,strike(spec,.063,true));
    const missed=strike(spec,.063,true,'action',false,'miss');
    assert.ok(guard.delivery.brace.depth>missed.delivery.brace.depth,spec.id);
    for(const [phase,reduced] of [['command',false],['action',true]]){
      const sample=result=>strike(spec,.063,true,phase,reduced,result).delivery?.brace?.depth;
      assert.equal(sample(null),sample('miss'));
    }
  }
});

test('a cargo transfer keeps continuous hip phase and returns to the exact Unity leg phase',()=>{
  const source=readFileSync(join(base,'territos/v17/stage-renderer.js'),'utf8');
  const start=source.indexOf('function stageWalk('),end=source.indexOf('  function elite(row,faction)',start);
  assert.ok(start>=0&&end>start);
  const step=runInNewContext(`
    const TAU=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
    ${source.slice(start,end)}
    (n,row,u,p,t)=>{stageWalk(row,u,p,t);return footfall(n,row,u)}
  `);
  for(const fps of [24,30,60,120]){
    const n={index:1,seed:51,model:{locomotion:'foot'}},row={faction:'union'};
    const u={role:'mining',tier:1};
    const at=t=>step(n,row,u,{moving:true,x:t,y:0,travel:t},t);
    const old=at(4);
    u.carry=25;
    assert.ok(Math.abs(Math.sin(at(4))-Math.sin(old))<1e-9);
    for(let j=1;j<=fps/2;j++){
      const time=4+j/fps,pose=at(time);
      assert.equal(pose,at(time));
    }
    const target=2*Math.PI*(4.5*n.period/Math.sqrt(1.1)+n.stepOffset);
    assert.ok(Math.abs(at(4.5)-target)<1e-9);
  }
});
