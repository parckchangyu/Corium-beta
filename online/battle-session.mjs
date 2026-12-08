import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {shippedDist,engineFiles,readRoster,engineSignature,seeded} from '../tools/lab/sim.mjs';
// Scenario is created by a trusted server; never accept these fields from a client.
function normalizeScenario(input,roster,resolveGrowth){
 const fail=()=>{throw Error('invalid_scenario')};
 if(!input||!['campaign','ai_battle','friend_match','simulation'].includes(input.mode)||!Number.isInteger(input.seed)||input.seed<0||input.seed>4294967295||!Number.isInteger(input.stage)||input.stage<1||input.stage>20)fail();
 const {mode,stage,seed}=input,teams=input.teams,decks=input.decks,sites=input.sites??[seed%4,(seed%4+2)%4];
 if(!Array.isArray(teams)||teams.length!==2||teams.some(f=>!['union','black_comet','astra'].includes(f))||!Array.isArray(decks)||decks.length!==2||!Array.isArray(sites)||sites.length!==2||sites.some(s=>!Number.isInteger(s)||s<0||s>3)||(sites[0]+2)%4!==sites[1])fail();
 const aiDifficulty=mode==='ai_battle'?(input.aiDifficulty??'normal'):null;
 const aiStyle=mode==='ai_battle'?(input.aiStyle??'balanced'):null;
 if(mode==='ai_battle'&&(!['easy','normal','hard'].includes(aiDifficulty)||!['balanced','interdiction'].includes(aiStyle)))fail();
 const byId=new Map(roster.map(u=>[u.id,u]));
 const growth=[],effective=[{},{}];
 for(let seat=0;seat<2;seat++){
  const ids=decks[seat];
  if(!Array.isArray(ids)||ids.length!==5||new Set(ids).size!==5||ids.some(id=>byId.get(id)?.faction!==teams[seat]))fail();
  const records=input.growth?.[seat]??ids.map(id=>({id,level:1,tier:1}));
  if(!Array.isArray(records)||records.length!==5||new Set(records.map(r=>r?.id)).size!==5)fail();
  growth.push(ids.map(id=>{
   const r=records.find(r=>r?.id===id);
   if(!r||!Number.isInteger(r.level)||r.level<1||r.level>30||!Number.isInteger(r.tier)||r.tier<1||r.tier>5)fail();
   if(r.level!==1||r.tier!==1){
    if(typeof resolveGrowth!=='function')throw Error('growth_policy_unavailable');
    const patch=resolveGrowth({...byId.get(id)},{id,level:r.level,tier:r.tier},seat);
    if(!patch||typeof patch!=='object'||Object.keys(patch).length===0||Object.entries(patch).some(([k,v])=>!['hp','atk','defense','rng','mov','spd','cost'].includes(k)||!Number.isFinite(v)||v<0||(k==='defense'&&v>1)||(k==='hp'&&v<=0)))throw Error('invalid_growth_stats');
    effective[seat][id]={...patch};
   }
   return {id,level:r.level,tier:r.tier};
  }));
 }
 return JSON.parse(JSON.stringify({mode,stage,seed,teams,decks,sites,growth,effective,aiDifficulty,aiStyle,deckSeeds:[(seed^0x71adbeef)>>>0,(seed^0xc31f1234)>>>0],...(input.economy?{economy:input.economy}:{})}));
}

