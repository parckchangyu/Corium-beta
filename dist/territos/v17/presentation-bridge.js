// Read-only observation of existing combat facts; no simulation or persistence writes.
// Existing SFX remains the sole audio authority during migration.
globalThis.PresentationBridge=(()=>{
  const listeners=new Set(),matches=new WeakMap();
  let latest=null,matchCounter=0;
  const point=p=>Object.freeze({x:Number(p?.x)||0,y:Number(p?.y)||0});
  const finite=n=>Number.isFinite(n)?n:0;
  function sync(state,stage){
    if(!state||typeof state!=='object')return null;
    let m=matches.get(state);
    if(!m){m={match:++matchCounter,ids:new WeakMap(),nextId:0,units:new Map(),seen:new WeakSet(),phase:null,round:null};matches.set(state,m)}
    const time=finite(state.elapsed),events=[];
    const id=u=>{
      if(!u||typeof u!=='object')return null;
      if(!m.ids.has(u))m.ids.set(u,(u.id?'elite':'trooper')+':'+(u.side??0)+':'+(++m.nextId));
      return m.ids.get(u);
    };
    const emit=(type,data={})=>events.push(Object.freeze({type,match:m.match,stage,at:time,...data}));
    const cue=(obj,type,data)=>{
      if(!obj||typeof obj!=='object'||m.seen.has(obj))return;
      m.seen.add(obj);emit(type,{at:finite(obj.at),...data});
    };
    if(m.phase!==state.phase||m.round!==state.round){emit('PHASE_CHANGED',{phase:state.phase||null,round:finite(state.round)});m.phase=state.phase;m.round=state.round}
    const units=[],seenUnits=new Map();
    for(const u of [...(state.captains||[]),...(state.troops||[])]){
      if(!u||u.id&&u.live===false||!u.id&&u.hp<=0)continue;
      const key=id(u),prev=m.units.get(key),now=Object.freeze({key,unitId:u.id||null,side:finite(u.side),position:point(u),hp:finite(u.id?u.curhp:u.hp),cargo:finite(u.carry),mode:u.mode||null,foreman:!!u.foreman});
      units.push(now);seenUnits.set(key,now);
      if(!prev)emit('UNIT_APPEARED',{unit:now});
      else{
        if(prev.position.x!==now.position.x||prev.position.y!==now.position.y)emit('UNIT_MOVED',{key,from:prev.position,to:now.position});
        if(now.cargo>prev.cargo)emit('CARGO_INCREASED',{key,amount:now.cargo-prev.cargo,position:now.position});
        if(now.hp>prev.hp)emit('HP_INCREASED',{key,amount:now.hp-prev.hp});
      }
      cue(u.strike,'ATTACK',{key,target:point({x:u.strike?.tx,y:u.strike?.ty}),melee:!!u.strike?.melee});
    }
    for(const [key,prev] of m.units)if(!seenUnits.has(key))emit('UNIT_REMOVED',{unit:prev});
    m.units=seenUnits;
    for(const [u,hit] of state.damageCues||[])cue(hit,'DAMAGE',{key:id(u),position:point(hit),amount:finite(hit.amount),sacrifice:finite(hit.sacrifice),protected:!!hit.protected});
    for(const s of state.skillCues||[])cue(s,'SKILL_CUE',{skillId:s.id||null,phase:s.phase||null,side:finite(s.side),source:point(s.src),target:point(s),radius:finite(s.radius)});
    for(const p of state.passiveCues||[])cue(p,'PASSIVE_CUE',{passive:p.type||null,key:id(p.unit),position:point(p),amount:finite(p.amount)});
    for(const d of state.deliveryCues||[])cue(d,'RESOURCE_DELIVERED',{position:point(d),amount:finite(d.amount)});
    for(const b of state.fallen||[])cue(b,'UNIT_DEATH',{unitId:b.id||null,side:finite(b.side),position:point(b)});
    for(let side=0;side<2;side++)for(const h of state.hullImpacts?.[side]||[])cue(h,'CARRIER_HIT',{side,amount:finite(h.amount),lost:finite(h.lost),source:point(h.from)});
    const snapshot=Object.freeze({match:m.match,stage,time,round:finite(state.round),phase:state.phase||null,
      units:Object.freeze(units),resources:Object.freeze((state.corium||[]).map(finite)),sites:Object.freeze((state.site||[]).map(finite)),events:Object.freeze(events)});
    latest=snapshot;
    for(const listener of listeners){try{listener(snapshot)}catch(error){console.warn('[CORIUM presentation listener]',error)}}
    return snapshot;
  }
  function subscribe(listener){if(typeof listener!=='function')throw TypeError('Expected listener');listeners.add(listener);return ()=>listeners.delete(listener)}
  return Object.freeze({sync,subscribe,latest:()=>latest});
})();
