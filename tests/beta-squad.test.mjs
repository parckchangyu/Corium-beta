import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {integrate} from '../tools/lab/beta/integrate.mjs';
import {tune} from '../tools/monarch/balance.mjs';

const read=p=>readFileSync(p,'utf8');
const built=new Map();
await integrate(p=>read('dist/'+p),(p,s)=>built.set(p,s),p=>read('tools/lab/beta/'+p));
const shell=built.get('territos/v17/shell.js');
const units=runInNewContext(read('dist/territos/captains.js')+';UNITS');
units.push(...runInNewContext(read('tools/monarch/monarch.js').split('})();')[0]+'})();MonarchRoster'));
tune(units);
const registry={roster:f=>units.filter(u=>u.faction===f),get:id=>({n:id})};
const squad=shell.slice(shell.indexOf('function recommendSquad('),shell.indexOf('function deckScreen('));
const recommend=runInNewContext(squad+';recommendSquad',{FactionRegistry:registry,DECK_SIZE:5});

test('BETA recommendations keep all 80 captain choices, faction, ownership and engagement ranges',()=>{
  const owned=units.map(u=>u.id);
  for(const captain of units){
    const {ids,roles,melee,ranged}=recommend(captain.faction,owned,[captain.id],300);
    assert.equal(ids[0],captain.id);
    assert.equal(new Set(ids).size,5);
    assert.ok(ids.every(id=>registry.roster(captain.faction).some(u=>u.id===id)));
    assert.equal(roles,5);
    assert.ok(melee>0&&ranged>0);
  }
  const five=['B01','B06','B12','B15','B20'];
  assert.deepEqual([...recommend('black_comet',five,[...five],300).ids],five);
  assert.equal(recommend('black_comet',five.slice(1),[],300),null);
  const unlocked=[...five,'B09','B19'];
  const proposed=recommend('black_comet',unlocked,['B01'],300);
  assert.equal(proposed.ranged,2);
  assert.ok(proposed.ids.every(id=>unlocked.includes(id)));
});

test('BETA opening pairs matter even when both candidates are affordable alone',()=>{
  // Either assault candidate fills the same seat, but only U06 can open with U15.
  const owned=['U01','U05','U06','U12','U15','U17'],current=owned.filter(id=>id!=='U06');
  const pick=recommend('union',owned,current,300);
  assert.ok(pick.ids.includes('U06')&&!pick.ids.includes('U05'));
  // U17 + U15 is now affordable even in the original squad. U06 opens
  // two additional pairs, including the 290-Corium U06 + U15 pair.
  assert.equal(pick.cheapest,285);
  const withU20=owned.map(id=>id==='U17'?'U20':id);
  const alt=withU20.filter(id=>id!=='U06');
  assert.equal(recommend('union',alt,alt,300).cheapest,320);
  const opening=recommend('union',withU20,alt,300);
  assert.ok(opening.ids.includes('U06')&&!opening.ids.includes('U05'));
  assert.equal(opening.cheapest,290);
  assert.deepEqual([...recommend('union',owned,pick.ids,300).ids],[...pick.ids]);
  assert.deepEqual(current,['U01','U05','U12','U15','U17']);
});

