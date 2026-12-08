import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const clock=runInNewContext(read('dist/territos/core/fixed-clock.js')+';CoriumFixedClock');
const step=.05;
// Independent reference copied from the pre-extraction scheduler, including its epsilon,
// discarded suspension gap, fractional carry, and immediate terminal-state handling.
function original(remainder,dt,onStep){
  remainder+=dt>.25?0:dt;
  while(remainder+1e-9>=step){
    remainder=Math.max(0,remainder-step);
    if(onStep(step,remainder)===false){remainder=0;break}
  }
  return remainder;
}
function compare(deltas,stopAt=Infinity){
  let a=0,b=0,ticksA=0,ticksB=0;
  for(const dt of deltas){
    const traceA=[],traceB=[];
    a=original(a,dt,(s,r)=>{traceA.push([s,r]);return ++ticksA<stopAt});
    b=clock.advance(b,dt,step,(s,r)=>{traceB.push([s,r]);return ++ticksB<stopAt});
    assert.deepEqual(traceB,traceA);
    assert.equal(b,a);
    assert.equal(ticksB,ticksA);
    if(ticksA>=stopAt)break;
  }
  return {ticks:ticksB,remainder:b};
}
test('fixed clock is independent of rendering refresh rate and preserves the original tick trace',()=>{
  for(const hz of [15,24,30,60,90,120,144]){
    const result=compare(Array.from({length:hz*12},()=>1/hz));
    assert.equal(result.ticks,240);
    assert.ok(Math.abs(result.remainder)<1e-8);
  }
});
test('fractional carry, boundary values, tab suspension and victory match the old scheduler exactly',()=>{
  const deltas=[0,.02,.03,.0499999995,.000000001,.25,.2500000001,2,.009,.04,.1,.2,.249999999,.05,.001];
  compare(deltas);
  for(let n=1;n<=25;n++)compare(deltas,n);
  const stopped=compare([.25],2);
  assert.deepEqual(stopped,{ticks:2,remainder:0});
  assert.deepEqual(compare([.03,3,.02]),{ticks:1,remainder:0});
});
test('seeded irregular frame streams preserve every tick and remaining fraction',()=>{
  let seed=913721;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(let n=0;n<32;n++){
    const stream=Array.from({length:1000},()=>random()<.04?1+random()*4:random()*.24);
    compare(stream);
    compare(stream,1+Math.floor(random()*500));
  }
});
test('both full player and skill preview load the fixed clock before battle source',()=>{
  const html=read('dist/index.html'),book=read('dist/territos/v17/skill-book.js');
  assert.ok(html.indexOf('territos/core/fixed-clock.js')>=0);
  assert.ok(html.indexOf('territos/core/fixed-clock.js')<html.indexOf('territos/battle-v15.js'));
  assert.ok(book.includes('core\\/fixed-clock\\.js'));
  assert.match(read('dist/territos/battle-v15.js'),/CoriumFixedClock\.advance\(frameRemainder,dt,BATTLE_STEP/);
});
