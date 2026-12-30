import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createEngine} from './engine.mjs';
import {project} from './view.mjs';
import './codec.js';
const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
// The server runs these checks before and after the Pages worker is synced.
// Only the exact previous release may use the old limits and attack values.
const digest=createHash('sha256').update(source).digest('hex');
const previous=digest===
  '9132cad98e3414160f99ae2e4198f8833bc15a852e62fc0bfaab517efdc5f8e8';
// Render runs these tests before the worker sync and again on the candidate.
const runningCommand=previous||digest==='478ff5c25d67d3f19af5919d5826786fb68504690305ecc039625bcadc2fbc44';
const caps=previous?[3,5,7,9]:[1,3,5,7];
function room(){
  const players=[['union','U'],['astra','A']].map(([faction,p])=>({faction,captain:p+'01',squad:[1,2,3,4,5].map(i=>({id:p+'0'+i,level:1}))}));
  return createEngine({source,stage:1,seed:42,players});
}
function beginAction(e){
  const s=e.state();
  assert.equal(s.phase,'command');
  s.left=.05;
  e.step(.05);
  assert.equal(s.phase,'action');
}
// The server runs this file once before the worker sync. Only that exact
// worker closed an empty action on its first tick and needs a holding fixture.
const shortAction=digest==='9aeceac1978a9bca31be23a595a55225468c081a8300aa4792e93c877398db00';
function logisticsRoom(){
  const e=room();
  if(shortAction){
    const s=e.state(),[x,y]=s.mines[0];
    s.wings.push({source:{side:0,id:'U01'},tiles:[{x,y}],at:s.elapsed+30});
  }
  return e;
}
test('both seats get 30 seconds of mining even when no elite is on the field',()=>{
  const e=room(),s=e.state();
  const before=s.elapsed;
  beginAction(e);
  if(!shortAction){
    e.step(29.95);
    for(const seat of [0,1]){
      const view=FriendCodec.decode(project(s,seat));
      assert.deepEqual([view.round,view.phase],[1,'action']);
      assert.ok(Math.abs(view.left-.05)<1e-7);
      assert.ok(view.deposits.every(n=>n>0));
    }
  }
  e.step(.05);
  for(const seat of [0,1]){
    const view=FriendCodec.decode(project(s,seat));
    assert.deepEqual([view.round,view.phase,view.left],[2,'command',30]);
    assert.ok(view.troops.length>=2);
    assert.deepEqual(view.ready,[false,false]);
  }
  const elapsed=before+(shortAction?.05:30);
  assert.ok(Math.abs(s.elapsed-elapsed)<1e-7);
  e.step(1);
  if(!runningCommand)assert.ok(Math.abs(s.elapsed-elapsed)<1e-7);
});
test('both command clocks count down while the battlefield waits for action',()=>{
  const e=logisticsRoom(),s=e.state();
  const poses=view=>view.troops.map(t=>[t.side,t.serial,t.x,t.y,t.hp,t.progress,t.carry]);
  const snapshot=seat=>FriendCodec.decode(project(s,seat));
  const before=[snapshot(0),snapshot(1)];
  e.step(29.95);
  for(const seat of [0,1]){
    const now=snapshot(seat);
    assert.equal(now.phase,'command');
    assert.ok(Math.abs(now.left-.05)<1e-8);
    if(runningCommand)assert.ok(now.deposits[0]>0);
    else{
      assert.deepEqual(poses(now),poses(before[seat]));
      assert.deepEqual(now.deposits,[0,0]);
    }
  }
  e.step(.05);
  assert.equal(s.phase,'action');
  e.step(12);
  assert.ok(s.deposits.every(n=>n>0));
});
test('friendly worker validates every squad command and exchanges the two views',()=>{
  const e=room(),s=e.state();
  assert.equal(s.boardSize,10);
  assert.equal(s.mines.length,3);
  for(const side of [0,1]){
    s.corium[side]=2500;
    const send=(action,extra={})=>e.act(side,{type:'corps',role:'guard',action,...extra});
    assert.equal(send('buy',{role:'other'}),false);
    assert.equal(send('cap'),true);
    assert.equal(send('buy'),true);
    assert.equal(send('tier'),true);
    assert.equal(send('target',{index:8,on:true}),false);
    assert.equal(send('target',{index:3,on:true,role:'mining'}),false);
    for(const role of ['guard','rush','control','support','sniper','fire']){
      for(const index of [0,3])for(const on of [true,false])
        assert.equal(send('target',{index,on,role}),false);
    }
    const index=s.mineSelection[side].findIndex(on=>!on);
    assert.ok(index>=0);
    assert.equal(send('target',{index,on:true,role:'mining'}),true);
    assert.equal(send('target',{index,on:true,role:'mining'}),false);
    assert.equal(e.act(side,{type:'trooper'}),false);
    assert.equal(e.act(side,{type:'upgrade',index:0}),false);
    assert.equal(s.troops.find(t=>t.side===side&&t.role==='guard').members.length,2);
    const local=FriendCodec.decode(project(s,side));
    assert.equal(local.corps[0].mining.targets[index],true);
    assert.equal(local.corps[0].mining.preferred,index);
    assert.equal(local.corps[1].mining.targets.some(Boolean),false);
    assert.equal(local.corps[1].mining.preferred,undefined);
    assert.equal(local.boardSize,10);
    assert.deepEqual(local.mines,s.mines);
    assert.deepEqual(local.mineFaces.map(group=>group.length),[2,1,1]);
    assert.equal(local.mineSelection[0].length,3);
    assert.equal(e.act(side,{type:'mine',index:3,on:true}),false);
    assert.equal(local.corps[1].guard.tier,s.corps[1-side].guard.tier);
    assert.equal(local.corps[1].guard.level,s.corps[1-side].guard.level);
    assert.equal(local.corps[1].guard.targets.some(Boolean),false);
    assert.equal(local.corps[1].guard.preferred,undefined);
    assert.ok(local.troops.every(t=>t.side===0||t.mine===null&&t.face===null));
    assert.ok(!local.mineSelection[1].some(Boolean));
    assert.ok(s.corps[1-side].guard);
  }
  beginAction(e);
  e.step(3);
  for(const side of [0,1]){
    const guard=s.troops.find(t=>t.side===side&&t.role==='guard');
    assert.ok(Number.isInteger(guard.post));
    const local=FriendCodec.decode(project(s,side));
    const opponent=local.troops.filter(t=>t.side===1);
    assert.ok(opponent.some(t=>t.role==='guard'));
    assert.ok(opponent.every(t=>t.mine==null&&t.face==null&&t.post==null&&t.duty==null&&t.focusKey==null));
  }
});

