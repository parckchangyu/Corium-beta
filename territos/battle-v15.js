function roundEliteCost(amount){
  return amount>0?Math.max(5,5*Math.round(amount/5)):0;
}
// Previously saved LAB snapshots may contain off-grid costs. Menus and battle share this roster.
for(const unit of UNITS)unit.cost=roundEliteCost(unit.cost);
FactionRegistry.validate();
const $=id=>document.getElementById(id); const c=$('stage');
const BATTLE_STEP=.05;
// The player may collapse the planning clock, never the simulation. Replay
// the same 50 ms steps (including delivery, combat and victory arbitration).
const SKILL_RESPONSE_SECONDS=3;
// Choose from the published assignments without changing the rules shared by the demos.
const EnergyRoster=Object.freeze({
  skill(u){
    const ids=u?.activeSkills||[];
    return ids.find(id=>id==='P'+u?.id)||ids.find(id=>id.startsWith('F')||id.startsWith('S'))||
      ids.find(id=>id.startsWith('C')&&id!=='C09')||'';
  }
});

;
// One shared simulation clock for local battles, both friend seats and LAB.
// A special is queued like any real cast. Only a successful release spends its charge.
const CoriumEnergy=(()=>{
  const skill=EnergyRoster.skill;
  function enabled(){return !!state?.energyCombat}
  const controls={
    C01:['적중한 엘리트 0.9초 기절',.9],
    C04:['한 칸 밀린 엘리트 0.65초 기절',.65],
    FB01:['끌려온 엘리트 0.45초 기절',.45],
    SM02:['중심 칸 엘리트 1.2초 기절',1.2],
    SU01:['포격 중심 칸 엘리트 0.8초 기절',.8],
    FB02:['폭발 중심 칸 엘리트 0.6초 기절',.6],
    FU03:['표식 또는 기절한 적에게 위력 1.5배'],
    C05:['적 이동 또는 운반 중 속박'],
    C07:['사거리 안에서 위협을 받으면 보호막'],
    C08:['교전 중 공격력 강화']
  };
  const detail=id=>controls[id]?.[0]||'';
  const value=u=>Math.max(0,Math.min(100,u?.energy??0));
  const casting=u=>!!state?.castQueue?.some(r=>r.unit===u);
  const stunned=u=>!!u?.live&&state?.phase==='action'&&u.stunEnd>state.elapsed+1e-8;
  function stun(target,s,at){
    const seconds=s.stunSeconds||controls[s.id]?.[1];
    if(!seconds||!target?.id||!target.live||!enabled()||state.phase!=='action'||
       at&&dist(target,at)||baseImmune(target)||target.stunImmune>state.elapsed)return;
    target.stunEnd=state.elapsed+seconds;
    // A displacement or stun cannot be chained into an indefinite lock.
    target.stunImmune=target.stunEnd+1;
    target.windup=null;
    target.feedback={at:state.elapsed,text:'기절',color:'#ffe17c'};
    state.castQueue=state.castQueue.filter(r=>r.unit!==target);
  }
  function gain(u,n){
    if(!u?.live||!u.id||n<=0||casting(u))return;
    u.energy=Math.min(100,value(u)+n);
  }
  function contact(hit,loss){
    if(!enabled()||state.phase!=='action'||!(loss>0)||hit.source?.side===hit.target.side)return;
    const u=hit.source,t=hit.target;
    // Count one attack only once, even if cover shares damage with a second recipient.
    if(u?.id&&u.energyContact!==state.elapsed&&!hit.skill&&!hit.steelwing&&!hit.spread&&hit.result){
      gain(u,48/attackCount(u));u.energyContact=state.elapsed;
    }
    if(t?.id)gain(t,60*loss/Math.max(1,t.hp));
  }
  function fixed(u){return u.order?.kind==='guard'||u.order?.kind==='attack'&&!u.order.autoAdvance}
  function displaced(s){return ['dash','breakthrough','swap','heist','backstep'].includes(s.effect)}
  function canCast(u,s){
    if(!u?.live||!s||!enabled()||state.phase!=='action'||state.winner!==null||state.pause||stunned(u)||
       value(u)<100||casting(u)||u.commands?.includes('withdraw')||currentCommand(u)==='move')return false;
    if(displaced(s)&&(enabled()||fixed(u)||!u.autoMoveLeft||u.motion?.freeAimCancelled||inHomeBerth(u)))return false;
    return true;
  }
  function allowed(u,s,t){
    if(!t||!s)return false;
    // Revalidate the fixed tile on release too. A moving target cannot pull
    // a queued cast off a predicted cell or outside the guard perimeter.
    if(fixed(u)&&['area','enemy'].includes(s.target)&&!['grove','cover'].includes(s.effect)){
      const focus=u.order.kind==='guard'?findGuardTarget(u):foeAt(u,u.order.to);
      if(!focus||dist(t,focus))return false;
    }
    if(displaced(s)){
      const p=s.effect==='heist'?SeasonActives.landing(s.effect,u,t):t;
      if(dist(u,p)>u.autoMoveLeft)return false;
    }
    if(['swap','rescue','evac'].includes(s.effect)&&t!==u&&
       (t.id&&enabled()||waitingForCommand(t)||fixed(t)||t.motion?.freeAimCancelled||currentCommand(t)==='move'||t.commands?.includes('withdraw')))return false;
    return true;
  }
  function target(u,s){
    if(s.owner)return SeasonActives.candidates(u,s).find(v=>allowed(u,s,v)&&FieldAbilities.valid(u.side,u,v,s.id))||null;
    const enemies=[...state.captains,...state.troops].filter(v=>v.side!==u.side&&targetAlive(v)&&!baseImmune(v));
    const choices=s.target==='self'?[u]:s.target==='enemy'?enemies:s.target==='ally'?
      [...state.captains,...state.troops].filter(v=>v.side===u.side&&targetAlive(v)):attackCells(u,s.range);
    let best=null,top=0;
    for(const t of choices){
      if(!allowed(u,s,t)||!FieldAbilities.valid(u.side,u,t,s.id))continue;
      let rank=SeasonActives.score(u,s,t,enemies);
      if(s.effect==='relay'&&t.shotsFired&&t.autoShotsLeft>0&&t.order?.autoAdvance)rank=2;
      if(s.id==='C01')rank=(t.id?3:1)+1/(1+(t.curhp??t.hp));
      if(s.id==='FU03'&&stunned(t))rank+=4;
      if(s.id==='SA01'&&u.curhp===u.hp)rank=1;
      if(s.id==='C05'&&!SeasonActives.current(t,'bind')&&t.id&&t.locomotion)rank+=2;
      if(s.id==='FB01'&&rank>0&&SeasonActives.chainTarget(u,t,s))rank+=6;
      if(s.target==='enemy'&&rank>0&&t.id)rank+=.1;
      if(s.target==='area'&&rank>0&&foeAt(u,t)?.id&&s.effect!=='grove')rank+=.2;
      if(rank>top){top=rank;best=t}
    }
    return best;
  }
  function attempt(u,probe=false){
    const id=skill(u);
    if(!id||!enabled())return false;
    const s=FieldAbilities.skillFor(u,id);
    if(!canCast(u,s)||FieldAbilities.status(u,id).name!=='READY')return false;
    const delay=['orbital','bell','bomb','fuse','flash'].includes(s.effect)?s.duration:0;
    if(state.time+BATTLE_STEP+(s.castTime||0)+delay>state.actionDeadline+1e-8)return false;
    const t=target(u,s);
    if(!t)return false;
    if(probe)return true;
    SeasonActives.feedback(u,t,s,'cast');
    const point=s.target==='area'||s.target==='tile'?tilePosition(t):t;
    state.castQueue.push({side:u.side,unit:u,target:point,id,round:state.round,autoEnergy:true,at:state.elapsed+(s.castTime||0)});
    return true;
  }
  function step(dt){
    for(const u of state.captains){
      if(!u.live||waitingForCommand(u)||!skill(u))continue;
      if(stunned(u)){
        if(u.actionAt!=null)u.actionAt+=dt;
        if(u.nextMoveAt!=null)u.nextMoveAt+=dt;
        continue;
      }
      // Cooldown tiers retain their different cadence as charge rates.
      const slow=FieldAbilities.skillFor(u,skill(u))?.cooldownRounds>=3;
      gain(u,dt*(slow?3.6:4.8));
      if(value(u)<100||u.energyNext>state.elapsed||casting(u))continue;
      u.energyNext=state.elapsed+.2;
      attempt(u);
    }
  }
  function released(u,s,t,from){
    if(s.id==='C09'){
      state.castQueue=state.castQueue.filter(r=>r.unit!==u);
      if(dist(from,u)){u.escapeRound=state.round;u.evadedAt=state.elapsed}
      u.energyNext=state.elapsed+.4;return;
    }
    if(displaced(s))u.autoMoveLeft=Math.max(0,(u.autoMoveLeft||0)-dist(from,u));
    u.energy=0;
    u.energyPulse=['trap','snare'].includes(s.effect)?{at:state.elapsed,id:s.id}:{at:state.elapsed,id:s.id,x:t.x,y:t.y};
    if(['C01','C04','FB01'].includes(s.id))stun(t,s);
    if(state.matchMode==='training-mock'&&!u.side)u.trainingCasts=(u.trainingCasts||0)+1;
  }
  return {enabled,skill,value,casting,stunned,detail,contact,attempt,step,released,stun,allowed,gain};
})();

