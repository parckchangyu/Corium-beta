import test from 'node:test';
import assert from 'node:assert/strict';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';
import {groundHistory} from '../dist/territos/v17/field-weather.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const durations={idle:2.4,walk:.6,attack:.52,critical:.68,guard:.36,hit:.24,cast:.42,skill:.62};
const field={phase:'action',economy:{tactics:{predicted:2}}};
const rows=Object.keys(ROSTER_MOTION);
const actor=(id,at,duration,index=0,exit=false)=>({
  id,live:true,side:0,deployment:3,rng:basicRange(id),x:3,y:3,sx:2,sy:3,
  stepAt:at,stepDuration:duration,locomotion:{at,entry:index>0,exit,index}
});
const step=(progress,travel=progress)=>({moving:true,progress,travel,yaw:Math.PI/2});
function pose(u,p,now,memory=motionMemory(),battle=field,opts={}){
  const motion=selectEliteMotion(u,p,now,battle,durations,opts);
  return planMotion(u.id,u,p,now,battle,motion,durations,memory,opts);
}

test('80 rigs use actual tile travel and the same load at any departure time',()=>{
  assert.equal(rows.length,80);
  for(const id of rows){
    for(const d of [.5,.375,.3,.15]){
      const sample=at=>pose(actor(id,at,d,2,true),step(.46,.44),at+.46*d);
      const a=sample(10),b=sample(13.275);
      assert.equal(a.name,'walk',id);
      assert.equal(a.t,.44*durations.walk,id);
      assert.equal(a.stride,2,id);
      assert.deepEqual(a.offsets,b.offsets,id);
      assert.deepEqual(a.shift,b.shift,id);
      assert.deepEqual(a.delivery,b.delivery,id);
    }
    const takes=[0,1,2,3].map(i=>pose(actor(id,1,.3,i,true),step(.38),1.114));
    assert.equal(new Set(takes.map(a=>a.delivery.hand)).size,1,id);
    assert.equal(new Set(takes.map(a=>JSON.stringify(a.offsets))).size,4,id);
  }
});
test('a fresh step releases a previous strike without losing contact, skills or reduced motion',()=>{
  for(const result of ['hit','predicted']){
    for(const d of [.5,.375,.3,.15]){
      const u={...actor('B06',4,d),strike:{at:4,beat:0,result,duration:.31}};
      const memory=motionMemory();
      assert.equal(pose(u,step(0),4,memory).phase,'impact');
      assert.equal(pose(u,step(.5),4+d*.5,memory).name,'walk');
      assert.equal(pose(u,{},4+d+.01,memory).name,'idle');
      assert.equal(pose(u,step(.5),4+d*.5,motionMemory(),field,{reduced:true}).name,'idle');
      const cast={...field,skillCues:[{side:0,caster:3,id:'C01',at:4.03,phase:'release'}]};
      assert.equal(pose(u,step(.5),4+d*.5,motionMemory(),cast).name,'skill');
      const hit=pose({...u,impact:{at:4.06,sx:1,sy:3,result:'hit'}},step(.5),4.10);
      assert.equal(hit.name,'walk');
      assert.equal(hit.reaction,'hit');
    }
  }
});
test('a planted turn uses only completed travel and the actual strike frame, then washes out',()=>{
  for(const id of rows){
    const u=actor(id,1,.5),memory=motionMemory();
    const walk=pose(u,step(.87),1.435,memory);
    assert.equal(walk.accent,'brake',id);
    const strike={at:1.5,result:'hit',duration:.31,beat:0};
    const fired={...u,strike};
    const hit=t=>pose(fired,{yaw:0},t,memory);
    const a=hit(1.5);
    assert.equal(a.phase,'impact',id);
    assert.ok(a.balance.pivot>.34,id);
    assert.deepEqual(hit(1.5),a,id);
    assert.equal(a.balance.travel>0,u.rng===1,id);
    assert.equal(hit(1.67).balance.pivot,0,id);
    assert.equal(hit(1.75).plantAge,undefined,id);
    assert.equal(hit(1.5).balance.pivot,0,id);
    const back=motionMemory();
    pose({...u,commands:['move','attack'],order:{to:{x:5,y:5}}},step(.87),1.435,back);
    assert.equal(pose(fired,{yaw:Math.PI},1.535,back).balance.pivot<0,true,id);
  }
});
test('a passing pair leaves alternating prints on its own lane, once per boot',()=>{
  const a={...actor('A03',1,.30),passing:true},b={...a,sx:a.x,x:a.sx,id:'U09'};
  const state={captains:[a,b],elapsed:1.10,round:1};
  const h=groundHistory();
  const prints=h.sample(state,1.10).steps;
  assert.equal(prints.length,2);
  assert.ok(prints[0].y>3&&prints[1].y<3);
  state.elapsed=1.30;
  for(let i=0;i<3;i++)assert.equal(h.sample(state,1.30).steps.length,4);
  assert.ok(prints[2].y>3&&prints[3].y<3);
  assert.ok(prints[2].brake&&prints[3].brake);
  assert.equal(h.sample({...state,elapsed:1},1).steps.length,0);
});
test('a skipped boot keeps its original lane only across a continuous turn on the same route',()=>{
  for(const change of ['turn','new round','new action','gap','different origin','new route']){
    const u={...actor('A03',1,.15,0,true),passing:true};
    const h=groundHistory(),state={round:1,phase:'action',captains:[u],elapsed:1.10};
    const prints=h.sample(state,state.elapsed).steps;
    assert.equal(prints.length,1);
    if(change==='new round')state.round++;
    if(change==='new action'){
      state.phase='command';h.sample(state,1.11);state.phase='action';
    }
    const at=change==='gap'?1.25:1.15;
    Object.assign(u,{sx:change==='different origin'?2:3,sy:3,x:3,y:4,passing:false,
      stepAt:at,locomotion:{at,index:change==='new route'?0:1,entry:true,exit:false}});
    state.elapsed=at;
    for(let i=0;i<3;i++)h.sample(state,at);
    assert.equal(prints.length,change==='turn'?2:1,change);
    if(change==='turn'){
      assert.equal(prints[1].angle,0);assert.ok(prints[1].y>3);
      assert.ok(prints[1].at>1.10&&prints[1].at<at);
      assert.equal(prints[1].brake,false);
    }
  }
});
