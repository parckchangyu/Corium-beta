// The same gust travels over the board, blades, cloth and ambience.
// x,z are centred world coordinates, +Z is a miniature's local front.
const {sin,cos,PI,abs}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const beat=(x,a,b,c)=>ease((x-a)/(b-a))*(1-ease((x-b)/(c-b)));
export function breeze(t,x=0,z=0){
  const phase=.93*t-.53*x-.24*z+.38*sin(t*.47);
  const gust=ease((sin(phase)+.1)/1.1);
  const power=.16+.69*gust+.11*sin(phase*2.7+1);
  const angle=.38+.19*sin(.29*t);
  return {x:cos(angle)*power,z:sin(angle)*power,power};
}

// A successful movement skill emits one public receipt. Read its fixed cell,
// never the target's later position. No receipt means no turn or stance.
export function relockFrame(u,cue,time,battle){
  if(cue?.kind!=='relock'||battle?.phase!=='action'||battle.winner!=null||
     !u.live||u.hidden||!cue.target?.live||cue.target.hidden||u.attackClosed||
     u.order!==cue.order||u.order?.kind!=='attack'||!(u.order.remaining>0)||
     u.stepAt!==cue.at||!Number.isFinite(cue.at))return;
  const age=time-cue.at,span=Math.min(.32,Math.max(.15,u.stepDuration||.19));
  if(!(age>=0&&age<span+.22))return;
  const aim=u.pursuitAim||u.order;
  if(aim.originalDeployment!=null&&cue.target.deployment!==aim.originalDeployment)return;
  if(u.strike?.at>=cue.at&&u.strike.at<=time||u.windup?.at>=cue.at&&u.windup.at<=time||
     u.impact?.at>=cue.at&&u.impact.at<=time||
     battle.castQueue?.some(c=>c.unit===u&&c.at>=time)||
     battle.skillCues?.some(c=>c.phase==='release'&&c.side===u.side&&c.caster===u.deployment&&
       c.at>cue.at&&c.at<=time))return;
  const dx=u.x-u.sx,dz=u.y-u.sy,tx=cue.x-u.x,tz=cue.y-u.y;
  if(!(Math.hypot(dx,dz)>0&&Math.hypot(tx,tz)>0))return;
  const start=Math.atan2(dx,dz),arc=Math.atan2(tx,tz)-start;
  const delta=Math.atan2(sin(arc),cos(arc)),t=age/span;
  // Each joint contributes only its lead over its parent. All three
  // resolve onto the same heading by the end of the landing.
  const body=ease((t-.18)/.82),degrees=delta*180/PI;
  const shoulder=Math.max(-38,Math.min(38,degrees*(ease((t-.06)/.78)-body)));
  const gaze=Math.max(-50,Math.min(50,degrees*(ease(t/.56)-body)-shoulder));
  return {yaw:start+delta*body,shoulder,gaze,
    weight:ease(t/.72)*(1-ease((age-span-.04)/.18)),
    land:beat(age,.51*span,span+.017,span+.15)};
}

// A strike and the following step can share a simulation tick. Retain the
// contact pose briefly, then release the old aim and clip together. An
// already finished step must not resurrect the tail of a critical hit.
export function afterStrikeStep(u,t){
  const at=u.strike?.at,start=u.stepAt;
  return Number.isFinite(at)&&Number.isFinite(start)&&start>=at&&t>=start&&
    t-at>=Math.min(.055,.20*(u.stepDuration||.30));
}

// A command preview belongs to the local player. Remote orders must not
// affect even the first frame of action before the public windup or hit.
export function previewAim(u,phase){
  if(phase==='command'&&u.side===0&&u.order?.kind==='attack')return u.order.to;
}

// The last step stays on a unit across rounds. Use its direction once,
// including a step completed between frames, then remember visible turns
// on the rendered actor. Cancelling a preview restores this same heading.
export function fieldFacing(row,u){
  const last=row.fieldFacing;
  if(last&&last.step===u.stepAt&&last.entry===u.entryAt)return last;
  const dx=u.x-u.sx,dz=u.y-u.sy;
  const yaw=Number.isFinite(u.stepAt)&&Math.hypot(dx,dz)>.01
    ?Math.atan2(dx,dz):u.side?PI:0;
  return row.fieldFacing={entry:u.entryAt,step:u.stepAt,yaw};
}