;
// Commanded fire always owns one coordinate. The reaction window stays open
// through the whole action; an absent enemy cannot burn a shot or bank a burst.
function tileFire305(cp,hits){
  const order=cp.order;
  if(!order||order.autoAdvance||!cp.live||cp.autoShotsLeft<=0)return;
  const aim=order.to;
  if(!aim)return;
  const impact=resolveTile(cp,order);
  // Report a change once, including after a successful shot. A vacant or
  // screened tile still waits, spending no attacks and banking no burst.
  if(impact.result==='evade'||impact.result==='blocked'){
    cp.windup=null;
    tacticalFeedback(cp,impact.result,aim,impact.target);
    return;
  }
  const ready=impact.result==='structure'||impact.target&&!baseImmune(impact.target);
  const gap=interval785(order.budget);
  const due=cp.tileNextAt??0;
  if(!ready){
    cp.windup=null;
    if(!cp.shotsFired&&state.time>=CFG.action-1e-8&&!cp.predictionExpired){
      cp.predictionExpired=true;
      if(!order.occupied)tacticalFeedback(cp,'miss',aim);
    }
    return;
  }
  if(state.time+1e-8<due){
    const at=impact.result==='graze'?impact.target:aim;
    if(due-state.time<=.18&&(!cp.windup||cp.windup.tx!==at.x||cp.windup.ty!==at.y))
      cp.windup={at:state.elapsed,duration:due-state.time,tx:at.x,ty:at.y};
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

globalThis.CoriumEnergy=CoriumEnergy;
const CFG={openingCorium:270,command:30,action:30,actionSafety:60,goal:5000,tokenSwapCost:200,carrierMaxLevel:10,roundLimit:50,recallRounds:3}; let saved={};try{saved={}}catch{}let prefFaction=saved.faction||'union',deck=Array.isArray(saved.deck)?saved.deck:SQUAD_STARTERS.union.slice(),stage=saved.stage||1,unlocked=saved.unlocked||1,sound=saved.sound??true;const unitById=id=>UNITS.find(u=>u.id===id); let save=()=>{};
const rand=(x)=>{let n=Math.sin(x*113.7+(state?.stageId??stage)*17.6)*43758.545;return n-Math.floor(n)};function blocked(x,y){return state.wallCells?.has(y*fieldSize()+x)||state.obstacles.some(p=>p[0]===x&&p[1]===y)||state.mines.some(p=>p[0]===x&&p[1]===y)};const valid=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<fieldSize()&&y>=0&&y<fieldSize()&&!blocked(x,y);const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);const border=(site)=>{
  const n=fieldSize(),out=[];
  for(let i=n/2-2;i<n/2+2;i++){
    if(site===0)out.push({x:i,y:n-1});
    if(site===1)out.push({x:n-1,y:i});
    if(site===2)out.push({x:i,y:0});
    if(site===3)out.push({x:0,y:i});
  }
  return out
};let W=0,H=0,DPR=1,scale=1,cam=defaultBattleCamera(),pointer={active:false,from:null,moved:false},state,selection=null,selectedTag=null,popup='',drawer=false,mute= !sound,last=performance.now(),particles=[],shots=[],fx=[],floaters=[],menu='stages';
let toastRevision=0,toastTimer;
function toast(message,kind='notice'){
  const el=$('toast'),revision=++toastRevision;
  if(toastTimer!=null&&typeof clearTimeout==='function')clearTimeout(toastTimer);
  if(el.dataset)el.dataset.kind=kind;
  if(el.textContent!==message)el.textContent=message;
  el.classList.add('show');
  toastTimer=setTimeout(()=>{if(revision===toastRevision){el.classList.remove('show');toastTimer=null}},kind==='error'?1850:1400);
}
function audio(kind,position=0){
  if(mute||(state?.settlingCommand&&state.phase==='command'))return;
  let spatial=position;
  if(position&&typeof position==='object'){
    spatial=0;
    if(Number.isFinite(position.x)&&Number.isFinite(position.y)){
      if(globalThis.CORIUM_SKILL_PREVIEW)spatial=globalThis.SkillDemo?.audioPosition(position)||0;
      else if(typeof TerritosWorld!=='undefined'&&W>0&&H>0&&state){
        const p=viewEnv().point(position.x,position.y);
        spatial={x:p.x,y:p.y,width:W,height:H};
      }
    }
  }
  FieldSound.play(kind,spatial,(kind==='step'&&position?.id)||kind==='field/gear'||kind==='receive/hit'?position:null);
}
function rejectAction(message){uiSound('error');toast(message,'error')}
// A live match samples one of the four opposing site assignments once.
// Explicit site pairs remain authoritative for synchronized matches and LAB replay.
function initialCarrierSites(scenario={}){
  if(scenario.sites!=null)return scenario.sites.slice();
  const home=Math.floor((scenario.siteRandom??Math.random)()*4);
  return [home,(home+2)%4];
}
function statsFor(id,side=0){
  // Growth never changes role, basic range or movement. Older duel snapshots may still carry pre-patch values.
  const base=unitById(id);
  return {...(state?.eliteStats?.[side]?.[id]??base),personalPassives:[],activeSkills:base.activeSkills.slice(),skillId:base.skillId,role:base.role,rng:base.rng,mov:base.mov,attack_type:base.attack_type};
}
// Combat ranks are scoped to this match and keyed by seat, not by deployment.
function rank785(u,level){
  u.battleLevel=level;
  u.baseHealth785??=u.hp;
  u.baseAttack785??=u.atk;
  const factor=1+.03*(level-1);
  u.hp=Math.round(u.baseHealth785*factor)*(u.ascended?3:1);
  u.atk=u.baseAttack785*factor;
}
function credit785(source,target){
  if(!CoriumEnergy.enabled()||!source.id||source.side===target.side||!source.battleLevel)return;
  const books=state.ranks785??=[{},{}],book=books[source.side];
  const level=book[source.id]??source.battleLevel;
  if(level>=10)return;
  book[source.id]=level+1;
  const missing=source.hp-source.curhp;
  rank785(source,level+1);
  if(!source.live||source.curhp<=0)return;
  source.curhp=source.hp-missing;
  source.feedback={at:state.elapsed,text:'Lv.'+(level+1)+((level%3===0)?' · 스킬 강화':''),color:'#ffe089'};
}
// Reserve all valid positions together, including exchanged cells. Never let a
// fallback take another unit's post. Only explicit steps update the post.
function holdPositions(){
  for(const u of state.captains){
    u.rejoining=false;
    delete u.post785;delete u.idlePostAt;
    u.chase786=u.windup=null;
  }
}

// Each squad is one pathing and targeting participant. Individual soldiers
// keep independent wounds, attack clocks and mining cycles inside that squad.
// No wall clock, RNG, DOM or presentation data participates in these decisions.
const TrooperCorps=globalThis.TrooperCorps=(()=>{
  const specs={
    mining:  ['채굴',35,0,0,40],
    guard:   ['수호',48,3,1,55],
    rush:    ['돌격',36,6,1,50],
    fire:    ['화력',30,5,2,55],
    control: ['제어',32,4,2,60],
    support: ['지원',28,3,2,65],
    sniper:  ['저격',25,7,3,70]
  };
  const roles=Object.freeze(Object.keys(specs));
  const labels=Object.freeze(Object.fromEntries(roles.map(r=>[r,specs[r][0]])));
  const key=u=>u.id?roles.find(r=>labels[r]===u.role):u.role;
  const capacity=[1,3,5,7];
  // Tuning is per member. All houses share one reinforcement schedule.
  const profiles={
    union:{guard:{durability:1.12},fire:{cadence:.92}},
    black_comet:{control:{cadence:.91},guard:{durability:.94}},
    astra:{support:{durability:1.10},guard:{durability:1.06},mining:{work:1.07}},
    monarch:{rush:{durability:1.06},sniper:{cadence:.92}}
  };
  const profile=(side,role)=>profiles[state.teams[side]]?.[role]||{};
  function stats(side,role,tier){
    const [label,health,attack,range,cost]=specs[role],team=state.teams[side];
    const rate=team==='union'?.90:team==='astra'?1.08:1;
    const price=n=>n==null?null:Math.round(n*rate);
    const power=[0,1,1.90,4.50][tier],size=4-tier;
    const unit=profile(side,role);
    const hp=Math.round(health*power*(unit.durability??1)),atk=Math.round(attack*power*(team==='black_comet'?1.17:1))/2;
    return {role,tier,label,range,size,hp,atk,pace:1,
      cadence:(role==='sniper'?3.4:role==='control'?2.7:2.35)*(unit.cadence??1),work:unit.work??1,
      cost:price(cost*[0,1,1.22,1.52][tier]),tierCost:[null,500,1000,null][tier]};
  }
  const eligible=t=>!t.repairing&&t.hp>0&&t.hp*2<=t.maxhp;
  const list=(side,role)=>state.troops.filter(t=>t.side===side&&t.hp>0&&t.role===role);
  function info(side,role){
    if(!roles.includes(role))return null;
    const record=state?.corps?.[side]?.[role];if(!record)return null;
    const {tier,level,targets}=record,assigned=targets.map(()=>0);
    const rows=list(side,role);let returnable=0,repairing=0;
    for(const t of rows){
      if(eligible(t))returnable++;
      if(t.repairing)repairing++;
      else if(t.mine!=null)assigned[t.mine]++;
    }
    return {...stats(side,role,tier),level,cap:capacity[level],capCost:[70,140,240,null][level],
      count:rows.length,targets:targets.slice(),assigned,returnable,repairing};
  }
  function init(){
    const set=state.mineSelection;
    state.corps=[0,1].map(side=>Object.fromEntries(roles.map(role=>[role,{
      tier:1,level:0,targets:[...set[side].map(on=>role==='mining'&&on),false]
    }])));
    for(const side of [0,1])spawn(side,'mining',true);
  }
  function members(t,stat){
    // Changing scale keeps the exact remaining health fraction of this squad.
    // Increasing the cap never changes any existing squad.
    const ratio=t.maxhp?t.hp/t.maxhp:1;
    t.tier=stat.tier;t.rng=stat.range;t.pace=stat.pace;t.cadence=stat.cadence;t.extraction=stat.work;
    t.attack_type=t.rng===1?'근접':'사격';
    t.maxhp=stat.hp*stat.size;
    const left=Math.min(t.maxhp,Math.max(1,t.maxhp*ratio));
    t.members=Array.from({length:stat.size},(_,index)=>({
      index,hp:Math.min(stat.hp,Math.max(0,left-index*stat.hp)),maxhp:stat.hp,
      atk:stat.atk,nextAt:state.elapsed+.14+index*.19,progress:0
    }));
    t.hp=left;
  }
  function spawn(side,role,opening=false){
    const stat=info(side,role);
    if(!stat||stat.count>=stat.cap||state.carrierHP[side]<=0)return false;
    const berth=border(state.site[side]).filter(p=>valid(p.x,p.y));
    if(!berth.length)return false;
    const siblings=activeTroops(side),lanes=new Set(siblings.map(t=>t.lane));
    let lane=0;while(lanes.has(lane))lane++;
    const preferred=state.corps[side][role].preferred;
    const target=role==='mining'&&individualRoutes(side)?nearestMine(side):
      stat.targets[preferred]?preferred:stat.targets.findIndex(Boolean);
    const steps=target<0?null:distances(side,target);
    const cost=p=>siblings.filter(t=>!dist(t,p)).length*3+(steps?steps[cellKey(p)]:0);
    berth.sort((a,b)=>cost(a)-cost(b));
    const p=berth[0],serial=state.spawns[side]++;
    const t={side,role,faction:state.teams[side],serial,lane,foreman:false,variant:(serial+1)%7,
      x:p.x,y:p.y,ix:p.x,iy:p.y,carry:0,progress:0,mode:'to',mine:null,move:0,hit:0,repairing:false,directive:-1};
    if(!opening){if(state.phase==='command')t.awaitLaunch=true;else t.crewSpawnAt=state.elapsed}
    members(t,stat);
    // Launch from the berth on the next simulation step, keeping normal travel time.
    if(!opening&&state.phase==='action')t.move=speed(t);
    state.troops.push(t);allocate(side,role);
    return true;
  }
  const carrier=()=>state.mines.length;
  function destinations(side,index){
    if(index===carrier())return border(state.site[1-side]);
    return state.mineFaces[index]||[];
  }
  function distances(side,index){
    const end=index===carrier()?'dock'+state.site[1-side]:'access'+index;
    return oreDistance(end,destinations(side,index));
  }
  function resetWork(t){
    t.progress=0;t.workRate=0;t.face=null;delete t.chippedAt;
    for(const m of t.members){m.progress=0;delete m.chippedAt}
    if(!t.repairing)t.mode=t.carry?'back':'to';
  }
  // The serial is scoped to its owner. Never accept a troop object, HP,
  // route or target position from a network peer.
  function canOrderSquad(side,serial,index){
    if((side!==0&&side!==1)||!Number.isSafeInteger(serial)||serial<0||
       !Number.isInteger(index)||index< -1||index>4||!canManageField()||
       !state.corps||state.winner!==null||state.carrierHP[side]<=0||
       state.phase==='command'&&state.ready[side])return false;
    const t=state.troops.find(t=>t.side===side&&t.serial===serial);
    if(!t?.members||!(t.hp>0)||t.repairing||t.directive===index)return false;
    if(index===4)return t.hp<t.maxhp;
    if(index===3)return t.role!=='mining'&&state.carrierHP[1-side]>0;
    return index===-1||!!state.mineFaces[index]?.length;
  }
  function refit(t){
    t.resumeDirective=t.directive??-1;
    t.resumeMine=t.mine;
    t.directive=4;t.repairing=true;t.mine=null;t.mode='return';t.move=0;
    resetWork(t);forgetPost(t);state.nextFrontAt=0;
  }
  function applySquad(side,serial,index){
    if(!canOrderSquad(side,serial,index))return false;
    const t=state.troops.find(t=>t.side===side&&t.serial===serial);
    state.nextFrontAt=0;
    if(index===4)refit(t);
    else{
      t.directive=index;
      if(t.role!=='mining'){
        forgetPost(t);
        t.mine=index===-1?0:index;
        t.mode='to';
      }else{
        // A loaded crew finishes its current delivery even if the next
        // destination is changed. Do not lose work on an unchanged face.
        const next=index===-1?nearestMine(side):index;
        if(t.mine!==next){t.mine=next;resetWork(t)}
      }
    }
    if(t.role==='mining')allocate(side,'mining');
    return true;
  }
  function orderSquad(side,serial,index){
    if(state?.matchMode==='friend'&&typeof FriendField!=='undefined'){
      return !side&&canOrderSquad(side,serial,index)&&FriendField.send({type:'squad',serial,index});
    }
    return applySquad(side,serial,index);
  }
  function nearestMine(side){
    const steps=mineDistancesFromDock(side),best=Math.min(...steps);
    return Number.isFinite(best)?steps.indexOf(best):null;
  }
  function individualRoutes(side){
    return !state.corps[side].mining.legacyRoutes&&
      (side===0||state.matchMode==='friend');
  }
  function allocate(side,role){
    const {targets:slots,preferred}=state.corps[side][role];
    state.nextFrontAt=0;
    if(role!=='mining'){
      // Batch new orders at the next simulation step, even during setup.
      for(const t of list(side,role))if(!t.repairing&&t.mine==null)t.mine=0;
      return;
    }
    const all=list(side,role).filter(t=>!t.repairing);
    if(individualRoutes(side)){
      // Existing squads keep their job when a sibling spawns or returns.
      for(const t of all)if(t.mine==null)t.mine=t.directive>=0?t.directive:nearestMine(side);
      const selected=state.mines.map((_,i)=>all.some(t=>t.mine===i));
      state.mineSelection[side]=selected;
      state.corps[side].mining.targets=[...selected,false];
      return;
    }
    // The economy AI and older clients can still allocate unpinned crews.
    state.mineSelection[side]=slots.slice(0,carrier()).map((on,i)=>on||all.some(t=>t.directive===i));
    const choices=slots.flatMap((on,i)=>on?[i]:[]);
    const rows=all.filter(t=>t.directive===-1);
    // Preserve work and accepted orders wherever possible. Distribute the
    // remainder to already busy objectives, then prefer the shorter route.
    const groups=choices.map(i=>({i,rows:rows.filter(t=>t.mine===i),d:distances(side,i)}));
    const idle=rows.filter(t=>!choices.includes(t.mine));
    const nearest=g=>Math.min(...rows.map(t=>g.d[cellKey(t)]<0?Infinity:g.d[cellKey(t)]));
    // If the player has selected more locations than squads, include the
    // newest objective first, even when the first squad is still in repair.
    const requested=g=>Number(groups.length>rows.length&&g.i===preferred);
    groups.sort((a,b)=>requested(b)-requested(a)||b.rows.length-a.rows.length||nearest(a)-nearest(b)||a.i-b.i);
    const free=[];
    for(const [rank,g] of groups.entries()){
      const quota=Math.floor(rows.length/groups.length)+Number(rank<rows.length%groups.length);
      g.rows.sort((a,b)=>Number(b.mode==='mining')-Number(a.mode==='mining')||
        b.progress-a.progress||g.d[cellKey(a)]-g.d[cellKey(b)]||a.serial-b.serial);
      idle.push(...g.rows.slice(quota));
      for(let n=g.rows.length;n<quota;n++)free.push(g);
    }
    for(const t of idle){
      const step=g=>g.d[cellKey(t)]<0?Infinity:g.d[cellKey(t)];
      free.sort((a,b)=>step(a)-step(b)||a.i-b.i);
      const index=free.shift()?.i??null;
      if(t.mine===index)continue;
      t.mine=index;resetWork(t);
    }
  }
  function canOrder(side,action){
    return state.phase==='command'?!state.ready[side]:state.phase==='action'&&
      ['buy','cap','tier','target','recall'].includes(action);
  }
  function apply(side,role,action,index,on){
    if(!state?.corps||!(side===0||side===1)||!roles.includes(role)||state.winner!=null||
       !canOrder(side,action)||state.pause||state.settlingCommand||state.carrierHP[side]<=0)return false;
    const record=state.corps[side][role],data=info(side,role);
    if(action==='target'){
      if(role!=='mining'||!Number.isInteger(index)||index<0||index>=carrier()||
         typeof on!=='boolean'||record.targets[index]===on)return false;
      record.legacyRoutes=true;record.targets[index]=on;
      if(on)record.preferred=index;
      else if(record.preferred===index)delete record.preferred;
      allocate(side,role);return true;
    }
    if(action==='recall'){
      const returning=list(side,role).filter(t=>eligible(t)&&t.directive===-1);
      if(!returning.length)return false;
      for(const t of returning)refit(t);
      if(role==='mining')allocate(side,role);
      // Other squads keep their current positions and accepted destinations.
      return true;
    }
    const cost=action==='buy'?data.cost:action==='tier'?data.tierCost:action==='cap'?data.capCost:null;
    if(cost==null||!(state.corium[side]>=cost))return false;
    if(action==='buy'){
      if(!spawn(side,role))return false;
    }else if(action==='cap')record.level++;
    else{
      record.tier++;
      const next=stats(side,role,record.tier);
      for(const t of list(side,role)){
        members(t,next);
        resetWork(t);
      }
    }
    spendCorium(side,cost,action==='buy'?0:3);
    return true;
  }
  function order(side,role,action,index,on){
    if(!canManageField()||!canOrder(side,action))return false;
    if(action==='target'&&role!=='mining')return false;
    if(state.matchMode==='friend'&&typeof FriendField!=='undefined')
      return !side&&FriendField.send({type:'corps',role,action,...(action==='target'?{index,on}:{})});
    return apply(side,role,action,index,on);
  }
  function missing(t){
    return t.members.reduce((total,m)=>total+(m.hp>0?m.maxhp-m.hp:0),0);
  }
  function heal(t,amount,repair=false){
    let rest=amount;
    // Treat wounds first. Rebuild empty positions only at the dock.
    for(const m of t.members){
      if(rest<=0)break;
      if(!(m.hp>0))continue;
      const n=Math.min(rest,m.maxhp-m.hp);
      m.hp+=n;rest-=n;
    }
    if(repair)for(const m of t.members){
      if(rest<=0)break;
      if(m.hp>0)continue;
      m.hp=Math.min(rest,m.maxhp);rest-=m.hp;
      m.nextAt=state.elapsed+.22*m.index;delete m.fellAt;delete m.impact;delete m.strike;
    }
    t.hp=t.members.reduce((n,m)=>n+m.hp,0);
    if(amount>rest)t.healedAt=state.elapsed;
    return amount-rest;
  }
  function hurt(t,total,source){
    if(!t.members){t.hp=Math.max(0,t.hp-total);return}
    let rest=total;
    for(const m of t.members){
      if(rest<=0)break;
      if(!m.hp)continue;
      const loss=Math.min(m.hp,rest);
      m.hp-=loss;rest-=loss;
      if(source)m.impact={at:state.elapsed,sx:source.x,sy:source.y};
      if(m.hp<=1e-8){m.hp=0;m.fellAt=state.elapsed;m.progress=0}
    }
    t.hp=t.members.reduce((n,m)=>n+m.hp,0);
  }
  function perish(u){
    u.live=u.moving=false;u.route=[];u.commands=[];u.order=u.windup=u.ultimatePlan=u.guardFocus=null;
    state.formationDirty=true;
    state.castQueue=state.castQueue.filter(c=>c.unit!==u&&c.target!==u);
    const side=u.side;
    const records=state.eliteLosses??=[[],[]];
    if(!records[side].includes(u.id))records[side].push(u.id);
    for(const pool of side?[state.enemyLibrary,state.enemyHand]:[state.library,state.hand])
      for(let i=pool.length-1;i>=0;i--)if(pool[i]===u.id)pool.splice(i,1);
    delete state.commanders?.[side]?.returns?.[u.id];
  }
  function fallen(side,id){
    return !!state.eliteLosses?.[side]?.includes(id)||
      state.captains.some(cp=>cp.side===side&&cp.id===id&&!cp.live&&cp.curhp<=0);
  }
  function recoverMiner(side){
    // Scripted lessons have fixed rosters and score the loss of a convoy.
    if(state.matchMode==='tutorial'||state.winner!=null||!(state.carrierHP[side]>0)||
       state.troops.some(t=>t.side===side&&t.role==='mining'&&t.hp>0))return false;
    // spawn uses the current tier, a fresh serial and the regular launch
    // route. Only a requested purchase goes through the spending ledger.
    return spawn(side,'mining');
  }
  function replenish(lost){
    if(lost&&!lost.size)return;
    const rolesLost=state.troops.filter(t=>t.hp<=0);
    if(!rolesLost.length)return;
    state.troops=state.troops.filter(t=>t.hp>0);
    // Resolve the entire hit/pulse batch before launching any replacements.
    for(const side of new Set(rolesLost.map(t=>t.side))){
      for(const role of new Set(rolesLost.filter(t=>t.side===side).map(t=>t.role))){
        if(role==='mining'&&recoverMiner(side))continue;
        if(roles.includes(role))allocate(side,role);
      }
    }
    countMineWorkers();
  }
  // These preferences apply to automatic targeting only. A human's fixed
  // attack, guard and pursuit keep their own coordinates and conditions.
  const priorities={
    guard:   ['rush','fire','control','guard','sniper','support','mining'],
    rush:    ['support','sniper','fire','mining','control','rush','guard'],
    fire:    ['guard','rush','fire','control','sniper','support','mining'],
    control: ['rush','guard','fire','sniper','control','support','mining'],
    support: ['rush','fire','guard','sniper','control','support','mining'],
    sniper:  ['support','sniper','fire','control','mining','rush','guard']
  };
  function rank(u,v){
    const order=priorities[key(u)],index=order?.indexOf(key(v))??-1;
    const remaining=v.id?v.curhp/v.hp:v.hp/v.maxhp;
    let score=(index<0?6:index)+(remaining||0)*.45-(v.id?.55:0);
    if(v.carry>0&&(key(u)==='rush'||key(u)==='sniper'))score-=2.55;
    if(key(u)==='guard'&&[...state.troops,...state.captains].some(a=>
      a.side===u.side&&a!==u&&targetAlive(a)&&attackDistance(a,v)<=1))score-=2.2;
    return score;
  }
  function speed(t){
    return FIELD_STEP_SECONDS*(t.slowUntil>state.elapsed?1.5:1);
  }
  function move(t,goals,field){
    const d=field[cellKey(t)];
    if(!(d>0))return;
    const nexts=neighbors(t.x,t.y).filter(p=>valid(p.x,p.y));
    const blockedBy=v=>v.side!==t.side&&targetAlive(v)&&!baseImmune(v);
    const at=p=>state.captains.some(v=>blockedBy(v)&&!dist(p,v))||
        state.troops.some(v=>v.role!=='mining'&&blockedBy(v)&&!dist(p,v));
    const combat=t.role!=='mining'&&!t.repairing;
    const traffic=combat?new Uint8Array(fieldSize()**2):null;
    if(combat){
      // Prefer a clear exit. A second squad can pass through a one-tile
      // choke. A third must find another route or hold its position.
      for(const a of state.troops)if(a!==t&&a.side===t.side&&a.hp>0&&a.role!=='mining')
        traffic[cellKey(a)]++;
      const cost=p=>Number(inHomeBerth(t,p))*6+Number(p.x===t.ix&&p.y===t.iy)*2+
        3*traffic[cellKey(p)];
      nexts.sort((a,b)=>cost(a)-cost(b)||cellKey(a)-cellKey(b));
    }
    const clear=p=>!at(p)&&(!combat||traffic[cellKey(p)]<2);
    let next=nexts.find(p=>field[cellKey(p)]===d-1&&clear(p));
    if(!next){
      const walls=new Set([...state.captains,...state.troops].filter(v=>blockedBy(v)&&v.role!=='mining').map(cellKey));
      if(combat)for(let k=0;k<traffic.length;k++)if(traffic[k]>=2)walls.add(k);
      walls.delete(cellKey(t));
      const alt=buildOreDistances(goals,walls),gap=alt[cellKey(t)];
      if(gap>0)next=nexts.find(p=>alt[cellKey(p)]===gap-1);
    }
    if(!next)return;
    if(combat&&t.directive===-1&&next.x===t.ix&&next.y===t.iy&&
       state.elapsed-t.stepAt<2.5*speed(t)){
      // Prefer an equal route. A deliberate retreat under fire is urgent.
      const alt=nexts.find(p=>p!==next&&field[cellKey(p)]===d-1&&clear(p));
      if(alt)next=alt;
      else if(!tactical.get(t)?.reposition)return;
    }
    if(t.role==='mining'&&t.mine!=null&&!t.repairing&&!t.carry&&cellKey(next)===t.face&&rivalAtFace(t,next,true))return;
    if(t.carry>0&&!t.haulStarted){t.haulStarted=true;audio('haul',t)}
    Object.assign(t,{stepAt:state.elapsed,stepDuration:speed(t),ix:t.x,iy:t.y,x:next.x,y:next.y,hit:.12});
  }
  function deposit(t){
    if(!(t.carry>0))return;
    const side=t.side,n=t.carry;
    state.deliveryCues.push({at:state.elapsed,x:t.x,y:t.y,lane:t.lane,amount:n});
    if(t.cargoOrigin===0)state.richDeposits[side]+=n;
    if(state.missionStats&&!side&&Number.isInteger(t.cargoOrigin))state.missionStats.origins.add(t.cargoOrigin);
    if(state.tacticalStats){
      const row=state.tacticalStats.sides[side];row.arrivals++;
      if(t.cargoOrigin===0)row.central+=n;
    }
    state.deposits[side]+=n;state.corium[side]+=n;t.unloadedAt=state.elapsed;
    globalThis.CoriumFieldUX?.delivered(state,t);
    if(state.corium[side]>=CFG.goal&&state.corium[side]-n<CFG.goal)t.goalAt=state.elapsed;
    else audio('deposit',t);
    vfx('cash',t.x,t.y,side);t.carry=0;t.cargoOrigin=null;t.face=null;
  }
  function dig(t,dt){
    if(!miningCellAt(t)||miningBlocked(t,t)||rivalAtFace(t,t)){resetWork(t);return}
    const env=state.environment;
    const rate=t.extraction*mineTileFactor(state,t.side,t.mine,t)*(env.kind==='vein'&&env.current===t.mine?env.rules.multiplier:1);
    const live=t.members.filter(m=>m.hp>0);
    t.workRate=rate;t.progress+=dt*rate;
    let ready=0;
    for(const m of live){
      const end=5-(t.members.length-1-m.index)*.18;
      const before=m.progress;
      m.progress=Math.min(end,before+dt*rate);
      if(Math.floor((before+m.index*.19)/.86)<Math.floor((m.progress+m.index*.19)/.86)){
        m.chippedAt=t.chippedAt=state.elapsed;audio('mineHit',t);
      }
      if(m.progress+1e-8>=end)ready++;
    }
    if(ready!==live.length)return;
    const load=coriumMineYield(t.mine)*[0,3,4,5][t.tier];
    t.carry=Math.round(load*ready/t.members.length);t.raided=false;
    if(state.missionStats&&!t.side&&env.kind==='vein'&&t.mine===env.current)state.missionStats.resonance.add(t.mine);
    if(state.tacticalStats){const a=state.tacticalStats.sides[t.side];a.loads++;a.mined+=t.carry}
    t.cargoOrigin=t.mine;resetWork(t);t.face=cellKey(t);t.loadedAt=state.elapsed;t.haulStarted=false;
    audio('pickup',t);vfx('mine',t.x,t.y,t.side);
  }
  function repair(t,dt){
    const n=heal(t,dt*t.maxhp/8,true);
    if(t.hp>=t.maxhp-1e-8){
      for(const m of t.members)m.hp=m.maxhp;
      t.hp=t.maxhp;
      t.repairing=false;t.mode='to';t.move=0;
      t.directive=t.resumeDirective??-1;t.mine=t.resumeMine??null;
      delete t.resumeDirective;delete t.resumeMine;
      resetWork(t);
      allocate(t.side,t.role);
    }
    return n;
  }
  function recordStrike(t,m,v){
    m.strike={at:state.elapsed,x:t.x,y:t.y,sx:t.x,sy:t.y,tx:v.x,ty:v.y,duration:t.rng===1?.31:.22,melee:t.rng===1};
  }
  function queue(t,v,raw,hits,extra={}){
    const hit={source:t,target:v,potential:raw,cue:t.rng===1?'slash':'rifle',corps:true,...extra};
    const armor=v.id?FieldAbilities.defenseOnHit(v):v.role==='guard'?.18:0;
    hit.damage=FieldAbilities.impact(t,v,raw*(1-armor),hit);
    hits.push(hit);
  }
  function canReach(t,v){
    return basicAttackInRange(t,v,t.rng)&&(t.role==='sniper'||lineOfSight(t,v,false,null,t,v));
  }
  function fire(t,target,m,hits,hull){
    recordStrike(t,m,target);
    const team=state.teams[t.side];
    const formation=team==='union'&&state.troops.some(v=>v!==t&&v.side===t.side&&v.hp>0&&attackDistance(t,v)<=1);
    const power=m.atk*(formation?1.1:1);
    if(hull){
      animateStrike(t,{...target},false,target);audio(weaponCue(t,'rifle'),t);
      damageCarrier(t,1-t.side,power);
      return;
    }
    queue(t,target,power,hits,{bypass:t.role==='sniper'&&!lineOfSight(t,target,false,null,t,target)});
    if(t.role==='fire'){
      const other=state.troops.find(v=>v!==target&&v.hp>0&&v.side!==t.side&&!baseImmune(v)&&
        attackDistance(v,target)<=1&&canReach(t,v));
      if(other)queue(t,other,power*.2,hits);
    }
  }
  // Contact reports for the current formation only.
  // Weak keys keep observations out of the opposing seat and replays.
  const tactical=new WeakMap();
  const vision={guard:4,rush:4,fire:3,control:4,sniper:5,support:3,mining:2};
  function observed(a,v){
    const r=a.id?Math.max(3,a.rng||1):vision[a.role]||3;
    return attackDistance(a,v)<=r&&lineOfSight(a,v,false,null,a,v);
  }
  function triage(a){
    const wound=missing(a);
    if(!wound)return 0;
    // Weight living members' most serious wound, rather than counting
    // the absent as patients or ranking by a heavy squad's max health.
    let critical=0;
    for(const m of a.members)if(m.hp>0)critical=Math.max(critical,1-m.hp/m.maxhp);
    return critical*8+Math.min(1,wound/a.maxhp)*3+
      (a.carry>0?1.5:0)+(a.hp/a.maxhp<.4?2:0);
  }
  function assist(t,m){
    let patient=null,loss=0;
    for(const a of state.troops){
      if(a.side!==t.side||a===t||a.hp<=0||a.repairing||!a.members||!canReach(t,a))continue;
      const n=triage(a);
      if(n>loss){patient=a;loss=n}
    }
    if(!patient)return false;
    const n=heal(patient,m.atk*(state.teams[t.side]==='astra'?1.35:1));
    if(!n)return false;
    recordStrike(t,m,patient);globalThis.CoriumVitals?.add(state,patient,n);
    FieldAbilities.cue('aid',patient,n,t);
    return true;
  }
  function hullAim(t,side){
    const site=dockedSite(state,side);
    if(t.role==='mining'||t.mine!==carrier()||!t.hp||site==null||side===t.side)return null;
    return hullCells[site].find(p=>basicAttackInRange(t,p,t.rng)&&
      (t.role==='sniper'||lineOfSight(t,p,false,null,t,null,true)));
  }
  function engage(t,hits){
    if(t.mine==null)return false;
    let best=null,value=Infinity;
    for(const enemies of state.phase==='action'?[state.captains,state.troops]:[state.troops]){
      for(const v of enemies){
        if(v.side===t.side||!targetAlive(v)||baseImmune(v)||!canReach(t,v))continue;
        const report=tactical.get(t);
        if(t.role==='sniper'&&!lineOfSight(t,v,false,null,t,v)&&
           (!report?.contacts.has(v)||report.contacts.get(v)!==cellKey(v)))continue;
        const assigned=t.duty==='intercept'&&t.focusKey===focusId(v);
        const lane=attackDistance(t,v),hp=v.id?v.curhp:v.hp;
        let inbound=0;
        for(const h of hits)if(h.target===v&&h.source?.side===t.side)inbound+=h.damage||0;
        const pressure=report?.pressure.get(v)||0;
        // Avoid overkill and leave the screen to intercept, but engage a
        // nearby threat immediately even before the next formation update.
        let score=rank(t,v)+lane*.24-(assigned?2:0)+(inbound>=hp?32:0);
        if(pressure>=2&&t.role!=='rush')score-=1.7;
        if(t.role==='control'&&v.role==='rush')score-=1.2;
        if(t.role==='sniper'&&lane>1)score-=1;
        if(t.role==='fire'&&report?.clusters.has(v))score-=2;
        if(t.directive===-1&&hp-inbound>0&&hp-inbound<=t.members[0].atk)score-=1.1;
        if(score<value){best=v;value=score}
      }
    }
    const raid=t.directive===-1&&t.duty==='push'&&t.role==='rush'&&t.hp>=t.maxhp*.4;
    const aim=(!best||t.directive===3||raid)&&hullAim(t,1-t.side);
    if(aim)best=null;
    let busy=!!(best||aim);
    const interval=t.cadence;
    // Stagger the first salvo and keep each surviving soldier's cadence
    // independent. Long marches do not build up an instant burst.
    if(!t.engaged){
      for(const m of t.members)m.nextAt=Math.max(m.nextAt,state.elapsed+m.index*.17);
    }
    for(const m of t.members){
      if(m.hp<=0||m.nextAt>state.elapsed+1e-8)continue;
      if(t.role==='support'&&!(aim&&t.directive===3)&&assist(t,m))busy=true;
      else if(best||aim)fire(t,best||aim,m,hits,!!aim);
      else continue;
      m.nextAt=state.elapsed+interval;
    }
    t.engaged=busy;
    return busy;
  }
  // One commander's view per side. Read current public positions only: no
  // enemy orders, hidden route bits, random choices or real-time timers.
  const focusId=v=>v.id?'e'+v.deployment:'t'+v.serial;
  const postCell=k=>({x:k%fieldSize(),y:Math.floor(k/fieldSize())});
  const postField=p=>oreDistance('post'+cellKey(p),[p]);
  function forgetPost(t){
    delete t.post;delete t.duty;delete t.focusKey;tactical.delete(t);
    t.engaged=false;t.scanAt=0;
  }
  function plan(){
    if(!state?.corps)return;
    state.nextFrontAt=state.elapsed+.5;
    state.frontPhase=state.phase;
    const scene=[...state.troops,...state.captains].filter(targetAlive);
    for(const side of [0,1])line(side,scene);
  }
  function line(side,scene){
    const friends=scene.filter(v=>v.side===side&&!v.repairing&&v.returnedRound!==state.round);
    const troops=friends.filter(v=>v.members&&v.role!=='mining');
    if(!troops.length)return;
    const allies=friends.filter(v=>(v.id||v.role==='mining')&&!inHomeBerth(v));
    const home=border(state.site[side]);
    const own=oreDistance('dock'+state.site[side],home),foe=distances(side,carrier());
    const tasks=[],open=new Set(troops.filter(t=>t.directive===-1)),count=open.size;
    const add=(priority,duty,v=null)=>tasks.push({priority,duty,v,index:tasks.length});
    // Scouts share only observed coordinates. No projected path, selected
    // destination, or knowledge of a hidden unit can influence these posts.
    const enemies=scene.filter(v=>v.side!==side&&!baseImmune(v)&&(!v.id||state.phase==='action')&&
      (friends.some(a=>observed(a,v))||home.some(p=>attackDistance(p,v)<=3&&lineOfSight(p,v,false,null,null,v))));
    const contacts=new Map(enemies.map(v=>[v,cellKey(v)]));
    const pressure=new Map(),clusters=new Set(),alarm=new Map();
    const cells=[],occupied=new Set([...friends,...enemies].map(cellKey));
    const risk=new Uint16Array(fieldSize()**2);
    for(const v of enemies){
      const miner=v.role==='mining',r=v.rng||1;
      const hull=!miner&&home.some(p=>attackDistance(v,p)<=r);
      const contact=troops.some(t=>attackDistance(t,v)<=t.rng);
      let danger=hull?3:0;
      if(!miner){
        for(const a of allies){
          const d=attackDistance(a,v);
          if(d>r+1)continue;
          const urgency=d<=r?3:2;
          danger=Math.max(danger,urgency);
          if(!alarm.has(a)||d<attackDistance(a,alarm.get(a)))alarm.set(a,v);
        }
        // Shared influence map: avoid a melee rush or overlapping weapons.
        // Bound work to weapon reach rather than rescanning for every bid.
        for(let y=Math.max(0,v.y-r-1);y<=Math.min(fieldSize()-1,v.y+r+1);y++)
          for(let x=Math.max(0,v.x-r-1);x<=Math.min(fieldSize()-1,v.x+r+1);x++){
            const p={x,y},d=attackDistance(p,v);
            if(d<=r&&!basicAttackInRange(v,p,r))continue;
            risk[cellKey(p)]+=d<=1?5:d<=r?3:1;
          }
      }
      if(enemies.some(w=>w!==v&&attackDistance(w,v)<=1))clusters.add(v);
      pressure.set(v,danger);
      const forward=own[cellKey(v)]<=foe[cellKey(v)]+1;
      add(hull?121:danger===3?111:danger?98:contact?79:miner?v.carry?64:49:forward?69:57,'intercept',v);
      if(danger===3&&count>=5)add(73,'intercept',v);
    }
    for(const a of allies){
      // A threatened miner and an exposed commander may each have an escort.
      add(alarm.has(a)?88:a.carry?78:a.id?67:63,'escort',a);
    }
    for(const a of friends)if(a.members&&!inHomeBerth(a)){
      const need=triage(a);
      if(need)add(76+need*3,'aid',a);
    }
    const pushes=Math.max(1,Math.ceil(count/4));
    for(let i=0;i<pushes;i++)add(i?41:count>=3?66:53,'push');
    tasks.sort((a,b)=>b.priority-a.priority||a.index-b.index);

    const protectedCells=new Set([...state.mineFaces.flat(),...allies].map(cellKey));
    const hostile=new Set(enemies.map(cellKey));
    const reserved=new Set(),density=new Uint8Array(fieldSize()**2);
    for(let k=0;k<density.length;k++){
      const p=postCell(k);
      if(own[k]<1||foe[k]<0||!valid(p.x,p.y))continue;
      cells.push({...p,k});
    }
    const intercepts=[],covered=new Set();
    function assign(t,duty,v){
      const origin=cellKey(t),reach=postField(t),melee=t.rng===1;
      const auto=t.directive===-1,prior=tactical.get(t);
      const focus=v?focusId(v):null,same=t.duty===duty&&t.focusKey===focus;
      const danger=risk[origin]>=5;
      const flank=t.role==='rush'&&(duty==='push'||duty==='intercept');
      const file=state.site[side]%2?'y':'x';
      const wing=t[file]<(fieldSize()-1)*.5?-1:1;
      const cover=alarm.get(v);
      const room=t.role==='sniper'?1.1:t.role==='support'?1.2:t.role==='fire'?.85:.62;
      let best=null,cost=Infinity;
      for(const p of cells){
        const k=p.k;
        if(reach[k]<0)continue;
        // Use distinct cells and leave mine faces open whenever possible.
        let n=(reserved.has(k)?180:0)+(hostile.has(k)?90:0)+
          (protectedCells.has(k)?8:0)+(occupied.has(k)&&origin!==k?1.5:0)+
          (t.post===k?-1.8:0)+reach[k]*.42;
        const depth=own[k]-foe[k];
        if(auto){
          if(same&&t.post===k)n-=2.2;
          if(k===origin&&(!danger||melee))n-=2.1;
          if(p.x===t.ix&&p.y===t.iy&&state.elapsed-t.stepAt<1.7*speed(t))n+=2;
          if(!melee)n+=Math.min(12,risk[k])*room;
          else if(t.role==='guard')n+=Math.max(0,risk[k]-7)*.32;
          if(flank){
            // Rush squads approach on their nearer wing. A second runner
            // reserves a different lane without changing a manual assault.
            const lateral=p[file]-(v?v[file]:(fieldSize()-1)*.5);
            n+=Math.max(0,1-wing*lateral)*1.25+density[k]*.9;
          }
        }
        if(duty==='protect'){
          const gap=distances(side,t.directive)[k];
          if(gap<0)continue;
          // Defend access to the deposit from adjacent clear ground.
          // Leave all work faces unobstructed, including the centre pair.
          n+=Math.abs(gap-(melee?1:2))*7+density[k]*1.3;
          if(!gap)n+=28;
        }else if(duty==='front'){
          // A band across the actual traversable routes. Melee holds the
          // forward edge while ranged units cover it from one row back.
          n+=Math.abs(depth-(melee?1:-2))*1.8+density[k]*3.4;
        }else if(duty==='push'){
          const gun=melee?0:t.rng-1;
          n+=Math.abs(foe[k]-gun)*4+density[k]*1.3;
          if(foe[k]<=gun&&!hullCells[state.site[1-side]].some(q=>
            basicAttackInRange(p,q,t.rng)&&(t.role==='sniper'||lineOfSight(p,q,false,null,t,null,true))))n+=12;
        }else{
          const d=attackDistance(p,v),escort=duty==='escort';
          const range=escort?1:t.rng;
          n+=Math.abs(d-range)*3+density[k]*.9;
          if(!d)n+=22;
          if(!escort&&(!basicAttackInRange(p,v,range)||
            (t.role!=='sniper'&&!lineOfSight(p,v,false,null,t,v))))n+=20;
          if(escort){
            n+=(melee?-1:1)*depth*.55;
            if(cover&&t.role==='guard')n+=attackDistance(p,cover)*2.4;
          }
          if(auto&&duty==='intercept'&&!melee&&d<t.rng)n+=(t.rng-d)*3;
          if(auto&&duty==='aid')n+=Math.max(0,depth)*.45;
          if(t.directive>=0&&t.directive<3){
            const gap=distances(side,t.directive)[k];
            if(gap<0)continue;
            n+=Math.max(0,gap-2)*9;
          }
        }
        if(n<cost){best=p;cost=n}
      }
      if(!best)return;
      tactical.set(t,{contacts,clusters,pressure,
        since:same&&prior?prior.since:state.elapsed,
        reposition:auto&&!melee&&danger&&risk[best.k]+2<risk[origin]});
      open.delete(t);
      reserved.add(best.k);
      for(const p of cells)if(attackDistance(best,p)<=1)density[p.k]++;
      t.post=best.k;t.duty=duty;t.focusKey=v?focusId(v):null;
      // Preserve the legacy numeric sector for the map and carrier checks.
      let sector=0;
      if(duty==='push')sector=carrier();
      else for(let i=1;i<carrier();i++)
        if(distances(side,i)[best.k]<distances(side,sector)[best.k])sector=i;
      t.mine=t.directive>=0?t.directive:sector;
      if(v&&duty==='intercept'){
        intercepts.push(v);
        for(const a of allies)if(attackDistance(a,v)<=2)covered.add(a);
      }
    }
    // Give explicit assignments first choice of posts. The regular
    // planner fills uncovered tasks with the remaining autonomous squads.
    for(const t of troops){
      if(t.directive===3)assign(t,'push',null);
      else if(t.directive>=0&&t.directive<3){
        const faces=state.mineFaces[t.directive];
        let threat=null,score=Infinity;
        for(const v of enemies){
          const gap=Math.min(...faces.map(p=>attackDistance(p,v)));
          if(gap>2)continue;
          const n=gap*3+rank(t,v)+attackDistance(t,v)*.25;
          if(n<score){threat=v;score=n}
        }
        assign(t,threat?'intercept':'protect',threat);
      }
    }
    const escortLimit=Math.max(1,Math.ceil(count/3));
    let escorts=0,raids=0;
    const patrolLimit=Math.max(1,Math.floor(count/3));
    // Preserve a usable assignment until a genuine change in the fight.
    // Relieve a damaged runner, but let a healthy one finish the flank.
    const emergency=tasks.some(job=>job.priority>=110);
    let assault=0;
    for(const t of [...open]){
      const last=tactical.get(t);
      if(!last)continue;
      const age=state.elapsed-last.since;
      if(t.duty==='push'&&t.role==='rush'&&t.hp>=t.maxhp*.4&&
         (!emergency||count>=4)&&assault<pushes){
        assign(t,'push',null);assault++;continue;
      }
      const unit=t.duty==='intercept'?enemies.find(v=>focusId(v)===t.focusKey):
        t.duty==='aid'||t.duty==='escort'?friends.find(v=>focusId(v)===t.focusKey):null;
      if(!unit)continue;
      if(t.duty==='intercept'&&(age<1.65||canReach(t,unit)||pressure.get(unit)>=2)){
        assign(t,'intercept',unit);
      }else if(t.duty==='aid'&&missing(unit)>0&&(age<2||canReach(t,unit))){
        assign(t,'aid',unit);
      }else if(t.duty==='escort'&&!inHomeBerth(unit)&&escorts<escortLimit&&
        (alarm.has(unit)||!emergency&&age<2.4)){
        assign(t,'escort',unit);covered.add(unit);escorts++;
      }
    }
    for(const {duty,v,priority} of tasks){
      if(duty==='push'&&assault>=pushes)continue;
      if(duty==='aid'&&troops.some(t=>!open.has(t)&&t.duty==='aid'&&t.focusKey===focusId(v)))continue;
      if(!open.size)break;
      if(duty==='escort'&&(escorts>=escortLimit||covered.has(v)&&count<5))continue;
      if(duty==='intercept'&&priority<60&&raids>=patrolLimit)continue;
      if(duty==='push'&&count>=3&&open.size===1&&intercepts.length>1)continue;
      if(duty==='intercept'){
        // Adjacent raiders are one skirmish, even if each is a viable mark.
        if(intercepts.filter(a=>!dist(a,v)).length>=(count>=5&&pressure.get(v)===3?2:1))continue;
        if(intercepts.filter(a=>attackDistance(a,v)<=1).length>=Math.ceil(count/2))continue;
      }
      const field=v?postField(v):foe;
      let best=null,cost=Infinity;
      for(const t of open){
        if(t===v||duty==='aid'&&t.role!=='support')continue;
        const d=field[cellKey(t)];
        if(d<0)continue;
        let n=Math.max(0,d-t.rng);
        const previous=tactical.get(t);
        if(t.duty===duty&&t.focusKey===(v?focusId(v):null))n-=3.5;
        else if(previous&&state.elapsed-previous.since<1.65&&priority<95)n+=3;
        if(duty!=='aid'&&t.role==='support'&&count>1)n+=3;
        if(duty==='push'&&t.hp<t.maxhp*.4)n+=6;
        if(duty==='escort'){
          if(t.role==='guard')n-=4;
          if(t.role==='rush')n+=4;
        }else if(duty==='push'){
          if(t.role==='rush')n-=5;
          if(t.role==='support'||t.role==='guard')n+=3;
        }else if(duty==='intercept'){
          if(t.role==='support'&&count>1)n+=3;
          if(priority>=95&&t.role==='guard')n-=6;
          if(v.role==='rush'&&t.role==='control')n-=3;
          if(clusters.has(v)&&t.role==='fire')n-=2;
          if(t.role==='sniper'&&(v.role==='support'||v.role==='fire'))n-=2;
          if(priority<60&&t.role==='rush')n-=4;
          if(v.role==='mining'&&(t.role==='rush'||t.role==='sniper'))n-=3;
          if(canReach(t,v))n-=4;
        }
        if(n<cost){best=t;cost=n}
      }
      if(!best)continue;
      if(duty==='escort'){
        if(best.role==='rush'&&count===1)continue;
        escorts++;
      }
      assign(best,duty,v);if(duty==='push')assault++;
      if(duty==='intercept'&&priority<60)raids++;
    }
    for(const t of [...open])assign(t,'front',null);
  }
  function step(t,dt,hits){
    if(!(t.hp>0)||t.returnedRound===state.round)return;
    if(t.repairing&&berthProtection(t)){
      deposit(t);t.mode='repair';repair(t,dt);return;
    }
    if(t.repairing)t.mode='return';
    const back=t.repairing||t.carry>0||t.mode==='back';
    if(!back&&t.role!=='mining'&&(state.frontPhase!==state.phase||!(state.nextFrontAt>state.elapsed)||t.post==null))plan();
    if(!back&&t.mine==null)return;
    if(!back&&t.mode==='mining'){dig(t,dt);return}
    const combat=t.role!=='mining'&&!back;
    if(combat){
      if((t.scanAt??0)<=state.elapsed){
        t.scanAt=state.elapsed+.095;
        const busy=engage(t,hits);
        t.mode=busy?'combat':'to';
      }
      if(t.mode==='combat'){
        // Leave a shared tile even while trading blows. Keep moving to
        // cover the assigned ally instead of being pinned by a decoy.
        const outOfPlace=t.post!=null&&t.post!==cellKey(t);
        const stacked=outOfPlace&&state.troops.some(a=>a.side===t.side&&a.hp>0&&
          !dist(a,t)&&a!==t&&(a.role==='mining'||a.serial<t.serial||a.post===cellKey(t)));
        const relief=outOfPlace&&(t.duty==='escort'||t.duty==='aid'||t.duty==='intercept')&&
          attackDistance(t,postCell(t.post))>2;
        const directed=outOfPlace&&t.directive>=0&&
          (t.directive!==3||!hullAim(t,1-t.side));
        // A ranged unit may back away while firing. Do not pull a
        // manual defender off its point or break an active hull attack.
        const reposition=outOfPlace&&t.directive===-1&&tactical.get(t)?.reposition;
        const raid=outOfPlace&&t.directive===-1&&t.duty==='push'&&t.role==='rush'&&
          t.hp>=t.maxhp*.4&&!hullAim(t,1-t.side);
        if(!stacked&&!relief&&!directed&&!reposition&&!raid){t.move=0;return}
      }
    }
    if(SeasonActives.current(t,'bind'))return;
    t.move+=dt;
    if(t.move+1e-8<speed(t))return;
    t.move=Math.max(0,t.move-speed(t));
    if(back){
      const site=state.site[t.side],berths=border(site);
      if(inHomeBerth(t)){
        if(dockedSite(state,t.side)!=null){deposit(t);resetWork(t)}
      }else move(t,berths,oreDistance('dock'+site,berths));
      return;
    }
    if(combat){
      if(t.post!=null){
        const p=postCell(t.post);
        move(t,[p],postField(p));
      }
      return;
    }
    const access=mineDestination(t);
    if(!access)return;
    t.face=cellKey(access);
    if(!dist(t,access)){
      if(miningCellAt(t)&&!miningBlocked(t,t)&&!rivalAtFace(t,t))t.mode='mining';
    }else move(t,[access],oreDistance('face'+t.face,[access]));
  }
  function carrierHit(u,side){
    if(!state.corps||state.carrierHP[side]<=0||u.side===side)return;
    const orders=state.carrierReply??=[null,null];
    if(orders[side])return;
    orders[side]={at:state.elapsed+.23,site:state.site[side],
      deployment:u.id?u.deployment:null,serial:u.id?null:u.serial};
  }
  function retaliation(hits){
    if(!state.carrierReply)return;
    for(const side of [0,1]){
      const reply=state.carrierReply[side];if(!reply||reply.at>state.elapsed)continue;
      state.carrierReply[side]=null;
      if(dockedSite(state,side)!==reply.site||state.carrierHP[side]<=0)continue;
      const target=reply.deployment!=null?state.captains.find(u=>u.live&&u.deployment===reply.deployment):
        state.troops.find(t=>t.side!==side&&t.serial===reply.serial&&t.hp>0);
      if(!target||baseImmune(target)||target.side===side)continue;
      const origin=hullCells[reply.site].slice().sort((a,b)=>dist(a,target)-dist(b,target))[0];
      if(attackDistance(origin,target)>3)continue;
      const gun={...origin,side,serial:-1,variant:0,lane:0,role:'carrier',rng:3,hp:state.carrierHP[side],attack_type:'사격'};
      queue(gun,target,6,hits,{counter:true});
    }
  }
  function ai(side){
    if(!state.corps||state.matchMode==='friend'||state.ready[side])return;
    const round=state.round,enemy=1-side,step=mineDistancesFromDock(side);
    const openings=step.map((n,i)=>({i,n,risk:0,friendly:0,miners:0}));
    for(const unit of [...state.troops,...state.captains]){
      if(!targetAlive(unit)||baseImmune(unit))continue;
      for(const lane of openings){
        if(!state.mineFaces[lane.i].some(p=>attackDistance(p,unit)<=2))continue;
        if(unit.side===side)lane.friendly++;
        else{lane.risk+=unit.id?3:1;if(unit.role==='mining')lane.miners++}
      }
    }
    const value=l=>l.n+(l.i===0?-1:0)+Math.max(0,l.risk-l.friendly)*2-
      (state.environment.kind==='vein'&&state.environment.current===l.i?2:0);
    const lanes=openings.filter(l=>Number.isFinite(l.n)).sort((a,b)=>value(a)-value(b)||a.i-b.i);
    if(!lanes.length)return;
    for(const r of roles)apply(side,r,'recall');
    const bank=state.corium[side]>=CFG.goal*.74;
    let miners=info(side,'mining');
    // A resumed AI game may predate the free last-crew replacement.
    if(!miners.count)recoverMiner(side);
    else if(!bank&&miners.count<Math.min(6,2+Math.floor(round/3))){
      if(miners.cap===miners.count&&state.corium[side]>=miners.capCost+miners.cost)apply(side,'mining','cap');
      apply(side,'mining','buy');
    }
    miners=info(side,'mining');
    const home=lanes.slice(0,Math.max(1,Math.ceil(miners.count/2))).map(x=>x.i);
    const record=state.corps[side].mining,next=record.targets.map((_,i)=>home.includes(i));
    if(next.some((v,i)=>v!==record.targets[i])){
      record.targets=next;allocate(side,'mining');
    }
    if(bank||!miners.count)return;
    const team=state.teams[side],favored={union:'guard',astra:'support',black_comet:'rush',monarch:'rush'}[team];
    const choices=[...new Set([favored,'fire','guard','rush','sniper','support','control'])];
    const limit=Math.min(11,1+Math.floor(round*.75));
    const troops=activeTroops(side).length-miners.count;
    if(troops<limit){
      const candidate=choices.map(r=>info(side,r)).sort((a,b)=>a.count-b.count)[0];
      if(candidate.count===candidate.cap&&state.corium[side]>=candidate.capCost+candidate.cost)
        apply(side,candidate.role,'cap');
      apply(side,candidate.role,'buy');
    }
    if(round>5&&state.corium[side]>280&&round%2===0){
      const r=['mining',...choices].map(r=>info(side,r)).filter(a=>a.count&&a.tier<3).sort((a,b)=>a.tier-b.tier)[0];
      if(r)apply(side,r.role,'tier');
    }
  }
  return Object.freeze({roles,labels,init,info,order,apply,allocate,plan,step,rank,heal,hurt,missing,perish,fallen,replenish,ai,
    hullAim,carrierHit,retaliation,canOrderSquad,orderSquad,applySquad});
})();

function makeCaptain(id,side,x,y){let u=statsFor(id,side);
  if(CoriumEnergy.enabled()){
    const chosen=CoriumEnergy.skill(u);
    u={...u,energy:20,activeSkills:[chosen].filter(Boolean),actionCommands:['evade','pursue'],skillId:chosen};
    rank785(u,state.ranks785?.[side]?.[id]??1);
  }
  return {...u,side,x,y,deployment:(state.nextEliteSerial=(state.nextEliteSerial||0)+1),deployedAt:state?.elapsed||0,curhp:u.hp,route:[],walkIndex:0,shotsFired:0,order:null,live:true,anim:0,displayhp:u.hp,dodge:0,actionTick:0,cool:0}}function start(scenario = {},campaignStage=stage,squad={deck,prefFaction}){
  const {deck,prefFaction}=squad;
  const stage=scenario.rival?scenario.arenaLayout??campaignStage:campaignStage;
  if(deck.length!==DECK_SIZE||new Set(deck).size!==DECK_SIZE||deck.some(id=>unitById(id)?.faction!==prefFaction)){toast(`동일 세력 ${DECK_SIZE}기를 편성하세요`);return}frameRemainder=0;lastSlots='';particles=[];shots=[]; $('pauseBtn').textContent='일시정지'; let settings=makeStage(stage,scenario.mode==='tutorial'&&!scenario.squadTraining);
  const teams=[prefFaction,scenario.teams?.[1]||unitById(scenario.enemyDeck?.[0])?.faction||campaignFaction(stage)];
  if(scenario.enemyDeck!=null){
    const ids=Array.isArray(scenario.enemyDeck)?scenario.enemyDeck.slice(0,DECK_SIZE):[];
    if(ids.length!==DECK_SIZE||new Set(ids).size!==DECK_SIZE||ids.some(id=>unitById(id)?.faction!==teams[1])){
      toast('상대 스쿼드 편성을 확인하세요');return;
    }
  }
  const strategies=Object.fromEntries(FactionRegistry.all().map(p=>[p.id,p.ai]));
  state={teams,strategies:JSON.parse(JSON.stringify(scenario.economy?.strategies||globalThis.CORIUM_RELEASE?.economy?.strategies||strategies)),formationDirty:true,lastPlunder:[null,null],deposits:[0,0],lostCargo:0,cooldowns:{},castQueue:[],skillSides:scenario.skillSides||[1],skillMetrics:{},skillCues:[],zones:[],wallCells:new Set(),passiveMetrics:{},passiveCues:[],factionBalance:JSON.parse(JSON.stringify(scenario.economy?.factions||globalThis.CORIUM_RELEASE?.economy?.factions||FactionRegistry.defaults())),engineVersion:globalThis.CORIUM_RELEASE?.engineVersion || '1.241',balanceVersion:globalThis.CORIUM_RELEASE?.balanceVersion || 'shipped',round:1,phase:'command',left:CFG.command,corium:scenario.openingFunds?.slice() || [CFG.openingCorium,CFG.openingCorium],captains:[],troops:[],mineWorkers:settings.mines.map(()=>0),deliveryCues:[],damageCues:new Map(),mines:settings.mines,boardSize:settings.boardSize,obstacles:settings.obstacles,site:initialCarrierSites(scenario),spawns:[0,0],redeployRound:[{},{}],withdrawals:[{},{}],hand:[],library:deck.slice(),enemyLibrary:scenario.enemyDeck?.slice(0,DECK_SIZE) || (teams[1]==='monarch'?SQUAD_STARTERS.monarch.slice():FactionRegistry.roster(teams[1]).slice(0,DECK_SIZE).map(u=>u.id)),used:[],enemyHand:[],upgrades:[[0,0,0],[0,0,0]],mineSelection:[[],[]],ready:[false,false],carrierOrder:[null,null],time:0,elapsed:0,fallen:[],boarders:[],voyages:[null,null],hatchAt:[-10,-10],motionCues:[],economy:JSON.parse(JSON.stringify(scenario.economy||globalThis.CORIUM_RELEASE?.economy||defaultTrooperEconomy())),winner:null,events:[],killCount:0};
  state.strategies.monarch??={...strategies.monarch};
  state.factionBalance.monarch??={...FactionRegistry.get('monarch').balance};
  state.royalMarks=[];
  state.eliteStats=scenario.eliteStats;
  state.matchMode=scenario.mode??'campaign';
  // Empty skillSides explicitly disables autonomous skills for isolated
  // demonstration boards. The room authority has two human seats.
  state.energyCombat=scenario.energyCombat??(state.matchMode==='friend'||
    state.matchMode!=='tutorial'&&scenario.skillSides?.length!==0);state.stageId=stage;
  state.viewSide=state.matchMode==='duel'&&scenario.viewSide===1?1:0;
  state.squadIds=[state.library.slice(),state.enemyLibrary.slice()];CaptainOrders.init();
  state.coriumSpent=[0,0];state.handExchanges=[0,0];state.plundered=[0,0];
  if(scenario.campaignMission&&state.matchMode==='campaign'&&!scenario.rival){
    state.missionStats={front:0,safe:0,sails:0,guard:0,predictions:0,rocks:0,resonance:new Set(),convoy:0,origins:new Set()};
  }
  state.richDeposits=[0,0];state.compressedSeconds=0;state.settlingCommand=false;
  // Captain identity stays in squadIds[side][0]; all five cards share the opening shuffle.
  for(const [side,pile] of [state.library,state.enemyLibrary].entries()){
    shuffle(pile,scenario.deckRandom?.[side]);
  }
  const hull=state.economy.carrierHP??800;
  state.carrierMaxHP=hull;state.carrierHP=[hull,hull];state.hullHits=[null,null];state.hullImpacts=[[],[]];
  state.mineFaces=mineWorkTiles(state.mines,stage,state.site[0]);
  state.environment=RegionEnvironment.create(stage,scenario.environmentSeed??Math.floor(Math.random()*4294967296),state.economy,state.obstacles);
  RegionEnvironment.begin();
  // Establish supply from a nearby small mine before spawning either crew.
  for(const side of [0,1])state.mineSelection[side]=initialMineRoutes(side);
  state.economy.skills??=SeasonActives.defaults();
  state.economy.rolePassives={...defaultTrooperEconomy().rolePassives,...state.economy.rolePassives};
  state.economy.tactics={...defaultTrooperEconomy().tactics,...state.economy.tactics};
  if(scenario.tacticalStudy)state.tacticalStats={units:{},rounds:0,silent:0,damage:0};
  if(state.tacticalStats){state.tacticalStats.sides=[0,1].map(()=>({spent:0,deployments:[],deaths:0,crewKills:0,loads:0,mined:0,arrivals:0,central:0,centralTime:0,damage:[0,0,0]}));}

  state.campaignDifficulty=scenario.campaignDifficulty??true;
  state.economy.mineCrowdingPercent??=defaultTrooperEconomy().mineCrowdingPercent;
  state.economy.trooperCombat={...defaultTrooperEconomy().trooperCombat,attackPercent:100,...state.economy.trooperCombat};
  state.economy.deliveryHealPercent??=defaultTrooperEconomy().deliveryHealPercent;
  if(stage===1){
    for(const [side,pile] of [state.library,state.enemyLibrary].entries()){
      const affordable=id=>unitById(id).cost<=state.corium[side];
      if(pile.slice(0,2).some(affordable))continue;
      const next=pile.findIndex(affordable);
      if(next>=2)[pile[1],pile[next]]=[pile[next],pile[1]];
    }
  }
  for(let n=0;n<2;n++){draw(0);draw(1)}
  if(state.matchMode==='tutorial'&&!scenario.squadTraining){for(let side=0;side<2;side++)for(let i=0;i<3;i++)spawnTrooper(side,i===0)}else TrooperCorps.init();
  globalThis.CoriumReview?.init(state);
  if(scenario.convoyTrial)state.convoyTrial=true;
  if(!scenario.convoyTrial&&typeof SignatureFX!=='undefined')SignatureFX.ready().catch(()=>{});
  if(!scenario.convoyTrial&&typeof EliteMotion!=='undefined'){
    for(const faction of new Set(teams)){
      if(faction==='monarch')continue;
      ShipArt.preload(FactionRegistry.get(faction).carrier.art);EliteMotion.preload(FactionRegistry.get(faction).visuals.rig);
      for(const v of [6,2,3])FigureArt.preloadCrew(FactionRegistry.get(faction).trooper.art,v);
    }
  }
  $('main').classList.add('hide');selection=null;drawer=false;hidePanels();cam=defaultBattleCamera();audio('deploy');updateHUD();}
function fieldSize(scene=state){
  return scene?.boardSize??10;
}
function makeStage(n,training=false){return seasonMap(n,training)}
function shuffle(a,random=Math.random){for(let i=a.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}}function draw(side){let hand=side===0?state.hand:state.enemyHand,lib=side===0?state.library:state.enemyLibrary;if(hand.length<3&&lib.length)hand.push(lib.shift())};
// The opening axis sets the work tiles once. Swapping seats or moving
// a carrier never rotates the deposits, terrain or established work tiles.
function mineWorkTiles(mines,stageId,openingSite=0){
  const pattern=[
    'HNS','HNS','VEW','VNS','VNS',
    'VNS','VNS','VNS','VNS','VNS',
    'HNS','VWE','HEW','VNS','VNS',
    'HEW','HEW','VNS','HNS','HEW'
  ][stageId-1]||'HNS';
  const offsets={N:[0,-1],S:[0,1],W:[-1,0],E:[1,0]};
  // Run the work tiles across the opening axis in the central contests
  // and in Grove 2 and Basin 2, where the former second route was 6–8 steps.
  const mission=missionNumber(stageId);
  const cross=mission===3||mission===4||stageId===12||stageId===17;
  const center=cross?(openingSite%2?'NS':'WE'):(pattern[0]==='H'?'WE':'NS');
  return mines.map(([x,y],i)=>{
    const dirs=i===0?center:
      openingSite%2?(x<fieldSize()/2?'W':'E'):(y<fieldSize()/2?'N':'S');
    return [...dirs].map(d=>({x:x+offsets[d][0],y:y+offsets[d][1]}));
  });
}
// Mining is local to a marked tile. Travelling, hauling and opposing
// crews never slow it down. The map reports the busiest tile of each mine.
function mineTileFactor(match,side,index,tile){
  let working=0;
  for(const t of match.troops){
    if(t.hp>0&&t.side===side&&t.mine===index&&t.mode==='mining'&&t.x===tile.x&&t.y===tile.y)working++;
  }
  const excess=Math.max(0,working-3);
  return 1/(1+excess*match.economy.mineCrowdingPercent/100);
}
function mineLoad(match,side,index){
  const faces=match.mineFaces[index],capacity=faces.length;
  let assigned=0,factor=1;
  if(match.mineSelection[side][index]){
    for(const t of match.troops)if(t.hp>0&&t.side===side&&t.mine===index&&(!t.members||t.role==='mining'))assigned++;
    if(assigned>3)for(const p of faces)factor=Math.min(factor,mineTileFactor(match,side,index,p));
  }
  return {assigned,capacity,factor,loss:Math.round(100*(1-factor))};
}
function activeTroops(side){return state.troops.filter(t=>t.side===side&&t.hp>0)}
// Keep miners already at work whenever the new quotas allow it. Returning haulers
// reserve their next mine here and still finish their current delivery.
function distributeTroopers(side){
  if(state.corps)return TrooperCorps.allocate(side,'mining');
  const crew=activeTroops(side);
  const open=state.mines.map((_,i)=>i).filter(i=>state.mineSelection[side][i]);
  if(!open.length){
    for(const t of crew){t.mine=null;t.face=null;if(t.mode==='mining'){t.mode='to';t.progress=0}}
    return;
  }
  const groups=new Map(open.map(i=>[i,[]])),pending=[];
  for(const t of crew){
    const group=groups.get(t.mine);
    if(group)group.push(t);else pending.push(t);
  }
  const base=Math.floor(crew.length/open.length),extra=crew.length%open.length;
  const ranked=open.slice().sort((a,b)=>groups.get(b).length-groups.get(a).length||a-b);
  const vacancies=[];
  for(const [rank,i] of ranked.entries()){
    const group=groups.get(i),quota=base+Number(rank<extra);
    group.sort((a,b)=>Number(b.mode==='mining')-Number(a.mode==='mining')||b.progress-a.progress||
      Number(a.mode==='back')-Number(b.mode==='back')||a.serial-b.serial);
    pending.push(...group.slice(quota));
    for(let n=group.length;n<quota;n++)vacancies.push(i);
  }
  pending.sort((a,b)=>a.serial-b.serial);
  for(const t of pending){
    const nearest=vacancies.reduce((best,i)=>{
      const steps=k=>oreDistance('access'+k,state.mineFaces[k])[cellKey(t)];
      const a=steps(i),b=steps(best);
      return a>=0&&(b<0||a<b)?i:best;
    });
    vacancies.splice(vacancies.indexOf(nearest),1);t.mine=nearest;t.face=null;
    if(t.mode==='mining'){t.progress=0;t.mode='to'}
  }
}
function mineDistancesFromDock(side){
  const distance=buildOreDistances(border(state.site[side]));
  return state.mines.map((_,i)=>{
    let best=Infinity;
    for(const p of state.mineFaces[i]){
      if(!valid(p.x,p.y))continue;
      const steps=distance[cellKey(p)];
      if(steps>=0)best=Math.min(best,steps);
    }
    return best;
  });
}
function initialMineRoutes(side){
  // Index 0 is the contested large mine. Open it automatically only if
  // every small mine is unreachable. Manual and later AI orders stay free.
  const steps=mineDistancesFromDock(side);
  const small=Math.min(...steps.slice(1));
  const target=Number.isFinite(small)?steps.indexOf(small,1):0;
  return steps.map((n,i)=>i===target&&Number.isFinite(n));
}
function setMineRoute(side,i,on){
  if(state.corps)return TrooperCorps.order(side,'mining','target',i,on);
  if(state.settlingCommand)return;
  if(!state.mines[i]||state.mineSelection[side][i]===on)return;
  if(state?.matchMode==='friend')return !side&&FriendField.send({type:'mine',index:i,on});
  state.mineSelection[side][i]=on;
  for(const t of activeTroops(side))if(t.mode==='mining'){
    t.mode='to';t.progress=0;t.workRate=0;delete t.chippedAt;
  }
  distributeTroopers(side);
}
function troopCapacity(side){
  if(state.corps)return TrooperCorps.info(side,'mining').cap;return state.economy.capacity[state.upgrades[side][2]]}
function spawnTrooper(side,foreman=false){
  if(state.corps)return false;
  const living=activeTroops(side);
  if(living.length>=troopCapacity(side))return false;
  const berths=border(state.site[side]).filter(p=>valid(p.x,p.y));
  if(!berths.length)return false;
  const smallFaces=state.mineFaces?.slice(1).flat()||[];
  const approach=p=>Math.min(...smallFaces.map(face=>dist(p,face)));
  if(approach(berths[0])>approach(berths.at(-1)))berths.reverse();
  const serial=state.spawns[side]++,tile=berths[serial%berths.length];
  const lanes=new Set(living.map(t=>t.lane));
  let lane=0;while(lanes.has(lane))lane++;
  const maxhp=35+state.upgrades[side][0]*state.economy.trooperCombat.hpPerLevel;
  state.troops.push({side,serial,foreman,...(serial>=3?{crewSpawnAt:state.elapsed}:{}),...tile,ix:tile.x,iy:tile.y,lane,variant:(serial+1)%7,hp:maxhp,maxhp,
    carry:0,progress:0,mode:'to',mine:null,move:0,hit:0});
  distributeTroopers(side);
  return true;
}
function replenishCrew(lostSides){
  if(state.corps)return TrooperCorps.replenish(lostSides);
  if(!lostSides.size)return;
  const deadChiefs=new Set(state.troops.filter(t=>t.foreman&&t.hp<=0).map(t=>t.side));
  state.troops=state.troops.filter(t=>t.hp>0);
  for(const side of lostSides){
    if(deadChiefs.has(side)&&state.carrierHP[side]>0&&!activeTroops(side).some(t=>t.foreman)
      &&spawnTrooper(side,true))continue;
    distributeTroopers(side);
  }
  if(state.mineWorkers)countMineWorkers();
}
function produceTrooper(side){
  if(state.corps)return TrooperCorps.order(side,'mining','buy');
  if(state?.phase!=='command')return false;
  if(state?.matchMode==='friend')return !side&&state.corium[side]>=state.economy.recruitCost&&activeTroops(side).length<troopCapacity(side)&&FriendField.send({type:'trooper'});
  if(!canManageField()||state.corium[side]<state.economy.recruitCost||!spawnTrooper(side))return false;
  spendCorium(side,state.economy.recruitCost,0);
  return true;
}
function cssPortrait(id){return PortraitArt.style(id)}
function hidePanels(){globalThis.CoriumSquadInspector?.close();pointer.preview=null;if(selection)selection.mode=null;selection=null;drawer=false;$('drawer').classList.remove('open');$('modal').classList.remove('open');popup='';selectedTag=null}function showDrawer(){if(!canDeployNow(0))return;hidePanels();drawer=true;selection=null;uiSound('open');$('drawer').classList.add('open');renderDrawer()}
let lastSlots='';
function canManageField(){
  return !!state && !state.pause && !state.settlingCommand && (state.phase==='command'||state.phase==='action');
}
function isBaseCell(side,t){
  return t && valid(t.x,t.y) && border(state.site[side]).some(p=>dist(p,t)===0);
}
const carrierTransitSeconds=1.2;
function dockedSite(scene,side){
  const leg=scene.voyages?.[side];
  return leg&&scene.elapsed+1e-8<leg.at+carrierTransitSeconds?null:scene.site[side];
}
function berthProtection(u){return dockedSite(state,u.side)!=null&&inHomeBerth(u)}
function baseImmune(u){return !u.id&&berthProtection(u)}
function orderSite(side){
  if(state.phase==='command'){
    const trip=state.events?.filter(e=>e.type==='carrier'&&e.side===side).at(-1);
    if(trip)return trip.site;
  }
  return state.site[side];
}
function inOrderBerth(u,position=u){
  return inHomeBerth(u,position,orderSite(u.side));
}
function inHomeBerth(u,position=u,site=state.site[u.side]){
  const {x,y}=position;
  const n=fieldSize(),lo=n/2-2,hi=n/2+1;
  return site===0||site===2?(y===(site===0?n-1:0)&&x>=lo&&x<=hi):(x===(site===1?n-1:0)&&y>=lo&&y<=hi);
}
function canRedeploy(side,id){return !TrooperCorps.fallen(side,id)&&(state.redeployRound[side][id]||0)<=state.round}
function spendCorium(side,amount,kind){
  if(state.matchMode==='campaign'&&kind>=0&&kind<4){
    const ledger=state.spending250??=[[0,0,0,0],[0,0,0,0]];
    ledger[side][kind]+=amount;
  }
  state.corium[side]-=amount;
  state.coriumSpent[side]+=amount;
}
function deployCost(side,id){return unitById(id).cost}
function recallRemaining(cp){return Math.max(0,(state.withdrawals[cp.side][cp.id]?.nextRound||0)-state.round)}
function deploymentCell(side,t){
  if(state.matchMode==='tutorial'&&!side&&!Training.berth(t))return false;
  return isBaseCell(side,t) &&
    !state.captains.some(cp=>cp.live && dist(cp,t)===0);
}
const CoriumLead=globalThis.CoriumLead=(function installOpeningRules(){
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
})();
function waitingForCommand(u){
  return !!u&&state.phase==='action'&&u.waitingRound===state.round;
}
function canDeployNow(side){
  return canManageField()&&state.winner===null&&(state.phase==='command'?!state.ready[side]:!!state.corps);
}
function deployElite(side,id,t){
  if(!canDeployNow(side))return false;
  const hand=side===0?state.hand:state.enemyHand, index=hand.indexOf(id);
  if(index<0 || !canRedeploy(side,id) || !deploymentCell(side,t) || state.captains.filter(cp=>cp.live&&cp.side===side).length>=3)return false;
  const cost=deployCost(side,id);
  if(state.corium[side]<cost)return false;
  if(state?.matchMode==='friend')return !side&&FriendField.send({type:'deploy',id,x:t.x,y:t.y});
  const cp=makeCaptain(id,side,t.x,t.y);cp.deploymentCost=cost;
  if(state.phase==='action'){
    cp.waitingRound=state.round;cp.commands=[];cp.actionIndex=0;
    cp.autoMoveLeft=cp.autoShotsLeft=0;
    cp.motion=motionPlan(cp);cp.motion.fireBudget=0;
  }
  if(state.tacticalStats){const a=state.tacticalStats.sides[side];a.spent+=cost;a.deployments.push(id);}
cp.isSquadCaptain=state.squadIds[side][0]===id;CaptainOrders.deployed(cp);CoriumLead.start(cp);
  spendCorium(side,cost,1);hand.splice(index,1);state.captains.push(cp);if(cp.faction==='monarch')Succession.deployed(cp);
  state.formationDirty=true;if(state.phase==='command'){cp.awaitLaunch=true;cp.entryAt=state.elapsed-3}else cp.entryAt=state.hatchAt[side]=state.elapsed;
  state.boarders=state.boarders.filter(u=>u.side!==side||u.id!==id);
  audio('deploy',cp);queueMotionCue(({union:.58,black_comet:.58,astra:.58,monarch:.38})[cp.faction]??.45,'landing',cp,side,'deploy');
  if(side===0){hidePanels();toast(cp.name+(waitingForCommand(cp)?' 출격 · 다음 커맨드부터 명령 가능':' 출격'));updateHUD()}
  return true;
}
const cellKey=p=>p.y*fieldSize()+p.x;
function canPlan(cp){
  return canManageField() && state.phase==='command' && cp.live && !state.ready[cp.side];
}
function canPlanCarrier(side=0){
  if(!canManageField()||state.winner!==null||state.carrierHP[side]<=0)return false;
  if(!state.corps)return state.phase==='command'&&!state.ready[side];
  return (state.phase==='action'||!state.ready[side])&&dockedSite(state,side)!=null;
}
function sailDuringAction(side,site){
  if((side!==0&&side!==1)||state.phase!=='action'||!canPlanCarrier(side)||
     !Number.isInteger(site)||site<0||site>3||state.site.includes(site)||
     Math.abs(site-state.site[side])%2!==1)return false;
  startCarrierVoyage({side,site});
  state.nextFrontAt=0;
  state.formationDirty=true;
  return true;
}
function canReadySide(side){
  return (side===0||side===1)&&canToggleReady()&&state.matchMode!=='tutorial'&&
    state.left>1e-8&&state.carrierHP.every(n=>n>0)&&state.corium.every(n=>n<CFG.goal);
}
function readySide(side,cancel=false){
  if(typeof cancel!=='boolean'||!canReadySide(side)||state.ready[side]!==cancel)return false;
  // An acknowledgement is a fixed intent, not a toggle. A duplicate click
  // or retransmit cannot unlock the orders someone has just committed.
  state.ready[side]=!cancel;
  if(state.ready[0]&&state.ready[1])phaseAction();
  return true;
}
function canToggleReady(){
  return canManageField()&&state.phase==='command'&&state.winner===null;
}
function manifestFallen(side,id){
  return TrooperCorps.fallen(side,id);
}
// Each path excludes its origin. Planning, overlays and step resolution use the same cells.
function movementRoutes(cp,allowFriendlyTransit=true){
  const enemies=new Set(),occupied=new Set();
  for(const u of state.captains){
    if(!u.live||u===cp)continue;
    if(u.side!==cp.side||RolePassives.suppressed(u)||CoriumEnergy.enabled()&&['guard','attack'].includes(u.order?.kind)){enemies.add(cellKey(u));occupied.add(cellKey(u))}
    else if(!u.route.length)occupied.add(cellKey(u));
  }
  const routes=reachable(occupied);
  // A second plan can move the friendly occupant before this route needs the tile.
  if(allowFriendlyTransit&&occupied.size!==enemies.size)for(const [k,path] of reachable(enemies))if(!routes.has(k))routes.set(k,path);
  return routes;

  function reachable(blockers){
    const origin=plannedOrigin(cp,'move');
    const found=new Map([[cellKey(origin),[]]]),queue=[origin],movement=Math.floor(FieldAbilities.stat(cp,'mov'));
    for(let i=0;i<queue.length;i++){
      const at=queue[i],path=found.get(cellKey(at));
      if(path.length>=movement)continue;
      const next=neighbors(at.x,at.y);
      if(state.site[cp.side]>=2)next.reverse();
      for(const tile of next){
        const k=cellKey(tile);
        if(!valid(tile.x,tile.y)||blockers.has(k)||found.has(k))continue;
        found.set(k,[...path,tile]);queue.push(tile);
      }
    }
    return found;
  }
}
// Keep the order list on the deployed elite. A confirmed target creates one slot.
function recordCommand(cp,key,siege=false){
  if(!siege&&CoriumEnergy.enabled()&&state.phase==='command'&&['move','attack','guard'].includes(key)){
    // Validate the next order before committing. A bad target never erases the old one.
    if(key!=='move'){cp.route=[];cp.holdOrdered=false}
    if(key!=='attack'){cp.order=null;cp.pursuitAim=null;cp.pursuitMark=null}
    cp.commands=(cp.commands||[]).filter(k=>k===key||key==='move'&&k==='withdraw');
    cp.skillTargets={};
  }
  globalThis.CoriumDisplayReport?.accepted(state,cp.side);
  const keys=cp.commands??=[];
  if(!keys.includes(key)){
    // Boarding is terminal: new field orders must execute before it.
    const terminal=keys.indexOf('withdraw');
    if(terminal>=0&&key!=='withdraw')keys.splice(terminal,0,key);else keys.push(key);
  }
  if(typeof Feedback!=='undefined')Feedback.order(cp,'queue',key);
}
function cancelCommand(cp,key){
  if(state?.matchMode==='friend'){FriendField.order(cp,'cancel',{key});return []}
  const index=cp.commands?.indexOf(key)??-1;
  cp.commands=(cp.commands||[]).filter(k=>k!==key);
  if(typeof Feedback!=='undefined')Feedback.order(cp,'cancel',key);
  if(key==='move'){cp.route=[];cp.holdOrdered=false}
  else if(key==='attack'||key==='guard'){
    cp.order=null;cp.pursuitAim=null;cp.pursuitMark=null;
  }
  else if(cp.skillTargets)delete cp.skillTargets[key];
  if(state.phase!=='command'||index<0||key==='withdraw')return [];
  const moved=key==='move'||key.startsWith('skill/')&&changesPlannedPosition(FieldAbilities.skillFor(cp,key.slice(6))?.effect);
  const dropped=moved?reviewFollowingOrders(cp,index):[];
  revalidateWithdrawal(cp);
  return dropped;
}
function plannedOrigin(cp,key){
  if(CoriumEnergy.enabled()&&state.phase==='command'&&key!=='withdraw')return cp;
  let pos=cp;
  const keys=cp.commands||[],start=state.phase==='action'?(cp.actionIndex||0):0;
  for(const k of keys.slice(start)){
    if(k===key)break;
    if(k==='move')pos=cp.route.at(-1)||pos;
    else if(k.startsWith('skill/')){
      const target=cp.skillTargets?.[k],effect=FieldAbilities.skillFor(cp,k.slice(6))?.effect;
      if(target&&changesPlannedPosition(effect))pos=effect==='heist'?SeasonActives.landing(effect,pos,target):target;
    }
  }
  return pos;
}
function planMove(cp,tile){
  if(!canPlan(cp)||!valid(tile.x,tile.y))return false;
  const route=movementRoutes(cp).get(cellKey(tile));
  if(!route)return false;
  if(state?.matchMode==='friend')return FriendField.order(cp,'move',{target:tilePosition(tile)});
  if(cp.order?.kind==='guard')cancelCommand(cp,'guard');
  recordCommand(cp,'move');cp.route=route;cp.holdOrdered=!route.length;
  reviewFollowingOrders(cp,cp.commands.indexOf('move')+1);
  revalidateWithdrawal(cp);
  return true;
}
function hasFieldOrder(cp){
  return Boolean(cp.ultimatePlan||cp.holdOrdered||cp.route.length||cp.order||cp.commands?.some(k=>k==='withdraw'||k.startsWith('skill/')));
}
function attackDistance(a,b){return Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))}
function canBypassCover(shooter,target){
  return shooter?.role==='저격'&&valid(target.x,target.y);
}
function basicAttackSight(a,b,rock=false,contact=null,shooter=a.planningUnit??(a.id?a:null),intended=null){
  if(!rock&&canBypassCover(shooter,b))return true;
  return lineOfSight(a,b,rock,contact,shooter,intended);
}
function attackCells(origin,range,shooter=null,sight=lineOfSight){
  const cells=[],radius=Math.floor(range);
  for(let y=Math.max(0,origin.y-radius);y<=Math.min(fieldSize()-1,origin.y+radius);y++)
    for(let x=Math.max(0,origin.x-radius);x<=Math.min(fieldSize()-1,origin.x+radius);x++)if(sight(origin,{x,y},false,null,shooter))cells.push({x,y});
  return cells;
}
// Basic fire has its own footprint. Skills and area effects retain attackCells.
function basicAttackInRange(origin,target,range){
  const dx=Math.abs(origin.x-target.x),dy=Math.abs(origin.y-target.y);
  return Math.max(dx,dy)<=range&&(range<=2||dx===0||dy===0);
}
function basicAttackCells(origin,range,shooter=origin){return attackCells(origin,range,shooter,basicAttackSight).filter(p=>basicAttackInRange(origin,p,range))}
// A selected guard command previews precisely its eight-way line-of-sight footprint.
function guardPreview(cp){return !cp?.live?[]:attackCells(cp,1).filter(p=>attackDistance(cp,p)===1)}
// A single attack origin, derived only from orders committed before the attack slot.
function attackOrigin(cp){return plannedOrigin(cp,'attack')}
function attackPreview(cp){
  const origin=attackOrigin(cp),range=FieldAbilities.stat(cp,'rng');
  return {origin,cells:basicAttackCells(origin,range,cp),rocks:state.environment.rocks.filter(p=>basicAttackInRange(origin,p,range)&&lineOfSight(origin,p,true,null,cp))};
}
function targetAlive(u){return u.id?u.live:u.hp>0}
// Integer midpoint crossings keep sight symmetric, including exact corner ties.
function lineOfSight(a,b,rockEndpoint=false,contact=null,shooter=a.planningUnit??(a.id?a:null),intended=null,hull=false){
  const endpointValid=hull||valid(b.x,b.y)||rockEndpoint&&RegionEnvironment.rockAt(b);
  if(!endpointValid&&!contact)return false;
  const dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y);
  const sx=Math.sign(b.x-a.x),sy=Math.sign(b.y-a.y);
  let x=a.x,y=a.y,ix=0,iy=0;
  while(ix<dx||iy<dy){
    const cross=(2*ix+1)*dy-(2*iy+1)*dx;
    if(!cross){
      if(sightWall(x+sx,y)&&sightWall(x,y+sy)){
        if(contact)Object.assign(contact,{x:x+sx*.5,y:y+sy*.5});return false;
      }
      x+=sx;y+=sy;ix++;iy++;
    }else if(cross<0){x+=sx;ix++}else{y+=sy;iy++}
    // Both teams can screen a shot. Neither endpoint, a trooper, nor
    // the shooter still standing at its pre-move location is a screen.
    const end=x===b.x&&y===b.y;
    if((sightWall(x,y)&&!(rockEndpoint&&end))||
       (!end&&shooter&&state.captains.some(u=>u.live&&u!==shooter&&u!==intended&&u.x===x&&u.y===y))){
      if(contact)Object.assign(contact,{x,y});return false;
    }
  }
  return !!endpointValid;
}
function tilePosition(u){return {x:u.x,y:u.y}}
function foeAt(cp,to){
  const elite=state.captains.find(u=>u.live&&u.side!==cp.side&&dist(u,to)===0);
  if(elite)return elite;
  let choice=null;
  for(const t of state.troops){
    if(t.hp<=0||t.side===cp.side||dist(t,to))continue;
    if(!choice||t.carry>choice.carry||t.carry===choice.carry&&t.serial<choice.serial)choice=t;
  }
  return choice;
}
function sightWall(x,y){
  return x>=0&&x<fieldSize()&&y>=0&&y<fieldSize()&&blocked(x,y);
}
const hullCells=[0,1,2,3].map(site=>border(site).map(({x,y})=>({
  x:x+(site===1?1:site===3?-1:0),y:y+(site===0?1:site===2?-1:0)
})));
function carrierAim(cp,side,origin=attackOrigin(cp)){
  const site=dockedSite(state,side);
  if(!cp.live||side!==1-cp.side||site==null)return null;
  const range=FieldAbilities.stat(cp,'rng');
  let closest=null,distance=Infinity;
  for(const p of hullCells[site]){
    if(!basicAttackInRange(origin,p,range)||dist(origin,p)>=distance)continue;
    if(cp.role!=='저격'&&!lineOfSight(origin,p,false,null,cp,null,true))continue;
    closest=p;distance=dist(origin,p);
  }
  return closest&&tilePosition(closest);
}
function siegeOrigin785(){return null}
function planHullAttack(cp){
  if(!canPlan(cp))return false;
  const side=1-cp.side,to=carrierAim(cp,side,attackOrigin(cp));
  if(!to)return false;
  if(state?.matchMode==='friend')return FriendField.order(cp,'hull');
  if(cp.order?.kind==='guard')cancelCommand(cp,'guard');
  recordCommand(cp,'attack');
  cp.pursuitMark=null;cp.pursuitAim=null;
  cp.order={kind:'attack',structure:'carrier',side,to,site:state.site[side],expected:tilePosition(attackOrigin(cp))};
  return true;
}
function changesPlannedPosition(effect){
  return effect==='backstep'||effect==='dash'||effect==='swap'||effect==='heist'||effect==='breakthrough';
}
function canReserveAttack(cp,origin,to,rock){
  return basicAttackInRange(origin,to,FieldAbilities.stat(cp,'rng'))&&basicAttackSight(origin,to,rock,null,cp);
}
function reviewBerthOrders(cp){
  // Only revisit rules affected by a berth change. A prior move or dash
  // may already have taken the shooter out of the new base at this slot.
  const labels=[],boarding=cp.commands?.includes('withdraw');
  for(const key of cp.commands?.slice()||[]){
    let label='';
    // A voyage never cancels a reserved shot or guard order.
    if(key.startsWith('skill/')){
      const id=key.slice(6),skill=FieldAbilities.skillFor(cp,id);
      if(FieldAbilities.status(cp,id,true).name==='BASE LOCKED'||
        (['backstep','snare'].includes(skill?.effect)&&
         (inOrderBerth(cp,cp.skillTargets[key])||inOrderBerth({side:1-cp.side},cp.skillTargets[key])))||
        (['wall','standard','evac'].includes(skill?.effect)&&inOrderBerth(cp,cp.skillTargets[key])))label=skill.name;
    }
    if(label){cancelCommand(cp,key);labels.push(label)}
  }
  revalidateWithdrawal(cp);
  if(boarding&&!cp.commands.includes('withdraw'))labels.push('철수');
  return labels;
}
function reviewFollowingOrders(cp,index){
  // Replay only the suffix against its retained prefix. Each validator sees
  // the position before its slot, never a later move or an already queued skill.
  const dropped=[];
  for(const key of cp.commands.splice(index)){
    let legal=true;
    if(key==='move'&&cp.route.length){
      const route=movementRoutes(cp).get(cellKey(cp.route.at(-1)));
      legal=!!route;
      if(legal){cp.route=route;cp.holdOrdered=!route.length}
    }else if(key.startsWith('skill/')){
      legal=FieldAbilities.valid(cp.side,cp,cp.skillTargets[key],key.slice(6),true);
    }else if(key==='attack'){
      const order=cp.order,origin=attackOrigin(cp);
      if(order.structure==='carrier'){
        if(order.siegeRound!=null){cancelCommand(cp,key);dropped.push(key);continue}
        const aim=carrierAim(cp,order.side,origin);
        legal=!!aim&&order.site===state.site[order.side];
        if(legal)order.to=aim;
      }else{
        // Keep the original tile and occupant metadata, even on predictions.
        legal=canReserveAttack(cp,origin,order.to,order.structure==='rock');
      }
      if(legal)order.expected=tilePosition(origin);
    }
    if(legal)cp.commands.push(key);
    else{cancelCommand(cp,key);dropped.push(key)}
  }
  return dropped;
}
function planAttack(cp,tile,target=null){
  if(!canPlan(cp)||target&&(!targetAlive(target)||target.side===cp.side))return false;
  const to=tilePosition(target||tile),origin=attackOrigin(cp);
  const rock=!target&&RegionEnvironment.rockAt(to);
  if(!canReserveAttack(cp,origin,to,!!rock))return false;
  if(state?.matchMode==='friend')return FriendField.order(cp,'attack',{target:FriendField.target(target||to)});
  if(cp.order?.kind==='guard')cancelCommand(cp,'guard');
  recordCommand(cp,'attack');
  if(rock){
    cp.pursuitMark=null;cp.pursuitAim=null;cp.order={kind:'attack',structure:'rock',to,expected:tilePosition(origin)};return true;
  }
  const occupant=foeAt(cp,to);
  cp.pursuitMark=cp.role==='돌격'?occupant:null;cp.pursuitAim=null;
  cp.order={kind:'attack',to,originalId:occupant?.id||null,originalDeployment:occupant?.deployment,originalSerial:occupant?.serial,
    occupied:Boolean(occupant),expected:tilePosition(origin)};
  return true;
}
function planGuard(cp){
  if(!canPlan(cp))return false;
  if(state?.matchMode==='friend')return FriendField.order(cp,'guard');
  if(cp.commands?.some(k=>k!=='guard'))globalThis.CoriumFieldUX?.struggle(state,cp,'07');
  for(const key of [...(cp.commands||[])])cancelCommand(cp,key);
  cancelCommand(cp,'move');cancelCommand(cp,'attack');recordCommand(cp,'guard');cp.order={kind:'guard'};return true;
}
function plannedWithdrawalBase(cp){
  if(!cp.commands?.includes('move')||!cp.route.length)return false;
  const site=orderSite(cp.side);
  const endpoint=cp.route.at(-1),origin=plannedOrigin(cp,'withdraw');
  const atBase=p=>valid(p.x,p.y)&&border(site).some(t=>!dist(t,p));
  return atBase(endpoint)&&atBase(origin);
}
function revalidateWithdrawal(cp){
  if(!cp.commands?.includes('withdraw')||plannedWithdrawalBase(cp))return false;
  cancelCommand(cp,'withdraw');
  return true;
}
function canQueueWithdraw(cp){
  return canPlan(cp)&&state.captains.includes(cp)&&!recallRemaining(cp)&&plannedWithdrawalBase(cp);
}
function planWithdraw(cp){
  if(!canQueueWithdraw(cp))return false;
  if(state?.matchMode==='friend')return FriendField.order(cp,'withdraw',{queued:true});
  recordCommand(cp,'withdraw');return true;
}
function canWithdraw(cp){
  if(waitingForCommand(cp))return false;
  return canManageField() && cp?.live && state.captains.includes(cp) && !recallRemaining(cp) && berthProtection(cp) && (state.phase!=='command'||!state.ready[cp.side]);
}
function resolveQueuedWithdrawals(){
  if(state.phase!=='action'||state.winner!==null)return;
  // Settle all simultaneous damage before taking a unit off the board. A
  // blocked route, forced displacement or carrier relocation cannot teleport it.
  for(const cp of state.captains.slice().sort((a,b)=>a.deployment-b.deployment)){
    if(!cp.live||currentCommand(cp)!=='withdraw')continue;
    if(cp.stepAt!=null&&state.elapsed+1e-8<cp.stepAt+cp.stepDuration)continue;
    if(cp.actionAt==null){cp.actionAt=state.time;if(typeof Feedback!=='undefined')Feedback.order(cp,'dispatch','withdraw')}
    const m=cp.motion;
    if(m?.arrived&&!m.failure&&dockedSite(state,cp.side)==null)continue;
    const permitted=m?.arrived&&!m.failure&&m.goal&&!dist(cp,m.goal)&&canWithdraw(cp);
    finishCommand(cp);
    if(permitted)withdrawElite(cp.side,cp);
    else motionNote(cp,'철수 불가');
  }
}
function withdrawElite(side,cp){
  if(cp?.side!==side||!canWithdraw(cp))return false;
  if(state?.matchMode==='friend')return FriendField.order(cp,'withdraw');
  const hand=side===0?state.hand:state.enemyHand,library=side===0?state.library:state.enemyLibrary;
  if(hand.length>=3)library.unshift(hand.shift());
  hand.push(cp.id);
  state.withdrawals[side][cp.id]={nextRound:state.round+CFG.recallRounds};
  if(state.phase==='command')state.redeployRound[side][cp.id]=state.round+1;
  cp.live=false;cp.route=[];cp.order=null;cp.mode=null;cp.windup=null;
  cp.ultimatePlan=null;
  cp.removedAt=cp.boardAt=state.elapsed;
  state.formationDirty=true;state.boarders.push(cp);state.hatchAt[side]=state.elapsed;
  state.castQueue=state.castQueue.filter(r=>r.unit!==cp&&r.target!==cp);
  audio('return/'+cp.faction,cp);queueMotionCue(.53,'boarding',cp,side);
  return true;
}
// Individual regions can be entered in any order. Only the AI-controlled
// campaign seat uses these plans. Ordinary mirrored LAB runs keep their policy.
const campaignProfiles=[
  {level:1, escorts:1, crew:4,  review:0, accuracy:.53},
  {level:3, escorts:1, crew:3,  review:0, accuracy:.63},
  {level:5, escorts:2, crew:3,  review:4, accuracy:.76},
  {level:7, escorts:2, crew:5,  review:2, accuracy:.89},
  {level:10,escorts:2, crew:8,  review:1, accuracy:1}
];
function campaignProfile(){
  return StoryOrders.profile(campaignProfiles[missionNumber(state.stageId)-1]);
}
function campaignLevel(){return campaignProfile().level}
function campaignSeat(side){
  return side===1&&['campaign','training-mock'].includes(state.matchMode)&&state.campaignDifficulty;
}
function undefendedCampaignDock(){
  return campaignSeat(1)&&campaignLevel()>=5&&!state.captains.some(u=>u.live&&u.side===0);
}
// Evaluate occupied cells only. Do not inspect hostile commands, hand,
// planned destinations, planned carrier orders or selected mining switches.
function assessCampaign(){
  const profile=campaignProfile(),level=profile.level;
  const enemies=state.captains.filter(u=>u.live&&u.side===0);
  const home=border(state.site[1]);
  const threat=level>=7&&enemies.some(u=>home.some(t=>attackDistance(u,t)<=2));
  const finish=level===10&&state.carrierHP[0]<=state.carrierMaxHP*.25;
  const raid=state.round>=3&&(undefendedCampaignDock()||finish&&!threat);
  const bank=state.round>3&&!raid&&!threat&&state.corium[1]>=CFG.goal*(!profile.mission&&level>=7 ? .65 : .82);
  const mode=threat?'defend':raid?'raid':bank?'bank':level>=5?'contest':'gather';
  const distances=mineDistancesFromDock(1);
  const lanes=state.mineFaces.map((faces,i)=>{
    const near=u=>Math.min(...faces.map(p=>attackDistance(u,p)));
    const risk=enemies.reduce((sum,u)=>sum+Math.max(0,3-near(u)),0);
    const blocked=faces.every(p=>enemies.some(u=>!dist(u,p)));
    const cargo=activeTroops(0).filter(u=>near(u)<=1).length;
    const resonance=state.environment.kind==='vein'&&i===state.environment.current;
    const yieldRate=coriumMineYield(i)*(resonance?state.environment.rules.multiplier:1);
    const value=yieldRate/(5+1.44*distances[i]);
    const penalty=level>=5?(blocked?10:risk*.32):0;
    return {i,risk,blocked,cargo,distance:distances[i],score:value-penalty+(state.mineSelection[1][i] ? .12 : 0)};
  }).filter(m=>Number.isFinite(m.distance));
  const route=lanes.slice().sort((a,b)=>b.score-a.score||a.i-b.i);
  const target=lanes.slice().sort((a,b)=>b.cargo-a.cargo||a.i-b.i)[0];
  return {profile,mode,route,target:target?.cargo?target.i:null};
}
function chooseCampaignRoutes(plan){
  const {profile,route}=plan;
  if(!route.length||profile.level<3)return;
  if(profile.mission){
    if(!StoryOrders.canReroute(plan))return;
  }else{
    if(profile.level===5&&state.round<16)return;
    if(profile.level===7&&state.round<10)return;
  }
  if(profile.level===3){
    if(state.round===20)setMineRoute(1,0,true);
    return;
  }
  const forced=route.some(m=>m.blocked&&state.mineSelection[1][m.i]);
  const resonance=state.environment.kind==='vein'&&(state.round-1)%state.environment.rules.period===0;
  if(state.round!==1&&!resonance&&!(profile.review&&(state.round%profile.review===0||forced)))return;
  // Compare actual transport distance, yield and visible pressure. Keep a
  // second lane for excess crew, but never send miners to a fully held face.
  const picks=[route[0].i];
  if(route[1]&&!route[1].blocked&&(profile.level>=7&&activeTroops(1).length>3||route[0].risk>0))
    picks.push(route[1].i);
  for(const i of picks)setMineRoute(1,i,true);
  for(const m of route)if(!picks.includes(m.i))setMineRoute(1,m.i,false);
}
// Only use visible enemy positions and friendly reservations.
function holdForAlly(cp,partners,opponents){
  if(cp.role!=='수호'||RegionEnvironment.inside(cp))return false;
  const adjacent=partners.filter(a=>attackDistance(cp,a)<=1&&
    attackDistance(cp,a.route?.at(-1)||a)<=1&&a.role!=='수호');
  if(!adjacent.length)return false;
  const defense=FieldAbilities.stat(cp,'defense');
  let threat=0;
  for(const e of opponents){
    const range=FieldAbilities.stat(e,'rng'); // Docked enemies can fire too.
    const sees=u=>basicAttackInRange(e,u,range)&&lineOfSight(e,u);
    if(!sees(cp))continue;
    const covered=adjacent.filter(sees);
    if(!covered.length)continue;
    const urgent=covered.some(a=>a.curhp<=a.hp*.55||['지원','저격','화력'].includes(a.role));
    threat+=FieldAbilities.stat(e,'atk')*(urgent?1.4:1);
  }
  return threat>0&&(threat*defense>=cp.atk*.48||threat>=cp.curhp);
}
function fieldPreference(cp,partners,opponents,miners){
  const aim=v=>v.route?.at(-1)||v;
  if(cp.faction==='union'){
    const shared=new Set(opponents.filter(t=>!baseImmune(t)&&partners.some(v=>{
      const p=aim(v);
      return basicAttackInRange(p,t,FieldAbilities.stat(v,'rng'))&&
        basicAttackSight(p,t,false,null,v,t);
    })));
    return (at,attack)=>shared.has(attack?.target) ? .55 : 0;
  }
  if(cp.faction==='black_comet'){
    const loaded=miners.filter(t=>t.carry>0&&!t.raided);
    return (at,attack,exposed)=>!loaded.length||exposed>1?0:
      attack?.kind==='suppress'&&loaded.some(t=>!dist(attack.to,t)) ? .85 :
      !attack&&loaded.some(t=>dist(t,at)<dist(t,cp)) ? .45 : 0;
  }
  if(cp.faction==='astra'){
    const wounded=partners.filter(v=>v.curhp<v.hp*.65);
    return (at,attack,exposed)=>-Math.min(2,exposed)*(1-cp.curhp/cp.hp)+
      Number(exposed<=1&&wounded.some(v=>attackDistance(aim(v),at)===1))*.8;
  }
  if(cp.faction==='monarch'){
    const relay=state.royalMarks.filter(m=>m.side===cp.side&&m.owner!==cp.id&&m.follow&&m.round<=state.round);
    return (at,attack,exposed)=>exposed<=1&&attack?.target&&relay.some(m=>!dist(m,at))?1:0;
  }
  return null;
}
// The five missions in each region share a teaching goal. Secondary
// preferences vary by terrain. The order is also used in mission intel.
const StageTactics=(()=>{
  const names=['수송 호위','화물 차단','광산 선점','부상병 추격','협공'];
  const secondary=[
    [2,0,4,1,3],
    [4,2,3,0,1],
    [1,3,0,4,2],
    [3,4,1,2,0]
  ];
  function styles(stage){
    const primary=(stage-1)%5;
    return [primary,secondary[Math.floor((stage-1)/5)]?.[primary]];
  }
  function label(stage){
    return styles(stage).map(i=>names[i]).join(' · ');
  }
  function preference(s,cp,plan,allies,partners,miners,distances){
    if(s.matchMode!=='campaign'||!s.campaignDifficulty||s.rival||cp.side!==1||
      !plan?.profile?.mission||plan.pressure||plan.dockWatch||plan.intercept||plan.breakout||
      ['raid','defend','bank'].includes(plan.mode)||!Number.isInteger(s.stageId)||s.stageId<1||s.stageId>20)return null;
    const [primary,secondary]=styles(s.stageId);
    const loaded=allies.filter(t=>t.carry>0);
    const convoy=loaded.length?loaded:allies;
    const cargo=miners.filter(t=>t.carry>0);
    // Only public occupied cells, carried ore, visible health and distance
    // to a working face of the existing objective. No new attack or route.
    function fit(kind,at,attack){
      switch(kind){
        case 0:return Number(convoy.some(u=>dist(u,at)===1));
        case 1:return Number(attack?.kind==='suppress'&&cargo.some(u=>!dist(u,attack.to)));
        case 2:{
          const d=distances[cellKey(at)];
          return d===0?1:d===1?.5:0;
        }
        case 3:{
          const t=attack?.target;
          return t?.id&&t.hp>0?Math.max(0,1-t.curhp/t.hp):0;
        }
        case 4:{
          const t=attack?.target;
          return Number(!!t&&partners.some(u=>
            basicAttackInRange(u,t,FieldAbilities.stat(u,'rng'))&&basicAttackSight(u,t)));
        }
      }
      return 0;
    }
    return (at,attack,exposed)=>exposed>1||attack?.kind==='carrier'?0:
      .9*fit(primary,at,attack)+.35*fit(secondary,at,attack);
  }
  return {label,preference};
})();

