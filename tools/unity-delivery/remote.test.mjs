// CORIUM_PLAYER=path/to/packaged/friends CORIUM_JS=path/to/CoriumGame.js node --test remote.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {project} from '../lab/beta/friends/view.mjs';
import '../lab/beta/friends/codec.js';
import {attachRemote} from './remote.mjs';

const base=process.env.CORIUM_PLAYER||'.';
const source=readFileSync(join(base,'campaign-study.js'),'utf8');
const local=readFileSync(process.env.CORIUM_JS||join(base,'CoriumGame.js'),'utf8');
const patched=attachRemote(local);
function client(script=patched,native=true){
  const realm=native?{structuredClone}:{};
  runInNewContext(script,realm,{contextCodeGeneration:{strings:false,wasm:false}});
  return realm.CoriumGame;
}
function room(){
  const players=[['union','U'],['astra','A']].map(([faction,p])=>({
    faction,captain:p+'01',squad:[1,2,3,4,5].map(i=>({id:p+'0'+i,level:1}))
  }));
  const engine=createEngine({source,stage:1,seed:42,players});
  const state=engine.state();
  state.corium=[1500,1500];
  const sides=[0,1].map(seat=>{
    // Deliberately decode in the host realm. The Unity frame has different
    // Map and Set constructors. Exercise both native and fallback cloning.
    const g=client(patched,!seat),ops=[];
    const frame=()=>JSON.parse(g.Snapshot());
    const read=()=>FriendCodec.decode(JSON.parse(JSON.stringify(project(state,seat))));
    const act=op=>{ops.push(op);return engine.act(seat,op)};
    const bind=(view=read())=>g.BindRemote(view,act);
    const issue=(type,more={})=>g.Order(JSON.stringify({type,x:-1,y:-1,index:-1,id:'',round:state.round,...more}));
    assert.ok(bind());
    const initial=JSON.parse(g.Start(JSON.stringify({stage:20,faction:'monarch'})));
    const id=initial.hand[0];
    const hero=()=>frame().actors.find(t=>t.side===0&&t.id===id);
    return {seat,g,ops,frame,bind,read,initial,issue,id,hero};
  });
  return {engine,state,sides};
}

test('Offline campaigns stay byte-identical, even across a remote session',()=>{
  const a=client(local),b=client();
  const opts=JSON.stringify({faction:'monarch',stage:18,seed:103});
  assert.equal(a.Lobby(),b.Lobby());
  assert.equal(a.Start(opts),b.Start(opts));
  for(const g of [a,b])g.Tick(.5);
  const {sides:[{read}]}=room();
  assert.ok(b.BindRemote(read(),()=>false));
  assert.equal(JSON.parse(b.Start('{}')).stage,1);
  b.Tick(1);
  assert.ok(b.BindRemote(null));
  assert.equal(b.Snapshot(),a.Snapshot());
  for(const g of [a,b])g.Tick(32);
  assert.equal(b.Snapshot(),a.Snapshot());
  assert.throws(()=>attachRemote(patched),/Unexpected Unity bridge/);
});

