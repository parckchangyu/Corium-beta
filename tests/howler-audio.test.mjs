import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const code=readFileSync(new URL('../dist/territos/v17/sound.js',import.meta.url),'utf8');
function fixture(manifest=null){
  let time=1000,sequence=0,hidden=false,inMatch=false,portrait=false;
  const timers=new Map(),rafs=new Map(),instances=[],storage=new Map(),documentEvents=new Map(),windowEvents=new Map();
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
    btoa,console,performance:{now:()=>time},fetch:manifest?async()=>({ok:true,json:async()=>manifest}):undefined,
    setTimeout(fn,ms){const id=++sequence;timers.set(id,{at:time+ms,fn});return id},
    clearTimeout:id=>timers.delete(id),
    requestAnimationFrame(fn){const id=++sequence;rafs.set(id,fn);return id},
    cancelAnimationFrame:id=>rafs.delete(id),
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    document:{get hidden(){return hidden},getElementById(){return {classList:{contains:()=>inMatch}}},addEventListener:(k,fn)=>documentEvents.set(k,fn)},
    window:{addEventListener:(k,fn)=>windowEvents.set(k,fn),matchMedia:()=>({matches:portrait})},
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
  return {api,ctx,advance,instances,timers,documentEvents,windowEvents,setMatch:v=>{inMatch=v},setHidden:v=>{hidden=v},setPortrait:v=>{portrait=v}};
}
test('Howler cue bank preserves sprite geometry, pan, pitch, volume and cancellation of layered tails',async()=>{
  const f=fixture(),{sound}=f.api;assert.equal(sound.play('deploy'),false);
  await sound.unlock();
  const bank=f.instances.find(h=>h.options.src[0].endsWith('corium-cues.mp3'));
  f.instances.find(h=>h.options.src[0].endsWith('field-foley.mp3')).destroyed=true; // verify legacy fallback before decoding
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
test('opposite prediction criticals retain both pans and tails within the shared voice budget',async()=>{
  for(const xs of [[84,760],[760,84]]){
    const f=fixture(),{sound}=f.api;await sound.unlock();
    const bank=f.instances.find(h=>h.options.src[0].endsWith('field-foley.mp3'));
    const pos=x=>({x,y:210,width:844,height:390});
    const hit=x=>sound.play('receive/predicted',pos(x));
    for(let i=0;i<16;i++)sound.play('select');
    assert.ok(hit(xs[0]));assert.ok(hit(xs[1]));
    assert.equal(sound.status().stolen,2);
    assert.equal(sound.status().activeVoices,16);
    assert.equal(hit(422),false);
    f.advance(74);
    assert.equal(hit(xs[0]),false);assert.equal(hit(xs[1]),false);
    const pans=xs.map(x=>sound.spatial(pos(x)).pan);
    assert.deepEqual([...bank.ids.values()].map(row=>row.pan),[...pans,...pans]);
    assert.ok(sound.status().activeLayers<=24);
    f.advance(2);
    assert.ok(hit(421));assert.equal(hit(423),false);
    assert.equal(hit(xs[0]),false);assert.equal(hit(xs[1]),false);
    sound.silence();
    assert.ok(sound.play('receive/predicted'));assert.equal(hit(xs[0]),false);
    assert.ok(sound.play('receive/hit',pos(xs[0])));
    // Independent contacts on opposite sides still coalesce within each side.
    assert.ok(sound.play('receive/hit',pos(xs[1])));
    assert.equal(sound.play('receive/hit',pos(xs[1])),false);
    sound.silence();f.advance(500);assert.equal(sound.status().activeLayers,0);
  }
});
test('fast linked steps keep their cadence while other walkers and repeated contacts stay capped',async()=>{
  const f=fixture(),{sound}=f.api;await sound.unlock();
  const step=(deployment,stepAt)=>sound.play('step',0,{deployment,stepAt,locomotion:{entry:stepAt>0}});
  assert.ok(step(1,0));
  for(let i=1;i<=5;i++){
    f.advance(150);
    assert.equal(step(2,i*.15),false);
    assert.equal(sound.play('step'),false);
    assert.equal(step(1,(i-1)*.15),false);
    assert.ok(step(1,i*.15));
  }
  f.advance(150);assert.equal(step(1,.9),false);
  assert.equal(sound.status().activeVoices,6);
  sound.silence();
  assert.ok(sound.play('step'));f.advance(150);assert.equal(step(1,1.05),false);
  f.advance(111);assert.ok(step(1,1.2));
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
  const track=f.instances.filter(h=>h.options.loop&&!h.destroyed&&h.options.src[0].endsWith('.m4a'))[0];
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

test('camera-space pan and distance are bounded; elite priority keeps distant cues audible',async()=>{
  const f=fixture(),{sound}=f.api;
  const left=sound.spatial({x:80,y:150,width:800,height:400}),right=sound.spatial({x:720,y:150,width:800,height:400});
  assert.ok(left.pan<0&&right.pan>0);assert.equal(left.gain,right.gain);
  const near=sound.spatial({x:400,y:312,width:800,height:400}),far=sound.spatial({x:400,y:20,width:800,height:400});
  assert.ok(near.gain>far.gain);assert.equal(near.gain,1);
  assert.ok(sound.spatial({x:1600,y:-100,width:800,height:400},5).gain>=.72);
  assert.equal(sound.spatial(.4).gain,1);assert.equal(sound.spatial(null).world,false);
  await sound.unlock();sound.play('hit',{x:80,y:150,width:800,height:400});
  const bank=f.instances.find(h=>h.options.src[0].endsWith('field-foley.mp3'));
  const row=[...bank.ids.values()].at(-1);
  assert.equal(row.pan,left.pan);assert.ok(row.volume<.85);assert.equal(sound.status().lastSpatial.world,true);
});
const sampleManifest=()=>({schema:1,assets:{
  custom:{file:'assets/audio/sfx/test-impact.mp3',sha256:'a'.repeat(64),duration:.5,rightsRecord:'unit fixture only'}
},cues:{'cin/C01/impact':{main:{asset:'custom',gain:.8,rate:1.1,delayMs:0},
  accent:{asset:'custom',gain:.2,rate:1,delayMs:50}}}});
test('SFX replacement catalog validates local assets and layers, and overrides are actually played',async()=>{
  const manifest=sampleManifest(),f=fixture(manifest),{sound}=f.api;
  assert.ok(sound.validateManifest(manifest));
  for(const file of ['https://example.invalid/audio.mp3','assets/audio/sfx/../x.mp3']){
    const bad=sampleManifest();bad.assets.custom.file=file;assert.throws(()=>sound.validateManifest(bad),/Invalid sound asset/);
  }
  const unknown=sampleManifest();unknown.cues['cin/C01/impact'].main.asset='missing';
  assert.throws(()=>sound.validateManifest(unknown),/Invalid sound layer/);
  const delayed=sampleManifest();delayed.cues['cin/C01/impact'].main.delayMs=10;
  assert.throws(()=>sound.validateManifest(delayed),/Invalid sound layer/);
  await sound.unlock();await sound.loadManifest();
  assert.equal(sound.status().overrides,1);
  assert.equal(sound.play('cin/C01/impact',.25),true);
  const custom=f.instances.find(h=>h.options.src[0].includes('test-impact.mp3'));
  const body=[...custom.ids.values()][0];assert.equal(body.rate,1.1);assert.equal(body.pan,.25);assert.equal(body.volume,.8);
  f.advance(60);assert.equal(sound.status().customPlayed,2);assert.equal(sound.status().activeLayers,2);
  sound.silence();assert.equal(sound.status().activeLayers,0);
});
test('priority reserves actual sound layers and confirmed skill contact is not starved by work cues',async()=>{
  const f=fixture(),{sound}=f.api;await sound.unlock();
  for(const k of ['mineHit','pickup','haul','passive/linked'])assert.ok(sound.play(k));
  assert.ok(sound.play('cin/C07/contact'));assert.ok(sound.play('cin/C06/heal'));
  sound.silence();
  for(let i=0;i<16;i++)assert.ok(sound.play('select'));
  assert.ok(sound.play('ultimate/union/release'));assert.equal(sound.status().activeVoices,16);
  assert.ok(sound.status().activeLayers<=24);
});
test('overlapping music ducks keep the stronger event and recover without changing the original track',async()=>{
  const f=fixture(),{sound,music}=f.api;await sound.unlock();music.update(true);f.advance(0);f.advance(1500);
  const track=f.instances.find(h=>h.options.loop),id=[...track.ids.keys()][0];
  assert.ok(track.options.src[0].endsWith('beyond-the-unknown.m4a'));
  music.duck(.4,750);f.advance(80);assert.equal(music.status().duckWeight,.4);
  music.duck(.78,260);f.advance(100);assert.equal(music.status().duckWeight,.4);
  f.advance(1000);assert.equal(music.status().duckWeight,1);assert.equal(track.ids.size,1);assert.equal(track.playing(id),true);
});
test('pagehide clears pending combat layers, pageshow restores the same music ID, pause works with music disabled',async()=>{
  const f=fixture(),{sound,music}=f.api;await sound.unlock();music.update(true);f.advance(0);f.advance(1500);
  const track=f.instances.find(h=>h.options.loop),id=[...track.ids.keys()][0];
  assert.ok(sound.play('cin/C01/release'));f.windowEvents.get('pagehide')();
  assert.equal(sound.status().activeVoices,0);assert.equal(track.playing(id),false);assert.equal(sound.play('hit'),false);
  f.windowEvents.get('pageshow')();f.advance(0);assert.equal(track.playing(id),true);assert.equal(track.ids.size,1);
  f.setMatch(true);music.update();f.advance(0);music.setEnabled(false);
  assert.ok(sound.play('cin/C01/release'));f.ctx.state.pause=true;music.update();
  assert.equal(sound.status().activeVoices,0);assert.equal(sound.play('hit'),false);
  f.ctx.state.pause=false;music.update();assert.ok(sound.play('hit'));
});
test('explicit WebAudio interruption cancels tails and resumes the already-authorized context',async()=>{
  const f=fixture(),{sound,music}=f.api,events=new Map();let resumes=0;
  const audioCtx={state:'running',addEventListener:(k,fn)=>events.set(k,fn),resume(){resumes++;this.state='running';return Promise.resolve()}};
  f.ctx.Howler.ctx=audioCtx;
  await sound.unlock();music.update(true);f.advance(0);f.advance(1500);
  assert.ok(sound.play('cin/C01/release'));audioCtx.state='interrupted';events.get('statechange')();
  assert.equal(sound.status().activeVoices,0);assert.equal(resumes,1);
  await sound.resume();await Promise.resolve();f.advance(0);
  assert.equal(audioCtx.state,'running');assert.ok(sound.status().resumeAttempts>=1);
});


test('adaptive tension follows action, fades out, and preserves the original track',async()=>{
  const f=fixture(),{sound,music}=f.api;await sound.unlock();f.setMatch(true);music.update(true);f.advance(0);f.advance(1500);
  const track=f.instances.find(h=>h.options.loop&&!h.destroyed&&h.options.src[0].endsWith('.m4a')),id=[...track.ids.keys()][0];
  f.ctx.state.phase='action';music.update();f.advance(0);f.advance(600);
  assert.ok(music.status().tension?.playing&&music.status().intensity>.99&&track.playing(id));
  f.ctx.state.phase='command';music.update();f.advance(600);
  assert.equal(music.status().tension,null);assert.ok(track.playing(id)&&track.ids.size===1);
  f.ctx.state.phase='action';music.update();f.advance(0);f.advance(600);music.setEnabled(false);
  assert.equal(music.status().tension,null);
});

test('regional ambience is independent from music, follows game sound volume and survives phase changes',async()=>{
  const f=fixture(),{sound,music}=f.api;
  await sound.unlock();music.update(true);f.advance(0);
  assert.equal(f.api.state().ambience.playing,false);
  f.setMatch(true);music.update();f.advance(0);f.advance(700);
  const a=f.api.state().ambience;
  assert.equal(a.scene,'violet-tide');assert.ok(a.playing);assert.ok(a.weight>.99);
  const loop=f.instances.find(h=>h.options.src[0].endsWith('coastal-docks.wav'));assert.ok(loop);
  const id=a.id;
  f.ctx.state.phase='action';music.update();f.advance(400);
  assert.equal(f.api.state().ambience.id,id);assert.equal(loop.ids.size,1);
  assert.ok(Math.abs(f.api.state().ambience.weight-.72)<.001);
  music.setEnabled(false);assert.ok(f.api.state().ambience.playing);
  f.ctx.CORIUM_VIEW.sfxVolume=50;sound.setLevels();
  assert.ok(Math.abs(loop.ids.get(id).volume-.30*.72*.5)<.001);
  f.ctx.mute=true;music.update(true);assert.equal(loop.playing(id),false);
  f.ctx.mute=false;music.update(true);f.advance(0);f.advance(700);
  assert.ok(loop.playing(id));assert.equal(loop.ids.size,1);
  f.ctx.state.pause=true;music.update();assert.equal(loop.playing(id),false);
  f.ctx.state.pause=false;music.update();f.advance(0);f.advance(700);
  assert.ok(loop.playing(id));f.windowEvents.get('pagehide')();assert.equal(loop.playing(id),false);
  f.windowEvents.get('pageshow')();f.advance(0);f.advance(700);assert.ok(loop.playing(id));
  f.ctx.stage=2;music.update();f.advance(0);f.advance(700);
  assert.ok(loop.destroyed);assert.equal(f.api.state().ambience.scene,'oxide-freight');
  const next=f.instances.find(h=>h.options.src[0].endsWith('ferric-quarry.wav'));
  assert.ok(f.api.state().ambience.playing);f.setMatch(false);music.update();f.advance(500);
  assert.ok(next.destroyed);assert.equal(f.api.state().ambience.playing,false);
});
test('regional ambience assets have four original bounded thirty-second PCM loops',()=>{
  for(const name of ['coastal-docks','ferric-quarry','sapwood-grove','core-basin']){
    const data=readFileSync(new URL('../dist/assets/audio/ambience/'+name+'.wav',import.meta.url));
    assert.equal(data.subarray(0,4).toString(),'RIFF');assert.equal(data.subarray(8,12).toString(),'WAVE');
    assert.equal(data.readUInt16LE(20),1);assert.equal(data.readUInt16LE(22),1);
    assert.equal(data.readUInt32LE(24),16000);assert.equal(data.readUInt16LE(34),16);
    assert.equal(data.readUInt32LE(40),30*16000*2);assert.equal(data.length,960044);
    let peak=0,sum=0;for(let i=44;i<data.length;i+=2){const x=data.readInt16LE(i)/32767;peak=Math.max(peak,Math.abs(x));sum+=x*x}
    assert.ok(peak<.81);assert.ok(Math.abs(Math.sqrt(sum/(30*16000))-.14)<.01);
  }
});

test('the two real phase switches are preloaded, distinct and respect mute and game volume',async()=>{
  const m=JSON.parse(readFileSync(new URL('../tools/lab/beta/switch/manifest.json',import.meta.url),'utf8'));
  const f=fixture(m),{sound}=f.api;
  await sound.unlock();await sound.loadManifest();
  const signaled=f.instances.filter(h=>h.options.src[0].includes('/switch-'));
  assert.equal(signaled.length,2);
  assert.notEqual(m.assets['switch-action'].sha256,m.assets['switch-command'].sha256);
  f.ctx.CORIUM_VIEW.sfxVolume=50;
  for(const key of ['phaseUp','phaseDown']){
    const item=m.cues[key].main;
    const howl=signaled.find(x=>x.options.src[0].endsWith(item.asset+'.wav'));
    assert.equal(howl.ids.size,0);
    assert.ok(sound.play(key));
    assert.equal([...howl.ids.values()][0].volume,item.gain*.5);
    sound.silence();
  }
  assert.equal(sound.status().customPlayed,2);
  f.ctx.mute=true;
  assert.equal(sound.play('phaseUp'),false);
});

test('Captain signals, exits, receipts and evasions schedule distinct cancellable sounds',async()=>{
  const f=fixture(),{sound}=f.api;
  await sound.unlock();
  const bank=f.instances.find(h=>h.options.src[0].endsWith('field-foley.mp3'));
  const houses=['union','black_comet','astra','monarch'];
  const keys=[...houses.flatMap(h=>['ultimate/'+h,'return/'+h,'fall/'+h,'cin/C09/'+h+'/heavy','cin/C09/'+h+'/light']),
    'ultimate/impact','ultimate/flyby','ultimate/crush','ultimate/gate','ultimate/lock',...['intercept','graze','hit','predicted'].map(x=>'receive/'+x)];
  const mixes=new Map();
  for(const key of keys){
    const before=bank.ids.size;
    assert.equal(sound.play(key),true,key);
    assert.equal(bank.ids.size,before+1);
    f.advance(395);
    const layers=[...bank.ids.values()].slice(before);
    assert.equal(layers.length,2,key);
    assert.ok(layers.every(l=>l.playing&&bank.options.sprite[l.sprite]&&l.volume>0),key);
    mixes.set(key,layers.map(l=>l.sprite.split('/')[0]+'@'+l.rate).join(','));
    sound.silence();
    assert.ok(layers.every(l=>!l.playing),key);
  }
  for(const mode of ['ultimate','return','fall']){
    assert.equal(new Set(houses.map(h=>mixes.get(mode+'/'+h))).size,4,mode);
  }
  for(const h of houses)assert.notEqual(mixes.get('cin/C09/'+h+'/heavy'),mixes.get('cin/C09/'+h+'/light'));
  assert.ok(sound.play('ultimate/monarch'));
  const count=bank.ids.size;
  sound.silence();f.advance(420);
  assert.equal(bank.ids.size,count);
});

test('Field sprite covers 23 actives, reserves blast for impact and rotates four contact takes',async()=>{
  const f=fixture(),{sound}=f.api;
  await sound.unlock();
  const bank=f.instances.find(h=>h.options.src[0].endsWith('field-foley.mp3'));
  const table=bank.options.sprite;
  assert.equal(Object.keys(table).length,30);
  let end=0;
  for(const [offset,len] of Object.values(table)){
    assert.ok(offset>=end&&len>0);
    end=offset+len;
  }
  const fire=key=>{
    sound.silence();const previous=bank.ids.size;
    assert.ok(sound.play(key,.24),key);f.advance(400);
    const layers=[...bank.ids.values()].slice(previous);
    assert.ok(layers.length>0&&layers.every(l=>table[l.sprite]&&l.pan===.24&&l.volume>0),key);
    return layers[0].sprite;
  };
  const ids=['C01','C03','C04','C05','C07','C08',...['FU','FB','FA','FM','SU','SB','SA','SM'].flatMap(x=>[x+'01',x+'02'])];
  for(const id of ids){
    for(const phase of ['cast','release','impact','contact','heal','end']){
      const clip=fire('cin/'+id+'/'+phase);
      if(['SU01','FB02','SB02'].includes(id))assert.equal(clip.startsWith('blast/'),phase==='impact');
    }
  }
  fire('cin/C09/union/heavy');
  assert.equal(new Set(Array.from({length:4},()=>fire('receive/hit'))).size,4);
  sound.silence();
  for(const k of ['mineHit','pickup','haul','passive/linked'])assert.ok(sound.play(k));
  assert.ok(sound.play('receive/predicted'));sound.silence();f.advance(2000);
  assert.equal(sound.status().activeLayers,0);
});

test('The captain mix protects the cue, lowers active and new combat layers, then restores the current user level',async()=>{
  const f=fixture(),{sound}=f.api;
  await sound.unlock();
  const bank=f.instances.find(h=>h.options.src[0].endsWith('field-foley.mp3'));
  const menu=f.instances.find(h=>h.options.src[0].endsWith('corium-cues.mp3'));
  const last=h=>[...h.ids.values()].at(-1);
  for(const [lead,delay,hit] of [['flyby',850,'impact'],['monarch',500,'lock'],['black_comet',400,'crush'],['astra',600,'gate']]){
    f.ctx.CORIUM_VIEW.sfxVolume=100;
    assert.ok(sound.play('ultimate/'+lead));
    const main=last(bank),level=main.volume;
    f.advance(delay-315);
    assert.ok(sound.play('receive/hit'));
    const initial=last(bank),normal=initial.volume;
    sound.play('select');
    const ui=last(menu),click=ui.volume;
    f.advance(260);
    assert.ok(sound.status().focus>.99&&initial.volume<normal*.32);
    assert.equal(main.volume,level);
    assert.equal(ui.volume,click);
    assert.ok(sound.play('receive/hit'));
    const during=last(bank),quiet=during.volume;
    assert.ok(quiet>0&&quiet<normal*.32);
    f.advance(55);
    assert.ok(sound.play('ultimate/'+hit));
    assert.equal(sound.status().focus,1);
    f.ctx.CORIUM_VIEW.sfxVolume=50;sound.setLevels();
    assert.equal(during.volume,quiet*.5);
    f.advance(350);
    assert.ok(during.volume>quiet*.5&&during.volume<normal*.5);
    f.advance(310);
    assert.equal(sound.status().focus,0);
    assert.ok(Math.abs(initial.volume-during.volume)<1e-9);
    sound.silence();
  }
});
test('Overlapping signals never multiply the dip. Silence cancels the envelope and all four houses’ landing tails',async()=>{
  const f=fixture(),{sound}=f.api;await sound.unlock();
  const bank=f.instances.find(h=>h.options.src[0].endsWith('field-foley.mp3'));
  const pairs=new Set();
  for(const house of ['union','black_comet','astra','monarch']){
    const begin=bank.ids.size;
    sound.play('finish/'+house);f.advance(500);sound.play('settle/'+house);f.advance(75);
    const layers=[...bank.ids.values()].slice(begin);
    assert.equal(layers.length,4);
    pairs.add(layers.map(e=>e.sprite.split('/')[0]).join('/'));
    sound.silence();
  }
  assert.equal(pairs.size,4);
  sound.play('ultimate/lock');sound.play('ultimate/impact');sound.play('receive/hit');
  assert.equal(sound.status().focus,1);
  const n=bank.ids.size;
  sound.silence();f.advance(1400);
  assert.equal(sound.status().focus,0);
  assert.equal(bank.ids.size,n);
  assert.equal(sound.status().activeVoices,0);
});

test('wind uses one existing ambience loop and bay sounds obey the spatial mix and pause',async()=>{
  const f=fixture(),{music,sound}=f.api;
  f.setMatch(true);await sound.unlock();music.update(true);f.advance(0);f.advance(720);
  const before=f.api.state().ambience;
  f.ctx.CoriumAudio.weather(2,.93,-1);
  const loop=f.instances.find(h=>h.options.src[0].endsWith('coastal-docks.wav'));
  assert.equal(loop.ids.size,1);
  const voice=loop.ids.get(before.id);
  assert.ok(voice.pan<0&&voice.pan>=-.18);assert.ok(voice.volume>before.volume);
  for(const kind of ['field/gear','field/bay','field/vent']){
    assert.equal(sound.play(kind,{x:690,y:300,width:844,height:390}),true);
    assert.equal(sound.play(kind),false);
  }
  assert.ok(sound.status().lastSpatial.pan>0);
  f.ctx.state.pause=true;music.update();f.advance(3800);
  assert.equal(sound.play('field/vent'),false);
  assert.equal(loop.playing(before.id),false);
  assert.equal(sound.status().activeVoices,0);
  f.ctx.state.pause=false;f.ctx.mute=true;assert.equal(sound.play('field/bay'),false);
});
