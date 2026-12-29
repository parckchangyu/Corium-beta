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
    // The energy engine rejects direct skill orders and keeps C09 manual.
    return s;
  };
  const actives=s=>one(one(s,'caster:u.deployment,id:s.id,effect:s.effect,phase,at:', 'caster:u.deployment,tier785:Math.floor(((u.battleLevel||1)-1)/3),id:s.id,effect:s.effect,phase,at:'),'return {entries,chainHint',rules+'\n  return {archivedOrders,innate,candidates,entries,chainHint');
  const battle=s=>{

    s=one(s,'const seconds=controls[s.id]?.[1];','const seconds=s.stunSeconds||controls[s.id]?.[1];');
    s=one(s,'function target(u,s){',`function target(u,s){
    if(s.owner)return SeasonActives.candidates(u,s).find(v=>allowed(u,s,v)&&FieldAbilities.valid(u.side,u,v,s.id))||null;`);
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
  const revise=s=>s.replaceAll('자동 액티브','고유 스킬').replaceAll('자동 스킬','고유 스킬').replaceAll('고유 스킬를','고유 스킬을').replaceAll('에너지가 100이 되면 조건에 따라 스킬이 발동해요','에너지가 100이면 조건에 맞춰 발동해요').replaceAll('액션 전용 · 자동','액션 전용')
    .replaceAll('에너지 100에 자동 발동','에너지 100에 발동').replaceAll('에너지 100에서 조건에 맞는 대상을 찾아 자동으로 발동합니다.','에너지가 100이면 조건에 맞는 대상을 찾아 발동합니다.')
    .replaceAll('공통 또는 세력 전용 스킬을 하나씩 갖고 있어요','각자 다른 기술을 하나씩 갖고 있어요').replaceAll('에너지가 100이고 조건이 맞으면 스스로 사용해요','충전되면 조건에 맞는 대상을 찾아 발동해요')
    .replaceAll('개인 패시브는 보유한 엘리트에게만 있어요','일부 고유 스킬에는 상시 효과도 있어요');
  await patch('territos/v17/skill-catalog.js',s=>revise(s).replace("passive:['세력','병과','개인'],active:['공통','세력 전용']","passive:['세력','병과'],active:['공통','고유']")
    .replace('[s.id,s.name,s.english,s.extra]','[s.id,s.name,s.english,s.extra,s.description]')
    .replace('const info=traits[s.id]',"if(!holders.length)continue;\n        const info=traits[s.id]")
    .replace('function trigger(s){',"function trigger(s){if(s.owner)return '액션 중 에너지 100에서 발동';"));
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
    s=s.replace("bind:'이동 불가',flash:", "weaken:'공격력 '+percent+' 감소',bind:'이동 불가',flash:").replace("debuff:['mark','bind','flash']","debuff:['mark','bind','flash','weaken']");
    return one(s,'const id=eliteInfo.slice(7);',`const id=eliteInfo.slice(7);
    if(id==='P'+cp.id){
      const s=FieldAbilities.skillFor(cp,id);
      if(s)return '<div class="battleSkill"><div><b>'+s.name+'</b></div><p>'+s.description+'</p></div>';
    }`);
  });
  await patch('territos/v17/expedition.js',s=>revise(s).replace('엘리트를 공격할 수는 없지만 엘리트의 공격을 받습니다.','적 엘리트에게 피해를 받으면 인접한 공격자에게 한 번 반격합니다. 추격하지 않습니다.').replace('어떤 스킬이 자동으로 발동하나요?','고유 스킬은 어떻게 쓰나요?')
    .replace('일부 엘리트에게는 개인 패시브도 있습니다.','일부 고유 스킬에는 상시 효과도 있습니다.')
    .replace('엘리트마다 공통 또는 세력 전용 스킬을 하나씩 갖고 있습니다. 액션 중 에너지가 100이 되면 조건에 맞는 대상이나 위치를 찾아 자동으로 사용합니다.','엘리트마다 다른 기술이 있습니다. 액션 중 에너지가 100이 되면 조건에 맞춰 발동합니다. 조건에 맞는 대상이 없으면 충전이 유지됩니다.'));
  await patch('beta-portal.js',s=>revise(s).replace('자동　','고유　').replace('엘리트가 오면 호위가 필요해요','트루퍼도 반격해요').replace('적 엘리트에게 공격받으면 반격할 수 없어요','피해를 받으면 바로 옆의 적 엘리트에게 한 번 반격해요')
    .replace(/\{title:'유닛마다 다른 개인 패시브'.*/, "{title:'방패 전개',text:'존 머서는 협동과 수호 병과의 희생을 갖고 있어요. 고유 스킬로 뒤쪽 아군을 보호해요.'},")
    .replace('원의 숫자가 0%가 되면 충전 완료예요','체력 아래 마나가 가득 차면 발동해요')
    .replace('충전까지 6% 남았어요','고유 스킬을 살펴보세요')
    .replaceAll('C01','PU05').replace('강타를 눌러','철갑 분쇄를 눌러')
    .replace(/\{title:'강타 자동 발동'.*/,"{title:'철갑 분쇄 발동',text:'충전이 끝나면 가까운 적을 공격해 잠시 기절시켜요',play:true,enter:()=>showCaptain(a),focus:'[data-energy-skill]',hold:true,follow:.3,"));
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
