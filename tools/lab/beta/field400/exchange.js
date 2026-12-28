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
