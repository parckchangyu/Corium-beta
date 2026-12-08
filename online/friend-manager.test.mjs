import test from 'node:test';
import assert from 'node:assert/strict';
import {createFriendManager} from './friend-manager.mjs';
import {readRoster} from '../tools/lab/sim.mjs';
const a='11111111-0ca1-4a00-8000-111111111111',b='22222222-0ca1-4a00-8000-222222222222',outsider='55555555-0ca1-4a00-8000-555555555555';
const U=['U01','U06','U10','U15','U17'],B=['B01','B06','B12','B15','B17'];
const acct=(uid,faction,deck)=>({profile:{user_id:uid,display_name:faction},elites:deck.map(elite_id=>({user_id:uid,elite_id,level:1,tier:1})),members:deck.map((elite_id,i)=>({user_id:uid,elite_id,faction,slot:1,position:i+1}))});
const x=acct(a,'union',U),y=acct(b,'black_comet',B),op={faction:'union',slot:1,stage:1},gp={faction:'black_comet',slot:1};
test('private room and two verified seats share one native battle with hidden plans and single archive',async()=>{
 let now=0,saves=0,paid=0,record;const m=createFriendManager({clock:()=>now,seed:()=>0,invite:()=> 'a'.repeat(24),archiveStore:{async save(id,r){saves++;record=r}},settleRewards:async()=>{paid++;return {status:'policy_pending',credits:[0,0]}}});
 const room=m.create(a,op,x);assert.equal(room.state,'waiting');
 assert.throws(()=>m.join(a,{...op,code:room.invite},x),/same_account/);
 assert.throws(()=>m.state(outsider,room.id),/room_not_found/);
 const guest=m.join(b,{...gp,code:room.invite},y);assert.equal(guest.seat,1);assert.equal(guest.players[1].slot,1);
 assert.throws(()=>m.join(outsider,{...gp,code:room.invite},acct(outsider,'black_comet',B)),/invite_not_found/);
 assert.equal(m.ready(a,room.id,true,op,x).state,'lobby');
 const s=m.ready(b,room.id,true,gp,y);assert.equal(s.state,'running');
 assert.equal(m.state(a,room.id).view.tick,s.view.tick);
 const first=m.command(a,room.id,1,{type:'deploy',eliteId:'U01',cell:{x:2,y:7}},1,'command');assert.equal(first.command.ok,true);
 const second=m.command(b,room.id,1,{type:'deploy',eliteId:'B01',cell:{x:2,y:0}},1,'command');assert.equal(second.command.ok,true);
 const unit=first.view.elites.find(u=>u.side===0).serial;
 now+=50;assert.equal(m.command(b,room.id,2,{type:'move',unit,cell:{x:2,y:6}},1,'command').command.ok,false);
 assert.equal(m.command(a,room.id,2,{type:'move',unit,cell:{x:2,y:6}},1,'command').command.ok,true);
 assert.equal(Object.hasOwn(m.state(b,room.id).view.elites.find(u=>u.serial===unit),'route'),false);
 assert.equal(m.state(a).id,room.id);assert.equal(m.state(b).id,room.id);
 now+=50;assert.equal(m.command(a,room.id,3,{type:'ready',value:true},1,'command').command.ok,true);
 assert.equal(m.command(b,room.id,2,{type:'ready',value:true},1,'command').command.ok,true);
 now+=50;m.sweep();assert.equal(m.state(a,room.id).view.phase,'action');
 assert.throws(()=>m.command(b,room.id,3,{type:'ready',value:true},1,'command'),/phase_changed/);
 for(let i=0;i<50000&&m.state(a,room.id).state==='running';i++){now+=100;m.sweep();m.state(b,room.id)}
 assert.equal(m.state(a,room.id).state,'completed');await new Promise(resolve=>setImmediate(resolve));
 const final=m.state(b,room.id);assert.equal(final.archive,'saved');assert.equal(saves,1);assert.equal(paid,1);assert.deepEqual(record.participants.map(p=>p.userId),[a,b]);assert.equal(record.events.length,5);
});
test('disconnect and leave never become reward-eligible results',()=>{
 let now=0;const m=createFriendManager({clock:()=>now,seed:()=>0,invite:()=> 'b'.repeat(24),archiveStore:{save(){throw Error('unexpected archive')}}});
 const r=m.create(a,op,x);m.join(b,{...gp,code:r.invite},y);m.ready(a,r.id,true,op,x);m.ready(b,r.id,true,gp,y);
 now=120001;m.sweep();assert.equal(m.state(a,r.id).state,'aborted');assert.equal(m.state(b,r.id).reward,'not_eligible');
});
