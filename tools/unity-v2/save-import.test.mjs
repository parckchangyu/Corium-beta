import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const code=readFileSync(new URL('../../unity/Corium/Assets/Plugins/WebGL/SaveImport.jslib',import.meta.url),'utf8');
const factions=['union','black_comet','astra','monarch'];
function sample(faction='astra'){
  const prefix='UBAM'[factions.indexOf(faction)];
  return {faction,stage:8,deck:['01','02','03','04','20'].map(n=>prefix+n),rewardBook:{version:2,first:{
    's1/union/1':'paid','s1/union/2':'legacy','s1/union/4':'paid',
    's1/black_comet/16':'legacy','s1/astra/6':'paid','s1/astra/7':'paid','s1/monarch/11':'paid',
    's1/astra/21':'paid','s1/astra/8':'rejected'
  }},credits:555,other:'ignored'};
}
function run(row,{capacity=1024,raw=null,framed=false,blocked=false}={}){
  const library={},reads=[],writes=[],prompts=[];
  const record={':beta:sample':{data:sample('monarch')},named:{data:sample('union')}};
  if(row!==null)record[':field-command']={data:row};
  const window={localStorage:{getItem(k){
    reads.push(k);if(blocked)throw Error('blocked');
    return raw??JSON.stringify(record);
  },setItem(...a){writes.push(a)},removeItem(...a){writes.push(a)}},confirm(text){prompts.push(text);return false}};
  window.self=window;window.top=framed?{}:window;
  let sent=null;
  runInNewContext(code,{LibraryManager:{library},window,mergeInto:Object.assign,
    stringToUTF8:(text,address,len)=>{sent=text;assert.equal(address,8);assert.equal(len,capacity)}});
  const n=library.CoriumReadLocal1796(8,capacity);
  assert.equal(n,sent?.length??0);
  assert.deepEqual(reads,framed?[]:['beta_corium_profiles_v15']);
  assert.deepEqual(writes,[]);
  assert.deepEqual(prompts,[]);
  assert.equal(library.CoriumConfirmLocal1796(2,8,6),0);
  assert.equal(prompts.length,1);
  return sent===null?null:JSON.parse(sent);
}
test('maps the active local formation and only verified first-clear keys in each district',()=>{
  for(const [team,f] of factions.entries()){
    const data=sample(f);
    assert.deepEqual(run(data),{team,stage:8,deck:data.deck,cleared:[1,2,36,46,47,71]});
  }
});
test('all 80 independently credited wins fit the fixed buffer',()=>{
  const data=sample();
  for(const f of factions)for(let n=1;n<=20;n++)data.rewardBook.first['s1/'+f+'/'+n]='paid';
  assert.deepEqual(run(data).cleared,Array.from({length:80},(_,i)=>i+1));
});
test('account-only, blocked, embedded and malformed profiles do not transfer',()=>{
  for(const bad of [null,{},...[
    {stage:0},{stage:2.5},{stage:21},{master:true},{faction:'other'},{deck:['A01']},
    {deck:['A01','A02','A03','A03','A04']},{deck:['A01','A02','A03','B04','A05']},
    {rewardBook:{version:1,first:{}}},{rewardBook:{version:2,first:[]}}
  ].map(x=>({...sample(),...x}))])assert.equal(run(bad),null);
  for(const options of [{capacity:10},{raw:'{'},{framed:true},{blocked:true}])assert.equal(run(sample(),options),null);
});
