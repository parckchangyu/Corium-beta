import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {tune} from '../../monarch/balance.mjs';
import {engineSignature} from '../sim.mjs';
import {page,source,version,original,revision,engine,approved} from './lock.mjs';
const [from,to]=process.argv.slice(2);
const src=fs.readFileSync(from+'/territos/captains.js','utf8');
const [base,units]=JSON.parse(vm.runInNewContext(src+';JSON.stringify([CORIUM_RELEASE,UNITS])'));
const digest=u=>createHash('sha256').update(JSON.stringify({units:u,economy:base.economy})).digest('hex');
const bio=JSON.parse(fs.readFileSync(from+'/beta-build.json'));
assert.equal(bio.source,source);assert.equal(bio.balance,original);
assert.equal(digest(units),original);assert.equal(engineSignature(from),engine);
const before=structuredClone(units);
tune(units);
const changed={};
assert.equal(units.length,80);
for(const [i,u] of units.entries()){
  const prev=before[i];
  for(const key of new Set([...Object.keys(prev),...Object.keys(u)])){
    if(JSON.stringify(prev[key])===JSON.stringify(u[key]))continue;
    assert(['hp','atk','cost','spd','defense'].includes(key));
    (changed[u.id]??={})[key]=[prev[key],u[key]];
  }
  assert.equal(u.cost%5,0);
}
assert.deepEqual(changed,approved);
const release={...base,engineVersion:version,balanceVersion:digest(units)};
assert.equal(release.balanceVersion,revision);
assert(src.includes('const ART = {'));
fs.cpSync(from,to,{recursive:true});
fs.writeFileSync(to+'/territos/captains.js','globalThis.CORIUM_RELEASE=Object.freeze('+JSON.stringify(release)+');\nconst UNITS = '+JSON.stringify(units,null,2)+';\n'+src.slice(src.indexOf('const ART = {')));
fs.writeFileSync(to+'/beta-build.json',JSON.stringify({...bio,balance:revision}));
fs.writeFileSync(to+'/control.json',JSON.stringify({units:before,release:base}));
assert.equal(engineSignature(to),engine);
console.log({page,source,engine,version,revision,changed});
