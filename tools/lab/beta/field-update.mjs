import {skillPaths} from './skill-symbols.mjs';

// Stage the shared rules before packaging both the BETA player and study worker.
export async function installFieldUpdate(read,write){
  let s,path;
  const patch=async(file,edit)=>{
    path='territos/'+file+'.js';
    s=await read(path);edit();await write(path,s);
  };
  const replace=(from,to='',count=1)=>{
    if(s.split(from).length!==count+1)throw Error(path+': expected '+count+' × '+from);
    s=s.replaceAll(from,()=>to);
  };
  const remove=(start,end)=>{
    const a=s.indexOf(start),b=s.indexOf(end,a+start.length);
    if(a<0||b<0)throw Error(path+': '+start+' to '+end);
    s=s.slice(0,a)+s.slice(b);
  };
  await patch('v17/season',()=>replace('carrierHP:1600','carrierHP:800'));
  await patch('battle-v15',()=>{
    replace('goal:3500,tokenSwapCost:300,', 'goal:5000,tokenSwapCost:200,carrierMaxLevel:10,');
    // Upgrades record purchases. The base ship is already level one.
    replace('  const level=state.upgrades[side][index];',
      '  const level=state.upgrades[side][index];\n  if(level>=CFG.carrierMaxLevel-1)return null;');
    replace('if((index!==0&&index!==1)||level>=10)return null;', 'if(index!==0&&index!==1)return null;');
    replace('state.economy.carrierHP??1600','state.economy.carrierHP??800');
    replace('state.hullLossRemainder=[0,0];state.hullOreLost=[0,0];');
    remove('// Split volleys and a single blow','function damageCarrier(');
    remove('  const accrued=state.hullLossRemainder','  const serial=(state.hullHits');
    replace('amount:actual,lost,serial','amount:actual,lost:0,serial');
    remove('function foremanDistances(','function canHoldTrooperContact(');
    replace('  // Mining-only foremen never intercept, obstruct or attract combat.\n');
    replace('  // A displaced foreman cannot hold it against an occupying enemy elite.\n');
    replace('Regular crews may still contest','Crews may still contest');
    replace('source.foreman||target.foreman||','',4);
    replace('target.foreman||');
    replace('t.foreman||enemy.foreman||');
    replace('t.foreman||','',2);
    replace('&&!t.foreman','',2);
    replace('&&!u.foreman');
    replace('!t.foreman&&','',3);
    replace('t.foreman?foremanDistances(t,goals):');
    replace('  if(!t.foreman){\n    const enemies=', '  {\n    const enemies=');

    installCrewTiming(replace);

    // Settle the batch before producing at most one replacement per side.
    replace('function produceTrooper(side){',`function replenishCrew(lostSides){
  if(!lostSides.size)return;
  const deadChiefs=new Set(state.troops.filter(t=>t.foreman&&t.hp<=0).map(t=>t.side));
  state.troops=state.troops.filter(t=>t.hp>0);
  for(const side of lostSides){
    if(deadChiefs.has(side)&&state.carrierHP[side]>0&&!activeTroops(side).some(t=>t.foreman)
      &&spawnTrooper(side,true))continue;
    distributeTroopers(side);
  }
  if(state.mineWorkers)countMineWorkers();
}
function produceTrooper(side){`);
    replace('for(const side of lostCrew)distributeTroopers(side);','replenishCrew(lostCrew);');
  });
  await patch('v17/environment',()=>{
    replace('Math.max(u.foreman?1:0,before-env.rules.damage)','Math.max(0,before-env.rules.damage)');
    replace('for(const side of lost)distributeTroopers(side);','replenishCrew(lost);');
  });
  await patch('factions/roles',()=>{
    replace('&&!t.foreman');
    // Keep the stable skill ID for saved battles, effects and telemetry.
    replace("id:'pursuit',name:'추격'", "id:'pursuit',name:'연쇄'");
  });
  await patch('v17/skill-catalog',()=>{
    replace("pursuit:['Pursuit'", "pursuit:['Chain Attack'");
    replace('도착 칸이 공격 범위 안이면 피해를 받습니다','노린 칸을 벗어나도 공격 범위와 시야 안에 남으면 스침 피해를 받습니다');
  });
  await patch('v17/skill-demo',()=>{
    // Reserve the occupied tile before C09. A straight retreat escapes the
    // range-two shooter. A sidestep remains inside the same attack footprint.
    replace("if(t==='evade'){enemy=foe(4,5);target=point(2,4);schedule(.78,()=>strike(enemy,actor))}",
      `if(t==='evade'){
        enemy=foe(4,5,actor.id==='U10'?'U04':'U10');target=point(1,5);
        enemy.order={kind:'attack',to:tilePosition(actor),occupied:true,
          originalId:actor.id,originalDeployment:actor.deployment};
        schedule(.78,()=>{
          const hits=[],outcome=resolveTile(enemy);
          orderedStrike(enemy,outcome,enemy.order.to,hits,volleyPower(enemy,attackCount(enemy)));
          settleHits(hits);
          result=outcome.result==='evade'?'회피 −0':tacticalLabel[outcome.result];
        });
      }`);
    replace("for(const p of neighbors(actor.x,actor.y))","for(const p of SeasonActives.evasionCells(actor))",2);
    replace("if(t==='pursuit')return '첫 대상 처치 · 다음 적에게 연속 타격';",
      "if(t==='pursuit')return '연쇄 · 첫 대상 처치 후 다음 적에게 연속 타격';");
  });
  await patch('factions/abilities',()=>{
    replace('Math.max(0,target.hp-(target.foreman?1:0))','Math.max(0,target.hp)');
    replace('target?.foreman||');
    replace("scope:'faction',...p})","scope:'faction',...p,icon:'skill-'+p.id})");
    replace('skills.set(s.id,s);',"s.icon='skill-'+s.id;skills.set(s.id,s);");
  });
  await patch('factions/actives',()=>{
    replace('t.foreman||');
    replace('!t.foreman&&');
    replace('&&!v.foreman','',3);
  });
  await patch('factions/black_comet',()=>{
    replace('||victim.foreman');
    replace('적 일반 트루퍼 처치','적 트루퍼 처치');
  });
  await patch('v17/three-renderer',()=>{
    replace('troop&&!u.foreman&&strike','troop&&strike');
    replace('chief?0:clampPx','clampPx',2);
    replace('const bar=a.chief?null:{','const bar={');
  });
  await patch('v16/world',()=>{
    replace('const y=top+dy*scale;', 'const y=top+(dy-5)*scale;');
    replace("g.strokeStyle='#ffe1a0';g.lineWidth=1.5*scale;g.stroke();g.restore();return;",
      "g.strokeStyle='#ffe1a0';g.lineWidth=1.5*scale;g.stroke();g.restore();");
  });
  await patch('v17/shell',()=>{
    replace('spilled:match.hullOreLost?.[side]||0,');
    replace("['캐리어 피격 유실','spilled'],");
    const symbols=Object.fromEntries(Object.entries(skillPaths).map(([id,d])=>['skill-'+id,'<path d="'+d+'"/>']));
    replace('function icon(key){','Object.assign(symbols,'+JSON.stringify(symbols)+');\nfunction icon(key){');
  });
  await patch('v17/tactics',()=>{
    replace("button.querySelector('span').textContent='Lv.'+(up[i]+1);",
      "button.querySelector('span').textContent='Lv.'+(up[i]+1)+'/'+CFG.carrierMaxLevel;");
    replace("seen.duplicate?('중복 확보'+(seen.refund?' · ◇'+seen.refund+' 환급':'')):'신규 엘리트 확보'",
      "seen.duplicate?'조각 +'+seen.fragments:seen.practice?'마스터 체험 · 미보유':'신규 엘리트 확보'");
    replace('function inspectToken(id,acquisition=null){','function inspectToken(id,acquisition=null,side=0){');
    replace('const u=unitById(id);let skill=null;',`const onField=!acquisition&&$('main').classList.contains('hide');
  const u=onField?statsFor(id,side):EliteGrowth.stats(unitById(id),EliteGrowth.status(profileData,id));
  let skill=null;`);
    replace('inspectToken(cp.id);','inspectToken(cp.id,null,cp.side);');
    replace('handToken(unitById(id),i)','handToken(statsFor(id,0),i)');
    replace('<span class="tokenFront" data-material=',`<span class="tokenFront" \${u.promoted?'data-promoted':''} data-material=`);
    // Show the current total once. Status icons still explain temporary effects.
    remove('      const delta=format((FieldAbilities.stat(cp,k,sources)',"    }).join('');");
    replace("      const factor=k==='defense'?100:1,sources=[];",`      const factor=k==='defense'?100:1,sources=[];
      const value=FieldAbilities.stat(cp,k,sources);
      const tone=value>cp[k]?'buff':value<cp[k]?'debuff':'';
      return '<div class="statLine"><span>'+label+'</span><b class="'+tone+'" title="'+sources.map(x=>x.id).join(', ')+'">'+format(value*factor)+(factor===100?'%':'')+'</b></div>';`);
    replace("name:'협동',icon:'link'","name:'협동',icon:'skill-cooperation'");
    replace("name:'제압',icon:'lock'","name:'제압',icon:'skill-suppression'");
    replace('function handToken(u,index){',`function isOnboardCaptain(id){return state.commanders[0].id===id}
function captainBadge(id){
  return isOnboardCaptain(id)?'<span class="onboardCaptain" aria-hidden="true">'+icon('crown')+'</span>':'';
}
function handToken(u,index){`);
    replace('aria-label="${u.name}, 출격 비용', 'aria-label="${isOnboardCaptain(u.id)?"캡틴 · ":""}${u.name}, 출격 비용');
    replace('<span class="handName">${u.name}', '<span class="handName">${captainBadge(u.id)}${u.name}');
    replace('<b>${unitById(id).name}</b>', '<b>${captainBadge(id)}${unitById(id).name}</b>');
    replace("unitById(id).name+(dead?", "(isOnboardCaptain(id)?'캡틴 · ':'')+unitById(id).name+(dead?");
  });
}

