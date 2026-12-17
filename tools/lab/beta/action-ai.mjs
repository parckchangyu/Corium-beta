// Apply before assembling campaign-study.js. Keep the same rules in both engines.
export async function installActionAI(read,write){
  const edit=async(file,work)=>{
    let source=await read(file);
    work((from,to)=>{
      if(source.split(from).length!==2)throw Error('Action adapter mismatch: '+from.slice(0,85));
      source=source.replace(from,()=>to);
    });
    await write(file,source);
  };
  await edit('territos/battle-v15.js',replace=>{
    replace('function attackCanContinue(cp){',`// Losing one firing opportunity must not discard a live target or the
// rest of a predicted volley. No extra time, extra damage or free retarget.
function volleyMayResume(cp,result){
  if(cp.order.structure)return false;
  const aim=cp.pursuitAim||cp.order;
  if(result==='blocked'){
    const original=aim.originalId&&state.captains.find(u=>u.live&&u.side!==cp.side&&
      u.id===aim.originalId&&u.deployment===aim.originalDeployment);
    return !!(foeAt(cp,aim.to)||original||inboundElite(cp,aim.to))&&
      (cp.shotsFired>0||lineOfSight(cp,aim.to,false,null,null));
  }
  if(result!=='spent'&&result!=='miss')return false;
  if(!basicAttackInRange(cp,aim.to,FieldAbilities.stat(cp,'rng')))return false;
  if(inboundElite(cp,aim.to))return true;
  if(aim.originalId)return false;
  if(cp.order.forecastUntil==null||state.time>=cp.order.forecastUntil){
    cp.order.forecast=crewCanReach(cp,aim.to);cp.order.forecastUntil=state.time+.3;
  }
  return cp.order.forecast;
}
function attackCanContinue(cp){`);
    replace(`  if(outcome.result==='spent')return closeVolley(cp);
  if(outcome.result==='miss'){
    if(inboundElite(cp,aim))return true;
    if(cp.order.forecastUntil==null||state.time>=cp.order.forecastUntil){
      cp.order.forecast=crewCanReach(cp,aim);cp.order.forecastUntil=state.time+.3;
    }
    if(cp.order.forecast)return true;
  }`,`  if(!cp.attackClosed&&volleyMayResume(cp,outcome.result))return true;
  if(outcome.result==='spent'){
    if(!cp.order.structure&&cp.shotsFired<cp.order.budget)
      cp.feedback={at:state.elapsed,text:'표적 이탈',color:'#B0B8C4'};
    return closeVolley(cp);
  }`);
    replace("if(outcome.result==='spent'){closeVolley(cp);continue}",`if(outcome.result==='spent'){
      if(!volleyMayResume(cp,'spent')){closeVolley(cp);continue}
      outcome.result='miss';
    }`);
    replace('if(!outcome.target)closeVolley(cp);',`if(!outcome.target&&!volleyMayResume(cp,outcome.result))closeVolley(cp);`);
    replace("if(from==='attack')cp.windup=null;",`if(from==='attack'){
    cp.windup=null;
    if(cp.order?.kind==='attack'&&cp.order.remaining>0)closeVolley(cp);
  }`);
    replace('function orderEliteAI(cp,interdict=false,plan=null){',`// Only use visible enemy positions and friendly reservations.
function holdForAlly(cp,partners,opponents){
  if(cp.role!=='수호'||inHomeBerth(cp)||RegionEnvironment.inside(cp))return false;
  const adjacent=partners.filter(a=>attackDistance(cp,a)<=1&&
    attackDistance(cp,a.route?.at(-1)||a)<=1&&a.role!=='수호');
  if(!adjacent.length)return false;
  const defense=FieldAbilities.stat(cp,'defense');
  let threat=0;
  for(const e of opponents){
    if(inHomeBerth(e))continue;
    const range=FieldAbilities.stat(e,'rng');
    const sees=u=>basicAttackInRange(e,u,range)&&lineOfSight(e,u);
    if(!sees(cp))continue;
    const covered=adjacent.filter(sees);
    if(!covered.length)continue;
    const urgent=covered.some(a=>a.curhp<=a.hp*.55||['지원','저격','화력'].includes(a.role));
    threat+=FieldAbilities.stat(e,'atk')*(urgent?1.4:1);
  }
  return threat>0&&(threat*defense>=cp.atk*.48||threat>=cp.curhp);
}
function orderEliteAI(cp,interdict=false,plan=null){`);
    // Keep objective scores stable. Use finishing and exposed back-line
    // preferences to choose between targets, without chasing into a crossfire.
    replace('  const reservations=state.captains.filter',`  function targetValue(foe,at){
    if(cp.role==='저격'&&foe.id){
      const priority=({지원:2.6,저격:2.3,화력:2,제어:1.1})[foe.role]||0;
      return priority+(!lineOfSight(at,foe,false,null,cp)?1:0)+(foe.curhp<=cp.atk?1.3:0)+(1-foe.curhp/foe.hp);
    }
    const value=roleValue(foe);
    if(cp.role==='돌격'&&foe.curhp<cp.atk)return value+1;
    if(cp.role==='화력'&&crowds.get(foe)&&!opponents.concat(miners).some(t=>t!==foe&&attackDistance(foe,t)<=1&&lineOfSight(foe,t)&&lineOfSight(at,t,false,null,cp)))return 0;
    return value;
  }
  const reservations=state.captains.filter`);
    replace('sort((a,b)=>roleValue(b)-roleValue(a))[0]', 'sort((a,b)=>targetValue(b,at)-targetValue(a,at))[0]');
    replace('score+=8+gap*.12+roleValue(foe);',`score+=8+gap*.12+(cp.role==='저격'?Math.min(1.25,targetValue(foe,at)*.4):roleValue(foe));`);
    // Mobile Monarch units can cut off loaded couriers on their route.
    replace('(interdict||strategy.cargo)&&target.carry',"(interdict||strategy.cargo||cp.faction==='monarch')&&target.carry");
    replace('  cp.route=chosen.path;if(cp.route.length)recordCommand(cp,\'move\');',`  if(!raid&&chosen.attack?.kind!=='carrier'&&
      !(chosen.attack?.target?.curhp<=cp.atk)&&holdForAlly(cp,partners,opponents)&&planGuard(cp))return;
  cp.route=chosen.path;if(cp.route.length)recordCommand(cp,'move');`);
    replace('  if(target&&(shared||roll(23)<',`  const precise=cp.role==='저격'&&target&&targetValue(target,origin)>=2;
  if(target&&!precise&&(shared||roll(23)<`);
  });
  await edit('territos/v17/tactics.js',replace=>{
    replace('  const windowSeconds=action?(state.responseWindow||state.actionMinimum||0):CFG.command;',`  // A response countdown is meaningful only when no finite orders remain.
  const executing=action&&state.captains.some(u=>u.live&&currentCommand(u)&&currentCommand(u)!=='guard');
  const windowSeconds=action?(executing?0:state.responseWindow||state.actionMinimum||0):CFG.command;`);
  });
}
