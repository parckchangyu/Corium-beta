// AI preferences only. The player and study worker use the same validation,
// reservations and cooldowns. Never inspect the opposing side's orders.
export function engine(source,one){
  const edit=(a,b)=>{source=one(source,a,b)};
  const score='  function score(u,s,t,enemies){';
  edit(score,`  // Only public, stationary warnings. A fuse travels with its host.
  function warned(u,p){
    return state.environment?.warning&&RegionEnvironment.inside(p,state.environment.warning)||
      state.zones.some(z=>z.source.side!==u.side&&['bomb','orbital','bell'].includes(z.effect)&&inArea(z,p,z.s.radius));
  }
  function rescueValue(u,t,risk){
    if(t.id===u.id||warned(u,u))return 0;
    const here=risk(u),there=risk(t),hazard=warned(u,t);
    const patient=t.curhp+shieldLeft(t),reserve=u.curhp+shieldLeft(u);
    if(here>there||reserve<patient*1.2||reserve<u.hp*.45)return 0;
    if(!hazard&&(here===there||patient>t.hp*.72))return 0;
    // Do not cancel an ally's own escape from a pulse.
    if(t.motion?.status==='moving'&&t.motion.path.length&&!warned(u,t.motion.path[0])&&risk(t.motion.path[0])<=here)return 0;
    return (hazard?6:0)+there-here+4*(1-patient/t.hp);
  }
  function advanceValue(u,t,enemies){
    if(warned(u,t))return 0;
    const goal=u.motion?.status==='moving'&&u.motion.goal;
    if(goal&&dist(goal,t))return 0;
    const aim=u.order?.kind==='attack'&&!u.attackClosed&&u.order.to;
    const range=FieldAbilities.stat(u,'rng');
    const reaches=(p,v)=>basicAttackInRange(p,v,range)&&basicAttackSight(p,v);
    if(aim&&reaches(u,aim)&&!reaches(t,aim))return 0;
    if(aim&&reaches(t,aim)&&!u.shotsFired)return 6;
    if(goal)return 4;
    const nearest=p=>Math.min(8,...enemies.map(v=>attackDistance(p,v)));
    return Math.max(0,nearest(u)-Math.max(range,nearest(t)));
  }
  function flagValue(u,t,enemies,departure=false){
    if(warned(u,t))return 0;
    let best=0;
    for(const v of state.captains){
      if(!v.live||v.side!==u.side||v.id===u.id||v.faction!=='monarch'||
        Succession.speed(v)>=FieldAbilities.settings(v).inherit||Succession.active(v,t))continue;
      const step=v.motion?.status==='moving'?v.motion.path.findIndex(p=>!dist(p,t)):-1;
      if(step>=0)best=Math.max(best,5-step+(v.order?.kind==='attack'&&!v.shotsFired?2:0));
      // On a backstep the old square becomes empty before the knight enters.
      if(!v.activeSkills?.includes('FM02')||current(v,'bind')||
        !dashPath(departure?{...v,planningUnit:u}:v,t))continue;
      const dash=FieldAbilities.skillFor(v,'FM02');
      if(attackDistance(v,t)<=dash.range&&FieldAbilities.status(v,dash.id).name==='READY')
        best=Math.max(best,advanceValue(v,t,enemies));
    }
    return best;
  }
  function reactToOpening(u,enemies){
    const id=u.activeSkills.find(k=>['FB03','SA02','FM01','FM02','FM05'].includes(k));
    if(!id||state.phase!=='action'||state.castQueue.some(q=>q.unit===u)||
      FieldAbilities.status(u,id).name!=='READY')return false;
    const cmd=currentCommand(u);
    // Idle raiders can steal with their usual order. Only pre-empt a queue
    // for cargo about to leave range, a rescue or a timely knight combo.
    if(id==='FB03'&&(!cmd||cmd.startsWith('skill/')))return false;
    if(id==='FM05'&&(!cmd||cmd==='move'||cmd.startsWith('skill/')||
      !warned(u,u)&&!flagValue(u,u,enemies,true)))return false;
    const skill=FieldAbilities.skillFor(u,id);
    const options=id==='FB03'?enemies.filter(haulable):id==='SA02'?state.captains:attackCells(u,skill.range);
    let best=null,value=0;
    for(const t of options){
      if(!FieldAbilities.valid(u.side,u,t,id))continue;
      const n=score(u,skill,t,enemies);
      if(n>value){best=t;value=n}
    }
    return best&&FieldAbilities.playerSkill(u.side,u,best,id);
  }
`+score);
  edit("      case 'swap':return injury>.35&&risk(t)>risk(u)?8:0;",
       `      case 'swap':{
        // A wounded caster can also rotate behind a fresh frontline ally.
        const rotate=t.rng===1&&!t.shotsFired&&!u.shotsFired&&u.curhp<u.hp*.4;
        return rescueValue(u,t,risk)||(rotate?rescueValue(t,u,risk):0);
      }`);
  edit("        if(!t.id)return 10+Math.min(20,t.carry);",`        if(warned(u,landing(s.effect,u,t)))return 0;
        if(!t.id)return 10+Math.min(20,t.carry);
        // Give nearby miners a chance to load. Still take a finishing shot or retreat when hurt.
        if(t.curhp>FieldAbilities.stat(u,'atk')*s.power&&u.curhp>u.hp*.4&&
          enemies.some(v=>!v.id&&!v.raided&&(haulable(v)||v.mode==='mining')&&attackDistance(u,v)<=s.range+1))return 0;`);
  edit("        if(!nearby.length)return 0;",`        if(!nearby.length||warned(u,t))return 0;`);
  edit("        return Math.max(0,nearby.length+2*safer+gap+(Succession.active(u,t)?2:0));",
       `        const counter=Succession.active(u,t)?2:0;
        const opening=flagValue(u,u,enemies,true);
        // Give a following knight room to enter. Avoid stepping into the
        // lane between the knight and the mark when alternatives exist.
        const blocks=opening&&state.captains.some(v=>v.live&&v.side===u.side&&v.id!==u.id&&
          v.activeSkills?.includes('FM02')&&dist(v,t)+dist(t,u)===dist(v,u));
        return Math.max(0,nearby.length+2*safer+gap+counter+(opening?(blocks?-2:2):0));`);
  edit("      case 'standard':return state.captains.some(v=>v.live&&v.side===u.side&&v!==u&&v.route?.some(p=>!dist(p,t)))?2:0;",
       "      case 'standard':return flagValue(u,t,enemies);");
  edit("      case 'breakthrough':case 'dash':return Math.max(0,nearest(u)-Math.max(u.rng,nearest(t)));",
       "      case 'breakthrough':return advanceValue(u,t,enemies);\n      case 'dash':return Math.max(0,nearest(u)-Math.max(u.rng,nearest(t)));");
  const dodge="      if(u.activeSkills.includes('C09'))react(u,enemies);";
  edit(dodge,"      if(reactToOpening(u,enemies))continue;\n"+dodge);
  edit("        const future=(s.effect==='backstep'||s.effect==='snare')?plannedOrigin(u,'skill/'+s.id):u;",`        if(state.phase==='action'&&['swap','standard','breakthrough'].includes(s.effect))continue;
        const future=['heist','backstep','snare'].includes(s.effect)?plannedOrigin(u,'skill/'+s.id):u;`);
  return source;
}
