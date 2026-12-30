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
import {effectClock} from './effect-clock.mjs';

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
    assert.equal(issue('ready',{phase:'action'}),false);
    assert.equal(issue('deploy',{id,phase:'action'}),false);
    assert.equal(ops.length,0);
    assert.ok(issue('deploy',{id}));
    assert.deepEqual([ops[0].x,ops[0].y],[4,seat?9:0]);
    // No local prediction. Wait for the server's projected response.
    assert.equal(hero(),undefined);
    assert.ok(bind());
    assert.equal(hero().id,id);
    const p={x:4,y:seat?8:1};
    assert.ok(JSON.parse(g.Preview(id)).attack.some(t=>t.x===p.x&&t.y===p.y));
    assert.ok(issue('attack',{id,...p}));
    assert.ok(bind());
    assert.deepEqual(JSON.parse(g.Preview(id)).path,[p]);
    assert.ok(issue('guard',{id}));
    assert.ok(bind());
    assert.equal(state.captains.find(u=>u.side===seat).order.kind,'guard');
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
    assert.ok(issue('corps',{role:'guard',action:'tier'}));
    assert.ok(issue('corps',{role:'guard',action:'cap'}));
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
  engine.step(30);
  assert.equal(engine.state().phase,'action');
  // Only infantry is present, so every hit must originate in a squad.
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

// The original battle window owns a live campaign graph with callbacks,
// cycles and private progress. Never serialize that graph across the frame.
const launch=runInNewContext(source+`
;(mode,squadTraining=false)=>{
  stage=1;mute=true;Math.random=seeded(50);
  prefFaction='union';deck=SQUAD_STARTERS.union.slice();
  start({mode,squadTraining,openingFunds:[2500,2500],teams:['union','astra'],sites:[0,2],
    viewSide:1,enemyDeck:SQUAD_STARTERS.astra.slice()});
  return {state,makeCaptain,position:CombatArt.position};
}`,{self:{},setTimeout(){},clearTimeout(){},performance:{now:()=>0}},
  {contextCodeGeneration:{strings:false,wasm:false}});

test('command drains Unity tracers without replaying old skills or discarding a new ultimate',()=>{
  const g=client(),{state:s,makeCaptain}=launch('arena'),p=effectClock();
  const hero=makeCaptain('U01',0,4,5);
  s.captains.push(hero);
  Object.assign(s,{elapsed:2.9,phase:'action',round:1,left:.1});
  function render(){
    assert.ok(g.BindField(s,s.elapsed,{authored:true},p.forScene(s)));
    return JSON.parse(g.Snapshot());
  }
  render();
  const cue={caster:hero.deployment,x:4,y:3,side:0,at:2.99};
  s.ultimateCues=[cue];
  Object.assign(s,{elapsed:3,phase:'command',round:2,left:30});
  const first=render(),initial=first.signals.find(e=>e.kind==='ultimate');
  assert.equal(initial.at,cue.at);
  s.left=27;
  const drained=render();
  assert.equal(drained.clock,3.7);
  assert.equal(drained.time,3);
  assert.deepEqual(drained.houses,first.houses);
  assert.deepEqual(drained.signals,[]);
  Object.assign(s,{phase:'action',left:15});
  assert.deepEqual(render().signals,[]);
  s.elapsed=3.05;
  s.ultimateCues.push({...cue,at:s.elapsed});
  const next=render();
  assert.equal(next.signals.length,1);
  assert.equal(next.signals[0].kind,'ultimate');
  assert.ok(next.signals[0].seq>initial.seq);
  assert.equal(next.signals[0].at,next.clock);
  assert.equal(next.time,3.05);
  assert.deepEqual(render().signals,next.signals);
  s.elapsed=3.15;
  assert.deepEqual(render().signals,next.signals);
  assert.deepEqual(s.ultimateCues.map(e=>e.at),[2.99,3.05]);
  s.elapsed=4;
  assert.equal(render().clock,4);
  assert.deepEqual(render().signals,[]);
});

