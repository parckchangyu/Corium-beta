import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const code=readFileSync(new URL('../dist/territos/v17/sound.js',import.meta.url),'utf8');
function fixture(){
  let time=1000,sequence=0,hidden=false,inMatch=false,portrait=false;
  const timers=new Map(),rafs=new Map(),instances=[],storage=new Map();
  class Howl {
    constructor(options){
      this.options=options;this.ids=new Map();this.listeners=[];this.destroyed=false;this._webAudio=false;
      instances.push(this);
    }
    state(){return this.destroyed?'unloaded':'loaded'}
    play(key){
      const id=typeof key==='number'?key:++sequence;
      const row=this.ids.get(id)||{sprite:key};
      Object.assign(row,{playing:true});this.ids.set(id,row);
      const t=++sequence;timers.set(t,{at:time,fn:()=>{if(row.playing&&!this.destroyed)this.options.onplay?.(id)}});
      return id;
    }
    playing(id){return this.ids.get(id)?.playing===true}
    pause(id){const row=this.ids.get(id);if(row)row.playing=false}
    stop(id){this.pause(id)}
    unload(){this.destroyed=true;for(const id of this.ids.keys())this.stop(id)}
    once(event,fn,id){this.listeners.push({event,fn,id})}
    off(event,fn,id){this.listeners=this.listeners.filter(x=>!(x.event===event&&x.fn===fn&&x.id===id))}
    end(id){this.pause(id);for(const x of [...this.listeners])if(x.id===id&&x.event==='end')x.fn()}
    volume(value,id){const row=this.ids.get(id);if(row)row.volume=value}
    rate(value,id){const row=this.ids.get(id);if(row)row.rate=value}
    stereo(value,id){const row=this.ids.get(id);if(row)row.pan=value}
  }
  const ctx=vm.createContext({Howl,Howler:{noAudio:false,usingWebAudio:false,volume(){}},
    btoa,console,performance:{now:()=>time},
    setTimeout(fn,ms){const id=++sequence;timers.set(id,{at:time+ms,fn});return id},
    clearTimeout:id=>timers.delete(id),
    requestAnimationFrame(fn){const id=++sequence;rafs.set(id,fn);return id},
    cancelAnimationFrame:id=>rafs.delete(id),
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    document:{get hidden(){return hidden},getElementById(){return {classList:{contains:()=>inMatch}}},addEventListener(){}},
    window:{addEventListener(){},matchMedia:()=>({matches:portrait})},
    mute:false,state:{phase:'command',pause:false},stage:1,sectorFor:n=>({music:['first-light','violet-tide','oxide-freight','sapwood-echo','core-watcher'][n%5]}),
    CORIUM_VIEW:{sfxVolume:100,musicVolume:100}
  });
  const api=vm.runInContext(code+';({sound:FieldSound,music:FieldMusic,state:CoriumAudio.state})',ctx);
  function advance(ms){
    const end=time+ms;
    let pending;
    while((pending=[...timers].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0])){
      const [id,row]=pending;timers.delete(id);time=row.at;row.fn();
    }
    time=end;const jobs=[...rafs.values()];rafs.clear();for(const fn of jobs)fn(time);
  }
  return {api,ctx,advance,instances,timers,setMatch:v=>{inMatch=v},setHidden:v=>{hidden=v},setPortrait:v=>{portrait=v}};
}
test('Howler cue bank preserves sprite geometry, pan, pitch, volume and cancellation of layered tails',async()=>{
  const f=fixture(),{sound}=f.api;assert.equal(sound.play('deploy'),false);
  await sound.unlock();
  const bank=f.instances.find(h=>h.options.src[0].endsWith('corium-cues.mp3'));
  assert.ok(bank.options.sprite['mineHit/2'][1]>300);
  assert.equal(sound.play('cin/C01/release',.95),true);
  const first=[...bank.ids.values()][0];
  assert.equal(first.sprite,'slash/0');assert.equal(first.pan,.7);assert.equal(first.rate,.72);
  assert.equal(sound.status().activeVoices,1);
  f.ctx.CORIUM_VIEW.sfxVolume=50;sound.setLevels();assert.ok(first.volume<.5);
  f.advance(60);assert.equal(bank.ids.size,2);
  assert.equal(sound.status().activeLayers,2);
  sound.silence();assert.equal(sound.status().activeVoices,0);assert.ok([...bank.ids.values()].every(x=>!x.playing));
  sound.play('cin/C01/release',-.2);const n=bank.ids.size;
  sound.silence();f.advance(500);assert.equal(bank.ids.size,n);
});
test('Howler voice budget reserves important feedback and bounds repeated work sounds',async()=>{
  const f=fixture(),{sound}=f.api;await sound.unlock();
  for(let i=0;i<16;i++)assert.equal(sound.play('select'),true);
  assert.equal(sound.status().activeVoices,16);
  assert.equal(sound.play('mineHit'),false);
  assert.equal(sound.play('win'),true);assert.equal(sound.status().stolen,1);
  assert.equal(sound.status().activeVoices,16);sound.silence();
  for(const k of ['mineHit','pickup','haul','passive/linked'])assert.equal(sound.play(k),true);
  assert.equal(sound.play('mineHit'),false);assert.equal(sound.play('deposit'),true);
  assert.equal(sound.status().activeVoices,4);
  f.setHidden(true);assert.equal(sound.play('win'),false);sound.silence();
});
test('Howler BGM authorizes on gesture, crossfades at most two tracks and resumes the same ID',async()=>{
  const f=fixture(),{music,sound}=f.api;music.update();
  assert.equal(music.status().tracks[0].playing,false);
  await sound.unlock();music.update(true);f.advance(0);f.advance(1500);
  assert.equal(music.status().tracks[0].weight,1);
  f.setMatch(true);music.update();f.advance(0);f.advance(700);
  assert.equal(music.status().tracks.length,2);
  f.ctx.stage=2;music.update();f.advance(0);f.advance(1500);
  assert.equal(music.status().tracks.length,1);
  assert.equal(music.status().tracks[0].scene,'oxide-freight');
  const track=f.instances.filter(h=>h.options.loop&&!h.destroyed)[0];
  const id=[...track.ids.keys()][0];
  f.ctx.state.phase='action';music.update();f.advance(150);assert.ok(music.status().duckWeight<1);
  f.advance(400);assert.equal(music.status().duckWeight,1);
  f.ctx.state.pause=true;music.update();assert.equal(track.playing(id),false);
  f.ctx.state.pause=false;music.update();f.advance(0);assert.equal(track.playing(id),true);assert.equal(track.ids.size,1);
  music.setEnabled(false);assert.equal(track.playing(id),false);
  f.ctx.mute=false;assert.equal(sound.play('select'),true);
  f.setPortrait(true);assert.equal(sound.play('select'),false);
});
test('legacy simulation can evaluate audio hooks without Howler or a browser context',()=>{
  const f=fixture();delete f.ctx.Howl;delete f.ctx.Howler;
  assert.equal(f.api.sound.play('select'),false);f.api.music.update();assert.equal(f.api.sound.status().available,false);
});
