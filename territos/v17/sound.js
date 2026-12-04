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
  const active=new Set(),last=new Map(),variation=new Map();
  // Short, gain-staged edits of the same licensed local recordings.
  const movementMix={blast:['fall',.65,.85],shield:['tag',.78,.58],impact:['hit',.84,.75],predicted:['tag',1.33,.50],plunder:['coin',1.23,.68],resonance:['leaf',.8,.72],recharge:['confirm',1.18,.55],step:['haul',1.22,.22],landing:['fall',.91,.53],boarding:['close',.8,.54],
    departure:['deploy',.67,.66],thrust:['deploy',.55,.35],docking:['withdraw',.74,.60]};
  const workGap={mineHit:.16,pickup:.23,haul:.44,deposit:.21};
  const notes={
    select:[[650,480,.06]],open:[[330,510,.10],[590,775,.14,.035]],close:[[580,405,.08],[350,245,.10,.025]],
    confirm:[[500,680,.09],[790,1040,.14,.043]],error:[[235,178,.095],[168,132,.10,.07]],
    tag:[[1360,945,.085],[1980,1580,.12,.025]],coin:[[1130,1095,.17],[1940,1850,.23,.014]],
    leaf:[[280,440,.10],[540,320,.13,.045]],skill:[[740,1000,.12]],
    deploy:[[145,65,.27],[380,710,.20,.035]],withdraw:[[450,170,.22]],mine:[[930,650,.13]],
    win:[[355,440,.20],[528,660,.25,.12],[780,880,.34,.22]],
    hit:[[136,53,.11]],shot:[[188,44,.15]],rifle:[[226,78,.08]],slash:[[640,112,.15]],fall:[[100,35,.19]],
    mineHit:[[370,124,.10]],pickup:[[695,890,.12]],haul:[[145,98,.16]],deposit:[[210,95,.13],[640,825,.18,.12]]
  };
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
    if(battle&&now-(last.get(kind)??-1)<(workGap[kind]??(kind==='step'?.26:kind==='rifle'?.065:.045)))return;
    if(work && [...active].filter(v=>v.work).length>=4){
      if(kind!=='deposit')return;
      const oldest=[...active].find(v=>v.work&&v.kind!=='deposit');
      if(!oldest)return;
      oldest.stop();
    }
    if(active.size>=16){
      const victim=[...active].find(v=>v.battle);
      if(!victim)return;
      if(battle&&kind==='rifle')return;
      victim.stop();
    }
    last.set(kind,now);
    if(musicGain && (kind==='deploy'||kind==='win'||kind==='deposit')){
      const gain=musicGain.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(kind==='deposit'?.53:.36,now,.05);
      gain.setTargetAtTime(.76,now+(kind==='deposit'?.36:.70),.25);
    }
    const output=ctx.createStereoPanner?.()||ctx.createGain(),sources=[],nodes=[output];
    if(output.pan)output.pan.value=Math.max(-.7,Math.min(.7,pan));output.connect(sfxLevel);
    const voice={battle,work,kind,stop(){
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
      src.onended=()=>voice.stop();src.start(now,sample[0],sample[1]);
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
    for(const [from,to,len,delay=0] of notes[kind]||notes.select){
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
    const source=ctx.createMediaElementSource(element);
    musicGain=ctx.createGain();musicGain.gain.value=.76;
    source.connect(musicGain);musicGain.connect(musicLevel);return true;
  }
  function fadeInMusic(){
    if(!musicGain)return;
    const now=ctx.currentTime;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setValueAtTime(.04,now);
    musicGain.gain.setTargetAtTime(.76,now,.105);
  }
  function setLevels(){
    if(!ctx||!sfxLevel)return;
    sfxLevel.gain.value=(globalThis.CORIUM_VIEW?.sfxVolume??100)/100;
    musicLevel.gain.value=(globalThis.CORIUM_VIEW?.musicVolume??100)/100;
  }
  return {unlock,play,silence,routeMusic,fadeInMusic,setLevels};
})();
const FieldMusic=(()=>{
  const key='beta_corium_music_v17';
  let enabled=true,player,scene,routed=false,blocked=false;
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  function update(gesture=false){
    if(gesture)blocked=false;
    const inMatch=document.getElementById('main')?.classList.contains?.('hide');
    const portrait=window.matchMedia?.('(orientation: portrait)').matches;
    if(!enabled||document.hidden||portrait||(inMatch&&state?.pause)){
      player?.pause();return;
    }
    if(!player){
      player=new Audio();player.preload='auto';player.loop=true;player.volume=.55;
    }
    if(!routed&&gesture){try{routed=FieldSound.routeMusic(player);if(routed)player.volume=1}catch{}}
    player.volume=routed?1:.55*(globalThis.CORIUM_VIEW?.musicVolume??100)/100;
    const next=inMatch?sectorFor(stage).music:'first-light';
    if(scene!==next){
      scene=next;blocked=false;
      const mix=scene==='violet-tide'?'':'?mix=lyria1';
      player.src='./assets/audio/'+scene+'.m4a'+mix;
      FieldSound.fadeInMusic();
    }
    if(player.paused&&!blocked){
      const source=player.src;player.play().catch(error=>{if(player.src===source&&error.name==='NotAllowedError')blocked=true});
    }
  }
  function setEnabled(value,gesture=false){
    enabled=value;
    try{localStorage.setItem(key,enabled?'on':'off')}catch{}
    if(enabled&&gesture)FieldSound.unlock();update(gesture);
  }
  return {get enabled(){return enabled},setEnabled,toggle(){setEnabled(!enabled,true)},update,suspend(){player?.pause()}};
})();
document.addEventListener('DOMContentLoaded',()=>FieldMusic.update(),{once:true});
document.addEventListener('visibilitychange',()=>FieldMusic.update());
window.addEventListener('pagehide',()=>FieldMusic.suspend());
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