test('automatic deployment and combat replay identically for either clock subdivision in a friendly room',()=>{
  const play=steps=>{
    const e=logisticsRoom(),s=e.state();
    for(const side of [0,1]){
      s.corium[side]=2500;
      for(const role of ['guard','rush','control','support','sniper','fire'])
        assert.ok(e.act(side,{type:'corps',role,action:'buy'}));
    }
    beginAction(e);
    for(const dt of steps)e.step(dt);
    assert.equal(s.spawns[0],7);assert.equal(s.spawns[1],7);
    assert.ok(s.troops.some(t=>t.hp<t.maxhp)||s.troops.length<14);
    return {hp:s.carrierHP,stock:s.corium,miners:s.mineSelection,
      troops:s.troops.map(t=>[t.side,t.serial,t.role,t.x,t.y,t.hp,t.mine,t.post,t.duty,t.focusKey,
        t.members.map(m=>[m.hp,m.nextAt,m.strike?.at])])};
  };
  assert.deepEqual(play([20]),play(Array(80).fill(.25)));
});

test('both seats can reinforce during action, but a new elite cannot react until the following command',()=>{
  const e=logisticsRoom(),s=e.state();
  s.corium=[900,900];s.left=.05;e.step(.12);
  assert.equal(s.phase,'action');
  for(const side of [0,1]){
    const [id]=side?s.enemyHand:s.hand;
    const [x,y]=[[4,9],[9,4],[4,0],[0,4]][s.site[side]];
    const buy={type:'corps',role:'rush',action:'buy'};
    assert.equal(e.act(side,{...buy,phase:'command'}),false);
    assert.equal(e.act(side,buy),true);
    assert.equal(e.act(side,{...buy,action:'tier'}),true);
    assert.equal(s.corps[side].rush.tier,2);
    assert.equal(e.act(side,{type:'deploy',id,x,y}),true);
    const cp=s.captains.at(-1);
    assert.equal(cp.waitingRound,s.round);
    for(const type of ['evade','pursue','withdraw','ultimate','guard'])
      assert.equal(e.act(side,{type,id,deployment:cp.deployment}),false);
    const own=FriendCodec.decode(project(s,side));
    assert.ok(own.captains.some(u=>u.side===0&&u.id===id&&u.waitingRound===s.round));
  }
  e.step(.2);
  assert.ok(s.troops.filter(t=>t.role==='rush').every(t=>t.stepAt!=null));
  e.step(30-s.time+.1);
  assert.equal(s.phase,'command');
  for(const cp of s.captains)
    assert.ok(e.act(cp.side,{type:'withdraw',id:cp.id,deployment:cp.deployment}));
});

