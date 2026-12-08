import test from 'node:test';
import assert from 'node:assert/strict';
import {readRoster} from '../tools/lab/sim.mjs';
import {aiScenario} from './ai-opponent.mjs';
import {createBattleSession} from './battle-session.mjs';
import {createAiManager} from './ai-manager.mjs';
const uid='11111111-0ca1-4a00-8000-111111111111',other='22222222-0ca1-4a00-8000-222222222222',deck=['U01','U06','U10','U15','U17'];
const account={profile:{user_id:uid},elites:deck.map(elite_id=>({user_id:uid,elite_id,level:1,tier:1})),members:deck.map((elite_id,i)=>({user_id:uid,faction:'union',slot:1,position:i+1,elite_id}))};
const opts={faction:'union',slot:1,difficulty:'normal',stage:1};
test('seeded random AI opponents use only legal canonical roster and preserve player growth',()=>{
 const roster=readRoster(),a=aiScenario(opts,account,roster,17319),b=aiScenario(opts,account,roster,17319);
 assert.deepEqual(a,b);assert.deepEqual(a.decks[0],deck);assert.equal(new Set(a.decks[1]).size,5);
 const variety=new Set(Array.from({length:64},(_,i)=>JSON.stringify(aiScenario(opts,account,roster,i).decks[1])));
 assert.ok(variety.size>30);assert.equal(new Set(Array.from({length:64},(_,i)=>aiScenario(opts,account,roster,i).teams[1])).size,3);
 assert.throws(()=>aiScenario({...opts,slot:2},account,roster,1),/incomplete_squad/);
});
test('native AI difficulty variants preserve base combat stats and deterministic inputs',()=>{
 for(const difficulty of ['easy','normal','hard']){
  const s=aiScenario({...opts,difficulty},account,readRoster(),17319),a=createBattleSession(s),b=createBattleSession(s);
  a.advance(600);b.advance(600);assert.deepEqual(a.checkpoint(),b.checkpoint());assert.equal(a.view(0).aiDifficulty,difficulty);
  assert.equal(a.apply(1,1,{type:'ready',value:true}).ok,false);
 }
});
test('authoritative match manager locks account, server time and archival completion',async()=>{
 let now=0,writes=0,record;
 const m=createAiManager({clock:()=>now,seed:()=>17319,uuid:()=> '33333333-0ca1-4a00-8000-333333333333',archiveStore:{async save(id,r){writes++;record=r;return {ok:true}}}});
 const a=m.start(uid,opts,account);assert.equal(a.view.tick,0);
 assert.throws(()=>m.state(other,a.id),/match_not_found/);
 assert.equal(m.start(uid,opts,account).id,a.id);
 assert.equal(m.state(uid,a.id).view.tick,0);
 const site=a.view.sites[0],berths=Array.from({length:4},(_,i)=>{const j=i+2;return site===0?{x:j,y:7}:site===1?{x:7,y:j}:site===2?{x:j,y:0}:{x:0,y:j}});
 const affordable=a.view.hand.filter(id=>readRoster().find(u=>u.id===id).cost<=a.view.corium[0]);
 let result;
 for(const eliteId of affordable){for(const cell of berths){now+=50;result=m.command(uid,a.id,1,{type:'deploy',eliteId,cell});if(result.command.ok)break}if(result?.command.ok)break}
 assert.equal(result?.command.ok,true);
 for(let i=0;i<100000&&m.state(uid,a.id).state==='running';i++){now+=50;m.sweep()}
 assert.equal(m.state(uid,a.id).state,'completed');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(writes,1);assert.equal(record.source,'live');assert.equal(record.participants[0].userId,uid);assert.equal(record.participants[1].aiDifficulty,'normal');assert.equal(record.events.length,1);
 assert.equal(m.state(uid,a.id).archive,'saved');
});
test('disconnect does not fabricate a match result or payout',()=>{
 let now=0;const m=createAiManager({clock:()=>now,archiveStore:{save(){throw Error('unexpected archive')}}});
 const a=m.start(uid,opts,account);now=120001;m.sweep();assert.equal(m.state(uid,a.id).state,'aborted');
});
