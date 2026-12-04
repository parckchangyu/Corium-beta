import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = name => readFileSync(new URL('../dist/territos/' + name, import.meta.url),'utf8');
function migrated(version, data) {
  const context = vm.createContext({ previous:{version,data} });
  vm.runInContext(['v17/season.js','v17/rewards.js','captains.js', 'factions/registry.js','factions/abilities.js','factions/actives.js','factions/roles.js', 'factions/union.js', 'factions/black_comet.js', 'factions/astra.js'].map(source).join('\n'), context);
  vm.runInContext('const unitById=id=>UNITS.find(u=>u.id===id);',context);
  vm.runInContext(source('legacy.js'), context);
  // Use the new-profile defaults shipped in the live build.
  const defaults = source('commander.js').split('let activeProfile')[0];
  vm.runInContext(defaults, context);
  return JSON.parse(vm.runInContext('JSON.stringify(inheritProgress(SESSION_DEFAULT(),previous))',context));
}
test('v0.13 keeps credits, unlocked stages and a partially filled active preset', () => {
  const data = migrated(13,{credits:0, faction:'blackcomet', owned:['bc_assassin'],deck:['bc_assassin'],
    activePresetId:'blackcomet-2', presets:[{id:'blackcomet-2', faction:'blackcomet', deck:['bc_assassin']}],
    campaign:{cleared:[1,2],selectedStage:3}});
  assert.equal(data.credits,0);
  assert.equal(data.activePreset,2);
  assert.deepEqual(data.deck,['B10']);
  assert.deepEqual(data.presets['black_comet|2'],['B10']);
  assert.ok(data.owned.black_comet.includes('B10'));
  assert.equal(data.stage,3);
  assert.equal(data.unlocked,3);
});
test('v0.14 keeps legitimate edited decks, including units beyond the starter eight', () => {
  const data = migrated(14,{faction:'astra',deck:['A20','A05'],stage:8,unlocked:4,sound:false});
  assert.deepEqual(data.deck,['A20','A05']);
  assert.ok(data.owned.astra.includes('A20'));
  assert.equal(data.stage,4);
  assert.equal(data.sound,false);
});
test('roster has three draw pools of twenty captains', () => {
  const result = vm.runInNewContext(source('captains.js') + ";JSON.stringify(Object.keys(ART).map(f=>UNITS.filter(u=>u.faction===f).length))");
  assert.deepEqual(JSON.parse(result),[20,20,20]);
});
