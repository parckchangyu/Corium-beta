// Preserve the frozen gameplay/design baseline while allowing approved names and deployment prices plus an exact, versioned list of faction skill changes.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {catalog,fingerprint} from './lab/store.mjs';
const base=process.argv[2];assert.match(base,/^[a-f0-9]{40}$/);
const file='dist/territos/captains.js';
const old=catalog(execFileSync('git',['show',base+':'+file],{encoding:'utf8'})).units;
const current=catalog(readFileSync(file,'utf8')).units;
const frozen=u=>Object.fromEntries(Object.entries(u).filter(([k])=>k!=='name'&&k!=='cost'));
// Exact authored A04 art-only update from the existing main commit; no stats or skills exempted.
const artRevision=catalog(execFileSync('git',['show','9b41dc3d8dfa8d6b033ef787f92a2bb9be186315:'+file],{encoding:'utf8'})).units.find(u=>u.id==='A04');
const visualFields=['art','specialty','tactics'];
const a04=current.find(u=>u.id==='A04'),previous=old.find(u=>u.id==='A04');
for(const k of visualFields)assert.equal(a04[k],artRevision[k],'Unreviewed A04 '+k);
// Shared actives keep their historical IDs. Validate every changed assignment exactly.
const shared={
  U01:["C04"],
  U02:["C07","FU02"],
  U03:["C04"],
  U04:["C05","FU02"],
  U05:["C01"],
  U06:["C03"],
  U07:["C01"],
  U08:["C03"],
  U09:["C08","SU01"],
  U10:["C03"],
  U11:["C08"],
  U12:["C08"],
  U13:["C05","SU01"],
  U14:["C04"],
  U15:["C05"],
  U16:["C01","FU01"],
  U17:["C07","SU02"],
  U18:["C07"],
  U19:["C03","SU02"],
  U20:["C07","FU01"],
  B01:["C04"],
  B02:["C01","SB01"],
  B03:["C08"],
  B04:["C04"],
  B05:["C01"],
  B06:["C03"],
  B07:["C05","FB01"],
  B08:["C03","SB01"],
  B09:["C08"],
  B10:["C01"],
  B11:["C08","FB02"],
  B12:["C03","FB02"],
  B13:["C04","FB01"],
  B14:["C07","SB02"],
  B15:["C05"],
  B16:["C07","SB02"],
  B17:["C03"],
  B18:["C05"],
  B19:["C07"],
  B20:["C08"],
  A01:["C04","FA02"],
  A02:["C07"],
  A03:["C08"],
  A04:["C01"],
  A05:["C03","SA01"],
  A06:["C03"],
  A07:["C04","SA01"],
  A08:["C01"],
  A09:["C08"],
  A10:["C05"],
  A11:["C07","SA02"],
  A12:["C08"],
  A13:["C05","FA02"],
  A14:["C05"],
  A15:["C04"],
  A16:["C03","SA02"],
  A17:["C07","FA01"],
  A18:["C07"],
  A19:["C01","FA01"],
  A20:["C08"]
};
const expected=old.map(u=>({...u,activeSkills:['C09',...shared[u.id]]}));
const normalized=current.map(u=>u.id==='A04'?{...u,...Object.fromEntries(visualFields.map(k=>[k,previous[k]]))}:u);
assert.deepEqual(normalized.map(frozen),expected.map(frozen),'Only approved names, deployment costs, shared active assignments and pinned A04 art descriptions may differ');
assert.equal(current.length,60);assert.equal(new Set(current.map(u=>u.name)).size,60);
for(const u of current){assert(Number.isSafeInteger(u.cost)&&u.cost>0&&u.cost%5===0);if(u.faction==='union')assert(Array.from(u.name).length<=6,'Union name exceeds six characters: '+u.id);else assert.equal(u.name,old.find(x=>x.id===u.id).name)}
const snapshot=JSON.parse(readFileSync('infra/beta/balance.json','utf8'));
assert(!snapshot.units,'Use the reviewed roster as the single source of names and costs');
assert.equal(fingerprint({units:current,economy:snapshot.economy}),snapshot.version,'Shipped balance fingerprint mismatch');
console.log('Approved roster identity, names and deployment price changes verified');
