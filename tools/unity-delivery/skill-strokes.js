// Local secondary motion, sampled from the same clip time as combat-motion.
// The clip owns contact, reach, stepping, aim and the two-handed grip solve.
;globalThis.CoriumSkillStrokes=(()=>{
  'use strict';
  // Each skill has a distinct braking pose. Shoulder catch (fraction of
  // release), torso pitch, twist, wrist roll (degrees in the leading hand).
  // A negative pitch opens the chest, e.g. venting steam or raising a signal.
  const catchPose={
    U01:[.43, 8,-3,  5], U02:[.31, 7, 8, -6], U03:[.32, 6,14, -9], U04:[.46, 6,-4,  0],
    U05:[.26,10, 7, -8], U06:[.40, 7,15, 13], U07:[.38,13, 6,  0], U08:[.25,10, 4, -5],
    U09:[.27,-3,-2,  0], U10:[.37,-6,-4,  0], U11:[.35,-5, 5,  0], U12:[.31,-5,-2,  0],
    U13:[.40,-6, 6,  0], U14:[.47, 6,-5,  0], U15:[.44,-4,-9, 11], U16:[.36, 8,-5,  0],
    U17:[.50, 7, 4,  0], U18:[.31, 9, 8, -5], U19:[.52, 5, 8,  8], U20:[.47,-8,-3, 12],
    B01:[.37, 9,-5, -6], B02:[.25,11, 8, -4], B03:[.43,-9,-9,  5], B04:[.27,10,11, -9],
    B05:[.23,10,-9, -8], B06:[.28, 7,11,-14], B07:[.34,-9,-9,-12], B08:[.31,12, 5, -9],
    B09:[.25,-5, 3,  0], B10:[.28,-8,-6,  0], B11:[.35,-8, 3,  0], B12:[.40,-7,10, 13],
    B13:[.38,-8,13,-14], B14:[.32,11, 7,-10], B15:[.46,-7, 9, -9], B16:[.21, 9,-9, -5],
    B17:[.42, 8,-9, -7], B18:[.37, 6, 8,-11], B19:[.28, 5,-8,  0], B20:[.37, 4, 7,  0],
    A01:[.55,10, 4, -5], A02:[.41,-3,16, 10], A03:[.57,-9,-6, 12], A04:[.37,12,-7, -6],
    A05:[.44, 6,14, 10], A06:[.38, 7,-8, -5], A07:[.49, 9,11, -7], A08:[.52,-6, 8,  9],
    A09:[.29,-3,-4,  0], A10:[.41,-7, 3,  0], A11:[.45, 4,-16, 9], A12:[.35,-3, 4,  0],
    A13:[.41,12,-6, -8], A14:[.54,-4,11, 13], A15:[.51,-6,-12,-9], A16:[.39, 4,-7,  0],
    A17:[.50,-8,-4, 14], A18:[.49, 4,-10,12], A19:[.55, 6,12, -9], A20:[.56,-10,4, 10],
    M01:[.34, 8,-7, -5], M02:[.45,-6, 6,  7], M03:[.49,-4,-3,  8], M04:[.40, 3,-11,10],
    M05:[.23,12, 5, -6], M06:[.29, 8,15,-12], M07:[.39, 7,16, 11], M08:[.22, 9,-12,-8],
    M09:[.30,12, 7, -6], M10:[.34,-9, 6, 10], M11:[.35,-5,-15,12], M12:[.24,-4,-2,  0],
    M13:[.33,-6, 5,  0], M14:[.37, 7,-9,  7], M15:[.33, 6,15,  6], M16:[.41, 5,-11, 0],
    M17:[.48,-5, 8, -9], M18:[.32,-4, 6,  0], M19:[.46, 4,-6, 10], M20:[.44, 4,11,  8]
  };
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const wave=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
  const holds=new Set(['wall','cover','lock','root','mend','snare']);
  const rolls=new Set(['bloom','weave','signal','arc','draw','vent']);
  const clamp=(x,m)=>Math.max(-m,Math.min(m,x));
  function add(o,k,x,y,z){
    const r=o[k]??=[0,0,0];
    r[0]+=x;r[1]+=y;r[2]+=z;
  }
  function apply(id,plan,u,p,now,battle,motion,progress){
    if(!motion.skillId||!p.field||u.hidden||u.live===false||u.curhp<=0||
       battle?.winner!=null||p.backStep||p.forced||p.relock||p.pivot||p.miss||
       plan.forced||plan.status||plan.collapse||plan.relock||plan.pivot||
       plan.turnStep||plan.outcome||!plan.delivery?.skill)return;
    const spec=globalThis.CoriumChoreography?.[id],casting=motion.name==='cast';
    if(!spec||spec.skill!==motion.skillId||!plan.variant?.startsWith(id+'/')||
       (!casting&&motion.name!=='skill'))return;
    const t=progress??plan.delivery.t;
    if(!(0<t&&t<1))return; // exact original pose on both sides of the splice
    const style=plan.variant.slice(id.length+1),[stop,lean,turn,roll]=catchPose[id];
    const fixed=spec.fused||spec.mounted||plan.linked||!roll;
    const sight=plan.delivery.aim,hold=holds.has(style),flow=rolls.has(style);
    const walking=!!(p.moving||motion.walk||plan.gait),brace=plan.delivery.brace;
    // Derive variation from the public cue, independent of render history.
    // Reconstruct the release stamp for the gather, even on skipped frames.
    const stamp=Math.round(1000*((motion.startedAt??0)+(casting?spec.castTime:0)));
    const actor=(u.deployment||0)*83+id.charCodeAt(0)*37+Number(id.slice(1));
    const seed=Math.imul(stamp+actor,0x9e3779b1)>>>0;
    const take=seed/4294967296,side=((seed>>>8)&255)/127.5-1;
    const force=(.84+take*.32)*(plan.reaction?.33:brace?.58:walking?.72:1);
    const organic=spec.faction==='astra',machine=spec.faction==='monarch';
    const lag=(organic?.088:machine?.035:.061)+.016*side;
    const load=(sight?.34:flow?.48:.53)+.1*side;
    const stopAt=stop+.042*side,returnAt=stopAt+(1-stopAt)*(hold?.68:flow?.60:.42);
    // Hips change direction before the chest. Shields sustain pressure,
    // heavy impacts compress early, blooms unfold out to the fingertips.
    const plant=casting?wave(t,0,load*.72,.92):wave(t,0,stopAt*.59,returnAt);
    const set=casting?wave(t,.025,load,sight?.78:1):0;
    const push=casting?0:wave(t,0,sight?.14:stopAt,returnAt);
    const holdWeight=!casting&&hold?wave(t,stopAt*.55,stopAt+.13,returnAt+.07):0;
    const catchBack=casting?wave(t,.56,.79,1):wave(t,stopAt,returnAt,1);
    // Follow the authored alternating beats, including a cross cut changing
    // shoulder at .31. Never replay a conditional hit or emit a new shot.
    let reverse=0;
    if(!casting){
      if(style==='cross'||style==='double')reverse=-1.45*wave(t,.05,.31,.63);
      if(style==='triple'||style==='shutter'||style==='barrage')
        reverse=wave(t,.01,.16,.30)-1.4*wave(t,.21,.37,.59);
      if(style==='weave')reverse=-.81*wave(t,.12,.31,.54);
    }
    const drive=push-.82*set-.39*catchBack+.34*holdWeight;
    const rotation=drive+reverse;
    const hip=walking||brace||plan.reaction?0:force*(sight?.35:1);
    const x=hip*lean*.30*plant*(casting?-1:1);
    const y=hip*turn*.33*plant*(casting?-1:1);
    const z=hip*spec.hand*(1.8+side)*plant;
    const o=plan.offsets;
    add(o,'pelvis',x,y,z);
    const pitch=force*lean*drive;
    const twist=force*turn*rotation;
    const bank=force*(sight?.14:1)*(turn*.30*rotation+spec.hand*(side*4*drive-2*plant));
    add(o,'chest',pitch,twist,bank);
    // Eyes acquire first and skim ahead of the recovery. Two-handed
    // sights keep the head and both grips registered to their weapon.
    const look=casting?wave(t,0,.25,.62):wave(t,stopAt*.74,returnAt,1);
    const glance=sight||plan.reaction?0:force*look;
    add(o,'head',-.71*(x+pitch)+clamp(-spec.rise*.09,5)*glance,
        -.82*(y+twist)+glance*(side*4+turn*.24),-.65*(z+bank));
    if(fixed||brace||plan.reaction)return;
    // Let the elbow absorb momentum before the wrist unwinds. Retracting
    // hooks pull through the elbow, shields stay up while the torso settles.
    const pull=style==='hook'||style==='draw';
    const open=flow||style==='crescent';
    for(const s of [-1,1]){
      const main=s===spec.hand,key=s===1?'left_':'right_';
      const trail=lag*(main?1:1.55);
      const strength=force*(main?1:(spec.gear==='twin'||spec.gear==='dual')?.88:.52);
      const elbow=casting?-wave(t,trail,load+trail,1):
        wave(t,trail,stopAt+trail,returnAt+trail*.42)+.52*reverse;
      const wrist=casting?-wave(t,trail,.58+trail,1):
        wave(t,trail,stopAt+1.45*trail,1)-.44*wave(t,returnAt,.92,1);
      const arc=strength*(main?1:-1)*(elbow+.45*reverse);
      add(o,key+'upper_arm',(pull?9:open?-8:-5)*arc,turn*.45*arc,
        s*strength*((open?11:hold?5:-4)*elbow+side*3*catchBack));
      add(o,key+'forearm',strength*((pull?-14:hold?-4:7)*elbow-6*catchBack),s*roll*.5*arc,0);
      add(o,key+'hand',-4*strength*wrist,roll*.29*arc,s*roll*strength*wrist);
    }
  }
  return Object.freeze({apply});
})();
