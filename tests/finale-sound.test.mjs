import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {adaptFinaleSound} from '../tools/art/finale-sound.js';

const mixer=adaptFinaleSound(readFileSync(new URL('../dist/territos/v17/sound.js',import.meta.url),'utf8'));

async function fixture(){
  const plays=[],timers=new Map(),frames=new Set(),events={};
  let now=1000;
  class Howl{
    constructor(options){this.options=options;this.ids=[]}
    state(){return this.done?'unloaded':'loaded'}
    play(key){
      if(typeof key!=='number'&&this.options.sprite)assert.ok(this.options.sprite[key],key);
      const id=typeof key==='number'?key:plays.push({key,src:this.options.src[0]})-1;
      plays[id].playing=true;this.ids.push(id);
      if(this.options.onplay)timers.set(()=>this.options.onplay(id),now);
      return id;
    }
    playing(id){return plays[id].playing}
    stop(id){plays[id].playing=false}
    pause(id){this.stop(id)}
    once(){} off(){}
    unload(){for(const id of this.ids)this.stop(id);this.done=true}
    volume(n,id){plays[id].gain=n}
    rate(n,id){plays[id].rate=n}
  }
  const scene={phase:'command',elapsed:21,winner:null,viewSide:0,carrierHP:[800,800],carrierMaxHP:800,teams:['union','astra']};
  const ctx=vm.createContext({btoa,Howl,Howler:{volume(){}},performance:{now:()=>now},state:scene,
    mute:false,stage:1,sectorFor:()=>({music:'violet-tide'}),CORIUM_VIEW:{sfxVolume:100,musicVolume:100},
    document:{hidden:false,getElementById:()=>({classList:{contains:()=>true}}),addEventListener:(k,fn)=>events[k]=fn},
    window:{addEventListener:(k,fn)=>events[k]=fn},
    setTimeout(fn,ms){timers.set(fn,now+ms);return fn},clearTimeout:fn=>timers.delete(fn),
    requestAnimationFrame(fn){frames.add(fn);return fn},cancelAnimationFrame:fn=>frames.delete(fn)
  });
  const {sound,music,update}=vm.runInContext(mixer+';({sound:FieldSound,music:FieldMusic,update:CoriumFinaleSound.update})',ctx);
  function advance(ms){
    now+=ms;
    for(const [fn,at] of [...timers])if(at<=now){timers.delete(fn);fn()}
    for(const fn of [...frames]){frames.delete(fn);fn(now)}
  }
  await sound.unlock();music.update(true);advance(20);advance(2000);
  return {scene,plays,ctx,music,sound,update,events,advance};
}

test('endgame drums follow the music slider, ducking, command/action, suspension and retirement',async()=>{
  const {scene,ctx,plays,music,sound,update,events,advance}=await fixture();
  assert.equal(music.status().tension,null);
  ctx.mute=true;
  for(let i=0;i<12;i++){update(scene,1);advance(75)}
  assert.ok(music.status().tension.playing);
  const drum=plays.find(x=>x.src.startsWith('data:audio/wav'));
  const gain=drum.gain;
  assert.ok(gain>.1&&drum.rate>1);
  assert.equal(plays.find(x=>x.src.endsWith('.m4a')).rate,undefined);
  ctx.CORIUM_VIEW.musicVolume=50;sound.setLevels();
  assert.equal(drum.gain,gain/2);
  music.duck(.5,500);advance(80);assert.equal(drum.gain,gain/4);
  scene.phase='action';music.update();advance(550);assert.ok(drum.playing);
  scene.phase='command';music.update();advance(550);assert.ok(drum.playing);
  for(let i=0;i<12;i++){update(scene,0);advance(95)}
  assert.equal(music.status().tension,null);assert.ok(!drum.playing);
  update(scene,1);advance(100);scene.pause=true;music.update();assert.equal(music.status().tension,null);
  scene.pause=false;music.update();update(scene,1);advance(100);
  events.pagehide();assert.equal(music.status().tension,null);
  update(scene,1);assert.equal(music.status().tension,null);
  events.pageshow();advance(100);music.setEnabled(false);update(scene,1);
  assert.equal(music.status().tension,null);
});

test('friendly hull alarm only, 50/25/10 percent thresholds, presentation-time cadence and lifecycle cancellation',async()=>{
  const {scene,ctx,plays,music,update,advance,events}=await fixture();
  const horns=()=>plays.filter(p=>p.key==='finale/horn');
  scene.viewSide=1;scene.carrierHP=[40,401];update(scene);assert.equal(horns().length,0);
  scene.carrierHP[1]=400;update(scene);assert.ok(plays.some(v=>v.key?.startsWith('plate/')));
  scene.carrierHP[1]=200;update(scene);assert.equal(horns().length,1);
  for(let i=0;i<100;i++){scene.elapsed+=40;update(scene)}
  assert.equal(horns().length,1);
  advance(1800);scene.carrierHP[1]=80;update(scene);
  assert.equal(horns().length,2);advance(8400);update(scene);assert.equal(horns().length,2);
  advance(100);update(scene);assert.equal(horns().length,3);
  scene.pause=true;music.update();assert.ok(horns().every(p=>!p.playing));
  scene.pause=false;music.update();ctx.document.hidden=true;events.visibilitychange();advance(20000);update(scene);
  assert.equal(horns().length,3);
  ctx.document.hidden=false;ctx.mute=true;update(scene);assert.equal(horns().length,3);
  delete ctx.Howl;delete ctx.Howler;update(scene,1);
});

test('one confirmed final delivery, including the compressed command, never a plunder-only or score result',async()=>{
  const {scene,ctx,plays,sound,update,advance}=await fixture();
  const result={...scene,phase:'ended',winner:1,endReason:'ore-goal',settlingCommand:true};
  const count=()=>plays.filter(v=>v.key?.startsWith('latch/')).length;
  update({...result,troops:[{side:0,unloadedAt:21},{side:1,unloadedAt:20.95}]});
  update({...result,endReason:'round-score',troops:[{side:1,unloadedAt:21}]});
  assert.equal(count(),0);
  const win={...result,troops:[{side:1,unloadedAt:21}]},snapshot=JSON.stringify(win);
  update(win);update(win);advance(500);update(win);assert.equal(count(),1);
  assert.equal(JSON.stringify(win),snapshot);assert.ok(plays.some(v=>v.key==='bronze/0'));
  ctx.isBaseCell=(side,cell)=>side===1&&cell.x===7;
  update({...result,deliveryCues:[{at:21,x:7,amount:10}]});assert.equal(count(),2);
  assert.ok(sound.status().activeLayers<=24);
});

test('destruction uses a single cancellable faction voice instead of doubling the generic sinking cue',async()=>{
  const {scene,advance,plays,sound}=await fixture();
  Object.assign(scene,{phase:'ended',winner:0,carrierHP:[800,0]});
  for(const [f,clip,tail] of [['union','engine','blast'],['black_comet','links','blast'],['astra','bark','leaves'],['monarch','latch','bronze']]){
    scene.teams[1]=f;
    assert.ok(sound.play('sinking'));
    assert.equal(plays.at(-1).key.split('/')[0],clip);
    advance(300);
    assert.equal(plays.at(-1).key.split('/')[0],tail);
    assert.equal(sound.status().activeVoices,1);
    sound.silence();assert.equal(sound.status().activeLayers,0);
  }
});
