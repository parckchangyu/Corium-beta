import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {join} from 'node:path';
import {tune} from '../../../monarch/balance.mjs';
import {orders} from '../command/skills.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const player=process.env.CORIUM_PLAYER;
const packaged=file=>readFileSync(join(player,'territos',file),'utf8');
const energy=runInNewContext(read('roster.js')+';EnergyRoster');
const units=runInNewContext((player?packaged('captains.js'):read('../../../../dist/territos/captains.js'))+';UNITS');
if(!player){
  units.push(...runInNewContext(read('../../../monarch/monarch.js').split('})();')[0]+'})();MonarchRoster'));
  tune(units,{snipers:true});
  for(const rule of orders)for(const id of rule.holders)units.find(u=>u.id===id).activeSkills.push(rule.id);
}
const shared={C01:6,C03:3,C04:5,C05:3,C07:2,C08:5};
test('Original input roster retains the 35 legacy orders for archived scenarios',()=>{
  assert.equal(units.length,80);
  const before=JSON.stringify(units),common={},specific={};
  for(const u of units){
    const id=energy.skill(u);
    assert.ok(u.activeSkills.includes('C09')&&u.activeSkills.includes(id)&&id!=='C09',u.id);
    assert.equal(id,energy.skill({...u,activeSkills:[...u.activeSkills].reverse()}));
    const choices=u.activeSkills.filter(key=>key[0]!=='C');
    if(choices.length){
      assert.deepEqual([...choices],[id],u.id);
      assert.equal(id[1],u.id[0]);
      specific[id]=(specific[id]||0)+1;
    }else common[id]=(common[id]||0)+1;
  }
  assert.deepEqual(common,shared);
  assert.equal(Object.keys(specific).length,28);
  assert.ok(Object.values(specific).every(n=>n===2));
  for(const prefix of 'UBAM'){
    const team=units.filter(u=>u.id[0]===prefix);
    assert.equal(team.length,20);
    assert.equal(team.filter(u=>energy.skill(u) in shared).length,6);
  }
  assert.equal(energy.skill({activeSkills:['C09']}),'');
  assert.equal(energy.skill(null),'');
  assert.equal(JSON.stringify(units),before);
});

if(player)test('Packaged index, reverse links, squad suggestions and signature skill conditions agree',()=>{
  const scripts=['captains.js',...['registry','abilities','actives','roles','union','black_comet','astra','monarch']
    .map(id=>'factions/'+id+'.js'),'v17/skill-catalog.js'];
  const shell=packaged('v17/shell.js');
  const tactics=shell.slice(shell.indexOf('const FormationTactics='),shell.indexOf('const Hangar='));
  const {book,rules,field,roles,factions,units}=runInNewContext([
    ...scripts.map(packaged),
    'const defaultTrooperEconomy=()=>CORIUM_RELEASE.economy,unitById=id=>UNITS.find(u=>u.id===id);',
    tactics,'({units:UNITS,book:SkillCatalog,rules:FormationTactics,field:FieldAbilities,roles:RolePassives,factions:FactionRegistry})'
  ].join('\n;'),{
    Expedition:{available:()=>[{id:'s1'}]},DECK_SIZE:5,CFG:{openingCorium:250},
    CoriumEnergy:{skill:energy.skill,detail:()=>''}
  });
  const rows=book.entries(),actives=rows.filter(s=>s.kind==='active');
  assert.equal(actives.length,80);
  assert.ok(!rows.some(s=>s.id==='C09'||s.name==='추격'));
  assert.deepEqual(Array.from(book.categories.active),['고유']);
  for(const s of actives){
    const facts=Object.fromEntries(book.facts(s));
    const owners=units.filter(u=>energy.skill(u)===s.id);
    assert.equal(s.category,'고유');
    assert.equal(s.holders.length,1);
    assert.deepEqual(Array.from(s.holders,u=>u.id).sort(),Array.from(owners,u=>u.id).sort(),s.id);
    assert.equal(facts['에너지'],'100');
    assert.equal(facts['재사용'],undefined);
    assert.ok(!facts['예약 시전']);
    assert.doesNotMatch(s.description,/누르면|직접 사용|예약 시전/);
  }
  const strike=actives.find(s=>s.id==='PU05');
  assert.ok(strike.tags.includes('제어')&&book.activeSummary(strike).includes('기절'));
  assert.equal(book.searchUnits(units,'기절').length,actives.filter(s=>s.description.includes('기절')).length);
  for(const u of units){
    const {passive,active}=book.unitSkills(u);
    assert.deepEqual(Array.from(u.actionCommands),['evade','pursue']);
    assert.deepEqual(Array.from(u.activeSkills),['P'+u.id]);
    assert.deepEqual(Array.from(active,s=>s.id),[energy.skill(u)]);
    assert.deepEqual(Array.from(rules.skills(u),s=>s.id),[energy.skill(u)]);
    assert.deepEqual(Array.from(passive,s=>s.id),Array.from(field.list(u),s=>s.id));
    assert.deepEqual(Array.from(passive,s=>s.id),[...new Set([
      ...factions.get(u.faction).passives,roles.get(u.role).id
    ])],u.id);
  }
  for(const f of factions.active()){
    const ids=factions.roster(f.id).map(u=>u.id);
    for(const suggestion of rules.suggestions(f.id,ids)){
      const report=rules.analyze(suggestion.ids);
      assert.ok(report.links.some(pair=>pair.a.id===suggestion.ids[0]&&pair.b.id===suggestion.ids[1]));
    }
  }
});
