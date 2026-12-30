import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {angularSpan,finishArms,keyLimit} from './arm-continuity.mjs';

const root=new URL('../../',import.meta.url);
const actors=new URL('unity/Corium/Assets/Corium/Actors/',root);
const load=(file,dir=actors)=>readFileSync(new URL(file,dir));
const frame=51;
const joints=load('StageMotion.cs').toString().match(/StageJoints\s*=\s*\{([^}]+)\}/)[1].match(/[a-z_]+/g);
const scores=new Map();
for(const faction of 'UBAM'){
  const bank=load('Resources/Corium/EliteMotion'+faction+'.bytes');
  let pos=0;
  function readLabel(){
    const length=bank.readUInt8(pos++),value=bank.subarray(pos,pos+length).toString();
    pos+=length;
    return value;
  }
  assert.equal(readLabel(),'EM2');
  for(let i=1;i<=20;i++){
    const id=readLabel(),count=bank.readUInt8(pos++),clips=new Map();
    assert.equal(id,faction+String(i).padStart(2,'0'));
    for(let c=0;c<count;c++){
      const key=readLabel(),length=frame*bank.readUInt8(pos++);
      assert(length>=2*frame&&!clips.has(key),id+' '+key);
      clips.set(key,bank.subarray(pos,pos+length));pos+=length;
    }
    scores.set(id,clips);
  }
  assert.equal(pos,bank.length);
}
test('All 80 scores match the original GLB joint order and contain valid log rotations and pelvis coordinates',()=>{
  assert.equal(scores.size,80);assert.equal(joints.length,15);
  for(const [id,clips] of scores){
    const file=load('source-assets/three/'+(id[0]==='M'?'monarch':'roster-v4')+'/'+id+'.glb',root);
    const glb=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
    assert.deepEqual(glb.skins[0].joints.map(n=>glb.nodes[n].name),joints,id);
    for(const [name,data] of clips){
      for(let k=0;k<data.length;k+=frame){
        for(let j=0;j<45;j+=3){
          let norm2=0;
          for(let a=0;a<3;a++)norm2+=(data.readInt8(k+j+a)/127)**4;
          assert(norm2<=1.05,id+' '+name+' rotation');
        }
        for(let j=45;j<51;j+=2)assert(Math.abs(data.readInt16LE(k+j))<14000,id+' '+name+' root');
      }
    }
  }
});
test('No shared placeholder gestures, six distinct attacks per elite and matching preparation, skill and recovery phases',()=>{
  const required=['idle','walk','guard','critical','hit','intercept','graze','predicted','cast','skill','dodge','deploy','retreat','heal','death'];
  for(const name of required){
    const unique=new Set();
    for(const [id,clips] of scores){
      const data=clips.get(name);
      assert.ok(data,id+' '+name);
      unique.add(data.toString('base64'));
      assert(new Set(Array.from({length:data.length/frame},(_,i)=>data.subarray(i*frame,(i+1)*frame).toString('hex'))).size>=3,id+' '+name);
    }
    assert.equal(unique.size,80,name);
  }
  for(const [id,clips] of scores){
    const contacts=new Set();
    for(let n=0;n<6;n++){
      assert(clips.has('wind'+n));
      const track=clips.get('attack'+n);
      contacts.add(track.subarray(0,frame).toString('hex'));
      assert(!track.subarray(0,frame).equals(track.subarray(-frame)),id);
    }
    assert.equal(contacts.size,6,id);
    const skills=[...clips.keys()].filter(k=>k.startsWith('skill')&&k!=='skill');
    assert(skills.length>0,id);
    for(const k of skills)assert(clips.has('cast'+k.slice(5)),id+' '+k);
  }
});
test('Strike timestamps, foot progress and authored reaction spans drive the player without a separate animation clock',()=>{
  const rig=load('EliteRig.cs').toString(),motion=load('ActorMotion.cs').toString().split('static void Flash')[0];
  assert.doesNotMatch(rig+motion,/Time\.(?:time|deltaTime|realtimeSinceStartup)|Random\./);
  assert.match(rig,/Mathf\.Clamp01\(u\.step\)/);
  assert.match(rig,/u\.moving&&!u\.forced/);
  assert.match(motion,/u\.windupAt>u\.attackAt/);
  assert.match(motion,/age=t-u\.attackAt/);
  assert.match(rig,/blendSpan=contact\?0/);
  assert.match(rig,/\.16f[\s\S]*\.225f[\s\S]*\.46f[\s\S]*\.295f/);
  assert.doesNotMatch(rig+motion,/\bu\.\w+\s*=(?!=)/);
});

test('all 80 stride loops close exactly, and short arm excursions stay inside their key budget',()=>{
  for(const [id,clips] of scores){
    const walk=clips.get('walk');
    assert.ok(walk.subarray(0,frame).equals(walk.subarray(-frame)),id+' stride seam');
    for(const [name,clip] of clips){
      const budget=keyLimit(name);
      if(budget)assert.ok(angularSpan(clip)<=budget,id+' '+name+' discontinuity');
    }
  }
});

test('a one-key arm reversal cannot move the grip at contact, pelvis, support or other arm',()=>{
  const before=Buffer.concat([Buffer.from([3]),Buffer.from('EM2'),Buffer.from([3]),Buffer.from('U01'),
    Buffer.from([1,7]),Buffer.from('attack0'),Buffer.from([11]),Buffer.alloc(11*frame)]);
  const i=before.length-11*frame;
  for(let t=0;t<11;t++){
    before[i+t*frame+9]=t+1;
    before[i+t*frame+12]=t===4?125:1;
    before[i+t*frame+39]=59+t;
    before[i+t*frame+50]=t;
  }
  const out=finishArms(before);
  assert.ok(!out.equals(before));
  assert.ok(finishArms(out).equals(out));
  assert.equal(out[i+4*frame+12],1);
  before[i+4*frame+12]=1;
  assert.deepEqual(out,before);
});