// Executed inside one isolated native-engine context. No browser or network I/O.
function attachBattle(input){
 const scenario=input.scenario, aiSeats=scenario.mode==='simulation'?[0,1]:scenario.mode==='friend_match'?[]:[1];
 const random=seeded(scenario.seed);Math.random=random;
 mute=true;prefFaction=scenario.teams[0];deck=scenario.decks[0].slice();stage=scenario.stage;
 const nativeAI=AIplan,nativeCampaignLevel=campaignLevel;
 if(scenario.mode==='ai_battle')campaignLevel=()=>({easy:2,normal:6,hard:10}[scenario.aiDifficulty]);
 AIplan=function(side=1,...args){if(aiSeats.includes(side))return scenario.mode==='ai_battle'?nativeAI(side,scenario.aiStyle==='interdiction'):nativeAI(side,...args)};
 if(scenario.mode==='ai_battle'){
  const nativeSkills=SeasonActives.ai;
  let nextThink=0;
  SeasonActives.ai=function(){
   if(state.elapsed+1e-8<nextThink)return;
   nextThink=state.elapsed+({easy:2.2,normal:1.25,hard:.65}[scenario.aiDifficulty]);
   return nativeSkills();
  };
 }
 const nativeStats=statsFor;
 statsFor=function(id,side){return {...nativeStats(id),...scenario.effective[side]?.[id]}};
 const nativeDeployCost=deployCost;
 deployCost=function(side,id){
  const base=scenario.effective[side]?.[id]?.cost;
  return base==null?nativeDeployCost(side,id):state.withdrawals[side][id]?.discount?roundEliteCost(roundEliteCost(base)*CFG.redeployRate):roundEliteCost(base);
 };
 // Existing factory must receive the deployment seat to support mirror matches.
 start({mode:scenario.mode==='friend_match'?'duel':scenario.mode,teams:scenario.teams,enemyDeck:scenario.decks[1],sites:scenario.sites,environmentSeed:scenario.seed,deckRandom:scenario.deckSeeds.map(seeded),skillSides:aiSeats,campaignDifficulty:scenario.mode==='campaign'||scenario.mode==='ai_battle'&&scenario.aiDifficulty!=='hard',tacticalStudy:true,economy:scenario.economy});
 if(!state||state.captains.length!==0)throw Error('native_start_failed');
 let tickNo=0,history=[],nextSeq=[1,1],last=[null,null],timeline=[];
 const point=p=>({x:p.x,y:p.y});
 const cell=p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<8&&p.y>=0&&p.y<8;
 const own=(seat,serial)=>state.captains.find(c=>c.live&&c.side===seat&&c.deployment===serial);
 const target=ref=>ref?.kind==='elite'?state.captains.find(c=>c.live&&c.deployment===ref.serial):ref?.kind==='trooper'?state.troops.find(c=>c.hp>0&&c.side===ref.seat&&c.serial===ref.serial):null;
 const actorRef=u=>u?.id?{kind:'elite',serial:u.deployment}:{kind:'trooper',seat:u.side,serial:u.serial};
 function command(seat,c){
  if(!c||typeof c!=='object'||Array.isArray(c)||state.winner!==null||!canManageField())return false;
  const commandPhase=state.phase==='command', unlocked=commandPhase&&!state.ready[seat];
  // Unit plans are private; all mutations pass native rule functions.
  if(c.type==='ready'){
   if(!commandPhase||typeof c.value!=='boolean')return false;
   state.ready[seat]=c.value;return true;
  }
  if(commandPhase&&!unlocked)return false;
  if(c.type==='deploy')return cell(c.cell)&&typeof c.eliteId==='string'&&deployElite(seat,c.eliteId,point(c.cell));
  if(c.type==='produce')return produceTrooper(seat);
  if(c.type==='upgrade')return Number.isInteger(c.index)&&c.index>=0&&c.index<3&&applyTrooperUpgrade(seat,c.index);
  if(c.type==='mine'){
   if(!Number.isInteger(c.index)||!state.mines[c.index]||typeof c.enabled!=='boolean')return false;
   setMineRoute(seat,c.index,c.enabled);return true;
  }
  const u=own(seat,c.unit);
  if(!u)return false;
  switch(c.type){
   case 'move':return unlocked&&cell(c.cell)&&planMove(u,point(c.cell));
   case 'attack':return unlocked&&cell(c.cell)&&planAttack(u,point(c.cell));
   case 'attack-carrier':return unlocked&&planHullAttack(u);
   case 'guard':return unlocked&&planGuard(u);
   case 'withdraw':return unlocked&&planWithdraw(u);
   case 'cancel':
    if(!unlocked||!canPlan(u)||typeof c.command!=='string'||!u.commands?.includes(c.command))return false;
    cancelCommand(u,c.command);return true;
   case 'skill':{
    if(typeof c.skill!=='string'||c.skill.length>16)return false;
    const s=FieldAbilities.skillFor(u,c.skill);if(!s)return false;
    const t=s.target==='self'?u:s.target==='tile'||s.target==='area'?cell(c.cell)&&point(c.cell):target(c.target);
    return !!t&&FieldAbilities.playerSkill(seat,u,t,c.skill);
   }
   default:return false;
  }
 }
 function canonicalCommand(c){
  if(!c||typeof c!=='object'||Array.isArray(c)||typeof c.type!=='string')return null;
  const fieldSets={ready:['value'],deploy:['eliteId','cell'],produce:[],upgrade:['index'],mine:['index','enabled'],move:['unit','cell'],attack:['unit','cell'],'attack-carrier':['unit'],guard:['unit'],withdraw:['unit'],cancel:['unit','command'],skill:['unit','skill','cell','target']};
  if(!Object.hasOwn(fieldSets,c.type)||Object.keys(c).some(k=>k!=='type'&&!fieldSets[c.type].includes(k)))return null;
  if(Object.hasOwn(c,'cell')&&(!cell(c.cell)||Object.keys(c.cell).sort().join(',')!=='x,y'))return null;
  if(Object.hasOwn(c,'unit')&&(!Number.isSafeInteger(c.unit)||c.unit<=0))return null;
  if(Object.hasOwn(c,'target')){
   const t=c.target;
   if(!t||!Number.isSafeInteger(t.serial)||t.serial<0||!(t.kind==='elite'&&Object.keys(t).sort().join(',')==='kind,serial'||t.kind==='trooper'&&[0,1].includes(t.seat)&&Object.keys(t).sort().join(',')==='kind,seat,serial'))return null;
  }
  const out={type:c.type};
  for(const k of fieldSets[c.type])if(Object.hasOwn(c,k))out[k]=k==='cell'?point(c.cell):k==='target'?(c.target.kind==='elite'?{kind:'elite',serial:c.target.serial}:{kind:'trooper',seat:c.target.seat,serial:c.target.serial}):c[k];
  return out;
 }
 function apply(seat,seq,c){
  if(![0,1].includes(seat)||aiSeats.includes(seat))return {ok:false,error:'invalid_seat'};
  if(!Number.isSafeInteger(seq)||seq<1)return {ok:false,error:'invalid_sequence'};
  c=canonicalCommand(c);if(!c)return {ok:false,error:'invalid_command_shape'};
  const serialized=JSON.stringify(c);
  if(seq===nextSeq[seat]-1&&last[seat]?.serialized===serialized)return {...last[seat].result,duplicate:true};
  if(seq!==nextSeq[seat])return {ok:false,error:'sequence_conflict',expected:nextSeq[seat]};
  const round=state.round,phase=state.phase;
  if(!command(seat,c))return {ok:false,error:'illegal_command',expected:nextSeq[seat]};
  const result={ok:true,seq,tick:tickNo,expected:++nextSeq[seat]};
  history.push({tick:tickNo,seat,seq,round,phase,command:JSON.parse(serialized)});
  last[seat]={serialized,result};return {...result};
 }
 function sample(){
  timeline.push({tick:tickNo,round:state.round,phase:state.phase,corium:state.corium.slice(),carrierHP:state.carrierHP.slice(),deposits:state.deposits.slice(),spent:state.coriumSpent.slice(),liveElites:[0,1].map(s=>state.captains.filter(u=>u.side===s&&u.live).length),liveTroopers:[0,1].map(s=>state.troops.filter(u=>u.side===s&&u.hp>0).length)});
 }
 sample();
 function advance(steps=1){
  if(!Number.isInteger(steps)||steps<1||steps>1200)throw Error('invalid_steps');
  for(let i=0;i<steps&&state.winner===null;i++){
   // The native engine invokes seat 1; simulations also need seat 0.
   if(aiSeats.includes(0)&&state.phase==='command'&&state.left<26&&!state.ready[0])AIplan(0);
   const phase=state.phase,round=state.round;tick(BATTLE_STEP);tickNo++;
   if(state.phase!==phase||state.round!==round)sample();
  }
  return {tick:tickNo,phase:state.phase,round:state.round,winner:state.winner};
 }
 function view(seat){
  if(![0,1].includes(seat))throw Error('invalid_seat');
  const captains=state.captains.filter(u=>u.live).map(u=>{
   const out={id:u.id,side:u.side,serial:u.deployment,x:u.x,y:u.y,hp:u.curhp,maxHp:u.hp,atk:u.atk,defense:u.defense,range:u.rng,movement:u.mov,speed:u.spd};
   if(seat===u.side||state.phase!=='command'){
    out.commands=(u.commands||[]).slice();out.route=(u.route||[]).map(point);
    out.skills=seat===u.side?FieldAbilities.activeList(u).map(s=>({id:s.id,name:s.name,target:s.target})):undefined;
    out.order=u.order?{kind:u.order.kind,structure:u.order.structure,to:u.order.to&&point(u.order.to)}:null;
   }
   return out;
  });
  return {mode:scenario.mode,aiDifficulty:scenario.aiDifficulty,aiStyle:scenario.aiStyle,teams:state.teams.slice(),stage,phase:state.phase,round:state.round,tick:tickNo,left:Math.max(0,state.left),winner:state.winner,reason:state.endReason??null,sites:state.site.slice(),corium:state.corium.slice(),carrierHP:state.carrierHP.slice(),ready:state.ready.slice(),mines:state.mines.map(p=>p.slice()),obstacles:state.obstacles.map(p=>p.slice()),elites:captains,troopers:state.troops.filter(t=>t.hp>0).map(t=>({side:t.side,serial:t.serial,x:t.x,y:t.y,hp:t.hp,maxHp:t.maxhp,carry:t.carry,foreman:!!t.foreman})),hand:(seat?state.enemyHand:state.hand).slice(),libraryCount:(seat?state.enemyLibrary:state.library).length,mineSelection:state.mineSelection[seat].slice(),upgrades:state.upgrades[seat].slice(),nextSeq:nextSeq[seat]};
 }
 // Private checkpoint summary, never sent to a participant. Not a full VM restore image.
 function telemetry(){
  return {timeline,players:[0,1].map(seat=>({deployed:[...new Set(state.captains.filter(u=>u.side===seat).map(u=>u.id))].sort(),deployments:state.captains.filter(u=>u.side===seat).length,corium:state.corium[seat],carrierHP:state.carrierHP[seat],deposits:state.deposits[seat],spent:state.coriumSpent[seat],acceptedCommands:history.filter(e=>e.seat===seat).length})),skills:state.skillMetrics,passives:state.passiveMetrics,lostCargo:state.lostCargo};
 }
 function checkpoint(){
  return {tick:tickNo,views:[view(0),view(1)],libraries:[state.library.slice(),state.enemyLibrary.slice()],cooldowns:state.cooldowns,events:state.events,environment:{seed:state.environment.seed,current:state.environment.current,rocks:state.environment.rocks.map(r=>[r.x,r.y,r.hp])},skills:state.skillMetrics,passives:state.passiveMetrics,deposits:state.deposits,spent:state.coriumSpent,telemetry:telemetry()};
 }
 return {apply,advance,view,checkpoint,telemetry,history:()=>history.map(e=>JSON.parse(JSON.stringify(e))),result:()=>({winner:state.winner===2?null:state.winner,complete:state.winner!==null,reason:state.endReason??null,tick:tickNo,round:state.round,corium:state.corium.slice(),carrierHP:state.carrierHP.slice()})};
}

