// Render explicitly invokes this file, view.test.mjs and server.test.mjs.
import './squads.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createEngine,isValidSquad} from './engine.mjs';
import {project} from './view.mjs';
import './codec.js';

// This suite exercises the 8×8 rules with the original packaged worker
// from server/friends-1620 at 5c989a1. The current rules have their own
// full-size board checks in squads.test.mjs and server.test.mjs.
const source=readFileSync(new URL('./fixtures/campaign-study-1.786.js',import.meta.url),'utf8');
const player=(level=1,faction='union',prefix='U')=>({
  faction,captain:prefix+'01',squad:[1,2,3,4,5].map(i=>({id:prefix+'0'+i,level}))
});
const room=(options={})=>createEngine({source,stage:1,seed:42,players:[player(),player(30)],...options});
const dock=side=>({x:3,y:side?7:0});
const stepOut=side=>({x:3,y:side?6:1});
function deploy(e,side){
  // The fixed seed puts U03 in both hands and the two ships on sites 2 and 0.
  assert.equal(e.act(side,{type:'deploy',id:'U03',...dock(side)}),true);
  return e.state().captains.find(u=>u.live&&u.side===side&&u.id==='U03');
}
function commit(e){
  for(const side of [0,1])assert.equal(e.act(side,{type:'ready'}),false);
  e.step(e.state().left);
  assert.equal(e.state().phase,'action');
}

test('each seat needs a full, unique squad of its own faction and a valid captain',()=>{
  for(const [faction,prefix] of [['union','U'],['black_comet','B'],['astra','A'],['monarch','M']]){
    const p=player(16,faction,prefix);
    assert.equal(isValidSquad(source,p),true);
    p.captain=prefix+'04';
    const e=room({players:[p,p]});
    assert.deepEqual(e.state().commanders.map(v=>v.id),[p.captain,p.captain]);
  }
  for(const wrong of [undefined,{},null,player(-1),player(0),player(31),player(1.5),player('3'),player(1,'astra'),
    {...player(),captain:'U09'},{...player(),squad:player().squad.slice(1)},{...player(),squad:Array(5).fill({id:'U01',level:1})}]){
    assert.equal(isValidSquad(source,wrong),false);
    assert.throws(()=>room({players:[player(),wrong]}),/Invalid/);
  }
  for(const settings of [{stage:0},{stage:21},{stage:2.5},{seed:NaN},{players:[player()]}])
    assert.throws(()=>room(settings),/Invalid/);
});

test('token progression never changes either seat, including mirrored IDs across concurrent rooms',()=>{
  const p=player(30),a=room({players:[player(),p]}),b=room({players:[player(30),player()]});
  p.squad[2].level=2;p.squad[2].atk=33000;
  const [base,max]=[0,1].map(side=>deploy(a,side));
  const [mirror,other]=[0,1].map(side=>deploy(b,side));
  for(const key of ['atk','hp','defense','cost','mov','rng','role']){
    for(const u of [max,mirror,other])assert.equal(u[key],base[key],key);
  }
  for(const match of [a,b]){
    const [host,guest]=match.state().eliteStats;
    assert.deepEqual(host,guest);
    assert.notEqual(host.U03,guest.U03);
  }
  a.step(10);assert.equal(b.state().elapsed,0);
  assert.equal(room().state().eliteStats[0].U03.hp,base.hp);
});

test('a timed-out command window and an entire unattended battle never delegate orders or pay rewards',()=>{
  const e=room(),s=e.state();
  assert.deepEqual(s.skillSides,[]);assert.equal(s.matchMode,'friend');
  assert.equal(s.campaignDifficulty,false);
  e.step(.02);assert.equal(s.elapsed,0);
  e.step(.03);assert.equal(s.elapsed,.05);
  e.step(12);assert.deepEqual(s.ready,[false,false]);
  e.step(17.9);assert.equal(s.phase,'command');assert.ok(Math.abs(s.left-.05)<1e-8);
  e.step(.05);assert.equal(s.phase,'action');
  e.step(90);assert.ok(s.round>=3);
  e.step(5000);assert.equal(s.phase,'ended');
  assert.equal(s.captains.length,0);
  assert.deepEqual(s.coriumSpent,[0,0]);
  assert.deepEqual(s.skillMetrics,{});
  assert.equal(s.missionStats,undefined);
  for(const side of [0,1])assert.equal(e.act(side,{type:'ready'}),false);
});

