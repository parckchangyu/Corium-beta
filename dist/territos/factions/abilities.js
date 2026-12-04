// Shared by the player and pinned simulator. Presentation only consumes passive cues.
const FieldAbilities = (() => {
  const passives=new Map(), skills=new Map();
  const key=u=>u.side+'/'+(u.id||'trooper-'+u.serial);
  function list(u){
    const ids=[...FactionRegistry.get(u.faction).passives,...(u.personalPassives||[])];
    return [...new Set(ids)].map(id=>passives.get(id)).filter(p=>p?.enabled);
  }
  function settings(u){return state?.factionBalance?.[u.faction]||globalThis.CORIUM_RELEASE?.economy?.factions?.[u.faction]||FactionRegistry.get(u.faction).balance}
  function emit(event,u,detail){
    if(!u?.id)return;
    for(const id of FactionRegistry.get(u.faction).passives){const p=passives.get(id);if(p?.enabled)p.events?.[event]?.(u,detail)}
    for(const id of u.personalPassives||[])if(!FactionRegistry.get(u.faction).passives.includes(id)){const p=passives.get(id);if(p?.enabled)p.events?.[event]?.(u,detail)}
  }
  function modifier(u,name,sources){
    let sum=0;
    function add(id,delta){sum+=delta;if(delta&&sources)sources.push({id,delta})}
    for(const id of FactionRegistry.get(u.faction).passives){
      const rule=passives.get(id);
      if(rule?.enabled&&rule.modify)add(id,rule.modify(u,name));
    }
    for(const effect of u.modifiers||[])if(effect.stat===name)add(effect.source,(effect.flat||0)+u[name]*(effect.relative||0));
    for(const id of u.personalPassives||[]){const p=passives.get(id);if(p?.enabled&&p.modify&&!FactionRegistry.get(u.faction).passives.includes(id))add(id,p.modify(u,name))}
    return sum;
  }
  function stat(u,name,sources){
    const n=u[name]+modifier(u,name,sources);
    return name==='defense'?Math.min(1,Math.max(0,n)):Math.max(0,n);
  }
  function metric(id,u,value){
    const row=state.passiveMetrics[id]??={count:0,total:0,roles:{}};
    row.count++;row.total+=value;
    const role=row.roles[u.role]??={count:0,total:0};role.count++;role.total+=value;
  }
  function cue(type,u,amount,from=u){
    if(amount<=0)return;
    metric(type,u,amount);
    if(state.passiveCues.length>=18)state.passiveCues.shift();
    if(type==='plunder')state.lastPlunder[u.side]=state.elapsed;
    state.passiveCues.push({type,at:state.elapsed,x:from.x,y:from.y,unit:u,amount});
    audio(FactionRegistry.get(u.faction).audio.passive,(u.x-3.5)/6);
  }
  function registerPassive(p){if(!p.id||passives.has(p.id))throw Error('Duplicate passive');passives.set(p.id,{enabled:true,scope:'faction',...p})}
  function registerSkill(s){
    if(!s.id||skills.has(s.id)||!Number.isInteger(s.cooldownRounds)||s.cooldownRounds<1||
      !['self','ally','enemy','tile','area'].includes(s.target)||typeof s.apply!=='function')throw Error('Invalid skill');
    skills.set(s.id,s);
  }
  const skillFor=u=>skills.get(u.skillId);
  const phaseClock=()=>state.round*45+(state.phase==='action'?30+state.time:30-state.left);
  function status(u){
    const s=skillFor(u);if(!s)return {name:'COMING SOON'};
    if(!u.live||state.winner!==null)return {name:'DISABLED'};
    const cd=state.cooldowns[key(u)+'/'+s.id];
    if(cd&&(state.round<cd.round||state.round===cd.round&&state.phase!=='action')){
      const progress=Math.max(0,Math.min(.999,(phaseClock()-cd.start)/(45*cd.round+30-cd.start)));
      return {name:'COOLDOWN',remaining:Math.max(0,cd.round-state.round),progress};
    }
    if(state.phase!=='action'||state.pause||s.window&&!s.window(u))return {name:'PHASE LOCKED'};
    if(state.castQueue.some(r=>r.unit===u))return {name:'CASTING'};
    return {name:u.mode==='skill'?'TARGETING':'READY'};
  }
  function valid(side,u,target){
    const s=skillFor(u);
    if(!s||side!==u.side||!u.live||!state.captains.includes(u)||!['READY','TARGETING'].includes(status(u).name))return false;
    if(s.target==='self'&&target!==u)return false;
    if(s.target==='ally'||s.target==='enemy'){
      if(!target||!state.captains.includes(target)&&!state.troops.includes(target)||
        !(target.id?target.live:target.hp>0)||(target.side===side)!==(s.target==='ally'))return false;
    }else if(!target||!Number.isInteger(target.x)||!Number.isInteger(target.y)||target.x<0||target.y<0||target.x>7||target.y>7)return false;
    return attackDistance(u,target)<=(s.range??Infinity)&&(!s.condition||s.condition(u,target));
  }
  function request(side,u,target){
    if(!valid(side,u,target))return false;
    state.castQueue.push({side,unit:u,target,round:state.round});u.mode=null;return true;
  }
  function flush(hits){
    if(!state.castQueue.length)return;
    const work=state.castQueue.splice(0).sort((a,b)=>key(a.unit).localeCompare(key(b.unit)));
    for(const {side,unit,target,round} of work){
      if(round!==state.round||!valid(side,unit,target))continue;
      const s=skillFor(unit);s.apply(unit,target,hits);
      state.cooldowns[key(unit)+'/'+s.id]={round:round+s.cooldownRounds,start:phaseClock()};
      emit('skill',unit,{target});
    }
  }
  return {hasPassive:id=>passives.has(id),list,settings,stat,emit,metric,cue,key,registerPassive,registerSkill,skillFor,status,request,flush};
})();
