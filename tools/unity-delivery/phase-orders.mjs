import {lockCoast} from './coast.mjs';
import {actionEnd,closeManualSkills} from './action-end.mjs';
import {readyRules,readyHud} from './ready.mjs';
import {installReturnMarch} from './return-march.mjs';
import {lockedOrders,stopSkillTravel} from './locked-orders.mjs';
import {tileOutcomes,tileOutcomeFeed} from './tile-outcomes.mjs';
import {recoverMiners} from './miner-recovery.mjs';
import {improveCombatAI} from './combat-ai.mjs';
// Apply the same carrier rules to the DOM battle and the study / friend worker.
// Keep the original ordered voyage during planning, including simultaneous
// conflict resolution. During live combat each accepted request departs now.
import {setBattleTempo,speedElites} from './pace.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

function edit(body,from,to){
  const installed=body.split(to).length-1;
  if(installed===1&&!body.replace(to,'').includes(from))return body;
  if(installed||body.split(from).length!==2)throw Error('Unexpected phase-order anchor '+from.slice(0,70));
  return body.replace(from,()=>to);
}

function rules(body){
  // The tier price is not subject to recruitment discounts. Set it before
  // calculating the worker cache key, including on a first-time assembly.
  body=edit(body,'tierCost:price([null,115,215,null][tier])','tierCost:[null,500,1000,null][tier]');
  // Accept both the source package and the preceding, already assembled beta.
  // Divide *after* faction/tier rounding. A 3-point hit becomes exactly 1.5
  // for troops, hulls, splash, support and the planner's finishing estimate.
  const oldCap=body.includes('  const capacity=[3,5,7,9];')?'3,5,7,9':'1,3,6,10';
  body=edit(body,'  const capacity=['+oldCap+'];','  const capacity=[1,3,5,7];');
  const power="atk=Math.round(attack*power*(team==='black_comet'?1.17:1))";
  body=edit(body,power+';',power+'/2;');
  if(body.includes('function sailDuringAction(side,site){')&&body.includes('function canOrderSquad(side,serial,index){'))return body;
  body=edit(body,
    "return state.phase==='command'?!state.ready[side]:state.phase==='action'&&action==='buy';",
    `return state.phase==='command'?!state.ready[side]:state.phase==='action'&&
      ['buy','cap','tier','target','recall'].includes(action);`);
  body=edit(body,`function canPlanCarrier(){
  return canToggleReady()&&!state.ready[0];
}`,`function canPlanCarrier(side=0){
  if(!canManageField()||state.winner!==null||state.carrierHP[side]<=0)return false;
  if(!state.corps)return state.phase==='command'&&!state.ready[side];
  return (state.phase==='action'||!state.ready[side])&&dockedSite(state,side)!=null;
}
function sailDuringAction(side,site){
  if((side!==0&&side!==1)||state.phase!=='action'||!canPlanCarrier(side)||
     !Number.isInteger(site)||site<0||site>3||state.site.includes(site)||
     Math.abs(site-state.site[side])%2!==1)return false;
  startCarrierVoyage({side,site});
  state.nextFrontAt=0;
  state.formationDirty=true;
  return true;
}`);
  // Extract the original voyage verbatim, retaining mission accounting,
  // animation, protection, audio and the simulation clock in both phases.
  if(!body.includes('function startCarrierVoyage(e){')){
    const open="  for(const e of state.events)if(e.type==='carrier'){";
    const a=body.indexOf(open),b=body.indexOf('\n  }\n  state.events=[];',a);
    if(a<0||b<=a||b-a>800||!body.slice(a,b).includes('state.voyages[e.side]={from,delta,at:state.elapsed};'))
      throw Error('Unexpected carrier voyage');
    const voyage=body.slice(a+open.length,b).replace(/^  /gm,'');
    body=edit(body,body.slice(a,b+4),"  for(const e of state.events)if(e.type==='carrier')startCarrierVoyage(e);");
    body=edit(body,'function phaseAction(){','function startCarrierVoyage(e){'+voyage+'\n}\nfunction phaseAction(){');
  }
  if(!body.includes("if(e.type==='carrier')startCarrierVoyage(e);"))throw Error('Missing ordered departure');
  return squadRules(body);
}

