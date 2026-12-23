import {firstBoot,placeFeet,soleProfile} from './walk-cycle.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {applyTurnStep} from './turn-step.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {layerPresence} from './field-presence.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {layerVolley} from './volley-motion.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {layerCombatRest} from './combat-rest.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {layerStatus} from './status-motion.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {articulatePivot} from './field-direction.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {layerForced} from './forced-motion.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {finishExchange} from './battle-life.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {supportVertices} from './final-pose.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {contactPose,layerContact,layerRecovery,exchangePose} from './impact-art.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
// Union v1.321: authored per-unit motion overlays on approved 15-joint GLBs.
// No extra hits, gameplay timing changes, root-cell motion or changed source bytes.
export const POLISH_REV='union-action-v1321';
import {restCycle} from './crew-motion.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {bodyStyle,releaseTime,transfer,arrivalStep,recoverStrike} from './combat-footwork.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {guarding,preparing} from './elite-motion-events.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {joinedArms,attackFitting,attackPose,fitMotion,deliver,braceGuard} from './armament.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {lifeMotion} from './life-motion.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {stageBody,finishMotion,settleUpperBody} from './elite-performance.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
import {FIELD_MOTION,poseSkill,skillTake,phraseSkill} from './combat-choreography.js?rev=8a9e7ec3e6c37c5e1641e2a3cdae28f25cbd750f';
const rows={
  "U01": [
    "shield-vanguard",
    [
      "shield-bash",
      "short-drive",
      "shield-sweep"
    ],
    [
      [
        10,
        10,
        -3,
        -7
      ],
      [
        12,
        -6,
        2,
        -9
      ],
      [
        7,
        17,
        4,
        -5
      ]
    ],
    [
      0.55,
      0.32
    ],
    1.05,
    0.85,
    [
      6,
      -5,
      2
    ],
    "brace",
    0.47
  ],
  "U02": [
    "barrier-guard",
    [
      "barrier-push",
      "guard-jab",
      "angled-repulse"
    ],
    [
      [
        8,
        7,
        2,
        -8
      ],
      [
        10,
        -5,
        -3,
        -5
      ],
      [
        6,
        12,
        3,
        -7
      ]
    ],
    [
      0.42,
      0.28
    ],
    0.9,
    0.9,
    [
      5,
      -4,
      2
    ],
    "project",
    0.43
  ],
  "U03": [
    "baton-enforcer",
    [
      "baton-cross",
      "baton-jab",
      "baton-return"
    ],
    [
      [
        8,
        16,
        -3,
        -10
      ],
      [
        11,
        -5,
        1,
        -12
      ],
      [
        5,
        -15,
        4,
        -8
      ]
    ],
    [
      0.7,
      0.26
    ],
    0.94,
    0.93,
    [
      6,
      -4,
      1
    ],
    "sweep",
    0.45
  ],
  "U04": [
    "shield-pistol",
    [
      "covered-shot",
      "lean-shot",
      "brace-shot"
    ],
    [
      [
        -8,
        3,
        0,
        -7
      ],
      [
        -5,
        -7,
        4,
        -9
      ],
      [
        -10,
        1,
        -3,
        -5
      ]
    ],
    [
      0.5,
      0.18
    ],
    0.82,
    1,
    [
      5,
      -3,
      1
    ],
    "project",
    0.45
  ],
  "U05": [
    "gauntlet-brawler",
    [
      "straight-punch",
      "cross-punch",
      "body-hook"
    ],
    [
      [
        14,
        7,
        -3,
        -10
      ],
      [
        10,
        -16,
        2,
        -7
      ],
      [
        9,
        19,
        5,
        -9
      ]
    ],
    [
      0.65,
      0.6
    ],
    1.1,
    1.08,
    [
      4,
      2,
      0
    ],
    "drive",
    0.45
  ],
  "U06": [
    "twin-blade",
    [
      "right-cut",
      "left-cut",
      "cross-cut"
    ],
    [
      [
        7,
        18,
        -4,
        -11
      ],
      [
        8,
        -18,
        4,
        8
      ],
      [
        13,
        4,
        -2,
        -10
      ]
    ],
    [
      0.75,
      0.75
    ],
    0.75,
    1.23,
    [
      3,
      -2,
      2
    ],
    "sweep",
    0.45
  ],
  "U07": [
    "two-hand-hammer",
    [
      "hammer-slam",
      "hammer-swing",
      "hammer-drive"
    ],
    [
      [
        18,
        3,
        -2,
        0
      ],
      [
        9,
        22,
        4,
        0
      ],
      [
        14,
        -12,
        -4,
        0
      ]
    ],
    [
      0,
      0
    ],
    1.3,
    0.75,
    [
      7,
      -3,
      0
    ],
    "drive",
    0.45
  ],
  "U08": [
    "long-spear",
    [
      "spear-thrust",
      "low-thrust",
      "return-thrust"
    ],
    [
      [
        11,
        4,
        -1,
        0
      ],
      [
        16,
        -6,
        3,
        0
      ],
      [
        8,
        10,
        -3,
        0
      ]
    ],
    [
      0.1,
      0.28
    ],
    0.86,
    1.05,
    [
      3,
      -4,
      1
    ],
    "drive",
    0.48
  ],
  "U09": [
    "precision-rifle",
    [
      "aimed-shot",
      "braced-shot",
      "tracking-shot"
    ],
    [
      [
        -10,
        1,
        0,
        0
      ],
      [
        -7,
        -3,
        2,
        0
      ],
      [
        -9,
        7,
        -2,
        0
      ]
    ],
    [
      0,
      0.22
    ],
    0.78,
    0.86,
    [
      3,
      0,
      0
    ],
    "aim",
    0.42
  ],
  "U10": [
    "rotary-gunner",
    [
      "rotary-burst",
      "hip-burst",
      "braced-burst"
    ],
    [
      [
        -7,
        2,
        1,
        0
      ],
      [
        -4,
        -9,
        -3,
        0
      ],
      [
        -9,
        4,
        3,
        0
      ]
    ],
    [
      0,
      0
    ],
    1.28,
    0.72,
    [
      7,
      0,
      0
    ],
    "aim",
    0.37
  ],
  "U11": [
    "mortar-crew",
    [
      "mortar-launch",
      "low-brace-launch",
      "offset-launch"
    ],
    [
      [
        -13,
        2,
        0,
        0
      ],
      [
        -10,
        -5,
        3,
        0
      ],
      [
        -16,
        5,
        -2,
        0
      ]
    ],
    [
      0,
      0
    ],
    1.18,
    0.75,
    [
      8,
      0,
      0
    ],
    "launch",
    0.43
  ],
  "U12": [
    "railgunner",
    [
      "charged-shot",
      "brace-discharge",
      "tracking-discharge"
    ],
    [
      [
        -13,
        4,
        0,
        0
      ],
      [
        -10,
        -5,
        2,
        0
      ],
      [
        -11,
        9,
        -3,
        0
      ]
    ],
    [
      0,
      0
    ],
    1.1,
    0.84,
    [
      6,
      -2,
      0
    ],
    "aim",
    0.44
  ],
  "U13": [
    "target-designator",
    [
      "mark-target",
      "scan-sweep",
      "pulse-marker"
    ],
    [
      [
        -4,
        8,
        0,
        -7
      ],
      [
        4,
        -12,
        2,
        -6
      ],
      [
        -7,
        3,
        -2,
        -9
      ]
    ],
    [
      0.42,
      0.35
    ],
    0.7,
    1.08,
    [
      3,
      -4,
      0
    ],
    "command",
    0.44
  ],
  "U14": [
    "magnetic-coil",
    [
      "coil-pulse",
      "field-sweep",
      "coil-discharge"
    ],
    [
      [
        -12,
        4,
        0,
        0
      ],
      [
        -7,
        -14,
        3,
        0
      ],
      [
        -10,
        11,
        -3,
        0
      ]
    ],
    [
      0,
      0
    ],
    1.22,
    0.75,
    [
      7,
      -3,
      0
    ],
    "project",
    0.45
  ],
  "U15": [
    "electronic-warfare",
    [
      "terminal-command",
      "signal-sweep",
      "signal-burst"
    ],
    [
      [
        3,
        8,
        -2,
        -5
      ],
      [
        5,
        -11,
        2,
        6
      ],
      [
        -5,
        3,
        0,
        -7
      ]
    ],
    [
      0.32,
      0.4
    ],
    0.68,
    1.13,
    [
      4,
      -2,
      0
    ],
    "command",
    0.46
  ],
  "U16": [
    "scanner-carbine",
    [
      "carbine-shot",
      "side-shot",
      "scanning-shot"
    ],
    [
      [
        -8,
        3,
        0,
        -6
      ],
      [
        -5,
        -8,
        2,
        -5
      ],
      [
        -6,
        9,
        -3,
        -7
      ]
    ],
    [
      0.34,
      0.24
    ],
    0.76,
    1.07,
    [
      5,
      -3,
      0
    ],
    "aim",
    0.44
  ],
  "U17": [
    "combat-medic",
    [
      "medtool-pulse",
      "side-pulse",
      "braced-pulse"
    ],
    [
      [
        -4,
        5,
        0,
        6
      ],
      [
        -3,
        -9,
        3,
        8
      ],
      [
        -7,
        2,
        -2,
        5
      ]
    ],
    [
      0.24,
      0.44
    ],
    0.72,
    1.03,
    [
      4,
      -3,
      0
    ],
    "aid",
    0.46
  ],
  "U18": [
    "shield-projector",
    [
      "projector-pulse",
      "field-sweep",
      "focused-pulse"
    ],
    [
      [
        -8,
        3,
        0,
        -8
      ],
      [
        -5,
        -10,
        3,
        -6
      ],
      [
        -10,
        7,
        -2,
        -7
      ]
    ],
    [
      0.42,
      0.24
    ],
    0.89,
    0.9,
    [
      6,
      -3,
      0
    ],
    "project",
    0.45
  ],
  "U19": [
    "field-engineer",
    [
      "repair-tool-pulse",
      "control-sweep",
      "tool-discharge"
    ],
    [
      [
        -5,
        7,
        0,
        -5
      ],
      [
        3,
        -12,
        3,
        -4
      ],
      [
        -8,
        5,
        -2,
        -7
      ]
    ],
    [
      0.32,
      0.26
    ],
    1.08,
    0.84,
    [
      6,
      -2,
      0
    ],
    "command",
    0.45
  ],
  "U20": [
    "officer-pistol",
    [
      "officer-shot",
      "snap-shot",
      "covered-shot"
    ],
    [
      [
        -8,
        2,
        0,
        -9
      ],
      [
        -5,
        -10,
        2,
        -8
      ],
      [
        -10,
        7,
        -2,
        -7
      ]
    ],
    [
      0.45,
      0.2
    ],
    0.72,
    1.02,
    [
      4,
      -3,
      0
    ],
    "command",
    0.41
  ]
};
export const UNION_MOTION=Object.freeze(Object.fromEntries(Object.entries(rows).map(([id,[style,variants,beats,arms,weight,stride,guard,skill,contact]])=>[id,{style,variants,beats,arms,weight,stride,guard,skill,contact}])));
export const ROSTER_MOTION=Object.freeze({...UNION_MOTION,...FIELD_MOTION});
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
const age=(n,t)=>Number.isFinite(t)?n-t:Infinity;
const lerp=(a,b,t)=>a+(b-a)*t;
const zero=[0,0,0,0];
function beat(keys,t){
 for(let i=1;i<keys.length;i++)if(t<=keys[i][0])return keys[i-1][1].map((v,j)=>lerp(v,keys[i][1][j],smooth((t-keys[i-1][0])/(keys[i][0]-keys[i-1][0]))));
 return keys.at(-1)[1];
}
export function motionMemory(){return {lastStrike:null,index:-1,time:null}}
// Hold only the attacking rig at its contact pose. The battle, target,
// commands and nearby actors keep running on their own clocks.
export function attackBeat(index,elapsed,span,critical,weight=1){
 const n=index%6;
 const stop=Math.min(span*.23,(critical?.061:[.027,.014,.033,.045,.038,.018][n])*clamp(weight,.82,1.15));
 const q=clamp((elapsed-stop)/Math.max(.001,span-stop));
 const release=critical?.44:[.36,.27,.47,.42,.52,.22][n];
 // The quick second release and delayed third follow-through read as a phrase.
 return q<release?.54*(q/release):.54+.46*(q-release)/(1-release);
}
function approachBeat(u,winding,ordinal){
 const {strike,windup,locomotion,stepDuration}=u;
 if(!winding&&strike?.finishing)return 'finish';
 const at=winding?windup.at+windup.duration:strike?.at;
 const previous=winding?strike?.at:at-strike?.interval;
 const landed=locomotion?.at+stepDuration;
 if(at>=landed&&at-landed<.62&&(!ordinal||landed>previous))return 'arrival';
 if(!ordinal)return 'opening';
 return at-previous>0&&at-previous<.70?'volley':'reset';
}
const lowerBody=new Set(['pelvis','left_thigh','left_shin','left_foot','right_thigh','right_shin','right_foot']);
export function planMotion(id,u,p,now,battle,motion,durations,memory,options={}){
 if(memory.time!==null&&now<memory.time-1e-7)memory.skillTakes?.clear();
 const take=motion.skillId&&!options.reduced&&!options.showcase&&!options.terminal
   ?skillTake(memory,motion):undefined;
 if(!motion.walk)return planLayer(id,u,p,now,battle,motion,durations,memory,options,take);
 // Keep the real route history, including corners and the final plant.
 // The concurrent gesture runs on its own release clock and must never
 // clear the walker's last step or advance the strike sequence twice.
 const step=planLayer(id,u,p,now,battle,motion.walk,durations,memory,options);
 if(!step)return null;
 const gesture=planLayer(id,u,p,now,battle,motion,durations,motionMemory(),options,take);
 for(const joint of lowerBody)gesture.offsets[joint]=step.offsets[joint];
 const {clip,t,weight,shift,stride,accent,rewind,gait}=step;
 return {...gesture,clip,t,weight,shift,stride,accent,rewind,gait,stepBlend:step.blend};
}
// Add a catch on the landing without restarting the dodge/skill clip or
// borrowing an attack pose. Fused arms follow the torso as a single piece.
function relockPose(plan,id,u,c,lock){
 const {shoulder,gaze,weight,land}=lock;
 const {kind,hand,shot,family}=attackFitting(id,0,u.rng);
 const heavy=family==='heavy'||kind==='lob';
 const lift=kind==='spell'?14:kind==='bow'?10:heavy?6:shot?11:7;
 const lean=kind==='spell'?-3:heavy?7:shot?4:6;
 const add=(joint,x,y,z)=>{
   const v=plan.offsets[joint]??=[0,0,0];
   v[0]+=x;v[1]+=y;v[2]+=z;
 };
 add('chest',lean*weight+3*land,shoulder,hand*(kind==='bow'?5:2)*weight);
 add('head',-lean*.72*weight-2*land,gaze,-hand*weight);
 if(!joinedArms(id)){
   const side=hand>0?'right':'left',free=c.arms[hand>0?0:1];
   if(free){
     add(side+'_upper_arm',-lift*weight*free,0,-hand*land*3*free);
     add(side+'_forearm',-(shot?5:9)*weight*free,0,0);
   }
 }
 plan.relock={kind,weight,land};
}
function planLayer(id,u,p,now,battle,motion,durations,memory,options,take){
 const c=ROSTER_MOTION[id];if(!c)return null;
 const rewind=memory.time!==null&&now<memory.time-1e-7;
 if(rewind){memory.previousStrike=null;memory.lastStrike=null;memory.index=-1}
 memory.time=now;
 const strike=u.strike,elapsed=age(now,strike?.at);
 if(strike&&elapsed>=0&&memory.lastStrike!==strike.at){
   memory.previousStrike=strike.interval>0?strike.at-strike.interval:memory.lastStrike;
   memory.lastStrike=strike.at;
   memory.index=Number.isInteger(strike.take)?attackPose(id,u.deployment,strike.take)
     :Number.isInteger(strike.beat)?strike.beat%4:(memory.index+1)%4;
 }
 const name=motion.name,d=durations[name]||1,progress=clamp(motion.time/d);
 let shift=[0,0],bodyTime=progress;
 let step=Math.max(0,memory.index),idx=step%3,clip=name,t=motion.time,phase=name,variant=null,weight=1,blend=.10,ground=true,effect=null;
 const offsets={},set=(k,x,y=0,z=0)=>offsets[k]=[x,y,z];
 const result=()=>({revision:POLISH_REV,style:c.style,name,clip,t,phase,variant,variantIndex:variant===null?null:idx,weight,blend,ground,offsets,shift,effect,rewind});
 if(options.reduced||(options.showcase&&!motion.skillId&&name!=='hit')){
   blend=0;ground=false;
   const plan=result();
   if(options.reduced&&!options.showcase&&name==='guard'){
     braceGuard(id,plan,c,0,true);plan.blend=0;plan.ground=true;
   }
   return plan;
 }
 const style=bodyStyle(u.role);
 const wa=age(now,u.windup?.at),wd=Math.max(.001,u.windup?.duration||.18);
 // A three-beat weight transfer crosses six authored stances. It changes
 // recovery and preparation only, never the scheduled instant of contact.
 const winding=!options.terminal&&['idle','guard','attack','critical'].includes(name)&&preparing(u,now);
 // A standalone preview can supply preparation and contact separately.
 // Keep its next pose in sequence when there is no battle stamp to read.
 const linked=winding&&elapsed>=wa;
 const next=Number.isInteger(strike?.beat)?(linked?(strike.beat+1)%12:0):(memory.index+1)%4;
 // No renderer counters for live strikes. The initial preparation precedes
 // its first take. Legacy clip previews with no stamps retain their cycle.
 const ordinal=winding?(linked&&Number.isInteger(strike?.take)?strike.take+1
   :!strike&&u.deployment!=null?0:null):strike?.take;
 const count=ordinal??(winding?next:(strike?.beat??step));
 const accent=strike?.finishing&&!winding?'finish':['plant','check','drive'][count%3];
 if(winding){
   step=ordinal==null?count%4:attackPose(id,u.deployment,ordinal);
   idx=step%3;variant=c.variants[idx];clip='attack';phase='windup';
   const anticipation=clamp(wa/wd);
   const gather=clamp([.47,.31,.57,.64,.59,.24][step]+style.gather+(accent==='drive'?.11:accent==='check'?-.12:0),.13,.86);
   bodyTime=anticipation<gather?.69*smooth(anticipation/gather):.69+.31*smooth((anticipation-gather)/(1-gather));
   const q=smooth(bodyTime),v=c.beats[idx];t=(durations.attack||.42)*c.contact*.84*q;
   set('chest',-v[0]*.42*q,-v[1]*.55*q,-v[2]*.25*q);
   set('pelvis',-v[0]*.13*q,-v[1]*.18*q);weight=.83;blend=.075;
 }else if(name==='attack'||name==='critical'){
   variant=c.variants[idx];const critical=name==='critical',k=critical?1.23:1;
   const span=Math.min(d,Math.max(.20,strike?.duration||.30)*(critical?1.72:1.22));
   const hold=accent==='finish'?Math.min(.055,span*.16):0;
   const q=releaseTime(attackBeat(step,Math.max(0,elapsed-hold),span-hold,critical,c.weight),style);
   // Contact pose starts at the real impact timestamp. Subsequent hits
   // restart the next authored variant instead of inventing a new strike.
   bodyTime=q;
   t=d*lerp(critical?.46:c.contact,1,smooth(q));phase=q<.22?'impact':q<.68?'follow-through':'recover';
   const a=c.beats[idx].map(v=>v*k),v=beat([[0,a],[.24,a.map(n=>n*.63)],[.58,[-a[0]*.18,-a[1]*.2,a[2]*.18,-a[3]*.15]],[1,zero]],q);
   set('chest',v[0],v[1],v[2]);set('pelvis',v[0]*.32,v[1]*.34,-v[2]*.30);set('head',-v[0]*.32,-v[1]*.25);
   set('right_upper_arm',v[3]*c.arms[0],v[1]*.22*c.arms[0],-v[2]*.30*c.arms[0]);
   set('left_upper_arm',-v[3]*c.arms[1]*(id==='U06'||id==='U17'?1:.36),-v[1]*.14*c.arms[1],v[2]*.20*c.arms[1]);
   const knee=Math.abs(v[0])*.30*c.weight;set('right_thigh',-knee);set('left_thigh',-knee*.75);set('right_shin',knee*1.6);set('left_shin',knee*1.3);
   weight=critical?.80:.84;blend=.035;
 }else if(name==='walk'){
   weight=c.stride;
 }else if(name==='idle'){
   const rest=restCycle(id,u,now),machine=id[0]==='M';
   // Decouple the breath from the source loop and suppress organic bob
   // on mechanical rigs. Keep the lead foot and the stance profile.
   t=0;bodyTime=0;
   const a=machine?0:(rest.air-.5)*Math.PI,b=c.guard;
   set('chest',b[0]*.36+Math.sin(a)*1.7,b[1]*.26,b[2]*.30);set('head',-b[0]*.20,Math.sin(a+b[1]*.07)*2.5);set('pelvis',b[0]*.12);weight=.75;

 }else if(name==='hit'){
   // Build recoil from the bind pose, without a second generic stagger.
   weight=0;blend=.022;
 }else if(name==='cast'||name==='skill'||name==='dodge'&&motion.skillId){
   const casting=name==='cast';
   effect=motion.effect||c.skill;
   variant=poseSkill(motion.skillId,casting,progress,c,set,v=>{shift=v});
   if(variant){
     phase=casting?'gather':progress<.18?'release':progress<.56?'follow-through':'recover';
     weight=0;blend=casting?.034:.026;
   }else {
     const amount=casting?smooth(progress):1-smooth(progress);
     set('chest',(casting?-4:8)*amount,7*amount);
     set('pelvis',3*amount,3*amount);set('right_upper_arm',-8*c.arms[0]*amount);
     weight=.8;blend=.075;
   }
 }else if(name==='death'){
   t=d*Math.pow(progress,c.weight>1?1.12:c.weight<.8?.86:1);ground=false;blend=0;
 }else if(['deploy','retreat','dodge','heal'].includes(name)){
   const a=Math.sin(Math.PI*progress);set('chest',name==='deploy'?4*c.weight*a:name==='heal'?-3*a:2*a);weight=.92;blend=name==='deploy'?0:.08;
 }
 // Distinguish the new front line from the two-handed sighting stance.
 if(id==='U14'&&phase==='idle'){
   const [x,y,z]=offsets.chest;
   set('chest',x+3,y-8,z-3); // Keep both hands attached to the joined model.
 }
 if(id==='U18'&&phase==='idle'){
   const strength=.43;
   set('left_upper_arm',-20*strength,-9*strength,7*strength);
   set('left_forearm',-17*strength,0,4*strength);
 }
 const plan=result();
 if(name==='walk'&&motion.stride!=null){
   plan.stride=motion.stride;
   plan.blend=Math.min(.075,(u.stepDuration||.5)*.21);
 }
 if(!motion.skillId&&phase!=='guard')stageBody(id,c,plan,bodyTime,name==='critical');
 const approach=ordinal!=null&&(winding||name==='attack'||name==='critical')?approachBeat(u,winding,ordinal):undefined;
 fitMotion(id,plan,motion,bodyTime,now,u.entryAt,step,u.rng,approach);
 if(!options.showcase&&!options.terminal&&(phase==='guard'||(
    ['attack','critical','hit'].includes(name)&&guarding(u,p,battle)))){
   braceGuard(id,plan,c,now);
 }
 if(phase==='idle')plan.rest=restCycle(id,u,now);
 finishMotion(id,plan,motion,bodyTime,now);
 if((name==='skill'||name==='cast')&&plan.delivery?.skill&&!options.showcase&&!options.terminal){
   if(guarding(u,p,battle)){
     // The guard solve owns both feet. Keep the skill's reach for the
     // second solve so an active shield can still open above the stance.
     const {chest,head=[0,0,0]}=plan.offsets,reach=plan.delivery.e;
     braceGuard(id,plan,c,now);
     plan.delivery.e=reach;
     for(let i=0;i<3;i++){
       plan.offsets.chest[i]+=.54*chest[i];
       plan.offsets.head[i]+=.54*head[i];
     }
   }
   phraseSkill(plan,take,c);
 }
 lifeMotion(id,plan,u,p,now,battle,bodyTime,memory,motion.startedAt==null?options:{...options,releasedAt:motion.startedAt});
 if(p.field&&!options.showcase&&!options.terminal&&!options.reduced){
   layerForced(id,plan,u,p,now,battle,options);
   if(!plan.forced&&p.pivot)articulatePivot(plan,p.pivot);
   layerStatus(id,plan,u,p,now,battle,options);
   layerVolley(id,plan,u,p,now,battle,memory);
   layerCombatRest(id,plan,u,p,now,battle,memory);
   layerPresence(id,plan,u,p,now,battle);
 }
 if(p.field&&p.relock&&!options.terminal&&!options.showcase&&
    (name==='dodge'||name==='skill'||name==='idle'||name==='walk'))
   relockPose(plan,id,u,c,p.relock);
 if(!options.terminal&&!motion.skillId){
   if(plan.delivery?.attack)plan.rhythm=accent;
   exchangePose(id,u,plan,now,bodyTime,memory.previousStrike??NaN);
   transfer(plan,u,style);
   if(!options.showcase){
     const arrival=arrivalStep(plan,u,p,now);
     if(arrival)plan.arrival=arrival;
     recoverStrike(plan,u);
   }
   if(p.field)finishExchange(plan,p,u,now,plan.delivery?.hand??attackFitting(id,step,u.rng).hand,!c.arms.some(Boolean));
 }
 if(!options.terminal&&!options.showcase&&Number.isFinite(u.healedAt))
   layerRecovery(plan,id,now-u.healedAt,durations.heal);
 if(!options.terminal&&name!=='dodge'&&(name==='hit'||u.impact?.result)){
   layerContact(plan,contactPose(u,now,p.yaw,c.weight),c);
 }
 // Apply upper-body inertia to the freshly sampled gesture. The planted
 // feet, contact solver and grip constraints are all evaluated afterwards.
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&!motion.skillId)
   globalThis.CoriumBattleArt?.articulate(plan,u,p,now,battle);
 return plan;
}
// Actual bone poses, evaluated on each instance. Never mutate shared clips.
const footIndexCache=new WeakMap();
export function makePoseRig(T,scene,motions,id){
 if(!ROSTER_MOTION[id])return null;
 const nodes=new Map();scene.traverse(o=>{if(o.isBone)nodes.set(o.name,o)});
 if(nodes.size!==15)throw Error('Polish joint count '+id);
 const rest=new Map([...nodes].map(([k,b])=>[k,{q:b.quaternion.clone(),p:b.position.clone(),s:b.scale.clone()}]));
 const samplers=new Map();
 for(const [name,clip] of motions){
   const tracks=clip.tracks.map(tr=>{
     const i=tr.name.lastIndexOf('.'),node=nodes.get(tr.name.slice(0,i)),prop=tr.name.slice(i+1);
     if(!node||!['quaternion','position','scale'].includes(prop))throw Error('Polish track '+id+'/'+tr.name);
     return {node,prop,sample:tr.createInterpolant(new Float32Array(tr.getValueSize()))};
   });samplers.set(name,tracks);
 }
 const feet=[];
 scene.traverse(m=>{if(!m.isSkinnedMesh)return;let sample=footIndexCache.get(m.geometry);
   if(!sample){
     // A long staff, a shield edge or a hem can sit below a crouching boot.
     // Only vertices bound to the feet can raise a braced unit off the ground.
     const {position:p,skinIndex:bones,skinWeight:weights}=m.geometry.attributes;
     const low=[],boots=[],isFoot=m.skeleton.bones.map(b=>b.name.endsWith('_foot'));
     for(let j=0;j<p.count;j++)if(p.getY(j)<.16){
       low.push(j);
       for(let k=4*j;k<4*j+4;k++)if(isFoot[bones.array[k]]&&weights.array[k]>.65){boots.push(j);break}
     }
     const stride=(a,n=96)=>{const step=Math.max(1,Math.ceil(a.length/n));return a.filter((_,i)=>i%step===0)};
     sample={...soleProfile(m,boots),support:supportVertices(m.geometry,m.skeleton.bones),ids:stride(low),landing:id[0]==='M'?stride(low,384):null,soles:stride(boots.length?boots:low)};
     footIndexCache.set(m.geometry,sample);
   }
   feet.push({mesh:m,...sample})});
 return {id,nodes,rest,samplers,feet,memory:motionMemory(),time:null,key:null,transition:null,euler:new T.Euler(),delta:new T.Quaternion(),v:new T.Vector3(),inverse:new T.Matrix4()};
}
function updateWorld(row){row.g.updateWorldMatrix(true,false);row.g.updateMatrixWorld(true)}
function floorOf(row,r,planted=false,landing=false,fall=false,relief=null){
 updateWorld(row);r.inverse.copy(row.body.matrixWorld).invert();let y=Infinity;
 for(const {mesh,ids,soles,landing:contact,support,contacts} of r.feet){
   const vertices=fall?support:landing&&contact?contact:(r.walking||r.arrivalContact)&&contacts?contacts:planted?soles:ids;
   for(const j of vertices){
     mesh.getVertexPosition(j,r.v).applyMatrix4(mesh.matrixWorld).applyMatrix4(r.inverse);
     y=Math.min(y,r.v.y-(relief?relief(r.v.x,r.v.z):0));
   }
 }
 return y;
}
// Wide stances can have a boot well off the ankle axis.
// Cache both sole centres in body space and the scratch vectors once.
function pivotBoot(r,side){
 const ankle=r.rest.get('pelvis').p.clone();
 for(const part of ['thigh','shin','foot'])ankle.add(r.rest.get(side+part).p);
 const sole=ankle.clone();
 for(const {bounds} of r.feet){
   const b=bounds[side+'foot'];
   if(!Number.isFinite(b.ground))continue;
   sole.x=(b.x0+b.x1)*.5;
   sole.z=(b.z0+b.z1)*.5;
   break;
 }
 return {sign:side==='left_'?1:-1,sole,tip:sole.clone().sub(ankle),radius:Math.hypot(sole.x,sole.z),
   thigh:r.nodes.get(side+'thigh'),shin:r.nodes.get(side+'shin'),foot:r.nodes.get(side+'foot'),
   leg:ankle.clone(),reach:ankle,at:sole.clone(),toe:r.delta.clone()};
}