function orderEliteAI(cp,interdict=false,plan=null){
  if(state.matchMode==='friend')return;
  const range=FieldAbilities.stat(cp,'rng');
  const strategy=state.strategies[cp.faction];
  const press=cp.faction==='monarch'&&(!campaignSeat(cp.side)||!!state.rival);
  const opponents=state.captains.filter(u=>u.live&&u.side!==cp.side);
  const miners=state.troops.filter(t=>t.hp>0&&t.side!==cp.side&&!baseImmune(t));
  const allies=activeTroops(cp.side);
  const objective=plan?.mode==='contest'&&plan.target!==null?plan.target:plan?.route[0]?.i;
  const mine=state.mines[objective??state.environment.current??(cp.faction==='union'&&state.captains.some(u=>u.live&&u!==cp&&u.side===cp.side)?0:null)??((cp.id.charCodeAt(0)+FactionRegistry.index(cp.id)+1+state.round)%state.mines.length)];
  const mobilizeLead=cp.side===1&&state.corps&&storyBattle()&&!plan?.dockWatch&&
    (state.round===1||state.time<=BATTLE_STEP+1e-8)&&
    !state.captains.some(v=>v.live&&v.side===cp.side&&v.id<cp.id)&&
    !carrierAim(cp,0,cp)&&![...opponents,...miners].some(v=>
      basicAttackInRange(cp,v,range)&&basicAttackSight(cp,v));
  const raid=mobilizeLead&&state.round>1||(plan?plan.mode==='raid':cp.side===1&&state.round>=3&&undefendedCampaignDock());
  const intercept=plan?.mode==='defend'?oreDistance('defend'+state.site[1],border(state.site[1])):null;
  const dock=raid?oreDistance('raid'+state.site[0],border(state.site[0])):null;
  const faces=state.mineFaces[state.mines.indexOf(mine)]||[];
  const mineDistance=oreDistance('access'+state.mines.indexOf(mine),faces);
  const partners=state.captains.filter(u=>u.live&&u!==cp&&u.side===cp.side);
  const crowds=new Map([...opponents,...miners].map(u=>[u,[...opponents,...miners].filter(t=>t!==u&&attackDistance(t,u)<=1).length]));
  function roleValue(foe){
    if(cp.role==='화력')return crowds.get(foe)>.0?2:0;
    if(cp.role==='돌격')return (foe.id?foe.curhp:foe.hp)<cp.atk&&crowds.get(foe)?1.6:0;
    if(cp.role==='제어')return foe.id&&foe.mov>=3&&foe.suppressedRound!==state.round+1?1.5:0;
    return 0;
  }
  function targetValue(foe,at){
  if(state.corps)return 6-TrooperCorps.rank(cp,foe);
    if(cp.role==='저격'&&foe.id){
      const priority=({지원:2.6,저격:2.3,화력:2,제어:1.1})[foe.role]||0;
      return priority+(!lineOfSight(at,foe,false,null,cp)?1:0)+(foe.curhp<=cp.atk?1.3:0)+(1-foe.curhp/foe.hp);
    }
    if(press&&foe.id)return roleValue(foe)+2*(1-foe.curhp/foe.hp)+Number(foe.curhp<=cp.atk);
    const value=roleValue(foe);
    if(cp.role==='돌격'&&foe.curhp<cp.atk)return value+1;
    if(cp.role==='화력'&&crowds.get(foe)&&!opponents.concat(miners).some(t=>t!==foe&&attackDistance(foe,t)<=1&&lineOfSight(foe,t)&&lineOfSight(at,t,false,null,cp)))return 0;
    return value;
  }
  const preference=StageTactics.preference(state,cp,plan,allies,partners,miners,mineDistance)??
    ((!campaignSeat(cp.side)||state.rival)&&!raid&&!intercept&&!plan?.pressure&&!plan?.dockWatch
    ?fieldPreference(cp,partners,opponents,miners):null);
  const reservations=state.captains.filter(u=>u!==cp&&u.live&&u.side===cp.side&&u.route.length);
  const reservedGoals=new Set(reservations.map(u=>cellKey(u.route.at(-1))));
  const reservedPath=new Set(reservations.flatMap(u=>u.route.map(cellKey)));
  const approach=new Map(opponents.map(foe=>[foe,oreDistance('approach'+cellKey(foe)+'/'+range,basicAttackCells(foe,range,cp))]));
  let best=-Infinity,chosen;
  const routes=movementRoutes(cp,false);
  if(plan?.dockWatch)chosen=StoryOrders.coverDock(cp,plan.dockWatch,routes);
  for(const path of chosen?[]:routes.values()){
    const at=path.at(-1)||cp;
    const key=cellKey(at);
    let score=-(mineDistance[key]<0?fieldSize()**2:mineDistance[key])*(plan?.intercept?1.25:.45)-path.length*.08;
    if(intercept&&intercept[key]>=0)score-=Math.max(0,intercept[key]-1)*2;
    if(RegionEnvironment.inside(at))score-=cp.curhp<=state.environment.rules.damage?18:4;
    if(!plan?.intercept && allies.length && (cp.role==='수호'||cp.role==='지원'))score-=Math.min(...allies.map(t=>dist(t,at)))*.55;
    if(cp.role==='수호'||cp.role==='지원'){
      const adjacent=partners.filter(u=>attackDistance(u.route.at(-1)||u,at)<=1);
      if(cp.role==='수호'&&adjacent.some(u=>u.role==='화력'||u.role==='저격'||u.role==='지원'))score+=2.4;
      if(cp.role==='지원'&&adjacent.length)score+=Math.max(...adjacent.map(u=>(1-u.curhp/u.hp)*4));
    }
    if(reservedGoals.has(key))score-=5;
    score-=path.filter(p=>reservedPath.has(cellKey(p))).length*.35;
    const exposed=opponents.filter(e=>basicAttackInRange(e,at,FieldAbilities.stat(e,'rng'))&&basicAttackSight(e,at)).length;
    score-=exposed*(range>1?1.1:.35);
    if(cp.faction==='union'&&partners.length){
      // A guard can cover the gunner's intended position even while the
      // gunner is in transit. Ranged units prefer to finish behind a guard.
      const protectedLine=partners.some(u=>formationNeighbors(u.route?.at(-1)||u,at)&&
        (u.role==='수호'&&cp.rng>=2||cp.role==='수호'&&u.rng>=2));
      if(protectedLine)score+=1.15;
      if((cp.role==='화력'||cp.role==='저격')&&exposed>1)score-=.75;
    }
    if(cp.faction==='monarch'&&path.length){
      // Prefer relay paths that end in a legal attack. Do not reward
      // pointless loops or stepping out into several fields of fire.
      const arriving=opponents.some(u=>basicAttackInRange(at,u,range)&&basicAttackSight(at,u,false,null,cp));
      const inherited=path.some(p=>Succession.active(cp,p));
      if(arriving||mineDistance[key]>=0&&mineDistance[key]<mineDistance[cellKey(cp)])
        score+=(inherited?1.35:path.length>=2?.52:0)*(exposed>1?.25:1);
      if(cp.role==='돌격'&&arriving&&exposed===1)score+=.65;
    }
    if(strategy.formation)score+=strategy.formation*state.captains.filter(u=>u!==cp&&u.live&&u.side===cp.side&&formationNeighbors(u.route?.at(-1)||u,at)).length;
    if(exposed&&dist(cp,at)&&cp.curhp<cp.hp*.55)score+=1.0;
    if(strategy.survival)score-=strategy.survival*(1-cp.curhp/cp.hp)*exposed;
    if(raid&&dock[key]>=0){
      // Favor a legal shot, then a shorter path through the actual terrain.
      // Retain existing hazard, formation and friendly path penalties.
      const aim=carrierAim(cp,0,at);
      score+=aim?18:-3*dock[key];
      if(score>best){best=score;chosen={path,attack:aim?{kind:'carrier',to:aim}:null}}
      continue;
    }
    if(inHomeBerth(cp,at)&&![...opponents,...miners].some(v=>
      basicAttackInRange(at,v,range)&&basicAttackSight(at,v,false,null,cp))){
      // In a prolonged losing standoff, assess the same approach cost on
      // the dock as in the field. No funds, actions or damage are changed.
      if(mobilizeLead)score-=fieldSize()**2;
      if(plan?.breakout&&opponents.length){
        const foe=opponents.slice().sort((a,b)=>attackDistance(a,at)-attackDistance(b,at)||a.curhp-b.curhp||a.id.localeCompare(b.id))[0];
        if(!basicAttackInRange(at,foe,range)||!basicAttackSight(at,foe,false,null,cp)){
          const steps=approach.get(foe)[key];
          score-=Math.max(1,steps<0?fieldSize()**2:steps)*1.3;
        }
      }
      if(score>best){best=score;chosen={path,attack:null}}
      continue;
    }
    // One attack order: score a valid hull shot on its own, retaining
    // terrain, exposure and route costs. Do not add a second target's
    // value or the cost of pursuing it when we will fire on the hull.
    if(press){
      const hull=carrierAim(cp,1-cp.side,at);
      if(hull){
        score+=state.carrierHP[1-cp.side]<2*cp.atk?13:9;
        if(score>best){best=score;chosen={path,attack:{kind:'carrier',to:hull}}}
        continue;
      }
    }
    let attack=null;
    if(opponents.length){
      const ordered=opponents.slice().sort((a,b)=>attackDistance(a,at)-attackDistance(b,at)||a.curhp-b.curhp||a.id.localeCompare(b.id));
      const foe=ordered.filter(e=>basicAttackInRange(at,e,range)&&basicAttackSight(at,e,false,null,cp)).sort((a,b)=>targetValue(b,at)-targetValue(a,at))[0]||ordered[0],gap=attackDistance(at,foe);
      const steps=approach.get(foe)[key];
      const reachable=basicAttackInRange(at,foe,range)&&basicAttackSight(at,foe,false,null,cp);
      if(!reachable)score-=Math.max(1,steps<0?fieldSize()**2:steps)*1.3;
      if(reachable){score+=8+gap*.12+(cp.role==='저격'?Math.min(1.25,targetValue(foe,at)*.4):roleValue(foe));attack={kind:'attack',target:foe}}
    }
    const target=miners.filter(t=>basicAttackInRange(at,t,range)&&basicAttackSight(at,t,false,null,cp)).sort((a,b)=>(state.corps?TrooperCorps.rank(cp,a)-TrooperCorps.rank(cp,b):0)||b.carry-a.carry||roleValue(b)-roleValue(a)||a.hp-b.hp||a.lane-b.lane)[0];
    if(target && (plan?.pressure || !attack || state.corps&&attack.target&&TrooperCorps.rank(cp,target)<TrooperCorps.rank(cp,attack.target) || (!press||!attack?.target?.id)&&(interdict||strategy.cargo||cp.faction==='monarch')&&target.carry)){
      score+=plan?.pressure?(target.carry?16:12):target.carry?4+(strategy.cargo||0):2;
      attack={kind:'suppress',to:{x:target.x,y:target.y}};
    }
    if(!(plan?.profile?.mission===2&&storyBattle()&&!raid)&&(!attack||state.carrierHP[1-cp.side]<2*cp.atk)){
      const hull=carrierAim(cp,1-cp.side,at);
      if(hull){attack={kind:'carrier',to:hull};score+=!opponents.length||state.carrierHP[1-cp.side]<2*cp.atk?7:3}
    }
    if(!attack){
      const rock=state.environment.rocks.find(p=>basicAttackInRange(at,p,range)&&lineOfSight(at,p,true,null,cp)&&dist(at,p)<dist(at,{x:mine[0],y:mine[1]}));
      if(rock){attack={kind:'rock',to:tilePosition(rock)};score+=2}
    }
    if(!attack){
      const face=faces.filter(v=>basicAttackInRange(at,v,range)&&basicAttackSight(at,v,false,null,cp)).sort((a,b)=>dist(a,at)-dist(b,at))[0];
      if(face)attack={kind:'suppress',to:face};
    }
    if(preference&&attack?.kind!=='carrier')score+=preference(at,attack,exposed);
    if(plan?.mode==='escort'&&allies.length)
      score-=Math.max(0,Math.min(...allies.map(u=>attackDistance(u,at)))-1)*3.7;
    if(score>best){best=score;chosen={path,attack}}
  }
  // Difficulty is a campaign command policy. LAB can give both seats the full planner.
  const level=campaignSeat(cp.side)?campaignLevel():10;
  if(plan&&level>=7&&cp.curhp<=cp.hp*.23&&!raid&&!intercept&&!inHomeBerth(cp)&&!recallRemaining(cp)){
    const retreat=[...movementRoutes(cp,false).values()].find(p=>p.length&&inHomeBerth(cp,p.at(-1)));
    if(retreat&&planMove(cp,retreat.at(-1))&&planWithdraw(cp))return;
  }
  const roll=(salt)=>rand(state.round*97+FactionRegistry.index(cp.id)*23+salt+31*cp.side);
  const hullUnderFire=storyBattle()&&state.carrierHP[1]<state.carrierMaxHP&&plan?.dockWatch?.some(u=>u.firing);
  if(mobilizeLead&&chosen.path.length&&planMove(cp,chosen.path.at(-1)))return;
  if(campaignSeat(cp.side)&&!hullUnderFire&&roll(17)>(storyBattle()&&plan?.profile?.mission?plan.profile.accuracy:campaignProfile().accuracy)){
    // Spend a turn repositioning or watching the dock; no free attacks or resources.
    if(chosen.path.length&&roll(31)<.65)planMove(cp,chosen.path[0]);else planGuard(cp);
    return;
  }
  if(!plan?.dockWatch&&!raid&&chosen.attack?.kind!=='carrier'&&
      !(chosen.attack?.target?.curhp<=cp.atk)&&holdForAlly(cp,partners,opponents)&&planGuard(cp))return;
  // Fire immediately if we already have the same shot. A needless move
  // can be blocked, or put the weapon behind a new screen before firing.
  if(chosen.attack?.kind==='carrier'&&chosen.path.length&&carrierAim(cp,1-cp.side,cp))chosen.path=[];
  cp.route=chosen.path;if(cp.route.length)recordCommand(cp,'move');
  if(CoriumEnergy.enabled()&&cp.route.length){
    return;
  }
  if(chosen.attack?.kind==='cover'){planAttack(cp,chosen.attack.to);return}
  if(chosen.attack?.kind==='carrier'){planHullAttack(cp);return}
  if(chosen.attack?.kind==='rock'){planAttack(cp,chosen.attack.to);return}
  const target=chosen.attack?.target,aim=target||chosen.attack?.to,origin=cp.route.at(-1)||cp;
  if(!target&&!cp.route.length&&roll(19)<.45){planGuard(cp);return}
  if(!aim)return;
  const shared=state.captains.some(u=>u.side===cp.side&&u!==cp&&u.order?.to&&dist(u.order.to,aim)===0);
  const precise=cp.role==='저격'&&target&&targetValue(target,origin)>=2;
  if(target&&!precise&&(shared||roll(23)<(plan?.profile.level===5 ? .08 : .22))&&level>=4){
    const forward=target.sx==null?null:{x:target.x+Math.sign(target.x-target.sx),y:target.y+Math.sign(target.y-target.sy)};
    const choices=[forward,...neighbors(target.x,target.y).sort((a,b)=>dist(a,cp)-dist(b,cp))];
    const prediction=choices.find(t=>t&&dist(t,target)===1&&!foeAt(cp,t)&&basicAttackInRange(origin,t,range)&&basicAttackSight(origin,t,false,null,cp));
    if(prediction&&planAttack(cp,prediction))return;
  }
  planAttack(cp,aim);

}
function handPrice(side=0){
  return state.handExchanges?.[side]?CFG.tokenSwapCost:0;
}
function handEligible(side=0){
  if(state.phase!=='command')return false;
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
  spendCorium(side,price,2);
  state.handExchanges[side]++;
  return true;
}
function shuffleFieldHand(){
  if(!canManageField()||!state.hand.length)return false;
  if(state?.matchMode==='friend')return handEligible(0)&&FriendField.send({type:'shuffle',drawCount:state.handExchanges[0]});
  if(!swapFullHand(0)){
    if(state.corium[0]<handPrice())rejectAction('코리움 부족');
    return false;
  }
  uiSound(FactionRegistry.get(state.teams[0]).audio.flip);updateHUD();return true;
}
function troopUpgradePrice(side,index){
  const level=state.upgrades[side][index];
  if(level>=CFG.carrierMaxLevel-1)return null;
  if(index===2)return state.economy.expansionCost[level]??null;
  if(index!==0&&index!==1)return null;
  return Math.round(100*1.35**level/10)*10;
}
function applyTrooperUpgrade(side,index){
  if(state.corps)return false;
  const cost=troopUpgradePrice(side,index);
  if(!canManageField()||cost==null||state.corium[side]<cost)return false;
  if(state?.matchMode==='friend')return !side&&FriendField.send({type:'upgrade',index});
  spendCorium(side,cost,3);state.upgrades[side][index]++;
  if(index===0)for(const troop of state.troops){
    if(troop.side===side&&troop.hp>0){troop.maxhp+=state.economy.trooperCombat.hpPerLevel;troop.hp+=state.economy.trooperCombat.hpPerLevel}
  }
  return true;
}
// A bounded, public-board snapshot at one command window. No player ID,
// private orders or end-of-game information enters the prediction features.
function campaignFeatures(){
  const ratio=n=>Math.min(1,Math.max(0,n));
  const sides=[0,1].flatMap(side=>[
    ratio(state.corium[side]/CFG.goal),
    ratio(state.carrierHP[side]/state.carrierMaxHP),
    ratio(activeTroops(side).length/12),
    ratio(state.captains.filter(u=>u.live&&u.side===side).length/3),
    ratio(state.richDeposits[side]/Math.max(1,state.deposits[side]))
  ]);
  return [missionNumber(state.stageId)/5,...sides];
}

