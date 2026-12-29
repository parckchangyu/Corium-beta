import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createEngine} from './engine.mjs';
import {project} from './view.mjs';
import './codec.js';

// This suite exercises the 8×8 rules with the original packaged worker
// from server/friends-1620 at 5c989a1. The current rules have their own
// full-size board checks in squads.test.mjs and server.test.mjs.
const source=readFileSync(new URL('./fixtures/campaign-study-1.786.js',import.meta.url),'utf8');
const players=['union','black_comet'].map((faction,i)=>({
  faction,squad:[1,2,3,4,5].map(n=>({id:'UB'[i]+'0'+n,level:i?30:1}))
}));
const room=()=>createEngine({source,stage:1,seed:42,players});
const wire=(s,seat)=>JSON.stringify(project(s,seat));
const read=(s,seat)=>FriendCodec.decode(JSON.parse(wire(s,seat)));
test('Monarch tint and pending trails survive both views until a different ally enters',()=>{
  // M01 now jumps to allies automatically and consumes the mark before the test crossing.
  const team={faction:'monarch',squad:[8,2,3,4,5].map(n=>({id:'M0'+n,level:1}))};
  const e=createEngine({source,stage:1,seed:42,players:[team,team]}),s=e.state(),sides=[0,1];
  const cell=(side,x,depth)=>({x,y:side?7-depth:depth});
  const hand=side=>side?s.enemyHand:s.hand;
  const follow=sides.map(side=>hand(side)[1]);
  const deploy=(side,id,x)=>assert(e.act(side,{type:'deploy',id,...cell(side,x,0)}));
  const move=(side,id,x,depth=1)=>assert(e.act(side,{type:'move',id,...cell(side,x,depth)}));
  const start=()=>{e.step(s.left+1)};
  const finish=()=>{
    for(let n=0;s.phase==='action'&&n<1000;n++)e.step(.05);
    assert.equal(s.phase,'command');
  };
  function checkViews(){
    for(const seat of sides){
      const view=read(s,seat);
      assert.deepEqual(view.royalMarks,s.royalMarks.map(m=>({...m,side:m.side^seat})));
      for(const u of s.captains){
        const cp=view.captains.find(v=>v.deployment===u.deployment);
        assert.equal(cp.side,u.side^seat);
        assert.equal(cp.royalTint,u.royalTint);
        for(const m of view.royalMarks)if(m.side===cp.side&&m.owner===cp.id)assert.equal(m.tint,cp.royalTint);
      }
    }
  }
  s.troops=[];s.corium=[2500,2500];s.obstacles=[];s.environment.rocks=[];
  // Seal the two halves so neither squad has a pursuit route while we inspect old trails.
  s.wallCells=new Set(Array.from({length:16},(_,i)=>24+i));
  for(const side of sides){
    // The same returning knight has a different saved color on each side.
    s.royalMarks.push({...cell(side,7,4),side,owner:'M03',round:1,kind:'move',tint:2-side});
    deploy(side,'M03',3);deploy(side,follow[side],2);
    assert.equal(s.captains.find(u=>u.side===side&&u.id==='M03').royalTint,2-side);
    move(side,'M03',3);move(side,follow[side],2);
  }
  checkViews();start();
  const trails=s.royalMarks.filter(m=>m.owner==='M03'&&m.x===3);
  assert.equal(trails.length,2);assert.ok(trails.every(m=>m.round===s.round+1));
  checkViews();finish();
  for(const side of sides){
    const third=hand(side)[0];
    deploy(side,third,4);move(side,third,4);move(side,'M03',3,2);
    assert.deepEqual(s.captains.filter(u=>u.side===side).map(u=>u.royalTint).sort(),[0,1,2]);
  }
  start();checkViews();finish();start();finish();
  assert.ok(trails.every(m=>m.round<s.round&&s.royalMarks.includes(m)));
  checkViews();
  move(0,follow[0],3);start();checkViews();
  assert.equal(s.captains.find(u=>!u.side&&u.id===follow[0]).inheritedSpeed,20);
  assert.ok(!s.royalMarks.includes(trails.find(m=>!m.side)));
  assert.ok(s.royalMarks.includes(trails.find(m=>m.side)));
  assert.ok(s.royalMarks.some(m=>!m.side&&m.owner===follow[0]&&m.x===3&&m.round===s.round+1));
});