function pivotLeg(r,hip,boot,step,plant){
 const {thigh,shin,foot,sign,sole,tip,leg,reach,at,toe}=boot;
 const {turn,pivot,toeYaw}=step,axis=r.v.set(0,1,0);
 toe.copy(thigh.quaternion).multiply(shin.quaternion).multiply(foot.quaternion);
 toe.premultiply(r.delta.setFromAxisAngle(axis,toeYaw));
 if(!plant){
   // Lift the free knee through the turn. Its sole levels again just
   // before the stance takes the load of the follow-through.
   shin.rotateX(.71*pivot);
   thigh.rotateX(-.355*pivot);
 }
 leg.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position).applyQuaternion(thigh.quaternion);
 at.copy(tip).applyQuaternion(toe).add(leg).add(thigh.position).applyQuaternion(hip.quaternion).add(hip.position);
 reach.copy(sole).applyAxisAngle(axis,turn).sub(at);
 reach.y=0;
 reach.multiplyScalar(pivot);
 if(plant){
   const weight=at.copy(reach).multiplyScalar(.365).clampLength(0,.109*pivot);
   hip.position.add(weight);
   reach.sub(weight);
 }
 // Rotate the chain as a unit. Limit lateral travel so the boot cannot
 // cross under the opposite knee. Bone lengths and grip stay unchanged.
 reach.clampLength(0,(plant?.198:.218)*pivot);
 reach.applyQuaternion(r.delta.copy(hip.quaternion).invert());
 const room=Math.max(0,leg.x*sign+(plant?.073:.016));
 reach.x=sign*Math.max(-room,reach.x*sign);
 const aim=reach.add(leg).normalize();
 thigh.quaternion.premultiply(r.delta.setFromUnitVectors(leg.normalize(),aim));
 foot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert().multiply(toe);
}

