// Reuse the original field-foley sprite. A delayed layer belongs to the
// attack, never to its target. Only a damage receipt may sound a hit.
function weaponFoley(){
  const pairs={
    shield:['plate',.84,.38,'body',.82,.16,.046],
    spear:['sweep',1.38,.33,'plate',1.22,.13,.036],
    baton:['body',1.17,.37,'latch',1.29,.14,.033],
    blade:['cut',.95,.39,'plate',1.08,.15,.055],
    twin:['cut',1.27,.34,'cut',1.46,.21,.065],
    fist:['cloth',1.14,.33,'body',.91,.19,.039],
    hook:['links',.95,.34,'cut',.83,.15,.047],
    hammer:['body',.74,.42,'rock',.73,.21,.067],
    scope:['crack',.83,.45,'rumble',1.18,.13,.112],
    optic:['crack',1.07,.41,'plate',1.41,.12,.077],
    auto:['crack',1.28,.37,'latch',1.37,.12,.061],
    pistol:['crack',1.35,.39,'latch',1.21,.15,.082],
    rifle:['crack',.99,.39,'latch',.96,.16,.103],
    cannon:['blast',1.19,.41,'engine',1.32,.15,.096],
    field:['sweep',1.19,.36,'rise',1.07,.16,.081],
    bow:['cloth',1.24,.34,'cut',1.78,.15,.036],
    living:['bark',.94,.32,'leaves',1.27,.18,.069],
    vine:['leaves',1.31,.35,'choir',1.19,.17,.109]
  };
  for(const [type,recipe] of Object.entries(pairs))dress('weapon/'+type,...recipe);
}