function deploy(room){
  for(const side of [0,1]){
    const id='UB'[side]+'03';
    assert(room.act(side,{type:'deploy',id,x:3,y:side?7:0}));
    assert(room.act(side,{type:'move',id,x:3,y:side?6:1}));
  }
}

for(const seat of [0,1]){
  test('seat '+seat+' sees its real deck and base stats, while the other hand stays private',()=>{
    const e=room(),s=e.state(),enemy=1-seat;
    const before=wire(s,enemy);
    assert(e.act(seat,{type:'shuffle'}));
    const a=read(s,seat),b=read(s,enemy);
    assert.equal(a.viewSide,0);
    assert.deepEqual(a.handExchanges,[1,0]);assert.deepEqual(b.handExchanges,[0,0]);
    assert.equal(wire(s,enemy),before);
    assert.deepEqual(a.hand,seat?s.enemyHand:s.hand);
    assert.deepEqual(a.library,seat?s.enemyLibrary:s.library);
    assert.deepEqual(a.enemyHand,[]);assert.deepEqual(a.enemyLibrary,[]);
    assert.deepEqual(a.squadIds,[s.squadIds[seat],[]]);
    assert.deepEqual(a.eliteStats,[s.eliteStats[seat],{}]);
    assert.equal(a.commanders[1].id,null);
    assert.equal(a.environment.seed,undefined);assert.equal(a.environment.order,undefined);
    assert.deepEqual(a.site,[s.site[seat],s.site[enemy]]);
    assert.deepEqual(a.mines,s.mines);assert.deepEqual(a.obstacles,s.obstacles);
    assert.deepEqual(a.teams,[players[seat].faction,players[enemy].faction]);
    const raw=wire(s,seat);
    for(const {id} of players[enemy].squad)assert(!raw.includes(JSON.stringify(id)),id+' in secret wire');
    a.hand.length=0;
    assert.equal((seat?s.enemyHand:s.hand).length,2);
  });

  test('seat '+seat+' cannot see command, ultimate, skill, or sail targets even by traversing aliases',()=>{
    const e=room(),s=e.state();deploy(e);
    const own=s.captains[seat],other=s.captains[1-seat];
    assert(e.act(seat,{type:'sail',index:1}));
    assert(e.act(1-seat,{type:'sail',index:3}));
    const before=wire(s,seat);
    const secret='private-seat-'+(1-seat);
    const target={x:7,y:2,note:secret};
    other.skillTargets={'skill/C01':target};other.ultimatePlan={tiles:[target]};
    other.order={kind:'attack',to:target};other.commands.push('skill/C01','attack');
    other.pursuitAim=target;other.motion={goal:target,path:[target]};
    other.lastFoe786=other.chase786=target;
    s.castQueue.push({unit:other,side:1-seat,id:'C01',target});
    assert.equal(wire(s,seat),before);
    own.skillTargets={'skill/C05':other};s.damageCues.set(other,{source:own,target:other});
    other.counterAttackers=new Set([own]);own.counterFocus=other;
    const a=read(s,seat),u=a.captains.find(v=>v.side===0),v=a.captains.find(v=>v.side===1);
    assert.equal(u.id,own.id);assert.equal(v.id,other.id);
    assert.deepEqual([u.x,u.y],[own.x,own.y]);
    assert.deepEqual(u.route,own.route);assert.ok(u.route.length);
    assert.deepEqual(v.route,[]);assert.deepEqual(v.commands,[]);
    assert.equal(v.order,null);assert.deepEqual(v.skillTargets,{});
    assert.equal(v.ultimatePlan,null);
    assert.deepEqual(a.events,[{type:'carrier',side:0,site:1}]);
    assert.deepEqual(a.castQueue,[]);
    assert.deepEqual(a.eliteStats[1],{[v.id]:s.eliteStats[1-seat][v.id]});
    assert.equal(a.commanders[1].id,null);assert.deepEqual(a.squadIds[1],[]);
    assert.equal(u.skillTargets['skill/C05'],v);
    assert.equal(u.counterFocus,v);assert(v.counterAttackers.has(u));
    assert.equal(a.damageCues.get(v).target,v);
    assert.equal(a.damageCues.get(v).source,u);
    assert(a.wallCells instanceof Set);
    assert(!wire(s,seat).includes(secret));
    assert.equal(other.skillTargets['skill/C01'].note,secret);
    assert.equal(s.damageCues.get(other).source,own);
  });

  test('seat '+seat+' sees public execution, hidden mines only at detonation, and correct match outcome',()=>{
    const e=room(),s=e.state();deploy(e);
    e.step(s.left);
    e.step(.05);
    assert.equal(s.phase,'action');
    const owner=s.captains[1-seat],secret='concealed target';
    owner.skillTargets={'skill/SB02':{x:2,y:5,secret}};
    const hidden={source:owner,effect:'trap',s:{id:'SB02'},secret,x:2,y:5};
    const visible={source:owner,effect:'grove',s:{id:'SA01'},x:6,y:3};
    s.zones.push(hidden,visible);
    s.skillCues.push({side:1-seat,id:'SB02',phase:'cast',secret},{side:1-seat,id:'SB02',phase:'impact',x:2,y:5});
    const a=read(s,seat);
    assert.equal(a.zones.length,1);assert.equal(a.zones[0].effect,'grove');
    assert.equal(a.zones[0].source,a.captains[1-seat]);
    assert.equal(a.skillCues.at(-1).phase,'impact');
    assert.equal(a.skillCues.at(-1).side,1);
    assert(!wire(s,seat).includes(secret));assert(wire(s,1-seat).includes(secret));
    assert.deepEqual(a.captains[1-seat].route,owner.route);
    const lead=s.commanders[1-seat];lead.deployed=true;
    const b=read(s,seat);assert.equal(b.commanders[1].id,lead.id);assert.equal(b.squadIds[1][0],lead.id);
    for(const result of [0,1,2,null]){
      s.winner=result;
      assert.equal(read(s,seat).winner,result===0||result===1?result^seat:result);
    }
  });
}

