import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {lockCoast} from './coast.mjs';
import {beforeActionEnd} from './test-support.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER||'.',file),'utf8');
const source=read('campaign-study.js');
const players=[0,1].map(()=>({faction:'union',captain:'U06',
  squad:['U06','U04','U10','U17','U14'].map(id=>({id,level:1}))}));
const key=list=>list.map(p=>p.join(',')).sort().join('|');
function turn(e){
  const s=e.state(),round=s.round;
  for(const side of [0,1])assert.ok(e.act(side,{type:'ready',phase:'command',round}));
  beforeActionEnd(e);
  e.step(.05);
  assert.equal(s.round,round+1);
  assert.equal(s.phase,'command');
}

test('all five 10x10 quay boards retain exactly the surviving original cover over 50 rounds',()=>{
  for(let stage=1;stage<=5;stage++){
    const e=createEngine({source,stage,seed:777,players}),s=e.state();
    s.troops=[]; // Keep the 50-round terrain exercise independent of mining victory.
    assert.equal(s.boardSize,10);
    const original=key(s.obstacles);
    for(let r=1;r<=49;r++){
      if(r===3){
        // A destroyed rock is absent in both the registry and the board.
        const [x,y]=s.obstacles.pop();
        s.environment.rocks=s.environment.rocks.filter(t=>t.x!==x||t.y!==y);
        assert.notEqual(key(s.obstacles),original);
      }
      const before=key(s.obstacles);
      if(r===5){
        // Simulate a stale quarry cue on a recovered coastal match.
        s.environment.kind='rockfall';s.environment.rules={period:1,count:2,max:4};
        s.obstacles.push([0,0]);s.environment.rocks.push({x:0,y:0,hp:1,at:0});
        s.environment.cues.push({type:'fall',x:0,y:0,at:s.elapsed});
      }
      turn(e);
      assert.equal(key(s.obstacles),before);
      assert.equal(key(s.environment.rocks.map(({x,y})=>[x,y])),before);
      assert.equal(s.environment.kind,'none');
      assert.ok(!s.environment.cues.some(x=>x.type==='fall'));
    }
  }
});
test('the quarry keeps its own rockfall cadence and the worker and DOM share the same guard',()=>{
  const env=read('territos/v17/environment.js');
  assert.equal(lockCoast(source),source);assert.equal(lockCoast(env),env);
  const common=env.slice(env.indexOf('function coastCover()'),env.indexOf('  function pick('));
  assert.ok(common.includes('const RegionEnvironment')&&source.includes(common));
  assert.ok(read('beta-portal.js').includes('Object.freeze(state.attempt);coastCover();'));
  for(let stage=6;stage<=10;stage++){
    const e=createEngine({source,stage,seed:58,players}),s=e.state();
    const count=s.obstacles.length;
    while(s.round<s.environment.rules.period)turn(e);
    assert.ok(s.obstacles.length>count);
    assert.ok(s.environment.rocks.some(r=>r.at!=null));
  }
});

test('all four cliff walls share their corner vertices, stay below the field and have no camera scale',()=>{
  const code=readFileSync(new URL('frontier.js',import.meta.url),'utf8');
  const build=runInNewContext(code+'\nCoriumFrontier.escarpment');
  assert.ok(!code.includes('p.y*=p.y>0.'));
  const seen=new Set();
  for(const low of [true,false])for(let stage=1;stage<=20;stage++){
    const {points:p,motion:m,tones:t}=build(stage,low);
    assert.equal(t.length,p.length);assert.equal(m.length*3,p.length);
    assert.ok(t.every(c=>c>=0&&c<=1));assert.ok(p.length/9<4500);
    const walls=Array.from({length:4},()=>new Set());
    for(let i=0;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2];
      assert.ok(y<=0&&y> -1.6&&Math.max(Math.abs(x),Math.abs(z))>5);
      walls[-1-m[i/3]].add([x,y,z].join(','));
    }
    for(let j=0;j<4;j++){
      const links=[...walls[j]].filter(k=>walls[(j+1)%4].has(k));
      assert.equal(links.length,12);
      assert.ok(links.some(k=>Number(k.split(',')[1])< -1));
    }
    seen.add(p.slice(0,48).join(','));
  }
  assert.equal(seen.size,40);
});
