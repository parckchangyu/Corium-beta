import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {once} from 'node:events';
import WebSocket from 'ws';
import {host} from './server.mjs';

const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const decode=new Function(readFileSync(new URL('codec.js',import.meta.url),'utf8')+';return FriendCodec.decode')();
const squad=level=>({faction:'union',captain:'U01',squad:[1,2,3,4,5].map(n=>({id:'U0'+n,level}))});
async function setup(t,options={}){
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
  assert.equal((await b.call('join',{code,access:'beta'})).room.seat,1);
  return {a,b,c,code,token:created.token};
}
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
  assert.equal(x.left,50);assert.equal(y.left,50);assert.equal(x.stageId,2);
  assert.deepEqual(x.site,y.site.slice().reverse());assert.equal(x.enemyHand.length,0);
  assert.deepEqual(x.eliteStats[1],{});
  const original=(await import('./engine.mjs')).createEngine({source,stage:2,seed:9,players:[squad(1),squad(1)]}).state();
  assert.equal(x.eliteStats[0].U01.hp,Math.round(original.eliteStats[0].U01.hp*(rule==='owned'?1.17:1)));
  assert.equal((await a.call('act',{seq:1,op:{type:'ready',round:2,phase:'command'}})).type,'error');
  const action={seq:2,op:{type:'ready',round:1,phase:'command'}};
  assert.equal((await a.call('act',action)).type,'ok');
  assert.equal((await a.call('act',action)).type,'error');
  a.ws.terminate();await once(a.ws,'close');
  assert.equal((await c.call('resume',{code,token})).seq,2);
  const restored=await c.state();assert.equal(restored.ready[0],true);
  assert.equal(restored.eliteStats[0].U01.hp,x.eliteStats[0].U01.hp);
  await b.call('act',action);
  await c.read(m=>m.type==='state'&&(decode(m.data).phase==='action'||decode(m.data).round>1));
  await b.call('surrender');
  const end=m=>m.type==='result';
  assert.equal((await b.read(end)).winner,1);assert.equal((await c.read(end)).winner,0);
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
