// Server only. The caller supplies the local build's campaign-study.js, never
// source or code from a player. One compiled factory, separate state per room.
import {editing} from '../command/targeting.mjs';

function one(s,anchor,next){
  const i=s.indexOf(anchor);
  if(i<0||i!==s.lastIndexOf(anchor))throw Error('Unexpected friendly engine adapter anchor '+anchor.slice(0,70));
  return s.slice(0,i)+next+s.slice(i+anchor.length);
}
let cached;
function program(source){
  if(cached&&cached.source===source)return cached;
  if(typeof source!=='string'||!source.length)throw Error('Missing packaged battle engine');
  // The opening doctrine is shared by both human seats.
  // The study worker does not load the player's drag-to-retarget extension.
  // Reuse it here, validating both reservations from their actual owner.
  let code=editing(source,one);
  code=one(code,"!['campaign','arena'].includes(state.matchMode)","!['campaign','arena','friend'].includes(state.matchMode)");
  code=one(code,"u.side!==0||!canPlan(u)||!canAim(0,u,target,id,true)",
    "(u.side!==0&&state.matchMode!=='friend')||!canPlan(u)||!canAim(u.side,u,target,id,true)");
  const build=new Function('self','globalThis','Math','setTimeout','clearTimeout',
    code+'\n;return {roster:UNITS,size:DECK_SIZE,launch:'+launchRoom.toString()+'};');
  const instance=()=>build({}, {}, Object.create(Math),()=>{},()=>{});
  const {roster,size}=instance();
  cached={source,size,byId:new Map(roster.map(u=>[u.id,u.faction])),instance};
  return cached;
}

export function isValidSquad(source,player){
  const {byId,size}=program(source);
  const a=player?.squad;
  if(!Array.isArray(a)||a.length!==size||typeof player.faction!=='string')return false;
  const ids=new Set();
  for(const u of a){
    if(!u||byId.get(u.id)!==player.faction||!Number.isInteger(u.level)||u.level<1||u.level>30)return false;
    ids.add(u.id);
  }
  return ids.size===size&&ids.has(player.captain===undefined?a[0].id:player.captain);
}

export function createEngine({source,stage,seed,players}){
  if(!Number.isInteger(stage)||stage<1||stage>20||!Number.isSafeInteger(seed)||
     !Array.isArray(players)||players.length!==2||!isValidSquad(source,players[0])||!isValidSquad(source,players[1]))
    throw Error('Invalid friendly match settings');
  return program(source).instance().launch(stage,seed,players);
}