test('seat one permutes only side-indexed rows and exact cooldown prefixes',()=>{
  const e=room(),s=e.state();deploy(e);
  const units=s.captains;
  const key=i=>i+'/'+units[i].id+'/C01';
  s.cooldowns={[key(0)]:{round:2,start:1},[key(1)]:{round:5,start:3}};
  s.tacticalStats={sides:[{damage:[21,33,8]},{damage:[47,65,16]}],patterns:[[[3,9]],[[2,4]]]};
  s.hullHits=[{side:1,x:3,y:7},{side:0,x:6,y:2}];
  s.carrierHP=[205,690];s.ready=[false,true];
  s.hullImpacts=[[{at:1},{at:2}],[{at:9},{at:10}]];
  const a=read(s,1);
  assert.deepEqual(a.cooldowns,{'1/U03/C01':s.cooldowns[key(0)],'0/B03/C01':s.cooldowns[key(1)]});
  assert.deepEqual(a.hullHits,[{side:1,x:6,y:2},{side:0,x:3,y:7}]);
  assert.deepEqual(a.hullImpacts,[s.hullImpacts[1],s.hullImpacts[0]]);
  assert.deepEqual(a.tacticalStats.sides[0].damage,[47,65,16]);
  assert.deepEqual(a.tacticalStats.patterns,[[[2,4]],[[3,9]]]);
  assert.deepEqual(a.carrierHP,[690,205]);assert.deepEqual(a.ready,[true,false]);
  assert.deepEqual(s.ready,[false,true]);
});

test('invalid seats, unsupported schemas and dangling references fail closed',()=>{
  const s=room().state();
  for(const seat of [null,undefined,'1',-1,2])assert.throws(()=>project(s,seat));
  const decode=FriendCodec.decode;
  assert.throws(()=>decode({v:2,nodes:[]}));
  assert.throws(()=>decode({v:1,nodes:[['o',{x:[99]}]]}));
  const sample=decode(JSON.parse('{"v":1,"nodes":[["o",{"__proto__":[1]}],["o",{"polluted":true}]]}'));
  assert.equal(Object.getPrototypeOf(sample),Object.prototype);
  assert.equal(sample.polluted,undefined);
});
