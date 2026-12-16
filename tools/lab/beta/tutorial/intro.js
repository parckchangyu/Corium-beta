globalThis.IntroTraining=function(h){
  let inspected,initialOrbit,leader,balance;
  const ore='#score0 .oreRead';
  const start=()=>h.start({sites:[0,2],funds:300});
  function carrier(side,title,text){
    return {
      title,text,left:side===1,focus:'#stage',enter:()=>hidePanels(),
      tiles(){
        // The hull is offshore. A berth marker would point to a trooper.
        const {wx,wy}=TerritosWorld.pose(viewEnv(),side);
        return [{x:wx-.5,y:wy-.5,label:side?'적 캐리어':'아군 캐리어',
          click:()=>side?inspectEnemyCarrier():showCarrier()}];
      },
      done:()=>popup===(side?'enemyCarrier':'carrier')
    };
  }
  function findMine(indices,title,text){
    return {
      title,text,left:indices.includes(1),checkpoint:true,restore:start,
      enter(){hidePanels();inspected=false},
      tiles:()=>indices.map(i=>{
        const [x,y]=state.mines[i];
        return {x,y,label:(i+1)+'번',click(){inspected=true}};
      }),
      done:()=>inspected
    };
  }
  const faces=indices=>()=>indices.flatMap(i=>state.mineFaces[i].map(p=>({...p,label:(i+1)+'번'})));
  const landing=[
    {checkpoint:true,wide:true,title:'테리토스에 착륙했어요',enter:start,
      text:'지휘관님, 해안에 무사히 도착했어요\n이 행성에 묻힌 코리움을 차지하려고 네 세력이 모였어요',next:'전장 둘러보기'},
    carrier(0,'아군 캐리어를 눌러 보세요','우리를 여기까지 데려온 함선이에요\n아군 표시나 함선을 눌러 보세요'),
    {title:'이곳이 아군의 기지예요',text:'캐리어에서 병력을 내보내고\n광산에서 가져온 코리움을 보관해요',focus:'#modal .commandName',next:'상대 확인하기'},
    carrier(1,'적 캐리어를 찾아보세요','건너편에 적도 도착했어요\n적 캐리어를 누르면 어떤 정보가 보일까요?'),
    {title:'적의 강화 현황이에요',text:'적이 전투와 채굴에 얼마나 투자했는지\n언제든 이렇게 확인할 수 있어요',left:true,focus:'#modal .enemyLevel',next:'광산 찾기'},
    findMine([0],'가운데 1번 광산을 누르세요','보랏빛 결정이 코리움이에요\n전장 가운데에 가장 큰 광산이 있어요'),
    findMine([1,2],'작은 광산도 찾아보세요','2번과 3번은 소형 광산이에요\n둘 중 한 곳을 눌러 보세요'),
    {title:'전장은 가로 8칸, 세로 8칸이에요',text:'바닥의 선을 따라 한 칸씩 세어 보세요\n병력이 움직일 거리도 이 칸으로 재요',next:'시점 돌리기'},
    {checkpoint:true,restore:start,title:'다른 각도에서 볼까요?',focus:'#stage',
      text:'전장에 두 손가락을 대고 비튼 뒤 떼세요\n아래 회전 버튼을 눌러도 돼요',
      enter(){initialOrbit=cam.orbit||0},
      done:()=>Math.abs((cam.orbit||0)-initialOrbit)>.12&&!globalThis.CoriumFieldBusy?.(),
      choices:[['90° 회전',()=>{cam.orbit=(initialOrbit+1)%4}]]},
    {checkpoint:true,restore:start,title:'코리움 3,500을 먼저 모으세요',text:'지금 가진 코리움이 3,500에 도달하면 이겨요\n병력이나 강화에 쓴 만큼은 보유량에서 빠져요',
      enter:()=>hidePanels(),focus:ore,next:'다른 승리 방법'},
    {title:'적 캐리어를 격침해도 이겨요',text:'적 캐리어의 내구도 800을 모두 깎으면 승리해요\n우리 캐리어가 먼저 파괴되면 패배해요',
      focus:'#score1 .hullRead,#score0 .hullRead'}
  ];

  function sendTeam(){
    start();leader=activeTroops(0).find(t=>t.foreman);balance=state.corium[0];
  }
  const mining=[
    {checkpoint:true,title:'트루퍼가 출발을 기다려요',
      text:'처음에는 대장 1기와 일반 트루퍼 2기가 있어요\n이들이 알아서 코리움을 캐고 운반해요',
      enter:sendTeam,
      tiles:()=>[{x:leader.x,y:leader.y,label:'대장'}],next:'채굴 칸 보기'},
    {title:'1번 광산에는 채굴 칸이 2개예요',tiles:faces([0]),
      text:'바닥에 광산 번호가 적힌 곳이 채굴 칸이에요\n대형 광산에서는 한 기가 한 번에 코리움 20을 실어요',next:'소형 광산 보기'},
    {title:'2번과 3번은 한 칸씩이에요',tiles:faces([1,2]),
      text:'소형 광산에서는 한 기가 한 번에 10을 실어요\n지금은 아군 기지에서 3번 광산이 가장 가까워요',next:'대장 따라가기'},
    {checkpoint:true,restore:sendTeam,title:'3번 광산으로 이동 중이에요',text:'가까운 소형 광산으로 가는 경로가 이미 켜져 있어요\n트루퍼가 채굴 칸에 도착하는 걸 지켜보세요',
      play:true,done:()=>leader.mode==='mining'},
    {title:'대장이 채굴을 시작했어요',text:'조금만 기다려 보세요\n코리움을 다 캐면 짐을 싣고 스스로 돌아와요',
      play:true,done:()=>leader.mode==='back'&&leader.carry>0},
    {title:'코리움 10을 실었어요',text:'아직 캐리어에 도착하기 전이에요\n지금 아군의 보유량은 얼마일까요?',focus:ore,
      choices:[['300',()=>{}],['310',()=>{h.note('운반 중인 짐은 아직 보유량에 들어가지 않아요');return false}]]},
    {title:'이제 캐리어로 돌아가요',text:'아군 보유량은 그대로 300이에요\n대장이 짐을 내려놓을 때 숫자가 어떻게 바뀌는지 보세요',
      focus:ore,play:true,done:()=>leader.unloadedAt!=null&&state.corium[0]>balance},
    {title:'첫 입고로 310이 됐어요',text:'대장이 가져온 10이 보유량에 더해졌어요\n다른 두 기도 돌아오는 대로 한 번씩 입고해요',focus:ore,next:'채굴 경로 바꾸기'},
    {...carrier(0,'아군 캐리어를 누르세요','이제 가운데 대형 광산에도 트루퍼를 보내 볼게요'),
      checkpoint:true,restore(){
        sendTeam();
        // Recreate the first delivery with the same fixed-step mining clock.
        for(let i=0;i<1200&&leader.unloadedAt==null;i++)tick(BATTLE_STEP);
      }},
    {title:'1번 경로를 켜세요',text:'운용 탭에서 광산 번호 1을 누르세요\n기존 3번 경로도 함께 유지돼요',
      focus:'[data-mine="0"]',done:()=>state.mineSelection[0][0]},
    {title:'두 광산으로 나뉘었어요',text:'번호 아래를 보세요\n1번에 1기, 3번에 2기가 배정됐어요\n이제 1번을 한 번 더 눌러 경로를 끄세요',
      focus:'[data-mine="0"]',done:()=>!state.mineSelection[0][0]},
    {title:'3번에 다시 3기를 배정했어요',text:'경로를 바꾸면 채굴 중인 아군 모두 처음부터 다시 캐요\n이미 실은 짐은 그대로 가져와요',
      focus:'#mineRouteHint',next:'혼잡할 때는?'},
    {title:'한 칸에 몇 기가 일하나요?',enter:()=>hidePanels(),tiles:faces([2]),
      text:'지금처럼 3기까지는 괜찮아요\n같은 칸에서 아군 4기 이상이 함께 캐면 느려져요\n그때는 다른 경로도 열어 나눠 보내세요'}
  ];
  return {'01':landing,'02':mining};
};
