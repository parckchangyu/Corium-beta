import {readFile} from 'node:fs/promises';
const read=f=>readFile(new URL(f,import.meta.url),'utf8');
export async function install784(patch,one){
  const rules=await read('roster.js')+'\n'+await read('rules.js');
  const abilities=s=>{
    s=s.replace('...(u.personalPassives||[])','').replace(/    for\(const id of (u|source|target)\.personalPassives.*\n/g,'')
      .replace(/      if\(ally.personalPassives.*\n/g,'');
    s=one(s,'const boost=name===',`if(name==='atk'){
      const bonus=SeasonActives.innate(u),loss=SeasonActives.current(u,'weaken')?.strength||0;
      if(bonus&&sources)sources.push({id:u.skillId,delta:n*bonus});
      n*=(1+bonus)*(1-loss);
    }
    const boost=name===`);
    s=one(s,'amount*(target.healingReceived??1)',"amount*(target.skillId==='PA17'?1.25:1)*(target.healingReceived??1)");
    return one(s,'function playerSkill(side,u,target,id){',`function playerSkill(side,u,target,id){
    if(id&&id==='P'+u?.id){
      if(side!==u.side||state.phase!=='action'||!CoriumEnergy.enabled()||id!==CoriumEnergy.skill(u))return false;
      if(state.matchMode==='friend'&&typeof FriendField!=='undefined')return side===0&&FriendField.skill(u,null,id);
      return CoriumEnergy.attempt(u);
    }`);
  };
  const actives=s=>one(s,'return {entries,chainHint',rules+'\n  return {archivedOrders,innate,candidates,entries,chainHint');
  const battle=s=>{

    s=one(s,'const seconds=controls[s.id]?.[1];','const seconds=s.stunSeconds||controls[s.id]?.[1];');
    s=one(s,'function target(u,s){',`function target(u,s){
    if(s.owner)return SeasonActives.candidates(u,s).find(v=>FieldAbilities.valid(u.side,u,v,s.id))||null;`);
    s=one(s,'if(!t||!s)return false;','if(!t||!s)return false;\n    if(s.owner)return true;');
    s=one(s,'      attempt(u);',"      if(state.matchMode!=='friend'&&state.skillSides?.includes(u.side))attempt(u);");
    s=one(s,'role:base.role,rng:base.rng','personalPassives:[],activeSkills:base.activeSkills.slice(),skillId:base.skillId,role:base.role,rng:base.rng');
    s=one(s,'source.eliteKills=(source.eliteKills||0)+1;',`{
      source.eliteKills=(source.eliteKills||0)+1;
      if(source.skillId==='PM12')CoriumEnergy.gain(source,25);
      if(source.skillId==='PB06'&&source.eliteKills<=5)
        source.feedback={at:state.elapsed,text:'공격력 +'+source.eliteKills*6+'%',color:'#ffbe6e'};
    }`);
    return s;
  };
  await patch('territos/factions/abilities.js',abilities);
  await patch('territos/factions/actives.js',actives);
  await patch('territos/battle-v15.js',battle);
  await patch('campaign-study.js',s=>battle(actives(abilities(s))));
  const revise=s=>s.replaceAll('자동 액티브','고유 스킬').replaceAll('자동 스킬','고유 스킬').replaceAll('고유 스킬를','고유 스킬을').replaceAll('에너지가 100이 되면 조건에 따라 스킬이 발동해요','에너지가 100이 되면 직접 눌러 사용해요').replaceAll('액션 전용 · 자동','액션 전용 · 수동')
    .replaceAll('에너지 100에 자동 발동','액션 중 100에 직접 사용').replaceAll('에너지 100에서 조건에 맞는 대상을 찾아 자동으로 발동합니다.','에너지가 100이면 스킬을 눌러 사용합니다.')
    .replaceAll('공통 또는 세력 전용 스킬을 하나씩 갖고 있어요','각자 다른 기술을 하나씩 갖고 있어요').replaceAll('에너지가 100이고 조건이 맞으면 스스로 사용해요','에너지가 100이면 액션 중 스킬을 눌러요')
    .replaceAll('개인 패시브는 보유한 엘리트에게만 있어요','일부 고유 스킬에는 상시 효과도 있어요');
  await patch('territos/v17/skill-catalog.js',s=>revise(s).replace("passive:['세력','병과','개인'],active:['공통','세력 전용']","passive:['세력','병과'],active:['공통','고유']")
    .replace('[s.id,s.name,s.english,s.extra]','[s.id,s.name,s.english,s.extra,s.description]')
    .replace('const info=traits[s.id]',"if(!holders.length)continue;\n        const info=traits[s.id]")
    .replace('function trigger(s){',"function trigger(s){if(s.owner)return '액션 중 에너지 100에서 직접 사용';"));
  await patch('territos/v17/skill-book.js',s=>revise(s).replace("'고유 스킬'):'패시브'","'고유'):'패시브'").replace(' · 자동 ${',' · 고유 ${'));
  await patch('territos/v17/skill-demo.js',s=>one(s,'if(skill&&FieldAbilities.isAutomatic(spec.id)){',`if(skill?.owner){
      if(skill.shape==='rim')enemy.x=4;
      if(skill.shape==='convoy')crew(0,3,4);
      actor.curhp=Math.min(actor.curhp,actor.hp*.8);
      target=SeasonActives.candidates(actor,skill)[0];
      attempted=!!target&&FieldAbilities.request(0,actor,target,spec.id);return;
    }
    if(skill&&FieldAbilities.isAutomatic(spec.id)){`));
  await patch('territos/v17/tactics.js',s=>{
    s=s.replace("bind:'이동 불가',flash:", "weaken:'공격력 '+percent+' 감소',bind:'이동 불가',flash:").replace("debuff:['mark','bind','flash']","debuff:['mark','bind','flash','weaken']").replace("?'준비':'자동'","?'준비':'충전 중'").replace(/const note=auto\?.*:status&&commandSkillState/,"const note=auto?(live&&state.phase==='action'?EnergyHUD.condition(u):'액션 중 직접 사용'):status&&commandSkillState")
      .replace('100이 되면 조건을 만족할 때 자동 발동','100이 되면 스킬을 눌러 사용')
      .replace("button.onclick=()=>eliteInfo===kind?closeEliteInfo():openEliteInfo(kind,button);",`button.onclick=()=>{
    const id=button.dataset.energySkill,u=selection;
    if(id&&u&&u.side===0&&state.phase==='action'&&CoriumEnergy.value(u)>=100){
      closeEliteInfo();
      if(!FieldAbilities.playerSkill(0,u,null,id))toast(CoriumEnergy.stunned(u)?'기절 중':CoriumEnergy.casting(u)?'시전 중':'지금은 사용할 수 없어요');
      else EnergyHUD.sync(u,$('modal'));
      return;
    }
    return eliteInfo===kind?closeEliteInfo():openEliteInfo(kind,button);
  };`);
    return one(s,'const remaining=100-n;',`if(n===100&&!u.side&&state.phase==='action'){
      card.removeAttribute('data-ring');
      card.querySelector('em').textContent='';
      card.setAttribute('aria-label',card.querySelector('span').textContent+' · '+tag);
      card.setAttribute('aria-description','눌러서 사용');return;
    }
    const remaining=100-n;`).replace('card.dataset.conditionState===tag','card.dataset.conditionState===tag&&card.dataset.phase===state.phase').replace('card.dataset.conditionState=tag;','card.dataset.conditionState=tag;card.dataset.phase=state.phase;');
  });
  await patch('territos/v17/expedition.js',s=>revise(s).replace('어떤 스킬이 자동으로 발동하나요?','고유 스킬은 어떻게 쓰나요?')
    .replace('일부 엘리트에게는 개인 패시브도 있습니다.','일부 고유 스킬에는 상시 효과도 있습니다.')
    .replace('엘리트마다 공통 또는 세력 전용 스킬을 하나씩 갖고 있습니다. 액션 중 에너지가 100이 되면 조건에 맞는 대상이나 위치를 찾아 자동으로 사용합니다.','엘리트마다 다른 기술이 있습니다. 액션 중 에너지가 100이 되면 스킬을 누르세요. 조건에 맞는 대상이 없으면 충전이 유지됩니다.'));
  await patch('beta-portal.js',s=>revise(s).replace('자동　','고유　')
    .replace("if(FieldAbilities.isAutomatic(id))return !retarget","if(FieldAbilities.isAutomatic(id)||id==='P'+u.id)return !retarget")
    .replace(/\{title:'유닛마다 다른 개인 패시브'.*/, "{title:'방패 전개',text:'존 머서는 협동과 수호 병과의 희생을 갖고 있어요. 고유 스킬로 뒤쪽 아군을 보호해요.'},")
    .replaceAll('C01','PU05').replace('강타를 눌러','철갑 분쇄를 눌러')
    .replace(/\{title:'강타 자동 발동'.*/,"{title:'철갑 분쇄를 누르세요',text:'충전이 끝나면 직접 눌러 적을 기절시키세요',play:true,enter:()=>showCaptain(a),focus:'[data-energy-skill]',hold:true,follow:.3,"));
  const themes=await read('formations.js'),icons=await read('icons.js'),fx=await read('fx.js');
  await patch('territos/v17/shell.js',s=>one(revise(s)
    .replace(/  const pairings=\{[\s\S]*?\n  \};/,`  const pairings={
    union:[['PU01','PU08'],['PU09','PU10'],['PU05','돌격'],['PU05','PU10']],
    black_comet:[['PB02','PB06'],['PB13','PB10'],['PB16','PB06'],['PB05','PB10']],
    astra:[['PA10','PA16'],['PA17','PA18'],['PA13','PA10'],['PA17','수호']],
    monarch:[['PM05','PM19'],['PM16','PM12'],['PM15','PM08'],['PM05','PM02']]
  };`)
    .replace(/(const FormationTactics=\(\(\)=>\{\n)[\s\S]*?(?=  const skills=u=>)/,(_,start)=>start+themes)
    .replace(/  const followUps=\{[^\n]+/, "  const followUps={'PU09/PU10':'표식 사격','PB13/PB10':'근접 산탄','PA17/PA18':'정화 후 보호','PM05/PM19':'돌파 후 수리'};")
    .replace("['C03','SA02','FM02','FM05'].some(k=>fits(u,k))","skills(u).some(s=>s.actions?.some(a=>['dash','retreat','join'].includes(a)))")
    .replace("['C04','C05','FU05','FA02','FA05','FB01'].some(k=>fits(u,k))","skills(u).some(s=>s.actions?.some(a=>/^(bind|push|pull|k[0-9])/.test(a)))")
    .replace("['SM01','FU04','FU02','FA03','FA04','FA01','SU02'].some(k=>fits(u,k))","skills(u).some(s=>s.actions?.some(a=>/^[scr][0-9]/.test(a)))")
    .replace("s.faction?'세력 전용':'공통'","s.owner?'고유':'공통'"),'function icon(key){',icons+'\nfunction icon(key){'));
  await patch('assets/three/skill-art.js',s=>one(s,' const end=c.arrival?',fx+'\n const end=c.arrival?'));
}
