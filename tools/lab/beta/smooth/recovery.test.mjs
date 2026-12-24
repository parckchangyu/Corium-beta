// Browser lifecycle regressions. A suspended tab may receive no animation
// frame, blur or visibility event between pagehide and pageshow.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../recovery.js',import.meta.url),'utf8');
function harness(mode='campaign'){
  const events={},titles=[],requests=[];
  const listen=(type,fn)=>{events[type]=fn};
  const context={
    URL,addEventListener:listen,matchMedia:()=>({addEventListener:listen}),
    $:()=>({classList:{contains:()=>true}}),
    state:{matchMode:mode,winner:null},c:{},
    CoriumThree:{fieldAvailability:()=>context.status},status:'painted',
    document:{
      addEventListener:listen,
      querySelector:q=>q.startsWith('script')?{src:'https://example.invalid/beta-portal.js?v=test'}:null,
      body:{append(){}},
      createElement:()=>({
        setAttribute(k,value){if(k==='aria-label')titles.push(value)},
        querySelector:()=>({append(){}}),showModal(){},close(){},remove(){}
      })
    },
    activeProfile:':beta:pilot',profileData:{},indexedDB:{open(){const r={};requests.push(r);return r}}
  };
  runInNewContext(source,context);
  return {events,titles,context,requests,...context.CoriumRecovery};
}

test('Resuming skips the stale local frame but never stalls an online match',()=>{
  for(const mode of ['campaign','training-mock','tutorial','friend','duel']){
    const {events,hold}=harness(mode);
    const local=!['friend','duel'].includes(mode);
    assert.equal(hold(0),false);
    events.pagehide();
    assert.equal(hold(50),local);
    events.pageshow();
    assert.equal(hold(30000),local);
    assert.equal(hold(30016),false);
    events.change();
    assert.equal(hold(30032),local);
    assert.equal(hold(30048),false);
  }
});

test('The loader excludes locked time but still offers retry after 15 visible seconds',()=>{
  const {events,hold,context,titles}=harness();
  context.status='loading';
  assert.equal(hold(0),true);
  context.document.hidden=true;
  events.visibilitychange();
  context.document.hidden=false;
  events.visibilitychange();
  assert.equal(hold(90000),true);
  assert.equal(hold(104999),true);
  assert.deepEqual(titles,['전장 준비 중']);
  assert.equal(hold(105001),true);
  assert.deepEqual(titles,['전장 준비 중','전장을 불러오지 못했어요']);
  context.status='painted';
  assert.equal(hold(105020),false);
});

test('A temporary IndexedDB error or forced close does not poison the next checkpoint',async()=>{
  const {offer,context,requests}=harness();
  const owner=context.activeProfile;
  let read=offer('test',owner);
  requests[0].onerror();
  await read;
  read=offer('test',owner);
  assert.equal(requests.length,2);
  const db={transaction(){throw Error('suspended')}};
  requests[1].result=db;
  requests[1].onsuccess();
  await read;
  db.onclose();
  read=offer('test',owner);
  assert.equal(requests.length,3);
  requests[2].onerror();
  await read;
});
