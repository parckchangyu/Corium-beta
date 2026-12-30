// CORIUM_PLAYER=/path/to/assembled/site node --test locked-orders.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {coveringFlight} from './test-support.mjs';

const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const pos=u=>[u.x,u.y];

function room(shooter='U10'){
  const players=[0,1].map(()=>({faction:'union',captain:'U06',
    squad:['U06','U04',shooter,'U17','U14'].map(id=>({id,level:1}))}));
  const e=createEngine({source,stage:1,seed:42,players});
  const s=e.state();
  s.corium=[1500,1500];
  function elite(side,x,y,id=side?'U04':shooter){
    assert.ok(e.act(side,{type:'deploy',id,x:4,y:side?9:0}));
    return Object.assign(s.captains.at(-1),{x,y});
  }
  function order(u,type,x,y){
    assert.ok(e.act(u.side,{type,id:u.id,x,y}),u.id+' '+type);
  }
  function begin(){
    e.step(30);
    assert.equal(s.phase,'action');
  }
  return {e,s,elite,order,begin};
}

test('the command clock runs while both armies, combat, cargo and extraction remain frozen',()=>{
  const {e,s,elite,order}=room();
  const u=elite(0,1,6);
  order(u,'move',2,6);
  for(const side of [0,1]){
    assert.ok(e.act(side,{type:'corps',action:'buy',role:'fire'}));
    Object.assign(s.troops.at(-1),{x:5+side,y:5,ix:5+side,iy:5});
  }
  const ledger=()=>[pos(u),u.curhp,...s.deposits,...s.corium,
    ...s.troops.map(t=>[t.serial,t.side,...pos(t),t.move,t.hp,t.progress,t.carry,t.mode])];
  const start=ledger();
  for(let i=1;i<=29;i++){
    e.step(1);
    assert.deepEqual(ledger(),start);
  }
  assert.equal(s.phase,'command');
  assert.ok(Math.abs(s.left-1)<1e-6);
  e.step(1);
  assert.equal(s.phase,'action');
  assert.deepEqual(ledger(),start);
  // Keep the full extraction cycle observable after the elite's one-tile move.
  coveringFlight(s);
  e.step(2);
  assert.deepEqual(pos(u),[2,6]);
  assert.ok(s.troops.some(t=>t.role==='fire'&&t.hp<t.maxhp));
  e.step(28);
  assert.equal(s.phase,'command');
  assert.ok(s.deposits.every(n=>n>0));
  const mid=ledger();
  e.step(29);
  assert.deepEqual(ledger(),mid,'round two must freeze units already working or in transit');
});

test('move finishes at its assigned cell and fires only after arrival',()=>{
  const {e,elite,order,begin}=room();
  const u=elite(0,0,6),v=elite(1,4,6);
  order(u,'move',2,6);
  order(v,'guard');
  begin();
  assert.deepEqual(pos(u),[0,6]);
  e.step(1.30);
  assert.equal(v.curhp,v.hp);
  e.step(.05);
  assert.deepEqual(pos(u),[2,6]);
  assert.ok(v.curhp<v.hp);
  assert.ok(u.shotsFired>0);
});

test('no autonomous second march toward a distant enemy, including between clock boundaries',()=>{
  const {e,s,elite,order,begin}=room();
  const u=elite(0,0,6),v=elite(1,5,6);
  order(u,'move',1,6);
  order(v,'guard');
  // Keep another flank moving after the one-cell order has finished.
  order(elite(0,9,0,'U06'),'move',9,4);
  begin();
  e.step(1);
  assert.equal(s.phase,'action');
  for(let i=0;i<300&&s.phase==='action';i++){
    assert.deepEqual(pos(u),[1,6]);
    e.step(.1);
  }
  assert.equal(s.phase,'command');
  assert.equal(s.round,2);
  e.step(29);
  assert.deepEqual(pos(u),[1,6]);
  assert.equal(v.curhp,v.hp);
});

test('an action-ending displacement remains the next planning origin without a return march',()=>{
  const {e,s,elite,order,begin}=room();
  s.troops=[];
  const u=elite(0,0,6);
  order(u,'move',1,6);
  begin();
  e.step(.65);
  assert.equal(s.phase,'action');
  // Represent a last-tick push independently of any specific faction skill.
  Object.assign(u,{x:2,y:6});
  e.step(.05);
  assert.equal(s.phase,'command');
  assert.deepEqual(pos(u),[2,6]);
  order(u,'move',4,6);
  e.step(5);
  assert.deepEqual(pos(u),[2,6]);
});

