// Gate a later presentation build against the exact match data used in the million.
// Deliberately fail when a rule, roster entry, economy value, or worker implementation changes.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {engineSignature,readDeckSize,hashValue,simulate} from '../sim.mjs';
import {scheduled} from './schedule.mjs';

const [live,latest,sheet,build]=process.argv.slice(2);
const read=(dir,file)=>fs.readFileSync(path.join(dir,file),'utf8');
function data(dir){
  const [units,release]=JSON.parse(vm.runInNewContext(read(dir,'territos/captains.js')+';JSON.stringify([UNITS,globalThis.CORIUM_RELEASE])'));
  const {economy,engineVersion,balanceVersion}=release;
  assert.equal(hashValue({units,economy}),balanceVersion);
  assert.equal(JSON.parse(read(dir,'beta-build.json')).balance,balanceVersion);
  assert.equal(units.length,80);assert.equal(readDeckSize(dir),5);
  return {units,economy,engineVersion,balanceVersion,seed:14231512,deckSize:5,stage:1,stageCount:20,factionIds:['union','black_comet','astra','monarch']};
}
function check(a,b,base){
  const before=data(a),after=data(b);
  assert.equal(before.engineVersion,'1.423');
  assert.equal(engineSignature(a),base?'4cf9aceeb3d50a3332758c7c01b806a1dadf1a252be319591c7f56365776008a':'7d1d54fee05b8062c1fac31281233b9f542c0257f4edbad8d86c24d58fa20e08');
  assert.equal(engineSignature(a),engineSignature(b));
  assert.deepEqual({...before,engineVersion:after.engineVersion},after);
  if(base){
    const normalized=read(a,'campaign-study.js').replace('"engineVersion":"1.423"','"engineVersion":"'+after.engineVersion+'"');
    assert(normalized===read(b,'campaign-study.js'),'Worker changed. Verify compatibility before reusing results.');
  }else assert.equal(after.engineVersion,data(latest).engineVersion);
  let matches=0;
  for(const start of [0,155040])for(let m=0;m<6;m++)for(const leg of [0,1]){
    function play(d,spec){
      const scenario=scheduled(spec,start+m+(m%2)*6,leg,'holdout',155040);
      const {engineVersion,...result}=simulate({units:spec.units,scenario,engineDir:d});
      assert.equal(engineVersion,spec.engineVersion);assert.equal(result.balanceVersion,spec.balanceVersion);
      return result;
    }
    assert.deepEqual(play(a,before),play(b,after));
    matches++;
  }
  console.log('PASS',base?'live':'candidate',before.engineVersion,after.engineVersion,after.balanceVersion,matches,'matched replay checks');
}
check(live,latest,true);
check(sheet,build,false);
