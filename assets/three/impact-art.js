// Presentation only. Read resolved outcomes, never guess from the remaining HP.
// The contact is in board coordinates at the instant of damage. World -> local
// rotation lets the same pose take a hit from either flank or from behind.
const profiles={
  intercept:{span:.16,flash:.143,tint:0x65d9ff,light:'frost'},
  graze:{span:.225,flash:.21,tint:0xffe066,light:'gilt'},
  hit:{span:.295,flash:.234,tint:0xff5252,light:'contactRed'},
  predicted:{span:.46,flash:.375,tint:0xff87cf,light:'rupture'}
};
const clamp=x=>Math.max(0,Math.min(x,1)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function outcome(result){
  return Object.hasOwn(profiles,result)?result:'hit';
}
export const hitSpan=event=>profiles[outcome(event?.result)].span;
export function contactPose(u,time,yaw=0,weight=1,powered=false){
  const e=u.impact;
  if(!Number.isFinite(e?.at))return null;
  const result=outcome(e.result),age=time-e.at,duration=hitSpan(e);
  const reading=result==='predicted'?globalThis.CoriumThree?.firstRead?.(u,e.at):undefined;
  let reactionAge=age;
  if(reading===true){
    // Catch the extension peak for 50 ms, then rejoin the normal recovery.
    if(age<.035)reactionAge=age*(.055/.035);
    else if(age<.085)reactionAge=.055;
    else reactionAge=.055+(age-.085)*(duration-.055)/(duration-.085);
  }
  const t=reactionAge/duration;
  if(!(t>=0&&t<1))return null;
  const a=(e.sx??u.x??0)-(e.x??u.x??0),b=(e.sy??u.y??0)-(e.y??u.y??0);
  const mag=Math.hypot(a,b),cs=Math.cos(yaw),sn=Math.sin(yaw);
  const x=mag?(a*cs-b*sn)/mag:0,z=mag?(a*sn+b*cs)/mag:1;
  const take=(e.take||0)&3;
  const lead=((u.serial??u.deployment??0)+take)%2?1:-1;
  const sign=Math.abs(x)>.12?Math.sign(x):lead;
  const machine=powered||u.faction==='monarch'||u.id?.startsWith('M')||u.id==='T-monarch';
  const beat=(a,b,c)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));
  const kick=beat(-.115,[.069,.11,.043,.09][take],[.45,.38,.42,.5][take]);
  const catchUp=beat(.07,[.38,.45,.32,.411][take],.88),settle=beat(.39,.69,1);
  const mass=(reading===false?.61:1)/Math.sqrt(weight);
  let pitch,turn,roll,bend,sweep,nod,stop,push,slip=0;
  switch(result){
  case 'intercept':{
    // A quick shoulder check. The head tucks in and the feet stay still.
    const check=beat(-.1,.08,.58);
    pitch=4*check;turn=4*sign*check;roll=sign*3*check;
    bend=3*catchUp;sweep=-8*check;nod=8*check;stop=0;push=.011*check;
    break;
  }
  case 'graze':{
    // Rotate the leading shoulder clear and counter-turn on the return.
    const skim=beat(-.09,.19,.75),glide=beat(.05,.31,.91);
    pitch=5*skim;turn=sign*(26*skim-8*settle);roll=sign*(13*glide-3*settle);
    bend=5*glide;sweep=13*skim;nod=5*skim;stop=3*glide;
    push=.009*skim;slip=sign*(.048*glide-.009*settle);
    break;
  }
  case 'predicted':{
    // Initial extension, delayed hip travel, deep catch, then a second
    // recovery beat. The planted foot and the catching foot have separate arcs.
    const breakBack=beat(-.107,.12,.54),sink=beat(.14,.505,.966);
    pitch=-35*z*breakBack+27*sink-6*settle;
    turn=sign*(17*breakBack-10*sink);roll=35*x*breakBack+sign*9*sink;
    bend=9*kick+30*sink;stop=16*catchUp+4*settle;
    sweep=27*breakBack-16*sink;nod=-20*kick+15*sink-5*settle;
    push=.086*breakBack+.064*catchUp+.012*settle;break;
  }
  default:
    pitch=-17*z*kick+11*catchUp-3*settle;turn=sign*(9*kick-5*catchUp);
    roll=18*x*kick+sign*4*catchUp;bend=4*kick+14*catchUp;
    sweep=11*kick-5*catchUp;nod=-8*kick+6*catchUp;stop=6*catchUp;
    push=.048*kick+.018*catchUp;
  }
  // Four catches: planted, turn through the shoulder, sink low, then
  // a diagonal recovery. Keep the source direction and contact frame fixed.
  const energy=({intercept:.28,graze:.61,hit:.81,predicted:1})[result];
  const accent=energy*beat(-.035,.162,.565),follow=energy*beat(.132,.454,.97);
  if(take===1){
    turn+=sign*(13*accent-6*follow);roll-=sign*4*follow;
    sweep+=9*accent;nod+=6*follow;slip+=sign*.024*accent;
  }else if(take===2){
    pitch+=8*accent+3*follow;turn*=.68;stop*=.74;
    bend+=8*accent+2*follow;nod-=5*follow;push*=.8;
  }else if(take===3){
    roll+=lead*(10*accent-7*follow);sweep-=7*accent;
    turn-=lead*(8*kick-6*settle)*energy;slip+=lead*.029*follow;
  }
  // Powered joints lock briefly before their damping stroke. A soft joint
  // follows the torso with a lag instead. Neither part moves the unit root.
  const lag=energy*beat(.061,.25,.62),lock=energy*beat(.24,.325,.472);
  if(machine){
    turn+=sign*4*lock;nod+=6*lock-4*lag;sweep*=.62;
    pitch+=3.5*lock;roll*=.82;
  }else{
    nod+=3.2*(lag-accent);sweep+=4*(lag-accent);
  }
  const delta={},set=(name,a,b=0,c=0)=>delta[name]=[a*mass,b*mass,c*mass];
  set('pelvis',pitch*.26,turn*.25,roll*.22);
  set('chest',pitch*.74,turn*.75,roll*.78);
  set('head',nod-.3*pitch,-.68*turn,-.45*roll);
  for(const s of [-1,1]){
    const key=s>0?'left_':'right_',near=s===sign,leg=bend*(near?.79:1.05),step=stop*s*sign;
    const arm=sweep*(near?1:.37)+(near?-4:5)*lag;
    const heel=step*(take===3?.46:.21);
    set(key+'upper_arm',arm,0,s*(.47*arm+3*catchUp));
    set(key+'forearm',-Math.abs(arm)*.48-5*catchUp);
    set(key+'thigh',-leg+step,0,-roll*.18);
    set(key+'shin',leg*1.83);
    set(key+'foot',-.83*leg-step+heel,0,roll*.18);
  }
  return {result,t,take,delta,shift:[(-push*x-slip*z)*mass,(-push*z+slip*x)*mass],
    side:sign,pitch:pitch*mass,turn:turn*mass,roll:roll*mass,bend:bend*mass,kick};
}