test('a squad wiped on the last tick keeps individual fall ages through command and quick ready',()=>{
  for(const legacy of [false,true]){
    const g=client(),{state:s}=launch('arena'),fx=effectClock(),troop=s.troops[0];
    const render=()=>{
      assert.ok(g.BindField(s,s.elapsed,{authored:true},fx.forScene(s)));
      return JSON.parse(g.Snapshot()).actors.find(a=>a.side===troop.side&&a.serial===troop.serial);
    };
    Object.assign(s,{phase:'action',round:1,elapsed:29.95,left:.05});
    Object.assign(troop.members[0],{hp:0,fellAt:29.85,impact:{at:29.85,loss:5}});
    assert.equal(render().members[0].deathAt,29.85);
    const {side,serial,role,tier,x,y}=troop;
    const body={side,serial,role,tier,x,y,at:30,lastHit:{at:30,loss:3}};
    if(!legacy)body.members=troop.members.map(m=>({
      ...m,hp:0,fellAt:m.fellAt??30,impact:m.impact??body.lastHit
    }));
    const original=JSON.stringify(body);
    s.troops.shift();
    Object.assign(s,{phase:'command',round:2,elapsed:30,left:30,fallen:[body]});
    for(const age of [0,.25,.5,.8]){
      s.left=30-age;
      const u=render();
      assert.equal(u.hp,0);
      assert.equal(u.deathAt,30-age);
      assert.equal(u.hitAt,30-age);
      assert.equal(u.members[0].deathAt,29.85-age);
      assert.equal(u.members[0].hitAt,29.85-age);
      if(!legacy)assert.deepEqual(u.members.slice(1).map(m=>[m.hp,m.deathAt,m.hitAt]),
        [[0,30-age,30-age],[0,30-age,30-age]]);
      assert.deepEqual(render(),u);
    }
    Object.assign(s,{phase:'action',left:30});
    assert.equal(render().members[0].deathAt,29.85-.8);
    s.elapsed=30.41;
    assert.equal(render(),undefined);
    assert.equal(JSON.stringify(body),original);
  }
});

test('BindField mirrors a live window without authority over any orders, clocks or account data',()=>{
  const g=client(),offline=g.Start('{"stage":7}');
  let previousId=0;
  for(const mode of ['campaign','arena','duel','training-mock','tutorial']){
    const {state:s,makeCaptain,position}=launch(mode);
    const lead=makeCaptain('U01',0,4,5),foe=makeCaptain('A01',1,4,3);
    s.captains.push(lead,foe);
    s.elapsed=2;
    Object.assign(lead,{stepAt:1.95,stepDuration:.38,sx:4,sy:6,commands:['move']});
    const before=JSON.stringify(project(s,0));
    s.private={self:s,callback(){throw Error('do not call UI code')}};
    Object.defineProperty(s,'credentials',{enumerable:true,configurable:true,get(){throw Error('private field read')}});
    const camera={turn:1.25,x:14,y:26,width:810,height:389,selected:'U01',
      poses:[{side:0,serial:lead.deployment,member:-1,x:46,y:52,joints:[.15,.27]}]};
    assert.ok(g.BindField(s,2.037,camera));
    const f=JSON.parse(g.Start('{"stage":18}'));
    assert.ok(f.fieldId>previousId);previousId=f.fieldId;
    assert.equal(f.boardSize,10);
    assert.equal(f.matchMode,mode);
    assert.equal(f.viewSide,s.viewSide);
    assert.equal(f.captain,s.squadIds[s.viewSide][0]);
    assert.deepEqual(f.camera,camera);
    assert.equal(f.time,2.037);
    assert.equal(f.clock,2);
    assert.deepEqual(f.houses.map(h=>h.faction),['union','astra']);
    assert.equal(f.houses[0].y,f.boardSize);
    assert.deepEqual(f.actors.slice(0,2).map(u=>[u.id,u.side,u.faction]),[['U01',0,'union'],['A01',1,'astra']]);
    const expected=position(lead,f.time);
    assert.equal(f.actors[0].y,expected.y);
    assert.equal(f.actors[0].step,expected.travel);
    const workers=f.actors.filter(u=>!u.id);
    assert.equal(workers.length,s.troops.length);
    assert.ok(workers.every(t=>t.members.length===(mode==='tutorial'?1:3)));
    assert.equal(g.Order('{"type":"ready"}'),false);
    assert.equal(g.Order('{"type":"corps","role":"rush","action":"buy"}'),false);
    assert.deepEqual(JSON.parse(g.Preview('U01')),{move:[],attack:[],path:[]});
    g.Tick(20);assert.deepEqual(JSON.parse(g.Snapshot()),f);
    delete s.credentials;delete s.private;
    assert.equal(JSON.stringify(project(s,0)),before);
    s.pause=true;s.troops[0].carry=20;camera.poses[0].x=70;
    assert.deepEqual(JSON.parse(g.Snapshot()),f);
    assert.ok(g.BindField(s,2.039,camera));
    const changed=JSON.parse(g.Snapshot());
    assert.equal(changed.fieldId,f.fieldId);
    assert.equal(changed.camera.poses[0].x,70);
    assert.ok(changed.paused);
    assert.equal(changed.actors[2].carry,20);
    s.elapsed=.8;
    assert.ok(g.BindField(s));
    const restored=JSON.parse(g.Snapshot());
    assert.equal(restored.time,.8);
    assert.ok(restored.fieldId>f.fieldId);
    assert.deepEqual(restored.signals,[]);
  }
  assert.ok(g.BindField(null));
  assert.equal(g.Snapshot(),offline);
});