// Let the hips trail the strike. Hold the upper body at the resolved yaw.
function landStep(r,step){
 const hip=r.nodes.get('pelvis'),chest=r.nodes.get('chest');
 const {load,hipYaw}=step,hold=1-load;
 const origin=r.rest.get('pelvis');
 const axis=r.v.set(0,1,0),rotate=r.delta.setFromAxisAngle(axis,hipYaw);
 chest.quaternion.premultiply(hip.quaternion);
 if(step.kind){
   // Keep the guard crouch and current skill reach. The shoulders catch
   // up before the hips, with a small independent look over the shoulder.
   rotate.setFromAxisAngle(axis,hipYaw*hold);
   hip.quaternion.premultiply(rotate);
   hip.position.applyQuaternion(rotate);
   const lag=step.shoulder*hold;
   chest.quaternion.premultiply(rotate.setFromAxisAngle(axis,lag));
   r.nodes.get('head').quaternion.premultiply(rotate.setFromAxisAngle(axis,-lag*.68));
 }else{
   const start=axis.copy(origin.p).applyQuaternion(rotate);
   hip.position.lerp(start,hold);
   hip.quaternion.slerp(rotate.multiply(origin.q),hold);
   for(const key of lowerBody){
     if(key==='pelvis')continue;
     const bone=r.nodes.get(key);
     bone.quaternion.slerp(r.rest.get(key).q,hold);
   }
 }
 chest.quaternion.premultiply(r.delta.copy(hip.quaternion).invert());
 if(!step.pivot)return;
 const boots=r.pivotFeet??=[pivotBoot(r,'right_'),pivotBoot(r,'left_')];
 // Use the last support unless the other boot is already much closer to
 // the turning axis. The same choice applies when seeking into the move.
 let index=firstBoot(r.id)>0?1:0;
 if(boots[index].radius>boots[1-index].radius+.025)index=1-index;
 pivotLeg(r,hip,boots[index],step,true);
 pivotLeg(r,hip,boots[1-index],step,false);
}

