import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const code=readFileSync(new URL('../dist/territos/v17/sound.js',import.meta.url),'utf8');
const scenes=['violet-tide','oxide-freight','sapwood-echo','core-watcher'];

// Keep the real mixer and only replace the audio hardware and frame clock.
async function fixture(){
  const beds=[],details=[],frames=new Set();
  let ms=0,id=0,foley;
  class Howl{
    constructor(options){
      this.options=options;
      this.speed=options.rate;
      if(options.src[0].includes('/ambience/'))beds.push(this);
      if(options.src[0].endsWith('field-foley.mp3'))foley=this;
    }
    state(){return this.gone?'unloaded':'loaded'}
    play(key){
      this.id=typeof key==='number'?key:++id;
      this.active=true;
      this.options.onplay?.(this.id);
      if(this===foley){
        assert.ok(this.options.sprite[key]);
        details.push(this.detail={key});
      }
      return this.id;
    }
    playing(){return this.active}
    unload(){this.gone=true;this.active=false}
    pause(){this.active=false}
    stop(){this.active=false}
    volume(value){this.level=value;if(this.detail)this.detail.level=value}
    stereo(value){this.pan=value;if(this.detail)this.detail.pan=value}
    rate(value){this.speed=value;if(this.detail)this.detail.rate=value}
    once(){}
    off(){}
  }
  const ctx=vm.createContext({
    Howl,Howler:{volume(){}},btoa,performance:{now:()=>ms},mute:false,
    state:{phase:'command'},stage:1,sectorFor:n=>({music:scenes[Math.floor((n-1)/5)]}),
    CORIUM_VIEW:{sfxVolume:100},window:{addEventListener(){}},
    document:{addEventListener(){},getElementById:()=>({classList:{contains:()=>true}})},
    requestAnimationFrame:fn=>{frames.add(fn);return fn},cancelAnimationFrame:fn=>frames.delete(fn)
  });
  const {air,sound}=vm.runInContext(code+';({air:FieldAmbience,sound:FieldSound})',ctx);
  await sound.unlock();
  function update(){
    air.update(true);
    ms+=1000;
    for(const fn of [...frames]){frames.delete(fn);fn(ms)}
  }
  return {ctx,air,sound,beds,foley,details,update};
}

test('20 stage mixes reuse one bed per region and a single, spatial, command-only accent',async()=>{
  const {ctx,air,sound,beds,details,update}=await fixture();
  const palettes=[['sweep','links','bark'],['rock','plate','sweep'],['leaves','bark'],['rumble','rock','engine']];
  const rates=scenes.map(()=>new Set());
  for(let n=1;n<=20;n++){
    ctx.stage=n;update();
    const region=Math.floor((n-1)/5),bed=beds.at(-1);
    assert.equal(beds.length,region+1);
    assert.equal(beds.filter(b=>!b.gone).length,1);
    assert.equal(sound.status().activeVoices,0);
    rates[region].add(bed.speed);
    air.weather(0,.5,-1);
    air.weather(22,.9,1);
    assert.ok(bed.level>0&&bed.level<.42&&bed.pan>0&&bed.pan<=.18);
    assert.equal(details.length,n);
    const d=details.at(-1);
    assert.ok(palettes[region].includes(d.key.split('/')[0]));
    assert.ok(d.rate>.5&&d.rate<1.4&&d.level>0&&d.level<.12&&Math.abs(d.pan)<=.6);
    assert.equal(sound.status().activeLayers,1);
  }
  assert.ok(rates.every(set=>set.size===5));
  ctx.state.phase='action';update();
  air.weather(55,.7,-1);
  assert.equal(details.length,20);
  assert.equal(sound.status().activeVoices,0);
});

test('ambience skips missed beats, scales with SFX and never substitutes UI audio',async()=>{
  const {ctx,air,sound,beds,foley,details,update}=await fixture();
  update();
  air.weather(0,.7,-1);air.weather(300,.7,-1);air.weather(300,.7,-1);
  assert.equal(details.length,1);
  const before=[beds[0].level,foley.level];
  ctx.CORIUM_VIEW.sfxVolume=50;sound.setLevels();
  assert.equal(beds[0].level,before[0]*.5);
  assert.equal(foley.level,before[1]*.5);
  ctx.state.pause=true;update();
  assert.ok(!beds[0].active&&!foley.active);
  ctx.state.pause=false;update();
  ctx.mute=true;update();
  assert.ok(!beds[0].active);
  ctx.mute=false;update();
  foley.unload();
  air.weather(600,.9,1);
  assert.equal(sound.status().played,1);
  assert.equal(details.length,1);
  ctx.state.winner=0;update();
  assert.ok(beds[0].gone);
});
