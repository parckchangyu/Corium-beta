// Run the browser protocol with a recording transport and controllable
// account, hash, socket events and timers. No account service is contacted.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const client=readFileSync(new URL('client.js',import.meta.url),'utf8');
const frame=()=>new Promise(resolve=>setImmediate(resolve));

function tab({endpoint='wss://match.test/play',hash='',host='field.test',search='',academy=false,cold=0}={}){
  const requests=[],sockets=[],storage=new Map(),timers=new Set(),messages=[];
  class WebSocket{
    static OPEN=1;
    constructor(url){
      this.url=url;this.readyState=0;sockets.push(this);
      if(sockets.length>cold)queueMicrotask(()=>{this.readyState=1;this.onopen()});
    }
    send(raw){requests.push(JSON.parse(raw))}
    reply(msg){this.onmessage({data:JSON.stringify(msg)})}
    close(){this.readyState=3;this.onclose()}
  }
  const timer=(fn,delay)=>{const row={fn,delay};timers.add(row);return row};
  const run=delay=>{
    const due=[...timers].find(t=>t.delay===delay);
    assert.ok(due,'Expected timer '+delay);timers.delete(due);due.fn();
  };
  const button={},events={};
  const ctx={
    location:{hostname:host,search,hash,pathname:'/'},
    history:{replaceState(_,__,path){ctx.location.hash=path.includes('#')?path.slice(path.indexOf('#')):''}},
    window:{addEventListener(k,fn){events[k]=fn}},events,setTimeout:timer,clearTimeout:r=>timers.delete(r),
    setInterval(fn){ctx.visit=fn},
    document:{addEventListener(k,fn){events[k]=fn},getElementById(){return null},querySelector(){return null}},
    clock:0,performance:{now:()=>ctx.clock},crypto,WebSocket,console,activeProfile:':beta:fixture',profileData:{},state:null,
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    inAcademy:()=>academy,
    CoriumFriendReady:()=>true,CoriumFriendAccess:async()=>'account-access-fixture',
    CoriumLobby:{refresh(){},error:text=>messages.push(text)},toast:text=>messages.push(text),
    $:id=>id==='friends'?button:null,
    showMenu(name){ctx.menu=name},Expedition:{friendsScreen(){ctx.mounted=true}},
    FriendField:{active:()=>ctx.state?.matchMode==='friend',receive:(s,silent)=>{ctx.state=s;ctx.silent=silent},
      result:result=>ctx.result=result,updateResult:()=>ctx.updates=(ctx.updates||0)+1,
      reset:()=>{if(ctx.state?.matchMode==='friend')ctx.state=null}},
    FriendCodec:{decode:s=>s}
  };
  vm.runInNewContext(client.replace('__FRIEND_ENDPOINT__',JSON.stringify(endpoint)),ctx);
  return {ctx,link:ctx.FriendLink,requests,sockets,storage,messages,run,button,timers};
}
const code='ABC1234';
const room={code,seat:0,ready:[false,false],occupied:[true,false],rule:'owned',stage:1,status:'lobby',revision:7};
const data={matchMode:'friend',winner:null,phase:'command',round:3,elapsed:12};
async function create(t){
  t.run(0);
  const task=t.link.create({stage:1,rule:'owned'});await frame();
  t.sockets[0].reply({type:'room',room,req:t.requests[0].req,token:'seat-fixture',seq:0});
  await task;
}

test('preview waits for account, academy completion, and any active campaign',async()=>{
  const t=tab({hash:'#friend='+code,academy:true});
  t.run(0);assert(!t.link.available());assert(!t.ctx.mounted);
  t.ctx.inAcademy=()=>false;t.ctx.activeProfile=null;t.ctx.visit();
  assert(!t.link.available());assert(!t.ctx.mounted);
  t.ctx.activeProfile=':beta:fixture';t.ctx.state={matchMode:'campaign',winner:null};
  t.ctx.visit();assert(!t.ctx.mounted);
  t.ctx.state=null;t.ctx.visit();await frame();
  assert(t.ctx.mounted);assert.equal(t.requests.length,1);
  assert.deepEqual(t.requests[0],{type:'preview',code,req:1});
  t.sockets[0].reply({type:'room',room:{...room,seat:null},req:1});
  assert.equal(t.link.room().seat,null);
  const join=t.link.join(code);await frame();
  assert.equal(t.requests[1].access,'account-access-fixture');
  t.sockets[0].reply({type:'room',room:{...room,seat:1},token:'guest-seat-fixture',req:2});
  await join;assert.equal(t.link.room().seat,1);
  assert(!JSON.stringify([...t.storage]).includes('account-access-fixture'));
  assert(!t.sockets[0].url.includes('fixture'));
});

