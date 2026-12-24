import {salvoSpacing} from './salvo.mjs';

// Work in the current actor's shoulder frame. Each sample is a function of
// the existing stroke, not of how often the renderer was called. The hip,
// foot targets, resolved contact pose and gameplay clock are never moved.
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

export function kinetics(s,one){
  s=one(s,'{contactPose,layerContact,layerRecovery,exchangePose}',
    '{hitSpan,contactPose,layerContact,layerRecovery,exchangePose}');
  const start='function planLayer(id,u,p,now,battle,motion,durations,memory,options,take){';
  s=one(s,start,salvoSpacing.toString()+'\n'+kineticPhrase.toString()+'\n'+start);
  const anchor='globalThis.CoriumBattleArt?.articulate(plan,u,p,now,battle);';
  return one(s,anchor,anchor+`
 if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&battle?.phase==='action'&&battle.winner==null)
   kineticPhrase(id,plan,u,p,now,c,motion);`);
}

export function kineticGrip(s,one){
  // Pass fitted targets through the existing two-link IK. This preserves
  // bone lengths, wrist orientation constraints and the later barrel solve.
  return one(s,`const hold=(side,x,y,z,p,a=0,bank=0,w=1)=>solve(T,r,side,
   [x+side*(.028*cross+arc*(side===s?1:.55)),y+.068*cross,z],p,a,bank,clamp(e*w),cross);`,`const hold=(side,x,y,z,p,a=0,bank=0,w=1)=>{
   const cue=v.kineticGrip,offset=cue&&(side===s?cue.lead:cue.other);
   if(offset){
     x+=offset[0];y+=offset[1];z+=offset[2];p+=offset[3];a+=offset[4];bank+=offset[5];
   }
   solve(T,r,side,[x+side*(.028*cross+arc*(side===s?1:.55)),y+.068*cross,z],
     p,a,bank,clamp(e*w),cross);
 };`);
}
