// Presentation-only mix for CORIUM. Reuse the original engagement and
// field-foley sprites, including their existing licence and fallback banks.
// No new decoder, audio context, combat clock, or alteration to the worker.
import assert from 'node:assert/strict';

// This function is embedded in FieldSound, which is loaded before the
// choreography table. Resolve each public skill lazily on first release.
function combatPalette(){
  // Release transient, dry fallback, playback rate, gain. The pitch
  // differences reflect weight. Support never uses a weapon discharge.
  const releases={
    shield:['guard','plate',1.06,.31],boost:['bolt','latch',1.18,.36],
    heal:['sprout','leaves',1.09,.41],dash:['gust','sweep',.93,.36],
    bind:['lock','links',.81,.38],pull:['peel','links',.93,.30],
    push:['heavy','body',1.16,.29],drain:['peel','sweep',1.19,.29],
    shot:['scope','crack',1.08,.33],burst:['cannon','blast',1.2,.29],
    slash:['double','cut',.94,.38],bow:['swish','cloth',1.11,.38],
    spell:['pulse','sweep',.93,.27],slam:['smash','body',.88,.30]
  };
  const metals={union:'latch',black_comet:'links',astra:'bark',monarch:'bronze'};
  const voices=new Map();
  function prepare(kind){
    if(voices.has(kind)||!/^cin\/P[UBAM]\d\d\/release$/.test(kind))return;
    const id=kind.slice(5,8),spec=globalThis.CoriumChoreography?.[id];
    if(!spec||spec.skill!=='P'+id)return;
    const natural=['burst','shot','slash'].includes(spec.glyph);
    const color=natural&&['spell','bow','slam'].includes(spec.kind)?spec.kind:spec.glyph;
    const recipe=releases[color];
    if(!recipe)return;
    const [sprite,dry,pitch,gain]=recipe;
    const rate=pitch*(spec.mounted?.91:spec.range===1?.96:1.025);
    const tail=spec.glyph==='heal'?'choir':metals[spec.faction]||'plate';
    // One voice for an area or chain. The short response is attached to the
    // same owner, misses do not synthesize a second hit on a victim.
    dress(kind,dry,rate,.63,tail,rate*.93,.32,spec.effect==='heal'?.112:.056);
    movementMix[kind]=[spec.effect==='heal'?'leaf':spec.melee?'slash':'shot',rate,.5];
    voices.set(kind,[sprite,rate,gain]);
  }
  // Corresponds to skill-fx.js receipt(). The projectile is already on its
  // way when a distant seat receives its first snapshot. Credit this age.
  function arrival(actor){
    const hit=actor?.impact;
    if(!hit?.weaponId||globalThis.CORIUM_VIEW?.reduceMotion)return 0;
    const id=hit.weaponId,fit=globalThis.CoriumChoreography?.[id];
    if(!fit)return 0;
    const pose=globalThis.CoriumAttackPose?.(id,hit.serial,hit.stroke||0)??0;
    const move=fit.kinds?.[pose]||fit.kind;
    const flight=move==='lob'?65:move==='bow'||move==='spell'?45:0;
    const clock=typeof state==='undefined'?null:state?.elapsed;
    const age=Number.isFinite(clock)&&Number.isFinite(hit.at)?Math.max(0,clock-hit.at)*1000:0;
    return Math.max(0,Math.round(flight-age));
  }
  // A normal squad contact stays below elite hits. An exceptional result
  // retains its audible category and the opening prediction gets one voice.
  function backgroundHit(kind,actor){
    return kind==='receive/hit'&&actor?.impact&&!actor.id;
  }
  return {prepare,voices,arrival,backgroundHit};
}

