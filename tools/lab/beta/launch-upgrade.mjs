import {readFile} from 'node:fs/promises';

export async function installLaunchUpgrade(patch,one){
  const load=name=>readFile(new URL(name,import.meta.url),'utf8');
  const [convoy,style,hints]=await Promise.all(['convoy.js','launch.css','field-hints.js'].map(load));
  await patch('beta-portal.js',s=>{
    const hook="$('switchAuth').onclick=()=>signIn('',!create,form.elements.login.value);";
    return one(s,hook,hook+`
    if(!create){
      const entry=document.createElement('button');
      entry.type='button';entry.id='guestConvoy';entry.textContent='첫 작전 체험';
      entry.setAttribute('aria-label','첫 작전 체험 · 로그인 없이 플레이');
      $('switchAuth').before(entry);
      entry.onclick=()=>{
        if(form.hasAttribute('aria-busy'))return;
        const name=form.elements.login.value;
        dialog.close();form.reset();
        const back=()=>{showMenu('home');signIn('',false,name)};
        if(!Training.preview(back))back();
      };
    }` )+'\n;'+convoy;
  });
  await patch('beta-portal.css',s=>s+'\n'+style);
  await patch('territos/v17/feedback.js',s=>one(s,"    if(kind==='launch')audio('launch');",`    delete el.dataset.region;
    if(kind==='launch'){
      const zone=sectorFor(state.stageId);
      el.dataset.region=zone.terrain;
      el.querySelector('small').textContent=(state.rival?'AI 대전　':'')+zone.name+'　/　'+({none:'중앙 광산',rockfall:'낙석 경계',vein:'공명 광맥',pulse:'맥동 경보'})[zone.mechanic];
      if(!state.rival)el.querySelector('strong').textContent=missionName(state.stageId)+'　'+CampaignMissions.plan(state.stageId,state.teams[1]).title;
      audio('launch');
    }`));
  await patch('territos/v17/shell.js',s=>{
    s=one(s,"const scroll=pane.scrollTop;Expedition.openElite(b.dataset.unit,()=>{showMenu('deck');pane.scrollTop=scroll})",`
      const id=b.dataset.unit,scroll=pane.scrollTop,reserves=pane.querySelector('.crewGrid:last-child').scrollTop;
      const expanded=pane.querySelector('.formationFacts')?.open;
      Expedition.openElite(id,()=>{
        showMenu('deck');
        if(expanded)pane.querySelector('.formationFacts').open=true;
        pane.scrollTop=scroll;pane.querySelector('.crewGrid:last-child').scrollTop=reserves;
        pane.querySelector('[data-unit="'+id+'"]')?.focus({preventScroll:true});
      })`);
    s=one(s,"  const scroll=sameDeck?pane.scrollTop:0;","  const scroll=sameDeck?pane.scrollTop:0;\n  const reserves=sameDeck&&pane.querySelector('.crewGrid:last-child')?.scrollTop;");
    s=one(s,"\n  pane.scrollTop=scroll;\n","\n  pane.scrollTop=scroll;\n  if(reserves)pane.querySelector('.crewGrid:last-child').scrollTop=reserves;\n");
    s=one(s,"locked?'lockedMission':''","locked?'lockedMission':done?'clearedMission':''");
    s=one(s,"<small>'+u.role+'</small></span>","<small>'+u.role+' · ◆'+u.cost+'</small></span>");
    s=one(s,'캡틴 · ${u.role}<i','${u.role} · ◆${u.cost}<i');
    s=one(s,'  roster(0);ExpeditionProgress.bindReport(pane);',`  roster(0);ExpeditionProgress.bindReport(pane);
  const recruit=pane.querySelector('[data-board]');
  if(recruit&&report.win&&!state.rival&&missionNumber(state.stageId)===5){
    const view=document.createElement('button');
    view.className='primary';view.id='seeRecruit';view.textContent='합류 대원 보기';
    view.onclick=()=>Expedition.openElite(recruit.dataset.board,()=>showMenu('result'));
    $('editSquad').replaceWith(view);
    $('backLobby').className='secondary';
  }`);
    s=one(s,"  const note=report.tie?",`  const saving=away.spent-home.spent,centre=home.rich-away.rich;
  const closing=!report.duel&&!report.tie&&state.endReason==='ore-goal'&&(
    home.earned===away.earned&&saving&&Math.sign(saving)===Math.sign(home.ore-away.ore)?
      '양측 수입 '+number(home.earned)+' 동일 · '+(saving>0?'아군':'적군')+' 지출이 '+number(Math.abs(saving))+' 적었어요':
    centre&&Math.sign(centre)===Math.sign(home.ore-away.ore)?
      (centre>0?'아군':'적군')+'이 중앙 광산에서 '+number(Math.abs(centre))+' 더 운송했어요'+(centre<0?' · 중앙 수송로를 견제해 보세요':''):'');
  const note=closing|| (report.tie?`);
    s=one(s,"' · 적 수송로를 견제해 보세요.');","' · 적 수송로를 견제해 보세요.'));");
    s=one(s,'<button id="nextMission">','<button class="primary" id="nextMission">');
    s=one(s,"report.win||report.duel?'primary':'secondary'","report.duel||report.win&&!state.rival&&!(missionNumber(state.stageId)<5&&accessStage(state.stageId+1))?'primary':'secondary'");
    return s;
  });
  await patch('territos/v17/expedition.js',s=>{
    s=one(s,'    return ()=>{openElite(id,origin);pane.scrollTop=scroll;if(key)',`
    const details=pane.querySelector('.eliteDossierRead')?.scrollTop;
    return ()=>{openElite(id,origin);pane.scrollTop=scroll;
      if(details)pane.querySelector('.eliteDossierRead').scrollTop=details;
      if(key)`);
    s=one(s,'selected=null;elites();pane.scrollTop=collectionScroll',`const id=selected;selected=null;elites();pane.scrollTop=collectionScroll;
      pane.querySelector('[data-elite="'+id+'"]')?.focus({preventScroll:true})`);
    return one(s,"      $('eliteInfoClose').onclick=",`      $('sheetSource').onclick=()=>{info.close();RewardUI.acquisition(u,rememberElite())};
      const board=$('sheetBoard');board.hidden=!profileData.owned[u.faction].includes(u.id);
      board.onclick=()=>{info.close();ExpeditionProgress.formation(u.id)};
      $('eliteInfoClose').onclick=`);
  });
  await patch('territos/v16/world.js',s=>{
    // Use the very same projection as terrain, models and HUD anchors. Each
    // region enters on a different axis and eases back to its ordinary frame.
    const center='    const center=presentationCenter(fit,sequence,reduced);';
    s=one(s,center,center+`
    if(!reduced&&sequence?.kind==='launch'){
      const u=launchProgress(sequence),arc=fit.scale*Math.sin(Math.PI*u)**2;
      const [x,y]=[[18,-8],[-30,9],[25,11],[0,-24]][Math.floor((number-1)/5)]||[0,0];
      center.x+=x*arc;center.y+=y*arc;
    }`);
    const anchor="      if(current.phase==='command')for(const cp of current.captains){";
    s=one(s,anchor,'      companyHints(g,e,current,selection);\n'+anchor);
    s=one(s,'  let moveOverlay;',hints+'\n  let moveOverlay;');
    const hp='g.fillStyle=teamColors[u.side];g.fillRect(b.x,b.y,b.width*hp,b.height);';
    return one(s,hp,hp+`
        if(!trooper&&typeof selection!=='undefined'&&u===selection&&u.faction==='astra'&&
           u.live&&!u.side&&state?.phase==='command'&&u.lastResonance!==state.round){
          const amount=FieldAbilities.recoveryAmount(u,u.hp*FieldAbilities.settings(u).healRate);
          if(amount>0){
            g.fillStyle='#b3f5a6';g.fillRect(b.x+b.width*hp,b.y,b.width*ratio(amount/u.hp),b.height);
          }
        }`);
  });
  await patch('territos/v17/tactics.js',s=>one(s,'    const e=feed?.current;',`    let e=feed?.current;
    if(!e&&u?.live&&u===selection&&u.faction==='union'&&!u.side&&u.route?.length&&state.phase==='command'){
      const nearby=(p,future)=>state.captains.filter(a=>a!==u&&a.live&&!a.side&&formationNeighbors(p,
        future&&a.commands?.includes('move')&&a.route.length?a.route.at(-1):a)).length;
      const before=nearby(u,false),after=nearby(u.route.at(-1),true);
      if(before!==after){
        const text='협동 '+before+' → '+after;
        e=box.event?.text===text?box.event:{kind:'trait',text};
      }
    }`));
  await patch('territos/battle-v15.js',s=>{
    s=one(s,'  cp.order.result=result;',`  if(cp.order.result==='blocked'&&target&&['hit','predicted','graze'].includes(result)){
    cp.feedback={at:state.elapsed,text:'사선 확보'+(cp.order.remaining?' · 잔여 '+cp.order.remaining+'타':''),color:'#9ce1c9'};
  }
  cp.order.result=result;`);
    s=one(s,"audio('deposit',pan);vfx('cash'", "if(t.goalAt!==state.elapsed)audio('deposit',pan);vfx('cash'");
    return s;
  });
  await patch('territos/v17/sound.js',s=>{
    // Reuse the finale voice instead of doubling a deposit and two landings.
    s=one(s,"if(cargoArrived(scene))FieldSound.play('finale/land');",
      "if(cargoArrived(scene))FieldSound.play(scene.endReason==='ore-goal'&&scene.troops?.some(t=>t.side===scene.winner&&t.goalAt===scene.elapsed)?'cargo/final':'finale/land');");
    s=one(s,"if(kind==='finale/land')return 5;","if(kind==='finale/land'||kind==='cargo/final')return 5;");
    s=one(s,'  tails.launch=',`  movementMix['cargo/final']=['deposit',.92,.83];
  tails['cargo/final']=['fall',.68,.32,.125];
  notes['cargo/final']=notes.deposit;important.add('cargo/final');
  tails.launch=`);
    s=one(s,"    if(kind.startsWith('ultimate/'))focusSound(kind,at);",
    `    if(kind.startsWith('ultimate/'))focusSound(kind,at);
    if(kind==='read/impact'){
      dips.set('precision',at-.21);
      if(mixFrame!==null)cancelAnimationFrame(mixFrame);
      mixTick();
    }`);
    return one(s,'    if(voice.rank>=3)return 1-.33*pressure;',`    if(voice.kind==='read/impact')return 1;
    if(voice.rank>=3)return 1-.33*pressure;`);
  });
}
