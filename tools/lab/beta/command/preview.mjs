// The demo sets up initial conditions only. FieldAbilities.request and
// FieldAbilities.flush then run the shipped simulation on the miniature board.
export function expandDemo(source,one){
  const setup=`      if(t==='crossfire'){
        ally=unit('U16',0,3,4);
        enemy.activeEffects={mark:{id:'FU01',strength:FieldAbilities.skillFor(ally,'FU01').power,until:4}};
      }
      if(t==='rescue'){
        ally.y=3;enemy.y=3;
        ally.activeEffects={bind:{id:'C05',strength:0,until:4}};
        schedule(1,()=>strike(enemy,ally));
      }
      if(t==='heist'){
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
      if(t==='rescue'&&ally.y===4&&!ally.activeEffects.bind)return metric.absorbed?'보호막 흡수 '+number(metric.absorbed):'속박 해제 · 1칸 구조 · 보호막';
      if(t==='heist'&&actor.x===1)return '코리움 +'+number(state.plundered[0])+' · 1칸 후퇴';
      if(t==='strip')notes.push('보호막 탈취 '+number(actor.activeEffects?.shield?.strength||0));
      if(t==='bloom'&&!ally.activeEffects.bind&&!ally.activeEffects.mark)return '속박·표식 해제 · 회복 '+number(metric.healing);
      if(t==='sap')return '총 회복 '+number(metric.healing);
      if(t==='relay')notes.push(ally.name+' 속도 '+ally.spd+' → '+FieldAbilities.stat(ally,'spd'));
      if(t==='cleave'&&state.royalMarks.some(m=>m.round===state.round+1))notes.push('다음 라운드 기동 기록');
    }`;
  source=one(source,"const activeTypes=new Set('standard","const activeTypes=new Set('crossfire rescue heist strip bloom sap relay cleave standard");
  source=one(source,"      if(t==='standard'){",setup+"\n      if(t==='standard'){");
  source=one(source,"if(metric?.moves)notes.push('위치 이동 '+metric.moves+'기');",
    "if(metric?.moves&&!['evade','backstep'].includes(t))notes.push(t==='swap'?'위치 교환':'이동 '+metric.moves+'기');");
  return one(source,"    const knight=t==='standard'",receipt+"\n    const knight=t==='standard'");
}
export function expandCatalog(source,one){
  source=one(source,'const powerLabel={oath:',"const powerLabel={heist:'엘리트 사격',strip:'타격 및 탈취 상한',bloom:'회복',sap:'한 기당 회복',rescue:'구조 보호막',oath:");
  return one(source,'const conditions={',`const conditions={rescue:'2~3칸 떨어진 다른 아군 엘리트를 당깁니다. 도착할 칸에 유닛이나 장애물이 있으면 사용할 수 없습니다',
    heist:'속박이나 제압 중에는 이탈할 수 없습니다. 뒤로 물러날 한 칸이 비어 있어야 하며 정박 칸으로 물러날 수 없습니다',`);
}
