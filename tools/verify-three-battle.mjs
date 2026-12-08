// The frozen battle rules may differ only in this renderer-neutral input adapter.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const base=process.argv[2];assert.match(base,/^[a-f0-9]{40}$/);
const file='dist/territos/battle-v15.js';
const old="function onCarrierHull(x,y,side=0) {\n  const e=viewEnv(),p=TerritosWorld.pose(e,side),dx=(x-p.x)/e.scale,dy=((y-p.y)/e.scale+14+p.lift)*42/23;\n  const co=Math.cos(p.yaw),si=Math.sin(p.yaw);\n  const length=(dx*co+dy*si)/Math.SQRT2,width=(-dx*si+dy*co)/Math.SQRT2;\n  return Math.abs(length)<96&&Math.abs(width)<23;\n}";
const replacement="function onCarrierHull(x,y,side=0) {\n  return TerritosWorld.carrierHit(viewEnv(),x,y,side);\n}";
const source=execFileSync('git',['show',base+':'+file],{encoding:'utf8'});
assert.equal(source.split(old).length,2,'Original carrier input anchor missing or duplicated');
assert.equal(readFileSync(file,'utf8'),source.replace(old,replacement),'Unexpected change to authoritative battle rules');
console.log('Battle rules identical to baseline except renderer-neutral carrier input port');
