import test,{describe} from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {once} from 'node:events';
import WebSocket from 'ws';
import {allocateRoomCode,host,normalizeRoomCode} from './server.mjs';

const deployed=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const legacy=readFileSync(new URL('./fixtures/campaign-study-1.786.js',import.meta.url),'utf8');

// Test both protocol variants, including resume and rematch. Keep the
// health probe separate: it must always describe the release file.
for(const source of [legacy,deployed])describe(source===legacy?'1.786 fixture':'deployed worker',()=>{
function toggleFirstMine(state){
  return source===legacy?{type:'mine',index:0}
    :{type:'corps',role:'mining',action:'target',index:0,on:!state.mineSelection[0][0]};
}
const decode=new Function(readFileSync(new URL('codec.js',import.meta.url),'utf8')+';return FriendCodec.decode')();
const squad=level=>({faction:'union',captain:'U01',squad:[1,2,3,4,5].map(n=>({id:'U0'+n,level}))});
async function setup(t,{joinGuest=true,...options}={}){
  const {server,close}=host({source,local:true,authenticate:async id=>({id,roster:new Map(squad(18).squad.map(u=>[u.id,u.level]))}),...options});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(close);
  const connect=async()=>{
    const ws=new WebSocket('ws://127.0.0.1:'+server.address().port+'/play',{origin:'http://localhost:3031'});
    let counter=0,log=[];
    ws.on('message',buf=>log.push(JSON.parse(String(buf))));
    await once(ws,'open');
    const read=async filter=>{
      const end=Date.now()+3500;
      do{
        const i=log.findIndex(filter);
        if(i>=0)return log.splice(i,1)[0];
        await new Promise(r=>setTimeout(r,8));
      }while(Date.now()<end);
      throw Error('Missing reply for '+filter+' got '+log.slice(0,6).map(m=>m.type+':'+(m.message||'')));
    };
    const call=(type,params={})=>{
      const req=++counter;
      ws.send(JSON.stringify({type,req,...params}));return read(m=>m.req===req);
    };
    return {ws,call,read,state:async()=>decode((await read(m=>m.type==='state')).data)};
  };
  const [a,b,c]=await Promise.all([connect(),connect(),connect()]);
  const created=await a.call('create',{access:'alpha',stage:1,rule:'owned'});
  assert.equal(created.room.seat,0);
  const code=created.room.code;
  const invite=await b.call('preview',{code});
  assert.equal(invite.room.seat,null);assert.ok(!invite.token);
  if(joinGuest)assert.equal((await b.call('join',{code,access:'beta'})).room.seat,1);
  return {a,b,c,code,token:created.token};
}
test('Public codes retry collisions, allow grouped input and preserve legacy invitation case',()=>{
  const tried=[];
  const code=allocateRoomCode({has(candidate){tried.push(candidate);return tried.length===1}});
  assert.equal(tried.length,2);assert.equal(code,tried[1]);
  for(const candidate of tried)assert.match(candidate,/^[A-HJKMNP-Z2-9]{8}$/);
  assert.equal(normalizeRoomCode('  aBcd- ef2 3 '),'ABCDEF23');
  const old='aA_7x9-YtL01Oizm';
  assert.equal(normalizeRoomCode(old),old);
  for(const invalid of [null,[],12345678,'','ABCDEF2','ABCDEFGH2','ABCDEFG_','ABCD!EF23',
    ...[...'0O1ILoil'].map(ch=>'ABCDEF2'+ch)])assert.equal(normalizeRoomCode(invalid),null);
});

test('Manual code preview, join and reconnect keep the seat token private',async t=>{
  const {a,b,c,code,token}=await setup(t,{joinGuest:false});
  assert.match(code,/^[A-HJKMNP-Z2-9]{8}$/);
  assert.match(token,/^[A-Za-z0-9_-]{32}$/);
  const typed=' '+code.slice(0,4).toLowerCase()+'- '+code.slice(4).toLowerCase()+' ';
  const missing=(code[0]==='A'?'B':'A')+code.slice(1);
  for(const type of ['preview','join']){
    const bad=await b.call(type,{code:missing,access:'beta'});
    assert.equal(bad.type,'error');assert.ok(!bad.room&&!bad.token);
  }
  await a.call('ready',{player:squad(18),revision:1});
  const preview=await b.call('preview',{code:typed});
  assert.equal(preview.room.code,code);assert.equal(preview.room.seat,null);
  assert.deepEqual(preview.room.ready,[true,false]);
  assert.ok(!preview.token&&!JSON.stringify(preview).includes(token));
  assert.doesNotMatch(JSON.stringify(preview),/alpha|U01|squad|roster/);
  const joined=await b.call('join',{code:typed,access:'beta'});
  assert.equal(joined.room.code,code);assert.equal(joined.room.seat,1);
  assert.match(joined.token,/^[A-Za-z0-9_-]{32}$/);assert.notEqual(joined.token,token);
  const notice=await a.read(m=>m.type==='room'&&m.room.occupied[1]);
  assert.ok(!notice.token&&!JSON.stringify(notice).includes(joined.token));
  const full=await c.call('preview',{code});
  assert.deepEqual(full.room.occupied,[true,true]);assert.ok(!full.token);
  assert.equal((await c.call('join',{code:typed,access:'gamma'})).message,'입장 마감');
  assert.equal((await c.call('resume',{code:typed,token:code})).type,'error');
  b.ws.terminate();await once(b.ws,'close');
  const back=await c.call('resume',{code:typed,token:joined.token});
  assert.equal(back.room.code,code);assert.equal(back.room.seat,1);
});

test('Expired public codes do not reopen an invitation',async t=>{
  const {a,b,code}=await setup(t,{joinGuest:false,expiry:400});
  assert.equal((await a.read(m=>m.type==='result')).reason,'expired');
  assert.equal((await b.call('preview',{code})).type,'error');
  assert.equal((await b.call('join',{code,access:'beta'})).type,'error');
});

test('owned rules accept matching legacy and migrated token tiers in either direction only',async t=>{
  const roster=level=>new Map(squad(level).squad.map(u=>[u.id,u.level]));
  // An older cloud profile can meet a migrated client or vice versa.
  const {a,b}=await setup(t,{authenticate:async id=>({id,roster:roster(id==='alpha'?18:13)})});
  const ready=(seat,level)=>seat.call('ready',{player:squad(level),revision:1});
  for(const seat of [a,b])for(const mismatched of [12,20,30]){
    assert.equal((await ready(seat,mismatched)).type,'error');
  }
  assert.equal((await ready(a,13)).type,'room');
  assert.equal((await ready(b,18)).room.status,'playing');
  const [host,guest]=await Promise.all([a.state(),b.state()]);
  assert.deepEqual(host.eliteStats[0],guest.eliteStats[0]);
});

for(const rule of ['owned','equal'])test('Private match » '+rule+' ready, lock, stale input, disconnect, resume, concede',async t=>{
  const {a,b,c,code,token}=await setup(t);
  const ready={player:squad(18),revision:1};
  assert.equal((await c.call('join',{code,access:'gamma'})).type,'error');
  assert.equal((await c.call('resume',{code,token:'wrong'})).type,'error');
  assert.equal((await a.call('ready',{...ready,player:squad(30)})).type,'error');
  assert.equal((await b.call('ready',ready)).type,'room');
  const change=await a.call('rules',{rule,stage:2});
  assert.deepEqual(change.room.ready,[false,false]);
  assert.equal((await b.call('ready',ready)).type,'error');
  const update={...ready,revision:change.room.revision};
  await a.call('ready',update);
  const locked=await b.call('ready',update);
  assert.equal(locked.room.status,'playing');
  const [x,y]=await Promise.all([a.state(),b.state()]);
  assert.equal(x.left,30);assert.equal(y.left,30);assert.equal(x.stageId,2);
  assert.deepEqual(x.site,y.site.slice().reverse());assert.equal(x.enemyHand.length,0);
  assert.deepEqual(x.eliteStats[1],{});
  const original=(await import('./engine.mjs')).createEngine({source,stage:2,seed:9,players:[squad(1),squad(1)]}).state();
  for(const seat of [x,y])for(const [id,u] of Object.entries(original.eliteStats[0])){
    for(const key of ['hp','atk','defense','mov','rng','cost'])assert.equal(seat.eliteStats[0][id][key],u[key]);
  }
  assert.equal((await a.call('act',{seq:1,op:{type:'ready',round:2,phase:'command'}})).type,'error');
  const action={seq:2,op:{...toggleFirstMine(x),round:1,phase:'command'}};
  assert.equal((await a.call('act',action)).type,'ok');
  assert.equal((await a.call('act',action)).type,'error');
  a.ws.terminate();await once(a.ws,'close');
  assert.equal((await c.call('resume',{code,token})).seq,2);
  const restored=await c.state();assert.equal(restored.mineSelection[0][0],!x.mineSelection[0][0]);
  assert.equal(restored.eliteStats[0].U01.hp,x.eliteStats[0].U01.hp);
  await b.call('act',action);
  assert.equal((await c.state()).phase,'command');
  await b.call('surrender');
  const end=m=>m.type==='result';
  assert.equal((await b.read(end)).winner,1);assert.equal((await c.read(end)).winner,0);
});
test('Private redraw survives reconnect, charges once and resets on rematch',async t=>{
  const {a,b,c,code,token}=await setup(t);
  const ready={player:squad(18),revision:1};
  await a.call('ready',ready);await b.call('ready',ready);
  const first=await a.state();
  // The historic fixture and the staged worker must both pass while the
  // player rolls over. The redraw fee stays 200 at either starting balance.
  const opening=source.includes('openingCorium:270,')?270:200;
  assert.deepEqual(first.corium,[opening,opening]);
  const act=(peer,seq,op)=>peer.call('act',{seq,match:1,op:{phase:'command',round:1,...op}});
  assert.equal((await act(a,1,{type:'exchange',id:first.hand[0]})).type,'error');
  assert.equal((await act(a,2,{type:'shuffle'})).type,'ok');
  const swapped=decode((await a.read(m=>m.type==='state'&&decode(m.data).handExchanges[0]===1)).data);
  assert.ok(swapped.hand.every(id=>!first.hand.includes(id)));
  assert.deepEqual(swapped.coriumSpent,[0,0]);
  a.ws.terminate();await once(a.ws,'close');
  assert.equal((await c.call('resume',{code,token})).seq,2);
  const restored=await c.state();
  assert.deepEqual(restored.hand,swapped.hand);assert.deepEqual(restored.handExchanges,[1,0]);
  const paid={type:'shuffle',free:true};
  assert.equal((await act(c,3,paid)).type,'ok');
  assert.equal((await act(c,3,paid)).type,'error');
  assert.equal((await act(b,1,{type:'shuffle'})).type,'ok');
  const other=decode((await b.read(m=>m.type==='state'&&decode(m.data).handExchanges[0]===1)).data);
  assert.deepEqual(other.handExchanges,[1,0]);assert.deepEqual(other.coriumSpent,[0,200]);
  assert.deepEqual(other.corium,[opening,opening-200]);
  await b.call('surrender',{match:1});
  for(const peer of [b,c])await peer.call('rematch',{match:1,accept:true});
  for(const peer of [b,c]){
    const fresh=decode((await peer.read(m=>m.type==='state'&&m.match===2)).data);
    assert.deepEqual(fresh.handExchanges,[0,0]);assert.deepEqual(fresh.corium,[opening,opening]);
  }
});

test('Disconnect timeout settles once, both seats see opposite results',async t=>{
  const {a,b,c,code,token}=await setup(t,{grace:80});
  const ready={player:squad(18),revision:1};
  await a.call('ready',ready);await b.call('ready',ready);
  a.ws.terminate();
  assert.equal((await b.read(m=>m.type==='result')).winner,0);
  await c.call('resume',{code,token});
  const closed=await c.read(m=>m.type==='result');
  assert.equal(closed.reason,'disconnect');assert.equal(closed.winner,1);
});

for(const bestOf of [1,3])test('Both seats confirm each rematch; series and stale packets » '+bestOf,async t=>{
  const {a,b,code,token,c}=await setup(t);
  const settings={stage:3,rule:bestOf===3?'equal':'owned',bestOf};
  assert.equal((await b.call('rules',settings)).type,'error');
  assert.equal((await a.call('rules',{...settings,bestOf:5})).type,'error');
  await b.call('ready',{revision:1,player:squad(18)});
  const {room}=await a.call('rules',settings);
  assert.equal(room.bestOf,bestOf);assert.deepEqual(room.ready,[false,false]);
  const ready={revision:room.revision,player:squad(18)};
  await a.call('ready',ready);
  const battle=await b.call('ready',ready);
  assert.equal(battle.room.match,1);assert.equal(battle.room.status,'playing');
  const initial=await a.state();
  const over=(peer,match)=>peer.read(m=>m.type==='room'&&m.room.status==='finished'&&m.room.match===match);
  const vote=(peer,match,accept=true)=>peer.call('rematch',{match,accept});
  assert.equal((await vote(a,1)).type,'error');
  await b.call('surrender',{match:1});
  assert.equal((await a.call('surrender',{match:1})).type,'error');
  for(const peer of [a,b]){
    const finished=(await over(peer,1)).room;
    assert.deepEqual(finished.score,[1,0]);assert.deepEqual(finished.votes,[false,false]);
  }
  assert.deepEqual((await vote(b,1)).room.votes,[false,true]);
  assert.deepEqual((await vote(b,1)).room.votes,[false,true]);
  assert.deepEqual((await vote(b,1,false)).room.votes,[false,false]);
  await vote(a,1);
  a.ws.terminate();await once(a.ws,'close');
  const restored=await c.call('resume',{code,token});
  assert.deepEqual(restored.room.votes,[false,false]);
  assert.deepEqual(restored.room.score,[1,0]);
  assert.equal((await c.read(m=>m.type==='result')).winner,0);
  assert.equal((await vote(b,1)).room.status,'finished');
  const next=(await vote(c,1)).room;
  assert.equal(next.status,'playing');assert.equal(next.match,2);
  assert.deepEqual(next.score,bestOf===3?[1,0]:[0,0]);
  const fresh=decode((await c.read(m=>m.type==='state'&&m.match===2)).data);
  assert.equal(fresh.stageId,initial.stageId);
  assert.deepEqual(fresh.eliteStats[0],initial.eliteStats[0]);
  assert.deepEqual(fresh.squadIds[0],initial.squadIds[0]);
  assert.equal(fresh.round,1);assert.equal(fresh.left,30);
  assert.deepEqual(fresh.ready,[false,false]);assert.ok(!fresh.receipt);
  const act={seq:1,op:{...toggleFirstMine(fresh),phase:'command',round:1}};
  assert.equal((await b.call('act',{match:1,...act})).type,'error');
  assert.equal((await b.call('act',{match:2,...act})).type,'ok');
  assert.equal((await b.call('surrender')).type,'error');
  assert.equal((await b.call('surrender',{match:1})).type,'error');
  await c.call('surrender',{match:2});
  assert.deepEqual((await over(b,2)).room.score,bestOf===3?[1,1]:[0,1]);
  assert.equal((await vote(c,1)).type,'error');
  await vote(c,2);
  assert.equal((await vote(b,2)).room.match,3);
  await b.call('surrender',{match:3});
  assert.deepEqual((await over(b,3)).room.score,bestOf===3?[2,1]:[1,0]);
  await vote(b,3);
  const again=(await vote(c,3)).room;
  assert.equal(again.match,4);assert.deepEqual(again.score,[0,0]);
  await c.call('surrender',{match:4});
  await vote(c,4);await b.call('leave');
  const stop=await c.read(m=>m.type==='room'&&m.room.match===4&&m.room.status==='finished'&&!m.room.votes);
  assert.equal(stop.room.occupied[1],false);
  assert.equal((await vote(c,4)).type,'error');
});

test('A new room for the same account ends previous rematch eligibility',async t=>{
  const {a,b,c}=await setup(t);
  const ready={player:squad(18),revision:1};
  await a.call('ready',ready);await b.call('ready',ready);
  await b.call('surrender');
  await a.call('rematch',{match:1,accept:true});
  const newer=await c.call('create',{access:'alpha',stage:2,rule:'owned',bestOf:3});
  assert.equal(newer.room.bestOf,3);assert.deepEqual(newer.room.score,[0,0]);
  assert.equal((await b.call('rematch',{match:1,accept:true})).type,'error');
  assert.equal((await a.call('rematch',{match:1,accept:true})).type,'error');
});

test('Disconnect in results expires consent without awarding a second point',async t=>{
  const {a,b,c,code,token}=await setup(t,{grace:100});
  const ready={player:squad(18),revision:1};
  await a.call('ready',ready);await b.call('ready',ready);
  await b.call('surrender');await b.call('rematch',{match:1,accept:true});
  a.ws.terminate();
  const ended=await b.read(m=>m.type==='room'&&m.room.status==='finished'&&!m.room.votes);
  assert.deepEqual(ended.room.score,[1,0]);
  const restored=await c.call('resume',{code,token});
  assert.deepEqual(restored.room.score,[1,0]);assert.equal(restored.room.votes,null);
  assert.equal((await c.call('rematch',{match:1,accept:true})).type,'error');
});

test('Ready then disconnect in the lobby keeps the seat and requires two fresh confirmations',async t=>{
  const {a,b,c,token,code}=await setup(t);
  const ready={revision:1,player:squad(18)};
  await a.call('ready',ready);
  await b.read(m=>m.type==='room'&&m.room.ready[0]);
  a.ws.terminate();
  const away=(await b.read(m=>m.type==='room'&&m.room.occupied[0]&&!m.room.connected[0])).room;
  assert.deepEqual(away.ready,[false,false]);
  assert.deepEqual(away.connected,[false,true]);
  assert.equal(away.status,'lobby');
  assert.notEqual(away.revision,ready.revision);
  assert.equal((await b.call('ready',{...ready,revision:away.revision})).type,'error');
  const resumed=(await c.call('resume',{code,token})).room;
  assert.deepEqual(resumed.ready,[false,false]);
  assert.deepEqual(resumed.connected,[true,true]);
  assert.equal((await b.call('ready',ready)).type,'error');
  const fresh={...ready,revision:resumed.revision};
  assert.equal((await b.call('ready',fresh)).room.status,'lobby');
  assert.equal((await c.call('ready',fresh)).room.status,'playing');
  assert.equal((await c.state()).left,30);
});

test('Final totals use the recipient’s seat and survive resuming a result',async t=>{
  const {a,b,c,token,code}=await setup(t);
  const ready={revision:1,player:squad(18)};
  await a.call('ready',ready);await b.call('ready',ready);
  await a.state();
  const action={round:1,phase:'command',type:'shuffle'};
  for(let i=0;i<2;i++)assert.equal((await a.call('act',{seq:1+i,op:{...action,drawCount:i}})).type,'ok');
  await b.call('surrender');
  const first=await a.read(m=>m.type==='result'),second=await b.read(m=>m.type==='result');
  assert.ok(first.corium[0]<first.corium[1]);
  assert.deepEqual(second.corium,first.corium.slice().reverse());
  assert.equal(first.reason,'surrender');
  await c.call('resume',{code,token});
  assert.deepEqual(await c.read(m=>m.type==='result'),first);
});

});

test('Health probe identifies the exact deployed combat worker',async t=>{
  const source=deployed;
  const {server,close}=host({source,local:true});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(close);
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/healthz');
  assert.equal(response.headers.get('x-corium-engine'),createHash('sha256').update(source).digest('hex'));
  assert.deepEqual(await response.json(),{ok:true,game:'corium',protocol:1});
});
