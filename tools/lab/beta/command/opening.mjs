// Captain identity comes from the committed squad, never from a pending slot.
// The window belongs to the side so recall, losses or redeployment cannot refresh it.
export function installOpeningRules(){
  const doctrine={
    '수호':['전열 고정','경계 방어력 +7%p','defense',.07,()=>true],
    '돌격':['선봉 신호','속도 +7','spd',7,()=>true],
    '화력':['일제 사격','공격력 +5%','atk',.05,()=>true],
    '저격':['정밀 관측','사거리 2 이상 공격력 +8%','atk',.08,u=>u.rng>=2],
    '제어':['근접 봉쇄','사거리 1 속도 +11','spd',11,u=>u.rng===1],
    '지원':['의무 지원','받는 회복량 +20%','heal',.2,()=>true]
  };
  const describe=id=>{
    const spec=doctrine[unitById(id)?.role];
    return spec?{name:spec[0],text:'첫 출격부터 2라운드 · 다른 아군 엘리트 '+spec[1]}:null;
  };
  function start(u){
    if(!u.isSquadCaptain||!['campaign','arena'].includes(state.matchMode))return;
    const c=state.commanders[u.side];
    if(c.leadUntil==null){c.leadStart=state.round;c.leadUntil=state.round+1}
  }
  function active(u){
    if(!u?.id||!u.live||!state?.captains?.includes(u))return;
    const c=state.commanders?.[u.side];
    if(!c||!(c.leadStart<=state.round&&c.leadUntil>=state.round)||u.id===c.id)return;
    const spec=doctrine[unitById(c.id)?.role];
    return spec?.[4](u)?spec:null;
  }
  function bonus(u,stat,sources){
    if(!['defense','spd','atk','heal'].includes(stat))return 0;
    const spec=active(u);
    if(!spec||spec[2]!==stat)return 0;
    const delta=stat==='atk'?u.atk*spec[3]:spec[3];
    if(sources)sources.push({id:spec[0],delta});
    return delta;
  }
  function available(){
    return canManageField()&&state.winner===null&&['campaign','arena'].includes(state.matchMode)&&
      state.phase==='command'&&state.round===1&&!state.ready[0]&&!state.openingClosed&&
      state.hand.length===2&&state.library.length===3&&new Set([...state.hand,...state.library]).size===5;
  }
  function exchange(id){
    if(!available())return false;
    const index=state.hand.indexOf(id);
    if(index<0)return false;
    // The library was shuffled once with the match seed. Draw before returning
    // the token, preserve the other opening token, and do not disturb AI RNG.
    state.hand[index]=state.library.shift();state.library.push(id);
    state.openingClosed=true;
    return true;
  }
  return Object.freeze({start,describe,active,bonus,available,exchange});
}

export function battleRules(s,one){
  s=one(s,'function deployElite(side,id,t){', 'const CoriumLead=globalThis.CoriumLead=('+installOpeningRules.toString()+')();\nfunction deployElite(side,id,t){');
  s=one(s,'CaptainOrders.deployed(cp);','CaptainOrders.deployed(cp);CoriumLead.start(cp);if(side===0)state.openingClosed=true;');
  s=one(s,'const n=state.hand.length;spendCorium(0,CFG.tokenSwapCost);','state.openingClosed=true;const n=state.hand.length;spendCorium(0,CFG.tokenSwapCost);');
  s=one(s,"if(target&&changesPlannedPosition(effect))pos=target;","if(target&&changesPlannedPosition(effect))pos=effect==='heist'?SeasonActives.landing(effect,pos,target):target;");
  s=one(s,"effect==='swap'||effect==='breakthrough';","effect==='swap'||effect==='heist'||effect==='breakthrough';");
  return one(s,'t.carry=coriumMineYield(t.mine);','t.carry=coriumMineYield(t.mine);t.raided=false;');
}

export function abilityRules(s,one){
  s=one(s,'amount*(target.healingReceived??1)','amount*(target.healingReceived??1)*(1+CoriumLead.bonus(target,"heal"))');
  s=one(s,"if(s.effect==='evade'&&(planning||",`if(s.effect==='heist'&&(RolePassives.suppressed(u)||SeasonActives.current(u,'bind')))return {name:'PHASE LOCKED'};
    if(s.effect==='evade'&&(planning||`);
  return one(s,'let n=u[name]+modifier(u,name,sources);','let n=u[name]+modifier(u,name,sources)+CoriumLead.bonus(u,name,sources);');
}
