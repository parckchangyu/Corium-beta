// Only the displayed rig gets this clock. Simulation, reservations, movement
// distance, damage, cooldowns and fog-of-war all keep using the original unit.
;globalThis.CoriumPoseClock=(()=>{
  const clocks=new WeakMap();
  function frame(view){
    if(!view||view.phase!=='command'||view.winner!=null||!Number.isFinite(view.elapsed))return 0;
    const clock=globalThis.CoriumEffects?.forScene(view);
    const base=clock?.offset(view.elapsed)??0;
    const now=globalThis.performance?.now?.()??0;
    let last=clocks.get(view);
    if(!last||last.round!==view.round||last.elapsed!==view.elapsed||base<last.base){
      last={round:view.round,elapsed:view.elapsed,base,time:base,at:now};
      clocks.set(view,last);
    }
    // Interpolate inside the current tick. Never run ahead of a late online
    // projection by more than one tick or catch up invisible background time.
    const dt=Math.max(0,Math.min(.05,(now-last.at)*.001));
    if(!view.pause&&!globalThis.document?.hidden)
      last.time=Math.max(base,Math.min(base+.05,last.time+dt));
    last.at=now;last.base=base;
    return last.time;
  }
  function sample(u,p,time,battle,tail){
    if(!u.id||u.live===false||!battle||battle.winner!=null||u.awaitLaunch)return;
    const fx=globalThis.CoriumEffects?.forScene(battle);
    if(battle.phase==='command'){
      // Finish already committed public movements but never start a
      // queued preparation or trigger a new hit from a command preview.
      const landed=p.moving&&time+tail>=u.stepAt+u.stepDuration;
      const pose=landed?{...p,moving:false,progress:1,travel:1}:p;
      fx?.offset(u.strike);fx?.offset(u.impact);
      return {u:u.windup?{...u,windup:null}:u,p:pose,time:time+tail,battle};
    }
    // A fast ready vote can resume at the very same simulation time. Old
    // events have already played. Fresh events retain their real timestamp.
    if(!fx||!fx.offset(u.strike)&&!fx.offset(u.impact)&&!fx.offset(u.healedAt)&&
       !fx.offset(u.evadedAt)&&!battle.skillCues?.some(c=>c.caster===u.deployment&&fx.offset(c)))return;
    const shown=fx.unit(u),scene=fx.scene(battle);
    if(shown!==u&&battle.castQueue?.some(c=>c.unit===u)){
      scene.castQueue=battle.castQueue.map(c=>c.unit===u?{...c,unit:shown}:c);
    }
    return {u:shown,p,time,battle:scene};
  }
  return {frame,sample};
})();