test('accepted room, rule revision, ordered operations, reconnect and exit',async()=>{
  const t=tab();await create(t);
  const [first]=t.sockets;
  assert.deepEqual(t.requests[0],{type:'create',stage:1,rule:'owned',req:1,access:'account-access-fixture'});
  const player={faction:'union',squad:[{id:'U01',level:18}],captain:'U01'};
  const ready=t.link.ready(player);await frame();
  assert.deepEqual(t.requests[1],{type:'ready',req:2,player,revision:7});
  first.reply({type:'room',room:{...room,status:'playing'},req:2,seq:0});await ready;
  first.reply({type:'state',data});assert.equal(t.ctx.state.round,3);
  assert(t.link.act({type:'ready'}));
  assert.deepEqual(t.requests[2],{type:'act',req:3,seq:1,op:{type:'ready',phase:'command',round:3}});
  first.close();assert(!t.link.act({type:'ready'}));t.run(500);await frame();
  assert.equal(t.requests.length,4);
  assert.deepEqual(t.requests[3],{type:'resume',req:4,code,token:'seat-fixture'});
  const next=t.sockets[1];
  next.reply({type:'room',room:{...room,status:'playing'},req:4,seq:2});
  next.reply({type:'state',data:{...data,round:4}});
  assert.equal(t.ctx.silent,true);
  next.reply({type:'state',data:{...data,round:4}});
  assert.equal(t.ctx.silent,false);
  first.reply({type:'state',data});assert.equal(t.ctx.state.round,4);
  assert(t.link.act({type:'guard',id:'U01'}));assert.equal(t.requests[4].seq,3);
  next.reply({type:'ok',req:5});next.reply({type:'result',winner:2,reason:'battle'});
  assert.equal(t.ctx.result.winner,2);assert.equal(t.storage.size,0);
  assert(!t.link.act({type:'ready'}));
  const exit=t.link.leave();await frame();next.reply({type:'ok',req:6});await exit;
  assert.equal(t.link.room(),null);assert.equal(t.ctx.state,null);assert.equal(next.readyState,3);
});

test('a local test ticket cannot be used for a portal or on a deployed client',async()=>{
  const endpoint='ws://127.0.0.1:9831/play';
  const t=tab({host:'localhost',endpoint});await create(t);
  assert.match(t.requests[0].access,/^local-/);
  assert(!tab({host:'localhost',endpoint,search:'?portal'}).link.available());
  assert(!tab({endpoint}).link.available());assert(!tab({endpoint:''}).link.available());
  t.ctx.activeProfile=':beta:different';t.ctx.visit();
  assert.equal(t.sockets[0].readyState,3);
  assert.equal(t.link.room(),null);assert.equal(t.requests.length,1);
});


test('a seat resumed in another tab is not repeatedly reclaimed',async()=>{
  const t=tab();await create(t);
  t.sockets[0].reply({type:'state',data});
  t.sockets[0].onclose({code:4001});await frame();
  assert.equal(t.link.room(),null);
  assert.equal(t.storage.size,0);
  t.ctx.visit();assert.equal(t.sockets.length,1);
});

test('Retry initial handshakes only, never a transmitted create or join',async()=>{
  for(const operation of ['create','join']){
    const t=tab({cold:2});t.run(0);
    const task=operation==='create'?t.link.create({stage:2,rule:'equal',bestOf:3}):t.link.join(code);
    await frame();assert.equal(t.link.starting(),1);assert.equal(t.requests.length,0);
    t.run(15000);await frame();assert.equal(t.link.starting(),2);
    t.run(2000);await frame();t.sockets[1].close();await frame();
    assert.equal(t.requests.length,0);t.run(4000);await frame();
    assert.equal(t.link.starting(),0);assert.equal(t.requests.length,1);
    assert.equal(t.requests[0].type,operation);
    if(operation==='create')assert.equal(t.requests[0].bestOf,3);
    const rejection=assert.rejects(task);
    t.sockets[2].close();await rejection;
    assert.equal(t.timers.size,0);assert.equal(t.storage.size,0);
  }
});

