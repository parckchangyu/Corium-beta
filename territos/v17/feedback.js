// Presentation only. Each live element owns one transition, including interrupted exits.
const Feedback=(()=>{
  const pending=new WeakMap(),numbers=new WeakMap();
  const reduced=()=>globalThis.CORIUM_VIEW?.reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function stop(el){
    const job=pending.get(el);
    if(job){pending.delete(el);job.cancel()}
  }
  function play(el,frames,duration,done,delay=0){
    if(!el)return;
    stop(el);
    if(reduced()||!el.animate){done?.();return}
    const job=el.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.2,.8,.24,1)'});
    pending.set(el,job);
    job.onfinish=()=>{if(pending.get(el)===job){pending.delete(el);done?.()}};
  }
  function enter(el,duration=165){
    play(el,[{opacity:.1,translate:'0 6px',scale:'.985'},{opacity:1,translate:'0 0',scale:'1'}],duration);
  }
  function leave(el,finish){
    el.inert=true;el.dataset.life='closing';
    play(el,[{opacity:1},{opacity:0,translate:'0 4px'}],115,()=>{
      delete el.dataset.life;el.inert=false;finish();
    });
  }
  function open(el){
    stop(el);delete el.dataset.life;el.inert=false;enter(el);
  }
  function confirm(el){
    play(el,[{filter:'brightness(1.32)',scale:'.975'},{scale:'1.025',offset:.5},{filter:'brightness(1)',scale:'1'}],290);
  }
  function amount(el,target,snap=false){
    let record=numbers.get(el);
    if(record?.target===target&&!snap)return;
    if(record)cancelAnimationFrame(record.frame);
    const from=record?.shown??target,start=performance.now();
    record={target,shown:from};numbers.set(el,record);
    function paint(t){
      const p=snap||reduced()||target===from?1:Math.min(1,Math.max(0,(t-start)/190));
      record.shown=Math.round(target+(from-target)*(1-p)**2);
      el.textContent=record.shown.toLocaleString('ko-KR');
      if(p<1)record.frame=requestAnimationFrame(paint);
    }
    paint(start);
  }
  function delta(el,value,symbol='◆'){
    if(!el||!value)return;
    el.querySelector('.resourceDelta')?.remove();
    const note=document.createElement('span');note.className='resourceDelta';note.setAttribute('aria-hidden','true');
    note.textContent=symbol+' '+(value>0?'+':'−')+Math.abs(value).toLocaleString('ko-KR');el.append(note);
    if(reduced()){setTimeout(()=>note.remove(),600);return}
    play(note,[{opacity:0,translate:'0 3px'},{opacity:1,offset:.19},{opacity:1,offset:.72},{opacity:0,translate:'0 -5px'}],720,()=>note.remove());
  }
  const orders=new WeakMap();
  function order(unit,kind,key){
    if(unit.side)return;
    orders.set(unit,{at:state.elapsed,kind,key});
    if(kind==='dispatch'||kind==='complete')audio('order/'+kind,unit);
  }
  return {play,stop,enter,leave,open,confirm,amount,delta,reduced,order,orders};
})();

// Owns only the presentation clock. Starting, skipping and closing never re-enter start/end.
const BattleCinema=(()=>{
  let active=null;
  const button=()=>document.getElementById('cinemaSkip');
  function finish(){
    if(!active)return;
    const sequence=active;active=null;
    const el=button();el.hidden=true;el.onclick=null;document.body.classList.remove('fieldReel');delete document.body.dataset.resultScores;
    if(sequence.scene===state)sequence.done?.();
  }
  function begin(kind,done){
    if(kind==='result'&&state)BattleFinale.finish(state);
    // The winning tick exits before the ordinary HUD refresh. Snap the
    // two final readouts without restarting the clock or command controls.
    if(kind==='result'&&state&&typeof updateScoreReadouts==='function')updateScoreReadouts(true);
    const el=button();
    if(!el||!state||Feedback.reduced()){done?.();return}
    active={kind,scene:state,age:0,previous:null,span:kind==='launch'?2.35:1.25,done};
    el.hidden=false;el.onclick=finish;el.focus({preventScroll:true});document.body.classList.add('fieldReel');
    el.querySelector('strong').textContent=kind==='launch'?missionName(state.stageId):'';
    el.querySelector('small').textContent=kind==='launch'?'작전 개시':BattleFinale.title(state);
    delete el.dataset.region;
    if(kind==='launch'){
      const zone=sectorFor(state.stageId);
      el.dataset.region=zone.terrain;
      el.querySelector('small').textContent=(state.rival?'AI · '+RivalDirector.title(state.teams[1],state.rival.picks[0])+'　':'')+zone.name+'　/　'+({none:'중앙 광산',rockfall:'낙석 경계',vein:'공명 광맥',pulse:'맥동 경보'})[zone.mechanic];
      if(!state.rival)el.querySelector('strong').textContent=missionName(state.stageId)+'　'+CampaignMissions.plan(state.stageId,state.teams[1]).title;
      audio('launch');
    }
    else if(state.endReason?.includes('goal')||state.endReason?.startsWith('round-score')){
      document.body.dataset.resultScores=state.winner===2||state.endReason.startsWith('round-score')?'both':String(state.winner);
      for(const side of [0,1])if(document.body.dataset.resultScores==='both'||state.winner===side)
        Feedback.play(document.getElementById('score'+side),[{transform:'scale(1)'},{transform:'scale(1.09)',offset:.3},{transform:'scale(1)'}],620);
    }
  }
  function frame(now){
    if(!active)return null;
    if(active.scene!==state){finish();return null}
    if(document.hidden||LandscapeGate.blocked()){active.previous=null;return active}
    if(active.previous!=null)active.age+=Math.min(.07,Math.max(0,(now-active.previous)/1000));
    active.previous=now;
    if(active.age>=active.span||Feedback.reduced()){finish();return null}
    return active;
  }
  function at(scene){return active?.scene===scene?active:null}
  return {begin,finish,frame,at};
})();

