// Run against a packaged Three.js player, after all roster/ability adapters.
// node tools/lab/beta/hangar/check.mjs <pages-directory>
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(join(process.argv[2],'territos',file),'utf8');
const roster=runInNewContext(read('captains.js')+';UNITS');
const {SQUAD_STARTERS,DECK_SIZE}=runInNewContext(read('v17/season.js').split('const SEASON_COUNT=')[0]+';({SQUAD_STARTERS,DECK_SIZE})');
const openingCorium=Number(read('battle-v15.js').match(/const CFG=\{openingCorium:(\d+)/)[1]);
const factions=Object.keys(SQUAD_STARTERS),teams=Object.fromEntries(factions.map(team=>[team,roster.filter(u=>u.faction===team)]));
const unitById=id=>roster.find(u=>u.id===id);
const context={unitById,DECK_SIZE,CFG:{openingCorium},
  FactionRegistry:{roster:team=>teams[team],active:()=>factions.map(id=>({id}))},
  FieldAbilities:{activeList:u=>u.activeSkills.map(id=>({id}))}};
const shell=read('v17/shell.js');
const rules=runInNewContext(shell.slice(shell.indexOf('const FormationTactics='),shell.indexOf('const Hangar='))+';FormationTactics',context);
const before=JSON.stringify(roster);
let combinations=0,checks=0;
for(const [team,units] of Object.entries(teams)){
  const own=units.map(u=>u.id),start=SQUAD_STARTERS[team];
  for(let size=5;size<=units.length;size++){
    const unlocked=[...start,...own.filter(id=>!start.includes(id))].slice(0,size);
    const decks=rules.suggestions(team,unlocked);
    assert.equal(decks.length,2);
    for(const {ids,filled} of decks){
      assert.ok(rules.valid(ids,team)&&rules.valid(filled,team));
      assert.ok(filled.every(id=>unlocked.includes(id)));
      const stats=rules.analyze(ids);
      assert.ok(stats.links.some(({a,b})=>a.id===ids[0]&&b.id===ids[1]),team+' missing core '+ids);
      assert.ok(stats.links.every(({a,b})=>a.id!==b.id));
      checks++;
    }
  }
  // Every distinct five-member set survives an export and import with
  // its chosen captain, regardless of unlocks on the receiving profile.
  function visit(next,ids){
    if(ids.length<DECK_SIZE){
      for(let i=next;i<=own.length-DECK_SIZE+ids.length;i++)visit(i+1,[...ids,own[i]]);
      return;
    }
    const code=rules.encode(ids,team),decoded=rules.decode(code);
    assert.equal(decoded.team,team);
    assert.deepEqual([...decoded.ids],ids);
    combinations++;
  }
  visit(0,[]);
  for(const captain of units){
    const ids=[captain.id,...start.filter(id=>id!==captain.id)].slice(0,DECK_SIZE);
    assert.deepEqual([...rules.decode(rules.encode(ids,team)).ids],ids);
    const {pairs,ready}=rules.analyze(ids);
    assert.equal(pairs.length,10);
    assert.equal(ready,pairs.filter(p=>p.cost<=openingCorium).length);
    for(const {a,b,cost,gap,keep,alternatives} of pairs){
      assert.equal(cost,a.cost+b.cost);
      assert.equal(gap,Math.max(0,cost-openingCorium));
      const rest=ids.filter(id=>id!==a.id&&id!==b.id).map(unitById);
      const count=u=>rest.filter(r=>u.cost+r.cost<=openingCorium).length;
      assert.equal(alternatives.length,Math.max(count(a),count(b)));
      assert.equal(keep.cost,Math.min(a.cost,b.cost));
    }
  }
}
assert.equal(combinations,62016);
assert.equal(checks,128);
assert.equal(JSON.stringify(roster),before);
assert.equal(rules.analyze([]).pairs.length,0);
assert.equal(rules.encode(['U01','U02','U03','U04','A05'],'union'),'');
for(const input of ['CR1-U0101010101','CR1-U0102030400','CR1-U0102030421','CR1-X0102030405',
  'CR1-U01020304','CR1-U010203040506','<script>alert(1)</script>','CR1-U0102030405#',null,{},5]){
  assert.equal(rules.decode(input),null);
}
console.log({combinations,checks,captains:80,openingHands:800});
