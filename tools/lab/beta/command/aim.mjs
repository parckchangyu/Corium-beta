import {polishDock} from './dock.mjs';

// Draw during targeting only. The engine supplies the destination used on release.
// Pointer motion never writes to a command, changes the selection or spends a cooldown.
function drawSkillAim(g,e,skill,unit,origin,planning,aim,tiles){
  const {effect}=skill;
  const helper={
    rescue:'구조할 아군 · 2~3칸',heist:'화물 탈취 또는 이탈 사격',
    flash:'0.6초 뒤 실명',fuse:'이동해도 추적 · 1.5초',
    snare:'첫 진입자 속박 · 흡수',backstep:'출발 칸에 계승 표식'
  }[effect];
  if(!helper)return;
  const project=p=>e.point(p.x,p.y);
  const future=origin===unit?unit:{...unit,...tilePosition(origin),planningUnit:unit};
  const destination=t=>SeasonActives.landing(effect,future,t);
  const arrow=(a,b,hot)=>{
    const from=project(a),to=project(b);
    const angle=Math.atan2(to.y-from.y,to.x-from.x),length=Math.hypot(to.x-from.x,to.y-from.y);
    const k=Math.min(1.25,Math.max(.68,e.scale)),width=4.6*k;
    if(length<width*2)return;
    g.save();g.translate(from.x,from.y);g.rotate(angle);
    g.lineWidth=hot?2.6:1.65;g.lineCap='round';g.lineJoin='round';
    g.strokeStyle=hot?'#fff4b0':'#8fe9ee';g.fillStyle=g.strokeStyle;
    g.beginPath();g.moveTo(length*.24,0);g.lineTo(length-width*1.6,0);g.stroke();
    g.beginPath();g.moveTo(length,0);g.lineTo(length-width*2,width);g.lineTo(length-width*1.6,0);
    g.lineTo(length-width*2,-width);g.closePath();g.fill();g.restore();
  };
  const target=aim&&SeasonActives.targetAt(unit,skill,aim);
  const active=target&&FieldAbilities.valid(unit.side,unit,target,skill.id,planning);
  let text=helper;
  if(effect==='rescue'||effect==='heist'){
    const aims=[];
    for(const p of tiles){
      const t=SeasonActives.targetAt(unit,skill,p);
      if(!t||!FieldAbilities.valid(unit.side,unit,t,skill.id,planning))continue;
      aims.push(t);
    }
    if(!aims.length)text=effect==='rescue'?'구조 경로 없음':'대상 또는 퇴로 없음';
    const choices=active?[target]:aims;
    const seen=new Set();
    for(const t of choices){
      const dest=destination(t),key=cellKey(dest);
      if(seen.has(key))continue;
      seen.add(key);
      tileLine(g,e,dest.x,dest.y,active?'#fff3a7':'#84e6ed',active?'#ffcf5966':'#7fe8ef35');
      arrow(effect==='rescue'?t:origin,dest,!!active);
    }
    const t=active?target:aims.length===1?aims[0]:null;
    if(t)text=effect==='rescue'?(SeasonActives.current(t,'bind')?'속박 해제 · 구조':'1칸 구조 · 보호막'):
      t.id?'사격 후 1칸 후퇴':'약탈 +'+t.carry+' · 1칸 후퇴';
  }else if(effect==='backstep'){
    for(const p of attackCells(origin,skill.radius))tileLine(g,e,p.x,p.y,'#ffc47d','#ffab503a');
    // This is the tile the caster leaves, not the destination of the retreat.
    // The next allied knight uses that tile; the caster's arrow only shows their escape.
    tileLine(g,e,origin.x,origin.y,'#8fe9ee','#7fe8ef55');
    if(active){
      arrow(origin,target,true);
      text='다른 아군 기사 · 출발 칸 밟으면 계승';
    }
  }else if(active&&(effect==='flash'||effect==='fuse')){
    const n=state.captains.filter(v=>v.live&&v.side!==unit.side&&
      attackDistance(target,v)<=skill.radius&&lineOfSight(target,v)).length;
    text=effect==='flash'?'실명 · 현재 적 '+n+'명':n===1?'단독 · 피해 절반':'밀집 · '+n+'명 타격';
  }
  const cancel=$('aimCancel');
  if(cancel&&!cancel.hidden&&cancel.dataset.skill===skill.id){
    const label=skill.name+' · '+text;
    if(cancel.textContent!==label)cancel.textContent=label;
  }
}

// In an isometric view a torso can cover a different, equally legal tile.
// Direct skills must resolve the body on press and drag just as on release.
export function aimInput(s,one){
  const anchor='function handleTap(x,y) {';
  s=one(s,anchor,`function previewPoint(x,y){
  const tile=localPoint(x,y);
  if(selection?.mode!=='skill')return tile;
  const skill=FieldAbilities.skillFor(selection,selection.targetSkillId);
  if(!skill||skill.target==='tile'||skill.target==='area')return tile;
  const t=SeasonActives.targetAt(selection,skill,tile,fieldBodyAt(x,y));
  return t?tilePosition(t):null;
}
`+anchor);
  for(const condition of ['aim',"['move','skill','ultimate'].includes(selection?.mode)"]){
    const line='if('+condition+')pointer.preview=localPoint(e.offsetX,e.offsetY);';
    s=one(s,line,line.replace('localPoint','previewPoint'));
  }
  return s;
}

export function aimWorld(s,one){
  const start='  function paintWorld(input,w,h,scene,number,cam,time,showcase,presentation=null,ratio=1) {';
  s=one(s,start,'  '+drawSkillAim.toString()+'\n'+start);
  const anchor='        if(aim&&FieldAbilities.valid(selection.side,selection,SeasonActives.targetAt(selection,skill,aim),skill.id,planning)){';
  return one(s,anchor,
    '        drawSkillAim(g,e,skill,selection,origin,planning,aim,cells);\n'+
    anchor.replace('if(aim&&',"if(skill.effect!=='backstep'&&aim&&"));
}

export function aimHUD(s,one){
  s=one(s,'  CaptainHUD.effects(u,effects);',`  CaptainHUD.effects(u,effects);
  const fuse=state.zones?.find(z=>z.effect==='fuse'&&z.host===u);
  if(fuse)effects.push({id:'FB05',name:'도화선',icon:'skill-FB05',debuff:true,
    detail:'혼자 있으면 피해 절반 · 폭발까지 '+Math.max(0,fuse.until-state.elapsed).toFixed(1)+'초'});`);
  s=one(s,"debuff:['mark','bind'].includes(kind)","debuff:['mark','bind','flash'].includes(kind)");
  s=one(s,"bind:'이동 불가'}[kind]", "bind:'이동 불가',flash:'실명 · 기본 공격과 경계 차단'}[kind]");
  return polishDock(s,one);
}
