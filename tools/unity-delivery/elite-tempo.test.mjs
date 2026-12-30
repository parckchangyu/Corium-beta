// CORIUM_PLAYER=/path/to/assembled/site node --test elite-tempo.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {createEngine} from '../lab/beta/friends/engine.mjs';

const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const players=[0,1].map(()=>({faction:'union',captain:'U06',
  squad:['U06','U04','U10','U17','U14'].map(id=>({id,level:1}))}));
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' vs '+expected);

function room({troops=false}={}){
  const e=createEngine({source,stage:1,seed:42,players}),s=e.state();
  s.corium=[1500,1500];
  if(!troops)s.troops=[];
  function elite(side,id,x,y){
    assert.ok(e.act(side,{type:'deploy',id,x:4,y:side?9:0}));
    // A full magazine can otherwise charge and fire a separate skill.
    return Object.assign(s.captains.at(-1),{x,y,activeSkills:[]});
  }
  function begin(){
    for(const side of [0,1])assert.ok(e.act(side,{type:'ready',round:1,phase:'command'}));
  }
  return {s,elite,begin,act:e.act,step:e.step};
}

for(const mode of ['attack','auto','guard'])test(mode+' fires the same U10 magazine at 1.5 times its original rate',()=>{
  const {s,elite,begin,act,step}=room();
  const shooter=elite(0,'U10',1,6),target=elite(1,'U04',2,6);
  if(mode!=='auto')assert.ok(act(0,{type:mode,id:shooter.id,x:2,y:6}));
  begin();
  target.autoShotsLeft=0;
  // The original U10 has 33 attacks over 30 seconds, sharing 151 damage.
  // Fixed fire uses the round start. Auto and guard lock on the first tick.
  const budget=33,damage=151/budget*(mode==='guard'?.3:1);
  const interval=30/budget/1.5,origin=mode==='attack'?0:.05;
  assert.equal(shooter.autoShotsLeft,budget);
  let count=0,hp=target.curhp,lastShot=0;
  for(let tick=0;tick<600&&s.phase==='action';tick++){
    step(.05);
    const shots=mode==='guard'?shooter.intercepts:shooter.shotsFired;
    if(shots===count)continue;
    assert.equal(shots,count+1);
    const due=Math.max(.05,origin+count*interval);
    assert.ok(s.elapsed+1e-8>=due&&s.elapsed<due+.05+1e-8,mode+' shot '+shots+' at '+s.elapsed);
    close(hp-target.curhp,damage);
    lastShot=s.elapsed;
    hp=target.curhp;
    count++;
  }
  assert.equal(count,budget);
  assert.equal(shooter.autoShotsLeft,0);
  assert.equal(s.phase,'command');
  assert.ok(lastShot<20);
  close(s.elapsed,30);
});

test('pursuit keeps four 2/3-second strides without adding a partial tick to every step',()=>{
  const {s,elite,begin,act,step}=room();
  const runner=elite(0,'U06',1,6),target=elite(1,'U04',2,6);
  assert.ok(act(1,{type:'guard',id:target.id}));
  begin();
  step(.05);
  assert.equal(runner.shotsFired,1);
  target.x=9;
  assert.ok(act(0,{type:'pursue',id:runner.id,deployment:runner.deployment}));
  let strides=0;
  for(let i=0;i<55;i++){
    step(.05);
    if(runner.x===1+strides)continue;
    assert.equal(runner.x,2+strides);
    close(runner.stepDuration,2/3);
    close(runner.stepAt,.1+strides*2/3);
    strides++;
  }
  assert.equal(strides,4);
  assert.equal(runner.autoMoveLeft,0);
  assert.equal(s.phase,'action');
  close(s.elapsed,2.8);
  close(runner.stepAt+runner.stepDuration,.1+4*2/3);
  step(27.2);
  assert.equal(s.phase,'command');
  close(s.elapsed,30);
});

test('troopers keep their one-second stride and staggered fire during an elite patrol',()=>{
  const {s,elite,begin,act,step}=room({troops:true});
  const runner=elite(0,'U06',5,0),miners=s.troops.slice();
  assert.ok(act(0,{type:'move',id:runner.id,x:9,y:0}));
  for(const side of [0,1]){
    assert.ok(act(side,{type:'corps',action:'buy',role:'fire'}));
    Object.assign(s.troops.at(-1),{x:2+side,ix:2+side,y:6,iy:6});
  }
  const target=s.troops.at(-1),hits=[];
  begin();
  for(let tick=1;tick<=52;tick++){
    const hp=target.hp;
    step(.05);
    if(hp!==target.hp){
      hits.push(tick);
      close(hp-target.hp,2.5);
    }
    if(tick===21){
      close(runner.stepDuration,2/3);
      for(const miner of miners){
        close(miner.stepAt,1);
        close(miner.stepDuration,1);
      }
    }
  }
  assert.deepEqual(hits,[3,7,11,47,51]);
});
