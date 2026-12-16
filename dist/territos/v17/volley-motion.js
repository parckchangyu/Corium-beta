// The simulation uses pursuitAim for the assault passive and BattleRead
// uses relock for a movement-assisted pursuit. Both can apply to the same
// attack order. Consume the first actual contact of each distinct event
// here, never on a render frame or by mutating either gameplay object.
const accents=new WeakMap(),seen=new WeakSet(),previous=new WeakMap();
export function recordVolley(hit,actual,presentation,cue,now){
  const {source:u,target,result}=hit;
  const s=u.strike,order=u.order,aim=u.pursuitAim;
  if(!(actual>0)||!u.id||u.side===target.side||order?.kind!=='attack'||
     hit.spread||hit.protecting||hit.skill||hit.steelwing||hit.counter||
     !s||s.at!==now||s.result!==result||!['hit','graze','predicted'].includes(result))return;
  const chain=hit.pursuing&&u.role==='돌격'&&aim&&u.pursuitMark===target&&
    (!target.id||aim.originalDeployment===target.deployment);
  const first=chain&&!seen.has(aim);
  if(first)seen.add(aim);
  const pursuit=presentation==='relock'&&cue?.kind==='relock'&&cue.order===order&&
    cue.target===target&&cue.at<=now;
  // Turn out of the previous public contact, even if the fallen actor
  // has already disappeared. With no earlier hit, use the fitted hand.
  const last=previous.get(u);
  if(u.role==='돌격')previous.set(u,{order,dx:s.tx-s.sx,dz:s.ty-s.sy});
  if(result!=='hit'||(pursuit?seen.has(cue):!first))return;
  if(pursuit)seen.add(cue);
  const side=last?.order===order?Math.sign(last.dz*(s.tx-s.sx)-last.dx*(s.ty-s.sy)):0;
  accents.set(s,{order,deployment:u.deployment,kind:pursuit?'pursuit':'chain',side});
}

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const beat=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));

// Work on the shoulder girdle only. Contact, the fitted grip (including
// fused arms), the planted boot and the recovery deadline stay intact.
export function layerVolley(id,plan,u,p,now,battle){
  const v=plan.delivery;
  if(!p.field||battle.phase!=='action'||battle.winner!=null||u.live===false||u.hidden||
     plan.name!=='attack'||!v?.attack||v.prep||v.brace||p.forced||p.miss||p.relock)return;
  const s=u.strike,mark=accents.get(s);
  if(!mark||mark.order!==u.order||mark.deployment!==u.deployment||
     u.impact?.at>=s.at&&u.impact.at<=now||u.stepAt>=s.at&&u.stepAt<=now)return;
  const t=(now-s.at)/Math.max(.20,s.duration||.30);
  if(!(t>0&&t<1))return;
  const chain=mark.kind==='chain',side=chain&&mark.side||v.hand;
  const braced=v.kind==='shield'||v.kind==='slam'||v.family==='heavy';
  const aim=v.kind==='aim'||v.kind==='bow',spell=v.kind==='spell';
  const peak=braced?.42:aim?.26:.32;
  const drive=beat(t,0,peak,.84),settle=beat(t,peak,.68,1);
  // Pursuit drives through the old line and catches the breath. Chain
  // carries a lateral sweep into the new line, then checks the shoulder.
  const lean=chain?2*drive-3*settle:
    (spell?-6:aim?4:braced?9:7)*drive-(spell?-3:2)*settle;
  const twist=side*(chain?(aim?6:braced?9:13)*drive-5*settle:
    (v.shot?2:4)*drive-2*settle);
  const roll=side*(chain?-5*drive+3*settle:2*drive);
  const chest=plan.offsets.chest??=[0,0,0],head=plan.offsets.head??=[0,0,0];
  chest[0]+=lean;chest[1]+=twist;chest[2]+=roll;
  head[0]-=.72*lean;head[1]-=.84*twist;head[2]-=.72*roll;
  plan.volley={kind:mark.kind,side,drive,settle};
}