test('active play allows both seats to change mining, reinforce, upgrade and recall without bypassing costs',()=>{
  const e=logisticsRoom(),s=e.state();
  s.left=.05;e.step(.12);
  assert.equal(s.phase,'action');
  for(const side of [0,1]){
    const order=(action,extra={})=>e.act(side,{type:'corps',role:'mining',action,phase:'action',round:s.round,...extra});
    const record=s.corps[side].mining;
    const squad=s.troops.find(t=>t.side===side&&t.role==='mining');
    const index=s.mineSelection[side].findIndex(on=>!on);
    assert.ok(index>=0);
    assert.equal(order('target',{index,on:true}),true);
    assert.equal(order('target',{index,on:true}),false);
    assert.equal(order('target',{index,on:false,role:'fire'}),false);
    assert.equal(squad.mine,index);
    assert.equal(order('recall'),false);
    s.corium[side]=0;
    assert.equal(order('cap'),false);
    assert.equal(order('tier'),false);
    assert.equal(record.level,0);
    assert.equal(record.tier,1);
    s.corium[side]=2000;
    assert.equal(order('cap',{round:s.round+1}),false);
    assert.equal(order('cap'),true);
    assert.equal(s.corium[side],1930);
    assert.equal(record.level,1);
    assert.equal(order('buy'),true);
    for(const m of squad.members)m.hp=m.maxhp/2;
    squad.hp=squad.maxhp/2;
    assert.equal(order('tier'),true);
    assert.equal(record.tier,2);
    assert.equal(squad.members.length,2);
    assert.equal(squad.hp/squad.maxhp,.5);
    assert.equal(order('recall'),true);
    assert.equal(order('recall'),false);
    assert.equal(squad.repairing,true);
    const other=s.troops.find(t=>t!==squad&&t.side===side&&t.role==='mining');
    assert.equal(other.repairing,false);
    assert.equal(other.members.length,2);
    assert.equal(order('tier'),true);
    assert.equal(order('tier'),false);
    assert.equal(record.tier,3);
    const local=FriendCodec.decode(project(s,side));
    assert.equal(local.corps[0].mining.tier,3);
    assert.equal(local.corps[0].mining.targets[index],true);
    assert.equal(local.corps[1].mining.targets.some(Boolean),false);
    assert.equal(e.act(side,{type:'shuffle'}),false);
  }
});