const patchNative=(src)=>{
 const needle="let u=statsFor(id);return {...u,side,x,y,";
 if(!src.includes(needle))throw Error("native factory changed");
 let out=src.replace(needle,"let u=statsFor(id,side);return {...u,side,x,y,");
 const affordable="const affordable=id=>unitById(id).cost<=state.corium[side];";
 if(!out.includes(affordable))throw Error("native affordability changed");
 return out.replace(affordable,"const affordable=id=>deployCost(side,id)<=state.corium[side];");
};
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function createBattleSession(input,{engineDir=shippedDist,resolveGrowth}={}){
 const roster=readRoster(engineDir),scenario=normalizeScenario(input,roster,resolveGrowth);
 const engineVersion=digest({native:engineSignature(engineDir),adapter:attachBattle.toString(),normalizer:normalizeScenario.toString(),patch:patchNative.toString()}),balanceVersion=digest({roster,economy:scenario.economy??null});
 const native=patchNative(engineFiles.map(file=>readFileSync(path.join(engineDir,file),'utf8')).join('\n;\n'));
 const code=`(function(input){const UNITS=JSON.parse(input.units);function renderMenu(){} function updateHUD(){} function uiSound(){} const globalThis={CORIUM_RELEASE:input.release};${seeded.toString()}\n${native}\n${attachBattle.toString()}\nreturn attachBattle(input);})`;
 const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
 const host=vm.createContext({document:{getElementById:()=>el},performance:{now:()=>0},setTimeout(){},window:{}});
 const run=new vm.Script(code,{filename:'corium-online-native.js'}).runInContext(host);
 const core=run({units:JSON.stringify(roster),release:{engineVersion,balanceVersion},scenario});
 const clone=value=>JSON.parse(JSON.stringify(value));
 return {scenario:clone(scenario),engineVersion,balanceVersion,
   apply:(seat,seq,command)=>clone(core.apply(seat,seq,clone(command))),
   advance:n=>clone(core.advance(n)),
   view:seat=>clone(core.view(seat)),
   result:()=>clone(core.result()),
   history:()=>clone(core.history()),
   telemetry:()=>clone(core.telemetry()),
   checkpoint:()=>{const data=clone(core.checkpoint());return {data,hash:digest(data)}},
   replayRecord:()=>({scenario:clone(scenario),engineVersion,balanceVersion,tick:core.result().tick,events:clone(core.history()),checkpointHash:digest(clone(core.checkpoint()))})
 };
}

