import assert from 'node:assert/strict';
import test from 'node:test';
import {effectCrowding} from '../dist/territos/v17/skill-objects.js';
import {crewReaction} from '../dist/territos/v17/crew-motion.js';

const density=load=>load/(.75+load);

test('each neighbour contributes its own weight at contact, across an edge and up to the diagonal',()=>{
  const impact=Object.freeze({x:2,y:3,id:'SB02',side:1,phase:'impact',at:-.38});
  const release=Object.freeze({x:3,y:3,id:'C09',phase:'release',at:0});
  const passive=Object.freeze({x:2,y:4,type:'shell',at:-.33});
  const shot=Object.freeze({x:7,y:7,tx:2.5,ty:3.5,life:.1,duration:.4});
  const state={skillCues:[impact,release],passiveCues:[passive]};
  const map=effectCrowding(state,0,false,[shot]);
  assert.deepEqual([...map.keys()],[impact,release,passive,shot]);
  assert.equal(map.get(impact),density(.25+.13*.25+.25*.5625));
  assert.equal(map.get(release),density(.5*.25+.25*.5625));
  assert.equal(map.get(passive),density(.5*.25+.25*.5625));
  assert.equal(map.get(shot),density(.5*.5625+.5625+.13*.5625));
  assert.equal(effectCrowding(state,0,true,[shot]),null);
  assert.deepEqual(effectCrowding(state,0,false,[shot]),map);
});

test('crowded volleys retain the exact directed sum in input order, including repeated contacts',()=>{
  const shots=Array.from({length:95},(_,i)=>Object.freeze({
    tx:3+(i%7)/6,ty:3+(i%5)/4,life:(i+1)/100,duration:1
  }));
  shots.push(shots[1]);
  Object.freeze(shots);
  const expected=new Map();
  for(const [i,a] of shots.entries()){
    let load=0;
    for(const [j,b] of shots.entries()){
      if(i===j)continue;
      const d2=(a.tx-b.tx)**2+(a.ty-b.ty)**2;
      if(d2<2)load+=b.life*(1-.5*d2)**2;
    }
    expected.set(a,density(load));
  }
  assert.deepEqual([...effectCrowding({},1,false,shots)],[...expected]);
});

test('unreleased, expired and private events cannot dim a visible contact or carry over between frames',()=>{
  const hit={x:3,y:3,at:0,phase:'impact'};
  const state={
    skillCues:[hit,{...hit,at:-.76},{...hit,at:.01},{...hit,phase:'cast'},
      {...hit,phase:'release',at:-.53},{...hit,phase:'release',id:'C09',at:-.36},
      {phase:'release',effect:'trap',side:1,get x(){assert.fail('private target')}}],
    passiveCues:[{x:3,y:3,at:-.66}],
    get castQueue(){assert.fail('planned target')}
  };
  const shot={tx:3,ty:3,life:.5};
  assert.equal(effectCrowding(state,0,false,[shot]).get(hit),density(1));
  shot.life=0;
  assert.equal(effectCrowding(state,0,false,[shot]),null);
  assert.equal(effectCrowding(state,0,false,[{...shot,tx:4,ty:4,life:.5}]).size,0);
});

test('simultaneous crew gestures keep priority and rewinding never revives an older cue after expiry',()=>{
  const strike=Object.freeze({at:1,duration:.25}),impact=Object.freeze({at:1,result:'predicted'});
  const unit=Object.freeze({strike,impact,healedAt:1});
  assert.deepEqual(crewReaction(unit,1.125,false),{name:'attack',at:1,progress:.5});
  assert.equal(crewReaction({...unit,foreman:true},1.125,false).name,'hit');
  assert.equal(crewReaction(unit,1.25,false),null);
  assert.equal(crewReaction(unit,1.125,true),null);
  const staggered={...unit,healedAt:.75,impact:{at:1.125,result:'graze'}};
  for(const [time,expected] of [[.5,null],[.875,'heal'],[1,'attack'],[1.125,'hit'],[1.5,null],[1,'attack']])
    assert.equal(crewReaction(staggered,time,false)?.name??null,expected);
});
