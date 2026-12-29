import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createEngine} from '../friends/engine.mjs';
import {project} from '../friends/view.mjs';
import '../friends/codec.js';
const source=readFileSync(join(process.env.CORIUM_PLAYER,'campaign-study.js'),'utf8');
function room(){
  const players=[['union','U'],['astra','A']].map(([faction,p])=>({faction,captain:p+'01',squad:[1,2,3,4,5].map(i=>({id:p+'0'+i,level:1}))}));
  return createEngine({source,stage:1,seed:42,players});
}
test('friendly worker validates every squad command and exchanges the two views',()=>{
  const e=room(),s=e.state();
  assert.equal(s.boardSize,10);
  assert.equal(s.mines.length,5);
  for(const side of [0,1]){
    s.corium[side]=2500;
    const send=(action,extra={})=>e.act(side,{type:'corps',role:'guard',action,...extra});
    assert.equal(send('buy',{role:'other'}),false);
    assert.equal(send('cap'),true);
    assert.equal(send('buy'),true);
    assert.equal(send('tier'),true);
    assert.equal(send('target',{index:8,on:true}),false);
    assert.equal(send('target',{index:5,on:true,role:'mining'}),false);
    assert.equal(send('target',{index:5,on:true}),true);
    assert.equal(send('target',{index:5,on:true}),false);
    assert.equal(e.act(side,{type:'trooper'}),false);
    assert.equal(e.act(side,{type:'upgrade',index:0}),false);
    assert.equal(s.troops.find(t=>t.side===side&&t.role==='guard').members.length,2);
    const local=FriendCodec.decode(project(s,side));
    assert.equal(local.corps[0].guard.targets[5],true);
    assert.equal(local.boardSize,10);
    assert.equal(local.corps[1].guard.tier,s.corps[1-side].guard.tier);
    assert.equal(local.corps[1].guard.level,s.corps[1-side].guard.level);
    assert.equal(local.corps[1].guard.targets.some(Boolean),false);
    assert.equal(local.corps[1].guard.preferred,undefined);
    assert.ok(local.troops.every(t=>t.side===0||t.mine===null&&t.face===null));
    assert.ok(!local.mineSelection[1].some(Boolean));
    assert.ok(s.corps[1-side].guard);
  }
  e.step(1);
});
