import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {installCrewTiming} from '../tools/lab/beta/field-update.mjs';
import {installMineLayout} from '../tools/lab/beta/mine-layout.mjs';

const read=p=>readFileSync(new URL('../dist/'+p,import.meta.url),'utf8');
async function engine(probe=inspectOpening){
  const built=new Map();
  await installMineLayout(read,(path,src)=>built.set(path,src));
  // Use the same contact and step times as the packaged player and worker.
  const battle='territos/battle-v15.js';
  installCrewTiming((from,to)=>{
    const code=built.get(battle);
    assert.equal(code.split(from).length,2,from);
    built.set(battle,code.replace(from,()=>to));
  });
  const files=['captains','factions/registry','factions/abilities','factions/actives','factions/roles',
    'factions/union','factions/black_comet','factions/astra','v17/season','v17/environment','v17/combat-art','battle-v15'];
  const code=files.map(file=>{
    const path='territos/'+file+'.js';
    return built.get(path)??read(path);
  }).join('\n;\n');
  const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
  return runInNewContext(`function updateHUD(){} function renderMenu(){} function uiSound(){}
    ${code}
    mute=true;
    (${probe})
  `,{document:{getElementById:()=>el},performance:{now:()=>0},setTimeout(){},window:{}});
}

function inspectOpening(n,site,seed){
  stage=n;
  start({mode:'duel',sites:[site,(site+2)%4],environmentSeed:seed});
  const {mines,obstacles,mineFaces}=state,all=mineFaces.flat();
  const docks=[0,1,2,3].flatMap(border);
  const [a,b]=mineFaces.slice(1).flat();
  const fixed=JSON.stringify({mines,obstacles});
  const faces=JSON.stringify(mineFaces);
  const [u,v]=mineFaces[0],[x,y]=mines[0];
  const cross=missionNumber(n)===3||missionNumber(n)===4||n===12||n===17;
  const center=JSON.stringify(mineFaces[0]);
  const validCenter=u.x+v.x===2*x&&u.y+v.y===2*y&&(!cross||(site%2?u.x===v.x:u.y===v.y));
  const openings=[0,1].map(side=>{
    const open=state.mineSelection[side].indexOf(true),crew=activeTroops(side);
    const face=mineFaces[open][0],distance=buildOreDistances([face]);
    const distances=mineDistancesFromDock(side);
    const toDock=buildOreDistances(border(state.site[side]));
    const trips=mineFaces[0].map(p=>toDock[cellKey(p)]).sort((a,b)=>a-b);
    return {open,steps:distances[open],central:distances[0],trips,walk:crew.map(t=>distance[cellKey(t)]).join(),
      starts:crew.map(cellKey),allOnDock:crew.every(t=>isBaseCell(side,t))};
  });
  const validTiles=validCenter&&mineFaces.map(cells=>cells.length).join()==='2,1,1'&&new Set(all.map(cellKey)).size===4&&
    a.x+b.x===7&&a.y+b.y===7&&all.every(p=>valid(p.x,p.y)&&!docks.some(d=>!dist(d,p)))&&
    mineFaces.every((faces,i)=>faces.every(p=>dist(p,{x:mines[i][0],y:mines[i][1]})===1));
  for(let tick=0;tick<400&&state.troops.some(t=>t.unloadedAt==null);tick++){
    state.elapsed+=BATTLE_STEP;
    for(const t of state.troops)troopStep(t,BATTLE_STEP);
  }
  const firstWave=[0,1].map(side=>activeTroops(side).map(t=>t.unloadedAt));
  state.site=state.site.map(s=>(s+1)%4);
  if(state.environment.kind==='rockfall')for(state.round=2;state.round<=24;state.round++)RegionEnvironment.begin();
  return {fixed,faces,center,cross,openings,validTiles,firstWave,stable:faces===JSON.stringify(state.mineFaces),
    connected:RegionEnvironment.connected(mines,obstacles)&&all.every(p=>valid(p.x,p.y))};
}