function squadRules(body){
  body=edit(body,"mine:null,move:0,hit:0,repairing:false};","mine:null,move:0,hit:0,repairing:false,directive:-1};");
  body=edit(body,"    const target=stat.targets[preferred]?preferred:stat.targets.findIndex(Boolean);",
    `    const target=role==='mining'&&individualRoutes(side)?nearestMine(side):
      stat.targets[preferred]?preferred:stat.targets.findIndex(Boolean);`);
  body=edit(body,"  function allocate(side,role){",`  // The serial is scoped to its owner. Never accept a troop object, HP,
  // route or target position from a network peer.
  function canOrderSquad(side,serial,index){
    if((side!==0&&side!==1)||!Number.isSafeInteger(serial)||serial<0||
       !Number.isInteger(index)||index< -1||index>4||!canManageField()||
       !state.corps||state.winner!==null||state.carrierHP[side]<=0||
       state.phase==='command'&&state.ready[side])return false;
    const t=state.troops.find(t=>t.side===side&&t.serial===serial);
    if(!t?.members||!(t.hp>0)||t.repairing||t.directive===index)return false;
    if(index===4)return t.hp<t.maxhp;
    if(index===3)return t.role!=='mining'&&state.carrierHP[1-side]>0;
    return index===-1||!!state.mineFaces[index]?.length;
  }
  function refit(t){
    t.resumeDirective=t.directive??-1;
    t.resumeMine=t.mine;
    t.directive=4;t.repairing=true;t.mine=null;t.mode='return';t.move=0;
    resetWork(t);forgetPost(t);state.nextFrontAt=0;
  }
  function applySquad(side,serial,index){
    if(!canOrderSquad(side,serial,index))return false;
    const t=state.troops.find(t=>t.side===side&&t.serial===serial);
    state.nextFrontAt=0;
    if(index===4)refit(t);
    else{
      t.directive=index;
      if(t.role!=='mining'){
        forgetPost(t);
        t.mine=index===-1?0:index;
        t.mode='to';
      }else{
        // A loaded crew finishes its current delivery even if the next
        // destination is changed. Do not lose work on an unchanged face.
        const next=index===-1?nearestMine(side):index;
        if(t.mine!==next){t.mine=next;resetWork(t)}
      }
    }
    if(t.role==='mining')allocate(side,'mining');
    return true;
  }
  function orderSquad(side,serial,index){
    if(state?.matchMode==='friend'&&typeof FriendField!=='undefined'){
      return !side&&canOrderSquad(side,serial,index)&&FriendField.send({type:'squad',serial,index});
    }
    return applySquad(side,serial,index);
  }
  function nearestMine(side){
    const steps=mineDistancesFromDock(side),best=Math.min(...steps);
    return Number.isFinite(best)?steps.indexOf(best):null;
  }
  function individualRoutes(side){
    return !state.corps[side].mining.legacyRoutes&&
      (side===0||state.matchMode==='friend');
  }
  function allocate(side,role){`);
  body=edit(body,`    state.mineSelection[side]=slots.slice(0,carrier());
    const choices=slots.flatMap((on,i)=>on?[i]:[]);
    const rows=list(side,role).filter(t=>!t.repairing);`,
    `    const all=list(side,role).filter(t=>!t.repairing);
    if(individualRoutes(side)){
      // Existing squads keep their job when a sibling spawns or returns.
      for(const t of all)if(t.mine==null)t.mine=t.directive>=0?t.directive:nearestMine(side);
      const selected=state.mines.map((_,i)=>all.some(t=>t.mine===i));
      state.mineSelection[side]=selected;
      state.corps[side].mining.targets=[...selected,false];
      return;
    }
    // The economy AI and older clients can still allocate unpinned crews.
    state.mineSelection[side]=slots.slice(0,carrier()).map((on,i)=>on||all.some(t=>t.directive===i));
    const choices=slots.flatMap((on,i)=>on?[i]:[]);
    const rows=all.filter(t=>t.directive===-1);`);
  body=edit(body,"      record.targets[index]=on;", "      record.legacyRoutes=true;record.targets[index]=on;");
  body=edit(body,`      if(!data.returnable)return false;
      for(const t of list(side,role))if(eligible(t)){
        t.repairing=true;t.mine=null;t.mode='return';t.move=0;resetWork(t);forgetPost(t);state.nextFrontAt=0;
      }`,`      const returning=list(side,role).filter(t=>eligible(t)&&t.directive===-1);
      if(!returning.length)return false;
      for(const t of returning)refit(t);
      if(role==='mining')allocate(side,role);`);
  body=edit(body,`      t.repairing=false;t.mode='to';t.move=0;resetWork(t);`,
    `      t.repairing=false;t.mode='to';t.move=0;
      t.directive=t.resumeDirective??-1;t.mine=t.resumeMine??null;
      delete t.resumeDirective;delete t.resumeMine;
      resetWork(t);`);
  body=edit(body,"    const aim=!best&&hullAim(t,1-t.side);",
    `    const aim=(!best||t.directive===3)&&hullAim(t,1-t.side);
    if(aim)best=null;`);
  body=edit(body,"      if(t.role==='support'&&assist(t,m))busy=true;",
    "      if(t.role==='support'&&!(aim&&t.directive===3)&&assist(t,m))busy=true;");
  body=edit(body,"    const tasks=[],open=new Set(troops),count=troops.length;",
    "    const tasks=[],open=new Set(troops.filter(t=>t.directive===-1)),count=open.size;");
  body=edit(body,"        if(duty==='front'){",`        if(duty==='protect'){
          const gap=distances(side,t.directive)[k];
          if(gap<0)continue;
          // Defend access to the deposit from adjacent clear ground.
          // Leave all work faces unobstructed, including the centre pair.
          n+=Math.abs(gap-(melee?1:2))*7+density[k]*1.3;
          if(!gap)n+=28;
        }else if(duty==='front'){`);
  body=edit(body,"          if(escort)n+=(melee?-1:1)*depth*.55;",
    `          if(escort)n+=(melee?-1:1)*depth*.55;
          if(t.directive>=0&&t.directive<3){
            const gap=distances(side,t.directive)[k];
            if(gap<0)continue;
            n+=Math.max(0,gap-2)*9;
          }`);
  body=edit(body,"      t.mine=sector;", "      t.mine=t.directive>=0?t.directive:sector;");
  body=edit(body,"    const escortLimit=Math.max(1,Math.floor(count/3));",
    `    // Give explicit assignments first choice of posts. The regular
    // planner fills uncovered tasks with the remaining autonomous squads.
    for(const t of troops){
      if(t.directive===3)assign(t,'push',null);
      else if(t.directive>=0&&t.directive<3){
        const faces=state.mineFaces[t.directive];
        let threat=null,score=Infinity;
        for(const v of enemies){
          const gap=Math.min(...faces.map(p=>attackDistance(p,v)));
          if(gap>2)continue;
          const n=gap*3+rank(t,v)+attackDistance(t,v)*.25;
          if(n<score){threat=v;score=n}
        }
        assign(t,threat?'intercept':'protect',threat);
      }
    }
    const escortLimit=Math.max(1,Math.floor(count/3));`);
  body=edit(body,"        if(!stacked&&!relief){t.move=0;return}",
    `        const directed=outOfPlace&&t.directive>=0&&
          (t.directive!==3||!hullAim(t,1-t.side));
        if(!stacked&&!relief&&!directed){t.move=0;return}`);
  return edit(body,'    hullAim,carrierHit,retaliation});',
    '    hullAim,carrierHit,retaliation,canOrderSquad,orderSquad,applySquad});');
}