// A received heal is a breath or a short servo reset, not a new stride.
// Keep the loaded stance, held item and locomotion clock on their own paths.
export function layerRecovery(plan,id,age,duration){
  if(!(duration>0&&age>=0&&age<duration))return;
  if(!['walk','guard','idle','cast','skill'].includes(plan.name)||plan.phase==='windup')return;
  const t=age/duration,mech=id[0]==='M';
  const pulse=(a,b,c)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));
  const intake=pulse(0,mech?.09:.17,.44),lift=pulse(.09,mech?.32:.42,.89);
  const easeOut=pulse(.40,.65,1);
  const amount=plan.delivery?.skill ? .32 : plan.delivery?.brace ? .68 : 1;
  const side=plan.delivery?.hand??1;
  const chest=plan.offsets.chest??=[0,0,0],head=plan.offsets.head??=[0,0,0];
  chest[0]+=(5*intake-9*lift+2*easeOut)*amount;
  chest[1]+=side*amount*(mech?8*(intake-lift):4*(lift-easeOut));
  head[0]+=amount*((mech?9:6)*intake-5*lift+3*easeOut);
  plan.recoveryLayer=true;
}

export function layerContact(plan,frame,c){
  if(!frame)return;
  const braced=!!plan.delivery?.brace,layer=plan.name!=='hit';
  const trading=layer&&!!plan.balance;
  // Protect a skill's release silhouette. The torso gives more easily
  // during the gather and return, without moving its contact or its stance.
  const casting=plan.delivery?.skill;
  const strength=trading ? .68 : casting ? (plan.phase==='release' ? .28 : braced ? .38 : .56)
    : layer ? .43 : braced ? .72 : plan.arrival?.carry ? .43+.57*plan.arrival.t : 1;
  plan.reaction=frame.result;plan.responseIndex=frame.take;
  if(braced&&!layer){
    const stance=plan.delivery.brace;
    stance.depth=Math.min(.206,stance.depth+.00086*frame.bend);
    stance.flinch*=frame.result==='intercept'?.43:frame.result==='graze'?.61:1;
  }
  for(const [key,angles] of Object.entries(frame.delta)){
    if((trading||casting)&&key==='pelvis')continue;
    const arm=key.includes('_arm')||key.endsWith('forearm');
    if((layer||braced)&&(arm||key.includes('thigh')||key.includes('shin')||key.includes('foot')))continue;
    const amount=arm?c.arms[key.startsWith('right')?0:1]:1;
    const base=plan.offsets[key]||[0,0,0];
    plan.offsets[key]=base.map((v,j)=>v+angles[j]*strength*amount);
  }
  if(trading){
    // The struck shoulder yields first and the head catches up. Keep the
    // shared prop, hips and both foot targets on their attacking paths.
    const yieldSide=frame.side*frame.kick*(frame.result==='intercept'?2:6);
    plan.offsets.chest[2]+=yieldSide;
    plan.offsets.head[2]-=.44*yieldSide;
    return;
  }
  if(!casting)plan.shift=plan.shift.map((v,j)=>Math.max(-.14,Math.min(.14,v+strength*frame.shift[j])));
}

