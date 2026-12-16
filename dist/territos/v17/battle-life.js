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
// The three deployment slots advance through different gestures. Their starts,
// durations and follow-through vary without consuming battle randomness.
// Shared boundaries keep neighbouring takes distinct even for long gestures.
// Each phrase lasts 24.5 s, with different lengths for the seven inner beats.
const bars=[[0,3.16,7.31,10.43,14.12,17.36,21.44,24.5],
            [0,4.21,7.36,10.47,14.71,17.85,21.08,24.5],
            [0,3.37,6.48,10.36,13.69,17.24,20.30,24.5]];
const gestures=['scan','check','shift','signature','tilt','adjust',null];
const precedes=(a,b)=>a.deployment===b.deployment?a.id<b.id:(a.deployment??0)<(b.deployment??0);
export function idleGesture(u,battle,now,seed){
  let lane=0,leader=u;
  for(const ally of battle.captains||[]){
    if(ally.side!==u.side||ally.live===false||ally.hidden)continue;
    if(precedes(ally,u))lane++;
    if(precedes(ally,leader))leader=ally;
  }
  if(now<0)return;
  const round=Math.floor(now/24.5),local=now-round*24.5;
  const bar=bars[(round+(u.side||0))%bars.length];
  let slot=0;
  while(slot<6&&local>=bar[slot+1])slot++;
  // Strides 1, 2, 4 each visit every slot exactly once. Change the order
  // on repeat without replaying the gesture at the cycle boundary.
  const index=slot*(1<<(round%3))%7;
  const start=(leader.deployment||0)+(leader.side||0)*3;
  const kind=gestures[(index+lane+start)%7];
  if(!kind)return;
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

// Motion of fabric on a single-piece scanned rig. Use smooth zones on the
// original rear silhouette, never the face, boots or front equipment.
// Values are rig-local offsets, sampled directly, including after a seek.
export function secondary(id,p,now,yaw){
  const w=breeze(now,p.x-3.5,p.y-3.5);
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

export {commandTurn} from './field-direction.js';
