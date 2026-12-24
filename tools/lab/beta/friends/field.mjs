// Browser-only input seams. Install after campaign-study.js is assembled.
// Reuse the real field's validation and targeting. Stop before any mutation
// of authoritative match data, including formation and cooldown bookkeeping.
export async function installFriendField(patch,one){
  // A friend packet can span several simulation ticks. Use the same
  // interpolated timestamp as the actor's recoil, not the solo tick offset.
  await patch('territos/v17/three-renderer.js',s=>one(s,
    'const t=clamp(1-life/(sh.duration||.35)),color=',
    `if(sh.friendAt!=null&&(time<sh.friendAt||time-sh.friendAt>=sh.duration))continue;
      const t=sh.friendAt!=null?(time-sh.friendAt)/sh.duration:clamp(1-life/(sh.duration||.35)),color=`));
  await patch('territos/battle-v15.js',s=>{
    const after=(anchor,code)=>{s=one(s,anchor,anchor+"\n  if(state?.matchMode==='friend')"+code)};
    after('function tick(dt,limit=CFG.command/BATTLE_STEP){','return;');
    const clock='  if (state.winner!==null) frameRemainder=0;\n  else if(!state.pause){';
    s=one(s,clock,"  if (state.winner!==null) frameRemainder=0;\n  else if(state.matchMode==='friend')frameRemainder=FriendField.interpolate(now);\n  else if(!state.pause){");
    after('  if(!canManageField()||!state.hand.length)return false;',
      "return handEligible(0)&&FriendField.send({type:'shuffle',drawCount:state.handExchanges[0]});");
    after('  if(!state.mines[i]||state.mineSelection[side][i]===on)return;',
      "return !side&&FriendField.send({type:'mine',index:i,on});");
    after('function produceTrooper(side){',
      "return !side&&state.corium[side]>=state.economy.recruitCost&&activeTroops(side).length<troopCapacity(side)&&FriendField.send({type:'trooper'});");
    after('  if(!canManageField()||cost==null||state.corium[side]<cost)return false;',
      "return !side&&FriendField.send({type:'upgrade',index});");
    after('  const cost=deployCost(side,id);\n  if(state.corium[side]<cost)return false;',
      "return !side&&FriendField.send({type:'deploy',id,x:t.x,y:t.y});");
    after('function cancelCommand(cp,key){',"{FriendField.order(cp,'cancel',{key});return []}");
    after('  const route=movementRoutes(cp).get(cellKey(tile));\n  if(!route)return false;',
      "return FriendField.order(cp,'move',{target:tilePosition(tile)});");
    after('  const side=1-cp.side,to=carrierAim(cp,side);\n  if(!to)return false;',
      "return FriendField.order(cp,'hull');");
    after('  if(!canReserveAttack(cp,origin,to,!!rock))return false;',
      "return FriendField.order(cp,'attack',{target:FriendField.target(target||to)});");
    after('function planGuard(cp){\n  if(!canPlan(cp)||inOrderBerth(cp))return false;',
      "return FriendField.order(cp,'guard');");
    after('function planWithdraw(cp){\n  if(!canQueueWithdraw(cp))return false;',
      "return FriendField.order(cp,'withdraw',{queued:true});");
    after('function withdrawElite(side,cp){\n  if(cp?.side!==side||!canWithdraw(cp))return false;',
      "return FriendField.order(cp,'withdraw');");
    after('  function issue(u,p){\n    if(!available(u))return false;',
      "return u.ultimatePlan?FriendField.order(u,'cancel',{key:'ultimate'}):"+
      "(!p||wing(u.side,p))&&FriendField.order(u,'ultimate',p?{target:tilePosition(p)}:{});");
    after('      if (Math.hypot(mid.x-x,mid.y-y)<Math.max(20,22*viewEnv().scale)) {',
      '{FriendField.sail(site);return}');
    // Button event handlers are installed in field.js, after the default UI.
    return s;
  });
  await patch('territos/factions/abilities.js',s=>{
    const skill='  function playerSkill(side,u,target,id){';
    s=one(s,skill,skill+"\n    if(state?.matchMode==='friend')return !side&&(FieldAbilities.isAutomatic(id)||valid(side,u,target,id,state.phase==='command'))&&FriendField.skill(u,target,id);");
    const change="    if(s.target==='self'||!u.skillTargets?.[command])return null;";
    return one(s,change,change+"\n    if(state.matchMode==='friend')return FriendField.skill(u,target,id,true)?[]:null;");
  });
  await patch('territos/v17/tactics.js',s=>{
    const defer=anchor=>{s=one(s,anchor,anchor+"\n      if(state.matchMode==='friend')return true;")};
    for(const check of ['!produceTrooper(0)','!applyTrooperUpgrade(0,index)']){
      const start=s.indexOf('if('+check+')return rejectAction(');
      if(start<0)throw Error('Missing carrier action '+check);
      defer(s.slice(start,s.indexOf('\n',start)));
    }
    s=one(s,"state.matchMode!=='tutorial'&&state.phase==='command'&&state.round===2",
      "!['tutorial','friend'].includes(state.matchMode)&&state.phase==='command'&&state.round===2");
    return s;
  });
}
