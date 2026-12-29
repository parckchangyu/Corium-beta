// Authority -> one player's view. Apply visibility BEFORE assigning graph
// indices, so unreachable records (and even their sizes) stay on the server.
// Do not infer a pair from length. Coordinates, visible routes, hand contents
// and the cells of a zone can all be arrays of length two.
const pairs=new Set((
  'corps eliteLosses teams lastPlunder deposits corium site spawns redeployRound withdrawals upgrades mineSelection ready '+
  'carrierOrder voyages hatchAt eliteStats squadIds commanders coriumSpent plundered richDeposits '+
  'carrierHP hullHits hullImpacts patterns'
).split(' '));
const publicFields=new Set((
  'boardSize energyCombat formationDirty lostCargo cooldowns castQueue skillSides skillCues zones wallCells passiveCues '+
  'factionBalance engineVersion balanceVersion round phase left captains troops mineWorkers '+
  'deliveryCues damageCues mines obstacles time elapsed fallen boarders motionCues economy winner '+
  'events killCount royalMarks matchMode stageId viewSide wings ultimateCues compressedSeconds '+
  'settlingCommand carrierMaxHP mineFaces environment campaignDifficulty nextEliteSerial pause '+
  'step nextStep stepTime repairing actionBudget actionMinimum actionDeadline responseWindow '+
  'cooldownClock endReason friendSailConflict tacticalStats report shots'
).split(' '));
const seatFields=new Set(['side','sourceSide','targetSide','ownerSide','winner','viewSide']);
const secretEffects=new Set(['trap','snare']);
const hiddenSkill=id=>id==='SB02'||id==='FA05';
const concealCue=v=>secretEffects.has(v.effect)||hiddenSkill(v.id)||hiddenSkill(v.s?.id);
const opponentPlan=new Set((
  'order commands route holdOrdered ultimatePlan pursuitAim pursuitMark lastFoe786 chase786 skillTargets skillStarted '+
  'mode targetSkillId actionAt actionIndex motion exchangeLeader exchangeAt commandTransition '+
  'walkSlots watch guardFocus nextGuardAt pendingOrder plannedOrigin'
).split(' '));

