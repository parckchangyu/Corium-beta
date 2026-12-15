import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {planMotion,motionMemory,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {SKILL_POSES} from '../dist/territos/v17/combat-choreography.js';

const durations={idle:2.6,walk:.48,guard:.54,hit:.27,heal:.84,attack:.42,dodge:.32,cast:.42,skill:.62,death:.98};
const torso=['chest','head'];
const base=['pelvis','right_thigh','right_shin','right_foot','left_thigh','left_shin','left_foot'];
const actor=Object.freeze({id:'A16',live:true,side:0,deployment:2,x:4,y:3,sx:3,sy:3,stepAt:31,stepDuration:.5,
  locomotion:{at:31,index:2,entry:true,exit:false}});
const guard={id:'A18',side:0,x:4,y:2,live:true,deployment:3,commands:['guard'],actionIndex:0};
const moving={moving:true,progress:.4,travel:.42,yaw:Math.PI/2};
function sample(unit,t,p={},cue=null,memory=motionMemory(),options={}){
  const battle={phase:'action',time:t-30,skillCues:cue?[cue]:[],
    castQueue:cue?.phase==='cast'?[{unit,id:cue.id,at:cue.at+.25}]:[]};
  const motion=selectEliteMotion(unit,p,t,battle,durations,options);
  return planMotion(unit.id,unit,p,t,battle,motion,durations,memory,options);
}
function sameFeet(a,b){
  for(const k of base)assert.deepEqual(a.offsets[k],b.offsets[k],k);
  assert.deepEqual(a.shift,b.shift);
  assert.equal(a.t,b.t);
  assert.equal(a.clip,b.clip);
}

test('grove pulses leave every walking rig on its real stride and every guard braced',()=>{
  for(const id of Object.keys(ROSTER_MOTION)){
    for(const [u,p,clip] of [[actor,moving,'walk'],[guard,{},'guard']]){
      const ordinary=sample({...u,id},31.2,p);
      const healed=sample({...u,id,healedAt:31},31.2,p);
      assert.equal(healed.name,clip);
      assert.equal(healed.recoveryLayer,true);
      assert.equal(!!healed.delivery.brace,clip==='guard');
      sameFeet(healed,ordinary);
      assert.notDeepEqual(healed.offsets.chest,ordinary.offsets.chest);
    }
  }
  const walker={...actor,healedAt:31};
  for(let i=0;i<10;i++)assert.equal(sample(walker,31+i*.05,moving).name,'walk');
  assert.equal(sample(walker,31.5).name,'idle');
  assert.equal(sample(walker,31.5).recoveryLayer,true);
  assert.equal(sample(walker,31.85).recoveryLayer,undefined);
  assert.equal(sample({...walker,healedAt:32},32.05).name,'heal');
  const sentry={...guard,healedAt:31};
  for(let i=0;i<41;i++){
    const t=31+i*.05;
    if(i===20)sentry.healedAt=t;
    assert.ok(sample(sentry,t).delivery.brace);
  }
  assert.equal(sample(sentry,31.2,{},null,motionMemory(),{reduced:true}).recoveryLayer,undefined);
  assert.equal(sample(walker,31.2,moving,null,motionMemory(),{terminal:{name:'death',at:31}}).name,'death');
});

test('the cast and release share one take across walking, repeated frames, interruption and rewind',()=>{
  for(const key of Object.keys(SKILL_POSES).filter(k=>k!=='C09')){
    const memory=motionMemory(),seen=new Set();
    for(let i=0;i<4;i++){
      const at=31+i*3,cue={side:0,caster:2,id:key,phase:'cast',at};
      const skill={...cue,phase:'release',at:at+.25};
      const cast=sample(actor,at+.18,moving,cue,memory);
      const release=sample(actor,at+.32,moving,skill,memory);
      assert.equal(cast.variation,release.variation,key);
      assert.equal(release.clip,'walk');
      assert.equal(release.phase,'release');
      assert.deepEqual(sample(actor,at+.32,moving,skill,memory),release);
      const stopped=sample(actor,at+.52,{},skill,memory);
      assert.equal(stopped.variation,cast.variation);
      assert.equal(stopped.variant,SKILL_POSES[key][0]);
      seen.add(JSON.stringify(torso.map(k=>release.offsets[k])));
    }
    assert.equal(seen.size,4,key);
    assert.equal(sample(actor,31.15,moving,{side:0,caster:2,id:key,phase:'release',at:31},memory).variation,0);
  }
});

test('barrier, guard, impact and recovery coexist without assigning the feet to the hit',()=>{
  const cue={side:0,caster:3,id:'C07',effect:'shield',phase:'release',at:31};
  const hero={...guard,healedAt:30.92,impact:{at:31.03,result:'hit',sx:5,sy:3}};
  const plain=sample(guard,31.08,{},cue),overlap=sample(hero,31.08,{},cue);
  assert.ok(overlap.delivery.brace);
  assert.ok(overlap.delivery.e>0);
  assert.equal(overlap.reaction,'hit');
  assert.equal(overlap.recoveryLayer,true);
  assert.equal(overlap.phase,'release');
  assert.equal(overlap.delivery.key,'C07');
  sameFeet(plain,overlap);
  for(const id of ['U07','U10','U11','U12','U14']){
    const memory=motionMemory(),u={...guard,id};
    const a=sample(u,31.22,{},cue,memory),b=sample(u,34.22,{},{...cue,at:34},memory);
    assert.notEqual(a.variation,b.variation);
    for(const side of ['left_','right_'])for(const k of ['upper_arm','forearm','hand'])
      assert.deepEqual(a.offsets[side+k],b.offsets[side+k]);
    assert.equal(a.delivery.reach,b.delivery.reach);
  }
});
