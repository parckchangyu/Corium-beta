import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import './poses.js';
const read=f=>readFileSync(join(process.env.CORIUM_PLAYER||'.',f),'utf8');
const pose=(serial=3,yaw=0)=>({id:'U06',side:0,member:-1,serial,x:2,y:7,scale:1,yaw,
  joints:[...Array.from({length:15},()=>[0,0,0,1]).flat(),.2,.43,.07]});
const soldier=member=>({member,serial:2,x:4,y:3,yaw:16,side:0,pitch:0,roll:0,twist:0,scale:1});
const pass=globalThis.CoriumStageMotion;

test('100 uninterrupted cells preserve travel, phase and shared Unity/web coordinates',()=>{
  const extract=src=>{
    const start=src.indexOf('  function position(unit, now) {');
    assert.ok(start>=0);
    return runInNewContext(src.slice(start,src.indexOf('\n  }',start)+4)+'\nposition',
      {clamp:t=>Math.max(0,Math.min(1,t))});
  };
  const web=extract(read('territos/v17/combat-art.js'));
  const native=extract(read('unity-beta/battle.js'));
  for(const troop of [true,false]){
    let last=0;
    for(let k=0;k<100;k++){
      const u={ix:k,iy:2,x:k+1,y:2,stepAt:k,stepDuration:1};
      if(!troop)Object.assign(u,{sx:k,sy:2,id:'M02',motion:{autoMove:true},locomotion:{at:k}});
      for(let j=1;j<=60;j++){
        const time=k+j/60;
        const p=web(u,time),q=native(u,time);
        assert.ok(Math.abs(p.x-last-1/60)<1e-10);
        assert.equal(q.x,p.x);assert.equal(q.y,2);
        last=p.x;
      }
    }
  }
});
test('command stays planted, breathing is independent, pause and reduced motion are still',()=>{
  const s={phase:'command',round:4,captains:[{side:0,deployment:3,id:'U06',curhp:12,awaitLaunch:true}],
    troops:[{side:0,serial:2,members:[{hp:11,index:0},{hp:11,index:1},{hp:0,index:2}]}]};
  const fixture=()=>[pose(),soldier(0),soldier(1),soldier(2)];
  const before=structuredClone(s);
  pass(s,fixture(),4,undefined,false);
  let rows;
  for(let j=1;j<=40;j++)rows=pass(s,fixture(),4,j/30,false);
  assert.deepEqual(before,s);
  assert.notDeepEqual(rows[0].joints.slice(4,12),pose().joints.slice(4,12));
  assert.deepEqual(rows[0].joints.slice(12),pose().joints.slice(12));
  assert.notEqual(rows[1].pitch,rows[2].pitch);
  assert.deepEqual(rows[3],soldier(2));
  for(const a of rows)assert.deepEqual([a.x,a.y,a.yaw],a.id?[2,7,0]:[4,3,16]);
  s.pause=true;assert.deepEqual(pass(s,fixture(),4,2,false),rows);
  assert.deepEqual(pass(s,fixture(),4,3,true),fixture());
});
test('turns take the short arc, shoulders settle, steps stay exact, new actors never inherit a pose',()=>{
  const s={phase:'action',round:5};
  pass(s,[pose(3,179)],4,1,false);
  const a=pose(3,-167);
  a.joints[4]=-.6;a.joints[7]=-.8;a.x+=.03;
  pass(s,[a],4+1/60,1.01,false);
  assert.ok(a.yaw < -167&&a.yaw > -181);
  assert.equal(a.x,2.03);
  assert.ok(Math.abs(a.joints[4])<.6&&a.joints[4]<0);
  assert.ok(Math.abs(1-Math.hypot(...a.joints.slice(4,8)))<.00002);
  const b=pose(4,71);
  assert.deepEqual(pass(s,[b],4.033,1.03,false),[pose(4,71)]);
  assert.deepEqual(pass(s,[pose(4,9)],5,1.04,false),[pose(4,9)]);
});