// Non-contact outcomes are intentionally absent from strike and impact.
// A presentation receipt is keyed by the deployed object, never by roster ID.
const misses=new WeakMap();
export function recordMiss(u,result,at,to){
  if(!u||!Number.isFinite(at))return;
  if(!['miss','outside','evade','blocked'].includes(result)){misses.delete(u);return}
  const kind=result==='outside'?'miss':result;
  misses.set(u,{kind,at,x:to?.x,y:to?.y});
}
export function missedBeat(u,t){
  const m=misses.get(u),age=t-m?.at;
  if(!m||age<0||age>=.32||u.strike?.at>=m.at||u.windup?.at>=m.at||u.stepAt>=m.at)return;
  return m;
}

// Both rigs use the same public pair of strike stamps. The nearer elbow
// stays low and the farther elbow rises; neither the aim nor a foot moves.
export function crossBeat(u,battle,p,t,view){
  const a=u.strike;
  if(!a?.melee||p.moving||battle.phase!=='action'||!(t>=a.at&&t-a.at<.32))return 0;
  for(const v of battle.captains||[]){
    const b=v.strike;
    if(v.side===u.side||!v.live||v.hidden||!b?.melee||t<b.at||t-b.at>=.32)continue;
    if(abs(a.at-b.at)>.18||Math.hypot(b.sx-a.tx,b.sy-a.ty)>.32||
        Math.hypot(a.sx-b.tx,a.sy-b.ty)>.32)continue;
    const depth=(b.sx-a.sx)*view.x+(b.sy-a.sy)*view.z;
    const sign=abs(depth)<.001?(u.side?1:-1):Math.sign(depth);
    return sign*beat(t-Math.max(a.at,b.at),-.026,.075,.32)*(1-ease((t-Math.min(a.at,b.at)-.17)/.15));
  }
  return 0;
}
export function finishExchange(plan,p,u,t,hand,joined=false){
  const add=(key,x,y=0,z=0)=>{
    const a=plan.offsets[key]??=[0,0,0];a[0]+=x;a[1]+=y;a[2]+=z;
  };
  const arm=hand>0?'left_':'right_';
  const limb=(key,...angles)=>{if(!joined)add(arm+key,...angles)};
  if(plan.phase==='windup'||plan.phase==='guard'||p.moving)return;
  if(['attack','critical'].includes(plan.name)){
    const k=p.cross||0;
    if(k){
      // Deliver the offset to the final two-bone solve, which otherwise
      // replaces the early rotation of the wrist on the contact frame.
      if(plan.delivery)plan.delivery.cross=k;
      add('chest',-4*k,6*hand*k);add('head',3*k,-4*hand*k);
      plan.cross=k;
    }
    if(u.strike?.result==='graze'){
      const slip=beat(t-u.strike.at,0,.11,.30);
      add('chest',2*slip,13*hand*slip);limb('upper_arm',4*slip,11*hand*slip);
    }
  }
  // Never override the start of a skill, a real hit, a turn or locomotion.
  const m=p.miss;
  if(!m||!['idle','attack','critical'].includes(plan.name))return;
  const age=t-m.at,k=beat(age,0,.082,.32),late=beat(age,.072,.17,.32);
  const melee=u.attack_type==='근접';
  if(m.kind==='evade'){
    add('chest',k*(melee?11:4),hand*k*(melee?23:12));
    limb('upper_arm',-k*(melee?29:12),hand*k*17);add('head',-4*k,-hand*13*late);
  }else if(m.kind==='blocked'){
    add('chest',-8*k,-5*hand*k);limb('forearm',-29*k);limb('upper_arm',12*k);
  }else{
    add('head',13*late);add('chest',6*late);limb('upper_arm',19*k);limb('forearm',9*late);
  }
  plan.recovery=m.kind;
}