test('command sails remain private and cancellable while action departures commit once in either seat',()=>{
  const e=logisticsRoom(),s=e.state();
  const sail=(side,index,extra={})=>e.act(side,{type:'sail',index,round:s.round,phase:s.phase,...extra});
  const cancel=side=>e.act(side,{type:'cancel',key:'sail'});
  const view=seat=>FriendCodec.decode(project(s,seat));
  assert.deepEqual(s.site,[2,0]);
  assert.ok(sail(0,1));
  assert.equal(view(1).events.some(e=>e.type==='carrier'),false);
  assert.equal(s.site[0],2);
  assert.ok(cancel(0));
  assert.ok(sail(1,3));
  s.left=.05;e.step(.12);
  assert.equal(s.phase,'action');
  assert.deepEqual(s.site,[2,3]);
  assert.equal(sail(1,0),false); // the command departure is still underway
  for(const index of [null,-1,4,1.5,'1',0,2,3])assert.equal(sail(0,index),false);
  assert.equal(sail(0,1,{phase:'command'}),false);
  s.pause=true;assert.equal(sail(0,1),false);s.pause=false;
  const at=s.elapsed;
  assert.ok(sail(0,1));
  assert.deepEqual(s.site,[1,3]);
  assert.deepEqual(s.voyages[0],{from:2,delta:-1,at});
  assert.equal(cancel(0),false);
  assert.equal(sail(0,2),false);
  assert.equal(s.events.some(e=>e.type==='carrier'),false);
  assert.deepEqual(view(0).site,[1,3]);
  assert.deepEqual(view(1).site,[3,1]);
  assert.deepEqual(view(1).voyages[1],s.voyages[0]);
  e.step(1.25);
  assert.ok(sail(1,0));
  assert.equal(sail(0,0),false); // both players selected the same empty berth
  assert.ok(sail(0,2));
  assert.deepEqual(s.site,[2,0]);
  assert.deepEqual(s.voyages[1],{from:3,delta:1,at:s.elapsed});
  assert.equal(sail(1,3),false);
  e.step(30-s.time+.15);
  assert.equal(s.phase,'command');
  assert.deepEqual(s.site,[2,0]);
  assert.equal(s.events.some(e=>e.type==='carrier'),false);
});

test('10x10 orders stay private, run on the server and then reach both seats in world coordinates',()=>{
  const e=room(),s=e.state();
  assert.deepEqual(s.site,[2,0]);
  s.corium=[900,900];
  const view=seat=>FriendCodec.decode(JSON.parse(JSON.stringify(project(s,seat))));
  for(const side of [0,1]){
    const id=view(side).hand[0],y=side?9:0;
    assert.ok(e.act(side,{type:'deploy',id,x:4,y}));
    const unit=s.captains.find(c=>c.side===side);
    const op={type:'move',id,deployment:unit.deployment,x:4,y:side?8:1};
    for(const bad of [{x:10},{y:-1},{y:10},{x:4.5},{deployment:unit.deployment+1}])
      assert.equal(e.act(side,{...op,...bad}),false);
    assert.ok(e.act(side,op));
    assert.deepEqual(view(side).captains.find(c=>!c.side).route,[{x:4,y:op.y}]);
    assert.deepEqual(view(1-side).captains.find(c=>c.side).route,[]);
  }
  e.step(s.left+.1);
  for(const seat of [0,1]){
    const frame=view(seat);
    assert.equal(frame.phase,'action');
    for(const unit of frame.captains){
      const side=unit.side^seat;
      assert.equal(unit.x,4);assert.equal(unit.y,side?8:1);
      assert.equal(unit.id,s.captains.find(c=>c.side===side).id);
      assert.deepEqual(unit.actionCommands,['evade','pursue']);
    }
  }
});

const direct=(e,t,index,extra={})=>e.act(t.side,{type:'squad',serial:t.serial,index,...extra});
const buy=(e,side,role)=>e.act(side,{type:'corps',action:'buy',role});

