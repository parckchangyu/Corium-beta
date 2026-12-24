// Installed once in the Three client and its identical study worker.
// A wind-up or a renderer probe never consumes a strike or enables a follow-up.
export function installVolley({one,span,after}){
  // A hull is one target with a four-cell footprint just outside the board.
  // Never add those cells to valid(), pathfinding, floor fire or skill areas.
  one('intended=null){\n  const endpointValid=valid(b.x,b.y)',`intended=null,hull=false){
  const endpointValid=hull||valid(b.x,b.y)`);
  // Wall storage uses y*8+x. Do not alias an off-board ray to an edge wall
  // on the adjacent row, including on exact diagonal corner crossings.
  one('if(blocked(x+sx,y)&&blocked(x,y+sy)){','if(sightWall(x+sx,y)&&sightWall(x,y+sy)){');
  one('if((blocked(x,y)&&!(rockEndpoint&&end))||','if((sightWall(x,y)&&!(rockEndpoint&&end))||');
  span('function carrierAim(', 'function planHullAttack(', `function sightWall(x,y){
  return x>=0&&x<8&&y>=0&&y<8&&blocked(x,y);
}
const hullCells=[0,1,2,3].map(site=>border(site).map(({x,y})=>({
  x:x+(site===1?1:site===3?-1:0),y:y+(site===0?1:site===2?-1:0)
})));
function carrierAim(cp,side,origin=attackOrigin(cp)){
  const site=dockedSite(state,side);
  if(!cp.live||side!==1-cp.side||site==null||inHomeBerth(cp,origin))return null;
  const range=FieldAbilities.stat(cp,'rng');
  let closest=null,distance=Infinity;
  for(const p of hullCells[site]){
    if(!basicAttackInRange(origin,p,range)||dist(origin,p)>=distance)continue;
    if(cp.role!=='저격'&&!lineOfSight(origin,p,false,null,cp,null,true))continue;
    closest=p;distance=dist(origin,p);
  }
  return closest&&tilePosition(closest);
}
`);
  one('if(!body&&(onCarrierHull(x,y,1)||isBaseCell(1,tile)&&!foeAt(unit,tile))){',
      "if(mode==='attack'&&!body&&onCarrierHull(x,y,1)){");
  after("function damageCarrier(source,side,power){","\n  if(!carrierAim(source,side,source))return;");
  one("적 캐리어 정박지가 사거리 또는 시야 밖입니다","적 정박지 4칸 안에서만 캐리어를 공격할 수 있습니다");
  span('const tacticalLabel=', 'function resolveTile(', `const tacticalLabel={hit:'타격',predicted:'적중',graze:'스침',evade:'회피',miss:'불발',
  blocked:'차단',intercept:'경계',protected:'기지 보호'};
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
  // A spent order ends silently. In particular, killing a target is not
  // a failed prediction. Only the original deployment can graze or evade.
  span('function resolveTile(', '// One defense evaluation', `function resolveTile(cp,order=cp.pursuitAim||cp.order){
  if(order.structure==='carrier'){
    return order.site===state.site[order.side]&&carrierAim(cp,order.side,cp)
      ?{result:'structure',hull:order.side}:{result:'spent'};
  }
  const to=order.to,range=FieldAbilities.stat(cp,'rng');
  if(order.structure==='rock'){
    const rock=RegionEnvironment.rockAt(to);
    if(!rock||!basicAttackInRange(cp,to,range))return {result:'spent'};
    return lineOfSight(cp,to,true)?{result:'structure',rock}:{result:'blocked'};
  }
  const occupant=foeAt(cp,to);
  const old=!occupant&&order.originalId&&state.captains.find(u=>u.live&&u.side!==cp.side&&
    u.id===order.originalId&&u.deployment===order.originalDeployment);
  if(!occupant&&!old&&(order.occupied||order.originalId||cp.shotsFired))return {result:'spent'};
  if(!old&&!basicAttackInRange(cp,to,range))return {result:'spent'};
  // The original elite can step towards us without becoming its own screen.
  if(!basicAttackSight(cp,to,false,null,cp,old))return {result:'blocked'};
  if(old){
    if(!basicAttackInRange(cp,old,range))return {result:'evade',target:old};
    if(!basicAttackSight(cp,old))return {result:'blocked'};
    return {result:'graze',target:old};
  }
  if(!occupant)return {result:'miss'};
  return {result:order.occupied||!occupant.id?'hit':'predicted',target:occupant};
}
function closeVolley(cp){
  cp.windup=null;cp.attackClosed=true;cp.order.remaining=0;
  (cp.pursuitAim||cp.order).followWindow=false;
  return false;
}
function tacticalFeedback(cp,result,to,target){
  if(cp.order.result===result)return;
  cp.order.result=result;
  globalThis.CoriumThree?.recordMiss?.(cp,result,state.elapsed,to);
  if(result==='evade'&&target?.id)target.evadedAt=state.elapsed;
  if(result==='predicted')audio('predicted',to);
  if(result==='predicted'||result==='graze')vfx(result,to.x,to.y,cp.side);
  if(['miss','blocked','protected'].includes(result))
    cp.feedback={at:state.elapsed,text:tacticalLabel[result],color:'#B0B8C4'};
}
`);
  // Keep the volley clock and movement follow-up alive. Only the first
  // evasion plays a recovery, and a late dodge cancels an existing windup.
  one('    if(remaining>1e-8){',`    if(outcome.result==='spent'){closeVolley(cp);continue}
    if(remaining>1e-8){
      if(outcome.result==='evade'){cp.windup=null;continue}`);
  one('  tacticalFeedback(cp,result,to);','  tacticalFeedback(cp,result,to,target);');
  after('  const ordinaryPower=power*state.economy.tactics.hit;',`
  const aimed=cp.pursuitAim||cp.order;
  aimed.followWindow=!!(cp.order.remaining&&target?.id&&(result==='evade'||result==='graze'));`);
  one("if(outcome.result!=='structure'){cp.attackClosed=true;continue}",
      "if(outcome.result!=='structure'){tacticalFeedback(cp,outcome.result,aim);order.remaining=0;cp.attackClosed=true;continue}");
  one('  if(!target)return;\n  power*=state.economy.tactics[result];',
      "  if(!target||result==='evade')return;\n  power*=state.economy.tactics[result];");
  // An unspent prediction can still wait for an inbound unit. Once a real
  // strike misses, close the order even if another troop could arrive later.
  span('    if(!outcome.target){\n      const reachable=', 'function attackCanContinue(cp)',`    if(!outcome.target)closeVolley(cp);
  }
}
`);
  one("  if(outcome.result==='miss'&&!cp.order.structure){",
      "  if(outcome.result==='spent')return closeVolley(cp);\n  if(outcome.result==='miss'){");
  one("  cp.windup=null;\n  cp.attackClosed=true;cp.order.remaining=0;return false;", "  return closeVolley(cp);");
  one("if(aim&&!cp.order.structure&&resolveTile(cp).result==='miss'&&inboundElite(cp,aim)){",
      "if(aim&&!cp.shotsFired&&!cp.order.occupied&&!cp.order.structure&&resolveTile(cp).result==='miss'&&inboundElite(cp,aim)){");
}
