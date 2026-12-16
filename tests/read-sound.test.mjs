import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {adaptFinaleSound} from '../tools/art/finale-sound.js';
import {adaptReadSound} from '../tools/art/read-sound.mjs';

const mixer=adaptReadSound(adaptFinaleSound(readFileSync(new URL('../dist/territos/v17/sound.js',import.meta.url),'utf8')));
const xy=x=>({x,y:220,width:844,height:390});
async function fixture(field=true){
  let now=1000;
  const clips=[],ducks=[],jobs=new Map(),events={};
  class Howl{
    constructor({src,sprite}){this.src=src[0];this.sprite=sprite}
    state(){return !field&&this.src.endsWith('field-foley.mp3')?'loading':'loaded'}
    play(key){
      assert.ok(this.sprite[key],key);
      return clips.push({key:key.split('/')[0],at:now,on:true});
    }
    rate(rate,id){clips[id-1].rate=rate}
    volume(gain,id){clips[id-1].gain=gain}
    stereo(pan,id){clips[id-1].pan=pan}
    stop(id){clips[id-1].on=false}
    once(){} off(){}
  }
  const ctx=vm.createContext({btoa,Howl,Howler:{volume(){}},performance:{now:()=>now},
    mute:false,state:{phase:'action'},CORIUM_VIEW:{sfxVolume:100},
    document:{hidden:false,addEventListener:(k,fn)=>events[k]=fn,getElementById:()=>({classList:{contains:()=>true}})},
    window:{addEventListener:(k,fn)=>events[k]=fn},
    setTimeout(fn,ms){jobs.set(fn,now+ms);return fn},clearTimeout:fn=>jobs.delete(fn)});
  const {sound,music}=vm.runInContext(mixer+';({sound:FieldSound,music:FieldMusic})',ctx);
  music.duck=(...mix)=>ducks.push(mix);
  await sound.unlock();
  const step=ms=>{now+=ms;for(const [fn,at] of jobs)if(at<=now){jobs.delete(fn);fn()}};
  return {sound,ctx,clips,ducks,events,step};
}

test('one panned opening accent owns the impact, catch, fracture and short music dip',async()=>{
  const {sound,clips,ducks,step}=await fixture();
  assert.ok(sound.play('read/impact',xy(252)));
  assert.equal(sound.play('receive/predicted',xy(252)),false);
  assert.equal(sound.play('read/impact',xy(252)),false);
  assert.deepEqual(ducks,[[.72,205]]);
  step(12);step(51);assert.equal(clips.length,2);step(1);
  assert.deepEqual(clips.map(c=>[c.key,c.at]),[['body',1000],['latch',1012],['rock',1064]]);
  assert.ok(clips.every(c=>c.pan===clips[0].pan&&c.pan<0));
  assert.equal(sound.status().activeVoices,1);
  step(390);
  assert.ok(sound.play('receive/predicted',xy(252)));
  assert.ok(sound.play('receive/hit',xy(252)));
  step(41);
  const [predicted,normal,pTail,nTail]=clips.slice(3);
  assert.deepEqual(predicted,normal);assert.deepEqual(pTail,nTail);
  assert.ok(predicted.gain<clips[0].gain);assert.equal(ducks.length,1);
});

test('separate stereo lanes, metallic arming and relock, and complete cancellation',async()=>{
  const {sound,clips,ctx,events,step,ducks}=await fixture();
  assert.ok(sound.play('read/arm',xy(205)));step(57);
  assert.ok(sound.play('read/relock',xy(615)));step(46);
  assert.deepEqual(clips.map(c=>c.key),['latch','plate','plate','latch']);
  assert.equal(ducks.length,0);
  assert.ok(sound.play('read/impact',xy(205)));
  assert.ok(sound.play('receive/predicted',xy(615)));
  assert.equal(sound.play('receive/predicted',xy(422)),false);
  const gain=clips[0].gain;
  ctx.CORIUM_VIEW.sfxVolume=50;sound.setLevels();assert.equal(clips[0].gain,gain/2);
  ctx.state.pause=true;assert.equal(sound.play('read/arm'),false);ctx.state.pause=false;
  ctx.mute=true;assert.equal(sound.play('read/relock'),false);ctx.mute=false;
  events.pagehide();step(500);
  assert.equal(clips.length,6);assert.ok(clips.every(c=>!c.on));
  assert.equal(sound.status().activeLayers,0);
  assert.equal(sound.play('read/impact'),false);
});

test('local base bank carries the cues without the field bank and missing Howler is silent',async()=>{
  const {sound,clips,ctx,step}=await fixture(false);
  for(const cue of ['read/arm','read/impact','read/relock']){
    assert.ok(sound.play(cue));step(80);
  }
  assert.deepEqual(clips.map(c=>c.key),['tag','close','hit','fall','close','tag']);
  delete ctx.Howler;assert.equal(sound.play('read/impact'),false);
});
