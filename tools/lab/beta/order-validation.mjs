// Apply the same planning rules to the Three client and the study worker.
// The archived Pixi source and its historical rules remain untouched.
export async function installOrderValidation(read,write){
  async function patch(path,edit){
    let source=await read(path);
    edit((from,to)=>{
      if(source.split(from).length!==2)throw Error(path+': missing or ambiguous order anchor '+from);
      source=source.replace(from,()=>to);
    });
    await write(path,source);
  }
  await patch('territos/battle-v15.js',one=>{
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
          if(cp.live&&cp.side===0&&revalidateWithdrawal(cp))cancelled.push(cp.name);
        }
        hidePanels();updateSlots();uiSound('confirm');
        const order='부두 '+'ABCD'[site]+' 이동 예약';
        if(cancelled.length)toast(order+' · '+cancelled.join(', ')+' 철수 예약 취소','error');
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
  return !inHomeBerth(cp,origin)&&basicAttackInRange(origin,to,FieldAbilities.stat(cp,'rng'))&&lineOfSight(origin,to,rock,null,cp);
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
  await patch('territos/v16/world.js',one=>{
    one("if(popup==='carrier' && current.phase==='command')","if(popup==='carrier' && canPlanCarrier())");
  });
  await patch('territos/v17/tactics.js',one=>{
    one("if(u.live&&['command','action'].includes(state.phase)&&u.order?.kind==='guard')",
      "if(u.live&&(state.phase==='action'||!u.side&&state.phase==='command')&&u.order?.kind==='guard')");
    one('const index=cp.commands?.indexOf(key,first)??-1;',
      'const index=cp.side===0?(cp.commands?.indexOf(key,first)??-1):-1;');
    one("FieldAbilities.status(cp,btn.dataset.skills,state.phase==='command')",
      "FieldAbilities.status(cp,btn.dataset.skills,cp.side===0&&state.phase==='command')");
    one("cancelCommand(cp,'skill/'+id);finishTargeting(cp);","CaptainHUD.cancel(cp,'skill/'+id);finishTargeting(cp);");
    one('cancelCommand(cp,b.dataset.mode);renderCaptain();','CaptainHUD.cancel(cp,b.dataset.mode);renderCaptain();');
  });
}
