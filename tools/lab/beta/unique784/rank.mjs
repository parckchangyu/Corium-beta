import {readFile} from 'node:fs/promises';
export async function installRank(patch,one){
  const functions=await readFile(new URL('formation785.js',import.meta.url),'utf8');
  for(const file of ['campaign-study.js','territos/battle-v15.js'])await patch(file,s=>{
    s=one(s,"if(!canManageField() || state.phase==='command' && state.ready[side])return false;", "if(!canManageField()||state.phase!=='command'||state.ready[side])return false;");
    s=one(s,"function produceTrooper(side){","function produceTrooper(side){\n  if(state?.phase!=='command')return false;");
    if(file!=='campaign-study.js'){
      s=one(s,"function showDrawer(){if(!canManageField())return;", "function showDrawer(){if(!canManageField()||state.phase!=='command')return;");
      s=one(s,"function phaseAction(){",`function phaseAction(){
  if(typeof cancelTokenGesture==='function')cancelTokenGesture();
  if(drawer||selectedTag)hidePanels();`);
    }
    s=one(s,'function makeCaptain(id,side,x,y){',functions+'\nfunction makeCaptain(id,side,x,y){');
    s=one(s,"skillId:chosen};","skillId:chosen};\n    rank785(u,state.ranks785?.[side]?.[id]??1);");
    s=one(s,'    leaveBody(target,source);','    credit785(source,target);\n    leaveBody(target,source);');
    s=one(s,'cp.motion=motionPlan(cp,exchanged.has(cp));','cp.motion=motionPlan(cp,exchanged.has(cp));\n    if(CoriumEnergy.enabled())cp.post785=tilePosition(cp);');
    s=one(s,'cp.x=next.x;cp.y=next.y;', 'cp.x=next.x;cp.y=next.y;\n    if(cp.post785)cp.post785=tilePosition(cp);');
    return one(s,'function commandStart(){','function commandStart(){regroup785();');
  });
  const stats=await readFile(new URL('stats785.js',import.meta.url),'utf8');
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,"EnergyHUD.active()&&!inOrderBerth(u)?'자율':'미지정'", "EnergyHUD.active()?'':'미지정'");
    s=one(s,'<small data-health></small>','<small data-battle-level></small>');
    const from=s.indexOf("  const m=$('modal'),health=m.querySelector('[data-health]');");
    const to=s.indexOf("  const first=state.phase===",from);
    if(from<0||to<from)throw Error('Elite identity anchor');
    s=s.slice(0,from)+`  const m=$('modal'),rank=m.querySelector('[data-battle-level]');if(!rank)return;
  const value='Lv. '+(cp.battleLevel||1);
  if(rank.textContent!==value)rank.textContent=value;
`+s.slice(to);
    s=one(s,'const key=[u?.deployment,u?.id,u?.live,health,mark','const key=[state.phase,u?.deployment,u?.id,u?.live,health,mark');
    s=one(s,'b.disabled=u?!u.live:!mine;', "b.disabled=u?!u.live:!mine||state.phase!=='command';");
    s=one(s,"if(state.phase==='command'&&state.ready[0])rejectAction('준비 취소 후 출격');","if(state.phase!=='command'||state.ready[0])return;");
    s=one(s,"if(!canManageField()||!state.hand.includes(id))return;", "if(!canManageField()||state.phase!=='command'||!state.hand.includes(id))return;");
    s=one(s,"const key=[carrierPage,vein?.current","const key=[state.phase,carrierPage,vein?.current");
    s=one(s,"recruit.disabled=!canManageField()",`modal.querySelector('[data-hand]').disabled=state.phase!=='command';
    recruit.disabled=state.phase!=='command'||!canManageField()`);
    s=one(s,'<span>능력</span>','<span>스탯</span>');
    const statStart=s.indexOf('  const num=n=>Number(n.toFixed(2));',s.indexOf('function infoContent(cp)'));
    const statEnd=s.indexOf('}\nfunction placeEliteInfo()',statStart);
    if(statStart<0||statEnd<statStart)throw Error('Stats anchor');
    s=s.slice(0,statStart)+stats+s.slice(statEnd);
    return one(s,"+s.description+'</p></div>';",`+s.description+'</p>'+
        (cp.battleLevel?'<p>스킬 '+(1+Math.floor((cp.battleLevel-1)/3))+'단계 · 위력 +'+(15*Math.floor((cp.battleLevel-1)/3))+'% · '+(cp.battleLevel===10?'최대 강화':'Lv.'+(4+3*Math.floor((cp.battleLevel-1)/3))+'에 강화')+'</p>':'')+'</div>';`);
  });
  await patch('territos/v16/world.js',s=>s.replaceAll('g.fillStyle=teamColors[u.side];g.fillRect(', "g.fillStyle=u.side?'#ff5361':'#50df79';g.fillRect("));
  await patch('beta-portal.css',s=>s+`
#app #elitePopover .statLine b{display:inline-flex;align-items:baseline;gap:.45em;white-space:nowrap;font-variant-numeric:tabular-nums}
#app #elitePopover .statLine em.buff{color:#79f69c}
#app #elitePopover .statLine em.debuff{color:#ff888b}
#app #modal.open.eliteDock [data-battle-level]{flex:none;font-size:11px;font-weight:700;letter-spacing:-.3px;color:#bdb6ff;font-variant-numeric:tabular-nums}
#app #modal.open.eliteDock button[data-energy-skill] .energyRemaining{--count-size:.32}
#app #modal.open.eliteDock button[data-energy="0"] .energyRemaining{--count-size:.28}
`);
  await patch('territos/v17/expedition.js',s=>one(s,"['자율 교전',",`['위치 복귀','액션이 끝나면 명령한 이동의 마지막 도착 칸으로 돌아갑니다. 이동 명령이 없으면 처음 자리를 유지합니다.'],
        ['전투 레벨','적 트루퍼나 엘리트를 격파할 때마다 전투 레벨이 1 오릅니다. 체력 아래 9칸을 채우면 10레벨입니다. 레벨당 공격력과 최대 체력이 3%씩 오르고 4·7·10레벨에 스킬이 강화됩니다. 재출격해도 유지되며 다음 전투에서 초기화됩니다.'],
        ['자율 교전',`).replace('왼쪽 빈 출격 슬롯을 누르고','커맨드 때만 엘리트 출격과 트루퍼 생산이 가능합니다. 왼쪽 빈 출격 슬롯을 누르고'));
  await patch('beta-portal.js',s=>one(s,'체력 아래 마나가 가득 차면 발동해요','스킬 원이 0%가 되면 조건에 따라 발동해요'));
}
