// Keep normal move/attack/guard mutually exclusive. A hull order alone may
// follow a real approach into one of the four hostile landing cells.
export async function installSiege(patch,one){
  for(const file of ['campaign-study.js','territos/battle-v15.js'])await patch(file,s=>{
    s=one(s,'function planHullAttack(cp){',`function siegeOrigin785(cp){
  if(!CoriumEnergy.enabled()||state.phase!=='command'||!cp.live||
     !cp.commands?.includes('move')||cp.commands.includes('withdraw'))return null;
  const end=cp.route.at(-1),side=1-cp.side;
  if(!end||!inHomeBerth(cp,end,state.site[side])||!carrierAim(cp,side,end))return null;
  return end;
}
function planHullAttack(cp){`);
    s=one(s,'const side=1-cp.side,to=carrierAim(cp,side);',`const end=siegeOrigin785(cp);
  if(CoriumEnergy.enabled()&&cp.route.length&&!end)return false;
  const side=1-cp.side,to=carrierAim(cp,side,end||attackOrigin(cp));`);
    s=one(s,"recordCommand(cp,'attack');\n  cp.pursuitMark=null;cp.pursuitAim=null;\n  cp.order={kind:'attack',structure:'carrier',side,to,site:state.site[side],expected:tilePosition(attackOrigin(cp))};",`recordCommand(cp,'attack',!!end);
  cp.pursuitMark=null;cp.pursuitAim=null;
  cp.order={kind:'attack',structure:'carrier',side,to,site:state.site[side],expected:tilePosition(end||attackOrigin(cp))};
  if(end)cp.order.siegeRound=state.round;`);
    s=one(s,'function recordCommand(cp,key){\n  if(CoriumEnergy.enabled()', 'function recordCommand(cp,key,siege=false){\n  if(!siege&&CoriumEnergy.enabled()');
    s=one(s,'const aim=carrierAim(cp,order.side,origin);',`if(order.siegeRound!=null){cancelCommand(cp,key);dropped.push(key);continue}
        const aim=carrierAim(cp,order.side,origin);`);
    s=one(s,'return order.site===state.site[order.side]&&carrierAim(cp,order.side,cp)',`if(order.siegeRound!=null&&(order.siegeRound!==state.round||dist(cp,order.expected)||
      !inHomeBerth(cp,cp,order.site)||currentCommand(cp)!=='attack'||
      cp.stepAt!=null&&state.elapsed+1e-8<cp.stepAt+cp.stepDuration))return {result:'spent'};
    return order.site===state.site[order.side]&&carrierAim(cp,order.side,cp)`);
    s=one(s,'if(CoriumEnergy.enabled()&&cp.route.length)return;',`if(CoriumEnergy.enabled()&&cp.route.length){
    if(chosen.attack?.kind==='carrier'&&siegeOrigin785(cp))planHullAttack(cp);
    return;
  }`);
    return s;
  });
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,"if(key==='guard')label='경계 · 인접 8칸 방어';",`if(goal?.siegeRound!=null)label='이동 후 포격';
    else if(key==='guard')label='경계 · 인접 8칸 방어';`);
    s=one(s,"attack.querySelector('span').textContent='공격';",`attack.querySelector('span').textContent=cp.order?.siegeRound!=null||!cp.side&&siegeOrigin785(cp)?'포격':'공격';`);
    s=one(s,"attack.setAttribute('aria-description','지정 칸만 공격 · 빈칸은 적 진입 대기');",`attack.setAttribute('aria-description',attack.querySelector('span').textContent==='포격'?'도착 후 적 캐리어 포격':'지정 칸만 공격 · 빈칸은 적 진입 대기');`);
    s=one(s,"'공격 · 남은 타격 '+count+'회'", "(button.querySelector('span')?.textContent||'공격')+' · 남은 타격 '+count+'회'");
    return one(s,"if(guard){planGuard(cp);",`if(!move&&!guard&&EnergyHUD.active()&&siegeOrigin785(cp)){
        if(planHullAttack(cp))finishTargeting(cp);
        return;
      }
      if(guard){planGuard(cp);`);
  });
  await patch('territos/v17/expedition.js',s=>one(s,"['선체 공격','공격을 누른 뒤", "['이동 후 포격','적 정박지 네 칸 중 한 곳으로 이동을 예약하면 공격이 포격으로 바뀝니다. 포격을 누르면 이번 턴에 도착 후 적 캐리어를 공격합니다. 이동을 취소하면 포격도 취소됩니다.'],\n        ['선체 공격','공격을 누른 뒤"));
}