test('BETA squad review, cancellation and failed save preserve the active deck and other presets',async()=>{
  const before=['U01','U02','U03','U04','U05'],other=['U12','U16','U19'];
  const data={deck:before.slice(),presets:{'union|1':before.slice(),'union|2':other}};
  const cancel={},apply={};
  const dialog={isConnected:true,showModal(){this.open=true},close(){this.open=false},setAttribute(){},
    querySelector:selector=>selector==='#applySquad'?apply:cancel};
  let saves=0;
  const ctx={deck:before.slice(),profileData:data,prefFaction:'union',activePreset:1,DECK_SIZE:5,
    CFG:{openingCorium:300},FactionRegistry:registry,usableRoster:f=>registry.roster(f).map(u=>u.id),
    sameData:(a,b)=>JSON.stringify(a)===JSON.stringify(b),document:{createElement:()=>dialog},
    unitById:id=>units.find(u=>u.id===id),squadNames:['알파'],PortraitArt:{url:id=>id},pane:{append(){},querySelector(){}},
    $:()=>null,renderMenu(){},rejectAction(){},uiSound(){},Feedback:{enter(){}},
    savePreset(){saves++;data.deck=ctx.deck.slice();data.presets['union|1']=ctx.deck.slice();return saves>1}};
  const preview=runInNewContext(squad+';previewSquad',ctx);
  preview();assert.ok(dialog.open);
  assert.equal((dialog.innerHTML.match(/data-member=/g)||[]).length,5);
  cancel.onclick();assert.equal(saves,0);assert.deepEqual(ctx.deck,before);
  preview();await apply.onclick();assert.equal(saves,1);
  assert.deepEqual([...ctx.deck],before);assert.deepEqual([...data.deck],before);
  assert.deepEqual([...data.presets['union|1']],before);
  apply.disabled=false;
  preview();await apply.onclick();
  assert.equal(saves,2);assert.notDeepEqual([...ctx.deck],before);
  assert.deepEqual([...data.presets['union|1']],[...ctx.deck]);
  assert.deepEqual(data.presets['union|2'],other);
  apply.disabled=false;
  ctx.deck=before.slice();
  ctx.savePreset=async()=>{
    ctx.profileData={deck:other.slice(),presets:{}};
    ctx.deck=other.slice();
    return false;
  };
  preview();await apply.onclick();
  assert.equal(dialog.open,false);
  assert.deepEqual(ctx.deck,other);
  // Involuntary practice expiry replaces the preset bank without replacing
  // the profile object. A stale failure must not put locked seats back.
  apply.disabled=false;
  ctx.deck=before.slice();
  ctx.profileData.presets={'union|1':other};
  ctx.savePreset=async()=>{
    ctx.profileData.presets={'union|1':before.slice()};
    ctx.deck=before.slice();
    return false;
  };
  preview();await apply.onclick();
  assert.equal(dialog.open,false);
  assert.deepEqual(ctx.profileData.presets['union|1'],before);
});

test('BETA battle actions depend on outcome, campaign access and mode, independent of reward receipts',()=>{
  const src=shell.slice(shell.indexOf('function showBattleReport('),shell.indexOf('function renderMenu('));
  const view={querySelectorAll:()=>[],querySelector:()=>({}),dataset:{}};
  const side={roster:[],ore:10};
  const ctx={state:{stageId:1,round:1,elapsed:20},accessStage:n=>n===2,missionTitle:String,
    battleSummary:()=>({win:true,sides:[side,side]}),missionNumber:n=>(n-1)%5+1,
    reportReward:()=>'',FieldStudy:{period:()=>0,labels:[]},$:()=>({})};
  const show=runInNewContext(src+';showBattleReport',ctx);
  function buttons(){
    show(view);
    return [...view.innerHTML.matchAll(/id="(editSquad|nextMission|backLobby|retryStage|againAI)"/g)].map(m=>m[1]);
  }
  for(const receipt of [null,{fragmentsOnly:true},{total:30}]){
    ctx.state.receipt=receipt;
    assert.deepEqual(buttons(),['editSquad','nextMission','backLobby']);
  }
  ctx.state.receipt=null;
  ctx.state.stageId=2; // Destination locked while the first clear is still pending.
  assert.deepEqual(buttons(),['editSquad','backLobby']);
  ctx.accessStage=()=>true;
  for(const n of [5,10,15,20]){
    ctx.state.stageId=n;
    assert.deepEqual(buttons(),['editSquad','backLobby']);
  }
  ctx.state.stageId=1;
  ctx.state.rival={picks:[0]};
  assert.deepEqual(buttons(),['againAI','editSquad','backLobby']);
  delete ctx.state.rival;
  ctx.battleSummary=()=>({win:false,sides:[side,side]});
  assert.deepEqual(buttons(),['retryStage','editSquad','backLobby']);
  ctx.battleSummary=()=>({win:true,duel:true,sides:[side,side]});
  assert.deepEqual(buttons(),['backLobby']);
});