test('Cancel or change account during cold startup prevents late connections',async()=>{
  for(const stage of ['account','connect','delay','changed']){
    const t=tab({cold:1});t.run(0);
    const task=assert.rejects(t.link.create({stage:1,rule:'owned'}));
    if(stage!=='account')await frame();
    if(stage==='delay'){t.sockets[0].close();await frame()}
    if(stage==='changed'){t.ctx.activeProfile=':beta:next';t.ctx.visit()}
    else t.link.cancelStart();
    await task;
    assert.equal(t.requests.length,0);assert.equal(t.timers.size,0);
    assert.equal(t.link.starting(),0);assert.equal(t.link.room(),null);
  }
  const t=tab({cold:1,hash:'#friend='+code});
  t.run(0);await frame();t.link.cancelStart();await frame();t.ctx.visit();
  assert.equal(t.ctx.location.hash,'');assert.equal(t.requests.length,0);
});

test('Rematch restores a finished seat, starts a fresh match, and ignores late packets',async()=>{
  const t=tab();await create(t);
  const ws=t.sockets[0];
  const playing={...room,bestOf:3,match:1,score:[0,0],status:'playing',votes:null};
  ws.reply({type:'room',room:playing});ws.reply({type:'state',match:1,data});
  const finished={...playing,status:'finished',score:[0,1],votes:[false,false]};
  ws.reply({type:'room',room:finished});
  ws.reply({type:'result',match:1,winner:1,reason:'surrender'});
  assert.equal(t.storage.size,1);
  ws.close();await assert.rejects(t.link.rematch(true));t.run(500);await frame();
  const resumed=t.sockets[1];
  assert.equal(t.requests[1].type,'resume');
  resumed.reply({type:'room',room:finished,req:2});
  resumed.reply({type:'result',match:1,winner:1,reason:'surrender'});
  const vote=t.link.rematch(true);await frame();
  assert.deepEqual(t.requests[2],{req:3,type:'rematch',match:1,accept:true});
  resumed.reply({type:'room',room:{...finished,votes:[true,false]},req:3});
  await vote;assert(t.ctx.updates>0);
  resumed.reply({type:'room',room:{...playing,score:[0,1],match:2}});
  assert.equal(t.ctx.state,null);
  resumed.reply({type:'state',match:2,data:{...data,round:1}});
  resumed.reply({type:'state',match:1,data});
  resumed.reply({type:'result',match:1,winner:0,reason:'surrender'});
  assert.equal(t.ctx.state.round,1);
  assert(t.link.act({type:'guard'}));assert.equal(t.requests[3].match,2);
  const end=t.link.surrender();await frame();
  assert.equal(t.requests[4].match,2);resumed.reply({type:'ok',req:5});await end;
  resumed.reply({type:'room',room:{...finished,match:2,score:[0,2]}});
  resumed.reply({type:'result',match:2,winner:1,reason:'surrender'});
  resumed.reply({type:'room',room:{...finished,match:2,score:[0,2],votes:null}});
  assert.equal(t.storage.size,0);await assert.rejects(t.link.rematch(true));
});

test('An expired, unavailable or disconnected invite returns to code entry without retrying or creating',async()=>{
  for(const cause of ['만료된 초대','입장 마감','closed']){
    const t=tab({hash:'#friend=AB3DEF58'});
    t.run(0);await frame();
    assert.equal(t.link.code(),'AB3DEF58');
    if(cause==='closed')t.sockets[0].close();
    else t.sockets[0].reply({type:'error',req:1,message:cause});
    await frame();t.ctx.visit();await frame();
    assert.equal(t.ctx.location.hash,'');
    assert.equal(t.link.room(),null);
    assert.equal(t.link.code(),'');
    assert.equal(t.link.starting(),0);
    assert.equal(t.requests.length,1);
    assert.equal(t.messages.at(-1),cause==='closed'?'초대 링크·연결 확인':cause);
    const task=t.link.join('AAAA2222');
    await frame();assert.equal(t.requests[1].code,'AAAA2222');
    t.sockets.at(-1).reply({type:'room',room:{...room,seat:1,code:'AAAA2222'},req:2,token:'second-seat'});
    await task;assert.equal(t.link.room().seat,1);
  }
});

