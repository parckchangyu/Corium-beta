// Keep the battlefield and its orders real. Only the opposing plans are scripted.
globalThis.TacticsTraining=function(h){
  let hero,first,second,last;
  const rear={x:4,y:3},side={x:5,y:3},gate={x:4,y:4},right={x:5,y:4},left={x:3,y:5};
  const mark=(p,label,click)=>({x:p.x,y:p.y,label,click});
  function field(id='U10'){
    h.start();
    state.troops=[];
    hero=h.spawn(id,4,5);
  }
  function enemy(id,p,destination,hp){
    const u=h.spawn(id,p.x,p.y,1);
    if(hp!=null)u.curhp=u.displayhp=hp;
    if(destination){
      state.ready[1]=false;
      planMove(u,destination);
      state.ready[1]=true;
    }
    return u;
  }
  const mode=(id,title,text)=>({title,text,focus:'[data-mode="'+id+'"]',done:()=>hero.mode===id});
  const attack=(p,label)=>mark(p,label,()=>{
    if(planAttack(hero,p))finishTargeting(hero);
  });
  const reserved=()=>hero.order?.kind==='attack';
  const play=(title,text,done)=>({title,text,play:true,hold:true,
    enter(){hidePanels();if(state.phase==='command')phaseAction()},done});
  const closeUp=(title,text,done)=>({...play(title,text,done),speed:.2,follow:.35});
  const watch=(seconds=1.1)=>play('공격 판정을 살펴보세요','적의 위치와 피해 표시를 확인하세요',
    ()=>state.time>=seconds||state.phase!=='action');
  const ready=()=>({title:'준비 완료를 누르세요',text:'이제 두 진영이 동시에 행동해요',
    enter(){hidePanels()},focus:'#readyBtn',done:()=>state.ready[0]||state.phase==='action'});

  const shots=[
    {checkpoint:true,title:'통뼈가 움직여요',text:'마테오가 통뼈의 현재 칸을 노려요\n첫 타격 뒤 통뼈가 옆으로 빠져요',
      enter(){field();enemy('B01',rear,right);planAttack(hero,rear)},
      tiles:[mark(rear,'공격'),mark(right,'도착')],next:'공격 보기'},
    watch(),
    {title:'스침 · 50%',text:'통뼈가 움직여도 마테오의 사거리 안에 보여요\n처음 노린 적이 몇 칸을 이동했든 남은 공격은 절반의 피해를 줘요',next:'근접 공격 보기'},
    {checkpoint:true,title:'이번에는 근접 공격이에요',text:'존 머서의 사거리는 한 칸이에요\n바로 앞의 통뼈가 한 칸 물러나요',
      enter(){field('U01');enemy('B01',gate,rear);planAttack(hero,gate)},
      tiles:[mark(gate,'공격'),mark(rear,'도착')],next:'공격 보기'},
    watch(1.15),
    {title:'회피 · −0',text:'통뼈가 사거리 밖으로 나가 피해가 멈췄어요\n남은 공격이 있을 때 이동 스킬로 같은 적 옆에 붙으면 추격할 수 있어요',next:'빈칸 공격 보기'},
    {checkpoint:true,title:'빈칸 옆에 적이 있어요',text:'이번에는 마테오가 빈칸을 공격해요\n통뼈는 그 옆에서 움직이지 않아요',
      enter(){field();enemy('B01',side);planAttack(hero,rear)},
      tiles:[mark(rear,'공격')],next:'공격 보기'},
    watch(),
    {title:'불발 · 피해 없음',text:'노린 빈칸에 적이 들어오지 않았어요\n옆 칸에 있는 통뼈에게는 스침도 발생하지 않아요',next:'사선 확인하기'},
    {checkpoint:true,title:'아군이 사선에 들어와요',text:'마테오와 통뼈 사이로 존 머서가 이동해요\n첫 타격 뒤 통뼈의 피해 표시를 지켜보세요',
      enter(){field();enemy('B01',rear);planMove(h.spawn('U01',right.x,right.y),gate);planAttack(hero,rear)},
      tiles:[mark(gate,'이동'),mark(rear,'공격')],next:'공격 보기'},
    watch(),
    {title:'차단 · 피해 중단',text:'사거리 안이라도 장애물이나 다른 엘리트가 가리면 공격이 막혀요\n아군 엘리트도 사선을 막아요',next:'예측 공격 연습'},
    {checkpoint:true,...mode('attack','공격을 누르세요','통뼈가 표시된 빈칸으로 이동해요\n마테오로 도착 지점을 먼저 노려 보세요'),
      enter(){field();enemy('B01',side,rear);showCaptain(hero)},tiles:[mark(rear,'도착')]},
    {title:'빈칸을 누르세요',text:'통뼈가 들어올 칸에 공격을 예약하세요',tiles:[attack(rear,'공격')],done:reserved},
    ready(),watch(),
    {title:'적중 · 200%',text:'예약할 때 비어 있던 칸에 적 엘리트가 들어왔어요\n이렇게 이동을 예측해 맞히면 두 배의 피해를 줘요',next:'직접 예측하기'}
  ];
  const exercise=shots.length;
  const success=()=>hero.order?.result==='predicted';
  shots.push(
    {checkpoint:true,...mode('attack','이번엔 직접 노려 보세요','통뼈가 마테오를 향해 한 칸 다가올 거예요\n공격을 눌러 적중에 도전하세요'),
      enter(){field();enemy('B01',rear,gate);showCaptain(hero)}},
    {title:'한발 앞서 조준하세요',text:'통뼈가 마테오 쪽으로 한 칸 다가와요\n적이 들어올 칸에 공격을 예약하세요',
      tiles:[{...attack(rear,'현재'),aboveUnit:true},attack(side,'빈칸'),attack(gate,'빈칸')],done:reserved},
    ready(),watch(),
    {title:()=>success()?'예측 성공 · 200%':hero.order?.result==='graze'?'타격 뒤 스침':'불발',
      text:()=>success()?'통뼈의 이동을 정확히 읽었어요\n적이 들어올 빈칸을 노려 두 배의 피해를 줬어요':
        hero.order?.result==='graze'?'현재 위치를 노려 첫 타격 뒤에는 스쳤어요\n이번엔 통뼈가 들어올 빈칸을 노려 보세요':
        '통뼈가 그 칸으로 가지 않았어요\n마테오와의 거리가 한 칸 가까워지는 곳을 찾아보세요',
      get choices(){return success()?[['훈련 마치기',()=>{}]]:[['다시 도전',()=>{h.goto(exercise);return false}]]}}
  );

  const stance=()=>({title:'경계를 누르세요',text:'이 라운드에는 경계만 수행해요\n예약한 명령은 모두 취소돼요',
    focus:'[data-mode="guard"]',done:()=>hero.order?.kind==='guard'&&hero.commands.join()==='guard'&&!hero.route.length});
  // Pause both drills on the first real hit. No cooldown or HP carries over.
  let unguarded;
  function crossfire(attackBack){
    field();
    const shooter=enemy('B11',rear);
    state.ready[1]=false;
    planAttack(shooter,hero,hero);
    state.ready[1]=true;
    if(attackBack)planAttack(hero,shooter,shooter);
    else showCaptain(hero);
  }
  const loss=()=>hero.hp-hero.curhp;
  const armor=()=>Number((100*FieldAbilities.stat(hero,'defense')).toFixed(1))+'%';
  const guard=[
    {checkpoint:true,title:'방어력은 경계할 때만 적용돼요',text:'이동·공격·대기 중에는 방어력이 적용되지 않아요\n같은 공격을 두 번 받아 볼게요',enter(){crossfire(true)},next:'공격할 때 보기'},
    closeUp('마테오가 공격 중이에요','뻥쟁이의 첫 타격을 맞으면 잠시 멈출게요',()=>loss()>0),
    {title:()=>'공격 중 받은 피해 '+unguarded.toFixed(1),enter(){unguarded=loss()},
      text:()=>'마테오의 방어력은 '+armor()+'예요\n지금은 공격 중이라 피해를 그대로 받았어요',next:'같은 공격에 경계하기'},
    {title:'경계를 누르세요',enter(){crossfire(false)},text:'같은 위치에서 같은 공격을 받아 볼게요\n이번에는 마테오가 자리를 지켜요',
      focus:'[data-mode="guard"]',done:stance().done},
    ready(),
    closeUp('경계 중에는 방어력이 적용돼요','이번에도 첫 타격 직후에 멈출게요',()=>loss()>0),
    {title:()=>'첫 타격 피해 '+unguarded.toFixed(1)+' → '+loss().toFixed(1),
      text:()=>'경계로 피해가 '+armor()+' 줄었어요\n두 칸 떨어진 적은 자동 공격 범위 밖이에요',next:'통로 지키기'},
    {checkpoint:true,title:'중앙 통로를 지키세요',text:'사거리가 긴 마테오도 경계할 때는 대각선을 포함한 주변 여덟 칸만 지켜요',
      enter(){
        field();
        first=enemy('B06',rear,gate,1);
        second=enemy('B07',side,right,12);
      },tiles:()=>guardPreview(hero),next:'명령 예약하기'},
    {...mode('move','먼저 이동을 누르세요','이동과 공격을 예약한 뒤 경계로 바꿔 볼게요'),enter(){showCaptain(hero)}},
    {title:'옆 칸으로 이동을 예약하세요',text:'표시된 칸을 누르세요',
      tiles:[mark(left,'이동',()=>{if(planMove(hero,left))finishTargeting(hero)})],done:()=>hero.route.length>0},
    mode('attack','공격을 누르세요','이동 명령 뒤에 공격을 추가하세요'),
    {title:'히죽을 공격하세요',text:'히죽이 있는 칸을 눌러 두 번째 명령을 예약하세요',tiles:[attack(rear,'공격')],done:reserved},
    stance(),
    {title:'경계만 남았어요',text:'이동과 공격이 사라졌죠?\n경계는 단독 명령이라 순서 번호가 붙지 않아요',focus:'[data-mode="guard"]',next:'진입 막기'},
    ready(),
    closeUp('먼저 들어온 적을 공격해요','경계 범위 안에 들어온 적을 자동으로 공격해요\n한 번에 기본 타격의 30%를 줘요',()=>!first.live),
    {title:'첫 번째 적이 쓰러졌어요',text:'오른쪽에 장다리가 남아 있어요\n마테오가 다음에 누구를 노리는지 보세요',next:'계속 지켜보기'},
    closeUp('대상을 바꿨어요','경계는 상대가 사라지면 범위 안의 다른 적을 찾아요',()=>second.curhp<12),
    {title:'장다리의 체력이 줄었어요',text:'경계는 이번 액션이 끝날 때까지만 유지돼요\n아직 장다리가 통로를 노리고 있어요',next:'다음 라운드까지 지키기'},
    play('첫 라운드 마무리','장다리가 경계 범위 안에 남아 있어요',()=>state.round===2),
    {title:'한 라운드 더 지키세요',text:'지난 라운드의 경계가 풀렸어요\n방어력을 다시 적용하려면 경계를 누르세요',
      enter(){last=enemy('B08',rear,gate,1);showCaptain(hero)},focus:'[data-mode="guard"]',done:stance().done},
    ready(),
    closeUp('남은 적을 막으세요','경계 범위에 남은 적과 새로 들어오는 적을 차례로 공격해요',()=>!second.live&&!last.live),
    {title:'두 라운드 방어 성공',text:'경계할 때만 방어력이 적용돼요\n주변 8칸에 들어온 적은 자동으로 공격해요'}
  ];
  return {'06':shots,'07':guard};
};
