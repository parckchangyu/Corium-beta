// Role definitions share the passive registry and the match's pinned economic settings.
const RolePassives=(()=>{
  const byRole=new Map();
  function register(role,definition){
    if(byRole.has(role))throw Error('Duplicate role passive '+role);
    const passive={...definition,role,scope:'role'};
    byRole.set(role,passive);FieldAbilities.registerPassive(passive);
  }
  function settings(){return (typeof state!=='undefined'&&state?.economy?.rolePassives)||globalThis.CORIUM_RELEASE?.economy?.rolePassives||defaultTrooperEconomy().rolePassives}
  const pct=n=>Number((n*100).toFixed(2))+'%';
  const unitKey=u=>u.id?'E'+u.id+'/'+u.deployment:'T'+String(u.serial).padStart(6,'0');
  const compare=(a,b)=>unitKey(a).localeCompare(unitKey(b));
  function metric(name,amount){
    if(!state.tacticalStats)return;
    const data=state.tacticalStats.roles??={};data[name]=(data[name]||0)+amount;
  }
  function enemies(source){
    return [...state.captains,...state.troops].filter(t=>t.side!==source.side&&targetAlive(t)&&!baseImmune(t));
  }
  function nearbyTarget(source,origin,radius,exclude,fromSource,basic=false){
    return enemies(source).filter(t=>t!==exclude&&(basic?basicAttackInRange(origin,t,radius):attackDistance(origin,t)<=radius)&&lineOfSight(origin,t)&&(!fromSource||lineOfSight(source,t)))
      .sort((a,b)=>Number(!!b.id)-Number(!!a.id)||(b.carry||0)-(a.carry||0)||attackDistance(origin,a)-attackDistance(origin,b)||compare(a,b))[0];
  }
  register('수호',{id:'sacrifice',name:'희생',icon:'guard',sfx:'landing',
    describe:(_faction,_unit,values=settings())=>'인접한 아군 엘리트와 자신이 모두 공격자의 사거리와 시야 안에 있으면, 아군에게 향한 단일 기본공격 피해의 '+pct(values.sacrifice)+'를 대신 받습니다. 경계 중이면 수호 자신의 방어력을 적용합니다'});
  register('돌격',{id:'pursuit',name:'연쇄',icon:'move',sfx:'step',
    describe:()=>'자율 교전 중 기본 공격으로 적을 처치하면 다음 적에게 곧바로 남은 타격을 이어갑니다'});
  register('화력',{id:'splash',name:'확산',icon:'strike',sfx:'hit',
    describe:(_faction,_unit,values=settings())=>'직접 명중 시 대상 주변 8칸의 다른 적 하나에 해당 타격 위력의 '+pct(values.splash)+'를 가합니다'});
  register('저격',{id:'ricochet',name:'무시',icon:'ricochet',sfx:'tag',
    describe:()=>'기본 공격으로 앞을 가로막는 아군과 적군, 장애물을 넘어 목표를 맞힙니다. 중간에 있는 유닛은 피해를 받지 않습니다'});
  register('제어',{id:'suppression',name:'제압',icon:'stats',sfx:'tag',
    describe:()=>'예측 치명타를 받은 적 엘리트는 다음 액션 페이즈 동안 이동할 수 없습니다. 같은 라운드에는 중첩되지 않습니다.'});
  register('지원',{id:'aid',name:'구호',icon:'sprout',sfx:'recharge',
    describe:(_faction,_unit,values=settings())=>'액션 종료 시 인접 8칸에서 체력 비율이 가장 낮은 다른 아군 엘리트 하나에게 최대 체력의 '+pct(values.aid)+'를 회복합니다',
    events:{actionEnd(u){
      if(!u.live||u.lastAid===state.round)return;
      u.lastAid=state.round;
      const target=state.captains.filter(t=>t!==u&&t.side===u.side&&t.live&&t.curhp>0&&t.curhp<t.hp&&attackDistance(u,t)<=1)
        .sort((a,b)=>a.curhp/a.hp-b.curhp/b.hp||compare(a,b))[0];
      if(!target)return;
      const raw=target.hp*settings().aid*(target.healingReceived??1),actual=Math.min(raw,target.hp-target.curhp);
      if(actual<=0)return;
      target.curhp+=actual;globalThis.CoriumVitals?.add(state,target,actual);globalThis.CoriumFieldUX?.credit(state,u,'healed',actual);metric('aidOverheal',raw-actual);FieldAbilities.cue('aid',u,actual,target);
    }}});
  function protector(target,source){
    if(!target.id||settings().sacrifice<=0)return null;
    const reachable=source.id
      ? u=>basicAttackInRange(source,u,FieldAbilities.stat(source,'rng'))&&lineOfSight(source,u)
      : u=>trooperCanReach(source,u);
    if(!reachable(target))return null;
    return state.captains.filter(u=>u!==target&&u.live&&u.side===target.side&&u.role==='수호'&&
      !baseImmune(u)&&attackDistance(u,target)<=1&&reachable(u))
      .sort((a,b)=>b.curhp/b.hp-a.curhp/a.hp||compare(a,b))[0];
  }
  function pursuit(source){
    const old=source.pursuitMark;
    if(source.role!=='돌격'||!old||!(old.id?old.curhp<=0:old.hp<=0))return;
    const next=nearbyTarget(source,source,FieldAbilities.stat(source,'rng'),old,false,true);
    if(!next){source.attackClosed=true;return}
    source.pursuitMark=next;
    source.pursuitAim={to:tilePosition(next),occupied:true,originalId:next.id||null,originalDeployment:next.deployment};
    FieldAbilities.cue('pursuit',source,1,next);
  }
  function confirmed(hit,actual){
    if(actual<=0)return;
    const {source,target}=hit;
    if(hit.protecting){FieldAbilities.cue('sacrifice',target,actual,target,hit.protecting);metric('protectedRaw',hit.protectedRaw*actual/hit.damage)}
    if(hit.spread)FieldAbilities.cue('splash',source,actual,target);
    if(hit.bypass&&source.order&&!source.order.bypassShown){
      source.order.bypassShown=true;
      FieldAbilities.cue('ricochet',source,actual,target);
    }
    if(hit.pursuing){metric('pursuitDamage',actual);metric('pursuitHits',1)}
    if(hit.suppress&&!hit.protecting&&target.id&&target.live&&target.curhp>0&&target.suppressedRound!==state.round+1&&settings().suppression>0){
      target.suppressedRound=state.round+1;FieldAbilities.cue('suppression',source,1,target);
    }
  }
  function suppressed(u){
    const round=typeof state==='undefined'?null:state?.round;
    return Number.isInteger(round)&&(u.suppressedRound===round||u.suppressionActive===round);
  }
  function movement(u,base,sources){
    if(!suppressed(u))return base;
    if(sources&&base)sources.push({id:'suppression',delta:-base});
    return 0;
  }
  return {get:role=>byRole.get(role),byRole,settings,metric,protector,pursuit,confirmed,movement,suppressed,
    splashTarget:(u,target)=>nearbyTarget(u,target,1,target,true)};
})();
