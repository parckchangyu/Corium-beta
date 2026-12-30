// CORIUM audio direction: Howler 2.2.4 owns all playback. Original music masters are never changed.
let audioPageActive=true;
const audioUnavailable=()=>!audioPageActive||document.hidden||!!window.matchMedia?.('(orientation: portrait)').matches;
const FieldSound = (() => {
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
  const active=new Set(),last=new Map(),variation=new Map();
  let lastStep=null;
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
  const background=new Set(['field/gear','field/bay','field/vent','mineHit','haul','step','rifle','guardShot','guardBlade','contact']);
  const workGap={'field/gear':1.8,'field/bay':.85,'field/vent':3.4,mineHit:.16,pickup:.23,haul:.44,deposit:.21};
  const notes={
    phaseUp:[[95,49,.30],[190,580,.16],[61,37,.24,.09]],phaseDown:[[420,250,.16],[670,420,.19,.08]],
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
    FU03:['open','rifle','tag',1.08,.06],FB04:['mineHit','slash','haul',.87,.08],
    FA03:['leaf','withdraw','leaf',1.18,.1],FA04:['leaf','pickup','leaf',.91,.1],
    FM03:['open','tag','close',.94,.085],FM04:['haul','slash','tag',1.13,.06],
    FU04:['haul','withdraw','close',1.19,.072],FU05:['open','rifle','tag',1.13,.054],
    FB03:['close','slash','haul',1.24,.047],FB05:['haul','fall','mineHit',.73,.096],
    FA05:['leaf','mineHit','leaf',.92,.118],FM05:['tag','deploy','slash',1.06,.046],
    C01:['haul','slash','hit',.72,.042], C02:['mineHit','fall','haul',.74,.088],
    C03:['withdraw','deploy','haul',1.39,.032], C04:['haul','hit','fall',.92,.06],
    C05:['tag','haul','close',1.39,.09], C06:['open','leaf','confirm',1.3,.085],
    C07:['confirm','tag','leaf',.88,.065], C08:['select','confirm','rifle',1.19,.08],
    FU01:['select','open','tag',1.48,.065], FU02:['tag','deploy','close',.95,.07],
    FB01:['haul','mineHit','tag',.83,.105], FB02:['haul','fall','mineHit',.64,.12],
    FA01:['leaf','pickup','leaf',.87,.15], FA02:['haul','mineHit','fall',.66,.13],
    SU01:['confirm','fall','deploy',.59,.135], SU02:['open','withdraw','confirm',.87,.12],
    SB01:['haul','deploy','rifle',.65,.13], SB02:['mine','fall','hit',.82,.073],
    FM01:['haul','deploy','tag',.91,.114], FM02:['close','fall','haul',1.23,.052],
    SM01:['open','mineHit','confirm',.86,.095], SM02:['tag','fall','coin',.71,.142],
    SA01:['leaf','withdraw','leaf',.72,.13], SA02:['leaf','coin','confirm',.89,.16]
  };
  for(const [id,[wind,contact,decay,pitch,delay]] of Object.entries(cinematicLayers)){
    const delayed=['SU01','FB02','SB02','SM02','FU05','FB05','FA05'].includes(id),direct=['C01','SA01'].includes(id);
    for(const [phase,clip,layer,speed,level] of [
      ['cast',wind,null,pitch*1.23,.43],['release',delayed?'tag':contact,delayed?null:direct?wind:decay,pitch,delayed?.4:.72],
      ['impact',direct?(id==='C01'?'hit':'leaf'):contact,direct?null:decay,pitch,.82],
      ['contact',id==='C07'||id==='FU02'?'tag':contact,null,pitch*1.10,.34],
      ['heal','leaf',null,pitch*1.15,.39],['end',decay,null,pitch*.88,.36]
    ]){
      const key='cin/'+id+'/'+phase;movementMix[key]=[clip,speed,level];
      if(layer)tails[key]=[layer,pitch*1.17,.36,delay];
      notes[key]=notes[clip].map(([a,b,len,offset=0])=>[a*speed,b*speed,len/speed,offset]);
      if(layer)notes[key].push(...notes[layer].map(([a,b,len,offset=0])=>[a*pitch,b*pitch,len*.8,delay+offset]));
      if(phase==='contact'||phase==='heal')workGap[key]=.18;
      if(phase==='impact'&&delayed||id==='C01'&&phase==='release')important.add(key);
    }
  }
  for(const [faction,cloth,boot] of [['union','withdraw','haul'],['black_comet','haul','close'],['astra','leaf','withdraw'],['monarch','close','mineHit']]){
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
  movementMix['cargo/final']=['deposit',.92,.83];
  tails['cargo/final']=['fall',.68,.32,.125];
  notes['cargo/final']=notes.deposit;important.add('cargo/final');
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
    medic:'leaf',workshop:'mineHit',root:'leaf',ricochet:'tag'
  };
  Object.entries(passiveClips).forEach(([id,clip],i)=>{
    const key='passive/'+id;
    movementMix[key]=[clip,.80+i%5*.13,.26];notes[key]=notes[clip]||notes.hit;
    workGap[key]=.36;background.add(key);
  });
  // Existing licensed sprites are layered at the location of the event.
  // The second layer always belongs to the same voice and stops with it.
  const performances={
    'ultimate/union':['deploy',.83,.78,'confirm',.91,.58,.124],
    'ultimate/flyby':['withdraw',.73,.52,'deploy',1.21,.39,.213],
    'ultimate/crush':['mineHit',.65,.58,'coin',.71,.21,.044],
    'ultimate/gate':['withdraw',.79,.49,'leaf',.84,.42,.106],
    'ultimate/lock':['mineHit',.72,.46,'tag',.73,.33,.091],
    'ultimate/impact':['fall',.63,.98,'hit',.78,.8,.091],
    'ultimate/black_comet':['haul',.71,.79,'mineHit',.83,.86,.34],
    'ultimate/astra':['leaf',.78,.88,'withdraw',1.17,.65,.23],
    'ultimate/monarch':['close',.63,.91,'confirm',.78,.72,.37],
    'return/union':['haul',1.31,.54,'withdraw',1.22,.51,.134],
    'return/black_comet':['close',1.19,.62,'deploy',1.18,.5,.139],
    'return/astra':['leaf',1.41,.68,'withdraw',.92,.47,.171],
    'return/monarch':['mineHit',.68,.66,'close',.66,.65,.18],
    'fall/union':['fall',.92,.59,'haul',.9,.49,.13],
    'fall/black_comet':['hit',.78,.68,'mineHit',1.22,.42,.11],
    'fall/astra':['leaf',.74,.56,'withdraw',.85,.43,.091],
    'fall/monarch':['close',.65,.67,'fall',.83,.65,.14],
    'receive/intercept':['tag',1.27,.29,'hit',1.45,.21,.035],
    'receive/graze':['slash',1.31,.4,'haul',1.22,.23,.04],
    'receive/hit':['hit',1,.63,'haul',1.13,.29,.048],
    'receive/predicted':['hit',1,.63,'haul',1.13,.29,.048],
    'read/arm':['tag',.91,.25,'close',1.19,.18,.057],
    'read/impact':['hit',.72,.83,'fall',.79,.59,.064],
    'read/relock':['close',1.14,.25,'tag',1.1,.32,.046]
  };
  for(const faction of ['union','black_comet','astra','monarch']){
    performances['finish/'+faction]=['hit',.8,.58,'fall',.9,.27,.063];
    performances['settle/'+faction]=performances['fall/'+faction];
  }
  for(const [kind,[clip,rate,level,trail,speed,gain,delay]] of Object.entries(performances)){
    movementMix[kind]=[clip,rate,level];tails[kind]=[trail,speed,gain,delay];
    notes[kind]=[...notes[clip].map(([a,b,t,d=0])=>[a*rate,b*rate,t/rate,d]),
      ...notes[trail].map(([a,b,t,d=0])=>[a*speed,b*speed,t/speed,d+delay])];
    if(kind.startsWith('receive/')){background.add(kind);workGap[kind]=.075}
  }
  // Original short field effects rendered offline by tools/sound/field_foley.py.
  // Only one additional Howl is decoded, regardless of the number of variants.
  const fieldIndex={"body":[[0,327],[412,327],[824,327],[1236,327]],"plate":[[1648,383],[2116,383],[2584,383]],"cut":[[3052,314],[3451,314],[3850,314]],"crack":[[4249,387],[4721,387],[5193,387]],"cloth":[[5665,309],[6059,309]],"sweep":[[6453,490]],"rise":[[7028,253]],"latch":[[7366,400],[7851,400]],"links":[[8336,440]],"rock":[[8861,571],[9517,571]],"bark":[[10173,518]],"leaves":[[10776,660]],"choir":[[11521,926]],"bronze":[[12532,1180]],"jet":[[13797,1330]],"engine":[[15212,848]],"blast":[[16145,1280]],"rumble":[[17510,1136]]};
  const fieldSprites={},fieldMix=Object.create(null);
  for(const [id,rows] of Object.entries(fieldIndex)){
    rows.forEach((pair,n)=>{fieldSprites[id+'/'+n]=pair});
  }
  const dress=(key,main,rate,gain,tail,speed,level,delay)=>{
    // Match original integrated loudness on the shared 11-second sequence.
    const trim=.57;
    fieldMix[key]=[main,rate,gain*trim,tail,speed,(level||0)*trim,delay];
  };
  const skillMaterials={
    FU03:['latch','crack','body','plate',1.04],FB04:['links','plate','rock','links',.87],
    FA03:['leaves','sweep','leaves','choir',1.12],FA04:['leaves','bark','leaves','choir',.94],
    FM03:['plate','latch','bronze','sweep',1.08],FM04:['latch','cut','plate','bronze',.95],
    FU04:['latch','links','plate','sweep',1.1],FU05:['latch','sweep','crack','plate',1.24],
    FB03:['cloth','cut','links','latch',1.18],FB05:['links','latch','blast','rumble',.93],
    FA05:['leaves','bark','bark','leaves',1.04],FM05:['plate','jet','body','bronze',1.09],
    // wind, release, contact, decay, rate
    C01:['cloth','cut','body','rock',.88],C03:['cloth','sweep','body','cloth',1.14],
    C04:['cut','body','rock','sweep',.95],C05:['links','latch','plate','links',1.07],
    C07:['rise','plate','plate','rumble',.87],C08:['cloth','engine','body','crack',1.12],
    FU01:['latch','cut','crack','latch',1.12],FU02:['rise','plate','body','latch',.94],
    FB01:['links','cut','latch','links',.93],FB02:['latch','sweep','blast','rock',1.12],
    FA01:['leaves','bark','choir','leaves',1.08],FA02:['bark','rock','bark','leaves',.9],
    SU01:['rise','jet','blast','rumble',.93],SU02:['latch','jet','engine','sweep',1.14],
    SB01:['latch','engine','crack','links',.84],SB02:['cloth','latch','blast','links',1.19],
    SA01:['leaves','sweep','bark','choir',.86],SA02:['choir','leaves','sweep','choir',1.12],
    FM01:['cloth','plate','body','bronze',1.10],FM02:['latch','sweep','plate','crack',.91],
    SM01:['rise','latch','plate','bronze',.94],SM02:['plate','sweep','bronze','rumble',.85]
  };
  for(const [id,[wind,launch,hit,tail,rate]] of Object.entries(skillMaterials)){
    const delayed=['SU01','FB02','SB02','SM02','FU05','FB05','FA05'].includes(id);
    const direct=id==='C01'||id==='SA01';
    const cue=(phase,...args)=>dress('cin/'+id+'/'+phase,...args);
    cue('cast',wind,rate,.29);
    // For delayed and direct damage, reserve the weight for a resolved hit.
    cue('release',launch,rate,delayed||direct?.42:.61,delayed||direct?'cloth':tail,rate*.97,.25,.041);
    cue('impact',hit,rate,.83,tail,rate*.91,.46,.067);
    cue('contact',delayed?'plate':hit,rate,.38);
    cue('heal','leaves',1.04,.28);
    cue('end',tail,rate,.22);
  }
  dress('cin/SM01/impact','plate',1.15,.72,'cut',1.21,.59,.123);
  tails['cin/SM01/impact']=['slash',1.28,.37,.127];
  const houses={
    union:['cloth','latch','jet','plate'],black_comet:['cut','links','engine','rock'],
    astra:['leaves','cloth','choir','bark'],monarch:['sweep','plate','bronze','latch']
  };
  for(const [f,[pass,step,returning,fall]] of Object.entries(houses)){
    for(const [size,rate] of [['heavy',.86],['light',1.12]]){
      dress('cin/C09/'+f+'/'+size,pass,rate,.48,step,rate,.29,.116);
    }
    dress('return/'+f,returning,1.17,.41,pass,.97,.26,.109);
    dress('fall/'+f,fall,.86,.53,'body',.84,.38,.083);
    // The existing contact supplies the transient. Add a material break,
    // then a half-second later let the weight reach the ground.
    const [breakup,tail,rate]=({
      union:['plate','latch',.83],black_comet:['links','rock',.91],
      astra:['bark','leaves',.93],monarch:['latch','bronze',.77]
    })[f];
    dress('finish/'+f,breakup,rate,.57,'sweep',1.07,.23,.06);
    dress('settle/'+f,'body',.74,.58,tail,rate,.40,.054);
  }
  for(const [key,recipe] of Object.entries({
    'ultimate/union':['engine',.83,.64,'latch',.82,.51,.192],
    'ultimate/flyby':['jet',.94,.72,'sweep',.89,.45,.317],
    'ultimate/impact':['blast',.91,.89,'rumble',.88,.51,.089],
    'ultimate/black_comet':['links',.87,.66,'engine',.89,.53,.107],
    'ultimate/crush':['plate',.78,.83,'rock',.81,.67,.076],
    'ultimate/astra':['choir',.84,.62,'leaves',.82,.55,.103],
    'ultimate/gate':['sweep',.82,.61,'choir',1.18,.44,.112],
    'ultimate/monarch':['bronze',.85,.72,'rumble',.97,.42,.082],
    'ultimate/lock':['latch',.86,.73,'plate',.79,.48,.102],
    'receive/intercept':['plate',1.09,.28,'cloth',1.15,.16,.045],
    'receive/graze':['cut',1.18,.35,'plate',1.11,.15,.039],
    'receive/hit':['body',1,.57,'plate',.94,.23,.041],
    'receive/predicted':['body',1,.57,'plate',.94,.23,.041],
    'read/arm':['latch',1.16,.41,'plate',1.23,.22,.057],
    'read/impact':['body',.75,.94,'rock',1.08,.61,.064],
    'read/relock':['plate',1.12,.26,'latch',1.42,.43,.046],
    shot:['crack',.89,.44],rifle:['crack',1.14,.25],slash:['cut',.99,.42],
    blast:['blast',1.10,.59],shield:['plate',.93,.46],impact:['body',.87,.47],
    hit:['body',1,.45],fall:['rock',.90,.42],contact:['body',1.12,.32],
    predicted:['body',.82,.52],armorHit:['plate',.91,.27],step:['cloth',1.10,.14],
    guardShot:['crack',1.08,.31],guardBlade:['cut',1.09,.33],deploy:['engine',1.16,.40],
    withdraw:['sweep',1,.34],landing:['body',.86,.42],boarding:['latch',.98,.34],
    launch:['engine',.89,.48],thrust:['jet',1.12,.28],departure:['engine',1.05,.37],
    docking:['latch',.76,.46],sinking:['blast',.79,.68,'rock',.76,.43,.104],
    plunder:['links',1.12,.25],resonance:['leaves',1.04,.25],recharge:['latch',1,.22],
    rockfall:['rumble',1.13,.38],rockBreak:['rock',.89,.5],corePulse:['rumble',.8,.48],
    vein:['leaves',.92,.33],arming:['latch',.95,.25],absorb:['sweep',1.11,.22]
  }))dress(key,...recipe);
  for(const [name,[,rate]] of Object.entries(weapons)){
    const material=({shield:'plate',field:'engine',baton:'body',optic:'crack',fist:'body',twin:'cut',
      hammer:'rock',spear:'cut',scope:'crack',auto:'crack',cannon:'blast',aim:'latch',coil:'crack',
      rifle:'crack',tool:'plate',pistol:'crack',hook:'links',dart:'cut',living:'bark',blade:'cut',
      bow:'cloth',disc:'plate',vine:'leaves'})[name]||'body';
    for(const guard of [false,true])dress((guard?'guard/':'weapon/')+name,material,.73+.26*rate,guard?.32:.43);
  }
  for(const [name,clip] of Object.entries(passiveClips)){
    const sample=({tag:'latch',coin:'links',leaf:'leaves',fall:'rock',hit:'body',slash:'cut',deploy:'engine',select:'cloth',mineHit:'plate'})[clip];
    dress('passive/'+name,sample,1,.18);
  }
  // Reuse short licensed foley at worker priority. Never use a UI fallback.
  dress('field/gear','cloth',.79,.20,'latch',1.07,.095,.105);
  dress('field/bay','latch',.68,.21,'engine',.68,.16,.056);
  dress('field/vent','engine',.59,.19);
  // A short material accent belongs to the first and braking contacts only.
  // Keep the same voice, pan, cooldown and cancellation as the existing cue.
  dress('step/union','cloth',1.06,.115,'latch',1.15,.064,.018);
  dress('step/black_comet','body',1.14,.11,'links',1.21,.056,.024);
  dress('step/astra','cloth',1.22,.116,'bark',1.32,.058,.011);
  dress('step/monarch','plate',.88,.121,'latch',.96,.046,.038);
  dress('field/gear/union','cloth',.94,.185,'latch',1.17,.104,.103);
  dress('field/gear/black_comet','cloth',.77,.16,'links',.94,.10,.078);
  dress('field/gear/astra','cloth',1.1,.132,'leaves',1.22,.082,.044);
  dress('field/gear/monarch','plate',.78,.162,'latch',.87,.092,.073);

  // A low two-reed alarm with a second breath. Separate emitters use real
  // presentation time so fast-forwarded command ticks can't pile up alarms.
  notes['finale/horn']=[[155,196,.51],[157,198,.51],[309,394,.45,.018],
    [195,150,.58,.49],[197,152,.58,.49],[391,302,.48,.51]];
  movementMix['finale/horn']=['finale/horn',1,.28];
  movementMix['watch/near']=['haul',.87,.23];
  movementMix['watch/breach']=['haul',.68,.34];
  dress('watch/near','latch',.82,.38,'plate',.75,.19,.118);
  dress('watch/breach','plate',.64,.53,'bronze',.78,.34,.13);
  movementMix['finale/strain']=['haul',.72,.31];
  movementMix['finale/land']=['deposit',.78,.50];
  important.add('finale/strain');important.add('finale/horn');
  dress('finale/strain','plate',.61,.43,'rumble',.85,.28,.084);
  dress('finale/land','latch',.84,.48,'bronze',1.23,.39,.107);
  // Replace the generic sinking recipe on the same priority-5 voice. All
  // follow-up sounds are owned by it and stop on pause, mute or background.
  dress('sink/union','engine',.64,.61,'blast',.79,.61,.246);
  dress('sink/black_comet','links',.77,.67,'blast',1.05,.74,.145);
  dress('sink/astra','bark',.66,.75,'leaves',.66,.68,.166);
  dress('sink/monarch','latch',.57,.61,'bronze',.68,.62,.213);

  (function weaponFoley(){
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
})();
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
  function fieldRecipe(kind,actor){
    if(kind==='sinking'&&typeof state!=='undefined'&&state?.winner!=null&&state.winner!==2){
      const dead=state.carrierHP?.findIndex(hp=>hp<=0);
      if(dead>=0)return fieldMix['sink/'+state.teams?.[dead]]||fieldMix.sinking;
    }
    const stride=kind==='step'&&actor?.locomotion;
    if(actor?.faction&&(kind==='field/gear'||stride&&(!stride.entry||!stride.exit))){
      return fieldMix[kind+'/'+actor.faction]??fieldMix[kind];
    }
    return fieldMix[kind];
  }
  let fieldBank=null,fieldFailedAt=-Infinity;
  
  const engagementSprites={"burst0":[30,613],"pair0":[743,631],"snap0":[1474,448],"burst1":[2022,566],"pair1":[2688,570],"snap1":[3358,418],"scope":[3876,926],"cannon":[4902,887],"ring":[5889,405],"edge":[6394,366],"swish":[6860,179],"rip":[7139,189],"double":[7428,266],"guard":[7794,402],"body":[8296,282],"heavy":[8678,707],"smash":[9485,580],"lock":[10165,164],"bolt":[10429,310],"bark":[10839,425],"sprout":[11364,502],"gust":[11966,203],"peel":[12269,577],"pulse":[12946,420],"siege":[13466,1320],"far0":[14886,1995],"far1":[16981,2207],"far2":[19288,2096]};
  const combatArt=(function combatPalette(){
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
})();
  const pickEngagement=(function engagementPalette(){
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
    let row=combatArt.voices.get(kind)||other[kind];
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
})();
  const battlefield=(function battlefieldSound(){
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
})();
  let engagementBank=null,engagementFailure=-Infinity,engagementPlayed=0,farPlayed=0;
  let lastFire=-Infinity,lastFar=-Infinity;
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
  function prepareField(){
    prepareEngagement();
    if(fieldBank||now()-fieldFailedAt<30)return;
    const howl=new Howl({src:[root+'sfx/field-foley.mp3'],format:['mp3'],sprite:fieldSprites,
      volume:0,preload:true,pool:12,onplayerror:id=>{errors++;finishLayer(howl,id)},
      onloaderror:()=>{if(fieldBank===howl){fieldBank=null;fieldFailedAt=now();errors++;howl.unload()}}});
    fieldBank=howl;
  }
  function fieldSprite(name){
    const key='field/'+name,n=variation.get(key)||0;
    variation.set(key,(n+1)%fieldIndex[name].length);
    return name+'/'+n;
  }
  const phaseSwitch=kind=>kind==='phaseUp'||kind==='phaseDown';
  function warning(kind){
    if(kind==='watch/breach'||kind==='finale/horn')return 6;
    if(kind==='watch/near'||kind==='finale/strain')return 4;
    return 0;
  }
  function priority(kind,battle){
    if(warning(kind))return warning(kind);
    if(kind==='finale/land'||kind==='cargo/final')return 5;
    if(phaseSwitch(kind))return 4;
    if(kind.startsWith('finish/')||kind.startsWith('settle/'))return 4;
    if(['win','lossResult','drawResult','sinking'].includes(kind)||kind.startsWith('ultimate/'))return 5;
    if(kind.startsWith('cin/S')&&!/\/(?:contact|heal|end)$/.test(kind))return 4;
    if(important.has(kind)||['passive/sacrifice','passive/aid'].includes(kind)||kind.startsWith('cin/')&&!/\/(?:contact|heal|end)$/.test(kind))return 3;
    if(kind.startsWith('cin/'))return 2;
    if(kind.startsWith('read/'))return kind==='read/impact'?4:3;
    if(kind.startsWith('receive/'))return 2;
    if(background.has(kind)||kind.startsWith('guard/'))return 0;
    return battle?1:2;
  }
  const combat=new Set(['hit','shot','rifle','slash','fall','mine',...Object.keys(workGap)]);
  const root='./assets/audio/';
  let bank=null,failedAt=-Infinity,gesture=false,graph=null,phaseBank=null,emergencyBank=null;
  const MAX_VOICES=16,MAX_LAYERS=24,MAX_CUSTOM_BANKS=12;
  let played=0,dropped=0,stolen=0,errors=0,customPlayed=0,lastSpatial=null,resumePending=null,resumeAttempts=0;
  let manifest=null,manifestLoading=null,manifestFailedAt=-Infinity,watchedContext=null;const customBanks=new Map();
  const clamp=v=>Math.max(0,Math.min(1,v));
  const now=()=>performance.now()/1000;
  const volume=()=>clamp((globalThis.CORIUM_VIEW?.sfxVolume??100)/100);
  const allowed=()=>typeof globalThis.Howl==='function'&&!!globalThis.Howler&&!Howler.noAudio;
  // The listening point lies near the player's side of the projected screen.
  // Preserve stereo balance for numeric legacy calls and apply camera-relative
  // depth/distance attenuation only to actual world-positioned events.
  function depthMix(sp,kind,rank,density){
  if(!sp.world||rank>=3||!(kind.startsWith('weapon/')||kind.startsWith('guard/')||
    kind.startsWith('receive/')||kind==='step'||kind==='mineHit'))return;
  const distance=Math.min(1,sp.distance/1.45);
  const depth=distance*distance*(3-2*distance);
  const bed=kind==='step'||kind==='mineHit';
  sp.gain*=1-(bed?.32:.13)*depth*(.42+.58*density);
  sp.reflection=.085+.060*depth;
  sp.reflectedPan=-sp.pan*(.57-.27*depth);
}
/* battle-art 261–270 */
function roomResponse(kind,sp,density,tail,bank){
  if(!sp.world||!Number.isFinite(sp.distance)||!Number.isFinite(sp.pan))return;
  const arm=kind.startsWith('weapon/')||kind.startsWith('guard/');
  const hit=kind.startsWith('receive/'),command=kind.startsWith('ultimate/');
  if(!arm&&!hit&&!command&&!kind.startsWith('fall/')&&!kind.startsWith('return/')&&
    !kind.startsWith('cin/'))return;
  const depth=Math.min(1,sp.distance/1.55),load=Math.min(1,Math.max(0,density));
  if(tail){
    const width=hit?.84:command?.43:arm?.66:.78;
    tail.pan=sp.pan*(width-.17*depth);
    tail.level*=(1-.26*depth)*(1-load*(command?.14:.36));
    tail.delay+=Math.round((command?19:12)*depth);
  }
  // Very near, sparse engagements get a separate mechanical action or
  // material release. Never schedule distant or congested extra layers.
  if(!bank||depth>=.77||load>=.36)return;
  let sprite,rate,delay;
  switch(kind){
    case 'weapon/rifle':case 'weapon/scope':[sprite,rate,delay]=['bolt',1.21,126];break;
    case 'weapon/auto':case 'weapon/optic':[sprite,rate,delay]=['lock',1.35,144];break;
    case 'weapon/cannon':[sprite,rate,delay]=['bolt',.81,156];break;
    case 'weapon/hammer':[sprite,rate,delay]=['edge',.76,84];break;
    case 'weapon/bow':[sprite,rate,delay]=['gust',1.21,52];break;
    case 'receive/intercept':[sprite,rate,delay]=['lock',1.14,61];break;
    case 'ultimate/impact':[sprite,rate,delay]=['gust',.76,153];break;
    default:return;
  }
  return {howl:bank,sprite,speed:rate,delay:delay+Math.round(depth*17),
    level:(command?.098:.061)*(1-depth*.71)*(1-load),pan:sp.pan*.47,optional:true};
}
function laneMix(voices,at,sp,kind,rank){
  if(!sp.world||rank>=3||!(kind.startsWith('weapon/')||kind.startsWith('guard/')||
    kind==='step'||kind==='mineHit'))return;
  let competing=0;
  for(const voice of voices){
    if(!voice.sp?.world||!voice.battle)continue;
    const elapsed=at-voice.started;
    if(!(elapsed>=0&&elapsed<.27)||!voice.layers?.size)continue;
    const strength=voice.kind.startsWith('ultimate/')||voice.kind==='read/impact'?1:
      voice.kind.startsWith('receive/')?.74:voice.kind.startsWith('weapon/')?.58:0;
    const lane=Math.max(0,1-Math.abs(voice.sp.pan-sp.pan)*1.8);
    competing=Math.max(competing,strength*lane*(1-elapsed/.27));
  }
  if(!competing)return;
  sp.gain*=1-competing*(kind==='step'||kind==='mineHit'?.55:.28);
  if(sp.reflection!=null)sp.reflection*=1-.66*competing;
}
  function spatial(position,rank=1){
    if(typeof position==='number')return {pan:Math.max(-.7,Math.min(.7,Number.isFinite(position)?position:0)),distance:0,gain:1,world:false};
    const {x,y,width,height}=position||{};
    if(![x,y,width,height].every(Number.isFinite)||width<=0||height<=0)return {pan:0,distance:0,gain:1,world:false};
    const dx=(x-width*.5)/(width*.5),dy=(y-height*.78)/(height*.65);
    const distance=Math.min(2.5,Math.hypot(dx,dy));
    const gain=Math.max(rank>=4?.72:rank>=3?.58:.32,1/(1+.85*distance*distance));
    return {pan:Math.max(-.7,Math.min(.7,dx*.86)),distance,gain,world:true};
  }
  function cueKey(kind){
    return /^cin\/C09\/(union|black_comet|astra|monarch)\/(heavy|light)$/.test(kind)?'cin/C09/release':kind;
  }
  function validateManifest(data){
    if(data?.schema!==1||!data.assets||!data.cues||typeof data.assets!=='object'||typeof data.cues!=='object'||Array.isArray(data.assets)||Array.isArray(data.cues)||
       Object.keys(data.assets).length>512||Object.keys(data.cues).length>384)throw Error('Invalid sound manifest');
    const assets=Object.create(null),cues=Object.create(null);
    for(const [id,a] of Object.entries(data.assets)){
      if(!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id)||!a||!/^assets\/audio\/sfx\/[a-z0-9][a-z0-9_-]{0,95}\.(?:mp3|m4a|ogg|wav)$/.test(a.file)||
         !/^[a-f0-9]{64}$/.test(a.sha256)||typeof a.rightsRecord!=='string'||!a.rightsRecord.trim()||
         !Number.isFinite(a.duration)||a.duration<=0||a.duration>8)throw Error('Invalid sound asset: '+id);
      assets[id]=Object.freeze({...a});
    }
    for(const [key,slots] of Object.entries(data.cues)){
      if(!/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+){0,3}$/.test(key)||!slots||typeof slots!=='object'||Array.isArray(slots))throw Error('Invalid sound cue: '+key);
      const row=Object.create(null);
      for(const [slot,item] of Object.entries(slots)){
        if(!['main','tail','accent'].includes(slot)||!item||!assets[item.asset]||
          !Number.isFinite(item.gain)||item.gain<0||item.gain>1||!Number.isFinite(item.rate)||item.rate<.5||item.rate>2||
          !Number.isFinite(item.delayMs)||item.delayMs<0||item.delayMs>1500||slot==='main'&&item.delayMs!==0)throw Error('Invalid sound layer: '+key+'/'+slot);
        row[slot]=Object.freeze({...item});
      }
      cues[key]=Object.freeze(row);
    }
    return Object.freeze({assets:Object.freeze(assets),cues:Object.freeze(cues)});
  }
  function loadManifest(){
    if(manifest||manifestLoading||typeof fetch!=='function'||now()-manifestFailedAt<30)return manifestLoading;
    manifestLoading=fetch(root+'sfx-manifest.json',{cache:'no-cache'}).then(r=>{
      if(!r.ok)throw Error('SFX manifest unavailable');return r.json();
    }).then(data=>{
      manifest=validateManifest(data);
      // Decode the two short switches before the first live phase change.
      for(const name of ['phaseUp','phaseDown','deposit','docking']){
        const item=manifest.cues[name]?.main;
        if(item)customSource(item.asset);
      }
      const strike=manifest.cues['read/impact']?.accent;
      if(strike)customSource(strike.asset);
      return manifest;
    })
      .catch(error=>{manifestFailedAt=now();console.warn('[CORIUM optional SFX]',error);return null}).finally(()=>{manifestLoading=null});
    return manifestLoading;
  }
  function customSource(id){
    const asset=manifest?.assets[id];if(!asset)return null;
    let row=customBanks.get(id);
    if(row){
      row.last=now();
      if(row.howl)return row.howl.state()==='loaded'?row.howl:null;
      if(now()-(row.failedAt??now())<30)return null;
      customBanks.delete(id);
    }
    if(customBanks.size>=MAX_CUSTOM_BANKS){
      const busy=new Set([...active].flatMap(v=>[...v.layers].map(l=>l.howl)));
      const victims=[...customBanks].filter(([,v])=>!busy.has(v.howl)).sort((a,b)=>a[1].last-b[1].last);
      if(!victims.length)return null;
      const [key,old]=victims[0];customBanks.delete(key);old.howl?.unload();
    }
    row={last:now(),howl:null};customBanks.set(id,row);
    const howl=new Howl({src:['./'+asset.file],volume:0,preload:true,pool:2,
      onloaderror:()=>{if(customBanks.get(id)===row){row.howl=null;row.failedAt=now();howl.unload();errors++}},
      onplayerror:soundId=>{errors++;finishLayer(howl,soundId)}});
    row.howl=howl;
    return howl.state()==='loaded'?howl:null;
  }
  function customLayer(kind,slot){
    const item=manifest?.cues[kind]?.[slot]||manifest?.cues[cueKey(kind)]?.[slot];
    if(!item)return null;
    const howl=customSource(item.asset);
    return howl?{howl,sprite:undefined,speed:item.rate,level:item.gain,delay:item.delayMs,custom:true}:null;
  }
  function layerCount(){return [...active].reduce((sum,v)=>sum+v.layers.size,0)}
  function duckFor(kind,rank){
    if(warning(kind))return volume()>0?(rank===6?[.46,520]:[.72,320]):null;
    if(kind==='read/impact')return volume()>0?[.72,205]:null;
    if(kind.startsWith('ultimate/'))return [.30,900];
    if(rank>=4&&kind.startsWith('cin/'))return [kind.endsWith('/cast')?.62:.40,kind.endsWith('/cast')?300:750];
    if(['win','lossResult','drawResult','sinking'].includes(kind))return [.42,780];
    if(kind==='deposit')return [.78,260];
    if(kind==='deploy')return [.64,440];
    if(rank===3&&/\/(?:release|impact)$/.test(kind))return [.75,280];
    return null;
  }
  // The library owns the context and every voice. Only its documented master
  // output is reconnected for the game-wide limiter.
  function mixer(){
    if(!allowed())return null;
    const ctx=Howler.ctx,master=Howler.masterGain;
    if(!ctx||!master||!Howler.usingWebAudio)return null;
    if(graph?.ctx===ctx&&graph.master===master)return graph;
    try{
      const limiter=ctx.createDynamicsCompressor(),music=ctx.createGain(),bass=ctx.createBiquadFilter();
      limiter.threshold.value=-16;limiter.ratio.value=6;
      bass.type='lowshelf';bass.frequency.value=125;bass.gain.value=0;
      music.gain.value=1;music.connect(bass);bass.connect(master);
      limiter.connect(ctx.destination);
      master.disconnect();master.connect(limiter);
      graph={ctx,master,music,bass,limiter,routed:new WeakSet()};return graph;
    }catch(error){try{master.disconnect();master.connect(ctx.destination)}catch{}console.warn('[CORIUM audio mixer]',error);return null}
  }
  // A tiny version-pinned adapter for WebAudio BGM channel EQ. If a future
  // Howler build changes its internal gain node, ordinary playback still works.
  function routeMusic(howl,id){
    const m=mixer();
    if(!m||!howl?._webAudio)return false;
    try{
      const node=howl._soundById?.(id)?._node;
      if(!node?.gain||typeof node.connect!=='function')return false;
      if(!m.routed.has(node)){
        node.disconnect();node.connect(m.music);m.routed.add(node);
      }
      return true;
    }catch(error){try{const node=howl._soundById?.(id)?._node;node?.disconnect();node?.connect(m.master)}catch{}console.warn('[CORIUM audio EQ bypass]',error);return false}
  }
  function musicPhase(phase){
    const m=mixer();
    if(m)m.bass.gain.setTargetAtTime(phase==='command'?-2.1:phase==='action'?2.0:0,m.ctx.currentTime,.18);
  }
  const spriteTable={};
  for(const [name,value] of Object.entries(sampleIndex)){
    const rows=Array.isArray(value[0])?value:[value];
    rows.forEach(([offset,length],i)=>{spriteTable[name+'/'+i]=[offset*1000,length*1000]});
  }
  function makeBank(){
    if(!allowed()||bank||now()-failedAt<30)return bank;
    const howl=new Howl({src:[root+'corium-cues.mp3'],format:['mp3'],sprite:spriteTable,volume:0,pool:16,
      preload:true,onloaderror:()=>{if(bank===howl){bank=null;failedAt=now();errors++;howl.unload()}},
      onplayerror:id=>{errors++;finishLayer(howl,id)}
    });
    bank=howl;return bank;
  }
  // Preserve the authored oscillator note fallback, but bake it into PCM data
  // and play it through Howler, never directly through AudioBufferSourceNode.
  // These are short, first-party procedural cues, not third-party audio.
  function synthBank(names){
    const rate=22050,gap=Math.round(rate*.045),recipes=[],sprites={};
    let length=0;
    for(const name of names){
      const recipe=notes[name]||notes.select;
      const duration=Math.max(.13,...recipe.map(([,,len,delay=0])=>len+delay))+.025;
      const n=Math.ceil(duration*rate);recipes.push({recipe,start:length,n,name});
      sprites[name]=[length/rate*1000,n/rate*1000];length+=n+gap;
    }
    const bytes=new Uint8Array(44+length*2),view=new DataView(bytes.buffer);
    const ascii=(at,value)=>{for(let i=0;i<value.length;i++)bytes[at+i]=value.charCodeAt(i)};
    ascii(0,'RIFF');view.setUint32(4,bytes.length-8,true);ascii(8,'WAVE');ascii(12,'fmt ');
    view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);
    view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);ascii(36,'data');view.setUint32(40,length*2,true);
    for(const {recipe,start,n,name} of recipes){
      const samples=new Float32Array(n);
      for(const [from,to,len,delay=0] of recipe){
        const offset=Math.round(delay*rate),count=Math.min(n-offset,Math.ceil(len*rate));let phi=0;
        for(let k=0;k<count;k++){
          const t=k/rate,u=Math.min(1,t/len),freq=from*Math.pow(to/from,u);
          phi+=2*Math.PI*freq/rate;
          const envelope=name==='finale/horn'?.20*Math.sin(Math.PI*u)**1.4:
            Math.min(1,t/.005)*Math.pow(Math.max(0,1-u),1.7);
          const wave=name==='coin'||name==='win'||name==='fall'?Math.sin(phi):2/Math.PI*Math.asin(Math.sin(phi));
          samples[offset+k]+=wave*envelope*.21;
        }
      }
      for(let k=0;k<n;k++)view.setInt16(44+(start+k)*2,Math.round(Math.max(-1,Math.min(1,samples[k]))*32767),true);
    }
    let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    const howl=new Howl({src:['data:audio/wav;base64,'+btoa(binary)],format:['wav'],sprite:sprites,volume:0,preload:true,pool:4,
      onplayerror:id=>{errors++;finishLayer(howl,id)}});return howl;
  }
  function prepare(){
    if(!allowed()||mute)return;
    try{makeBank();prepareField();if(!phaseBank)phaseBank=synthBank(['phaseUp','phaseDown','finale/horn']);loadManifest()}catch{errors++}
  }
  function contextChanged(){
    const ctx=watchedContext;if(!ctx||ctx!==Howler.ctx)return;
    if(ctx.state==='interrupted'){
      silence();FieldMusic.interrupt();
      if(!audioUnavailable())resume().then(ok=>{if(ok&&!audioUnavailable())FieldMusic.recover()});
    }else if(ctx.state==='running'&&!audioUnavailable())FieldMusic.recover();
  }
  function watchContext(){
    const ctx=globalThis.Howler?.ctx;
    if(!ctx||ctx===watchedContext)return;
    watchedContext?.removeEventListener?.('statechange',contextChanged);
    watchedContext=ctx;ctx.addEventListener?.('statechange',contextChanged);
  }
  function resume(){
    if(!gesture||!allowed()||audioUnavailable())return Promise.resolve(false);
    const ctx=Howler.ctx;
    if(!ctx||ctx.state==='running')return Promise.resolve(true);
    if(resumePending)return resumePending;
    resumeAttempts++;
    try{
      let deadline;
      const attempt=Promise.resolve(ctx.resume()).then(()=>ctx.state==='running',()=>false);
      const task=Promise.race([attempt,new Promise(resolve=>{deadline=setTimeout(()=>resolve(false),1200)})]);
      resumePending=task;task.finally(()=>{clearTimeout(deadline);if(resumePending===task)resumePending=null});return task;
    }catch{errors++;return Promise.resolve(false)}
  }
  function unlock(){
    if(!allowed())return Promise.resolve(false);
    gesture=true;
    try{
      Howler.volume(.70);
      prepare();
      mixer();watchContext();
      // Howler installs its own mobile unlock and resumes on play. Resuming its
      // existing context here also covers interruption recovery on Safari.
      return resume();
    }catch(error){errors++;return Promise.resolve(false)}
  }
  function sampleName(name,kind,rotate=true){
    const rows=sampleIndex[name];if(!rows)return null;
    if(!Array.isArray(rows[0]))return name+'/0';
    const take=rotate?(variation.get(kind)||0)%rows.length:0;
    if(rotate)variation.set(kind,(take+1)%rows.length);
    return name+'/'+take;
  }
  function finishLayer(howl,id){
    for(const voice of active)for(const layer of voice.layers){
      if(layer.howl===howl&&layer.id===id){layer.done();return}
    }
  }
  // Public lead-ins predict a short pocket of space in the effects mix.
  // The actual arrival takes over even when a fixed step or a frame slips.
  // Never attenuate the user interface, captain audio or the music bus here.
  const approaches={
    'ultimate/union':['impact',2],'ultimate/flyby':['impact',.85],
    'ultimate/black_comet':['crush',.40],'ultimate/astra':['gate',.60],
    'ultimate/monarch':['lock',.50]
  };
  const dips=new Map();
  let mixFrame=null,pressure=0;