test('Projected seats keep their own hand, captain, ship, plans and deployment IDs',()=>{
  const {engine,state,sides}=room();
  for(const {g,seat,initial,bind,issue,id,ops,hero,frame} of sides){
    assert.equal(initial.captain,seat?'A01':'U01');
    assert.equal(initial.stage,state.stageId);
    assert.equal(initial.houses[0].faction,state.teams[seat]);
    assert.equal(initial.houses[0].site,state.site[seat]);
    assert.deepEqual(initial.hand,seat?state.enemyHand:state.hand);
    assert.equal(initial.actors.length,2);
    assert.equal(initial.corps.length,7);
    assert.equal(issue('ready'),false);
    assert.equal(issue('deploy',{id,phase:'action'}),false);
    assert.equal(ops.length,0);
    assert.ok(issue('deploy',{id}));
    assert.deepEqual([ops[0].x,ops[0].y],[4,seat?9:0]);
    // No local prediction. Wait for the server's projected response.
    assert.equal(hero(),undefined);
    assert.ok(bind());
    assert.equal(hero().id,id);
    const p={x:4,y:seat?8:1};
    assert.ok(JSON.parse(g.Preview(id)).move.some(t=>t.x===p.x&&t.y===p.y));
    assert.ok(issue('move',{id,...p}));
    assert.equal(ops.at(-1).deployment,hero().serial);
    assert.ok(bind());
    assert.deepEqual(JSON.parse(g.Preview(id)).path,[p]);
    assert.ok(issue('corps',{action:'buy',role:'rush'}));
    assert.ok(bind());
    assert.equal(frame().corps.find(r=>r.role==='rush').count,1);
  }
  state.left=.05;engine.step(.2);
  for(const {g,bind,frame,issue,ops,id,hero} of sides){
    assert.ok(bind());
    const before=frame();
    assert.equal(before.phase,'action');
    assert.equal(hero().moving,true);
    g.Tick(.05);
    assert.ok(hero().step>before.actors.find(u=>u.id===id).step);
    g.Tick(100);
    assert.equal(frame().clock,before.clock);
    assert.ok(frame().time-before.clock<.151);
    assert.ok(issue('evade',{id}));
    const dodge=ops.at(-1);
    assert.equal(dodge.deployment,hero().serial);
    assert.ok(!('x' in dodge)&&!('y' in dodge)&&!('target' in dodge));
    assert.equal(issue('corps',{role:'guard',action:'tier'}),false);
    assert.ok(issue('corps',{role:'guard',action:'buy'}));
    const arrival=before.hand[0];
    assert.ok(issue('deploy',{id:arrival}));
    assert.ok(bind());
    assert.ok(frame().actors.find(u=>u.id===arrival&&u.side===0).waiting);
    assert.equal(issue('withdraw',{id:arrival}),false);
    assert.equal(issue('pursue',{id:arrival}),false);
  }
  engine.step(30);
  for(const {bind,frame} of sides){
    assert.ok(bind());
    assert.equal(frame().round,2);
    assert.ok(frame().actors.every(u=>!u.waiting));
  }
});

test('A rejected or stale packet cannot reset the clock, replay an action or break the lobby state',()=>{
  const {state,engine,sides:[{bind,read,frame,issue,ops}]}=room();
  const old=read();
  assert.ok(issue('shuffle'));
  assert.equal(ops[0].drawCount,0);
  engine.step(.2);
  const view=read();
  view.captains.push(null,{side:0,id:'unknown'});
  view.troops[0].members.push(null);
  view.troops.push(null,{side:1,serial:500});
  assert.ok(bind(view));
  assert.equal(view.troops[0].members.length,4);
  const valid=frame();
  assert.equal(valid.clock,state.elapsed);
  assert.equal(valid.actors.length,2);
  assert.ok(valid.actors.every(t=>t.members.length===3));
  assert.equal(bind(old),false);
  assert.equal(bind({...old,matchMode:'campaign'}),false);
  assert.deepEqual(frame(),valid);
});

test('Repeated packets do not replay confirmed hit cues or infantry attacks',()=>{
  const {engine,sides}=room();
  for(const {issue} of sides){
    for(const role of ['rush','fire','sniper','control'])assert.ok(issue('corps',{role,action:'buy'}));
  }
  const {frame,bind}=sides[0];
  let hit=false,shot=false;
  for(let n=0;n<200&&!(hit&&shot);n++){
    engine.step(.15);assert.ok(bind());
    const f=frame();
    assert.ok(f.signals.length<=96);
    shot ||= f.actors.some(u=>u.members.some(m=>m.attackAt>=0));
    if(f.signals.some(e=>e.kind==='hit'&&e.at>=0)){
      hit=true;assert.ok(bind());
      assert.deepEqual(frame().signals,f.signals);
    }
  }
  assert.ok(hit&&shot);
});
