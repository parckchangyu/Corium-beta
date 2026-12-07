// Execute exact shipped JS functions against independent reference cases.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
export function exportEconomyFixtures(out,battle,baseline) {
  function take(a,b){const i=battle.indexOf(a),j=battle.indexOf(b,i+a.length);assert(i>=0&&j>i,a+' / '+b);return battle.slice(i,j);}
  const ctx=vm.createContext({
    CFG:baseline.cfg, unitById:id=>baseline.units.find(u=>u.id===id),
    baseImmune:t=>t.immune, tilePosition:t=>({x:t.x,y:t.y}),
    performance:{now:()=>0},audio:()=>{},hidePanels:()=>{},showMenu:()=>{},
    resultStarted:0,state:null
  });
  vm.runInContext([
    take('function roundEliteCost(amount)','// Previously saved LAB snapshots'),
    take('function initialCarrierSites(scenario','function statsFor'),
    take('function canManageField()','function isBaseCell'),
    take('function canRedeploy(side,id)','function deploymentCell'),
    take('function draw(side)','function activeTroops'),
    take('function troopCapacity(side)','function spawnTrooper'),
    take('function troopUpgradePrice(side,index)','// The campaign always calls the commander'),
    take('function damageCarrier(source,side,power)','function commandStart'),
    take('function end(){','function neighbors'),
    take('function damageTrooper(t,amount)','const DELIVERY_CUE_SECONDS')
  ].join('\n'),ctx);
  const f={schema:1,goal:baseline.cfg.goal,redeployRate:baseline.cfg.redeployRate,
    capacity:baseline.economy.capacity,expansionCosts:baseline.economy.expansionCost,
    hpPerLevel:baseline.economy.trooperCombat.hpPerLevel,costs:[],recalls:[],sites:[],
    hits:[],outcomes:[],trooperHits:[],upgrades:[],draws:[]};
  for(const u of baseline.units)for(const discount of [false,true]){
    ctx.state={withdrawals:[{[u.id]:{discount}},{}]};
    f.costs.push({base:u.cost,discount,expected:ctx.deployCost(0,u.id)});
  }
  for(let round=1;round<=8;round++)for(let next=0;next<=10;next++){
    ctx.state={round,withdrawals:[{test:{nextRound:next}},{}],redeployRound:[{test:next},{}]};
    f.recalls.push({round,next,remaining:ctx.recallRemaining({side:0,id:'test'}),allowed:ctx.canRedeploy(0,'test')});
  }
  for(const roll of [0,.01,.2499,.25,.4999,.5,.7499,.75,.9999])
    f.sites.push({roll,specified:null,expected:ctx.initialCarrierSites({siteRandom:()=>roll})});
  for(const specified of [[0,2],[1,3],[2,0],[3,1]])
    f.sites.push({roll:0,specified,expected:ctx.initialCarrierSites({sites:specified})});
  for(const hp of [0,1,5,1600])for(const ore of [0,1,4,300])
    for(const remainder of [0,.25,.75])for(const power of [-1,0,.5,1,3.9,15,2000]){
      ctx.state={carrierHP:[hp,1600],corium:[ore,300],hullLossRemainder:[remainder,0],
        hullOreLost:[0,0],hullHits:[null,null],hullImpacts:[[],[]],elapsed:0};
      const source={x:0,y:0};
      ctx.damageCarrier(source,0,power);
      f.hits.push({hp,ore,remainder,power,afterHp:ctx.state.carrierHP[0],afterOre:ctx.state.corium[0],
        afterRemainder:ctx.state.hullLossRemainder[0],damage:source.damageDealt||0,lost:ctx.state.hullOreLost[0]});
    }
  for(const home of [0,100,3499,3500,4000])for(const away of [0,100,3499,3500,4000])
    for(const homeHull of [0,1,1600])for(const awayHull of [0,1,1600]){
      ctx.state={corium:[home,away],carrierHP:[homeHull,awayHull],winner:null,viewSide:0};
      ctx.end();
      f.outcomes.push({home,away,homeHull,awayHull,winner:ctx.state.winner,reason:ctx.state.endReason});
    }
  for(const hp of [0,1,10,35])for(const amount of [0,.5,1,10,100])
    for(const foreman of [false,true])for(const immune of [false,true]){
      const t={hp,foreman,immune};ctx.damageTrooper(t,amount);
      f.trooperHits.push({hp,amount,foreman,immune,expected:t.hp});
    }
  for(const index of [0,1,2])for(let level=0;level<=10;level++)
    for(const corium of [0,99,100,300,10000])for(const phase of ['command','action','ended'])for(const pause of [false,true]){
      const upgrades=[0,0,0];upgrades[index]=level;
      const initialCrew=[{side:0,hp:15,maxhp:35},{side:0,hp:0,maxhp:35},{side:1,hp:10,maxhp:35}];
      ctx.state={upgrades:[upgrades.slice(),[0,0,0]],corium:[corium,0],coriumSpent:[0,0],
        troops:initialCrew.map(t=>({...t})),economy:baseline.economy,phase,pause};
      const price=ctx.troopUpgradePrice(0,index);
      const success=ctx.applyTrooperUpgrade(0,index);
      const capacity=ctx.troopCapacity(0);
      f.upgrades.push({index,level,corium,phase,pause,price:price??null,success,afterOre:ctx.state.corium[0],
        spent:ctx.state.coriumSpent[0],levels:ctx.state.upgrades[0],crew:ctx.state.troops,capacity:capacity??null});
    }
  for(let handSize=0;handSize<=4;handSize++)for(let librarySize=0;librarySize<=5;librarySize++){
    const hand=Array.from({length:handSize},(_,i)=>'H'+i),library=Array.from({length:librarySize},(_,i)=>'L'+i);
    ctx.state={hand:hand.slice(),library:library.slice()};
    ctx.draw(0);
    f.draws.push({hand,library,afterHand:ctx.state.hand,afterLibrary:ctx.state.library});
  }
  fs.writeFileSync(path.join(out,'economy-fixtures.json'),JSON.stringify(f)+'\n');
}
