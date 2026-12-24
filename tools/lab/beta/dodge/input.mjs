// Share one button action across touch, mouse, Enter, Space and assistive controls.
// Only the simulation chooses a landing or a target, once per cast.
function instantTap(cp,button,id){
  if(cp!==selection||popup!=='captain'||!canManageField()||state.phase!=='action')return;
  const focused=document.activeElement===button;
  const cancel=$('aimCancel');
  cp.mode=null;cp.targetSkillId=null;pointer.preview=null;
  cancel.hidden=true;
  delete cancel.dataset.skill;
  delete cancel.dataset.drag;
  delete cancel.dataset.forecast;
  if(!FieldAbilities.playerSkill(0,cp,null,id)){
    rejectAction(id==='C09'?'회피할 빈칸 없음':'대상 없음');
    return;
  }
  finishTargeting(cp);
  if(focused)$('modal').querySelector('[data-skills="'+id+'"]')?.focus({preventScroll:true});
}

export async function installDodgeInput(patch,one){
  await patch('territos/v17/tactics.js',s=>{
    const note="  if(name==='READY')return state.phase==='command'?'탭·끌어 예약':'탭·끌어 시전';";
    s=one(s,"if(id==='C09'&&state.phase!=='action')return '액션 전용';",
      "if(FieldAbilities.isAutomatic(id)&&state.phase!=='action')return '액션 전용';");
    s=one(s,note,`  if(name==='READY'&&FieldAbilities.isAutomatic(id))return id==='C09'?'탭하면 자동 회피':'탭하면 자동 시전';
`+note);
    s=one(s,"const label=note||(s.effect==='evade'?'액션 전용':s.category);",
      "const label=note||(FieldAbilities.isAutomatic(id)?'액션 전용':s.category);");
    s=one(s,'function skillAimLabel(s){',instantTap+
      "\nfunction skillAimLabel(s){\n  if(FieldAbilities.isAutomatic(s.id))return s.name+' · 자동 시전';");
    s=one(s,"evade:'주변 빈칸',dash:'직선 빈칸'","dash:'직선 빈칸'");
    s=one(s,"if(s.effect==='evade'&&!SeasonActives.evasionCells(cp).some(t=>FieldAbilities.valid(cp.side,cp,t,id))){toast('이동 가능한 칸 없음');return}",
      "if(FieldAbilities.isAutomatic(id))return instantTap(cp,button,id);");
    // The hold tooltip and two-finger cancellation still own their normal
    // gestures. A drag must cancel the click before it can start targeting.
    const drag="      if(!g.button.isConnected||popup!=='captain')return clear();";
    s=one(s,drag,"      if(FieldAbilities.isAutomatic(g.id))return clear();\n"+drag);
    // Mobile browsers may omit the compatibility click after a cancelled
    // drag. Commit a short touch on release and consume its follow-up click.
    // Keep long holds with the existing tooltip and native keyboard clicks.
    s=one(s,'contact={button:b,scene:state,pointer:e.pointerId,',
      'contact={button:b,scene:state,pressedAt:e.timeStamp,pointer:e.pointerId,');
    s=one(s,'    if(!g.dragging){contact=null;return}',`    if(!g.dragging){
      contact=null;
      if(e.pointerType==='touch'&&FieldAbilities.isAutomatic(g.id)&&e.timeStamp-g.pressedAt<410){
        suppress=g.button;
        e.preventDefault();
        if(available(g)&&g.button.isConnected&&popup==='captain'&&
          Math.hypot(e.clientX-g.x,e.clientY-g.y)<=9)g.button.click();
      }
      return;
    }`);
    return one(s,"if(suppress&&e.detail&&e.target.closest?.('[data-skills]')===suppress){",
      "if(suppress&&e.detail&&(e.target.closest?.('[data-skills]')===suppress||!suppress.isConnected)){");
  });
  await patch('territos/v16/world.js',s=>{
    // Never expose a landing preview, even for a stale selection restored
    // by a network frame. All other skills retain their current previews.
    s=one(s,"if(selection?.mode==='skill'){\n        const skill=FieldAbilities.skillFor(selection,selection.targetSkillId);",
      "if(selection?.mode==='skill'&&!FieldAbilities.isAutomatic(selection.targetSkillId)){\n        const skill=FieldAbilities.skillFor(selection,selection.targetSkillId);");
    s=one(s,`        const available=[],cells=skill.effect==='evade'?SeasonActives.evasionCells(origin):attackCells(origin,skill.range);
        if(skill.effect==='evade')tileLine(g,e,origin.x,origin.y,'#fff2bc','#ffdc761a');`,
      '        const available=[],cells=attackCells(origin,skill.range);');
    return one(s,`          if(usable&&skill.effect==='evade'){
            const a=e.point(origin.x,origin.y),b=e.point(p.x,p.y),size=5*e.scale;
            g.save();g.translate(b.x,b.y);g.rotate(Math.atan2(b.y-a.y,b.x-a.x));g.beginPath();g.moveTo(-size,-size);g.lineTo(size,0);g.lineTo(-size,size);g.strokeStyle='#e1ffb3';g.lineWidth=2*e.scale;g.stroke();g.restore();
          }
`,'');
  });
}
