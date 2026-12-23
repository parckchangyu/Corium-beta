import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {adaptFinaleSound} from '../tools/art/finale-sound.js';
import {adaptReadSound} from '../tools/art/read-sound.mjs';
import {attackSounds} from '../tools/art/three-strike.mjs';
import {installLaunchUpgrade} from '../tools/lab/beta/launch-upgrade.mjs';
import {installFieldUpgrade} from '../tools/lab/beta/field-upgrade.mjs';

// Execute the same sound patches, in release order, with the real sprite
// manifest. Clock control lets a page hide land between the attack and tail.
const path='territos/v17/sound.js';
let source=adaptReadSound(adaptFinaleSound(readFileSync(new URL('../dist/'+path,import.meta.url),'utf8')));
const patch=async(file,fn)=>{if(file===path)source=fn(source)};
const one=(s,key,value)=>{
  assert.equal(s.split(key).length,2,key);
  return s.replace(key,()=>value);
};
await installLaunchUpgrade(patch,one);
await installFieldUpgrade(patch,one);

async function fixture(){
  let now=1000;
  const jobs=new Map(),frames=new Set(),clips=[],events={},duck=[];
  class Howl{
    constructor(opt){this.opt=opt;this.ids=[]}
    state(){return this.dead?'unloaded':'loaded'}
    play(key){
      if(this.opt.sprite)assert.ok(this.opt.sprite[key],key);
      const id=typeof key==='number'?key:clips.push({name:key?.split('/')[0],at:now,src:this.opt.src[0]})-1;
      clips[id].on=true;this.ids.push(id);
      if(this.opt.onplay)jobs.set(()=>this.opt.onplay(id),now);
      return id;
    }
    playing(id){return clips[id].on}
    once(){}off(){}
    stop(id){clips[id].on=false}
    pause(id){this.stop(id)}
    unload(){for(const id of this.ids)this.stop(id);this.dead=true}
    rate(n,id){clips[id].rate=n}
    volume(n,id){assert.ok(n>=0&&n<=1);clips[id].gain=n}
    stereo(n,id){clips[id].pan=n}
  }
  const ctx=vm.createContext({btoa,Howl,Howler:{volume(){}},mute:false,stage:1,performance:{now:()=>now},
    state:{phase:'action',winner:null},sectorFor:()=>({music:'violet-tide'}),CORIUM_VIEW:{sfxVolume:100},
    document:{hidden:false,getElementById:()=>({classList:{contains:()=>true}}),addEventListener:(k,fn)=>events[k]=fn},
    window:{addEventListener:(k,fn)=>events[k]=fn},
    setTimeout(fn,ms){jobs.set(fn,now+ms);return fn},clearTimeout:fn=>jobs.delete(fn),
    requestAnimationFrame(fn){frames.add(fn);return fn},cancelAnimationFrame:fn=>frames.delete(fn)});
  const {sfx,music,air}=vm.runInContext(source+';({sfx:FieldSound,music:FieldMusic,air:FieldAmbience})',ctx);
  music.duck=(...args)=>duck.push(args);
  const step=ms=>{
    now+=ms;
    for(const [fn,at] of [...jobs])if(at<=now){jobs.delete(fn);fn()}
    for(const fn of [...frames]){frames.delete(fn);fn(now)}
  };
  await sfx.unlock();
  return {sfx,ctx,air,step,clips,duck,events};
}
test('all equipped weapon families use a cancellable material pair and a short guard on the same bank',async()=>{
  const {sfx,step,clips}=await fixture(),profiles=new Set();
  const types=new Set(attackSounds().map(([,v])=>v));
  for(const kind of types){
    sfx.silence();
    const n=clips.length;
    assert.ok(sfx.play('weapon/'+kind,{x:180,y:221,width:844,height:390}),kind);
    for(let j=0;j<12;j++)step(10);
    assert.equal(clips.length-n,2,kind);
    assert.equal(sfx.status().activeVoices,1);
    const [a,b]=clips.slice(n);
    assert.ok(a.src.endsWith('field-foley.mp3')&&a.src===b.src);
    assert.ok(a.pan<0&&a.pan===b.pan,kind);
    assert.ok(a.gain>b.gain&&b.gain>0);
    assert.ok(b.at-a.at>=30&&b.at-a.at<=120);
    profiles.add([a.name,a.rate,b.name,b.rate].join('/'));
    sfx.silence();
    assert.ok(!a.on&&!b.on);
    assert.ok(sfx.play('guard/'+kind));
    step(180);
    assert.equal(clips.length-n,3,kind);
  }
  assert.equal(profiles.size,types.size);
});

