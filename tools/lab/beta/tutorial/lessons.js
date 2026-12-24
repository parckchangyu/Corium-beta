globalThis.BasicTraining=function(h){
  const roster=['U10',...SQUAD_STARTERS.union.filter(id=>id!=='U10')];
  const slot='#left [data-slot="0"]',other='[data-enemy-slot="0"]',token='[data-deploy="U10"]';
  const home={x:4,y:7},front={x:4,y:5},flank={x:5,y:5},target={x:4,y:3};
  const pick=sel=>document.querySelector(sel);
  let a,b,injury,shots,escaped;
  function setup(my=front,their=target){
    h.start({deck:roster});state.troops=[];
    a=h.spawn('U10',my.x,my.y);
    b=h.spawn('B01',their.x,their.y,1);
    state.ready[1]=false;
  }
  function lock(){state.ready[1]=true;updateHUD()}
  function contact(){
    setup();lock();showCaptain(a);
  }
  const tap=(title,text,focus,done)=>({title,text,focus,done});
  const mode=(key,title,text)=>tap(title,text,'[data-mode="'+key+'"]',()=>a.mode===key);
  const skill=(key,title,text)=>tap(title,text,'[data-skills="'+key+'"]',()=>a.mode==='skill'&&a.targetSkillId===key);
  function choose(p,label,title,text,run,done){
    return {title,text,tiles:()=>[{...p,label,click(){
      if(run())finishTargeting(a);
      else h.note('지금은 이 칸을 지정할 수 없어요');
    }}],done};
  }
  const move=(p,title,text)=>choose(p,'이동',title,text,()=>planMove(a,p),()=>a.route.some(t=>dist(t,p)===0));
  const fire=(title,text)=>choose(target,'공격',title,text,()=>planAttack(a,b,b),()=>a.order?.kind==='attack');
  const dash=(title,text)=>choose(target,'돌진',title,text,()=>FieldAbilities.playerSkill(0,a,target,'C03'),
    ()=>a.commands?.includes('skill/C03')||a.y===3);
  const ready=()=>tap('준비 완료를 누르세요','양쪽이 준비되면 남은 채굴량을 정산하고 동시에 움직여요','#readyBtn',()=>state.ready[0]||state.phase==='action');
  const deploy=[
    {checkpoint:true,title:'다섯 명이 탑승했어요',text:'스쿼드에 편성한 다섯 명 중 최대 세 명까지 함께 출격할 수 있어요\n왼쪽에 아군 출격 칸이 세 개 보이죠?',focus:'#left [data-slot]',
      enter(){h.start({deck:roster})}},
    tap('첫 번째 ＋를 누르세요','출격을 기다리는 엘리트의 토큰을 열어 볼게요',slot,()=>drawer),
    {title:'첫 손패는 2장이에요',text:`양쪽 모두 코리움 ${CFG.openingCorium}과 토큰 2장으로 시작해요\n다음 라운드부터 1장씩, 최대 3장까지 받아요`,focus:'#tags'},
    tap('마테오 레온을 눌러 보세요','잠깐 누르면 토큰을 크게 볼 수 있어요\n아직 코리움은 들지 않아요',token,()=>overlay.classList.contains('open')),
    tap('토큰을 뒤집어 보세요','앞면의 초상과 이름을 확인했으면 뒤집기를 눌러 보세요','#flipToken',()=>!!pick('#recruitOverlay .tokenReverse')),
    tap('능력치를 확인하세요','이동력과 사거리를 확인한 뒤 오른쪽 위의 ×를 누르세요','#inspectClose',()=>!overlay.classList.contains('open')),
    {checkpoint:true,restore(){h.start({deck:roster});showDrawer()},title:'마테오의 출격 준비',
      text:()=>'마테오를 전장에 배치하면 코리움 '+deployCost(0,'U10')+'을 써요',focus:token+',#score0',next:'출격하기'},
    {title:'토큰을 끌어서 놓으세요',text:'마테오 레온의 토큰을 누른 채 전장의 출격 칸으로 옮긴 뒤 손을 떼세요',focus:token,
      berth:t=>!dist(t,home),tiles:[{...home,label:'출격'}],done:()=>state.captains.some(u=>u.id==='U10'&&u.live)},
    {title:'첫 출격 성공',text:()=>`코리움 ${state.corium[0]}이 남았어요\n왼쪽 초상에서 명령을 내렸는지도 확인할 수 있어요`,focus:slot+',#score0'}
  ];
  function movementSetup(){
    setup(home,{x:4,y:0});planMove(b,target);lock();
  }
  const movements=[
    {checkpoint:true,title:'지금은 커맨드예요',text:'실전에서는 40초 동안 명령을 정해요\n설명을 읽는 동안 훈련 시계는 멈춰 있어요',focus:'#phaseLabel',
      enter:movementSetup},
    {title:'마테오 레온을 선택하세요',text:'왼쪽 아군 초상이나 전장의 마테오 레온을 누르세요',
      focus:slot,allowStage:true,tiles:[{...home,click:()=>showCaptain(a)}],done(){
        // A drag to the carrier is a valid withdrawal in the live engine.
        if(!a.live){h.goto(0);h.note('철수한 마테오를 다시 출격시켰어요');return false}
        return selection===a;
      }},
    mode('move','이동을 누르세요','이동력 2로 갈 수 있는 칸을 확인할게요'),
    move({x:4,y:6},'한 칸 앞으로','가로와 세로는 한 칸에 이동력 1을 써요\n대각선 한 칸은 2가 필요해요'),
    {title:'①은 첫 번째 명령이에요',text:'아직 출발하지 않았어요\n반투명한 잔상은 도착할 위치예요',focus:'[data-mode="move"]'},
    {title:'잔상을 눌러 보세요',text:'도착할 칸의 잔상에서도 명령을 수정할 수 있어요',enter:hidePanels,
      tiles:()=>[{x:4,y:6,label:'잔상',click:()=>showCaptain(a)}],done:()=>selection===a},
    tap('이동을 다시 누르세요','①이 붙은 명령을 다시 누르면 예약이 취소돼요','[data-mode="move"]',()=>!a.route.length),
    {...mode('move','다시 이동을 선택하세요','이번에는 이동력을 모두 쓸 거예요'),checkpoint:true,
      restore(){movementSetup();showCaptain(a)}},
    move(front,'두 칸 앞으로','표시된 칸까지 이동을 예약하세요'),
    ready(),
    {title:'이제 액션이에요',text:'양쪽 명령이 동시에 실행돼요\n앞쪽에서 적도 다가오고 있어요',play:true,
      done:()=>state.phase==='action'&&b.y===3&&state.time>=1.5},
    {title:'다음 명령을 준비하세요',text:'적과 두 칸 떨어졌어요\n다음 커맨드에서 이 거리를 이용해 볼게요'}
  ];
  // Stop between the first and second shots, after the recoil is visible.
  const firstHit={play:true,hold:true,speed:.2,follow:.35,done:()=>b.curhp<b.hp};
  const attack=[
    {checkpoint:true,title:'적의 초상을 누르세요',text:'아래쪽 적군 목록에서 통뼈를 골라 보세요',enter(){setup();lock()},focus:other,done:()=>selection===b},
    tap('상세 스탯을 누르세요','적의 사거리를 먼저 읽으면 안전한 위치를 고를 수 있어요','[data-info-elite="stats"]',()=>eliteInfo==='stats'),
    {title:'통뼈는 근접전에 강해요',text:'바로 옆 칸까지 붙으면 대각선에서도 공격해요\n한 칸 더 떨어져 싸워 보세요'},
    tap('우리 엘리트를 선택하세요','마테오 레온의 사거리는 2예요\n지금 거리에서는 우리만 공격할 수 있어요',slot,()=>selection===a),
    mode('attack','공격을 누르세요','공격할 수 있는 칸이 표시돼요'),
    fire('통뼈가 있는 칸을 누르세요','명령은 지정한 칸을 기준으로 판정해요'),
    ready(),
    {title:'첫 타격을 지켜보세요',text:'적이 그 자리에 남아 있어요',...firstHit},
    {title:'첫 타격 성공',text:'적군 초상 옆에 타격이 떴어요\n적이 그 칸에 남아 있으면 연속으로 맞아요',focus:other},
    {checkpoint:true,title:'이동과 공격을 이어 보세요',text:'한 번에 여러 명령을 예약할 수 있어요\n먼저 이동을 누르세요',enter:contact,focus:'[data-mode="move"]',done:()=>a.mode==='move'},
    move(flank,'옆 칸으로 이동하세요','이동을 마친 칸에서 다음 공격이 시작돼요'),
    mode('attack','이번엔 공격을 누르세요','이동할 위치에서 통뼈까지 닿는지 보세요'),
    fire('두 번째 명령을 지정하세요','통뼈가 서 있는 칸을 누르세요'),
    {title:'① 이동　② 공격',text:'이동한 뒤 사거리가 닿으면 공격해요\n준비되면 두 명령을 실행해 볼게요',focus:'[data-mode="move"],[data-mode="attack"]'},
    ready(),
    {title:'이동 후 첫 타격',text:'먼저 옆으로 이동한 뒤 공격을 시작했어요',...firstHit},
    {checkpoint:true,title:'이번엔 공격부터',text:'같은 상황에서 공격을 먼저 예약해 보세요',enter:contact,focus:'[data-mode="attack"]',done:()=>a.mode==='attack'},
    fire('지금 위치에서 공격하세요','출발하기 전의 사거리가 기준이에요'),
    mode('move','이동을 누르세요','공격을 마친 뒤 이동할 칸을 정할게요'),
    move(flank,'같은 옆 칸을 누르세요','이번에는 이동이 두 번째 명령이에요'),
    {title:'① 공격　② 이동',text:'첫 타격 직후에는 아직 제자리예요\n예약한 공격을 마쳐야 이동을 시작해요',focus:'[data-mode="move"],[data-mode="attack"]'},
    ready(),
    {title:'끝까지 지켜보세요',text:'제자리에서 공격한 뒤 이동하는 순서를 확인하세요',play:true,done:()=>a.x===5&&b.curhp<b.hp&&state.elapsed+1e-8>=a.stepAt+a.stepDuration},
    {title:'같은 두 명령, 다른 결과',text:'먼저 거리를 좁힐 때는 이동부터\n지금 위치가 유리하면 공격부터 예약하세요'}
  ];
  const passive='[data-info-elite="passive"]';
  const info=[
    {checkpoint:true,title:'패시브를 열어 보세요',text:'지휘관이 누르지 않아도 조건이 맞으면 자동으로 적용되는 능력이에요',
      enter(){contact();b=h.spawn('U01',5,5)},focus:passive,done:()=>eliteInfo==='passive'},
    {title:'세력과 병과',text:'연합군은 세력 패시브 협동을 공유해요\n화력 병과의 마테오 레온에게는 병과 패시브 확산도 있어요'},
    tap('존 머서를 선택하세요','두 번째 아군 초상을 눌러 다른 병과와 비교해 보세요','#left [data-slot="1"]',()=>selection===b),
    tap('패시브를 다시 열어 보세요','존 머서는 수호 병과예요',passive,()=>eliteInfo==='passive'),
    {title:'유닛마다 다른 개인 패시브',text:'존 머서는 협동과 수호 병과의 희생에 더해 개인 패시브 충격 분산도 있어요\n개인 패시브가 없는 엘리트도 있어요'},
    {checkpoint:true,restore(){contact();b=h.spawn('U01',5,5)},title:'액티브 스킬을 확인하세요',text:'돌진은 커맨드에서 예약할 수 있어요\n액션 중 바로 써도 돼요',
      enter:()=>showCaptain(a),focus:'[data-skills="C03"]'},
    tap('긴급 회피를 눌러 보세요','긴급 회피·강타·이슬 정화·부품 뜯기·생명 흡수는 액션 중 한 번 눌러 써요\n커맨드에서는 설명만 열려요','[data-skills="C09"]',()=>eliteInfo==='active/C09'&&!a.commands?.includes('skill/C09')),
    {title:'긴급 회피는 액션 중에만',text:'한 번 누르면 적 사거리 밖의 빈칸으로 우선 이동해요\n재사용은 긴급 회피 3라운드, 돌진 2라운드예요'}
  ];
  // Append after the existing checkpoints so saved 08A progress still resumes correctly.
  let ally,back,injured;
  function drill(id){
    h.start({deck:[id,...SQUAD_STARTERS.union.filter(x=>x!==id)].slice(0,5)});
    state.troops=[];
    a=h.spawn(id,4,5);
  }
  function ranks(id){
    drill(id);
    b=h.spawn('B07',4,3,1);
    back=id==='U10'?h.spawn('B17',5,3,1):h.spawn('B17',4,2,1);
    showCaptain(a);
  }
  const lesson=(role,text,enter)=>({checkpoint:true,title:()=>role+' · '+RolePassives.get(role).name,
    text,enter,next:'전투 보기'});
  // Show the exchange, including the next swing or the stagger after a
  // splash hit. Healing at the round boundary is already a complete action.
  const observe=(title,text,done)=>({title,text,play:true,hold:true,enter(){hidePanels();phaseAction()},
    done:()=>done()&&(state.phase!=='action'||state.time+1e-8>=1.25)});
  const damaged=u=>u.curhp<u.hp;
  info.push(
    lesson('수호','존 머서와 옆의 아군이 모두 적의 사거리와 시야 안에 있어요. 적이 아군을 노려요',()=>{
      drill('U01');ally=h.spawn('U17',5,5);b=h.spawn('B11',4,3,1);
      planGuard(a);state.ready[1]=false;planAttack(b,ally,ally);lock();
    }),
    observe('머서가 대신 맞아요','아군에게 향한 단일 기본 공격을 대신 받아요\n경계 중인 머서의 방어력이 적용돼요',()=>damaged(a)&&!damaged(ally)),
    lesson('돌격','장다리의 체력이 얼마 없어요\n처치한 뒤 남은 타격이 어디로 가는지 보세요',()=>{
      drill('U06');b=h.spawn('B07',4,4,1);b.curhp=b.displayhp=1;
      back=h.spawn('B17',5,4,1);planAttack(a,b,b);
    }),
    observe('다음 적으로 이어져요','기본 공격으로 적을 처치하면 사거리와 시야 안의 다른 적에게 남은 타격을 이어 가요',()=>!b.live&&damaged(back)),
    lesson('제어','적이 한 칸 앞으로 움직여요\n알마가 적이 도착할 빈칸을 미리 노려요',()=>{
      drill('U15');b=h.spawn('B07',4,3,1);
      state.ready[1]=false;planMove(b,{x:4,y:4});lock();planAttack(a,{x:4,y:4});
    }),
    observe('예측 치명타로 이동 봉쇄','제압에 걸린 적 엘리트는 다음 액션 동안 이동할 수 없어요',()=>b.suppressedRound===state.round+1),
    lesson('지원','노라 옆에 다친 아군이 있어요\n액션이 끝날 때 아군의 체력을 확인하세요',()=>{
      drill('U17');ally=h.spawn('U06',5,5);injured=ally.curhp=ally.displayhp=Math.floor(ally.hp/2);
      planMove(ally,{x:5,y:4});
    }),
    observe('부상자를 회복해요',()=>'주변 8칸에서 체력 비율이 가장 낮은 다른 아군 한 명이 최대 체력의 '+Math.round(RolePassives.settings().aid*100)+'%를 회복해요',()=>ally.curhp>injured),
    lesson('화력','장다리와 잔소리가 나란히 서 있어요. 마테오가 장다리를 공격해요',()=>{
      ranks('U10');planAttack(a,b,b);
    }),
    observe('나란히 선 두 명이 맞았어요',()=>'직접 명중하면 표적 주변 8칸의 다른 적 한 명에게도 타격 위력의 '+Math.round(RolePassives.settings().splash*100)+'%를 줘요',()=>damaged(b)&&damaged(back)),
    {checkpoint:true,title:()=>'저격 · '+RolePassives.get('저격').name,
      text:'이번엔 뒤쪽 지원병만 노려 보세요\n저격은 상하좌우로 최대 3칸까지 기본 공격을 해요',
      enter(){ranks('U09')},next:'클라라로 조준하기'},
    mode('attack','공격을 누르세요','저격의 기본 공격은 장애물과 아군·적군을 넘어가요. 대각선은 조준할 수 없어요'),
    choose({x:4,y:2},'저격','뒤쪽 잔소리를 누르세요','앞줄 장다리 너머의 지원병을 지정하세요',()=>planAttack(a,back,back),()=>a.order?.kind==='attack'),
    ready(),
    observe('지원병만 맞았어요','총알이 앞줄을 넘어갔어요\n중간에 있던 장다리의 체력은 그대로예요',()=>damaged(back)&&!damaged(b)),
    {title:'누구를 먼저 노릴까요?',text:'뭉친 적 둘을 함께 노릴 땐 화력\n앞줄 너머 한 명을 노릴 땐 저격을 선택하세요'}
  );
  const queue=[
    {checkpoint:true,title:'세 명령을 이어 보세요',text:'이동과 공격 사이에 스킬을 넣어 먼 거리의 적에게 접근해 볼게요',enter(){setup(home,{x:4,y:2});lock();showCaptain(a)}},
    mode('move','① 이동부터 예약하세요','이동을 누르세요'),
    move(front,'표시된 칸까지 전진하세요','두 칸 이동해도 아직 사거리가 한 칸 모자라요'),
    skill('C03','② 돌진을 누르세요','이번에는 예약 시전이에요\n돌진을 미리 정하면 이동 다음에 실행돼요'),
    dash('빈칸까지 돌진하세요','이동을 마칠 위치에서 직선으로 두 칸 앞을 지정하세요'),
    mode('attack','③ 공격을 누르세요','돌진이 끝나는 칸에서 공격할 수 있는 곳을 보세요'),
    choose({x:4,y:2},'공격','통뼈를 지정하세요','이제 바로 앞에 적이 있어요',()=>planAttack(a,b,b),()=>a.order?.kind==='attack'),
    {title:'① 이동　② 돌진　③ 공격',text:'버튼의 숫자가 실제 실행 순서예요\n경계를 고르면 이 세 명령은 모두 취소돼요',focus:'[data-mode="move"],[data-skills="C03"],[data-mode="attack"]'},
    ready(),
    {title:'순서대로 실행 중',text:'두 칸 걸은 뒤 돌진하고 마지막에 공격해요',play:true,follow:.35,done:()=>a.y===3&&b.curhp<b.hp},
    {title:'첫 타격 성공',text:'스킬로 위치가 바뀌면 다음 명령의 사거리도 바뀌어요'}
  ];
  function incoming(){
    setup(front,{x:4,y:4});planAttack(b,a,a);lock();phaseAction();showCaptain(a);
  }
  function pursuit(){
    setup();
    // Leave one safe exit in line with the two-cell dash. The opponent
    // uses the real automatic dodge even in the timed pursuit exercise.
    for(const x of [3,5])if(valid(x,2))state.obstacles.push([x,2]);
    planAttack(a,b,b);lock();phaseAction();showCaptain(a);escaped=false;
  }
  function slip(){
    if(!escaped&&a.shotsFired&&FieldAbilities.playerSkill(1,b,null,'C09'))escaped=true;
    return !!a.order?.followWindow;
  }
  function remember(){injury=b.curhp;shots=a.order.remaining}
  function resumed(){
    // The final volley clears a.order as the next command phase begins.
    // Read the original order retained by the pursuit cue for that same hit.
    const cue=BattleRead.get(a);
    return cue?.kind==='relock'&&cue.target===b&&b.curhp<injury&&cue.order.remaining<shots;
  }
  const evade=[
    {checkpoint:true,title:'적이 공격해요',text:'액션을 잠시 멈췄어요\n긴급 회피는 액션 중에만 쓸 수 있어요',enter:incoming},
    tap('긴급 회피를 누르세요','주변 8칸 중 적 사거리 밖의 빈칸으로 바로 이동해요','[data-skills="C09"]',()=>attackDistance(a,front)===1),
    {title:'회피 · 피해 0',text:'적의 사거리에서 벗어나 공격을 피했어요\n사거리 안에 머물면 스침 피해를 받을 수 있어요',play:true,hold:true,speed:.25,done:()=>state.time>.65},
    // Retain the next checkpoint at index 4 for existing 08C saves.
    {title:'안전한 칸이 없다면',text:'빈칸 중 한 곳으로 무작위 이동해요\n이때도 3라운드 동안 다시 쓸 수 없어요\n빈칸이 없으면 발동하지 않아요'},
    {checkpoint:true,title:'이번엔 적이 회피해요',text:'첫 타격 뒤 적이 사거리 밖으로 빠져나가는 순간을 지켜보세요',enter:pursuit,play:true,hold:true,speed:.25,done:slip},
    {title:'공격이 멈췄어요',text:'회피 −0이 한 번 떴어요\n남은 공격이 있을 때 이동기로 적의 상하좌우 한 칸에 붙어 보세요',enter:remember,focus:slot},
    skill('C03','돌진을 누르세요','앞에서 예약했던 돌진을 이번에는 액션 중에 즉시 시전해 볼게요'),
    dash('적 바로 앞으로 돌진하세요','표시된 빈칸으로 들어가세요\n장애물이 사이를 막으면 추격할 수 없어요'),
    {title:'공격을 이어 갑니다',text:'적군 초상 옆에 뜨는 판정을 확인하세요',play:true,hold:true,speed:.25,done:resumed},
    {title:'추격 성공',text:'적군 초상 옆에 재조준이 떴어요\n같은 적에게 남은 공격을 이어 갔어요\n훈련 목록에서 멈춤 없이 다시 연습할 수 있어요',focus:other}
  ];
  const timed=[
    {title:'실전 연습',text:'첫 타격 직후 적이 회피해요\n시계가 멈추지 않는 동안 돌진을 써서 추격하세요',next:'도전 시작',enter:contact},
    {title:'추격하세요',text:'적이 회피하면 돌진으로 바로 앞 칸에 붙으세요',enter:pursuit,play:true,focus:'[data-skills="C03"],#stage',
      done(){
        if(slip()&&injury==null)remember();
        if(resumed())return true;
        if(!a.order?.remaining||state.phase!=='action'||a.y!==5&&a.y!==3){
          h.goto(3);return false;
        }
        return false;
      }},
    {title:'추격 성공',text:'적이 이탈한 뒤 남은 공격을 다시 연결했어요',choices:[['훈련 완료',()=>{h.goto(4);return false}]]},
    {title:'추격 기회를 놓쳤어요',text:'회피 −0이 뜬 뒤 돌진으로 적이 떠난 원래 칸에 붙어 보세요',
      choices:[['재도전',()=>{injury=undefined;h.goto(1);return false}]]}
  ];
  return {'03':deploy,'04':movements,'05':attack,'08A':info,'08B':queue,'08C':h.timed?timed:evade};
};