function combatDensity(voices,at){
  let recent=0,layers=0;
  for(const voice of voices){
    if(!voice.battle)continue;
    layers+=Math.max(1,voice.layers.size);
    recent+=Math.max(0,1-(at-voice.started)/.45);
  }
  return Math.max(0,Math.min(1,(layers+recent-6)/12));
}
function crowdGain(voice,density){
  if(!voice.battle||voice.rank>=3||!density)return 1;
  const depth=voice.kind.startsWith('weapon/')?.29:
    voice.kind.startsWith('receive/')?(voice.rank===1?.54:.14):
    voice.rank===0?.64:voice.rank===1?.42:.30;
  return 1-depth*density;
}
  let alarmPressure=0,density=0,lastMixAt=0;
  function gainFor(voice){
    if(warning(voice.kind))return 1;
    const gain=programGain(voice)*crowdGain(voice,density);
    if(!alarmPressure||!voice.battle||phaseSwitch(voice.kind))return gain;
    const depth=voice.kind.startsWith('ultimate/')?.29:voice.rank>=4?.10:voice.rank>=2?.38:.71;
    return gain*(1-depth*alarmPressure);
  }
  function programGain(voice){
    if(!voice.battle||voice.rank>=5||phaseSwitch(voice.kind))return 1;
    if(voice.kind.startsWith('finish/')||voice.kind.startsWith('settle/'))return 1-.26*pressure;
    if(voice.kind==='read/impact')return 1;
    if(voice.rank>=3)return 1-.33*pressure;
    return 1-(voice.rank===0?.81:.70)*pressure;
  }
  function mixTick(){
    mixFrame=null;
    if(mute||audioUnavailable()){silence();return}
    const at=now();
    let peak=0,alarm=0;
    for(const [tag,when] of dips){
      const t=at-when;
      if(tag==='breach'||tag==='near'){
        if(t>=.83){dips.delete(tag);continue}
        const k=clamp(1-(t-.245)/.585);
        alarm=Math.max(alarm,(tag==='breach'?1:.64)*k*k*(3-2*k));
        continue;
      }
      if(t>=.61){dips.delete(tag);continue}
      const k=clamp(t<0?(t+.33)/.25:1-(t-.105)/.505);
      peak=Math.max(peak,k*k*(3-2*k));
    }
    const target=combatDensity(active,at);
    const level=target>density?target:Math.max(target,density-2.1*Math.max(0,at-lastMixAt));
    lastMixAt=at;
    if(pressure!==peak||alarmPressure!==alarm||density!==level){
      density=level;
      if(alarmPressure!==alarm){
        alarmPressure=alarm;
        FieldAmbience.refreshLevels();
      }
      pressure=peak;
      for(const v of active){
        const gain=gainFor(v);
        if(gain===v.gain)continue;
        v.gain=gain;
        for(const l of v.layers)l.howl.volume(clamp(l.level*volume()*gain),l.id);
      }
    }
    if(dips.size||density>0)mixFrame=requestAnimationFrame(mixTick);
  }
  function focusSound(kind,at){
    const lead=approaches[kind],tag=lead?.[0]??kind.slice(9);
    if(!['impact','crush','gate','lock'].includes(tag))return;
    dips.set(tag,at+(lead?.[1]||0));
    if(mixFrame!==null)cancelAnimationFrame(mixFrame);
    mixTick();
  }
  function silence(){
    if(mixFrame!==null)cancelAnimationFrame(mixFrame);
    mixFrame=null;pressure=density=0;dips.clear();
    if(alarmPressure){alarmPressure=0;FieldAmbience.refreshLevels()}
    for(const voice of [...active])voice.stop();
    last.clear();lastStep=null;lastFire=lastFar=-Infinity;
  }
