// Run the browser protocol with a recording transport and controllable
// account, hash, socket events and timers. No account service is contacted.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const client=readFileSync(new URL('client.js',import.meta.url),'utf8');
const frame=()=>new Promise(resolve=>setImmediate(resolve));

function tab({endpoint='wss://match.test/play',hash='',host='field.test',search='',academy=false}={}){
  const requests=[],sockets=[],storage=new Map(),timers=new Set(),messages=[];
  class WebSocket{
    static OPEN=1;
    constructor(url){
      this.url=url;this.readyState=0;sockets.push(this);
      queueMicrotask(()=>{this.readyState=1;this.onopen()});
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
  const button={};
  const ctx={
    location:{hostname:host,search,hash,pathname:'/'},
    history:{replaceState(_,__,path){ctx.location.hash=path.includes('#')?path.slice(path.indexOf('#')):''}},
    window:{addEventListener(){}},setTimeout:timer,clearTimeout:r=>timers.delete(r),
    setInterval(fn){ctx.visit=fn},
    document:{addEventListener(){},getElementById(){return null},querySelector(){return null}},
    crypto,WebSocket,console,activeProfile:':beta:fixture',profileData:{},state:null,
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    inAcademy:()=>academy,
    CoriumFriendReady:()=>true,CoriumFriendAccess:async()=>'account-access-fixture',
    CoriumLobby:{refresh(){},error:text=>messages.push(text)},toast:text=>messages.push(text),
    $:id=>id==='friends'?button:null,
    showMenu(name){ctx.menu=name},Expedition:{friendsScreen(){ctx.mounted=true}},
    FriendField:{active:()=>ctx.state?.matchMode==='friend',receive:s=>ctx.state=s,
      result:result=>ctx.result=result,reset:()=>{if(ctx.state?.matchMode==='friend')ctx.state=null}},
    FriendCodec:{decode:s=>s}
  };
  vm.runInNewContext(client.replace('__FRIEND_ENDPOINT__',JSON.stringify(endpoint)),ctx);
  return {ctx,link:ctx.FriendLink,requests,sockets,storage,messages,run,button};
}
const code='ABC1234';
const room={code,seat:0,ready:[false,false],occupied:[true,false],rule:'owned',stage:1,status:'lobby',revision:7};
const data={matchMode:'friend',winner:null,phase:'command',round:3};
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