// This function runs in the lexical scope of the packaged worker. No player
// objects are ever passed directly to battle operations or kept in its state.
function launchRoom(mapId,seed,players){
  mute=true;
  stage=mapId;
  Math.random=seeded(seed);
  const teams=players.map(p=>p.faction);
  const squads=players.map(p=>{
    const ids=p.squad.map(u=>u.id),lead=p.captain??ids[0];
    return [lead,...ids.filter(id=>id!==lead)];
  });
  // Both wire rules describe token presentation only. Each seat fights with
  // a separate copy of the roster stats, regardless of account progression.
  const eliteStats=squads.map(ids=>Object.fromEntries(ids.map(id=>[id,{...unitById(id),promoted:false}])));
  prefFaction=teams[0];
  deck=squads[0].slice();
  const launch=typeof startBase==='function'?startBase:start;
  launch({mode:'friend',campaignDifficulty:false,skillSides:[],teams,eliteStats,enemyDeck:squads[1],
    environmentSeed:seed>>>0,deckRandom:[seeded(seed+1),seeded(seed+2)]});
  if(!state||state.matchMode!=='friend')throw Error('Friend battle unavailable');
  const random=[seeded(seed+3),seeded(seed+4)];
  const cell=p=>Number.isInteger(p?.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<(state.boardSize||8)&&p.y<(state.boardSize||8)
    ?{x:p.x,y:p.y}:null;
  const find=(side,id)=>state.captains.find(u=>u.live&&u.side===side&&u.id===id);

  // Preserve simultaneous orders. Neither the response nor the public ship
  // position can tell a player where the other ship intends to sail.
  const begin=phaseAction;
  phaseAction=function(){
    const legs=state.events.filter(e=>e.type==='carrier');
    if(legs.length===2&&legs[0].site===legs[1].site){
      state.events=state.events.filter(e=>e.type!=='carrier');
      for(const u of state.captains)if(u.live)reviewBerthOrders(u);
      state.friendSailConflict=state.round;
    }
    return begin();
  };
  function sail(side,site){
    // Legacy fixtures only support queued voyages. Live action decisions must
    // be accepted synchronously against the current, authoritative docks.
    if(state.phase==='action')return typeof sailDuringAction==='function'&&sailDuringAction(side,site);
    if(typeof sailDuringAction==='function'&&!canPlanCarrier(side))return false;
    if(state.phase!=='command')return false;
    const keep=state.events.filter(e=>e.type!=='carrier'||e.side!==side);
    if(site==null){
      if(keep.length===state.events.length)return false;
    }else{
      if(!Number.isInteger(site)||site<0||site>3||state.site.includes(site)||Math.abs(site-state.site[side])!==1&&Math.abs(site-state.site[side])!==3)return false;
      keep.push({type:'carrier',side,site});
    }
    state.events=keep;
    for(const u of state.captains)if(u.live&&u.side===side)reviewBerthOrders(u);
    return true;
  }
  function identify(t){
    if(!t||t.side!==0&&t.side!==1)return null;
    if(t.id!=null&&t.serial!=null)return null;
    if(typeof t.id==='string')return find(t.side,t.id);
    if(Number.isInteger(t.serial))return state.troops.find(v=>v.side===t.side&&v.serial===t.serial&&v.hp>0);
    return null;
  }
  function act(side,op){
    if(side!==0&&side!==1||!op||typeof op.type!=='string'||!canManageField()||state.winner!==null||
      op.round!==undefined&&op.round!==state.round||op.phase!==undefined&&op.phase!==state.phase)return false;
    const command=state.phase==='command';
    // A battle vote belongs to this authenticated seat. Only the current
    // worker can commit the phase and decide whether a cancellation is legal.
    if(op.type==='ready')return command&&typeof readySide==='function'&&readySide(side,op.cancel);
    if(command&&state.ready[side])return false;
    const point=cell(op.target??op);
    switch(op.type){
      case 'shuffle':
        // Two taps on the free button must not silently buy a paid redraw.
        if(op.drawCount!==undefined&&op.drawCount!==state.handExchanges[side])return false;
        return swapFullHand(side,random[side]);
      case 'corps':{
        if(!state.corps||typeof TrooperCorps==='undefined'||
           !TrooperCorps.roles.includes(op.role)||
           !['target','buy','cap','tier','recall'].includes(op.action))return false;
        return TrooperCorps.apply(side,op.role,op.action,op.index,op.on);
      }
      case 'squad':
        if(!state.corps||typeof TrooperCorps==='undefined'||!TrooperCorps.applySquad||
           op.side!==undefined||op.target!==undefined||op.id!==undefined)return false;
        return TrooperCorps.applySquad(side,op.serial,op.index);
      case 'trooper':return !state.corps&&produceTrooper(side);
      case 'mine':{
        if(state.corps)return false;
        const i=op.index;
        if(!Number.isInteger(i)||i<0||i>=state.mines.length||op.on!==undefined&&typeof op.on!=='boolean')return false;
        const on=op.on??!state.mineSelection[side][i];
        if(on===state.mineSelection[side][i])return false;
        setMineRoute(side,i,on);
        return state.mineSelection[side][i]===on;
      }
      case 'upgrade':{
        if(state.corps)return false;
        const i=op.index===undefined?['hp','atk','capacity'].indexOf(op.key):op.index;
        return Number.isInteger(i)&&i>=0&&i<=2&&applyTrooperUpgrade(side,i);
      }
      case 'deploy':return !!point&&deployElite(side,op.id,point);
      case 'sail':return Number.isInteger(op.index)&&sail(side,op.index);
      case 'cancel':if(op.key==='sail')return sail(side,null);break;
    }
    const u=find(side,op.id);
    if(!u||op.deployment!==undefined&&op.deployment!==u.deployment||
       state.phase==='action'&&u.waitingRound===state.round)return false;
    // Reactions are immediate, tied to one deployment, and never take a
    // destination or victim from a client. Keep the old C09 wire alias.
    const legacyDodge=op.type==='skill'&&op.skill==='C09';
    if(legacyDodge||op.type==='evade'||op.type==='pursue'){
      if(state.phase!=='action'||op.queued||op.retarget)return false;
      if(!legacyDodge&&(op.deployment!==u.deployment||op.target!=null||
         op.x!=null||op.y!=null||op.skill!=null))return false;
      const command=legacyDodge?'evade':op.type;
      if(!u.actionCommands?.includes(command))return false;
      return command==='pursue'?pursue786(u):FieldAbilities.playerSkill(side,u,null,'C09');
    }
    const reference=op.target?.id!=null||op.target?.serial!=null;
    const body=reference?identify(op.target):null;
    if(reference&&!body)return false;
    switch(op.type){
      case 'move':return !!point&&planMove(u,point);
      case 'attack':return !!(body||point)&&planAttack(u,point,body);
      case 'hull':return planHullAttack(u);
      case 'guard':return planGuard(u);
      case 'withdraw':return !op.queued&&canWithdraw(u)?withdrawElite(side,u):planWithdraw(u);
      case 'cancel':
        if(!command)return false;
        if(op.key==='ultimate'&&u.ultimatePlan)return CaptainOrders.issue(u);
        if(!u.commands?.includes(op.key))return false;
        cancelCommand(u,op.key);return true;
      case 'ultimate':return CaptainOrders.issue(u,point);
      default:return false;
    }
  }
  let remainder=0;
  function step(seconds){
    if(!Number.isFinite(seconds)||seconds<=0||state.winner!==null||state.pause)return;
    remainder+=seconds;
    while(remainder+1e-9>=BATTLE_STEP&&state.winner===null&&!state.pause){
      remainder-=BATTLE_STEP;
      tick(BATTLE_STEP);
    }
  }
  return {state:()=>state,step,act};
}
