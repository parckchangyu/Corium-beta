import test from 'node:test';import assert from 'node:assert/strict';
import {UNION_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
const durations={idle:2.4,walk:.6,attack:.48,critical:.68,guard:.36,hit:.24,cast:.42,skill:.62,death:.8,deploy:.7,retreat:.58,dodge:.36,heal:.8};
test('20 unique weapon-specific motion profiles, three contact variants and stable presentation clock',()=>{
 assert.equal(Object.keys(UNION_MOTION).length,20);assert.equal(new Set(Object.values(UNION_MOTION).map(p=>p.style)).size,20);
 for(const id of Object.keys(UNION_MOTION)){
  const mem=motionMemory(),u={id,x:2,y:3,side:0,deployment:1};const variants=[],poses=[];
  for(let i=0;i<3;i++){
    const t=i+1;u.strike={at:t,duration:.26};const prev=JSON.stringify(u);
    const p=planMotion(id,u,{},t,{}, {name:'attack',time:0},durations,mem);
    assert.equal(JSON.stringify(u),prev);assert.equal(p.phase,'impact');assert(p.t>0);variants.push(p.variant);poses.push(JSON.stringify(p.offsets));
    assert.equal(planMotion(id,u,{},t,{}, {name:'attack',time:0},durations,mem).variant,p.variant);
  }
  assert.equal(new Set(variants).size,3);assert.equal(new Set(poses).size,3);
  const p=planMotion(id,u,{},4,{}, {name:'idle',time:.2},durations,mem,{reduced:true});assert.deepEqual(p.offsets,{});assert.equal(p.blend,0);
 }
});
test('fused two-hand heavy equipment has no independent additive arm motion',()=>{
 for(const id of ['U07','U10','U11','U12','U14']){
  const p=planMotion(id,{strike:{at:1,duration:.3}}, {},1,{}, {name:'attack',time:0},durations,motionMemory());
  assert(p.offsets.right_upper_arm.every(v=>v===0));assert(p.offsets.left_upper_arm.every(v=>v===0));
 }
});