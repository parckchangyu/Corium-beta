// Keep a tap, a stationary hold and a drag mutually exclusive. The skill
// button may disappear while aiming, so the root owns the pointer, not the
// dock. Never allow a gesture to outlive its deployment or phase.
export function skillGestures(){
  let contact=null,suppress=null;
  const surface=document.documentElement;
  const cancel=$('aimCancel');
  const available=g=>state===g.scene&&state.round===g.round&&state.phase===g.phase&&state.winner===null&&
    !state.pause&&!state.settlingCommand&&!LandscapeGate.blocked()&&g.unit===selection&&g.unit.live&&
    g.unit.deployment===g.deployment&&!g.unit.side&&state.captains.includes(g.unit)&&$('main').classList.contains('hide')&&
    (!g.planning||canPlan(g.unit));
  const owns=g=>g.unit===selection&&g.unit.mode==='skill'&&g.unit.targetSkillId===g.id;

  function end(g,restore=true){
    contact=null;
    if(!g?.dragging)return;
    pointer.preview=null;
    delete cancel.dataset.drag;
    delete cancel.dataset.forecast;
    if(surface.hasPointerCapture?.(g.pointer))surface.releasePointerCapture(g.pointer);
    if(!owns(g))return;
    g.unit.mode=null;g.unit.targetSkillId=null;
    cancel.hidden=true;
    if(restore&&state===g.scene&&g.unit.live&&state.winner===null&&$('main').classList.contains('hide')){
      popup='captain';renderCaptain();updateSlots();
    }
  }
  function clear(){end(contact)}
  function press(e){
    if(contact&&e.pointerId!==contact.pointer){
      suppress=contact.button;clear();
      // The second finger must never click the field itself.
      if(e.pointerType==='touch'){e.preventDefault();e.stopPropagation()}
      return;
    }
    suppress=null;
    const b=e.target.closest?.('#modal.open.eliteDock [data-skills]');
    if(!b||!e.isPrimary||e.button!==0||!selection?.live||selection.side||!state||
        state.matchMode==='tutorial'||!canManageField())return;
    const unit=selection,id=b.dataset.skills,skill=FieldAbilities.skillFor(unit,id);
    const planning=state.phase==='command';
    const status=FieldAbilities.status(unit,id,planning).name;
    if(!skill||!['READY','QUEUED'].includes(status)||skill.target==='self'&&status==='QUEUED')return;
    contact={button:b,scene:state,pointer:e.pointerId,x:e.clientX,y:e.clientY,unit,id,skill,planning,
      phase:state.phase,round:state.round,deployment:unit.deployment,editing:status==='QUEUED',dragging:false};
  }
  function point(g,e){
    if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<18)return null;
    const at=document.elementFromPoint(e.clientX,e.clientY);
    if(!at||at.closest?.('button,dialog,#modal,#left,#hud,#drawer,#battleFeed'))return null;
    const {x,y}=pixel(e.clientX,e.clientY);
    if(x<0||x>=W||y<0||y>=H)return null;
    if(g.skill.target==='self'){
      const p=g.planning?plannedOrigin(g.unit,'skill/'+g.id):g.unit;
      return !dist(p,localPoint(x,y))||fieldBodyAt(x,y)===g.unit?g.unit:null;
    }
    return previewPoint(x,y);
  }
  function move(e){
    const g=contact;
    if(!g||g.pointer!==e.pointerId)return;
    if(!available(g)){suppress=g.button;clear();return}
    if(!g.dragging){
      if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<=9)return;
      suppress=g.button;
      if(!g.button.isConnected||popup!=='captain')return clear();
      const status=FieldAbilities.status(g.unit,g.id,g.planning).name;
      if(status!==(g.editing?'QUEUED':'READY'))return clear();
      try{surface.setPointerCapture(e.pointerId)}catch{return clear()}
      g.dragging=true;
      closeEliteInfo();
      g.unit.mode='skill';g.unit.targetSkillId=g.id;
      $('modal').className='';popup='';
      cancel.dataset.skill=g.id;cancel.dataset.drag=g.editing?'edit':'cast';
      cancel.textContent=skillAimLabel(g.skill);cancel.hidden=false;
      uiSound('select');
    }
    if(!owns(g))return clear();
    pointer.preview=point(g,e);
    e.preventDefault();
  }
  function release(e){
    const g=contact;
    if(!g||g.pointer!==e.pointerId)return;
    if(!g.dragging){contact=null;return}
    e.preventDefault();e.stopPropagation();
    if(!available(g)||!owns(g))return clear();
    const tile=point(g,e);
    const t=tile&&SeasonActives.targetAt(g.unit,g.skill,tile,tile.focus);
    if(!t||!FieldAbilities.canAim(0,g.unit,t,g.id,g.planning))return clear();
    // Clear ownership before the game can rebuild the dock or end the battle.
    end(g,false);
    let removed=null;
    const ok=g.editing?(removed=FieldAbilities.retarget(g.unit,t,g.id))!==null:
      FieldAbilities.playerSkill(0,g.unit,t,g.id);
    if(state===g.scene&&state.winner===null&&g.unit.live){
      if(ok)finishTargeting(g.unit);
      else showCaptain(g.unit);
      if(removed?.length)toast('연결된 명령 '+removed.length+'개 취소','error');
      else if(ok&&g.editing)toast(g.skill.name+' · 예약 변경');
    }
  }
  document.addEventListener('pointerdown',press,true);
  document.addEventListener('pointermove',move,{capture:true,passive:false});
  document.addEventListener('pointerup',release,{capture:true,passive:false});
  document.addEventListener('click',e=>{
    if(suppress&&e.detail&&e.target.closest?.('[data-skills]')===suppress){
      e.preventDefault();e.stopImmediatePropagation();suppress=null;
    }
  },true);
  for(const type of ['pointercancel','lostpointercapture'])document.addEventListener(type,e=>{
    if(e.pointerId===contact?.pointer&&(type==='pointercancel'||e.target===surface))clear();
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&contact?.dragging){e.stopImmediatePropagation();clear()}},true);
  window.addEventListener('blur',clear);
  window.addEventListener('pagehide',clear);
  window.addEventListener('resize',clear);
}
