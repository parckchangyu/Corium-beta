import {readFile} from 'node:fs/promises';

export async function installEnergyUI(patch,one){
  const [js,css]=await Promise.all(['ui.js','ui.css'].map(f=>readFile(new URL(f,import.meta.url),'utf8')));
  await patch('beta-portal.css',s=>s+'\n'+css);
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,'function slotConditions(u){',js+'\nfunction slotConditions(u){');
    s=one(s,"(hasFieldOrder(u)?'✓':'미지정')","(hasFieldOrder(u)?'✓':EnergyHUD.active()&&!inOrderBerth(u)?'자율':'미지정')");
    s=one(s,"  if(eliteInfo.startsWith('active/'))return activeDescription(cp,eliteInfo.slice(7));",`  if(eliteInfo.startsWith('active/')){
    const id=eliteInfo.slice(7);
    return activeDescription(cp,id)+(id!=='C09'&&EnergyHUD.active()?
      '<p class="energyHint">액션 중 시간·공격·피격으로 충전<br>100이 되면 조건을 만족할 때 자동 발동</p>':'');
  }`);
    s=one(s,'  CaptainHUD.effects(u,effects);',`  CaptainHUD.effects(u,effects);
  if(EnergyHUD.active()&&CoriumEnergy.stunned(u))
    effects.unshift({id:'stun',name:'기절',debuff:true,icon:'spark',detail:'일시적으로 행동할 수 없습니다'});`);
    s=one(s,'  const note=status&&commandSkillState(u,id,status);',`  const auto=id!=='C09'&&(!live||EnergyHUD.active());
  const note=auto?(live&&state.phase==='action'?'자동 · '+EnergyHUD.condition(u).replace('자동','충전 중'):'자동 시전'):status&&commandSkillState(u,id,status);`);
    s=one(s,"    '재사용 '+s.cooldownRounds+'R'","    auto?'에너지 100':('재사용 '+s.cooldownRounds+'R')");
    s=one(s,"'<p>'+(s.brief||s.description)+'</p><small>'","'<p>'+(auto?EnergyHUD.detail(s):s.brief||s.description)+'</p><small>'");
    s=one(s,"  CaptainHUD.sync(cp,m);","  CaptainHUD.sync(cp,m);\n  if(EnergyHUD.active())EnergyHUD.sync(cp,m);");
    s=one(s,'eliteAnchor?.dataset.status,cp.curhp','eliteAnchor?.dataset.status,eliteAnchor?.dataset.conditionState,cp.curhp');
    s=one(s,'    FieldAbilities.activeList(cp).map(s=>',`    (EnergyHUD.active()?EnergyHUD.chip(cp):'')+
    FieldAbilities.activeList(cp).filter(s=>EnergyHUD.active()
      ?s.id==='C09'&&!cp.side&&state.phase==='action'
      :state.matchMode!=='tutorial').map(s=>`);
    s=one(s,"'경계 중에만 방어력 적용 · 이번 액션 종료까지 연속 경계 · 주변 8칸 · 기본 타격의 30% · 횟수 제한 없음'",
      "(EnergyHUD.active()?'경계 중 방어력 적용 · 주변 8칸 · 기본 타격의 30% · 남은 타수만큼 반격':'경계 중에만 방어력 적용 · 이번 액션 종료까지 연속 경계 · 주변 8칸 · 기본 타격의 30% · 횟수 제한 없음')");
    s=one(s,"  if(name==='PHASE LOCKED'){","  if(name==='PHASE LOCKED'){\n    if(EnergyHUD.active()&&CoriumEnergy.stunned(u))return '기절 중';");
    s=one(s,"  const portrait=modal.querySelector('.commandPortrait');",`  if(EnergyHUD.active()){
    const attack=modal.querySelector('[data-mode=attack]');
    attack.querySelector('span').textContent='예측 공격';
    attack.setAttribute('aria-label','예측 공격');
    attack.setAttribute('aria-description','지정 칸만 공격 · 빈칸은 적 진입 대기');
    const move=modal.querySelector('[data-mode=move]');
    move.querySelector('span').textContent='배치';
    move.setAttribute('aria-label','배치');
    move.setAttribute('aria-description','배치 후 자율 이동 및 공격');
  }
  const portrait=modal.querySelector('.commandPortrait');`);
    // Fixed action timer. The separate response clock is still used by old lessons.
    s=one(s,"  const windowSeconds=action?(executing?0:state.responseWindow||state.actionMinimum||0):CFG.command;",
      "  const windowSeconds=action?(EnergyHUD.active()?CFG.action:executing?0:state.responseWindow||state.actionMinimum||0):CFG.command;");
    s=one(s,"  const live=action&&!remaining;","  const live=action&&!remaining&&!EnergyHUD.active();");
    s=one(s,"const phaseName=action?(live?'액션':","const phaseName=action?(EnergyHUD.active()||live?'액션':");
    s=one(s,"  orderStrip(m,cp,state,(unit,id)=>FieldAbilities.skillFor(unit,id));",
      `  if(EnergyHUD.active())EnergyHUD.orderLine(m,cp,state);
  else orderStrip(m,cp,state,(unit,id)=>FieldAbilities.skillFor(unit,id));`);
    s=one(s,"  const executing=action&&state.captains.some", "  const executing=action&&!EnergyHUD.active()&&state.captains.some");
    s=one(s,"    const order=index<0||key==='guard'?'':String(index-first+1);",
      "    const order=EnergyHUD.active()||index<0||key==='guard'?'':String(index-first+1);");
    s=one(s,"    if(key==='guard')button.setAttribute('aria-pressed'", "    if(key==='guard'||EnergyHUD.active()&&button.dataset.mode)button.setAttribute('aria-pressed'");
    s=one(s,"    countdown(button,left,total,left?'공격 · 남은 타격 '",
      `    if(EnergyHUD.active()){
      const manual=u.commands?.includes('attack');
      const n=state.phase==='action'&&!u.side&&!manual&&!u.commands?.includes('guard')&&
        !u.commands?.includes('withdraw')?u.autoShotsLeft:null;
      const count=Number.isFinite(n)?Math.max(0,n):left;
      const title=Number.isFinite(n)?'자동 공격':'예측 공격';
      const caption=button.querySelector('span');
      if(caption&&caption.textContent!==title)caption.textContent=title;
      countdown(button,count,Math.max(1,count,Number.isFinite(n)?attackCount(u):total),
        title+(state.phase==='action'&&(!u.side||count)?' · 남은 타격 '+count+'회':''));
      return;
    }
    countdown(button,left,total,left?'공격 · 남은 타격 '`);
    s=one(s,"cancel.hidden=false;cancel.textContent=move?'이동할 칸 선택　×':'공격 대상·칸 선택　×';",
      "cancel.hidden=false;cancel.textContent=EnergyHUD.active()?EnergyHUD.aimLabel(cp,move):move?'이동할 칸 선택　×':'공격 대상·칸 선택　×';");
    s=one(s,"    if(!dropped.length)return;", `    if(EnergyHUD.active()&&state.matchMode!=='friend'){
      const label={move:'배치',attack:'예측 공격',guard:'경계'}[key];
      if(label){toast(label+' 예약 취소');return}
    }
    if(!dropped.length)return;`);
    s=one(s,"'탭하면 자동 회피'","'탭해 긴급 회피'");
    return s;
  });
  await patch('territos/battle-v15.js',s=>{
    // The locator used for the visible reticle also resolves the order. A
    // tall enemy model in front of the selected square must never steal it.
    s=one(s,"  const env=viewEnv(),body=fieldBodyAt(x,y);",`  if(selection?.mode==='attack'&&state.phase==='command'&&!selection.side&&globalThis.CoriumEnergy?.enabled()){
    const u=selection,tile=localPoint(x,y);
    if((tile.x<0||tile.x>=8||tile.y<0||tile.y>=8)&&onCarrierHull(x,y,1)){
      if(!planHullAttack(u)){rejectAction('사거리·시야 밖');return}
    }else{
      if(!planAttack(u,tile)){rejectAction('공격 범위 밖');return}
      if(BattleRead.waiting(u))audio('read/arm',u.order.to);
    }
    finishTargeting(u);return;
  }
  const env=viewEnv(),body=fieldBodyAt(x,y);`);
    s=one(s,"c.addEventListener('pointerdown',e=>{\n  c.setPointerCapture(e.pointerId);",
      `const fieldAimMode=mode=>['move','skill','ultimate'].includes(mode)||
  mode==='attack'&&globalThis.CoriumEnergy?.enabled();
c.addEventListener('pointerdown',e=>{
  c.setPointerCapture(e.pointerId);`);
    s=one(s,"  const aim=['move','skill','ultimate'].includes(selection?.mode)?selection:null;",
      "  const aim=fieldAimMode(selection?.mode)?selection:null;");
    s=one(s,"if(['move','skill','ultimate'].includes(selection?.mode))pointer.preview=",
      "if(fieldAimMode(selection?.mode))pointer.preview=");
    return one(s,"down.aim===selection&&['move','skill','ultimate'].includes(selection.mode)",
      "down.aim===selection&&fieldAimMode(selection.mode)");
  });
  await patch('territos/v16/world.js',s=>{
    s=one(s,'function drawNativeUnitHud(g,u,h,time,trooper){','function drawNativeUnitHud(g,u,h,time,trooper,e){');
    s=one(s,'drawNativeUnitHud(g,u,native,now,trooper);','drawNativeUnitHud(g,u,native,now,trooper,e);');
    s=one(s,"      function drawBar(){",`      const energy=!trooper&&typeof EnergyHUD!=='undefined'&&EnergyHUD.active();
      function drawBar(){`);
    s=one(s,"      }\n      if(!h.faceBands)drawBar();",`        if(energy)EnergyHUD.plate(g,u,b);
      }
      if(!h.faceBands)drawBar();`);
    s=one(s,'g.rect(left,b.y-2,to-left,b.height+4)','g.rect(left,b.y-2,to-left,b.height+(energy?7:4))');
    s=one(s,'        segment(right,1);\n      }','        segment(right,1);\n      }\n      if(energy)EnergyHUD.signs(g,u,b,time,e);');
    s=one(s,'b.x+b.width+2,b.y+b.height+2]);','b.x+b.width+2,b.y+b.height+(u.id?5:2)]);');
    // Suppress the old ghost while replacing a command and restore it on
    // cancellation. The stored order changes only once the new tile is legal.
    s=one(s,"      const route=cp===selection&&preview?preview:cp.commands?.includes('move')?cp.route:[];",
      `      if(cp===selection&&cp.mode==='attack'&&globalThis.CoriumEnergy?.enabled())continue;
      const route=cp===selection&&preview?preview:cp.commands?.includes('move')?cp.route:[];`);
    s=one(s,"        const target=cp.order?.kind==='attack'?cp.order.to:null;",
      `        if(focused&&cp.mode==='move'&&globalThis.CoriumEnergy?.enabled())continue;
        const target=cp.order?.kind==='attack'?cp.order.to:null;`);
    s=one(s,"        let aim=u.pursuitAim?.to||u.order.to;",`        if(u===selection&&u.mode==='move'&&globalThis.CoriumEnergy?.enabled())continue;
        let aim=u.pursuitAim?.to||u.order.to;`);
    s=one(s,"        const {origin,cells,rocks}=attackPreview(selection);",`        const {origin,cells,rocks}=attackPreview(selection);
        const cursor=globalThis.CoriumEnergy?.enabled()?pointer.preview:null;`);
    s=one(s,"      }else if(planning&&selection.order?.kind==='guard'&&!selection.mode){",
      `        if(cursor&&[...cells,...rocks].some(p=>p.x===cursor.x&&p.y===cursor.y)&&
           (cursor.x!==origin.x||cursor.y!==origin.y))predictionBrackets(g,e,cursor);
      }else if(planning&&selection.order?.kind==='guard'&&!selection.mode){`);
    s=one(s,"        if(typeof BattleRead!=='undefined'&&BattleRead.waiting(u)){",
      `        if((globalThis.CoriumEnergy?.enabled()&&!u.order.autoAdvance&&!u.order.structure)||
           typeof BattleRead!=='undefined'&&BattleRead.waiting(u)){`);
    s=one(s,"u.commands?.[u.actionIndex||0]==='attack' ?", "(u.commands?.[u.actionIndex||0]==='attack'||u.order?.autoAdvance&&!u.order.freeDone) ?");
    return s;
  });
}
