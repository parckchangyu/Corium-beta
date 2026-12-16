// Apply the same planning rules to the Three client and the study worker.
// The archived Pixi source and its historical rules remain untouched.
export async function installOrderValidation(read,write){
  async function patch(path,edit){
    let source=await read(path);
    edit((from,to)=>{
      if(source.split(from).length!==2)throw Error(path+': missing or ambiguous order anchor '+from);
      source=source.replace(from,()=>to);
    },source);
    await write(path,source);
  }
  await patch('territos/battle-v15.js',one=>{
    // A skill's projected origin is a temporary copy. Only its actual
    // caster can be ignored along the line; other elites still screen it.
    one('shooter=a.id?a:null,intended=null','shooter=a.planningUnit??(a.id?a:null),intended=null');
    // The carrier sails before any queued commands run. Do not use this
    // projection for damage reduction, boarding, or current supply routes.
    one(`function inHomeBerth(u,position=u){
  const site=state.site[u.side];`,`function orderSite(side){
  if(state.phase==='command'){
    const trip=state.events?.filter(e=>e.type==='carrier'&&e.side===side).at(-1);
    if(trip)return trip.site;
  }
  return state.site[side];
}
function inOrderBerth(u,position=u){
  return inHomeBerth(u,position,orderSite(u.side));
}
function inHomeBerth(u,position=u,site=state.site[u.side]){`);
    one("const site=state.events.filter(e=>e.type==='carrier'&&e.side===cp.side).at(-1)?.site??state.site[cp.side];",
        "const site=orderSite(cp.side);");
    one("if(!canPlan(cp)||inHomeBerth(cp))return false;","if(!canPlan(cp)||inOrderBerth(cp))return false;");
    one("return !cp?.live||inHomeBerth(cp)?[]","return !cp?.live||inOrderBerth(cp)?[]");
    one("if(inHomeBerth(cp,origin))return {origin,cells:[],rocks:[]};",
        "if(inOrderBerth(cp,origin))return {origin,cells:[],rocks:[]};");
    // Inspecting the carrier and running the economy are still possible while
    // waiting. Only the order that changes the destination must be locked.
    one('function canToggleReady(){',`function canPlanCarrier(){
  return canToggleReady()&&!state.ready[0];
}
function canToggleReady(){`);
    one("if (popup==='carrier' && state.phase==='command') {","if (popup==='carrier' && canPlanCarrier()) {");
    one("  if(cp.commands?.includes('withdraw')&&!plannedWithdrawalBase(cp))cancelCommand(cp,'withdraw');",`  if(!cp.commands?.includes('withdraw')||plannedWithdrawalBase(cp))return false;
  cancelCommand(cp,'withdraw');
  return true;`);
    one("        state.events.push({type:'carrier',side:0,site});for(const cp of state.captains)if(cp.live&&cp.side===0)revalidateWithdrawal(cp);hidePanels();uiSound('confirm');toast('부두 '+ 'ABCD'[site]+' 이동 예약');return;",`        state.events.push({type:'carrier',side:0,site});
        const cancelled=[];
        for(const cp of state.captains){
          if(!cp.live||cp.side!==0)continue;
          const labels=reviewBerthOrders(cp);
          if(labels.length)cancelled.push(cp.name+' '+labels.join('·'));
        }
        hidePanels();updateSlots();uiSound('confirm');
        const order='부두 '+'ABCD'[site]+' 이동 예약';
        if(cancelled.length)toast(order+' · '+cancelled.join(', ')+' 예약 취소','error');
        else toast(order);
        return;`);
    one('function cancelCommand(cp,key){',`function cancelCommand(cp,key){
  const index=cp.commands?.indexOf(key)??-1;`);
    one("  else if(key==='attack'||key==='guard')cp.order=null;",`  else if(key==='attack'||key==='guard'){
    cp.order=null;cp.pursuitAim=null;cp.pursuitMark=null;
  }`);
    one("  if(state.phase==='command'&&key!=='withdraw')revalidateWithdrawal(cp);",`  if(state.phase!=='command'||index<0||key==='withdraw')return [];
  const moved=key==='move'||key.startsWith('skill/')&&changesPlannedPosition(FieldAbilities.skillFor(cp,key.slice(6))?.effect);
  const dropped=moved?reviewFollowingOrders(cp,index):[];
  revalidateWithdrawal(cp);
  return dropped;`);
    one("if(target&&(effect==='dash'||effect==='swap'))pos=target;",
      'if(target&&changesPlannedPosition(effect))pos=target;');
    one('  if(cp.order)cp.order.expected=tilePosition(attackOrigin(cp));',
      "  reviewFollowingOrders(cp,cp.commands.indexOf('move')+1);");
    one("  if(inHomeBerth(cp,origin)||!basicAttackInRange(origin,to,FieldAbilities.stat(cp,'rng'))||!lineOfSight(origin,to,!!rock,null,cp))return false;",
      '  if(!canReserveAttack(cp,origin,to,!!rock))return false;');
    one('function planAttack(cp,tile,target=null){',`function changesPlannedPosition(effect){
  return effect==='dash'||effect==='swap'||effect==='breakthrough';
}
function canReserveAttack(cp,origin,to,rock){
  return !inOrderBerth(cp,origin)&&basicAttackInRange(origin,to,FieldAbilities.stat(cp,'rng'))&&lineOfSight(origin,to,rock,null,cp);
}
function reviewBerthOrders(cp){
  // Only revisit rules affected by a berth change. A prior move or dash
  // may already have taken the shooter out of the new base at this slot.
  const labels=[],boarding=cp.commands?.includes('withdraw');
  for(const key of cp.commands?.slice()||[]){
    let label='';
    if(key==='guard'&&inOrderBerth(cp))label='경계';
    if(key==='attack'&&inOrderBerth(cp,attackOrigin(cp)))label='공격';
    if(key.startsWith('skill/')){
      const id=key.slice(6),skill=FieldAbilities.skillFor(cp,id);
      if(FieldAbilities.status(cp,id,true).name==='BASE LOCKED'||
        (['wall','standard','evac'].includes(skill?.effect)&&inOrderBerth(cp,cp.skillTargets[key])))label=skill.name;
    }
    if(label){cancelCommand(cp,key);labels.push(label)}
  }
  revalidateWithdrawal(cp);
  if(boarding&&!cp.commands.includes('withdraw'))labels.push('철수');
  return labels;
}
function reviewFollowingOrders(cp,index){
  // Replay only the suffix against its retained prefix. Each validator sees
  // the position before its slot, never a later move or an already queued skill.
  const dropped=[];
  for(const key of cp.commands.splice(index)){
    let legal=true;
    if(key==='move'&&cp.route.length){
      const route=movementRoutes(cp).get(cellKey(cp.route.at(-1)));
      legal=!!route;
      if(legal){cp.route=route;cp.holdOrdered=!route.length}
    }else if(key.startsWith('skill/')){
      legal=FieldAbilities.valid(cp.side,cp,cp.skillTargets[key],key.slice(6),true);
    }else if(key==='attack'){
      const order=cp.order,origin=attackOrigin(cp);
      if(order.structure==='carrier'){
        const aim=carrierAim(cp,order.side,origin);
        legal=!!aim&&order.site===state.site[order.side];
        if(legal)order.to=aim;
      }else{
        // Keep the original tile and occupant metadata, even on predictions.
        legal=canReserveAttack(cp,origin,order.to,order.structure==='rock');
      }
      if(legal)order.expected=tilePosition(origin);
    }
    if(legal)cp.commands.push(key);
    else{cancelCommand(cp,key);dropped.push(key)}
  }
  return dropped;
}
function planAttack(cp,tile,target=null){`);
  });
  await patch('territos/factions/abilities.js',one=>{
    one('const caster=origin===u?u:{...u,x:origin.x,y:origin.y};',
        'const caster=origin===u?u:{...u,x:origin.x,y:origin.y,planningUnit:u};');
    one('if(inHomeBerth(u,origin)&&','if((planning?inOrderBerth(u,origin):inHomeBerth(u,origin))&&');
  });
  await patch('territos/factions/actives.js',(one,source)=>{
    // For a planned cast the unit has vacated its old square and now
    // occupies its projected one. Never ignore another occupant or terrain.
    one('  function dashPath(u,t){',`  function vacantFor(u,p){return dist(u,p)>0&&vacancy(p,u.planningUnit)}
  function dashPath(u,t){`);
    one('if(!vacancy({x:u.x+','if(!vacantFor(u,{x:u.x+');
    one("vacancy(shiftCell(u,t,s.effect==='pull'))","vacantFor(u,shiftCell(u,t,s.effect==='pull'))");
    one("case 'trap':return vacancy(t)","case 'trap':return vacantFor(u,t)");
    one("case 'wall':return vacancy(t)&&!border(state.site[0]).concat(border(state.site[1]))",
        "case 'wall':return vacantFor(u,t)&&!border(orderSite(u.side)).concat(border(state.site[1-u.side]))");
    one("case 'evac':return !!t.id&&!inHomeBerth(t)","case 'evac':return !!t.id&&!inOrderBerth(t)");
    one("function dock(t){return border(state.site[t.side])","function dock(t){return border(orderSite(t.side))");
    // The pre-Monarch rules used by the older client have no standard.
    if(source.includes("case 'standard':"))one("case 'standard':return vacancy(t)&&!inHomeBerth(u,t)",
      "case 'standard':return vacantFor(u,t)&&!inOrderBerth(u,t)");
  });
  await patch('territos/v16/world.js',one=>{
    one("if(popup==='carrier' && current.phase==='command')","if(popup==='carrier' && canPlanCarrier())");
    one("if(outcome.result==='blocked'||outcome.result==='evade')continue;",
        "if(outcome.result==='blocked'||outcome.result==='evade'||outcome.result==='spent')continue;");
  });
  await patch('territos/v17/tactics.js',one=>{
    one("const locked=inHomeBerth(cp,mode==='attack'?attackOrigin(cp):cp);",
        "const locked=inOrderBerth(cp,mode==='attack'?attackOrigin(cp):cp);");
    one("if(u.live&&['command','action'].includes(state.phase)&&u.order?.kind==='guard')",
      "if(u.live&&(state.phase==='action'||!u.side&&state.phase==='command')&&u.order?.kind==='guard')");
    one('const index=cp.commands?.indexOf(key,first)??-1;',
      'const index=cp.side===0?(cp.commands?.indexOf(key,first)??-1):-1;');
    // Guard clears the queue. It has a toggle state but no sequence number.
    one("const order=index<0?'':String(index-first+1);",
      `const order=index<0||key==='guard'?'':String(index-first+1);
    if(key==='guard')button.setAttribute('aria-pressed',String(index>=0));`);
    one("FieldAbilities.status(cp,btn.dataset.skills,state.phase==='command')",
      "FieldAbilities.status(cp,btn.dataset.skills,cp.side===0&&state.phase==='command')");
    one("cancelCommand(cp,'skill/'+id);finishTargeting(cp);","CaptainHUD.cancel(cp,'skill/'+id);finishTargeting(cp);");
    one('cancelCommand(cp,b.dataset.mode);renderCaptain();','CaptainHUD.cancel(cp,b.dataset.mode);renderCaptain();');
  });
}
