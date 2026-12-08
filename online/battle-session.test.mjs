import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleSession,replayBattle} from './battle-session.mjs';
const base={mode:'friend_match',seed:17319,stage:1,teams:['union','black_comet'],decks:[['U01','U06','U10','U15','U17'],['B01','B06','B12','B15','B17']],sites:[0,2]};
test('native friend battle isolates seats and hides pending plans; replay produces the same checkpoint',()=>{
 const a=createBattleSession(base);a.advance(100);
 assert.equal(a.view(0).elites.length,0);assert.deepEqual(a.view(0).ready,[false,false]);
 assert.ok(a.view(0).hand.every(id=>id.startsWith('U')));assert.ok(a.view(1).hand.every(id=>id.startsWith('B')));
 const p0=a.view(0).hand[0],p1=a.view(1).hand[0];
 // Both decks' captains are affordable at this opening.
 assert.equal(a.apply(0,1,{type:'deploy',eliteId:p0,cell:{x:2,y:7}}).ok,true);
 assert.equal(a.apply(1,1,{type:'deploy',eliteId:p1,cell:{x:2,y:0}}).ok,true);
 const serial=a.view(0).elites.find(u=>u.side===0).serial;
 const move={type:'move',unit:serial,cell:{x:2,y:6}};
 assert.equal(a.apply(1,2,move).ok,false);assert.equal(a.apply(0,2,move).ok,true);
 assert.ok(a.view(0).elites.find(u=>u.serial===serial).route.length);
 assert.equal(Object.hasOwn(a.view(1).elites.find(u=>u.serial===serial),'route'),false);
 assert.equal(a.apply(0,2,move).duplicate,true);
 assert.equal(a.apply(0,3,{type:'ready',value:true}).ok,true);
 assert.equal(a.apply(1,2,{type:'ready',value:true}).ok,true);
 a.advance(1);assert.equal(a.view(0).phase,'action');a.advance(120);
 const b=createBattleSession(base);let at=0;
 for(const e of a.history()){if(e.tick>at)b.advance(e.tick-at);at=e.tick;assert.equal(b.apply(e.seat,e.seq,e.command).ok,true)}
 b.advance(a.result().tick-at);assert.deepEqual(b.checkpoint(),a.checkpoint());
 const archived=a.replayRecord();assert.deepEqual(replayBattle(archived).checkpoint(),a.checkpoint());assert.throws(()=>replayBattle({...archived,checkpointHash:'bad'}),/replay_checkpoint_mismatch/);
});
test('AI and campaign use the native planner; simulation finishes; AI seats reject external input',()=>{
 for(const mode of ['campaign','ai_battle']){const a=createBattleSession({...base,mode});a.advance(100);assert.ok(a.view(0).ready[1]||a.view(0).elites.some(u=>u.side===1));assert.equal(a.apply(1,1,{type:'ready',value:true}).ok,false)}
 const a=createBattleSession({...base,mode:'simulation'});while(!a.result().complete&&a.result().tick<30000)a.advance(1200);assert.equal(a.result().complete,true);
});
test('growth metadata is seat-specific and fails closed without a trusted policy',()=>{
 const deck=base.decks[0],scenario={...base,teams:['union','union'],decks:[deck,deck],growth:[deck.map((id,i)=>({id,level:i===0?2:1,tier:1})),deck.map(id=>({id,level:1,tier:1}))]};
 assert.throws(()=>createBattleSession(scenario),/growth_policy_unavailable/);
 const g=createBattleSession(scenario,{resolveGrowth:u=>({hp:u.hp+10})});
 assert.equal(g.apply(0,1,{type:'deploy',eliteId:deck[0],cell:{x:2,y:7}}).ok,true);
 assert.equal(g.apply(1,1,{type:'deploy',eliteId:deck[0],cell:{x:2,y:0}}).ok,true);
 const u=g.view(0).elites;assert.equal(u[0].maxHp,u[1].maxHp+10);
});

test('strict event shape, no AI in a 30-second command window, and server-side round timing',()=>{
 const a=createBattleSession(base);
 assert.equal(a.apply(0,1,{type:'ready',value:true,privateData:'not a game command'}).error,'invalid_command_shape');
 assert.equal(a.apply(0,1,{type:'move',unit:1,cell:{x:2,y:6,secret:1}}).error,'invalid_command_shape');
 a.advance(599);assert.equal(a.view(0).phase,'command');assert.deepEqual(a.view(0).ready,[false,false]);assert.equal(a.history().length,0);
 a.advance(3);assert.ok(a.view(0).round>1||a.view(0).phase==='action');
});
