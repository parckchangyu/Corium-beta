// The battle and the study worker must share the same rules. Install them
// before the worker is assembled and leave the frozen legacy client intact.
import {installVolley} from './volley.mjs';
export async function installCaptain(read,write,local){
  let s;
  const one=(a,b)=>{
    if(s.split(a).length!==2)throw Error('Captain integration: '+a);
    s=s.replace(a,()=>b);
  };
  const after=(a,b)=>one(a,a+b);
  const before=(a,b)=>one(a,b+a);
  const span=(a,b,v='')=>{
    const i=s.indexOf(a),j=s.indexOf(b,i+1);
    if(i<0||j<0)throw Error('Captain integration: '+a+' through '+b);
    s=s.slice(0,i)+v+s.slice(j);
  };
  const patch=async(path,fn,script)=>{
    s=await read('territos/'+path);fn();
    await write('territos/'+path,s+(script?'\n;\n'+await local(script):''));
  };
  await patch('battle-v15.js',()=>{
    installVolley({one,span,after});
    // A portrait can be selected during a pause. Refresh both the disabled
    // state and the command handlers, which capture editability on render.
    after('state.pause=!state.pause;', "if(popup==='captain'&&selection?.live)renderCaptain();");
    after('state.squadIds=[state.library.slice(),state.enemyLibrary.slice()];','CaptainOrders.init();');
    after('cp.isSquadCaptain=state.squadIds[side][0]===id;','CaptainOrders.deployed(cp);');
    span('function deployCost(side,id){','function recallRemaining(cp)', 'function deployCost(side,id){return unitById(id).cost}\n');
    one(',redeployRate:.30','');
    one('  if(state.withdrawals[side][id])state.withdrawals[side][id].discount=false;\n','');
    one('{discount:true,nextRound:state.round+CFG.recallRounds}', '{nextRound:state.round+CFG.recallRounds}');
    after('function troopStep(t,dt,eliteHits,hits){','\n  if(t.returnedRound===state.round)return;');
    one("function commandStart(){if(selection?.mode==='skill')hidePanels();state.round++;",
      "function commandStart(){if(['skill','ultimate'].includes(selection?.mode))hidePanels();state.round++;CaptainOrders.newRound();");
    before('  phasePanels();updateHUD();\n}\nfunction phasePanels()', '  CaptainOrders.begin();\n');
    after('function eliteActionsPending(){','\n  if(state.wings?.length)return true;');
    before('  SeasonActives.tickZones(hits);','  CaptainOrders.tick();\n');
    one('cp.commandComplete||cp.holdOrdered','cp.ultimatePlan||cp.holdOrdered');
    one(' && !cp.commandComplete &&',' &&');
    span('function toggleUnitComplete(cp){','function manifestFallen');
    one('cp.commandComplete=false;','');
    one('!recallRemaining(cp) && isBaseCell(cp.side,cp)',"!recallRemaining(cp) && berthProtection(cp) && (state.phase!=='command'||!state.ready[cp.side])");
    one('    const permitted=canWithdraw(cp);',`    const m=cp.motion;
    if(m?.arrived&&!m.failure&&dockedSite(state,cp.side)==null)continue;
    const permitted=m?.arrived&&!m.failure&&m.goal&&!dist(cp,m.goal)&&canWithdraw(cp);`);
    before('  cp.removedAt=cp.boardAt=state.elapsed;', '  cp.ultimatePlan=null;\n');
    after('const actual=damage>0?lost*hit.damage/damage:0;', "\n      if(typeof DeploymentHUD!=='undefined')DeploymentHUD.strike(hit,actual);");
    after("if(!selection?.mode&&onCarrierHull(x,y)){showCarrier();return}",
      "\n    if(!selection?.mode&&onCarrierHull(x,y,1)){inspectEnemyCarrier();return}");
    // A strike resolves against occupants at impact. Reuse the normal death
    // and cargo paths without triggering on-hit passives or friendly rewards.
    one('||baseImmune(target)||target.fell','||(!hit.steelwing&&baseImmune(target))||target.fell');
    before('    if(target.id&&berthProtection(target))hit.damage', '    if(hit.steelwing){group.push(hit);continue}\n');
    one('}else{damageTrooper(target,damage);dead=target.hp===0}', '}else{if(group.some(h=>h.steelwing))target.hp=Math.max(0,target.hp-damage);else damageTrooper(target,damage);dead=target.hp===0}');
    one('if(hit.source.id)hit.source.damageDealt','if(hit.source.id&&hit.source.side!==target.side)hit.source.damageDealt');
    one('if(lost>0){RolePassives.confirmed','if(lost>0&&!hit.steelwing){RolePassives.confirmed');
    one('if(source.id&&target.id)source.eliteKills','if(source.id&&target.id&&source.side!==target.side)source.eliteKills');
    one("FieldAbilities.emit('kill',source,target);","if(source.side!==target.side)FieldAbilities.emit('kill',source,target);");
    one('if(h.source.id)state.tacticalStats.sides','if(h.source.id&&h.source.side!==target.side)state.tacticalStats.sides');
    one('else a[source.side].crewKills++;','else if(source.side!==target.side)a[source.side].crewKills++;');

    one('if(!globalThis.CORIUM_SKILL_PREVIEW){\nlet down=null;', 'let down=null;\nif(!globalThis.CORIUM_SKILL_PREVIEW){');
    // Use the same hit boxes on tap and drag, even with a rotated camera.
    const i=s.indexOf('  const env=viewEnv();',s.indexOf('function handleTap(x,y)'));
    const j=s.indexOf("  if(selection?.mode==='skill'){",i);
    const body=s.slice(i,j);
    if(!body.includes('CombatArt.position')||body.length>1200)throw Error('Unit hit test');
    one(body,`  if(selection?.mode==='ultimate'){CaptainHUD.target(selection,localPoint(x,y));return}
  const env=viewEnv(),body=fieldBodyAt(x,y);
`);
    before('function handleTap(x,y)', 'function fieldBodyAt(x,y){\n'+body+'  return body;\n}\n');
    s=s.replaceAll("['move','skill'].includes(selection","['move','skill','ultimate'].includes(selection");
    after('down={x:e.offsetX,y:e.offsetY,cx:cam.dx,cy:cam.dy,aim,moved:false};',
      '\n  if(!aim)down.board=CaptainHUD.pick(e.offsetX,e.offsetY);\n  ');
    before('  if(down.moved&&currentZoom()', '  if(down.moved&&down.board){CaptainHUD.drag(down.board,e.offsetX,e.offsetY);return}\n');
    before('  if(down&&!down.moved&&(!down.aim', '  if(down?.moved&&down.board)CaptainHUD.drop(down.board,e.offsetX,e.offsetY);\n');
  },'captain-engine.js');

  await patch('factions/actives.js',()=>after('row(s).healing+=n;if(n){t.healedAt=state.elapsed;',
    "if(typeof DeploymentHUD!=='undefined')DeploymentHUD.heal(t,n);"));
  await patch('factions/abilities.js',()=>{
    // The skill must move the caster itself, never the ally in a swap or
    // a unit moved passively by knockback, a pull, or a normal route.
    one('    s.apply(unit,target,hits);',`    const startCell=cellKey(unit);
    s.apply(unit,target,hits);
    if(cellKey(unit)!==startCell&&['dash','evade','swap','breakthrough'].includes(s.effect))
      followAfterSkill(unit);`);
    after('metric(type,u,amount);',
    "\n    if(typeof DeploymentHUD!=='undefined'&&['aid','medic','root','resonance'].includes(type))DeploymentHUD.heal(from,amount);");
  });
  const roster=await local('deployment-hud.js');
  await patch('v17/expedition.js',()=>{
    // Format visible prose only, preserving decimal points, IDs and abbreviations.
    s+=String.raw`
function descriptionLines(value){
  return String(value??'').replace(/([가-힣0-9%)’”]|%p|M00\.EXE)\.(?=[’”"']?(?:\s|$|<br\b))([’”"']?)\s*/g,'$1$2\n').trimEnd();
}
`;
  });
  await patch('v17/tactics.js',()=>{
    // Keep capacity, yield and congestion in the accessible name and the manual.
    span('  const routeButtons=routes.map(', "    ['전투','채굴','수용량'].map((name,i)=>`<button data-up",`  const routeButtons=routes.map((v,i)=>
    \`<button data-mine="\${i}" aria-pressed="\${v}" aria-describedby="mineRouteHint"><b>\${i+1}</b><small data-assigned></small></button>\`).join('');
  const routeHint='<small id="mineRouteHint">경로 변경 시 채굴 재시작</small>';
  const tools=ops?recruit+'<div class="mineRoutes">'+routeButtons+routeHint+'</div><button data-hand>손패</button>':
`);
    span("  modal.querySelector('.commandName').insertAdjacentHTML('beforeend','<small data-crew>",
      "  for(const button of modal.querySelectorAll('[data-carrier-page]'))",
      "  modal.querySelector('.commandName').insertAdjacentHTML('beforeend','<small data-crew></small>');\n");
    one("assigned[i]+'기/'+load.capacity+'칸 · +'+coriumMineYield(i)","assigned[i]+'기'");
    one("TROOPER ${count} / ${cap} · LV.${1+up[2]}","트루퍼 ${count}/${cap} · Lv.${1+up[2]}");
    one("${s.description||''}","${descriptionLines(s.description)}");
    one('${p.describe(FieldAbilities.settings(u),u)}','${descriptionLines(p.describe(FieldAbilities.settings(u),u))}');
    one("effect.name+' · '+effect.detail","effect.name+' · '+descriptionLines(effect.detail)");

    one('u.side===0&&u.live&&!u.commandComplete','u.side===0&&u.live&&!hasFieldOrder(u)');
    span('function updateSlots(){','const baseHidePanels=hidePanels;',roster+'\n');
    after("if(popup==='carrier')syncCarrier();","\n  if(popup==='enemyCarrier')syncEnemyCarrier();");
    after('function slotConditions(u){\n  const effects=[];','\n  CaptainHUD.effects(u,effects);');
    after('function infoContent(cp){',"\n  if(eliteInfo==='ultimate')return CaptainHUD.info(cp);");
    one('[data-mode],[data-skills],[data-recall]','[data-mode],[data-skills]');
    one("button.hasAttribute('data-recall')?'withdraw':button.dataset.mode","button.dataset.mode");
    one('eliteAnchor,eliteInput=null;', 'eliteAnchor;');
    one('eliteAnchor=null;eliteInput=null;', 'eliteAnchor=null;');
    one('openEliteInfo(kind,anchor,input=null)', 'openEliteInfo(kind,anchor)');
    one('eliteAnchor=anchor;eliteInput=input;', 'eliteAnchor=anchor;');
    span("document.addEventListener('pointerdown',e=>{\n  if(eliteInfo", 'function remainingStrikes(cp){', `function dismissEliteInfo(event){
  if(!eliteInfo||event.target.closest('#elitePopover,[data-info-elite]'))return;
  if(eliteInfo.startsWith('active/')&&event.target.closest('[data-skills]'))return;
  closeEliteInfo();
}
document.addEventListener('pointerdown',dismissEliteInfo,true);
document.addEventListener('click',dismissEliteInfo,true);
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&eliteAnchor?.hasAttribute('data-info-elite')){
    event.stopImmediatePropagation();closeEliteInfo();
  }
},true);
window.addEventListener('resize',()=>LandscapeGate.blocked()?closeEliteInfo():placeEliteInfo());
function bindEliteInfo(button){
  const kind=button.dataset.infoElite,active=eliteInfo===kind;
  button.setAttribute('aria-expanded',String(active));
  if(active){
    // The command dock is rebuilt when the phase changes. Keep the same panel.
    eliteAnchor=button;button.setAttribute('aria-describedby','elitePopover');
    placeEliteInfo();
  }
  button.onclick=()=>eliteInfo===kind?closeEliteInfo():openEliteInfo(kind,button);
}
`);
    one('closeEliteInfo();const cp=selection,editable=',"if(!eliteAnchor?.hasAttribute('data-info-elite'))closeEliteInfo();\n  const cp=selection,editable=");
    one('forEach(bindEliteInfoHold)', 'forEach(bindEliteInfo)');
    // The battle owns the volley budget. Never predict a count during planning.
    span('function remainingStrikes(cp){','function syncCaptain(){');
    span("  const counter=m.querySelector('.strikeCount');","  const done=m.querySelector('.unitDone');");
    one(`\${mode==='attack'?'<span class="strikeCount"></span>':''}\${icon(['move','strike','guard'][i])}`,
      `\${mode==='attack'?CaptainHUD.dial('strike','strikeRemaining'):icon(mode)}`);
    span("  const done=m.querySelector('.unitDone');","    for(const mode of ['attack','guard'])","  CaptainHUD.sync(cp,m);\n  if(!cp.side){\n");
    span('    const rounds=recallRemaining(cp);',"  for(const btn of m.querySelectorAll('[data-skills]'))","  }\n");
    span('    (cp.side===0?`<button data-recall=', '  commandDock(cp.name','    CaptainHUD.action(cp);\n');
    one("commandDock(cp.name,cp.side?'적군':'아군',actions);","commandDock(cp.name,CaptainHUD.identity(cp),actions);");
    span("  if(cp.side===0&&state.phase==='command'){\n    modal.insertAdjacentHTML('beforeend','<button class=\"unitDone", "  modal.querySelector('.commandName').insertAdjacentHTML('beforebegin'");
    span("  const recall=modal.querySelector('[data-recall]');","  for(const button of modal.querySelectorAll('[data-skills]'))","  CaptainHUD.bind(cp,modal);\n");
  },'captain-hud.js');
  await patch('v16/world.js',()=>{
    after('      commandMarks(g,e,current,time);',"\n      if(typeof CaptainHUD!=='undefined')CaptainHUD.paint(g,e,current,time,tileLine,pose);");
  });
  await patch('v17/three-renderer.js',()=>one("text:u.order?.kind==='guard'?'⛨':ordered?'✓':'!'","text:ordered?'✓':'!'"));
  await patch('v17/season.js',()=>{
    one("위험 구역을 벗어나세요.'", "위험 구역을 벗어나세요'");
  });
  await patch('v17/shell.js',()=>{
    one('탑승 엘리트</h3>', '탑승 엘리트 <small class="captainSeatNote">캡틴 · ${CaptainOrders.specials[prefFaction].name}</small></h3>');
  });
  // A captain is a deployment role. Its special never becomes a permanent
  // assignment in an elite's dossier, or one of its ordinary actives.
  await patch('v17/skill-catalog.js',()=>{
    one("active:['공통','세력 전용']","active:['공통','세력 전용'],ultimate:['캡틴']");
    one("if(a.category==='세력'||","if(a.kind==='ultimate'||a.category==='세력'||");
    one('for(const kind of Object.keys(categories))',"for(const kind of ['passive','active'])");
    before('  function facts(s){',`  function ultimates(){
    const units=publicUnits();
    const meta={
      union:['STEEL WING','공격','폭격까지 2초가 걸립니다. 적의 이동 경로를 읽고 아군을 먼저 빼세요.'],
      black_comet:['CAN OPENER','제어','상대가 승리에 필요한 코리움을 모으기 직전에 사용하세요.'],
      astra:['REVOCA OMNER','이동 제어','적이 전진한 틈에 귀환시켜 광산을 확보하세요.'],
      monarch:['M00.EXE','강화','발동한 라운드부터 시간이 흐릅니다. 전선에 도착한 뒤 사용하세요.']
    };
    return factions.map(factionId=>{
      const s=CaptainOrders.specials[factionId],[english,tags,tactic]=meta[factionId];
      return {kind:'ultimate',id:factionId,category:'캡틴',template:'captain',factionId,
        name:s.name,description:s.text,icon:s.icon,english,tags:tags.split(' '),tactic,
        holders:units.filter(u=>u.faction===factionId),history:[]};
    }).filter(s=>s.holders.length);
  }
`);
    after('  function facts(s){',`
    if(s.kind==='ultimate')return [['발동','출격한 캡틴 · '+CaptainOrders.unlock+'라운드부터'],['횟수','전투당 1회 · 비용 없음'],['사용','커맨드 예약 또는 액션 중 직접 사용']];`);
    one('return {categories,entries,unitSkills','return {categories,entries,ultimates,unitSkills');
  });
  await patch('v17/skill-book.js',()=>{
    one('esc(s.description)','esc(descriptionLines(s.description))');
    one('esc(s.tactic)','esc(descriptionLines(s.tactic))');
    one('esc(b)}</dd>', 'esc(descriptionLines(b))}</dd>');
    one('desc.textContent=s.description;', 'desc.textContent=descriptionLines(s.description);');
    one("const data=()=>SkillCatalog.entries();","const data=()=>[...SkillCatalog.entries(),...SkillCatalog.ultimates()];");
    one("['active','액티브']","['active','액티브'],['ultimate','특수 명령']");
    one("s.kind==='active'?'ACTIVE':'PASSIVE'","s.kind==='ultimate'?'CAPTAIN':s.kind==='active'?'ACTIVE':'PASSIVE'");
    one('<section class="bookDetail">','<section class="bookDetail" data-skill-type="${s.kind}">');
    // The preview owns a separate WebGL renderer. Release the hidden
    // battlefield's framebuffers first. Shared model sources stay cached.
    after('  function mountDemo(s,caster){',"\n    globalThis.CoriumThree?.release(c);");
    one('사용 가능 엘리트 <small>',"${s.kind==='ultimate'?'캡틴 지정 시 사용 가능':'사용 가능 엘리트'} <small>");
  });
  const demo=await local('captain-demo.js');
  await patch('v17/skill-demo.js',()=>{
    before('  function scenario(){',demo+'\n');
    one("    if(active){\n      if(!skill", "    if(spec.kind==='ultimate'){captainScenario();return true}\n    if(active){\n      if(!skill");
    after('  function outcomes(){',"\n    if(spec.kind==='ultimate')return captainResult();");
    before('    const hits=[];FieldAbilities.flush(hits);', "    if(spec.kind==='ultimate')CaptainOrders.tick();\n");
    one('drawOutcome(g,project,time,scale,width);','drawOutcome(g,project,time,scale,width,e);');
    one('function drawOutcome(g,project,time,scale,width){','function drawOutcome(g,project,time,scale,width,e){');
    before("    if(type()==='succession'&&ally?.motion){","    if(spec.kind==='ultimate')drawCaptainDemo(g,e,project,badge);\n");
  });
}
