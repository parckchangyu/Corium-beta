// Authoritative, process-local AI sessions. No clients control time, seed, roster or results.
import {randomUUID,randomBytes} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {readRoster} from '../tools/lab/sim.mjs';
import {createBattleSession} from './battle-session.mjs';
import {makeArchive} from './match-archive.mjs';
import {aiScenario} from './ai-opponent.mjs';
const err=(status,message)=>Object.assign(new Error(message),{status});
export function createAiManager({archiveStore,resolveGrowth,economy,clock=()=>performance.now(),seed=()=>randomBytes(4).readUInt32LE(),uuid=randomUUID,roster=readRoster(),factory=createBattleSession,capacity=4}={}){
 const games=new Map();
 const abort=(g,reason)=>{g.aborted=reason;g.closedAt=clock()};
 function status(g){
  const view=g.battle.view(0);
  return {id:g.id,state:g.aborted?'aborted':g.battle.result().complete?'completed':'running',view,archive:g.archive,reward:'policy_pending',...(g.aborted?{reason:g.aborted}:{})};
 }
 function owned(userId,id){const g=games.get(userId);if(!g||g.id!==id)throw err(404,'match_not_found');return g}
 function finalize(g,now){
  if(!g.battle.result().complete||g.aborted)return;
  g.closedAt??=now;
  if(g.archive==='saved'||g.saving||now<g.retryAt)return;
  if(!archiveStore){g.archive='unavailable';return}
  if(!g.record)g.record=makeArchive(g.battle,{source:'live',participantIds:[g.userId,null],aiDifficulties:[null,g.difficulty]});
  g.saving=true;g.archive='saving';
  Promise.resolve().then(()=>archiveStore.save(g.id,g.record)).then(()=>{g.archive='saved'},()=>{g.archive='retry';g.retryAt=clock()+Math.min(30000,1000*2**Math.min(++g.retries,5))}).finally(()=>{g.saving=false});
 }
 function pump(g,now){
  if(g.aborted)return;
  if(g.battle.result().complete){finalize(g,now);return}
  if(now-g.lastSeen>120000){abort(g,'connection_timeout');return}
  if(now-g.lastTick>10000){abort(g,'server_clock_interrupted');return}
  const steps=Math.min(20,Math.floor((now-g.lastTick)/50));
  if(steps>0){g.battle.advance(steps);g.lastTick+=steps*50}
  finalize(g,now);
 }
 function sweep(){
  const now=clock();
  for(const [user,g] of games){
   try{pump(g,now)}catch{abort(g,'engine_error')}
   if(g.closedAt!=null&&now-g.closedAt>600000&&!g.saving)games.delete(user);
  }
 }
 function start(userId,options,account){
  if(!archiveStore)throw err(503,'archive_not_configured');
  if(account?.profile?.user_id!==userId)throw err(403,'account_changed');
  sweep();
  const old=games.get(userId);
  if(old&&!old.aborted&&!old.battle.result().complete){old.lastSeen=clock();return status(old)}
  if(old?.saving||old&&old.battle.result().complete&&old.archive!=='saved'&&!old.aborted)throw err(409,'previous_archive_pending');
  if(!old&&games.size>=capacity)throw err(429,'server_capacity');
  let scenario,battle;
  try{scenario=aiScenario(options,account,roster,seed());if(economy)scenario.economy=economy;battle=factory(scenario,{resolveGrowth})}
  catch(e){throw err(e.message==='growth_policy_unavailable'?409:400,e.message==='growth_policy_unavailable'?e.message:'invalid_ai_squad')}
  const now=clock(),g={id:uuid(),userId,difficulty:options.difficulty,battle,lastTick:now,lastSeen:now,archive:'pending',retryAt:0,retries:0,saving:false};
  games.set(userId,g);return status(g);
 }
 function state(userId,id=null){
  const g=id?owned(userId,id):games.get(userId);
  if(!g)return {state:'none'};
  const now=clock();pump(g,now);g.lastSeen=now;return status(g);
 }
 function command(userId,id,seq,command){
  const g=owned(userId,id),now=clock();pump(g,now);g.lastSeen=now;
  if(g.aborted||g.battle.result().complete)throw err(409,'match_closed');
  if(g.lastCommandAt!=null&&now-g.lastCommandAt<40)throw err(429,'command_rate');
  g.lastCommandAt=now;
  if(g.battle.history().length>=2000){abort(g,'command_limit');throw err(409,'command_limit')}
  const result=g.battle.apply(0,seq,command);finalize(g,now);
  return {...status(g),command:result};
 }
 function leave(userId,id){
  const g=owned(userId,id);pump(g,clock());if(!g.battle.result().complete&&!g.aborted)abort(g,'player_left');return status(g);
 }
 function busy(uid){const g=games.get(uid);return !!g&&!g.aborted&&(!g.battle.result().complete||g.archive!=='saved')}
 return {start,state,command,leave,sweep,busy};
}