function dock(body){
  if(body.includes("const names={buy:'생산',up:'업그레이드',sail:'이동'};")&&body.includes('sailDuringAction(0,site)'))return body;
  body=edit(body,
    "    const live=canManageField()&&state.phase==='command'&&!state.ready[side];",
    `    const live=canManageField()&&state.winner===null&&state.carrierHP[side]>0&&
      (state.phase==='action'||!state.ready[side]);
    const atDock=dockedSite(state,side)!=null;`);
  body=edit(body,'...state.site,route,state.phase,live,deploy,bank,','...state.site,route,state.phase,live,atDock,deploy,bank,');
  body=edit(body,'    const cancel=voyage()===site;',`    const cancel=state.phase==='command'&&voyage()===site;`);
  body=edit(body,
    "    if(!cancel)state.events.push({type:'carrier',side:0,site});",
    `    if(state.phase==='action'){
      if(!sailDuringAction(0,site))return;
      updateSlots();uiSound('confirm');sync();
      toast('정박지 '+'ABCD'[site]+' 출항');
      return;
    }
    if(!cancel)state.events.push({type:'carrier',side:0,site});`);
  body=edit(body,'        b.disabled=!live||!valid;', '        b.disabled=!live||!atDock||!valid;');
  body=edit(body,"home:'현재 위치',enemy:'적 캐리어',far:'이동 불가',open:'이동 예약'",
    "home:atDock?'현재 위치':'이동 중',enemy:'적 캐리어',far:'이동 불가',open:!atDock?'이동 중':state.phase==='action'?'즉시 출항':'이동 예약'");
  body=edit(body,"      detail=route==null?'이웃한 빈 정박지를 선택하세요':",
    `      detail=!atDock?'정박지 '+'ABCD'[state.site[0]]+' 이동 중':
        state.phase==='action'?'이웃한 빈 정박지를 누르면 바로 출항합니다':
        route==null?'이웃한 빈 정박지를 선택하세요':`);
  return edit(body,`      if(!live&&deploy)detail+='　·　귀환은 커맨드에서';
    }
    txt(note,live||carrierPage==='buy'&&deploy?detail:deploy?'액션 중에는 생산과 손패 출격만 가능합니다':state.ready[0]?`,
    `    }
    txt(note,live?detail:state.ready[0]?`);
}

