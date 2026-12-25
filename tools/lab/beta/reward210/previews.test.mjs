import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {join} from 'node:path';
import {supplyChoice,nextGrowth,defeatChoice} from './previews.mjs';

const rows=['A','B','C','D','E','F','G','H'].map((id,i)=>({
  id,faction:'union',role:['guard','aid','aid','fire','shock','aid','guard','aid'][i],
  hp:[10,80,75,60,50,110,70,999][i],cost:i===6?55:100,mov:i===5?4:2
}));
const ids=rows.map(u=>u.id).slice(0,5);
const unit=id=>rows.find(u=>u.id===id),stats=u=>u;
const match={matchMode:'campaign',missionStats:{},winner:1,teams:['union','other'],squadIds:[ids]};
const report={sides:[{spent:60,earned:100},{spent:40,earned:150}]};
const profile={owned:{union:[...ids,'F','G']},growth:{F:{ready:true},G:{ready:true},H:{ready:true}}};
const status=(data,id)=>data.growth[id]||{ready:false};
const choice=(m={},p=profile,r=report,deck=ids)=>defeatChoice({...match,...m},r,p,'union',deck,unit,stats);

test('Defeat previews use the first non-captain matching seat, then seat five. Nothing is saved',()=>{
  const before=JSON.stringify([profile,match,report,ids]);
  const hull=choice({endReason:'carrier-destroyed'});
  assert.equal(hull.id,'F');assert.equal(hull.seat,1);assert.equal(hull.gain,30);
  assert.equal(choice().gain,2);
  const spending=choice({},profile,{sides:[{spent:160,earned:100},report.sides[1]]});
  assert.equal(spending.id,'G');assert.equal(spending.seat,4);assert.equal(spending.gain,45);
  assert.equal(JSON.stringify([profile,match,report,ids]),before);
});

test('Skip ties, victories, AI rematches, practice, rewards in error and changed decks',()=>{
  for(const attrs of [{winner:2},{winner:0},{rival:{}},{matchMode:'friend'},{missionStats:null},{rewardFailed:true}])
    assert.equal(choice(attrs),null);
  assert.equal(choice({},{...profile,master:true}),null);
  assert.equal(choice({},{owned:{union:ids}}),null);
  assert.equal(choice({},profile,report,ids.slice().reverse()),null);
  assert.equal(choice({},profile,{sides:[report.sides[0],report.sides[0]]}),null);
});

test('Ten-draw preview ignores unowned and practice units and prefers a settled growth opportunity',()=>{
  const items=[{id:'H'},{id:'G',practice:true},{id:'A',duplicate:true},{id:'B',duplicate:false}];
  const read=p=>supplyChoice(items,p,unit,status);
  assert.deepEqual(read(profile),{id:'B',action:'new'});
  items.push({id:'F',duplicate:true},{id:'F',duplicate:true});
  const before=JSON.stringify([items,profile]);
  assert.deepEqual(read(profile),{id:'F',action:'growth'});
  assert.equal(read({...profile,master:true}),null);
  assert.equal(supplyChoice(items.slice(0,3),profile,unit,status),null);
  assert.equal(JSON.stringify([items,profile]),before);
});

test('The growth shortcut cycles through eligible permanent recruits without leveling or spending',()=>{
  const before=JSON.stringify(profile);
  const next=(id,p=profile)=>nextGrowth(unit(id),rows,p,status)?.id;
  assert.equal(next('F'),'G');assert.equal(next('G'),'F');
  assert.equal(next('H'),undefined);
  assert.equal(next('G',{...profile,master:true}),undefined);
  assert.equal(next('G',{...profile,growth:{G:{ready:true}}}),undefined);
  assert.equal(JSON.stringify(profile),before);
});

test('Assembled previews open the existing hangar and dossier', {skip:!process.env.CORIUM_PLAYER},()=>{
  for(const [name,markers] of [['shell',['compareLoss','formation(pick.id,true)','supplyChoice(items,owner']],
    ['expedition',['dataset.nextGrowth','openElite(target.id,sheetOrigin)']]]){
    const src=readFileSync(join(process.env.CORIUM_PLAYER,'territos/v17',name+'.js'),'utf8');
    new vm.Script(src);
    for(const marker of markers)assert.ok(src.includes(marker),marker);
  }
});
