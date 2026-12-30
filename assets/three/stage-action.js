import {firstBoot,placeFeet,soleProfile} from './stage-walk.js?rev=6e7b8ab91107ffadfc';
import {applyTurnStep} from './turn-step.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {layerPresence} from './field-presence.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {layerVolley} from './volley-motion.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {layerCombatRest} from './combat-rest.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {layerStatus} from './status-motion.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {articulatePivot} from './field-direction.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {layerForced} from './forced-motion.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {finishExchange} from './battle-life.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {supportVertices} from './final-pose.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {hitSpan,contactPose,layerContact,layerRecovery,exchangePose} from './impact-art.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
// Union v1.321: authored per-unit motion overlays on approved 15-joint GLBs.
// No extra hits, gameplay timing changes, root-cell motion or changed source bytes.
export const POLISH_REV='union-action-v1321';
import {restCycle} from './crew-motion.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {bodyStyle,releaseTime,transfer,arrivalStep,recoverStrike} from './combat-footwork.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {guarding,preparing} from './elite-motion-events.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {joinedArms,attackFitting,attackPose,fitMotion,deliver,braceGuard} from './armament.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {lifeMotion} from './stage-life.js?rev=6e7b8ab91107ffadfc';
import {stageBody,finishMotion,settleUpperBody} from './elite-performance.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {FIELD_MOTION,poseSkill,skillTake,phraseSkill} from './combat-choreography.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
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
function salvoSpacing(id){
  if(id==='U10'||id==='U14')return .055;
  if(id==='U04'||id==='U13'||id==='B19')return .074;
  return 0;
}
function kineticPhrase(id,plan,u,p,now,c,motion){
  if(u.live===false||u.hidden||u.curhp<=0||p.forced||p.miss||p.relock||p.backStep||
    plan.forced||plan.relock||plan.pivot||plan.turnStep||plan.outcome||plan.collapse)return;
  const v=plan.delivery,fire=v?.attack,skill=v?.skill&&plan.name!=='dodge';
  const impact=plan.reaction&&u.impact;
  if(!fire&&!skill&&!impact)return;
  const linked=joinedArms(id),machine=id[0]==='M';
  const add=(key,x,y,z)=>{
    const a=plan.offsets[key]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  };
  const upper=(pitch,turn,bank,nod)=>{
    add('chest',pitch,turn,bank);
    add('head',nod-.72*pitch,-.75*turn,-.68*bank);
  };
  // Give the off hand a separate recovery. Two-handed weapons use a
  // shared translation of the fitted grip, not opposing elbow rotations.
  const grip=(lead,other)=>{
    if(!linked&&!v.brace)v.kineticGrip={lead,other};
  };
  const pulse=(t,a,b,d)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(d-b)));
  const strength=(p.moving||motion.walk ? .54:1)*(v?.brace ? .46:1);
  if(fire){
    const {kind,hand:h,family,prep}=v,s=u.strike;
    const t=v.t;
    if(t>0&&t<1&&(prep||s?.result!=='evade')){
      const previous=prep?s?.at:s?.at-s?.interval;
      const strike=prep?u.windup?.at+u.windup?.duration:s?.at;
      const run=strike-previous>0&&strike-previous<.62;
      const take=Number.isInteger(s?.take)?s.take+(prep?1:0):v.i;
      // Dual rigs already change hands in attackFitting. Multiplying by
      // stroke parity here would cancel their alternating shoulder lead.
      const dual=family==='dual'||family==='fist'||family==='twin';
      const lead=dual?h:(take%2?-1:1)*h;
      const k=strength*(plan.name==='critical'?1.23:1)*(impact ? .66:1)*(run ? .85:1);
      const ready=prep?k*pulse(t,0,run?.42:.60,1):0;
      const beat=(a,b,d)=>prep?0:k*pulse(t,a,b,d);
      const heavy=family==='heavy'||kind==='lob'||kind==='slam';
      // Delay the mass of long and heavy weapons relative to the hands.
      const drive=beat(0,heavy?.26:.155,heavy?.59:.45);
      const brake=beat(.18,heavy?.52:.405,.81);
      const settle=beat(.48,machine?.68:.735,1);
      if(kind==='bow'||kind==='spell'){
        const bow=kind==='bow';
        const release=beat(0,bow?.09:.23,bow?.44:.58);
        const cast=release-.57*brake;
        upper((bow?-4:8)*cast-5*ready+2*settle,h*(bow?14:10)*(ready-cast),
          h*(4*cast-3*brake),3*settle);
        grip([h*.018*brake,.032*ready,.038*cast,-6*ready,4*h*cast,0],
          [h*-.047*release,.023*brake,(bow?-.079:.054)*release,9*cast,0,-h*10*release]);
      }else if(v.shot){
        const aim=kind==='aim',single=family==='dual'||family==='device';
        // A short shoulder reset separates the muzzle pulses. Sample the
        // public shot age in seconds, independently of the animation rate.
        const gap=prep||!s?0:salvoSpacing(id),age=now-s?.at;
        const press=q=>pulse(q,0,.018,.055);
        const kick=gap?k*(press(age)+.78*press(age-gap)+
          (gap===.055?.92*press(age-gap*2):0)):beat(0,single?.092:aim?.12:heavy?.22:.15,heavy?.54:.39);
        const recoil=kick-.38*brake+.13*settle;
        const load=heavy?1.22:single?.67:aim?.90:1;
        // Aim holds the sight line longer. Repeated shots return to a
        // shoulder pocket before the next round, without a phantom muzzle kick.
        upper(load*(6*ready-8*recoil),h*(2.5*ready-5*recoil)+lead*3*brake,
          h*(3*recoil-2*brake),-3.5*brake+2*settle);
        const gun=[lead*.009*brake,(single?.048:.023)*kick-.009*brake,
          load*(-.056*recoil+.024*ready),-(single?17:aim?5:9)*kick+3*brake,
          h*2*brake,lead*(single?6:2)*kick];
        grip(gun,single?[-lead*.022*brake,-.018*drive,.034*brake,4*drive,0,0]:gun);
      }else{
        const sweep=kind==='sweep',smash=kind==='slam',shield=kind==='shield';
        const turn=sweep&&!dual?h*(v.i%2?-1:1):lead;
        const across=turn*(ready-1.14*drive-.64*brake+.32*settle);
        const reach=drive-.58*brake+.18*settle;
        upper((smash?12:shield?8:5)*(reach-ready),(sweep?14:smash?5:8)*across,
          (smash?7:4)*across,-4*brake+3*settle);
        grip([(sweep?.076:.029)*across,(smash?.076:.033)*(ready-drive)+lead*.021*brake,
          .050*reach-.038*ready,(smash?12:5)*(drive-ready),(sweep?14:5)*across,7*across],
          [-.028*across,.023*brake,-.036*reach,5*reach,0,-4*across]);
      }
    }
  }else if(skill&&v.t>0&&v.t<1){
    // Signal, channel and physical skills have different lead shoulders.
    // Preserve the existing authored handoff on cast -> release.
    const id=motion.skillId,cast=plan.name==='cast';
    const brawl=['C01','C03','C04','FB01','FM02'].includes(id);
    const channel=id[1]==='A'||['C05','C07','C08'].includes(id);
    const prep=cast?pulse(v.t,0,.63,1):0;
    const open=cast?0:pulse(v.t,0,channel?.31:.18,.65);
    const stop=cast?0:pulse(v.t,.29,.62,1);
    const k=strength*(impact?.45:1),throwing=k*(open-prep-.50*stop);
    const side=v.hand*(channel?-1:1);
    upper((brawl?11:channel?-7:5)*throwing,side*(brawl?11:8)*throwing,
      side*5*k*(prep-open+.66*stop),4*k*stop);
    grip([0,(channel?.046:.016)*throwing,.033*throwing,0,0,0],
      [side*.038*throwing,(channel?.058:.018)*throwing,(brawl?-.032:.042)*throwing,
       -9*throwing,4*side*throwing,8*side*throwing]);
  }
  if(!impact||!Number.isFinite(impact.at))return;
  const t=(now-impact.at)/hitSpan(impact);
  if(!(t>0&&t<1))return;
  const dx=impact.sx-(impact.x??u.x),dz=impact.sy-(impact.y??u.y);
  const length=Math.hypot(dx,dz);
  if(!(length>0&&Number.isFinite(length)))return;
  // A lateral blow folds the near shoulder first, with a delayed elbow
  // and chin. A grazing hit turns through the line rather than folding back.
  const angle=p.yaw||0,cs=Math.cos(angle),sn=Math.sin(angle);
  const x=(dx*cs-dz*sn)/length,z=(dx*sn+dz*cs)/length;
  const skim=plan.reaction==='graze';
  const amount=plan.reaction==='predicted'?1.25:skim?.72:plan.reaction==='intercept'?.4:1;
  const k=strength*amount*(machine ? .76:1)*(fire||skill ? .39:1)/Math.sqrt(Math.max(.65,c.weight));
  const shock=k*pulse(t,0,.15,.49),fold=k*pulse(t,.09,.38,.8),relax=k*pulse(t,.32,.68,1);
  const bend=shock-.66*fold+.28*relax;
  upper((skim?2:-8*z)*bend,(skim?14:8)*x*(fold-shock),8*x*bend,6*fold-3*relax);
  if(linked||fire||skill||v?.brace||plan.name!=='hit')return;
  for(const sign of [-1,1]){
    const limb=sign>0?'left_':'right_',arm=c.arms[sign>0?1:0]*(.70+.30*sign*x);
    add(limb+'upper_arm',arm*(12*z*shock-6*relax),-sign*7*fold*arm,sign*10*fold*arm);
    add(limb+'forearm',-arm*(11*fold-4*relax),0,sign*3*fold*arm);
  }
}
const handArcs={"C01":[-3,-6,4,3,-2,-3],"C03":[5,-2,-5,-4,3,2],"C04":[-2,2,6,5,-3,-1],"C05":[4,3,4,-7,-3,-5],"C07":[8,3,1,2,-4,2],"C08":[3,7,-2,6,-2,0],"FU01":[-3,1,6,-2,0,2],"FU02":[6,2,4,3,0,-1],"FU03":[-5,2,5,7,-1,3],"FU04":[1,3,5,-5,-4,-6],"FU05":[4,6,3,-4,-5,4],"FB01":[3,0,5,5,-2,-8],"FB02":[2,7,2,-5,-6,5],"FB03":[-3,1,5,7,2,-5],"FB04":[-6,-2,4,5,4,-5],"FB05":[0,-4,6,6,3,-4],"FA01":[7,4,1,3,2,4],"FA02":[-2,8,1,7,3,2],"FA03":[5,6,3,-2,-5,4],"FA04":[-6,3,-2,8,1,3],"FA05":[4,-5,5,-3,3,2],"FM01":[0,-8,2,1,3,-1],"FM02":[-4,2,5,5,-4,-2],"FM03":[-5,5,-1,5,0,6],"FM04":[7,-3,3,-6,-4,1],"FM05":[-5,-1,5,8,3,-5],"SU01":[1,7,0,-3,-6,5],"SU02":[5,0,4,-5,7,-4],"SB01":[6,-3,-3,2,7,3],"SB02":[1,-6,4,-4,-1,-5],"SA01":[4,2,5,-6,2,-7],"SA02":[-7,4,2,8,-2,3],"SM01":[-6,4,-3,4,1,5],"SM02":[1,-7,4,6,5,-2]};
function shoulderMotion(id,plan,u,p,now,c,motion){
  if(u.live===false||u.hidden||u.curhp<=0||p.forced||p.miss||p.relock||p.backStep||
     plan.forced||plan.relock||plan.pivot||plan.turnStep||plan.outcome||plan.collapse)return;
  const v=plan.delivery,s=u.strike,hit=plan.reaction&&u.impact;
  const t=v?.t,h=v?.hand,bound=joinedArms(id),brace=v?.brace;
  const pulse=(q,start,peak,end)=>smooth((q-start)/(peak-start))*(1-smooth((q-peak)/(end-peak)));
  const add=(key,x,y=0,z=0)=>{
    const a=plan.offsets[key]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  };
  const lean=(x,y,z,nod=0)=>{
    add('chest',x,y,z);
    add('head',nod-.71*x,-.79*y,-.74*z);
  };
  // Some rifles share the very same array between both IK targets. Split
  // only when the support hand actually leaves the fore-end.
  const adjust=(key,x,y,z,pitch,yaw,bank)=>{
    const grips=v?.kineticGrip;
    if(bound||brace||!grips)return;
    const a=grips[key];
    grips[key]=[a[0]+x,a[1]+y,a[2]+z,a[3]+pitch,a[4]+yaw,a[5]+bank];
  };
  const yaw=p.yaw||0;
  if(v?.skill){
    if(!(t>0&&t<1))return;
    if(motion.skillId==='C09'){
      const dx=u.x-u.sx,dz=u.y-u.sy;
      if(!Number.isFinite(dx+dz)||!Math.hypot(dx,dz))return;
      const cross=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.hypot(dx,dz);
      const turn=cross*(pulse(t,0,.14,.39)-.63*pulse(t,.23,.51,.89));
      lean(0,6*turn,-8*turn);
      plan.technique='slip';
      return;
    }
    const curve=Object.hasOwn(handArcs,motion.skillId)&&handArcs[motion.skillId];
    if(!curve)return;
    const casting=plan.name==='cast',k=(p.moving||motion.walk ? .56:1)*(brace?.43:1)*(hit?.48:1);
    const reach=casting?-.68*pulse(t,.03,.58,1):pulse(t,0,.21,.55);
    const sweep=casting?-.29*pulse(t,.24,.76,1):pulse(t,.17,.52,.94);
    const x=-h*k*(curve[0]*reach+curve[3]*sweep);
    const y=k*(curve[1]*reach+curve[4]*sweep),z=k*(curve[2]*reach+curve[5]*sweep);
    // Lead with the ribs on the scan-joined rigs. On articulated rigs
    // the palm follows the curve, the weapon shoulder counterbalances it.
    const strength=bound?1.28:.83;
    lean(strength*(.65*z-.78*y),strength*1.21*x,-.74*x,-.57*y);
    adjust('other',x*.01,y*.01,z*.01,-1.52*y,1.3*x,1.94*x);
    plan.technique=motion.skillId;
    return;
  }

  // Follow the actual last tile, even if a frame skipped its landing. No
  // future command or target is inspected. Release both sides of the pose
  // at the precise contact, where the fitted weapon already owns the hands.
  const step=u.locomotion,land=u.stepAt+u.stepDuration;
  if(!hit&&!brace&&step&&step.at===u.stepAt&&!step.exit&&u.stepDuration>0&&
      step.at>=(u.entryAt??0)&&Number.isFinite(land)){
    const dx=u.x-u.sx,dz=u.y-u.sy,length=Math.hypot(dx,dz);
    const age=now-land;
    const attacking=v?.attack&&v.approach==='arrival'&&t>0&&t<1;
    const stopping=plan.gait?.last&&plan.name==='walk';
    if((attacking||stopping)&&length>0&&Number.isFinite(length)){
      const side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/length;
      const front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/length;
      const speed=clamp(length/u.stepDuration/3.6,.43,1);
      const brake=stopping?pulse(plan.gait.f,.56,.85,1):
        (1-smooth((age-.14)/.48))*pulse(t,0,v.prep?.35:.21,v.prep?1:.78);
      const load=speed*brake,lead=firstBoot(id);
      if(load>0){
        lean((stopping?-5:v.shot?-4:7)*front*load,(12*side+5*lead)*load,
          (8*side-4*lead)*load,2*load);
        plan.approachLoad=load;
      }
    }
  }
  // A guard intercept is an outgoing attack. A parry belongs to a braced
  // actor receiving an actual melee receipt. Preserve the damage reaction.
  if(hit&&Object.hasOwn(ROSTER_MOTION,hit.weaponId)&&hit.at>=(u.entryAt??0)&&
      !attackFitting(hit.weaponId,0).shot&&hit.result!=='graze'){
    const dx=hit.sx-(hit.x??u.x),dz=hit.sy-(hit.y??u.y),r=Math.hypot(dx,dz);
    const cross=v?.attack&&!v.shot&&!v.prep&&Math.abs(s?.at-hit.at)<.085&&
      ['hit','intercept','predicted'].includes(s.result)&&Math.hypot(s.tx-hit.sx,s.ty-hit.sy)<.45;
    const age=now-hit.at;
    if((brace||cross)&&r>0&&Number.isFinite(r)&&age>0&&age<hitSpan(hit)){
      const side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/r;
      const front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/r;
      const lead=Math.abs(side)>.18?Math.sign(side):(brace?.hand??h);
      const beat=age/hitSpan(hit);
      const catchUp=pulse(beat,0,.17,.48),deflect=pulse(beat,.12,.47,.92);
      const force=(brace?1:.68)*Math.max(0,front+.36)/1.36;
      if(force>0){
        const sweep=lead*force*(deflect-catchUp);
        lean(-6*force*catchUp,13*sweep,-7*sweep,5*force*deflect);
        if(brace&&!bound){
          // cover() fits both wrists independently of the ribs. Feed it
          // the shared recoil and turn the blocking face on a free grip.
          brace.flinch=clamp(brace.flinch+force*(.72*catchUp-.18*deflect),0,1.28);
          if(['shield','blade','claw','twin'].includes(brace.family)){
            brace.yaw+=16*sweep;
            brace.pitch-=force*(9*catchUp-4*deflect);
          }
        }else if(!brace){
          adjust('lead',.046*sweep,.034*force*catchUp,-.048*force*deflect,6*deflect,12*sweep,-9*sweep);
        }
        plan.exchangeGesture=brace?'parry':'clash';
      }
    }
  }
  if(v?.attack){
    if(!(t>0&&t<1)||!v.prep&&(s?.result==='evade'||s?.at<(u.entryAt??0)))return;
    const k=(hit?.45:1)*(brace?.56:1)*(p.moving?.55:1);
    if(!v.shot){
      if(v.prep||plan.exchangeGesture||!['hit','intercept','predicted','graze'].includes(s?.result))return;
      const skim=s.result==='graze',heavy=v.kind==='slam'||v.kind==='shield';
      const edge=h*(v.kind==='sweep'&&v.i%2?-1:1);
      const catchUp=k*pulse(t,0,heavy?.22:.13,heavy?.48:.34);
      const redirect=k*pulse(t,.14,heavy?.52:.39,.84);
      const side=edge*(skim?catchUp+.48*redirect:redirect-.62*catchUp);
      const alternating=v.family==='fist'||v.family==='twin';
      lean((skim?2:-5)*catchUp+3*redirect,9*side,-5*side);
      adjust('lead',alternating?0:.042*side,.032*redirect,(skim?.027:-.044)*catchUp,7*catchUp,9*side,5*side);
      plan.exchangeGesture=skim?'glance':'check';
      return;
    }
    if(v.kind==='spell'||v.kind==='lob'||v.family==='mount')return;
    const bow=v.kind==='bow',single=v.family==='dual'||v.family==='device'||id==='U17';
    if(v.prep){
      const lock=k*pulse(t,0,v.kind==='aim'?.42:.62,1);
      lean(3*lock,h*4*lock,-h*6*lock,bow?-3*lock:4*lock);
      plan.weaponCycle=bow?'draw':'sight';
      return;
    }
    // Delay the reload until all real muzzle pulses have passed. The
    // subsequent windup, movement or hit immediately takes over the grip.
    const gap=salvoSpacing(id),last=gap===.055?2*gap:gap;
    const dt=now-s?.at-last;
    if(!(dt>0))return;
    const recoil=k*pulse(dt,0,.038,.108)*(1-smooth(t/.63));
    const lower=k*smooth((dt-.043)/.04)*pulse(t,.23,.51,.83);
    const seat=k*smooth((dt-.082)/.05)*pulse(t,.46,.68,1);
    if(!recoil&&!lower&&!seat)return;
    const cant=h*(lower-.44*seat),back=lower-.62*seat;
    lean(-3*recoil+5*lower-3*seat,h*(3*recoil-7*back),8*cant,5*lower-3*seat);
    const lift=bow?.046:.022;
    adjust('lead',.015*cant,-lift*lower,-.028*back,8*lower,-4*cant,12*cant);
    if(!single)adjust('other',h*(bow?.063:.036)*lower,(bow?-.056:-.036)*lower+.034*seat,
      (bow?.07:-.086)*back,16*lower-8*seat,-12*cant,-15*cant);
    plan.weaponCycle=lower||seat?(bow?'nock':'reload'):'recoil';
    return;
  }

  if(hit||plan.status||plan.recoveryLayer||plan.arrival||plan.inertia||plan.watch?.turning||
      !(u.hp>0&&u.curhp>0&&u.curhp/u.hp<.36)||
      !(plan.gait||plan.phase==='idle'||plan.phase==='guard')||
      /^(order|command)-/.test(plan.accent))return;
  const age=now-(u.entryAt??0);
  const effort=smooth((.36-u.curhp/u.hp)/.3)*smooth((age-.54)/.52);
  if(!effort)return;
  // Preserve both sole paths. Unload one shoulder at alternate contacts;
  // a machine locks its actuator instead of inhaling between steps.
  const side=firstBoot(id),mechanical=id[0]==='M';
  const phase=plan.gait?plan.gait.phase:(age/(mechanical?1.86:2.19)+(u.deployment||0)*.19)%1;
  const hitch=mechanical?smooth((phase-.11)/.07)-smooth((phase-.41)/.056):
    pulse(phase,.04,.24,.53)+.39*pulse(phase,.46,.68,.99);
  const amount=effort*(brace?.43:1)*(plan.gait?plan.gait.load:1)*(.26+.74*hitch);
  lean((mechanical?3:5)*amount,side*4*amount,-side*8*amount,(mechanical?7:4)*amount);
  if(!bound&&!brace&&!v?.shot){
    const arm=side>0?'right_':'left_',free=c.arms[side>0?0:1];
    add(arm+'upper_arm',8*free*amount,0,-side*5*free*amount);
    add(arm+'forearm',-17*free*amount);
  }
  plan.injury=amount;
}
function landingWeight(id,plan,u,p,now,c){
  const dt=now-u.at,hit=u.lastHit||u;
  if(!(dt>0&&dt<.81))return;
  const dx=hit.sx-u.x,dz=hit.sy-u.y,r=Math.hypot(dx,dz);
  if(!(r>0&&Number.isFinite(r)))return;
  const yaw=p.yaw||0,x=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/r;
  const z=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/r;
  const side=Math.abs(x)>.12?Math.sign(x):firstBoot(id);
  const mass=clamp(c.weight,.77,1.27),machine=id[0]==='M';
  const pulse=(a,b,d)=>smooth((dt-a)/(b-a))*(1-smooth((dt-b)/(d-b)));
  const knee=mass*pulse(.08,.19,.31);
  const roll=pulse(.24,.365,.51)*(hit.result==='predicted'?1.17:1);
  const stop=mass*pulse(.39,.49,.58),echo=pulse(.50,.58+.08*(mass-.77),.78);
  const {chest,head}=plan.offsets;
  chest[0]+=6*knee-z*8*roll+5*stop-3*echo;
  chest[1]+=side*(8*roll-5*echo);
  chest[2]+=x*(10*roll-7*stop+3*echo);
  head[0]+=5*knee-6*stop+(machine?9:6)*echo;
  head[2]+=x*(-8*roll+11*stop-5*echo);
  if(!joinedArms(id)){
    for(const sign of [-1,1]){
      const limb=sign>0?'left_':'right_',near=sign===side;
      const drag=near?roll:stop,release=near?stop:echo;
      plan.offsets[limb+'upper_arm'][2]+=sign*(15*drag-8*release);
      plan.offsets[limb+'forearm'][0]+=11*drag-(machine?7:14)*release;
    }
  }
  plan.landingWeight=stop;
}
function carryWound302(id,plan,u,p,now,battle){
  if(!(u.hp>0&&Number.isFinite(u.hp)&&u.curhp>0&&u.curhp<u.hp)||u.hidden||u.live===false||
     !battle||(battle.phase!=='action'&&battle.phase!=='command')||battle.winner!=null)return;
  const gait=plan.gait;
  if(gait ? plan.phase!=='walk'||gait.reverse||gait.bend :
            plan.name!=='idle'||plan.phase!=='idle'||p.moving)return;
  if(plan.reaction||plan.recoveryLayer||plan.arrival||plan.status||plan.turnStep||
     plan.outcome||plan.delivery?.attack||plan.delivery?.brace||plan.watch?.turning||
     plan.forced||plan.pivot||plan.relock||p.pivot||p.forced||p.relock||p.backStep||p.miss||
     u.passing||/^(order|command)-/.test(plan.accent))return;

  const age=now-(u.entryAt??u.deployedAt??0),loss=1-u.curhp/u.hp;
  let level=(.32*loss+.68*smooth(loss))*smooth((age-.32)/.4);
  // Let the planted foot take the first compression. Ease back in during
  // the existing follow-through, before even the shortest recoil ends.
  // Measure from the step itself so a seek or a skipped draw gives the same weight.
  if(!gait&&Number.isFinite(u.stepAt)&&u.stepDuration>0){
    const since=now-(u.stepAt+u.stepDuration);
    if(since>=-1e-7)level*=smooth((since-.08)/.23);
  }
  if(!level)return;

  // Carry one shoulder low. The leading foot takes more weight once per
  // stride, without changing the cadence, the pelvis or either sole path.
  const side=-firstBoot(id),machine=id[0]==='M';
  let load;
  if(gait){
    const contact=.5+.5*Math.sin(2*Math.PI*gait.phase);
    load=gait.load*(machine?smooth((contact-.5)/.4):contact*contact);
  }else{
    const rest=plan.rest;
    load=machine?(rest?.core??0):.5-.5*(rest?.air??0);
  }
  const chest=plan.offsets.chest??=[0,0,0],head=plan.offsets.head??=[0,0,0];
  // Blend toward a bounded posture so the late, authored stagger still
  // reads without doubling its pitch or sending a held weapon underground.
  const pitch=gait?22+8*load:26+5*load,roll=gait?8+7*load:11+3*load;
  chest[0]+=level*(pitch-.84*chest[0]);
  chest[2]+=level*(side*roll-.76*chest[2]);
  head[0]+=level*(4+2*load-.68*head[0]);
  head[2]-=level*side*(2+load);
  plan.burden302={level,side,load};
}
function phrase303(id,plan,u,p,now){
  const v=plan.delivery,strike=u.strike,hit=plan.reaction&&u.impact;
  if(!v?.attack&&!hit||u.live===false||u.hidden||!(u.curhp>0)||u.passing||
     p.moving||p.forced||p.pivot||p.relock||p.backStep||p.lookAhead||p.miss||
     plan.arrival||plan.forced||plan.turnStep||plan.outcome||plan.pivot||plan.status||
     plan.recoveryLayer||plan.watch?.turning||v?.brace||v?.skill)return;
  const entry=Math.max(0,u.entryAt??0,u.deployedAt??0);
  const pulse=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
  const pose=plan.offsets,hip=pose.pelvis??zero;
  function shape(pitch,turn,roll,strength,gaze){
    const chest=pose.chest??=[0,0,0],head=pose.head??=[0,0,0];
    const steer=(i,target,limit,follow)=>{
      const current=hip[i]+chest[i];
      const delta=clamp(lerp(current,target,strength),-limit,limit)-current;
      chest[i]+=delta;
      head[i]=clamp(head[i]-follow*delta,-48,48);
    };
    steer(0,pitch,44,gaze);
    steer(1,turn,60,gaze);
    steer(2,roll,34,.58*gaze);
  }
  // The shoulder starts the swing. The equipped wrist trails the turn;
  // the feet, source timestamp and all authored sub-shot kicks stay put.
  if(v?.attack){
    const {kind,hand:h,prep,i,shot,family}=v;
    const event=prep?u.windup:strike,dt=now-event?.at;
    if(!(event?.at>=entry&&dt>=0&&event.duration>0))return;
    if(!prep&&(!['hit','predicted','structure','graze'].includes(event.result)||v.t>=1))return;
    const heavy=kind==='slam',sweep=kind==='sweep',shield=kind==='shield';
    const draw=kind==='bow',spell=kind==='spell',lob=kind==='lob',aim=kind==='aim';
    const jab=kind==='close',long=kind==='pole'||kind==='thrust';
    const side=sweep&&family!=='twin'&&i%2?-h:h;
    const strong=!prep&&(plan.name==='critical'||strike.finishing);
    const power=strong?1.12:!prep&&strike.result==='graze'?.68:1;
    const time=prep?clamp(dt/event.duration):dt;
    let x=0,y=0,z=0,mix=0;
    if(prep){
      // Stay coiled until the last 60–80 ms. The hip starts its advance
      // on the authored step, followed by the shoulders, then the weapon.
      const gather=smooth(time/.46);
      const release=smooth((time-(heavy?.52:.62))/(heavy?.48:.38));
      const coil=gather*(1-release);
      if(!shot){
        x=-(heavy?31:shield?16:sweep?14:21)*coil+(heavy?24:16)*release;
        y=side*((sweep?46:heavy?18:shield?12:33)*coil-(sweep?17:15)*release);
        z=side*((sweep?16:7)*coil-8*release);
        const reach=smooth((time-(heavy?.59:.67))/(heavy?.41:.33));
        v.drive=lerp(v.drive,reach,.84*gather);
      }else if(draw){
        x=-9*gather;y=h*46*gather;z=-h*8*gather;
      }else if(spell){
        x=-25*coil+8*release;y=h*(29*coil-10*release);z=h*9*coil;
        v.drive=lerp(v.drive,release,.8*gather);
      }else{
        x=(lob?10:aim?16:19)*gather;y=h*(aim?8:16)*gather;z=h*5*gather;
      }
      mix=.72*smooth(time/.38);
    }else{
      const delay=strong?.029:0;
      const hold=(heavy?.091:shield?.077:long?.064:jab?.039:.057)+delay;
      const end=(heavy?.194:shield?.169:jab?.122:.151)+delay;
      const drive=1-smooth((dt-hold)/(end-hold));
      const follow=pulse(dt,.013,.076+delay,.102+delay,.237+delay);
      const settle=pulse(dt,hold,Math.max(hold+.05,end),end+.022,end+.126);
      if(!shot){
        // A point withdraws along the line of attack. An edge keeps
        // crossing it. A hammer has to be caught low before it can rise.
        x=power*((heavy?37:shield?35:long?32:sweep?21:29)*drive+
          (heavy?9:shield?4:-7)*settle);
        y=-side*((sweep?19:shield?10:heavy?8:23)*drive+
          (sweep?38:jab?16:heavy?10:6)*follow-(long?17:9)*settle);
        z=side*((sweep?14:heavy?10:5)*follow-7*drive-4*settle);
        if(!sweep)v.drive=lerp(v.drive,drive,.68*power*(1-smooth((dt-end)/.055)));
      }else if(spell){
        x=power*(23*drive-12*settle);y=h*(-18*drive+12*settle);z=-h*9*follow;
      }else if(draw){
        x=power*(-17*drive+11*settle);y=h*(35*drive-17*follow+23*settle);z=-h*7*follow;
      }else{
        // The stock drives the shoulder first. Let rapid fire keep its
        // separate muzzle pulses while carrying weight over the volley.
        const push=pulse(dt,-.019,lob?.056:.028,(lob?.087:aim?.061:.051)+delay,
          (lob?.178:aim?.144:.122)+delay);
        x=power*(-(lob?29:aim?23:family==='dual'?16:21)*push+12*settle);
        y=h*((aim?9:16)*drive-19*push+11*settle);
        z=h*((lob?12:8)*push-6*settle);
      }
      mix=(shot?.66:.75)*(1-smooth((dt-end)/.117))*(1-smooth((v.t-.74)/.26));
    }
    if(mix>0){
      shape(x,y,z,mix*(hit?.57:1),.78);
      plan.stroke303=prep?'gather':kind;
    }
  }
  if(!hit||!(hit.at>=entry&&hit.loss>0&&u.hp>0)||
     !['hit','predicted','graze'].includes(hit.result))return;
  const t=(now-hit.at)/hitSpan(hit);
  if(!(t>=0&&t<1))return;
  const dx=hit.sx-hit.x,dz=hit.sy-hit.y,len=Math.hypot(dx,dz);
  if(!(len>1e-4&&Number.isFinite(len)))return;
  const yaw=p.yaw||0,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const side=(cs*dx-sn*dz)/len,front=(sn*dx+cs*dz)/len;
  const heavy=hit.result==='predicted',skim=hit.result==='graze';
  const sign=Math.abs(side)>.12?Math.sign(side):((u.deployment+hit.take)&1?1:-1);
  // A side hit rolls away from the source. Catch the weight on the
  // opposite side later. A graze turns a shoulder through the line.
  const kick=pulse(t,-.086,.105,.247,.514);
  const fold=pulse(t,.244,.553,.629,1);
  const loss=smooth(hit.loss/u.hp/.30);
  const weight=(.84+.16*loss)*(id[0]==='M'?.88:1);
  const load=weight*((heavy?43:34)*kick-(heavy?18:11)*fold);
  const turn=sign*((skim?34:17)*kick-(skim?12:9)*fold);
  const overlap=v?.attack?.33:1;
  const mix=overlap*.79*(1-smooth((t-.69)/.31));
  shape(skim?4*kick:-front*load+(heavy?12:7)*fold,turn,
    skim?sign*13*kick:side*load,mix,.42);
  plan.recoil303=hit.result;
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
   variant=globalThis.CoriumCombatMotion?.pose(motion.skillId,casting,progress,c,set,v=>{shift=v})||
       poseSkill(motion.skillId,casting,progress,c,set,v=>{shift=v});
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
 if(motion.skillId)globalThis.CoriumCombatMotion?.grip(plan,motion.skillId,name==='cast',progress);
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
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&!motion.skillId)
   {fieldGesture(id,plan,u,p,now,battle,c);weaponImpulse(id,plan,u,p,now,battle,c,step);}
 // Apply upper-body inertia to the freshly sampled gesture. The planted
 // feet, contact solver and grip constraints are all evaluated afterwards.
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&!motion.skillId)
   globalThis.CoriumBattleArt?.articulate(plan,u,p,now,battle);
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&battle?.phase==='action'&&battle.winner==null)
   {
     kineticPhrase(id,plan,u,p,now,c,motion);
     shoulderMotion(id,plan,u,p,now,c,motion);
     if(!motion.skillId){
       stanceLoad(plan,u,p,now,battle);
       loadGrip(plan,u,p,now,carriage270[id[0]]?.[Number(id.slice(1))-1]);
       phrase303(id,plan,u,p,now);
     }
   }
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&!motion.skillId)
   carryWound302(id,plan,u,p,now,battle);
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&!motion.skillId)
   globalThis.CoriumFieldPolish?.body(plan,u,p,now);
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced)
   {
     globalThis.CoriumEliteAction?.apply(id,plan,u,p,now,battle,motion);
     globalThis.CoriumSkillStrokes?.apply(id,plan,u,p,now,battle,motion,progress);
     globalThis.CoriumBearing?.apply(id,plan,u,p,now,battle,motion);
   }
 if(options.terminal?.name==='death'&&plan.collapse&&!options.showcase&&!options.reduced)
   landingWeight(id,plan,u,p,now,c);
 return plan;
}
// Actual bone poses, evaluated on each instance. Never mutate shared clips.
const footIndexCache=new WeakMap();
function pressureWave(cues,u,now){
  if(!cues)return null;
  let best=null;
  for(let i=cues.length-1;i>=0;i--){
    const c=cues[i],age=now-c.at;
    if(c.phase!=='impact'||!(age>=0&&age<.63)||u.entryAt>c.at||u.deployedAt>c.at||
      u.impact?.at>=c.at||!['FB02','FB05','SB02','SU01','SM02','FU05'].includes(c.id))continue;
    const dx=c.x-u.x,dz=c.y-u.y,d=Math.hypot(dx,dz);
    if(!(d>=.75&&d<2.65))continue;
    const t=(age-d*.057)/.46;
    if(!(t>0&&t<1))continue;
    const force=smooth(t/.21)*(1-smooth((t-.21)/.79))*(1.24-.35*d);
    if(!best||best.force<force)best={dx:dx/d,dz:dz/d,force,at:c.at};
  }
  return best;
}
/* battle-art 261–270 */
const carriage270={"U":[[4,6,1,23],[3,5,2,19],[3,8,2,12],[3,4,1,10],[4,7,3,15],[3,9,2,18],[7,4,2,27],[5,6,1,16],[4,2,1,13],[6,2,2,15],[6,3,1,22],[3,2,1,11],[2,5,2,9],[5,3,2,14],[2,4,3,11],[5,6,3,25],[3,3,2,12],[3,7,2,14],[6,5,2,26],[2,6,2,13]],"B":[[5,6,3,22],[4,8,2,17],[5,7,3,19],[4,9,3,14],[5,8,3,11],[3,10,3,12],[6,6,1,15],[5,7,2,13],[5,2,1,14],[2,7,3,9],[7,4,2,24],[4,7,2,11],[5,8,2,17],[4,6,3,12],[6,9,2,21],[5,10,3,23],[5,5,2,18],[4,4,2,12],[3,5,1,11],[4,9,3,16]],"A":[[3,6,2,20],[3,8,3,13],[2,5,3,24],[6,6,2,26],[2,10,3,14],[4,7,1,15],[3,7,3,12],[5,5,2,17],[3,8,1,16],[4,5,3,21],[3,9,3,13],[4,3,2,19],[3,5,3,23],[2,6,2,27],[3,6,3,25],[4,6,1,17],[3,4,3,22],[3,7,2,11],[2,5,2,21],[4,5,3,26]],"M":[[4,4,1,21],[5,5,1,20],[4,5,2,24],[4,6,1,14],[5,6,2,17],[3,7,1,13],[4,7,2,15],[4,8,2,16],[7,4,1,28],[5,6,2,15],[3,8,1,18],[6,2,1,21],[3,6,2,10],[6,4,1,23],[4,5,1,22],[3,5,1,19],[4,6,2,13],[5,4,1,17],[5,5,1,16],[3,6,2,12]]};
function loadGrip(plan,u,p,now,profile){
  if(!profile||p.moving||p.lookAhead||p.pivot||p.backStep||p.relock||p.forced||p.miss||
    plan.forced||plan.status||plan.arrival||plan.recoveryLayer||plan.delivery?.skill||
    plan.delivery?.brace||plan.watch?.turning||plan.outcome||plan.turnStep||
    u.hidden||u.live===false||!(u.curhp>0))return;
  const v=plan.delivery,e=u.impact;
  if(!plan.reaction&&!v?.attack)return;
  const ramp=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const pulse=(t,a,b,c)=>ramp((t-a)/(b-a))*(1-ramp((t-b)/(c-b)));
  const add=(k,x,y,z)=>{
    const a=plan.offsets[k]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  };
  const [lean,turn,bank,hold]=profile;
  const entry=Math.max(0,u.entryAt??0,u.deployedAt??0);
  if(plan.reaction){
    // A creature struck in the flank rolls onto the far hip. A heavy blow
    // travels into the supporting knee. Interception keeps both feet still.
    if(plan.name!=='hit'||!(e?.at>=entry&&e.loss>0&&u.hp>0))return;
    const dx=e.sx-e.x,dz=e.sy-e.y,len=Math.hypot(dx,dz);
    if(!(len>.001&&Number.isFinite(len)))return;
    const yaw=p.yaw||0,side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/len;
    const front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/len;
    const block=e.result==='intercept',graze=e.result==='graze';
    const t=(now-e.at)/(block?.16:graze?.225:e.result==='predicted'?.46:.295);
    if(!(t>0&&t<1))return;
    const loss=ramp((e.loss/u.hp)/.32),force=(block?.25:graze?.43:1)*(.22+.78*loss);
    const absorb=pulse(t,.04,.34,.73)*force,settle=pulse(t,.27,.63,1)*force;
    const leanAway=absorb-.52*settle;
    add('pelvis',-front*3*leanAway,side*3*absorb,side*5*leanAway);
    add('chest',-front*4*leanAway,-side*5*leanAway,side*3*leanAway);
    add('head',front*4*absorb,side*4*settle,-side*5*absorb);
    if(!block&&!graze){
      for(const k of [-1,1]){
        const leg=k===1?'left_':'right_';
        const load=(1+k*side*.75)*loss*(3.7*settle+1.7*absorb);
        add(leg+'thigh',-load,0,0);add(leg+'shin',1.8*load,0,0);add(leg+'foot',-.8*load,0,0);
      }
    }
    plan.gripLoad='yield-'+e.result;
    return;
  }
  const {prep,hand,kind,t,family}=v,s=u.strike;
  if(!(t>=0&&t<=1)||!prep&&(!(s?.at>=entry&&s.at<=now)||
    ['miss','evade','blocked'].includes(s.result)))return;
  const strong=plan.name==='critical'?1.08:1;
  const h=hand===-1?-1:1;
  const peak=hold*.01;
  const set=prep?pulse(t,.12,.71,1):0;
  const catchUp=prep?0:pulse(t,0,peak,.55+peak*.4);
  const returnToGuard=prep?0:pulse(t,peak,.49+peak*.43,.98);
  const glance=prep?1:s.result==='graze'?.44:s.result==='intercept'?.68:1;
  let press=catchUp*glance,twist=press,tilt=press;
  if(!v.shot){
    // Brace a shield on centre, follow a cutting shoulder through, or pull
    // a point straight back on the release. Heavy contacts rebound later.
    switch(kind){
      case 'shield':press=1.23*press-.34*returnToGuard;twist*=.34;tilt=-tilt;break;
      case 'slam':press=1.18*press-.65*returnToGuard;twist*=.57;tilt=returnToGuard;break;
      case 'sweep':twist=(family==='twin'||!(v.i%2)?1:-1)*(press-.56*returnToGuard);
        tilt=.83*twist;press=.52*press+.27*returnToGuard;break;
      case 'pole':case 'thrust':press-=.61*returnToGuard;twist*=.42;tilt*=.35;break;
      default:twist-=.47*returnToGuard;tilt=-tilt;
    }
    press-=.62*set;twist-=.43*set;
  }else if(kind==='spell'||kind==='bow'){
    const draw=kind==='bow';
    press=draw?.6*set-.39*catchUp:-set+.72*catchUp;
    twist=draw?set-catchUp+.32*returnToGuard:catchUp-.65*set;
    tilt=draw?.41*catchUp:-.84*catchUp+.36*returnToGuard;
  }else{
    // The torso absorbs muzzle lift after the shoulder. Base kick timing
    // uses simulation seconds, independent of the sampled animation frame.
    const kick=prep?0:pulse(now-s.at,0,.039+peak*.13,kind==='lob'?.31:.19);
    const anchored=kind==='aim'||family==='mount';
    press=.69*set-kick+.46*returnToGuard;
    twist=anchored?.27*press:family==='dual'?kick-.49*returnToGuard:.66*kick;
    tilt=anchored?.28*kick:-kick+.57*returnToGuard;
  }
  const x=lean*press*strong,y=h*turn*twist*strong,z=h*bank*tilt;
  add('pelvis',.26*x,.51*y,.68*z);
  add('chest',.74*x,.49*y,.32*z);
  add('head',-.88*x,-.91*y,-.78*z);
  plan.gripLoad=(prep?'brace-':'deliver-')+kind;
}
function stanceLoad(plan,u,p,now,battle){
  if(!p.field||p.moving||p.lookAhead||p.pivot||p.backStep||p.relock||p.forced||p.miss||
     plan.forced||plan.status||plan.arrival||plan.recoveryLayer||plan.delivery?.skill||
     plan.delivery?.brace||plan.watch?.turning||plan.outcome||u.live===false||u.hidden||
     !(u.curhp>0)||battle?.phase!=='action'||battle.winner!=null)return;
  const ramp=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const pulse=(t,a,b,c)=>ramp((t-a)/(b-a))*(1-ramp((t-b)/(c-b)));
  const add=(name,x,y=0,z=0)=>{
    const a=plan.offsets[name]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  };
  let left=0,right=0,sway=0,twist=0,tag;
  const hit=u.impact,v=plan.delivery;
  if(plan.response?.kind==='contact'&&plan.name==='hit'&&hit?.result&&hit.loss>0&&
    hit.at>=Math.max(u.entryAt??0,u.deployedAt??0)){
    // Contact never moves a foot. The chest absorbs the resolved
    // impulse first, followed by the neck, then a controlled recovery.
    const kind=plan.response.weapon,edge=Math.sign(plan.response.edge)||1;
    const heavy=kind==='slam'||kind==='shield'||kind==='lob';
    const cut=kind==='sweep'||kind==='bow',magic=kind==='spell';
    const t=(now-hit.at)/(hit.result==='predicted'?.46:hit.result==='graze'?.22:.295);
    const stress=hit.result==='intercept'?.32:hit.result==='graze'?.4:hit.result==='predicted'?1.15:1;
    const load=pulse(t,.02,heavy?.38:.18,.68),lag=pulse(t,.13,heavy?.58:.4,.96);
    if(!(load||lag))return;
    const bend=heavy?7.5:magic?-5:cut?2:-4;
    const sweep=cut?8:heavy?2:5;
    const press=stress*(load-.36*lag),snap=stress*(lag-.57*load);
    add('chest',bend*press,sweep*edge*press,-edge*(magic?6:2)*press);
    add('head',bend*snap,-sweep*edge*snap,-edge*(cut?7:4)*snap);
    plan.stanceLoad='catch-'+kind;
    return;
  }else if(v?.attack&&!v.prep&&!v.shot&&!plan.reaction&&u.strike&&
      now>=u.strike.at&&['hit','predicted','intercept','graze'].includes(u.strike.result)){
    // Load the attacking leg first, then the opposite heel. Match the
    // animation's contact hold and leave the two grip constraints intact.
    const t=v.t,hand=v.hand===-1?-1:1,heavy=v.kind==='slam'||v.kind==='shield';
    const edge=v.kind==='sweep'&&v.i%2?-hand:hand;
    const gain=u.strike.result==='predicted'?1.1:u.strike.result==='hit'?1:.52;
    const push=pulse(t,0,heavy?.33:.19,.64)*gain,brake=pulse(t,.24,.57,.96)*gain;
    if(!(push||brake))return;
    const front=(heavy?8.5:6.5)*push+1.3*brake,back=1.9*push+(heavy?6:4)*brake;
    left=edge>0?front:back;right=edge>0?back:front;
    twist=(v.kind==='sweep'?6:2.8)*(push-.67*brake)*edge;
    sway=edge*(1.9*push-1.25*brake);
    tag='plant-'+v.kind;
  }else if(plan.phase==='idle'&&plan.name==='idle'&&!plan.reaction&&!plan.inertia&&
           !plan.alert&&!plan.combatRest&&!plan.company&&!plan.duel&&!plan.turnStep&&
           !/^(command|order)-/.test(plan.accent)&&u.curhp<u.hp*.49){
    // Favour the leg opposite the last visible contact. A low-health
    // mechanical unit transfers load in two steps instead of breathing.
    const since=Math.max(u.entryAt??0,u.deployedAt??0,u.strike?.at??0,hit?.at??0,
      u.stepAt==null?0:u.stepAt+(u.stepDuration||0));
    const age=now-since;
    if(!(age>.6))return;
    const stress=ramp((.49-u.curhp/u.hp)/.43)*ramp((age-.6)/.55);
    const mech=u.id?.[0]==='M',t=(age/(mech?2.52:2.16)+(u.deployment||0)*.19)%1;
    const flex=mech?ramp((t-.04)/.09)-ramp((t-.54)/.1):pulse(t,0,.24,.77);
    const load=stress*(.42+.58*flex);
    const side=hit&&hit.at>=(u.entryAt??0)?Math.sign((hit.sx-hit.x)*Math.cos(p.yaw||0)-
      (hit.sy-hit.y)*Math.sin(p.yaw||0)):0;
    const lead=side||((u.deployment||0)%2?-1:1);
    left=load*(lead>0?10:3);right=load*(lead>0?3:10);
    sway=lead*3.7*load;twist=lead*(mech?2:5)*load;
    tag=mech?'lock':'limp';
  }else return;
  // Thigh + shin + ankle contribution sums to zero at both soles.
  for(const side of ['left_','right_']){
    const n=side==='left_'?left:right;
    add(side+'thigh',-n);add(side+'shin',1.8*n);add(side+'foot',-.8*n);
  }
  add('pelvis',0,twist,sway);
  add('chest',0,-.53*twist,-.44*sway);
  add('head',0,-.47*twist,-.56*sway);
  plan.stanceLoad=tag;
}
function weaponImpulse(id,plan,u,p,now,battle,c,step){
  if(!battle||u.live===false||u.hidden||u.curhp<=0||plan.forced||plan.relock||
    plan.reaction||plan.status||plan.outcome||plan.pivot||plan.turnStep||
    plan.recoveryLayer||plan.arrival||plan.delivery?.brace||p.miss)return;
  const attacking=plan.name==='attack'||plan.name==='critical';
  const walking=plan.name==='walk'&&plan.response?.kind==='stride'&&plan.gait;
  if(!attacking&&!walking&&(plan.name!=='idle'||plan.phase!=='idle'||p.moving||plan.response?.kind==='flinch'))return;
  const gear=walking?plan.delivery:attackFitting(id,step,u.rng);
  if(!gear)return;
  const {hand,kind,family}=gear;
  const add=(joint,x,y=0,z=0)=>{
    const v=plan.offsets[joint]??=[0,0,0];
    v[0]+=x;v[1]+=y;v[2]+=z;
  };
  const loaded=hand>0?'right_':'left_',free=!joinedArms(id)&&c.arms[hand>0?0:1];
  const rifle=kind==='aim'||kind==='shot'&&['rifle','heavy'].includes(gear.family);
  const stamp=u.strike?.at,dt=now-stamp;
  if(walking){
    // A carried shield or long weapon keeps dropping for a beat after the
    // boot touches down. The head compensates. Leave both grips together.
    const mass=family==='hammer'||family==='heavy'||family==='shield'?1:
      family==='staff'||family==='pole'||family==='rifle'?.68:0;
    if(!mass||!walking.load)return;
    const delay=4*Math.PI*walking.phase-4.52-.68;
    const dip=mass*walking.load*(1+.3*walking.run)*Math.cos(delay);
    add('chest',2.7*dip,0,hand*1.9*dip);
    add('head',-2.5*dip,0,-hand*1.5*dip);
    plan.impulse='carry';
    return;
  }
  if(attacking){
    if(plan.phase==='windup'||!(dt>=0&&dt<.38)||u.entryAt>stamp||u.strike?.result==='evade')return;
    // A short muzzle kick returns through the wrist. A shouldered weapon
    // compresses the torso before rolling to the rear. Do not rotate the
    // gripping arm independently on a two-handed or welded weapon.
    const pulse=(a,b,end)=>smooth((dt-a)/(b-a))*(1-smooth((dt-b)/(end-b)));
    const k=(plan.name==='critical'?1.16:1)*(p.moving?.54:1);
    let style;
    if(rifle){
      const back=k*pulse(0,.05,.21),reset=k*pulse(.066,.16,.30);
      add('chest',-7*back+2*reset,-8*hand*back,hand*3*reset);
      add('head',3*back+2*reset,4*hand*back);
      style='shoulder';
    }else if(kind==='shot'){
      const snap=k*pulse(0,.031,.132),settle=k*pulse(.055,.125,.205);
      if(free)add(loaded+'forearm',(-12*snap+4*settle)*free,0,3*hand*snap*free);
      add('chest',-3*snap,-3*hand*snap,hand*settle);
      style='snap';
    }else if(kind==='sweep'||kind==='slam'){
      const brake=k*pulse(.008,.068,.19),ease=k*pulse(.086,.174,.32);
      const edge=kind==='sweep'?hand*(step%2?-1:1):0;
      add('chest',(edge?3:7)*brake-3*ease,edge*(-8*brake+4*ease),hand*2*brake);
      add('head',-3*brake+3*ease,edge*3*brake);
      style='brake';
    }else if(kind==='pole'||kind==='thrust'||kind==='close'||kind==='shield'){
      const shove=kind==='shield',drive=k*pulse(0,shove?.078:.047,.18),pull=k*pulse(.07,.16,.3);
      add('chest',(shove?6:3)*drive-3*pull,hand*(shove?4:7)*(drive-pull),-hand*2*drive);
      add('head',-3*drive+2*pull,-hand*3*drive);
      style=shove?'push':'withdraw';
    }else if(kind==='spell'||kind==='bow'||kind==='lob'){
      // The string springs back sharply. The staff and launcher return
      // through a longer arc. No limb separation on a joined weapon.
      const bow=kind==='bow',lift=k*pulse(0,bow?.038:.092,bow?.155:.24);
      const down=k*pulse(.085,.19,.34);
      add('chest',-4*lift+2*down,hand*(bow?8:4)*lift,hand*3*down);
      add('head',2*lift,-hand*3*lift);
      style=bow?'string':'release';
    }
    if(style)plan.impulse=style;
    return;
  }
  if(!['action','command'].includes(battle.phase)||plan.watch?.turning||plan.inertia||
      plan.accent?.startsWith('order-')||plan.accent?.startsWith('command-'))return;
  // Once a volley ends, draw the weighted shoulder back down. Keep the
  // existing nearest-threat facing instead of choosing another target.
  const rest=u.commandComplete&&dt>=0&&stamp>=(u.entryAt??0)
    ?smooth((dt-.3)/.18)*(1-smooth((dt-.48)/.48)):0;
  const strain=u.hp>0?smooth((.42-u.curhp/u.hp)/.36)*smooth((now-(u.entryAt??0))/.4):0;
  if(!rest&&!strain){
    // A single small regrip at the end of the existing breathing cycle.
    // No extra rest clock and no competing look or command gestures.
    if(!plan.rest||plan.response?.kind!=='rest'||!free||
        !['pole','staff','shield','hammer'].includes(family))return;
    const take=id[0]==='M'?plan.rest.lens:Math.max(0,plan.rest.late-plan.rest.air);
    const lift=take*free*smooth((now-(u.entryAt??0))/.4);
    add(loaded+'upper_arm',-8*lift,0,hand*4*lift);
    add(loaded+'forearm',-12*lift);
    return;
  }
  add('chest',4*strain+3*rest,-hand*4*rest,hand*(2*strain+3*rest));
  add('head',1.8*strain-4*rest,hand*3*rest);
  if(free&&!rifle&&!['bow','mount','twin','heavy'].includes(gear.family)){
    add(loaded+'upper_arm',free*(11*rest+3*strain),0,-3*hand*rest*free);
    add(loaded+'forearm',-5*rest*free);
  }
  plan.impulse=rest?'restow':'wounded';
}
function fieldGesture(id,plan,u,p,now,battle,c){
  if(!battle||u.live===false||u.hidden||u.curhp<=0||plan.forced||plan.relock||p.miss)return;
  const add=(key,x,y=0,z=0)=>{
    const a=plan.offsets[key]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  };
  const f=id[0],slot=Number(id.slice(1)),yaw=p.yaw||0;
  const pulse=(t,a,b,d)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(d-b)));
  const hit=u.impact;
  if(plan.reaction){
    if(!/^[UBAM](?:0[1-9]|1[0-9]|20)$/.test(hit?.weaponId)||u.entryAt>hit.at||u.deployedAt>hit.at)return;
    const serial=Number.isInteger(hit.serial)&&hit.serial>=0?hit.serial:null;
    const take=Number.isInteger(hit.stroke)&&hit.stroke>=0?hit.stroke:0;
    const index=attackPose(hit.weaponId,serial,take);
    const {kind,hand}=attackFitting(hit.weaponId,index);
    const dx=hit.sx-hit.x,dz=hit.sy-hit.y,r=Math.hypot(dx,dz);
    if(!(r>0&&Number.isFinite(r)))return;
    const side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/r;
    const front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/r;
    const cross=Math.abs(side)>.25?Math.sign(side):hand;
    const edge=hand*(index%2?-1:1);
    // The result animation owns the initial stagger. Add a short weight
    // transfer through the ribs, then let the head and pauldron settle.
    const result=plan.reaction,armoured=result==='intercept';
    const t=(now-hit.at)/(armoured?.16:result==='graze'?.225:result==='predicted'?.46:.295);
    if(!(t>=0&&t<1))return;
    const gain=(armoured?.32:result==='graze'?.51:result==='predicted'?1.15:1)*
      (plan.delivery?.brace?.46:plan.name==='hit'?1:plan.delivery?.attack?.27:.46)/
      Math.max(.86,c.weight);
    const press=gain*pulse(t,0,.19,.74),lag=gain*pulse(t,.105,.384,1);
    let pitch=0,turn=0,roll=0;
    switch(kind){
      case 'sweep': turn=13*edge*press;roll=7*edge*lag;pitch=2*press;break;
      case 'slam': pitch=12*press-4*lag;roll=5*cross*lag;break;
      case 'shield': pitch=-9*front*lag;roll=10*side*lag;turn=4*cross*press;break;
      case 'pole': pitch=-9*front*press;roll=8*side*press;turn=-7*cross*lag;break;
      case 'thrust': pitch=7*press;turn=9*cross*lag;roll=5*side*press;break;
      case 'bow': turn=-6*cross*press;roll=5*cross*lag;pitch=3*lag;break;
      case 'spell': pitch=5*press-9*lag;turn=8*hand*lag;roll=-3*hand*press;break;
      case 'aim': pitch=-8*front*press;turn=-11*cross*press;roll=8*side*lag;break;
      case 'shot': turn=6*cross*press;pitch=-5*front*press;roll=6*side*press;break;
      case 'lob': pitch=6*press-7*front*lag;roll=10*side*lag;turn=5*hand*press;break;
      default: turn=7*cross*press;pitch=5*lag;roll=5*cross*press;
    }
    add('chest',pitch,turn,roll);
    add('head',-.43*pitch-4*front*lag,-.49*turn,-.62*roll+3*cross*lag);
    plan.response={kind:'contact',weapon:kind,edge,at:hit.at};
    return;
  }
  if(plan.status||plan.delivery?.attack||plan.phase==='windup'||plan.recoveryLayer)return;
  const idle=plan.name==='idle'&&plan.phase==='idle'&&!p.moving;
  const gait=plan.name==='walk'&&plan.gait;
  if(!idle&&!gait&&plan.phase!=='guard')return;
  const gear=attackFitting(id,0,u.rng),s=-gear.hand;
  const free=s>0?'left_':'right_';
  const reach=joinedArms(id)||['dual','twin','heavy','bow','mount','rifle'].includes(gear.family)
    ?0:c.arms[s>0?1:0];
  const arm=(raise,fold,open)=>{
    if(!reach)return;
    add(free+'upper_arm',-raise*reach,0,s*open*reach);
    add(free+'forearm',-fold*reach);
  };
  // A captain calls the finish, escorts answer on a delayed beat. Let
  // the existing result reel retain the final salute, cheer, bloom or oath.
  if(plan.outcome?.result==='win'){
    const lead=u.isSquadCaptain,delay=lead?.32:.48+(slot%4)*.033;
    const t=now-battle.elapsed-delay;
    const amount=plan.outcome.effort;
    const crest=pulse(t,.04,.26,.60)*amount,settle=pulse(t,.29,.48,.63)*amount;
    add('head',-6*crest+7*settle,s*(lead?-9:14)*crest,-s*3*settle);
    add('chest',f==='B'?-7*crest:-3*crest,s*(lead?9:-6)*crest,s*(f==='A'?6:3)*settle);
    if(f==='U')arm(3*crest,7*settle,6*crest);
    if(f==='B')arm(13*crest,-6*crest,8*crest);
    if(f==='A')arm(5*crest,-6*crest,13*settle);
    if(f==='M')arm(-6*settle,10*crest,2*crest);
    if(lead)arm(-12*crest,8*settle,8*crest);
    else add('head',5*settle,-s*11*crest,0);
    if(crest+settle>0)plan.response={kind:'victory',lead:!!lead};
    return;
  }
  const command=battle.phase==='command'&&idle&&!plan.accent?.startsWith('order-');
  if((!command&&battle.phase!=='action')||battle.winner!=null||plan.pivot||plan.arrival||plan.turnStep)return;
  if(!command&&!gait){
    const wave=pressureWave(battle.skillCues,u,now);
    if(wave){
      const a=wave.force*(plan.delivery?.brace?.68:1)/Math.max(.84,c.weight);
      const side=wave.dx*Math.cos(yaw)-wave.dz*Math.sin(yaw);
      const front=wave.dx*Math.sin(yaw)+wave.dz*Math.cos(yaw);
      add('head',13*a,-13*side*a,6*side*a);
      add('chest',(7-5*front)*a,-7*side*a,8*side*a);
      if(!plan.delivery?.brace)arm(19*a,23*a,7*a);
      plan.response={kind:'flinch',at:wave.at};
      return;
    }
  }
  if(plan.delivery?.brace||plan.phase==='guard')return;
  const tired=u.hp>0?smooth((.43-u.curhp/u.hp)/.31):0;
  const proud=plan.temperament==='proud',eager=plan.temperament==='fiery';
  const profile=(slot*13%19)/18;
  if(gait){
    if(gait.reverse||gait.bend||u.passing)return;
    const w=gait.load*(.78+.27*profile+.16*gait.run),a=gait.phase*2*Math.PI;
    const foot=Math.sin(a)*gait.lead,carry=Math.sin(a-.32)*gait.lead;
    const brake=.5+.5*gait.compress,step=s*foot;
    // Same heel contacts. Drill keeps the sight line level, hunters
    // drive with the shoulders, robes trail and machinery locks on load.
    switch(f){
      case 'U':
        add('chest',(-2.2+1.6*brake)*w,-3.5*carry*w,-1.8*foot*w);
        add('head',1.4*w,2.3*carry*w,1.5*foot*w);
        arm(6*step*w,5*brake*w,2*w);break;
      case 'B':
        add('chest',(2+4*brake)*w,-5.8*foot*w,4.8*carry*w);
        add('head',-4*brake*w,3*foot*w,-3*carry*w);
        arm(8*step*w,8*brake*w,4.5*w);break;
      case 'A':
        add('chest',(-3+1.4*brake)*w,4.2*carry*w,3.1*foot*w);
        add('head',1.9*w,-2.5*carry*w,-2.5*foot*w);
        arm(-4*s*carry*w,3*w,(5+3*step)*w);break;
      case 'M':{
        const lock=smooth((brake-.39)/.47)*w;
        add('chest',3.6*lock,4.7*carry*w,2.2*foot*lock);
        add('head',-3.6*lock,-4.7*carry*w,-2.2*foot*lock);
        arm(3*step*w,6*lock,2*w);break;
      }
    }
    add('chest',(3*tired+(eager?1.8:proud?-1.2:0))*w,0,s*tired*2.7*w);
    plan.response={kind:'stride',house:f};
    return;
  }
  if(!idle||plan.company||plan.culture||plan.alert||plan.duel||plan.personal||p.lookAhead||
    plan.watch?.turning||plan.inertia||plan.plantAge!=null||plan.accent?.startsWith('command-'))return;
  // Individual rest tempo and hand position follow build and weapon weight.
  // Below 43% HP a quick intake interrupts a slow exhale. Machines briefly
  // lock and release instead. Stay clear of the base combat-look gestures.
  const period=(3.4+.93*profile+.23*c.weight)/(1+.39*tired);
  const clock=Math.max(0,now-(u.entryAt??0));
  const t=(clock/period+.024*slot+.12*(u.side??0))%1;
  const rise=pulse(t,.05,.21,.51),catchUp=pulse(t,.43,.51,.91);
  const hitch=f==='M'?pulse(t,.28,.33,.42):rise+.62*tired*catchUp;
  const k=smooth(clock/.32)*(plan.fieldStrain?.61:command?.72:1);
  const posture=f==='U'?-1.4:f==='B'?3:f==='A'?-2.5:0;
  const easeOff=(posture+(eager?1.6:proud?-1.8:0)+tired*(6-4*hitch))*k;
  add('chest',easeOff,s*(1.6+3.8*profile)*k,s*(1.5*profile+tired*(5.5-2*hitch))*k);
  add('head',-.45*easeOff+(6*tired-3*hitch)*k,-s*(1.4+3*profile)*k,s*3.7*tired*hitch*k);
  arm((f==='M'?6*hitch:3*rise)*k,(4*profile+tired*(15+6*hitch))*k,
    ((f==='A'?6:f==='B'?4:2)*(1-tired)-4*tired)*k);
  plan.response={kind:tired>0?'weary':'rest',house:f};
}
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

