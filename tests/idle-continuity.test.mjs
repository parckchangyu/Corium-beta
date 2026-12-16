import test from 'node:test';
import assert from 'node:assert/strict';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {characterFor} from '../dist/territos/v17/elite-character.js';
import {fitting,joinedArms} from '../dist/territos/v17/armament.js';
import {idleGesture,personalHabit} from '../dist/territos/v17/battle-life.js';

const actor=(id,deployment=4,patch={})=>Object.freeze({
  id,deployment,live:true,side:0,entryAt:-5,hp:100,curhp:100,x:3,y:3,...patch
});
const command=captains=>Object.freeze({phase:'command',captains:Object.freeze(captains)});
const pose=(u,t,memory=motionMemory(),battle=command([u]),options={},field={})=>
  planMotion(u.id,u,{field:true,yaw:0,x:u.x,y:u.y,...field},t,battle,{name:'idle',time:t%2.4},{idle:2.4},memory,options);

test('departures and new allies cannot reschedule an in-flight personal gesture',()=>{
  const members=['U01','U02','U03','U04','U05'].map((id,i)=>actor(id,i+1));
  const before=command(members);
  const after=command([members[0],...members.slice(2),actor('U08',9)]);
  const u=members[3],memory=motionMemory();
  const seed=4*7+4*11+'U'.charCodeAt(0);
  assert.equal(idleGesture(u,before,1.5,seed).kind,'tilt');
  for(let i=0;i<240;i++){
    const t=i/90;
    const expected=pose(u,t,motionMemory(),before);
    const sampled=pose(u,t,memory,t<.8?before:after);
    assert.deepEqual(sampled.offsets,expected.offsets);
    assert.deepEqual(sampled.shift,expected.shift);
  }
  // Include redeployments after an entire seven-beat phrase.
  for(const ticket of [1,4,8,15,23,40]){
    const visitor=actor('A06',ticket);
    for(let frame=0;frame<980;frame++){
      const t=frame/13;
      assert.deepEqual(idleGesture(visitor,before,t,seed),idleGesture(visitor,after,t,seed));
    }
  }
});

function sameAngles(a,b){
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
    // A joint omitted by a pose has no additive turn.
    assert.deepEqual(a[k]??[0,0,0],b[k]??[0,0,0],k);
  }
}

test('a local order releases into the current habit on the battle clock without restarting it',()=>{
  const u=actor('B15'),busy=actor('B15',4,{order:{kind:'attack'}});
  const m=motionMemory(),a=pose(u,.84,m);
  assert.equal(a.personal,'radio-call');
  const order=pose(busy,.85,m);
  assert.equal(order.accent,'order-attack');
  assert.equal(order.personal,undefined);
  sameAngles(order.offsets,a.offsets);
  assert.deepEqual(pose(busy,.85,m),order);
  const held=pose(busy,1,m);
  assert.deepEqual(held.offsets,pose(busy,1).offsets);
  const resume=pose(u,1.01,m);
  sameAngles(resume.offsets,held.offsets);
  assert.notDeepEqual(pose(u,1.07,m).offsets,held.offsets);
  const current=pose(u,1.16,m);
  assert.equal(current.personal,'radio-call');
  assert.deepEqual(current.offsets,pose(u,1.16).offsets);
  pose(busy,1.17,m);
  assert.deepEqual(pose(u,.87,m).offsets,pose(u,.87).offsets);
  assert.deepEqual(pose(u,3.04,m).offsets,pose(u,3.04).offsets);
});

test('eighty personal cues vary in frequency, respect fitted hands and diminish with injury',()=>{
  const names=new Set(),shapes=new Set(),counts=new Set();
  for(const [index,id] of Object.keys(ROSTER_MOTION).entries()){
    const u=actor(id,index+1),hurt=actor(id,index+1,{curhp:19});
    const part=characterFor(id),seed=Number(id.slice(1))*7+u.deployment*11+id.charCodeAt(0);
    const {hand,family}=fitting(id,0),joined=joinedArms(id);
    const fixed=joined||['rifle','heavy','mount','dual','twin','pole','hammer','bow'].includes(family);
    const gesture={age:.54,take:3,kind:part.preferred};
    const offsets=[];
    const cue=personalHabit(id,u,.54,part,gesture,(k,...angles)=>{
      assert.ok(['chest','head'].includes(k)||!fixed&&k.startsWith(hand>0?'right_':'left_'),id);
      assert.ok(angles.every(n=>Number.isFinite(n)&&Math.abs(n)<30),id);
      offsets.push([k,...angles.map(n=>n.toFixed(3))]);
    },joined,hand,family);
    assert.ok(cue,id);names.add(cue);shapes.add(JSON.stringify(offsets));
    assert.equal(personalHabit(id,hurt,.54,part,gesture,assert.fail,joined,hand,family),undefined);
    let active=false,count=0,healthy=0,wounded=0,example;
    for(let i=0;i<735;i++){
      const t=i/10,g=idleGesture(u,command([]),t,seed);
      if(g)healthy++;
      if(idleGesture(hurt,command([]),t,seed))wounded++;
      const on=g&&personalHabit(id,u,t,part,g,()=>{},joined,hand,family);
      if(on&&!active)count++;
      if(on&&g.age>.38&&g.age<1)example=t;
      active=!!on;
    }
    counts.add(count);
    assert.ok(wounded<healthy&&count>=4&&count<=6,id);
    assert.ok(Number.isFinite(example),id);
    const shown=pose(u,example);
    assert.equal(shown.personal,cue,id);
    assert.equal(pose(hurt,example).personal,undefined);
    for(const options of [{reduced:true},{showcase:true}]){
      assert.equal(pose(u,example,motionMemory(),command([u]),options).personal,undefined);
    }
    assert.equal(pose(u,example,motionMemory(),{phase:'action',captains:[u]}).personal,undefined);
  }
  assert.equal(names.size,80);assert.equal(shapes.size,80);
  assert.deepEqual(counts,new Set([4,5,6]));
});

test('enemy commands stay private and a captain signal owns the whole pose',()=>{
  const u=actor('U12',4,{side:1}),hidden={...u,order:{kind:'attack'},route:[{x:1,y:1}],commandComplete:true};
  assert.deepEqual(pose(u,1.06),pose(hidden,1.06));
  const a=actor('U12'),memory=motionMemory();
  assert.equal(pose(a,.93,memory).personal,'stargaze');
  const event={side:0,faction:'union',caster:4,at:.81};
  const signal=pose(a,1.06,memory,{...command([a]),ultimateCues:[event]});
  assert.equal(signal.accent,'command-U');
  assert.equal(signal.personal,undefined);
  assert.equal(memory.commandPose,null);
});
