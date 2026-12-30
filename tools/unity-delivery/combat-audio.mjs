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

// These layers share one Howler voice per public event, including its
// cancellation timers. Reuse the two decoded first-party SFX banks. No
// wet bus, music routing, sample fetch, per-frame triggers or combat RNG.
function battlefieldSound(){
  // Faction, armour contact, mechanism after firing, weight, recovery.
  const body={
    union:['plate','latch',1.12,48],
    black_comet:['links','links',.91,66],
    astra:['bark','leaves',1.14,37],
    monarch:['bronze','plate',.89,81]
  };
  // The first reflection comes back from the opposite side of the screen.
  // Open shore, hard quarry wall, dense canopy and subterranean chamber.
  // Use short, decorrelated debris rather than a delayed copy of the shot.
  const rooms=[
    ['sweep',1.34,84,.047,.36],['rock',1.17,59,.083,.65],
    ['leaves',1.11,42,.054,.23],['rumble',.93,122,.069,.52]
  ];
  const heavy=new Set(['weapon/hammer','weapon/cannon','weapon/scope']);
  const crew=new Set(['rifle','slash','guardBlade','guardShot']);
  const timing=[1,.968,1.042,.987,1.027,.952];
  function profile(kind,actor,sp,fresh,tail){
    const release=kind.startsWith('cin/P')&&kind.endsWith('/release');
    const strike=kind.startsWith('weapon/')||kind.startsWith('guard/');
    const receive=kind.startsWith('receive/');
    const squad=crew.has(kind)&&actor?.side!=null&&!actor.id;
    const precision=kind==='read/impact'||kind==='receive/predicted';
    if(!strike&&!squad&&!release&&!receive&&!precision&&kind!=='armorHit')return tail;
    const fit=globalThis.CoriumChoreography?.[release?kind.slice(5,8):actor?.id];
    const faction=actor?.faction||fit?.faction||(typeof state!=='undefined'&&state?.teams?.[actor?.side]);
    const material=body[faction];
    const take=receive?actor?.impact?.take:actor?.strike?.take;
    const inflect=timing[take%timing.length]||1;
    const tier=Number.isFinite(actor?.tier)?Math.min(3,Math.max(actor.tier,1)):1;
    const mass=fit?.mounted?.88:squad?1.08-.105*(tier-1):1;
    const far=clamp(sp.distance/1.65);
    if(fresh){
      // Avoid repeated identical burst envelopes without re-syncing the
      // rounds inside a burst. The release and recovery share one take.
      const automatic=/^(?:burst|pair)/.test(fresh.sprite);
      if(!automatic)fresh.speed*=mass*inflect*(1-.045*far);
      if(squad){
        const cut=kind==='slash'||kind==='guardBlade';
        if(faction==='astra'){
          fresh.sprite=cut?'rip':'bark';
          fresh.speed=(cut?1.24:1.32)*mass*inflect;
        }else if(faction==='monarch'&&cut)fresh.sprite='edge';
        else if(faction==='black_comet'&&!cut)fresh.speed*=.85;
        fresh.level*=.91+.10*(tier-1);
      }
      // A graze is a scraping edge, never the low end of a full contact.
      if(kind==='receive/graze')Object.assign(fresh,{sprite:'edge',speed:1.30*inflect,level:.195});
      if(kind==='receive/intercept')fresh.level=.245;
      if(fresh.sprite==='cannon'||fresh.sprite==='pulse')fresh.level*=.84;
    }
    if(!fieldBank||fieldBank.state()!=='loaded'||!Howler.usingWebAudio)return tail;
    const layer=(key,speed,level,delay)=>({howl:fieldBank,sprite:fieldSprite(key),
      speed:speed*inflect,level,delay,pan:sp.pan});
    if(precision)return layer('rock',.91,.234,47);
    if(kind==='receive/intercept'||kind==='armorHit')return layer('plate',.89,.17,19);
    if(kind==='receive/graze')return layer('cloth',1.35,.083,28);
    if(kind==='receive/hit'){
      // A sharp weapon on a metal target needs a midrange body under the
      // edge, whereas a heavy blow needs the armour's upper partials.
      const sharp=fresh?.sprite==='edge';
      const plate=material?.[0]||'plate';
      return layer(sharp?'body':plate,sharp?.90:material?.[2]||1,
        sharp?.195:plate==='bronze'?.112:.15,sharp?17:26);
    }
    if(squad&&material)return {...layer(material[1],material[2]*mass,.079,material[3]),optional:true};
    if(release&&fit&&tail){
      tail.speed*=inflect;
      tail.delay=fit.effect==='heal'?101:fit.melee?32:fit.kind==='lob'?86:55;
      tail.level*=fit.effect==='heal'?.93:1.12;
    }
    if(strike&&tail){
      tail.speed*=mass*inflect;
      if(heavy.has(kind))tail.level*=1.15;
    }
    return tail;
  }
  function response(kind,sp,accent){
    const stage=typeof state==='undefined'?null:state?.stageId;
    if(!Number.isInteger(stage)||stage<1||stage>20||!sp.world||
       !fieldBank||fieldBank.state()!=='loaded'||!Howler.usingWebAudio||
       volume()===0||density>=.3||alarmPressure>0||layerCount()>=MAX_LAYERS-9)return accent;
    const skill=kind.startsWith('cin/P')&&kind.endsWith('/release');
    if(skill&&globalThis.CoriumChoreography?.[kind.slice(5,8)]?.effect!=='damage')return accent;
    if(!heavy.has(kind)&&!skill&&kind!=='ultimate/impact'&&kind!=='ultimate/crush')return accent;
    const [surface,speed,ms,level,width]=rooms[Math.floor((stage-1)/5)];
    const far=clamp(sp.distance/1.65);
    return {howl:fieldBank,sprite:fieldSprite(surface),speed:speed*(1-.09*far),
      delay:Math.round(ms+42*far),level:level*(1-.50*far),pan:-sp.pan*width,optional:true};
  }
  function headroom(kind,rank,at){
    // A full volley can land before the first animation-frame mix tick.
    // Trim simultaneous transients by power, keeping alerts/front hits clear.
    if(rank>=4||phaseSwitch(kind))return 1;
    let overlap=0;
    for(const v of active)if(v.battle&&v.started<=at&&at-v.started<.092)
      overlap+=(1-(at-v.started)/.092)*(v.rank>=3?1.4:1);
    return 1/Math.sqrt(1+overlap*(rank>=3?.09:rank===2?.16:.27));
  }
  return {profile,response,headroom};
}