// Being docked affects incoming damage, not the origin of a basic attack.
// Leave target immunity, withdrawals, active skills and movement alone.
function allowSiteFire(body){
  const change=(from,to)=>{body=edit(body,from,to)};
  const energy=body.includes('function driveMatch(options)')?'CoriumEnergy':'globalThis.CoriumEnergy';
  change('function guardPreview(cp){return !cp?.live||inOrderBerth(cp)?[]:',
         'function guardPreview(cp){return !cp?.live?[]:');
  change(`  const origin=attackOrigin(cp),range=FieldAbilities.stat(cp,'rng');
  if(inOrderBerth(cp,origin))return {origin,cells:[],rocks:[]};
  return {origin,cells:basicAttackCells(origin,range,cp),`,
         `  const origin=attackOrigin(cp),range=FieldAbilities.stat(cp,'rng');
  return {origin,cells:basicAttackCells(origin,range,cp),`);
  change('if(!cp.live||side!==1-cp.side||site==null||inHomeBerth(cp,origin))return null;',
         'if(!cp.live||side!==1-cp.side||site==null)return null;');
  change('return !inOrderBerth(cp,origin)&&basicAttackInRange(origin,to,',
         'return basicAttackInRange(origin,to,');
  change(`    if(key==='guard'&&inOrderBerth(cp))label='경계';
    if(key==='attack'&&inOrderBerth(cp,attackOrigin(cp)))label='공격';`,
         '    // A voyage never cancels a reserved shot or guard order.');
  change('function planGuard(cp){\n  if(!canPlan(cp)||inOrderBerth(cp))return false;',
         'function planGuard(cp){\n  if(!canPlan(cp))return false;');

  // Planned shots, idle/arrival fire and the older drill combat loop.
  change('if(!order||order.autoAdvance||!cp.live||cp.autoShotsLeft<=0||inHomeBerth(cp))return;',
         'if(!order||order.autoAdvance||!cp.live||cp.autoShotsLeft<=0)return;');
  change(`     inHomeBerth(u)||${energy}.stunned(u)||state.castQueue.some(r=>r.unit===u))return false;`,
         `     ${energy}.stunned(u)||state.castQueue.some(r=>r.unit===u))return false;`);
  change('if(!source.id&&target.id||source.id&&inHomeBerth(source)||baseImmune(target))return;\n  const bypass=',
         'if(!source.id&&target.id||baseImmune(target))return;\n  const bypass=');
  change('!order.remaining||!aim.followWindow||inHomeBerth(u))return;',
         '!order.remaining||!aim.followWindow)return;');
  change("if(!cp.live||inHomeBerth(cp)||order?.kind!=='attack'||cp.attackClosed)continue;",
         "if(!cp.live||order?.kind!=='attack'||cp.attackClosed)continue;");
  change('if(inHomeBerth(cp)||cp.attackClosed||cp.shotsFired>=cp.order.budget)return false;',
         'if(cp.attackClosed||cp.shotsFired>=cp.order.budget)return false;');

  // Combat squads still need a posting. Miners and returning or repairing
  // squads never enter engage(), and their jobs are unchanged.
  change('function engage(t,hits){\n    if(inHomeBerth(t)||t.mine==null)return false;',
         'function engage(t,hits){\n    if(t.mine==null)return false;');
  change('t.mine!==carrier()||!t.hp||site==null||side===t.side||inHomeBerth(t))return null;',
         't.mine!==carrier()||!t.hp||site==null||side===t.side)return null;');
  change('if(canReach(t,v)&&!inHomeBerth(t))n-=4;', 'if(canReach(t,v))n-=4;');

  // The campaign planner can hold a firing position on the same terms as
  // the player. Keep the existing sortie score when the dock has no shot.
  change("if(cp.role!=='수호'||inHomeBerth(cp)||RegionEnvironment.inside(cp))return false;",
         "if(cp.role!=='수호'||RegionEnvironment.inside(cp))return false;");
  change('    if(inHomeBerth(e))continue;\n    const range=FieldAbilities.stat(e,\'rng\');',
         '    const range=FieldAbilities.stat(e,\'rng\'); // Docked enemies can fire too.');
  change('return !inHomeBerth(v,p)&&basicAttackInRange(p,t,', 'return basicAttackInRange(p,t,');
  change('return Number(!!t&&partners.some(u=>!inHomeBerth(u)&&\n',
         'return Number(!!t&&partners.some(u=>\n');
  change('    if(inHomeBerth(cp,at)){\n      // In a prolonged losing standoff,',
         `    if(inHomeBerth(cp,at)&&![...opponents,...miners].some(v=>
      basicAttackInRange(at,v,range)&&basicAttackSight(at,v,false,null,cp))){
      // In a prolonged losing standoff,`);
  change('// take priority. Never stand in our own berth to shoot.', '// take priority. Defenders may fire from the dock.');
  change('if(inOrderBerth(cp,at)||claimed.has(cellKey(at)))continue;',
         'if(claimed.has(cellKey(at)))continue;');
  return body;
}

