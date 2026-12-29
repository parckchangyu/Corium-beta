// The public frame omits orders, formation posts and moving targets. Observe
// them in a separate realm of the very campaign used by generate.mjs. The
// player itself gets no debug globals, hooks or extra gameplay commands.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {readCampaign} from './generate.mjs';

const source=await readCampaign(new URL('reference.js',import.meta.url));
const open=runInNewContext(source+`
;()=>{
  stage=1;mute=true;Math.random=seeded(25);
  prefFaction='union';deck=SQUAD_STARTERS.union.slice();
  start({mode:'campaign',teams:['union','astra'],sites:[0,2],enemyDeck:SQUAD_STARTERS.astra.slice()});
  return {state,corps:TrooperCorps,valid,makeCaptain,cellKey,attackDistance,settleHits};
}`,{self:{},setTimeout(){},clearTimeout(){},performance:{now:()=>0}},
  {contextCodeGeneration:{strings:false,wasm:false}});

function exercise(perRole=1){
  const {state:s,corps,valid,makeCaptain,cellKey,attackDistance,settleHits}=open();
  assert.equal(s.boardSize,10);
  assert.equal(s.mines.length,3);
  assert.equal(s.mineFaces.length,s.mines.length);
  assert.deepEqual(Array.from(s.mineFaces,faces=>faces.length),[2,1,1]);
  // Use legal passable cells and initial terrain. Freeze the parties under
  // protection to isolate the behaviour of the responding combat squads.
  const move=(t,x,y)=>{
    assert.ok(valid(x,y));
    return Object.assign(t,{x,y,ix:x,iy:y,move:0});
  };
  const buy=(side,role)=>{
    const before=s.troops.length;
    assert.ok(corps.apply(side,role,'buy'));
    assert.equal(s.troops.length,before+1);
    return s.troops.at(-1);
  };
  const miner=move(s.troops.find(t=>t.side===0&&t.role==='mining'),2,6);
  const elite=makeCaptain('U01',0,7,6);
  assert.ok(valid(elite.x,elite.y));
  s.captains.push(elite);
  s.corium=[4000,4000];
  const units=[];
  for(const role of ['guard','control','support','sniper','fire','rush']){
    if(perRole>1)assert.ok(corps.apply(0,role,'cap'));
    for(let i=0;i<perRole;i++)units.push(buy(0,role));
  }
  const post=t=>({x:t.post%s.boardSize,y:Math.floor(t.post/s.boardSize)});
  function advance(ticks){
    s.phase='action';
    for(let n=0;n<ticks;n++){
      s.elapsed+=.05;
      const hits=[];
      for(const t of units)corps.step(t,.05,hits);
      corps.retaliation(hits);
      settleHits(hits);
    }
  }
  const escort=target=>units.find(t=>t.duty==='escort'&&
    t.focusKey===(target.id?'e'+target.deployment:'t'+target.serial));
  return {s,corps,valid,cellKey,attackDistance,move,buy,miner,elite,units,post,advance,escort};
}

test('The line assigns separate escorts to a deployed miner and an elite',()=>{
  const {corps,units,miner,elite,attackDistance,post,escort,advance}=exercise();
  corps.plan();
  const first=escort(miner),second=escort(elite);
  assert.ok(first&&second&&first!==second);
  assert.equal(attackDistance(post(first),miner),1);
  assert.equal(attackDistance(post(second),elite),1);
  assert.ok(units.some(t=>t.duty==='front'));
  assert.ok(units.some(t=>t.duty==='push'));
  advance(115);
  for(const ally of [miner,elite]){
    const cover=escort(ally);
    assert.ok(cover&&attackDistance(cover,ally)===1,'escort must actually reach the protected unit');
  }
});

test('An incoming raider is intercepted without pulling the opposite escort off station',()=>{
  const {corps,units,elite,miner,move,buy,advance,escort}=exercise();
  corps.plan();
  assert.ok(escort(miner));
  const raider=move(buy(1,'rush'),2,5);
  corps.plan();
  const responders=units.filter(t=>t.duty==='intercept'&&t.focusKey==='t'+raider.serial);
  assert.ok(responders.length>0&&responders.length<=2);
  assert.ok(escort(elite));
  assert.ok(units.some(t=>t.duty==='push'));
  advance(90);
  assert.ok(raider.hp<raider.maxhp,'a planned intercept must result in damage');
  assert.ok(escort(elite));
});

test('Twelve stacked combat squads spread out and keep the mine work cells open',()=>{
  const {s,units,corps,cellKey,post,move,valid,advance}=exercise(2);
  const faces=new Set(s.mineFaces.flat().map(cellKey));
  for(const t of units)move(t,4,7);
  assert.equal(new Set(units.map(cellKey)).size,1);
  corps.plan();
  assert.equal(new Set(units.map(t=>t.post)).size,units.length);
  for(const t of units){
    const {x,y}=post(t);
    assert.ok(valid(x,y)&&!faces.has(t.post));
  }
  advance(145);
  const occupied=new Set(units.map(cellKey));
  // Allow transitory overlap while squads cross each other's route.
  assert.ok(occupied.size>=10,'squads should leave the shared spawn tile');
  assert.ok(new Set(units.map(t=>t.x)).size>=5,'formation should cover multiple columns');
  assert.ok(!Array.from(faces).some(k=>occupied.has(k)));
});
