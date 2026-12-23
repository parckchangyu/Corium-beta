import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {rankSource} from '../tools/lab/beta/headquarters/install.mjs';

const loader=readFileSync('dist/territos/v17/elite-glb-loader-v1.js','utf8');
const menu=readFileSync('tools/lab/beta/headquarters/regalia.js','utf8');
const source=rankSource(loader,menu);
const profileData={growth:{}};
const pin=runInNewContext(source+';RankInsignia',{profileData,tokenFront:u=>u});

test('Promotion enamel is read from the original 80 models, and absent on a mirror opponent',()=>{
  const colors=new Set();
  for(const faction of 'UBAM'){
    for(let n=1;n<=20;n++){
      const id=faction+String(n).padStart(2,'0');
      const u=Object.freeze({id});
      assert.equal(pin.portrait(id,'art'),'art');
      profileData.growth[id]={level:30,promoted:false};
      assert.equal(pin.token(u).promoted,false);
      profileData.growth[id].promoted=true;
      const {promoted}=pin.token(u);
      assert.equal(promoted,true);
      const clasp=pin.pin(id,promoted);
      const color=clasp.match(/--enamel:(#[a-f0-9]{6})/)[1];
      assert.ok(loader.includes(color.replace('#','0x')));
      colors.add(color);
      assert.equal(pin.pin(id,u.promoted),'');
      assert.equal(pin.pin(id,'true'),'');
      profileData.growth[id].level=1;
      assert.ok(pin.portrait(id,'art').includes(clasp));
      assert.ok(pin.portrait(id,'art').includes('art'));
    }
  }
  assert.equal(colors.size,80);
  assert.equal(pin.pin('U21',true),'');
});

test('Missing enamel is caught while packaging, before an incomplete player ships',()=>{
  assert.throws(()=>rankSource(loader.replace(/0x[0-9a-f]{6},/i,''),menu),/enamel/);
});
