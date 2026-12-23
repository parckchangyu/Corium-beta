import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {latch} from '../tools/lab/beta/switch/latch.mjs';
import source from '../tools/lab/beta/switch/manifest.json' with {type:'json'};
test('Two independently synthesized phase switches retain the old routing and tail silence',()=>{
  const ids=new Set();
  for(const kind of ['action','command']){
    const {record,bytes}=latch(kind);
    assert.equal(record.file,source.assets['switch-'+kind].file);
    assert.equal(record.sha256,createHash('sha256').update(bytes).digest('hex'));
    assert.notEqual(record.sha256,source.assets['switch-'+kind].sha256);
    assert.deepEqual(latch(kind).bytes,bytes);
    assert.equal(bytes.readUInt32LE(24),32000);
    assert.equal(bytes.readInt16LE(bytes.length-2),0);
    assert.equal(bytes.length,44+Math.round(record.duration*32000)*2);
    let peak=0,energy=0;
    for(let i=44;i<bytes.length;i+=2){
      const s=bytes.readInt16LE(i)/32768;
      peak=Math.max(peak,Math.abs(s));energy+=s*s;
    }
    assert.ok(peak<=.8&&peak>.7);
    const rms=Math.sqrt(energy/(record.duration*32000));
    assert.ok(rms>.05&&rms<.25);
    ids.add(record.sha256);
  }
  assert.equal(ids.size,2);
});