function weight303(fresh,kind,unit,clock,gear){
  if(!fresh||kind!=='receive/hit'||!gear)return fresh;
  const hit=unit?.impact;
  if(!hit||!(clock>=hit.at&&clock-hit.at<=.18)||hit.result!=='hit'||!hit.weaponId||!(hit.loss>0))return fresh;
  const type=gear.type(hit.weaponId);
  const take=(hit.take??0)%4;
  const pitch=[1,.957,1.031,.981][take]??1;
  function tune(sprite,speed,level){return {...fresh,sprite,speed:pitch*speed,level}}
  switch(type){
    case 'hammer':case 'shield':case 'cannon':return tune('smash',.88,.33);
    case 'blade':case 'spear':case 'hook':case 'twin':return tune('edge',1.09,.30);
    case 'coil':case 'vine':case 'living':case 'field':return tune('bark',1.22,.29);
    case 'scope':case 'aim':return tune('heavy',1.14,.33);
    case 'fist':case 'baton':case 'tool':return tune('body',.79,.31);
    default:return tune('body',1.07,.26);
  }
}
  function play(kind,position=0,actor=null){
    if(typeof kind!=='string'||mute||!gesture||!allowed()||audioUnavailable())return false;
    if(kind.startsWith('cin/P'))combatArt.prepare(kind);
    const at=now(),fallback=kind.startsWith('ultimate/')?['fall',.66,.95]:null,mix=movementMix[kind]||fallback,battle=combat.has(kind)||!!mix||kind.startsWith('ultimate/'),work=Object.hasOwn(workGap,kind)&&!kind.startsWith('cin/')&&!kind.startsWith('receive/')&&!['passive/sacrifice','passive/aid'].includes(kind);
    const squadHit=combatArt.backgroundHit(kind,actor);
    const rank=squadHit?1:priority(kind,battle),sp=spatial(position,rank);
    if(squadHit)sp.gain*=.65;
    const inMatch=document.getElementById('main')?.classList.contains?.('hide');
    if(battle&&inMatch&&typeof state!=='undefined'&&state?.pause)return false;
    if(globalThis.Howler?.ctx?.state==='interrupted')return false;
    // Give two distant fights a lane each. Central or unpositioned cues
    // occupy both lanes. Keep each cue's own gap, priority and layer budget.
    const keys=squadHit?['crew-reaction/'+(sp.pan<0?'L':'R')]:kind==='read/impact'||kind==='read/relock'||kind.startsWith('receive/')||kind.startsWith('weapon/')||kind.startsWith('guard/')
      ?sp.pan<=-.16?[kind+'/L']:sp.pan>=.16?[kind+'/R']:[kind+'/L',kind+'/R']
      :[kind];
    // One continuous runner may exceed the crowd cadence. Coalesce duplicate
    // contacts, other walkers, and foremen under the ordinary 260 ms gate.
    const walking=kind==='step'&&actor?.deployment!=null;
    const nextStep=walking&&actor.locomotion?.entry&&actor.deployment===lastStep?.deployment&&actor.stepAt>lastStep.at;
    const gap=squadHit?.115:workGap[kind]??(kind==='step'?(nextStep?.09:.26):kind.startsWith('guard')?.11:kind==='contact'?.1:kind==='rifle'?.065:.045);
    if(battle&&keys.some(key=>at-(last.get(key)??-Infinity)<gap)){dropped++;return false}
    const field=fieldBank?.state()==='loaded'?treadSurface(kind,fieldRecipe(kind,actor),actor):null;
    if(kind.startsWith('field/')&&!field)return false;
    let source=field?fieldBank:makeBank(),clip=field?fieldSprite(field[0]):sampleName(mix?.[0]||kind,kind);
    if(!clip){
      if(phaseSwitch(kind)||kind==='finale/horn'){
        source=phaseBank;clip=kind;
      }else{
        if(!emergencyBank)emergencyBank=synthBank(Object.keys(notes));
        source=emergencyBank;clip=Object.hasOwn(notes,kind)?kind:'select';
      }
    }else if(!source||source.state()!=='loaded'){
      // Do not replay a burst of stale combat audio after the bank finishes loading.
      // A decoded fallback is used only if already ready.
      if(!source&&now()-failedAt<30){
        if(!emergencyBank)emergencyBank=synthBank(Object.keys(notes));
        source=emergencyBank;clip=Object.hasOwn(notes,kind)?kind:Object.hasOwn(notes,mix?.[0])?mix[0]:'select';
      }
    }
    const override=customLayer(kind,'main');
    const fresh=!override&&engagementBank?.state()==='loaded'?weight303(pickEngagement(kind),kind,actor,typeof state!=='undefined'?state?.elapsed:null,typeof EliteWeapons!=='undefined'?EliteWeapons:null):null;
    if(!override&&!fresh&&(!source||source.state()!=='loaded')){dropped++;return false}
    if(work&&[...active].filter(v=>v.work).length>=4){
      const oldest=kind==='deposit'&&[...active].find(v=>v.work&&v.kind!=='deposit');
      if(!oldest){dropped++;return false}oldest.stop();stolen++;
    }
    if(rank===0&&[...active].filter(v=>v.rank===0).length>=6){dropped++;return false}
    if(active.size>=MAX_VOICES){
      let victim;
      for(const v of active)if(v.rank<=rank&&(!victim||v.rank<victim.rank))victim=v;
      if(!victim||rank===0){dropped++;return false}victim.stop();stolen++;
    }
    for(const key of keys){
      last.set(key,at);
      if(kind==='read/impact')last.set(key.replace('read/impact','receive/predicted'),at);
    }
    if(kind==='step')lastStep=walking?{deployment:actor.deployment,at:actor.stepAt}:null;
    if(!override&&battle&&inMatch&&!globalThis.CORIUM_SKILL_PREVIEW)depthMix(sp,kind,rank,density);
    if(!override&&battle&&inMatch&&!globalThis.CORIUM_SKILL_PREVIEW)laneMix(active,at,sp,kind,rank);
    const naturalMix=battle&&inMatch&&!globalThis.CORIUM_SKILL_PREVIEW&&
      !override&&!manifest?.cues[kind]&&!manifest?.cues[cueKey(kind)];
    if(naturalMix)sp.gain*=battlefield.headroom(kind,rank,at);
    lastSpatial={kind,...sp};
    const voice={battle,work,kind,rank,sp,started:at,layers:new Set(),timers:new Set(),pending:0,stop(){
      if(!active.delete(voice))return;
      for(const timer of voice.timers)clearTimeout(timer);
      voice.timers.clear();
      for(const layer of [...voice.layers]){
        layer.howl.off('end',layer.done,layer.id);
        layer.howl.off('playerror',layer.done,layer.id);
        layer.howl.stop(layer.id);
      }
      voice.layers.clear();voice.pending=0;
    }};
    if(kind.startsWith('ultimate/'))focusSound(kind,at);
    if(kind==='read/impact'){
      dips.set('precision',at-.21);
      if(mixFrame!==null)cancelAnimationFrame(mixFrame);
      mixTick();
    }
    if(warning(kind)&&volume()>0){
      dips.set(rank===6?'breach':'near',at);
      if(mixFrame!==null)cancelAnimationFrame(mixFrame);
      mixTick();
    }
    voice.gain=gainFor(voice);
    active.add(voice);
    if(battle&&inMatch&&active.size>=4&&mixFrame===null)mixFrame=requestAnimationFrame(mixTick);
    function doneIfIdle(){if(!voice.layers.size&&!voice.pending)voice.stop()}
    function layer(howl,sprite,speed,level,custom=false,pan=sp.pan){
      if(!active.has(voice)||mute||audioUnavailable()||howl.state()!=='loaded'){doneIfIdle();return}
      if(layerCount()>=MAX_LAYERS){
        let victim;for(const v of active)if(v!==voice&&v.rank<rank&&v.layers.size&&(!victim||v.rank<victim.rank))victim=v;
        if(!victim){dropped++;doneIfIdle();return}victim.stop();stolen++;
      }
      const id=howl.play(sprite);
      if(typeof id!=='number'){errors++;doneIfIdle();return}
      const record={howl,id,level:level*sp.gain,done:()=>{
        howl.off('end',record.done,id);howl.off('playerror',record.done,id);voice.layers.delete(record);doneIfIdle();
      }};
      voice.layers.add(record);
      howl.once('end',record.done,id);howl.once('playerror',record.done,id);
      if(!custom&&kind.startsWith('receive/')&&actor?.id){
        const contacts=globalThis.CoriumContact400?.get(actor);
        if(contacts?.length>1&&contacts.at(-1).at-contacts.at(-2).at<.16) speed*=.91;
      }
      howl.rate(speed,id);howl.volume(clamp(record.level*volume()*voice.gain),id);
      howl.stereo?.(howl===engagementBank&&sprite.startsWith('far')?(sp.reflectedPan??sp.pan):pan,id);
      played++;if(custom)customPlayed++;
    }
    const tail=field?(field[3]?field.slice(3):null):source===bank?tails[kind]:null,warm=[];
    const schedule=(slot,fallbackLayer)=>{
      const item=manifest?.cues[kind]?.[slot]||manifest?.cues[cueKey(kind)]?.[slot];
      if(!item&&!fallbackLayer)return;
      // Warm an override now; only play it if ready at the actual scheduled cue.
      if(item)warm.push(item.asset);
      const delay=item?item.delayMs+(kind==='read/impact'?travel:0):fallbackLayer.delay;
      voice.pending++;
      const timer=setTimeout(()=>{
        voice.timers.delete(timer);voice.pending--;
        if(!active.has(voice))return;
        const next=customLayer(kind,slot)||fallbackLayer;
        if(mute||audioUnavailable()||typeof state!=='undefined'&&state?.pause||
          (now()-at)*1000>delay+140){doneIfIdle();return}
        if(slot!=='arrival'&&next&&!next.custom&&
           (kind.startsWith('weapon/')||kind.startsWith('guard/')||kind.startsWith('receive/')||kind.startsWith('cin/P'))&&
           (layerCount()>=MAX_LAYERS-6||density>.68&&rank<3)){
          doneIfIdle();return;
        }
        if(next?.optional&&(density>=.36||alarmPressure>0||layerCount()>=MAX_LAYERS-8||
          typeof state!=='undefined'&&state?.pause)){doneIfIdle();return}
        if(next)layer(next.howl,next.sprite,next.speed,next.level,next.custom,next.pan);
        doneIfIdle();
      },delay);
      voice.timers.add(timer);
    };
    const dryTail=tail?{howl:source,sprite:field?fieldSprite(tail[0]):sampleName(tail[0],kind,false),speed:tail[1],level:tail[2],delay:tail[3]*1000}:null;
    const roomTail=naturalMix?battlefield.profile(kind,actor,sp,fresh,dryTail):dryTail;
    const nearAction=!override&&battle&&inMatch&&!globalThis.CORIUM_SKILL_PREVIEW&&
      !manifest?.cues[kind]&&!manifest?.cues[cueKey(kind)]
      ?roomResponse(kind,sp,density,roomTail,
        alarmPressure===0&&volume()>0&&layerCount()<MAX_LAYERS-8&&engagementBank?.state()==='loaded'?engagementBank:null)
      :null;
    const roomAccent=naturalMix?battlefield.response(kind,sp,nearAction):nearAction;
    const travel=!override&&(kind.startsWith('receive/')||kind==='read/impact')
      ?combatArt.arrival(actor):0;
    if(roomTail)roomTail.delay+=travel;
    schedule('tail',roomTail);
    if(roomAccent)roomAccent.delay+=travel;
    schedule('accent',field&&kind==='read/impact'
      ?{howl:source,sprite:fieldSprite('latch'),speed:1.04,level:.23,delay:12+travel}:roomAccent);
    if(override)layer(override.howl,override.sprite,override.speed,override.level,true);
    else if(travel){
      // Use the same voice, timer ownership, spatial gain and voice budget
      // as immediate attacks. Mute and lifecycle cancellation stop it too.
      const body=fresh?{howl:engagementBank,sprite:fresh.sprite,speed:fresh.speed,level:fresh.level}:
        {howl:source,sprite:clip,speed:field?.[1]??mix?.[1]??1,level:field?.[2]??mix?.[2]??.7};
      schedule('arrival',{...body,delay:travel});
    }
    else if(fresh){
      layer(engagementBank,fresh.sprite,fresh.speed,fresh.level);
      if(voice.layers.size){
        engagementPlayed++;
        if(fresh.weapon&&inMatch&&typeof state!=='undefined'&&state?.phase==='action'&&!globalThis.CORIUM_SKILL_PREVIEW){
          // The far lane is a short reflection of a busy exchange. Own it
          // under this voice so pause, focus changes and silence stop it.
          if(at-lastFire<=.72&&at-lastFar>=2.42&&density<.33&&layerCount()<MAX_LAYERS-10){
            layer(engagementBank,'far'+farPlayed%3,1,(sp.reflection??.134)*[.86,.41,1][farPlayed%3]);
            lastFar=at;farPlayed++;
          }
          lastFire=at;
        }
      }
    }
    else if(field)layer(source,clip,field[1],field[2]);
    else layer(source,clip,source===bank?(mix?.[1]||1):1,source===bank?(mix?.[2]??.85):.7);
    if(active.has(voice))for(const id of warm)customSource(id);
    doneIfIdle();
    const duck=duckFor(kind,rank);if(duck&&active.has(voice))FieldMusic.duck(...duck);
    return active.has(voice);
  }
  function setLevels(){
    for(const voice of active)for(const layer of voice.layers)layer.howl.volume(clamp(layer.level*volume()*voice.gain),layer.id);
    FieldMusic.refreshLevels();FieldAmbience.refreshLevels();
  }
  function status(){return {engine:'howler',version:'2.2.4',alarm:alarmPressure,density,available:allowed(),webAudio:!!globalThis.Howler?.usingWebAudio,focus:pressure,
    context:globalThis.Howler?.ctx?.state||null,bank:bank?.state()||'unloaded',fieldBank:fieldBank?.state()||'unloaded',engagementBank:engagementBank?.state()||'unloaded',engagementPlayed,farPlayed,
    activeVoices:active.size,activeLayers:layerCount(),played,dropped,stolen,errors,limiter:!!graph,customPlayed,customBanks:customBanks.size,manifestReady:!!manifest,overrides:Object.keys(manifest?.cues||{}).length,lastSpatial,resumeAttempts,voiceBudget:MAX_VOICES,layerBudget:MAX_LAYERS}}
  function stopAlarms(){
    for(const v of active)if(warning(v.kind))v.stop();
    if(dips.has('near')||dips.has('breach')){
      dips.delete('near');dips.delete('breach');
      if(mixFrame!==null)cancelAnimationFrame(mixFrame);
      mixTick();
    }
  }
  return {prepare,unlock,resume,play,silence,stopAlarms,alarmLevel:()=>alarmPressure,routeMusic,musicPhase,setLevels,status,spatial,validateManifest,loadManifest};
})();
// Regional diegetic ambience is an independent game-sound channel, not music.
// Local, pre-rendered original PCM loops need no synthesis on the battle thread.
const FieldAmbience=(()=>{
  const profiles=Object.freeze({
    'violet-tide':{file:'coastal-docks.wav',gain:.30},
    'oxide-freight':{file:'ferric-quarry.wav',gain:.27},
    'sapwood-echo':{file:'sapwood-grove.wav',gain:.30},
    'core-watcher':{file:'core-basin.wav',gain:.27}
  });
  let row=null,authorized=false,phase=null,errors=0;
  const allowed=()=>typeof globalThis.Howl==='function'&&!!globalThis.Howler&&!Howler.noAudio;
  const muted=()=>typeof mute!=='undefined'&&!!mute;
  const gameVolume=()=>Math.max(0,Math.min(1,(globalThis.CORIUM_VIEW?.sfxVolume??100)/100));
  const match=()=>document.getElementById('main')?.classList.contains?.('hide')&&typeof state!=='undefined'?state:null;
  const blocked=()=>audioUnavailable()||!!match()?.pause||globalThis.Howler?.ctx?.state==='interrupted'||muted();
  const wanted=()=>{const s=match();return s&&s.winner==null&&['command','action'].includes(s.phase)?sectorFor(s.stageId??stage)?.music:null};
  const target=()=>phase==='action'?.72:1;
  function air(r){return r.profile.gain*gameVolume()*r.weight*(r.gust??1)*(1-.58*FieldSound.alarmLevel())}
  function weather(time,power,pan){
    const r=row;
    if(!r||r.exiting||r.id==null||blocked()||!r.howl?.playing(r.id))return;
    if(r.lastAir<=time&&time-r.lastAir<.12)return;
    r.lastAir=time;
    r.gust=.90+.21*power;
    r.howl.stereo?.(Math.max(-.18,Math.min(.18,pan*power*.17)),r.id);
    gain(r);
  }
  function gain(r){if(r?.id!=null&&r.howl)r.howl.volume(Math.max(0,Math.min(1,air(r))),r.id)}
  function refreshLevels(){if(row)gain(row)}
  function cancel(r){if(r.frame)cancelAnimationFrame(r.frame);r.frame=0;r.target=null}
  function release(r=row){
    if(!r)return;if(row===r)row=null;cancel(r);r.howl?.unload();r.howl=null;r.id=null;r.pending=false;
  }
  function fade(r,to,ms){
    if(row!==r||!r.howl)return;
    if(r.target===to&&(r.frame||Math.abs(r.weight-to)<.001))return;
    cancel(r);r.target=to;const from=r.weight,start=performance.now();
    const animate=at=>{
      if(row!==r||!r.howl)return;
      const t=Math.max(0,Math.min(1,(at-start)/ms));r.weight=from+(to-from)*t;gain(r);
      if(t<1)r.frame=requestAnimationFrame(animate);
      else{r.frame=0;if(r.exiting&&to===0)release(r)}
    };animate(start);
  }
  function suspend(){
    if(!row)return;
    cancel(row);row.weight=0;gain(row);
    if(row.id!=null)row.howl?.pause(row.id);
    row.pending=false;
    if(row.exiting)release(row);
  }
  function fail(r){
    if(row!==r)return;
    errors++;cancel(r);r.howl?.unload();r.howl=null;r.id=null;r.pending=false;r.failedAt=performance.now();
  }
  function create(scene){
    const r={scene,profile:profiles[scene],howl:null,id:null,weight:0,target:null,frame:0,pending:false,blocked:false,exiting:false,failedAt:null};
    row=r;
    try{
      r.howl=new Howl({src:['./assets/audio/ambience/'+r.profile.file],format:['wav'],loop:true,volume:0,pool:1,preload:true,
        onload:()=>{if(row===r)ensure(r)},
        onplay:id=>{
          if(row!==r||!r.howl)return;
          r.id=id;r.pending=false;
          if(blocked()||r.exiting||wanted()!==r.scene){r.howl.pause(id);return}
          gain(r);fade(r,target(),650);
        },
        onloaderror:()=>fail(r),
        onplayerror:id=>{if(row!==r)return;r.pending=false;r.blocked=true;if(r.id==null)r.id=id;errors++},
        onunlock:()=>{if(row===r){r.blocked=false;ensure(r)}}
      });
    }catch{fail(r)}
    return r;
  }
  function ensure(r){
    if(row!==r||!r.howl||!authorized||blocked()||r.exiting||wanted()!==r.scene||r.pending||r.blocked||r.howl.state()!=='loaded')return;
    if(r.id!=null&&r.howl.playing(r.id)){fade(r,target(),320);return}
    r.pending=true;const id=r.id==null?r.howl.play():r.howl.play(r.id);
    if(typeof id==='number'){r.id=id;gain(r)}else r.pending=false;
  }
  function update(gesture=false){
    if(gesture)authorized=true;
    if(!allowed()){release();return}
    const scene=wanted(),s=match();phase=s?.phase||null;
    if(!scene||!profiles[scene]){
      if(row&&!row.exiting){
        if(blocked()||!row.howl||row.id==null||!row.howl.playing(row.id)||row.weight<=0)release();
        else{row.exiting=true;fade(row,0,450)}
      }
      return;
    }
    if(row&&row.scene!==scene)release();
    if(blocked()){suspend();return}
    if(!authorized)return;
    if(row?.failedAt!=null&&gesture&&performance.now()-row.failedAt>=15000)release();
    if(!row)create(scene);
    if(!row?.howl)return;
    row.exiting=false;if(gesture)row.blocked=false;
    ensure(row);refreshLevels();
  }
  function status(){return {channel:'game',scene:row?.scene||null,phase,authorized,playing:!!row?.howl&&row.id!=null&&row.howl.playing(row.id),id:row?.id??null,weight:row?.weight??0,volume:row?air(row):0,errors}}
  return {update,suspend,refreshLevels,status,weather};
})();

