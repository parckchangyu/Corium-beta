// Shared by the player and pinned simulator. Presentation only consumes passive cues.
const FieldAbilities = (() => {
  const passives=new Map(), skills=new Map();
  const key=u=>u.side+'/'+(u.id||'trooper-'+u.serial);
  function list(u){
    const ids=[...FactionRegistry.get(u.faction).passives,RolePassives.get(u.role)?.id,];
    return [...new Set(ids)].map(id=>passives.get(id)).filter(p=>p?.enabled);
  }
  function settings(u){return state?.factionBalance?.[u.faction]||globalThis.CORIUM_RELEASE?.economy?.factions?.[u.faction]||FactionRegistry.get(u.faction).balance}
  function recoveryAmount(target,amount){
    const missing=target.id?target.hp-target.curhp:target.members?TrooperCorps.missing(target):target.maxhp-target.hp;
    return Math.max(0,Math.min(missing,amount*(target.skillId==='PA17'?1.25:1)*(target.healingReceived??1)*(1+CoriumLead.bonus(target,"heal"))));
  }
  function emit(event,u,detail){
    if(!u?.id)return;
    for(const id of FactionRegistry.get(u.faction).passives){const p=passives.get(id);if(p?.enabled)p.events?.[event]?.(u,detail)}
    RolePassives.get(u.role)?.events?.[event]?.(u,detail);
  }
  function modifier(u,name,sources){
    let sum=0;
    function add(id,delta){sum+=delta;if(delta&&sources)sources.push({id,delta})}
    for(const id of FactionRegistry.get(u.faction).passives){
      const rule=passives.get(id);
      if(rule?.enabled&&rule.modify)add(id,rule.modify(u,name));
    }
    for(const effect of u.modifiers||[])if(effect.stat===name)add(effect.source,(effect.flat||0)+u[name]*(effect.relative||0));
    return sum;
  }
  function defenseOnHit(u){
    return state.phase==='action'&&u.order?.kind==='guard'?stat(u,'defense'):0;
  }
  function stat(u,name,sources){
    let n=u[name]+modifier(u,name,sources)+CoriumLead.bonus(u,name,sources);
    if(name==='atk'){
      const bonus=SeasonActives.innate(u),loss=SeasonActives.current(u,'weaken')?.strength||0;
      if(bonus&&sources)sources.push({id:u.skillId,delta:n*bonus});
      n*=(1+bonus)*(1-loss);
    }
    const boost=name==='atk'&&u.activeEffects&&SeasonActives.current(u,'boost');
    if(boost){const delta=n*boost.strength;n+=delta;if(sources)sources.push({id:boost.id,delta})}
    if(name==='mov')return Math.max(0,RolePassives.movement(u,n,sources));
    return name==='defense'?Math.min(1,Math.max(0,n)):Math.max(0,n);
  }
  function metric(id,u,value){
    const row=state.passiveMetrics[id]??={count:0,total:0,roles:{}};
    row.count++;row.total+=value;
    const role=row.roles[u.role]??={count:0,total:0};role.count++;role.total+=value;
  }
  function cue(type,u,amount,from=u,protectedUnit=null){
    if(amount<=0)return;
    metric(type,u,amount);
    if(typeof DeploymentHUD!=='undefined'&&['aid','medic','root','resonance'].includes(type))DeploymentHUD.heal(from,amount);
    const rule=passives.get(type),personal=rule&&rule.scope!=='faction';
    if(personal){
      const last=u.lastPersonalCue??={};
      if(state.elapsed-(last[type]??-Infinity)<1.2)return;
      last[type]=state.elapsed;
    }
    if(state.passiveCues.length>=18)state.passiveCues.shift();
    if(type==='plunder')state.lastPlunder[u.side]=state.elapsed;
    state.passiveCues.push({type,at:state.elapsed,x:from.x,y:from.y,unit:u,amount,...(protectedUnit?{protectedAt:tilePosition(protectedUnit)}:{}),label:personal?passives.get(type).name:null});
    audio('passive/'+type,u);
  }
  function registerPassive(p){if(!p.id||passives.has(p.id))throw Error('Duplicate passive');passives.set(p.id,{enabled:true,scope:'faction',...p,icon:'skill-'+p.id})}
  function registerSkill(s){
    if(!s.id||skills.has(s.id)||!Number.isInteger(s.cooldownRounds)||s.cooldownRounds<1||
      !['self','ally','enemy','tile','area'].includes(s.target)||typeof s.apply!=='function')throw Error('Invalid skill');
    s.icon='skill-'+s.id;skills.set(s.id,s);
  }
  const activeList=u=>[...new Set([...(u.activeSkills||[]),u.skillId].filter(Boolean))].map(id=>skills.get(id)).filter(Boolean);
  function skillFor(u,id){
    const requested=id||u.skillId;
    // C09 is the existing movement resolver and animation key, not a roster skill.
    if(requested==='C09'&&u.actionCommands?.includes('evade'))return SeasonActives.configured(skills.get('C09'));
    const s=activeList(u).find(s=>!requested||requested===s.id);
    return s?.effect?SeasonActives.configured(s):s;
  }
  function impact(source,target,base,hit,preview=false){
    if(!state?.captains)return base;
    let damage=base;
    const available=target.id?target.curhp:Math.max(0,target.hp);
    function apply(owner,id,rule){
      if(!rule)return;
      const multiplier=rule(owner,source,target);
      const next=damage*multiplier;
      if(hit&&(owner===source||multiplier>1))hit.potential*=multiplier;
      if(next!==damage){
        const amount=Math.abs(Math.min(available,next)-Math.min(available,damage));
        if(!preview&&amount>0)FieldAbilities.cue(id,owner,amount,target);
        damage=next;
      }
    }
    // Only one allied screen covers a target, including a trooper sharing the provider's tile.
    let screen;
    for(const ally of state.captains){
      if(!ally.live||ally===target||preview&&ally===target.planningUnit||ally.side!==target.side||attackDistance(ally,target)>1)continue;
    }
    if(screen)apply(screen,'screen',passives.get('screen').cover);
    return damage;
  }
  // Round-normalized progress remains monotonic even if an action overruns its estimate.
  function phaseClock(){
    const fraction=state.phase==='action'?.5+.5*Math.min(1,Math.max(0,state.time/(state.actionBudget||CFG.action))):.5*Math.min(1,Math.max(0,1-state.left/CFG.command));
    return state.cooldownClock=Math.max(state.cooldownClock||0,state.round+fraction);
  }
  function status(u,id,planning=false){
    if(waitingForCommand(u))return {name:'PHASE LOCKED'};
    if(CoriumEnergy.enabled()){
      if(CoriumEnergy.stunned(u))return {name:'PHASE LOCKED'};
      if(id!=='C09'){
        if(planning||id!==CoriumEnergy.skill(u))return {name:'PHASE LOCKED'};
        if(CoriumEnergy.value(u)<100)return {name:'CHARGING',progress:CoriumEnergy.value(u)/100};
      }
    }
    const s=skillFor(u,id);if(!s)return {name:'COMING SOON'};
    if(!u.live||state.winner!==null)return {name:'DISABLED'};
    const cd=state.cooldowns[key(u)+'/'+s.id];
    if(cd&&(state.round<cd.round||state.round===cd.round&&state.phase!=='action'&&!planning)){
      const progress=Math.max(0,Math.min(.999,(phaseClock()-cd.start)/(cd.round+.5-cd.start)));
      return {name:'COOLDOWN',remaining:Math.max(0,cd.round-state.round),progress};
    }
    if(['evade','dash','swap','breakthrough'].includes(s.effect)&&RolePassives.suppressed(u))return {name:'PHASE LOCKED'};
    if(s.effect==='heist'&&(RolePassives.suppressed(u)||SeasonActives.current(u,'bind')))return {name:'PHASE LOCKED'};
    if(isAutomatic(s.id)&&(planning||state.phase!=='action'||s.effect==='evade'&&SeasonActives.current(u,'bind')))return {name:'PHASE LOCKED'};
    const origin=planning?plannedOrigin(u,'skill/'+s.id):u;
    if(s.effect==='backstep'&&(RolePassives.suppressed(u)||SeasonActives.current(u,'bind')))return {name:'PHASE LOCKED'};
    if((s.effect==='snare'||s.effect==='backstep')&&(inOrderBerth(u,origin)||inOrderBerth({side:1-u.side},origin)))return {name:'BASE LOCKED'};
    if((planning?inOrderBerth(u,origin):inHomeBerth(u,origin))&&(s.target==='enemy'||s.effect==='flash'||['burst','bomb','orbital','trap','bell'].includes(s.effect)))return {name:'BASE LOCKED'};
    if(state.pause||(planning?state.phase==='command'&&!canPlan(u):state.phase!=='action')||s.window&&!planning&&!s.window(u))return {name:'PHASE LOCKED'};
    if(planning&&u.commands?.includes('skill/'+s.id))return {name:'QUEUED'};
    if(state.castQueue.some(r=>r.unit===u&&r.id===s.id))return {name:'CASTING'};
    return {name:u.mode==='skill'&&u.targetSkillId===s.id?'TARGETING':'READY'};
  }
  function valid(side,u,target,id,planning=false,aim=false){
    const s=skillFor(u,id);
    if(!s||side!==u.side||!u.live||!state.captains.includes(u)||!(aim&&planning?['READY','TARGETING','QUEUED']:['READY','TARGETING']).includes(status(u,id,planning).name))return false;
    const origin=planning?plannedOrigin(u,'skill/'+s.id):u;
    const caster=origin===u?u:{...u,x:origin.x,y:origin.y,planningUnit:u};
    const at=target===u?caster:target;
    if(s.target==='enemy'&&(!target||!lineOfSight(caster,at)))return false;
    if(s.target==='self'&&target!==u)return false;
    if(s.target==='ally'||s.target==='enemy'){
      if(!target||!state.captains.includes(target)&&!state.troops.includes(target)||
        !(target.id?target.live:target.hp>0)||(target.side===side)!==(s.target==='ally'))return false;
    }else if(!target||!Number.isInteger(target.x)||!Number.isInteger(target.y)||target.x<0||target.y<0||target.x>=fieldSize()||target.y>=fieldSize())return false;
    return attackDistance(caster,at)<=(s.range??Infinity)&&(!s.condition||s.condition(caster,at));
  }
  function canAim(side,u,target,id,planning=false){
    return valid(side,u,target,id,planning,true);
  }
  function retarget(u,target,id){
    const command='skill/'+id,index=u.commands?.indexOf(command)??-1;
    if(index<0||u.side!==0||!canPlan(u)||!canAim(0,u,target,id,true))return null;
    const s=skillFor(u,id);
    if(s.target==='self'||!u.skillTargets?.[command])return null;
    if(state.matchMode==='friend')return FriendField.skill(u,target,id,true)?[]:null;
    u.skillTargets[command]=s.target==='tile'||s.target==='area'?tilePosition(target):target;
    recordCommand(u,command);
    const boarding=u.commands.includes('withdraw');
    const dropped=changesPlannedPosition(s.effect)?reviewFollowingOrders(u,index+1):[];
    revalidateWithdrawal(u);
    if(boarding&&!u.commands.includes('withdraw'))dropped.push('withdraw');
    return dropped;
  }
  function request(side,u,target,id){
    if(state?.phase==='action'&&state.left<=1e-8)return false;
    if(CoriumEnergy.enabled()&&id!=='C09')return false;
    if(isAutomatic(id))return playerSkill(side,u,null,id);
    if(!valid(side,u,target,id))return false;
    const s=skillFor(u,id);

    if(s.effect)SeasonActives.feedback(u,target,s,'cast');
    state.castQueue.push({side,unit:u,target,id:s.id,round:state.round,at:state.elapsed+(s.castTime||0)});u.mode=null;u.targetSkillId=null;return true;
  }
  function orderSkill(side,u,target,id){
    if(CoriumEnergy.enabled()&&id!=='C09')return false;
    if(!valid(side,u,target,id,true))return false;
    const s=skillFor(u,id),cmd='skill/'+s.id;
    if(u.order?.kind==='guard')cancelCommand(u,'guard');
    (u.skillTargets??={})[cmd]=s.target==='area'||s.target==='tile'?tilePosition(target):target;
    recordCommand(u,cmd);revalidateWithdrawal(u);u.mode=null;u.targetSkillId=null;return true;
  }
  function release(side,unit,target,s,hits){
    const departure=tilePosition(unit);
    const startCell=cellKey(unit);
    s.apply(unit,target,hits);
    if(cellKey(unit)!==startCell&&(s.effect==='backstep'||['dash','evade','swap','breakthrough','heist'].includes(s.effect)))
      followAfterSkill(unit);
    if(CoriumEnergy.enabled())CoriumEnergy.released(unit,s,target,departure);
    if(!CoriumEnergy.enabled()||s.id==='C09')state.cooldowns[key(unit)+'/'+s.id]={round:state.round+s.cooldownRounds,start:phaseClock()};
    emit('skill',unit,{target});
  }
function isAutomatic(id){return id==='C09'||id==='C01'||id==='FA03'||id==='FB04'||id==='SA01'}
function evadeTarget(u){
  if(!u?.live||state.phase!=='action')return null;
  const cells=SeasonActives.evasionCells(u).filter(p=>valid(u.side,u,p,'C09'));
  if(!cells.length)return null;
  // Troopers attack other troopers only. Their bodies still occupy cells.
  const foes=state.captains.filter(v=>v.live&&v.side!==u.side&&!inHomeBerth(v))
    .map(v=>({v,range:stat(v,'rng')}));
  let best=null,margin=-Infinity,risk=Infinity;
  for(const p of cells){
    let gap=8,exposed=false;
    for(const {v,range} of foes){
      // Ignore the departing unit as a screen, including on sniper rays.
      if(basicAttackInRange(v,p,range)&&basicAttackSight(v,p,false,null,v,u)){
        exposed=true;break;
      }
      gap=Math.min(gap,attackDistance(v,p)-range);
    }
    if(exposed)continue;
    const danger=SeasonActives.evadeDanger(u,p,[]);
    if(danger<risk||danger===risk&&gap>margin){best=p;risk=danger;margin=gap}
  }
  // The caller elected to spend the skill. If every exit is exposed,
  // sample the full legal set exactly once using the match's own RNG.
  return best||cells[Math.floor(Math.random()*cells.length)];
}
function drainValue(u,v,raw,hp){
  const strength=k=>SeasonActives.current(v,k)?.strength||0;
  const armor=v.id?defenseOnHit(v):Math.min(.6,state.upgrades[v.side][0]*.02);
  const power=raw*(1-armor)*(v.id?1:state.economy.trooperCombat.eliteDamageTakenPercent/100);
  let loss=impact(u,v,power,null,true);
  if(v.id&&berthProtection(v))loss*=.5;
  loss*=1+strength('mark');
  loss*=1-strength('cover');
  return recoveryAmount(u,Math.max(0,Math.min(hp,loss-strength('shield')))*.5);
}
function quickTarget(u,id){
  if(!u?.live||state.phase!=='action'||!isAutomatic(id))return null;
  if(id==='C09')return evadeTarget(u);
  const skill=skillFor(u,id);
  if(!skill||!['READY','TARGETING'].includes(status(u,id).name))return null;
  const power=stat(u,'atk')*skill.power;
  let pick=null,top=-1,least=Infinity;
  for(const v of [...state.captains,...state.troops]){
    if(!valid(u.side,u,v,id))continue;
    const hp=v.id?v.curhp:v.hp;
    const rank=id==='FB04'?Math.min(power,SeasonActives.current(v,'shield')?.strength||0):
      id==='SA01'?drainValue(u,v,power,hp):id==='C01'?Number(!!v.id):
      Number(!!(SeasonActives.current(v,'bind')||SeasonActives.current(v,'mark')));
    const health=id==='FA03'?hp/Math.max(1,v.id?v.hp:v.maxhp):hp;
    if(rank>top||rank===top&&health<least){pick=v;top=rank;least=health}
  }
  return pick;
}
  function playerSkill(side,u,target,id){
    if(state?.phase==='action'&&state.left<=1e-8)return false;
    if(CoriumEnergy.enabled()&&id!=='C09')return false;
    if(state?.matchMode==='friend'&&id==='C09')return !side&&state.phase==='action'&&status(u,id).name==='READY'&&FriendField.order(u,'evade');
    if(state?.matchMode==='friend')return !side&&(FieldAbilities.isAutomatic(id)||valid(side,u,target,id,state.phase==='command'))&&FriendField.skill(u,target,id);
    if(isAutomatic(id)){
      if(side!==u?.side||state.phase!=='action')return false;
      target=quickTarget(u,id);
      if(!target)return false;
    }
    if(state.phase==='command')return orderSkill(side,u,target,id);
    if(state.phase!=='action'||!valid(side,u,target,id))return false;
    const s=skillFor(u,id),hits=[];
    if(s.effect)SeasonActives.feedback(u,target,s,'cast',true);
    release(side,u,target,s,hits);settleHits(hits);if(state.matchMode==='training-mock'&&!side)u.trainingCasts=(u.trainingCasts||0)+1;
    // Consume a later reservation for this same skill without interrupting the current move or volley.
    const command='skill/'+id,first=u.actionIndex||0,index=u.commands?.indexOf(command,first)??-1;
    if(index>=0){
      u.commands.splice(index,1);delete u.skillTargets?.[command];
      if(index===first){u.actionAt=null;u.skillStarted=false}
    }
    u.mode=null;u.targetSkillId=null;
    return true;
  }
  function flush(hits,units){
    if(!state.castQueue.length)return;
    const due=r=>r.at<=state.elapsed+1e-8&&(!units||units.includes(r.unit));
    const work=state.castQueue.filter(due).sort((a,b)=>a.at-b.at||key(a.unit).localeCompare(key(b.unit)));
    state.castQueue=state.castQueue.filter(r=>!due(r));
    for(const {side,unit,target,round,id} of work){
      if(round!==state.round||!valid(side,unit,target,id)||
         CoriumEnergy.enabled()&&!CoriumEnergy.allowed(unit,skillFor(unit,id),target)){
        const s=skillFor(unit,id);if(s?.effect)SeasonActives.row(s).failed++;globalThis.CoriumFieldUX?.struggle(state,unit,'08B');continue;
      }
      release(side,unit,target,skillFor(unit,id),hits);
    }
  }
  function definitions(kind){return Array.from(kind==='active'?skills.values():passives.values(),s=>({...s}))}
  return {isAutomatic,evadeTarget,quickTarget,definitions,hasPassive:id=>passives.has(id),list,settings,recoveryAmount,stat,defenseOnHit,emit,metric,cue,key,registerPassive,registerSkill,activeList,skillFor,impact,status,valid,canAim,retarget,orderSkill,playerSkill,request,flush};
})();