// The target supplies the material, independent of the attacker's trails.
const chips={union:'alloyChip',astra:'leafChip',black_comet:'cinderChip',monarch:'giltChip'};
function debris(unit,state,kind,age,take,at,angle,size,put){
  const faction=unit.faction||state.teams?.[unit.side]||
    ({U:'union',B:'black_comet',A:'astra',M:'monarch'})[unit.id?.[0]];
  const chip=chips[faction];
  if(!chip)return;
  const n=kind==='predicted'?7:kind==='hit'?4:kind==='graze'?2:1;
  const drift=chip==='leafChip',speed=chip==='cinderChip'?1.28:1;
  const span=kind==='predicted'?.443:kind==='hit'?.311:kind==='graze'?.215:.14;
  const power=kind==='predicted'?1:kind==='hit'?.76:.54;
  for(let j=0;j<n;j++){
    const f=(age-.013-.008*(j%3))/span;
    if(f<0||f>=1)continue;
    const seed=j*2.39996+take*1.72,arc=f*(1.67-.67*f);
    const fan=kind==='graze'?(take%2?-1:1)*(1.1+.25*j):Math.cos(seed);
    const distance=(.24+.062*(j%4))*power*speed*arc;
    const flutter=drift?.064*f*Math.sin(10*f+seed):0;
    const y=(.34+.37*Math.sin(seed))*distance+.175*power*4*f*(1-f)-.398*f*f;
    const p=at(fan*distance+flutter,y,distance*(.34+.43*Math.sin(seed*2)));
    const k=(.04+.009*(j%3))*size*power*(1-smooth((f-.49)/.51));
    put(chip,p,k,angle+seed+f*(j%2?3:-4),seed+f*(drift?3:8),flutter*14+seed-f*3);
  }
}

