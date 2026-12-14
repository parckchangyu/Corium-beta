import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from '../tools/lab/campaign-ai.mjs';
import {predict,train} from '../supabase/functions/corium-beta/network.mjs';
test('AI studies cover every map, swap sides and use unseen seeds',()=>{
  const a=setup('dist','train',1,'combined'),b=setup('dist','holdout',1,'combined');
  assert.equal(new Set(a.tasks.map(t=>t.scenario.stage)).size,20);
  for(let i=0;i<a.tasks.length;i+=2){
    const u=a.tasks[i].scenario,v=a.tasks[i+1].scenario;
    assert.equal(u.seed,v.seed);
    assert.deepEqual(u.decks,v.decks.slice().reverse());
    assert.equal(u.campaignDifficulty,true);
    assert.notEqual(u.seed,b.tasks[i].scenario.seed);
    assert.notEqual(u.teams[0],u.teams[1]);
  }
});
test('deep predictor learns from lab and consenting groups, isolates evaluation, retains no names',()=>{
  const row=i=>({x:Array(11).fill(i%2),y:i%2,split:i<80?'train':'holdout'});
  const sim=Array.from({length:100},(_,i)=>row(i));
  const live=Array.from({length:30},(_,i)=>({...row(i),group:'test-person-'+i%6}));
  const model=train(sim,live);
  assert.deepEqual(model.net.map(a=>a.length),[12,6,1]);
  assert.equal(model.report.human,20);
  assert.equal(model.report.humanTest.count,10);
  assert.equal(model.report.labTest.count,20);
  assert.ok(model.report.labTest.brier<model.report.labTest.baseline);
  assert.ok(predict(model.net,row(0).x)<predict(model.net,row(1).x));
  assert.ok(!JSON.stringify(model).includes('test-person'));
  assert.equal(train(sim).report.humanTest,null);
  assert.throws(()=>train(sim.slice(0,75)));
  assert.deepEqual(model.net,train(sim.map(r=>r.split==='holdout'?{...r,y:1-r.y}:r),live).net);
});