function storyBattle(){
  return state.matchMode==='campaign'&&state.campaignDifficulty&&!!state.missionStats&&!state.rival;
}

function campaignRole250(role,faction,mode,field){
  // Only visible allies and the AI's own affordable hand affect deployment.
  if(mode==='defend'&&role==='수호')return 3;
  const has=key=>field.some(u=>u.role===key);
  if(faction==='union')return Number(role===(has('수호')?'화력':'수호'));
  if(faction==='black_comet')return Number(role===(mode==='raid'?'돌격':'제어'));
  if(faction==='astra')return Number(role==='지원'&&field.length>0&&!has('지원'));
  if(faction==='monarch')return Number(role==='돌격'&&!has('돌격'));
  return 0;
}
function convoyOrders250(plan,index){
  // R6–8: intercept exposed cargo. R9–11: one scout can make a raid.
  // The next six-round cycle requires a new public trigger. A local guard
  // stays with the convoy even when the other unit takes the opening.
  const r=state.round;
  if(plan.mode==='defend')return plan;
  if(!index&&r>=9&&plan.mode==='raid'&&(r-9)%6<3)return plan;
  if(!index&&r>=6&&plan.pressure&&(r-6)%6<3)return {...plan,mode:'contest'};
  return {...plan,mode:'escort',target:null,pressure:false,intercept:false};
}

  function regular260(){
    return state.matchMode==='campaign'&&!state.rival&&(storyBattle()||!state.campaignDifficulty);
  }
  function watch260(side){
    if(!regular260())return false;
    // A two-cell patrol is helpful against a committed raid. Recalling
    // a healthy raiding party to chase a distant miner exposes both lanes.
    const hostile=state.teams[1-side]==='monarch'&&state.round<=12;
    const weak=state.carrierHP[side]<=state.carrierMaxHP*.70;
    return state.teams[side]==='black_comet'&&(storyBattle()||weak)||hostile&&storyBattle();
  }
  function bank260(side){
    if(!regular260()||state.teams[side]!=='union'||state.round<16||activeTroops(side).length<4)return false;
    if(side===0&&storyBattle()&&state.stageId>=11&&state.stageId<=13&&
       state.environment.kind==='vein'&&activeTroops(side).length<8)return false;
    const amount=state.corium[side];
    if(storyBattle()&&activeTroops(side).length<6&&amount<CFG.goal*.52)return false;
    return amount>=CFG.goal*.52||amount>=CFG.goal*.30&&amount+6*state.deposits[side]/(state.round-1)>=CFG.goal;
  }
  function role260(side,id,field,guard){
    const u=unitById(id),same=field.filter(a=>a.role===u.role).length;
    const ranged=u.rng>1&&!field.some(a=>a.rng>1);
    const cover=u.role==='수호'||u.role==='제어';
    const breakLine=state.captains.some(a=>a.live&&a.side!==side&&a.role==='지원');
    return (guard&&cover?3:0)+(guard&&ranged?1:0)+(breakLine&&ranged?1:0)
      +(field.length&&ranged?.65:0)-(same?.8:0)-(u.role==='지원'&&!field.length?.6:0);
  }
  function trade260(side){
    if(state.phase!=='command'||!handEligible(side))return;
    const hand=side?state.enemyHand:state.hand,pile=side?state.enemyLibrary:state.library;
    const cash=state.corium[side],fee=handPrice(side);
    const field=state.captains.filter(u=>u.live&&u.side===side);
    if(field.length>=3||!border(state.site[side]).some(t=>deploymentCell(side,t)))return;
    const own=id=>canRedeploy(side,id)&&deployCost(side,id)<=cash;
    const guard=!!dockAlarm(side);
    const cover=id=>['수호','제어'].includes(unitById(id).role);
    const need=guard&&!field.some(u=>cover(u.id))&&!hand.some(id=>own(id)&&cover(id));
    if(hand.some(own)&&!need)return;
    // A paid exchange must expose a usable reserve and leave a recruit's
    // price untouched. At most one paid exchange per battle, never on spec.
    if(fee&&(state.handExchanges[side]>=2||!guard||state.corium[side]>=CFG.goal*.8||bank260(side)))return;
    if(pile.some(id=>own(id)&&(!need||cover(id))&&deployCost(side,id)+fee+(fee?state.economy.recruitCost:0)<=cash))
      swapFullHand(side);
  }
  // Arrival of the second escort, earliest supply interdiction, cap on
  // aim accuracy. The first lesson and the second mission retain their clocks.
  const pacing260=[
    [0,15,.53],[0,10,.60],[10,9,.68],[8,8,.76],[5,7,.87],
    [0,14,.53],[0,9,.60],[9,8,.70],[6,7,.80],[5,7,.86],
    [0,13,.49],[0,9,.58],[10,8,.66],[6,7,.77],[4,7,.88],
    [0,12,.53],[0,8,.60],[11,8,.64],[5,7,.82],[4,6,.90]
  ];
  function exposedLane301(route,freight){
  const totals=new Map();
  for(const t of freight){
    if(t.carry<=0||baseImmune(t))continue;
    let index=-1,near=2;
    for(const {i} of route){
      const gap=Math.min(...state.mineFaces[i].map(p=>attackDistance(t,p)));
      if(gap<near||gap===near&&i<index){index=i;near=gap}
    }
    if(index>=0)totals.set(index,(totals.get(index)||0)+t.carry);
  }
  let best=null,amount=0;
  for(const lane of route){
    const load=totals.get(lane.i)||0;
    if(load>amount){best=lane;amount=load}
  }
  return best;
}
  function pace260(plan){
    if(!storyBattle()||!plan.profile.mission)return plan;
    const step=pacing260[state.stageId-1];
    if(!step)return plan;
    const [second,cut,accuracy]=step,m=plan.profile.mission;
    const recovering301=m===4&&state.round>=cut&&state.captains.some(c=>
      c.live&&c.side===0&&!inHomeBerth(c)&&Number.isFinite(c.healedAt)&&
      c.healedAt<=state.elapsed&&state.elapsed-c.healedAt<=CFG.command+10);
    if(recovering301&&plan.mode!=='defend'){
      const home=border(state.site[1]);
      const nearby=state.captains.filter(c=>c.live&&c.side===0&&!inHomeBerth(c)&&
        home.some(p=>attackDistance(c,p)<=1));
      if(nearby.length){
        plan.mode='defend';
        plan.dockWatch=nearby.map(c=>({...tilePosition(c),aim:tilePosition(c),hp:c.curhp,
          aboard:home.some(p=>!dist(c,p)),firing:!!carrierAim(c,1,c)}));
        plan.profile.escorts=Math.max(2,plan.profile.escorts);
      }
    }
    if(m>1&&plan.mode!=='defend'&&watch260(1)){
      const alarm=dockAlarm(1);
      if(alarm){
        plan.mode='defend';plan.dockWatch=alarm.threats;
        plan.profile.escorts=Math.max(plan.profile.escorts,alarm.slots);
      }
    }
    if(plan.mode==='defend')return plan;
    plan.profile.accuracy=accuracy;
    if(second&&state.round<second)plan.profile.escorts=Math.min(plan.profile.escorts,1);
    // Leave room to withdraw before a second burst in the regional final.
    if(m===5&&state.round<cut&&plan.mode==='raid'&&state.captains.some(c=>c.side===0&&c.live))plan.mode='contest';
    const freight=activeTroops(0).filter(t=>t.carry>0&&!inHomeBerth(t));
    const ahead=state.corium[0]-state.corium[1]>=CFG.goal*.09;
    const support=state.captains.some(c=>c.live&&c.side===0&&c.role==='지원');
    // When a support formation has established a public economy lead,
    // contest its convoy and supply a fourth miner instead of chasing tanks.
    if(m>1&&support&&ahead&&state.round>=cut&&activeTroops(0).length>=4)
      plan.profile.crew=Math.max(4,plan.profile.crew);
    if(recovering301&&state.round<=20&&activeTroops(0).length>=4&&
       plan.mode!=='bank'&&plan.mode!=='raid')plan.profile.crew=Math.max(6,plan.profile.crew);
    if(state.round>=cut&&m>1&&freight.length&&(ahead||support&&freight.length>=2)&&
      plan.mode!=='raid'&&plan.mode!=='bank'&&(state.round-cut)%5<2){
      const lane=recovering301?exposedLane301(plan.route,freight):plan.route.find(l=>l.cargo>0);
      if(recovering301&&lane)plan.intercept=true;
      if(lane){plan.mode='contest';plan.target=lane.i;plan.pressure=true;plan.freight260=true}
    }
    return plan;
  }

function storyBudget(side){
  if(!storyBattle())return null;
  const balance=state.corium[side],income=state.deposits[side]/Math.max(1,state.round-1);
  // Never count carried ore as a deposit. Bank when four average rounds could
  // close the game, and keep paying for emergency cover at a threatened dock.
  const bank=bank260(side)||balance>=CFG.goal*.8||balance>=CFG.goal*.6&&balance+income*4>=CFG.goal;
  const grow=!bank&&state.round<=19&&balance<CFG.goal*.65;
  const overextended=state.round>=12&&balance<state.corium[1-side]&&state.deposits[side]<state.coriumSpent[side]+CFG.goal*.25;
  return {bank,grow:grow&&!overextended,crew:overextended?7:grow?13:11,overextended};
}
function campaignOrders(interdict){
  if(state.round===4&&!state.aiSample){
    state.aiSample=campaignFeatures();
    if(state.tacticalStats)state.tacticalStats.aiSample=state.aiSample;
  }
  const plan=pace260(StoryOrders.orders(assessCampaign())),{profile,mode}=plan;
  chooseCampaignRoutes(plan);
  const active=()=>state.captains.filter(c=>c.live&&c.side===1);
  const recruit=state.economy.recruitCost;
  if(!state.corps&&activeTroops(1).length<2)produceTrooper(1);
  // On the second mission, commit the last reserve once the library is empty.
  const lastReserve=!profile.mission&&profile.level===3&&!state.enemyLibrary.length&&state.enemyHand.length===1;
  const planned=Math.max(state.corps&&storyBattle()?1:0,
    (profile.level===1&&state.round<4?0:profile.escorts)+Number(lastReserve||profile.level===10&&mode==='raid'));
  // Near insolvency keep one intercepting squad in play and reserve a
  // recruit. Never limit an emergency screen or the finale's raid itself.
  const austere=storyBudget(1)?.overextended&&mode!=='defend'&&mode!=='raid';
  const slots=austere?Math.min(planned,1):plan.profile.mission===5&&storyBattle()&&mode!=='defend'&&state.round<pacing260[state.stageId-1][0]?Math.min(1,planned):planned;
  const hand=()=>state.enemyHand.filter(id=>canRedeploy(1,id));
  const save=mode==='bank'||(mode!=='defend'&&storyBudget(1)?.bank);
  if(storyBattle()&&!save&&active().length<slots)trade260(1);
  while(active().length<slots&&(!save||!active().length&&state.corium[1]<CFG.goal*.8)){
    const affordable=hand().filter(id=>deployCost(1,id)<=state.corium[1]);
    // A threatened home lane needs a screen, otherwise avoid a duplicate role.
    const score=id=>{
      const u=unitById(id);
      const cover=mode==='defend'&&u.role==='수호';
      return (cover?4:0)+(active().some(c=>c.role===u.role)?0:2)-deployCost(1,id)/500;
    };
    if(profile.level>=7)affordable.sort((a,b)=>score(b)-score(a));
    if(profile.mission&&state.matchMode==='campaign'&&!state.rival){
      const featured=id=>Number(unitById(id).role==='저격'&&!active().some(u=>u.role==='저격'))*2+
        Number(state.round>=8&&id===state.squadIds[1][0]);
      const affinity=id=>profile.mission>=3&&storyBattle()?
        campaignRole250(unitById(id).role,state.teams[1],mode,active()):0;
      const priority=id=>featured(id)*2+affinity(id)+(storyBattle()&&(mode==='defend'||profile.mission>=3&&active().length)?role260(1,id,active(),mode==='defend'):0);
      affordable.sort((a,b)=>priority(b)-priority(a));
    }
    const spot=border(state.site[1]).find(p=>deploymentCell(1,p));
    if(!spot||!affordable.length||!deployElite(1,affordable[0],spot))break;
  }
  if(state.rival){
    screenOrders(1,active().sort((a,b)=>a.id.localeCompare(b.id)),dockAlarm(1),
      interdict||mode==='contest'&&plan.target!==null,profile.level,plan);
  }else for(const [index,cp] of active().sort((a,b)=>a.id.localeCompare(b.id)).entries())
    orderEliteAI(cp,interdict||mode==='contest'&&plan.target!==null,StoryOrders.forUnit(plan,index));
  if(state.corps)TrooperCorps.ai(1);else if(!save&&!austere){
    const waiting=active().length<slots?hand():[];
    const reserve=waiting.length?Math.min(...waiting.map(id=>deployCost(1,id))):recruit;
    const budget=()=>state.corium[1]-reserve;
    const count=activeTroops(1).length;
    // Local haulers on the first two maps, staged expansion on the third.
    const goal=profile.level===1&&state.enemyHand.length ? 3:
      profile.crew;
    if(count<goal&&count>=troopCapacity(1)&&budget()>=(troopUpgradePrice(1,2)??Infinity)+recruit)
      applyTrooperUpgrade(1,2);
    if((profile.level>=5||state.round%2===0)&&count<goal&&budget()>=recruit)produceTrooper(1);
    if((!profile.mission&&profile.level>=7||plan.pressure&&profile.level>=5)&&count>=3&&state.round<=10&&active().length){
      const index=mode==='defend'||state.upgrades[1][1]>state.upgrades[1][0]+1?0:1;
      const price=troopUpgradePrice(1,index);
      if(price!=null&&budget()>=price+recruit&&state.upgrades[1][index]<(profile.level===10?3:1))
        applyTrooperUpgrade(1,index);
    }
  }
  state.ready[1]=true;
}

