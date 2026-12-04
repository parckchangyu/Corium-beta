// Local CC0 samples share one decoded buffer. Synthesis covers a cold or unavailable asset.
const FieldSound = (() => {
  let ctx,bus,sfxLevel,musicLevel,grain,sampleBank,loading,musicGain,retryAfter=0;
  // BEGIN GENERATED SAMPLE INDEX
  const sampleIndex={
    select:[0.0, 0.026583],
    open:[0.116583, 0.147792],
    close:[0.354375, 0.147792],
    confirm:[0.592167, 0.42],
    error:[1.102167, 0.1045],
    tag:[1.296667, 0.184917],
    coin:[1.571583, 0.30625],
    leaf:[1.967833, 0.35],
    skill:[2.407833, 0.097458],
    deploy:[2.595292, 0.62],
    withdraw:[3.305292, 0.51],
    mine:[3.905292, 0.122125],
    win:[4.117417, 0.488042],
    hit:[4.695458, 0.25],
    shot:[5.035458, 0.35],
    rifle:[5.475458, 0.16],
    slash:[5.725458, 0.28475],
    fall:[6.100208, 0.291625],
    mineHit:[[6.481833, 0.278], [6.849833, 0.297], [7.236833, 0.314]],
    pickup:[[7.640833, 0.467], [8.197833, 0.442], [8.729833, 0.445]],
    haul:[[9.264833, 0.505], [9.859833, 0.525], [10.474833, 0.49]],
    deposit:[[11.054833, 0.652], [11.796833, 0.619], [12.505833, 0.677]]
  };
  // END GENERATED SAMPLE INDEX
  function loadSamples(){
    if(sampleBank||loading||!ctx||Date.now()<retryAfter)return;
    loading=fetch('./assets/audio/corium-cues.mp3').then(response=>{
      if(!response.ok)throw new Error('Audio unavailable');
      return response.arrayBuffer();
    }).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{sampleBank=buffer})
      .catch(()=>{retryAfter=Date.now()+30_000}).finally(()=>{loading=null});
  }
  let phaseLevel,phaseBass,phaseDuck;
  const active=new Set(),last=new Map(),variation=new Map();
  // Short, gain-staged edits of the same licensed local recordings.
  const movementMix={blast:['fall',.65,.85],shield:['tag',.78,.58],impact:['hit',.84,.75],predicted:['tag',1.33,.50],plunder:['coin',1.23,.68],resonance:['leaf',.8,.72],recharge:['confirm',1.18,.55],step:['haul',1.22,.22],landing:['fall',.91,.53],boarding:['close',.8,.54],
    departure:['deploy',.67,.66],thrust:['deploy',.55,.35],docking:['withdraw',.74,.60]};
  Object.assign(movementMix,{
    purchase:['coin',.94,.59],found:['win',1.12,.76],refund:['coin',1.28,.51],upgrade:['confirm',.90,.67],
    produce:['deploy',1.08,.66],formation:['tag',1.15,.48],route:['select',.84,.54],guardOrder:['tag',.83,.58],
    guardBlade:['slash',1.21,.40],guardShot:['shot',1.24,.38],contact:['hit',1.23,.31],armorHit:['tag',.81,.39],
    absorb:['leaf',1.28,.49],arming:['tag',.76,.46],sinking:['fall',.68,.81],
    rockfall:['fall',.78,.48],rockBreak:['hit',.68,.61],vein:['leaf',.76,.54],corePulse:['fall',.61,.68]
  });
  // The two layers count as one voice, stop together, and share the world-space panner.
  const tails={purchase:['confirm',1.2,.32,.07],found:['tag',1.18,.34,.09],upgrade:['tag',1.36,.35,.095],
    sinking:['hit',.65,.53,.115],corePulse:['mineHit',.78,.32,.08],rockBreak:['mineHit',1.12,.38,.035]};
  const important=new Set(['win','sinking','found','purchase','upgrade','blast','corePulse','shield','error']);
  const background=new Set(['mineHit','haul','step','rifle','guardShot','guardBlade','contact']);
  const workGap={mineHit:.16,pickup:.23,haul:.44,deposit:.21};
  const notes={
    phaseUp:[[160,490,.19],[76,48,.12,.15]],phaseDown:[[420,170,.20]],
    select:[[650,480,.06]],open:[[330,510,.10],[590,775,.14,.035]],close:[[580,405,.08],[350,245,.10,.025]],
    confirm:[[500,680,.09],[790,1040,.14,.043]],error:[[235,178,.095],[168,132,.10,.07]],
    tag:[[1360,945,.085],[1980,1580,.12,.025]],coin:[[1130,1095,.17],[1940,1850,.23,.014]],
    leaf:[[280,440,.10],[540,320,.13,.045]],skill:[[740,1000,.12]],
    deploy:[[145,65,.27],[380,710,.20,.035]],withdraw:[[450,170,.22]],mine:[[930,650,.13]],
    win:[[355,440,.20],[528,660,.25,.12],[780,880,.34,.22]],
    hit:[[136,53,.11]],shot:[[188,44,.15]],rifle:[[226,78,.08]],slash:[[640,112,.15]],fall:[[100,35,.19]],
    mineHit:[[370,124,.10]],pickup:[[695,890,.12]],haul:[[145,98,.16]],deposit:[[210,95,.13],[640,825,.18,.12]]
  };
  // Wind-up, contact and decay use different sources. Pitch and spacing identify the material.
  const cinematicLayers={
    C01:['haul','slash','hit',.72,.042], C02:['mineHit','fall','haul',.74,.088],
    C03:['withdraw','deploy','haul',1.39,.032], C04:['haul','hit','fall',.92,.06],
    C05:['tag','haul','close',1.39,.09], C06:['open','leaf','confirm',1.3,.085],
    C07:['confirm','tag','leaf',.88,.065], C08:['select','confirm','rifle',1.19,.08],
    FU01:['select','open','tag',1.48,.065], FU02:['tag','deploy','close',.95,.07],
    FB01:['haul','mineHit','tag',.83,.105], FB02:['haul','fall','mineHit',.64,.12],
    FA01:['leaf','pickup','leaf',.87,.15], FA02:['haul','mineHit','fall',.66,.13],
    SU01:['confirm','fall','deploy',.59,.135], SU02:['open','withdraw','confirm',.87,.12],
    SB01:['haul','deploy','rifle',.65,.13], SB02:['mine','fall','hit',.82,.073],
    SA01:['leaf','withdraw','leaf',.72,.13], SA02:['leaf','coin','confirm',.89,.16]
  };
  for(const [id,[wind,contact,decay,pitch,delay]] of Object.entries(cinematicLayers)){
    const delayed=['SU01','FB02','SB02'].includes(id);
    for(const [phase,clip,layer,speed,level] of [
      ['cast',wind,null,pitch*1.23,.43],['release',delayed?'tag':contact,delayed?null:decay,pitch,delayed?.4:.72],
      ['impact',contact,decay,pitch,.82],['end',decay,null,pitch*.88,.36]
    ]){
      const key='cin/'+id+'/'+phase;movementMix[key]=[clip,speed,level];
      if(layer)tails[key]=[layer,pitch*1.17,.36,delay];
      notes[key]=notes[clip].map(([a,b,len,offset=0])=>[a*speed,b*speed,len/speed,offset]);
      if(layer)notes[key].push(...notes[layer].map(([a,b,len,offset=0])=>[a*pitch,b*pitch,len*.8,delay+offset]));
      if(phase==='impact'&&delayed||id==='C01'&&phase==='release')important.add(key);
    }
  }
  for(const [faction,cloth,boot] of [['union','withdraw','haul'],['black_comet','haul','close'],['astra','leaf','withdraw']]){
    for(const weight of ['heavy','light']){
      const key='cin/C09/'+faction+'/'+weight,rate=weight==='heavy'?.81:1.18;
      movementMix[key]=[cloth,rate,.53];tails[key]=[boot,rate*.82,.45,.145];
      notes[key]=[[520,180,.085],[weight==='heavy'?145:214,65,.094,.145]];
    }
  }
  for(const [key,clip,pitch,volume] of [['launch','deploy',.70,.67],['lossResult','fall',.8,.58],['drawResult','tag',.80,.52]]){
    movementMix[key]=[clip,pitch,volume];notes[key]=notes[clip];important.add(key);
  }
  for(const [key,clip,rate] of [['order/dispatch','tag',1.42],['order/complete','confirm',1.24]]){
    movementMix[key]=[clip,rate,.23];notes[key]=notes[clip];workGap[key]=.16;
  }
  tails.launch=['haul',.68,.25,.11];tails.lossResult=['tag',.75,.30,.17];
  const weapons={
    shield:['fall',1.10],field:['deploy',1.45],baton:['hit',1.31],optic:['shot',1.32],fist:['hit',.78],
    twin:['slash',1.47],hammer:['fall',.68],spear:['slash',1.20],scope:['rifle',.73],auto:['rifle',1.33],
    cannon:['shot',.64],aim:['tag',1.47],coil:['deploy',1.14],rifle:['rifle',1.0],tool:['tag',1.15],
    pistol:['rifle',1.55],hook:['slash',.83],dart:['shot',1.72],living:['leaf',.78],blade:['slash',1.04],
    bow:['leaf',1.65],disc:['coin',1.24],vine:['leaf',1.13]
  };
  for(const [type,[clip,pitch]] of Object.entries(weapons))for(const guard of [false,true]){
    const id=(guard?'guard/':'weapon/')+type;
    movementMix[id]=[clip,pitch,guard?.36:.59];notes[id]=notes[clip];
  }
  const passiveClips={
    cooperation:'tag',plunder:'coin',resonance:'leaf',sacrifice:'fall',pursuit:'slash',splash:'hit',
    suppression:'tag',aid:'leaf',screen:'deploy',brace:'fall',shell:'mineHit',linked:'tag',drill:'mineHit',
    charge:'hit',sight:'select',cargo:'coin',finish:'slash',lone:'tag',mine:'coin',rage:'hit',
    medic:'leaf',workshop:'mineHit',root:'leaf'
  };
  Object.entries(passiveClips).forEach(([id,clip],i)=>{
    const key='passive/'+id;
    movementMix[key]=[clip,.80+i%5*.13,.26];notes[key]=notes[clip]||notes.hit;
    workGap[key]=.36;background.add(key);
  });
  function priority(kind,battle){
    if(['win','lossResult','drawResult','sinking'].includes(kind))return 5;
    if(kind.startsWith('cin/S'))return 4;
    if(important.has(kind)||kind.startsWith('cin/'))return 3;
    if(background.has(kind)||kind.startsWith('guard/'))return 0;
    return battle?1:2;
  }
  const combat=new Set(['hit','shot','rifle','slash','fall','mine',...Object.keys(workGap)]);
  function unlock(){
    try{
      if(!ctx){
        const C=window.AudioContext||window.webkitAudioContext;
        if(!C)return;
        ctx=new C();bus=ctx.createGain();bus.gain.value=.70;
        const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-16;limiter.ratio.value=6;
        sfxLevel=ctx.createGain();musicLevel=ctx.createGain();sfxLevel.connect(bus);musicLevel.connect(bus);setLevels();
        bus.connect(limiter);limiter.connect(ctx.destination);
        grain=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.32),ctx.sampleRate);
        const data=grain.getChannelData(0);let seed=8103;
        for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1}
      }
      bus.gain.setValueAtTime(.70,ctx.currentTime);
      if(!mute)loadSamples();
      if(ctx.state!=='running')return ctx.resume().catch(()=>{});
    }catch{}
  }
  function silence(){
    for(const voice of active)voice.stop();
    last.clear();
  }
  function play(kind,pan=0){
    if(mute||!ctx||ctx.state!=='running')return;
    const now=ctx.currentTime, mix=movementMix[kind],battle=combat.has(kind)||!!mix;
    const work=Object.hasOwn(workGap,kind);
    if(battle&&now-(last.get(kind)??-1)<(workGap[kind]??(kind==='step'?.26:kind.startsWith('guard')?.11:kind==='contact'?.1:kind==='rifle'?.065:.045)))return;
    if(work && [...active].filter(v=>v.work).length>=4){
      if(kind!=='deposit')return;
      const oldest=[...active].find(v=>v.work&&v.kind!=='deposit');
      if(!oldest)return;
      oldest.stop();
    }
    if(active.size>=16){
      const rank=priority(kind,battle);
      let victim;
      for(const voice of active)if(voice.rank<=rank&&(!victim||voice.rank<victim.rank))victim=voice;
      if(!victim||rank===0)return;
      victim.stop();
    }
    last.set(kind,now);
    if(musicGain && (kind==='deploy'||kind==='win'||kind==='deposit'||kind==='cin/SU01/impact'||kind==='cin/SU01/cast'||kind==='sinking')){
      const gain=musicGain.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(kind==='deposit'?.53:.36,now,.05);
      gain.setTargetAtTime(.76,now+(kind==='deposit'?.36:.70),.25);
    }
    const output=ctx.createStereoPanner?.()||ctx.createGain(),sources=[],nodes=[output];
    if(output.pan)output.pan.value=Math.max(-.7,Math.min(.7,pan));output.connect(sfxLevel);
    const voice={battle,work,kind,rank:priority(kind,battle),stop(){
      if(!active.delete(voice))return;
      for(const src of sources){src.onended=null;try{src.stop()}catch{}}
      for(const node of nodes)node.disconnect();
    }};
    active.add(voice);
    let sample=sampleIndex[mix?.[0]||kind];
    if(Array.isArray(sample?.[0])){
      const take=variation.get(kind)??0;
      variation.set(kind,(take+1)%sample.length);
      sample=sample[take];
    }
    if(sampleBank && sample){
      const src=ctx.createBufferSource();
      src.buffer=sampleBank;
      if(mix){
        src.playbackRate.value=mix[1];
        const volume=ctx.createGain();volume.gain.value=mix[2];src.connect(volume);volume.connect(output);nodes.push(volume);
      }else src.connect(output);
      sources.push(src);nodes.push(src);
      const tail=tails[kind];
      if(tail){
        const [name,speed,level,delay]=tail,clip=sampleIndex[name];
        const [offset,length]=Array.isArray(clip[0])?clip[0]:clip;
        const echo=ctx.createBufferSource(),gain=ctx.createGain();
        echo.buffer=sampleBank;echo.playbackRate.value=speed;gain.gain.value=level;
        echo.connect(gain);gain.connect(output);sources.push(echo);nodes.push(echo,gain);
        let remaining=2;
        src.onended=echo.onended=()=>{if(--remaining===0)voice.stop()};
        echo.start(now+delay,offset,length);
      }else src.onended=()=>voice.stop();
      src.start(now,sample[0],sample[1]);
      return;
    }
    let left=0;
    function layer(src,signal,at,duration,volume){
      const env=ctx.createGain();nodes.push(env,src);sources.push(src);left++;
      env.gain.setValueAtTime(.0001,at);env.gain.exponentialRampToValueAtTime(volume,at+.005);
      env.gain.exponentialRampToValueAtTime(.0001,at+duration);
      signal.connect(env);env.connect(output);src.onended=()=>{if(--left===0)voice.stop()};
      src.start(at);src.stop(at+duration+.009);
    }
    for(const [from,to,len,delay=0] of notes[kind]||notes[mix?.[0]]||notes.select){
      const src=ctx.createOscillator(),at=now+.004+delay;
      src.type=(kind==='coin'||kind==='win'||kind==='fall')?'sine':'triangle';
      src.frequency.setValueAtTime(from,at);src.frequency.exponentialRampToValueAtTime(to,at+len);
      layer(src,src,at,len,battle?.17:.105);
    }
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    const soft=kind==='leaf'||kind==='slash',heavy=battle||kind==='deploy';
    src.buffer=grain;filter.type=soft?'highpass':heavy?'lowpass':'bandpass';
    filter.frequency.setValueAtTime(soft?2400:heavy?3200:1850,now);
    filter.frequency.exponentialRampToValueAtTime(soft?840:heavy?230:1060,now+.10);
    filter.Q.value=.85;src.connect(filter);nodes.push(filter);
    layer(src,filter,now+.004,soft?.13:heavy?.10:.035,soft?.18:heavy?.23:.07);
  }
  function routeMusic(element){
    if(!ctx||ctx.state!=='running')return false;
    if(!musicGain){
      musicGain=ctx.createGain();musicGain.gain.value=.76;
      phaseBass=ctx.createBiquadFilter();phaseBass.type='lowshelf';phaseBass.frequency.value=125;
      phaseLevel=ctx.createGain();phaseDuck=ctx.createGain();
      phaseBass.connect(phaseLevel);phaseLevel.connect(phaseDuck);phaseDuck.connect(musicGain);musicGain.connect(musicLevel);
    }
    const gain=ctx.createGain();gain.gain.value=0;
    ctx.createMediaElementSource(element).connect(gain);gain.connect(phaseBass);return gain;
  }
  function musicPhase(phase,transition){
    if(!phaseLevel)return;
    const now=ctx.currentTime;
    phaseLevel.gain.setTargetAtTime(phase==='command'?.88:1,now,.095);
    phaseBass.gain.setTargetAtTime(phase==='command'?-1.4:phase==='action'?.7:0,now,.12);
    if(transition){
      const up=phase==='action';
      phaseDuck.gain.cancelScheduledValues(now);phaseDuck.gain.setTargetAtTime(up?.63:.83,now,.025);
      phaseDuck.gain.setTargetAtTime(1,now+.13,.10);
    }
  }
  function setLevels(){
    if(!ctx||!sfxLevel)return;
    sfxLevel.gain.value=(globalThis.CORIUM_VIEW?.sfxVolume??100)/100;
    musicLevel.gain.value=(globalThis.CORIUM_VIEW?.musicVolume??100)/100;
  }
  return {unlock,play,silence,routeMusic,musicPhase,setLevels};
})();
const FieldMusic=(()=>{
  const key='beta_corium_music_v17',fadeMs=1400;
  const themes={'first-light':'beyond-the-unknown','violet-tide':'violet-horizon','oxide-freight':'red-machinery',
    'sapwood-echo':'living-resonance','core-watcher':'beneath-the-core'};
  const slots=[];
  let enabled=true,wanted=null,phase=null,awake=false,fade=null,frame=0;
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  function gain(slot,weight){
    slot.weight=weight;
    if(slot.node){slot.node.gain.value=weight;slot.audio.volume=1}
    else slot.audio.volume=.55*(globalThis.CORIUM_VIEW?.musicVolume??100)/100*(phase==='command'?.88:1)*weight;
  }
  function cancelFade(){
    cancelAnimationFrame(frame);frame=0;fade=null;
  }
  function crossfade(to){
    if(!awake||wanted!==to.scene||fade?.to===to)return;
    if(to.weight===1&&!fade)return;
    cancelFade();
    const from=slots.map(slot=>slot.weight),start=performance.now();
    fade={to};
    function animate(now){
      const t=Math.min(1,Math.max(0,(now-start)/fadeMs));
      slots.forEach((slot,i)=>gain(slot,Math.sqrt((1-t)*from[i]**2+t*Number(slot===to))));
      if(t<1){frame=requestAnimationFrame(animate);return}
      slots.filter(s=>s!==to).forEach(s=>s.audio.pause());fade=null;frame=0;
    }
    animate(start);
  }
  function play(slot){
    if(!awake||slot.pending||slot.blocked||slot.failed)return;
    if(!slot.audio.paused){if(slot.audio.readyState>=3)crossfade(slot);return}
    const revision=slot.revision;slot.pending=true;
    slot.audio.play().catch(e=>{
      if(slot.revision===revision&&e.name==='NotAllowedError')slot.blocked=true;
    }).finally(()=>{if(slot.revision===revision)slot.pending=false});
  }
  function load(slot,fallback=false){
    slot.revision++;slot.fallback=fallback;slot.failed=false;slot.pending=false;slot.blocked=false;
    slot.audio.src='./assets/audio/'+(fallback?slot.scene:themes[slot.scene])+'.m4a';
    play(slot);
  }
  function makeSlot(){
    const audio=new Audio();audio.loop=true;audio.preload='auto';
    const slot={audio,weight:0,revision:0,scene:null};slots.push(slot);gain(slot,0);
    audio.addEventListener('playing',()=>{if(!awake)audio.pause();else if(slot.scene===wanted)crossfade(slot)});
    audio.addEventListener('error',()=>{
      if(!audio.error||slot.scene!==wanted)return;
      if(!slot.fallback)load(slot,true);else slot.failed=true;
    });
    return slot;
  }
  function suspend(){
    if(!awake)return;
    awake=false;cancelFade();
    for(const slot of slots)slot.audio.pause();
  }
  function update(gesture=false){
    if(typeof Audio==='undefined')return;
    const inMatch=document.getElementById('main')?.classList.contains?.('hide');
    if(!enabled||document.hidden||window.matchMedia?.('(orientation: portrait)').matches||(inMatch&&state?.pause)){
      suspend();return;
    }
    const next=inMatch?sectorFor(stage).music:'first-light',mode=inMatch?state?.phase:null;
    const transition=awake&&wanted===next&&phase&&mode&&phase!==mode;
    const changed=mode!==phase;
    awake=true;phase=mode;
    if(next!==wanted&&fade)cancelFade();
    wanted=next;
    let slot=slots.find(s=>s.scene===next);
    if(!slot){
      slot=slots.length<2?makeSlot():slots.reduce((a,b)=>a.weight<=b.weight?a:b);
      slot.audio.pause();gain(slot,0);slot.scene=next;load(slot);
    }
    let routed=false;
    for(const s of slots){
      if(gesture)s.blocked=false;
      if(!s.node){try{s.node=FieldSound.routeMusic(s.audio);routed||=!!s.node}catch{}}
      gain(s,s.weight);
    }
    if(changed||routed)FieldSound.musicPhase(mode,transition);
    if(transition)FieldSound.play(mode==='action'?'phaseUp':'phaseDown');
    play(slot);
  }
  function setEnabled(value,gesture=false){
    enabled=value;
    try{localStorage.setItem(key,enabled?'on':'off')}catch{}
    if(enabled&&gesture)FieldSound.unlock();update(gesture);
  }
  return {get enabled(){return enabled},setEnabled,toggle(){setEnabled(!enabled,true)},update,suspend};
})();
document.addEventListener('DOMContentLoaded',()=>FieldMusic.update(),{once:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)FieldSound.silence();FieldMusic.update()});
window.addEventListener('pagehide',()=>{FieldSound.silence();FieldMusic.suspend()});
window.addEventListener('pageshow',()=>FieldMusic.update());
window.addEventListener('resize',()=>FieldMusic.update());
if(typeof MutationObserver!=='undefined'){
  const main=document.getElementById('main');
  if(main)new MutationObserver(()=>FieldMusic.update()).observe(main,{attributes:true,attributeFilter:['class']});
}
let pendingUiCue=null,uiTimer=null;
function uiSound(kind){
  if(mute)return;
  // A button can dismiss one panel and open another in the same action.
  pendingUiCue=kind;
  if(uiTimer!==null)return;
  const unlocking=FieldSound.unlock();
  uiTimer=setTimeout(async()=>{
    uiTimer=null;const cue=pendingUiCue;pendingUiCue=null;
    await unlocking;if(!mute)FieldSound.play(cue);
  },0);
}
function syncSoundPreference(){
  if(mute){pendingUiCue=null;clearTimeout(uiTimer);uiTimer=null;FieldSound.silence()}
  else uiSound('select');
  FieldMusic.update(true);
}
for(const event of ['pointerdown','touchend','keydown','click'])window.addEventListener(event,()=>{if(!mute||FieldMusic.enabled)FieldSound.unlock();FieldMusic.update(true)},{capture:true,passive:true});
document.addEventListener('click',event=>{
  const button=event.target.closest?.('button,summary');
  if(!button||button.disabled||button.matches('#mainAudio,#toggleSound,#toggleMusic,#musicBtn,#soundBtn,#go,[data-pack],[data-up],[data-deploy]'))return;
  if(button.matches('#pauseBtn,#lobbyBtn'))setTimeout(()=>FieldMusic.update(),0);
  if(button.tagName==='SUMMARY')return uiSound(button.parentElement.open?'close':'open');
  if(button.matches('#homeLink,#backLobby,[data-close],.cmdClose,#drawerClose,#aimCancel'))return uiSound('close');
  if(globalThis.CORIUM_VIEW?.vibration&&typeof navigator.vibrate==='function')navigator.vibrate(10);
  if(button.matches('#homeStart,#planetMission,[data-page],.menuLeft button'))return uiSound('open');
  if(button.matches('#readyBtn,#autoFill,[data-formation],#nextToken'))return uiSound('confirm');
  uiSound('select');
},true);
