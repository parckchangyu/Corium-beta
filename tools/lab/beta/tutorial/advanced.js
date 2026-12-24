// The practice roster and all decisions are local to this lesson visit.
globalThis.AdvancedTraining=function(h){
  let hero,worker,rival,started,first,enemy,health;
  const home={x:4,y:7},front={x:4,y:5},firingLane={x:3,y:1},wing={x:4,y:3};
  const crew='[data-crew]',ultimate='[data-ultimate]',score='#score0,#score1';
  const mine='[data-up="1"]',capacity='[data-up="2"]',combat='[data-up="0"]';
  const money=n=>Math.round(n).toLocaleString('ko-KR');
  const ordered=id=>[id,...SQUAD_STARTERS.union.filter(it=>it!==id)];
  const count=()=>activeTroops(0).length;
  const spawn=(id,p,side=0)=>h.spawn(id,p.x,p.y,side);
  function place(t,p,fields={}){
    Object.assign(t,p,{ix:p.x,iy:p.y,face:null,move:0,mode:'to',progress:0},fields);
    return t;
  }
  const here=(p,label,click)=>({...p,label,click});
  const atBase=(id='U10')=>state.captains.find(u=>u.id===id&&!u.side&&u.live);
  const moveTo=(p,label,text)=>({title:label,text,tiles:[here(p,'이동',()=>{
    if(planMove(hero,p))finishTargeting(hero);
  })],done:()=>hero.route.some(t=>!dist(t,p))});
  const mode=(id,title,text)=>({title,text,focus:'[data-mode="'+id+'"]',done:()=>hero.mode===id});
  const ready=text=>({title:'준비 완료를 누르세요',text,focus:'#readyBtn',done:()=>state.ready[0]||state.phase==='action'});
  const tab=(page,title,text)=>({title,text,focus:'[data-carrier-page="'+page+'"]',done:()=>carrierPage===page});
  const run=(title,text,done)=>({title,text,play:true,enter(){hidePanels();started=state.elapsed},done});
  const again=index=>()=>{h.goto(index);return false};
  const stats=(...rows)=>'<div class="lessonValues">'+rows.map(([key,value])=>'<div><span>'+key+'</span><b>'+value+'</b></div>').join('')+'</div>';
  function injured(p){
    h.start({funds:300});
    hero=spawn('U10',p);
    hero.curhp=hero.displayhp=52;
    showCaptain(hero);
  }
  function returnCargo(t,x,y,move=0){
    return place(t,{x,y},{mode:'back',carry:coriumMineYield(0),cargoOrigin:0,move});
  }

  const operations=[
    {checkpoint:true,title:'아군 캐리어를 눌러 보세요',text:'캐리어에서 트루퍼를 생산하고 광산별로 이동 경로를 정할 수 있어요',
      enter(){h.start()},focus:'#stage',tiles:[here(home,'캐리어',()=>showCarrier())],done:()=>popup==='carrier'},
    {title:'트루퍼 3/3',text:'앞 숫자는 현재 인원, 뒤 숫자는 수용량이에요\n처음에는 대장 1기와 일반 트루퍼 2기가 함께 출발해요',focus:crew},
    {title:'트루퍼가 일하는 곳',text:'광산 번호 아래 숫자가 배정 인원이에요\n경로를 정해 주면 스스로 채굴하고 캐리어로 돌아와요',
      focus:'[data-mine] [data-assigned]',next:'교전 보기'},
    {...run('인접하면 자동 교전','광산 근처에서 두 트루퍼가 만났어요\n별도 명령 없이 서로 공격하는 모습을 보세요',()=>worker.hp<worker.maxhp&&rival.hp<rival.maxhp),
      speed:.4,enter(){
        hidePanels();
        worker=place(activeTroops(0).find(t=>!t.foreman),{x:4,y:4});
        rival=place(activeTroops(1).find(t=>!t.foreman),wing);
      }},
    {title:'엘리트가 오면 호위가 필요해요',text:'트루퍼끼리는 맞서 싸워요\n적 엘리트에게 공격받으면 반격할 수 없어요',
      html:()=>stats(['아군 체력',Math.ceil(worker.hp)+' / '+worker.maxhp],['적군 체력',Math.ceil(rival.hp)+' / '+rival.maxhp]),next:'대장 전사 상황'},
    {title:'대장은 자동으로 충원돼요',text:'대장도 피해를 받아요\n전사하면 캐리어에서 무료로 새 대장이 나와 3/3을 유지해요',
      enter(){activeTroops(0).find(t=>t.foreman).hp=0;replenishCrew(new Set([0]));showCarrier()},
      focus:crew+',#score0',next:'일반 트루퍼 전사 상황'},
    {title:'빈자리 1개를 채우세요',text:'일반 트루퍼가 전사해 2/3이 됐어요\n트루퍼 생산을 눌러 코리움 50으로 한 기를 보충하세요',
      enter(){worker.hp=0;replenishCrew(new Set([0]));updateHUD()},
      focus:'[data-recruit]',done:()=>count()===3},
    {title:'다시 3/3이 됐어요',text:'수용량이 가득 차면 더 생산할 수 없어요\n인원을 더 늘리려면 캐리어를 강화하세요',focus:crew+',#score0'}
  ];

  const upgrades=[
    {checkpoint:true,...tab('up','강화 탭을 누르세요','트루퍼 3기와 코리움 500이 있어요\n먼저 수송대를 5기로 늘려 봐요'),
      enter(){h.start({funds:500});showCarrier()}},
    {title:'수용량을 늘리세요',text:'수용량을 눌러 코리움 150으로 두 자리를 여세요',focus:capacity,done:()=>troopCapacity(0)===5},
    tab('ops','현재 인원은 3/5예요','새로 생긴 두 자리는 아직 비어 있어요\n운용 탭으로 돌아가세요'),
    {title:'트루퍼 두 기를 생산하세요',text:'트루퍼 생산을 두 번 눌러 빈자리를 채우세요',focus:'[data-recruit]',done:()=>count()===5},
    tab('up','5/5 · 수송대 완성','강화 탭에서 채굴 속도를 높여 봐요'),
    {title:'채굴을 한 단계 올리세요',text:'채굴을 누르면 광산에서 짐을 더 빨리 실어요\n이동 속도는 그대로예요',focus:mine,done:()=>state.upgrades[0][1]===1},
    {title:'전투를 한 단계 올리세요',text:'트루퍼가 더 오래 버티고 적 트루퍼에게 더 큰 피해를 줘요',focus:combat,done:()=>state.upgrades[0][0]===1},
    {title:'수송대 준비 완료',text:'강화에 쓴 코리움은 보유량에서 빠져요\n승리가 가까워지면 다음 입고까지 아껴 두세요',focus:crew+',#score0'}
  ];

  const reserve=[
    {checkpoint:true,title:'손패를 여세요',text:'캐리어의 운용 탭에서 손패를 누르세요\n출격 가능한 엘리트를 볼 수 있어요',focus:'[data-hand]',
      enter(){h.start({funds:500});showCarrier()},done:()=>drawer},
    {title:'토큰을 교체해 보세요',text:'코리움 300으로 손패 전체를 다시 뽑아요\n같은 엘리트가 또 나올 수도 있어요',
      focus:'#shuffleBtn',done:()=>state.coriumSpent[0]===CFG.tokenSwapCost},
    {title:'출격 비용도 남겨 두세요',text:'코리움 200이 남았어요\n원하는 토큰을 뽑아도 비용이 부족하면 출격할 수 없어요',focus:'#score0',next:'철수 연습'},
    {checkpoint:true,title:'체력이 낮은 마테오를 철수시키세요',text:'이미 아군 기지에 있어요\n마테오를 누른 채 아군 캐리어 위로 끌어 놓으세요',
      enter(){injured(home);hidePanels()},focus:'#stage',tiles:[here(home,'철수')],
      done:()=>!hero.live,choices:[['철수 시범',()=>withdrawElite(0,hero)]]},
    {title:'마테오가 손패에 돌아왔어요',text:'커맨드에서 바로 철수했으니 다음 라운드부터 재출격할 수 있어요\n다시 철수하려면 3라운드를 기다려요',
      enter(){showDrawer()},focus:'[data-deploy="U10"] .redeployWait',next:'이동 후 철수'},
    {checkpoint:true,...mode('move','이번엔 기지 밖에 있어요','이동을 눌러 먼저 아군 기지로 돌아갈 경로를 정하세요'),enter(){injured(front)}},
    moveTo(home,'기지로 복귀하세요','표시한 아군 정박지 칸을 누르세요\n도착할 칸에 마테오의 잔상이 생겨요'),
    {title:'잔상을 캐리어로 끌어 놓으세요',text:'기지에 있는 잔상을 끌면 도착 후 철수를 예약해요\n다시 끌면 예약이 취소돼요',
      enter(){hidePanels()},focus:'#stage',tiles:[here(home,'잔상')],done:()=>hero.commands.includes('withdraw'),
      choices:[['철수 예약 시범',()=>hero.commands.includes('withdraw')||planWithdraw(hero)]]},
    ready('기지로 이동한 뒤 철수할 거예요\n밀려나거나 길이 막혀 예약한 칸에 도착하지 못하면 탑승할 수 없어요'),
    run('도착 후 철수','마테오가 기지에 도착해 탑승하는 모습을 지켜보세요',()=>!hero.live&&state.round>1),
    {title:'마테오를 재출격시키세요',text:'손패에서 마테오를 아군 기지로 끌어 놓으세요\n처음과 같은 코리움 200이 들어요',
      enter(){showDrawer()},focus:'[data-deploy="U10"]',tiles:[here(home,'재출격')],done:()=>!!atBase()},
    {title:'재출격하면 체력이 가득 차요',text:'자진 철수한 마테오의 체력이 회복됐어요\n아스트라의 강제 귀환은 예외로, 귀환 당시 체력을 유지해요',
      enter(){showCaptain(atBase())},focus:'[data-health]',html:()=>stats(['철수 전',52],['재출격 후',atBase().curhp+' / '+atBase().hp])}
  ];

  // Teach the actual projected pick, even after a camera turn.
  function ship(side,label){
    return {hull:side,label,click(){
      const e=viewEnv(),p=TerritosWorld.pose(e,side);
      handleTap(p.x,p.visual?p.y:p.y-(14+p.lift)*e.scale);
    }};
  }
  function sail(){
    const env=viewEnv(),mid=border(1).map(p=>env.gridPoint(p.x,p.y)).reduce((a,p)=>({x:a.x+p.x/4,y:a.y+p.y/4}),{x:0,y:0});
    handleTap(mid.x,mid.y);
  }
  const carrier=[
    {checkpoint:true,title:'기지 네 칸을 확인하세요',text:'캐리어가 정박해 있는 동안 아군 기지에서 엘리트는 공격 피해를 절반만 받고 트루퍼는 피해를 받지 않아요',
      enter(){h.start();hero=spawn('U10',home)},tiles:()=>border(0).map(p=>here(p,'기지'))},
    {title:'기지 안의 제약',text:'아군 기지 안에서는 기본 공격과 경계를 할 수 없어요\n스틸윙은 기지 보호와 보호막을 무시해요',next:'정박지 이동'},
    {title:'아군 캐리어를 선택하세요',text:'준비 완료 전에 캐리어를 눌러 빈 부두로 이동을 예약할 수 있어요',
      focus:'#stage',tiles:[ship(0,'캐리어')],done:()=>popup==='carrier'},
    {title:'비어 있는 B 부두를 누르세요',text:'정박지를 옮기면 출격 위치와 트루퍼의 복귀 경로가 바뀌어요',
      tiles:[here({x:7,y:3.5},'B 부두',sail)],done:()=>state.events.some(e=>e.type==='carrier'&&!e.side&&e.site===1)},
    ready('액션이 시작되면 B 부두로 출항해요\n기존 기지에 남은 마테오의 보호도 사라져요'),
    run('캐리어 이동 중','새 정박지 네 칸이 아군 기지가 돼요',()=>dockedSite(state,0)===1),
    {left:true,title:'적 캐리어를 눌러 보세요',text:'공격 대상을 고르기 전에 적 캐리어를 누르면 강화 단계를 볼 수 있어요',
      enter(){state.upgrades[1]=[1,2,1];hidePanels()},focus:'#stage',tiles:[ship(1,'적 캐리어')],done:()=>popup==='enemyCarrier'},
    {title:'적의 강화 현황',text:'적은 전투와 수용량보다 채굴을 한 단계 더 올렸어요\n수송로와 기지 중 어디를 노릴지 판단할 때 참고하세요',focus:'.enemyLevel',next:'선체 공격'},
    {checkpoint:true,...mode('move','적 캐리어의 체력이 5 남았어요','마테오의 사거리는 2칸\n선체에서 두 칸 떨어진 곳으로 이동해요'),
      enter(){h.start();state.carrierHP[1]=5;hero=spawn('U10',{x:3,y:2});showCaptain(hero)}},
    moveTo(firingLane,'사거리 안으로 이동','정박지 바깥 한 칸이 선체예요\n정박지에서 한 칸 뒤를 누르세요'),
    mode('attack','공격을 누르세요','이동할 위치에서 선체까지 2칸이에요'),
    {left:true,title:'적 캐리어를 누르세요',text:'바닥을 누르면 그 칸을 공격해요\n적이 출항하면 선체 공격은 끝나요',
      tiles:[ship(1,'선체 공격')],done:()=>hero.order?.structure==='carrier'},
    ready('선체가 피해를 받아도 상대의 보유 코리움은 줄지 않아요'),
    run('선체 공격 중','적 캐리어의 체력을 확인하세요',()=>state.winner!==null),
    {title:'적 캐리어 격침',text:`적 캐리어 체력을 0으로 만들면 코리움을 ${money(CFG.goal)}까지 모으기 전에도 승리해요`}
  ];

  function central(){
    state.mineSelection[0]=state.mines.map((v,i)=>!i);
    distributeTroopers(0);
  }
  function escort(){
    if(!deployElite(0,'U10',home))return false;
    hero=atBase();
    planMove(hero,{x:4,y:6});planAttack(hero,enemy,enemy);
  }
  const investment=[
    {checkpoint:true,title:'중앙 광산이 비었어요',text:'적이 오기 전에 수송대를 늘리세요\n트루퍼 생산을 두 번 누르세요',
      enter(){
        h.start({funds:300});state.troops=activeTroops(0);state.upgrades[0][2]=1;central();showCarrier();
      },
      focus:'[data-recruit]',done:()=>count()===5},
    {...run('중앙 광산으로 출발','새로 합류한 트루퍼도 같은 경로로 움직여요\n선두가 광산에 도착하는 걸 지켜보세요',
      ()=>activeTroops(0).some(t=>t.mode==='mining')),hold:true},
    {checkpoint:true,title:'수송대가 매복에 걸렸어요',
      text:'짐을 실은 트루퍼가 한 대만 더 맞으면 쓰러져요\n호위를 보내거나 그대로 돌파하세요',
      enter(){
        h.start({funds:200,deck:ordered('U10')});
        state.upgrades[0][2]=1;spawnTrooper(0);spawnTrooper(0);central();
        worker=returnCargo(activeTroops(0).find(t=>!t.foreman),4,6);
        worker.hp=6;
        enemy=spawn('B01',{x:4,y:4},1);
        state.ready[1]=false;
        planMove(enemy,front);planAttack(enemy,worker,worker);state.ready[1]=true;
      },
      tiles:[here({x:4,y:6},'수송'),here({x:4,y:4},'적')],
      choices:[['마테오 호위',escort],['단독 돌파',()=>{}]]},
    {title:'수송로 교전',text:'트루퍼가 캐리어까지 무사히 돌아오는지 지켜보세요',
      enter(){phaseAction();hidePanels()},play:true,done:()=>worker.hp<=0||state.deposits[0]>0},
    {title:()=>worker.hp>0?'호위 성공':'짐을 잃었어요',
      text:()=>worker.hp>0?'마테오가 공격을 막아 주는 사이 트루퍼가 짐을 내렸어요':'트루퍼가 쓰러지면 실은 짐도 사라져요\n다시 지휘해서 마테오를 보내 보세요',
      focus:'#score0',choices:[['다시 지휘',again(2)],['마지막 수송',()=>{}]]},
    {checkpoint:true,title:'마지막 수송대가 돌아와요',
      text:'우리 짐이 먼저 도착하면 이겨요\n지금 마테오를 출격시키면 그만큼 보유량이 줄어요',
      enter(){
        const cargo=coriumMineYield(0);
        h.start({funds:[CFG.goal-2*cargo,CFG.goal-cargo],deck:ordered('U10')});
        state.upgrades[0][2]=1;
        const [a,b]=activeTroops(0),[e]=activeTroops(1);
        returnCargo(a,3,5,1.32);returnCargo(b,4,5,1.32);returnCargo(e,4,3,.76);
        updateHUD();
      },
      focus:score,choices:[['출격 보류',()=>{}],['마테오 출격',()=>deployElite(0,'U10',home)]]},
    run('입고 경쟁','두 캐리어의 코리움 표시를 지켜보세요',()=>state.winner!==null),
    {title:()=>state.winner===0?'채굴 승리':'적이 먼저 목표를 달성했어요',
      text:()=>state.winner===0?'출격을 미룬 덕에 마지막 짐이 도착하자마자 승리했어요':'아군이 먼저 도착했지만 출격 비용 때문에 목표에 못 미쳤어요\n이번에는 출격을 미뤄 보세요',
      focus:score,choices:[['다시 지휘',again(5)],['훈련 마치기',()=>{}]]}
  ];

  const designation=[
    {checkpoint:true,title:'훈련 스쿼드의 캡틴을 정하세요',wide:true,
      text:'스쿼드 편성에서 첫 번째 탑승석의 이름을 눌러 캡틴을 정해요\n이번에는 존 머서를 선택해 보세요',
      enter(){h.start({deck:ordered('U10')});first='U10'},
      html:()=>'<label class="lessonCaptain">'+icon('crown')+'<span>01　캡틴</span><select data-lesson-captain aria-label="훈련 캡틴 선택">'+
        ordered('U10').map(id=>'<option value="'+id+'">'+unitById(id).name+'</option>').join('')+'</select></label>',
      done(){
        const selected=document.querySelector('[data-lesson-captain]')?.value;
        if(!selected||selected===first)return false;
        first=selected;
        if(selected!=='U01'){h.note('이번 훈련에서는 존 머서를 선택하세요');return false}
        return true;
      }},
    {checkpoint:true,title:'왕관이 있는 토큰을 출격시키세요',text:'왕관은 캡틴 표시예요\n존 머서의 토큰을 아군 기지로 끌어 놓으세요',
      enter(){h.start({deck:ordered('U01')});showDrawer()},focus:'[data-deploy="U01"]',tiles:[here(home,'출격')],done:()=>!!atBase('U01')},
    {title:'출격한 캡틴의 특수 명령',text:'세력의 필살기는 출격한 캡틴만 쓸 수 있어요\n전투 중에는 캡틴을 바꿀 수 없고 전사해도 다른 엘리트가 이어받지 못해요',
      enter(){hero=atBase('U01');showCaptain(hero)},focus:ultimate},
    {title:'존 머서의 출격이 기록됐어요',text:'캠페인이나 AI 대전에서 이기면 출격한 캡틴의 조각을 전투당 하나 받아요\n훈련에서는 지급되지 않아요',focus:'#left [data-slot="0"]'}
  ];
  function changeRound(n){
    state.round=n;CaptainOrders.newRound();updateHUD();
  }
  function wingTarget(){
    return {title:'V자의 꼭짓점을 누르세요',text:'표시한 지점을 누르면 V자 모양으로 세 칸을 지정해요',
      tiles:[here(wing,'폭격',()=>CaptainHUD.target(hero,wing))],done:()=>!!hero.ultimatePlan};
  }
  const countdown=[
    {checkpoint:true,title:'아이콘에 적힌 10',text:'지금은 1라운드예요\n필살기 아이콘의 숫자는 사용 가능해질 때까지 남은 라운드예요',
      enter(){h.start();hero=spawn('U01',front);showCaptain(hero)},focus:ultimate,next:'5라운드로'},
    {title:'5라운드 · 6 남음',text:'라운드가 지날 때마다 숫자가 하나씩 줄어요\n늦게 출격해도 전투 라운드를 기준으로 해요',
      enter(){changeRound(5)},focus:ultimate,next:'10라운드로'},
    {title:'10라운드 · 1 남음',text:'다음 라운드에 필살기를 사용할 수 있어요',enter(){changeRound(10)},focus:ultimate,next:'11라운드로'},
    {title:'11라운드 · 스틸윙 해금',text:'숫자가 사라졌어요\n스틸윙을 눌러 폭격을 예약해 보세요',
      enter(){changeRound(11)},focus:ultimate,done:()=>hero.mode==='ultimate'},
    wingTarget(),
    {title:'예약을 취소해 보세요',text:'커맨드에서 예약하면 액션 시작과 동시에 발동해요\n준비 완료 전에 스틸윙을 다시 누르세요',
      focus:ultimate,done:()=>!hero.ultimatePlan},
    {title:'예약 취소는 횟수를 쓰지 않아요',text:'액션 중에도 직접 발동할 수 있어요\n코리움 소모 없이 전투당 한 번만 쓸 수 있고 재출격해도 횟수는 돌아오지 않아요'}
  ];

  function special(faction){
    h.start({faction,enemy:faction==='union'?'black_comet':'union',round:11});
    hero=spawn(state.squadIds[0][0],front);
  }
  function instant(){
    planGuard(hero);phaseAction();showCaptain(hero);
  }
  const cast=()=>state.commanders[0].spent;
  const specialSteps=[
    {checkpoint:true,title:'연합군 · 스틸윙',text:'적 엘리트 세 명이 모여 있어요\n스틸윙을 눌러 폭격을 예약하세요',focus:ultimate,
      enter(){
        special('union');
        CaptainOrders.wing(0,wing).forEach((p,i)=>spawn(state.squadIds[1][i],p,1));
        showCaptain(hero);
      },done:()=>hero.mode==='ultimate'},
    wingTarget(),
    ready('폭격은 발동 2초 뒤에 떨어져요\n그 순간 V자 안에 있는 아군도 피해를 받아요'),
    {...run('폭격까지 2초','폭격 범위와 적의 위치를 확인하세요',()=>cast()&&!state.wings.length),follow:.45},
    {title:'폭격 순간의 위치가 중요해요',text:'세 칸 안의 유닛은 현재 체력의 100%를 잃어요\n미리 빠져나가면 폭격을 피할 수 있어요',
      html:()=>stats(['적 엘리트 생존',state.captains.filter(u=>u.side&&u.live).length+' / 3']),next:'블랙코멧'},
    {checkpoint:true,title:'블랙코멧 · 깡통따기',text:'적군이 코리움 3,200을 모았어요\n지금은 액션 중이에요\n깡통따기를 눌러 즉시 발동하세요',
      enter(){
        special('black_comet');state.corium=[2600,3200];spawn('U01',wing,1);instant();
      },focus:ultimate,done:cast},
    run('깡통따기 발동','적군의 코리움이 얼마나 줄었는지 확인하세요',()=>state.elapsed-started>=1.5),
    {title:'적 코리움 25% 제거',text:'적의 코리움 800이 사라졌어요\n아군 보유량은 그대로예요',focus:score,
      html:()=>stats(['적군','3,200 → '+money(state.corium[1])],['아군',money(state.corium[0])]),next:'아스트라'},
    {checkpoint:true,title:'아스트라 · 레보카 옴네르',text:'적 엘리트와 트루퍼가 접근했어요\n레보카 옴네르를 눌러 적의 명령을 끊고 전원을 돌려보내세요',
      enter(){
        special('astra');enemy=spawn('U01',{x:4,y:4},1);
        enemy.curhp=enemy.displayhp=120;state.ready[1]=false;planAttack(enemy,hero,hero);
        activeTroops(1).forEach((t,i)=>place(t,[{x:2,y:3},wing,{x:5,y:3}][i]));
        instant();
      },focus:ultimate,done:cast},
    run('적 부대 강제 귀환','적 엘리트와 트루퍼가 함께 귀환해요',()=>state.elapsed-started>=1.5),
    {title:'모두 적 캐리어로 돌아갔어요',text:'강제로 귀환한 적 엘리트는 체력이 그대로예요\n다음 라운드부터 원래 비용을 내고 재출격할 수 있어요',
      html:()=>stats([enemy.name+' 귀환 체력',Math.ceil(state.commanders[1].returns[enemy.id].hp)+' / '+enemy.hp],['재출격 비용','◆ '+deployCost(1,enemy.id)]),
      next:'모나크'},
    {checkpoint:true,title:'모나크 · M00.EXE',text:'강화 전 캡틴의 체력을 확인하세요\nM00.EXE를 눌러 강화를 예약하세요',
      enter(){
        special('monarch');enemy=spawn('U01',{x:4,y:4},1);
        health=hero.hp;showCaptain(hero);
      },focus:ultimate,html:()=>stats([hero.name+' 체력',health]),done:()=>!!hero.ultimatePlan},
    mode('attack','강화와 함께 공격하세요','공격을 눌러 바로 앞의 적을 노리세요'),
    {title:'적 존 머서를 누르세요',text:'액션이 시작되면 필살기가 발동하고 강화된 상태로 공격해요',
      tiles:[here({x:4,y:4},'공격',()=>{if(planAttack(hero,enemy,enemy))finishTargeting(hero)})],done:()=>hero.order?.kind==='attack'},
    ready('체력과 기본 공격력·방어력이 200% 증가해요\n강화된 방어력도 경계할 때만 적용돼요'),
    run('캡틴 강화 중','캡틴의 체력과 강화 효과를 확인하세요',()=>hero.ascended&&state.time>=1.25),
    {title:'사용한 라운드부터 3라운드',text:'11라운드에 사용했으니 13라운드까지 강화돼요\n14라운드에 원래 능력치로 돌아와요',
      enter(){showCaptain(hero)},focus:'[data-health]',html:()=>stats(['최대 체력',health+' → '+hero.hp],['기본 공격력 · 기본 방어력','+200%'])}
  ];
  return {'09A':operations,'09B':upgrades,'09C':reserve,'09D':carrier,'09E':investment,
    '10A':designation,'10B':countdown,'10C':specialSteps};
};
