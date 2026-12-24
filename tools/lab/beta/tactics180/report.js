// A view over the finished match. Ignore unobserved support actions, reserve
// slots, overkill and raw incoming damage. Keep the squad order intact.
const BattleMerit=(()=>{
  const n=value=>Math.round(value).toLocaleString('ko-KR');
  function select(match,team){
    let best=null;
    for(const row of team.roster){
      if(!row.count)continue;
      const healed=globalThis.CoriumFieldUX?.healed?.(match,team.side,row.id)||0;
      const metrics=[['준 피해',row.dealt],['막은 피해',row.blocked],['아군 회복',healed]];
      const total=metrics.reduce((sum,[,amount])=>sum+amount,0);
      if(total<=0||best&&(best.total>total||best.total===total&&best.kills>=row.kills))continue;
      const [label,value]=metrics.sort((a,b)=>b[1]-a[1])[0];
      best={id:row.id,total,kills:row.kills,label,value};
    }
    return best;
  }
  function banner(match,team){
    const best=select(match,team);
    if(!best)return '';
    return '<div class="meritBanner" title="준 피해와 막은 피해, 기록된 아군 회복의 합산 1위">'+
      '<strong>MVP</strong><img alt="" src="'+PortraitArt.url(best.id)+'"><b>'+unitById(best.id).name+'</b>'+
      '<span>'+best.label+' '+(best.value<.5?'1 미만':n(best.value))+'</span></div>';
  }
  function note(match,report){
    const [home,away]=report.sides;
    if(match.endReason==='both-carriers-lost')return '동시 격침 · 선체 공격 전에 적의 기지 진입을 막아 보세요';
    if(match.endReason==='carrier-destroyed'){
      if(report.win)return '적 캐리어 격침 · 아군 선체 체력 '+n(home.hull);
      return '아군 선체 파괴 · 정박지 앞에서 경계로 적의 진입을 막아 보세요';
    }
    if(report.tie)return '양측 코리움 '+n(home.ore)+' 동률 · 마지막 수송을 호위해 보세요';
    const gap=n(Math.abs(away.ore-home.ore));
    const winner=report.win?home:away,loser=report.win?away:home;
    const amount=(key,side)=>match[key]?.[side]||0;
    const destroyed=side=>match.commanders?.[side]?.destroyed||0;
    const deposited=amount('deposits',winner.side)-amount('deposits',loser.side);
    const center=winner.rich-loser.rich;
    // Report the largest measured disadvantage. Central deliveries are
    // included in total income and never count as a second loss.
    const factors=[
      [loser.spent-winner.spent,'지출','많음','적음','후반에는 추가 출격 비용을 아껴 보세요'],
      [deposited,'입고','부족','우세',center>0&&center>=deposited/2?
        '중앙 광산에서 돌아오는 트루퍼를 호위하세요':'광산 경로를 켜고 귀환로에 경계를 세우세요'],
      [amount('plundered',winner.side)-amount('plundered',loser.side),'약탈 수입','부족','우세','짐을 실은 트루퍼 곁에서 경계하세요'],
      [destroyed(winner.side)-destroyed(loser.side),'필살기 손실','많음','적음','필살기가 열리는 11라운드 전에 적 캡틴을 집중 공격하세요']
    ];
    const [value,label,comparison,advantage,action]=factors.sort((a,b)=>b[0]-a[0])[0];
    if(report.win)return '코리움 '+gap+' 우세'+(value>0?' · '+label+' '+n(value)+' '+advantage:'');
    const difference=value>0?label+' '+n(value)+' '+comparison+'\n'+action:'마지막 수송을 호위해 보세요';
    return '코리움 '+gap+' 열세 · '+difference;
  }
  return {select,banner,note};
})();
