import {one} from './rules.mjs';
// Runs only for tacticalStudy in the isolated laboratory.
export function metrics(src){
  const append=(anchor,body)=>{src=one(src,anchor,anchor+'\n  if(state.tacticalStats){'+body+'}\n')};
  append('if(scenario.tacticalStudy)state.tacticalStats={units:{},rounds:0,silent:0,damage:0};',
    'state.tacticalStats.sides=[0,1].map(()=>({spent:0,deployments:[],deaths:0,crewKills:0,loads:0,mined:0,arrivals:0,central:0,centralTime:0,damage:[0,0,0]}));');
  append('cp.deploymentCost=cost;', 'const a=state.tacticalStats.sides[side];a.spent+=cost;a.deployments.push(id);');
  append('t.carry=coriumMineYield(t.mine);','const a=state.tacticalStats.sides[t.side];a.loads++;a.mined+=t.carry;');
  append('t.unloadedAt=state.elapsed;', 'state.tacticalStats.sides[t.side].arrivals++;');
  append('if(t.cargoOrigin===0)state.richDeposits[t.side]+=t.carry;', 'if(t.cargoOrigin===0)state.tacticalStats.sides[t.side].central+=t.carry;');
  append('target.removedAt=state.elapsed;', 'const a=state.tacticalStats.sides;if(target.id)a[target.side].deaths++;else a[source.side].crewKills++;');
  append('state.tacticalStats.damage+=lost;', 'for(const h of group)if(h.source.id)state.tacticalStats.sides[h.source.side].damage[state.round<=5?0:state.round<=15?1:2]+=lost*h.damage/damage;');
  // Attributed to the side actively mining the big deposit alone on a tick.
  append('  countMineWorkers();\n  resolveTrooperHits(eliteHits,hits);',`
    let mask=0;
    for(const t of state.troops)if(t.hp>0&&t.mine===0&&t.mode==='mining'&&state.mineSelection[t.side][0]&&miningCellAt(t))mask|=1<<t.side;
    if(mask===1||mask===2)state.tacticalStats.sides[mask-1].centralTime+=dt;`);
  return src;
}
