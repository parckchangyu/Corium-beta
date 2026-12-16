import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBattleRead,predictionBrackets} from '../tools/art/battle-read.mjs';

function fixture(){
  const state={elapsed:2,economy:{tactics:{predicted:2}}},audio=[];
  const ui=new Function('state','audio','return ('+makeBattleRead+')()')(state,(k,p)=>audio.push([k,p]));
  const target={id:'B01',side:1,deployment:11,x:3,y:4};
  const order={kind:'attack',to:{x:3,y:4},occupied:true};
  const source={id:'U10',side:0,x:2,y:4,order};
  const shot=(fields={},amount=10)=>ui.receipt({source,target,result:'hit',...fields},amount);
  return {ui,source,target,order,state,audio,shot};
}

test('reacquisition is a per-order, per-recipient display change on the remaining direct hits',()=>{
  const {ui,source,target,order,audio,shot}=fixture();
  const snapshot=JSON.stringify({source,target});
  assert.equal(shot(),null);
  ui.reacquire(source,order,target);
  assert.equal(ui.get(source).kind,'relock');
  assert.equal(audio.length,1);
  assert.equal(audio[0][0],'read/relock');
  for(const meta of [{spread:true},{skill:'C03'},{counter:true},{protecting:target},
    {result:'graze'},{result:'intercept'},{target:{...target}},
    {source:{...source,order:{...order}}}])assert.equal(shot(meta),null);
  assert.equal(shot({},0),null);
  for(let i=0;i<18;i++)assert.equal(shot(),'relock');
  assert.equal(audio.length,1);
  assert.equal(JSON.stringify({source,target}),snapshot);
  ui.breakLock(order);assert.equal(shot(),null);
  ui.reacquire(source,order,target);
  source.order={...order};assert.equal(shot(),null);
});

test('a passive pursuit or a redeployed enemy cannot acquire the old label',()=>{
  const {ui,source,target,order,shot}=fixture();
  ui.reacquire(source,order,target);
  const aim=source.pursuitAim={...order};
  assert.equal(shot(),null);
  ui.reacquire(source,aim,target);
  assert.equal(shot(),'relock');
  target.deployment++;
  assert.equal(shot(),null);
});

test('first positive direct prediction cues once, even for same-tick cover and follow-up shots',()=>{
  const {ui,source,target,order,state,audio,shot}=fixture();
  order.occupied=false;
  assert.equal(ui.waiting(source),true);
  const p={result:'predicted'};
  assert.equal(shot(p,0),null);
  assert.equal(shot({...p,protecting:target}),null);
  assert.equal(shot({...p,spread:true}),null);
  assert.equal(shot({...p,target:{side:1}}),null);
  assert.equal(ui.get(source),null);
  assert.equal(shot(p),'opening');
  const cue=ui.get(source);assert.equal(cue.at,2);assert.equal(cue.target,target);
  assert.equal(ui.waiting(source),false);
  for(let i=0;i<21;i++){state.elapsed+=.45;assert.equal(shot(p),null)}
  assert.equal(audio.length,1);assert.equal(audio[0][0],'read/impact');
  assert.equal(ui.get(source),cue);
  source.order={...order};
  assert.equal(shot(p),'opening');
  assert.equal(audio.length,2);
});

test('reservations follow the projected tile and exclude occupied and structure targets',()=>{
  const {ui,source,order}=fixture();
  assert.equal(ui.waiting(source),false);
  order.occupied=false;order.structure='rock';assert.equal(ui.waiting(source),false);
  const lines=[];
  const g={save(){},restore(){},beginPath(){},moveTo(){},stroke(){},lineTo(x,y){lines.push([x,y])}};
  const e={scale:1,gridPoint:()=>({x:14,y:7}),tileOutline:()=>[{x:0,y:8},{x:12,y:0},{x:28,y:6},{x:16,y:14}]};
  predictionBrackets(g,e,order.to);
  assert.equal(lines.length,8);assert.ok(lines.flat().every(Number.isFinite));
});