export function installCombatAudio(get,put,id){
  assert.match(id,/^[a-f0-9]{18}$/);
  const patches=[];
  function patch(file,fn){
    const old=get(file);
    let code=old;
    fn((from,to)=>{
      if(code.includes(to)){
        assert.equal(code.split(to).length,2,file+' duplicate audio insertion');
        return;
      }
      assert.equal(code.split(from).length,2,file+' missing audio boundary '+from.slice(0,55));
      code=code.replace(from,()=>to);
    });
    if(code!==old)patches.push([file,code]);
  }

  patch('territos/v17/sound.js',edit=>{
    edit('  const pickEngagement=', '  const combatArt=('+combatPalette.toString()+')();\n  const pickEngagement=');
    edit('    let row=other[kind];','    let row=combatArt.voices.get(kind)||other[kind];');
    edit('    const at=now(),fallback=kind.startsWith',`    if(kind.startsWith('cin/P'))combatArt.prepare(kind);
    const at=now(),fallback=kind.startsWith`);
    edit('    const rank=priority(kind,battle),sp=spatial(position,rank);',`    const squadHit=combatArt.backgroundHit(kind,actor);
    const rank=squadHit?1:priority(kind,battle),sp=spatial(position,rank);
    if(squadHit)sp.gain*=.65;`);
    edit("    const keys=kind==='read/impact'",`    const keys=squadHit?['crew-reaction/'+(sp.pan<0?'L':'R')]:kind==='read/impact'`);
    edit('    const gap=workGap[kind]??','    const gap=squadHit?.115:workGap[kind]??');
    // Suppress accents before stealing a real contact. Compute against the
    // active graph immediately, even when all shots arrived in one tick.
    edit("        if(next&&!next.custom&&kind.startsWith('weapon/')&&layerCount()>=MAX_LAYERS-6){",
      `        if(mute||audioUnavailable()||typeof state!=='undefined'&&state?.pause||
          (now()-at)*1000>delay+140){doneIfIdle();return}
        if(slot!=='arrival'&&next&&!next.custom&&
           (kind.startsWith('weapon/')||kind.startsWith('guard/')||kind.startsWith('receive/')||kind.startsWith('cin/P'))&&
           (layerCount()>=MAX_LAYERS-6||density>.68&&rank<3)){`);
    edit("    schedule('tail',roomTail);",`    const travel=!override&&(kind.startsWith('receive/')||kind==='read/impact')
      ?combatArt.arrival(actor):0;
    if(roomTail)roomTail.delay+=travel;
    schedule('tail',roomTail);`);
    edit("speed:1.04,level:.23,delay:12}:roomAccent);","speed:1.04,level:.23,delay:12+travel}:roomAccent);");
    edit('    else if(fresh){\n      layer(engagementBank,fresh.sprite,fresh.speed,fresh.level);',`    else if(travel){
      // Use the same voice, timer ownership, spatial gain and voice budget
      // as immediate attacks. Mute and lifecycle cancellation stop it too.
      const body=fresh?{howl:engagementBank,sprite:fresh.sprite,speed:fresh.speed,level:fresh.level}:
        {howl:source,sprite:clip,speed:field?.[1]??mix?.[1]??1,level:field?.[2]??mix?.[2]??.7};
      schedule('arrival',{...body,delay:travel});
    }
    else if(fresh){
      layer(engagementBank,fresh.sprite,fresh.speed,fresh.level);`);
    // Preserve the loudest signatures and results while a swarm is active.
    edit("  const depth=voice.kind.startsWith('weapon/')?.18:voice.kind.startsWith('receive/')?.24:",
      `  const depth=voice.kind.startsWith('weapon/')?.29:
    voice.kind.startsWith('receive/')?(voice.rank===1?.54:.14):`);
    edit("if(at-lastFire<=.72&&at-lastFar>=2.42&&density<.54&&layerCount()<MAX_LAYERS-6){",
      "if(at-lastFire<=.72&&at-lastFar>=2.42&&density<.33&&layerCount()<MAX_LAYERS-10){");
  });

  patch('territos/battle-v15.js',edit=>{
    edit("kind==='field/gear'||kind==='receive/hit'?position:null",
      "kind==='field/gear'||kind.startsWith('receive/')||kind==='read/impact'?position:null");
    edit("      audio('read/impact',target);",`      audio('read/impact',{x:target.x,y:target.y,impact:{at:state.elapsed,weaponId:source.id,
        serial:source.deployment,stroke:source.strike?.take}});`);
    edit("    if(lost>0&&target.id)audio(berthProtection(target)?'armorHit':",
      `    // Squads have no elite id. Sound one confirmed direct contact, never
    // the damage-free target or the secondary victims of a skill/area.
    if(lost>0&&(target.id||directLoss>0&&group.some(h=>h.damage>0&&h.source?.id&&
      !h.protecting&&!h.spread&&!h.skill&&!h.steelwing)))
      audio(target.id&&berthProtection(target)?'armorHit':`);
  });
  // Leave the previous fallback in place for catalogue pages that have
  // not mounted the public elite roster yet.
  patch('territos/factions/actives.js',edit=>{
    edit("      if(phase!=='release'||!delayed||s.effect!=='burst'){",
      `      if(phase==='release'&&s.owner&&globalThis.CoriumChoreography?.[s.owner]?.skill===s.id){
        audio('cin/'+s.id+'/release',t);
        return cue;
      }
      if(phase!=='release'||!delayed||s.effect!=='burst'){`);
  });
  patch('beta-portal.js',edit=>{
    edit("      sound('hit/'+who,hit.at,'receive/'+hit.result,receipt);",
      "      sound('hit/'+who,hit.at,'receive/'+hit.result,{x:receipt.x,y:receipt.y,id:u.id,impact:hit});");
    edit('      sound(key,c.at,kind,c);',`      const release=fit?.skill===c.id&&c.phase==='release';
      sound(key,c.at,release?'cin/'+c.id+'/release':kind,c);`);
  });
  for(const file of ['index.html','command.html']){
    const shell=get(file),url=/territos\/v17\/sound\.js\?[^"]+/g;
    assert.equal(shell.match(url)?.length,1,file+' field audio');
    const next=shell.replace(url,'territos/v17/sound.js?rev='+id);
    if(next!==shell)patches.push([file,next]);
  }
  for(const [path,body] of patches)put(path,body);
}
