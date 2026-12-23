// A single order is resolved by the field engine. These unscored examples
// neither change the 19 course IDs nor enter the campaign settlement path.
globalThis.DockTrials=function(h){
  let hero,front,rear,hull,damage,base,order;
  const trials=[new Map(),new Map()];
  function outcome(i,amount){
    trials[i].set(order,amount);
    damage=amount;
  }
  function compare(i){
    return '<dl class="oneResults" aria-label="'+(i?'표적 피해':'선체 피해')+'">'+
      Array.from(trials[i],([name,value])=>'<div class="'+(order===name?'recent':'')+'"><dt>'+name+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
  }
  function open(first){
    h.start({funds:300,deck:[first,'U04','U06','U10',first==='U01'?'U09':'U01'],enemyDeck:['B01','B06','B12','B19','B20']});
    state.troops=[];order='';
  }
  function defense(){
    open('U01');
    hero=h.spawn('U01',4,6);
    front=h.spawn('B06',4,7,1);
    hull=state.carrierHP[0];
    state.ready[1]=false;
    if(!planHullAttack(front))throw Error('Trial requires an occupied berth');
    state.ready[1]=true;
  }
  function sight(){
    open('U09');
    hero=h.spawn('U09',6,5);
    front=h.spawn('B01',6,3,1);
    rear=h.spawn('B19',6,2,1);
    base=rear.curhp;
  }
  function depart(){
    if(!canPlanCarrier()||state.site.includes(1))return false;
    state.events.push({type:'carrier',side:0,site:1});
    reviewBerthOrders(hero);
    return true;
  }
  const choose=(label,fn)=>[label,()=>{
    if(!fn()){h.note('명령을 내릴 수 없어요\n다시 시작해 주세요');return false}
    order=label;
  }];
  const replay=index=>['다른 수 보기',()=>{h.goto(index);return false}];
  const play=text=>({title:()=>order+' · 실행 중',text,left:true,play:true,
    enter(){hidePanels();phaseAction()},
    done:()=>state.round>1||state.winner!==null||state.elapsed>=7});
  const guard=choose('경계',()=>planGuard(hero));
  const loss=(before,after)=>Math.max(0,Math.round((before-after)*10)/10);
  return {D1:[
    {title:'01　정박지 침투',enter:defense,
      text:'적이 이미 정박 칸에 들어와 캐리어를 노려요\n선체 피해 없이 넘길 한 수는?',
      tiles:[{x:4,y:7,label:'침투',aboveUnit:true}],
      choices:[guard,choose('적 공격',()=>planAttack(hero,front,front)),choose('캐리어 이동',depart)]},
    play('명령이 끝날 때까지 선체를 지켜보세요'),
    {wide:true,enter(){BattleCinema.finish();outcome(0,loss(hull,state.carrierHP[0]))},html:()=>compare(0),
      title:()=>damage?'선체 피해 '+damage:'선체 방어 성공 · 피해 0',
      text:()=>damage?'적은 이미 공격 위치에 있었어요\n캐리어를 옆 정박지로 옮기면 기존 위치를 노린 공격이 끊겨요':
        '새 정박지에는 적이 없어요\n다음 명령을 내릴 때는 바뀐 출격 위치도 확인하세요',
      choices:[replay(0),['다음 문제　›',()=>true]]},
    {title:'02　엄폐물 너머',enter:sight,left:true,
      text:'클라라 앞에 장애물과 적이 있어요\n세 칸 뒤의 표적만 맞힐 한 수는?',
      tiles:[{x:6,y:2,label:'표적',aboveUnit:true},{x:6,y:4}],
      choices:[choose('앞줄 공격',()=>planAttack(hero,front,front)),choose('표적 조준',()=>planAttack(hero,rear,rear)),guard]},
    play('첫 탄이 누구에게 닿는지 확인하세요'),
    {wide:true,enter(){BattleCinema.finish();outcome(1,loss(base,rear.curhp))},html:()=>compare(1),
      title:()=>damage?'표적 명중 · 피해 '+damage:'표적 피해 없음',
      text:()=>damage?'저격 패시브 ‘무시’로 앞줄을 넘겼어요\n상하좌우 세 칸까지 원하는 적을 직접 지정하세요':
        '저격은 직선상 장애물과 다른 유닛을 무시해요\n앞줄 대신 세 칸 뒤의 적을 직접 조준해 보세요',
      choices:[replay(3),['훈련 목록',()=>{h.exit();return false}]]}
  ]};
};
