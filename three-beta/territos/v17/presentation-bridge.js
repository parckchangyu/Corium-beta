// Immutable presentation data and a bounded observation journal. The simulation is authoritative.
// Existing audio is the sole sound authority until each cue consumer is migrated.
globalThis.PresentationBridge=(()=>{
  const LIMIT=1024,listeners=new Set(),matches=new WeakMap();
  let latest=null,active=null,matchCounter=0;
  const finite=n=>Number.isFinite(n)?n:0;
  const point=p=>Object.freeze({x:finite(p?.x),y:finite(p?.y)});
  const cells=list=>Object.freeze((list||[]).map(p=>Object.freeze([finite(p[0]),finite(p[1])])));
  const list=(a,fn)=>Object.freeze((a||[]).map(fn));
  const nullable=n=>Number.isFinite(n)?n:null;
  function sync(state,stage){
    if(!state||typeof state!=='object')return null;
    let m=matches.get(state);
    if(!m){m={match:++matchCounter,ids:new WeakMap(),nextId:0,units:new Map(),seen:new WeakSet(),phase:null,round:null,sites:[],seq:0,journal:[]};matches.set(state,m)}
    active=m;
    const time=finite(state.elapsed),events=[];
    const id=u=>{
      if(!u||typeof u!=='object')return null;
      if(!m.ids.has(u))m.ids.set(u,(u.id?'elite':'trooper')+':'+(u.side??0)+':'+(++m.nextId));
      return m.ids.get(u);
    };
    const emit=(type,data={})=>{
      const event=Object.freeze({type,match:m.match,stage,at:time,...data,seq:++m.seq});
      events.push(event);m.journal.push(event);
    };
    const cue=(obj,type,data)=>{
      if(!obj||typeof obj!=='object'||m.seen.has(obj))return;
      m.seen.add(obj);emit(type,{at:finite(obj.at),...data});
    };
    if(m.phase!==state.phase||m.round!==state.round){emit('PHASE_CHANGED',{phase:state.phase||null,round:finite(state.round)});m.phase=state.phase;m.round=state.round}
    const units=[],seenUnits=new Map();
    for(const u of [...(state.captains||[]),...(state.troops||[])]){
      if(!u||u.id&&u.live===false||!u.id&&u.hp<=0)continue;
      const key=id(u),prev=m.units.get(key),now=Object.freeze({
        key,unitId:u.id||null,side:finite(u.side),faction:u.faction||state.teams?.[u.side]||null,
        position:point(u),from:point({x:u.id?u.sx??u.x:u.ix??u.x,y:u.id?u.sy??u.y:u.iy??u.y}),
        movedAt:nullable(u.stepAt),moveDuration:finite(u.stepDuration),hp:finite(u.id?u.curhp:u.hp),
        maxHP:finite(u.id?u.hp:u.maxhp),cargo:finite(u.carry),mode:u.mode||null,
        foreman:!!u.foreman,variant:finite(u.variant),lane:nullable(u.lane??u.variant)
      });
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
    for(const d of state.deliveryCues||[])cue(d,'RESOURCE_DELIVERED',{position:point(d),amount:finite(d.amount),lane:nullable(d.lane)});
    for(const b of state.fallen||[])cue(b,'UNIT_DEATH',{unitId:b.id||null,side:finite(b.side),position:point(b)});
    const environment=state.environment||{};
    for(const c of environment.cues||[])cue(c,'ENVIRONMENT_CUE',{kind:c.type||null,position:point(c),size:nullable(c.size)});
    for(let side=0;side<2;side++){
      const site=state.site?.[side],prev=m.sites[side];
      if(prev!=null&&site!=null&&site!==prev)emit('CARRIER_MOVED',{side,from:prev,to:site});
      m.sites[side]=site;
      for(const h of state.hullImpacts?.[side]||[])cue(h,'CARRIER_HIT',{side,amount:finite(h.amount),lost:finite(h.lost),source:point(h.from)});
    }
    if(m.journal.length>LIMIT)m.journal.splice(0,m.journal.length-LIMIT);
    const map=Object.freeze({size:8,mines:cells(state.mines),obstacles:cells(state.obstacles),
      walls:Object.freeze(Array.from(state.wallCells||[])),activeMine:nullable(environment.current),
      rocks:list(environment.rocks,r=>Object.freeze({x:finite(r.x),y:finite(r.y),hp:finite(r.hp),maxHP:finite(r.maxHP),at:nullable(r.at),hitAt:nullable(r.hitAt)})),
      warning:environment.warning?Object.freeze({...point(environment.warning),size:finite(environment.warning.size)}):null,
      environmentCues:list(environment.cues,c=>Object.freeze({type:c.type,at:finite(c.at),...point(c),size:nullable(c.size)}))});
    const cursor=Object.freeze({match:m.match,seq:m.seq});
    const snapshot=Object.freeze({match:m.match,stage,time,round:finite(state.round),phase:state.phase||null,
      units:Object.freeze(units),map,resources:list(state.corium,finite),sites:list(state.site,finite),
      carriers:list(state.carrierHP,(hp,side)=>Object.freeze({side,hp:finite(hp),maxHP:finite(state.carrierMaxHP),site:nullable(state.site?.[side])})),
      deliveryCues:list(state.deliveryCues,d=>Object.freeze({at:finite(d.at),...point(d),lane:nullable(d.lane),amount:finite(d.amount)})),
      cursor,events:Object.freeze(events)});
    latest=snapshot;
    for(const listener of listeners){try{listener(snapshot)}catch(error){console.warn('[CORIUM presentation listener]',error)}}
    return snapshot;
  }
  // Each consumer owns its cursor. Rendering or audio can run at a different frequency.
  function readSince(cursor=null){
    if(!active||!latest)return Object.freeze({cursor:null,reset:false,truncated:false,events:Object.freeze([])});
    const reset=!!cursor&&cursor.match!==active.match;
    const seq=!cursor||reset?0:Math.max(0,Math.min(active.seq,finite(cursor.seq)));
    const first=active.journal[0]?.seq??(active.seq+1);
    return Object.freeze({cursor:latest.cursor,reset,truncated:seq<first-1,events:Object.freeze(active.journal.filter(e=>e.seq>seq))});
  }
  function subscribe(listener){if(typeof listener!=='function')throw TypeError('Expected listener');listeners.add(listener);return ()=>listeners.delete(listener)}
  return Object.freeze({sync,subscribe,readSince,latest:()=>latest});
})();