test('breaches cut through a simultaneous ultimate and dip the wind, current shot and its delayed tail',async()=>{
  const {sfx,step,clips,air,duck,ctx}=await fixture();
  air.update(true);step(1);step(670);
  const wind=clips[0],baseWind=wind.gain;
  assert.ok(baseWind>0);
  assert.ok(sfx.play('weapon/scope'));
  const shot=clips.at(-1),base=shot.gain;
  assert.ok(sfx.play('ultimate/lock'));
  const lock=clips.at(-1),lockGain=lock.gain;
  assert.ok(shot.gain<base*.4);
  assert.ok(sfx.play('watch/breach'));
  const plate=clips.at(-1),loud=plate.gain;
  assert.equal(plate.name,'plate');
  assert.equal(sfx.status().alarm,1);
  assert.ok(shot.gain<base*.13&&lock.gain<lockGain&&lock.gain>lockGain*.65);
  assert.ok(wind.gain<baseWind*.45);
  assert.deepEqual(duck.at(-1),[.46,520]);
  step(113);
  const tail=clips.find(v=>v.name==='rumble');
  assert.ok(tail?.gain>0&&tail.gain<base*.06);
  step(22);assert.ok(sfx.play('watch/near'));
  assert.equal(sfx.status().alarm,1);
  step(300);
  assert.ok(sfx.status().alarm>0&&sfx.status().alarm<1);
  assert.equal(plate.gain,loud);
  step(680);
  assert.equal(sfx.status().alarm,0);
  assert.equal(shot.gain,base);
  assert.equal(wind.gain,baseWind);
  assert.equal(lock.gain,lockGain);
  ctx.CORIUM_VIEW.sfxVolume=50;sfx.setLevels();
  assert.equal(shot.gain,base/2);
  assert.equal(wind.gain,baseWind/2);
});

test('alarm retirement, suspension and the 16 voice / 24 layer budget cover an overcrowded volley',async()=>{
  const {sfx,step,events,clips,ctx}=await fixture();
  for(const [,type] of attackSounds().slice(0,20)){
    sfx.play('weapon/'+type);step(51);
  }
  assert.ok(sfx.play('ultimate/impact'));
  assert.ok(sfx.play('finale/horn'));step(40);
  const horn=clips.at(-1);
  assert.equal(sfx.status().alarm,1);
  assert.ok(sfx.status().activeVoices<=16&&sfx.status().activeLayers<=24);
  assert.ok(sfx.status().stolen>0);
  sfx.stopAlarms();
  assert.equal(sfx.status().alarm,0);
  assert.ok(!horn.on);
  ctx.state.pause=true;assert.equal(sfx.play('watch/breach'),false);
  ctx.state.pause=false;ctx.mute=true;assert.equal(sfx.play('watch/breach'),false);
  ctx.mute=false;
  assert.ok(sfx.play('watch/breach'));
  const n=clips.length;
  events.pagehide();step(900);
  assert.equal(sfx.status().alarm,0);
  assert.equal(sfx.status().activeVoices,0);
  assert.ok(clips.every(c=>!c.on));
  assert.equal(clips.length,n);
});
