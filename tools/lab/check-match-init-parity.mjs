// Compare actual engine outputs, including checkpoint traces, not just win rates.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {engineFiles,readRoster,scenarioFor,simulate,shippedDist} from './sim.mjs';
const [base,report]=process.argv.slice(2);
assert.match(base,/^[0-9a-f]{40}$/);assert.ok(report);
const archive=mkdtempSync(path.join(tmpdir(),'corium-init-parity-'));
const units=readRoster();
const balance=JSON.parse(readFileSync(new URL('../../infra/beta/balance.json',import.meta.url),'utf8'));
const data={base,scope:'same LAB controller and reviewed roster/economy; ordinary seeded legacy path; full result comparison',matches:[],passed:false};
try{
  for(const file of engineFiles){
    const out=path.join(archive,file);mkdirSync(path.dirname(out),{recursive:true});
    writeFileSync(out,execFileSync('git',['show',base+':dist/'+file]));
  }
  for(const [pair,stage] of [1,6,11,16].entries()){
    for(const leg of [0,1]){
      const scenario=scenarioFor({units,seed:20261208,stage,economy:balance.economy,engineVersion:'match-init-parity',balanceVersion:balance.version},pair,leg,'holdout');
      const previous=simulate({units,scenario,engineDir:archive});
      const current=simulate({units,scenario,engineDir:shippedDist});
      assert.deepEqual(current,previous,'Replay mismatch stage '+stage+' leg '+leg);
      assert.notEqual(current.outcome,'error');
      const hash=createHash('sha256').update(JSON.stringify(current)).digest('hex');
      data.matches.push({stage,leg,seed:scenario.seed,outcome:current.outcome,reason:current.reason,round:current.round,seconds:current.seconds,checkpoints:current.snapshots.length,hash});
      console.log('Match parity',stage,leg,current.outcome,hash);
    }
  }
  data.passed=true;
}finally{
  mkdirSync(path.dirname(report),{recursive:true});writeFileSync(report,JSON.stringify(data,null,2)+'\n');
  rmSync(archive,{recursive:true,force:true});
}