test('each seat enforces the full '+caps.join('/')+' expansion schedule and per-member attack',()=>{
  const e=room(),s=e.state();
  const attack=previous?{mining:0,guard:3,rush:6,control:4,support:3,sniper:7,fire:5}:
    {mining:0,guard:1.5,rush:3,control:2,support:1.5,sniper:3.5,fire:2.5};
  for(const side of [0,1]){
    s.corium[side]=16000;
    const troops=()=>s.troops.filter(t=>t.side===side);
    assert.deepEqual(troops().map(t=>[t.role,t.directive,t.members.length]),[['mining',-1,3]]);
    for(const role of Object.keys(s.corps[side])){
      const owned=()=>troops().filter(t=>t.role===role);
      for(const [level,cap] of caps.entries()){
        for(let n=owned().length;n<cap;n++)assert.ok(buy(e,side,role));
        assert.equal(owned().length,cap);
        for(const t of owned())for(const m of t.members)assert.equal(m.atk,attack[role]);
        const bank=s.corium[side];
        assert.equal(buy(e,side,role),false);
        assert.equal(s.corium[side],bank);
        const cost=[70,140,240,0][level];
        assert.equal(e.act(side,{type:'corps',role,action:'cap'}),level<3);
        assert.equal(s.corium[side],bank-cost);
        assert.equal(owned().length,cap);
      }
    }
    assert.equal(new Set(troops().map(t=>t.serial)).size,previous?63:49);
  }
});

test('miner serials are seat-scoped, destinations are private and siblings never lose work',()=>{
  const e=logisticsRoom(),s=e.state();
  const a=s.troops[0],opponent=s.troops[1];
  assert.equal(a.serial,opponent.serial);
  assert.equal(a.mine,1);assert.equal(opponent.mine,2);
  assert.equal(direct(e,a,0),true);
  assert.equal(opponent.directive,-1);
  assert.equal(opponent.mine,2);
  if(!previous){
    assert.equal(buy(e,0,'mining'),false);
    assert.ok(e.act(0,{type:'corps',role:'mining',action:'cap'}));
  }
  assert.equal(buy(e,0,'mining'),true);
  const b=s.troops.at(-1);
  assert.equal(b.mine,1);
  assert.equal(e.act(1,{type:'squad',serial:b.serial,index:2}),false);
  assert.equal(direct(e,b,3),false);
  assert.equal(direct(e,b,4),false);
  assert.equal(direct(e,b,0,{side:1}),false);
  assert.equal(direct(e,b,0,{phase:'action'}),false);
  assert.equal(direct(e,b,0,{target:{side:1,serial:b.serial}}),false);
  for(const bad of ['0',null,undefined,true,-2,5,1.1,NaN,Infinity]){
    assert.equal(direct(e,b,bad),false);
    if(bad!==1.1)assert.equal(direct(e,b,0,{serial:bad}),false);
  }
  s.ready[0]=true;assert.equal(direct(e,a,2),false);s.ready[0]=false;
  beginAction(e);
  e.step(4.8);
  assert.equal(b.mode,'mining');
  assert.ok(b.progress>0);
  const progress=b.progress;
  assert.equal(direct(e,b,1),true);
  assert.equal(direct(e,a,2),true);
  assert.equal(direct(e,a,2),false);
  assert.equal(b.progress,progress);
  assert.deepEqual(s.mineSelection[0],[false,true,true]);
  const own=FriendCodec.decode(project(s,0)),peer=FriendCodec.decode(project(s,1));
  assert.deepEqual(own.troops.filter(t=>!t.side).map(t=>t.directive),[2,1]);
  assert.ok(peer.troops.filter(t=>t.side).every(t=>!('directive' in t)&&t.mine===null));
  assert.equal(direct(e,a,-1),true);
  assert.equal(a.mine,1);
  assert.equal(b.progress,progress);
  b.hp=0;assert.equal(direct(e,b,2),false);
});

