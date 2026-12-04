import test from 'node:test';
import assert from 'node:assert/strict';
import {Soundscape} from '../dist/audio.js';

const battlefield=()=>({phase:'action',elapsed:1,events:[],units:[
  {id:'c1',kind:'captain',hp:60,x:1,y:1},{id:'c2',kind:'captain',hp:60,x:3,y:1}
]});
class Probe extends Soundscape {
  constructor(){super();this.pulses=[]}
  get running(){return this.enabled && !this.paused}
  _shot(event,pan,feint=false){this.pulses.push({pan,feint,id:event.id})}
  _layer(){}
  _voice(){return null}
}
test('feints follow simulation time and each actual event plays once',()=>{
  const s=battlefield(), audio=new Probe(), camera={panFor:x=>x/4};
  s.events.push({id:1,t:1,type:'engage',unitId:'c1',targetId:'c2',duration:2});
  for(const time of [1,1.49,1.5,1.5,2.1,2.28,2.31]) {
    s.elapsed=time;audio.update(s,camera);
  }
  assert.equal(audio.pulses.length,2);
  assert.ok(audio.pulses.every(p=>p.feint && p.pan===.25));
  s.events.push({id:2,t:3,type:'shot',kind:'captain',from:s.units[0],unitId:'c1'});
  s.elapsed=3;audio.update(s,camera);audio.update(s,camera);
  assert.deepEqual(audio.pulses.at(-1),{id:2,feint:false,pan:.25});
  assert.equal(audio.pulses.length,3);
});
test('muting consumes event history, clears feints, and permits event IDs in a fresh game',()=>{
  const s=battlefield(), audio=new Probe();
  s.events.push({id:1,t:1,type:'engage',unitId:'c1',targetId:'c2',duration:2});
  audio.update(s);
  audio.setEnabled(false);
  s.events.push({id:2,t:1,type:'shot',unitId:'c1'});audio.update(s);
  audio.setEnabled(true);
  s.elapsed=1.5;audio.update(s);
  assert.equal(audio.pulses.length,0);
  const next=battlefield();
  next.events.push({id:1,t:1,type:'shot',unitId:'c1'});
  audio.update(next);
  assert.equal(audio.pulses.length,1);
});
test('dead targets never receive later cosmetic fire',()=>{
  const s=battlefield(), audio=new Probe();
  s.events.push({id:1,t:1,type:'engage',unitId:'c1',targetId:'c2',duration:2});
  audio.update(s);s.units[1].hp=0;s.elapsed=1.5;audio.update(s);
  assert.deepEqual(audio.pulses,[]);
});
test('context is lazy and absence of Web Audio leaves play intact',async()=>{
  const audio=new Soundscape();
  assert.equal(audio.context,null);
  assert.equal(await audio.unlock(),false);
  audio.playUI();audio.update(battlefield());audio.destroy();
  assert.equal(await audio.unlock(),false);
});

test('voice budget prioritizes feedback, and pause disconnects every scheduled source',()=>{
  const audio=new Soundscape(), stopped=[];
  audio.context={state:'running',createGain:()=>({connect(){},disconnect(){}})};
  for(let i=0;i<16;i++){
    const voice=audio._voice(0,1);
    voice.sources.push({stop(){stopped.push(i)}});
  }
  assert.equal(audio._voice(0,0),null);
  audio._voice(0,4);
  assert.equal(audio.voices.size,16);
  assert.deepEqual(stopped,[0]);
  audio.setPaused(true);
  assert.equal(audio.voices.size,0);
  assert.equal(stopped.length,16);
  assert.equal(audio._voice(0,4),null);
});