test('Both friendly seats keep playing past 5000 and finish on 8000 or carrier loss',()=>{
  for(const side of [0,1]){
    const e=room(),s=e.state();
    s.corium[side]=5000;e.step(.05);assert.equal(s.winner,null);
    s.corium[side]=7999;e.step(.05);assert.equal(s.winner,null);
    s.corium[side]=8000;e.step(.05);assert.equal(s.winner,side);
    assert.equal(s.endReason,'ore-goal');
    const k=room(),p=k.state();
    p.carrierHP[1-side]=0;k.step(.05);
    assert.equal(p.winner,side);assert.equal(p.endReason,'carrier-destroyed');
  }
});

for(const side of [0,1]){
  test('seat '+side+' · a floor shot never damages the hull and a direct shot uses authoritative range',()=>{
    for(const direct of [false,true]){
      const e=room(),s=e.state(),u=deploy(e,side),foe=1-side;
      const op={type:'hull',id:u.id};
      assert.equal(e.act(side,{...op,x:3,y:dock(foe).y,range:9}),false);
      Object.assign(u,stepOut(foe),{rng:2});
      s.obstacles=[];s.wallCells=new Set();s.environment.rocks=[];
      const virtual={x:3,y:side?-1:8};
      assert.equal(e.act(side,{type:'attack',id:u.id,...virtual}),false);
      assert.equal(e.act(side,direct?op:{type:'attack',id:u.id,...dock(foe)}),true);
      assert.deepEqual(u.order.to,direct?virtual:dock(foe));
      const hp=s.carrierHP[foe];
      commit(e);e.step(5);
      assert.equal(s.carrierHP[foe]<hp,direct);
    }
  });
  test('seat '+side+' · a full redraw is free once, costs 200 thereafter and cannot swap a single card',()=>{
    const e=room(),s=e.state();
    const hand=()=>side?s.enemyHand:s.hand,pile=()=>side?s.enemyLibrary:s.library;
    const other=(side?s.hand:s.enemyHand).slice(),first=hand().slice();
    assert.deepEqual(s.corium,[200,200]);assert.deepEqual(s.handExchanges,[0,0]);
    assert.equal(e.act(side,{type:'exchange',id:first[0]}),false);
    assert.deepEqual(hand(),first);
    const shuffle={type:'shuffle',cost:0,free:true,side:1-side};
    for(const count of [1,2]){
      const before=hand().slice();
      const request={...shuffle,drawCount:count-1};
      assert(e.act(side,request));
      assert.equal(e.act(side,request),false);
      assert.equal(hand().length,2);assert.ok(hand().every(id=>!before.includes(id)));
      assert.equal(new Set([...hand(),...pile()]).size,5);
      assert.equal(s.handExchanges[side],count);assert.equal(s.handExchanges[1-side],0);
      assert.equal(s.corium[side],count===1?200:0);
      assert.equal(s.coriumSpent[side],count===1?0:200);
      assert.deepEqual(side?s.hand:s.enemyHand,other);
    }
    s.corium[side]=199;
    const before=hand().slice();
    assert.equal(e.act(side,shuffle),false);
    assert.deepEqual(hand(),before);assert.equal(s.handExchanges[side],2);
    assert.equal(s.corium[side],199);
    assert(e.act(1-side,shuffle));assert.equal(s.corium[1-side],200);
    assert.equal(s.handExchanges[1-side],1);
  });

  test('seat '+side+' · deployment does not spend the free redraw and an invalid draw cannot consume it',()=>{
    const e=room(),s=e.state();
    deploy(e,side);
    const funds=s.corium[side],hand=side?s.enemyHand:s.hand,pile=side?s.enemyLibrary:s.library;
    assert.equal(hand.length,1);
    assert.equal(e.act(side,{type:'shuffle'}),false);
    assert.deepEqual(s.handExchanges,[0,0]);
    hand.push(pile.shift());
    assert(e.act(side,{type:'shuffle'}));assert.equal(s.corium[side],funds);
    assert.equal(s.handExchanges[side],1);
  });

  test('seat '+side+' · reject stale, foreign and malformed input, then resolve an actual move and return',()=>{
    const e=room(),s=e.state(),u=deploy(e,side);
    s.troops=[]; // Isolate the trip home from the new pursuit of enemy workers.
    const move={type:'move',id:u.id,...stepOut(side)};
    assert.equal(e.act(1-side,move),false);
    for(const op of [null,{}, {...move,round:0},{...move,deployment:101},{...move,phase:'action'},{...move,x:1.2},
      {...move,x:-1},{...move,y:9},{type:'cancel',id:u.id,key:'__proto__'},{type:'upgrade',index:-1},
      {type:'mine',index:NaN},{type:'sail'},{type:'deploy',id:'U03',x:4,y:4},{type:'surrender'}])
      assert.equal(e.act(side,op),false);
    assert.equal(e.act(String(side),move),false);
    assert.equal(e.act(side,move),true);
    assert.equal(e.act(side,{type:'cancel',id:u.id,key:'move'}),true);
    assert.equal(u.route.length,0);
    assert.equal(e.act(side,move),true);
    assert.equal(e.act(side,{type:'ready'}),false);
    e.step(29.95);
    assert.equal(e.act(side,{type:'cancel',id:u.id,key:'move'}),true);
    assert.equal(e.act(side,move),true);
    commit(e);
    assert.equal(e.act(side,move),false);
    assert.equal(e.act(side,{type:'ready'}),false);
    e.step(29.95);assert.equal(s.phase,'action');e.step(.05);
    assert.equal(s.round,2);
    assert.deepEqual({x:u.x,y:u.y},stepOut(side));
    assert.equal(e.act(side,{type:'guard',id:u.id}),true);
    assert.equal(e.act(side,{...move,...dock(side)}),true);
    assert.equal(e.act(side,{type:'withdraw',id:u.id}),true);
    assert.deepEqual(u.commands,['move','withdraw']);
    commit(e);e.step(30);
    assert.equal(u.live,false);
    assert.ok((side?s.enemyHand:s.hand).includes(u.id));
  });

  test('seat '+side+' · all three tracks start at Lv.1 and stop charging at Lv.10',()=>{
    const e=room(),s=e.state();
    s.corium[side]=100000;
    for(const index of [0,1,2]){
      assert.equal(s.upgrades[side][index],0);
      for(let i=1;i<=9;i++){
        assert.ok(e.act(side,{type:'upgrade',index}));
        assert.equal(s.upgrades[side][index],i);
      }
      const before=[s.corium[side],s.coriumSpent[side]];
      assert.equal(e.act(side,{type:'upgrade',index}),false);
      assert.equal(s.upgrades[side][index],9);
      assert.deepEqual([s.corium[side],s.coriumSpent[side]],before);
      assert.equal(s.upgrades[1-side][index],0);
    }
  });

  test('seat '+side+' · real troop capacity, mine assignments and upgrade spending',()=>{
    const e=room(),s=e.state();
    const before=s.mineSelection[side][0],foe=s.mineSelection[1-side].slice();
    assert.equal(e.act(side,{type:'mine',index:0}),true);
    assert.equal(s.mineSelection[side][0],!before);
    assert.deepEqual(s.mineSelection[1-side],foe);
    assert.equal(e.act(side,{type:'trooper'}),false);
    assert.equal(e.act(side,{type:'upgrade',key:'capacity'}),true);
    assert.equal(e.act(side,{type:'trooper'}),true);
    assert.equal(s.troops.filter(t=>t.side===side).length,4);
    assert.equal(s.coriumSpent[1-side],0);
    assert.equal(s.coriumSpent[side],s.economy.expansionCost[0]+s.economy.recruitCost);
  });

  test('seat '+side+' · C09 takes the only legal step immediately and ignores client targets',()=>{
    for(const target of [undefined,{x:2,y:3},{id:'U99',side:1-side}]){
      const e=room(),s=e.state(),u=deploy(e,side);
      const op={type:'skill',id:u.id,deployment:u.deployment,skill:'C09',target};
      assert.equal(e.act(side,op),false);
      assert.ok(!u.commands?.length);
      commit(e);
      Object.assign(u,{x:4,y:3});
      s.troops=[];s.obstacles=[];s.environment.rocks=[];s.wallCells.clear();
      for(let y=2;y<=4;y++)for(let x=3;x<=5;x++)if(x!==4||y!==3)s.wallCells.add(8*y+x);
      assert.equal(e.act(side,op),false);
      assert.equal(s.skillMetrics.C09?.casts||0,0);
      s.wallCells.delete(8*3+5);
      assert.equal(e.act(side,{...op,queued:true}),false);
      assert.equal(e.act(side,{...op,retarget:true}),false);
      assert.equal(e.act(side,{...op,deployment:u.deployment+1}),false);
      assert.equal(e.act(side,op),true);
      assert.deepEqual([u.x,u.y],[5,3]);
      assert.equal(s.skillMetrics.C09.casts,1);
      assert.equal(s.castQueue.length,0);
      assert.ok(!u.commands.includes('skill/C09'));
      assert.equal(e.act(side,op),false);
    }
  });

  test('seat '+side+' · pursuit follows the real dodging unit and spends only its own cooldown',()=>{
    const e=room(),s=e.state(),u=deploy(e,side),v=deploy(e,1-side);
    s.troops=[];s.mines=[];s.obstacles=[];s.environment.rocks=[];s.wallCells.clear();
    Object.assign(u,{x:3,y:3});Object.assign(v,{x:4,y:3});
    const chase={type:'pursue',id:u.id,deployment:u.deployment};
    const evade={type:'evade',id:v.id,deployment:v.deployment};
    assert.equal(e.act(side,chase),false);
    assert.equal(e.act(1-side,evade),false);
    assert.ok(e.act(side,{type:'attack',id:u.id,target:{id:v.id,side:v.side}}));
    commit(e);e.step(.05);
    assert.equal(u.shotsFired,1);
    assert.equal(e.act(1-side,{...evade,queued:true}),false);
    assert.ok(e.act(1-side,evade));
    assert.equal(e.act(1-side,evade),false);
    const energy=u.energy,ammo=u.autoShotsLeft,key=side+'/'+u.id+'/pursue';
    assert.equal(e.act(1-side,chase),false);
    for(const extra of [{queued:true},{retarget:true},{phase:'command'},{round:s.round+1},
      {deployment:undefined},{deployment:v.deployment},{x:0,y:0},{target:{id:v.id,side:v.side}},
      {skill:'C09'},{type:'skill',skill:'pursue'}])assert.equal(e.act(side,{...chase,...extra}),false);
    assert.equal(s.cooldowns[key],undefined);
    assert.ok(e.act(side,chase));
    assert.equal(e.act(side,chase),false);
    assert.equal(u.energy,energy);
    assert.equal(u.autoShotsLeft,ammo);
    assert.equal(s.cooldowns[key].round,s.round+3);
    for(const seat of [0,1]){
      const view=FriendCodec.decode(JSON.parse(JSON.stringify(project(s,seat))));
      const owner=side^seat,unit=view.captains.find(c=>c.side===owner);
      assert.equal(unit.chase786.deployment,v.deployment);
      assert.equal(view.cooldowns[owner+'/'+u.id+'/pursue'].round,s.round+3);
      assert.equal(view.cooldowns[(1-owner)+'/'+v.id+'/C09'].round,s.round+3);
    }
    const hp=v.curhp;
    e.step(2);
    assert.ok(v.curhp<hp);
    assert.ok(Math.max(Math.abs(u.x-v.x),Math.abs(u.y-v.y))<=u.rng);
  });

  for(const [skill,faction,prefix,slot] of [
    ['PU05','union','U',5],['PA08','astra','A',8],['PB05','black_comet','B',5],['PA05','astra','A',5]
  ]){
    test('seat '+side+' · '+skill+' automatically triggers and resolves a legal target, never a reservation',()=>{
      const squad=player(1,faction,prefix),id=prefix+'0'+slot;
      if(slot===5)[squad.squad[2],squad.squad[4]]=[squad.squad[4],squad.squad[2]];
      else squad.squad[2].id=id;
      const e=room({players:[squad,squad]}),s=e.state();
      s.corium=[300,300]; // Expensive Astra deployments are legal after mining.
      for(const i of [0,1])assert.equal(e.act(i,{type:'deploy',id,...dock(i)}),true);
      const u=s.captains.find(v=>v.side===side),foe=s.captains.find(v=>v.side!==side);
      Object.assign(u,{x:4,y:3});Object.assign(foe,{x:7,y:4});
      s.troops=[];s.wallCells.clear();s.obstacles=[];s.environment.rocks=[];
      const op={type:'skill',id,skill,deployment:u.deployment};
      const legacy={...op,target:{id,side:skill==='PA08'?side:1-side,x:5,y:4,curhp:1}};
      assert.equal(e.act(side,legacy),false);
      assert.ok(!u.commands?.length);
      commit(e);
      assert.equal(e.act(side,legacy),false); // A forged wound or nearby position has no effect.
      if(skill==='PA08')u.curhp-=90;
      else foe.x=5;
      assert.equal(e.act(side,{...op,deployment:foe.deployment}),false);
      assert.equal(e.act(side,{...op,skill:skill==='PA08'?'FB04':'FA03'}),false);
      assert.equal(e.act(side,{...legacy,queued:true}),false);
      assert.equal(e.act(side,{...legacy,retarget:true}),false);
      const ownHp=u.curhp,foeHp=foe.curhp;
      assert.deepEqual(u.activeSkills,[skill]);
      assert.deepEqual(u.actionCommands,['evade','pursue']);
      u.energy=100;
      assert.equal(e.act(side,{...op,target:{id:'U99',side:1}}),false);
      assert.equal(s.castQueue.length,0);
      assert.equal(e.act(side,op),false);
      e.step(.05);
      assert.equal(s.castQueue[0]?.id,skill);
      assert.equal(u.energy,100);
      e.step(.3);
      assert.ok(u.energy<5);
      if(skill==='PA08')assert.ok(u.curhp>ownHp);
      else assert.ok(foe.curhp<foeHp);
      assert.equal(s.skillMetrics[skill].casts,1);
      assert.equal(s.castQueue.length,0);
      assert.equal(e.act(side,op),false);
    });
  }

  test('seat '+side+' · combat never trusts a submitted target body, skill list or damage',()=>{
    const e=room(),s=e.state(),u=deploy(e,side),foe=deploy(e,1-side);
    // Put the two real deployments on a free, adjacent lane for this scenario.
    Object.assign(u,{x:3,y:2});Object.assign(foe,{x:4,y:2});
    const target={id:foe.id,side:foe.side,curhp:1};
    const shot={type:'attack',id:u.id,target};
    assert.equal(e.act(side,{...shot,target:{...target,side}}),false);
    assert.equal(e.act(side,{...shot,target:{...target,id:'U99'}}),false);
    assert.equal(e.act(side,shot),true);
    assert.deepEqual(u.order.to,{x:4,y:2});
    assert.equal(e.act(side,{type:'hull',id:u.id}),false);
    assert.equal(e.act(side,{type:'skill',id:u.id,skill:'FB01',target}),false);
    assert.equal(e.act(side,{type:'skill',id:u.id,skill:'C09',x:3,y:1}),false);
    assert.equal(e.act(side,{type:'cancel',id:u.id,key:'attack'}),true);
    Object.assign(u,{x:2,y:2});Object.assign(foe,{x:3,y:2});
    const edit={type:'skill',id:u.id,skill:'C04',target};
    assert.equal(e.act(side,edit),false);
    assert.equal(e.act(side,{...edit,retarget:true}),false);
    assert.deepEqual(u.commands,[]);
    assert.equal(e.act(side,{type:'guard',id:u.id}),true);
    commit(e);
    u.energy=100;
    assert.equal(e.act(side,edit),false);
    assert.equal(e.act(side,{type:'skill',id:u.id,deployment:u.deployment,skill:'PU03'}),false);
    e.step(.35);
    assert.equal(s.skillMetrics.PU03.casts,1);
    assert.equal(foe.x,4);
    assert.equal(target.curhp,1);
  });
}

