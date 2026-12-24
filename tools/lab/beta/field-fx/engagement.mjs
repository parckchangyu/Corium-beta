import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const index=JSON.parse(readFileSync(new URL('./engagement.json',import.meta.url),'utf8'));
export function engagementAsset(){
  const source=readFileSync(new URL('./engagement.mp3',import.meta.url));
  if(createHash('sha256').update(source).digest('hex')!==index.sha256)throw Error('Combat sprite mismatch');
  return source;
}

// These six skills used the generic sound fallback. Send the very same cue
// after the visibility check. The common simulator never loads this mixer.
export function skillSound(s,one){
  return one(s,"'FA05','FM05'].includes(s.id)){",
    "'FA05','FM05','FU03','FB04','FA03','FA04','FM03','FM04'].includes(s.id)){");
}

// A closed set of voices. No combat RNG, delayed hits or repeated damage.
// The second and third muzzle reports are cut into the same playable region
// as the first. Preserve unity rate for their 55/74 ms flash intervals.
export function engagementPalette(){
  const arms={
    shield:['guard',.86,.25],field:['gust',.92,.26],baton:['body',1.16,.25],
    optic:['pair',1,.32],fist:['body',.89,.26],twin:['double',1.16,.26],
    hammer:['heavy',.88,.34],spear:['rip',1.12,.24],scope:['scope',.95,.38],
    auto:['burst',1,.33],cannon:['cannon',.94,.36],aim:['lock',.88,.21],
    coil:['pulse',1.19,.26],rifle:['snap',.92,.29],tool:['bolt',1.11,.21],
    pistol:['snap',1.32,.25],hook:['peel',1.18,.24],dart:['swish',1.27,.19],
    living:['bark',.91,.27],blade:['rip',.91,.25],bow:['swish',1.46,.23],
    disc:['edge',.92,.21],vine:['sprout',1.15,.24]
  };
  const other={
    rifle:['snap',1.22,.145],shot:['snap',1.03,.22],slash:['rip',1.24,.14],
    guardShot:['snap',1.09,.16],guardBlade:['edge',1.12,.15],
    'receive/intercept':['ring',1.06,.19],'receive/graze':['swish',1.29,.19],
    'receive/hit':['body',1.12,.207],'receive/predicted':['heavy',1.16,.30],
    'read/impact':['smash',.92,.48],armorHit:['guard',1.18,.22],
    'ultimate/impact':['siege',.91,.51],'ultimate/crush':['smash',.72,.52],
    'ultimate/gate':['sprout',.76,.39],'ultimate/lock':['guard',.73,.44],
    'ultimate/union':['bolt',.78,.34],'ultimate/black_comet':['peel',.82,.4],
    'ultimate/astra':['gust',.66,.28],'ultimate/monarch':['ring',.68,.35]
  };
  // Release and confirmed contact have separate material. No hit for
  // arming a mine, marking a target, moving or healing.
  const skills={
    C01:['swish','smash'],C03:['gust'],C04:['heavy'],C05:['bolt'],C07:['guard'],C08:['pulse'],
    FU01:['lock'],FU02:['guard'],FU03:['burst'],FU04:['bolt'],FU05:['lock','pulse'],
    SU01:['bolt','siege'],SU02:['gust'],
    FB01:['peel'],FB02:['lock','cannon'],FB03:['double'],FB04:['peel'],FB05:['bolt','siege'],
    SB01:['pulse'],SB02:['lock','smash'],
    FA01:['sprout'],FA02:['bark'],FA03:['gust'],FA04:['sprout'],FA05:['gust','bark'],
    SA01:['gust','bark'],SA02:['gust'],
    FM01:['ring'],FM02:['double'],FM03:['guard'],FM04:['double'],FM05:['rip'],
    SM01:['guard','double'],SM02:['ring','heavy']
  };
  const takes=new Map();
  return function choose(kind){
    const head=kind.split('/'),[family,id,phase]=head;
    let row=other[kind];
    if(family==='weapon'||family==='guard')row=arms[id];
    if(family==='cin'){
      if(id==='C09')row=['swish',head[3]==='heavy'?.84:1.17,.225];
      else if(skills[id]){
        const [release,contact]=skills[id];
        if(phase==='cast')row=[id[1]==='A'?'gust':id[1]==='M'?'edge':id[0]==='C'?'swish':'lock',1.18,.145];
        if(phase==='release')row=[release,id[0]==='S'?.89:1,contact?.215:.30];
        if(phase==='impact'&&contact)row=[contact,id[0]==='S'?.92:1.06,id[0]==='S'?.48:.39];
        if(phase==='contact')row=['ring',1.19,.19];
        if(phase==='heal')row=['gust',1.26,.155];
      }
    }
    if(!row)return null;
    const [clip,pitch,level]=row,take=takes.get(kind)||0;
    takes.set(kind,(take+1)%6);
    const locked=clip==='burst'||clip==='pair';
    const sprite=locked||clip==='snap'?clip+(take%2):clip;
    return {sprite,speed:locked?1:pitch*[1,.951,1.055,1.019,.973,1.046][take],
      level:level*(family==='guard'?.72:1),weapon:family==='weapon'||family==='guard'};
  };
}

