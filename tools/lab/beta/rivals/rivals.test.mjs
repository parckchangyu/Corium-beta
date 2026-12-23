import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {tune} from '../../../monarch/balance.mjs';
import {installRivals} from './install.mjs';
import {orders} from '../command/skills.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const player=process.env.CORIUM_PLAYER;
const units=runInNewContext((player?readFileSync(join(player,'territos/captains.js'),'utf8'):
  read('../../../../dist/territos/captains.js'))+';UNITS');
const unitById=id=>units.find(u=>u.id===id);
if(!player){
  units.push(...runInNewContext(read('../../../monarch/monarch.js').split('})();')[0]+'})();MonarchRoster'));
  tune(units,{snipers:true});
  for(const order of orders)for(const id of order.holders)unitById(id).activeSkills.push(order.id);
}
assert.equal(units.length,80);
for(const {id,holders} of orders){
  assert.deepEqual([...units.filter(u=>u.activeSkills.includes(id)).map(u=>u.id)].sort(),[...holders].sort());
}
const teams=[...new Set(units.map(u=>u.faction))];
const FactionRegistry={active:()=>teams.map(id=>({id})),roster:id=>units.filter(u=>u.faction===id)};
let rewards;
await installRivals((file,change)=>{
  if(file==='territos/v17/rewards.js')rewards=change(read('../season-rewards.js'));
},(s,from,to)=>{assert.equal(s.split(from).length,2);return s.replace(from,()=>to)});
const boot=[
  read('../routes.js').replace('const SeasonRoutes=TrainingRoutes','const SeasonRoutes=FieldRoutes'),
  'const SEASON_COUNT=20,DECK_SIZE=5,missionNumber=n=>(n-1)%5+1;'+
  'const SQUAD_STARTERS=Object.fromEntries(Object.entries(SeasonRoutes).map(([k,row])=>[k,row.start]))',
  read('../elite-growth.js'),rewards,read('director.js'),
  '({rewards:CampaignRewards,record:RivalRecord,ai:RivalDirector})'
].join('\n;');
const {record,ai,rewards:r}=runInNewContext(boot,{unitById,FactionRegistry});

test('Every faction has distinct AI themes and varied captains without mirroring the old fixed seats',()=>{
  const titles=new Set(),captains=new Set(),squads=new Set();
  let stream=1,range=0;
  const random=()=>((stream=(Math.imul(stream,1664525)+1013904223)>>>0)/4294967296);
  for(const team of teams){
    for(let opening=0;opening<4;opening++){
      titles.add(ai.title(team,opening));
      let flexible=0;
      for(let i=0;i<400;i++){
        const ids=ai.formation(team,opening,random);
        assert.equal(ids.length,5);assert.equal(new Set(ids).size,5);
        const squad=ids.map(unitById);
        assert.ok(squad.every(u=>u.faction===team));
        assert.ok(squad.some(u=>u.rng===1)&&squad.some(u=>u.rng>1));
        captains.add(ids[0]);squads.add([...ids].sort().join('-'));
        if(new Set(squad.map(u=>u.role)).size<5)flexible++;
        if(squad[0].role==='저격')range++;
      }
      assert.ok(flexible>80);
    }
  }
  assert.equal(titles.size,16);assert.equal(captains.size,80);assert.ok(squads.size>4000);
  assert.ok(range>0);
  console.log('6400 AI formations:',captains.size,'captains,',squads.size,'unordered squads,',range,'sniper captains');
});

test('Rematch reseeds both shuffles, opposing sites and terrain independently of draws in the prior game',()=>{
  const keys={home:3,terrain:5489,hands:[10,38]};
  function run(){
    const opt=ai.settings(keys);
    const hands=opt.deckRandom.map(random=>Array.from({length:9},()=>random()));
    assert.notDeepEqual(hands[0],hands[1]);
    assert.deepEqual([...opt.sites],[3,1]);assert.equal(opt.environmentSeed,5489);
    return hands;
  }
  assert.deepEqual(run(),run());
});

test('The weekly badge changes on Monday UTC, requires a win and preserves the original settlement date',()=>{
  const monday=Date.UTC(2026,11,21);
  assert.equal(record.stamp(monday-1).week+1,record.stamp(monday).week);
  const d=r.normalize({faction:'union',stage:1,journal:{},growth:{}});
  const match={recordEndedAt:monday,squadIds:[[],['A01']],carrierHP:[800,120],carrierMaxHP:800,
    richDeposits:[240,0],captains:[{side:0,eliteKills:1}]};
  const a={id:'a1',epoch:d.rewardBook.epoch,version:r.version,faction:'union',stageId:1,seasonId:'s1',
    leader:'U01',mode:'arena',result:'loss',round:5,engagement:record.snapshot(match)};
  r.settle(d,a);
  assert.equal(record.current(d,monday).earned,false);
  assert.equal(record.current(d,monday).row.loss,1);
  a.result='win';a.id='a2';
  r.settle(d,a);
  const snapshot=JSON.stringify(d);
  r.settle(d,a);
  assert.equal(JSON.stringify(d),snapshot);
  assert.equal(record.current(d,monday).earned,true);
  assert.equal(record.current(d,monday).row.win,1);
  assert.equal(record.current(d,monday+7*86400000).earned,false);
  assert.equal(record.current(d,Date.UTC(2027,0,1)).row.win,0);
  const restored=r.normalize(JSON.parse(snapshot));
  assert.equal(restored.rewardBook.rivals.recent.length,2);
  assert.deepEqual(restored.rewardBook.rivals,d.rewardBook.rivals);
  assert.equal(record.current(restored,monday).weeks.length,1);
  r.settle(restored,{...a,mode:'campaign',id:'a3',objectiveMet:true});
  assert.equal(record.current(restored,monday).row.win,2);
  assert.equal(record.current(restored,monday).weeks.length,1);
  assert.equal(record.current(restored,monday).row.leaders.length,1);
  assert.ok(r.medal(restored,'union',1));
  for(const flags of [{test:true},{mode:'duel'},{mode:'tutorial'},{epoch:'stale'},
                      {fragmentsOnly:true,captain:'U01'}]){
    r.settle(restored,{...a,id:'a4',...flags});
    assert.equal(record.current(restored,monday).row.win,2);
  }
});

test('Unknown, expired and malformed entries cannot fill history or inject UI labels',()=>{
  const book=record.clean({months:[{month:202613,win:1},{month:202603,win:-1,loss:2,draw:2}],
    weeks:['X',-5,2800,2800,null],recent:[{month:202601,id:'x',foe:'<button>'},null]}, {});
  assert.deepEqual([...book.weeks],[2800]);assert.equal(book.months.length,0);assert.equal(book.recent.length,0);
  const fresh=r.normalize({faction:'union',stage:1,journal:{},growth:{}});
  for(let i=0;i<60;i++){
    const month=202001+Math.floor(i/12)*100+i%12;
    r.settle(fresh,{id:'b'+i,epoch:fresh.rewardBook.epoch,version:r.version,faction:'union',stageId:1,
      seasonId:'s1',leader:'U01',mode:'arena',result:'win',round:5,
      engagement:{month,week:2600+i,foe:'B01',met:true}});
  }
  const copy=r.normalize(JSON.parse(JSON.stringify(fresh)));
  const recordBook=copy.rewardBook.rivals;
  assert.equal(recordBook.weeks.length,53);assert.equal(recordBook.recent.length,8);
  assert.equal(recordBook.months.length,12);
  assert.equal(Object.keys(copy.rewardBook.attempts).length,60);
});