// Presentation only. Positions in board space; no camera or simulation feedback.
const exchanges400=new WeakMap();
function exchange400(s,u,now,yaw,events){
  const alive=v=>v.live&&!v.hidden&&v.curhp>0;
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const pulse=(t,peak,last)=>ease(t/peak)*(1-ease((t-peak)/(last-peak)));
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  let front=0,side=0,lead=0,flank=0,watch=0,brace=0;
  let recoil=0,twist=0,roll=0,left=0,right=0,settle=0,answer=0;
  const seed=(u.deployment??0)*.93+(u.id?.charCodeAt(0)||0);
  const own=u.strike,age=now-(own?.at??-10),w=u.windup;
  const preparing=w&&now>=w.at&&now-w.at<=w.duration+.015;
  const attacking=preparing||age>=0&&age<.26;
  for(const v of s.captains){
    if(u.side===v.side||!alive(v))continue;
    const dx=v.x-u.x,dz=v.y-u.y,len=Math.hypot(dx,dz);
    if(len<.01||len>4.35)continue;
    const x=(dx*cos-dz*sin)/len,z=(dx*sin+dz*cos)/len;
    const aims=a=>a&&Math.hypot(a.tx-u.x,a.ty-u.y)<.61;
    const wind=v.windup,shot=v.strike;
    const pre=aims(wind)&&now>=wind.at&&now<=wind.at+wind.duration+.02?
      ease((now-wind.at)/Math.max(.04,wind.duration*.76)):0;
    const after=aims(shot)&&now>=shot.at?1-ease((now-shot.at)/.21):0;
    const moving=v.stepAt!=null&&v.stepDuration>0&&now>=v.stepAt&&now<v.stepAt+v.stepDuration;
    const closing=moving&&len<1.55&&Math.hypot(v.sx-u.x,v.sy-u.y)>len?
      .56*ease((now-v.stepAt)/v.stepDuration):0;
    const alert=Math.max(pre,after,closing);
    if(own&&age>=0&&age<.64){
      // Every striker can feel contact, even when a different weapon wins the
      // target's main recoil. Read the receipt, not the target's later tile.
      const contact=globalThis.CoriumContact400?.get(v)?.findLast(h=>h.serial===u.deployment&&Math.abs(h.at-own.at)<.08);
      const result=contact?.kind??(v.impact?.serial===u.deployment&&Math.abs(v.impact.at-own.at)<.08?v.impact.result:null);
      if(result)answer=pulse(age,.16+.036*Math.cos(seed),.61)*(result==='graze'?.35:result==='predicted'?1.18:1);
    }
    if(!alert&&len>1.55)continue;
    // A visible approach can turn the head. No access to queued enemy orders.
    const near=1-ease((len-1)/.64),score=alert+.17*near;
    watch+=near;
    if(score>lead){flank+=lead;lead=score;side=x;front=z}
    else flank+=score;

    brace+=alert*(len<1.6?1:.55);

  }
  let main=0,dominant=0,other=0,hits=0;
  for(const h of events||[]){
    const dt=now-h.at;
    if(dt<0||dt>.58)continue;
    const x=h.dx*cos-h.dy*sin,z=h.dx*sin+h.dy*cos;
    const power=Math.min(1.35,.48+Math.sqrt(h.loss/Math.max(1,u.hp))*1.25)*(h.kind==='graze'?.48:h.kind==='predicted'?1.2:1);
    const hit=pulse(dt,.066,.31)*power,tail=pulse(dt-.09,.16,.48)*power;
    const deflect=h.kind==='intercept'?.7:1;
    const turn=x*hit*deflect;
    if(hit>main){other+=dominant;dominant=turn;main=hit}else other+=turn;
    recoil+=z*hit;roll+=turn;settle+=tail;
    if(x<0)left+=hit;else right+=hit;
    if(hit>.08)hits++;
  }
  if(!lead&&!hits&&!settle&&!answer)return null;
  const cap=x=>Math.max(-1,Math.min(1,x));
  const tight=Math.min(1,flank+.35*Math.max(0,hits-1));
  const guard=Math.min(1,brace+.21*watch)*(attacking?.33:1);

  const hand=(own?.take||0)%2?-1:1;
  const signed=side<0?-1:1;
  const swivel=cap(side+(front<-.5?signed*.32:0))*Math.min(1,lead);
  twist=cap(dominant+.27*other);
  const rhythm=Math.sin((now-(own?.at??0))*5.1+seed)*Math.min(1,watch);
  return {
    pitch:6*guard+3*tight-10*cap(recoil)+4*cap(settle)+2*rhythm-3*answer,
    turn:swivel*(attacking?3:12)-13*twist+hand*(own?.melee?11:5)*answer,
    tilt:3*guard*swivel-9*cap(roll)+2*rhythm,
    look:swivel*(attacking?9:18)+6*twist,
    cover:guard, left:cap(left),right:cap(right),tight,answer,hits,
    dip:Math.min(1,.5*guard+.42*tight+.78*main+.24*settle)
  };
}

