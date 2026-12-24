// Only the ordinary AI and rival planner use this reserve. Campaign
// missions keep their tutorial timing, explicit escort caps and raid logic.
function dockAlarm(side){
  const home=border(state.site[side]),fleet=state.teams[side];
  const threats=[];
  for(const enemy of state.captains){
    if(!enemy.live||enemy.side===side||inHomeBerth(enemy))continue;
    const aim=home.reduce((a,b)=>attackDistance(enemy,b)<attackDistance(enemy,a)?b:a);
    const gap=attackDistance(enemy,aim);
    const canFire=!!carrierAim(enemy,side,enemy);
    if(gap>1&&!canFire)continue;
    threats.push({x:enemy.x,y:enemy.y,hp:enemy.curhp,aim,aboard:gap===0,canFire});
  }
  const landed=threats.filter(u=>u.aboard||u.canFire).length;
  if(!landed&&!(fleet==='monarch'&&threats.length&&state.carrierHP[side]<=state.carrierMaxHP*.55))return null;
  // Don't commit the entire field or abandon a nearly secured ore win.
  const urgent=state.carrierHP[side]<=state.carrierMaxHP*.35;
  if(!urgent&&state.corium[side]>=CFG.goal*.94)return null;
  return {threats,slots:Math.min(2,Math.max(1,landed)+Number(urgent)),home};
}

function screenOrders(side,units,alarm,interdict,level,fallback=null){
  const picks=new Set();
  if(alarm){
    const response=u=>Math.min(...alarm.home.map(p=>attackDistance(p,u)))-u.rng-Math.min(2,u.mov)*.25;
    const nearest=units.filter(u=>!carrierAim(u,1-side,u)).sort((a,b)=>response(a)-response(b));
    for(const u of nearest.slice(0,alarm.slots))picks.add(u);
  }
  for(const cp of units){
    const plan=picks.has(cp)?{mode:'screen',route:[],profile:{level},dockWatch:alarm.threats}:fallback;
    orderEliteAI(cp,interdict,plan);
  }
}

export function screen(s,one){
  const anchor='function AIplan(side=1,interdict=false) {';
  s=one(s,anchor,[dockAlarm,screenOrders,anchor].join('\n'));
  s=one(s,'  const bank=state.round>=20&&state.corium[side]>=1100;','  const alarm=dockAlarm(side);\n  const bank=state.round>=20&&state.corium[side]>=1100;');
  s=one(s,'while(alive().length<slots&&(!bank||!alive().length&&state.corium[side]<1500)){',
    'while(alive().length<slots&&(!bank||!alive().length&&state.corium[side]<1500||alarm&&alive().length<alarm.slots)){');
  // Outside scripted orders, a knight already in range can end a siege
  // or finish a wounded opponent instead of pursuing a passing miner.
  // AI matches share the campaign entry point. Preserve the director's paid
  // deployment, escorts, route selection and phase policy for unassigned units.
  const dispatch='  for(const [index,cp] of active().sort((a,b)=>a.id.localeCompare(b.id)).entries())';
  s=one(s,dispatch,`  if(state.rival){
    screenOrders(1,active().sort((a,b)=>a.id.localeCompare(b.id)),dockAlarm(1),
      interdict||mode==='contest'&&plan.target!==null,profile.level,plan);
  }else `+dispatch.trimStart());
  const target='    const value=roleValue(foe);';
  s=one(s,'  const strategy=state.strategies[cp.faction];',
    "  const strategy=state.strategies[cp.faction];\n  const press=cp.faction==='monarch'&&(!campaignSeat(cp.side)||!!state.rival);");
  s=one(s,target,"    if(press&&foe.id)return roleValue(foe)+2*(1-foe.curhp/foe.hp)+Number(foe.curhp<=cp.atk);\n"+target);
  s=one(s,"(interdict||strategy.cargo||cp.faction==='monarch')&&target.carry",
    "(!press||!attack?.target?.id)&&(interdict||strategy.cargo||cp.faction==='monarch')&&target.carry");
  const commitPath="  cp.route=chosen.path;if(cp.route.length)recordCommand(cp,'move');";
  s=one(s,commitPath,`  // Fire immediately if we already have the same shot. A needless move
  // can be blocked, or put the weapon behind a new screen before firing.
  if(chosen.attack?.kind==='carrier'&&chosen.path.length&&carrierAim(cp,1-cp.side,cp))chosen.path=[];
`+commitPath);
  const choose='    let attack=null;\n    if(opponents.length){';
  s=one(s,choose,`    // One attack order: score a valid hull shot on its own, retaining
    // terrain, exposure and route costs. Do not add a second target's
    // value or the cost of pursuing it when we will fire on the hull.
    if(press){
      const hull=carrierAim(cp,1-cp.side,at);
      if(hull){
        score+=state.carrierHP[1-cp.side]<2*cp.atk?13:9;
        if(score>best){best=score;chosen={path,attack:{kind:'carrier',to:hull}}}
        continue;
      }
    }
`+choose);
  return one(s,'for(const cp of alive().sort((a,b)=>a.id.localeCompare(b.id)))orderEliteAI(cp,interdict);',
    'screenOrders(side,alive().sort((a,b)=>a.id.localeCompare(b.id)),alarm,interdict,level);');
}
