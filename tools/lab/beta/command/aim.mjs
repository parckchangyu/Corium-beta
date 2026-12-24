import {polishDock} from './dock.mjs';
import {forecastSkill} from './forecast.mjs';
import {skillGestures} from './gesture.mjs';

// One layer of path guides, composited above the battlefield and below HP.
function drawSkillAim(g,e,skill,unit,origin,planning,aim,available){
  const f=FieldAbilities,a=SeasonActives,cancel=$('aimCancel'),fx=skill.effect;
  const dragging=cancel.dataset.drag,editing=dragging==='edit';
  const target=aim&&a.targetAt(unit,skill,aim,aim.focus);
  const valid=target&&f.canAim(unit.side,unit,target,skill.id,planning);
  const direct=skill.target==='ally'||skill.target==='enemy';
  const single=!aim&&!dragging&&direct&&available.length===1;
  const focus=valid?target:single?available[0]:null;
  const k=Math.max(.72,Math.min(1.34,e.scale));
  const project=p=>e.gridPoint(p.x,p.y);
  const landmarks=dragging?[project(origin)]:null;
  function arrow(a,b,color,offset=0,dashed=false){
    const from=project(a),to=project(b);
    if(landmarks&&landmarks.length<8)landmarks.push(from,to);
    const len=Math.hypot(to.x-from.x,to.y-from.y),width=4.6*k;
    if(len<width*2)return;
    g.save();g.translate(from.x,from.y);g.rotate(Math.atan2(to.y-from.y,to.x-from.x));
    g.translate(0,offset);g.lineCap='round';g.lineJoin='round';
    const tip=len-3*k;
    g.beginPath();g.moveTo(4*k,0);g.lineTo(tip-width*1.1,0);
    if(dashed)g.setLineDash([4*k,4*k]);
    g.strokeStyle='#0c2435bd';g.lineWidth=4*k;g.stroke();
    g.strokeStyle=color;g.lineWidth=1.9*k;g.stroke();
    g.setLineDash([]);g.fillStyle=color;g.beginPath();
    g.moveTo(tip,0);g.lineTo(tip-width*2,width);g.lineTo(tip-width*1.6,0);
    g.lineTo(tip-width*2,-width);g.closePath();g.fill();g.restore();
  }
  function area(center){
    for(const p of attackCells(center,skill.radius)){
      tileLine(g,e,p.x,p.y,'#ffc47d','#ffab5030');
    }
  }
  let text=skillAimLabel(skill),tone='';
  if(fx==='backstep'){
    area(origin);
    // Keep the projected succession tile distinct from the escape destination.
    tileLine(g,e,origin.x,origin.y,'#8fe9ee','#7fe8ef55');
    text=skill.name+' · 출발 칸에 계승 표식';
  }
  if(focus){
    const view=forecastSkill(unit,origin,focus,skill);
    tone=view.chain?'combo':'valid';
    const ink=view.chain?'#fff1a0':'#dbffa4';
    const main=skill.target==='self'?origin:focus;
    if(skill.radius&&fx!=='backstep')area(view.center);
    tileLine(g,e,main.x,main.y,ink,'#d2ff7135');
    if(!['dash','evade','swap','breakthrough','backstep'].includes(fx)&&dist(origin,main))
      arrow(origin,main,ink,0,true);
    for(const {a,b,dual} of view.links){
      tileLine(g,e,b.x,b.y,'#83eaff','#78eefa45');
      arrow(a,b,'#aff9ff',dual?4*k:0);
      if(dual)arrow(b,a,ink,4*k);
    }
    if(view.extra){
      tileLine(g,e,view.extra.x,view.extra.y,'#ffe397','#ffb23957');
      arrow(main,view.extra,'#ffe397');
    }
    if(landmarks)landmarks.push(project(main));
    const name=dragging&&direct&&(focus.name||(focus.id?unitById(focus.id)?.name:'트루퍼'));
    text=(editing?'예약 변경':skill.name)+(name?' · '+name:'')+' · '+view.effect;
    if(fx==='backstep')text+=' · 출발 칸에서 다른 기사 계승';
    if(view.chain)text+=' · '+view.chain;
  }else if(!available.length){
    text=skill.name+' · '+({heist:'대상 또는 퇴로 없음',rescue:'구조 경로 없음',sap:'체력·부상 아군 확인',
      overdrive:'체력 12% 초과 필요',breakthrough:'돌파 경로 없음',crossfire:'겹치는 사거리 없음'}[fx]||'유효 대상 없음');
  }else if(dragging&&(!aim||!valid)){
    text=(editing?'예약 유지':skill.name)+' · '+(skill.target==='self'?'자신에게 놓기':'밝은 칸에 놓기');
  }else if(['rescue','heist','pull','push'].includes(fx)){
    // With several candidates, show the separate legal landings before touch.
    for(const t of available){
      const p=fx==='rescue'||fx==='heist'?a.landing(fx,origin,t):a.shiftCell(origin,t,fx==='pull');
      tileLine(g,e,p.x,p.y,'#7ae6eb','#71e8ee29');
      arrow(fx==='heist'?origin:t,p,'#8ce9f2');
    }
  }
  if(!cancel.hidden&&cancel.dataset.skill===skill.id){
    if(cancel.textContent!==text)cancel.textContent=text;
    if(cancel.dataset.forecast!==tone)cancel.dataset.forecast=tone;
  }
}

