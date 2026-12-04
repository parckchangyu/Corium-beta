// Installed inside one LAB match. Wraps the release engine without issuing orders or changing HP.
export function installEliteObserver(){
  const units=new Map(),formations=[new Map(),new Map()];
  const bins=[0,0,0];
  function row(u){
    if(!units.has(u))units.set(u,{dealt:0,taken:0,crew:0,elites:0,cargo:0,abilities:{}});
    return units.get(u);
  }
  const enqueue=queueHit;
  queueHit=function(batch,source,target,damage,...args){
    if(!batch)return enqueue(batch,source,target,damage,...args);
    const n=batch.length;enqueue(batch,source,target,damage,...args);
    if(batch.length===n)return;
    const h=batch.at(-1);
    if(source.id&&source.faction==='union'){
      const bonus=cooperationBonus(source);
      if(bonus)h.linkAttack=bonus/(1+bonus);
    }
    if(target.id&&target.faction==='union'){
      const defense=FieldAbilities.stat(target,'defense'),bonus=target.defense*cooperationBonus(target);
      if(bonus&&defense<1)h.linkProtect=bonus/(1-defense);
    }
  };
  const settle=settleHits,emit=FieldAbilities.emit,cue=FieldAbilities.cue,action=phaseAction;
  phaseAction=function(){
    for(const side of [0,1]){
      const lineup=state.captains.filter(c=>c.live&&c.side===side&&!c.boss).map(c=>c.id).sort().join('+');
      if(lineup)formations[side].set(lineup,(formations[side].get(lineup)||0)+1);
    }
    return action();
  };
  FieldAbilities.cue=function(type,u,amount,from){
    if(amount>0){const a=row(u).abilities[type]??=[0,0];a[0]++;a[1]+=amount}
    return cue(type,u,amount,from);
  };
  FieldAbilities.emit=function(event,u,detail){
    if(event==='kill'&&u.id){const r=row(u);r[detail.id?'elites':'crew']++;r.cargo+=detail.carry||0}
    return emit(event,u,detail);
  };
  settleHits=function(hits){
    if(!hits.length)return settle(hits);
    const targets=new Map();
    for(const h of hits){
      if(!targets.has(h.target))targets.set(h.target,{hp:h.target.id?h.target.curhp:h.target.hp,total:0});
      targets.get(h.target).total+=h.damage;
    }
    settle(hits);
    for(const h of hits){
      const t=h.target,b=targets.get(t),lost=b.hp-(t.id?t.curhp:t.hp);
      if(lost<=0||b.total<=0)continue;
      const part=lost*h.damage/b.total;
      if(h.source.id)row(h.source).dealt+=part;
      for(const [key,u,ratio] of [['linkDamage',h.source,h.linkAttack],['linkArmor',t,h.linkProtect]]){
        if(ratio)row(u)[key]=(row(u)[key]||0)+part*ratio;
      }
      if(t.id)row(t).taken+=part;
      if(h.source.id)bins[state.round<=5?0:state.round<=15?1:2]+=part;
    }
  };
  const result=()=>({units:state.captains.map(u=>({id:u.id,side:u.side,boss:!!u.boss,
    alive:(u.removedAt??state.elapsed)-u.deployedAt,...row(u)})),
    lineups:formations.map(f=>Object.fromEntries(f)),damageByRound:bins});
  function restore(){
    phaseAction=action;queueHit=enqueue;settleHits=settle;FieldAbilities.emit=emit;FieldAbilities.cue=cue;
  }
  return {result,restore};
}
