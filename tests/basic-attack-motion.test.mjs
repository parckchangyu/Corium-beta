import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attackSounds} from '../tools/art/three-strike.mjs';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';
import {attackFitting,fitting} from '../dist/territos/v17/armament.js';
import {planMotion,motionMemory,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {drawStrike} from '../dist/territos/v17/strike-art.js';

const two='U04 U10 U11 U13 U14 U15 U17 B10 B11 B18 B19 A03 A10 A13 A14 A15 A17 A19 A20 M13'.split(' ');
const three='U09 U12 B09 A09 A12 M12'.split(' ');
const magic='A03 A13 A14 A15 A17 A19 A20'.split(' ');
const cues=new Map(attackSounds());
const durations={attack:.52,critical:.68,idle:2.4,skill:.62};
const roster=Object.keys(ROSTER_MOTION);
test('all 80 basic attacks follow reach throughout windup, criticals, contacts and recovery',()=>{
  assert.equal(roster.length,80);
  assert.equal(cues.size,80);
  for(const id of roster){
    const rng=two.includes(id)?2:three.includes(id)?3:1;
    assert.equal(basicRange(id),rng,id);
    const ranged=rng>1;
    assert.equal(['pistol','cannon','scope','auto','field','optic','bow','vine'].includes(cues.get(id)),ranged,id);
    for(let beat=0;beat<4;beat++){
      const fit=attackFitting(id,beat);
      assert.equal(fit.shot,ranged,id);
      assert.equal(fit.kind==='spell',magic.includes(id),id);
      if(rng===3)assert.equal(fit.kind,id==='A09'?'bow':'aim',id);
      const strike=Object.freeze({at:2,beat,duration:ranged?.26:.31});
      const u=Object.freeze({id,rng,strike,attack_type:ranged?'근접':'사격'});
      const sample=(actor,t,name)=>planMotion(id,actor,{},t,{phase:'action'},
        {name,time:Math.max(0,t-2)},durations,motionMemory());
      const prep=sample({id,rng,windup:{at:1.8,duration:.2},strike:beat?{at:1,beat:beat-1}:null},1.96,'idle');
      for(const name of ['attack','critical']){
        const hit=sample(u,2,name),tail=sample(u,2.67,name);
        assert.equal(hit.variant,prep.variant,id);
        assert.equal(hit.delivery.kind,fit.kind,id);
        assert.equal(hit.balance.travel>0,!ranged,id);
        assert.equal(tail.balance.travel,0,id);
        if(magic.includes(id))assert.equal(sample(u,2.08,name).delivery.kick,0,id);
      }
    }
    // The basic contact grip must not replace the equipment used by a skill.
    const skill=planMotion(id,{id,rng},{},2,{}, {name:'skill',time:.14,skillId:'C07'},durations,motionMemory());
    assert.equal(skill.delivery.family,fitting(id,0).family,id);
  }
});

test('staff strikes, short casts, alternating grips and shoulder shots use their own gestures',()=>{
  for(const id of ['B15','B16'])assert.equal(attackFitting(id,0).family,'club');
  assert.ok(attackFitting('A16',0).thrust);
  for(const id of ['U11','B11','A10'])assert.equal(attackFitting(id,0).kind,'lob');
  for(const id of ['A11','B10','M13','M20'])assert.equal(attackFitting(id,0).hand,-attackFitting(id,1).hand);
  assert.equal(attackFitting('A11',0).family,'twin');
  assert.equal(attackFitting('B10',0).kind,'shot');
  assert.equal(attackFitting('U16',0).kind,'slam');
  assert.equal(attackFitting('B20',0).family,'claw');
});

class Point{
  constructor(x,y,z){this.set(x,y,z)}
  set(x,y,z){return Object.assign(this,{x,y,z})}
  clone(){return new Point(this.x,this.y,this.z)}
  distanceTo(p){return Math.hypot(p.x-this.x,p.y-this.y,p.z-this.z)}
  lerp(p,t){for(const k of ['x','y','z'])this[k]+=(p[k]-this[k])*t;return this}
}
const point=(x,z,y)=>new Point(x,y,z);
test('a palm or staff cast and a bow leave no firing flash, even at adjacent range',()=>{
  for(const id of roster){
    let flashes=0,lines=0;
    const sh=Object.freeze({eliteId:id,rng:basicRange(id),x:1,y:1,tx:2,ty:1,result:'hit'});
    const paint={particles:true,receipts:true,point,
      spark:()=>flashes++,ribbon:path=>{lines++;for(const t of [0,.5,1])assert.ok(Object.values(path(t)).every(Number.isFinite))}};
    drawStrike(sh,.1,null,paint);
    assert.equal(flashes,sh.rng===1||id==='A09'||magic.includes(id)?0:1,id);
    assert.ok(lines>0&&lines<=8,id);
    assert.equal(drawStrike(sh,1,null,paint),false);
  }
});

test('shoulder effects follow the torso on the strike frame and never drift to a later pose',()=>{
  for(const id of ['U11','B11','A10','A12','M12']){
    let samples=0;
    const chest={localToWorld(p){samples++;return point(.1,.1,.7)}};
    const rig={nodes:new Map([['chest',chest]]),memory:{index:0}};
    const sh=Object.freeze({eliteId:id,x:0,y:0,tx:2,ty:0,result:'hit'});
    const paint={particles:true,receipts:true,point,ribbon(){},spark(p){assert.equal(p.y,.7,id)}};
    for(const t of [.05,.18])drawStrike(sh,t,{external:{polish:rig}},paint);
    assert.equal(samples,1,id);
  }
});