// Presentation-only phase cue. Never blocks input, simulation, or the render clock.
const PhaseCue=(()=>{
  let scene=null,key='';
  const el=id=>document.getElementById(id);
  function frame(showcase){
    if(showcase||!state||state.winner!==null||!['command','action'].includes(state.phase)){
      if(scene){Feedback.stop(el('phaseLabel'));Feedback.stop(el('timerText'))}
      scene=null;key='';return;
    }
    if(state.pause)return;
    const next=state.round+'/'+state.phase;
    if(scene===state&&key===next)return;
    scene=state;key=next;
    const action=state.phase==='action';
    // Small, non-blocking accent pulse; the text and timer remain readable.
    Feedback.play(el('phaseLabel'),[
      {opacity:action?.7:.6,translate:'0 -2px'},
      {opacity:1,translate:'0 0'}
    ],action?180:260);
    Feedback.play(el('timerText'),[
      {filter:'brightness(1)'},
      {filter:action?'brightness(1.32)':'brightness(1.13)',offset:.28},
      {filter:'brightness(1)'}
    ],action?320:360);
    audio(action?'phaseUp':'phaseDown');
  }
  return {frame};
})();

// Browser-only, read-only presentation of the two existing win conditions.
// Neither forecast nor delivery animation participates in simulation or replay.
const BattleFinale=(()=>{
  const clamp=n=>Math.max(0,Math.min(1,n));
  const crossing=t=>t.hp>0&&t.carry>0&&t.mode==='back';
  function tier(hp,max){
    if(!(max>0)||!Number.isFinite(hp))return 0;
    return hp<=0?4:hp<=max*.10?3:hp<=max*.25?2:hp<=max*.50?1:0;
  }
  function read(scene,goal){
    const banks=scene.corium,cargo=[0,0],finish=['',''],tiers=[0,0];
    const ended=scene.phase==='ended',ore=ended&&['ore-goal','simultaneous-equal-goal'].includes(scene.endReason);
    const hull=ended&&['carrier-destroyed','both-carriers-lost'].includes(scene.endReason);
    const loads=[],deposits=[];
    let pressure=0;
    for(const t of scene.troops||[]){
      if(!ended&&crossing(t))cargo[t.side]+=t.carry;
      if(ore&&Number.isFinite(t.unloadedAt)&&t.unloadedAt===scene.elapsed&&
        (scene.winner===2||scene.winner===t.side))deposits.push(t);
    }
    // If a simultaneous hit removed the delivering unit, use the receipt
    // at its berth. Do not attribute a prior or opposite-side load to a win.
    if(ore&&typeof border==='function'&&scene.site){
      for(const d of scene.deliveryCues||[]){
        if(d.at!==scene.elapsed||!(d.amount>0))continue;
        const side=scene.site.findIndex(site=>border(site).some(p=>p.x===d.x&&p.y===d.y));
        if(side<0||scene.winner!==2&&scene.winner!==side)continue;
        if(!deposits.some(t=>t.side===side&&t.lane===d.lane&&t.x===d.x&&t.y===d.y))deposits.push({...d,side});
      }
    }
    for(let side=0;side<2;side++){
      const bank=banks[side];
      tiers[side]=tier(scene.carrierHP?.[side],scene.carrierMaxHP);
      if(ended){
        if(ore&&bank>=goal&&(scene.winner===side||scene.winner===2))finish[side]='won';
        continue;
      }
      // A warning is conditional. Spending, loss of a hauler or plunder can
      // revoke it instantly. Never reveal another player's queued orders.
      if(bank<goal&&cargo[side]>0&&bank+cargo[side]>=goal)finish[side]='cargo';
      else if(bank>=goal*.95)finish[side]='near';
      if(finish[side])pressure=Math.max(pressure,finish[side]==='cargo'?1:.24+.66*clamp((bank/goal-.95)*20));
    }
    if(finish.includes('cargo'))for(const t of scene.troops)if(crossing(t)&&finish[t.side]==='cargo')loads.push(t);
    return {finish,tiers,loads,deposits,cargo,pressure,ore,hull};
  }
  const field=(el,key,value)=>{
    if(value){if(el.dataset[key]!==String(value))el.dataset[key]=value}
    else if(el.dataset[key]!==undefined)delete el.dataset[key];
  };
  function hud(scene,info,reduced,snap=false){
    for(let side=0;side<2;side++){
      const el=document.getElementById('score'+side);if(!el)continue;
      const phase=info.finish[side],danger=info.tiers[side];
      field(el,'finish',phase);field(el,'hullTier',danger);field(el,'still',scene.pause||reduced?'yes':'');
      const target=el.querySelector('.oreRead'),hull=el.querySelector('.hullRead');
      if(!target||!hull)continue;
      const msg=phase==='cargo'?'귀환 중인 화물 입고 시 목표 도달 가능':
        phase==='near'?'코리움 목표 임박':phase==='won'?'코리움 목표 달성':'';
      const distress=['캐리어 내구도','선체 손상','캐리어 위험','캐리어 격침 임박','캐리어 격침'][danger];
      if(target.title!==msg)target.title=msg;
      if(hull.title!==distress)hull.title=distress;
      const label=(side!==(scene.viewSide??0)?'적군':'아군')+' 점수'+(msg?' · '+msg:'')+(danger?' · '+distress:'');
      if(el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);
      if(!snap)continue;
      // During a compressed command there may never have been an intermediate
      // HUD frame. Finish the counter once, including its accessibility name.
      const bank=Math.floor(scene.corium[side]),hp=Math.ceil(scene.carrierHP[side]);
      el.dataset.ore=String(bank);el.dataset.hp=String(hp);
      target.firstElementChild.style.setProperty('--ore-progress',Math.round(clamp(bank/CFG.goal)**2*100)+'%');
      Feedback.amount(target.firstElementChild,bank,true);
      target.setAttribute('aria-label','코리움 '+bank.toLocaleString('ko-KR')+', 목표 '+CFG.goal.toLocaleString('ko-KR'));
      hull.firstElementChild.textContent='캐리어 '+hp.toLocaleString('ko-KR');
      hull.lastElementChild.style.setProperty('--hp',clamp(hp/scene.carrierMaxHP)*100+'%');
    }
  }
  function finish(scene){
    const info=read(scene,CFG.goal);
    hud(scene,info,Feedback.reduced(),true);
    globalThis.CoriumFinaleSound?.update(scene,0);
  }
  function title(scene){
    const info=read(scene,CFG.goal);
    if(!info.ore&&!info.hull)return '';
    if(scene.winner===2)return info.hull?'양측 캐리어 격침':'양측 채굴 목표 달성';
    const team=scene.winner===(scene.viewSide??0)?'아군':'적군';
    if(info.hull)return team==='아군'?'적 캐리어 격침':'아군 캐리어 격침';
    return team+(info.deposits.length?' 최종 입고':' 코리움 목표 달성');
  }
  // Focus only the result reel, after all input and gameplay have stopped.
  // Rebuild a temporary projection, leaving user pan, pinch and orbit intact.
  function focus(terrain,w,h,scene,cam,project,pose){
    const seq=terrain.sequence;
    if(seq?.kind!=='result'||terrain.reduced||scene.phase!=='ended')return terrain;
    const {ore,hull}=read(scene,CFG.goal);
    if(!ore&&!hull)return terrain;
    const t=clamp(seq.age/.56),mix=t*t*(3-2*t);
    if(!mix)return terrain;
    const fit=scene.winner===2?1:Math.min(1.78,terrain.zoom*1.12);
    const draw={...cam,dx:cam.dx??0,dy:cam.dy??0,zoom:terrain.zoom+(fit-terrain.zoom)*mix};
    const next=project(draw);
    if(scene.winner===2){draw.dx*=1-mix;draw.dy*=1-mix}
    else {
      const p=pose(next,hull?1-scene.winner:scene.winner);
      draw.dx+=(w*.5-p.x)*mix;draw.dy+=(h*.44-p.y)*mix;
    }
    return project(draw);
  }
  return Object.freeze({read,tier,hud,finish,title,focus});
})();