// Only the upper body can borrow time from an adjacent pose. The gait,
// support leg and release clock still belong to the event on this frame.
// Anchor to the receipt (not the first frame we happened to paint).
export function poseHandoff(from,plan,u,motion,now){
 const striking=from==='attack'||from==='critical'||from==='windup';
 if(striking&&motion.skillId==='C09'&&plan.name==='dodge'){
   // Push off immediately, turn the shoulders, then take up the arms.
   return {at:motion.startedAt??now,head:.034,chest:.058,arms:.081,start:.32};
 }
 if(striking&&plan.phase==='idle'){
   // The eyes are free to watch again while the equipment settles.
   return {at:now,head:.078,chest:.127,arms:.162,start:0};
 }
 if(from!=='walk'&&from!=='dodge'&&from!=='relock')return;
 if(plan.phase==='windup'){
   const span=Math.min(.094,Math.max(.001,u.windup?.duration??.18));
   return {at:u.windup?.at??now,head:.48*span,chest:.79*span,arms:span,start:0};
 }
 if(plan.phase==='impact'&&plan.delivery?.attack){
   // A zero-windup contact already owns both grips and the torso. The
   // neck alone absorbs the last part of the change in direction.
   return {at:u.strike?.at??now,head:.045,chest:0,arms:0,start:.65};
 }
}
export function handoffWeight(handoff,key,now,base){
 if(!handoff||lowerBody.has(key))return base;
 const span=key==='head'?handoff.head:key==='chest'?handoff.chest:handoff.arms;
 if(!span)return base;
 const lead=!handoff.arms?1:key==='head'?2:key==='chest'?1.5:1;
 return lerp(lead*handoff.start,1,smooth((now-handoff.at)/span));
}

