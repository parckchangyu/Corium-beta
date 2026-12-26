import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Installed inside the pose sampler, after the existing low-health effort.
// Use the sampled pose and battle time only, including on seek or when healed.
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

export async function installInjury302(root){
  const file=join(root,'assets/three/union-action-polish.js');
  let source=await readFile(file,'utf8');
  if(source.includes('carryWound302'))throw Error('injury302 already mounted');
  function patch(anchor,replacement){
    if(source.split(anchor).length!==2)throw Error('injury302 expected a single '+anchor);
    source=source.replace(anchor,()=>replacement);
  }
  patch('function planLayer(',carryWound302.toString()+'\nfunction planLayer(');
  const terminal=" if(options.terminal?.name==='death'&&plan.collapse&&!options.showcase&&!options.reduced)";
  patch(terminal,` if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&!motion.skillId)
   carryWound302(id,plan,u,p,now,battle);
`+terminal);
  const rest=" if(plan.rest&&r.id[0]!=='M'){";
  patch(rest,` if(plan.burden302){
   const {level,load}=plan.burden302;
   r.nodes.get('chest').position.y-=level*(.022+.016*load);
 }
`+rest);
  patch('plan.gait||plan.weight===0?0:floorOf(row,r)','plan.gait||plan.weight===0?0:floorOf(row,r,!!plan.burden302)');
  patch('floorOf(row,r,!!plan.gait||r.planted','floorOf(row,r,!!plan.gait||!!plan.burden302||r.planted');
  patch('injury:plan.injury,','injury:plan.injury,burden302:plan.burden302,');
  await writeFile(file,source);
}
