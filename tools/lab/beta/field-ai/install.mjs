// Installed into the released battle and its study worker. All casts still go
// through FieldAbilities. Neither loop can control the two seats in a friend room.
function reactToFollowUp(u,enemies){
  const id=u.activeSkills.find(key=>key==='FU03'||key==='FB01');
  if(!id||state.phase!=='action'||state.castQueue.some(c=>c.unit===u)||
    FieldAbilities.status(u,id).name!=='READY')return false;
  const skill=FieldAbilities.skillFor(u,id);
  let best=null,value=-1;
  for(const t of enemies){
    if(!FieldAbilities.valid(u.side,u,t,id)||!chainTarget(u,t,skill))continue;
    // A loaded carrier or a wounded target beats an empty runner. Skip this
    // interrupt entirely without an actual second mark / armed friendly mine.
    const n=(t.carry||0)>0?3:t.id?2-hp(t)/maxHP(t):0;
    if(n>value){best=t;value=n}
  }
  // Consume a later reservation for just this skill. The ongoing volley and
  // all unrelated commands keep their original order and costs.
  return !!best&&FieldAbilities.playerSkill(u.side,u,best,id);
}

function flowerValue(u,t,s,risk){
  const grove=chainTarget(u,t,s);
  if(!grove||warned(u,u)||warned(u,t)||inHomeBerth(t)||inHomeBerth(u))return 0;
  // Ordinary emergency rescues still take precedence. A discretionary heal
  // must not cancel an escape, interrupt a cast, or worsen the patient's cover.
  if(u.motion?.status==='moving'||t.motion?.status==='moving'||
    state.castQueue.some(c=>c.unit===t)||u.curhp+shieldLeft(u)<u.hp*.5)return 0;
  const here=risk(u),there=risk(t);
  if(here>there||there>1||here&&t.curhp<t.hp*.25)return 0;
  const raw=FieldAbilities.stat(grove.source,'atk')*grove.s.power;
  const amount=FieldAbilities.recoveryAmount(t,raw);
  if(amount<=0||amount<Math.min(raw*.5,t.hp*.05))return 0;
  if(there&&u.curhp+shieldLeft(u)<t.curhp+shieldLeft(t))return 0;
  return 1+amount/t.hp+there-here;
}

function mineLine(u,t,enemies){
  let value=0;
  for(const e of enemies){
    if(attackDistance(e,t)!==1||baseImmune(e))continue;
    const inward=e.carry>0&&border(state.site[e.side]).some(p=>dist(t,p)<dist(e,p));
    value+=inward?2:e.carry>0?1:0;
    // Only consult an allied hook carrier. The opponent's private route
    // cannot be used to decide where to plant a mine.
    if(state.captains.some(v=>v.side===u.side&&v.live&&v.activeSkills?.includes('FB01')&&
        !dist(t,shiftCell(v,e,true))&&FieldAbilities.valid(v.side,v,e,'FB01')))value+=4;
  }
  return value;
}

function tactics(source,one){
  const put=(a,b)=>{source=one(source,a,b)};
  const ai='  function ai(){';
  put(ai,[reactToFollowUp,flowerValue,mineLine,ai,"    if(state.matchMode==='friend')return;"].join('\n'));
  put('if(reactToOpening(u,enemies))continue;','if(reactToFollowUp(u,enemies)||reactToOpening(u,enemies))continue;');
  put('return rescueValue(u,t,risk)||(rotate?rescueValue(t,u,risk):0);',
    'return rescueValue(u,t,risk)||(rotate?rescueValue(t,u,risk):0)||flowerValue(u,t,s,risk);');
  // Do not use private routes or pending orders for area decisions.
  put("v.order?.kind==='attack'||v.order?.kind==='guard'?4:1",
    "basicAttackInRange(v,u,FieldAbilities.stat(v,'rng'))&&basicAttackSight(v,u)?4:1");
  put("inbound&&e.motion?.status==='moving'?3:inbound?1:0",
    'inbound&&state.elapsed-e.stepAt<.7?3:inbound?1:0');
  put("case 'trap':case 'wall':return enemies.reduce((n,e)=>n+Number(attackDistance(e,t)===1&&(e.motion?.path?.some(p=>!dist(p,t))||e.carry>0)),0);",
    "case 'trap':return mineLine(u,t,enemies);\n      case 'wall':return enemies.reduce((n,e)=>n+Number(attackDistance(e,t)===1&&(state.elapsed-e.stepAt<.7||e.carry>0)),0);");
  put("case 'bind':return current(t,'bind')?0:Number(t.carry>0||t.motion?.status==='moving');",
    "case 'bind':return current(t,'bind')?0:Number(t.carry>0||state.elapsed-t.stepAt<.7);");
  return source;
}

