import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Shape the existing pose rather than stacking another swing onto it.
// The incoming and outgoing clocks are receipts, not render-frame counters.
// Targets are in degrees across the hip and ribs. Only the ribs and neck
// change here. The ordinary two-foot and fitted grip solvers still run last.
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

export async function installFight303(root){
  const file=join(root,'assets/three/union-action-polish.js');
  let s=await readFile(file,'utf8');
  if(s.includes('function phrase303('))throw Error('fight303 already mounted');
  const replace=(a,b)=>{
    if(s.split(a).length!==2)throw Error('fight303 mismatched pose hook '+a);
    s=s.replace(a,()=>b);
  };
  replace('function planLayer(',phrase303.toString()+'\nfunction planLayer(');
  const grip='loadGrip(plan,u,p,now,carriage270[id[0]]?.[Number(id.slice(1))-1]);';
  replace(grip,grip+'\n       phrase303(id,plan,u,p,now);');
  replace('gripLoad:plan.gripLoad,','gripLoad:plan.gripLoad,stroke303:plan.stroke303,recoil303:plan.recoil303,');
  await writeFile(file,s);
}
