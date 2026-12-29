// Run against the same assembled study worker as the campaign, including
// its actual pathfinder, combat and environment. No fixture map is injected.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const engine=readFileSync(join(process.env.CORIUM_PLAYER,'campaign-study.js'),'utf8');
const check=Function('self','assert','kind',engine+'\n;('+verify.toString()+')(kind);');
function verify(kind){
  mute=true;
  const lesson=kind==='lesson',n=lesson?8:10,count=lesson?3:5;
  const cycle=new Set(),sizes=new Set(),layouts=new Set();
  for(let stageId=1;stageId<=20;stageId++)for(let seat=0;seat<4;seat++){
    const sites=[seat,(seat+2)%4];
    const settings={mode:lesson?'tutorial':'campaign',sites,teams:['union','astra'],
      enemyDeck:SQUAD_STARTERS.astra.slice(),environmentSeed:stageId*23+seat,
      deckRandom:[seeded(57),seeded(82)]};
    start(settings,stageId,{prefFaction:'union',deck:SQUAD_STARTERS.union.slice()});
    assert.equal(state.boardSize,n);
    assert.equal(state.mines.length,count);
    assert.deepEqual(state.mineFaces.map(f=>f.length),[2,...Array(count-1).fill(1)]);
    const points=state.mineFaces.flat(),deposits=state.mines.map(([x,y])=>({x,y}));
    const labels=[...state.mines,...state.obstacles].map(([x,y])=>cellKey({x,y}));
    assert.equal(labels.length,new Set(labels).size);
    assert.equal(new Set(points.map(cellKey)).size,count+1);
    for(const [i,deposit] of deposits.entries()){
      assert.equal(valid(deposit.x,deposit.y),false);
      assert.ok(state.mineFaces[i].every(p=>dist(deposit,p)===1&&valid(p.x,p.y)));
    }
    assert.equal(dist(...state.mineFaces[0]),2);
    layouts.add(JSON.stringify([state.mines,state.obstacles]));
    assert.ok(RegionEnvironment.connected(state.mines,state.obstacles));
    const berths=[0,1,2,3].flatMap(border);
    assert.equal(new Set(berths.map(cellKey)).size,16);
    for(const p of berths)assert.ok(valid(p.x,p.y));
    for(const [side,site] of sites.entries()){
      const slots=border(site);
      assert.ok(slots.every(p=>inHomeBerth({side},p)));
      assert.ok(state.troops.some(t=>t.side===side&&inHomeBerth(t)));
      const d=mineDistancesFromDock(side);
      assert.ok(d.every(Number.isFinite));
      const open=state.mineSelection[side];
      assert.equal(open.length,count);
      assert.equal(open.filter(Boolean).length,1);
      assert.equal(d[open.findIndex(Boolean)],Math.min(...d.slice(1)));
      sizes.add(Math.min(...d.slice(1)));
    }
    const distance=buildOreDistances(border(seat));
    assert.equal(distance.length,n*n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      assert.equal(cellKey({x,y}),y*n+x);
      assert.equal(valid(x,y),distance[y*n+x]>=0);
    }
    assert.ok(!valid(n-1,n)&&!valid(n,n-1)&&!valid(-1,n-1));
    const farKey=cellKey({x:n-1,y:n-1});
    state.wallCells.add(farKey);
    assert.ok(!valid(n-1,n-1)&&valid(n-2,n-1));
    state.wallCells.clear();
    if(!lesson){
      for(let index=0;index<count;index++)setMineRoute(0,index,true);
      assert.ok(state.mineSelection[0].every(Boolean));
      for(let index=0;index<count-1;index++)setMineRoute(0,index,false);
      assert.ok(state.troops.filter(u=>u.side===0&&u.role==='mining').every(t=>t.mine===count-1));
    }
    const safety=new Set([...points,...berths].map(cellKey));
    const rotation=new Set(),env=state.environment;
    for(let r=1;r<=30;r++){
      state.round=r;RegionEnvironment.begin();
      if(env.kind==='vein')rotation.add(env.current);
      if(env.kind==='pulse'&&env.warning){
        const {x,y,size}=env.warning;
        assert.ok(x>=0&&y>=0&&x+size<=n&&y+size<=n);
        if(x+size===n||y+size===n)cycle.add('outer');
      }
      if(env.kind==='rockfall'){
        assert.ok(env.rocks.every(p=>!safety.has(cellKey(p))));
        assert.ok(RegionEnvironment.connected(state.mines,state.obstacles));
      }
    }
    if(env.kind==='vein')assert.equal(rotation.size,count);
  }
  assert.ok(cycle.has('outer'));
  if(!lesson){
    assert.ok(layouts.size>=18);
    assert.ok([...sizes].every(v=>v>=1&&v<=2));
  }
}
test('20 stages × four seats: lanes, five deposits, collision, weather and supply routes',()=>check({},assert,'field'));
test('Scripted lessons: original sites, mines, routing and regional mechanics',()=>check({},assert,'lesson'));