// Execute the shipped account switch and profile writer, including sync and
// delayed storage paths. The service itself is never contacted.
function profileSession(program){
  const storage=()=>{
    const map=new Map();
    return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  };
  const portal=read('tools/lab/beta/portal.js');
  const accountSwitch=portal.slice(portal.indexOf('  function setMaster('),portal.indexOf('  async function lockLab('));
  const ctx={assert,legacyMissions:[1],UNITS:units,unitById:id=>units.find(u=>u.id===id),
    FactionRegistry:{...registry,active:()=>['union','astra'].map(id=>({id}))},
    document:{getElementById:()=>null},sessionStorage:storage(),localStorage:storage(),
    pane:{querySelector:()=>null},Feedback:{enter(){}},uiSound(){},previousProgress:()=>null,start(){},end(){},header(){},renderMenu(){},rejectAction(){},toast(){}};
  return runInNewContext(read('tools/lab/beta/routes.js')+`
    const SEASON_COUNT=20,DECK_SIZE=5,missionNumber=n=>(n-1)%5+1;
    const SQUAD_STARTERS=Object.fromEntries(Object.entries(SeasonRoutes).map(([k,p])=>[k,p.start]));
    let masterKey='',cloudReady=true;
  `+built.get('territos/v17/rewards.js')+built.get('territos/commander.js')+accountSwitch+`
    const seats=()=>JSON.stringify([prefFaction,activePreset,deck,profileData.presets,stage]);
    const persisted=()=>readProfiles()[activeProfile].data;
    (async()=>{${program}})();
  `,ctx);
}

test('Master seats stay out of campaign storage through reload, profile switches and expiry',()=>profileSession(`
  selectPreset(2);
  assert.ok(selectSquadCaptain('U17'));
  stage=11;savePreset();
  const normal=seats(),account=activeProfile;
  setMaster('grant');
  deck=['U12','U15','U19','U01','U06'];savePreset();
  assert.ok(canLaunch());
  assert.ok(selectSquadCaptain('U19'));
  selectPreset(3,'astra');
  deck=['A01','A02','A03','A04','A05'];stage=20;savePreset();
  const master=seats();
  assert.equal(persisted().deck[0],'U17');
  assert.equal(persisted().faction,'union');
  assert.equal(persisted().activePreset,2);
  assert.equal(persisted().stage,11);
  assert.equal(persisted().master,false);
  assert.ok(!persisted().presets['astra|3']);
  assert.ok(!persisted().owned.union.includes('U19'));
  setMaster('');
  assert.equal(seats(),normal);assert.ok(canLaunch());
  assert.equal(selectSquadCaptain('U19'),false);
  loadProfile(account);
  assert.equal(seats(),normal);
  setMaster('fresh-grant');
  assert.equal(seats(),master);assert.ok(canLaunch());
  selectPreset(2,'union');assert.equal(deck[0],'U19');
  setMaster('');
  assert.equal(seats(),normal);
  const other=':beta:other',db=readProfiles();
  db[other]={data:SESSION_DEFAULT()};localStorage.setItem(PROFILE_DB,JSON.stringify(db));
  profileDb=db;loadProfile(other);setMaster('other-grant');
  assert.equal(prefFaction,'union');assert.equal(activePreset,1);
  assert.equal(deck[0],'U01');assert.ok(!profileData.presets['union|2']);
`));

test('Old locked full formations recover from owned starters and preserve intentional partial seats',()=>profileSession(`
  const locked=['U17','U12','U15','U19','U01'];
  const old=SESSION_DEFAULT();old.deck=locked;
  old.presets={'union|1':locked,'union|2':['U06','U12'],'union|3':[]};
  profileDb[activeProfile].data=old;loadProfile(activeProfile);
  assert.ok(canLaunch());assert.equal(deck[0],'U17');
  assert.ok(profileData.presets['union|1'].every(id=>usableRoster('union').includes(id)));
  assert.equal(profileData.presets['union|2'].join(),'U06');
  assert.equal(profileData.presets['union|3'].length,0);
  setMaster('grant');setMaster('');
  selectPreset(2);assert.equal(deck.join(),'U06');assert.ok(!canLaunch());
  await pickFighter('U12');assert.equal(deck.join(),'U06');
  deck.push('U12');await pickFighter('U12');assert.equal(deck.join(),'U06');
`));