// Preserve the standard LAB policy for both seats outside a campaign and
// for the reference controller playing the human seat in comparative runs.
function dockAlarm(side){
  const home=border(state.site[side]),fleet=state.teams[side];
  const threats=[];
  for(const enemy of state.captains){
    if(!enemy.live||enemy.side===side||inHomeBerth(enemy))continue;
    const aim=home.reduce((a,b)=>attackDistance(enemy,b)<attackDistance(enemy,a)?b:a);
    const gap=attackDistance(enemy,aim);
    const canFire=!!carrierAim(enemy,side,enemy);
    if(gap>(watch260(side)?2:1)&&!canFire)continue;
    const firing=storyBattle()&&canFire;
    threats.push({x:enemy.x,y:enemy.y,hp:enemy.curhp,aim:firing?tilePosition(enemy):aim,aboard:gap===0,canFire,firing});
  }
  const landed=threats.filter(u=>u.aboard||u.canFire).length;
  if(!landed&&!(watch260(side)&&threats.length)&&!(fleet==='monarch'&&threats.length&&state.carrierHP[side]<=state.carrierMaxHP*.55))return null;
  // Don't commit the entire field or abandon a nearly secured ore win.
  const urgent=state.carrierHP[side]<=state.carrierMaxHP*.35;
  if(!urgent&&state.corium[side]>=CFG.goal*.94)return null;
  return {threats,slots:Math.min(2,Math.max(1,landed)+Number(urgent)),home};
}
function screenOrders(side,units,alarm,interdict,level,fallback=null){
  const picks=new Set();
  if(alarm){
    const response=u=>Math.min(...alarm.home.map(p=>attackDistance(p,u)))-u.rng-Math.min(2,u.mov)*.25;
    const nearest=units.filter(u=>!carrierAim(u,1-side,u)).sort((a,b)=>response(a)-response(b));
    for(const u of nearest.slice(0,alarm.slots))picks.add(u);
  }
  for(const cp of units){
    const plan=picks.has(cp)?{mode:'screen',route:[],profile:{level},dockWatch:alarm.threats}:fallback;
    orderEliteAI(cp,interdict,plan);
  }
}
function AIplan(side=1,interdict=false) {
  if(state.matchMode==='friend')return;
  if(state.ready[side])return;
  if(regular260()){
    if(!campaignSeat(side)){
      if(!storyBattle()&&state.round===1&&!handPrice(side)&&handEligible(side)&&
         !(side?state.enemyHand:state.hand).some(id=>deployCost(side,id)<=state.corium[side]))swapFullHand(side);
      else trade260(side);
    }
  }else if(state.round===1&&state.phase==='command'&&!handPrice(side)&&handEligible(side)&&
     !(side?state.enemyHand:state.hand).some(id=>deployCost(side,id)<=state.corium[side]))swapFullHand(side);
  if(campaignSeat(side))return campaignOrders(interdict);
  const level=state.campaignDifficulty?campaignLevel():10;
  const hand=side===0?state.hand:state.enemyHand;
  const recruit=state.economy.recruitCost;
  if(!state.corps&&activeTroops(side).length<2)produceTrooper(side);
  const alive=()=>state.captains.filter(c=>c.live&&c.side===side);
  if(state.round>=4&&state.round%4===0){
    const risk=state.mines.map((_,index)=>{
      const faces=state.mineFaces[index];
      let score=0;
      for(const e of state.captains)if(e.live&&e.side!==side)score+=Math.max(0,3-Math.min(...faces.map(p=>attackDistance(e,p))));
      return score;
    });
    const safest=Math.min(...risk);
    if(storyBudget(side)?.overextended){
      // When stuck in a losing reinvestment loop, keep a short lane instead of
      // distributing the whole crew across all mines under pressure.
      const steps=mineDistancesFromDock(side);
      const nearest=steps.indexOf(Math.min(...steps.slice(1)),1);
      const open=risk.map((r,i)=>Number.isFinite(steps[i])&&(i===nearest||r<=safest+1&&i===0));
      if(!open.some(Boolean))open[risk.indexOf(safest)]=true;
      for(const [i,on] of open.entries())setMineRoute(side,i,on);
    }else for(const [i,r] of risk.entries())setMineRoute(side,i,r<=safest+1);
  }
  if(state.environment.kind==='vein'&&(state.round-1)%state.environment.rules.period===0&&state.round>1){
    const active=state.environment.current,steps=mineDistancesFromDock(side);
    const closest=steps.indexOf(Math.min(...steps));
    for(let i=0;i<steps.length;i++)setMineRoute(side,i,i===active||i===closest);
  }
  const policy=storyBudget(side);
  const slots=Math.min(3,1+Math.floor(level/3)),crewGoal=policy?.crew??15;
  const alarm=dockAlarm(side);
  const bank=policy?.bank||bank260(side)||state.round>=20&&state.corium[side]>=1100;
  while(alive().length<slots&&(!bank||!alive().length&&state.corium[side]<1500||alarm&&alive().length<alarm.slots)){
    const legal=key=>canRedeploy(side,key)&&deployCost(side,key)<=state.corium[side];
    let id=hand.find(legal);
    if(regular260()&&!policy&&alarm&&state.carrierHP[side]<state.carrierMaxHP*.55){
      const rank=key=>role260(side,key,alive(),alarm);
      id=hand.filter(legal).sort((a,b)=>rank(b)-rank(a))[0];
    }else if(policy&&(alarm||policy.overextended)){
      const score=key=>campaignRole250(unitById(key).role,state.teams[side],alarm?'defend':'contest',alive())
        -deployCost(side,key)/(alarm?500:150);
      id=hand.filter(legal).sort((a,b)=>score(b)-score(a))[0];
    }
    const spot=border(state.site[side]).find(p=>deploymentCell(side,p));
    if(!id||!spot||!deployElite(side,id,spot))break;
  }
  screenOrders(side,alive().sort((a,b)=>a.id.localeCompare(b.id)),alarm,interdict,level);
  if(state.corps){TrooperCorps.ai(side);state.ready[side]=true;return}
  const escorts=alive().length,count=activeTroops(side).length;
  // With an open berth, bank the actual cost of a legal hand token.
  // Emergency recruiting above still protects the mining loop.
  const waiting=escorts<slots?hand.filter(id=>canRedeploy(side,id)):[];
  const reserve=waiting.length?Math.min(...waiting.map(id=>deployCost(side,id))):recruit;
  const budget=()=>state.corium[side]-reserve;
  if(!bank&&(!policy||policy.grow)&&count<crewGoal&&count>=troopCapacity(side)&&budget()>=(troopUpgradePrice(side,2)??Infinity)+recruit){
    applyTrooperUpgrade(side,2);
  }
  if((!policy||count<3||(!policy.bank&&(!bank||count<7)))&&count<Math.min(troopCapacity(side),crewGoal)&&budget()>=recruit)produceTrooper(side);
  if(!bank&&(!policy||policy.grow)&&escorts&&count>=3){
    const threatened=state.captains.some(c=>c.live&&c.side!==side&&activeTroops(side).some(t=>attackDistance(c,t)<=2));
    const index=threatened||state.upgrades[side][1]>state.upgrades[side][0]?0:1;
    const price=troopUpgradePrice(side,index);
    if(price!=null&&budget()>=price+recruit&&state.upgrades[side][index]<Math.min(index===1?3:2,1+Math.floor(level/2)))applyTrooperUpgrade(side,index);
  }
  state.ready[side]=true;
}
// Only a one-step move into an initially adjacent stationary ally can create a reciprocal exchange.
function assignAlliedExchanges(){
  if(CoriumEnergy.enabled())return new Set();
  const fleet=state.captains.filter(cp=>cp.live);
  const stationary=new Map(fleet.filter(cp=>!cp.route.length).map(cp=>[cellKey(cp),cp]));
  const receivers=new Set();
  for(const mover of fleet.filter(cp=>cp.route.length).sort((a,b)=>a.id.localeCompare(b.id))){
    const goal=cellKey(mover.route.at(-1)),ally=stationary.get(goal);
    if(!ally||ally.side!==mover.side||RolePassives.suppressed(ally)||mover.route.length!==1||dist(mover,ally)!==1)continue;
    if(fleet.some(cp=>cp!==mover&&cp.side===mover.side&&cp.route.length&&cellKey(cp.route.at(-1))===goal))continue;
    if(['skill/FM05','skill/FB03'].includes(ally.commands?.[0]))continue;
    ally.route=[tilePosition(mover)];
    ally.exchangeLeader=mover;receivers.add(ally);
  }
  return receivers;
}
function scheduleAlliedMoves(fleet){
  const units=fleet.filter(cp=>cp.route.length).sort((a,b)=>a.id.localeCompare(b.id));
  if(!units.length)return 0;
  const paths=units.map(cp=>[cp,...cp.route].map(cellKey));
  const stationary=new Set(fleet.filter(cp=>!cp.route.length).map(cellKey));
  const seen=new Set(stationary);
  let overlap=false;
  for(const path of paths)for(const cell of path){if(seen.has(cell))overlap=true;seen.add(cell)}
  for(const cp of units)cp.walkSlots=null;
  if(!overlap)return Math.max(...units.map(cp=>cp.route.length));

  // Find the shortest schedule that completes the most ordered steps. Following an ally
  // takes the next slot. A direct exchange uses two separate passing lanes in one slot.
  const start=units.map(()=>0),root={pos:start,score:0},queue=[root],visited=new Set([start.join()]);
  const goal=units.reduce((sum,cp)=>sum+cp.route.length,0);
  let best=root;
  for(let n=0;n<queue.length;n++){
    const node=queue[n],pos=node.pos;
    if(node.score>best.score)best=node;
    if(node.score===goal)break;
    const here=paths.map((path,i)=>path[pos[i]]);
    for(let mask=1;mask<(1<<units.length);mask++){
      const next=pos.slice(),targets=new Set();
      let score=node.score,ok=true;
      for(let i=0;i<units.length&&ok;i++){
        if(!(mask&(1<<i)))continue;
        const cell=paths[i][++next[i]],occupant=here.indexOf(cell);
        const exchange=occupant>=0&&(mask&(1<<occupant))&&paths[occupant][pos[occupant]+1]===here[i];
        ok=cell!=null&&!stationary.has(cell)&&!targets.has(cell)&&(occupant<0||exchange);
        targets.add(cell);score++;
      }
      const key=next.join();
      if(!ok||visited.has(key))continue;
      visited.add(key);queue.push({pos:next,score,parent:node,mask});
    }
  }
  const slots=[];
  for(let node=best;node.parent;node=node.parent)slots.push(node.mask);
  slots.reverse();
  units.forEach((cp,i)=>{cp.walkSlots=[];slots.forEach((mask,slot)=>{if(mask&(1<<i))cp.walkSlots.push(slot)})});
  return slots.length;
}
const FIELD_STEP_SECONDS=1;
const ELITE_TEMPO=1.5;
function troopTime785(){return FIELD_STEP_SECONDS}
function startCarrierVoyage(e){
  const from=state.site[e.side],delta=(e.site-from+6)%4-2;
  if(state.missionStats&&e.side===0&&e.site!==from)state.missionStats.sails++;
  state.site[e.side]=e.site;
  state.voyages[e.side]={from,delta,at:state.elapsed};
  audio('departure',border(state.site[e.side])[1]);
  queueMotionCue(.45,'thrust',null,e.side);
  queueMotionCue(1.1,'docking',null,e.side);
}
function phaseAction(){
  if(typeof cancelTokenGesture==='function')cancelTokenGesture();
  if(drawer||selectedTag)hidePanels();
  state.settlingCommand=false;
  state.phase='action';state.left=CFG.action;state.time=0;state.ready=[false,false];
  for(const u of [...state.captains,...state.troops])if(u.awaitLaunch){
    delete u.awaitLaunch;
    if(u.id)u.entryAt=state.hatchAt[u.side]=state.elapsed;
    else u.crewSpawnAt=state.elapsed;
  }
  for(const e of state.events)if(e.type==='carrier')startCarrierVoyage(e);
  state.events=[];
  if(state.tacticalStats){state.tacticalStats.rounds++;state.tacticalStats.damage=0}
  state.report={moved:0,blocked:0,kills:0,losses:0,loot:0};
  const exchanged=assignAlliedExchanges();
  for(const cp of state.captains){
    if(!cp.live)continue;
    cp.walkIndex=0;cp.shotsFired=0;cp.windup=null;cp.missReason=null;cp.attackClosed=false;
    if(CoriumEnergy.enabled()){
      cp.lastFoe786=cp.chase786=null;
      cp.autoShotsLeft=attackCount(cp);
      cp.tileNextAt=0;cp.predictionExpired=false;
      cp.pursuitMark=null;cp.pursuitAim=null;
      cp.energyNext=state.elapsed;
    }
    cp.motion=motionPlan(cp,exchanged.has(cp));
    if(CoriumEnergy.enabled()){delete cp.post785;cp.rejoining=false;delete cp.idlePostAt}
    if(globalThis.CoriumEnergy?.enabled()){
      cp.autoMoveLeft=0;
      cp.motion.fireBudget=cp.autoShotsLeft;
    }
    cp.commands=(cp.commands||[]).filter(key=>key.startsWith('skill/')?cp.skillTargets?.[key]:
      key==='move'?cp.route.length||cp.holdOrdered:key==='withdraw'||cp.order?.kind===key);
    if(cp.route.length&&!cp.exchangeLeader&&!cp.commands.includes('move'))(cp.commands??=[]).unshift('move');
    if(cp.order)recordCommand(cp,cp.order.kind);if(state.matchMode==='training-mock'&&!cp.side&&cp.commands.length>1)cp.trainingChains=(cp.trainingChains||0)+1;
    cp.actionIndex=0;cp.actionAt=null;cp.exchangeAt=null;cp.skillStarted=false;cp.nextMoveAt=0;cp.commandTransition=null;
    if(cp.suppressedRound===state.round&&cp.motion.path.length>=cp.motion.budget)RolePassives.metric('suppressedBudgetUsed',1);
    if(state.tacticalStats){const row=state.tacticalStats.units[cp.id]??={moves:0,arrivals:0,guards:0,orders:0,landed:0,damage:0,guardDamage:0};if(cp.route.length)row.moves++;if(cp.order?.kind==='guard')row.guards++;if(cp.order?.kind==='attack')row.orders++}
    if(cp.order?.kind==='guard'){
      cp.guardFocus=null;cp.nextGuardAt=null;cp.intercepts=0;
    if(CoriumEnergy.enabled())cp.guardFocus=findGuardTarget(cp);
      cp.order.volleys=attackCount(cp);
      // Volleys define the cadence and damage of ten seconds of overwatch,
      // not a per-round ammunition limit. Actual phase duration limits firing.
    }
    if(cp.order?.kind==='attack'){cp.order.budget=attackCount(cp);cp.order.remaining=cp.order.budget}
  }
  // A guard stance does not extend finite orders; guard-only rounds last ten seconds.
  const queued=state.captains.filter(cp=>cp.live).map(cp=>cp.commands||[]);
  const onlyGuard=queued.some(keys=>keys.includes('guard'))&&queued.every(keys=>keys.every(key=>key==='guard'));
  // Keep a short, predictable window for reactive skills on moving or
  // attacking turns. Never delay an empty turn or add time between orders.
  const reactive=state.captains.some(cp=>cp.live&&(cp.route.length||cp.order?.kind==='attack'));
  state.responseWindow=reactive?SKILL_RESPONSE_SECONDS:0;
  state.actionMinimum=onlyGuard?volleyWindow:0;
  state.actionBudget=Math.max(volleyWindow,...state.captains.filter(cp=>cp.live).map(cp=>(cp.commands||[]).reduce((sum,key)=>sum+(key==='move'?3:key==='attack'?volleyWindow:key==='guard'||key==='withdraw'?0:Math.max(0,FieldAbilities.skillFor(cp,key.slice(6))?.castTime||0)+BATTLE_STEP)+2*BATTLE_STEP,0)));
  state.actionDeadline=Math.max(CFG.actionSafety,state.actionBudget+5);state.left=state.actionBudget;
  if(CoriumEnergy.enabled()){
    state.actionMinimum=0;state.pursuitWindowEnd=null;
    state.actionBudget=state.actionDeadline=state.left=CFG.action;
  }
  state.nextSkillThink=0;state.step=0;state.nextStep=0;state.repairing=false;
  [0,1].forEach(side=>scheduleAlliedMoves(state.captains.filter(cp=>cp.live&&cp.side===side)));
  state.stepTime=FIELD_STEP_SECONDS/ELITE_TEMPO;
  CaptainOrders.begin();
  phasePanels();updateHUD();
}
function phasePanels(){
  if(!selection?.live){hidePanels();return}
  selection.mode=null;pointer.preview=null;
  if(typeof renderCaptain==='function'){popup='captain';$('aimCancel').hidden=true;renderCaptain()}
}
function motionPlan(cp,exchanged=false){
  const start={x:cp.x,y:cp.y},goal=cp.route.at(-1);
  const budget=Math.max(exchanged?cp.route.length:0,Math.floor(FieldAbilities.stat(cp,'mov')));
  return {start,goal:goal&&{...goal},path:cp.route.slice(),actual:[],budget,remaining:budget,status:goal?'moving':'done',arrived:false,
    banned:new Set(),replans:0,contacts:0,waits:0,failure:null};
}
function motionNote(cp,text){
  if(cp.feedback?.text!==text||cp.feedbackRound!==state.round){
    cp.feedback={text,at:state.elapsed};cp.feedbackRound=state.round;
  }
}
function stopMotion(cp,reason){
  const m=cp.motion;
  m.status='done';m.path=[];cp.walkIndex=cp.route.length;
  if(reason&&!m.failure){
    m.failure=reason;motionNote(cp,reason);
    if(!cp.side)state.report.blocked++;
  }
}
// Breadth first search on the current occupancy. The first equally good path wins;
// the origin is also a candidate, so a fallback must actually improve the position.
function repairRoute(cp,occupied){
  const m=cp.motion,origin=cellKey(cp),queue=[{at:cp,path:[]}],seen=new Set([origin]);
  let best=queue[0],gap=dist(cp,m.goal);
  for(let n=0;n<queue.length;n++){
    const {at,path}=queue[n];
    if(path.length>=m.remaining)continue;
    for(const next of neighbors(at.x,at.y)){
      const key=cellKey(next),edge=cellKey(at)*fieldSize()**2+key;
      if(!valid(next.x,next.y)||seen.has(key)||occupied.has(key)||m.banned.has(edge))continue;
      seen.add(key);
      const item={at:next,path:[...path,next]},distance=dist(next,m.goal);
      if(!distance)return item.path;
      if(distance<gap){best=item;gap=distance}
      queue.push(item);
    }
  }
  return best.path;
}
// No inverse path is generated for a distant mover. Reserve one legal
// adjacent displacement at the moment of collision, not at planning time.
function directAlliedExchange(a,b){
  // Caller verified unique reciprocal intents on this tick.
  return a.side===b.side&&dist(a,b)===1&&!RolePassives.suppressed(a)&&!RolePassives.suppressed(b);
}
function alliedPushCell(mover,holder,occupied,claims,reserved){
  const dx=holder.x-mover.x,dy=holder.y-mover.y;
  // Try the two perpendicular cells, then forward. Never send the holder
  // backward into the entering unit's cell (that would be another swap).
  const cells=[{x:holder.x-dy,y:holder.y+dx},{x:holder.x+dy,y:holder.y-dx},{x:holder.x+dx,y:holder.y+dy}];
  if(holder.side===1)[cells[0],cells[1]]=[cells[1],cells[0]];
  return cells.find(p=>valid(p.x,p.y)&&!mover.motion.path.some(step=>!dist(step,p))&&!occupied.has(cellKey(p))&&!claims.has(cellKey(p))&&!reserved.has(cellKey(p)))||null;
}
function stepElites(movers,clock=state.elapsed){
  const live=state.captains.filter(c=>c.live);
  const occupied=new Map(live.map(c=>[cellKey(c),c])),intents=new Map(),claims=new Map();
  const allowed=new Set(movers);
  let retry=false;
  for(const cp of live){
    const m=cp.motion;
    if(!allowed.has(cp)||!m?.goal||clock+1e-8<cp.stepAt+cp.stepDuration||m.failure)continue;
    if(m.status==='done'||SeasonActives.current(cp,'bind'))continue;
    const scheduled=cp.walkSlots?.[cp.walkIndex];
    if(!m.replans&&scheduled!=null&&state.time+1e-8<scheduled*state.stepTime){
      m.status='waiting';motionNote(cp,'이동 대기');continue;
    }
    const next=m.path[0];
    if(!next||m.remaining<1){stopMotion(cp,'경로 차단');continue}
    const key=cellKey(next),intent={cp,next,key};
    const departing=occupied.get(key);
    if(departing?.side===cp.side&&state.castQueue?.some(r=>r.unit===departing&&(r.id==='FM05'||r.id==='FB03'))){
      m.status='waiting';motionNote(cp,'이동 대기');continue;
    }
    intents.set(cp,intent);
    if(!claims.has(key))claims.set(key,[]);
    claims.get(key).push(intent);
  }
  // Classify every request against the same pre-step board before changing any position.
  const accepted=[],blocked=[],pushed=new Map(),reserved=new Set();
  for(const intent of [...intents.values()].sort((a,b)=>a.cp.id.localeCompare(b.cp.id)||a.cp.side-b.cp.side)){
    const {cp,next,key}=intent,group=claims.get(key),holder=occupied.get(key);
    const opposed=group.some(i=>i.cp.side!==cp.side);
    const exchange=holder?.side===cp.side&&valid(cp.x,cp.y)&&intents.get(holder)?.key===cellKey(cp)&&
      group.length===1&&claims.get(cellKey(cp))?.length===1&&directAlliedExchange(cp,holder);
    const rank=i=>dist(i.cp.motion.moveStart||i.cp.motion.start,i.next);
    const nearest=opposed?group.filter(i=>rank(i)===Math.min(...group.map(rank))):group;
    const tiedAcrossSides=nearest.some(i=>i.cp.side!==nearest[0].cp.side);
    const winner=tiedAcrossSides?null:nearest.reduce((a,b)=>a.cp.id<b.cp.id?a:b);
    const terrain=!valid(next.x,next.y)||dist(cp,next)!==1;
    // An idle ally may yield one cell along the route or at the goal.
    // Already-arrived movers keep their contested destination.
    if(!CoriumEnergy.enabled()&&!terrain&&!opposed&&winner===intent&&holder?.side===cp.side&&!exchange&&!pushed.has(cp)&&!pushed.has(holder)&&
      !RolePassives.suppressed(holder)&&!SeasonActives.current(holder,'bind')&&!(clock+1e-8<holder.stepAt+holder.stepDuration)){
      const stationary=!intents.has(holder)&&!holder.route?.length&&(!holder.motion||holder.motion.status==='done');
      if(stationary&&!waitingForCommand(holder)&&!holder.motion?.forcedSteps?.length){
        const to=alliedPushCell(cp,holder,occupied,claims,reserved);
        if(to){pushed.set(holder,{to,mover:cp});reserved.add(cellKey(to));accepted.push({...intent,exchange:false});continue}
      }
    }
    if(terrain||winner!==intent||(holder&&!exchange)){
      const wait=!terrain&&!opposed&&((winner&&winner!==intent&&cellKey(winner.cp.motion.goal)!==key)||
        (holder?.side===cp.side&&holder.motion?.path.length&&cellKey(holder.motion.goal)!==key));
      blocked.push({cp,key,wait,opposed,illegal:dist(cp,next)!==1});
    }else accepted.push({...intent,exchange});
  }
  for(const {cp,key,wait,opposed,illegal} of blocked){
    if(pushed.has(cp))continue;
    const m=cp.motion;m.contacts++;
    const ally=occupied.get(key);
    const leaving=ally?.side===cp.side&&currentCommand(ally)==='move'&&ally.motion?.path.length&&
      !SeasonActives.current(ally,'bind')&&!RolePassives.suppressed(ally);
    // Fast followers may retry several times within a single step animation.
    // The move command still has its original three-second deadline.
    if(wait&&(m.waits++<2||leaving&&clock+1e-8<ally.nextMoveAt)){m.status='waiting';motionNote(cp,'이동 대기');retry=true;continue}
    if(opposed)m.banned.add(cellKey(cp)*fieldSize()**2+key);
    if(illegal||!m.remaining||m.replans>=4){stopMotion(cp,'경로 차단');continue}
    m.replans++;
    m.path=repairRoute(cp,occupied);
    if(!m.path.length){stopMotion(cp,'경로 차단');continue}
    m.alternateGoal=m.path.at(-1);
    m.status='rerouting';motionNote(cp,'우회 이동');retry=true;
  }
  if(retry)state.repairing=true;
  const interval=state.stepTime;
  // Commit displacement first, then the incoming step on the same board.
  // A pushed unit spends no reserved movement point and never teleports.
  for(const [holder,{to,mover}] of pushed){
    const from=tilePosition(holder);
    if(holder.motion){
      (holder.motion.forcedSteps??=[]).push({from,to:tilePosition(to),by:mover.id,at:clock});
      // A voluntary mover never enters this branch.
    }
    holder.passing=false;holder.stepAt=clock;holder.stepDuration=interval;holder.sx=from.x;holder.sy=from.y;
    holder.x=to.x;holder.y=to.y;holder.nextMoveAt=clock+interval;if(holder.faction==='monarch')Succession.enter(holder,0);
    holder.locomotion={at:clock,entry:false,exit:false,index:0};state.formationDirty=true;
    motionNote(holder,'길 양보');queueEliteStep(holder);
  }
  for(const {cp,next,exchange} of accepted){
    if(pushed.has(cp))continue;
    const m=cp.motion;
    const prior=cp.locomotion,previousEnd=cp.stepAt+cp.stepDuration;
    const entry=Boolean(m.actual.length&&prior?.at===cp.stepAt&&prior.exit&&clock+1e-8>=previousEnd&&clock-previousEnd<=BATTLE_STEP+1e-8);
    cp.passing=Boolean(exchange);cp.stepAt=entry?Math.min(clock,previousEnd):clock;cp.stepDuration=interval;
    cp.sx=cp.x;cp.sy=cp.y;cp.x=next.x;cp.y=next.y;
    
    cp.locomotion={at:cp.stepAt,entry,exit:false,index:m.actual.length};
    state.formationDirty=true;m.actual.push(next);m.remaining--;m.path.shift();m.waits=0;
    if(cp.faction==='monarch')FieldAbilities.emit('acceptedStep',cp);
    if(m.replans)m.repairedSteps=(m.repairedSteps||0)+1;
    cp.walkIndex=Math.min(cp.route.length,m.actual.length);
    if(cellKey(cp)===cellKey(m.goal)){
      m.arrived=true;if(state.tacticalStats)state.tacticalStats.units[cp.id].arrivals++;if(!cp.side)state.report.moved++;stopMotion(cp);
    }else if(!m.path.length&&m.alternateGoal){
      m.failure='목적지 도달 불가';stopMotion(cp);motionNote(cp,'우회 이동');
      if(!cp.side)state.report.blocked++;
    }else if(!m.path.length||!m.remaining)stopMotion(cp,'경로 차단');
    else m.status='moving';
    cp.locomotion.exit=m.status==='moving'&&m.path.length>0;
    queueEliteStep(cp);
  }
  for(const cp of movers){
    const end=cp.stepAt+cp.stepDuration;
    // When a movement skill is still animating, wait only for its actual end,
    // rather than inserting a whole extra movement slot before the next order.
    cp.nextMoveAt=Number.isFinite(end)&&clock+1e-8<end?end:clock+interval;
  }
}
function damageCarrier(source,side,power){
  if(!(source.members?TrooperCorps.hullAim(source,side):carrierAim(source,side,source)))return;
  const actual=Math.max(0,Math.min(state.carrierHP[side],power));
  if(!actual)return;
  state.carrierHP[side]-=actual;
  TrooperCorps.carrierHit(source,side);
  globalThis.CoriumReview?.shot(state,side,actual);source.damageDealt=(source.damageDealt||0)+actual;
  const serial=(state.hullHits[side]?.serial||0)+1;
  const hit={at:state.elapsed,amount:actual,lost:0,serial,from:tilePosition(source)};
  state.hullHits[side]=hit;
  const impacts=state.hullImpacts[side];
  if(impacts.length>=16)impacts.shift();
  impacts.push(hit);
}
function commandStart(){holdPositions();if(['skill','ultimate'].includes(selection?.mode))hidePanels();state.round++;CaptainOrders.newRound();SeasonActives.expireRoundZones();RegionEnvironment.begin();state.phase='command';state.left=CFG.command;state.ready=[false,false];state.carrierOrder=[null,null];draw(0);draw(1);for(let cp of state.captains){cp.lastFoe786=cp.chase786=null;cp.suppressionActive=cp.suppressedRound===state.round?state.round:null;cp.commands=[];cp.skillTargets={};cp.exchangeLeader=null;cp.actionAt=null;cp.actionIndex=0;cp.order=null;cp.pursuitAim=null;cp.pursuitMark=null;cp.guardFocus=null;cp.route=[];cp.holdOrdered=false;cp.walkIndex=0;cp.moving=false}if(typeof focusPendingElite==='function')focusPendingElite(true);else phasePanels();updateHUD()}
function end(){
  if(state.winner!==null)return;
  const [home,away]=state.corium,reached=Math.max(home,away)>=CFG.goal;
  state.winner=home===away?2:home>away?0:1;
  state.endReason=reached?(home===away?'simultaneous-equal-goal':'ore-goal'):(home===away?'round-score-tie':'round-score');
  if(state.carrierHP.some(hp=>hp<=0)){
    state.winner=state.carrierHP.every(hp=>hp<=0)?2:state.carrierHP[0]<=0?1:0;
    state.endReason=state.winner===2?'both-carriers-lost':'carrier-destroyed';
  }
  state.settlingCommand=false;
  state.phase='ended';
  globalThis.CoriumReview?.record(state);
  globalThis.CoriumRecovery?.clear(state);
  resultStarted=performance.now();
  if(state.carrierHP.some(hp=>hp<=0))audio('sinking');
  hidePanels();
  if(typeof showOutcomePopup==='function'){
    if(typeof BattleCinema!=='undefined')BattleCinema.begin('result',showOutcomePopup);else showOutcomePopup();
  }else showMenu('result');
  audio(state.winner===2?'drawResult':state.winner===state.viewSide?'win':'lossResult');
}
function neighbors(x,y){return [{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}]};function shortest(from,to){if(from.x===to.x&&from.y===to.y)return null;let q=[from],visited=new Set([`${from.x},${from.y}`]),parents={};for(let i=0;i<q.length;i++){let v=q[i];for(let n of neighbors(v.x,v.y)){let k=`${n.x},${n.y}`;if(!valid(n.x,n.y)||visited.has(k))continue;visited.add(k);parents[k]=v;if(n.x===to.x&&n.y===to.y){let step=n;while(parents[`${step.x},${step.y}`]&&!(parents[`${step.x},${step.y}`].x===from.x&&parents[`${step.x},${step.y}`].y===from.y))step=parents[`${step.x},${step.y}`];return step}q.push(n)}}return null}
// Mines and terrain are fixed for a match. A reverse distance field routes every
// miner to the nearest reachable loading face or berth, independent of friendly traffic.
const orePaths=new WeakMap();
function oreDistance(key,goals){
  let fields=orePaths.get(state);if(!fields){fields=new Map();orePaths.set(state,fields)}
  if(!fields.has(key))fields.set(key,buildOreDistances(goals));
  return fields.get(key);
}
function buildOreDistances(goals,occupied){
  const d=new Int16Array(fieldSize()**2).fill(-1),queue=[];
  for(const p of goals)if(valid(p.x,p.y)&&!occupied?.has(cellKey(p))){d[cellKey(p)]=0;queue.push(p)}
  for(let i=0;i<queue.length;i++){
    const p=queue[i],distance=d[p.y*fieldSize()+p.x]+1;
    for(const n of neighbors(p.x,p.y)){
      const k=n.y*fieldSize()+n.x;
      if(valid(n.x,n.y)&&d[k]===-1&&!occupied?.has(k)){d[k]=distance;queue.push(n)}
    }
  }
  return d;
}
function canHoldTrooperContact(t){
  return t.hp>0;
}
function trooperCanReach(from,to){
  return dist(from,to)===1&&lineOfSight(from,to);
}
function damageTrooper(t,amount){
  if(t.members){if(!baseImmune(t))TrooperCorps.hurt(t,amount);return}
  if(t.hp>0&&!baseImmune(t))t.hp=Math.max(0,t.hp-amount);
}
const DELIVERY_CUE_SECONDS=.9;
// A marked cell belongs to one side at a time. Allied workers share it
// while keeping individual progress, cargo and return trips.
function miningCellAt(t){
  const mine=state.mines[t.mine];
  if(!mine||Math.abs(mine[0]-t.x)+Math.abs(mine[1]-t.y)!==1)return null;
  return state.mineFaces?.[t.mine]?.find(p=>p.x===t.x&&p.y===t.y&&valid(p.x,p.y));
}
function miningBlocked(t,p){
  return state.captains.some(u=>u.live&&u.side!==t.side&&u.x===p.x&&u.y===p.y);
}
function rivalAtFace(t,p,includeArrivals=false){
  // A team landing on the cell reserves it through the arrival animation.
  return state.troops.some(u=>u.side!==t.side&&u.hp>0&&u.mine===t.mine&&u.mode!=='back'&&
    u.x===p.x&&u.y===p.y&&(u.mode==='mining'||includeArrivals&&u.face===cellKey(p))&&!miningBlocked(u,p));
}
function countMineWorkers(){
  const counts=state.mineWorkers;counts.fill(0);
  for(const t of state.troops)if(t.hp>0&&t.mode==='mining'&&state.mineSelection[t.side][t.mine]&&miningCellAt(t))counts[t.mine]++;
  return counts;
}
function mineDestination(t){
  const cells=state.mineFaces[t.mine]||[];
  if(cells.length<2)return cells[0];
  const free=[];
  let contested=null,approach=Infinity;
  for(const p of cells){
    if(!valid(p.x,p.y)||miningBlocked(t,p))continue;
    const key=cellKey(p),distance=oreDistance('face'+key,[p])[cellKey(t)];
    if(distance<0)continue;
    if(rivalAtFace(t,p,true)){
      // Crews may still contest a mine when neither face is free.
      if(distance<approach){approach=distance;contested=p}
      continue;
    }
    // A chosen route remains stable until blocked or the delivery ends.
    if(t.face===key)return p;
    free.push({p,key,distance,assigned:0});
  }
  if(free.length<2)return free[0]?.p||contested;
  // Reserve a seat for the whole round trip. Only workers actually mining
  // affect extraction speed (mineTileFactor), never these route counts.
  const [a,b]=free;
  for(const u of state.troops){
    if(u===t||u.hp<=0||u.side!==t.side||u.mine!==t.mine)continue;
    const key=u.mode==='mining'?cellKey(u):u.face;
    if(key===a.key)a.assigned++;
    if(key===b.key)b.assigned++;
  }
  const current=free.find(f=>f.distance===0);
  if(a.assigned===b.assigned){
    if(current)return current.p;
    if(inHomeBerth(t)){
      const site=state.site[t.side],dock=oreDistance('dock'+site,border(site));
      if(dock[a.key]!==dock[b.key])return dock[a.key]<dock[b.key]?a.p:b.p;
    }
    return a.distance<=b.distance?a.p:b.p;
  }
  const [busy,spare]=a.assigned>b.assigned?[a,b]:[b,a];
  // Fill the first group of three, then the other. From 3+3 onward send
  // each additional trooper to the smaller group. Never interrupt a dig.
  if(busy.assigned>=3)return spare.p;
  return (current||busy).p;
}
const TROOP_CONTACT_SECONDS=.72;

// One reply per damaging salvo. Store only a deployment key so a fresh
// deployment of the same hero can never inherit an old retaliation.
function canReply785(t,u){
  return state.phase==='action'&&t.hp>0&&!baseImmune(t)&&u?.id&&u.live&&
    u.side!==t.side&&!inHomeBerth(u)&&attackDistance(t,u)===1&&lineOfSight(t,u);
}
function rememberHit785(t,group){
  let best=null;
  for(const h of group){
    if(h.steelwing||h.counter||!(h.damage>0)||!canReply785(t,h.source))continue;
    if(!best||h.damage>best.damage||h.damage===best.damage&&h.source.deployment<best.source.deployment)best=h;
  }
  if(!best)return;
  const prior=t.returnFire785;
  const at=prior?.round===state.round?prior.at:state.elapsed+.15;
  t.returnFire785={round:state.round,at,deployment:best.source.deployment};
}
function reply785(t,hits){
  const reply=t.returnFire785;
  if(!reply)return false;
  if(reply.round!==state.round||state.phase!=='action'){delete t.returnFire785;return false}
  if(state.elapsed+1e-8<reply.at)return false;
  delete t.returnFire785;
  const target=state.captains.find(u=>u.deployment===reply.deployment);
  if(!canReply785(t,target))return false;
  const raw=trooperAttackPower(18+state.upgrades[t.side][0]*2)/attackTempo785;
  const hit={source:t,target,potential:raw,cue:'rifle',counter:true,returnFire785:true};
  hit.damage=FieldAbilities.impact(t,target,raw*(1-FieldAbilities.defenseOnHit(target)),hit);
  hits.push(hit);
  return true;
}

function troopStep(t,dt,eliteHits,hits){
  if(t.members)return TrooperCorps.step(t,dt,hits);
  if(t.returnedRound===state.round)return;
  if(t.hp<=0)return;
  t.workRate=0;
  if(reply785(t,hits))return;
  const docks=border(state.site[t.side]),routes=state.mineSelection[t.side];
  if(t.mode!=='back'&&(t.mine==null||!routes[t.mine])){
    if(!routes.some(Boolean))return;
    distributeTroopers(t.side);
    if(t.mine==null)return;
  }
  const pan=t;
  if(t.mode==='mining'){
    if(!miningCellAt(t)||miningBlocked(t,t)||rivalAtFace(t,t)){
      t.mode='to';t.progress=0;t.face=null;delete t.chippedAt;return;
    }
    const attacker=state.troops.find(e=>e.side!==t.side&&canHoldTrooperContact(e)&&trooperCanReach(t,e));
    if(attacker){troopAttack(t,attacker,hits);return}
    // Enemy elites never interrupt mining by mere proximity.
    const old=t.progress;
    const efficiency=mineTileFactor(state,t.side,t.mine,t);
    t.workRate=(1+state.upgrades[t.side][1]*.12)*(state.environment.kind==='vein'&&t.mine===state.environment.current?state.environment.rules.multiplier:1)*efficiency;
    t.progress+=dt*t.workRate;
    const contact=CombatArt.miningContactPhase;
    if(Math.floor(CombatArt.miningCycles(t.progress,t.variant)-contact)>Math.floor(CombatArt.miningCycles(old,t.variant)-contact)){
      t.chippedAt=state.elapsed;
      audio('mineHit',pan);
    }
    if(t.progress>=5){
      t.carry=coriumMineYield(t.mine);t.raided=false;
      if(state.missionStats&&t.side===0&&state.environment.kind==='vein'&&t.mine===state.environment.current)state.missionStats.resonance.add(t.mine);
  if(state.tacticalStats){const a=state.tacticalStats.sides[t.side];a.loads++;a.mined+=t.carry;}
t.cargoOrigin=t.mine;t.face=cellKey(t);t.progress=0;t.mode='back';t.loadedAt=state.elapsed;
      t.haulStarted=false;audio('pickup',pan);vfx('mine',t.x,t.y,t.side);
    }
    return;
  }
  if(SeasonActives.current(t,'bind'))return;
  const contact=CoriumEnergy.enabled()&&state.phase==='action'?TROOP_CONTACT_SECONDS/attackTempo785:TROOP_CONTACT_SECONDS;
  const speed=troopTime785(),previous=t.move;
  t.move+=dt;
  const stepReady=t.move+1e-9>=speed;
  if(stepReady)t.move=Math.max(0,t.move-speed);
  else if(previous+1e-9>=contact||t.move+1e-9<contact||
    !state.troops.some(e=>e.side!==t.side&&canHoldTrooperContact(e)&&trooperCanReach(t,e)))return;
  const returning=t.mode==='back';
  const access=returning?null:mineDestination(t);
  if(!returning){
    if(!access){t.face=null;return}
    t.face=cellKey(access);
  }
  const goals=returning?docks:[access];
  const distances=oreDistance(returning?'dock'+state.site[t.side]:'face'+t.face,goals);
  const current=distances[t.y*fieldSize()+t.x];
  if(current===0){
    if(!stepReady)return;
    if(returning){
      if(t.carry>0){
        state.deliveryCues.push({at:state.elapsed,x:t.x,y:t.y,lane:t.lane,amount:t.carry});
        // A route change during the return leg must not reattribute this load.
        if(t.cargoOrigin===0)state.richDeposits[t.side]+=t.carry;
        if(state.missionStats&&t.side===0&&Number.isInteger(t.cargoOrigin))state.missionStats.origins.add(t.cargoOrigin);
  if(state.tacticalStats){if(t.cargoOrigin===0)state.tacticalStats.sides[t.side].central+=t.carry;}

        t.cargoOrigin=null;
        state.deposits[t.side]+=t.carry;state.corium[t.side]+=t.carry;t.unloadedAt=state.elapsed;globalThis.CoriumFieldUX?.delivered(state,t);
        if(state.corium[t.side]>=CFG.goal&&state.corium[t.side]-t.carry<CFG.goal)t.goalAt=state.elapsed;
  if(state.tacticalStats){state.tacticalStats.sides[t.side].arrivals++;}

        const recovered=Math.min(t.maxhp-t.hp,t.maxhp*state.economy.deliveryHealPercent/100);
        if(recovered>0){t.hp+=recovered;globalThis.CoriumVitals?.add(state,t,recovered);t.healedAt=state.elapsed}
        if(t.goalAt!==state.elapsed)audio('deposit',pan);vfx('cash',t.x,t.y,t.side);
      }
      t.carry=0;t.mode='to';t.progress=0;t.face=null;
    }else if(miningCellAt(t)&&!miningBlocked(t,t)&&!rivalAtFace(t,t)){
      t.mode='mining';t.progress=0;
    }
    return;
  }
  if(current<1)return;
  let next=neighbors(t.x,t.y).find(p=>p.x>=0&&p.x<fieldSize()&&p.y>=0&&p.y<fieldSize()&&distances[p.y*fieldSize()+p.x]===current-1);
  if(!next)return;
  {
    const enemies=state.troops.filter(e=>e.side!==t.side&&canHoldTrooperContact(e)&&trooperCanReach(t,e));
    const blockingTrooper=enemies.find(e=>cellKey(e)===cellKey(next));
    const foe=blockingTrooper||enemies[0];
    if(foe){
      if(!stepReady)t.move=Math.max(0,t.move-contact);
      troopAttack(t,foe,hits);return;
    }
    if(!stepReady)return;
    // In both phases, route around hostile elites rather than attack them.
    if(state.captains.some(u=>u.live&&u.side!==t.side&&!dist(u,next))){
      const occupied=new Set(state.captains.filter(u=>u.live&&u.side!==t.side).map(cellKey));
      occupied.delete(cellKey(t));
      const detour=buildOreDistances(goals,occupied),cost=detour[cellKey(t)];
      if(cost<1)return;
      next=neighbors(t.x,t.y).find(p=>valid(p.x,p.y)&&detour[cellKey(p)]===cost-1);
      if(!next)return;
    }
  }
  // Contact resolves first. Friendly miners never queue behind one another.
  if(access&&cellKey(next)===t.face&&rivalAtFace(t,next,true))return;
  if(t.carry>0&&!t.haulStarted){t.haulStarted=true;audio('haul',pan)}
  t.stepDuration=speed;t.stepAt=state.elapsed;t.ix=t.x;t.iy=t.y;t.x=next.x;t.y=next.y;t.hit=.12;
  if(t.foreman&&!t.carry)queueMotionCue(speed*.50,'step',t,t.side);
}
function factionOf(unit) {
  return unit.faction || (state.teams[unit.side]);
}
function coriumContact(source){
  const id=source?.id||source?.eliteId,fit=globalThis.CoriumChoreography?.[id];
  if(fit)return fit.melee===true||fit.delivery==='melee'||fit.range===1;
  return !!(id&&typeof unitById==='function'&&unitById(id)?.rng===1)||
    source?.attack_type==='근접'||source?.kind==='근접'||source?.rng===1||
    source?.role==='guard'||source?.role==='rush'||
    source?.melee===true||source?.strike?.melee===true;
}
function weaponCue(source,fallback,guard=false){
  const id=source?.id||source?.eliteId,fit=globalThis.CoriumChoreography?.[id];
  const contact=coriumContact(source);
  if(!id)return contact?(guard?'guardBlade':'slash'):guard?'guardShot':fallback;
  const type=fit?.weapon||(typeof EliteWeapons!=='undefined'&&EliteWeapons.type(id));
  const prefix=guard?'guard/':'weapon/';
  // An imported miniature may carry a firearm but use a different grip for
  // close combat. Never feed its old firearm cue to any of the three banks.
  if(contact){
    const material={shield:'shield',pole:'spear',fist:'fist',blade:'blade',hammer:'hammer',
      club:'baton',claw:'hook',tool:'baton',twin:'twin',hook:'hook',spear:'spear',baton:'baton'};
    return prefix+(material[type]||'blade');
  }
  if(!fit)return type?prefix+type:guard?'guardShot':fallback;
  const ranged={bow:'bow',staff:'vine',mount:'cannon',device:'field',heavy:'auto',dual:'pistol',rifle:'rifle'};
  return prefix+(fit.kind==='spell'?(fit.faction==='astra'?'vine':'field'):
    fit.kind==='aim'&&type==='rifle'?'scope':ranged[type]||'field');
}
// Presentation history only. Do not include cadence in saves or game stats.
const contactHistory=new WeakMap();
function animateStrike(source,target,counter=false,aim=null,result=null,spread=false,bypass=false) {
  const now=state.elapsed, kind=coriumContact(source)?'근접':'사격';
  if(!source.id && now-source.strike?.at<.09)return;
  const duration=kind==='근접' ? .31 : source.id ? .26 : .19;
  const a=CombatArt.position(source,now),b=aim||CombatArt.position(target,now);
  if(!spread||source.strike?.at!==now){
    // Stamp the public strike once. A dropped render frame or a second
    // recipient of the same hit cannot advance the animation sequence.
    const prev=source.strike,gap=now-prev?.at;
    // Slow attacks still rotate through all stances. Only recovery uses
    // the elapsed interval to decide how much momentum carries over.
    const beat=gap===0?prev.beat:gap>0?((prev.beat||0)+1)%12:0;
    source.strike={at:now,sx:a.x,sy:a.y,tx:b.x,ty:b.y,duration,melee:kind==='근접',result,
      take:gap===0?prev.take??0:gap>0?(prev.take??0)+1:0,
      beat:beat??0,interval:gap===0?prev.interval:gap>0?gap:null};
  }
  if(source.id)globalThis.CoriumThree?.recordCombatBeat?.(source,now,'strike');
  target.impact={at:now,sx:a.x,sy:a.y};
  if(shots.length>=96)shots.shift();
  shots.push({eliteId:source.id,rng:source.rng,take:source.strike?.take,deployment:source.deployment,x:a.x,y:a.y,tx:b.x,ty:b.y,side:source.side,faction:factionOf(source),
    lane:source.id?null:(source.lane??source.variant),targetLane:target.id?null:(target.lane??target.variant),
    life:duration,duration,kind,counter,result,bypass});
  const impact=result==='graze'?b:CombatArt.position(target,now);vfx('hit',impact.x,impact.y,source.side,target.lane);
}
function leaveBody(unit,source) {
  if(unit.fell)return;
  unit.fell=true;
  if(unit.id)TrooperCorps.perish(unit);
  const pos=CombatArt.position(unit,state.elapsed),from=CombatArt.position(source,state.elapsed);
  state.fallen.push({x:pos.x,y:pos.y,sx:from.x,sy:from.y,at:state.elapsed,
    lastHit:unit.impact?.at===state.elapsed?{...unit.impact}:null,serial:unit.serial,
    duration:unit.id?4.2:3.2,hold:unit.id?2.05:1.4,id:unit.id,side:unit.side,
    role:unit.role,attack_type:unit.attack_type,faction:factionOf(unit),
    variant:unit.variant,...(unit.members?{members:unit.members,tier:unit.tier}:{}),lane:unit.id?null:(unit.lane??unit.variant)});
  vfx('death',pos.x,pos.y,unit.side);
  if(unit.id){
    audio('finish/'+factionOf(unit),pos);
    queueMotionCue(.50,'settle/'+factionOf(unit),pos,unit.side);
  }else queueMotionCue(.23,'fall/'+factionOf(unit),pos,unit.side);
}
// Impacts collected in one fixed tick share the same living participants and death settlement.
function queueHit(hits,source,target,damage,cue,counter=false,rawPower=damage){
  if(!source.id&&target.id||baseImmune(target))return;
  const bypass=!lineOfSight(source,target);
  if(bypass&&(!canBypassCover(source,target)||!basicAttackInRange(source,target,FieldAbilities.stat(source,'rng'))))return;
  const hit={source,target,potential:rawPower,cue,counter,bypass};
  hit.damage=FieldAbilities.impact(source,target,damage,hit);
  if(hits)hits.push(hit);else settleHits([hit]);
}
// Store every direction in a simultaneous batch without altering the turn snapshot.
const contact400=new WeakMap();
globalThis.CoriumContact400=contact400;
function receipt400(s,target,hit,loss){
  if(!(loss>0)||!target.id||!hit.source?.id||hit.source.side===target.side||
      s.phase!=='action'||globalThis.CORIUM_SKILL_PREVIEW||globalThis.CORIUM_VIEW?.reduceMotion)return;
  const origin=CombatArt.position(hit.source,s.elapsed),to=CombatArt.position(target,s.elapsed);
  const x=origin.x-to.x,y=origin.y-to.y,len=Math.hypot(x,y);
  if(!(len>.001))return;
  let rows=contact400.get(target);
  if(!rows)contact400.set(target,rows=[]);
  while(rows.length&&(rows.length>=10||s.elapsed-rows[0].at>.65||s.elapsed<rows[0].at))rows.shift();
  rows.push({at:s.elapsed,kind:hit.result,dx:x/len,dy:y/len,loss,near:len<1.6,serial:hit.source.deployment});
}

