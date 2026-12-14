// Presentation only. Read resolved outcomes, never guess from the remaining HP.
// The contact is in board coordinates at the instant of damage. World -> local
// rotation lets the same pose take a hit from either flank or from behind.
const profiles={
  intercept:{span:.16,flash:.143,tint:0x65d9ff,light:'frost'},
  graze:{span:.225,flash:.21,tint:0xffe066,light:'gilt'},
  hit:{span:.295,flash:.234,tint:0xffffff,light:'ivoryFlash'},
  predicted:{span:.46,flash:.375,tint:0xff5252,light:'rupture'}
};
const clamp=x=>Math.max(0,Math.min(x,1)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function outcome(result){
  return Object.hasOwn(profiles,result)?result:'hit';
}
export const hitSpan=event=>profiles[outcome(event?.result)].span;
export function contactPose(u,time,yaw=0,weight=1){
  const e=u.impact;
  if(!Number.isFinite(e?.at))return null;
  const result=outcome(e.result),age=time-e.at,t=age/hitSpan(e);
  if(!(t>=0&&t<1))return null;
  const a=(e.sx??u.x??0)-(e.x??u.x??0),b=(e.sy??u.y??0)-(e.y??u.y??0);
  const mag=Math.hypot(a,b),cs=Math.cos(yaw),sn=Math.sin(yaw);
  const x=mag?(a*cs-b*sn)/mag:0,z=mag?(a*sn+b*cs)/mag:1;
  const sign=Math.abs(x)>.12?Math.sign(x):((u.serial??u.deployment??0)+Math.round(e.at*13))%2?1:-1;
  const beat=(a,b,c)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));
  const kick=beat(-.115,.069,.45),catchUp=beat(.07,.38,.88),settle=beat(.39,.69,1);
  const mass=1/Math.sqrt(weight);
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
  const delta={},set=(name,a,b=0,c=0)=>delta[name]=[a*mass,b*mass,c*mass];
  set('pelvis',pitch*.26,turn*.25,roll*.22);
  set('chest',pitch*.74,turn*.75,roll*.78);
  set('head',nod-.3*pitch,-.68*turn,-.45*roll);
  for(const s of [-1,1]){
    const key=s>0?'left_':'right_',near=s===sign,leg=bend*(near?.79:1.05),step=stop*s*sign;
    const arm=sweep*(near?1:.37);
    set(key+'upper_arm',arm,0,s*(.47*arm+3*catchUp));
    set(key+'forearm',-Math.abs(arm)*.48-5*catchUp);
    set(key+'thigh',-leg+step,0,-roll*.18);
    set(key+'shin',leg*1.83);
    set(key+'foot',-.83*leg-step,0,roll*.18);
  }
  return {result,t,delta,shift:[(-push*x-slip*z)*mass,(-push*z+slip*x)*mass],
    pitch:pitch*mass,turn:turn*mass,roll:roll*mass,bend:bend*mass,kick};
}

export function layerContact(plan,frame,c){
  if(!frame)return;
  const braced=!!plan.delivery?.brace,layer=plan.name!=='hit';
  const strength=layer?.43:braced?.72:1;
  plan.reaction=frame.result;
  for(const [key,angles] of Object.entries(frame.delta)){
    const arm=key.includes('_arm')||key.endsWith('forearm');
    if((layer||braced)&&(arm||key.includes('thigh')||key.includes('shin')||key.includes('foot')))continue;
    const amount=arm?c.arms[key.startsWith('right')?0:1]:1;
    const base=plan.offsets[key]||[0,0,0];
    plan.offsets[key]=base.map((v,j)=>v+angles[j]*strength*amount);
  }
  plan.shift=plan.shift.map((v,j)=>Math.max(-.14,Math.min(.14,v+strength*frame.shift[j])));
}

// The same colours as the damage numerals, with four distinct silhouettes.
// Each part of a simultaneous receipt has a local origin and direction.
// Geometry shares the battlefield's depth-tested ribbon and glow pools.
export function drawImpacts(state,time,paint,put){
  const {ribbon,point,lanePoint,particles,reduced,spark}=paint;
  for(const [unit,receipt] of state.damageCues||[]){
    const age=time-receipt.at;
    if(!(age>=0&&age<.38)||!(receipt.amount>0||receipt.sacrifice>0))continue;
    const parts=receipt.contacts?Object.values(receipt.contacts):[unit.impact?.at===receipt.at?unit.impact:{}];
    for(const event of parts){
      const key=outcome(event.result),style=profiles[key],t=age/style.flash;
      if(t>=1)continue;
      const x=receipt.x??unit.x,z=receipt.y??unit.y;
      const lane=event.lane??unit.lane??unit.variant,crew=!unit.id||unit.id.startsWith('T-');
      const root=crew&&lanePoint&&lane!=null?lanePoint(x,z,lane):point(x,z,crew?.287:.503);
      const size=(crew?.73:1)*(parts.length>1?.82:1);
      const angle=Math.atan2((event.sx??x)-x,(event.sy??z+1)-z),dx=Math.sin(angle),dz=Math.cos(angle);
      const at=(side,up,depth=0)=>{
        const p=root.clone(),d=(depth+.163)*size;
        p.x+=dx*d+dz*side*size;p.z+=dz*d-dx*side*size;p.y+=up*size;
        return p;
      };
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
        const sign=Math.cos(13*receipt.at)<0?-1:1;
        const tangent=(v,h)=>at(sign*(v-.32),h+.28*v,.064-v*.24);
        light(tangent(ease*.74,.019),.189,.083,f);
        for(const j of [0,1]){
          const a=.62*ease-.089*j;
          dash(tangent(a,-j*.059),tangent(a+(.62-.16*j)*f,-j*.059),j?.019:.044,f);
        }
        for(let j=0;j<3;j++)spark(tangent(.24+ease*(.36+j*.137),.067*j*ease-.12*t*t),shade,.023*f,f);
      }else if(key==='hit'){
        light(at(0,0),.296,.274,.9*f);light(at(0,0),.39,.059,flash);
        for(let j=0;j<5;j++){
          const a=j*2.51+receipt.at,r=.14+.18*ease+.04*(j%2);
          const ray=d=>at(Math.cos(a)*d,Math.sin(a)*d-.095*t*t,.073*d);
          dash(ray(.224*ease),ray(r),.019+.049*flash,f);
          spark(ray(r+.025),0xffedd0,.034*f,f);
        }
      }else{
        light(at(0,0),.57,.47,.95*f);light(at(0,0),.76,.088,flash);
        // Split red cross, outward hot fragments and a delayed, broken wave.
        for(const a of [-.98,.57,2.16,3.71]){
          const ray=r=>at(Math.cos(a)*r,Math.sin(a)*r,.088*r);
          dash(ray(.32*ease),ray(.55+.19*ease-.26*t*t),.041*f+.132*flash,f);
        }
        for(let j=0;j<8;j++){
          const a=j*2.4+receipt.at,r=(.27+.055*(j%4))*ease;
          spark(at(Math.cos(a)*r,Math.sin(a)*r+.22*ease-.33*t*t,.21*ease),j%2?0xffac59:shade,.044*f,f);
        }
        const sweep=clamp((t-.073)/.927);
        if(sweep>0)for(const s of [-1,1])trail(q=>{
          const a=s*(.23+2.66*q),r=.19+.43*Math.sqrt(sweep);
          return at(r*Math.cos(a),-.41+.04*Math.sin(q*3.14),r*Math.sin(a)-.16);
        },.054*f,Math.sin(Math.PI*Math.sqrt(sweep))*.88,0xff6441);
      }
    }
  }
}
