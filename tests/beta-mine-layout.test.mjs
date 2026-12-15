import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {installMineLayout} from '../tools/lab/beta/mine-layout.mjs';

const read=p=>readFileSync(new URL('../dist/'+p,import.meta.url),'utf8');
async function engine(){
  const built=new Map();
  await installMineLayout(read,(path,src)=>built.set(path,src));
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
    (${inspectOpening})
  `,{document:{getElementById:()=>el},performance:{now:()=>0},setTimeout(){},window:{}});
}

function inspectOpening(n,site,seed){
  stage=n;
  start({mode:'duel',sites:[site,(site+2)%4],environmentSeed:seed});
  const {mines,obstacles,mineFaces}=state,all=mineFaces.flat();
  const docks=[0,1,2,3].flatMap(border);
  const [a,b]=mineFaces.slice(1).flat();
  const fixed=JSON.stringify({mines,obstacles,center:mineFaces[0]});
  const faces=JSON.stringify(mineFaces);
  const openings=[0,1].map(side=>{
    const open=state.mineSelection[side].indexOf(true),crew=activeTroops(side);
    const face=mineFaces[open][0],distance=buildOreDistances([face]);
    return {open,steps:mineDistancesFromDock(side)[open],walk:crew.map(t=>distance[cellKey(t)]).join(),
      starts:crew.map(cellKey),allOnDock:crew.every(t=>isBaseCell(side,t))};
  });
  const validTiles=mineFaces.map(cells=>cells.length).join()==='2,1,1'&&new Set(all.map(cellKey)).size===4&&
    a.x+b.x===7&&a.y+b.y===7&&all.every(p=>valid(p.x,p.y)&&!docks.some(d=>!dist(d,p)))&&
    mineFaces.every((faces,i)=>faces.every(p=>dist(p,{x:mines[i][0],y:mines[i][1]})===1));
  for(let tick=0;tick<400&&state.troops.some(t=>t.unloadedAt==null);tick++){
    state.elapsed+=BATTLE_STEP;
    for(const t of state.troops)troopStep(t,BATTLE_STEP);
  }
  const firstWave=[0,1].map(side=>activeTroops(side).map(t=>t.unloadedAt));
  state.site=state.site.map(s=>(s+1)%4);
  if(state.environment.kind==='rockfall')for(state.round=2;state.round<=24;state.round++)RegionEnvironment.begin();
  return {fixed,faces,openings,validTiles,firstWave,stable:faces===JSON.stringify(state.mineFaces),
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
