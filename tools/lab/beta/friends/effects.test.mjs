// Exercise the same contacts through the real room, seat projection and wire
// codec. Every read allocates new objects, even for a repeated packet.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {createEngine} from './engine.mjs';
import {project} from './view.mjs';
import './codec.js';

const source=readFileSync(join(process.env.CORIUM_PLAYER,'campaign-study.js'),'utf8');
const effects=readFileSync(new URL('effects.js',import.meta.url),'utf8');
function duel(){
  const players=[0,1].map(()=>({faction:'union',captain:'U01',
    squad:['U01','U02','U10','U04','U05'].map(id=>({id,level:1}))}));
  const room=createEngine({source,stage:1,seed:42,players}),s=room.state();
  s.corium=[2000,2000];s.troops=[];s.obstacles=[];s.mines=[];s.environment.rocks=[];
  // Place two real deployments on a free lane. Both fire on the same tick.
  for(const side of [0,1]){
    assert(room.act(side,{type:'deploy',id:'U10',x:3,y:side?7:0}));
    Object.assign(s.captains.find(u=>u.side===side),{x:3+side,y:2});
  }
  for(const side of [0,1])
    assert(room.act(side,{type:'attack',id:'U10',target:{id:'U10',side:1-side}}));
  for(const side of [0,1])assert(room.act(side,{type:'ready'}));
  room.step(.05);
  assert.equal(s.phase,'action');
  function nextContact(take){
    for(let i=0;i<40&&!s.captains.every(u=>u.strike?.take===take);i++)room.step(.05);
    assert.equal(s.captains.length,2);
    for(const u of s.captains){
      assert.equal(u.strike?.take,take);
      assert.equal(u.strike.at,s.elapsed);
      assert.equal(u.strike.result,'hit');
    }
  }
  return {room,s,nextContact};
}

function client(s,seat){
  const sounds=[];
  const paint=runInNewContext(effects+'\n;friendEffects()',{
    weaponCue:(u,fallback,guard)=>(guard?'guard/':'weapon/')+u.id,
    audio:(kind,p)=>sounds.push({kind,x:p?.x,y:p?.y})
  });
  function read(silent=false){
    const scene=FriendCodec.decode(JSON.parse(JSON.stringify(project(s,seat))));
    const before=structuredClone(scene),shots=paint(scene,silent);
    assert.deepEqual(scene,before,'drawing or replaying a packet cannot modify the battlefield');
    return shots;
  }
  const weapons=()=>sounds.filter(e=>e.kind==='weapon/U10');
  return {read,sounds,weapons};
}

for(const seat of [0,1])test('seat '+seat+' · simultaneous U10 bursts retain direction, expire and sound once per contact',()=>{
  const {room,s,nextContact}=duel(),view=client(s,seat);
  assert.equal(view.read(true).length,0);
  assert.equal(view.sounds.length,0);
  nextContact(0);
  const shots=view.read();
  assert.equal(shots.length,2);
  for(const u of s.captains){
    const a=u.strike,b=shots.find(sh=>sh.side===(u.side^seat));
    assert.ok(b);
    assert.deepEqual([b.eliteId,b.deployment,b.take,b.friendAt,b.duration,b.result],
      [u.id,u.deployment,a.take,a.at,a.duration,a.result]);
    assert.deepEqual([b.x,b.y,b.tx,b.ty],[a.sx,a.sy,a.tx,a.ty]);
  }
  assert.deepEqual(view.weapons().map(e=>[e.x,e.y]).sort(),[[3,2],[4,2]]);
  const heard=view.sounds.length;
  assert.equal(view.read().length,2);
  room.step(.1);
  assert.equal(view.read().length,2);
  room.step(.2);
  assert.equal(view.read().length,0);
  assert.equal(view.sounds.length,heard);
  nextContact(1);
  assert.equal(view.read().length,2);
  assert.equal(view.weapons().length,4);
});

