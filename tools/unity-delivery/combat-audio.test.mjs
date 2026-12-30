import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import './choreography.js';
import {installCombatAudio} from './combat-audio.mjs';

const site=process.env.CORIUM_PLAYER||'.';
const files=new Map();
const get=path=>files.get(path)??readFileSync(join(site,path),'utf8');
const revision=JSON.parse(get('release.json')).release;
installCombatAudio(get,(path,code)=>files.set(path,code),revision);
const sound=get('territos/v17/sound.js');
const body=sound.slice(0,sound.indexOf('// Regional diegetic ambience'));
const center={x:425,y:248,width:850,height:390};
const contact=(weaponId,elite=true)=>({id:elite?'B16':null,impact:{at:1,weaponId,serial:2,stroke:0,result:'hit',loss:9}});
async function rig(){
  const layers=[],timers=new Map();
  let now=0,n=1;
  function advance(ms){
    const end=now+ms;
    for(;;){
      const entry=[...timers].sort((a,b)=>a[1].due-b[1].due)[0];
      if(!entry||entry[1].due>end)break;
      const [key,{due,fn}]=entry;
      timers.delete(key);now=due;fn();
    }
    now=end;
  }
  class Howl{
    constructor(opts){this.options=opts}
    load(){}
    state(){return 'loaded'}
    play(name){
      assert.ok(this.options.sprite[name],name);
      layers.push({name,start:now});
      return layers.length;
    }
    rate(value,id){layers[id-1].rate=value}
    volume(value,id){layers[id-1].level=value}
    stereo(value,id){layers[id-1].pan=value}
    stop(id){layers[id-1].stopped=true}
    once(){}
    off(){}
  }
  const ctx={Howl,Howler:{usingWebAudio:true,volume(){}},state:{phase:'action',elapsed:1},
    mute:false,window:{},document:{getElementById:()=>({classList:{contains:()=>true}})},
    performance:{now:()=>now},CoriumChoreography,CoriumAttackPose,FieldMusic:{duck(){}},CORIUM_VIEW:{},btoa,
    requestAnimationFrame:()=>1,cancelAnimationFrame(){},clearTimeout:i=>timers.delete(i),
    setTimeout(fn,delay){timers.set(++n,{fn,due:now+delay});return n}};
  const mixer=runInNewContext(body+';FieldSound;',ctx);
  await mixer.unlock();
  assert.equal(mixer.status().engagementBank,'loaded');
  return {ctx,mixer,advance,layers};
}

test('combat audio assembly remains stable and invalidates both sound script URLs',()=>{
  installCombatAudio(get,path=>assert.fail('rewritten '+path),revision);
  for(const key of ['index.html','command.html'])assert.ok(get(key).includes('sound.js?rev='+revision));
  for(const path of ['territos/v17/sound.js','territos/battle-v15.js','territos/factions/actives.js','beta-portal.js'])
    assert.doesNotThrow(()=>new Function(get(path)),path);
});

test('each of the 80 public releases owns one attack and one faction response',async()=>{
  const {mixer,layers,advance}=await rig();
  const material=new Set();
  for(const spec of Object.values(CoriumChoreography)){
    const before=layers.length,kind='cin/'+spec.skill+'/release';
    assert.ok(mixer.play(kind,center),spec.id);
    assert.equal(layers.length,before+1);
    assert.equal(mixer.play(kind,center),false);
    advance(150);
    assert.equal(layers.length,before+2,spec.id);
    material.add(layers[before].name);
    if(spec.effect==='heal')assert.ok(['guard','bolt','sprout'].includes(layers[before].name));
    assert.equal(mixer.status().activeVoices,1);
    for(const l of layers.slice(-2))assert.ok(l.rate>0&&l.level>0&&l.level<1);
    mixer.silence();
  }
  assert.ok(material.size>=10);
  assert.equal(mixer.status().engagementPlayed,80);
});

