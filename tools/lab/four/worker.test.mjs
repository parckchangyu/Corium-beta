import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {driveMatch,seeded} from '../sim.mjs';
const root=process.argv[2];
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const src=read('campaign-study.js');
const files=['territos/captains.js',...[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]),'territos/v17/season.js','territos/v17/environment.js','territos/v17/combat-art.js','territos/battle-v15.js'];
for(const needle of [seeded.toString(),driveMatch.toString(),files.map(read).join('\n;\n')])assert(src.includes(needle));
console.log('PASS: campaign worker contains matching engine, full roster, driver and random source.');
if(process.argv.includes('--check-only'))process.exit(0);
const res=[];
const target={};
const runtime=Function('self','postMessage','globalThis',src+'\n;return {UNITS,release:globalThis.CORIUM_RELEASE}')(target,x=>res.push(x),{});
const {engineVersion:version,balanceVersion:balance}=runtime.release;
const units=JSON.stringify(runtime.UNITS);
function check(data){
  res.length=0;target.onmessage({data:{stage:1,version,balance,...data}});
  assert.equal(JSON.stringify(runtime.UNITS),units);
  return res.at(-1);
}
for(const [stat,unit,step] of [['rng','M12',-1],['mov','B02',-1],['hp','U01',null]]){
  const result=check({stat,unit,...(step?{step}:{percent:5})});
  assert(!result.error);assert.equal(result.rows.length,12);
  if(step)assert.equal(result.old+step,result.value);
  assert.equal(new Set(result.rows.map(r=>r.enemy)).size,3);
}
assert(check({unit:'A01',stat:'rng',step:-1}).error);
assert(check({unit:'A01',stat:'hp',percent:5,balance:'old'}).stale);
console.log('PASS: four-faction mirrored trials and LAB isolation, including stale build rejection.');