// One unhurried gesture per window, with one whole window left to breathe.
// The deployment slots advance through different gestures. Their starts,
// durations and follow-through vary without consuming battle randomness.
// Shared boundaries keep neighbouring takes distinct even for long gestures.
// Each phrase lasts 24.5 s, with different lengths for the seven inner beats.
const bars=[[0,3.16,7.31,10.43,14.12,17.36,21.44,24.5],
            [0,4.21,7.36,10.47,14.71,17.85,21.08,24.5],
            [0,3.37,6.48,10.36,13.69,17.24,20.30,24.5]];
const gestures=['scan','check','shift','signature','tilt','adjust',null];
export function idleGesture(u,battle,now,seed){
  // A deployment keeps its place even if a neighbour leaves or arrives.
  // Advance an extra beat after every seven tickets so redeployments
  // seven apart don't keep mirroring each other.
  const ticket=u.deployment??(Number(u.id?.slice(1))||0);
  const seat=ticket+Math.floor(Math.max(0,ticket-1)/7);
  const lane=(seat+2)%3;
  if(now<0)return;
  const round=Math.floor(now/24.5),local=now-round*24.5;
  const bar=bars[(round+(u.side||0))%bars.length];
  let slot=0;
  while(slot<6&&local>=bar[slot+1])slot++;
  // Strides 1, 2, 4 each visit every slot exactly once. Change the order
  // on repeat without replaying the gesture at the cycle boundary.
  const index=slot*(1<<(round%3))%7;
  const start=seat+(u.side||0)*3;
  const kind=gestures[(index+start)%7];
  if(!kind)return;
  // Leave more time to breathe when wounded. Equipment maintenance
  // and a damaged Monarch's hinge check keep their slots.
  if(u.hp>0&&Number.isFinite(u.curhp)&&(kind==='tilt'||kind==='signature'||kind==='shift')){
    const health=clamp(u.curhp/u.hp);
    if(health<.55&&(health<=.22||(round+seed+slot)%3!==0))return;
  }
  const take=(seed+round+index)%4;
  const span=(.93+.061*take)*(1+.018*((seed+round*3+slot)%5-2));
  const room=bar[slot+1]-bar[slot]-1.72*span;
  const delay=room*(.08+.29*((lane+slot+round)%3)+.023*((seed+slot*3+round*7)%11));
  const age=(local-bar[slot]-delay)/span;
  if(age<0||age>=1.72)return;
  return {kind,age,take};
}

export function habit(f,age,seed,hand,add,joined=false){
  const k=beat(age,3.89,4.35,5.30),late=beat(age,4.14,4.63,5.32);
  const echo=seed%4>=2?beat(age,4.65,4.91,5.32):0;
  if(k<=0&&late<=0)return;
  const loose=hand>0?'right_':'left_',dir=seed%2?hand:-hand;
  if(f==='U'){
    // The joined scans inspect the harness with a chin dip and torso twist.
    if(joined){
      add('chest',6*k,11*dir*late,5*dir*k);
      add('head',12*late+5*echo,-14*dir*k);return 'harness';
    }
    add(loose+'upper_arm',-29*k,12*hand*k);add(loose+'forearm',-35*late);
    add(loose+'hand',6*echo,-8*hand*echo);add('head',13*late,-10*hand*k+4*dir*echo);return 'wrist';
  }
  if(f==='B'){
    add('head',-7*k,17*dir*late,12*dir*(2*k-late));
    add('chest',-5*k,8*dir*late,6*dir*echo);add(loose+'upper_arm',-17*late,0,11*hand*k);return 'roll';
  }
  if(f==='A'){
    add(loose+'upper_arm',-18*k,0,-19*hand*k);add(loose+'forearm',-18*late,19*hand*late);
    add('head',-9*late,-11*dir*k,7*dir*echo);add('chest',-5*k);return 'listen';
  }
  const lock=beat(age,3.99,4.16,4.48)+.56*beat(age,4.48,4.57,4.9);
  add('head',4*k-5*echo,18*dir*lock);add('chest',-5*late,-6*dir*late);
  add(loose+'forearm',-17*lock);return 'index';
}

