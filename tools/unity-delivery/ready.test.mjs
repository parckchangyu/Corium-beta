// Exercise the assembled player and the actual seat authority with the same
// packaged rules. A single vote must never run any of the skipped simulation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {project} from '../lab/beta/friends/view.mjs';
import '../lab/beta/friends/codec.js';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER||'.',file),'utf8');
const source=read('campaign-study.js'),script=read('unity-beta/battle.js');
const vote=(round=1,cancel=false)=>({type:'ready',phase:'command',round,cancel});
const view=(state,seat)=>FriendCodec.decode(JSON.parse(JSON.stringify(project(state,seat))));

function player(){
  const realm={structuredClone};
  runInNewContext(script,realm,{contextCodeGeneration:{strings:false,wasm:false}});
  const game=realm.CoriumGame;
  const frame=()=>JSON.parse(game.Snapshot());
  const issue=op=>game.Order(JSON.stringify(op));
  return {game,frame,issue};
}
function room(){
  const players=[0,1].map(()=>({faction:'union',captain:'U06',
    squad:['U06','U04','U10','U17','U14'].map(id=>({id,level:1}))}));
  const engine=createEngine({source,stage:1,seed:42,players});
  const s=engine.state();
  s.corium=[1500,1500];
  return {s,...engine};
}

for(const first of [0,1])test('Seat '+first+' commits privately. The second vote starts a full action exactly once',()=>{
  const {s,act,step}=room(),other=1-first;
  const id=(first?s.enemyHand:s.hand)[0];
  assert.ok(act(first,{type:'deploy',id,x:4,y:first?9:0}));
  assert.ok(act(first,{type:'move',id,x:4,y:first?8:1}));
  const before=JSON.stringify([s.carrierHP,s.corium,s.site,s.troops]);
  assert.ok(act(first,vote()));
  assert.equal(act(first,vote()),false);
  assert.equal(act(first,{type:'cancel',id,key:'move'}),false);
  assert.equal(act(first,{type:'shuffle'}),false);
  step(5.5);
  assert.equal(s.phase,'command');
  assert.ok(Math.abs(s.left-24.5)<1e-6);
  assert.equal(s.elapsed,0);
  const own=view(s,first),rival=view(s,other);
  assert.deepEqual(own.ready,[true,false]);
  assert.deepEqual(rival.ready,[false,true]);
  assert.equal(own.captains.find(c=>c.side===0&&c.id===id).route.length,1);
  assert.deepEqual(rival.captains.find(c=>c.side===1&&c.id===id).route,[]);
  assert.ok(act(other,vote()));
  assert.equal(s.phase,'action');
  assert.deepEqual([s.round,s.time,s.elapsed,s.left],[1,0,0,30]);
  assert.equal(JSON.stringify([s.carrierHP,s.corium,s.site,s.troops]),before);
  assert.deepEqual(s.ready,[false,false]);
  assert.equal(act(other,vote()),false);
  assert.equal(act(first,vote(1,true)),false);
  step(30);
  assert.equal(s.phase,'command');
  assert.equal(s.round,2);
  assert.equal(act(first,vote()),false);
  assert.deepEqual(s.ready,[false,false]);
});

test('A withdrawn vote unlocks orders. A single remaining vote waits for the normal timer',()=>{
  const {s,act,step}=room();
  assert.equal(act(1,vote(1,true)),false);
  assert.equal(act(1,vote(2)),false);
  assert.equal(act(1,vote(1,'false')),false);
  assert.equal(act(1,{...vote(),phase:'action'}),false);
  s.pause=true;
  assert.equal(act(1,vote()),false);
  s.pause=false;
  assert.ok(act(1,vote()));
  assert.ok(act(1,vote(1,true)));
  assert.equal(act(1,vote(1,true)),false);
  assert.ok(act(1,{type:'shuffle'}));
  assert.ok(act(0,vote()));
  step(29.95);
  assert.equal(s.phase,'command');
  assert.equal(s.elapsed,0);
  assert.deepEqual(s.ready,[true,false]);
  step(.05);
  assert.equal(s.phase,'action');
  assert.equal(s.left,30);
  assert.deepEqual(s.ready,[false,false]);
});

test('The Unity friendly bridge sends explicit intent and waits for a projected transition',()=>{
  const {s,act}=room();
  const {game,frame,issue}=player(),sent=[];
  const bind=()=>game.BindRemote(view(s,1),op=>{
    sent.push(JSON.parse(JSON.stringify(op)));
    return act(1,op);
  });
  assert.ok(bind());
  assert.ok(issue(vote()));
  assert.deepEqual(sent,[vote()]);
  assert.equal(frame().houses[0].ready,false);
  assert.ok(bind());
  assert.equal(frame().houses[0].ready,true);
  assert.equal(issue(vote()),false);
  assert.equal(issue({type:'shuffle'}),false);
  assert.ok(issue(vote(1,true)));
  assert.deepEqual(sent,[vote(),vote(1,true)]);
  assert.ok(act(0,vote()));
  assert.ok(bind());
  assert.equal(frame().houses[1].ready,true);
  assert.ok(issue(vote()));
  game.Tick(30);
  assert.equal(frame().phase,'command');
  assert.ok(bind());
  assert.equal(frame().phase,'action');
  assert.equal(frame().left,30);
  assert.equal(issue(vote()),false);
});

for(const humanFirst of [true,false])test('Solo waits for both plans when '+(humanFirst?'the player':'AI')+' commits first',()=>{
  const {game,frame,issue}=player();
  game.Start(JSON.stringify({stage:1,faction:'union',seed:42}));
  if(humanFirst){
    assert.ok(issue(vote()));
    assert.equal(issue(vote()),false);
    assert.equal(issue({type:'shuffle'}),false);
    game.Tick(3.9);
    assert.deepEqual(frame().houses.map(h=>h.ready),[true,false]);
    assert.equal(frame().phase,'command');
    assert.equal(frame().clock,0);
    game.Tick(.1);
  }else{
    game.Tick(5);
    assert.deepEqual(frame().houses.map(h=>h.ready),[false,true]);
    assert.equal(frame().phase,'command');
    assert.equal(frame().clock,0);
    assert.ok(issue(vote()));
  }
  assert.equal(frame().phase,'action');
  assert.ok(frame().clock<=.11);
  assert.deepEqual(frame().houses.map(h=>h.ready),[false,false]);
});
