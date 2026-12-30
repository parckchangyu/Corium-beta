import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {effectClock} from './effect-clock.mjs';
import './skill-fx.js';

const file=name=>readFileSync(join(process.env.CORIUM_PLAYER||'.',name),'utf8');
const fixture=()=>({phase:'command',round:2,elapsed:3,left:30,teams:['union','astra'],
  hullHits:[null,null],captains:[],troops:[],site:[0,2],damageCues:new Map()});
test('planning ages only existing visual cues, including reconciling a remote snapshot',()=>{
  const s=fixture(),pass=effectClock(),hit={at:3,loss:3};
  assert.equal(pass.forScene(s).age(hit,3),0);
  s.left=29.625;
  const at=pass.forScene(s);
  assert.equal(at.age(hit,3),.375);
  assert.equal(at.age(null,3),Infinity);
  const u={hp:30,impact:hit,stepAt:2.97,entryAt:3,healedAt:3,commands:['move'],
    members:[{hp:4,strike:{at:2.97},nextAt:3.35}]};
  const body=at.unit(u);
  assert.equal(body.impact.at,2.625);
  assert.equal(body.members[0].strike.at,2.97-.375);
  assert.equal(body.stepAt,2.97);
  assert.equal(body.entryAt,3);
  assert.equal(body.members[0].nextAt,3.35);
  assert.equal(u.impact.at,3);
  assert.equal(u.members[0].strike.at,2.97);
  s.pause=true;
  assert.equal(pass.forScene(s).age(hit,3),.375);
  s.pause=false;s.left=26;
  assert.equal(pass.forScene(s).age(hit,3),4);
  s.phase='action';s.left=30;
  assert.equal(pass.forScene(s).age(hit,3),4);
  assert.equal(pass.forScene(s).age({at:3},3),0);
  const online={...fixture(),matchMode:'friend',left:28};
  assert.equal(pass.forScene(online).age(hit,3),2);
  online.phase='action';online.left=30;
  assert.equal(pass.forScene(online).age({...hit},3),2);
  assert.ok(pass.forScene(online).age({at:3.05},3.05)===0);
});

test('native marks expire without rewinding on quick ready, delayed ready or a full command',()=>{
  for(const wait of [0,.05,.125,.30,.675,1,10,30]){
    const s=fixture(),pass=effectClock(),edge=s.elapsed;
    let prev=edge;
    const expired=new Set();
    function check(){
      const clock=pass.forScene(s).nativeClock(s.elapsed);
      assert.ok(clock>=prev&&clock>=s.elapsed&&clock<=s.elapsed+.7);
      for(const life of [.105,.128,.205,.32,.45,.67]){
        if(clock>=edge-.014+life)expired.add(life);
        else assert.ok(!expired.has(life),'resumed native effect replayed');
      }
      prev=clock;
    }
    for(let i=0;i<=30;i++){s.left=30-wait*i/30;check()}
    s.pause=true;
    assert.equal(pass.forScene(s).nativeClock(edge),prev);
    s.pause=false;s.phase='action';s.left=15;
    for(let i=0;i<=80;i++){
      s.elapsed=edge+i/60;check();
      if(i>=60)assert.equal(prev,s.elapsed);
    }
    assert.equal(expired.size,6);
  }
  const intro={...fixture(),elapsed:0,round:1,left:12};
  assert.equal(effectClock().forScene(intro).nativeClock(0),0);
});

