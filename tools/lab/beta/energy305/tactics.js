// Commanded fire always owns one coordinate. The reaction window stays open
// through the whole action; an absent enemy cannot burn a shot or bank a burst.
function tileFire305(cp,hits){
  const order=cp.order;
  if(!order||order.autoAdvance||!cp.live||cp.autoShotsLeft<=0||inHomeBerth(cp))return;
  const aim=order.to;
  if(!aim)return;
  const impact=resolveTile(cp,order);
  const ready=impact.result==='structure'||impact.target&&!baseImmune(impact.target);
  const gap=CFG.action/order.budget;
  const due=cp.tileNextAt??0;
  if(!ready){
    cp.windup=null;
    if(!cp.shotsFired&&state.time>=CFG.action-1e-8&&!cp.predictionExpired){
      cp.predictionExpired=true;
      tacticalFeedback(cp,impact.result==='blocked'?'blocked':'miss',aim);
    }
    return;
  }
  if(state.time+1e-8<due){
    if(due-state.time<=.18&&!cp.windup)cp.windup={at:state.elapsed,duration:due-state.time,tx:aim.x,ty:aim.y};
    return;
  }
  cp.tileNextAt=(state.time-due<=BATTLE_STEP+1e-8?due:state.time)+gap;
  cp.shotsFired++;order.remaining=--cp.autoShotsLeft;
  if(impact.result==='structure'){
    if(flashDenies(cp))return;
    const target={...aim,side:1-cp.side};
    animateStrike(cp,target,false,aim);audio(weaponCue(cp,cp.attack_type==='근접'?'slash':'shot'),cp);
    const power=volleyPower(cp,order.budget);
    if(impact.rock){
      RegionEnvironment.hitRock(impact.rock);
      if(state.missionStats&&cp.side===0&&impact.rock.hp<=0)state.missionStats.rocks++;
      cp.attackClosed=true;cp.autoShotsLeft=0;
    }else damageCarrier(cp,impact.hull,power);
    return;
  }
  orderedStrike(cp,impact,aim,hits,volleyPower(cp,order.budget));
}