const FieldMusic=(()=>{
  const key='beta_corium_music_v17',fadeMs=1400;
  const themes={'first-light':'beyond-the-unknown','violet-tide':'violet-horizon','oxide-freight':'red-machinery',
    'sapwood-echo':'living-resonance','core-watcher':'beneath-the-core'};
  const slots=[];
  let enabled=true,wanted=null,phase=null,awake=false,authorized=false,fade=null,frame=0,duckFrame=0,duckUntil=0,duckFrom=1,duckWeight=1,phaseWeight=1,phaseFrame=0,phaseMatch=null,wasBlocked=false,tension=null,intensity=0,tensionFailure=null;
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  const level=()=>Math.max(0,Math.min(1,(globalThis.CORIUM_VIEW?.musicVolume??100)/100));
  const canAudio=()=>typeof globalThis.Howl==='function'&&!!globalThis.Howler&&!Howler.noAudio;
  const isCurrent=slot=>slots.includes(slot)&&!!slot.howl;
  function gain(slot,weight){
    slot.weight=weight;
    if(slot.howl&&slot.id!=null)slot.howl.volume(Math.max(0,Math.min(1,.76*level()*phaseWeight*duckWeight*weight)),slot.id);
  }
  function refreshLevels(){for(const slot of slots)gain(slot,slot.weight);tensionGain()}

  // Extend the existing seven-accent regional drum loop into the final
  // command windows. Only the percussion accelerates, in three steps.
  let finaleWeight=0,finaleAt=-1;
  const accenting=()=>phase==='action'||phase==='command'&&finaleWeight>0;
  function scoreFinale(scene,power){
    if(!enabled||!awake||!authorized||!canAudio()||scene!==phaseMatch)return;
    const time=performance.now(),dt=finaleAt<0?40:Math.min(100,time-finaleAt);
    if(scene.winner!=null){
      finaleWeight=0;finaleAt=-1;releaseTension();return;
    }
    if(dt<32||power===finaleWeight)return;
    finaleAt=time;
    const delta=power-finaleWeight;
    finaleWeight+=Math.sign(delta)*Math.min(Math.abs(delta),dt/(delta>0?650:890));
    if(!accenting()&&!phaseFrame){releaseTension();return}
    if(!tension&&finaleWeight>0)ensureTension(wanted);
    if(tension?.id==null)return;
    const tempo=1+.06*Math.floor(finaleWeight*3.999);
    if((tension.tempo??1)!==tempo){
      tension.tempo=tempo;tension.howl.rate(tempo,tension.id);
    }
    tensionGain();
  }
  function tensionGain(){
    if(tension?.id==null)return;
    const focus=globalThis.CoriumDirection?.frame(phaseMatch);
    // Let the low pulse build before a collision, clear the impact transient,
    // and bring it back under the decay. Never bypass music volume or ducking.
    const pressure=focus?(.77+.65*focus.heat+.19*focus.incoming)*(1-.62*(focus.decay??focus.peak))*(.53+.47*(focus.release??1)):1;
    tension.howl.volume(Math.min(1,level()*duckWeight*(.30*intensity*pressure+finaleWeight*(.32-.15*intensity))),tension.id);
  }
  let lastPressure=-Infinity;
  function followAction(scene,time){
    if(!tension||!enabled||!awake||scene!==phaseMatch||phase!=='action'||scene.pause)return;
    if(time>=lastPressure&&time-lastPressure<.03)return;
    lastPressure=time;tensionGain();
  }
  function releaseTension(){const old=tension;tension=null;old?.howl?.unload()}
  // A first-party non-metrical percussion/bass texture. Irregular accents avoid
  // imposing a second tempo or key on the user's original mixed-down music.
  function tensionSource(scene){
    const rate=16000,seconds=8,n=rate*seconds,bytes=new Uint8Array(44+n*2),v=new DataView(bytes.buffer);
    const ascii=(at,s)=>{for(let i=0;i<s.length;i++)bytes[at+i]=s.charCodeAt(i)};
    ascii(0,'RIFF');v.setUint32(4,bytes.length-8,true);ascii(8,'WAVE');ascii(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);ascii(36,'data');v.setUint32(40,n*2,true);
    const profile=({'violet-tide':[66,.26,.12],'oxide-freight':[77,.30,.26],'sapwood-echo':[54,.28,.08],'core-watcher':[45,.40,.16]})[scene]||[58,.27,.14];
    let seed=74431,low=0,slow=0;
    // Add the player's faction cadence to the existing sector percussion bus.
    const faction=phaseMatch?.teams?.[phaseMatch?.viewSide||0];
    const pulses=({union:[.24,.48,2.24,2.48,4.24,4.48,6.24,6.48],
      black_comet:[.19,.51,1.32,2.73,3.19,4.48,5.67,6.05,6.98],
      astra:[.42,1.73,3.06,4.43,5.72,7.08],
      monarch:[.22,1.22,1.72,2.22,4.22,5.22,5.72,6.22]})[faction]||[.24,1.32,2.77,3.58,5.04,6.21,7.04];
    for(let i=0;i<n;i++){
      const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;low+=.035*(noise-low);slow+=.006*(noise-slow);
      let sample=(low*.35+slow*.64)*(.65+.35*Math.sin(2*Math.PI*t/seconds)**2);
      for(let j=0;j<pulses.length;j++){
        const d=t-pulses[j];if(d<0||d>.85)continue;
        const env=Math.min(1,d/.012)*Math.exp(-d*(j%3===0?5.3:8));
        sample+=Math.sin(2*Math.PI*(profile[0]*d+22*(1-Math.exp(-12*d))/12))*env*profile[1]+(noise-low)*env*profile[2]*.25;
      }
      sample*=Math.min(1,t/.08,(seconds-t)/.08);
      v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,sample))*32767),true);
    }
    let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return 'data:audio/wav;base64,'+btoa(binary);
  }
  function ensureTension(scene){
    if(!awake||!authorized||!enabled||!accenting()||audioUnavailable()||tensionFailure===scene)return;
    if(tension?.scene!==scene){
      releaseTension();const row={scene,id:null,pending:false,howl:null};tension=row;
      const failed=()=>{if(tension===row){tensionFailure=scene;releaseTension()}};
      try{row.howl=new Howl({src:[tensionSource(scene)],format:['wav'],loop:true,volume:0,pool:1,preload:true,onload:()=>{if(tension===row)ensureTension(scene)},onplay:id=>{if(tension!==row)return;row.id=id;row.pending=false;if(!awake||!enabled||!accenting()){row.howl.pause(id);return}FieldSound.routeMusic(row.howl,id);tensionGain()},onloaderror:failed,onplayerror:failed})}catch{failed();return}
    }
    const row=tension;if(!row?.howl||row.pending||row.howl.state()!=='loaded'||row.id!=null&&row.howl.playing(row.id))return;
    row.pending=true;row.id=row.id==null?row.howl.play():row.howl.play(row.id);tensionGain();
  }
  function cancelFade(){if(frame)cancelAnimationFrame(frame);frame=0;fade=null}
  function phaseMix(mode){
    if(phaseFrame)cancelAnimationFrame(phaseFrame);phaseFrame=0;
    const from=phaseWeight,to=mode==='command'?.86:1,fromIntensity=intensity,toIntensity=mode==='action'?1:0,start=performance.now();
    FieldSound.musicPhase(mode);
    const animate=at=>{const t=Math.min(1,Math.max(0,(at-start)/(mode==='action'?440:520)));phaseWeight=from+(to-from)*t;intensity=fromIntensity+(toIntensity-fromIntensity)*t;refreshLevels();if(t<1&&awake)phaseFrame=requestAnimationFrame(animate);else{phaseFrame=0;if(!toIntensity&&!accenting())releaseTension()}};
    if(awake)animate(start);else{phaseWeight=to;intensity=toIntensity;if(!toIntensity&&!accenting())releaseTension()}
  }
  function release(slot){
    const index=slots.indexOf(slot);if(index>=0)slots.splice(index,1);
    const howl=slot.howl;slot.howl=null;slot.id=null;slot.pending=false;slot.revision++;
    if(howl)howl.unload();
  }
  function crossfade(to){
    if(!awake||wanted!==to.scene||!isCurrent(to)||fade?.to===to)return;
    if(to.weight===1&&!fade)return;
    cancelFade();
    const from=new Map(slots.map(slot=>[slot,slot.weight])),start=performance.now();
    fade={to};
    function animate(at){
      if(!awake||fade?.to!==to||!isCurrent(to)){frame=0;return}
      const t=Math.min(1,Math.max(0,(at-start)/fadeMs));
      for(const slot of slots)gain(slot,Math.sqrt((1-t)*(from.get(slot)||0)**2+t*Number(slot===to)));
      if(t<1){frame=requestAnimationFrame(animate);return}
      // Unload the outgoing track, not just pause it, to bound decoded music RAM.
      for(const slot of [...slots])if(slot!==to)release(slot);
      fade=null;frame=0;
    }
    animate(start);
  }
  function duck(target=.55,hold=550){
    if(!awake)return;
    const start=performance.now(),from=duckWeight;
    const continuing=duckFrame!==0&&start<duckUntil+280;
    duckFrom=Math.max(.20,Math.min(1,target,continuing?duckFrom:1));duckUntil=Math.max(continuing?duckUntil:0,start+hold);
    if(duckFrame)cancelAnimationFrame(duckFrame);
    function animate(at){
      if(!awake){duckFrame=0;return}
      if(at<start+60)duckWeight=from+(duckFrom-from)*Math.max(0,Math.min(1,(at-start)/60));
      else if(at<duckUntil)duckWeight=duckFrom;
      else duckWeight=duckFrom+(1-duckFrom)*Math.min(1,(at-duckUntil)/280);
      refreshLevels();
      if(duckWeight<.999||at<duckUntil)duckFrame=requestAnimationFrame(animate);
      else {duckWeight=1;duckFrame=0;refreshLevels()}
    }
    animate(start);
  }
  function play(slot){
    if(!awake||audioUnavailable()||wanted!==slot.scene||!authorized||!isCurrent(slot)||slot.pending||slot.blocked||slot.failed)return;
    if(slot.howl.state()!=='loaded')return;
    if(slot.id!=null&&slot.howl.playing(slot.id)){crossfade(slot);return}
    slot.pending=true;
    // A paused ID resumes at its saved seek; never allocate a duplicate loop.
    const id=slot.id==null?slot.howl.play():slot.howl.play(slot.id);
    if(typeof id==='number'){slot.id=id;gain(slot,slot.weight)}else slot.pending=false;
  }
  function load(slot,fallback=false){
    if(slot.howl)slot.howl.unload();
    slot.id=null;slot.pending=false;slot.blocked=false;slot.failed=false;slot.fallback=fallback;
    const revision=++slot.revision,valid=()=>isCurrent(slot)&&slot.revision===revision;
    // At most two decoded tracks are ever retained; Howler falls back to HTML5
    // when WebAudio is unavailable. A failed theme retries its original alias.
    slot.howl=new Howl({src:['./assets/audio/'+(fallback?slot.scene:themes[slot.scene]||slot.scene)+'.m4a'],
      format:['m4a'],loop:true,volume:0,pool:1,preload:true,
      onload:()=>{if(valid())play(slot)},
      onplay:id=>{
        if(!valid())return;
        slot.id=id;slot.pending=false;
        if(!awake||wanted!==slot.scene){slot.howl.pause(id);return}
        slot.eq=FieldSound.routeMusic(slot.howl,id);FieldSound.musicPhase(phase);gain(slot,slot.weight);crossfade(slot);
      },
      onplayerror:id=>{
        if(!valid())return;
        slot.pending=false;slot.blocked=true;
        if(slot.id==null)slot.id=id;
      },
      onloaderror:()=>{
        if(!valid())return;
        slot.pending=false;
        if(!slot.fallback&&wanted===slot.scene)load(slot,true);
        else {slot.failed=true;slot.howl.unload();slot.howl=null;slot.id=null}
      },
      onunlock:()=>{if(valid()&&awake&&wanted===slot.scene){slot.blocked=false;slot.pending=false;play(slot)}}
    });
  }
  function suspend(){
    finaleWeight=0;finaleAt=-1;awake=false;cancelFade();
    if(phaseFrame)cancelAnimationFrame(phaseFrame);phaseFrame=0;phaseWeight=phase==='command'?.86:1;intensity=phase==='action'?1:0;releaseTension();
    if(duckFrame)cancelAnimationFrame(duckFrame);duckFrame=0;duckUntil=0;duckWeight=1;duckFrom=1;
    for(const slot of slots){if(slot.id!=null)slot.howl?.pause(slot.id);slot.pending=false}
    refreshLevels();
  }
  function updateMusic(gesture=false){
    if(gesture)authorized=true;
    if(!canAudio())return;
    const inMatch=document.getElementById('main')?.classList.contains?.('hide');
    const match=inMatch&&typeof state!=='undefined'?state:null;
    if(!inMatch&&(document.getElementById('coriumBoot')||document.querySelector('.authScreen[open]'))){
      if(awake)suspend();
      return;
    }
    const blocked=audioUnavailable()||!!match?.pause||globalThis.Howler?.ctx?.state==='interrupted';
    if(blocked){if(!wasBlocked)FieldSound.silence();wasBlocked=true;suspend();return}
    const next=inMatch?sectorFor(match?.stageId??stage).music:'first-light',mode=match?.phase||null;
    const transition=!wasBlocked&&phaseMatch===match&&!!match&&['command','action'].includes(phase)&&['command','action'].includes(mode)&&phase!==mode;
    const changed=mode!==phase;
    if(match!==phaseMatch||match?.winner!=null){
      finaleWeight=0;finaleAt=-1;releaseTension();FieldSound.stopAlarms();
    }
    wasBlocked=false;phaseMatch=match;phase=mode;
    if(changed||next!==wanted)tensionFailure=null;
    if(transition&&typeof PhaseCue==='undefined')FieldSound.play(mode==='action'?'phaseUp':'phaseDown');
    if(!enabled){suspend();return}
    awake=true;
    if(next!==wanted&&fade)cancelFade();
    wanted=next;
    let slot=slots.find(s=>s.scene===next);
    if(slot?.failed){refreshLevels();return}
    if(!slot){
      if(slots.length>=2)release(slots.reduce((a,b)=>a.weight<=b.weight?a:b));
      slot={scene:next,weight:0,revision:0,id:null,howl:null};slots.push(slot);load(slot);
    }
    if(gesture)slot.blocked=false;
    if(changed||(!phaseFrame&&(Math.abs(phaseWeight-(mode==='command'?.86:1))>.001||Math.abs(intensity-Number(mode==='action'))>.001)))phaseMix(mode);
    if(mode==='action')ensureTension(next);
    if(transition)duck(mode==='action'?.63:.76,190);
    refreshLevels();play(slot);
  }
  function update(gesture=false){try{updateMusic(gesture)}finally{FieldAmbience.update(gesture)}}
  function setEnabled(value,gesture=false){
    enabled=!!value;
    try{localStorage.setItem(key,enabled?'on':'off')}catch{}
    if(enabled&&gesture)FieldSound.unlock();update(gesture);
  }
  function interrupt(){wasBlocked=true;suspend();FieldAmbience.suspend()}
  function recover(){
    if(!authorized||audioUnavailable())return;
    for(const slot of slots)if(slot.scene===wanted)slot.blocked=false;
    FieldSound.resume().then(()=>{if(!audioUnavailable())update()});
    update();
  }
  function status(){return {engine:'howler',enabled,wanted,phase,awake,authorized,duckWeight,phaseWeight,intensity,tension:tension?{scene:tension.scene,playing:tension.id!=null&&tension.howl.playing(tension.id)}:null,tracks:slots.map(s=>({scene:s.scene,weight:s.weight,playing:!!s.howl&&s.id!=null&&s.howl.playing(s.id),loaded:s.howl?.state()||'unloaded',eq:!!s.eq}))}}
  return {get enabled(){return enabled},scoreFinale,setEnabled,toggle(){setEnabled(!enabled,true)},update,suspend,interrupt,duck,refreshLevels,recover,followAction,status};
})();
document.addEventListener('DOMContentLoaded',()=>{FieldSound.prepare();FieldMusic.update()},{once:true});
function stopAudioForLifecycle(){FieldSound.silence();FieldMusic.interrupt()}
function restoreAudioForLifecycle(){if(!audioUnavailable())FieldMusic.recover()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAudioForLifecycle();else restoreAudioForLifecycle()});
document.addEventListener('freeze',()=>{audioPageActive=false;stopAudioForLifecycle()});
document.addEventListener('resume',()=>{audioPageActive=true;restoreAudioForLifecycle()});
window.addEventListener('pagehide',()=>{audioPageActive=false;stopAudioForLifecycle()});
window.addEventListener('pageshow',()=>{audioPageActive=true;restoreAudioForLifecycle()});
window.addEventListener('focus',restoreAudioForLifecycle);
window.addEventListener('resize',()=>{FieldMusic.update();restoreAudioForLifecycle()});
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
globalThis.CoriumAudio=Object.freeze({weather:FieldAmbience.weather,state:()=>({sfx:FieldSound.status(),music:FieldMusic.status(),ambience:FieldAmbience.status()}),spatial:FieldSound.spatial});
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

