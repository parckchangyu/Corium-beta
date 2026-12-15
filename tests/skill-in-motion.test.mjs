import test from 'node:test';
import assert from 'node:assert/strict';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const durations={idle:2.4,walk:.6,attack:.52,critical:.68,hit:.24,dodge:.38,cast:.42,skill:.62,death:.98};
const unit={id:'U02',side:0,deployment:4,live:true,sx:3,sy:3,x:3,y:4,stepAt:1,stepDuration:.375,
  locomotion:{at:1,index:1,entry:true,exit:false}};
const field={phase:'action',economy:{tactics:{predicted:2}}};
const shield={caster:4,side:0,id:'C07',phase:'release',effect:'shield',at:1.10};
const moving={moving:true,yaw:0,travel:.52,progress:.5};
function sample(u,p,now,cue,memory=motionMemory(),options={},castQueue=[]){
  const battle={...field,skillCues:cue?[cue]:[],castQueue};
  const motion=selectEliteMotion(u,p,now,battle,durations,options);
  return planMotion(u.id,u,p,now,battle,motion,durations,memory,options);
}

test('the next real strike interrupts evasive recovery on its contact frame',()=>{
  const evade={...shield,id:'C09',effect:'evade',at:.55};
  const actor={...unit,id:'U04',rng:2,x:2,y:3,stepAt:.55,stepDuration:.19,locomotion:null};
  const shooting={...actor,strike:{at:.64,beat:1,result:'hit',duration:.26}};
  assert.equal(sample(shooting,moving,.645,evade).name,'dodge');
  for(const at of [.05,.55,.90]){
    const a={...actor,strike:{at,beat:0,result:'hit',duration:.26}};
    assert.equal(sample(a,moving,.62,evade).name,'dodge');
    assert.equal(sample(a,{},.80,evade).name,'dodge');
  }
  // At 60 Hz the follow-up can land just before the .19 s evade finishes.
  const at=44/60,early={...actor,strike:{at,beat:1,result:'hit',duration:.26}};
  assert.equal(sample(early,{...moving,travel:.993},at,evade).phase,'impact');
  for(const result of ['hit','predicted']){
    const a=Object.freeze({...actor,strike:Object.freeze({at:.80,beat:1,result,duration:.26})});
    const memory=motionMemory();
    assert.equal(sample(a,{},.75,evade,memory).name,'dodge');
    const fired=sample(a,{},.80,evade,memory);
    assert.equal(fired.name,result==='predicted'?'critical':'attack');
    assert.equal(fired.phase,'impact');
    assert.equal(fired.delivery.kind,'shot');
    assert.equal(fired.variantIndex,1);
    assert.deepEqual(sample(a,{},.80,evade,memory),fired);
    assert.equal(sample(a,{},.80,evade,memory,{reduced:true}).name,'idle');
  }
});

test('a moving skill preserves the travelling hips and both legs, with separate release timing',()=>{
  for(const id of Object.keys(ROSTER_MOTION)){
    const a={...unit,id},t=1.1875;
    const walk=sample(a,moving,t),still=sample(a,{},t,shield);
    const layered=sample(a,moving,t,shield);
    assert.equal(layered.name,'skill',id);
    assert.equal(layered.clip,'walk',id);
    assert.equal(layered.t,moving.travel*durations.walk,id);
    assert.equal(layered.stride,1,id);
    assert.equal(layered.weight,walk.weight,id);
    assert.deepEqual(layered.shift,walk.shift,id);
    for(const joint of ['pelvis','left_thigh','left_shin','left_foot','right_thigh','right_shin','right_foot'])
      assert.deepEqual(layered.offsets[joint],walk.offsets[joint],id+' '+joint);
    for(const joint of ['chest','head','right_upper_arm','left_upper_arm','left_hand','right_hand'])
      assert.deepEqual(layered.offsets[joint],still.offsets[joint],id+' '+joint);
    assert.deepEqual(layered.delivery,still.delivery,id);
    assert.equal(layered.phase,'release',id);
  }
});

test('casting, contact, pause and arrival preserve the route, but forced moves never borrow its gait',()=>{
  const a={...unit,impact:{at:1.15,result:'hit',sx:1,sy:3}},memory=motionMemory();
  const cast=sample(a,moving,1.16,{...shield,phase:'cast'},memory,{},[{unit:a,id:'C07',at:1.18}]);
  assert.equal(cast.phase,'gather');
  assert.equal(cast.clip,'walk');
  assert.equal(cast.reaction,'hit');
  const brake={...moving,travel:.96,progress:.92};
  const movingShield=sample(a,brake,1.345,shield,memory);
  assert.equal(movingShield.accent,'brake');
  assert.deepEqual(sample(a,brake,1.345,shield,memory),movingShield);
  const stopped=sample(a,{moving:false},1.38,shield,memory);
  assert.equal(stopped.clip,'skill');
  assert.equal(stopped.accent,'plant');
  for(const locomotion of [null,{at:.8}])
    assert.equal(sample({...unit,locomotion},moving,1.2,shield).clip,'skill');
  assert.equal(sample(unit,moving,1.2,shield,memory,{showcase:true}).clip,'skill');
  assert.equal(sample(unit,moving,1.2,shield,memory,{reduced:true}).clip,'idle');
  assert.equal(sample(unit,moving,1.2,shield,memory,{terminal:{name:'death',at:1.2}}).clip,'death');
});
