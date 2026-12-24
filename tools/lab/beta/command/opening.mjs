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
  return Object.freeze({start,describe,active,bonus});
}

function handPrice(side=0){
  return state.handExchanges?.[side]?CFG.tokenSwapCost:0;
}
function handEligible(side=0){
  const hand=side?state.enemyHand:state.hand,pile=side?state.enemyLibrary:state.library;
  return canManageField()&&state.winner===null&&!(state.phase==='command'&&state.ready[side])&&
    hand.length>=2&&pile.length>0&&state.corium[side]>=handPrice(side);
}
function swapFullHand(side,random=Math.random){
  if(!handEligible(side))return false;
  const cards=side?state.enemyHand:state.hand,pile=side?state.enemyLibrary:state.library;
  const price=handPrice(side),old=cards.splice(0);
  // Deal reserves first. The initial two are always different. A later
  // three-card hand can outnumber the remaining reserves, so refill only
  // the missing slots from the returned tokens. Preserve card identity.
  shuffle(pile,random);
  cards.push(...pile.splice(0,old.length));
  shuffle(old,random);
  const missing=old.length-cards.length;
  if(missing)cards.push(...old.splice(0,missing));
  pile.push(...old);
  spendCorium(side,price);
  state.handExchanges[side]++;
  return true;
}

export function battleRules(s,one){
  s=one(s,'function deployElite(side,id,t){', 'const CoriumLead=globalThis.CoriumLead=('+installOpeningRules.toString()+')();\nfunction deployElite(side,id,t){');
  s=one(s,'CaptainOrders.deployed(cp);','CaptainOrders.deployed(cp);CoriumLead.start(cp);');
  s=one(s,'state.coriumSpent=[0,0];','state.coriumSpent=[0,0];state.handExchanges=[0,0];');
  s=one(s,'function shuffleFieldHand(){',[handPrice,handEligible,swapFullHand].map(fn=>fn.toString()).join('\n')+'\nfunction shuffleFieldHand(){');
  s=one(s,`  if(state.corium[0]<CFG.tokenSwapCost){rejectAction('코리움 부족');return false}
  const n=state.hand.length;spendCorium(0,CFG.tokenSwapCost);
  state.library.push(...state.hand);state.hand=[];shuffle(state.library);
  for(let i=0;i<n;i++)draw(0);`,`  if(!swapFullHand(0)){
    if(state.corium[0]<handPrice())rejectAction('코리움 부족');
    return false;
  }`);
  // The AI uses its free redraw only when neither opening card is affordable.
  s=one(s,'  if(campaignSeat(side))return campaignOrders(interdict);',`  if(state.round===1&&state.phase==='command'&&!handPrice(side)&&handEligible(side)&&
     !(side?state.enemyHand:state.hand).some(id=>deployCost(side,id)<=state.corium[side]))swapFullHand(side);
  if(campaignSeat(side))return campaignOrders(interdict);`);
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