test('audible contact follows the projected strike, not the speed of a redraw',async()=>{
  const {mixer,layers,ctx,advance}=await rig();
  for(const [id,expected] of [['U06',0],['U11',65],['A09',45]]){
    const start=layers.length;
    mixer.play('receive/hit',center,contact(id));
    if(expected){advance(expected-1);assert.equal(layers.length,start);advance(1)}
    assert.equal(layers.length,start+1);
    mixer.silence();
  }
  ctx.state.elapsed=1.030;
  mixer.play('receive/hit',center,contact('A09',false));
  const before=layers.length;
  advance(14);assert.equal(layers.length,before);advance(1);assert.equal(layers.length,before+1);
  mixer.silence();
  ctx.CORIUM_VIEW.reduceMotion=true;
  mixer.play('receive/hit',center,contact('U11'));
  assert.equal(layers.length,before+2);
});

test('an opening precision hit is not doubled, and a muted or paused late arrival is silent',async()=>{
  const {mixer,layers,advance,ctx}=await rig();
  assert.ok(mixer.play('read/impact',center,contact('A09')));
  assert.equal(mixer.play('receive/predicted',center,contact('A09')),false);
  advance(45);assert.deepEqual(layers.map(v=>v.name),['smash']);
  mixer.silence();
  for(const stop of [()=>mixer.silence(),()=>ctx.state.pause=true,()=>ctx.mute=true]){
    ctx.mute=false;ctx.state.pause=false;
    mixer.play('receive/hit',center,contact('U11'));
    stop();advance(300);
    assert.equal(layers.length,1);
    assert.equal(mixer.status().activeVoices,0);
  }
});

test('squad hits leave the elite channel clear in a crowded battle',async()=>{
  const {mixer,layers,advance}=await rig();
  assert.ok(mixer.play('receive/hit',center,contact('U06',false)));
  assert.ok(mixer.play('receive/hit',center,contact('U06')));
  assert.ok(layers[0].level<layers[1].level);
  for(const name of ['guardBlade','rifle','step','haul','mineHit','guardShot','contact','shot','slash','fall'])
    mixer.play(name,center);
  for(const key of ['spear','shield','hammer','blade','bow','scope','auto','pistol','rifle','cannon','tool','field','vine'])
    mixer.play('weapon/'+key,center);
  assert.ok(mixer.play('cin/PU01/release',center));
  advance(210);
  const s=mixer.status();
  assert.ok(s.activeVoices<=16&&s.activeLayers<=24&&s.stolen>0&&s.errors===0);
  assert.ok(layers.some(v=>v.name==='guard'&&!v.stopped));
  mixer.silence();advance(2000);
  assert.equal(mixer.status().activeLayers,0);
});

test('both seats and the local skill routine hear the same release only once',()=>{
  const events=[];
  const context={CoriumChoreography,state:{elapsed:1,skillCues:[]},
    audio:(kind,point)=>events.push({kind,point}),weaponCue:()=> 'weapon/rifle'};
  const code=get('territos/factions/actives.js'),portal=get('beta-portal.js');
  const feedback=runInNewContext(code.slice(code.indexOf('function feedback(u,t,s,phase'),code.indexOf('function heal(u,t,amount'))+';feedback',context);
  const friends=runInNewContext(portal.slice(portal.indexOf('function friendEffects(){'),portal.indexOf('// Online play borrows'))+';friendEffects',context);
  for(const [seat,id] of [[0,'U11'],[1,'A17']]){
    const fit=CoriumChoreography[id],u={x:1,y:3,id,deployment:2,side:seat};
    const cue=feedback(u,{x:2,y:3},{id:fit.skill,owner:id,effect:fit.effect},'release');
    const frame={elapsed:1,skillCues:[cue]};
    const present=friends();
    present(frame);present(structuredClone(frame));
    const key='cin/'+fit.skill+'/release';
    assert.deepEqual(events.splice(0).map(v=>v.kind),[key,key]);
  }
  const muted=friends();
  const s={elapsed:1,skillCues:[{id:'PU11',phase:'release',at:1,x:2,y:4,side:1,caster:5}]};
  muted(s,true);muted(s);
  assert.equal(events.length,0);
});