// The same colours as the damage numerals, with four distinct silhouettes.
// Each part of a simultaneous receipt has a local origin and direction.
// Geometry shares the battlefield's depth-tested ribbon and glow pools.
export function drawImpacts(state,time,paint,put,actors){
  const {ribbon,point,lanePoint,particles,reduced}=paint;
  for(const [unit,receipt] of state.damageCues||[]){
    const age=time-receipt.at;
    if(!(age>=0&&age<.48)||!(receipt.amount>0||receipt.sacrifice>0))continue;
    const parts=receipt.contacts?Object.values(receipt.contacts):[unit.impact?.at===receipt.at?unit.impact:{}];
    for(const event of parts){
      const key=outcome(event.result),style=profiles[key],t=age/style.flash;
      const take=(event.take||0)&3;
      const x=receipt.x??unit.x,z=receipt.y??unit.y;
      const lane=event.lane??unit.lane??unit.variant,crew=!unit.id||unit.id.startsWith('T-');
      const root=crew&&lanePoint&&lane!=null?lanePoint(x,z,lane):point(x,z,crew?.287:.503);
      // The shuttle floats above a worker's usual contact point. Anchor the
      // flash to its front casing, preserving the original tile and lane.
      const hull=crew&&actors?.get(unit)?.squire;
      const scale=hull?actors.get(unit).g.scale.y:1;
      if(hull)root.y+=.414*scale-(lanePoint&&lane!=null?.268:.287);
      const size=(hull?scale:crew?.73:1)*(parts.length>1?.82:1);
      const angle=Math.atan2((event.sx??x)-x,(event.sy??z+1)-z),dx=Math.sin(angle),dz=Math.cos(angle);
      const at=(side,up,depth=0)=>{
        const p=root.clone(),d=depth*size+(hull?.286*scale:.163*size);
        p.x+=dx*d+dz*side*size;p.z+=dz*d-dx*side*size;p.y+=up*size;
        return p;
      };
      if(key==='predicted'&&globalThis.CoriumThree?.firstRead?.(unit,event.at)===false){
        // Subsequent hits keep a pink receipt and a small amber chip.
        const f=1-age/.16;
        if(f>0){
          put(style.light,at(0,0),[.24*size,.145*size,.76*f]);
          if(particles&&!reduced)put('giltChip',at(.16*(1-f),.12*(1-f)),.046*f*size,angle,4*f);
        }
        continue;
      }
      if(!reduced&&particles)debris(unit,state,key,age,take,at,angle,size,put);
      if(t>=1)continue;
      const shade=style.tint,f=1-t,ease=1-f**3,flash=f*f;
      const light=(p,w,h,a)=>put(style.light,p,[size*w,size*h,a]);
      if(reduced||!particles){
        light(at(0,0),.18,.13,.45*f);continue;
      }
      const trail=(path,w,alpha=f,col=shade)=>ribbon(path,w*size,col,alpha);
      const dash=(a,b,w,alpha=f,col=shade)=>trail(q=>a.clone().lerp(b,q),w,alpha,col);
      if(key==='intercept'){
        // Small, cold, broken chevron. No halo or ground shock.
        light(at(0,.037),.18,.14,.76*f);
        for(const s of [-1,1])dash(at(s*.025,.016),at(s*(.117+.097*ease),.104+.067*ease,.033),.04*f+.013);
      }else if(key==='graze'){
        const sign=take%2?-1:1;
        const tangent=(v,h)=>at(sign*(v-.32),h+[.28,-.27,.43,-.16][take]*(v-.32)+.06,.064-v*.24);
        light(tangent(ease*.74,.019),.189,.083,f);
        for(const j of [0,1]){
          const a=.62*ease-.089*j;
          dash(tangent(a,-j*.059),tangent(a+(.62-.16*j)*f,-j*.059),j?.019:.044,f);
        }

      }else if(key==='hit'){
        light(at(0,0),.296,.274,.9*f);light(at(0,0),.39,.059,flash);
        for(let j=0;j<5;j++){
          const a=j*2.51+take*1.43,r=.14+.18*ease+.04*(j%2);
          const ray=d=>at(Math.cos(a)*d,Math.sin(a)*d-.095*t*t,.073*d);
          dash(ray(.224*ease),ray(r),.019+.049*flash,f);
        }
      }else{
        light(at(0,0),.57,.47,.95*f);light(at(0,0),.76,.088,flash);
        // Split pink cross, outward hot fragments and a delayed, broken wave.
        for(const [j,axis] of [-.98,.57,2.16,3.71].entries()){
          const a=axis+[0,.31,-.5,.55][take],long=(j+take)%2;
          const ray=r=>at(Math.cos(a)*r,Math.sin(a)*r,.088*r);
          dash(ray(.23*ease),ray((long?.55:.365)+.15*ease-.23*t*t),.034*f+(long?.103:.079)*flash,f);
        }
        const sweep=clamp((t-.073)/.927);
        if(sweep>0)for(const s of [-1,1])trail(q=>{
          const a=s*(.23+2.66*q),r=.19+.43*Math.sqrt(sweep);
          return at(r*Math.cos(a),-.453+.025*Math.sin(q*3.14),r*Math.sin(a)-.16);
        },.054*f,Math.sin(Math.PI*Math.sqrt(sweep))*.88,shade);
      }
    }
  }
}

