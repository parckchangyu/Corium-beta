import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {adaptThreeStrike} from '../tools/art/three-strike.mjs';
import {adaptThreeAudio} from '../tools/art/three-audio.mjs';

const read=path=>readFileSync(new URL('../dist/territos/'+path,import.meta.url),'utf8');
const player=adaptThreeAudio(adaptThreeStrike(read('battle-v15.js')));
const position=x=>({x,y:210,width:844,height:390});

// Run the actual mixer and the emitted world-to-screen bridge, with deterministic
// voice handles and a manual clock for secondary layers.
async function mixer(){
  let now=1000;
  const sounds=[],timers=new Map();
  class Howl {
    constructor(options){this.options=options}
    state(){return 'loaded'}
    play(sprite){
      assert.ok(this.options.sprite[sprite],sprite);
      return sounds.push({sprite,playing:true});
    }
    once(){} off(){}
    stop(id){sounds[id-1].playing=false}
    volume(gain,id){sounds[id-1].gain=gain}
    rate(rate,id){sounds[id-1].rate=rate}
    stereo(pan,id){sounds[id-1].pan=pan}
  }
  const ctx=vm.createContext({
    Howl,Howler:{volume(){}},btoa,performance:{now:()=>now},mute:false,
    document:{addEventListener(){},getElementById(){return null}},
    window:{addEventListener(){}},state:{phase:'action'},W:844,H:390,TerritosWorld:{},
    viewEnv:()=>({point:(x,y)=>({x,y})}),
    setTimeout(fn,ms){timers.set(fn,now+ms);return fn},clearTimeout:fn=>timers.delete(fn)
  });
  const bridge=player.slice(player.indexOf('function audio('),player.indexOf('function rejectAction('));
  const {sound,audio}=vm.runInContext(read('v17/sound.js')+'\n'+bridge+';({sound:FieldSound,audio})',ctx);
  await sound.unlock();
  function tick(ms){
    now+=ms;
    for(const [fn,at] of timers)if(at<=now){timers.delete(fn);fn()}
  }
  return {sound,audio,sounds,tick};
}

test('world attacks and receipts keep opposite fights, with one shared center and bounded tails',async()=>{
  for(const [left,right] of [[272,572],[572,272]]){
    const {sound,tick,sounds}=await mixer();
    for(const kind of ['weapon/fist','guard/blade','receive/hit','receive/intercept','receive/graze']){
      const start=sounds.length;
      assert.ok(sound.play(kind,position(left)));
      assert.ok(sound.play(kind,position(right)));
      assert.equal(sound.play(kind,position(422)),false);
      assert.equal(sound.play(kind,position(right)),false);
      assert.deepEqual(sounds.slice(start).map(s=>s.pan),[left,right].map(x=>sound.spatial(position(x)).pan));
      tick(120);
      assert.ok(sound.play(kind,position(422)));
      assert.equal(sound.play(kind,position(left)),false);
      sound.silence();
      assert.ok(sound.play(kind));
      assert.equal(sound.play(kind,position(right)),false);
      sound.silence();
    }
    tick(500);
    assert.ok(sounds.every(s=>!s.playing));
    // Eight attacks and eight receipts occupy all 16 voices before the
    // receipts' tails arrive. The tails must not grow the pool beyond 24.
    for(const x of [left,right]){
      for(const family of ['fist','blade','shield','optic'])assert.ok(sound.play('weapon/'+family,position(x)));
      for(const result of ['hit','graze','intercept','predicted'])assert.ok(sound.play('receive/'+result,position(x)));
    }
    tick(90);
    assert.equal(sound.status().activeVoices,16);
    assert.equal(sound.status().activeLayers,24);
    assert.equal(sound.play('step',position(left)),false);
    sound.silence();
    assert.equal(sound.status().activeLayers,0);
  }
});

test('gait edges and idle gestures use faction materials without bypassing the shared cadence',async()=>{
  const {sound,sounds,tick,audio}=await mixer();
  for(const kind of ['step','field/gear']){
    const combinations=new Set();
    for(const faction of ['union','black_comet','astra','monarch']){
      const actor={x:609,y:190,id:'elite',deployment:1,faction,locomotion:{entry:false,exit:true}};
      const start=sounds.length;
      audio(kind,actor);
      audio(kind,{...actor,faction:'union',deployment:2});
      assert.equal(sound.status().activeVoices,1);
      tick(120);
      const clips=sounds.slice(start);
      assert.equal(clips.length,2);
      assert.ok(clips.every(s=>s.pan>0&&s.gain>0&&s.gain<.12));
      combinations.add(clips.map(s=>s.sprite.split('/')[0]).join('+'));
      sound.silence();
      if(kind==='step'){
        actor.locomotion.entry=true;
        audio(kind,actor);tick(120);
        assert.equal(sound.status().activeLayers,1);
        actor.locomotion.exit=false;
        actor.stepAt=.2;
        tick(200);audio(kind,actor);
        assert.equal(sound.status().activeVoices,2);
        tick(45);
        assert.equal(sound.status().activeLayers,3);
        sound.silence();tick(200);
        assert.equal(sound.status().activeLayers,0);
      }
    }
    assert.equal(combinations.size,4);
  }
});

test('the emitted structure strike locates the attack at its owner and leaves rock damage at its target',()=>{
  const src=player.slice(player.indexOf('function engagement('),player.indexOf('function attackCanContinue('));
  const calls=[],rock={x:5,y:4};
  const actor={x:2,y:4,live:true,shotsFired:0,order:{kind:'attack',budget:1,to:{...rock},structure:'rock'}};
  vm.runInNewContext(src+';engagement([], [actor], 5)',{
    actor,inHomeBerth:()=>false,volleyWindow:10,RolePassives:{pursuit(){}},tilePosition:p=>p,
    resolveTile:()=>({result:'structure',rock}),volleyPower:()=>1,animateStrike(){},
    weaponCue:()=>'weapon/scope',audio:(kind,owner)=>calls.push(owner),
    RegionEnvironment:{hitRock:target=>calls.push(target)}
  });
  assert.equal(calls[0],actor);
  assert.equal(calls[1],rock);
});