test('joining mid-burst consumes old audio silently while the next live burst remains audible',()=>{
  const {s,nextContact}=duel();
  nextContact(0);
  const view=client(s,1);
  view.read(true);
  view.read();
  assert.equal(view.sounds.length,0);
  nextContact(1);
  view.read();
  assert.equal(view.weapons().length,2);
});

test('a delayed first sight of an expired strike creates neither a tracer nor a weapon report',()=>{
  const {room,s,nextContact}=duel(),view=client(s,0);
  view.read(true);
  nextContact(0);
  room.step(.30);
  for(const u of s.captains)assert.ok(s.elapsed-u.strike.at>u.strike.duration);
  assert.equal(view.read().length,0);
  assert.equal(view.weapons().length,0);
});

function presentation(){
  const sounds=[];
  const paint=runInNewContext(effects+'\n;friendEffects()',{
    weaponCue:(u,fallback,guard)=>u.id?(guard?'guard/':'weapon/')+u.id:fallback,
    audio:(kind,p)=>sounds.push(kind)
  });
  return {sounds,paint};
}

test('a replayed frame keeps its original muzzle and one impact, including after removal',()=>{
  const {sounds,paint}=presentation();
  const u={id:'U09',side:0,deployment:7,role:'저격',order:{bypassShown:true},
    strike:{at:4,duration:.26,sx:1,sy:1,tx:4,ty:1,result:'hit',take:2}};
  const target={side:1,id:'B02',deployment:8,impact:{at:4,loss:12,result:'graze'}};
  const frame={elapsed:4,captains:[u,target],damageCues:new Map([[target,{at:4,x:4,y:1}]])};
  const [shot]=paint(frame);
  assert.ok(shot.bypass);
  frame.elapsed+=.1;
  assert.equal(paint(structuredClone(frame))[0],shot);
  assert.ok(shot.life<.17&&shot.life>.15);
  assert.equal(paint({...frame,captains:[]})[0],shot);
  assert.deepEqual(sounds,['weapon/U09','receive/graze']);
  assert.equal(paint({...frame,elapsed:4.27}).length,0);
  assert.equal(paint({...frame,elapsed:4}).length,0);
  assert.equal(sounds.length,2);
});

test('each seat hears only the public phases of traps, dodge and ultimates',()=>{
  const {sounds,paint}=presentation();
  const cue={at:10,side:1,caster:2,id:'FA05',phase:'release',effect:'snare',x:1,y:2};
  const frame={elapsed:10,captains:[{side:1,deployment:2,faction:'astra',role:'수호'}],
    skillCues:[cue,{...cue,id:'SB02',effect:'trap'},{...cue,id:'FB02',effect:'burst'}]};
  paint(frame);
  assert.deepEqual(sounds,[]);
  frame.skillCues.push({...cue,phase:'impact'},{...cue,id:'C09',effect:'evade'});
  frame.ultimateCues=[{at:10,caster:2,side:1,faction:'astra',x:2,y:2}];
  paint(frame);paint(structuredClone(frame));
  assert.deepEqual(sounds,['cin/FA05/impact','cin/C09/astra/heavy','ultimate/astra']);
  frame.elapsed=11;
  frame.skillCues=[{...cue,side:0,at:11}];
  paint(frame);
  assert.equal(sounds.at(-1),'cin/FA05/release');
});

test('no guessed contact on misses, future or invalid strikes, and native lists take precedence',()=>{
  const {sounds,paint}=presentation(),u={id:'B19',side:1,deployment:3};
  const frame={elapsed:1,captains:[u]};
  for(const change of [{result:'blocked'},{result:'evade'},{result:'miss'},{tx:NaN},{at:1.05}]){
    u.strike={at:1,duration:.26,sx:0,sy:2,tx:1,ty:2,...change};
    assert.equal(paint(frame).length,0);
  }
  assert.deepEqual(sounds,[]);
  u.strike.at=1;u.strike.result='intercept';
  frame.shots=[{tx:1,ty:2}];
  assert.equal(paint(frame),frame.shots);
  assert.deepEqual(sounds,['guard/B19']);
});