test('Failed captain saves restore seats, preset and launch state without reverting another profile',()=>profileSession(`
  const write=profileWrite,first=seats();
  profileWrite=()=>false;
  assert.equal(selectSquadCaptain('U06'),false);
  assert.equal(seats(),first);assert.ok(canLaunch());
  assert.equal(profileData.deck[0],'U01');assert.equal(profileBaseline.deck[0],'U01');
  profileWrite=write;selectPreset(2);assert.ok(selectSquadCaptain('U17'));
  const prior=seats();
  let finish;
  profileWrite=()=>new Promise(resolve=>{finish=resolve});
  const pending=selectSquadCaptain('U06');
  assert.ok(!canLaunch());assert.equal(selectSquadCaptain('U10'),false);
  finish(false);assert.equal(await pending,false);
  assert.equal(seats(),prior);assert.ok(canLaunch());
  profileWrite=()=>Promise.reject(Error('storage'));
  assert.equal(await selectSquadCaptain('U06'),false);
  assert.equal(seats(),prior);assert.equal(profileBaseline.deck[0],'U17');
  await pickFighter('U01');assert.equal(seats(),prior);
  profileWrite=()=>new Promise(resolve=>{finish=resolve});
  const stale=selectSquadCaptain('U06');
  profileWrite=write;loadProfile(activeProfile);selectPreset(1);
  const refreshed=seats();finish(false);await stale;
  assert.equal(seats(),refreshed);assert.ok(canLaunch());
  assert.ok(selectSquadCaptain('U06'));loadProfile(activeProfile);
  assert.equal(deck[0],'U06');
`));

test('Failed preset and faction changes restore the active slot, selection and saved campaign',()=>profileSession(`
  const write=profileWrite,messages=[];
  rejectAction=message=>messages.push(message);
  assert.ok(selectSquadCaptain('U17'));
  selectPreset(2);assert.ok(selectSquadCaptain('U06'));
  selectPreset(1);stage=11;savePreset();
  const original=seats();
  let resolve;
  profileWrite=()=>new Promise(done=>{resolve=done});
  const pending=selectPreset(2);
  assert.ok(!canLaunch());
  assert.equal(selectPreset(1,'astra'),false);
  assert.equal(selectSquadCaptain('U10'),false);
  assert.equal(deck[0],'U06');
  resolve(false);assert.equal(await pending,false);
  assert.equal(seats(),original);assert.equal(profileData.deck[0],'U17');assert.ok(canLaunch());
  profileWrite=()=>{throw Error('local write unavailable')};
  assert.equal(changeFaction('astra'),false);
  assert.equal(seats(),original);assert.equal(messages.length,2);
  assert.equal(profileData.faction,'union');assert.equal(profileData.activePreset,1);
  assert.equal(profileData.stage,11);
  profileWrite=write;
  loadProfile(activeProfile);assert.equal(seats(),original);
  selectPreset(2);assert.equal(deck[0],'U06');
`));

test('Practice activation and subsequent settings writes wait for a failed captain edit to roll back',()=>profileSession(`
  const write=profileWrite,prior=seats();
  let resolve;
  profileWrite=()=>new Promise(done=>{resolve=done});
  const edit=selectSquadCaptain('U06');
  profileWrite=write;
  const entered=waitForProfileWrites(activeProfile).then(()=>setMaster('grant'));
  sound=false;
  const settings=storeProfile();
  await Promise.resolve();assert.ok(!profileData.master);
  resolve(false);
  assert.equal(await edit,false);
  assert.ok(await settings);await entered;
  assert.ok(profileData.master);assert.equal(deck[0],'U01');
  setMaster('');
  assert.equal(seats(),prior);assert.ok(canLaunch());
  assert.equal(persisted().deck[0],'U01');assert.equal(persisted().sound,false);
  assert.equal(profileWrites.size,0);
`));