export function installCrewTiming(replace){
  // Two contact intervals per step. A halfway check can start combat but
  // cannot advance a crew or finish a trip.
  replace('function troopStep(t,dt,eliteHits,hits){',`const TROOP_CONTACT_SECONDS=.72;
const TROOP_STEP_SECONDS=2*TROOP_CONTACT_SECONDS;
function troopStep(t,dt,eliteHits,hits){`);
  replace(`  t.move+=dt;
  const speed=.72;
  if(t.move<speed)return;
  t.move-=speed;`,`  const speed=TROOP_STEP_SECONDS,previous=t.move;
  t.move+=dt;
  const stepReady=t.move+1e-9>=speed;
  if(stepReady)t.move=Math.max(0,t.move-speed);
  else if(previous+1e-9>=TROOP_CONTACT_SECONDS||t.move+1e-9<TROOP_CONTACT_SECONDS||
    !state.troops.some(e=>e.side!==t.side&&canHoldTrooperContact(e)&&trooperCanReach(t,e)))return;`);
  replace('  if(current===0){\n    if(returning){','  if(current===0){\n    if(!stepReady)return;\n    if(returning){');
  replace('    if(foe){troopAttack(t,foe,hits);return}',`    if(foe){
      if(!stepReady)t.move=Math.max(0,t.move-TROOP_CONTACT_SECONDS);
      troopAttack(t,foe,hits);return;
    }
    if(!stepReady)return;`);
  replace('1+seconds/.72','1+seconds/TROOP_STEP_SECONDS');
  replace('remaining-=.72;','remaining-=TROOP_STEP_SECONDS;');
}
