// Process-local, two-human, server-authoritative private match rooms.
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {readRoster} from '../tools/lab/sim.mjs';
import {createBattleSession} from './battle-session.mjs';
import {makeArchive} from './match-archive.mjs';
const err=(status,message)=>Object.assign(new Error(message),{status});
const factions=['union','black_comet','astra'];
const hash=s=>createHash('sha256').update(s).digest('hex');
const copy=x=>JSON.parse(JSON.stringify(x));
export function createFriendManager({archiveStore,settleRewards,resolveGrowth,economy,otherBusy=()=>false,clock=()=>performance.now(),seed=()=>randomBytes(4).readUInt32LE(),uuid=randomUUID,invite=()=>randomBytes(12).toString('hex'),roster=readRoster(),factory=createBattleSession,capacity=4}={}){
 const rooms=new Map(),members=new Map(),invites=new Map();
 const catalog=new Map(roster.map(u=>[u.id,u]));
 const find=(uid,id=null)=>{const r=rooms.get(members.get(uid));if(id&&r?.id!==id)throw err(404,'room_not_found');return r};
 const seatOf=(r,uid)=>r.players.findIndex(p=>p?.uid===uid);
 const closed=r=>r.state==='completed'||r.state==='aborted'||r.state==='closed';
 function snapshot(uid,options,account){
  if(account?.profile?.user_id!==uid)throw err(403,'account_changed');
  if(!factions.includes(options.faction)||!Number.isInteger(options.slot)||options.slot<1||options.slot>3)throw err(400,'invalid_squad');
  const m=account.members.filter(x=>x.user_id===uid&&x.faction===options.faction&&x.slot===options.slot).sort((a,b)=>a.position-b.position);
  if(m.length!==5||new Set(m.map(x=>x.elite_id)).size!==5||m.some((x,i)=>x.position!==i+1))throw err(400,'incomplete_squad');
  const growth=m.map(x=>{const e=account.elites.find(e=>e.user_id===uid&&e.elite_id===x.elite_id);
   if(!e||catalog.get(e.elite_id)?.faction!==options.faction||!Number.isInteger(e.level)||e.level<1||e.level>30||!Number.isInteger(e.tier)||e.tier<1||e.tier>5)throw err(400,'invalid_squad');
   if((e.level!==1||e.tier!==1)&&!resolveGrowth)throw err(409,'growth_policy_unavailable');
   return {id:e.elite_id,level:e.level,tier:e.tier};
  });
  return {uid,name:account.profile.display_name,faction:options.faction,slot:options.slot,deck:growth.map(x=>x.id),growth,ready:false};
 }
 function status(r,uid){
  const seat=seatOf(r,uid);
  if(seat<0)throw err(404,'room_not_found');
  const out={id:r.id,state:r.state,seat,stage:r.stage,players:r.players.map(p=>p?{name:p.name,faction:p.faction,slot:p.slot,growth:copy(p.growth),ready:p.ready}:null),archive:r.archive,reward:r.reward?.status??'pending'};
  if(r.state==='waiting'&&seat===0)out.invite=r.invite;
  if(r.battle)out.view=r.battle.view(seat);
  if(r.reason)out.reason=r.reason;
  if(r.reward?.credits)out.rewardCredits=r.reward.credits[seat]??0;
  return out;
 }
 function release(r){
  if(r.inviteHash)invites.delete(r.inviteHash);
  for(const p of r.players)if(p&&members.get(p.uid)===r.id)members.delete(p.uid);
  rooms.delete(r.id);
 }
 function close(r,state,reason,now=clock()){
  r.state=state;r.reason=reason;r.closedAt=now;if(r.inviteHash)invites.delete(r.inviteHash);
  if(state!=='completed'){r.archive='not_eligible';r.reward={status:'not_eligible',credits:[0,0]}}
 }
 function finish(r,now){
  if(!r.battle?.result().complete||r.state==='aborted')return;
  if(r.state!=='completed'){r.state='completed';r.closedAt=now;r.archive='pending';}
  if(r.saving||now<r.retryAt)return;
  if(r.archive==='saved'&&r.reward)return;
  if(!r.record)r.record=makeArchive(r.battle,{source:'live',participantIds:r.players.map(p=>p.uid)});
  r.saving=true;
  const task=r.archive==='saved'?Promise.resolve():Promise.resolve().then(()=>archiveStore.save(r.id,r.record)).then(()=>{r.archive='saved'});
  if(r.archive!=='saved')r.archive='saving';
  task.then(async()=>{r.reward=settleRewards?await settleRewards(r.id):{status:'policy_pending',credits:[0,0]};})
   .catch(()=>{if(r.archive!=='saved')r.archive='retry';r.retryAt=clock()+Math.min(30000,1000*2**Math.min(++r.retries,5))})
   .finally(()=>{r.saving=false});
 }
 function pump(r,now){
  if(r.state==='waiting'||r.state==='lobby'){
   if(now-r.createdAt>600000||now-r.lastSeen[0]>120000||(r.players[1]&&now-r.lastSeen[1]>120000))close(r,'closed','room_expired',now);
   return;
  }
  if(r.state==='completed'){finish(r,now);return}
  if(r.state!=='running')return;
  if(now-r.lastTick>10000){close(r,'aborted','server_clock_interrupted',now);return}
  if(r.lastSeen.some(t=>now-t>120000)){close(r,'aborted','connection_timeout',now);return}
  const steps=Math.min(20,Math.floor((now-r.lastTick)/50));
  if(steps>0){r.battle.advance(steps);r.lastTick+=steps*50}
  finish(r,now);
 }
 function sweep(){
  const now=clock();for(const r of rooms.values()){
   try{pump(r,now)}catch{close(r,'aborted','engine_error',now)}
   if(closed(r)&&r.closedAt!=null&&now-r.closedAt>600000&&!r.saving&&(r.state!=='completed'||r.archive==='saved'&&r.reward))release(r);
  }
 }
 function busy(uid){const r=find(uid);return !!r&&(!closed(r)||r.state==='completed'&&(r.archive!=='saved'||!r.reward))}
 function clearPrevious(uid){const old=find(uid);if(!old)return;if(busy(uid))throw err(409,'already_in_room');members.delete(uid)}
 function create(uid,options,account){
  if(!archiveStore)throw err(503,'archive_not_configured');sweep();
  const old=find(uid);if(old&&!closed(old))return status(old,uid);
  if(otherBusy(uid))throw err(409,'already_in_battle');
  if([...rooms.values()].filter(r=>!closed(r)||r.state==='completed'&&(r.archive!=='saved'||!r.reward)).length>=capacity||rooms.size>=32)throw err(429,'server_capacity');
  if(options.stage!=null&&(!Number.isInteger(options.stage)||options.stage<1||options.stage>20))throw err(400,'invalid_stage');
  const p=snapshot(uid,options,account);clearPrevious(uid);
  const code=invite();if(!/^[a-f0-9]{24}$/.test(code)||invites.has(hash(code)))throw err(503,'invite_unavailable');
  const now=clock(),s=seed(),id=uuid(),r={id,invite:code,inviteHash:hash(code),stage:options.stage??1+s%20,seed:s,players:[p,null],state:'waiting',createdAt:now,lastSeen:[now,now],archive:'pending',retryAt:0,retries:0,saving:false};
  rooms.set(id,r);members.set(uid,id);invites.set(r.inviteHash,id);return status(r,uid);
 }
 function join(uid,options,account){
  if(!archiveStore)throw err(503,'archive_not_configured');sweep();
  if(typeof options.code!=='string'||! /^[a-f0-9]{24}$/.test(options.code))throw err(404,'invite_not_found');
  const old=find(uid);
  if(old?.inviteHash===hash(options.code)&&seatOf(old,uid)===1&&!closed(old))return status(old,uid);
  const id=invites.get(hash(options.code)),r=rooms.get(id);
  if(!r||r.state!=='waiting')throw err(404,'invite_not_found');
  if(r.players[0].uid===uid)throw err(409,'same_account');
  if(otherBusy(uid)||busy(uid))throw err(409,'already_in_battle');
  const p=snapshot(uid,options,account);clearPrevious(uid);
  r.players[1]=p;r.lastSeen[1]=clock();r.state='lobby';members.set(uid,r.id);invites.delete(r.inviteHash);return status(r,uid);
 }
 function state(uid,id=null){
  const r=find(uid,id);if(!r)return {state:'none'};
  pump(r,clock());r.lastSeen[seatOf(r,uid)]=clock();return status(r,uid);
 }
 function ready(uid,id,value,options,account){
  const r=find(uid,id);if(!r||r.state!=='lobby')throw err(409,'room_not_ready');
  const now=clock();pump(r,now);if(r.state!=='lobby')throw err(409,'room_closed');
  const seat=seatOf(r,uid);if(typeof value!=='boolean')throw err(400,'invalid_ready');
  if(value){r.players[seat]=snapshot(uid,options,account);r.players[seat].ready=true}else r.players[seat].ready=false;
  r.lastSeen[seat]=now;
  if(r.players.every(p=>p.ready)){
   const site=r.seed%4;
   const scenario={mode:'friend_match',seed:r.seed,stage:r.stage,teams:r.players.map(p=>p.faction),decks:r.players.map(p=>p.deck),growth:r.players.map(p=>p.growth),sites:[site,(site+2)%4]};
   if(economy)scenario.economy=economy;
   try{r.battle=factory(scenario,{resolveGrowth})}catch(e){r.players.forEach(p=>p.ready=false);throw err(409,e.message==='growth_policy_unavailable'?e.message:'engine_start_failed')}
   r.state='running';r.lastTick=now;r.lastSeen=[now,now];r.lastCommandAt=[-Infinity,-Infinity];
  }
  return status(r,uid);
 }
 function command(uid,id,seq,command,round,phase){
  const r=find(uid,id);if(!r||r.state!=='running')throw err(409,'match_closed');
  const now=clock();pump(r,now);if(r.state!=='running')throw err(409,'match_closed');
  const seat=seatOf(r,uid);r.lastSeen[seat]=now;
  const view=r.battle.view(seat);
  if(view.round!==round||view.phase!==phase)throw err(409,'phase_changed');
  if(now-r.lastCommandAt[seat]<40)throw err(429,'command_rate');r.lastCommandAt[seat]=now;
  if(r.battle.history().length>=4000){close(r,'aborted','command_limit',now);throw err(409,'command_limit')}
  const result=r.battle.apply(seat,seq,command);finish(r,now);return {...status(r,uid),command:result};
 }
 function leave(uid,id){
  const r=find(uid,id);if(!r)throw err(404,'room_not_found');pump(r,clock());
  if(!closed(r))close(r,r.state==='running'?'aborted':'closed','player_left');
  const out=status(r,uid);if(!busy(uid))members.delete(uid);if(closed(r)&&!r.saving&&r.players.every(p=>!p||members.get(p.uid)!==r.id))release(r);return out;
 }
 return {create,join,state,ready,command,leave,busy,sweep};
}
