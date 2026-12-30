// CORIUM_PLAYER=/path/to/assembled/site node --test site-fire.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {Script} from 'node:vm';

const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const battle=new Script(source+`
  mute=true;stage=1;Math.random=seeded(42);
  prefFaction='union';deck=SQUAD_STARTERS.union.slice();
  start({mode:'friend',teams:['union','union'],sites:[0,2],
    enemyDeck:SQUAD_STARTERS.union.slice(),campaignDifficulty:false});
  ({state,makeCaptain,phaseAction,tick,BATTLE_STEP,attackPreview,guardPreview,planAttack,
    planGuard,planMove,canReserveAttack,reviewBerthOrders,berthProtection,baseImmune,volleyPower,TrooperCorps})
`);
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,'expected '+b+', got '+a);

function room(side,arrival=false){
  const api=battle.runInNewContext({self:{},performance,setTimeout(){},clearTimeout(){}});
  const {state:s,makeCaptain,tick,BATTLE_STEP}=api;
  s.obstacles=[];s.environment.rocks=[];s.wallCells.clear();
  const tile=(forward,offset=0)=>({x:4+offset,y:side?forward:9-forward});
  function elite(id,team,p){
    const u=makeCaptain(id,team,p.x,p.y);
    s.captains.push(u);
    return u;
  }
  // Keep miners parked and outside the two officers' fire lanes.
  for(const t of s.troops){
    const x=6,y=t.side?0:9;
    Object.assign(t,{x,y,ix:x,iy:y,returnedRound:s.round});
  }
  const home=tile(0),u=elite('U15',side,tile(arrival?1:0));
  assert.equal(api.berthProtection(u),!arrival);
  return {...api,s,home,u,tile,foe:(p,id='U15')=>elite(id,1-side,p),step:()=>tick(BATTLE_STEP)};
}

for(const side of [0,1]){
  test('side '+side+' can aim and fire from home while retaining docked protection',()=>{
    const r=room(side),{s,u,home,tile}=r;
    const enemy=r.foe(tile(2)),preview=r.attackPreview(u);
    assert.ok(same(preview.origin,home));
    assert.ok(preview.cells.some(p=>same(p,enemy)));
    assert.ok(r.canReserveAttack(u,home,enemy,false));
    assert.ok(!r.canReserveAttack(u,home,tile(3),false));
    assert.ok(r.planAttack(u,enemy,enemy));
    assert.equal(r.reviewBerthOrders(u).length,0);
    assert.equal(u.order.kind,'attack');
    assert.ok(r.planAttack(enemy,u,u));
    assert.equal(u.curhp,u.hp);
    assert.equal(enemy.curhp,enemy.hp);
    r.phaseAction();r.step();
    assert.ok(same(u,home));
    assert.equal(u.order.result,'hit');
    close(enemy.hp-enemy.curhp,r.volleyPower(u,u.order.budget));
    close(u.hp-u.curhp,.5*r.volleyPower(enemy,enemy.order.budget));
    assert.ok(r.baseImmune(s.troops.find(t=>t.side===side)));
  });

  for(const arrival of [false,true]){
    test('side '+side+' auto-fires '+(arrival?'after moving onto':'while holding')+' its own site',()=>{
      const r=room(side,arrival),{u,home,tile}=r;
      const enemy=r.foe(tile(2));enemy.stunEnd=Infinity;
      if(arrival)assert.ok(r.planMove(u,home));
      r.phaseAction();
      for(let i=0;i<60&&enemy.curhp===enemy.hp;i++)r.step();
      assert.ok(same(u,home));
      assert.ok(r.berthProtection(u));
      assert.ok(u.shotsFired>0&&enemy.curhp<enemy.hp);
    });
  }

  test('side '+side+' docked fire squad pauses in command, finishes repairs, then shoots from home',()=>{
    const r=room(side),{s,u,home,tile,TrooperCorps}=r;
    const enemy=r.foe(tile(1));
    // Isolate squad damage from the elites and keep the firing cell clear.
    u.stunEnd=enemy.stunEnd=Infinity;
    Object.assign(u,tile(0,-1));
    s.corium[side]=1500;
    assert.ok(TrooperCorps.apply(side,'fire','buy'));
    const squad=s.troops.at(-1);
    Object.assign(squad,home,{ix:home.x,iy:home.y});
    TrooperCorps.hurt(squad,squad.maxhp*.25);
    assert.ok(TrooperCorps.applySquad(side,squad.serial,4));
    const wounded=squad.hp,remaining=s.left;
    for(let i=0;i<20;i++)r.step();
    assert.ok(s.left<remaining);
    assert.equal(s.elapsed,0);
    assert.equal(squad.hp,wounded);
    assert.equal(enemy.curhp,enemy.hp);
    r.phaseAction();r.step();
    assert.equal(squad.mode,'repair');
    assert.ok(squad.hp>wounded);
    for(let i=0;squad.repairing&&i<100;i++)r.step();
    assert.equal(squad.repairing,false);
    assert.equal(squad.hp,squad.maxhp);
    assert.equal(enemy.curhp,enemy.hp);
    assert.ok(!squad.members.some(m=>m.strike));
    for(let i=0;enemy.curhp===enemy.hp&&i<12;i++)r.step();
    assert.ok(enemy.curhp<enemy.hp);
    assert.ok(squad.members.some(m=>m.strike&&same(m.strike,home)));
    assert.ok(same(squad,home)&&r.baseImmune(squad));
  });

  test('side '+side+' can guard on the edge, focused on one adjacent enemy',()=>{
    const r=room(side),{u,home,tile}=r;
    const foes=[r.foe(tile(1,-1)),r.foe(tile(1,1),'U17')];
    for(const v of foes)v.stunEnd=Infinity;
    const cells=r.guardPreview(u);
    assert.ok(foes.every(v=>cells.some(p=>same(p,v))));
    assert.ok(!cells.some(p=>same(p,tile(2))));
    assert.ok(r.planGuard(u));
    assert.equal(r.reviewBerthOrders(u).length,0);
    r.phaseAction();r.step();
    assert.ok(same(u,home));
    assert.equal(u.intercepts,1);
    const hit=foes.filter(v=>v.curhp<v.hp);
    assert.equal(hit.length,1);
    close(hit[0].hp-hit[0].curhp,.3*r.volleyPower(u,u.order.volleys));
  });
}