// Each miniature has one habit drawn from its field journal. Perform it on
// its favourite gesture and, less often, during a compatible second one.
// [cue, alternate gesture, alternate period in phrases, head pitch, turn,
//  ear tilt, shoulder pitch, shoulder turn]. Angles are local degrees.
const manner={
  U01:['tide-mark','shift',3,  9, -9, 4, 4,-5],
  U02:['double-flash','scan',2, -4,11,-3,-2, 6],
  U03:['console-tap','check',2, 10, 3, 1, 6, 2],
  U04:['trace-route','scan',3,  7,14,-5, 4,-3],
  U05:['glove-press','adjust',1,10, 8,-6,-2, 5],
  U06:['line-tug','check',2,    4,-7, 6,-5,-5],
  U07:['boot-check','tilt',3,  12, 6,-7, 5, 3],
  U08:['depth-mark','shift',3,  6,-3, 5, 4,-7],
  U09:['pier-sweep','tilt',3,  -3,17,-2, 3, 6],
  U10:['march-time','adjust',2, 5,-5, 5, 6, 1],
  U11:['map-gap','check',3,    10, 7, 5, 4, 7],
  U12:['stargaze','scan',3,   -12,-8, 3,-4,-5],
  U13:['survey-post','shift',2,-5,12,-5, 3,-6],
  U14:['coil-hum','shift',1,   -4,10, 8,-3,-6],
  U15:['signal-hunt','scan',1, -1,-14,9, 3,-2],
  U16:['case-knock','check',2,  7,-6, 4, 5,-3],
  U17:['cup-count','shift',3,   5,13,-4, 3, 7],
  U18:['cell-test','adjust',2,  8, 5, 6,-1,-5],
  U19:['loose-screw','adjust',2,8,-12,4, 3,-4],
  U20:['order-check','scan',3,  7, 6,-3, 5, 4],
  B01:['hatch-heave','check',3, 4,-8, 6,-8, 6],
  B02:['plate-hitch','shift',2,-5, 7,-8,-4,11],
  B03:['steam-vent','adjust',1,-9, 6, 7,-6,-5],
  B04:['hail','signature',2,   -8,13,-5,-4, 9],
  B05:['rivet-tap','adjust',2, 10,-5, 4, 6,-3],
  B06:['ribbon-flick','tilt',3, 8,-8, 7,-2, 6],
  B07:['long-reach','shift',2, -7,-6, 9,-6,-8],
  B08:['piston-jolt','shift',1, 3, 9,-6, 8, 7],
  B09:['split-view','tilt',3,  -2, 9, 8, 5,-2],
  B10:['duck-under','scan',1,   9,-11,6, 8,-6],
  B11:['moon-boast','scan',2, -13,10,-4,-7, 8],
  B12:['coil-shrug','signature',1,-5, 8, 7,-5, 9],
  B13:['tag-peek','check',2,    7,16,-5, 6,-5],
  B14:['beacon-peek','adjust',1,-4,-17,3, 3, 7],
  B15:['radio-call','scan',2,   2, 8,10, 4,-6],
  B16:['lens-swap','tilt',2,   -3,-12,8, 2,-9],
  B17:['kit-tug','check',1,     6,-13,4,-4,-7],
  B18:['bottle-tip','tilt',2,  -8, 5,-8,-5, 4],
  B19:['read-ledger','check',2,11,-9, 2, 5,-4],
  B20:['bolt-count','shift',1,  8,12,-7, 4, 6],
  A01:['winter-ring','tilt',3,  6,-7, 6, 5,-6],
  A02:['taste-tide','adjust',2, 8, 4,-5,-4,-2],
  A03:['hollow-echo','shift',3, 7, 9, 8, 6, 4],
  A04:['branch-arch','shift',2,-7,-8, 9,-5, 6],
  A05:['split-bough','tilt',1, -3,14,-6,-3,-8],
  A06:['seed-search','scan',2, 12,-7, 5, 5, 3],
  A07:['knuckle-echo','check',1, 2,-6, 9, 3,-5],
  A08:['driftwood','tilt',3,   -4,12, 7,-3, 6],
  A09:['sap-lens','check',3,   -2,-11,5, 5,-7],
  A10:['branch-breath','tilt',3,-8, 7,-5,-7, 4],
  A11:['mended-disc','check',2, 7,-5,-6, 4, 7],
  A12:['light-trace','tilt',2, -9,13, 3,-4,-6],
  A13:['water-vein','scan',2,   9,11,-7, 6,-5],
  A14:['twin-horizon','scan',2,-3,-16,7, 2,-3],
  A15:['ring-tone','tilt',2,   -5, 8,10,-2,-7],
  A16:['root-answer','signature',2,6,-9,-8, 3, 5],
  A17:['sprout','tilt',3,      11, 7, 6, 6, 2],
  A18:['weave','shift',2,       6,11, 5, 4,-6],
  A19:['chorus','tilt',2,      -8,-5,-8,-4, 5],
  A20:['rest-baton','shift',3, 10, 3,-4, 7,-2],
  M01:['crest-check','shift',3, 8, 8,-3, 4, 6],
  M02:['flag-level','scan',2,  -4,-11,5,-4,-6],
  M03:['wing-lock','shift',3,   6,-8, 6,-3, 8],
  M04:['home-vector','tilt',1,  3,16,-3, 2,-7],
  M05:['heel-charge','adjust',1,8,-7,-5, 7, 4],
  M06:['return-sweep','tilt',2,-2,-17,4, 3,-4],
  M07:['joint-pair','shift',2,  7, 4,-5,-2, 7],
  M08:['last-fix','scan',2,    -4,12,-6, 4, 5],
  M09:['inscription','check',3,10, 6, 3, 6,-4],
  M10:['fin-vent','tilt',1,    -8,-6, 7,-5, 6],
  M11:['lane-clear','shift',1,  2,15,-5, 3, 9],
  M12:['level-line','check',3, -1,-14,2,-3,-9],
  M13:['sight-height','scan',2, 6,12, 6, 3,-3],
  M14:['wrist-code','signature',2,9,-8, 4, 5,-3],
  M15:['long-chime','adjust',3,-5, 7, 4,-6, 4],
  M16:['first-log','scan',1,    8,-12,5, 4,-7],
  M17:['retrace','check',2,    10,10,-2, 6, 5],
  M18:['receiver','scan',2,    -3,-9, 9,-3, 5],
  M19:['hinge-test','adjust',3, 4, 9,-7, 5, 8],
  M20:['squire-call','scan',1, -4,15, 3,-2,-5]
};