function damageReceipt(unit){
  let receipt=state.damageCues.get(unit);
  if(receipt?.at!==state.elapsed){
    receipt={...CombatArt.position(unit,state.elapsed),at:state.elapsed,amount:0};
    state.damageCues.set(unit,receipt);
  }
  return receipt;
}
function settleHits(hits){
  const groups=new Map(),lostCrew=new Set();
  for(const hit of hits){
    const {source,target,cue,counter}=hit;
    let group=groups.get(target);
    if(!source.id&&target.id&&!hit.corps&&!hit.returnFire785||(!hit.steelwing&&baseImmune(target))||target.fell||(target.id?!target.live:target.hp<=0))continue;
    if(!group){group=[];groups.set(target,group)}
    hit.potential??=hit.damage;
    if(hit.steelwing){group.push(hit);continue}
    if(target.id&&berthProtection(target))hit.damage*=.5;
    SeasonActives.mitigation(hit,hits);group.push(hit);
    if(hit.damage>0){if(hit.skill){target.impact={at:state.elapsed,sx:source.x,sy:source.y};vfx('hit',target.x,target.y,target.side,target.lane)}
      else {animateStrike(source,target,counter,hit.aim,hit.result,hit.spread,hit.bypass);audio(weaponCue(source,cue,hit.result==='intercept'),source)}}
  }
  for(const [target,group] of groups){
    const damage=group.reduce((sum,hit)=>sum+hit.damage,0);
    const hpBefore=target.id?target.curhp:target.hp;
    let dead;
    if(target.id){
      target.curhp=Math.max(0,target.curhp-damage);target.dodge=.18;
      dead=target.curhp===0;target.live=!dead;
    }else{if(target.members)TrooperCorps.hurt(target,damage,group[0].source);else if(group.some(h=>h.steelwing))target.hp=Math.max(0,target.hp-damage);else damageTrooper(target,damage);dead=target.hp===0}
    const lost=hpBefore-(target.id?target.curhp:target.hp);globalThis.CoriumVitals?.add(state,target,-lost);
    if(target.id){
      target.damageTaken=(target.damageTaken||0)+lost;
      const potential=group.reduce((sum,h)=>sum+h.potential,0);
      target.damageBlocked=(target.damageBlocked||0)+Math.max(0,Math.min(hpBefore,potential)-lost);
    }
    let directLoss=0;
    for(const hit of group){
      const actual=damage>0?lost*hit.damage/damage:0;
      const presentation=BattleRead.receipt(hit,actual);
      if(state.phase==='action'&&!globalThis.CORIUM_SKILL_PREVIEW)globalThis.CoriumThree?.recordVolley?.(hit,actual,presentation,BattleRead.get(hit.source),state.elapsed);
      if(typeof DeploymentHUD!=='undefined')DeploymentHUD.strike(hit,actual,presentation);
      if(state.missionStats&&actual>0&&hit.source.side===0&&target.side===1){
        if(hit.result==='intercept')state.missionStats.guard++;
        if(hit.result==='predicted'&&hit.source.id&&!hit.spread)state.missionStats.predictions++;
      }
      if(hit.source.id&&hit.source.side!==target.side)hit.source.damageDealt=(hit.source.damageDealt||0)+actual;
      if(hit.protecting){
        const receipt=damageReceipt(target);
        receipt.sacrifice=(receipt.sacrifice||0)+actual;
        if(hit.fullyRedirected)damageReceipt(hit.protecting).protected=true;
      }else if(actual>0){
        directLoss+=actual;
        receipt400(state,target,hit,actual);
        const receipt=damageReceipt(target);
        const kind=hit.result==='predicted'&&hit.source.id&&!hit.spread&&state.economy.tactics.predicted>1?'predicted':
          hit.result==='intercept'||hit.result==='graze'?hit.result:'hit';
        // Same-tick crossfire may contain several different outcomes.
        const parts=receipt.parts??={};
        parts[kind]=(parts[kind]||0)+actual;
        // Keep the resolved category, even for a fatal hit. A secondary
        // splash is not another direct prediction.
        const contacts=receipt.contacts??={};
        let beat=contactHistory.get(target);
        if(!beat||beat.at!==receipt.at){
          beat={at:receipt.at,take:beat&&beat.at<receipt.at?(beat.take+1)%4:0};
          contactHistory.set(target,beat);
        }
        const rank={intercept:1,graze:2,hit:3,predicted:4};
        if(!contacts[kind]||contacts[kind].loss<actual){
          const pos=CombatArt.position(hit.source,state.elapsed);
          contacts[kind]={at:receipt.at,take:beat.take,result:kind,sx:pos.x,sy:pos.y,x:receipt.x,y:receipt.y,
            lane:target.id?null:(target.lane??target.variant),loss:actual,weaponId:hit.skill||hit.spread||hit.steelwing?null:hit.source.id,stroke:hit.source.strike?.take,serial:hit.source.deployment};
        }
        // All parts keep their VFX. One body plays the strongest reaction.
        target.impact=Object.values(contacts).reduce((a,b)=>rank[b.result]>rank[a.result]?b:a);
      }
      if(lost>0&&!hit.steelwing){CoriumEnergy.contact(hit,actual);RolePassives.confirmed(hit,actual);SeasonActives.confirmed(hit,actual)}
    }
    if(!target.id&&!dead&&lost>0){if(!target.members)rememberHit785(target,group);else if(group.some(h=>h.damage>0&&h.source.role==='control'))target.slowUntil=state.elapsed+1.6;}
    if(directLoss>0){
      if(target.id)globalThis.CoriumThree?.recordCombatBeat?.(target,state.elapsed,'impact');
      const receipt=damageReceipt(target);
      // Mixed or redirected damage must not label the entire number as a critical.
      const critical=state.economy.tactics.predicted>1&&
        group.every(h=>h.protecting||h.damage<=0||h.result==='predicted'&&!h.spread);
      if(critical&&(!receipt.amount||receipt.critical))receipt.critical=true;
      else if(receipt.critical)delete receipt.critical;
      receipt.amount+=directLoss;
    }
    if(lost>0&&target.id)audio(berthProtection(target)?'armorHit':'receive/'+(target.impact?.at===state.elapsed?target.impact.result||'hit':'hit'),target);
    if(lost>0&&state.tacticalStats&&state.phase==='action'){
      state.tacticalStats.damage+=lost;
  if(state.tacticalStats){for(const h of group)if(h.source.id&&h.source.side!==target.side)state.tacticalStats.sides[h.source.side].damage[state.round<=5?0:state.round<=15?1:2]+=lost*h.damage/damage;}

      for(const hit of group)if(hit.result){const u=state.tacticalStats.units[hit.source.id];const actual=lost*hit.damage/damage;u.damage+=actual;if(hit.result==='intercept')u.guardDamage+=actual;else if(!hit.source.order.landed){hit.source.order.landed=true;u.landed++}}
    }
    if(!dead)continue;
    const totals=new Map();
    for(const hit of group)totals.set(hit.source,(totals.get(hit.source)||0)+Math.max(0,hit.damage));
    const source=[...totals].sort(([a,x],[b,y])=>y-x||(FieldAbilities.key(a)<FieldAbilities.key(b)?-1:1))[0][0];
    if(state.missionStats&&source.side===0&&target.side===1&&!target.id&&target.carry>0)state.missionStats.convoy++;
    if(source.id&&target.id&&source.side!==target.side){
      source.eliteKills=(source.eliteKills||0)+1;
      if(source.skillId==='PM12')CoriumEnergy.gain(source,25);
      if(source.skillId==='PB06'&&source.eliteKills<=5)
        source.feedback={at:state.elapsed,text:'공격력 +'+source.eliteKills*6+'%',color:'#ffbe6e'};
    }
    if(source.id&&!target.id&&source.side!==target.side&&target.carry)globalThis.CoriumFieldUX?.credit(state,source,'stopped',target.carry);
    if(target.id)state.formationDirty=true;else lostCrew.add(target.side);
    if(!target.id&&state.fieldRecord){
      const rows=state.fieldRecord.crewLoss??=[[0,0],[0,0]];
      rows[target.side][0]++;rows[target.side][1]+=target.carry||0;
    }
    target.removedAt=state.elapsed;
  if(state.tacticalStats){const a=state.tacticalStats.sides;if(target.id)a[target.side].deaths++;else if(source.side!==target.side)a[source.side].crewKills++;}

    // Only prolong a pose for a resolved direct strike by this attacker.
    if(target.id&&source.id&&source.strike?.at===state.elapsed&&
       group.some(h=>h.source===source&&h.damage>0&&!h.spread&&!h.skill&&!h.steelwing&&!h.protecting))
      source.strike.finishing=true;
    credit785(source,target);
    leaveBody(target,source);
    if(state.report)state.report[target.side?'kills':'losses']++;
    const skillKill=group.find(h=>h.source===source&&h.skill&&h.damage>0);
    if(!target.id&&skillKill){const metric=SeasonActives.row({id:skillKill.skill});metric.crewKills++;metric.cargoLost+=target.carry||0}
    const before=state.corium[source.side];
    if(source.side!==target.side)FieldAbilities.emit('kill',source,target);
    if(!target.id){state.lostCargo+=Math.max(0,target.carry-(state.corium[source.side]-before));target.carry=0}
  }
  replenishCrew(lostCrew);
}
// Legacy entry point retained for simulation/test callers; proximity alone never initiates combat with an elite.
function contactElite(t,elite,batch,hits){return false}
function trooperAttackPower(base){return base*state.economy.trooperCombat.attackPercent/100}
function troopAttack(t,enemy,hits){
  if(enemy.id||!trooperCanReach(t,enemy))return;
  const rate=CoriumEnergy.enabled()&&state.phase==='action'?attackTempo785:1;
  const damage=trooperAttackPower(18+state.upgrades[t.side][0]*2)/rate*(1-Math.min(.65,state.upgrades[enemy.side][0]*.02));
  queueHit(hits,t,enemy,damage,'rifle');
}
function strikeTrooper(elite,trooper,power,hits){
  const armor=Math.min(.6,state.upgrades[trooper.side][0]*.02);
  queueHit(hits,elite,trooper,power*(1-armor)*state.economy.trooperCombat.eliteDamageTakenPercent/100,elite.attack_type==='근접'?'slash':'shot');
}
// Never settle trooper-to-elite contact, even if a caller supplies an old batch.
function resolveTrooperHits(eliteHits,batch){return false}
let effectSeed=8542;
function effectRandom(){
  effectSeed=(Math.imul(effectSeed,1664525)+1013904223)>>>0;
  return effectSeed/4294967296;
}
const particlePalette={
  predicted:['#fff3ad','#ffca55','#ff922e'],graze:['#b2dbdc','#e9f7f4'],miss:['#b1c9cf','#7da2ac'],
  blocked:['#d6b998','#95847c'],shield:['#bef4ff','#77abc5'],hit:['#fff4c7','#ffc16a','#ed7844'],death:['#62544c','#96867a','#c0ac8c'],
  mine:['#fbd6ff','#d797fa','#bc69cf'],cash:['#e9b5ff','#fff1cf'],withdraw:['#cce5e8','#8fafc3']
};
function vfx(type,x,y,side=0,lane){
  if(state?.settlingCommand)return;
  if(globalThis.CORIUM_VIEW?.particles===false)return;
  const tones=particlePalette[type]||(side?['#ffac7e','#ffe9ac']:['#84e5db','#e6fbdb']);
  const lean=globalThis.CORIUM_VIEW?.quality==='low'||globalThis.CORIUM_VIEW?.reduceMotion;
  const count=Math.ceil((type==='deploy'?20:type==='death'?11:type==='hit'?5:8)*(lean?.5:1));
  if(particles.length+count>240)particles.splice(0,particles.length+count-240);
  for(let i=0;i<count;i++){
    const angle=effectRandom()*Math.PI*2,speed=7+effectRandom()*(type==='deploy'?27:19);
    const max=(type==='hit'?.16:.34)+effectRandom()*.29;
    particles.push({type,x,y,lane,life:max,max,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.48,
      lift:8+effectRandom()*25,height:type==='hit'?16:2,size:1+effectRandom()*(type==='death'?3:1.8),
      color:tones[i%tones.length],ring:i===0});
  }
}
// At 50ms fixed ticks v0.32 landed 33 volleys at ATK / 35 in a full round.
// ATK is the full unmodified basic-attack budget.
const roundAttackFactor=1;
const attackTempo785=1.5;
function attackCount(cp){
  const normal=Math.max(1,Math.round(FieldAbilities.stat(cp,'spd')/10));
  return CoriumEnergy.enabled()?Math.ceil(normal*attackTempo785):normal;
}
function interval785(budget){
  const original=Math.round(budget/attackTempo785);
  return CFG.action/(Math.max(1,original)*attackTempo785*ELITE_TEMPO);
}
const volleyWindow=10;
function volleyPower(cp,volleys){return FieldAbilities.stat(cp,'atk')*roundAttackFactor/volleys}
const BattleRead=(function makeBattleRead(){
  const cues=new WeakMap(),locked=new WeakMap(),opened=new WeakSet();
  function cue(source,kind,target,aim){
    const strike=source.strike?.at===state.elapsed?source.strike:null;
    cues.set(source,{kind,at:state.elapsed,target,order:source.order,
      x:aim.to.x,y:aim.to.y,sx:strike?.sx??source.x,sy:strike?.sy??source.y});
  }
  function reacquire(source,aim,enemy){
    if(globalThis.CORIUM_SKILL_PREVIEW)return;
    // Called only after the existing followAfterSkill check has succeeded.
    // A pursuit passive, a replacement occupying this tile, or another
    // deployment of the same elite cannot inherit the lock.
    locked.set(aim,{enemy,deployment:enemy.deployment,order:source.order});
    cue(source,'relock',enemy,aim);
    audio('read/relock',source);
  }
  function breakLock(aim){
    if(aim)locked.delete(aim);
  }
  function receipt(hit,amount){
    const {source,target,result}=hit,order=source.order,aim=source.pursuitAim||order;
    if(globalThis.CORIUM_SKILL_PREVIEW||!(amount>0)||!source.id||
       !order||order.kind!=='attack'||!aim?.to||hit.spread||hit.protecting||
       hit.skill||hit.steelwing||hit.counter||source.side===target.side)return null;
    if(result==='predicted'&&state.economy.tactics.predicted>1&&!opened.has(order)){
      opened.add(order);
      cue(source,'predicted',target,aim);
      audio('read/impact',target);
      return 'opening';
    }
    if(result!=='hit')return null;
    const active=locked.get(aim);
    if(active?.order===order&&active.enemy===target&&active.deployment===target.deployment&&
       target.x===aim.to.x&&target.y===aim.to.y)return 'relock';
    return null;
  }
  function waiting(unit){
    const o=unit.order;
    return o?.kind==='attack'&&o.occupied===false&&!o.structure&&!unit.pursuitAim&&!opened.has(o);
  }
  return Object.freeze({reacquire,breakLock,receipt,waiting,get:u=>cues.get(u)||null});
})();
const tacticalLabel={relock:'추격',hit:'타격',predicted:'적중',graze:'스침',evade:'회피',miss:'불발',
  blocked:'차단',intercept:'경계',protected:'기지 보호'};