export function project(state,seat){
  if(!state||seat!==0&&seat!==1)throw new TypeError('Expected a battle and seat 0 or 1');
  const enemy=1-seat,command=state.phase==='command';
  const local=side=>side===0||side===1?side^seat:side;
  const order=pair=>[pair[seat],pair[enemy]];
  const crew=new Set([...(state.captains||[]),...(state.boarders||[])]);
  const deployed=new Set([...crew].filter(u=>u.side===enemy&&u.id).map(u=>u.id));
  const captain=state.commanders?.[enemy];
  const lead=captain?.id??state.squadIds?.[enemy]?.[0];
  if(lead&&(captain?.deployed||captain?.spent||captain?.revealed))deployed.add(lead);
  const roster=record=>Object.fromEntries(Object.entries(record??{}).filter(([id])=>deployed.has(id)));
  const visible=v=>{
    if((v.side??v.source?.side??v.unit?.side)!==enemy)return true;
    return v.phase==='impact'||!concealCue(v);
  };
  const hidden=new Set();
  const omit=v=>{hidden.add(v);return false};
  const objects=new Map();
  const frame={};
  for(const [k,v] of Object.entries(state)){
    if(pairs.has(k)&&Array.isArray(v))frame[k]=order(v);
    else if(publicFields.has(k))frame[k]=v;
  }
  frame.hand=(seat?state.enemyHand:state.hand)??[];
  frame.library=(seat?state.enemyLibrary:state.library)??[];
  frame.enemyHand=[];frame.enemyLibrary=[];frame.used=[];
  frame.viewSide=0;
  // Private orders stay on the authority. Show only the observer's routes.
  if(frame.corps){
    // The enemy dock shows observed size and reinforcement limits. Do not
    // leak either the selected route bits or the newest target through it.
    frame.corps[1]=Object.fromEntries(Object.entries(frame.corps[1]).map(([role,record])=>
      [role,{tier:record.tier,level:record.level,targets:record.targets.map(()=>false)}]));
    if(frame.mineSelection)frame.mineSelection[1]=frame.mineSelection[1].map(()=>false);
    for(const t of state.troops)if(t.side===enemy){
      const {post,duty,focusKey,directive,resumeDirective,resumeMine,...seen}=t;
      objects.set(t,{...seen,mine:null,face:null});
    }
  }
  if(frame.eliteLosses)frame.eliteLosses[1]=frame.eliteLosses[1].filter(id=>deployed.has(id));

  // A private draw must not disclose the other seat's choice or free use.
  frame.handExchanges=[state.handExchanges?.[seat]??0,0];
  if(frame.skillSides)frame.skillSides=frame.skillSides.map(local);
  if(frame.squadIds){
    // The renderer identifies the captain by slot 0. A disclosed non-leader
    // can be addressed via captains, never put into that reserved slot.
    frame.squadIds[1]=deployed.has(lead)?[lead,...[...deployed].filter(id=>id!==lead)]:[];
  }
  for(const key of ['eliteStats','withdrawals','redeployRound']){
    if(frame[key])frame[key][1]=roster(frame[key][1]);
  }
  if(captain){
    const record={...captain,id:deployed.has(lead)?lead:null,returns:roster(captain.returns)};
    objects.set(captain,record);
  }
  if(frame.environment){
    const {seed,order:future,...shown}=frame.environment;
    objects.set(frame.environment,shown);
  }
  if(frame.cooldowns){
    const entries=[];
    for(const [key,value] of Object.entries(frame.cooldowns)){
      const [source,unit,skill]=key.split('/');
      if(source!=='1'&&source!=='0')continue;
      if(+source===enemy&&(!deployed.has(unit)&&!/^trooper-\d+$/.test(unit)||hiddenSkill(skill)))continue;
      entries.push([local(+source)+key.slice(1),value]);
    }
    frame.cooldowns=Object.fromEntries(entries);
  }
  if(frame.tacticalStats){
    const {sides,patterns,rounds,silent,damage}=frame.tacticalStats;
    frame.tacticalStats={rounds,silent,damage,sides:sides&&order(sides),patterns:patterns&&order(patterns)};
  }
  if(seat&&frame.report){
    // Movement/loot counters are seat-0-only in the solo controller.
    frame.report={kills:frame.report.losses,losses:frame.report.kills,moved:0,blocked:0,loot:0};
  }
  if(command&&frame.carrierOrder)frame.carrierOrder[1]=null;
  if(frame.events)frame.events=frame.events.filter(e=>!command||e.side===seat||omit(e));
  if(frame.castQueue)frame.castQueue=frame.castQueue.filter(c=>
    (c.side??c.unit?.side)!==enemy||!command&&visible(c)||omit(c));
  for(const key of ['zones','skillCues','motionCues']){
    if(frame[key])frame[key]=frame[key].filter(c=>visible(c)||omit(c));
  }
  for(const u of crew){
    if(u.side!==enemy)continue;
    if(command){
      const shown={};
      for(const [k,v] of Object.entries(u))if(!opponentPlan.has(k))shown[k]=v;
      Object.assign(shown,{route:[],commands:[],order:null,skillTargets:{},ultimatePlan:null,holdOrdered:false});
      objects.set(u,shown);
    }else if(u.skillTargets){
      // A planted trap is still concealed after the order window closes.
      const skillTargets=Object.fromEntries(Object.entries(u.skillTargets).filter(([k])=>!hiddenSkill(k.split('/').at(-1))));
      objects.set(u,{...u,skillTargets});
    }
  }
  objects.set(state,frame);
  return graph(state,objects,hidden,local);
}

// A table of typed nodes plus index references. A target can occur before
// its owner, and a damage Map may use the very same unit as both key and
// value. Retain those identities across JSON and between nested structures.
function graph(state,objects,hidden,local){
  const nodes=[],seen=new Map();
  function encode(v){
    if(v===undefined)return ['u'];
    if(typeof v==='number'&&!Number.isFinite(v))return [v!==v?'nan':v>0?'inf':'-inf'];
    if(v===null||typeof v!=='object')return typeof v==='function'?null:v;
    if(hidden.has(v))return null;
    if(seen.has(v))return [seen.get(v)];
    const id=nodes.length;
    seen.set(v,id);nodes.push(null);
    const value=objects.get(v)??v;
    if(Array.isArray(value))nodes[id]=['a',value.map(encode)];
    else if(value instanceof Set)nodes[id]=['s',Array.from(value,encode)];
    else if(value instanceof Map)nodes[id]=['m',Array.from(value,([a,b])=>[encode(a),encode(b)])];
    else{
      const bag=Object.create(null);
      for(const [key,item] of Object.entries(value)){
        if(typeof item==='function')continue;
        // A squad can outlive its active roster entry as a damage receipt
        // or nested cue. Filter private orders even through these aliases.
        if(value.members&&local(value.side)===1&&
           ['directive','resumeDirective','resumeMine','post','duty','focusKey','mine','face'].includes(key)){
          if(key==='mine'||key==='face')bag[key]=null;
          continue;
        }
        bag[key]=encode(seatFields.has(key)&&key!=='viewSide'?local(item):item);
      }
      nodes[id]=['o',bag];
    }
    return [id];
  }
  encode(state);
  return {v:1,nodes};
}