const braced=new Set(['heavy','rifle','bow','twin','dual','pole','hammer','mount']);
export function personalHabit(id,u,now,part,gesture,add,joined,hand,family){
  const cue=manner[id];
  if(!cue||!part)return;
  const [name,alternate,period,pitch,yaw,roll,bend,twist]=cue;
  const {age:t,kind,take}=gesture;
  const favoured=kind===part.preferred;
  const health=u.hp>0&&Number.isFinite(u.curhp)?clamp(u.curhp/u.hp):1;
  if(health<=.22)return;
  if(!favoured&&(health<.64||kind!==alternate||(Math.floor(now/24.5)+Number(id.slice(1)))%period))return;
  const f=id[0],lag=(part.period-4.5)*.047;
  // Union checks then confirms, Comet throws a shoulder first, Astra
  // follows a long arc and Monarch settles on two precise detents.
  const a=f==='M'?ease((t-.12)/.16)-ease((t-.53)/.17)
    :beat(t,.04,(f==='B'?.51:f==='A'?.68:.35)+lag,1.18);
  const b=f==='M'?ease((t-.35)/.20)-ease((t-1.02)/.29)
    :beat(t,f==='B'?0:.16,(f==='B'?.32:f==='A'?.93:.65)+lag,1.63);
  const echo=beat(t,.76,.93+.067*(take%3),1.56);
  const double=id==='U02'||id==='U10'||id==='A16'||id==='M07';
  const k=(favoured?1:.71)*ease((health-.22)/.50);
  const gaze=k*(a+(double?.85:f==='M'?.48:-.28)*echo);
  const body=k*(b-(f==='B'?.48:.13)*echo);
  add('head',pitch*gaze,yaw*gaze,roll*gaze);
  add('chest',bend*body,twist*body,-.6*roll*body);
  if(!joined&&!braced.has(family)){
    const side=hand>0?'right_':'left_';
    const pulse=(f==='B'?body:gaze);
    add(side+'upper_arm',-(f==='A'?16:9)*pulse,.72*twist*body,hand*6*body);
    add(side+'forearm',-(f==='U'?17:12)*pulse,hand*8*body);
    add(side+'hand',-roll*gaze,hand*13*(body-gaze));
  }
  return name;
}

