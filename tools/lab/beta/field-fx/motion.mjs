// Sample on the original GLB timeline. The incoming hit, pivot, foot solver
// and approach to the next strike keep priority over all finishing details.
function weaponImpulse(id,plan,u,p,now,battle,c,step){
  if(!battle||u.live===false||u.hidden||u.curhp<=0||plan.forced||plan.relock||
    plan.reaction||plan.status||plan.outcome||plan.pivot||plan.turnStep||
    plan.recoveryLayer||plan.arrival||plan.delivery?.brace||p.miss)return;
  const attacking=plan.name==='attack'||plan.name==='critical';
  if(!attacking&&(plan.name!=='idle'||plan.phase!=='idle'||p.moving||plan.response?.kind==='flinch'))return;
  const gear=attackFitting(id,step,u.rng),hand=gear.hand,kind=gear.kind;
  const add=(joint,x,y=0,z=0)=>{
    const v=plan.offsets[joint]??=[0,0,0];
    v[0]+=x;v[1]+=y;v[2]+=z;
  };
  const loaded=hand>0?'right_':'left_',free=!joinedArms(id)&&c.arms[hand>0?0:1];
  const rifle=kind==='aim'||kind==='shot'&&['rifle','heavy'].includes(gear.family);
  const stamp=u.strike?.at,dt=now-stamp;
  if(attacking){
    if(!(dt>=0&&dt<.38)||u.entryAt>stamp||u.strike?.result==='evade')return;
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
  if(!rest&&!strain)return;
  add('chest',4*strain+3*rest,-hand*4*rest,hand*(2*strain+3*rest));
  add('head',1.8*strain-4*rest,hand*3*rest);
  if(free&&!rifle&&!['bow','mount','twin','heavy'].includes(gear.family)){
    add(loaded+'upper_arm',free*(11*rest+3*strain),0,-3*hand*rest*free);
    add(loaded+'forearm',-5*rest*free);
  }
  plan.impulse=rest?'restow':'wounded';
}

export function motion(source,one){
  source=one(source,'function fieldGesture(id,plan,u,p,now,battle,c){',
    weaponImpulse+'\nfunction fieldGesture(id,plan,u,p,now,battle,c){');
  source=one(source,'   fieldGesture(id,plan,u,p,now,battle,c);',
    '   {fieldGesture(id,plan,u,p,now,battle,c);weaponImpulse(id,plan,u,p,now,battle,c,step);}');
  return one(source,'motionPolish={response:plan.response,',
    'motionPolish={impulse:plan.impulse,response:plan.response,');
}
