import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {beforeActionEnd} from './test-support.mjs';
const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const players=[0,1].map(()=>({faction:'union',captain:'U06',
  squad:['U06','U04','U10','U17','U14'].map(id=>({id,level:1}))}));

function room(){
  const e=createEngine({source,stage:1,seed:42,players}),s=e.state();
  s.corium=[1500,1500];
  const add=(side,id,x,y)=>{
    assert.ok(e.act(side,{type:'deploy',id,x:4,y:side?9:0}));
    return Object.assign(s.captains.at(-1),{x,y});
  };
  const begin=()=>{for(const seat of [0,1])assert.ok(e.act(seat,{type:'ready',round:s.round,phase:'command'}))};
  return {e,s,add,begin};
}
function closing(s){
  assert.deepEqual([s.phase,s.left,s.time,s.winner],['action',0,30,null]);
}
for(const side of [0,1])test('last tick voyage completes on seat '+side+' without restarting mining or accepting orders',()=>{
  const {e,s,begin}=room();
  begin();beforeActionEnd(e);
  const dest=(s.site[side]+1)%4;
  assert.ok(e.act(side,{type:'sail',index:dest}));
  const departure=s.elapsed;
  e.step(.05);
  closing(s);
  const cargo=()=>JSON.stringify([s.corium,s.deposits,s.troops.map(t=>[t.x,t.y,t.carry,t.progress,t.hp])]);
  const atZero=cargo();
  assert.equal(e.act(1-side,{type:'sail',index:(dest+2)%4}),false);
  assert.equal(e.act(side,{type:'deploy',id:'U10',x:4,y:side?9:0}),false);
  s.pause=true;e.step(3);s.pause=false;
  e.step(1.10);closing(s);
  assert.equal(cargo(),atZero);
  e.step(.05);
  assert.ok(Math.abs(s.elapsed-departure-1.2)<1e-7);
  assert.deepEqual([s.round,s.left,s.phase,s.site[side]],[2,30,'command',dest]);
  assert.equal(cargo(),atZero);
});

test('a 29.95 energy cast may begin, hit exactly once, and coexist with a sailing carrier',()=>{
  const {e,s,add,begin}=room();
  s.troops=[];
  const u=add(0,'U10',1,6),foe=add(1,'U04',2,6);
  begin();
  s.time=s.elapsed=29.95;s.left=.05;
  u.autoShotsLeft=foe.autoShotsLeft=0;
  u.energy=100;
  assert.ok(e.act(1,{type:'sail',index:3}));
  e.step(.05);closing(s);
  assert.equal(s.castQueue[0]?.unit,u);
  assert.equal(foe.curhp,foe.hp);
  foe.energy=100;
  e.step(.55);closing(s);
  assert.equal(u.energyPulse?.id,'PU10');
  const hp=foe.curhp;
  assert.ok(hp<foe.hp);
  assert.equal(s.castQueue.length,0);
  e.step(.6);
  assert.deepEqual([s.phase,s.round,s.left],['command',2,30]);
  assert.equal(foe.curhp,hp);
  assert.equal(u.curhp,u.hp);
  assert.equal(foe.energy,100);
});
test('a 29.95 Steelwing retains its entire two-second flight and settles before round scoring',()=>{
  const {e,s,add,begin}=room();
  s.troops=[];s.round=11;
  const u=add(0,'U06',1,6);
  begin();beforeActionEnd(e);
  assert.ok(e.act(0,{type:'ultimate',id:u.id,x:1,y:6}));
  assert.ok(Math.abs(s.wings[0].at-s.elapsed-2)<1e-7);
  e.step(1.95);closing(s);
  assert.ok(u.live);
  e.step(.05);
  assert.deepEqual([s.phase,s.round,s.left,s.wings.length,u.live],['command',12,30,0,false]);
});

test('a match without energy or any units still has 600 ticks',()=>{
  const {e,s,begin}=room();s.troops=[];s.energyCombat=false;
  begin();beforeActionEnd(e);
  e.step(.05);
  assert.deepEqual([s.round,s.phase,s.left],[2,'command',30]);
});