function playExchange400(r,plan,u,p,now,battle,motion,row,enabled){
  const skip=!enabled||motion.skillId||plan.collapse||plan.outcome||plan.forced||plan.rewind||
    !battle?.captains||u.stunEnd>now||!u.live||p.forced;
  if(skip){exchanges400.delete(r);return}
  const goal=exchange400(battle,u,now,row.g.rotation.y,globalThis.CoriumContact400?.get(u));
  let m=exchanges400.get(r);
  if(m&&(m.unit!==u||now<m.time||now-m.time>.24||m.round!==battle.round))m=null;
  if(!goal&&!m)return;
  if(!m){
    m={unit:u,time:now-1/60,round:battle.round,values:{},bones:new Map()};
    exchanges400.set(r,m);
  }
  const dt=Math.max(0,now-m.time);m.time=now;
  if(goal)m.last=now;
  if(!goal&&now-m.last>.52){exchanges400.delete(r);return}
  const v=m.values,force=!!goal?.hits;
  for(const k of ['pitch','turn','tilt','look','left','right','cover','tight','dip','answer']){
    const target=goal?.[k]||0;
    const rate=force?44:k==='look'?32:k==='turn'?19:goal?23:13;
    v[k]=(v[k]||0)+(target-(v[k]||0))*(1-Math.exp(-rate*dt));
  }
  const swing=plan.delivery?.attack||plan.phase==='windup'||plan.name==='critical';
  const scale=(p.moving?.43:1)*(swing?.48:1);
  const joint=(key,x,y,z,weight)=>{
    const b=r.nodes.get(key);if(!b)return;
    const a=weight*Math.PI/180;
    r.euler.set(x*a,y*a,z*a,'XYZ');
    b.quaternion.multiply(r.delta.setFromEuler(r.euler)).normalize();
    let q=m.bones.get(key);
    if(!q){m.bones.set(key,b.quaternion.clone());return}
    // Limit discontinuities on interrupted recoveries. Preserve actual contact frames.
    const contact=plan.phase==='impact'||plan.phase==='release';
    const bound=(force?23:swing?26:14)*dt;
    if(!contact&&dt>0&&q.angleTo(b.quaternion)>bound)
      b.quaternion.copy(q.rotateTowards(b.quaternion,bound));
    else if(!dt)b.quaternion.copy(q);
    q.copy(b.quaternion);
  };
  joint('chest',v.pitch,v.turn,v.tilt,scale);
  joint('head',-v.pitch*.48,v.look,-v.tilt*.64,p.moving?.64:1);
  const chest=r.nodes.get('chest');
  chest.position.y-=.028*v.dip*scale;
  if(!swing&&!plan.linked&&!p.moving){
    for(const sign of [-1,1]){
      const arm=sign<0?'left_':'right_',jolt=sign<0?v.left:v.right;
      const cover=v.cover*(sign<0?1:.58)+.46*v.tight;
      joint(arm+'upper_arm',-14*cover+11*jolt-8*v.answer,sign*5*cover,sign*(7*jolt-5*cover),.82);
      joint(arm+'forearm',-20*cover+6*jolt-12*v.answer,0,sign*3*cover,.85);
    }
  }else if(m.bones.size>2){
    for(const k of m.bones.keys())if(k!=='head'&&k!=='chest')m.bones.delete(k);
  }
  plan.pressure400=goal?.hits||0;
}

