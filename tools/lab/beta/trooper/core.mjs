import {readFile} from 'node:fs/promises';

// Shared by rendered play, campaign simulation and the friendly authority.
// Insert after map + unique-command adapters. Tutorial fixtures still set up
// their own individual crew and scripted movements on an authored 8×8 board.
export async function installCore(patch,one){
  const code=await readFile(new URL('core-runtime.js',import.meta.url),'utf8');
  function pulse(s){
    return one(s,'u[key]=Math.max(0,before-env.rules.damage);',
      'if(u.members)TrooperCorps.hurt(u,env.rules.damage,center);else u[key]=Math.max(0,before-env.rules.damage);');
  }
  function abilities(s){
    s=one(s,'function status(u,id,planning=false){',
      "function status(u,id,planning=false){\n    if(waitingForCommand(u))return {name:'PHASE LOCKED'};");
    s=one(s,'target.hp-target.curhp:target.maxhp-target.hp;', 'target.hp-target.curhp:target.members?TrooperCorps.missing(target):target.maxhp-target.hp;');
    return one(s,'else t.hp+=actual;','else if(t.members)TrooperCorps.heal(t,actual);else t.hp+=actual;');
  }
  function actives(s){
    return one(s,'else t.hp+=n;','else if(t.members)TrooperCorps.heal(t,n);else t.hp+=n;');
  }
  for(const [path,fn] of [['territos/v17/environment.js',pulse],['territos/factions/abilities.js',abilities],['territos/factions/actives.js',actives]])
    await patch(path,fn);
  for(const file of ['territos/battle-v15.js','campaign-study.js'])await patch(file,s=>{
    if(file==='campaign-study.js')s=actives(abilities(pulse(s)));
    const put=(a,b)=>{s=one(s,a,b)};
    const after=(a,b)=>put(a,a+'\n  '+b);
    // Reinforcements enter on the live board. Only squads are operational
    // immediately. An elite joins the ordinary command cycle next round.
    put("function deployElite(side,id,t){\n  if(!canManageField()||state.phase!=='command'||state.ready[side])return false;",
      `function waitingForCommand(u){
  return !!u&&state.phase==='action'&&u.waitingRound===state.round;
}
function canDeployNow(side){
  return canManageField()&&state.winner===null&&(state.phase==='command'?!state.ready[side]:!!state.corps);
}
function deployElite(side,id,t){
  if(!canDeployNow(side))return false;`);
    after('const cp=makeCaptain(id,side,t.x,t.y);cp.deploymentCost=cost;',
      `if(state.phase==='action'){
    cp.waitingRound=state.round;cp.commands=[];cp.actionIndex=0;
    cp.autoMoveLeft=cp.autoShotsLeft=0;
    cp.motion=motionPlan(cp);cp.motion.fireBudget=0;
  }`);
    after('function canPursue786(u){','if(waitingForCommand(u))return false;');
    put('fixed(t)||t.motion?.freeAimCancelled','waitingForCommand(t)||fixed(t)||t.motion?.freeAimCancelled');
    put('if(stationary&&!holder.motion?.forcedSteps?.length){','if(stationary&&!waitingForCommand(holder)&&!holder.motion?.forcedSteps?.length){');
    after('function canWithdraw(cp){','if(waitingForCommand(cp))return false;');
    after('function available(u){','if(waitingForCommand(u))return false;');
    after('function handEligible(side=0){',"if(state.phase!=='command')return false;");
    put('if(!u.live||!skill(u))continue;','if(!u.live||waitingForCommand(u)||!skill(u))continue;');
    put("const speed=FieldAbilities.stat(cp,'spd');","if(waitingForCommand(cp))continue;\n    const speed=FieldAbilities.stat(cp,'spd');");
    put("toast(cp.name+' 출격');updateHUD()", "toast(cp.name+(waitingForCommand(cp)?' 출격 · 다음 커맨드부터 명령 가능':' 출격'));updateHUD()");
    put('for(let side=0;side<2;side++){for(let i=0;i<3;i++)spawnTrooper(side,i===0)}',
      "if(state.matchMode==='tutorial'&&!scenario.squadTraining){for(let side=0;side<2;side++)for(let i=0;i<3;i++)spawnTrooper(side,i===0)}else TrooperCorps.init();");
    after('function setMineRoute(side,i,on){',"if(state.corps)return TrooperCorps.order(side,'mining','target',i,on);");
    after('function distributeTroopers(side){',"if(state.corps)return TrooperCorps.allocate(side,'mining');");
    after('function spawnTrooper(side,foreman=false){','if(state.corps)return false;');
    after('function replenishCrew(lostSides){','if(state.corps)return TrooperCorps.replenish(lostSides);');
    after('function applyTrooperUpgrade(side,index){','if(state.corps)return false;');
    after('function produceTrooper(side){',"if(state.corps)return TrooperCorps.order(side,'mining','buy');");
    after('function troopCapacity(side){',"if(state.corps)return TrooperCorps.info(side,'mining').cap;");
    put('if(t.hp>0&&t.side===side&&t.mine===index)assigned++;',
      "if(t.hp>0&&t.side===side&&t.mine===index&&(!t.members||t.role==='mining'))assigned++;");
    after('function troopStep(t,dt,eliteHits,hits){','if(t.members)return TrooperCorps.step(t,dt,hits);');
    after('function damageTrooper(t,amount){','if(t.members){if(!baseImmune(t))TrooperCorps.hurt(t,amount);return}');
    put('if(group.some(h=>h.steelwing))target.hp=', 'if(target.members)TrooperCorps.hurt(target,damage,group[0].source);else if(group.some(h=>h.steelwing))target.hp=');
    put('if(!target.id&&!dead&&lost>0)rememberHit785(target,group);',
      "if(!target.id&&!dead&&lost>0){if(!target.members)rememberHit785(target,group);else if(group.some(h=>h.damage>0&&h.source.role==='control'))target.slowUntil=state.elapsed+1.6;}");
    put('if(!source.id&&target.id&&!hit.returnFire785||','if(!source.id&&target.id&&!hit.corps&&!hit.returnFire785||');
    put('if(!carrierAim(source,side,source))return;', 'if(!(source.members?TrooperCorps.hullAim(source,side):carrierAim(source,side,source)))return;');
    after('state.carrierHP[side]-=actual;','TrooperCorps.carrierHit(source,side);');
    after('for(const trooper of state.troops)troopStep(trooper,dt,eliteHits,hits);','TrooperCorps.retaliation(hits);');
    put('if(unit.id)return evacuateElite(unit);','if(unit.id)TrooperCorps.perish(unit);');
    const old=s.slice(s.indexOf('function evacuateElite(u){'),s.indexOf('function leaveBody(unit,source) {'));
    if(!old.startsWith('function evacuateElite'))throw Error('Expected elite return function');
    put(old,'');
    put('variant:unit.variant,lane:unit.id?null:', 'variant:unit.variant,...(unit.members?{members:unit.members,tier:unit.tier}:{}),lane:unit.id?null:');
    put('return state.captains.some(cp=>cp.side===side&&cp.id===id&&!cp.live&&cp.curhp<=0&&cp.disabledAt==null);','return TrooperCorps.fallen(side,id);');
    put('return (state.redeployRound[side][id]||0)<=state.round','return !TrooperCorps.fallen(side,id)&&(state.redeployRound[side][id]||0)<=state.round');
    put('const priority=policy?preference400(policy,u,v,state):v.id?0:v.carry>0?1:2,d=attackDistance(origin,v);',
      "const priority=policy&&!u.side?preference400(policy,u,v,state):state.corps?TrooperCorps.rank(u,v):v.id?0:v.carry>0?1:2,d=attackDistance(origin,v);");
    put("if(best&&(!policy||policy.focus==='elite'))return best;","if(!state.corps&&best&&(!policy||policy.focus==='elite'))return best;");
    put('const rank=u=>u.id?0:u.carry>0?1:2;','const rank=u=>state.corps?TrooperCorps.rank(cp,u):u.id?0:u.carry>0?1:2;');
    after('function targetValue(foe,at){','if(state.corps)return 6-TrooperCorps.rank(cp,foe);');
    put('b.carry-a.carry||roleValue(b)-roleValue(a)', '(state.corps?TrooperCorps.rank(cp,a)-TrooperCorps.rank(cp,b):0)||b.carry-a.carry||roleValue(b)-roleValue(a)');
    put('if(target && (plan?.pressure || !attack ||','if(target && (plan?.pressure || !attack || state.corps&&attack.target&&TrooperCorps.rank(cp,target)<TrooperCorps.rank(cp,attack.target) ||');
    put('if(activeTroops(1).length<2)produceTrooper(1);','if(!state.corps&&activeTroops(1).length<2)produceTrooper(1);');
    put('if(activeTroops(side).length<2)produceTrooper(side);','if(!state.corps&&activeTroops(side).length<2)produceTrooper(side);');
    put('if(!save&&!austere){','if(state.corps)TrooperCorps.ai(1);else if(!save&&!austere){');
    after('screenOrders(side,alive().sort((a,b)=>a.id.localeCompare(b.id)),alarm,interdict,level);',
      'if(state.corps){TrooperCorps.ai(side);state.ready[side]=true;return}');
    put('function makeCaptain(id,side,x,y){',code+'\nfunction makeCaptain(id,side,x,y){');
    return s;
  });
}
