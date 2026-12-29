// This file runs within the offline rules closure. Wire types are the public
// Unity Contracts.cs types. The game state and live target references stay here.
const factions=Object.freeze(Object.keys(SQUAD_STARTERS));
const emptyTime=-100;
const fieldSignals=[],aidStrokes=new WeakSet();
let seq=0;
function emitField(kind,a,target,side=a.side){
  if(!state||!a||!Number.isFinite(a.x)||!Number.isFinite(a.y))return;
  if(fieldSignals.length>=96)fieldSignals.shift();
  fieldSignals.push({seq:++seq,at:state.elapsed,kind,side,x:a.x,y:a.y,
    tx:target?.x??a.x,ty:target?.y??a.y,role:a.role||'carrier',tier:a.tier||1,
    elite:!!a.id,serial:a.id?a.deployment:a.serial??-1});
}
let shuffleRandom;
const cells=values=>values.map(p=>Array.isArray(p)?{x:p[0],y:p[1]}:{x:p.x,y:p.y});
const roleRuntime=TrooperCorps.roles;
const roster=UNITS.map(u=>({
  id:u.id,name:u.name,faction:u.faction,role:u.role,hp:u.hp,atk:Math.round(u.atk),defense:Math.round((u.defense||0)*100),cost:u.cost,rng:u.rng,mov:u.mov,
  skills:FieldAbilities.activeList(u).filter(s=>s.id===EnergyRoster.skill(u)).map(s=>s.name||s.id)
}));
const lobby=JSON.stringify({units:roster,factions,goal:CFG.goal,
  starters:factions.map(faction=>({faction,ids:SQUAD_STARTERS[faction]}))});
function Lobby(){return lobby}
function parseObject(value){
  if(typeof value!=='string'||!value.length)return null;
  try{
    const decoded=JSON.parse(value);
    return decoded&&typeof decoded==='object'&&!Array.isArray(decoded)?decoded:null;
  }catch{return null}
}
function validDeck(ids,faction){
  return Array.isArray(ids)&&ids.length===DECK_SIZE&&new Set(ids).size===DECK_SIZE&&
    ids.every(id=>typeof id==='string'&&unitById(id)?.faction===faction);
}
function Start(configJson){
  const config=parseObject(configJson)||{};
  stage=Number.isInteger(config.stage)&&config.stage>0&&config.stage<=SEASON_COUNT?config.stage:1;
  prefFaction=factions.includes(config.faction)?config.faction:factions[0];
  const enemy=factions.includes(config.enemy)?config.enemy:campaignFaction(stage);
  const seed=Number.isSafeInteger(config.seed)?config.seed>>>0:2000;
  deck=(validDeck(config.squad,prefFaction)?config.squad:SQUAD_STARTERS[prefFaction]).slice();
  const opposition=missionDecks[enemy][stage-1].split(' ');
  if(!validDeck(opposition,enemy))throw Error('Inconsistent campaign roster');
  Math.random=seeded(seed);
  shuffleRandom=seeded(seed+3);
  start({mode:'campaign',campaignDifficulty:true,campaignMission:true,
    teams:[prefFaction,enemy],skillSides:[1],enemyDeck:opposition,environmentSeed:seed,
    deckRandom:[seeded(seed+1),seeded(seed+2)]});
  if(!state?.corps||state.boardSize!==10)throw Error('Unavailable campaign rules');
  return Snapshot();
}
function Tick(seconds){
  if(!state||!Number.isFinite(seconds)||seconds<=0||state.winner!==null)return;
  frameRemainder+=seconds;
  while(frameRemainder+1e-9>=BATTLE_STEP&&state.winner===null){
    frameRemainder=Math.max(0,frameRemainder-BATTLE_STEP);
    tick(BATTLE_STEP);
  }
  if(state.winner!==null)frameRemainder=0;
}