test('Friend and squad tutorial frames preserve member identities and never forward a field order',()=>{
  const {sides:[,seat],engine}=room(),g=seat.g;
  assert.ok(seat.issue('deploy',{id:seat.id}));
  assert.ok(g.BindField(seat.read()));
  const initial=seat.frame();
  assert.equal(initial.viewSide,0);
  assert.equal(initial.houses[0].faction,'astra');
  assert.equal(initial.captain,'A01');
  assert.equal(seat.issue('withdraw',{id:seat.id}),false);
  assert.equal(seat.ops.length,1);
  engine.step(.15);
  assert.ok(g.BindField(seat.read()));
  assert.equal(seat.frame().fieldId,initial.fieldId);
  const {state:s}=launch('tutorial',true);
  assert.ok(g.BindField(s));
  assert.equal(seat.frame().boardSize,10);
  assert.equal(g.BindField({...s,boardSize:8}),false);
  assert.ok(g.BindField({...s,boardSize:undefined}));
  assert.equal(seat.frame().boardSize,10);
  assert.equal(seat.frame().actors[0].members.length,3);
  assert.ok(seat.bind());
  assert.equal(seat.frame().captain,'A01');
  assert.ok(seat.issue('withdraw',{id:seat.id}));
});

test('Unity receives member contacts and separate recovery clocks without adding elite muzzle flashes',()=>{
  const g=client(),{state:s,makeCaptain}=launch('arena');
  const elite=makeCaptain('U01',0,4,5);
  elite.strike={at:1.8,tx:3,ty:4,sx:4,sy:5};
  s.captains.push(elite);s.elapsed=2;
  const t=s.troops[0];
  for(const role of ['guard','rush','fire','sniper','control','support']){
    t.role=role;t.mode='combat';
    t.members.forEach((m,i)=>m.strike={at:1.75+i*.1,sx:t.x,sy:t.y,tx:4,ty:3,melee:role==='guard'||role==='rush'});
    const frozen=JSON.stringify(t);
    for(const reduced of [false,true]){
      assert.ok(g.BindField(s,2,{authored:true,reduced}));
      const a=JSON.parse(g.Snapshot()).actors;
      assert.equal(a[0].attackAt,-100);
      const squad=a.find(v=>v.role===role&&!v.id);
      assert.deepEqual(squad.members.map(m=>m.attackAt),Array.from(t.members,m=>reduced?-100:m.strike.at));
    }
    assert.equal(JSON.stringify(t),frozen);
  }
});
