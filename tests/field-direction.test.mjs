import test from 'node:test';
import assert from 'node:assert/strict';
import {commandTurn,fieldFacing} from '../dist/territos/v17/battle-life.js';
import {groundLight} from '../dist/territos/v17/field-weather.js';

const rad=degrees=>degrees*Math.PI/180;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
function fixture(from){
  const row={g:{rotation:{y:from}},lastYaw:from,faced:true};
  const actor={side:0,x:1,y:1,sx:1,sy:0,stepAt:5,entryAt:0};
  const read=(t,to,preview=true,enabled=true)=>{
    const p={};
    row.g.rotation.y=to;
    commandTurn(row,p,t,preview,enabled);
    row.lastYaw=row.g.rotation.y;
    return [row.lastYaw,p.lookAhead];
  };
  return {read,row,actor};
}
test('a retarget or cancellation continues from the displayed angle, preserving the last public step',()=>{
  const {read,row,actor}=fixture(0);
  const face=fieldFacing(row,actor);
  close(read(5,Math.PI)[0],0);
  const mid=read(5.06,Math.PI);
  assert.ok(mid[0]>0&&mid[0]<Math.PI&&mid[1]>0);
  assert.deepEqual(read(5.06,Math.PI),mid);
  close(read(5.07,-1)[0],mid[0]);
  const next=read(5.12,-1);
  assert.ok(next[0]<mid[0]&&next[1]<0);
  close(read(5.13,face.yaw,false)[0],next[0]);
  close(read(5.4,face.yaw,false)[0],0);
  assert.equal(row.previewTurn,null);
  assert.equal(fieldFacing(row,actor).yaw,0);
});
test('take the short arc at the angle seam and yield immediately to public events and rewinds',()=>{
  const {read}=fixture(rad(170));
  read(2,rad(-170));
  const [yaw]=read(2.05,rad(-170));
  assert.ok(yaw>rad(170)&&yaw<rad(190));
  close(read(2.06,1,false,false)[0],1);
  read(3,.2);
  close(read(1,.2)[0],.2);
});
test('regional bounce uses bounded, stage-specific gains and neutral preview lighting',()=>{
  assert.deepEqual(groundLight(0).gain,[0,0,0]);
  assert.equal(new Set([1,6,11,16].map(s=>groundLight(s).ground)).size,4);
  for(let stage=1;stage<=20;stage++){
    const light=groundLight(stage);
    assert.equal(light,groundLight(5*Math.ceil(stage/5)));
    assert.ok(light.gain.every(k=>k>-.1&&k<.22));
  }
});