// The same unit body must own both preview and release even when two legal
// targets overlap in projection. A target reference only lives until release.
export function aimInput(s,one){
  const anchor='function handleTap(x,y) {';
  s=one(s,anchor,`function previewPoint(x,y){
  const tile=localPoint(x,y);
  if(selection?.mode!=='skill')return tile;
  const skill=FieldAbilities.skillFor(selection,selection.targetSkillId);
  if(!skill||skill.target==='tile'||skill.target==='area')return tile;
  const t=SeasonActives.targetAt(selection,skill,tile,fieldBodyAt(x,y));
  return t?{...tilePosition(t),focus:t}:null;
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
  s=one(s,start,'  '+forecastSkill.toString()+'\n  '+drawSkillAim.toString()+'\n'+start);
  const anchor='const usable=target&&FieldAbilities.valid(selection.side,selection,target,skill.id,planning);';
  s=one(s,'const cells=skill.effect===\'evade\'?SeasonActives.evasionCells(origin):attackCells(origin,skill.range);',
    "const available=[],cells=skill.effect==='evade'?SeasonActives.evasionCells(origin):attackCells(origin,skill.range);");
  s=one(s,anchor,`const usable=target&&FieldAbilities.canAim(selection.side,selection,target,skill.id,planning);
          if(usable)available.push(target);`);
  const old=s.match(/        if\(aim&&FieldAbilities\.valid\(selection\.side,selection,SeasonActives\.targetAt\(selection,skill,aim\),skill\.id,planning\)\)\{[^}]*\}/)?.[0];
  if(!old)throw Error('Missing targeted radius');
  return one(s,old,'        drawSkillAim(g,e,skill,selection,origin,planning,aim,available);');
}

export function aimHUD(s,one){
  s=one(s,'  CaptainHUD.effects(u,effects);',`  CaptainHUD.effects(u,effects);
  const fuse=state.zones?.find(z=>z.effect==='fuse'&&z.host===u);
  if(fuse)effects.push({id:'FB05',name:'도화선',icon:'skill-FB05',debuff:true,
    detail:'혼자 있으면 피해 절반 · 폭발까지 '+Math.max(0,fuse.until-state.elapsed).toFixed(1)+'초'});`);
  s=one(s,"debuff:['mark','bind'].includes(kind)","debuff:['mark','bind','flash'].includes(kind)");
  s=one(s,"bind:'이동 불가'}[kind]", "bind:'이동 불가',flash:'실명 · 기본 공격과 경계 차단'}[kind]");
  s=one(s,"$('drawerClose').onclick=hidePanels;",'('+skillGestures.toString()+")();\n$('drawerClose').onclick=hidePanels;");
  return polishDock(s,one);
}