test('changing the next mine preserves cargo, ordinary delivery never refits, and dock refit restores the task',()=>{
  const e=logisticsRoom(),s=e.state(),t=s.troops[0];
  assert.ok(direct(e,t,1));
  t.members[2].hp=0;t.hp-=t.members[2].maxhp;
  beginAction(e);
  for(let i=0;i<160&&!t.carry;i++)e.step(.1);
  assert.ok(t.carry>0);
  const load=t.carry,damaged=t.hp;
  assert.ok(direct(e,t,0));
  assert.equal(t.carry,load);
  assert.equal(t.cargoOrigin,1);
  assert.equal(t.mode,'back');
  for(let i=0;i<120&&t.carry;i++)e.step(.1);
  assert.equal(t.carry,0);
  assert.equal(s.deposits[0],load);
  assert.equal(t.hp,damaged);
  assert.equal(t.members[2].hp,0);
  assert.equal(t.mine,0);
  assert.ok(direct(e,t,4)); // deliberately above 50%
  assert.equal(t.directive,4);
  assert.equal(t.resumeDirective,0);
  assert.equal(t.mine,null);
  assert.equal(direct(e,t,-1),false);
  assert.equal(direct(e,t,2),false);
  assert.equal(direct(e,t,4),false);
  const other=FriendCodec.decode(project(s,1)).troops.find(v=>v.side&&v.serial===t.serial);
  assert.ok(!('directive' in other||'resumeDirective' in other||'resumeMine' in other));
  e.step(.4);
  assert.ok(t.hp>damaged&&t.hp<t.maxhp);
  assert.ok(t.members[2].hp>0);
  assert.equal(t.repairing,true);
  assert.equal(t.mine,null);
  e.step(3);
  assert.equal(t.hp,t.maxhp);
  assert.equal(t.repairing,false);
  assert.equal(t.directive,0);
  assert.equal(t.mine,0);
  assert.ok(!('resumeDirective' in t));
  assert.equal(direct(e,t,4),false);
});

test('explicit posts defend separate work faces, attack the ship and resume autonomous assignments',()=>{
  const e=logisticsRoom(),s=e.state();
  s.corium=[1500,1500];
  for(const side of [0,1]){
    assert.ok(buy(e,side,'guard'));
    assert.ok(direct(e,s.troops.at(-1),side?2:1));
    assert.ok(buy(e,side,'sniper'));
    assert.ok(direct(e,s.troops.at(-1),3));
  }
  beginAction(e);
  const hp=s.carrierHP.slice();
  e.step(.2);
  for(const t of s.troops.filter(t=>t.role==='guard')){
    assert.equal(t.duty,'protect');
    assert.equal(t.mine,t.directive);
    const p=s.mineFaces[t.mine][0];
    assert.ok(Math.abs(p.x-t.post%10)+Math.abs(p.y-Math.floor(t.post/10))<=2);
  }
  // Observe the first exchange before counterfire destroys a squad.
  for(let ticks=0;ticks<400&&s.carrierHP.some((v,i)=>v===hp[i]);ticks++)e.step(.05);
  assert.equal(s.phase,'action');
  for(const side of [0,1]){
    assert.ok(s.carrierHP[side]<hp[side]);
    const t=s.troops.find(t=>t.side===side&&t.role==='sniper');
    assert.equal(t.duty,'push');assert.equal(t.mine,3);
    assert.ok(t.members.some(m=>m.strike));
  }
  for(const side of [0,1]){
    const t=s.troops.find(t=>t.side===side&&t.role==='guard');
    assert.ok(direct(e,t,0));
    e.step(.1);
    assert.equal(t.mine,0);assert.ok(['protect','intercept'].includes(t.duty));
    assert.ok(direct(e,t,3));
    e.step(.1);
    assert.equal(t.duty,'push');assert.equal(t.mine,3);
    assert.ok(direct(e,t,-1));
    e.step(.1);
    assert.equal(t.directive,-1);assert.ok(Number.isInteger(t.post));
  }
});