test('a shared ship destination stays private until both commit and neither seat gets priority',()=>{
  const e=room(),s=e.state(),before=s.site.slice();
  for(const side of [0,1]){
    assert.equal(e.act(side,{type:'sail',index:before[1-side]}),false);
    assert.equal(e.act(side,{type:'sail',index:1}),true);
  }
  assert.deepEqual(s.site,before);
  commit(e);
  assert.deepEqual(s.site,before);assert.equal(s.friendSailConflict,1);
  e.step(30);
  assert.equal(e.act(1,{type:'sail',index:3}),true);
  assert.equal(e.act(1,{type:'cancel',key:'sail'}),true);
  assert.equal(e.act(0,{type:'sail',index:1}),true);
  commit(e);assert.deepEqual(s.site,[1,0]);
});

test('captain bonus and ultimate use the actual commander, the round lock and a single charge',()=>{
  const e=room(),s=e.state();
  const op={type:'ultimate',id:'U01',x:3,y:3};
  assert.equal(e.act(0,{type:'deploy',id:'U01',...dock(0)}),true);
  assert.equal(s.commanders[0].leadUntil,2);
  assert.equal(e.act(0,op),false);
  s.round=11;
  assert.equal(e.act(1,op),false);
  assert.equal(e.act(0,op),true);
  assert.equal(e.act(0,{type:'cancel',id:'U01',key:'ultimate'}),true);
  assert.equal(e.act(0,op),true);
  commit(e);
  assert.equal(s.commanders[0].spent,true);
  assert.equal(e.act(0,op),false);
  assert.equal(s.wings.length,1);
  e.step(2.1);
  assert.equal(s.wings.length,0);
});