function followAfterSkill(u){
  if(CoriumEnergy.enabled()&&!u.order?.autoAdvance)return;
  const order=u.order, aim=u.pursuitAim||order;
  if(!u.live||state.phase!=='action'||currentCommand(u)!=='attack'||u.attackClosed||
     order?.kind!=='attack'||!order.remaining||!aim.followWindow)return;
  const enemy=state.captains.find(v=>v.live&&v.side!==u.side&&v.id===aim.originalId&&
    v.deployment===aim.originalDeployment);
  // Only the caster can reacquire. Lock a new cell once, never track the unit.
  if(!enemy||dist(u,enemy)!==1||!lineOfSight(u,enemy))return;
  aim.to=tilePosition(enemy);aim.occupied=true;aim.followWindow=false;
  BattleRead.reacquire(u,aim,enemy);
  order.result=null;u.windup=null;delete order.forecastUntil;
}
function fixedTileOutcome(cp,order,occupant,range){
  const tile=order.to;
  if(occupant){
    if(!basicAttackInRange(cp,tile,range)||!basicAttackSight(cp,tile))return {result:'blocked'};
    // An occupied order always prefers the current occupant. Prediction is
    // reserved for a tile ordered empty and never attaches to an individual.
    return {result:order.occupied?'hit':'predicted',target:occupant};
  }
  const original=order.occupied&&resolveFoe786(cp,{
    round:state.round,id:order.originalId,deployment:order.originalDeployment,serial:order.originalSerial
  });
  if(original&&(original.escapeRound===state.round||!basicAttackInRange(cp,original,range)))
    return {result:'evade',target:original};
  // The departing enemy can step between us and the original tile. It
  // cannot be its own screen. Cover on either ray still blocks a graze.
  if(!basicAttackInRange(cp,tile,range)||!basicAttackSight(cp,tile,false,null,cp,original)||
     original&&!basicAttackSight(cp,original))return {result:'blocked'};
  return original?{result:'graze',target:original}:{result:'miss'};
}
function resolveTile(cp,order=cp.pursuitAim||cp.order){
  if(order.structure==='carrier'){
    if(order.siegeRound!=null&&(order.siegeRound!==state.round||dist(cp,order.expected)||
      !inHomeBerth(cp,cp,order.site)||currentCommand(cp)!=='attack'||
      cp.stepAt!=null&&state.elapsed+1e-8<cp.stepAt+cp.stepDuration))return {result:'spent'};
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
  if(CoriumEnergy.enabled()&&!order.autoAdvance)return fixedTileOutcome(cp,order,occupant,range);
  const old=!occupant&&order.occupied&&resolveFoe786(cp,{
    round:state.round,id:order.originalId,deployment:order.originalDeployment,serial:order.originalSerial
  });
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
  return {result:order.occupied?'hit':'predicted',target:occupant};
}
function closeVolley(cp){
  cp.windup=null;cp.attackClosed=true;cp.order.remaining=0;
  (cp.pursuitAim||cp.order).followWindow=false;
  return false;
}
function tacticalFeedback(cp,result,to,target){
  if(cp.order.result===result)return;
  if(result==='miss')globalThis.CoriumFieldUX?.struggle(state,cp,'06');
  if(cp.order.result==='blocked'&&target&&['hit','predicted','graze'].includes(result)){
    cp.feedback={at:state.elapsed,text:'사선 확보'+(cp.order.remaining?' · 잔여 '+cp.order.remaining+'타':''),color:'#9ce1c9'};
  }
  cp.order.result=result;
  globalThis.CoriumThree?.recordMiss?.(cp,result,state.elapsed,to);
  if(result==='evade'&&target&&target.escapeRound!==state.round)target.evadedAt=state.elapsed;
  if(result==='predicted'||result==='graze')vfx(result,to.x,to.y,cp.side);
  if(['miss','blocked','protected'].includes(result))
    cp.feedback={at:state.elapsed,text:tacticalLabel[result],color:'#B0B8C4'};
}
// One defense evaluation at the actual recipient. Split pieces use the same tick and kill ledger.
function roleImpact(source,target,power,hits,meta){
  if(!source.id&&target.id||power<=0||baseImmune(target))return;
  const start=hits.length;
  if(target.id)queueHit(hits,source,target,power*(1-FieldAbilities.defenseOnHit(target)),source.id&&source.attack_type==='근접'?'slash':source.id?'shot':'rifle',false,power);
  else strikeTrooper(source,target,power,hits);
  if(hits.length>start)Object.assign(hits[start],meta);
}
function normalImpact(source,target,power,hits,meta){
  if(!source.id&&target.id||baseImmune(target))return;
  const ward=RolePassives.protector(target,source);
  if(!ward){roleImpact(source,target,power,hits,meta);return}
  const share=RolePassives.settings().sacrifice;
  roleImpact(source,ward,power*share,hits,{...meta,aim:tilePosition(ward),protecting:target,fullyRedirected:share===1,protectedRaw:power*share*(1-FieldAbilities.defenseOnHit(target))});
  roleImpact(source,target,power*(1-share),hits,meta);
}
function flashDenies(cp){
  const blind=SeasonActives.current(cp,'flash');
  if(!blind)return false;
  const metric=SeasonActives.row(blind);
  metric.deniedShots=(metric.deniedShots||0)+1;
  cp.windup=null;
  cp.feedback={at:state.elapsed,text:'실명',color:'#ffedad'};
  return true;
}
function orderedStrike(cp,outcome,to,hits,power){
  if(power>0&&outcome.target&&outcome.result!=='evade'&&flashDenies(cp))return;
  const {target}=outcome;
  const result=outcome.result;
  const aimed=cp.pursuitAim||cp.order;
  if(result==='evade'||result==='graze')BattleRead.breakLock(aimed);
  aimed.followWindow=!!(cp.order.remaining&&target?.id&&(result==='evade'||result==='graze'));
  if(target&&baseImmune(target)){
    tacticalFeedback(cp,'protected',to);
    const row=state.tacticalStats?.units[cp.id];if(row)row.protected=(row.protected||0)+1;return;
  }
  // Keep the original tile for prediction. Wind-up, impact and particles
  // must converge on just the recipient's final tile on a graze.
  if(result==='graze'&&target)to=tilePosition(target);
  tacticalFeedback(cp,result,to,target);
  const row=state.tacticalStats?.units[cp.id];
  if(row)row[result]=(row[result]||0)+1;
  if(!target||result==='evade')return;
  power*=state.economy.tactics[result];
  if(power<=0)return;
  if(result==='hit'||result==='predicted'||result==='graze'){
    if(CoriumEnergy.enabled())cp.lastFoe786=foeRef786(target);
    normalImpact(cp,target,power,hits,{result,aim:to,suppress:cp.role==='제어'&&result==='predicted'&&state.economy.tactics.predicted>1,pursuing:!!cp.pursuitAim});
    if(cp.role==='화력'&&result!=='graze'&&RolePassives.settings().splash>0){
      const other=RolePassives.splashTarget(cp,target);
      if(other)roleImpact(cp,other,power*RolePassives.settings().splash,hits,{spread:true,aim:tilePosition(other)});
    }
    return;
  }
  const n=hits.length;
  if(target.id)queueHit(hits,cp,target,power*(1-FieldAbilities.defenseOnHit(target)),cp.attack_type==='근접'?'slash':'shot',false,power);
  else strikeTrooper(cp,target,power,hits);
  if(hits.length>n){hits[n].aim=to;hits[n].result=result}
}
function findGuardTarget(cp){
  const eligible=u=>u&&u.side!==cp.side&&targetAlive(u)&&!baseImmune(u)&&
    attackDistance(cp,u)===1&&lineOfSight(cp,u);
  if(eligible(cp.guardFocus))return cp.guardFocus;
  const rank=u=>state.corps?TrooperCorps.rank(cp,u):u.id?0:u.carry>0?1:2;
  let best=null;
  for(const group of [state.captains,state.troops])for(const u of group){
    if(!eligible(u))continue;
    if(!best||rank(u)<rank(best)||rank(u)===rank(best)&&(u.id?u.id.localeCompare(best.id)<0:u.serial<best.serial))best=u;
  }
  return best;
}
function commandIntercepts(hits,units=state.captains){
  if(state.phase!=='action')return;
  for(const cp of units){
    if(!cp.live||cp.order?.kind!=='guard'||(cp.nextGuardAt!=null&&state.time+1e-8<cp.nextGuardAt))continue;
    const modern=CoriumEnergy.enabled();
    if(modern&&(CoriumEnergy.stunned(cp)||cp.autoShotsLeft<=0))continue;
    cp.guardFocus=findGuardTarget(cp);
    if(!cp.guardFocus)continue;
    // A new target inherits the weapon clock. Time without a target
    // never banks extra shots, even after a kill.
    const volleys=cp.order.volleys,due=cp.nextGuardAt;
    const firedAt=due!=null&&state.time-due<BATTLE_STEP+1e-8?due:state.time;
    cp.intercepts++;
    if(modern)cp.autoShotsLeft--;
    cp.nextGuardAt=firedAt+(modern?interval785(volleys):volleyWindow/volleys);
    orderedStrike(cp,{result:'intercept',target:cp.guardFocus},tilePosition(cp.guardFocus),hits,volleyPower(cp,volleys));
  }
}
// The current haul/mining itinerary can cross an empty reserved tile. This only
// keeps its existing shot clock alive; it cannot select a different coordinate.
function inboundElite(cp,aim){
  return state.captains.some(u=>u.live&&u.side!==cp.side&&u.motion?.path.some(p=>!dist(p,aim)));
}
function crewCanReach(cp,to){
  const seconds=Math.max(0,(cp.actionAt??state.time)+volleyWindow-state.time);
  for(const t of state.troops){
    if(t.side===cp.side||t.hp<=0||dist(t,to)>1+seconds/troopTime785())continue;
    let at=t,mode=t.mode,remaining=seconds+t.move;
    for(let step=0;step<25&&remaining>=0;step++){
      if(!dist(at,to))return true;
      if(mode==='mining'){remaining-=(step===0?Math.max(0,5-t.progress):5)/Math.max(.1,t.workRate||1);mode='back'}
      const returning=mode==='back',mine=state.mines[t.mine];
      if(!returning&&(!mine||!state.mineSelection[t.side][t.mine]))break;
      const field=returning?oreDistance('dock'+state.site[t.side],border(state.site[t.side])):oreDistance('mine'+t.mine,neighbors(...mine));
      const d=field[cellKey(at)];
      remaining-=troopTime785();
      if(d<0)break;
      if(!d){mode=returning?'to':'mining';continue}
      if(state.captains.some(u=>u.side!==t.side&&u.live&&trooperCanReach(at,u))||
        state.troops.some(u=>u.side!==t.side&&canHoldTrooperContact(u)&&trooperCanReach(at,u)))break;
      const next=neighbors(at.x,at.y).find(p=>valid(p.x,p.y)&&field[cellKey(p)]===d-1);
      if(!next)break;
      at=next;
    }
  }
  return false;
}
// The two engines share these functions. Never store a live target reference
// in an order: an elite can return from the deck under the same roster ID.
function foeRef786(v){
  return v.id?{round:state.round,id:v.id,deployment:v.deployment}:{round:state.round,serial:v.serial};
}
function resolveFoe786(u,ref){
  if(!ref||ref.round!==state.round)return null;
  const v=ref.id?state.captains.find(e=>e.deployment===ref.deployment&&e.id===ref.id):
    ref.serial!=null&&state.troops.find(e=>e.side!==u.side&&e.serial===ref.serial);
  return v&&v.side!==u.side&&targetAlive(v)&&!baseImmune(v)?v:null;
}
function pursuitTarget786(u){
  if(u.lastFoe786)return resolveFoe786(u,u.lastFoe786);
  // A manually designated enemy can leave before the first shot. Empty
  // prediction cells, terrain and hull orders never confer a target lock.
  const o=u.order;
  if(!o?.occupied||o.structure||o.autoAdvance||o.kind!=='attack')return null;
  return resolveFoe786(u,{round:state.round,id:o.originalId,deployment:o.originalDeployment,serial:o.originalSerial});
}
function pursuitLeft786(u){
  const until=state.cooldowns[FieldAbilities.key(u)+'/pursue']?.round;
  return Math.max(0,(until||0)-state.round);
}
function canPursue786(u){
  if(waitingForCommand(u))return false;
  return !!(CoriumEnergy.enabled()&&state.phase==='action'&&state.winner===null&&!state.pause&&
    u?.live&&u.actionCommands?.includes('pursue')&&u.motion?.status==='done'&&
    !inHomeBerth(u)&&!u.order?.structure&&u.order?.kind!=='guard'&&
    (!currentCommand(u)||currentCommand(u)==='attack')&&!u.commands?.includes('withdraw')&&
    u.autoShotsLeft>0&&u.mov>0&&!pursuitLeft786(u)&&
    !CoriumEnergy.stunned(u)&&!SeasonActives.current(u,'bind')&&!RolePassives.suppressed(u)&&
    pursuitTarget786(u));
}
function pursue786(u){
  if(!canPursue786(u))return false;
  if(state.matchMode==='friend')return !u.side&&FriendField.order(u,'pursue');
  const v=pursuitTarget786(u),m=u.motion;
  // Switch from fixed fire to the shared movement scheduler. Preserve
  // initiative, the original hit budget, and the energy charge.
  if(currentCommand(u)==='attack'){
    m.nextShot=u.tileNextAt;
    m.didEngage=true;
    u.commands=[];u.actionIndex=0;u.actionAt=null;
  }
  m.freeAimCancelled=false;
  u.rejoining=false;delete u.idlePostAt;u.chase786=foeRef786(v);u.autoMoveLeft=Math.floor(u.mov);
  u.order=u.windup=u.pursuitAim=u.pursuitMark=null;
  state.cooldowns[FieldAbilities.key(u)+'/pursue']={round:state.round+3};
  u.feedback={text:'추격',at:state.elapsed,color:'#72e6ff'};
  return true;
}
function chaseAim786(u,origin,range){
  const v=resolveFoe786(u,u.chase786);
  if(!v||!basicAttackInRange(origin,v,range)||!basicAttackSight(origin,v,false,null,u))return null;
  return !v.id&&foeAt(u,v)!==v?null:v;
}

function cancelFreeAim305(u){
  u.chase786=null;
  if(u.motion){
    // Do not walk back into the danger just escaped. Return fire from safety.
    u.motion.freeAimCancelled=true;
    u.motion.autoMove=false;
  }
  if(u.order?.autoAdvance){
    u.order=null;
    u.pursuitMark=u.pursuitAim=u.windup=null;
  }
}
function freeReady305(u){
  const m=u.motion;
  if(u.rejoining||!u.live||!m||state.phase!=='action'||state.time>CFG.action+1e-8||
     !u.autoShotsLeft||m.status!=='done'||currentCommand(u)||
     u.order&&!u.order.autoAdvance||u.commands.some(k=>k!=='move')||
     globalThis.CoriumEnergy.stunned(u)||state.castQueue.some(r=>r.unit===u))return false;
  if(u.stepAt!=null&&state.elapsed+1e-8<u.stepAt+u.stepDuration)return false;
  m.autoMove=false;
  return true;
}
function freeLock305(u,v){
  const o=u.order;
  return o?.autoAdvance&&(v.id?v.deployment===o.originalDeployment:v.serial===o.originalSerial);
}
// Pure campaign policy. A command and line of sight always beat doctrine.
function doctrine400(s,u){
  if(s.matchMode!=='campaign'||s.rival||!s.energyCombat)return null;
  if(!u.side)return s.orders400?.[u.id]||null;
  if(!s.campaignDifficulty)return null;
  const faction=s.teams?.[1],leader=s.squadIds?.[1]?.[0];
  const behind=s.corium[0]-s.corium[1]>1200;
  const focus=behind?'cargo':faction==='black_comet'?'troop':faction==='monarch'?'weak':'elite';
  const posture=behind?'press':faction==='astra'&&u.curhp<u.hp*.45?'hold':
    faction==='union'?'line':u.id===leader?'line':'press';
  return {focus,posture};
}
function preference400(policy,u,v,s){
  const hp=v.id?v.curhp:v.hp;
  const kind=v.id?0:v.carry>0?1:2;
  if(policy.focus==='troop')return v.id?2:v.carry>0?0:1;
  if(policy.focus==='cargo')return !v.id&&v.carry>0?0:v.id?1:2;
  if(policy.focus==='weak')return hp;
  if(policy.focus==='assist'){
    for(const a of s.captains){
      if(a===u||!a.live||a.side!==u.side||Math.max(Math.abs(a.x-u.x),Math.abs(a.y-u.y))>2)continue;
      if(a.order?.kind==='attack'&&a.order.to?.x===v.x&&a.order.to?.y===v.y)return -1;
    }
  }
  return kind;
}
function follow400(s,u,policy,p){
  if(!policy||policy.posture==='press')return true;
  if(policy.posture==='hold')return false;
  const w=s.environment?.warning;
  if(w&&p.x>=w.x&&p.y>=w.y&&p.x<w.x+w.size&&p.y<w.y+w.size)return false;
  if(policy.posture!=='line')return true;
  const gap=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  let closest=Infinity,next=Infinity;
  for(const a of s.captains){
    if(a===u||!a.live||a.side!==u.side||a.hidden)continue;
    closest=Math.min(closest,gap(a,u));next=Math.min(next,gap(a,p));
  }
  return !Number.isFinite(closest)||next<=2||next<closest;
}

function freeTarget305(u,origin,range){
  if(u.chase786)return chaseAim786(u,origin,range);
  const policy=doctrine400(state,u);
  // Resolve a stacked tile to the same recipient as a basic attack.
  let best=null,rank=Infinity,gap=Infinity;
  for(const group of [state.captains,state.troops]){
    for(const v of group){
      if(v.side===u.side||!targetAlive(v)||baseImmune(v)||!basicAttackInRange(origin,v,range))continue;
      const priority=state.corps?TrooperCorps.rank(u,v)+(policy&&!u.side?Math.min(1,preference400(policy,u,v,state))*.2:0):policy&&!u.side?preference400(policy,u,v,state):v.id?0:v.carry>0?1:2,d=attackDistance(origin,v);
      if(!v.id&&foeAt(u,v)!==v||!basicAttackSight(origin,v,false,null,u))continue;
      if(!state.corps&&origin===u&&freeLock305(u,v))return v;
      if(priority>rank||priority===rank&&d>gap)continue;
      if(priority===rank&&d===gap&&(v.id?best.id&&v.id>=best.id:best.id||v.serial>=best.serial))continue;
      best=v;rank=priority;gap=d;
    }
    if(!state.corps&&best&&(!policy||policy.focus==='elite'))return best;
  }
  return best;
}
function freeFire305(u,hits){
  if(!freeReady305(u))return;
  if(u.chase786&&!resolveFoe786(u,u.chase786)){
    u.chase786=u.order=u.windup=null;
    u.motion.freeAimCancelled=true;
  }
  const m=u.motion,v=freeTarget305(u,u,FieldAbilities.stat(u,'rng'));
  if(!v){
    u.windup=null;
    if(u.order?.autoAdvance)u.order=null;
    u.pursuitAim=null;
    return;
  }
  if(!freeLock305(u,v)){
    const old=u.pursuitMark;
    u.order={kind:'attack',autoAdvance:true,occupied:true,actual:tilePosition(u),
      to:tilePosition(v),originalId:v.id||null,originalDeployment:v.deployment,originalSerial:v.serial,
      budget:m.fireBudget,remaining:u.autoShotsLeft};
    if(!m.didEngage&&state.tacticalStats)state.tacticalStats.units[u.id].orders++;
    m.didEngage=true;
    if(u.chase786&&v.id)BattleRead.reacquire(u,u.order,v);
    u.pursuitAim=u.windup=null;
    if(u.role==='돌격'&&old&&(old.id?old.curhp:old.hp)<=0){
      u.pursuitAim=u.order;
      FieldAbilities.cue('pursuit',u,1,v);
    }
    if(u.role==='돌격')u.pursuitMark=v;
  }
  const o=u.order;
  if(dist(o.to,v)||dist(o.actual,u)){
    o.to=tilePosition(v);o.actual=tilePosition(u);u.windup=null;
  }
  // A late arrival, an interrupted windup and a new target all keep one
  // cadence. Rounding back by at most one physics tick avoids cumulative drift.
  const due=m.nextShot??state.time,delay=due-state.time;
  if(delay>1e-8){
    if(delay<=.18&&!u.windup&&!SeasonActives.current(u,'flash'))
      u.windup={at:state.elapsed,duration:delay,tx:v.x,ty:v.y};
    return;
  }
  m.nextShot=(delay>=-BATTLE_STEP-1e-8?due:state.time)+interval785(m.fireBudget);
  u.windup=null;
  u.shotsFired++;
  o.remaining=--u.autoShotsLeft;
  o.freeDone=!o.remaining;
  orderedStrike(u,{result:'hit',target:v},o.to,hits,volleyPower(u,m.fireBudget));
}
function freeStep305(u,occupied,range){
  // Initial approach stays autonomous. Following an escaping opponent
  // after contact requires an explicit command, even in press formation.
  if(!u.chase786&&resolveFoe786(u,u.lastFoe786))return null;
  const policy=u.chase786?null:doctrine400(state,u);
  if(policy?.posture==="hold")return null;
  // Search for a legal firing cell, even if the whole path costs more than
  // this phase allows. Only its first orthogonal step is ever committed.
  const queue=[{at:u,first:null}],seen=new Set(occupied);
  // Yield the remaining path of a friendly command, never an enemy plan.
  for(const ally of state.captains){
    if(ally.live&&ally.side===u.side&&currentCommand(ally)==='move')
      for(const p of ally.motion.path)seen.add(cellKey(p));
  }
  for(let i=0;i<queue.length;i++){
    const {at,first}=queue[i];
    for(const p of neighbors(at.x,at.y)){
      if(!valid(p.x,p.y)||seen.has(cellKey(p))||inHomeBerth(u,p)||!follow400(state,u,policy,p))continue;
      seen.add(cellKey(p));
      if(freeTarget305(u,p,range))return first||p;
      queue.push({at:p,first:first||p});
    }
  }
  return null;
}
function freeWalk305(){
  // Explicit movement has already settled. All autonomous claims use the
  // same resulting board. No swaps, displacement or occupancy races here.
  const clock=state.elapsed,claims=new Map();
  let occupied;
  for(const u of state.captains){
    if(!u.chase786||!(u.autoMoveLeft>0)||u.motion?.freeAimCancelled||u.order||!freeReady305(u)||clock+1e-8<u.nextMoveAt||
       SeasonActives.current(u,'bind'))continue;
    if(!state.captains.some(v=>v.side!==u.side&&v.live)&&
       !state.troops.some(v=>v.side!==u.side&&v.hp>0&&!baseImmune(v)))continue;
    const range=FieldAbilities.stat(u,'rng');
    if(freeTarget305(u,u,range))continue;
    occupied??=new Set([...state.captains,...state.troops].filter(targetAlive).map(cellKey));
    const next=freeStep305(u,occupied,range);
    if(!next){u.nextMoveAt=clock+.25;continue}
    const key=cellKey(next),other=claims.get(key),speed=FieldAbilities.stat(u,'spd');
    if(!other||speed>other.speed||speed===other.speed&&(u.id<other.u.id||u.id===other.u.id&&u.side<other.u.side))
      claims.set(key,{u,next,speed});
  }
  for(const {u,next} of claims.values()){
    const m=u.motion,steps=m.autoSteps??=[];
    const strideEnd=u.stepAt+u.stepDuration;
    const continuous=steps.length&&clock>=strideEnd&&clock-strideEnd<=BATTLE_STEP+1e-8;
    u.passing=false;u.stepAt=continuous?strideEnd:clock;u.stepDuration=state.stepTime;
    u.sx=u.x;u.sy=u.y;u.x=next.x;u.y=next.y;u.nextMoveAt=u.stepAt+u.stepDuration;
    u.locomotion={at:u.stepAt,entry:false,exit:false,index:steps.length};
    state.formationDirty=true;
    m.autoMove=true;steps.push(next);u.autoMoveLeft--;
    u.order=null;u.windup=u.pursuitAim=null;
    if(u.faction==='monarch')FieldAbilities.emit('acceptedStep',u);
    queueEliteStep(u);
  }
}
function currentCommand(cp){return cp.commands?.[cp.actionIndex]}
function finishCommand(cp){
  const from=currentCommand(cp);if(typeof Feedback!=='undefined')Feedback.order(cp,'complete',from);
  cp.actionIndex++;cp.actionAt=null;cp.skillStarted=false;
  if(from==='attack'){
    cp.windup=null;
    if(cp.order?.kind==='attack'&&cp.order.remaining>0)closeVolley(cp);
  }
  const to=currentCommand(cp);
  cp.commandTransition=to?{from,to,at:state.elapsed}:null;
}
function canContinueElite(u){
  if(!u.live||waitingForCommand(u))return false;
  const cmd=currentCommand(u),m=u.motion;
  if(u.stepAt!=null&&state.elapsed+1e-8<u.stepAt+u.stepDuration)return true;
  if(cmd==='move'||cmd==='withdraw'||cmd?.startsWith('skill/')||
     u.exchangeLeader&&m?.status!=='done')return true;
  // The last hit may have filled the gauge after this tick's cast pass.
  // Use exactly the caster's eligibility and targeting, without casting.
  if(CoriumEnergy.value(u)>=100&&CoriumEnergy.attempt(u,true))return true;
  if(!(u.autoShotsLeft>0))return false;
  const beforeEnd=at=>(at??0)<=state.actionDeadline+1e-8;
  if(cmd==='guard')return beforeEnd(u.nextGuardAt)&&!!findGuardTarget(u);
  if(cmd==='attack'&&!u.order?.autoAdvance){
    if(!u.order?.to||u.attackClosed||!beforeEnd(u.tileNextAt))return false;
    const shot=resolveTile(u,u.order);
    return shot.result==='structure'||!!(shot.target&&shot.result!=='evade'&&
      shot.result!=='blocked'&&targetAlive(shot.target)&&!baseImmune(shot.target));
  }
  if(cmd||!m||m.status!=='done'||u.rejoining||u.order&&!u.order.autoAdvance||
     u.commands?.some(k=>k!=='move')||!beforeEnd(m.nextShot))return false;
  const range=FieldAbilities.stat(u,'rng');
  if(freeTarget305(u,u,range))return true;
  if(!u.chase786||!(u.autoMoveLeft>0)||m.freeAimCancelled||!resolveFoe786(u,u.chase786))return false;
  const occupied=new Set([...state.captains,...state.troops].filter(targetAlive).map(cellKey));
  return !!freeStep305(u,occupied,range);
}
function fieldActionsPending(){
  if(state.time+1e-8>=CFG.action)return false;
  // Scripted playback (including the three-second delivery exercise)
  // owns its observation time. Actual practice matches use normal rules.
  if(state.matchMode==='tutorial')return true;
  if(state.castQueue.some(r=>r.unit?.live&&!waitingForCommand(r.unit)&&
      (r.round==null||r.round===state.round))||state.wings?.length||
     state.zones?.some(z=>['flash','fuse','bomb','bell','orbital'].includes(z.effect)))return true;
  if(state.carrierReply?.some((r,side)=>r?.deployment!=null&&state.captains.some(u=>
       u.live&&u.side!==side&&u.deployment===r.deployment)))return true;
  if(state.captains.some(canContinueElite)){
    state.pursuitWindowEnd=null;
    return true;
  }
  // Keep the real-time pursuit button usable on contact loss, once only.
  // Merely having movement points, a skill cooldown or a troop never waits.
  if(state.captains.some(canPursue786)){
    state.pursuitWindowEnd??=state.time+.65;
    if(state.time+1e-8<state.pursuitWindowEnd)return true;
  }
  return false;
}
function settlePredictions(){
  for(const u of state.captains){
    if(!u.live||waitingForCommand(u)||u.shotsFired||u.predictionExpired||
       currentCommand(u)!=='attack'||!u.order?.to||u.order.autoAdvance||
       u.order.occupied||u.order.structure)continue;
    if(resolveTile(u,u.order).result!=='miss')continue;
    u.predictionExpired=true;
    tacticalFeedback(u,'miss',u.order.to);
  }
}
function eliteActionsPending(){
  if(CoriumEnergy.enabled())return fieldActionsPending();
  // Keep the visible countdown on the action clock, including skill-only turns.
  if(state.zones?.some(z=>z.effect==='flash'||z.effect==='fuse'))return true;
  if(state.wings?.length)return true;
  if(state.time+1e-8<(state.responseWindow||0)&&state.captains.some(cp=>cp.live))return true;
  if(state.time+1e-8<(state.actionMinimum||0)&&state.captains.some(cp=>cp.live&&cp.order?.kind==='guard'))return true;
  return state.castQueue.some(r=>r.unit.live)||state.captains.some(cp=>cp.live&&cp.exchangeLeader&&
    (cp.motion.status!=='done'||state.elapsed+1e-8<cp.stepAt+cp.stepDuration))||state.captains.some(cp=>cp.live&&currentCommand(cp)&&currentCommand(cp)!=='guard');
}
function engagement(hits,units=state.captains,localClock=null){
  for(const cp of units){
    const clock=localClock??state.time-3;
    const order=cp.order;
    if(!cp.live||order?.kind!=='attack'||cp.attackClosed)continue;
    const volleys=order.budget||attackCount(cp);
    if(cp.shotsFired>=volleys)continue;
    order.actual??=tilePosition(cp);
    const remaining=(cp.shotsFired+.5)*volleyWindow/volleys-clock;
    if(remaining>.18)continue;
    RolePassives.pursuit(cp);
    if(cp.attackClosed)continue;
    const outcome=resolveTile(cp),aim=outcome.result==='graze'?outcome.target:cp.pursuitAim?.to||order.to;
    if(outcome.result==='spent'){
      if(!volleyMayResume(cp,'spent')){closeVolley(cp);continue}
      outcome.result='miss';
    }
    if(remaining>1e-8){
      if(SeasonActives.current(cp,'flash')){cp.windup=null;continue}
      if(outcome.result==='evade'){cp.windup=null;continue}
      if((outcome.target||outcome.result==='structure')&&!cp.windup)cp.windup={at:state.elapsed,duration:remaining,tx:aim.x,ty:aim.y};
      continue;
    }
    cp.windup=null;cp.shotsFired++;order.remaining=volleys-cp.shotsFired;
    const power=volleyPower(cp,volleys);
    if(order.structure){
      if(outcome.result!=='structure'){tacticalFeedback(cp,outcome.result,aim);order.remaining=0;cp.attackClosed=true;continue}
      if(flashDenies(cp))continue;
      const target={...aim,side:1-cp.side};
      animateStrike(cp,target,false,aim);audio(weaponCue(cp,cp.attack_type==='근접'?'slash':'shot'),cp);
      if(outcome.rock){
        RegionEnvironment.hitRock(outcome.rock);
        if(state.missionStats&&cp.side===0&&outcome.rock.hp<=0)state.missionStats.rocks++;
        cp.attackClosed=true;order.remaining=0;
      }
      else {
        damageCarrier(cp,outcome.hull,power);
      }
      continue;
    }
    orderedStrike(cp,outcome,aim,hits,power);
    if(!outcome.target&&!volleyMayResume(cp,outcome.result))closeVolley(cp);
  }
}
// Losing one firing opportunity must not discard a live target or the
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
function attackCanContinue(cp){
  if(cp.attackClosed||cp.shotsFired>=cp.order.budget)return false;
  const aim=cp.pursuitAim?.to||cp.order.to,outcome=resolveTile(cp);
  if(outcome.result==='structure'||outcome.target&&!baseImmune(outcome.target))return true;
  if(outcome.result!=='blocked'&&cp.role==='돌격'&&cp.pursuitMark&&!targetAlive(cp.pursuitMark)){
    RolePassives.pursuit(cp);if(!cp.attackClosed)return true;
  }
  if(!cp.attackClosed&&volleyMayResume(cp,outcome.result))return true;
  if(outcome.result==='spent'){
    if(!cp.order.structure&&cp.shotsFired<cp.order.budget)
      cp.feedback={at:state.elapsed,text:'표적 이탈',color:'#B0B8C4'};
    return closeVolley(cp);
  }
  if(!cp.shotsFired){orderedStrike(cp,outcome,aim,[],0);cp.shotsFired++}
  else tacticalFeedback(cp,outcome.result,aim);
  return closeVolley(cp);
}
// Complete a finite order and dispatch its successor on the same simulation tick.
// An active cast, a real movement step or an attack cadence still owns its time.
// Damage is settled by the original initiative batch, never by animation callbacks.
function advanceQueuedCommand(cp,hits,movers,deferredAttacks){
  if(CoriumEnergy.enabled()){
    if(CoriumEnergy.stunned(cp))return;
    if(currentCommand(cp)==='attack'&&!cp.order?.autoAdvance){tileFire305(cp,hits);return}
  }
  const limit=(cp.commands?.length||0)+1;
  for(let pass=0;pass<limit&&cp.live;pass++){
    if(!currentCommand(cp)&&globalThis.CoriumEnergy?.enabled())freeFire305(cp,hits);
    const cmd=currentCommand(cp);if(!cmd)return;
    if(cp.actionAt==null){
      cp.actionAt=state.time;
      if(typeof Feedback!=='undefined')Feedback.order(cp,'dispatch',cmd);
    }
    const age=state.time-cp.actionAt;
    if(cmd==='attack'){
      const aim=cp.pursuitAim?.to||cp.order?.to;
      if(aim&&!cp.shotsFired&&!cp.order.occupied&&!cp.order.structure&&resolveTile(cp).result==='miss'&&inboundElite(cp,aim)){
        deferredAttacks.push(cp);return;
      }
      if(attackCanContinue(cp)){
        engagement(hits,[cp],age+volleyWindow/(2*cp.order.budget));
        if(cp.shotsFired<cp.order.budget&&!cp.attackClosed)return;
      }
    }else if(cmd==='move'){
      if(!age)cp.motion.moveStart=tilePosition(cp);
      if(!age&&dist(cp,cp.motion.start)&&cp.motion.path.length&&dist(cp,cp.motion.path[0])!==1){
        const occupied=new Map(state.captains.filter(u=>u.live&&u!==cp).map(u=>[cellKey(u),u]));
        cp.motion.path=repairRoute(cp,occupied);cp.motion.replans++;
        if(!cp.motion.path.length)stopMotion(cp,'경로 차단');
      }
      if(cp.motion.status!=='done'&&age>=6*FIELD_STEP_SECONDS-1e-8)stopMotion(cp,'경로 차단');
      if(cp.motion.status!=='done'){
        if(state.elapsed+1e-8>=cp.nextMoveAt)movers.push(cp);
        return;
      }
      if(cp.stepAt!=null&&state.elapsed+1e-8<cp.stepAt+cp.stepDuration)return;
    }else if(cmd==='guard'){
      commandIntercepts(hits,[cp]);return;
    }else if(cmd==='withdraw'){
      // The terminal boarding command is settled after all this tick's damage.
      return;
    }else{
      const id=cmd.slice(6);
      if(!cp.skillStarted)cp.skillStarted=FieldAbilities.request(cp.side,cp,cp.skillTargets[cmd],id);
      if(!cp.skillStarted)globalThis.CoriumFieldUX?.struggle(state,cp,'08B');
      if(cp.skillStarted&&state.castQueue.some(r=>r.unit===cp&&r.id===id))return;
    }
    finishCommand(cp);
    // A second damaging order must see the first order's settled outcome.
    // Movement already commits after this batch; other orders use the next
    // fixed tick if a hit is awaiting settlement. The visual handoff is immediate.
    if(currentCommand(cp)!=='move'&&hits.some(hit=>hit.source===cp&&hit.damage>0))return;
  }
}
function battleTick(dt){
  state.time+=dt;
  // Attacks and skills retain initiative; movement claims share one pre-move board.
  const groups=new Map();
  for(const cp of state.captains){
    if(!cp.live)continue;
    if(waitingForCommand(cp))continue;
    const speed=FieldAbilities.stat(cp,'spd');
    if(!groups.has(speed))groups.set(speed,[]);
    groups.get(speed).push(cp);
  }
  const pendingMoves=new Set(),deferredAttacks=[];
  for(const speed of [...groups.keys()].sort((a,b)=>b-a)){
    const group=groups.get(speed).filter(cp=>cp.live),hits=[],movers=[];
    FieldAbilities.flush(hits,group);
    for(const cp of group){
      const leader=cp.exchangeLeader;
      if(leader&&cp.motion.status!=='done'){
        if(!leader.live||leader.motion.failure||cp.exchangeAt!=null&&state.time-cp.exchangeAt>=6*FIELD_STEP_SECONDS)stopMotion(cp,'경로 차단');
        else if(currentCommand(leader)==='move'||leader.motion.arrived){
          cp.exchangeAt??=state.time;
          if(state.elapsed+1e-8>=cp.nextMoveAt)movers.push(cp);
        }
      }
      advanceQueuedCommand(cp,hits,movers,deferredAttacks);
    }
    // Resolve zero-duration queued skills and dispatch their successors in the
    // same initiative batch. Only completed casts are revisited: no second
    // shot, extra step, cooldown reset or unrestricted recursion.
    const handoffs=group.reduce((n,u)=>n+(u.commands?.length||0),0);
    for(let pass=0;pass<=handoffs;pass++){
      FieldAbilities.flush(hits,group);
      const ready=group.filter(cp=>cp.live&&cp.skillStarted&&currentCommand(cp)?.startsWith('skill/')&&
        !state.castQueue.some(r=>r.unit===cp&&r.id===currentCommand(cp).slice(6)));
      if(!ready.length)break;
      for(const cp of ready)advanceQueuedCommand(cp,hits,movers,deferredAttacks);
    }
    for(const cp of movers)pendingMoves.add(cp);
    settleHits(hits);if(state.winner!==null)return;
  }
  const movers=[...pendingMoves].filter(cp=>cp.live&&!CoriumEnergy.stunned(cp)&&cp.motion?.status!=='done'&&!SeasonActives.current(cp,'bind')&&(currentCommand(cp)==='move'||cp.exchangeLeader));
  // All opposing claims share one board. Reciprocal allied crossings stay atomic.
  for(const cp of movers.slice()){
    const to=cp.motion.path[0];if(!to)continue;
    const ally=state.captains.find(u=>u.live&&u.side===cp.side&&u!==cp&&!dist(u,to)&&
      (currentCommand(u)==='move'||u.exchangeLeader===cp)&&u.motion?.path[0]&&!dist(u.motion.path[0],cp)&&
      !CoriumEnergy.stunned(u)&&!SeasonActives.current(u,'bind')&&state.elapsed+1e-8>=u.nextMoveAt);
    if(ally&&!movers.includes(ally))movers.push(ally);
  }
  if(movers.length){
    const movementClock=state.elapsed-(state.time<=BATTLE_STEP+1e-8?dt:0);
    stepElites(movers,movementClock);
    for(const u of movers)if(currentCommand(u)==='move'&&u.motion.status==='done'&&(u.stepAt==null||state.elapsed+1e-8>=u.stepAt+u.stepDuration))finishCommand(u);
  }
  if(globalThis.CoriumEnergy?.enabled())freeWalk305();
  // Resolve empty-tile forecasts after simultaneous moves, with the original
  // shot clock, target coordinate, and same-speed damage batch intact.
  for(const speed of [...groups.keys()].sort((a,b)=>b-a)){
    const hits=[];
    for(const cp of groups.get(speed)){
      if(!cp.live||!deferredAttacks.includes(cp)||currentCommand(cp)!=='attack')continue;
      if(attackCanContinue(cp)){
        engagement(hits,[cp],state.time-cp.actionAt+volleyWindow/(2*cp.order.budget));
        if(cp.shotsFired<cp.order.budget&&!cp.attackClosed)continue;
      }
      finishCommand(cp);
    }
    if(hits.length)settleHits(hits);
    if(state.winner!==null)return;
  }
}
// Short-lived cosmetic work on the match clock. No delayed callback can change its outcome.
function queueMotionCue(delay,kind,unit,side,effect){
  state.motionCues.push({at:state.elapsed+delay,kind,unit,side,effect});
}
function bootBeats(u){
 const {id,locomotion}=u;
 if(!locomotion||locomotion.at!==u.stepAt||typeof id!=='string')return {front:.25,rear:.75};
 const group='UBAM'.indexOf(id[0]),n=Number(id.slice(1));
 if(group<0||!(n>0&&n<=20))return {front:.25,rear:.75};
 const key=20*group+n-1+29*(u.side||0);
 return {front:.235+((key*31+7)%80-39.5)*.0009,rear:.76+((key*53+17)%80-39.5)*.0006};
}
function queueEliteStep(unit){
  // Match groundHistory's second print (the braking boot on arrival).
  // The first action tick may have started this step one tick in the past.
  const start=unit.locomotion.entry?0:.045,end=unit.locomotion.exit?0:.045;
  const contact=start+bootBeats(unit).rear*(1-start-end);
  const at=unit.stepAt+unit.stepDuration*contact;
  state.motionCues.push({at,kind:'step',unit,side:unit.side,stepAt:unit.stepAt});
}
function advanceMotionCues(){
  const pending=state.motionCues;
  for(let i=pending.length-1;i>=0;i--){
    const e=pending[i];if(e.at>state.elapsed)continue;
    pending.splice(i,1);
    const u=e.unit;
    if(e.kind==='boarding'&&!state.boarders.includes(u))continue;
    if(e.kind==='landing'&&(!u.live||u.stepAt!=null||u.impact||u.strike))continue;
    if(e.kind==='step'&&(u.id?!u.live||u.locomotion?.at!==e.stepAt:u.hp<=0))continue;
    audio(e.kind,u||border(state.site[e.side??0])[1]);
    if(e.effect)vfx(e.effect,u.x,u.y,e.side);
  }
  if(state.boarders.length)state.boarders=state.boarders.filter(u=>state.elapsed-u.boardAt<1.04);
}
// Both sides ready: settle the remaining command time in this tick. Keep
// fixed steps for mining, movement, hits and wins. Stop before action time.
// A smaller limit is available to the simulation replay tests.
function tick(dt,limit=CFG.command/BATTLE_STEP){
  if(state?.matchMode==='friend')return;
  if(!state||state.pause||state.winner!==null||!(dt>0))return;
  battleStep(dt);
  for(let n=1;n<limit&&state.settlingCommand&&state.phase==='command'&&!state.pause&&state.winner===null;n++){
    state.compressedSeconds=(state.compressedSeconds||0)+BATTLE_STEP;
    battleStep(BATTLE_STEP);
  }
}
function planTick(dt){
  state.left=Math.max(0,state.left-dt);
  // Resolve an already terminal snapshot, without simulating a new hit.
  if(state.corps&&state.troops.some(t=>t.hp<=0))TrooperCorps.replenish();
  if(state.carrierHP.some(h=>h<=0)||state.corium.some(n=>n>=CFG.goal)){end();return}
  if(state.left<CFG.command-4&&!state.ready[1])AIplan();
  if(state.left<=1e-8||state.matchMode!=='tutorial'&&state.ready[0]&&state.ready[1])phaseAction();
  else if(!state.settlingCommand)updateHUD();
}
function battleStep(dt){if(!state||state.winner!==null||state.pause)return;dt=Math.min(dt,BATTLE_STEP);if(state.phase==='command')return planTick(dt);state.elapsed+=dt;state.left-=dt;state.fallen=state.fallen.filter(body=>state.elapsed-body.at<body.duration);
  if(state.fieldRecord)globalThis.CoriumReview?.recordClip?.(state);
  advanceMotionCues();
  for(const [unit,cue] of state.damageCues)if(state.elapsed-cue.at>=.58)state.damageCues.delete(unit);
  const hits=[],eliteHits=new Map();
  for(const elite of state.captains){
    elite.dodge=Math.max(0,elite.dodge-dt);
    elite.displayhp+=(elite.curhp-elite.displayhp)*Math.min(1,dt*9);
  }
  CaptainOrders.tick();
  SeasonActives.tickZones(hits);
  if(state.phase==='action'){SeasonActives.ai();if(CoriumEnergy.enabled())CoriumEnergy.step(dt);battleTick(dt);if(state.winner!==null)return}
  if(state.skillCues.length)state.skillCues=state.skillCues.filter(c=>state.elapsed-c.at<(c.label?1.45:.85));
  for(const u of [...state.captains,...state.troops]){
    const blind=u.live&&SeasonActives.current(u,'flash');
    if(blind&&state.phase==='action')SeasonActives.row(blind).controlSeconds+=dt;
    const bind=SeasonActives.current(u,'bind');if(bind&&targetAlive(u))SeasonActives.row(bind).controlSeconds+=dt;
  }
  for(const trooper of state.troops)troopStep(trooper,dt,eliteHits,hits);
  TrooperCorps.retaliation(hits);
  countMineWorkers();
  resolveTrooperHits(eliteHits,hits);
  if(state.tacticalStats){
    let mask=0;
    for(const t of state.troops)if(t.hp>0&&t.mine===0&&t.mode==='mining'&&state.mineSelection[t.side][0]&&miningCellAt(t))mask|=1<<t.side;
    if(mask===1||mask===2)state.tacticalStats.sides[mask-1].centralTime+=dt;}
settleHits(hits);if(state.winner!==null)return;
  if(state.deliveryCues.length&&state.elapsed-state.deliveryCues[0].at>=DELIVERY_CUE_SECONDS){
    state.deliveryCues=state.deliveryCues.filter(c=>state.elapsed-c.at<DELIVERY_CUE_SECONDS);
  }
  if(state.formationDirty){
    for(const cp of state.captains)if(cp.live)FieldAbilities.emit('formation',cp);
    state.formationDirty=false;
  }
  if(state.passiveCues.length&&state.elapsed-state.passiveCues[0].at>1.1)state.passiveCues=state.passiveCues.filter(c=>state.elapsed-c.at<=1.1);
  // Direct damage outside the normal hit queue also settles once per tick.
  if(state.corps){
    if(state.troops.some(t=>t.hp<=0))TrooperCorps.replenish();
  }else state.troops=state.troops.filter(t=>t.hp>0);
  if(state.carrierHP.some(hp=>hp<=0)||state.corium.some(v=>v>=CFG.goal)){end();return}
  resolveQueuedWithdrawals();
  if(state.phase==='action'&&(state.time+1e-8>=(state.actionDeadline??CFG.actionSafety)||!eliteActionsPending())){
    if(CoriumEnergy.enabled())settlePredictions();
    for(const cp of state.captains)if(cp.live)FieldAbilities.emit('actionEnd',cp);
    if(state.tacticalStats&&!state.tacticalStats.damage)state.tacticalStats.silent++;
    state.castQueue.length=0;
    if(state.missionStats){
      const allies=state.captains.filter(u=>u.live&&u.side===0);
      const front=allies.filter(u=>!inHomeBerth(u)).length;
      state.missionStats.front=Math.max(state.missionStats.front,front);
      if(front&&state.environment.warning&&!allies.some(u=>RegionEnvironment.inside(u)))state.missionStats.safe++;
    }
    RegionEnvironment.finish();
    globalThis.CoriumReview?.record(state);
    if(state.round>=CFG.roundLimit){end();return}
    commandStart();
    globalThis.CoriumRecovery?.saveRound(state);
  }
  if(state.phase==='action'){
    state.actionBudget??=CFG.action;
    if(state.time+1e-8>=state.actionBudget&&eliteActionsPending())state.actionBudget=Math.min(state.actionDeadline??CFG.actionSafety,state.time+1);
    state.left=Math.max(0,state.actionBudget-state.time);
  }
  for(let p of particles)p.life-=dt;particles=particles.filter(p=>p.life>0);
  for(let sh of shots)sh.life-=dt;shots=shots.filter(sh=>sh.life>0);
  if(!state.settlingCommand)updateHUD()
}
// Normal quality uses a denser world backing buffer on Retina phones.
// Low quality remains a deliberately inexpensive 1x render surface.
function battleRenderRatio(width,height,deviceRatio,quality){
  if(quality==='low')return 1;
  const areaBudget=height<=540?1350000:2200000;
  return Math.min(Math.max(1,deviceRatio||1),2,Math.max(1,Math.sqrt(areaBudget/Math.max(1,width*height))));
}
function resize() {
  const width = c.clientWidth, height = c.clientHeight;
  if (!width || !height) return false;
  const ratio=battleRenderRatio(width,height,devicePixelRatio,globalThis.CORIUM_VIEW?.quality);
  cam.pixelRatio=ratio;
  if (width !== W || height !== H || ratio !== DPR) {
    W = width; H = height; DPR = ratio;
    // Preserve the input element's pixel geometry without creating a drawing context.
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  return true;
}
c.addEventListener('contextrestored', () => { W = 0; resize(); });
// A null zoom tracks the default framing when the mobile viewport changes size.
function defaultBattleCamera() { return {zoom:null, dx:0, dy:0,pixelRatio:DPR||1}; }
function resetBattleCamera(){cam=defaultBattleCamera()}
function currentZoom() { return Math.max(TerritosWorld.camera(W,H).defaultZoom,cam.zoom??0); }
function clampPan() {
  const margin = currentZoom() - 1;
  const x = W * .42 * margin, y = H * .50 * margin;
  cam.dx = Math.max(-x, Math.min(x, cam.dx));
  cam.dy = Math.max(-y, Math.min(y, cam.dy));
}
function viewEnv(){return TerritosWorld.tacticalView(TerritosWorld.envFor(W,H,state,state.stageId,false,cam,cam.paintedAt??state.elapsed))}
function worldPoint(x,y){return viewEnv().point(x,y)}
function localPoint(x,y){
  const env=viewEnv();
  return selectedTag||selection?.mode?env.pickGrid(x,y):env.pick(x,y);
}
function onCarrierHull(x,y,side=0) {
  const e=viewEnv(),p=TerritosWorld.pose(e,side);if(p.visual)return globalThis.CoriumThree.carrierHit(p,x,y);const dx=(x-p.x)/e.scale,dy=((y-p.y)/e.scale+14+p.lift)*42/23;
  const co=Math.cos(p.yaw),si=Math.sin(p.yaw);
  const length=(dx*co+dy*si)/Math.SQRT2,width=(-dx*si+dy*co)/Math.SQRT2;
  return Math.abs(length)<96&&Math.abs(width)<23;
}
let lastScenePaint=0,frameRemainder=0,resultStarted=-Infinity;
let nextScenePaint=0,previousRate=0;
function pilotRate250(s,view,now,idleFrom){
  const base=view?.fps===30?30:60;
  // Render cadence only. A pointer wakes the painter on the next frame.
  if(!view?.endurance||s.phase!=='command'||s.matchMode!=='campaign'||s.pause||
     s.left<=5||s.settlingCommand||s.ready?.[0]||now-idleFrom<2200)return base;
  return Math.min(base,20);
}
let latestControl250=null;
function quietScene(){
  let scene=null,stamp,started;
  function wake(){scene=null;latestControl250=null}
  for(const name of ['pointerdown','pointerup','pointermove','pointercancel','keydown','resize','pageshow'])
    globalThis.addEventListener?.(name,wake,{capture:true,passive:true});
  globalThis.document?.addEventListener?.('visibilitychange',wake);
  return (s,now,frozen)=>{
    if(latestControl250===null)latestControl250=now;
    if(!frozen){scene=null;return false}
    if(scene!==s||stamp!==s.elapsed||now<started){
      scene=s;stamp=s.elapsed;started=now;
    }
    return now-started>=1600;
  };
}
const restingScene=quietScene();
function scenePaintDue(now,rate){
  const period=1000/rate;
  if(rate!==previousRate||now-nextScenePaint>=period){
    previousRate=rate;nextScenePaint=now+period;return true;
  }
  if(now+0.5<nextScenePaint)return false;
  nextScenePaint+=period;return true;
}
// A foreground GPU slower than four frames/s must still be able to finish
// a crossing. Never accumulate elapsed background or loading time.
const BattleFrameClock=(()=>{
  let previous=null,slow=false;
  const reset=()=>{previous=null;slow=false};
  document.addEventListener?.('visibilitychange',reset);
  function advance(scene,dt){
    if(previous!==scene){previous=scene;slow=false;return 0}
    if(!Number.isFinite(dt)||dt<0||dt>2){slow=false;return 0}
    if(dt<=.25){slow=false;return dt}
    // Discard an isolated stall. Cap consecutive slow frames at four ticks.
    const step=slow ? .2 : 0;
    slow=true;
    return step;
  }
  return {advance,reset};
})();

function finishReadyWindow(){
  const until=performance.now()+5;
  do{
    state.compressedSeconds=(state.compressedSeconds||0)+BATTLE_STEP;
    tick(BATTLE_STEP,8);
    if(!state.settlingCommand)return true;
  }while(!state.pause&&state.winner===null&&performance.now()<until);
  return false;
}
function frame(now) {
  const stage=state?.stageId;
  requestAnimationFrame(frame);
  const dt = Math.max(0, (now - last) / 1000);
  last = now;
  if(globalThis.CoriumEntry?.hold && !document.hidden&&!LandscapeGate.blocked()&&globalThis.CoriumEntry.hold(now)){BattleFrameClock.reset();frameRemainder=0;return}
  const reel=typeof BattleCinema!=='undefined'?BattleCinema.frame(now):null;
  if(document.hidden||LandscapeGate.blocked()||(!globalThis.CoriumEntry&&globalThis.CoriumRecovery?.hold(now))){
    BattleFrameClock.reset();frameRemainder=0;return;
  }
  if(reel||state?.pause||state?.winner!==null)BattleFrameClock.reset();
  if(reel){
    frameRemainder=0;
    if(resize()){cam.paintedAt=state.elapsed+reel.age*(reel.kind==='result'&&BattleFinale.read(state,CFG.goal).ore ? .32 : 1);TerritosWorld.render(c,W,H,state,stage,cam,cam.paintedAt,false,DPR)}
    return;
  }
  const showcase = !state || !$('main').classList.contains('hide');
  if(typeof PhaseCue!=='undefined')PhaseCue.frame(showcase);
  if((!showcase||menu==='result')&&now-resultStarted<850&&state?.phase==='ended'){
    if(resize()){cam.paintedAt=state.elapsed+(now-resultStarted)/1000;TerritosWorld.render(c,W,H,state,stage,cam,cam.paintedAt,false,DPR)}
    frameRemainder=0;return;
  }
  if (showcase) { frameRemainder=0; return; }
  // A rotation can reveal the canvas after the last browser resize event.
  if (!resize()) { frameRemainder=0; return; }
  if (state.winner!==null) frameRemainder=0;
  else if(state.matchMode==='friend')frameRemainder=FriendField.interpolate(now);
  else if(!state.pause){
    // Rendering is independent of battle time. Ignore long gaps from a suspended mobile tab.
    if(state.matchMode==='tutorial'){frameRemainder=Training.playing()?frameRemainder+Training.frameSeconds(dt):0}
    else if(!state.settlingCommand)frameRemainder+=BattleFrameClock.advance(state,dt);
    // A yielded fast-forward owns the clock until the committed boundary.
    // Do not pass partial states to the presentation bridge or action phase.
    while(state.settlingCommand||frameRemainder+1e-9>=BATTLE_STEP){
      const phaseBefore=state.phase,roundBefore=state.round;
      if(!state.settlingCommand){
        frameRemainder=Math.max(0,frameRemainder-BATTLE_STEP);
        if(state.matchMode==='tutorial')Training.step(BATTLE_STEP);else tick(BATTLE_STEP,1);
      }
      if(state.settlingCommand&&!finishReadyWindow())return;
      globalThis.PresentationBridge?.sync(state,stage);
      if(typeof PhaseCue!=='undefined'&&(state.phase!==phaseBefore||state.round!==roundBefore||state.winner!==null))PhaseCue.frame(false);
      if(state.winner!==null){frameRemainder=0;break}
    }
  }
  if(state.settlingCommand)return;
  const waitingForOrder=state.matchMode==='tutorial'&&!Training.playing();
  const paintRate=restingScene(state,now,waitingForOrder||state.pause)?5:waitingForOrder?15:pilotRate250(state,globalThis.CORIUM_VIEW,now,latestControl250);
  if(!scenePaintDue(now,paintRate))return;
  if (!state.pause || now-lastScenePaint>=80) {
    cam.paintedAt=state.elapsed+(state.phase==='command'?0:frameRemainder);
    if(state?.phase==='ended'&&state.carrierHP.some(hp=>hp<=0)&&!BattleCinema.at(state))cam.paintedAt=state.elapsed+1.25;
    TerritosWorld.render(c,W,H,state,stage,cam,cam.paintedAt,showcase,DPR);
    lastScenePaint = now;
  }
}
function pixel(x,y){let r=c.getBoundingClientRect();return{x:x-r.left,y:y-r.top}}function finishTargeting(cp){
  cp.mode=null;cp.targetSkillId=null;pointer.preview=null;selection=cp;popup='captain';
  $('aimCancel').hidden=true;
  if(typeof renderCaptain==='function')renderCaptain();
  updateSlots();uiSound('confirm');
}
function plannedUnitAt(x,y,tile){
  if(state.phase!=='command'||selection?.mode||selectedTag||popup==='carrier')return null;
  const owners=state.captains.filter(u=>u.live&&!u.side&&u.commands?.includes('move')&&u.route?.length);
  for(const u of owners){
    const end=u.route.at(-1);
    if(end.x===tile.x&&end.y===tile.y)return u;
  }
  return globalThis.CoriumThree?.ghostHit?.(x,y,owners)||null;
}
function fieldBodyAt(x,y){
  if(!selection?.mode||selection.mode==='attack'){
    const posed=globalThis.CoriumThree?.bodyHit?.(c,state,x,y);
    if(posed)return posed;
  }
  const env=viewEnv();
  const body=state.captains.filter(cp=>cp.live).map(cp=>{const at=CombatArt.position(cp,state.elapsed+(state.phase==='command'?0:frameRemainder));const age=env.time-cp.entryAt;const visible=age>=0&&age<.58&&!env.reduced&&!cp.impact&&!cp.strike&&cp.stepAt==null?TerritosWorld.passagePoint(env,cp,env.time,true,age):env.point(at.x,at.y);return {cp,p:visible}})
    .sort((a,b)=>b.p.y-a.p.y).find(({p})=>{
      const dx=(x-p.x)/(17*env.scale),dy=(y-p.y+19*env.scale)/(23*env.scale);
      return dx*dx+dy*dy<=1;
    })?.cp;
  return body;
}
function previewPoint(x,y){
  const tile=localPoint(x,y);
  if(selection?.mode!=='skill')return tile;
  const skill=FieldAbilities.skillFor(selection,selection.targetSkillId);
  if(!skill||skill.target==='tile'||skill.target==='area')return tile;
  const t=SeasonActives.targetAt(selection,skill,tile,fieldBodyAt(x,y));
  return t?{...tilePosition(t),focus:t}:null;
}
function handleTap(x,y) {
  if(state)TerritosWorld.fieldSignals.clear(state);
  if (!state || LandscapeGate.blocked() || state.winner!==null || selectedTag) return;
  if(selection?.mode==='ultimate'){CaptainHUD.target(selection,localPoint(x,y));return}
  if(selection?.mode==='attack'&&state.phase==='command'&&!selection.side&&globalThis.CoriumEnergy?.enabled()){
    const u=selection,tile=localPoint(x,y);
    if((tile.x<0||tile.x>=fieldSize()||tile.y<0||tile.y>=fieldSize())&&onCarrierHull(x,y,1)){
      if(!planHullAttack(u)){rejectAction('사거리·시야 밖');return}
    }else{
      if(!planAttack(u,tile)){rejectAction('공격 범위 밖');return}
      if(BattleRead.waiting(u))audio('read/arm',u.order.to);
    }
    finishTargeting(u);return;
  }
  const env=viewEnv(),body=fieldBodyAt(x,y);
  if(selection?.mode==='skill'){
    const tile=localPoint(x,y),s=FieldAbilities.skillFor(selection,selection.targetSkillId);
    const target=SeasonActives.targetAt(selection,s,tile,body);
    const unit=selection;
    if(!FieldAbilities.playerSkill(0,unit,target,unit.targetSkillId))rejectAction(({
      crossfire:'공동 사거리 내 적 선택',
      rescue:target&&RolePassives.suppressed(target)?'제압 중 구조 불가':'2~3칸 거리 아군 · 당겨올 칸 필요',
      heist:'뒤 1칸 필요 · 적 또는 화물',
      flash:'시야 안 3칸 이내',
      fuse:'폭탄 없는 적 엘리트 선택',
      snare:'3칸 내 빈칸 선택',
      backstep:'속박·제압 해제 후 직선 2칸 내 빈칸 선택',
      bloom:'부상·속박·표식 아군 선택',
      relay:'최대 계승 전인 다른 기사 선택',
      oath:'2칸 내 다른 아군 선택 · 강한 보호막 중첩 불가',
      strip:'인접한 적 선택',cleave:'인접한 적 선택'
    })[s.effect]||'대상 지정 불가');else if(state.winner===null)finishTargeting(unit);
    return;
  }
  const tile=localPoint(x,y);
  if(!body){
    const ghost=plannedUnitAt(x,y,tile);
    if(ghost){showCaptain(ghost);return}
    if(!selection?.mode&&onCarrierHull(x,y)){showCarrier();return}
    if(!selection?.mode&&onCarrierHull(x,y,1)){inspectEnemyCarrier();return}
  }
  if (popup==='carrier' && (!state.corps||carrierPage==='sail') && canPlanCarrier()) {
    for (let site=0;site<4;site++) {
      if (site===state.site[0] || site===state.site[1] || Math.abs(site-state.site[0])===2) continue;
      const marks=border(site).map(p=>env.gridPoint(p.x,p.y));
      const mid=marks.reduce((sum,p)=>({x:sum.x+p.x/4,y:sum.y+p.y/4}),{x:0,y:0});
      if (Math.hypot(mid.x-x,mid.y-y)<Math.max(20,22*viewEnv().scale)) {
  if(state.corps){CorpsDock.sail(site);return}
  if(state?.matchMode==='friend'){FriendField.sail(site);return}
        state.events=state.events.filter(event=>event.type!=='carrier'||event.side!==0);
        state.events.push({type:'carrier',side:0,site});
        const cancelled=[];
        for(const cp of state.captains){
          if(!cp.live||cp.side!==0)continue;
          const labels=reviewBerthOrders(cp);
          if(labels.length)cancelled.push(cp.name+' '+labels.join('·'));
        }
        hidePanels();updateSlots();uiSound('confirm');
        const order='부두 '+'ABCD'[site]+' 이동 예약';
        if(cancelled.length)toast(order+' · '+cancelled.join(', ')+' 예약 취소','error');
        else toast(order);
        return;
      }
    }
  }
  const cp=body||state.captains.find(e=>e.live&&e.x===tile.x&&e.y===tile.y);
  if (selection?.mode && state.phase==='command' && selection.side===0) {
    const unit=selection,mode=unit.mode;
    if(mode==='move'){
      const destination=body&&body!==unit&&body.side===unit.side?tilePosition(body):tile;
      if(cp?.side===1||!planMove(unit,destination)){rejectAction('이동 범위 밖');return}
      finishTargeting(unit);return;
    }
    if(mode==='attack'&&!body&&onCarrierHull(x,y,1)){
      if(!planHullAttack(unit)){rejectAction('사거리·시야 밖');return}
      finishTargeting(unit);return;
    }
    const enemyTroops=state.troops.filter(t=>t.side!==unit.side&&t.hp>0);
    const tapped=enemyTroops.map(t=>{
      const pos=CombatArt.position(t,env.time),p=CombatArt.foot(env,pos.x,pos.y,t.lane);
      const dx=(x-p.x)/(9*env.scale),dy=(y-p.y+11*env.scale)/(14*env.scale);
      return {t,d:dx*dx+dy*dy};
    }).filter(hit=>hit.d<=1).sort((a,b)=>a.d-b.d)[0];
    const target=cp?.side===1?cp:foeAt(unit,tile)|| (tapped?foeAt(unit,tapped.t):null);
    if(!planAttack(unit,tile,target)){
      rejectAction('공격 범위 밖');return;
    }
    if(BattleRead.waiting(unit))audio('read/arm',unit.order.to);
    finishTargeting(unit);return;
  }
  if (cp) {showCaptain(cp);return}
  if(!selection?.mode&&globalThis.CoriumSquadInspector?.tap(x,y,tile))return;
  hidePanels();
  TerritosWorld.fieldSignals.inspect(state,env,x,y);
}
function showMenu(which){menu=which;$('main').classList.remove('hide');renderMenu()}
let down=null;
if(!globalThis.CORIUM_SKILL_PREVIEW){
// The field owns each touch through pointer capture. After a second finger
// joins, neither release can fall through to a tap or a targeted skill.
const fingers=new Map();
let gesture=null;
// Keep pointer ownership inside the input block, including captured touches.
globalThis.CoriumFieldBusy=()=>!!(down||gesture||fingers.size||pointer.active||selection?.mode||selectedTag||(popup&&state?.phase!=='command'));
function clearFieldContact(){
  down=null;pointer.active=false;pointer.preview=null;
}
function cancelFieldGesture(){
  fingers.clear();gesture=null;clearFieldContact();
}
function fieldGesture(e){
  if(e.pointerType!=='touch')return false;
  const id=e.pointerId;
  if(e.type==='pointerup'||e.type==='pointercancel'||e.type==='lostpointercapture'){
    const captured=!!gesture;
    fingers.delete(id);
    if(captured)clearFieldContact();
    if(!fingers.size)gesture=null;
    else if(captured)gesture.blocked=true;
    return captured;
  }
  if(e.type==='pointerdown'){
    fingers.set(id,e);
    if(fingers.size<2)return false;
    clearFieldContact();
    if(gesture||fingers.size>2){gesture={blocked:true};return true}
  }else{
    if(!fingers.has(id))return !!gesture;
    fingers.set(id,e);
  }
  if(gesture?.blocked||fingers.size!==2)return !!gesture;
  const [a,b]=fingers.values(),x=b.clientX-a.clientX,y=b.clientY-a.clientY;
  const distance=Math.hypot(x,y);
  const angle=distance<12?null:Math.atan2(y,x);
  const bounds=c.getBoundingClientRect();
  const midX=(a.clientX+b.clientX)*.5-bounds.left,midY=(a.clientY+b.clientY)*.5-bounds.top;
  if(gesture&&gesture.view!==cam)return true;
  if(!gesture||angle===null||gesture.angle===null){
    const fit=TerritosWorld.camera(W,H),zoom=currentZoom();
    gesture={view:cam,angle,twist:0,orbit:cam.orbit||0,distance,zoom,fit,
      ax:midX-fit.x-cam.dx,ay:midY-fit.y-cam.dy,mx:midX,my:midY};
    return true;
  }
  const delta=angle-gesture.angle;
  gesture.angle=angle;
  gesture.twist+=Math.atan2(Math.sin(delta),Math.cos(delta));
  if(Math.abs(gesture.twist)>.05)gesture.turning=true;
  if(gesture.turning)cam.orbit=(gesture.orbit-gesture.twist/(Math.PI/2))%4;
  if(Math.abs(distance-gesture.distance)>Math.max(3,gesture.distance*.018))gesture.scaling=true;
  if(gesture.scaling||gesture.turning||Math.hypot(midX-gesture.mx,midY-gesture.my)>4){
    const {zoom,fit,ax,ay}=gesture;
    const wanted=gesture.scaling?zoom*distance/gesture.distance:zoom;
    const next=Math.min(3*fit.defaultZoom,Math.max(fit.defaultZoom,wanted));
    const ratio=next/zoom,turn=gesture.turning?-gesture.twist:0,cos=Math.cos(turn),sin=Math.sin(turn);
    // The isometric projector is 42:23. Rotate the ground pivot, not the HUD.
    cam.zoom=next===fit.defaultZoom?null:next;
    cam.dx=midX-fit.x-ratio*(ax*cos+ay*42/23*sin);
    cam.dy=midY-fit.y-ratio*(ay*cos-ax*23/42*sin);
    clampPan();
    if(next===fit.defaultZoom&&gesture.scaling&&zoom>next)cam.dx=cam.dy=0;
  }
  return true;
}
c.addEventListener('lostpointercapture',e=>{
  if(fingers.has(e.pointerId)){fieldGesture(e);clearFieldContact()}
});
globalThis.window?.addEventListener?.('blur',cancelFieldGesture);
globalThis.window?.addEventListener?.('pagehide',cancelFieldGesture);
globalThis.window?.addEventListener?.('resize',()=>{if(LandscapeGate.blocked())cancelFieldGesture()});
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)cancelFieldGesture()});

