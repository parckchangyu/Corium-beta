import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {encode,sculpt,stone} from './bake-districts.mjs';

const source=name=>readFileSync(new URL('../../unity/Corium/Assets/Corium/World/'+name,import.meta.url),'utf8');
const effect=source('Resources/Corium/V2Field/Frontier.shader');
const field=source('FieldFrontier.cs');
const scene=source('Battlefield.cs');

test('all 40 native headland assets preserve positions, pigment, moving assemblies and stage identity',()=>{
  const seen=new Set();
  let total=0;
  for(let stage=1;stage<=20;stage++){
    let previous=Infinity;
    for(const low of [false,true]){
      const bytes=encode(stage,low);
      total+=bytes.length;
      assert.equal(bytes.toString('ascii',0,4),'RIM2');
      assert.equal(bytes[4],stage);
      assert.equal(bytes[5],Number(low));
      const count=bytes.readUInt32LE(8),shared=bytes.readUInt16LE(6);
      assert.ok(count<previous&&count<65536);previous=count;
      assert.ok(shared>0&&shared<count);
      assert.equal(count%3,0);
      assert.equal(bytes.length,12+shared*6+count/3*17);
      const {points,tones,motion}=sculpt(stage,low);
      assert.equal(count,motion.length);
      // Walk the exact layout consumed by FieldFrontier.ReadFrontier.
      const tags=new Set();
      let at=12+shared*6;
      for(let i=0;i<count;i+=3){
        const kind=bytes.readInt16LE(at)/1024;
        at+=2;
        tags.add(Math.floor(kind));
        for(let j=i;j<i+3;j++,at+=5){
          const index=bytes.readUInt16LE(at);
          assert.ok(index<shared);
          const p=12+index*6;
          assert.ok(Math.abs(kind-motion[j])<=.5/1024);
          for(let k=0;k<3;k++){
            const position=bytes.readInt16LE(p+2*k)/4096;
            assert.ok(Math.abs(position-(k===2?-1:1)*points[3*j+k])<=.5/4096);
            assert.equal(bytes[at+2+k],Math.round(tones[3*j+k]*255));
          }
        }
      }
      assert.equal(at,bytes.length);
      for(const tag of [-4,-3,-2,-1,11])assert.ok(tags.has(tag));
      for(const tag of [[12,15],[8,9],[10,16],[13,14,17]][Math.floor((stage-1)/5)])assert.ok(tags.has(tag));
      assert.equal(tags.has(20),!low);
      seen.add(createHash('sha256').update(bytes.subarray(12)).digest('hex'));
    }
  }
  assert.equal(seen.size,40);
  assert.ok(total<10*1024*1024);
  assert.deepEqual(encode(16,true),encode(16,true));
  assert.throws(()=>encode(0,false));
  assert.throws(()=>encode(21,false));
  assert.equal(stone().length,65536);
});

test('the native shell belongs only to the 10x10 shared stage and follows the independent ambient clock',()=>{
  assert.match(scene,/bool withRim = webCamera && boardSize == Size/);
  assert.match(scene,/if \(frontierEnabled\) DrawFrontier\(\)/);
  assert.match(scene,/if \(frontierEnabled\) StepFrontier\(frame\)/);
  assert.ok(scene.indexOf('DrawFrontier()')>scene.indexOf('Retire(land,landAssets)'));
  assert.match(field,/UploadMeshData\(true\)/);
  assert.match(field,/frontierLow \|\| view\?\.reduced==true/);
  assert.match(field,/view\?\.air\?\?frame.time/);
  assert.match(field,/p.member!=-2/);
  assert.match(effect,/Shader "CORIUM\/V2\/DistrictFrontier"/);
  assert.ok(!effect.includes('gl_FragColor')&&!effect.includes('gl_Position'));
  assert.ok(effect.includes('if(gap<.012)discard;'));
  assert.ok(effect.includes('if(ships<1.)discard;'));
  assert.ok(effect.includes('if(dot(normal,_RimProjection.xy)<=.001)discard;'));
});

test('Unity camera projection matches the pick datum over the entire orbit',()=>{
  const s=23/42,cp=Math.sqrt(1-s*s);
  for(let i=0;i<=128;i++){
    const turn=i*Math.PI/64;
    const a=Math.PI/4-turn;
    const forward=[-Math.sin(a)*cp,-s,Math.cos(a)*cp];
    const board=[forward[0]/forward[1],-forward[2]/forward[1]];
    const k=Math.sqrt((42/23)**2-1)/Math.SQRT2;
    assert.ok(Math.abs(board[0]-(Math.cos(turn)-Math.sin(turn))*k)<1e-10);
    assert.ok(Math.abs(board[1]-(Math.cos(turn)+Math.sin(turn))*k)<1e-10);
  }
  assert.ok(field.includes('dir.x/dir.y,-dir.z/dir.y'));
  assert.ok(effect.includes('p.xz-_RimProjection.xy*p.y'));
  assert.ok(effect.indexOf('float3 p=animateRim(')<effect.indexOf('o.plane=p.xz'));
});