for(const result of ['hit','predicted','miss']){
  test('fixed attack from the current cell: '+result,()=>{
    const {e,elite,order,begin}=room();
    const u=elite(0,1,6),v=elite(1,result==='hit'?3:4,result==='miss'?7:6);
    order(u,'move',1,7);
    order(u,'attack',3,6);
    assert.deepEqual(u.commands,['attack']);
    if(result==='hit')order(v,'guard');
    else order(v,'move',3,result==='predicted'?6:7);
    const fixed=u.order;
    begin();
    for(let i=0;i<40;i++){
      e.step(.1);
      assert.deepEqual(pos(u),[1,6]);
      assert.deepEqual(pos(fixed.to),[3,6]);
    }
    if(result==='miss'){
      // A different, still reachable target must not absorb the empty-tile shot.
      assert.deepEqual(pos(v),[3,7]);
      assert.equal(v.curhp,v.hp);
      e.step(26);
      assert.equal(v.curhp,v.hp);
    }else assert.ok(v.curhp<v.hp);
    assert.equal(fixed.result,result);
  });
}

test('guard ignores a target two cells away and intercepts it upon diagonal entry',()=>{
  const {e,elite,order,begin}=room();
  const u=elite(0,1,6),v=elite(1,3,8);
  order(u,'guard');
  order(v,'move',2,7);
  begin();
  e.step(.5);
  assert.equal(u.intercepts,0);
  assert.equal(v.curhp,v.hp);
  e.step(2);
  assert.deepEqual(pos(v),[2,7]);
  assert.ok(u.intercepts>0);
  assert.ok(v.curhp<v.hp);
  assert.deepEqual(pos(u),[1,6]);
});

test('guard covers each adjacent direction, including enemies already in reach',()=>{
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dy)continue;
    const {e,elite,order,begin}=room();
    const u=elite(0,2,7),v=elite(1,2+dx,7+dy);
    order(u,'guard');
    order(v,'guard');
    begin();
    e.step(.2);
    assert.ok(u.intercepts>0&&v.curhp<v.hp,'missed direction '+[dx,dy]);
    assert.deepEqual(pos(u),[2,7]);
  }
});

for(const [id,preferred] of [['U01','rush'],['U09','support']]){
  test(id+' selects '+preferred+' for its first shot at the destination',()=>{
    const {e,s,elite,order,begin}=room(id);
    const u=elite(0,0,6);
    order(u,'move',1,6);
    for(const [role,x,y] of [['rush',2,6],['support',1,7]]){
      assert.ok(e.act(1,{type:'corps',role,action:'buy'}));
      // Keep both stationary and at equal range to isolate role priority.
      Object.assign(s.troops.at(-1),{x,y,ix:x,iy:y,returnedRound:s.round});
    }
    begin();
    e.step(1.2);
    assert.deepEqual(pos(u),[1,6]);
    assert.equal(u.shotsFired,1);
    const hit=s.troops.filter(t=>t.side===1&&t.hp<t.maxhp);
    assert.deepEqual(hit.map(t=>t.role),[preferred]);
  });
}

for(const steps of [3,4]){
  test('manual pursuit grants four extra steps after a '+steps+'-tile move',()=>{
    const {e,elite,order,begin}=room();
    const u=elite(0,0,6,'U06'),v=elite(1,steps+1,6);
    assert.equal(u.mov,4);
    order(u,'move',steps,6);
    order(v,'guard');
    begin();
    e.step(4.2);
    assert.deepEqual(pos(u),[steps,6]);
    assert.ok(u.shotsFired>0);
    // Separate the recent target without consuming another round.
    v.x=9;
    const op={type:'pursue',id:u.id,deployment:u.deployment};
    e.step(.3);
    assert.deepEqual(pos(u),[steps,6]);
    assert.equal(u.autoMoveLeft,0);
    assert.equal(e.act(0,op),true);
    assert.equal(u.autoMoveLeft,4);
    assert.equal(e.act(0,op),false);
    e.step(5);
    assert.deepEqual(pos(u),[steps+4,6]);
    assert.equal(u.autoMoveLeft,0);
    assert.equal(e.act(0,op),false);
  });
}

test('a loaded mining squad pauses its return and deposits once on resuming action',()=>{
  const {e,s,begin}=room();
  begin();
  coveringFlight(s);
  e.step(24);
  for(const action of ['cap','buy'])assert.ok(e.act(0,{type:'corps',role:'mining',action}));
  const t=s.troops.at(-1);
  e.step(6);
  assert.equal(s.phase,'command');
  assert.ok(t.carry>0);
  const load=t.carry,location=pos(t),before=s.deposits[0];
  e.step(30);
  assert.equal(s.phase,'action');
  assert.deepEqual(pos(t),location);
  assert.equal(t.carry,load);
  assert.equal(s.deposits[0],before);
  coveringFlight(s);
  e.step(3);
  assert.equal(t.carry,0);
  assert.equal(s.deposits[0],before+load);
});

test('the assembled HUD and escort training agree with action-only pursuit and fixed range',()=>{
  const script=p=>readFileSync(join(process.env.CORIUM_PLAYER||'.',p),'utf8');
  const hud=script('territos/v17/tactics.js');
  assert.ok(hud.includes("추격 · 추가 이동 '+u.mov+'칸"));
  assert.ok(!hud.includes("!u.autoMoveLeft?'이동력 소진'"));
  assert.ok(!script('beta-portal.js').includes('planMove(hero,{x:4,y:8});planAttack('));
  assert.ok(script('territos/v17/expedition.js').includes('기존 이동력 소모와 관계없이'));
});