// Keep one pose per renderer, never a reference to a battle actor. A
// signal can end before its author finishes it. Release it into the current
// personal beat, without replaying a gesture the battle clock has passed.
export function idleTransition(memory,plan,deployment,now,channel){
  const prev=memory.commandPose;
  const same=prev&&deployment===prev.deployment&&now>=prev.time&&now-prev.time<.18&&!plan.rewind;
  let fade=same?prev.fade:null;
  if(same&&channel!==prev.channel){
    fade={at:now,pose:prev.pose,shift:prev.shift};
  }
  const {offsets,shift}=plan;
  if(fade){
    const hold=1-ease((now-fade.at)/.14);
    if(hold>0){
      for(const joint in fade.pose)offsets[joint]??=[0,0,0];
      for(const joint in offsets){
        const a=offsets[joint],b=fade.pose[joint];
        for(let k=0;k<3;k++)a[k]=a[k]*(1-hold)+(b?.[k]??0)*hold;
      }
      for(let k=0;k<2;k++)shift[k]=shift[k]*(1-hold)+fade.shift[k]*hold;
    }else fade=null;
  }
  // Later layers still add fatigue and impact to the live pose. Cache
  // the unlayered angles in a reusable buffer so these are applied once.
  const state=prev&&prev.pose!==fade?.pose?prev:{pose:{},shift:[0,0]};
  for(const joint in state.pose)if(!offsets[joint])delete state.pose[joint];
  for(const joint in offsets){
    const a=state.pose[joint]??=[0,0,0];
    for(let k=0;k<3;k++)a[k]=offsets[joint][k];
  }
  state.shift[0]=shift[0];state.shift[1]=shift[1];
  state.channel=channel;state.deployment=deployment;state.time=now;
  state.fade=fade;memory.commandPose=state;
}

// Motion of fabric on a single-piece scanned rig. Use smooth zones on the
// original rear silhouette, never the face, boots or front equipment.
// Values are rig-local offsets, sampled directly, including after a seek.
export function secondary(id,p,now,yaw,mid=3.5){
  const w=breeze(now,p.x-mid,p.y-mid);
  const strength=id[0]==='A'?1:id[0]==='B'?.65:id[0]==='M'?.18:.45;
  const gust=sin(now*5.3+Number(id.slice(1)))*.006+.041;
  const stride=p.moving?sin(PI*clamp(p.progress??.5)):0;
  const drag=stride*(.032+.008*sin(now*10.47-.61));
  return [(w.x*cos(yaw)-w.z*sin(yaw))*gust*strength,
    ((w.x*sin(yaw)+w.z*cos(yaw))*gust-drag)*strength];
}
export function shadeCloth(shader,drift){
  shader.uniforms.hemDrift=drift;
  shader.vertexShader='uniform vec2 hemDrift;\n'+shader.vertexShader.replace('#include <skinning_vertex>',`
    #include <skinning_vertex>
    float rear=smoothstep(.057,.155,-position.z)*(1.-smoothstep(.19,.29,abs(position.x)));
    float hem=smoothstep(.08,.20,position.y)*(1.-smoothstep(.28,.62,position.y));
    float hair=smoothstep(.55,.71,position.y)*(1.-smoothstep(.75,.91,position.y));
    transformed.xz+=hemDrift*rear*(hem+.57*hair);
  `);
}

export {forcedFrame} from './forced-motion.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
export {recordStatusStart,recordShieldBreak} from './status-motion.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
export {recordVolley} from './volley-motion.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
export {recordCombatBeat} from './combat-rest.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
export {commandTurn,fieldPivot,fieldPositions,faceNearest} from './field-direction.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
export {retreatStep} from './walk-cycle.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
