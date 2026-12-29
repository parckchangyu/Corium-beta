// Run against the same generated rules as engine.test.mjs. Exercise live orders
// and public snapshots only, including the ready countdown and phase rollover.
import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';

const script=process.env.CORIUM_JS?pathToFileURL(process.env.CORIUM_JS):
  new URL('../../unity/Corium/Assets/WebGLTemplates/Corium/CoriumGame.js',import.meta.url);
await import(script.href);
const game=globalThis.CoriumGame;
const {factions,units}=JSON.parse(game.Lobby());
const start=(options={})=>JSON.parse(game.Start(JSON.stringify({faction:'union',stage:1,seed:25,...options})));
const send=order=>game.Order(JSON.stringify(order));
const snap=()=>JSON.parse(game.Snapshot());
const elite=id=>snap().actors.find(u=>!u.side&&u.id===id&&u.hp>0);
const preview=id=>JSON.parse(game.Preview(id));
const corps=(role,action,extra={})=>send({type:'corps',role,action,...extra});
function enterAction(){
  assert.ok(send({type:'ready'}));
  game.Tick(4.2);
  assert.equal(snap().phase,'action');
}

test('Ready and stale inputs stay locked. Action accepts purchases and deployments only among setup orders',()=>{
  const {hand:[id]}=start();
  assert.ok(send({type:'ready'}));
  assert.equal(corps('rush','buy'),false);
  assert.equal(send({type:'deploy',id}),false);
  game.Tick(4.2);
  const before=snap();
  assert.equal(before.phase,'action');
  assert.equal(before.canExchange,false);
  for(const action of ['cap','tier','recall'])assert.equal(corps('mining',action),false);
  assert.equal(corps('mining','target',{index:0,on:true}),false);
  assert.equal(corps('rush','buy',{phase:'command'}),false);
  assert.equal(corps('rush','buy',{round:2}),false);
  for(const order of [{type:'ready'},{type:'shuffle'},{type:'sail',index:1},{type:'cancel',key:'sail'},
    {type:'deploy',id,x:4,y:2},{type:'deploy',id,phase:'command'},{type:'deploy',id,round:2}])
    assert.equal(send(order),false);
  assert.deepEqual(snap(),before);
  assert.ok(send({type:'deploy',id,phase:'action',round:1}));
  assert.ok(corps('rush','buy',{phase:'action',round:1}));
  const after=snap();
  assert.equal(send({type:'deploy',id}),false);
  assert.equal(corps('rush','buy'),false);
  assert.deepEqual(snap(),after);
});

test('All seven action purchases spend once and begin moving on the first simulation step',()=>{
  const roles=start().corps.map(r=>r.role);
  assert.equal(roles.length,7);
  for(const role of roles){
    start();
    if(role==='mining')assert.ok(corps(role,'cap'));
    enterAction();
    const before=snap(),row=before.corps.find(r=>r.role===role);
    const prior=new Set(before.actors.filter(t=>!t.side&&!t.id).map(t=>t.serial));
    assert.ok(corps(role,'buy'),role);
    const after=snap(),unit=after.actors.find(t=>!t.side&&!t.id&&!prior.has(t.serial));
    assert.equal(after.houses[0].ore,before.houses[0].ore-row.cost);
    assert.equal(after.corps.find(r=>r.role===role).count,row.count+1);
    assert.equal(unit.role,role);
    assert.equal(unit.waiting,false);
    game.Tick(.05);
    const find=()=>snap().actors.find(t=>!t.side&&!t.id&&t.serial===unit.serial);
    const moving=find();
    assert.equal(moving.moving,true,role);
    assert.equal(Math.abs(moving.cx-unit.cx)+Math.abs(moving.cy-unit.cy),1,role);
    game.Tick(.05);
    assert.ok(find().step>0&&find().step<1,role);
    for(let n=row.count+1;n<row.cap;n++)assert.ok(corps(role,'buy'));
    const full=snap();
    assert.equal(corps(role,'buy'),false);
    assert.deepEqual(snap(),full);
  }
});

test('New elites wait in their berth, then accept and execute normal orders for all factions',()=>{
  for(const faction of factions){
    const {hand:[id]}=start({faction});
    enterAction();
    const ore=snap().houses[0].ore;
    assert.ok(send({type:'deploy',id}),faction);
    assert.equal(snap().houses[0].ore,ore-units.find(u=>u.id===id).cost);
    assert.ok(!snap().hand.includes(id));
    const initial=elite(id);
    assert.equal(initial.waiting,true);
    assert.deepEqual(initial.commands,[]);
    assert.deepEqual(initial.skills,[]);
    assert.deepEqual(preview(id),{move:[],attack:[],path:[]});
    const before=snap();
    for(const cmd of ['move','attack','guard','hull','evade','pursue','ultimate','withdraw','cancel']){
      assert.equal(send({type:cmd,id,deployment:initial.serial,x:4,y:1,key:'move'}),false,cmd);
    }
    assert.equal(send({type:'withdraw',id,queued:true}),false);
    for(const skill of ['C09','evade','pursue','ultimate'])assert.equal(send({type:'skill',skill,id}),false);
    assert.deepEqual(snap(),before);
    // Sample even late in the phase, after normal free movement and regrouping.
    for(const elapsed of [1,12,16.6,.3]){
      game.Tick(elapsed);
      const u=elite(id);
      assert.equal(u.serial,initial.serial);
      assert.equal(u.waiting,snap().phase==='action');
      assert.deepEqual([u.cx,u.cy,u.x,u.y],[initial.cx,initial.cy,initial.cx,initial.cy]);
      assert.equal(u.moving,false);
      assert.equal(u.attackAt,-100);
    }
    assert.equal(snap().round,2);
    assert.equal(snap().phase,'command');
    const target=preview(id).move[0];
    assert.ok(target);
    assert.ok(send({type:'move',id,target,deployment:initial.serial}));
    assert.deepEqual(elite(id).commands,['move']);
    assert.ok(send({type:'ready'}));
    game.Tick(4.1);
    const next=elite(id);
    assert.equal(next.waiting,false);
    assert.equal(next.moving,true);
    assert.deepEqual([next.cx,next.cy],[target.x,target.y]);
    assert.ok(next.skills.some(s=>s.id==='evade'));
  }
});

test('An already deployed elite can react while a new elite waits on its vacated berth',()=>{
  const {hand:[id,arrival]}=start({squad:['U15','U19','U17','U06','U18']});
  assert.ok(send({type:'deploy',id,x:4,y:0}));
  assert.ok(send({type:'move',id,x:4,y:1}));
  enterAction();
  game.Tick(6);
  assert.ok(send({type:'deploy',id:arrival,x:4,y:0}));
  assert.equal(elite(id).waiting,false);
  assert.equal(elite(arrival).waiting,true);
  assert.ok(send({type:'evade',id}));
  assert.equal(elite(id).motion,'dodge');
  assert.equal(send({type:'evade',id:arrival}),false);
  game.Tick(23.9);
  assert.equal(snap().phase,'command');
  assert.deepEqual([elite(arrival).cx,elite(arrival).cy],[4,0]);
  assert.notDeepEqual([elite(id).cx,elite(id).cy],[4,0]);
  assert.ok(send({type:'withdraw',id:arrival}));
});
