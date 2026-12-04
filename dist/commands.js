import {distance} from './config.js';

// An explicit move remains the firing position when a target is added.
// Otherwise a target tap chooses the shortest reachable approach automatically.
export function attackPlan(game,unit,target,explicitDestination){
  if(!unit||!target||unit.team===target.team||game.state.phase!=='command')return null;
  const c=game.getCaptain(unit.id);
  if(explicitDestination){
    const p=explicitDestination;
    return distance(p,target)<=c.rng?{x:p.x,y:p.y}:null;
  }
  const choices=game.attackPositions(unit.id,target.id).map(p=>({
    x:p.x,y:p.y,length:game.path(unit,p,true,unit.id)?.length??Infinity
  }));
  choices.sort((a,b)=>a.length-b.length||a.y-b.y||a.x-b.x);
  return choices.length?{x:choices[0].x,y:choices[0].y}:null;
}

export function attackRange(game,unit){
  if(!unit)return {origin:null,tiles:[]};
  const origin={x:unit.order?.dest?.x??unit.x,y:unit.order?.dest?.y??unit.y};
  const range=game.getCaptain(unit.id).rng,tiles=[];
  for(let y=0;y<game.map.size;y++)for(let x=0;x<game.map.size;x++)
    if(distance(origin,{x,y})<=range)tiles.push({x,y});
  return {origin,tiles};
}

// Tile suppression keeps a deliberate move as the firing position. Without one,
// choose the shortest legal approach; targeting a tile never selects a trooper.
export function guardPlan(game,unit,target,explicitDestination){
  if(!unit||unit.kind!=='captain'||!target||game.state.phase!=='command')return null;
  if(!Number.isInteger(target.x)||!Number.isInteger(target.y)||target.x<0||target.y<0||target.x>=game.map.size||target.y>=game.map.size)return null;
  if(!game.valid(target.x,target.y))return null;
  const c=game.getCaptain(unit.id);
  const choices=game.reachable(unit.id).filter(p=>distance(p,target)<=c.rng);
  if(explicitDestination){
    return choices.some(p=>p.x===explicitDestination.x&&p.y===explicitDestination.y)?{x:explicitDestination.x,y:explicitDestination.y}:null;
  }
  choices.sort((a,b)=>(game.path(unit,a,true,unit.id)?.length??Infinity)-(game.path(unit,b,true,unit.id)?.length??Infinity)||a.y-b.y||a.x-b.x);
  return choices.length?{x:choices[0].x,y:choices[0].y}:null;
}