for(const side of [0,1])test('seat '+side+' · reserve a hull salvo only after a real move onto an enemy dock',()=>{
  const e=room(),s=e.state(),u=deploy(e,side),foe=1-side;
  s.troops=[];s.obstacles=[];s.wallCells.clear();s.environment.rocks=[];
  Object.assign(u,stepOut(foe),{rng:2});
  const move={type:'move',id:u.id,...dock(foe)},fire={type:'hull',id:u.id};
  assert.ok(e.act(side,{...move,...stepOut(foe),x:4}));
  assert.equal(e.act(side,fire),false);
  assert.ok(e.act(side,move)&&e.act(side,fire));
  assert.deepEqual(u.commands,['move','attack']);
  assert.ok(e.act(side,{type:'cancel',id:u.id,key:'attack'}));
  assert.deepEqual(u.commands,['move']);
  assert.ok(e.act(side,fire));
  assert.ok(e.act(side,{type:'cancel',id:u.id,key:'move'}));
  assert.deepEqual(u.commands,[]);
  assert.ok(e.act(side,move)&&e.act(side,fire));
  const hp=s.carrierHP[foe];
  commit(e);e.step(.15);
  assert.equal(s.carrierHP[foe],hp);
  e.step(1);
  assert.equal(u.y,dock(foe).y);
  assert.ok(s.carrierHP[foe]<hp);
});
for(const conflict of ['blocked','sail'])test('A '+conflict+' approach never deals remote siege damage',()=>{
  const e=room(),s=e.state(),u=deploy(e,0);
  s.troops=[];s.obstacles=[];s.wallCells.clear();s.environment.rocks=[];
  Object.assign(u,stepOut(1),{rng:3});
  assert.ok(e.act(0,{type:'move',id:u.id,...dock(1)}));
  assert.ok(e.act(0,{type:'hull',id:u.id}));
  if(conflict==='blocked')s.wallCells.add(7*8+3);
  else assert.ok(e.act(1,{type:'sail',index:1}));
  const hp=s.carrierHP[1];
  commit(e);e.step(5);
  assert.equal(s.carrierHP[1],hp);
});

for(const side of [0,1])test('seat '+side+' · action rejects elite deployment and manual trooper production without spending',()=>{
  const e=room(),s=e.state();
  assert.ok(e.act(side,{type:'upgrade',key:'capacity'}));
  commit(e);
  s.corium[side]=2000;
  const id=(side?s.enemyHand:s.hand)[0],op={type:'deploy',id,...dock(side)};
  const before=JSON.stringify([s.corium,s.hand,s.enemyHand,s.coriumSpent,s.spawns,s.captains]);
  assert.equal(e.act(side,op),false);
  assert.equal(e.act(side,{type:'trooper'}),false);
  assert.equal(before,JSON.stringify([s.corium,s.hand,s.enemyHand,s.coriumSpent,s.spawns,s.captains]));
  e.step(30);
  assert.equal(s.phase,'command');
  assert.equal(e.act(side,op),true);
  assert.equal(e.act(side,{type:'trooper'}),true);
});