test('only confirmed direct elite damage emits a local squad response',()=>{
  const script=get('territos/battle-v15.js'),events=[];
  const noop=()=>{};
  const context={
    state:{phase:'action',elapsed:1,damageCues:new Map(),economy:{tactics:{predicted:2}}},
    audio:kind=>events.push(kind),BattleRead:{receipt:noop},RolePassives:{confirmed:noop},
    CombatArt:{position:u=>({x:u.x,y:u.y})},CoriumEnergy:{contact:noop},
    TrooperCorps:{hurt:(u,d)=>u.hp-=d},SeasonActives:{mitigation:noop,confirmed:noop},
    baseImmune:()=>false,animateStrike:noop,receipt400:noop,weaponCue:()=> 'weapon/bow',
    replenishCrew:noop,vfx:noop
  };
  const run=runInNewContext('const contactHistory=new WeakMap();'+script.slice(
    script.indexOf('function damageReceipt(unit)'),script.indexOf('// Legacy entry point retained for simulation/test callers'))+';settleHits',context);
  for(const [overrides,expected] of [
    [{result:'hit'},['weapon/bow','receive/hit']],
    [{result:'graze'},['weapon/bow','receive/graze']],
    [{result:'intercept'},['weapon/bow','receive/intercept']],
    [{result:'hit',damage:0},[]],
    [{skill:'PU11'},[]]
  ]){
    const source={id:'A09',x:3,y:5,side:0,deployment:3};
    const target={side:1,x:5,y:5,hp:40,members:[]};
    run([{source,target,damage:6,...overrides}]);
    assert.deepEqual(events.splice(0),expected);
  }
});

test('four rooms throw a quiet short return across the projected screen and mute cancels it',async()=>{
  const {mixer,ctx,advance,layers}=await rig();
  const shot={...center,x:680};
  const times=[];
  for(const [stage,surface] of [[1,'sweep'],[6,'rock'],[11,'leaves'],[16,'rumble']]){
    const base=layers.length;
    ctx.state.stageId=stage;
    assert.ok(mixer.play('weapon/cannon',shot,{side:1,id:'U11'}));
    advance(250);
    const events=layers.slice(base);
    assert.equal(events.length,3);
    const echo=events.find(l=>l.name.startsWith(surface+'/'));
    assert.ok(echo&&echo.pan<0&&events[0].pan>0&&echo.level<events[0].level*.40,surface);
    times.push(echo.start-events[0].start);
    mixer.silence();
  }
  assert.ok(times[2]<times[1]&&times[1]<times[0]&&times[0]<times[3]);
  mixer.play('weapon/cannon',shot);
  const before=layers.length;
  mixer.silence();
  advance(300);
  assert.equal(layers.length,before);
});

test('trooper faction and tier supply weight while a graze never plays a body strike',async()=>{
  const {mixer,layers,advance}=await rig();
  for(const [faction,detail] of [['union','latch'],['black_comet','links'],['astra','leaves'],['monarch','plate']]){
    const speeds=[];
    for(const tier of [1,3]){
      const before=layers.length;
      mixer.play('rifle',center,{side:0,tier,faction,strike:{take:1}});
      advance(150);
      assert.equal(layers.length,before+2,faction);
      assert.ok(layers[before+1].name.startsWith(detail+'/'),faction);
      speeds.push(layers[before].rate);
      mixer.silence();
    }
    assert.ok(speeds[0]>speeds[1]);
  }
  const offset=layers.length;
  mixer.play('receive/graze',center,contact('U06'));
  advance(160);
  assert.deepEqual(layers.slice(offset).map(x=>x.name.split('/')[0]),['edge','cloth']);
});

test('dense volleys leave room for a confirmed opening hit and skip optional world tails',async()=>{
  const {mixer,layers,advance,ctx}=await rig();
  ctx.state.stageId=16;
  mixer.play('weapon/cannon',center);
  const plain=layers[0].level;
  mixer.silence();
  for(const cue of ['rifle','slash','step','weapon/fist','weapon/blade','weapon/scope','weapon/twin','weapon/optic'])
    mixer.play(cue,center);
  const before=layers.length;
  mixer.play('weapon/cannon',center);
  assert.ok(layers[before].level<plain*.8);
  assert.ok(mixer.play('read/impact',center,contact('U06')));
  assert.equal(layers.at(-1).name,'smash');
  advance(250);
  assert.ok(mixer.status().activeLayers<=24);
  assert.ok(!layers.some(x=>x.name.startsWith('rumble/')&&x.pan<0));
});
