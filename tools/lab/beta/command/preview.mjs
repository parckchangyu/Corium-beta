// The demo sets up initial conditions only. FieldAbilities.request and
// FieldAbilities.flush then run the shipped simulation on the miniature board.
export function expandDemo(source,one){
  const setup=`      if(t==='crossfire'){
        ally=unit('U16',0,3,4);
        enemy.activeEffects={mark:{id:'FU01',strength:FieldAbilities.skillFor(ally,'FU01').power,until:4}};
      }
      if(t==='linkGuard')schedule(1,()=>strike(enemy,ally));
      if(t==='raid'){
        state.captains.splice(state.captains.indexOf(enemy),1);
        target=enemy=crew(1,3,5);enemy.mode='back';enemy.carry=60;
      }
      if(t==='strip')enemy.activeEffects={shield:{id:'C07',strength:35,until:5}};
      if(t==='bloom')ally.activeEffects={bind:{id:'C05',strength:0,until:5},mark:{id:'FU01',strength:.2,until:4}};
      if(t==='sap'){
        ally=unit('A04',0,2,4);ally.curhp=ally.hp*.42;
        const other=unit('A08',0,1,5);other.curhp=other.hp*.64;
      }
      if(t==='relay'){
        state.captains.splice(state.captains.indexOf(ally),1);
        target=ally=unit('M06',0,3,4);
      }
      if(t==='cleave'){
        ally=unit('M03',0,2,4);
        Succession.mark(ally,actor,0);Succession.enter(actor,0);
      }`;
  const receipt=`    if(metric?.casts){
      if(t==='crossfire')notes.push(ally.name+' 조준 · 표식 연계');
      if(t==='linkGuard')notes.push('두 기 결속 · 잔여 보호막 '+number(actor.activeEffects.shield.strength+ally.activeEffects.shield.strength));
      if(t==='raid')notes.push('남은 적 화물 '+number(enemy.carry));
      if(t==='strip')notes.push('보호막 탈취 '+number(actor.activeEffects?.shield?.strength||0));
      if(t==='bloom'&&!ally.activeEffects.bind&&!ally.activeEffects.mark)notes.push('속박 · 표식 해제');
      if(t==='sap')notes.push('총 회복 '+number(metric.healing));
      if(t==='relay')notes.push(ally.name+' 속도 '+ally.spd+' → '+FieldAbilities.stat(ally,'spd'));
      if(t==='cleave'&&state.royalMarks.some(m=>m.round===state.round+1))notes.push('다음 라운드 기동 기록');
    }`;
  source=one(source,"const activeTypes=new Set('standard","const activeTypes=new Set('crossfire linkGuard raid strip bloom sap relay cleave standard");
  source=one(source,"      if(t==='standard'){",setup+"\n      if(t==='standard'){");
  return one(source,"    const knight=t==='standard'",receipt+"\n    const knight=t==='standard'");
}
export function expandCatalog(source,one){
  source=one(source,'const powerLabel={oath:',"const powerLabel={raid:'화물 탈취',strip:'타격 및 탈취 상한',bloom:'회복',sap:'한 기당 회복',linkGuard:'한 기당 보호막',oath:");
  return one(source,"['boost','overdrive','cover','mark']","['boost','overdrive','cover','mark','raid']");
}