;(function installFinaleSound(){
  const history=new WeakMap();
  function cargoArrived(scene){
    if(!['ore-goal','simultaneous-equal-goal'].includes(scene.endReason))return false;
    const winner=scene.winner,at=scene.elapsed;
    if(!Number.isFinite(at))return false;
    if(scene.troops?.some(t=>t.unloadedAt===at&&(winner===2||t.side===winner)))return true;
    return scene.deliveryCues?.some(d=>d.at===at&&d.amount>0&&(winner===2||
      (d.side!=null?d.side===winner:typeof isBaseCell==='function'&&isBaseCell(winner,d))));
  }
  function update(scene,pressure=0){
    if(!scene||globalThis.CORIUM_SKILL_PREVIEW||!scene.carrierHP)return;
    let row=history.get(scene);
    if(!row){row={tier:0,alarmAt:0,ended:false};history.set(scene,row)}
    if(row.ended||scene.pause)return;
    const over=scene.winner!=null;
    if(over)row.ended=true;
    if(audioUnavailable()||!globalThis.Howler||Howler.noAudio||
      Howler.ctx?.state==='interrupted'||typeof globalThis.Howl!=='function')return;
    if(over){
      FieldMusic.scoreFinale(scene,0);
      FieldSound.stopAlarms();
      if(cargoArrived(scene))FieldSound.play(scene.endReason==='ore-goal'&&scene.troops?.some(t=>t.side===scene.winner&&t.goalAt===scene.elapsed)?'cargo/final':'finale/land');
      return;
    }
    const now=performance.now(),side=scene.viewSide===1?1:0;
    const hp=scene.carrierHP[side]/scene.carrierMaxHP;
    const low=Math.min(...scene.carrierHP)/scene.carrierMaxHP;
    const ore=Number.isFinite(pressure)?Math.max(0,Math.min(pressure,1)):0;
    FieldMusic.scoreFinale(scene,Math.max(ore,low<=.10?1:low<=.25?.68:low<=.50?.26:0));
    // Only a friendly hull has a warning siren. Enemy distress still raises
    // the music, including when the local player is in the second seat.
    const tier=hp<=0?0:hp<=.10?3:hp<=.25?2:hp<=.50?1:0;
    if(tier===1&&!row.tier)FieldSound.play('finale/strain');
    if(tier>=2&&(tier>row.tier||now>=row.alarmAt)){
      if(now>=(row.lastHorn??-Infinity)+1500){
        FieldSound.play('finale/horn');row.lastHorn=now;
      }
      row.alarmAt=now+(tier===3?8500:16000);
    }
    row.tier=tier;
  }
  globalThis.CoriumFinaleSound=Object.freeze({update});
})();