// Pair the defender's existing contact with the resistance felt at the
// attacker's shoulder. Source and target read the same resolved event clock.
const idiom={
 U:{load:5,turn:3,side:0,recover:.64,guard:4},     // short, square stance
 B:{load:10,turn:13,side:6,recover:.87,guard:1},  // follow the lead shoulder
 A:{load:2,turn:9,side:-5,recover:.94,guard:-3},  // turn out and unwind
 M:{load:7,turn:2,side:0,recover:.76,guard:6}     // lock, then release
};
export function exchangePose(id,u,plan,time,progress,previous){
 const style=idiom[id[0]];
 if(!style)return;
 const {offsets,delivery:v,name,phase}=plan;
 const add=(key,x,y=0,z=0)=>{
   const a=offsets[key]??=[0,0,0];
   a[0]+=x;a[1]+=y;a[2]+=z;
 };
 const planted=!!v?.brace,hand=v?.hand<0?-1:1;
 const machine=id[0]==='M',wind=phase==='windup';
 const attack=name==='attack'||name==='critical';
 if(wind||attack){
   const strike=u.strike;
   const age=time-strike?.at;
   // Continuous recovery into the next preparation, even after a dropped frame.
   const gap=wind?u.windup?.at-strike?.at:strike?.at-previous;
   const carry=Number.isFinite(gap)&&gap>0?1-smooth((gap-.12)/.38):0;
   const prep=wind?smooth(progress):0;
   const follow=attack&&!wind?smooth((progress-.045)/.26)*(1-smooth((progress-.34)/(style.recover-.34))):0;
   const lock=machine&&attack&&!wind?1-smooth((progress-.16)/.21):0;
   const resistance=({intercept:.82,graze:-.47,hit:.54,predicted:1})[strike?.result]??0;
   const shock=attack&&!wind&&age>=0?(1-smooth((age-.018)/.124))*resistance:0;
   const force=(v?.shot?.57:1)*(planted?.48:1);
   const tuck=force*(follow-.68*prep+carry*(wind?1-prep:0)*.48);
   add('chest',style.load*tuck-6*shock+2*lock,hand*(style.turn*tuck-4*shock),hand*style.side*tuck);
   add('head',-style.load*tuck*.56+3*shock,-hand*style.turn*tuck*.7);
   if(!planted){
     add('pelvis',2*shock+2*follow,hand*style.turn*tuck*.23);
     const rear=hand>0?'right_':'left_';
     add(rear+'thigh',-4*follow);add(rear+'shin',6*follow);add(rear+'foot',-2*follow);
   }
   plan.exchange={shock,carry,follow};
 }
 // Exhaustion is a continuous visual state. No HP thresholds in the rules.
 if(!wind&&['walk','idle','guard'].includes(name)){
   const strain=u.hp>0&&Number.isFinite(u.curhp)?smooth((.55-u.curhp/u.hp)/.43):0;
   const breath=machine?0:(plan.rest?.air??.5)-.5;
   const lean=(name==='walk'?.56:1)*(planted?.48:1);
   const sag=machine?strain*5:strain*(8-5*breath);
   add('chest',lean*(style.guard+sag),0,lean*style.side*.45);
   add('head',lean*(strain*(machine?9:3)-style.guard*.66),0,-lean*style.side*.27);
   if(!planted){
     add('pelvis',strain*2);
     add('left_upper_arm',strain*4);add('right_upper_arm',strain*3);
   }
   plan.strain=strain;
 }
}
