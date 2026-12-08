// Internal server-only persistence adapter. Never expose an archive-write HTTP route.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function makeArchive(battle,{source,participantIds=[null,null],aiDifficulties=[null,null]}={}){
 if(!['live','simulation','qa'].includes(source))throw Error('invalid_source');
 const outcome=battle.result(),scenario=battle.scenario;
 if(!outcome.complete)throw Error('incomplete_match');
 if((source==='live'&&scenario.mode==='simulation')||(source==='simulation'&&scenario.mode!=='simulation'))throw Error('invalid_source');
 if(!Array.isArray(participantIds)||participantIds.length!==2||!Array.isArray(aiDifficulties)||aiDifficulties.length!==2)throw Error('invalid_participants');
 const metrics=battle.telemetry().players;
 const participants=[0,1].map(seat=>{
  const actorType=scenario.mode==='simulation'||(scenario.mode!=='friend_match'&&seat===1)?'ai':'human';
  const userId=participantIds[seat];
  if(source==='live'&&actorType==='human'){if(typeof userId!=='string'||!UUID.test(userId))throw Error('missing_verified_participant')}
  else if(userId!==null)throw Error('unexpected_participant_identity');
  return {seat,actorType,userId,aiDifficulty:actorType==='ai'?aiDifficulties[seat]:null,metrics:metrics[seat]};
 });
 if(participantIds[0]!==null&&participantIds[0]===participantIds[1])throw Error('duplicate_participants');
 return {source,scenario,engineVersion:battle.engineVersion,balanceVersion:battle.balanceVersion,outcome,participants,events:battle.history(),checkpoint:battle.checkpoint()};
}
export function createArchiveStore({url,secret},fetchImpl=fetch){
 const base=new URL(url);
 if(base.origin!==url||base.protocol!=='https:'||!base.hostname.endsWith('.supabase.co')||!secret?.startsWith('sb_secret_'))throw Error('archive_not_configured');
 return {async save(matchId,record){
  if(!UUID.test(matchId))throw Error('invalid_match_id');
  const body=JSON.stringify({p_match_id:matchId,p_record:record});
  if(Buffer.byteLength(body)>1000000)throw Error('archive_too_large');
  const r=await fetchImpl(url+'/rest/v1/rpc/corium_archive_match',{method:'POST',headers:{apikey:secret,'Content-Type':'application/json',Accept:'application/json'},body,redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('archive_write_failed');
  const data=await r.json();if(!data?.ok||data.match_id!==matchId)throw Error('archive_invalid_receipt');return data;
 }};
}
// A stable match UUID and immutable record must be retained by the future match
// manager across retries. A successful archive is not an automatic reward.