// The first sound is sole-on-ground. Keep the armour rattle from the
// same foot and voice. A single variant per footfall, no extra timer.
function treadSurface(kind,original,actor){
  const stage=typeof state==='undefined'?null:state?.stageId;
  if(!original||!Number.isInteger(stage)||stage<1||stage>20||globalThis.CORIUM_SKILL_PREVIEW)return original;
  const region=Math.floor((stage-1)/5);
  if(kind==='step'){
    const incoming=actor?.locomotion?.entry;
    const stride=actor?.locomotion?.at??actor?.stepAt??0;
    const alternate=Math.floor(stride*13+(actor?.side||0))%2===0;
    const key=['cloth','rock','leaves','plate'][region];
    const pitch=[.948,1.38,1.315,.93][region]*(alternate?1.034:.971);
    const gain=[1.12,.83,.96,.98][region]*(incoming?1.07:1.);
    return [key,pitch,original[2]*gain,...original.slice(3)];
  }
  if(kind==='departure'||kind==='thrust'){
    const tail=['sweep','links','leaves','rumble'][region];
    const close=kind==='departure';
    return [original[0],original[1],original[2],tail,close?1.09:.854,
      close?.086:.054,close?.068:.133];
  }
  return original;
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
    edit('  function fieldRecipe(kind,actor){', '  '+treadSurface.toString()+'\n  function fieldRecipe(kind,actor){');
    edit("fieldBank?.state()==='loaded'?fieldRecipe(kind,actor):null;",
      "fieldBank?.state()==='loaded'?treadSurface(kind,fieldRecipe(kind,actor),actor):null;");
    edit("for(const name of ['phaseUp','phaseDown']){", "for(const name of ['phaseUp','phaseDown','deposit','docking']){");
    edit('      return manifest;',`      const strike=manifest.cues['read/impact']?.accent;
      if(strike)customSource(strike.asset);
      return manifest;`);
    // The asset layer inherits travel time just like the dry body. A missed
    // cue or mute cancels it via the owning voice's existing timer list.
    edit('      const delay=item?.delayMs??fallbackLayer.delay;',
      "      const delay=item?item.delayMs+(kind==='read/impact'?travel:0):fallbackLayer.delay;");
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
    // Install after the existing 2.002 palette so a repack also upgrades
    // previously assembled sound.js without duplicating event handlers.
    edit("  let engagementBank=null,", "  const battlefield=("+battlefieldSound.toString()+")();\n  let engagementBank=null,");
    edit("if(!hit||hit.at!==clock||hit.result!=='hit'", "if(!hit||!(clock>=hit.at&&clock-hit.at<=.18)||hit.result!=='hit'");
    edit("    lastSpatial={kind,...sp};", `    const naturalMix=battle&&inMatch&&!globalThis.CORIUM_SKILL_PREVIEW&&
      !override&&!manifest?.cues[kind]&&!manifest?.cues[cueKey(kind)];
    if(naturalMix)sp.gain*=battlefield.headroom(kind,rank,at);
    lastSpatial={kind,...sp};`);
    edit('    const roomTail=tail?', '    const dryTail=tail?');
    edit('    const roomAccent=!override&&battle&&inMatch', `    const roomTail=naturalMix?battlefield.profile(kind,actor,sp,fresh,dryTail):dryTail;
    const nearAction=!override&&battle&&inMatch`);
    edit('    const travel=!override&&',`    const roomAccent=naturalMix?battlefield.response(kind,sp,nearAction):nearAction;
    const travel=!override&&`);
    edit("    schedule('accent',field&&kind==='read/impact'",`    if(roomAccent)roomAccent.delay+=travel;
    schedule('accent',field&&kind==='read/impact'`);
    edit("layer(engagementBank,'far'+farPlayed%3,1,sp.reflection??.134);",
      "layer(engagementBank,'far'+farPlayed%3,1,(sp.reflection??.134)*[.86,.41,1][farPlayed%3]);");
    // Match the original 60 Hz release on 30/60/120 Hz devices.
    edit("  let alarmPressure=0,density=0;", "  let alarmPressure=0,density=0,lastMixAt=0;");
    edit("    const level=target>density?target:Math.max(target,density-.035);",`    const level=target>density?target:Math.max(target,density-2.1*Math.max(0,at-lastMixAt));
    lastMixAt=at;`);
  });

  patch('territos/battle-v15.js',edit=>{
    edit("kind==='field/gear'||kind==='receive/hit'?position:null",
      "kind==='field/gear'||kind.startsWith('receive/')||kind==='read/impact'?position:null");
    edit('  FieldSound.play(kind,spatial,',`  if(position&&typeof position==='object'&&(kind==='armorHit'||kind==='rifle'||kind==='slash'||
    kind==='guardBlade'||kind==='guardShot'||kind.startsWith('weapon/')||kind.startsWith('guard/'))){
    FieldSound.play(kind,spatial,position);
    return;
  }
  FieldSound.play(kind,spatial,`);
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
    const original=get('beta-portal.js').includes("id:u.id,impact:hit}")
      ?"{x:receipt.x,y:receipt.y,id:u.id,impact:hit}":"receipt";
    edit("      sound('hit/'+who,hit.at,'receive/'+hit.result,"+original+");",
      "      sound('hit/'+who,hit.at,'receive/'+hit.result,{x:receipt.x,y:receipt.y,id:u.id,side:u.side,faction:u.faction,impact:hit});");
    edit("      sound('fire/'+who,r.at,cue,{x:r.sx,y:r.sy});",
      "      sound('fire/'+who,r.at,cue,{x:r.sx,y:r.sy,id:u.id,side:u.side,faction:u.faction,tier:u.tier,strike:r});");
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
