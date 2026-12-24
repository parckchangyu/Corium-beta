// Forecast the current board, never an opponent's future order. No damage
// settlement, passive cues, status writes or trap discovery during targeting.
export function forecastSkill(u,origin,t,s){
  const A=SeasonActives,F=FieldAbilities,fx=s.effect;
  const int=n=>Math.round(n);
  const health=v=>v.id?v.curhp:v.hp;
  const strength=(v,key)=>A.current(v,key)?.strength||0;
  const shield=v=>strength(v,'shield');
  const source=origin===u?u:{...u,...tilePosition(origin),planningUnit:u};
  // Evaluate ordinary modifiers on the real roster member, including the
  // commander bonus. Only Union formation needs the projected neighbors.
  function projected(v,stat){
    const body=v.planningUnit||v;
    const n=stat==='atk'?F.stat(body,stat):F.defenseOnHit(body);
    if(!n||body.faction!=='union'||!dist(body,v))return n;
    const rules=F.settings(body);
    const adjacent=state.captains.filter(c=>c!==body&&c.live&&c.side===v.side&&formationNeighbors(c,v));
    const delta=Math.min(adjacent.length*rules.perAlly,rules.maxBonus)-cooperationBonus(body);
    return stat==='atk'?n+body.atk*delta*(1+strength(body,'boost')):Math.min(1,n+body.defense*delta);
  }
  const atk=projected(source,'atk'),raw=atk*s.power;
  const follow=A.chainTarget(source,t,s);
  const chain=follow?s.chainName:'';
  const center=fx==='backstep'?source:fx==='cover'||fx==='sap'?origin:tilePosition(t);
  const area=s.radius?[...state.captains,...state.troops].map(v=>v===u?source:v).filter(v=>targetAlive(v)&&
    attackDistance(center,v)<=s.radius&&lineOfSight(center,v)):[];
  const friends=area.filter(v=>v.side===u.side);
  const enemies=area.filter(v=>v.side!==u.side&&
    (fx==='flash'?v.id:!baseImmune(v)&&(fx!=='fuse'||v.id)));
  const stolen=fx==='strip'?Math.min(raw,shield(t)):0;
  const damage=(v,multiplier=1,actor=source,power=raw)=>{
    if(baseImmune(v))return 0;
    const armor=v.id?projected(v,'defense'):Math.min(.6,state.upgrades[v.side][0]*.02);
    const base=power*multiplier*(1-armor)*(v.id?1:state.economy.trooperCombat.eliteDamageTakenPercent/100);
    let amount=F.impact(actor,v,base,null,true);
    if(v.id&&berthProtection(v))amount*=.5;
    amount*=(1+strength(v,'mark'))*(1-strength(v,'cover'));
    return Math.min(health(v),Math.max(0,amount-Math.max(0,shield(v)-stolen)));
  };
  const hpLoss=n=>'예상 피해 '+int(n);
  const links=[],go=(a,b,dual=false)=>{if(b&&dist(a,b))links.push({a,b,dual})};
  let effect='';
  switch(fx){
    case 'push':case 'pull':{
      const arrival=A.shiftCell(source,t,fx==='pull');
      go(t,arrival);
      effect=fx==='push'?'1칸 밀기':'1칸 당기기';
      if(follow){
        const moved=Object.assign(Object.create(t),tilePosition(arrival),{planningUnit:t});
        const blast=F.stat(follow.source,'atk')*follow.s.power;
        effect=hpLoss(damage(moved,1,follow.source,blast));
      }
      break;
    }
    case 'evac':go(t,A.dock(t));effect='베이스 후송';break;
    case 'swap':
      go(origin,t,true);
      effect=follow?'회복 '+int(F.recoveryAmount(t,F.stat(follow.source,'atk')*follow.s.power)):'자리 교환';
      break;
    case 'rescue':
      go(t,A.landing(fx,source,t));
      effect=(A.current(t,'bind')?'속박 해제':'1칸 구조')+' · 보호막 '+int(Math.max(raw,shield(t)));break;
    case 'heist':
      go(origin,A.landing(fx,source,t));
      effect=(t.id?hpLoss(damage(t)):'약탈 +'+t.carry)+' · 1칸 후퇴';break;
    case 'crossfire':{
      const marked=!!A.current(t,'mark');
      const other=A.spotter(source,t);
      if(other)go(other,t);
      effect=hpLoss(damage(t,marked?1.5:1))+(marked&&!chain?' · 표식 ×1.5':'');
      break;
    }
    case 'damage':effect=hpLoss(damage(t));break;
    case 'cleave':effect=hpLoss(damage(t,Succession.speed(u)?1.5:1))+' · 기동 기록';break;
    case 'strip':effect=hpLoss(damage(t))+(stolen?' · 탈취 '+int(stolen):'');break;
    case 'drain':{
      const n=damage(t);
      effect=hpLoss(n)+' · 회복 '+int(F.recoveryAmount(u,n/2));break;
    }
    case 'bloom':effect=(A.current(t,'bind')||A.current(t,'mark')?'정화 · ':'')+'회복 '+int(F.recoveryAmount(t,raw));break;
    case 'sap':{
      const group=A.patients(source,s);
      for(const v of group)go(origin,v);
      effect='내 HP −'+int(u.hp*.1)+' · 총 회복 '+int(group.reduce((n,v)=>n+F.recoveryAmount(v,raw),0));break;
    }
    case 'shield':effect='보호막 '+int(Math.max(raw,shield(u)))+' · '+s.duration+'초';break;
    case 'oath':effect='보호막 '+int(raw*(Succession.speed(t)?1.5:1))+' · 반격 1회';break;
    case 'boost':effect='공격력 +'+int(s.power*100)+'% · 이번 라운드';break;
    case 'overdrive':effect='내 HP −'+int(u.hp*.12)+' · 공격력 +'+int(s.power*100)+'%';break;
    case 'cover':effect='아군 '+friends.length+'기 · 피해 −'+int(100*s.power)+'%';break;
    case 'mark':effect='피해 +'+int(s.power*100)+'% · '+s.duration+'초';break;
    case 'bind':effect='이동 봉쇄 '+s.duration+'초';break;
    case 'relay':effect='계승 속도 +'+(F.settings(t).inherit-Succession.speed(t));break;
    case 'standard':effect='후속 기사 계승';break;
    case 'wall':effect='통행 차단 '+s.duration+'라운드';break;
    case 'snare':effect='속박 3초 · 피해 흡수';break;
    case 'trap':effect='지뢰 설치 · '+s.duration+'초';break;
    case 'grove':
      effect='아군 '+friends.length+'기 · 매초 최대 '+int(raw)+' 회복';break;
    case 'flash':effect='적 '+enemies.length+'기 · '+s.duration+'초 뒤 실명';break;
    case 'evade':case 'dash':case 'breakthrough':
      go(origin,t);
      effect=fx==='evade'?'즉시 회피':attackDistance(origin,t)+'칸 '+(fx==='dash'?'돌진':'돌파 · 계승');
      if(follow?.enemy)effect=hpLoss(damage(follow.enemy,.5,{...u,...tilePosition(t),planningUnit:u},atk));
      break;
    case 'backstep':case 'bell':case 'bomb':case 'orbital':case 'fuse':{
      if(fx==='backstep')go(origin,t);
      const n=enemies.reduce((a,v)=>a+damage(v,fx==='bell'&&!dist(center,v)?1.5:fx==='fuse'&&enemies.length===1?0.5:1),0);
      effect='적 '+enemies.length+'기 · '+hpLoss(n);
      if(fx==='fuse'&&enemies.length===1)effect='단독 · '+hpLoss(n);
      break;
    }
    default:effect=s.brief||s.name;
  }
  const extra=fx==='crossfire'?follow:follow?.enemy;
  return {effect,links,chain,center,extra};
}