function prepareEngagement(){
  if(engagementBank||now()-engagementFailure<30||!Howler.usingWebAudio)return;
  const howl=new Howl({src:[root+'sfx/engagement.mp3'],format:['mp3'],sprite:engagementSprites,
    volume:0,preload:false,pool:12,onplayerror:id=>{errors++;finishLayer(howl,id)},
    onloaderror:()=>{
      if(engagementBank===howl){engagementBank=null;engagementFailure=now();howl.unload()}
    }});
  engagementBank=howl;
  try{howl.load()}catch{engagementBank=null;engagementFailure=now()}
}

export function engagementSound(s,one){
  // Supply the existing offline fallback recipes to the extra skill IDs too.
  const cinematic='const cinematicLayers={';
  s=one(s,cinematic,cinematic+`
    FU03:['open','rifle','tag',1.08,.06],FB04:['mineHit','slash','haul',.87,.08],
    FA03:['leaf','withdraw','leaf',1.18,.1],FA04:['leaf','pickup','leaf',.91,.1],
    FM03:['open','tag','close',.94,.085],FM04:['haul','slash','tag',1.13,.06],`);
  const materials='const skillMaterials={';
  s=one(s,materials,materials+`
    FU03:['latch','crack','body','plate',1.04],FB04:['links','plate','rock','links',.87],
    FA03:['leaves','sweep','leaves','choir',1.12],FA04:['leaves','bark','leaves','choir',.94],
    FM03:['plate','latch','bronze','sweep',1.08],FM04:['latch','cut','plate','bronze',.95],`);
  s=one(s,'function prepareField(){',`
  const engagementSprites=${JSON.stringify(index.sprite)};
  const pickEngagement=(${engagementPalette.toString()})();
  let engagementBank=null,engagementFailure=-Infinity,engagementPlayed=0,farPlayed=0;
  let lastFire=-Infinity,lastFar=-Infinity;
  ${prepareEngagement.toString()}
  function prepareField(){
    prepareEngagement();`);
  s=one(s,'last.clear();lastStep=null;','last.clear();lastStep=null;lastFire=lastFar=-Infinity;');
  s=one(s,"const override=customLayer(kind,'main');",`const override=customLayer(kind,'main');
    const fresh=!override&&engagementBank?.state()==='loaded'?pickEngagement(kind):null;`);
  s=one(s,"if(!override&&(!source||source.state()!=='loaded'))","if(!override&&!fresh&&(!source||source.state()!=='loaded'))");
  s=one(s,'else if(field)layer(source,clip,field[1],field[2]);',`else if(fresh){
      layer(engagementBank,fresh.sprite,fresh.speed,fresh.level);
      if(voice.layers.size){
        engagementPlayed++;
        if(fresh.weapon&&inMatch&&typeof state!=='undefined'&&state?.phase==='action'&&!globalThis.CORIUM_SKILL_PREVIEW){
          // The far lane is a short reflection of a busy exchange. Own it
          // under this voice so pause, focus changes and silence stop it.
          if(at-lastFire<=.72&&at-lastFar>=2.42&&layerCount()<MAX_LAYERS-6){
            layer(engagementBank,'far'+farPlayed%3,1,.134);
            lastFar=at;farPlayed++;
          }
          lastFire=at;
        }
      }
    }
    else if(field)layer(source,clip,field[1],field[2]);`);
  return one(s,'activeVoices:active.size,activeLayers:layerCount()',`engagementBank:engagementBank?.state()||'unloaded',engagementPlayed,farPlayed,
    activeVoices:active.size,activeLayers:layerCount()`);
}