// Only trusted, archived records may be replayed. Never accept this as a public command.
export function replayBattle(record,{engineDir=shippedDist}={}){
 const {scenario,events,tick,engineVersion,balanceVersion,checkpointHash}=record;
 if(!Number.isSafeInteger(tick)||tick<0||tick>100000||!Array.isArray(events)||events.length>100000)throw Error('invalid_replay');
 const battle=createBattleSession(scenario,{engineDir,resolveGrowth:(unit,growth,seat)=>scenario.effective[seat][unit.id]});
 if(battle.engineVersion!==engineVersion||battle.balanceVersion!==balanceVersion)throw Error('replay_version_mismatch');
 let at=0;
 const advanceTo=goal=>{if(!Number.isSafeInteger(goal)||goal<at||goal>tick)throw Error('invalid_replay_tick');while(at<goal){const next=Math.min(1200,goal-at);const result=battle.advance(next);if(result.tick!==at+next)throw Error('replay_finished_early');at=result.tick}};
 for(const e of events){advanceTo(e.tick);if(!battle.apply(e.seat,e.seq,e.command).ok)throw Error('replay_command_rejected')}
 advanceTo(tick);
 if(battle.checkpoint().hash!==checkpointHash)throw Error('replay_checkpoint_mismatch');
 return battle;
}