function inBounds(x,y){
  return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<fieldSize()&&y>=0&&y<fieldSize();
}
function boardingCell(side){
  const center=(fieldSize()-1)/2;
  const distance=p=>Math.abs(p.x-center)+Math.abs(p.y-center);
  return border(state.site[side]).filter(p=>deploymentCell(side,p)).sort((a,b)=>distance(a)-distance(b))[0];
}
function sail(side,site){
  if(!canPlanCarrier())return false;
  const keep=state.events.filter(e=>e.type!=='carrier'||e.side!==side);
  if(site===null){
    if(keep.length===state.events.length)return false;
  }else{
    if(!Number.isInteger(site)||site<0||site>3||state.site.includes(site)||Math.abs(site-state.site[side])%2!==1)return false;
    keep.push({type:'carrier',side,site});
  }
  state.events=keep;
  for(const u of state.captains)if(u.live&&u.side===side)reviewBerthOrders(u);
  return true;
}
function Order(commandJson){
  const op=parseObject(commandJson);
  if(!op||!state||!canManageField()||state.winner!==null||
     op.round!=null&&op.round!==state.round||op.phase&&op.phase!==state.phase)return false;
  const side=0,planning=state.phase==='command';
  if(op.type==='ready'){
    if(!canToggleReady())return false;
    state.ready[side]=!state.ready[side];
    return true;
  }
  if(planning&&state.ready[side])return false;
  const {x=-1,y=-1}=op.target??op;
  const point=inBounds(x,y)?{x,y}:null;
  switch(op.type){
    case 'shuffle':
      if(!planning||op.drawCount!=null&&op.drawCount!==state.handExchanges[side])return false;
      return swapFullHand(side,shuffleRandom);
    case 'corps':
      if(!roleRuntime.includes(op.role)||!['buy','cap','tier','target','recall'].includes(op.action))return false;
      return TrooperCorps.apply(side,op.role,op.action,op.index,op.on);
    case 'deploy':{
      if(!state.hand.includes(op.id))return false;
      const berth=x===-1&&y===-1?boardingCell(side):point;
      return !!berth&&deployElite(side,op.id,berth);
    }
    case 'sail':return Number.isInteger(op.index)&&sail(side,op.index);
    case 'cancel':if(op.key==='sail')return sail(side,null);break;
  }
  const u=state.captains.find(t=>t.side===side&&t.live&&t.id===op.id);
  if(!u||waitingForCommand(u)||op.deployment!=null&&u.deployment!==op.deployment)return false;
  if(op.type==='skill'&&!['evade','C09','pursue','ultimate'].includes(op.skill))return false;
  const command=op.type==='skill'?(op.skill==='C09'?'evade':op.skill):op.type;
  switch(command){
    case 'evade':return state.phase==='action'&&FieldAbilities.playerSkill(side,u,null,'C09');
    case 'pursue':return state.phase==='action'&&pursue786(u);
    case 'ultimate':return CaptainOrders.issue(u,point);
    case 'move':return !!point&&planMove(u,point);
    case 'attack':return !!point&&planAttack(u,point,foeAt(u,point));
    case 'hull':return planHullAttack(u);
    case 'guard':return planGuard(u);
    case 'withdraw':return !op.queued&&canWithdraw(u)?withdrawElite(side,u):planWithdraw(u);
    case 'cancel':
      if(!planning)return false;
      if(op.key==='ultimate'&&u.ultimatePlan)return CaptainOrders.issue(u);
      if(!u.commands?.includes(op.key))return false;
      cancelCommand(u,op.key);return true;
    default:return false;
  }
}

function abilities(u){
  const options=[];
  if(!u.live||u.side!==0||state.winner!==null||waitingForCommand(u))return options;
  if(state.phase==='action'){
    const status=FieldAbilities.status(u,'C09');
    // Preview legality only. Choosing an actual evasion tile can consume
    // match RNG when every exit is exposed, so never do that in a snapshot.
    const dodge=status.name==='READY'&&SeasonActives.evasionCells(u).some(p=>FieldAbilities.valid(0,u,p,'C09'));
    options.push({id:'evade',label:'긴급 회피',cooldown:dodge?0:status.remaining||-1,immediate:true});
    options.push({id:'pursue',label:'추격',cooldown:canPursue786(u)?0:pursuitLeft786(u)||-1,immediate:true});
  }
  const owner=CaptainOrders.owner(u);
  if(owner){
    const cooldown=CaptainOrders.available(u)?0:owner.spent?-1:Math.max(0,CaptainOrders.unlock-state.round)||-1;
    options.push({id:'ultimate',label:CaptainOrders.specials[u.faction].name,cooldown,
      immediate:u.faction!=='union'||!!u.ultimatePlan});
  }
  return options;
}