test('the actual canvas drops -3, +7, strikes, shells and skill tails without restarting old effects',()=>{
  const s=fixture(),u={side:0,id:'U01',x:3,y:4,live:true,entryAt:1,impact:{at:3,loss:3}},
    v={side:1,x:4,y:4,hp:90,healedAt:3,members:[{hp:40},{hp:50,strike:null}]};
  s.captains=[u];s.troops=[v];
  const hit={at:3,amount:3,x:3,y:4};
  s.damageCues.set(u,hit);
  s.skillCues=[{id:'PU01',side:0,x:4,y:4,src:{x:3,y:4},at:3,phase:'release'}];
  s.hullHits[1]={...hit};
  const shots=[{duration:.31,life:.26,x:3,y:4,tx:4,ty:4,eliteId:u.id,side:0}];
  const ctx={CoriumEffects:effectClock()};
  const body=file('territos/v16/stage-view.js').split('const TerritosWorld =')[0];
  runInNewContext(body,ctx);
  ctx.CoriumVitals.add(s,u,-3);ctx.CoriumVitals.add(s,v,7);
  const e={point:(x,y)=>({x:x*40,y:y*40}),scale:1};
  const render=()=>{
    let ink=0;
    const texts=[];
    const g={globalAlpha:1,measureText:t=>({width:t.length*6}),fillText:t=>texts.push(t),
      createRadialGradient:()=>({addColorStop(){}})};
    for(const name of ['strokeText','save','restore','lineTo','moveTo','closePath','scale','beginPath'])g[name]=()=>{};
    for(const name of ['fill','stroke','fillRect'])g[name]=()=>ink++;
    ctx.CoriumVitals.draw(g,e,s,s.elapsed,640,320);
    CoriumSkillFX.draw(g,e,s,s.elapsed,shots);
    return {texts,ink};
  };
  globalThis.CoriumEffects=ctx.CoriumEffects;
  try{
    const first=render();
    assert.deepEqual(first.texts,['-3','+7']);assert.ok(first.ink>0);
    s.left=29.75;assert.equal(render().texts.length,2);
    s.left=27.8;assert.deepEqual(render(),{texts:[],ink:0});
    s.phase='action';s.left=30;assert.deepEqual(render(),{texts:[],ink:0});
    ctx.CoriumVitals.add(s,u,-4);u.impact={at:3,loss:4};
    const fresh=render();
    assert.deepEqual(fresh.texts,['-4']);assert.ok(fresh.ink>0);
    assert.equal(shots[0].life,.26);assert.equal(s.elapsed,3);
  }finally{delete globalThis.CoriumEffects}
});

test('the Unity bridge ages member effects while the actual step, carrier and release timers stay put',()=>{
  const player={};
  runInNewContext(file('unity-beta/battle.js'),player);
  const s=runInNewContext(file('campaign-study.js')+`
    stage=1;mute=true;Math.random=seeded(40);
    prefFaction='union';deck=SQUAD_STARTERS.union.slice();
    start({mode:'campaign',teams:['union','astra'],sites:[0,2],enemyDeck:SQUAD_STARTERS.astra.slice()});
    state`,{self:{},setTimeout(){},clearTimeout(){},performance:{now:()=>0}});
  s.round=2;s.elapsed=3;
  const troop=s.troops[0],m=troop.members[0],p=effectClock();
  Object.assign(troop,{x:4,y:5,ix:4,iy:6,stepAt:2.83,stepDuration:1});
  Object.assign(m,{impact:{at:3,loss:3},strike:{at:3,tx:4,ty:4,duration:.27},chippedAt:3});
  Object.defineProperty(s,'private',{enumerable:true,get(){throw Error('read private data')}});
  function render(left){
    s.left=left;
    assert.ok(player.CoriumGame.BindField(s,3,null,p.forScene(s)));
    return JSON.parse(player.CoriumGame.Snapshot());
  }
  const a=render(30),b=render(28);
  assert.equal(a.fieldId,b.fieldId);
  assert.equal(b.time,3);
  assert.equal(b.clock,3);
  assert.deepEqual(b.houses,a.houses);
  assert.deepEqual(b.actors.map(t=>[t.x,t.y,t.step]),a.actors.map(t=>[t.x,t.y,t.step]));
  assert.equal(b.actors[0].members[0].attackAt,1);
  assert.equal(b.actors[0].members[0].hitAt,1);
  assert.equal(b.actors[0].members[0].chipAt,1);
  assert.equal(m.strike.at,3);
  assert.equal(m.impact.at,3);
  assert.equal(troop.stepAt,2.83);
});
