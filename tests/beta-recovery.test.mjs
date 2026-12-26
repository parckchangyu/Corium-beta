import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';

const src=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const transfer=src('dist/playtest/transfer.html').split('<script>')[1].split('</script>')[0];
const portal=src('tools/lab/beta/portal.js');
const recovery=src('tools/lab/beta/recovery.js');
const ns='corium:beta:v2:';
function storage(){
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
function device(account=true){
  const localStorage=storage(),sessionStorage=storage(),els={};
  const get=id=>els[id]??={style:{}};
  const current={credits:270,deck:['U01'],faction:'union',growth:{U01:{level:7,fragments:10}},rewardBook:{xp:125,training:{claimed:true}}};
  localStorage.setItem('corium_profiles_v15',JSON.stringify({':field-command':{data:{...current,credits:350}}}));
  if(account){
    localStorage.setItem(ns+'auth',JSON.stringify({session:'A'}));
    sessionStorage.setItem(ns+'transfer',JSON.stringify({id:'pilot',session:'A',revision:2,data:current}));
  }
  let blob,target;
  runInNewContext(transfer,{
    localStorage,sessionStorage,URLSearchParams,Blob,setTimeout(){},
    location:{search:account?'?account=1':'',assign:t=>target=t},
    URL:{createObjectURL:b=>{blob=b;return 'blob:save'}},
    document:{getElementById:get,body:{append(){}},createElement:()=>({click(){},remove(){}})}
  });
  return {localStorage,sessionStorage,current,save:async()=>{
    get('save').onclick();return blob?JSON.parse(await blob.text()):null;
  },importFile:async data=>{
    await get('load').onchange({target:{files:[new Blob([JSON.stringify(data)])]}});
    return target;
  }};
}
test('Account export selects the committed 270G formation, not the old 350G local commander',async()=>{
  const d=device(),file=await d.save();
  assert.deepEqual(file.formation,d.current);
  assert.equal(file.accountId,'pilot');
  assert.equal(file.session,undefined);
  assert.equal(await d.importFile({...file,accountId:'other'}),undefined);
  assert.equal(d.sessionStorage.getItem(ns+'pendingImport'),null);
  assert.equal(await d.importFile(file),'./?portal=1#restore-profile');
  assert.deepEqual(JSON.parse(d.sessionStorage.getItem(ns+'pendingImport')).data,d.current);
});
test('Stale account exports refuse to fall back to a legacy profile',async()=>{
  const d=device();
  d.localStorage.setItem(ns+'auth',JSON.stringify({session:'B'}));
  assert.equal(await d.save(),null);
  const legacy=device(false);
  assert.equal((await legacy.save()).formation.credits,350);
  assert.equal((await legacy.save()).format,'corium-beta-1');
});
test('Conflict rows expose progress differences at the same stage and balance',()=>{
  const fn=portal.slice(portal.indexOf('  function summary('),portal.indexOf('  async function openTransfer('));
  const format=runInNewContext(src('tools/lab/beta/elite-growth.js')+'\n'+fn+';summary',{unitById:id=>({name:id}),teamName:x=>x});
  const profile=n=>({stage:1,credits:350,faction:'monarch',growth:{M01:{level:n,fragments:n+1}}});
  assert.match(format(profile(7),profile(8)),/M01 · 레어 · 조각 8/);
  assert.match(format(profile(8),profile(7)),/M01 · 에픽 · 조각 9/);
});
function roundTest(){
  const team=['U01','U02','U03','U04','U05'];
  const owner=':beta:pilot',book={epoch:'first',attempts:{}};
  const context={URL,Set,Map,activeProfile:owner,DECK_SIZE:5,CFG:{roundLimit:50},
    document:{querySelector:()=>({src:'https://example.invalid/beta-portal.js?v=unit-test'})},
    profileData:{rewardBook:book,owned:{union:team}},CampaignRewards:{version:2,allowed:()=>true}};
  const check=runInNewContext(recovery.replace('return Object.freeze({saveRound,clear,offer,hold,pending});','return valid;')+';CoriumRecovery',context);
  const match={phase:'command',winner:null,teams:['union'],squadIds:[team],stageId:1,round:2,matchMode:'campaign',
    attempt:{id:'same-match',profile:owner,mode:'campaign',faction:'union',epoch:'first',stageId:1,version:2},
    damageCues:new Map(),wallCells:new Set()};
  return {check,book,row:{build:'unit-test',match}};
}
test('Only the matching campaign, account, build and unclaimed attempt can resume',()=>{
  const {check,book,row}=roundTest();
  assert.ok(check(row));
  assert.ok(!check({...row,build:'old'}));
  for(const changes of [{rival:{}},{matchMode:'training-mock'},{matchMode:'tutorial'},{phase:'action'},{winner:1}]){
    assert.ok(!check({...row,match:{...row.match,...changes}}));
  }
  for(const changes of [{fragmentsOnly:true},{test:true},{profile:':beta:other'},{epoch:'reset'}]){
    assert.ok(!check({...row,match:{...row.match,attempt:{...row.match.attempt,...changes}}}));
  }
  book.attempts['same-match']={stageId:1};
  assert.ok(!check(row));
});

test('A visible low frame rate advances in bounded steps without replaying hidden time',()=>{
  const handlers={},battle={};
  const clock=runInNewContext(src('tools/lab/beta/frame-clock.js')+';BattleFrameClock',
    {document:{addEventListener:(name,fn)=>{handlers[name]=fn}}});
  assert.equal(clock.advance(battle,.5),0);
  assert.equal(clock.advance(battle,.05),.05);
  assert.equal(clock.advance(battle,.47),0);
  assert.equal(clock.advance(battle,.48),.2);
  assert.equal(clock.advance(battle,.47),.2);
  handlers.visibilitychange();
  assert.equal(clock.advance(battle,.47),0);
  assert.equal(clock.advance(battle,35),0);
  assert.equal(clock.advance(battle,.47),0);
  assert.equal(clock.advance({},.47),0);
});