function home(side,time){
  const site=state.site[side],n=fieldSize(),mid=(n-1)/2;
  let x=site===1?n:site===3?-1:mid,y=site===0?n:site===2?-1:mid;
  // Follow the original 1.2 s departure clock. The bowed corner path keeps
  // the ship outside the board instead of cutting through occupied cells.
  const leg=state.voyages[side];
  if(leg&&time-leg.at<carrierTransitSeconds){
    const t=Math.max(0,Math.min(1,((time-leg.at)/carrierTransitSeconds-.09)/.82));
    const angle=(leg.from+leg.delta*t*t*t*(10+t*(-15+6*t)))*Math.PI/2;
    const a=Math.sin(angle),b=Math.cos(angle);
    const radius=(mid+1)/(a**8+b**8)**.125;
    x=mid+radius*a;y=mid+radius*b;
  }
  return {faction:state.teams[side],site,hp:state.carrierHP[side],maxhp:state.carrierMaxHP,
    berth:state.events.find(e=>e.type==='carrier'&&e.side===side)?.site??-1,
    ore:state.corium[side],ready:state.ready[side],x,y};
}
function report(role){
  const {label,tier,level,cap,cost,tierCost,capCost,count,repairing,returnable,hp,atk,range,targets,assigned}=TrooperCorps.info(0,role);
  return {role,label,tier,level,cap,cost,tierCost:tierCost??-1,capCost:capCost??-1,count,repairing,returnable,hp,atk,range,targets,assigned};
}
function actor(u,time,death=null){
  const elite=!!u.id;
  const waiting=elite&&!!u.live&&!death&&waitingForCommand(u);
  const p=death||CombatArt.position(u,time);
  const impact=u.impact?.at??emptyTime;
  const soldiers=u.members||[];
  const mine=u.mode==='mining'&&state.mines[u.mine];
  const strike=soldiers.reduce((best,m)=>m.strike&&(m.strike.at>(best?.at??emptyTime))?m.strike:best,u.strike);
  const cast=elite&&state.castQueue.find(q=>q.unit===u);
  const castSpan=cast?FieldAbilities.skillFor(u,cast.id)?.castTime||0:0;
  const release=elite&&state.skillCues?.slice().reverse().find(c=>c?.side===u.side&&
    c.phase==='release'&&c.caster===u.deployment&&c.at<=time&&time-c.at<.65);
  const forced=!!(elite&&u.locomotion?.at!==u.stepAt&&Number.isFinite(u.stepAt)&&time>=u.stepAt&&
    time-u.stepAt<(u.stepDuration||0)+.18&&state.skillCues?.some(c=>c?.at===u.stepAt&&
      c.phase==='release'&&c.side!==u.side&&(c.effect==='pull'||c.effect==='push')&&
      c.arrival?.x===u.x&&c.arrival?.y===u.y&&(c.displaced===u.deployment||
      c.displaced===undefined&&c.x===u.sx&&c.y===u.sy)));
  const wind=u.windup;
  const winding=wind&&wind.at<=time&&time-wind.at<(wind.duration??.18)+.05&&wind.at>=(strike?.at??emptyTime);
  const target=(winding&&wind)||strike||u.order?.to||{};
  const tx=mine?mine[0]:target.tx??target.x??u.x;
  const ty=mine?mine[1]:target.ty??target.y??u.y;
  const at=strike?.at??emptyTime;
  const faceShot=time-at<.5;
  const prevX=elite?u.sx:u.ix,prevY=elite?u.sy:u.iy;
  const aim=winding||faceShot||mine||(!p.moving&&at>=(u.stepAt??0));
  const dx=aim?tx-p.x:u.x-(prevX??u.x),dy=aim?ty-p.y:u.y-(prevY??u.y);
  const heading=dx||dy?Math.atan2(dx,dy)*180/Math.PI:[180,-90,0,90][state.site[u.side]];
  const mode=death?'death':u.boardAt!=null?'retreat':elite?u.order?.kind||currentCommand(u)||'idle':u.mode;
  let motion='idle',motionAt=emptyTime;
  const play=(name,start,duration)=>{
    if(start!=null&&time-start<duration&&time+1e-6>=start&&start>=motionAt){motion=name;motionAt=start}
  };
  if(mine)play('mine',state.elapsed-u.progress,Infinity);
  else if(u.mode==='repair')play('repair',u.healedAt??u.stepAt,Infinity);
  else if(u.order?.kind==='guard')play('guard',Math.max(0,time-state.time),Infinity);
  if(p.moving)play(u.carry?'haul':'walk',u.stepAt,Infinity);
  if(elite){
    play('deploy',u.entryAt,.65);
    play('heal',u.healedAt,.4);
    if(cast)play('cast',Math.max(0,cast.at-castSpan),Infinity);
    play('skill',u.energyPulse?.at,.5);
    if(release)play(release.effect==='evade'?'dodge':'skill',release.at,release.effect==='evade'?.36:.62);
    const special=state.ultimateCues.find(beat=>beat.caster===u.deployment);
    if(special)play('skill',special.at,.95);
    play('dodge',u.evadedAt,.48);
  }
  play(strike?.result==='predicted'?'critical':'attack',at,.38);
  play('hit',impact,.22);
  play('retreat',u.boardAt,1.04);
  play('death',death?.at,1.2);
  return {side:u.side,serial:elite?u.deployment:u.serial,tier:elite?1:u.tier,
    skillId:cast?.id||release?.id||(time-u.energyPulse?.at<.65?u.energyPulse?.id:'')||'',castSpan,
    forced,impactResult:u.impact?.result||'',sourceX:u.impact?.sx??p.x,sourceY:u.impact?.sy??p.y,
    windupAt:wind?.at??emptyTime,windupSpan:wind?.duration??0,
    id:u.id||'',waiting,role:u.role,faction:state.teams[u.side],mode,motion,motionAt,hp:death?0:elite?u.curhp:u.hp,
    maxhp:elite?u.hp:u.maxhp,x:p.x,y:p.y,cx:u.x,cy:u.y,heading,carry:u.carry||0,
    moving:!!p.moving,step:p.travel??0,attackAt:at,hitAt:impact,deathAt:death?.at??emptyTime,tx,ty,
    commands:elite&&u.live&&!waiting?[...(u.commands||[]),...(u.ultimatePlan?['ultimate']:[])]:[],
    atk:elite?Math.round(FieldAbilities.stat(u,'atk')):0,defense:elite?Math.round(FieldAbilities.stat(u,'defense')*100):0,
    mov:elite?Math.floor(FieldAbilities.stat(u,'mov')):0,rng:elite?Math.floor(FieldAbilities.stat(u,'rng')):0,
    energy:elite?Math.round(u.energy||0):0,
    skills:elite?abilities(u):[],
    members:soldiers.map(m=>({index:m.index,hp:m.hp,maxhp:m.maxhp,progress:m.progress,
      healing:!!m.strike&&aidStrokes.has(m.strike),melee:!!m.strike?.melee,attackAt:m.strike?.at??emptyTime,hitAt:m.impact?.at??emptyTime,deathAt:m.fellAt??emptyTime,
      chipAt:m.chippedAt??emptyTime,tx:mine?tx:m.strike?.tx??tx,ty:mine?ty:m.strike?.ty??ty}))};
}
function Snapshot(){
  if(!state)return '{}';
  const time=Math.round((state.elapsed+frameRemainder)*1e6)/1e6;
  const actors=[];
  for(const u of state.captains)if(u.live)actors.push(actor(u,time));
  for(const u of state.troops)if(u.hp>0)actors.push(actor(u,time));
  for(const u of state.boarders)if(time-u.boardAt<1.04)actors.push(actor(u,time));
  for(const body of state.fallen){
    const u=fallenActors.get(body);
    if(u&&time-body.at<1.2)actors.push(actor(u,time,body));
  }
  return JSON.stringify({stage:state.stageId,round:state.round,goal:CFG.goal,winner:state.winner??-1,
    time,clock:state.elapsed,signals:fieldSignals.filter(e=>e.at>=state.elapsed-.36),left:Math.max(0,state.left),phase:state.phase,reason:state.endReason||'',
    mines:cells(state.mines),obstacles:cells(state.obstacles),workFaces:cells(state.mineFaces.flat()),
    houses:[home(0,time),home(1,time)],corps:roleRuntime.map(report),actors,hand:state.hand,exchangeCost:handPrice(0),canExchange:handEligible(0)});
}
// Ask the actual command planner, without applying an order or advancing its RNG.
function Preview(id){
  const u=state?.captains.find(x=>x.side===0&&x.live&&x.id===id);
  if(!u||!canPlan(u))return '{"move":[],"attack":[],"path":[]}';
  const move=[...movementRoutes(u).values()].filter(route=>route.length).map(route=>route.at(-1));
  const p=attackPreview(u);
  const attack=[...p.cells,...p.rocks].filter(tile=>canReserveAttack(u,p.origin,tile,!!RegionEnvironment.rockAt(tile)));
  const path=u.order?.kind==='attack'&&u.order.to?[u.order.to]:u.route||[];
  return JSON.stringify({move:cells(move),attack:cells(attack),path:cells(path)});
}
return {Start,Tick,Order,Snapshot,Lobby,Preview};
