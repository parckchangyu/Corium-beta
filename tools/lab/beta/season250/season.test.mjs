import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const ledger=readFileSync(new URL('ledger.js',import.meta.url),'utf8');
const start=Date.UTC(2026,11,21); // Monday, 00:00 UTC
const day=86400000;
function setup(at=start){
  const context={
    activeProfile:':beta:local-fixture',profileData:{rewardBook:{epoch:'s1-fixture'}},
    inAcademy:()=>false,
    battleSummary:s=>({sides:[{roster:s.testRoster}]}),
    CampaignMissions:{progress:s=>({value:2,done:s.met})}
  };
  const api=vm.runInNewContext(ledger+';CoriumLog250',context);
  const plan=api.schedule(at);
  const attempt={profile:context.activeProfile,epoch:context.profileData.rewardBook.epoch,
    seasonId:'s1',mode:'campaign',result:'win',id:'local-0001',faction:'union',stageId:plan.special};
  const battle={attempt,winner:0,teams:['union','astra'],round:15,stageId:plan.special,matchMode:'campaign',
    missionStats:{},met:true,recordEndedAt:at,encounter:{keys:plan.keys},carrierMaxHP:800,carrierHP:[800,0],
    handExchanges:[0,0],richDeposits:[360,0],endReason:'carrier-destroyed',
    testRoster:[{id:'U10',count:2,dealt:41.6,kills:2},{id:'U12',count:0,dealt:0,kills:0}]};
  return {context,api,battle,attempt,plan};
}
test('241–242 · day and week turn over at 09:00 KST and all four weekly rules use the fixed field',()=>{
  const {api,plan}=setup();
  const prev=api.schedule(start-1);
  assert.equal(plan.date,prev.date+1);
  assert.equal(plan.week,prev.week+1);
  assert.deepEqual(plan.keys,api.schedule(start+7*day-1).keys);
  assert.notDeepEqual(plan.keys,api.schedule(start+7*day).keys);
  assert.equal(new Set(Array.from({length:4},(_,i)=>api.schedule(start+i*day).today)).size,4);
  for(let i=0;i<4;i++){
    const {battle,api,attempt}=setup(start+i*7*day);
    assert.equal(api.snapshot(battle,attempt).weekly,true);
    const failed={...battle,handExchanges:[1,0],carrierHP:[1,0],richDeposits:[0,0],testRoster:Array(4).fill(battle.testRoster[0])};
    assert.equal(api.snapshot(failed,attempt).weekly,false);
    assert.equal(api.snapshot({...battle,encounter:null},attempt).weekly,false);
    assert.equal(api.snapshot({...battle,winner:1},{...attempt,result:'loss'}).weekly,false);
  }
});
test('242 · only the active weekly field reuses its opening on retry',()=>{
  const {api,plan,battle}=setup();
  assert.deepEqual(api.weeklyKeys({...battle,winner:1},plan),plan.keys);
  assert.deepEqual(api.weeklyKeys(battle,plan),plan.keys);
  const later=api.schedule(start+7*day);
  assert.equal(api.weeklyKeys({...battle,stageId:later.special},later),undefined);
  const {home,terrain,hands}=plan.keys;
  for(const change of [{home:(home+1)%4},{terrain:terrain+1},{hands:[hands[0]+1,hands[1]]},
    {hands:[hands[0],hands[1]+1]},{hands:null},{hands:[]}]){
    assert.equal(api.weeklyKeys({...battle,encounter:{keys:{...plan.keys,...change}}},plan),undefined);
  }
  for(const change of [{rival:{}},{encounter:null},{matchMode:'duel'},{stageId:plan.special+1}])
    assert.equal(api.weeklyKeys({...battle,...change},plan),undefined);
});
test('243–246 · only fielded units count, multiple sorties are a single match and a draw ends a streak',()=>{
  const {api,attempt,battle,plan}=setup();
  battle.stageId=attempt.stageId=plan.today;
  const row=api.snapshot(battle,attempt);
  assert(row.daily);assert(row.met);assert.equal(row.u.length,1);
  const log=api.summarize([row,row,{...row,out:'draw',daily:false},row]);
  assert.equal(log.wins,3);assert.equal(log.draws,1);assert.equal(log.streak,1);assert.equal(log.best,2);
  assert.equal(log.byTeam.union.games,4);assert.equal(log.byTeam.union.wins,3);
  assert.equal(log.units.size,1);assert(!log.units.has('U12'));
  assert.equal(log.units.get('U10').games,4);assert.equal(log.units.get('U10').count,8);
  assert.equal(log.units.get('U10').damage,168);assert.equal(log.units.get('U10').kills,8);
  assert.equal(log.days.size,1);
});
test('247 · disconnected opponent blocks new requests and a pending vote remains revocable',async()=>{
  const {installSeason250}=await import('./install.mjs');
  const field=readFileSync(new URL('../friends/field.js',import.meta.url),'utf8');
  const menu=["function launchCampaign(){","RivalDirector.begin({mode:'campaign',teams:[prefFaction,enemy],enemyDeck:mission.deck,campaignMission:true});",
    '  MissionHonors.bindPrep(dialog);','stageControls(true);Expedition.bindModes();',"  $('homeFooter').querySelector('.ticks').innerHTML="].join('\n');
  const driver=['  cachePending(attempt);','if(receipt){match.receipt=receipt;cachePending(attempt,true)}',
    '    if(await payAttempt(attempt))cachePending(attempt,true);'].join('\n');
  const build={'territos/v17/shell.js':menu,'territos/commander.js':driver,'beta-portal.js':field,'beta-portal.css':''};
  await installSeason250(p=>build[p],(p,t)=>build[p]=t);
  const source=build['beta-portal.js'];
  const room={seat:1,bestOf:1,connected:[false,true],votes:[false,false]},button={setAttribute(){},remove(){this.removed=true}};
  const note={dataset:{}},panel={querySelector:key=>key==='[data-rematch]'?button:note};
  const update=vm.runInNewContext(source.slice(source.indexOf('function updateResult()'),source.indexOf('function outcome('))+'updateResult',
    {ended:true,panel,FriendLink:{room:()=>room,waiting:()=>false}});
  update();assert.equal(button.disabled,true);assert.match(note.textContent,/재접속/);
  room.votes[1]=true;update();assert.equal(button.disabled,false);assert.equal(button.textContent,'요청 취소');
  room.votes=[true,false];room.connected[0]=true;update();assert.equal(button.textContent,'재대결 수락');
  room.votes=null;update();assert(button.removed);
});
test('248–250 · titles derive from verified season activity and reset, guest and practice records are excluded',()=>{
  const {api,context,battle,attempt}=setup();
  const row=api.snapshot(battle,attempt);
  const log=api.summarize([row,row,row,{...row,at:Date.UTC(2027,0,1)}]);
  assert.equal(log.months.size,2);
  assert.equal(log.honors.filter(([, ,v,n])=>v>=n).length,3);
  for(const change of [{test:true},{fragmentsOnly:true},{profile:':beta:other'},{epoch:'old'},{seasonId:'s2'},{mode:'friend'}])
    assert.equal(api.snapshot(battle,{...attempt,...change}),undefined);
  assert.equal(api.snapshot({...battle,matchMode:'tutorial'},attempt),undefined);
  context.profileData.master=true;assert.equal(api.owner(),null);
  context.profileData.master=false;context.activeProfile=':field-command';assert.equal(api.owner(),null);
});
