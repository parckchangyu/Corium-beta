import {readFile} from 'node:fs/promises';
export async function installRank(patch,one){
  const functions=await readFile(new URL('formation785.js',import.meta.url),'utf8');
  for(const file of ['campaign-study.js','territos/battle-v15.js'])await patch(file,s=>{
    s=one(s,'function makeCaptain(id,side,x,y){',functions+'\nfunction makeCaptain(id,side,x,y){');
    s=one(s,"skillId:chosen};","skillId:chosen};\n    rank785(u,state.ranks785?.[side]?.[id]??1);");
    s=one(s,'    leaveBody(target,source);','    credit785(source,target);\n    leaveBody(target,source);');
    s=one(s,'cp.motion=motionPlan(cp,exchanged.has(cp));','cp.motion=motionPlan(cp,exchanged.has(cp));\n    if(CoriumEnergy.enabled())cp.post785=tilePosition(cp);');
    s=one(s,'cp.x=next.x;cp.y=next.y;', 'cp.x=next.x;cp.y=next.y;\n    if(cp.post785)cp.post785=tilePosition(cp);');
    return one(s,'function commandStart(){','function commandStart(){regroup785();');
  });
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,"EnergyHUD.active()&&!inOrderBerth(u)?'자율':'미지정'", "EnergyHUD.active()?'':'미지정'");
    s=one(s,"commandDock(cp.name,CaptainHUD.identity(cp),actions);",`commandDock(cp.name,CaptainHUD.identity(cp),actions);
  if(cp.battleLevel){
    const title=$('modal').querySelector('.commandName strong');
    const name=document.createElement('span'),level=document.createElement('span');
    name.textContent=cp.name;
    level.dataset.battleLevel='';level.textContent='Lv. '+cp.battleLevel;
    title.replaceChildren(name,level);
  }`);
    s=one(s,"const hp=Math.ceil(cp.curhp)+' / '+cp.hp;",`const rank=m.querySelector('[data-battle-level]');
  if(rank&&rank.textContent!=='Lv. '+cp.battleLevel)rank.textContent='Lv. '+cp.battleLevel;
  const hp=Math.ceil(cp.curhp)+' / '+cp.hp;`);
    s=one(s,'return `<div class="statLine"><span>체력</span>', 'return (cp.battleLevel?`<div class="statLine"><span>전투 레벨</span><b>${cp.battleLevel} / 10</b></div>`:"")+`<div class="statLine"><span>체력</span>');
    return one(s,"+s.description+'</p></div>';",`+s.description+'</p>'+
        (cp.battleLevel?'<p>스킬 '+(1+Math.floor((cp.battleLevel-1)/3))+'단계 · 위력 +'+(15*Math.floor((cp.battleLevel-1)/3))+'% · '+(cp.battleLevel===10?'최대 강화':'Lv.'+(4+3*Math.floor((cp.battleLevel-1)/3))+'에 강화')+'</p>':'')+'</div>';`);
  });
  await patch('territos/v16/world.js',s=>s.replaceAll('g.fillStyle=teamColors[u.side];g.fillRect(', "g.fillStyle=u.side?'#ff5361':'#50df79';g.fillRect("));
  await patch('beta-portal.css',s=>s+`
#app #modal.open.eliteDock [data-health]::after{background:linear-gradient(90deg,#50df79 var(--vital),#30454c var(--vital))}
#app #modal.open.eliteDock.enemyDock [data-health]::after{background:linear-gradient(90deg,#ff5361 var(--vital),#30454c var(--vital))}
#app #modal.open.eliteDock .commandName:has([data-battle-level]){width:112px;max-width:clamp(86px,14vw,112px)}
#app #modal.open.eliteDock .commandName strong:has([data-battle-level]){display:flex;align-items:baseline;gap:4px}
#app #modal.open.eliteDock .commandName strong>span:first-child{overflow:hidden;text-overflow:ellipsis;min-width:0}
#app #modal.open.eliteDock [data-battle-level]{flex:none;font-size:10px;font-weight:600;letter-spacing:-.3px;color:#bdb6ff;font-variant-numeric:tabular-nums}
#app #modal.open.eliteDock button[data-energy-skill] .energyRemaining{--count-size:.32}
#app #modal.open.eliteDock button[data-energy="0"] .energyRemaining{--count-size:.28}
`);
  await patch('territos/v17/expedition.js',s=>one(s,"['자율 교전',",`['위치 복귀','액션이 끝나면 명령한 이동의 마지막 도착 칸으로 돌아갑니다. 이동 명령이 없으면 처음 자리를 유지합니다.'],
        ['전투 레벨','적 트루퍼나 엘리트를 격파할 때마다 전투 레벨이 1 오릅니다. 체력 아래 9칸을 채우면 10레벨입니다. 레벨당 공격력과 최대 체력이 3%씩 오르고 4·7·10레벨에 스킬이 강화됩니다. 재출격해도 유지되며 다음 전투에서 초기화됩니다.'],
        ['자율 교전',`));
  await patch('beta-portal.js',s=>one(s,'체력 아래 마나가 가득 차면 발동해요','스킬 원이 0%가 되면 조건에 따라 발동해요'));
}
