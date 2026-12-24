// A disposable tactical exercise. All three answers run the real combat / ore clock.
globalThis.FirstConvoy=function(h){
  let worker,hero,foe,choice,won;
  const lane={x:4,y:5};
  function reset(){
    choice='';won=false;
    h.start({funds:[CFG.goal-20,CFG.goal-100],deck:['U01','U04','U06','U10','U17'],enemyDeck:['B01','B06','B12','B19','B20']});
    $('fieldName').textContent='마지막 수송';
    state.upgrades[0][2]=1;
    worker=activeTroops(0).find(t=>!t.foreman);
    Object.assign(worker,{x:4,y:6,ix:4,iy:6,face:null,mode:'back',carry:coriumMineYield(0),cargoOrigin:0,move:0,hp:6});
    state.troops=[worker];
    hero=h.spawn('U01',3,5);foe=h.spawn('B01',4,4,1);
    foe.curhp=foe.displayhp=1;
    state.ready[1]=false;
    planMove(foe,lane);planAttack(foe,worker,worker);
    state.ready[1]=true;
  }
  const escort=()=>{choice='경계';return planGuard(hero)};
  const predict=()=>{choice='예측 공격';return planAttack(hero,lane)};
  const pass=()=>{choice='대기'};
  function select(){h.goto(1)}
  const cargo=()=>({x:worker.x,y:worker.y,aboveUnit:true,label:'운송 중 +20'});
  return {'00':[
    {title:'마지막 수송',enter:reset,text:'승리까지 20이 부족해요\n운반대를 지킬 수호병을 눌러 주세요',
      tiles:()=>[cargo(),{x:3,y:5,label:'수호병 선택',aboveUnit:true,click:select}],done:()=>false},
    {title:'길목을 지켜라',text:'적이 표시된 칸으로 접근해요\n주변 8칸을 경계하거나 진입할 칸을 미리 공격하세요',
      tiles:[{...lane,label:'적 진입'}],choices:[['대기',pass],['경계',escort],['예측 공격',predict]]},
    {title:()=>choice+' 명령',text:()=>choice==='경계'?'적이 주변 8칸에 들어오면 반격해요':
        choice==='예측 공격'?'지금은 빈칸이지만 적이 들어오는 순간을 노려요':'수호병이 움직이지 않아요\n운반대가 위험해질 수 있어요',
      tiles:()=>choice==='경계'?guardPreview(hero):choice==='예측 공격'?[lane]:[],
      choices:[['변경',()=>{h.goto(0);return false}],['준비 완료',()=>true]]},
    {title:'동시 행동',text:'트루퍼가 캐리어까지 갈 수 있을까요?',play:true,
      enter(){hidePanels();phaseAction()},done:()=>state.winner!==null||worker.hp<=0||state.elapsed>=9},
    {title:()=>won?`마지막 수송 +20　${(CFG.goal-20).toLocaleString('ko-KR')} → ${CFG.goal.toLocaleString('ko-KR')}`:'수송이 끊겼어요',wide:true,
      enter(){won=state.winner===0;BattleCinema.finish()},
      text:()=>won?(choice==='경계'?'경계로 길목의 적을 막았어요':'예측 적중으로 적을 먼저 쓰러뜨렸어요')+'\n광석이 캐리어에 입고돼 승리했어요':
        '짐을 실은 트루퍼가 길목에서 쓰러졌어요\n경계나 예측 공격으로 호위해 보세요',
      choices:[['다시 지휘',()=>{h.goto(0);return false}],['체험 종료',()=>{h.exit();return false}]]}
  ]};
};