test('BETA keeps 20 fixed terrain maps and balances the three opening miners at all four docks',async()=>{
  const inspect=await engine();
  for(let n=1;n<=20;n++){
    const pairs=[];
    for(let site=0;site<4;site++){
      const result=inspect(n,site,391),label='stage '+n+' site '+site;
      const {fixed,faces,openings:[home,away],validTiles,firstWave,connected,stable}=result;
      pairs.push(result);
      assert.equal(fixed,pairs[0].fixed,label);
      if(n===2){
        assert.deepEqual(JSON.parse(result.center),[{x:3,y:3},{x:5,y:3}]);
        assert.deepEqual(JSON.parse(fixed).obstacles,[[1,3],[6,4]]);
      }
      if(n===12||n===17){
        // An expanded crew uses the second face too. Test its return path
        // separately so a short first route cannot hide a long detour.
        for(const side of [home,away]){
          assert.ok(side.trips[0]>=3&&side.trips[0]<=4,label);
          assert.equal(side.trips[1],5,label);
        }
      }else if(result.cross){
        assert.equal(Math.min(home.central,away.central),3,label);
        assert.equal(Math.max(home.central,away.central),4,label);
      }else assert.equal(result.center,pairs[0].center,label);
      assert.ok(validTiles&&connected&&stable,label);
      assert.ok(home.open>0&&away.open>0&&home.open!==away.open,label);
      assert.ok(home.allOnDock&&away.allOnDock&&home.starts.every((k,i)=>k+away.starts[i]===63),label);
      assert.equal(home.steps,1,label);
      assert.equal(away.steps,1,label);
      assert.equal(home.walk,'1,2,3',label);
      assert.equal(away.walk,home.walk,label);
      assert.ok(firstWave.every(times=>times.every(Number.isFinite)),label);
      // Grove resonance can speed one deposit, even in an otherwise symmetric opening.
      if(n<11||n>15)assert.deepEqual(firstWave[0],firstWave[1],label);
      if(site>=2){
        assert.equal(faces,pairs[site-2].faces,label);
        assert.deepEqual(firstWave[0],pairs[site-2].firstWave[1],label);
      }
    }
  }
});

test('BETA starts each central group on the short return route and keeps its existing reservations',async()=>{
  const inspect=await engine(function(n,site){
    stage=n;
    start({mode:'duel',sites:[site,(site+2)%4],environmentSeed:391});
    const [a,b]=state.mineFaces[0],fromA=buildOreDistances([a]),fromB=buildOreDistances([b]);
    const dock=buildOreDistances(border(site)),da=dock[cellKey(a)],db=dock[cellKey(b)];
    const [t]=activeTroops(0);
    state.troops=[t];
    t.mine=0;
    return border(site).map(p=>{
      Object.assign(t,p,{face:null});
      const key=cellKey(p),local=fromA[key]<=fromB[key]?a:b;
      const expected=da===db?local:da<db?a:b;
      const chosen=mineDestination(t);
      t.face=cellKey(chosen===a?b:a);
      return {ok:chosen===expected,retained:cellKey(mineDestination(t))===t.face,
        changed:chosen!==local,localTie:da===db&&fromA[key]!==fromB[key]};
    });
  });
  let changed=0,localTies=0;
  for(let n=1;n<=20;n++)for(let site=0;site<4;site++){
    for(const route of inspect(n,site)){
      assert.ok(route.ok&&route.retained,'stage '+n+' site '+site);
      if(route.changed)changed++;
      if(route.localTie)localTies++;
    }
  }
  assert.ok(changed>0&&localTies>0);
});

function centralHaul(n,site,count=3){
  stage=n;
  start({mode:'duel',sites:[site,(site+2)%4],environmentSeed:391});
  state.troops=activeTroops(0);
  setMineRoute(0,0,true);
  setMineRoute(0,1,false);
  setMineRoute(0,2,false);
  // Isolate travel from combat, rockfalls and alternating vein bonuses.
  state.environment.current=null;
  state.upgrades[0][2]=state.economy.capacity.indexOf(count);
  while(state.troops.length<count){
    if(!spawnTrooper(0))throw Error('failed to fill crew');
  }
  for(let i=1;i<=165/BATTLE_STEP;i++){
    state.elapsed=i*BATTLE_STEP;
    for(const t of state.troops)troopStep(t,BATTLE_STEP);
    countMineWorkers();
  }
  return state.richDeposits[0];
}

test('BETA Grove 2 and Basin 2 keep opposite central hauls within one crew load at both crew sizes',async()=>{
  const haul=await engine(centralHaul);
  for(const n of [12,17])for(const count of [3,7]){
    const amounts=[0,1,2,3].map(site=>haul(n,site,count));
    const label='stage '+n+' crew '+count+' deposits '+amounts;
    assert.ok(amounts.every(value=>value>0),label);
    for(const axis of [0,1]){
      assert.ok(Math.abs(amounts[axis]-amounts[axis+2])<=count*20,label);
    }
  }
});

test('BETA central contest stages keep solo delivery within one three-person load at opposite docks',async()=>{
  const haul=await engine(centralHaul);
  const totals=[0,0];
  for(const n of [3,4,8,9,13,14,18,19]){
    const amounts=[0,1,2,3].map(site=>haul(n,site));
    assert.ok(amounts.every(v=>v>0));
    for(const axis of [0,1]){
      assert.ok(Math.abs(amounts[axis]-amounts[axis+2])<=60,'stage '+n+' deliveries '+amounts);
      totals[axis]+=amounts[axis]+amounts[axis+2];
    }
  }
  assert.equal(totals[0],totals[1]);
});
