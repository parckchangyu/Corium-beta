import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {project} from '../lab/beta/friends/view.mjs';
import '../lab/beta/friends/codec.js';
const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const point=u=>[u.x,u.y];
const dist=(u,v)=>Math.abs(u.x-v.x)+Math.abs(u.y-v.y);
const players=[['union','U'],['astra','A'],['black_comet','B'],['monarch','M']].map(([faction,p])=>({
  faction,captain:p+'01',squad:[1,2,3,4,5].map(i=>({id:p+'0'+i,level:1}))
}));
function room(pair=0){
  const e=createEngine({source,stage:1,seed:42,players:players.slice(pair,pair+2)}),s=e.state();
  s.corium=[1600,1600];
  return {e,s};
}
test('4999 is below the target, 5000 wins for either seat, hull destruction still wins',()=>{
  for(const side of [0,1]){
    const {e,s}=room();
    s.corium[side]=4999;e.step(.05);assert.equal(s.winner,null);
    s.corium[side]=5000;e.step(.05);assert.equal(s.winner,side);
    assert.equal(s.endReason,'ore-goal');
    const k=room();k.s.carrierHP[1-side]=0;k.e.step(.05);
    assert.equal(k.s.winner,side);assert.equal(k.s.endReason,'carrier-destroyed');
  }
});
test('every faction, role and rank uses the same one second step on a clear route',()=>{
  for(const pair of [0,2]){
    const roles=Object.keys(room(pair).s.corps[0]);
    for(const role of roles)for(const tier of [1,2,3]){
      const {e,s}=room(pair);
      for(const side of [0,1]){
        const command=action=>e.act(side,{type:'corps',action,role});
        for(let i=1;i<tier;i++)assert.ok(command('tier'));
        if(role!=='mining')assert.ok(command('buy'));
        const t=s.troops.find(v=>v.side===side&&v.role===role);
        assert.equal(t.members.length,4-tier);
        assert.ok(e.act(side,{type:'squad',serial:t.serial,index:role==='mining'?0:3}));
      }
      e.step(1.05);
      for(const t of s.troops.filter(t=>t.role===role)){
        assert.equal(t.stepDuration,1,[pair,t.side,role,tier,t.x,t.y].join(' '));
      }
    }
  }
});
function action(){
  const {e,s}=room();
  s.troops=[];s.obstacles=[];s.wallCells=new Set();s.environment.rocks=[];
  for(const side of [0,1]){
    const id=(side?s.enemyHand:s.hand)[0];
    assert.ok(e.act(side,{type:'deploy',id,x:4,y:side?9:0}));
    assert.ok(e.act(side,{type:'move',id,x:4,y:side?8:1}));
  }
  s.left=.05;e.step(.1);
  const [a,b]=s.captains;
  assert.equal(a.stepDuration,1);assert.equal(b.stepDuration,1);
  assert.deepEqual(point(a),[4,1]);assert.deepEqual(point(b),[4,8]);
  e.step(1);
  for(const u of [a,b]){
    u.autoShotsLeft=0;u.stepAt=null;u.order=null;u.strike=null;u.windup=null;u.commands=[];
  }
  return {e,s,a,b};
}
test('finished elite walks independently round a rock while the other is still acting',()=>{
  const {e,s,a,b}=action();
  Object.assign(a,{x:1,y:1});s.wallCells.add(12);
  Object.assign(b,{x:3,y:8,autoShotsLeft:3,order:{kind:'guard'},commands:['guard'],actionIndex:0});
  let steps=0,last=-1;
  for(let n=0;n<120;n++){
    const prev={...a};
    e.step(.05);
    assert.ok(dist(a,prev)<=1);
    assert.notDeepEqual(point(a),[2,1]);
    if(dist(a,prev)){
      assert.equal(a.stepDuration,1);assert.equal(a.locomotion.regroup,true);
      assert.deepEqual([a.sx,a.sy],point(prev));
      if(last>=0)assert.ok(Math.abs(a.stepAt-last-1)<1e-6);
      last=a.stepAt;steps++;
    }
  }
  assert.equal(steps,5);assert.deepEqual(point(a),[4,1]);assert.deepEqual(point(b),[3,8]);
  assert.equal(s.phase,'action');
});
test('a late displacement crosses into planning on foot and preserves the next order',()=>{
  const {e,s,a}=action();
  Object.assign(a,{x:1,y:1,autoShotsLeft:2,order:{kind:'guard'},commands:['guard'],actionIndex:0});
  s.time=29.95;s.left=.05;
  e.step(.05);assert.equal(s.phase,'command');assert.deepEqual(point(a),[1,1]);
  assert.ok(e.act(0,{type:'move',id:a.id,x:4,y:2}));
  assert.deepEqual(a.route,[{x:4,y:2}]);
  for(let i=0;i<3;i++){
    e.step(.05);
    for(const seat of [0,1]){
      const frame=FriendCodec.decode(project(s,seat));
      const u=frame.captains.find(v=>v.side===seat);
      assert.deepEqual(point(u),[2+i,1]);assert.equal(u.stepDuration,1);
      assert.equal(u.sx,1+i);
    }
    e.step(.95);
  }
  e.step(.1);assert.deepEqual(point(a),[4,1]);assert.ok(!a.rejoining);
  assert.deepEqual(a.route,[{x:4,y:2}]);
});
test('two returning elites exchange cells with matched passing strides',()=>{
  const {e,s,a,b}=action();
  Object.assign(a,{x:3,y:1});Object.assign(b,{x:4,y:1,post785:{x:3,y:1}});
  e.step(.05);assert.deepEqual(point(a),[4,1]);assert.deepEqual(point(b),[3,1]);
  assert.ok(a.passing&&b.passing);assert.equal(a.stepAt,b.stepAt);
  assert.equal(s.phase,'action');
});

test('a legal five-tile move retains the final tile and the full stride in both seat projections',()=>{
  const pair=[['black_comet','B'],['astra','A']].map(([faction,p])=>({
    faction,captain:p+'06',squad:[6,2,3,4,5].map(i=>({id:p+'0'+i,level:1}))
  }));
  const e=createEngine({source,stage:1,seed:42,players:pair}),s=e.state();
  s.troops=[];s.obstacles=[];s.wallCells=new Set();s.environment.rocks=[];s.corium=[1500,1500];
  const id='B06';
  assert.ok(e.act(0,{type:'deploy',id,x:4,y:0}));
  assert.ok(e.act(0,{type:'move',id,x:9,y:0}));
  s.left=.05;e.step(.1);
  const a=s.captains[0],start=a.stepAt;
  for(let i=0;i<5;i++){
    for(const seat of [0,1]){
      const u=FriendCodec.decode(project(s,seat)).captains.find(c=>c.id===id);
      assert.deepEqual([u.sx,u.x,u.y,u.stepDuration],[4+i,5+i,0,1]);
      assert.ok(Math.abs(u.stepAt-start-i)<1e-6);
    }
    e.step(1);
  }
  assert.equal(a.motion.status,'done');
  assert.equal(a.x,9);assert.ok(!a.motion.failure);
});
