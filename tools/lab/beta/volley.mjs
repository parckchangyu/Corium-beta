// Installed once in the Three client and its identical study worker.
// A wind-up or a renderer probe never consumes a strike or enables a follow-up.
export function installVolley({one,span,after}){
  span('const tacticalLabel=', 'function resolveTile(', `const tacticalLabel={hit:'타격',predicted:'적중',graze:'스침',evade:'회피',miss:'불발',
  outside:'불발',blocked:'차단',intercept:'경계',protected:'기지 보호'};
function followAfterSkill(u){
  const order=u.order, aim=u.pursuitAim||order;
  if(!u.live||state.phase!=='action'||currentCommand(u)!=='attack'||u.attackClosed||
     order?.kind!=='attack'||!order.remaining||!aim.followWindow||inHomeBerth(u))return;
  const enemy=state.captains.find(v=>v.live&&v.side!==u.side&&v.id===aim.originalId&&
    v.deployment===aim.originalDeployment);
  // Only the caster can reacquire. Lock a new cell once, never track the unit.
  if(!enemy||dist(u,enemy)!==1||!lineOfSight(u,enemy))return;
  aim.to=tilePosition(enemy);aim.occupied=true;aim.followWindow=false;
  order.result=null;u.windup=null;delete order.forecastUntil;
}
`);
  span('  if(dist(to,old)>=2){','// One defense evaluation',`  if(!basicAttackInRange(cp,old,range))return {result:'outside'};
  if(!lineOfSight(cp,old))return {result:'blocked'};
  return {result:dist(to,old)===1?'graze':'evade',target:old};
}
function tacticalFeedback(cp,result,to){
  if(cp.order.result===result)return;
  cp.order.result=result;
  if(result==='predicted')audio('predicted',to);
  if(result==='predicted'||result==='graze')vfx(result,to.x,to.y,cp.side);
  if(['miss','outside','blocked','protected'].includes(result))
    cp.feedback={at:state.elapsed,text:tacticalLabel[result],color:'#B0B8C4'};
}
`);
  after('  const ordinaryPower=power*state.economy.tactics.hit;',`
  const aimed=cp.pursuitAim||cp.order;
  aimed.followWindow=!!(cp.order.remaining&&target?.id&&(result==='evade'||result==='graze'));
  if(result==='evade'&&target?.id)target.evadedAt=state.elapsed;`);
  one("if(outcome.result!=='structure'){cp.attackClosed=true;continue}",
      "if(outcome.result!=='structure'){tacticalFeedback(cp,outcome.result,aim);order.remaining=0;cp.attackClosed=true;continue}");
  one('  if(!target)return;\n  power*=state.economy.tactics[result];',
      "  if(!target||result==='evade')return;\n  power*=state.economy.tactics[result];");
  // An unspent prediction can still wait for an inbound unit. Once a real
  // strike misses, close the order even if another troop could arrive later.
  span('    if(!outcome.target){\n      const reachable=', 'function attackCanContinue(cp)',`    if(!outcome.target){cp.attackClosed=true;order.remaining=0}
  }
}
`);
  one("  if(outcome.result==='miss'&&!cp.order.structure){",
      "  if(!cp.shotsFired&&outcome.result==='miss'&&!cp.order.occupied&&!cp.order.structure){");
  one("if(aim&&!cp.order.structure&&resolveTile(cp).result==='miss'&&inboundElite(cp,aim)){",
      "if(aim&&!cp.shotsFired&&!cp.order.occupied&&!cp.order.structure&&resolveTile(cp).result==='miss'&&inboundElite(cp,aim)){");
}
