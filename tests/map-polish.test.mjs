import test from 'node:test';
import assert from 'node:assert/strict';
import {profiles} from '../dist/territos/v17/map-lighting.mjs';
import {groundHistory,LIMITS} from '../dist/territos/v17/field-weather.js';

test('All 20 stages use distinct, immutable art profiles with safe exposure',()=>{
  assert.equal(profiles.length,20);
  assert.equal(new Set(profiles.map(p=>p.name)).size,20);
  assert.equal(new Set(profiles.map(p=>p.tint.join())).size,20);
  for(const [n,p] of profiles.entries()){
    assert.equal(p.stage,n+1);assert.equal(p.region,Math.floor(n/5));
    assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.tint));
    assert.equal(p.tint.length,3);
    for(const x of p.tint)assert.ok(x>=.4&&x<=1.34);
    for(const x of [p.haze,p.strength,p.reach])assert.ok(x>0&&x<=1);
  }
});

test('Rock contact leaves one scar only after landing and breakup leaves debris',()=>{
  const h=groundHistory();
  const cue=Object.freeze({type:'fall',x:4,y:2,at:1});
  const field={environment:{cues:[cue]},elapsed:1.1,round:2};
  assert.equal(h.sample(field,1.1).traces.length,0);
  field.elapsed=1.33;
  assert.equal(h.sample(field,1.33).traces[0].kind,'rubble');
  assert.equal(h.sample(field,1.33).traces.length,1);
  field.environment.cues.push(Object.freeze({...cue,type:'break',at:1.38}));
  field.elapsed=1.4;
  assert.deepEqual(h.sample(field,1.4).traces.map(t=>t.shattered),[false,true]);
  field.round=5;
  assert.equal(h.sample(field,1.8).traces.length,0);
  assert.equal(h.sample({...field,environment:null},1.8).traces.length,0);
});

test('No heat from warnings and no marks outside resolved cells, even at a corner',()=>{
  const h=groundHistory(),pulse=Object.freeze({type:'pulse',x:6,y:6,size:2,at:12});
  const environment={warning:pulse,cues:[]};
  const state={environment,round:3,elapsed:11};
  assert.equal(h.sample(state,11).traces.length,0);
  environment.cues=[pulse];environment.warning=null;
  assert.equal(h.sample(state,12).traces.length,0);
  state.elapsed=12;
  const before=structuredClone(state);
  assert.deepEqual(h.sample(state,12).traces.map(t=>[t.kind,t.x,t.y]),[
    ['fissure',6,6],['fissure',7,6],['fissure',6,7],['fissure',7,7]]);
  assert.equal(h.sample(state,12).traces.length,4);
  assert.deepEqual(state,before);
  environment.cues=Array.from({length:30},()=>({...pulse}));
  assert.equal(h.sample(state,12).traces.length,LIMITS.traces);
  state.elapsed=0;
  assert.equal(h.sample(state,0).traces.length,0);
});