export async function enablePhaseOrders(root){
  const files=['campaign-study.js','territos/battle-v15.js','territos/v17/tactics.js','beta-portal.js','territos/factions/actives.js','territos/v17/environment.js','territos/factions/abilities.js'];
  const original=await Promise.all(files.map(path=>readFile(join(root,path),'utf8')));
  const revise=body=>{
    const base=improveCombatAI(recoverMiners(setBattleTempo(rules(body))));
    const fixed=base.includes('function planTick(dt){')?base:lockedOrders(installReturnMarch(base));
    return speedElites(actionEnd(readyRules(allowSiteFire(tileOutcomes(fixed)))));
  };
  const worker=lockCoast(revise(original[0]));
  const rev=createHash('sha256').update(worker).digest('hex').slice(0,18);
  const oldWorker=original[3].match(/new Worker\('\.\/campaign-study\.js\?v='\+build(?:\+'&rev=[0-9a-f]{18}')?\)/)?.[0];
  if(!oldWorker)throw Error('Missing study worker URL');
  let portal=edit(original[3],oldWorker,
    "new Worker('./campaign-study.js?v='+build+'&rev="+rev+"')");
  // A saved campaign includes each member's old attack. Preserve the entire
  // squad (including over-cap survivors), wounds and attack clocks on resume.
  const restored="showMenu('stages');state=m;Object.freeze(state.attempt);";
  portal=portal.replace(restored+'coastCover();',restored);
  portal=edit(portal,restored,restored+`
          if(state.corps)for(const t of state.troops)if(t.members){
            const stats=TrooperCorps.info(t.side,t.role);
            if(stats)for(const member of t.members)member.atk=stats.atk;
          }`);
  const restoredStage='Object.freeze(state.attempt);';
  if(!portal.includes(restoredStage+'coastCover();'))
    portal=edit(portal,restoredStage,restoredStage+'coastCover();');
  // The same elapsed timestamp can represent 600 consecutive planning ticks.
  portal=edit(portal,"if(next.elapsed!==scene.elapsed||phase){",
    "if(next.phase==='command'||next.elapsed!==scene.elapsed||phase){");
  portal=edit(portal,"return active()&&!ended?Math.min(.15,offset+",
    "return active()&&!ended&&scene.phase!=='command'?Math.min(.15,offset+");
  portal=edit(portal,"if(next.elapsed<scene.elapsed)return;",
    "if(next.elapsed<scene.elapsed||next.round<scene.round||next.round===scene.round&&next.phase==='command'&&(scene.phase==='action'||next.left>scene.left+1e-8))return;");
  let hud=edit(dock(original[2]),"ready?'공격하던 적 추격 · 재사용 3라운드':",
    "ready?'추격 · 추가 이동 '+u.mov+'칸 · 재사용 3라운드':");
  hud=edit(hud,`      const locked=inOrderBerth(cp,mode==='attack'?attackOrigin(cp):cp);
      button.disabled=!canPlan(cp)||locked&&!button.dataset.clear;
      button.title=button.dataset.clear?'예약 취소':locked?'기지 밖에서 공격 가능':'';`,
    `      button.disabled=!canPlan(cp);
      button.title=button.dataset.clear?'예약 취소':'';`);
  hud=edit(hud,"label=key==='move'?'기지로 이동':'기지 대기 · 전장으로 이동하세요';",
    "label=key==='move'?'기지로 이동 · 도착 후 교전':'기지 대기 · 사거리 내 자동 공격';");
  hud=edit(hud,"!u.autoShotsLeft?'공격 소진':!u.autoMoveLeft?'이동력 소진':","!u.autoShotsLeft?'남은 공격 없음':");
  hud=edit(hud,"const left=state.phase!=='action'?max:locked?0:Math.max(0,u.autoMoveLeft??0);",
    "const left=state.phase!=='action'?max:locked?0:Math.max(0,u.motion?.remaining??0);");
  hud=edit(hud,"else label='이동 '+(u.route?.length||0)+'칸';",
    "else label='이동 '+(u.route?.length||0)+'칸 · 도착 후 제자리 교전';");
  hud=hud.replace("'예측 적중 시 '+bonus","'엘리트 적중 시 '+bonus");
  hud=edit(hud,`        label='공격 · '+(!goal?.occupied&&bonus>1?'엘리트 적중 시 '+bonus+'배':
          goal?.to&&foeAt(u,goal.to)?'지정 칸 고정':'적 진입 대기');`,
    `        const result=goal?.result;
        const rate=key=>Math.round(scene.economy.tactics[key]*100)+'%';
        label='공격 · '+(result==='blocked'?'차단':result==='miss'?'불발':
          result==='evade'?'회피':result==='graze'?'스침 '+rate(result):
          !goal?.occupied&&bonus>1?'엘리트 적중 시 '+bonus+'배':
          goal?.to&&foeAt(u,goal.to)?'지정 칸 고정':'적 진입 대기');`);
  hud=edit(hud,"'엘리트 적중 시 '+bonus","'예측 적중 시 '+bonus");
  hud=edit(hud,"const phaseName=action?(EnergyHUD.active()||live?'액션':state.actionMinimum?'경계':'스킬 대응'):'커맨드';",
    "const phaseName=action?(!remaining&&state.left<=1e-8?'행동 마무리':EnergyHUD.active()||live?'액션':state.actionMinimum?'경계':'스킬 대응'):'커맨드';");
  const updated=[worker,revise(original[1]),readyHud(tileOutcomeFeed(hud)),portal,stopSkillTravel(original[4]),lockCoast(original[5]),closeManualSkills(original[6])];
  for(let i=0;i<files.length;i++)if(original[i]!==updated[i])await writeFile(join(root,files[i]),updated[i]);
}