const fieldAimMode=mode=>['move','skill','ultimate'].includes(mode)||
  mode==='attack'&&globalThis.CoriumEnergy?.enabled();
c.addEventListener('pointerdown',e=>{
  c.setPointerCapture(e.pointerId);
  if(fieldGesture(e))return;
  const aim=fieldAimMode(selection?.mode)?selection:null;
  if(aim)pointer.preview=previewPoint(e.offsetX,e.offsetY);
  down={x:e.offsetX,y:e.offsetY,cx:cam.dx,cy:cam.dy,aim,moved:false};
  if(!aim)down.board=CaptainHUD.pick(e.offsetX,e.offsetY);
  pointer.active=true;
});
c.addEventListener('pointermove',e=>{
  if(fieldGesture(e))return;
  if(fieldAimMode(selection?.mode))pointer.preview=previewPoint(e.offsetX,e.offsetY);
  if(!down||down.aim)return;
  const dx=e.offsetX-down.x,dy=e.offsetY-down.y;
  if(Math.hypot(dx,dy)>8)down.moved=true;
  if(down.moved&&down.board){CaptainHUD.drag(down.board,e.offsetX,e.offsetY);return}
  if(down.moved&&currentZoom()>1.01){cam.dx=down.cx+dx;cam.dy=down.cy+dy;clampPan()}
});
c.addEventListener('pointerup',e=>{
  if(fieldGesture(e))return;
  if(down?.moved&&down.board)CaptainHUD.drop(down.board,e.offsetX,e.offsetY);
  if(down&&!down.moved&&(!down.aim||down.aim===selection&&fieldAimMode(selection.mode)))handleTap(e.offsetX,e.offsetY);
  down=null;pointer.active=false;
});
c.addEventListener('pointercancel',e=>{if(fieldGesture(e))return;if(selection?.targetSkillId==='C09')hidePanels();down=null;pointer.preview=null;pointer.active=false});
c.addEventListener('wheel',e=>e.preventDefault(),{passive:false});
if($('homeCam'))$('homeCam').onclick=()=>{resetBattleCamera();toast('기본 시점으로 복귀')};$('pauseBtn').onclick=()=>{if(!state)return;state.pause=!state.pause;if(popup==='captain'&&selection?.live)renderCaptain();updateHUD()};function clickReady(event){
  if(event.detail>1||!canReadySide(0)||$('readyBtn').disabled)return;
  const cancel=state.ready[0];
  if(state.matchMode==='friend'){
    // The next server projection updates the check mark and phase. Never
    // start the action clock in a single seat on a slow/reconnecting link.
    if(!FriendField.send({type:'ready',cancel}))return;
  }else{
    if(!readySide(0,cancel))return;
    if(state.phase==='command'){
      hidePanels();
      updateHUD();
    }
  }
  uiSound(cancel?'close':'confirm');
}
$('readyBtn').onclick=clickReady;
$('drawerClose').onclick=hidePanels;$('shuffleBtn').onclick=()=>{if(shuffleFieldHand())renderDrawer()};

$('menuPlay').onclick=()=>{if(!state||state.winner!==null)showMenu('stages');else $('main').classList.add('hide')};$('menuDeck').onclick=()=>showMenu('deck');$('menuStages').onclick=()=>showMenu('stages');$('menuSettings').onclick=()=>showMenu('settings');


$('lobbyBtn').onclick = () => {
  if (state && state.winner === null && confirm('진행 중인 작전을 종료하고 로비로 돌아갈까?')) {
    globalThis.CoriumRecovery?.clear(state);
    hidePanels();
    state = null;
    selection = null;
    particles = [];
    shots = [];
    showMenu('home');
  }
};

}

;// Campaign only. The repeatable opponent supplies its own profile in FieldStudy.
// Admission rounds are ceilings on simultaneous deployments, not free reinforcements.
// Accuracy selects a full plan or a reposition. It never changes a landed hit.
const StoryOrders=(()=>{
  const pacing=[
    {first:5,second:0, accuracy:.53,review:0,near:0, far:0},
    {first:2,second:0, accuracy:.60,review:0,near:0, far:0},
    {first:2,second:9, accuracy:.69,review:4,near:16,far:28},
    {first:1,second:5, accuracy:.81,review:3,near:12,far:24,expand:15},
    {first:1,second:2, accuracy:.94,review:2,near:8, far:20,expand:11}
  ];
  const regions={
    none:    {scout:2,push:7},
    rockfall:{scout:1,push:9},
    vein:    {scout:1,push:10},
    pulse:   {scout:4,push:7}
  };
  // With open ground and no terrain interruptions, the coast has an
  // earlier supply lead. Delay its reinforcements instead of changing income.
  function schedule(mission){
    const common=pacing[mission-1];
    if(state.environment.kind!=='none')return common;
    if(mission===4)return {...common,second:8,expand:0};
    if(mission===5)return {...common,second:3,expand:15};
    return common;
  }
  function profile(base){
    if(state.rival||!campaignSeat(1))return base;
    const mission=missionNumber(state.stageId),step=schedule(mission);
    const first=mission===2?(storyBattle()?4:regions[state.environment.kind].scout):step.first;
    const escorts=state.round<first?0:step.second&&state.round>=step.second?2:1;
    return {...base,mission,crew:3,escorts,accuracy:step.accuracy,review:step.review};
  }
  // A near small mine sustains an earlier move to the contested center.
  const nearby=plan=>plan.route.some(lane=>lane.i!==0&&lane.distance<=1);
  function canReroute(plan){
    const {mission}=plan.profile;
    if(mission<3||plan.central)return false;
    const short=nearby(plan);
    const step=schedule(mission);
    return state.round>=(short?step.near:step.far);
  }
  // Observe work already in progress, not a route switch, destination or order.
  // Four further command windows cover an ordinary return trip. Observation
  // belongs to this battle only. Normal schedules resume after it expires.
  function contestCenter(plan){
    const m=plan.profile.mission,round=state.round;
    if(m<2||m===2&&storyBattle()&&round<6||plan.mode==='bank'||plan.mode==='defend')return;
    const miners=activeTroops(0).filter(t=>t.mode==='mining'&&t.mine===0);
    if(miners.length>=2)state.centralWatch=round+4;
    if(!state.centralWatch||state.centralWatch<round)return;
    const lane=plan.route.find(l=>l.i===0);
    if(!lane)return;
    plan.pressure=true;
    if(plan.mode!=='raid'){plan.mode='contest';plan.target=0}
    // Use ordinary paid deployment slots. Keep the initial small mine open.
    plan.profile.crew=m+1;
    if(m===5&&round>=4&&plan.mode!=='raid')plan.profile.escorts=3;
    if(m<4||lane.blocked||round<(m===4?8:4))return;
    setMineRoute(1,0,true);
    plan.central=true;
  }
  // Mission 2 teaches escorting. React to a cluster at a public mine,
  // never to a player's assignments, future destinations or queued orders.
  function scoutConvoy(plan,raidAt){
    if(state.round<3||plan.mode==='bank'||plan.mode==='defend'||plan.mode==='raid')return;
    const guards=state.captains.filter(u=>u.side===0&&u.live&&!inHomeBerth(u));
    const crew=activeTroops(0),visible=crew.filter(t=>!baseImmune(t));
    // After the opening, an exposed group at the central crossing opens
    // the way to the carrier. A close escort on either face holds the
    // crossing; a lone scout elsewhere still screens its own mine.
    const atCenter=u=>state.mineFaces[0].some(p=>attackDistance(u,p)<=1);
    if(state.round>=raidAt&&!guards.some(atCenter)&&visible.filter(atCenter).length>=2)plan.flank=true;
    let best=1;
    for(const {i,blocked} of plan.route){
      if(blocked)continue;
      const faces=state.mineFaces[i];
      if(guards.some(u=>faces.some(p=>attackDistance(u,p)<=2)))continue;
      const exposed=visible.filter(t=>faces.some(p=>attackDistance(t,p)<=1)).length;
      if(exposed<=best)continue;
      best=exposed;
      plan.target=i;
    }
    if(best<2)return;
    plan.mode='contest';
    plan.pressure=true;
    plan.intercept=true;
    // After the opening, an exposed expansion can draw a second paid
    // responder. No extra income, free deployment, or forced withdrawal.
    // The target lane was already checked above. A guard on a different
    // lane cannot protect this one just by being alive.
    if(state.round>=(storyBattle()?18:5)&&crew.length>=5)plan.profile.escorts=2;
  }
  // Both garrisons are visible. A patrol pacing the first tile in front
  // of the AI berth still counts as a home guard. The player must actually
  // stay docked. Observe three consecutive windows while losing on ore.
  function breakout(){
    if(state.rival||state.matchMode!=='campaign'||!state.campaignDifficulty)return false;
    if(state.garrisonRound===state.round)return !!state.garrisonPush;
    const player=state.captains.filter(u=>u.live&&u.side===0);
    const ours=state.captains.filter(u=>u.live&&u.side===1);
    const trailing=state.corium[1]<state.corium[0]&&player.length>0&&player.every(u=>inHomeBerth(u));
    const atHome=ours.length>0&&ours.every(u=>inHomeBerth(u)||border(state.site[1]).some(p=>attackDistance(u,p)<=1));
    const previous=state.garrisonRound===state.round-1?state.garrisonWait:0;
    state.garrisonRound=state.round;
    state.garrisonWait=trailing&&atHome?previous+1:0;
    state.garrisonPush=trailing&&(!!state.garrisonPush||state.garrisonWait>=3);
    return state.garrisonPush;
  }
  // Watch only deployed elites on public tiles. A miner's lone escort
  // outside the dock does not count as an assault. Stop defending as soon
  // as the landing party leaves, with no persistent lock on a target.
  function defendDock(plan){
    if(!state.missionStats||state.rival||state.matchMode!=='campaign'||!state.campaignDifficulty)return false;
    const {mission}=plan.profile,home=border(state.site[1]);
    const threats=[];
    for(const u of state.captains){
      if(!u.live||u.side!==0||inHomeBerth(u))continue;
      const aim=home.reduce((a,b)=>dist(u,b)<dist(u,a)?b:a);
      const gap=attackDistance(u,aim);
      const firing=mission>1&&!!carrierAim(u,1,u);
      if(gap>2&&!firing)continue;
      threats.push({x:u.x,y:u.y,hp:u.curhp,aim:firing?tilePosition(u):aim,aboard:gap===0,firing});
    }
    const landed=threats.filter(t=>t.aboard||t.firing&&state.carrierHP[1]<state.carrierMaxHP).length;
    // Keep the opening lesson forgiving: two actual landings are needed
    // and the ordinary first deployment time and cap still apply.
    if(mission===1?landed<2:!landed&&threats.length<2)return false;
    plan.dockWatch=threats;
    plan.mode='defend';
    // This changes the cap only. The engine still checks the ordinary
    // hand, funds, free berths and deployment timers before charging.
    if(mission>1){
      const limit=mission===2?2:3;
      const slots=Math.min(limit,threats.length+Number(landed>0));
      plan.profile.escorts=Math.max(plan.profile.escorts,slots);
    }
    return true;
  }
  // A shot at an empty berth is a normal prediction. The attacker can
  // feint, change lanes, or stop short and leave it empty. Occupied berths
  // take priority. Defenders may fire from the dock.
  function coverDock(cp,threats,routes){
    const claimed=new Set(state.captains.filter(u=>u.live&&u.side===cp.side&&u!==cp)
      .map(u=>cellKey(u.route.at(-1)||u)));
    let best=-Infinity,chosen;
    for(const path of routes.values()){
      const at=path.at(-1)||cp;
      if(claimed.has(cellKey(at)))continue;
      for(const t of threats){
        const ready=canReserveAttack(cp,at,t.aim,false);
        const score=(ready?18:0)+(t.firing?16:t.aboard?13:0)-t.hp*.012-path.length*.17-
          attackDistance(at,t.aim)*1.5-(RegionEnvironment.inside(at)?4:0);
        if(score<=best)continue;
        const to=ready?t.aim:canReserveAttack(cp,at,t,false)?{x:t.x,y:t.y}:null;
        best=score;
        chosen={path,attack:to?{kind:'cover',to}:null};
      }
    }
    return chosen;
  }
  function orders(plan){
    const {mission}=plan.profile;
    if(!mission)return plan;
    if(breakout()){
      plan.breakout=true;
      state.pressureStart??=state.round;
      // Give a sortie three rounds to close the gap. If the player remains
      // ahead and docked, threaten the carrier from round 10 onward.
      if(state.round>=state.pressureStart+3&&state.round>=10&&plan.mode!=='defend')plan.mode='raid';
    }else state.pressureStart=null;
    if(defendDock(plan))return plan;
    if(mission===1){
      const home=state.mineSelection[1];
      plan.route.sort((a,b)=>Number(home[b.i])-Number(home[a.i]));
    }
    contestCenter(plan);
    // Do not let the two opening missions reward unattended harvesting.
    if(mission<3){
      const raidAt=mission===1?10:storyBattle()?9:7;
      if(mission===2&&(!storyBattle()||state.round>=6))scoutConvoy(plan,raidAt);
      // A deployed starter prevents the automatic raid. A prolonged
      // losing standoff can still trigger the conditional sortie above.
      const guarded=state.captains.some(u=>u.side===0&&u.live&&(mission===1||!inHomeBerth(u)));
      const standoff=mission===1&&plan.breakout&&plan.mode==='raid';
      if(state.round>=raidAt&&(plan.flank||!guarded||standoff)){
        plan.mode='raid';
        // Allow a second paid sortie four rounds after raids unlock.
        if(state.round>=raidAt+4&&(!storyBattle()||mission!==2))plan.profile.escorts=2;
      }
      return plan;
    }
    const {expand}=schedule(mission);
    if(!plan.pressure&&expand&&state.round>=expand&&nearby(plan))plan.profile.crew=4;
    if(plan.mode!=='contest'||plan.central)return plan;
    // Only public terrain and occupied cells inform the escort objective.
    const {environment:env,round}=state;
    if(env.kind==='none'&&mission===3)plan.target=0;
    if(env.kind==='rockfall'&&round%env.rules.period===0){
      const clear=plan.route.find(lane=>!lane.blocked);
      if(clear)plan.target=clear.i;
    }
    if(env.kind==='vein')plan.target=mission===5&&round%env.rules.period===0?env.next:env.current;
    if(env.kind==='pulse'&&env.warning){
      const safe=plan.route.find(lane=>!lane.blocked&&
        !state.mineFaces[lane.i].some(tile=>RegionEnvironment.inside(tile)));
      if(safe)plan.target=safe.i;
    }
    return plan;
  }
  function forUnit(plan,index){
    if(storyBattle()){
      const m=plan.profile.mission;
      if(plan.freight260&&index>0)return {...plan,mode:'escort',target:null,pressure:false,intercept:false};
      if(m===2)return convoyOrders250(plan,index);
      // Introduce a second front without doubling mine suppression.
      if(m===3&&index>0&&plan.mode==='contest'&&plan.pressure)
        return {...plan,mode:'escort',target:null,pressure:false,intercept:false};
      // A late probe by one scout is possible on an empty approach. Home
      // defence, active central pressure and the finale's clock take priority.
      if(m===4&&index===0&&plan.mode==='contest'&&!plan.pressure&&
        state.round>=12&&state.round%6<2){
        const dock=border(state.site[0]);
        if(!state.captains.some(u=>u.live&&u.side===0&&dock.some(p=>attackDistance(p,u)<=1)))
          return {...plan,mode:'raid'};
      }
    }
    // One independent flanker. Keep the other escort at the mine.
    if(plan.profile.mission!==5||index!==0||plan.mode!=='contest')return plan;
    const since=state.round-regions[state.environment.kind].push;
    return since>=0&&since%6<2?{...plan,mode:'raid'}:plan;
  }
  return {profile,orders,canReroute,forUnit,coverDock};
})();

;// Shared by the BETA and the offline research runner. Read the board only
// after the action window. No clicks, queued orders, names or open hands.
const FieldStudy=(()=>{
  const labels=['채굴 확장','중앙 쟁탈','기지 압박','수송로 호위'];
  const period=n=>n<=5?0:n<=12?1:2;
  function observe(){
    if(!state||state.matchMode!=='campaign'||state.observedRound===state.round)return;
    state.observedRound=state.round;
    const records=state.patterns??=Array.from({length:2},()=>Array.from({length:3},()=>[0,0,0,0]));
    if(state.tacticalStats)state.tacticalStats.patterns=records;
    for(const side of [0,1]){
      const row=records[side][period(state.round)];
      const elites=state.captains.filter(c=>c.live&&c.side===side),crew=activeTroops(side);
      const targets=border(state.site[1-side]);
      const near=(unit,points,n)=>points.some(t=>dist(unit,t)<=n);
      if(crew.length>3||!elites.length)row[0]++;
      for(const u of elites){
        if(near(u,targets,2))row[2]++;
        else if(near(u,state.mineFaces[0],1))row[1]++;
        else if(near(u,crew,1)||near(u,border(state.site[side]),1))row[3]++;
        else row[1]++;
      }
    }
  }
  const begin=commandStart,finish=end;
  commandStart=function(...a){observe();return begin(...a)};
  end=function(...a){observe();return finish(...a)};
  // Only the explicitly launched repeatable mode opts into these profiles.
  const original=campaignProfile,assess=assessCampaign;
  campaignProfile=function(){
    if(!state.rival)return original();
    const tactic=state.rival.picks[period(state.round)];
    const ref=campaignProfiles[3];
    return {...ref,crew:[8,5,4,6][tactic],escorts:[1,2,2,2][tactic],review:1};
  };
  assessCampaign=function(){
    const plan=assess();
    if(!state.rival)return plan;
    const choice=state.rival.picks[period(state.round)];
    if(plan.mode==='defend'||plan.mode==='bank')return plan;
    if(choice===0){
      plan.mode=state.corium[1]>=CFG.goal*.55?'bank':'gather';
    }else if(choice===1){
      plan.mode='contest';plan.target=0;
      plan.route.sort((a,b)=>Number(!b.blocked&&b.i===0)-Number(!a.blocked&&a.i===0));
    }else if(choice===2){
      plan.mode=state.round>=3?'raid':'contest';
    }else{
      plan.mode=state.round%3===0?'defend':'gather';
      plan.route.sort((a,b)=>Number(a.blocked)-Number(b.blocked)||a.risk-b.risk||a.distance-b.distance);
    }
    return plan;
  };
  function schedule(policy,last,random=Math.random){
    // Sample the learned distribution with an exploration floor. Discourage
    // identical openings without discarding the learned signal.
    const picks=[];
    for(const weights of policy.weights){
      const w=weights.map((v,i)=>(.04+v)*(i===last&&picks.length===0?.25:1));
      let t=random()*w.reduce((a,b)=>a+b,0);
      const idx=w.findIndex(n=>(t-=n)<=0);
      picks.push(idx<0?3:idx);
    }
    return {picks,source:policy.source,revision:policy.revision};
  }
  return {labels,schedule,period};
})();

;
// Executed in both the packaged battle and the simulation worker.
// The charge is a property of a side in a single match, never a roster stat.
const CaptainOrders=(()=>{
  const unlock=11, flight=2, reign=3;
  function steelwingRate(economy=globalThis.CORIUM_RELEASE?.economy){
    const rate=economy?.tactics?.steelwing??globalThis.CORIUM_RELEASE?.economy?.tactics?.steelwing??1;
    return Math.max(0,Math.min(1,rate));
  }
  const specials={
    union:{name:'스틸윙',icon:'skill-union',get text(){return '지정한 V자 3칸에 2초 뒤 폭격이 떨어집니다. 폭격 순간 그 칸에 있는 아군과 적군은 각각 현재 체력의 '+Math.round(steelwingRate()*100)+'%를 잃습니다'}},
    black_comet:{name:'깡통따기',icon:'skill-black_comet',text:'상대가 보유한 코리움의 25%를 없앤다. 사라진 코리움은 가져올 수 없다.'},
    astra:{name:'레보카 옴네르',icon:'skill-astra',text:'적군의 명령을 끊고 전원을 캐리어로 돌려보낸다. 엘리트는 체력을 유지하고 다음 라운드부터 기본 비용으로 다시 출격한다.'},
    monarch:{name:'M00.EXE',icon:'skill-monarch',text:'사용 라운드를 포함해 3라운드 동안 캡틴의 체력과 기본 공격력, 기본 방어력이 각각 200% 증가한다.'}
  };
  function init(){
    state.commanders=state.squadIds.map(ids=>({id:ids[0],spent:false,until:0,returns:{},castRound:null}));
    state.wings=[];state.ultimateCues=[];
  }
  function owner(u){
    const record=state?.commanders?.[u?.side];
    return u?.id&&record?.id===u.id&&u.faction===state.teams[u.side]?record:null;
  }
  function available(u){
  if(waitingForCommand(u))return false;
    const r=owner(u);
    return !!(r&&u.live&&state.captains.includes(u)&&!r.spent&&state.round>=unlock&&
      canManageField()&&state.winner===null&&(state.phase==='action'||!state.ready[u.side]));
  }
  function remaining(u){
    return u?.ascended?Math.max(0,(owner(u)?.until||0)-state.round):0;
  }
  function transform(u,on){
    if(!u.live||!!u.ascended===on)return;
    const factor=on?3:1/3;
    u.hp=Math.round(u.hp*factor);
    u.curhp=Math.min(u.hp,u.curhp*factor);
    u.displayhp=Math.min(u.hp,u.displayhp*factor);
    u.modifiers=(u.modifiers||[]).filter(m=>m.source!=='M00.EXE');
    if(on)for(const stat of ['atk','defense'])u.modifiers.push({source:'M00.EXE',stat,relative:2});
    u.ascended=on;
  }
  function deployed(u){
    const r=state.commanders?.[u.side];
    if(!r)return;
    if(owner(u))r.deployed=true;
    const stored=r.returns[u.id];
    if(stored){
      u.curhp=u.displayhp=Math.min(u.hp,stored.hp);
      delete r.returns[u.id];
    }
    if(owner(u)?.until>state.round)transform(u,true);
  }
  function newRound(){
    for(const u of state.captains){
      u.ultimatePlan=null;
      if(u.ascended&&!remaining(u))transform(u,false);
    }
  }
  // The point faces away from the launching carrier. At a boundary turn the
  // formation inward without shrinking it or translating the selected point.
  function wing(side,p){
    if(!p||![p.x,p.y].every(v=>Number.isInteger(v)&&v>=0&&v<fieldSize()))return null;
    for(let turn=0;turn<4;turn++){
      const [dx,dy]=[[0,1],[1,0],[0,-1],[-1,0]][(state.site[side]+turn)%4];
      const tiles=[{x:p.x,y:p.y},...[-1,1].map(n=>({x:p.x+dx+n*dy,y:p.y+dy-n*dx}))];
      if(tiles.every(t=>t.x>=0&&t.x<fieldSize()&&t.y>=0&&t.y<fieldSize()))return tiles;
    }
    return null;
  }
  function cue(u,detail,tiles=[]){
    const rival=u.faction==='black_comet'?state.captains.find(v=>v.live&&v.side!==u.side):null;
    state.ultimateCues.push({at:state.elapsed,side:u.side,faction:u.faction,detail,tiles,x:u.x,y:u.y,
      owner:u.id,caster:u.deployment,bank:rival?{x:rival.x,y:rival.y}:null});
    audio('ultimate/'+u.faction,u);
    // The extra beat is positional and runs on the pausable game clock.
    if(typeof queueMotionCue==='function'&&state.motionCues){
      const [delay,tag]=({union:[1.12,'flyby'],black_comet:[.37,'crush'],astra:[.58,'gate'],monarch:[.495,'lock']})[u.faction];
      const point=u.faction==='union'?tiles[0]:u.faction==='black_comet'?rival:u;
      queueMotionCue(delay,'ultimate/'+tag,{x:point?.x??u.x,y:point?.y??u.y},u.side);
    }
  }
  function recall(side){
    const victims=state.captains.filter(v=>v.live&&v.side===side);
    const crew=activeTroops(side);
    const points=[...victims,...crew].map(({x,y})=>({x,y}));
    for(const u of victims){
      // Return to reserve, preserving the original deployed HP fraction and
      // cooldowns. Do not trigger death, loot or voluntary withdrawal rewards.
      const r=state.commanders[side];
      r.returns[u.id]={hp:u.curhp/(u.ascended?3:1)};
      state.redeployRound[side][u.id]=state.round+1;
      const hand=side?state.enemyHand:state.hand,lib=side?state.enemyLibrary:state.library;
      if(hand.length>=3)lib.unshift(hand.shift());
      hand.push(u.id);
      Object.assign(u,{live:false,recalledAt:state.elapsed,removedAt:state.elapsed,boardAt:state.elapsed,route:[],order:null,
        commands:[],mode:null,windup:null,moving:false,ultimatePlan:null,skillTargets:{},exchangeLeader:null});
      state.boarders.push(u);
    }
    state.castQueue=state.castQueue.filter(r=>r.unit?.side!==side&&!victims.includes(r.target)&&!crew.includes(r.target));
    if(typeof hidePanels==='function'&&typeof selection!=='undefined'&&victims.includes(selection))hidePanels();
    state.formationDirty=true;state.hatchAt[side]=state.elapsed;
    const docks=border(state.site[side]);
    for(const [i,t] of crew.entries()){
      const {x,y}=docks[i%docks.length];
      Object.assign(t,{x,y,ix:x,iy:y,mode:t.carry?'back':'to',progress:0,move:0,hit:0,face:null,
        stepAt:null,workRate:0,returnedRound:state.round,strike:null});
      delete t.chippedAt;
    }
    return points.map((m,j)=>({...m,to:{x:docks[j%docks.length].x,y:docks[j%docks.length].y}}));
  }
  function issue(u,p){
    if(!available(u))return false;
  if(state?.matchMode==='friend')return u.ultimatePlan?FriendField.order(u,'cancel',{key:'ultimate'}):(!p||wing(u.side,p))&&FriendField.order(u,'ultimate',p?{target:tilePosition(p)}:{});
    if(state.phase==='command'&&u.ultimatePlan){u.ultimatePlan=null;return true}
    const tiles=u.faction==='union'?wing(u.side,p):[];
    if(!tiles)return false;
    if(state.phase==='command')u.ultimatePlan={tiles};
    else apply(u,tiles);
    return true;
  }
  function apply(u,tiles){
    const r=owner(u),enemy=1-u.side;
    u.ultimatePlan=null;r.spent=true;r.castRound=state.round;
    switch(u.faction){
      case 'union':
        const eta=CoriumEnergy.enabled()?Math.min(flight,Math.max(0,CFG.action-state.time)):flight;
        state.wings.push({source:u,tiles,at:state.elapsed+eta});
        if(!CoriumEnergy.enabled())state.actionDeadline=Math.max(state.actionDeadline||0,state.time+flight+BATTLE_STEP);
        cue(u,eta<flight?'긴급 폭격':'2초 후 폭격',tiles);break;
      case 'black_comet':{
        const loss=Math.floor(state.corium[enemy]*.25);
        state.corium[enemy]-=loss;
        r.destroyed=loss;
        cue(u,(enemy?'적 ':'아군 ')+'코리움 −'+loss);break;
      }
      case 'astra':{
        const points=recall(enemy);cue(u,points.length+'기 강제 귀환',points);break;
      }
      case 'monarch':
        r.until=state.round+reign;transform(u,true);cue(u,'3라운드 강화');break;
    }
  }
  function targets(){return [...state.captains.filter(v=>v.live),...state.troops.filter(t=>t.hp>0)]}
  function impact({source,tiles}){
    const rate=steelwingRate(state.economy);
    const hits=targets().filter(t=>tiles.some(p=>p.x===t.x&&p.y===t.y)).map(target=>({
      source,target,steelwing:true,steelwingRate:rate,damage:(target.id?target.curhp:target.hp)*rate
    }));
    if(hits.length)settleHits(hits);
    for(const p of tiles)vfx('hit',p.x,p.y,source.side);
    audio('ultimate/impact',tiles[0]);
  }
  function tick(){
    if(!state.wings)return;
    for(const strike of state.wings)if(state.elapsed+1e-8>=strike.at)impact(strike);
    if(state.wings.length)state.wings=state.wings.filter(a=>a.at>state.elapsed+1e-8);
    if(state.ultimateCues.length)state.ultimateCues=state.ultimateCues.filter(a=>state.elapsed-a.at<2.8);
  }
  function decide(u){
    const foe=1-u.side;
    if(u.faction==='union'){
      const units=targets();let score=0,tiles=null;
      for(let y=0;y<fieldSize();y++)for(let x=0;x<fieldSize();x++){
        const cells=wing(u.side,{x,y});if(!cells)continue;
        let sum=0;
        for(const t of units)if(cells.some(p=>p.x===t.x&&p.y===t.y))
          sum+=(t.side===foe?1:-2)*(t.id?5:t.carry?1:.5);
        if(sum>score){score=sum;tiles=cells}
      }
      return score>=2||score>0&&state.round>=20?tiles:null;
    }
    if(u.faction==='black_comet')return state.corium[foe]>=CFG.goal*.45||state.round>=20&&state.corium[foe]>=4?[]:null;
    if(u.faction==='astra')return state.captains.some(v=>v.side===foe&&v.live&&!inHomeBerth(v))?[]:null;
    return [];
  }
  // Both sides commit from one snapshot. A simultaneous recall cannot silently
  // consume a charge that had already been launched by the other commander.
  function begin(){
    if(!state.commanders||state.round<unlock)return;
    const actions=[];
    for(const u of state.captains){
      if(!available(u))continue;
      const tiles=u.ultimatePlan?.tiles??(state.skillSides?.includes(u.side)?decide(u):null);
      if(tiles)actions.push({u,tiles});
    }
    actions.sort((a,b)=>Number(a.u.faction==='astra')-Number(b.u.faction==='astra'));
    for(const {u,tiles} of actions)apply(u,tiles);
  }
  return {specials,steelwingRate,unlock,init,owner,available,remaining,deployed,newRound,wing,issue,begin,tick};
})();