// Three BETA only. The original field-foley and corium-cues sprites, voice
// allocator, world panning, volume and lifecycle still own every sound.
export function adaptReadSound(s){
  function edit(key,value){
    if(s.split(key).length!==2)throw Error('Read sound anchor: '+key);
    s=s.replace(key,()=>value);
  }
  // Use the same first-party metallic catch for arming, closing and relocking.
  // These short second-choice clips also feed the emergency PCM note bank.
  edit("    'receive/predicted':['hit',.72,.8,'fall',.78,.59,.085]",`    'receive/predicted':['hit',1,.63,'haul',1.13,.29,.048],
    'read/arm':['tag',.91,.25,'close',1.19,.18,.057],
    'read/impact':['hit',.72,.83,'fall',.79,.59,.064],
    'read/relock':['close',1.14,.25,'tag',1.1,.32,.046]`);
  edit("    'receive/predicted':['body',.82,.81,'rock',.88,.53,.064],",`    'receive/predicted':['body',1,.57,'plate',.94,.23,.041],
    'read/arm':['latch',1.16,.41,'plate',1.23,.22,.057],
    'read/impact':['body',.75,.94,'rock',1.08,.61,.064],
    'read/relock':['plate',1.12,.26,'latch',1.42,.43,.046],`);
  edit("    if(kind==='receive/predicted')return 3;",
    "    if(kind.startsWith('read/'))return kind==='read/impact'?4:3;");
  edit("  function duckFor(kind,rank){",`  function duckFor(kind,rank){
    if(kind==='read/impact')return volume()>0?[.72,205]:null;`);
  // A confirmed opening hit is announced just before the ordinary receipt.
  // Coalesce the latter in the same stereo lane only. Opposite skirmishes
  // remain audible. The next attack has the ordinary receipt cadence.
  edit("const keys=kind.startsWith('receive/')", "const keys=kind==='read/impact'||kind==='read/relock'||kind.startsWith('receive/')");
  edit("    for(const key of keys)last.set(key,at);",`    for(const key of keys){
      last.set(key,at);
      if(kind==='read/impact')last.set(key.replace('read/impact','receive/predicted'),at);
    }`);
  // The first 12 ms carry the low body, then a short latch, then the rock
  // break at 64 ms. All three layers share the same cancellable mixer voice.
  edit("    schedule('accent',null);",`    schedule('accent',field&&kind==='read/impact'
      ?{howl:source,sprite:fieldSprite('latch'),speed:1.04,level:.23,delay:12}:null);`);
  edit('  function fieldRecipe(kind,actor){',`  (${weaponFoley})();
  function fieldRecipe(kind,actor){`);
  // Guard attacks stay single-layer. When crowded, discard a weapon's
  // material tail before it can steal a contact, warning or custom clip.
  edit("        if(next)layer(next.howl",`        if(next&&!next.custom&&kind.startsWith('weapon/')&&layerCount()>=MAX_LAYERS-6){
          doneIfIdle();return;
        }
        if(next)layer(next.howl`);
  edit('  function priority(kind,battle){',`  function warning(kind){
    if(kind==='watch/breach'||kind==='finale/horn')return 6;
    if(kind==='watch/near'||kind==='finale/strain')return 4;
    return 0;
  }
  function priority(kind,battle){
    if(warning(kind))return warning(kind);`);
  edit("    if(kind==='read/impact')return volume()",`    if(warning(kind))return volume()>0?(rank===6?[.46,520]:[.72,320]):null;
    if(kind==='read/impact')return volume()`);
  // The alarm and cinematic envelopes share a single presentation frame.
  // A near miss cannot prematurely end the stronger breach envelope.
  edit('  function gainFor(voice){',`  let alarmPressure=0;
  function gainFor(voice){
    if(warning(voice.kind))return 1;
    const gain=programGain(voice);
    if(!alarmPressure||!voice.battle||phaseSwitch(voice.kind))return gain;
    const depth=voice.kind.startsWith('ultimate/')?.29:voice.rank>=4?.10:voice.rank>=2?.38:.71;
    return gain*(1-depth*alarmPressure);
  }
  function programGain(voice){`);
  edit("    let peak=0;\n    for(const [tag,when] of dips){",`    let peak=0,alarm=0;
    for(const [tag,when] of dips){`);
  edit("      if(t>=.61){dips.delete(tag);continue}",`      if(tag==='breach'||tag==='near'){
        if(t>=.83){dips.delete(tag);continue}
        const k=clamp(1-(t-.245)/.585);
        alarm=Math.max(alarm,(tag==='breach'?1:.64)*k*k*(3-2*k));
        continue;
      }
      if(t>=.61){dips.delete(tag);continue}`);
  edit('    if(pressure!==peak){',`    if(pressure!==peak||alarmPressure!==alarm){
      if(alarmPressure!==alarm){
        alarmPressure=alarm;
        FieldAmbience.refreshLevels();
      }`);
  edit('    voice.gain=gainFor(voice);',`    if(warning(kind)&&volume()>0){
      dips.set(rank===6?'breach':'near',at);
      if(mixFrame!==null)cancelAnimationFrame(mixFrame);
      mixTick();
    }
    voice.gain=gainFor(voice);`);
  edit('    mixFrame=null;pressure=0;dips.clear();',`    mixFrame=null;pressure=0;dips.clear();
    if(alarmPressure){alarmPressure=0;FieldAmbience.refreshLevels()}`);
  edit("    for(const v of active)if(v.kind==='finale/horn'||v.kind==='finale/strain')v.stop();",`    for(const v of active)if(warning(v.kind))v.stop();
    if(dips.has('near')||dips.has('breach')){
      dips.delete('near');dips.delete('breach');
      if(mixFrame!==null)cancelAnimationFrame(mixFrame);
      mixTick();
    }`);
  edit('version:\'2.2.4\',available:allowed(),', "version:'2.2.4',alarm:alarmPressure,available:allowed(),");
  edit('play,silence,stopAlarms,','play,silence,stopAlarms,alarmLevel:()=>alarmPressure,');
  edit('r.profile.gain*gameVolume()*r.weight*(r.gust??1)', 'r.profile.gain*gameVolume()*r.weight*(r.gust??1)*(1-.58*FieldSound.alarmLevel())');
  return s;
}