// Apply after the idle clip, before pose handoff and planted-foot correction.
// The rig is reused across deployments. Never carry an old stance into a spawn.
function recover785(r,plan,u,p,now,battle,motion,field){
  const rest=field&&battle.energyCombat&&u.live&&!(u.stunEnd>now)&&
    !p.moving&&!p.lookAhead&&!p.pivot&&!plan.reaction&&!plan.linked&&!motion.skillId&&
    (plan.name==='idle'||plan.name==='guard')&&plan.phase!=='windup'&&
    !battle.castQueue?.some(c=>c.unit===u)&&
    (u.autoShotsLeft===0||u.autoMoveLeft===0&&!u.order&&!u.guardFocus&&u.motion?.status==='done');
  if(!rest){r.rest785=null;return}
  let memo=r.rest785;
  if(!memo||memo.actor!==u||memo.round!==battle.round||memo.last>now)
    memo=r.rest785={actor:u,round:battle.round,start:now,last:now};
  memo.last=now;
  const age=now-Math.max(memo.start,u.impact?.at??-Infinity,u.strike?.at??-Infinity);
  const weight=smooth((age-.12)/.48);
  if(!(weight>0))return;
  const offset=(u.deployment||0)*2.39+Number(u.id.slice(1))*.73;
  const breath=Math.sin(age*2.3+offset),shift=Math.sin(age*1.38+offset);
  const check=Math.sin(age*1.8+offset)*(.5+.5*Math.cos(age*.92));
  const heavy=u.role==='수호',gun=u.rng>1,hand=(u.deployment||0)%2?1:-1;
  function joint(key,x,y,z){
    const bone=r.nodes.get(key);if(!bone)return;
    const a=weight*Math.PI/180;
    r.euler.set(x*a,y*a,z*a,'XYZ');
    bone.quaternion.multiply(r.delta.setFromEuler(r.euler)).normalize();
  }
  // Settle the shoulders over the planted leg, then scan without changing aim.
  joint('chest',5+2*breath,hand*(gun?10:6)+shift*3,hand*4+shift*2);
  joint('head',-4-breath*2,check*17-hand*4,-hand*3);
  joint('right_upper_arm',gun?17:24,gun?-6:5,gun?-4:7);
  joint('right_forearm',gun?-15:7,shift*4,2);
  joint('left_upper_arm',heavy?-12:gun?13:8,heavy?10:-6,heavy?-9:3);
  joint('left_forearm',heavy?-19:gun?-13:5,0,shift*3);
  plan.recovery785=weight;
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
 const livePose=p.field&&battle?.phase==='action'&&battle.winner==null&&u.live!==false&&!u.hidden&&
   !options.reduced&&!options.terminal&&!options.showcase&&!plan.forced;
 const field=livePose&&!plan.delivery?.brace;
 if(rewind||options.reduced||options.showcase||r.time!==null&&(now-r.time>=.25||r.deployment!==u.deployment))r.transition=r.stepBlend=null;
 else if(key!==r.key&&r.time!==null&&now>=r.time&&plan.blend>0){
   const cue=field?globalThis.CoriumEliteAction?.splice(plan,u,motion,r.time,now):null;
   const catchLegs=field&&plan.phase==='impact'&&plan.delivery?.attack&&
     !plan.arrival&&r.lastPose!=='windup'&&r.lastPose!=='walk';
   r.transition={at:cue??now,span:plan.blend,planted:r.planted,
     catchSpan:catchLegs?(plan.delivery.shot?.079:.106):0,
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
   if(field&&plan.gait&&(tr.node.name==='chest'||tr.node.name==='head'))continue;
   if(motion.walk&&!lowerBody.has(tr.node.name)||plan.gait&&lowerBody.has(tr.node.name))continue;
   const v=tr.sample.evaluate(Math.max(0,sampleTime));tr.node[tr.prop].fromArray(v);if(tr.prop==='quaternion')tr.node.quaternion.normalize();
 }
 // Dedicated skill poses own their neutral frame, including the pelvis.
 const hip=r.nodes.get('pelvis');
 if(plan.weight===0)hip.position.copy(r.rest.get('pelvis').p);
 const baseline=plan.ground?(plan.gait||plan.weight===0?0:floorOf(row,r,!!plan.burden302)):null;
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
 if(plan.burden302){
   const {level,load}=plan.burden302;
   r.nodes.get('chest').position.y-=level*(.022+.016*load);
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
 if(field)braceKnee(r,plan);
 deliver(T,r,v,plan.balance);
 // Fade into the authored idle stance over the last fraction of travel.
 const weight=plan.gait?.load;
 const relief=weight&&p.footRelief?(weight===1?p.footRelief:(x,z)=>weight*p.footRelief(x,z)):null;
 if(plan.gait)placeFeet(T,r,plan.gait,row.g.scale.z,relief);
 playExchange400(r,plan,u,p,now,battle,motion,row,field||p.field&&plan.delivery?.brace&&!options.reduced&&!options.showcase&&!options.terminal&&battle?.phase==="action"&&battle.winner==null);
 const approaching=field&&!motion.skillId&&globalThis.CoriumEliteAction?.approach?.(r,plan,u,battle,now,row.g.rotation.y);
 if(approaching>0){
   const index=attackPose(r.id,u.deployment,(u.strike?.take??-1)+1);
   deliver(T,r,{...attackFitting(r.id,index,u.rng),i:index,attack:true,prep:true,t:0,
     e:approaching,drive:.92,kick:0,release:0});
 }
 let blend=1;
 if(r.transition||r.stepBlend){
   if(r.transition)blend=smooth((now-r.transition.at)/r.transition.span);
   if(plan.phase==='impact'||plan.phase==='release')blend=Math.max(.90,blend);else if(plan.name==='hit')blend=Math.max(field && r.transition ? .40+.53*smooth((now-r.transition.at)/.057) : .90,blend);
   const launchSpan=plan.gait?.first ? .07*(u.stepDuration||1) : Infinity;
   const stride=r.stepBlend?smooth((now-r.stepBlend.at)/Math.min(launchSpan,r.stepBlend.span)):1;
   const handoff=r.transition?.handoff;
   const base=r.transition?.catchSpan?smooth((now-r.transition.at)/r.transition.catchSpan):1;
   for(const [k,b] of r.nodes){
     const leg=walking&&lowerBody.has(k),amount=1-(leg?stride:base<1&&lowerBody.has(k)?base:handoffWeight(handoff,k,now,blend));
     if(amount===0)continue;
     const a=(leg?r.stepBlend:r.transition).from.get(k);
     b.quaternion.slerp(a.q,amount);b.position.lerp(a.p,amount);b.scale.lerp(a.s,amount);
   }
   if(base>=1&&blend>=1&&(!handoff||now-handoff.at>=Math.max(handoff.head,handoff.arms)))r.transition=null;
   if(stride>=1)r.stepBlend=null;
 }
 // A contact can interrupt the handoff before the wrists finish blending.
 // Fit to the actual sampled bones, leaving the lower-body solve untouched.
 recover785(r,plan,u,p,now,battle,motion,field);
 if(field)settleUpperBody(T,r,plan,u,p,now,row.g);
 globalThis.CoriumEliteAction?.settle(r,plan,u,now,livePose);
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
   const y=floorOf(row,r,!!plan.gait||!!plan.burden302||r.planted||r.transition?.planted||!!v?.attack,folding,false,relief);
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
 row.g.userData.unitArt.motionPolish={
   technique:plan.technique,stanceLoad:plan.stanceLoad,gripLoad:plan.gripLoad,pressure400:plan.pressure400,stroke303:plan.stroke303,recoil303:plan.recoil303,approachLoad:plan.approachLoad,exchangeGesture:plan.exchangeGesture,
   weaponCycle:plan.weaponCycle,injury:plan.injury,burden302:plan.burden302,landingWeight:plan.landingWeight,impulse:plan.impulse,response:plan.response,revision:plan.revision,style:plan.style,travel:plan.shift,rhythm:plan.rhythm,delivery:v?.attack?v.kind:undefined,balance:plan.balance,focus:plan.focus,cross:plan.cross,recovery:plan.recovery,habit:plan.habit,
   watch:plan.watch,turnStep:plan.turnStep,presence:plan.presence,volley:plan.volley,combatRest:plan.combatRest,
   temperament:plan.temperament,personal:plan.personal,relock:plan.relock,forced:plan.forced,status:plan.status,pivot:plan.pivot,nearStride:plan.nearStride,company:plan.company,culture:plan.culture,duel:plan.duel,turnWeight:plan.turnWeight,
   alert:plan.alert,fieldStrain:plan.fieldStrain,inertia:plan.inertia,outcome:plan.outcome,exchange:plan.exchange,strain:plan.strain,skillId:motion.skillId,variant:plan.variant,phase:plan.phase,accent:plan.accent,plantAge:plan.plantAge,collapse:plan.collapse,variation:plan.variation,reaction:plan.reaction,responseIndex:plan.responseIndex,braced:!!plan.delivery?.brace,clip:plan.clip,blend,groundCorrection:correction,signature};
 return true;
}

function braceKnee(r,plan){
  const b=plan.balance;
  if(!plan.delivery?.attack||!(b?.support>0&&b.travel>0))return;
  const hip=r.nodes.get('pelvis'),origin=r.rest.get('pelvis').p;
  const leg=b.lead>0?'right_':'left_';
  const thigh=r.nodes.get(leg+'thigh').position;
  const shin=r.nodes.get(leg+'shin').position;
  const foot=r.nodes.get(leg+'foot').position;
  const offset=r.v.copy(thigh).applyQuaternion(hip.quaternion);
  const x=thigh.x+shin.x+foot.x, pivot=b.pivot||0;
  const dx=x+origin.x-hip.position.x-offset.x;
  const dz=thigh.z+shin.z+foot.z-Math.sin(pivot)*x+origin.z-offset.z;
  const dy=thigh.y+shin.y+foot.y+b.depth-offset.y;
  const reach=shin.length()+foot.length()-.007*b.support;
  const limit=dz+Math.sqrt(Math.max(0,reach*reach-dx*dx-dy*dy));
  const band=.052;
  const overlap=Math.max(0,band-Math.abs(hip.position.z-limit));
  const target=Math.min(limit,hip.position.z)-overlap*overlap/(4*band);
  hip.position.z-=Math.min(b.travel,hip.position.z-target);
}