// Personal traits alter settled attacks or issue one clamped recovery at an action boundary.
// They never schedule extra attacks, consume movement or advance a cooldown.
const EliteTraits=(()=>{
  function trait(id,name,icon,description,rules){
    FieldAbilities.registerPassive({id,name,icon,scope:'personal',describe:typeof description==='function'?description:()=>description,...rules});
  }
  function attack(id,name,description,bonus,when){
    trait(id,name,'strike',description,{outgoing:(u,s,t)=>when(u,t)?1+bonus:1});
  }
  function heal(id,name,description,amount,targets){
    trait(id,name,'sprout',description,{events:{actionEnd(u){
      if(!u.live||u.lastCare?.[id]===state.round)return;
      (u.lastCare??={})[id]=state.round;
      const pool=targets(u).filter(t=>t.id?t.live&&t.curhp<t.hp:t.hp>0&&t.hp<t.maxhp);
      const fraction=t=>t.id?t.curhp/t.hp:t.hp/t.maxhp;
      pool.sort((a,b)=>fraction(a)-fraction(b)||FieldAbilities.key(a).localeCompare(FieldAbilities.key(b)));
      const t=pool[0];if(!t)return;
      const actual=FieldAbilities.recoveryAmount(t,amount);
      if(t.id)t.curhp+=actual;else if(t.members)TrooperCorps.heal(t,actual);else t.hp+=actual;globalThis.CoriumVitals?.add(state,t,actual);if(u!==t&&u.side===t.side)globalThis.CoriumFieldUX?.credit(state,u,'healed',actual);if(actual>0)t.healedAt=state.elapsed;
      FieldAbilities.cue(id,u,actual,t);
    }}});
  }
  const neighborsOf=u=>state.captains.filter(t=>t!==u&&t!==u.planningUnit&&t.side===u.side&&t.live&&attackDistance(u,t)<=1);
  const teamCrew=u=>state.troops.filter(t=>t.side===u.side&&attackDistance(t,u)<=2);
  const nearMine=u=>state.mines.some(([x,y])=>attackDistance(u,{x,y})<=1);
  trait('screen','엄호막','guard','주변 1칸 아군이 받는 피해를 12% 줄입니다 엄호막끼리는 중첩되지 않습니다',{cover:()=>.88});
  trait('brace','충격 분산','guard','1칸 이내에서 받는 피해를 15% 줄입니다',{incoming:(u,s)=>attackDistance(s,u)<=1?.85:1});
  trait('shell','원거리 장갑','guard','2칸 이상 떨어진 공격자에게 받는 피해를 22% 줄입니다',{incoming:(u,s)=>attackDistance(s,u)>=2?.78:1});
  attack('linked','교차 조준','주변 1칸에 아군 엘리트가 있으면 피해가 14% 증가합니다',.14,u=>neighborsOf(u).length>0);
  attack('drill','장갑 파쇄','기본 방어력이 28% 이상인 적 엘리트에게 피해가 24% 증가합니다',.24,(u,t)=>t.id&&t.defense>=.28);
  attack('charge','돌입 충격','이번 액션에 실제로 2칸 이상 이동한 뒤 피해가 22% 증가합니다',.22,u=>state.phase==='action'&&u.motion?.actual.length>=2);
  attack('sight','거리 보정','3칸 이상 떨어진 적에게 피해가 18% 증가합니다. 린 메이전은 2칸에서 적용됩니다',.18,(u,t)=>u.id==='U11'?attackDistance(u,t)===2:attackDistance(u,t)>=3);
  attack('cargo','화물 사냥','코리움을 운반 중인 적 트루퍼에게 피해가 38% 증가합니다',.38,(u,t)=>!t.id&&t.carry>0);
  attack('finish','틈새 포착','남은 체력이 40% 이하인 적에게 피해가 22% 증가합니다',.22,(u,t)=>(t.id?t.curhp/t.hp:t.hp/t.maxhp)<=.4);
  attack('lone','단독 습격','주변 1칸에 아군 엘리트가 없으면 피해가 16% 증가합니다',.16,u=>!neighborsOf(u).length);
  attack('mine','광맥 감응','광산 주변 1칸에서 공격하면 피해가 16% 증가합니다',.16,nearMine);
  attack('rage','역류','자신의 체력이 절반 이하일 때 피해가 28% 증가합니다',.28,u=>u.curhp<=u.hp*.5);
  heal('medic','응급 처치','액션 종료 시 주변 1칸 아군 엘리트 중 체력 비율이 가장 낮은 1기를 42 회복합니다',42,neighborsOf);
  heal('workshop','현장 정비','액션 종료 시 주변 2칸 아군 트루퍼 중 체력 비율이 가장 낮은 1기를 32 회복합니다',32,teamCrew);
  heal('root','광맥 착근',(settings,u)=>'광산 주변 1칸에서 액션을 마치면 자신의 체력을 '+30*(u?.healingReceived??1)+' 회복합니다',30,u=>nearMine(u)?[u]:[]);
  return {nearMine};
})();
