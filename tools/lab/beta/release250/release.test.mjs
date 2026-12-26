import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {costDifference250,matchup250,pilotRate250} from './player.mjs';
import {createFilm} from './replay.mjs';

const read=p=>readFileSync(join(process.env.CORIUM_PLAYER,p),'utf8');
const shell=read('territos/v17/shell.js');
const start=shell.indexOf('const BattleMerit='),end=shell.indexOf('function showOutcomePopup()');
const {BattleMerit,defeatChoice}=runInNewContext(shell.slice(start,end)+';'+
  shell.slice(shell.indexOf('function defeatChoice('),shell.indexOf('function showBattleReport('))+
  ';({BattleMerit,defeatChoice})');
test('A production or training bill is not evidence for swapping a costly elite',()=>{
  const ids=['a','b','c','d','e'];
  const m={winner:1,matchMode:'campaign',missionStats:{},squadIds:[ids],teams:['union','astra'],
    endReason:'ore-goal',spending250:[[1200,80,0,600],[100,80,0,0]],coriumSpent:[1880,180]};
  const report={sides:[{spent:1880,earned:5000,ore:3100,side:0,rich:80},{spent:180,earned:4900,ore:5010,side:1,rich:80}]};
  const unit=id=>({id,role:'수호',faction:'union',mov:2,cost:id==='x'?30:120});
  const choose=()=>defeatChoice(m,report,{owned:{union:[...ids,'x']}},'union',ids,unit,u=>u);
  assert.equal(choose(),null);
  assert.match(BattleMerit.note(m,report),/트루퍼 생산.*추가 지출/);
  assert.equal(costDifference250(m).gap,1100);
  m.spending250[0]=[100,1780,0,0];
  assert.equal(choose().id,'x');
  assert.match(BattleMerit.note(m,report),/엘리트 출격/);
  m.coriumSpent[0]++;
  assert.equal(choose(),null);assert.equal(costDifference250(m),null);
});
test('The active field and reference engine book the same four classes without changing prices',()=>{
  for(const file of ['campaign-study.js','territos/battle-v15.js']){
    const code=read(file);
    const run=runInNewContext('s=>{const state=s;'+code.slice(code.indexOf('function spendCorium('),code.indexOf('function deployCost('))+
       ';for(let i=0;i<4;i++)spendCorium(0,20+i,i)}');
    const state={matchMode:'campaign',corium:[500,500],coriumSpent:[0,0]};
    run(state);assert.deepEqual(state.corium,[414,500]);
    assert.equal(JSON.stringify(state.spending250),'[[20,21,22,23],[0,0,0,0]]');
    assert.deepEqual(state.coriumSpent,[86,0]);
    const test={matchMode:'friend',corium:[500,500],coriumSpent:[0,0]};
    run(test);assert(!test.spending250);
  }
});
test('Tactical selection scores two distinct people, never one unit acting twice',()=>{
  const vs=matchup250('astra',[]),a={role:'돌격',rng:3},b={role:'화력',rng:2};
  assert(vs.score([a])<vs.score([a,b]));
  for(const f of ['union','black_comet','monarch'])assert.ok(matchup250(f,[a,b]).title);
});
test('Autofill preserves captain, legal roster and retained seat order for every matchup',()=>{
  const recommend=runInNewContext(shell.slice(shell.indexOf('function recommendSquad('),shell.indexOf('function previewSquad('))+';recommendSquad',{
    DECK_SIZE:5,FactionRegistry:{roster:()=>['지원','화력','수호','제어','돌격','저격','화력','화력'].map((role,i)=>({id:i+1,cost:100+10*i,mov:i%4+1,rng:i%3+1,role}))}
  });
  for(const f of ['union','black_comet','astra','monarch']){
    const active=[4,3,1,5,2],owned=[1,2,3,4,5,6,7];
    const r=recommend('friendly',owned,active,200,matchup250(f,[])).ids;
    assert.equal(r[0],4);assert.equal(new Set(r).size,5);assert(r.every(id=>owned.includes(id)));
    assert.deepEqual([...r].filter(id=>active.includes(id)),active.filter(id=>r.includes(id)));
  }
});
test('Round film is bounded, sampled, read-only and isolated from retry, training, friend and pause',()=>{
  const film=createFilm(s=>({x:s.x}));
  const s={matchMode:'campaign',fieldRecord:{},viewSide:0,elapsed:0,round:1,phase:'command',winner:null,x:2};
  for(const condition of [{matchMode:'friend'},{matchMode:'tutorial'},{viewSide:1},{winner:0},{pause:true}]){
    const ignored={...s,...condition};film.recordClip(ignored);assert.equal(film.roll(ignored,1).length,0);
  }
  const serial=JSON.stringify(s);
  film.recordClip(s);film.recordClip(s);
  assert.equal(serial,JSON.stringify(s));
  assert.equal(film.roll(s,1).length,1);
  s.x=3;s.phase='action';
  for(let i=1;i<3000;i++){s.elapsed=i*.05;film.recordClip(s)}
  assert.equal(film.roll(s,1).length,32);assert.equal(film.roll(s,1)[0].frame.x,2);
  assert.equal(film.roll({...s},1).length,0);
  s.round++;film.recordClip(s);
  assert.equal(film.roll(s,2).length,1);
});
test('Idle painting changes only the opted-in campaign command window',()=>{
  const s={matchMode:'campaign',phase:'command',left:12},view={fps:30,endurance:true};
  assert.equal(pilotRate250(s,view,5000,0),20);assert.equal(pilotRate250(s,view,5000,4900),30);
  assert.equal(pilotRate250(s,{fps:60},5000,0),60);
  for(const attr of [{phase:'action'},{matchMode:'friend'},{matchMode:'tutorial'},{left:5},{pause:true},{ready:[true]}])
    assert.equal(pilotRate250({...s,...attr},view,5000,0),30);
});
test('the packaged dossier and captain preview use shard promotions without stat or level gains',()=>{
  const dossier=read('territos/v17/expedition.js');
  const panel=dossier.slice(dossier.indexOf('function growthStats('),dossier.indexOf('function archive('));
  assert.match(panel,/id="eliteLevel"[^>]*>\$\{owned\(u\)\?g\.rarity/);
  assert.match(panel,/rankTrack/);
  assert.doesNotMatch(panel,/eliteGain|성장 증가량|Lv\.|레벨순|action==='promote'/);
  const preview=shell.slice(shell.indexOf('function growthPath('),shell.indexOf('function summary(r)'));
  const status={};
  const path=runInNewContext(preview+';growthPath',{
    EliteGrowth:{status:()=>status},CampaignRewards:{hasRegion:()=>true}
  });
  Object.assign(status,{rarity:'커먼',next:'언커먼',fragments:25,cost:15,ready:true});
  assert.equal(path({},'U01'),'커먼 → 언커먼 · 조각 15개 사용');
  Object.assign(status,{rarity:'언커먼',next:'레어',fragments:10,cost:30,ready:false});
  assert.match(path({},'U01'),/^레어까지 20조각/);
  assert.equal(path({master:true},'U01'),'');
  Object.assign(status,{next:null,cost:null});
  assert.equal(path({},'U01'),'');
});