// These small tie-breakers only choose between legal orders. Scripted
// campaign pressure, raid targets and home defense keep their precedence.
function fieldPreference(cp,partners,opponents,miners){
  const aim=v=>v.route?.at(-1)||v;
  if(cp.faction==='union'){
    const shared=new Set(opponents.filter(t=>!baseImmune(t)&&partners.some(v=>{
      const p=aim(v);
      return !inHomeBerth(v,p)&&basicAttackInRange(p,t,FieldAbilities.stat(v,'rng'))&&
        basicAttackSight(p,t,false,null,v,t);
    })));
    return (at,attack)=>shared.has(attack?.target) ? .55 : 0;
  }
  if(cp.faction==='black_comet'){
    const loaded=miners.filter(t=>t.carry>0&&!t.raided);
    return (at,attack,exposed)=>!loaded.length||exposed>1?0:
      attack?.kind==='suppress'&&loaded.some(t=>!dist(attack.to,t)) ? .85 :
      !attack&&loaded.some(t=>dist(t,at)<dist(t,cp)) ? .45 : 0;
  }
  if(cp.faction==='astra'){
    const wounded=partners.filter(v=>v.curhp<v.hp*.65);
    return (at,attack,exposed)=>-Math.min(2,exposed)*(1-cp.curhp/cp.hp)+
      Number(exposed<=1&&wounded.some(v=>attackDistance(aim(v),at)===1))*.8;
  }
  if(cp.faction==='monarch'){
    const relay=state.royalMarks.filter(m=>m.side===cp.side&&m.owner!==cp.id&&m.follow&&m.round===state.round);
    return (at,attack,exposed)=>exposed<=1&&attack?.target&&relay.some(m=>!dist(m,at))?1:0;
  }
  return null;
}

function movement(source,one){
  const put=(a,b)=>{source=one(source,a,b)};
  const plan='function AIplan(side=1,interdict=false) {';
  put(plan,plan+"\n  if(state.matchMode==='friend')return;");
  const order='function orderEliteAI(cp,interdict=false,plan=null){';
  put(order,[fieldPreference,order,"  if(state.matchMode==='friend')return;"].join('\n'));
  const anchor='  const reservations=state.captains.filter(u=>u!==cp&&u.live&&u.side===cp.side&&u.route.length);';
  put(anchor, `  const preference=(!campaignSeat(cp.side)||state.rival)&&!raid&&!intercept&&!plan?.pressure&&!plan?.dockWatch
    ?fieldPreference(cp,partners,opponents,miners):null;
`+anchor);
  const chosen="    if(score>best){best=score;chosen={path,attack}}";
  put(chosen,"    if(preference&&attack?.kind!=='carrier')score+=preference(at,attack,exposed);\n"+chosen);
  return source;
}

export async function installFieldAI(patch,one){
  await patch('territos/factions/actives.js',s=>tactics(s,one));
  await patch('territos/battle-v15.js',s=>movement(s,one));
  await patch('campaign-study.js',s=>movement(tactics(s,one),one));
}
