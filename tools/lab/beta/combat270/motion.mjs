// Per-scan accents for the *fitted* basic grips. Degrees at full load:
// forward lean, shoulder lead, lateral lean, percentage of a beat to catch.
// The order is the stable combat ID (01–20), independent of display names.
export const carriage={
  U:[
    [4,6,1,23],[3,5,2,19],[3,8,2,12],[3,4,1,10],[4,7,3,15],
    [3,9,2,18],[7,4,2,27],[5,6,1,16],[4,2,1,13],[6,2,2,15],
    [6,3,1,22],[3,2,1,11],[2,5,2,9],[5,3,2,14],[2,4,3,11],
    [5,6,3,25],[3,3,2,12],[3,7,2,14],[6,5,2,26],[2,6,2,13]
  ],
  B:[
    [5,6,3,22],[4,8,2,17],[5,7,3,19],[4,9,3,14],[5,8,3,11],
    [3,10,3,12],[6,6,1,15],[5,7,2,13],[5,2,1,14],[2,7,3,9],
    [7,4,2,24],[4,7,2,11],[5,8,2,17],[4,6,3,12],[6,9,2,21],
    [5,10,3,23],[5,5,2,18],[4,4,2,12],[3,5,1,11],[4,9,3,16]
  ],
  A:[
    [3,6,2,20],[3,8,3,13],[2,5,3,24],[6,6,2,26],[2,10,3,14],
    [4,7,1,15],[3,7,3,12],[5,5,2,17],[3,8,1,16],[4,5,3,21],
    [3,9,3,13],[4,3,2,19],[3,5,3,23],[2,6,2,27],[3,6,3,25],
    [4,6,1,17],[3,4,3,22],[3,7,2,11],[2,5,2,21],[4,5,3,26]
  ],
  M:[
    [4,4,1,21],[5,5,1,20],[4,5,2,24],[4,6,1,14],[5,6,2,17],
    [3,7,1,13],[4,7,2,15],[4,8,2,16],[7,4,1,28],[5,6,2,15],
    [3,8,1,18],[6,2,1,21],[3,6,2,10],[6,4,1,23],[4,5,1,22],
    [3,5,1,19],[4,6,2,13],[5,4,1,17],[5,5,1,16],[3,6,2,12]
  ]
};

// One additive pass before planted-foot and grip fitting. Counter-rotate the
// neck and avoid individual arms (including the five fused miniatures).
export function loadGrip(plan,u,p,now,profile){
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
