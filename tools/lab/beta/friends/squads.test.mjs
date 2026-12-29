import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createEngine} from './engine.mjs';
import {project} from './view.mjs';
import './codec.js';
const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
function room(){
  const players=[['union','U'],['astra','A']].map(([faction,p])=>({faction,captain:p+'01',squad:[1,2,3,4,5].map(i=>({id:p+'0'+i,level:1}))}));
  return createEngine({source,stage:1,seed:42,players});
}
test('friendly worker validates every squad command and exchanges the two views',()=>{
  const e=room(),s=e.state();
  assert.equal(s.boardSize,10);
  assert.equal(s.mines.length,3);
  for(const side of [0,1]){
    s.corium[side]=2500;
    const send=(action,extra={})=>e.act(side,{type:'corps',role:'guard',action,...extra});
    assert.equal(send('buy',{role:'other'}),false);
    assert.equal(send('cap'),true);
    assert.equal(send('buy'),true);
    assert.equal(send('tier'),true);
    assert.equal(send('target',{index:8,on:true}),false);
    assert.equal(send('target',{index:3,on:true,role:'mining'}),false);
    for(const role of ['guard','rush','control','support','sniper','fire']){
      for(const index of [0,3])for(const on of [true,false])
        assert.equal(send('target',{index,on,role}),false);
    }
    const index=s.mineSelection[side].findIndex(on=>!on);
    assert.ok(index>=0);
    assert.equal(send('target',{index,on:true,role:'mining'}),true);
    assert.equal(send('target',{index,on:true,role:'mining'}),false);
    assert.equal(e.act(side,{type:'trooper'}),false);
    assert.equal(e.act(side,{type:'upgrade',index:0}),false);
    assert.equal(s.troops.find(t=>t.side===side&&t.role==='guard').members.length,2);
    const local=FriendCodec.decode(project(s,side));
    assert.equal(local.corps[0].mining.targets[index],true);
    assert.equal(local.corps[0].mining.preferred,index);
    assert.equal(local.corps[1].mining.targets.some(Boolean),false);
    assert.equal(local.corps[1].mining.preferred,undefined);
    assert.equal(local.boardSize,10);
    assert.deepEqual(local.mines,s.mines);
    assert.deepEqual(local.mineFaces.map(group=>group.length),[2,1,1]);
    assert.equal(local.mineSelection[0].length,3);
    assert.equal(e.act(side,{type:'mine',index:3,on:true}),false);
    assert.equal(local.corps[1].guard.tier,s.corps[1-side].guard.tier);
    assert.equal(local.corps[1].guard.level,s.corps[1-side].guard.level);
    assert.equal(local.corps[1].guard.targets.some(Boolean),false);
    assert.equal(local.corps[1].guard.preferred,undefined);
    assert.ok(local.troops.every(t=>t.side===0||t.mine===null&&t.face===null));
    assert.ok(!local.mineSelection[1].some(Boolean));
    assert.ok(s.corps[1-side].guard);
  }
  e.step(3);
  for(const side of [0,1]){
    const guard=s.troops.find(t=>t.side===side&&t.role==='guard');
    assert.ok(Number.isInteger(guard.post));
    const local=FriendCodec.decode(project(s,side));
    const opponent=local.troops.filter(t=>t.side===1);
    assert.ok(opponent.some(t=>t.role==='guard'));
    assert.ok(opponent.every(t=>t.mine==null&&t.face==null&&t.post==null&&t.duty==null&&t.focusKey==null));
  }
});

test('automatic deployment and combat replay identically for either clock subdivision in a friendly room',()=>{
  const play=steps=>{
    const e=room(),s=e.state();
    for(const side of [0,1]){
      s.corium[side]=2500;
      for(const role of ['guard','rush','control','support','sniper','fire'])
        assert.ok(e.act(side,{type:'corps',role,action:'buy'}));
    }
    for(const dt of steps)e.step(dt);
    assert.equal(s.spawns[0],7);assert.equal(s.spawns[1],7);
    assert.ok(s.troops.some(t=>t.hp<t.maxhp)||s.troops.length<14);
    return {hp:s.carrierHP,stock:s.corium,miners:s.mineSelection,
      troops:s.troops.map(t=>[t.side,t.serial,t.role,t.x,t.y,t.hp,t.mine,t.post,t.duty,t.focusKey,
        t.members.map(m=>[m.hp,m.nextAt,m.strike?.at])])};
  };
  assert.deepEqual(play([20]),play(Array(80).fill(.25)));
});

test('both seats can reinforce during action, but a new elite cannot react until the following command',()=>{
  const e=room(),s=e.state();
  s.corium=[900,900];s.left=.05;e.step(.12);
  assert.equal(s.phase,'action');
  for(const side of [0,1]){
    const [id]=side?s.enemyHand:s.hand;
    const [x,y]=[[4,9],[9,4],[4,0],[0,4]][s.site[side]];
    const buy={type:'corps',role:'rush',action:'buy'};
    assert.equal(e.act(side,{...buy,phase:'command'}),false);
    assert.equal(e.act(side,buy),true);
    assert.equal(e.act(side,{...buy,action:'tier'}),false);
    assert.equal(e.act(side,{type:'deploy',id,x,y}),true);
    const cp=s.captains.at(-1);
    assert.equal(cp.waitingRound,s.round);
    for(const type of ['evade','pursue','withdraw','ultimate','guard'])
      assert.equal(e.act(side,{type,id,deployment:cp.deployment}),false);
    const own=FriendCodec.decode(project(s,side));
    assert.ok(own.captains.some(u=>u.side===0&&u.id===id&&u.waitingRound===s.round));
  }
  e.step(.2);
  assert.ok(s.troops.filter(t=>t.role==='rush').every(t=>t.stepAt!=null));
  e.step(s.actionDeadline-s.time+.1);
  assert.equal(s.phase,'command');
  for(const cp of s.captains)
    assert.ok(e.act(cp.side,{type:'withdraw',id:cp.id,deployment:cp.deployment}));
});

test('10x10 orders stay private, run on the server and then reach both seats in world coordinates',()=>{
  const e=room(),s=e.state();
  assert.deepEqual(s.site,[2,0]);
  s.corium=[900,900];
  const view=seat=>FriendCodec.decode(JSON.parse(JSON.stringify(project(s,seat))));
  for(const side of [0,1]){
    const id=view(side).hand[0],y=side?9:0;
    assert.ok(e.act(side,{type:'deploy',id,x:4,y}));
    const unit=s.captains.find(c=>c.side===side);
    const op={type:'move',id,deployment:unit.deployment,x:4,y:side?8:1};
    for(const bad of [{x:10},{y:-1},{y:10},{x:4.5},{deployment:unit.deployment+1}])
      assert.equal(e.act(side,{...op,...bad}),false);
    assert.ok(e.act(side,op));
    assert.deepEqual(view(side).captains.find(c=>!c.side).route,[{x:4,y:op.y}]);
    assert.deepEqual(view(1-side).captains.find(c=>c.side).route,[]);
  }
  e.step(s.left+.1);
  for(const seat of [0,1]){
    const frame=view(seat);
    assert.equal(frame.phase,'action');
    for(const unit of frame.captains){
      const side=unit.side^seat;
      assert.equal(unit.x,4);assert.equal(unit.y,side?8:1);
      assert.equal(unit.id,s.captains.find(c=>c.side===side).id);
      assert.deepEqual(unit.actionCommands,['evade','pursue']);
    }
  }
});
