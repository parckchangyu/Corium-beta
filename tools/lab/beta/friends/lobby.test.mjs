import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('lobby.js',import.meta.url),'utf8')
  .replace('Object.freeze({mount,refresh,error})','{init,selectTeam,valid,readCode,values:()=>draft}');
function fixture(master=false){
  const owned={union:['U01','U02','U03','U04','U05','U06'],astra:['A01','A02','A03','A04','A05']};
  const profile={owned,master},practiceSquads=new WeakMap();
  const normal={faction:'union',activePreset:3,deck:owned.union.slice(1).reverse(),
    presets:{'union|1':owned.union.slice(0,5),'union|2':['U05','U05','U07','A05','U03'],'astra|3':[]}};
  if(master)practiceSquads.set(profile,{normal});
  const ctx={activeProfile:':beta:pilot',profileData:profile,practiceSquads,
    prefFaction:master?'astra':'union',activePreset:master?2:3,DECK_SIZE:5,stage:1,SEASON_COUNT:20,
    FactionRegistry:{active:()=>Object.keys(owned).map(id=>({id})),roster:k=>owned[k].map(id=>({id}))},
    CampaignRewards:{starters:owned},presetDeck:(team,n)=>{
      assert.ok(!master,'never read the practice deck');
      return team===normal.faction&&n===normal.activePreset?normal.deck:normal.presets[team+'|'+n]??(n===1?owned[team]:null);
    }};
  const api=vm.runInNewContext(source+';CoriumLobby',ctx);
  api.init();
  return {api,normal};
}
for(const master of [false,true])test('Lobby reads owned saved formations and preserves vacancies, practice='+master,()=>{
  const {api,normal}=fixture(master),snapshot=JSON.stringify(normal);
  assert.equal(api.values().slot,3);assert.equal(api.values().captain,'U06');
  assert.deepEqual([...api.values().ids],normal.deck);assert.ok(api.valid());
  api.selectTeam('union',2);
  assert.deepEqual([...api.values().ids],['U05','U03']);assert.ok(!api.valid());
  api.selectTeam('astra',3);assert.ok(!api.valid());assert.equal(api.values().ids.length,0);
  api.selectTeam('astra',1);assert.ok(api.valid());assert.equal(api.values().captain,'A01');
  api.selectTeam('union');assert.equal(api.values().slot,2);
  api.selectTeam('union',1);api.values().ids.reverse();
  assert.equal(JSON.stringify(normal),snapshot);
});
test('Direct join accepts the displayed code or link, preserves older invites and rejects ambiguous symbols',()=>{
  const {readCode}=fixture().api;
  for(const code of ['ab3d-ef58',' AB3D EF58 ','https://example.test/#friend=AB3DEF58',
    'ａｂ３Ｄ－ＥＦ５８','ab3d‑ef58','AB3D\u200bEF58','https://example.test/#friend=ab3d%20ef58'])assert.equal(readCode(code),'AB3DEF58');
  assert.equal(readCode('a021-AbCd_EfgHiJ'),'a021-AbCd_EfgHiJ');
  for(const code of ['oi0l1abc','abc','','<script>','ABCDEFG*','ABCD22222','ß234567','x#friend=%dZ'])assert.equal(readCode(code),'');
});
