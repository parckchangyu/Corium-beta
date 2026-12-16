import {test} from 'node:test';
import assert from 'node:assert/strict';
import {phraseSkill,SKILL_POSES} from '../dist/territos/v17/combat-choreography.js';
import {finishMotion} from '../dist/territos/v17/elite-performance.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const casts=Object.keys(SKILL_POSES).filter(key=>key!=='C09');
function phrase(key,t,casting,family='staff',take=0){
  const offsets={chest:[0,0,0],head:[0,0,0]};
  const delivery=Object.freeze({skill:true,family,key,t,casting,hand:1});
  const plan={delivery,offsets};
  // A bonded rig can use only the upper body here.
  phraseSkill(plan,take,{weight:1,arms:[0,0]});
  assert.deepEqual(Object.keys(offsets),['chest','head']);
  return [...offsets.chest,...offsets.head];
}

test('each cast has its own anticipation and catch, with no added movement at release or rest',()=>{
  assert.equal(casts.length,22);
  for(let take=0;take<4;take++){
    const draws=new Set(),returns=new Set();
    for(const key of casts){
      const at=(t,cast)=>phrase(key,t,cast,'staff',take);
      for(const sample of [at(0,true),at(1,false)])assert.ok(sample.every(x=>Math.abs(x)<1e-7),key);
      const before=at(1,true),after=at(0,false);
      assert.ok(before.every((v,i)=>Math.abs(v-after[i])<1e-7),key);
      const trace=(times,cast)=>times.map(t=>at(t,cast).map(v=>Math.round(100*v)));
      draws.add(JSON.stringify(trace([.21,.4,.65],true)));
      returns.add(JSON.stringify(trace([.15,.41,.69],false)));
      assert.notDeepEqual(at(.2,false),phrase(key,.2,false,'shield',take),key);
    }
    assert.equal(draws.size,casts.length);
    assert.equal(returns.size,casts.length);
  }
});

test('the evasive glance clears before landing and the shoulder follows the carried weight',()=>{
  function evade(family,t){
    const plan={delivery:{family,hand:1},shift:[0,0],offsets:{}};
    finishMotion('A09',plan,{name:'dodge',skillId:'C09'},t,1+t);
    return plan;
  }
  for(const t of [0,.11,.36,.5,.66,.84,.98]){
    const a=evade('bow',t),b=evade('heavy',t);
    assert.deepEqual(a.shift,b.shift);
    for(const key of Object.keys(a.offsets)){
      if(key!=='head'&&key!=='chest')assert.deepEqual(a.offsets[key],b.offsets[key]);
    }
    const difference=a.offsets.head[1]-b.offsets.head[1];
    if(t===.11)assert.ok(difference>3);
    if(t>=.36)assert.equal(difference,0);
    if(t===.66)assert.ok(b.offsets.chest[0]>a.offsets.chest[0]);
    if(t===0||t===.98)assert.deepEqual(a.offsets,b.offsets);
  }
});

test('live cast accents preserve walking contact and the low quality release, without exposing traps',()=>{
  const durations={walk:.60,cast:.42,skill:.62,idle:2.4};
  for(const id of Object.keys(ROSTER_MOTION)){
    const u=Object.freeze({id,deployment:2,live:true,side:0,x:4,y:3,sx:3,sy:3,stepAt:10,stepDuration:.5,
      locomotion:{at:10,entry:true,exit:false,index:2}});
    const p={field:true,yaw:Math.PI/2,moving:true,progress:.4,travel:.42};
    const sample=(key,opt={},side=0)=>{
      const actor={...u,side},cue={caster:2,id:key,side,at:10.05,phase:'release'};
      const battle={phase:'action',time:.2,skillCues:key?[cue]:[]};
      const motion=selectEliteMotion(actor,p,10.2,battle,durations,opt);
      return planMotion(id,actor,p,10.2,battle,motion,durations,motionMemory(),opt);
    };
    const walk=sample();
    for(const key of ['C01','C03',...casts.filter(k=>k[1]===id[0])]){
      const release=sample(key);
      assert.equal(release.delivery.key,key);
      assert.equal(release.clip,'walk');
      assert.equal(release.t,walk.t);
      assert.deepEqual(release.shift,walk.shift);
      for(const k of Object.keys(walk.offsets))if(/pelvis|thigh|shin|foot/.test(k))
        assert.deepEqual(release.offsets[k],walk.offsets[k]);
      assert.deepEqual(sample(key,{quality:'low'}).offsets.chest,release.offsets.chest);
      assert.equal(sample(key,{reduced:true}).name,'idle');
    }
    assert.deepEqual(sample('SB02',{},1),sample(null,{},1));
  }
});
