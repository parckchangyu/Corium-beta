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
  return s;
}
