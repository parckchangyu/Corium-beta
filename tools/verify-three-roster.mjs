// Preserve the frozen gameplay/design baseline while allowing approved names and deployment prices.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {catalog,fingerprint} from './lab/store.mjs';
const base=process.argv[2];assert.match(base,/^[a-f0-9]{40}$/);
const file='dist/territos/captains.js';
const old=catalog(execFileSync('git',['show',base+':'+file],{encoding:'utf8'})).units;
const current=catalog(readFileSync(file,'utf8')).units;
const frozen=u=>Object.fromEntries(Object.entries(u).filter(([k])=>k!=='name'&&k!=='cost'));
assert.deepEqual(current.map(frozen),old.map(frozen),'Only names and deployment costs may differ from the frozen renderer baseline');
assert.equal(current.length,60);assert.equal(new Set(current.map(u=>u.name)).size,60);
for(const u of current){assert(Number.isSafeInteger(u.cost)&&u.cost>0&&u.cost%5===0);if(u.faction==='union')assert(Array.from(u.name).length<=6,'Union name exceeds six characters: '+u.id);else assert.equal(u.name,old.find(x=>x.id===u.id).name)}
const snapshot=JSON.parse(readFileSync('infra/beta/balance.json','utf8'));
assert(!snapshot.units,'Use the reviewed roster as the single source of names and costs');
assert.equal(fingerprint({units:current,economy:snapshot.economy}),snapshot.version,'Shipped balance fingerprint mismatch');
console.log('Approved roster identity, names and deployment price changes verified');