test('A new invite supersedes a cold preview without losing the second hash',async()=>{
  const t=tab({hash:'#friend=AB3DEF58',cold:1});
  t.run(0);await frame();
  t.ctx.location.hash='#friend=AAAA2222';t.ctx.visit();await frame();
  assert.equal(t.ctx.location.hash,'#friend=AAAA2222');
  assert.equal(t.link.code(),'AAAA2222');assert.equal(t.requests.length,1);
  assert.deepEqual(t.requests[0],{type:'preview',code:'AAAA2222',req:1});
  t.sockets.at(-1).reply({type:'room',room:{...room,seat:null,code:'AAAA2222'},req:1});
  await frame();assert.equal(t.link.room().code,'AAAA2222');
});

test('Lobby is refreshed on disconnect and resumed once, without resending ready',async()=>{
  const t=tab();await create(t);
  const waits=[];
  t.ctx.CoriumLobby.refresh=()=>waits.push(t.link.waiting());
  t.sockets[0].close();assert.equal(waits.at(-1),true);
  await assert.rejects(t.link.ready({}),/연결 중/);
  t.run(500);await frame();
  t.sockets[1].reply({type:'room',room,req:2});
  assert.equal(waits.at(-1),false);
  assert.deepEqual(t.requests.map(r=>r.type),['create','resume']);
});

test('late frames cannot rewind orders or keep an interrupted match alive',async()=>{
  const t=tab();await create(t);
  const [ws]=t.sockets,ctx=t.ctx;
  ctx.FriendField.connection=late=>ctx.late=late;
  const send=extra=>ws.reply({type:'state',data:{...data,...extra}});
  send({phase:'action'});
  ctx.clock=1300;
  send({round:2,elapsed:13});send({elapsed:12});send({phase:'action',elapsed:11});
  ctx.visit();
  assert.equal(ctx.late,true);assert.equal(ctx.state.phase,'action');
  assert(!t.link.act({type:'guard'}));assert.equal(t.requests.length,1);
  send({phase:'action',change:1});ctx.visit();
  assert.equal(ctx.state.change,1);assert.equal(ctx.late,false);
  assert(t.link.act({type:'skill'}));assert.equal(t.requests[1].seq,1);
  assert.deepEqual(t.requests[1].op,{type:'skill',round:3,phase:'action'});
  ctx.document.hidden=true;ctx.clock=9400;ctx.visit();assert.equal(ws.readyState,1);
  ctx.document.hidden=false;ctx.visit();assert.equal(ws.readyState,1);
  ctx.clock+=700;ctx.visit();assert.equal(ws.readyState,3);
  t.run(500);await frame();
  const second=t.sockets[1];second.reply({type:'room',room:{...room,status:'playing'},req:3,seq:1});
  assert(!t.link.act({type:'skill'}));
  second.reply({type:'state',data:{...data,round:4,elapsed:13}});
  assert.deepEqual(t.requests.map(r=>r.type),['create','act','resume']);
  assert(t.link.act({type:'ready'}));assert.equal(t.requests.at(-1).seq,2);
});

test('295 · mobile foreground events request a single projection before orders resume',async()=>{
  const t=tab();await create(t);
  const {ctx}=t;
  t.sockets[0].reply({type:'state',data});
  ctx.document.hidden=true;t.sockets[0].close();ctx.events.online();
  assert.equal(t.sockets.length,1);
  ctx.document.hidden=false;ctx.events.visibilitychange();ctx.events.online();ctx.events.pageshow();
  await frame();
  assert.equal(t.sockets.length,2);
  assert.deepEqual(t.requests.map(r=>r.type),['create','resume']);
  t.sockets[1].reply({type:'room',req:2,room:{...room,status:'playing'},seq:5});
  assert(!t.link.act({type:'ready'}));
  t.sockets[1].reply({type:'state',data:{...data,elapsed:13}});
  assert(t.link.act({type:'ready'}));assert.equal(t.requests.at(-1).seq,6);
  assert(![...t.timers].some(t=>t.delay===500));
});
