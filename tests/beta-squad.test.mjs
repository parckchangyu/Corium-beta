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
  assert.equal(pick.cheapest,295);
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
