import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {sculptureData} from '../dist/territos/v17/sculptures.mjs';
import {inlay,size} from '../dist/territos/v17/ground-inlay.mjs';
import {groundStamp} from '../dist/territos/v17/map-lighting.mjs';

test('the four landscape miniatures clear every berth and camera heading',()=>{
  for(let stage=1;stage<=20;stage++){
    const a=sculptureData(stage);
    const {xyz,rgb,light,moving}=a;
    assert.deepEqual(a,sculptureData(stage));
    assert.ok(xyz.length>0&&xyz.length%9===0&&xyz.length/9<4000);
    assert.equal(xyz.length,rgb.length);
    assert.equal(xyz.length,light.length*3);
    assert.equal(light.length,moving.length);
    assert.ok(rgb.every(x=>Number.isFinite(x)&&x>=0));
    assert.ok(light.some(x=>x>0));
    const quadrants=new Set();
    for(let j=0;j<xyz.length;j+=3){
      const x=Math.abs(xyz[j]),z=Math.abs(xyz[j+2]);
      quadrants.add(Math.sign(xyz[j])+','+Math.sign(xyz[j+2]));
      if(!(x>=Math.max(2.86,.56*z+.035)&&z>4&&xyz[j+1]<=(z-4.02)*.62))
        assert.fail('intrusion stage '+stage+' vertex '+j/3);
    }
    assert.equal(quadrants.size,4);
    const id=Math.floor((stage-1)/5);
    if(id)assert.ok(moving.some(x=>x===id));
  }
});

test('ground pigment varies by stage, fades at all borders and has no random state',()=>{
  const hashes=new Set();
  for(let stage=1;stage<=20;stage++){
    const pixels=inlay(stage);
    assert.equal(pixels.length,size*size*4);
    for(let j=0;j<size;j++){
      for(const p of [j,size*(size-1)+j,j*size,(j+1)*size-1]){
        assert.ok(Math.abs(pixels[p*4]-128)<=2);
        for(let c=1;c<=3;c++)assert.ok(pixels[p*4+c]<=1);
      }
    }
    hashes.add(createHash('sha256').update(pixels).digest('hex'));
  }
  assert.equal(hashes.size,20);
  assert.deepEqual(inlay(6),inlay(6));
});

test('switching maps retires pending pigment work and drops late replies',t=>{
  const jobs=[];
  class FakeWorker{
    constructor(){jobs.push(this)}
    postMessage(n){this.stage=n}
    terminate(){this.stopped=true}
  }
  const old=globalThis.Worker;
  t.after(()=>{if(old)globalThis.Worker=old;else delete globalThis.Worker});
  globalThis.Worker=FakeWorker;
  class DataTexture{
    constructor(bytes){this.bytes=bytes;this.disposals=0}
    dispose(){this.disposals++}
  }
  const a=groundStamp({DataTexture},4),b=groundStamp({DataTexture},9);
  const neutral=a.uniform.value;
  a.dispose();
  assert.ok(jobs[0].stopped);
  jobs[0].onmessage({data:new Uint8Array(4)});
  assert.equal(neutral,a.uniform.value);
  assert.equal(neutral.disposals,1);
  assert.equal(b.ready,false);
  const src=inlay(jobs[1].stage);
  jobs[1].onmessage({data:src});
  assert.ok(b.ready&&jobs[1].stopped);
  assert.equal(src,b.uniform.value.bytes);
  b.dispose();b.dispose();
  assert.equal(b.uniform.value.disposals,1);
});