export function applyPolishedPose(T,row,u,p,now,battle,motion,options){
 const r=row.external.polish;if(!r)return false;
 const plan=planMotion(r.id,u,{...p,yaw:row.g.rotation.y},now,battle,motion,row.external.durations,r.memory,options);
 // A short, local advance closes the gap between two adjacent models.
 // Blend it with the pelvis, so an interrupt never teleports the rear foot.
 // Blend on assigning or cancelling a stance, even when the clip stays idle.
 const beat=plan.name==='idle'&&(plan.company?.kind||plan.culture?.kind||plan.alert?.kind||plan.fieldStrain?.kind);
 const stance=plan.accent?.startsWith('order-')?'/'+plan.accent:beat?'/'+beat:'';
 const key=(motion.skillId||'')+'/'+(motion.startedAt??'')+'/'+plan.clip+'/'+(plan.variantIndex??'-')+'/'+(plan.phase==='windup'?'windup':plan.name)+stance,rewind=plan.rewind;
 if(plan.name==='idle'&&r.key?.endsWith('/guard')&&plan.blend)plan.blend=.20;
 if(options.terminal&&r.time!==null)plan.blend=plan.name==='death'?.068:.095;
 const walking=plan.clip==='walk';
 const field=p.field&&battle?.phase==='action'&&battle.winner==null&&u.live!==false&&!u.hidden&&
   !options.reduced&&!options.terminal&&!options.showcase&&!plan.forced&&!plan.delivery?.brace;
 if(rewind||options.reduced||options.showcase||r.time!==null&&(now-r.time>=.25||r.deployment!==u.deployment))r.transition=r.stepBlend=null;
 else if(key!==r.key&&r.time!==null&&now>=r.time&&plan.blend>0){
   r.transition={at:now,span:plan.blend,planted:r.planted,
     handoff:field?poseHandoff(r.lastPose,plan,u,motion,now):null,
     from:new Map([...r.nodes].map(([k,b])=>[k,{q:b.quaternion.clone(),p:b.position.clone(),s:b.scale.clone()}]))};
   // Starting or ending a gesture neither restarts nor cuts short the
   // transition into the first step, even on the very next frame.
   if(!walking)r.stepBlend=null;
   else if(!r.walking)r.stepBlend=motion.walk?{...r.transition,span:plan.stepBlend}:r.transition;
 }
 if(!field&&r.transition)r.transition.handoff=null;
 r.lastPose=field?(plan.relock?'relock':plan.phase==='windup'?'windup':plan.name):null;
 r.deployment=u.deployment;
 // The trailing equipment can dip below an ankle as the shoulders tuck.
 // Follow the boots for the entire slip, including the last landing frame.
 r.arrivalContact=!!plan.arrival||!!plan.turnStep||field&&motion.skillId==='C09'&&plan.name==='dodge'||
   plan.name==='hit'&&!options.showcase&&!options.reduced&&!plan.delivery?.brace;
 r.key=key;r.time=now;r.planted=!!plan.delivery?.brace;r.walking=walking;
 for(const [k,b] of r.nodes){const a=r.rest.get(k);b.quaternion.copy(a.q);b.position.copy(a.p);b.scale.copy(a.s)}
 // A left-leading rig samples the opposite arm swing of the same loop.
 const sampleTime=plan.gait?((1+plan.gait.phase+(plan.gait.lead<0?.5:0))%1)*row.external.durations.walk:plan.t;
 for(const tr of r.samplers.get(plan.clip)||[]){
   if(motion.walk&&!lowerBody.has(tr.node.name)||plan.gait&&lowerBody.has(tr.node.name))continue;
   const v=tr.sample.evaluate(Math.max(0,sampleTime));tr.node[tr.prop].fromArray(v);if(tr.prop==='quaternion')tr.node.quaternion.normalize();
 }
 // Dedicated skill poses own their neutral frame, including the pelvis.
 const hip=r.nodes.get('pelvis');
 if(plan.weight===0)hip.position.copy(r.rest.get('pelvis').p);
 const baseline=plan.ground?(plan.gait||plan.weight===0?0:floorOf(row,r)):null;
 for(const [k,b] of r.nodes){
   const a=r.rest.get(k);
   if(plan.weight!==1){r.delta.copy(a.q).invert().multiply(b.quaternion).normalize();b.quaternion.copy(a.q).multiply(new T.Quaternion().identity().slerp(r.delta,plan.weight));b.quaternion.normalize()}
   const v=plan.offsets[k];if(v){r.euler.set(v[0]*Math.PI/180,v[1]*Math.PI/180,v[2]*Math.PI/180,'XYZ');r.delta.setFromEuler(r.euler);b.quaternion.multiply(r.delta).normalize()}
 }
 if(plan.linked){
   const {limb,pose,amount}=plan.linked;
   for(const [i,part] of ['upper_arm','forearm','hand'].entries()){
     const b=r.nodes.get(limb+'_'+part);
     r.euler.setFromQuaternion(b.quaternion,'XYZ');
     r.euler.x=lerp(r.euler.x,pose[i]*Math.PI/180,amount);
     b.quaternion.setFromEuler(r.euler);
   }
 }
 if(plan.rest&&r.id[0]!=='M'){
   const {air,late}=plan.rest;
   const chest=r.nodes.get('chest');
   chest.position.y+=.011*air;
   chest.scale.x*=1+.012*air;chest.scale.z*=1+.024*air;
   for(const l of ['left_','right_'])r.nodes.get(l+'upper_arm').position.y+=.006*late;
 }
 hip.position.x+=plan.shift[0];hip.position.z+=plan.shift[1];
 const v=plan.delivery;
 if(plan.balance)hip.position.z+=plan.balance.travel;
 deliver(T,r,v,plan.balance);
 // Fade into the authored idle stance over the last fraction of travel.
 const weight=plan.gait?.load;
 const relief=weight&&p.footRelief?(weight===1?p.footRelief:(x,z)=>weight*p.footRelief(x,z)):null;
 if(plan.gait)placeFeet(T,r,plan.gait,row.g.scale.z,relief);
 let blend=1;
 if(r.transition||r.stepBlend){
   if(r.transition)blend=smooth((now-r.transition.at)/r.transition.span);
   if(plan.phase==='impact'||plan.phase==='release'||plan.name==='hit')blend=Math.max(.90,blend);
   const stride=r.stepBlend?smooth((now-r.stepBlend.at)/r.stepBlend.span):1;
   const handoff=r.transition?.handoff;
   for(const [k,b] of r.nodes){
     const leg=walking&&lowerBody.has(k),amount=1-(leg?stride:handoffWeight(handoff,k,now,blend));
     if(amount===0)continue;
     const a=(leg?r.stepBlend:r.transition).from.get(k);
     b.quaternion.slerp(a.q,amount);b.position.lerp(a.p,amount);b.scale.lerp(a.s,amount);
   }
   if(blend>=1&&(!handoff||now-handoff.at>=Math.max(handoff.head,handoff.arms)))r.transition=null;
   if(stride>=1)r.stepBlend=null;
 }
 // A contact can interrupt the handoff before the wrists finish blending.
 // Fit to the actual sampled bones, leaving the lower-body solve untouched.
 if(field)settleUpperBody(T,r,plan,u,p,now,row.g);
 if(plan.arrival)landStep(r,plan.arrival);
 else if(plan.pivot&&plan.pivot.kind!=='cast')landStep(r,plan.pivot);
 else if(plan.turnStep)applyTurnStep(T,r,plan);
 let correction=0;
 if(plan.collapse){
   const low=floorOf(row,r,false,false,true);
   if(Number.isFinite(low)){
     const settle=smooth((motion.time-.025)/.095);
     // A boot or a long hem can point below a seated pelvis. Seat the
     // trunk before allowing a trailing tip to raise the whole silhouette.
     const cap=plan.collapse==='kneel'||plan.collapse==='shutdown'?.235:.135;
     const ceiling=lerp(.52,cap,plan.settle);
     correction=clamp(Math.min(.003-low,ceiling-hip.position.y),-.49,.13)*settle;
     hip.position.y+=correction;
   }
 }else if(plan.ground&&Number.isFinite(baseline)){
   const folding=plan.delivery?.fold!=null;
   const y=floorOf(row,r,!!plan.gait||r.planted||r.transition?.planted||!!v?.attack,folding,false,relief);
   if(Number.isFinite(y)){
     const travel=folding?.46:.17;
     correction=clamp(baseline-y,-travel,travel);
     hip.position.y+=correction;
   }
 }
 updateWorld(row);
 const shadow=row.external.shadow;
 if(shadow){
   const origin=r.rest.get('pelvis').p;
   shadow.scale.set(1+(plan.settle||0)*.38,1+(plan.settle||0)*.52,1);
   shadow.position.z=.76*(hip.position.z-origin.z);
   shadow.position.x=.76*(hip.position.x-origin.x);
 }
 const signature=['pelvis','chest','right_upper_arm','left_upper_arm','right_thigh','left_shin'].flatMap(k=>r.nodes.get(k).quaternion.toArray().map(n=>Math.round(n*10000)));
 row.g.userData.unitArt.motion=motion.name;
 row.g.userData.unitArt.motionPolish={revision:plan.revision,style:plan.style,travel:plan.shift,rhythm:plan.rhythm,delivery:v?.attack?v.kind:undefined,balance:plan.balance,focus:plan.focus,cross:plan.cross,recovery:plan.recovery,habit:plan.habit,
   watch:plan.watch,turnStep:plan.turnStep,presence:plan.presence,volley:plan.volley,combatRest:plan.combatRest,
   temperament:plan.temperament,personal:plan.personal,relock:plan.relock,forced:plan.forced,status:plan.status,pivot:plan.pivot,nearStride:plan.nearStride,company:plan.company,culture:plan.culture,duel:plan.duel,turnWeight:plan.turnWeight,
   alert:plan.alert,fieldStrain:plan.fieldStrain,inertia:plan.inertia,outcome:plan.outcome,exchange:plan.exchange,strain:plan.strain,skillId:motion.skillId,variant:plan.variant,phase:plan.phase,accent:plan.accent,plantAge:plan.plantAge,collapse:plan.collapse,variation:plan.variation,reaction:plan.reaction,responseIndex:plan.responseIndex,braced:!!plan.delivery?.brace,clip:plan.clip,blend,groundCorrection:correction,signature};
 return true;
}
