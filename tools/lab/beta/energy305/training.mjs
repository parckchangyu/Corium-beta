// Keep the original, portable lesson IDs and all progress/award handlers.
// Only the field exercises opt into live orders. Mining, region and carrier
// timing labs keep their isolated clocks and fixed opponent scripts.
export async function installEnergyTraining(patch,one){
  function replaceSection(s,from,until,content){
    const start=s.indexOf(from),end=s.indexOf(until,start);
    if(start<0||end<=start)throw Error('Missing training section '+from);
    return one(s,s.slice(start,end),content);
  }
  await patch('territos/v17/expedition.js',s=>{
    s=one(s,'엘리트를 눌러 이동과 공격을 예약하세요.','엘리트마다 배치, 예측 공격, 경계 중 한 가지를 정하세요.');
    s=one(s,'예약한 행동이 순서대로 실행됩니다. 이동과 기본 공격은 바꿀 수 없지만 준비된 스킬은 직접 쓸 수 있습니다.',
      '30초 동안 엘리트가 명령에 따라 싸웁니다. 에너지가 차면 스킬을 자동으로 쓰고, 지휘관은 긴급 회피와 캡틴 필살기를 사용할 수 있습니다.');
    s=replaceSection(s,"      ['명령 순서',","      ['이동','어디까지",`      ['명령 선택','이번 라운드에 무엇을 맡길까요?',[
        ['배치','지정한 칸으로 이동한 뒤 스스로 적을 찾습니다. 적에게 다가가거나 쫓아갈 때는 이동력만큼 더 움직일 수 있습니다.'],
        ['예측 공격','지금 위치에서 선택한 한 칸만 계속 노립니다. 그 칸에 적이 들어오면 공격하고, 빠져나가면 따라가지 않습니다.'],
        ['경계','제자리에서 방어력을 적용받고 인접한 적에게 반격합니다.'],
        ['명령 교체','한 엘리트에게는 한 가지 명령만 내릴 수 있습니다. 새 명령으로 바꾸거나 예약한 명령을 다시 눌러 취소하세요.']],
        '아군 기지에서는 공격할 수 없습니다. 기지 밖으로 배치하면 도착한 뒤 스스로 교전합니다.'],
`);
    s=one(s,'이동을 누른 뒤 표시된 칸을 고르세요.','배치를 누른 뒤 표시된 칸을 고르세요.');
    s=one(s,'공격을 누르고 적이 있는 칸이나 빈칸을 고르세요. 기본 공격은 지정한 칸을 노립니다.',
      '예측 공격을 누르고 적이 있는 칸이나 빈칸을 고르세요. 이번 액션 내내 그 칸을 노립니다.');
    s=one(s,'공격을 누른 뒤 적 캐리어를 직접 선택하세요.','예측 공격을 누른 뒤 적 캐리어를 직접 선택하세요.');
    s=replaceSection(s,"        ['스침',","      ['경계','길목을",`        ['차단','장애물이나 다른 엘리트가 사선을 가리면 공격이 막힙니다. 저격 병과는 그 너머도 노릴 수 있습니다','0%'],
        ['불발','예측 공격으로 노린 칸에 적이 들어오지 않으면 피해가 없습니다','0%']],
        '한 번의 기본 위력이 20이면 방어 효과를 적용하기 전 일반 타격은 20, 예측 적중은 40입니다.'],
      ['예측과 자율','적이 움직이면 어떻게 되나요?',[
        ['현재 칸 공격','적이 지금 서 있는 칸을 지정하면 적이 머무는 동안 일반 피해를 줍니다. 다른 칸으로 떠나면 빈자리를 계속 지켜봅니다.'],
        ['빈칸 공격','적의 진입로를 읽고 빈칸을 지정하세요. 적 엘리트가 들어오면 예측 치명타를 줍니다.'],
        ['자율 교전','배치 후에는 사거리 안의 적에게 기본 공격을 합니다. 적이 멀어지면 남은 이동력으로 접근하거나 다른 적을 찾습니다. 이동력과 타격 횟수는 다음 액션에 다시 채워집니다.']],
        '적이 어디로 갈지 확실하면 예측 공격을, 여러 길로 흩어지면 배치를 활용하세요.'],
`);
    s=one(s,'기지 밖에서 경계를 누르면 이동과 공격의 순서에 관계없이 기존 명령을 모두 취소하고 현재 칸을 지킵니다. 이동이나 공격을 다시 예약하면 경계가 풀립니다.',
      '기지 밖에서 경계를 누르면 기존 명령을 교체하고 현재 칸을 지킵니다. 배치나 예측 공격을 예약하면 경계가 풀립니다.');
    s=one(s,'양쪽 모두 경계만 예약했다면 액션은 ${volleyWindow}초 동안 이어집니다. 적이 범위에 들어와야 공격합니다.',
      '경계는 이번 액션에만 적용됩니다. 다음 라운드에도 같은 칸을 지키려면 다시 경계를 선택하세요.');
    s=one(s,'기본 공격의 표적이 전사하면 사거리와 시야 안의 다음 적에게 남은 타격을 자동으로 이어갑니다. 이동기로 원래 적을 따라붙는 추격은 모든 병과가 사용할 수 있습니다',
      '자율 교전 중 기본 공격으로 적을 쓰러뜨리면 바로 다음 적에게 남은 타격을 이어갑니다. 예측 공격은 지정한 칸을 계속 노립니다.');
    s=one(s,"topic==='이동기 활용'","topic==='예측과 자율'");
    s=replaceSection(s,"        ['회피 −0',","      ];\n      return '<div class=\"followBoards\">",`        ['현재 칸','적이 아직 자리에 있으면 일반 타격',3,-1,[7]],
        ['불발','적이 떠나면 지켜보던 칸은 비어 있음',3,6,[6]],
        ['예측 적중','미리 노린 빈칸에 적이 들어오면 두 배 피해',3,-1,[7]]
`);
    return s;
  });
  await patch('territos/factions/roles.js',s=>one(s,
    '기본공격 대상이 죽으면 남은 타격을 사거리와 시야 안의 다음 적에게 이어갑니다',
    '자율 교전 중 기본 공격으로 적을 처치하면 다음 적에게 곧바로 남은 타격을 이어갑니다'));
  await patch('territos/v17/skill-catalog.js',s=>one(s,'먼저 이동하고 공격을 예약하세요','적이 접근할 길목으로 배치하세요'));
  await patch('beta-portal.js',s=>{
    // Exercise setup is repeated on checkpoint review or after resuming.
    s=one(s,"    if(!state)throw Error('Invalid training squad');",`    if(!state)throw Error('Invalid training squad');
    state.energyCombat=['03','04','05','06','07','08A','08B','08C','09D'].includes(session.id);`);
    s=one(s,"    $('fieldName').textContent='실전 모의전';","    state.energyCombat=true;\n    $('fieldName').textContent='실전 모의전';");
    s=one(s,"chains=sum('trainingChains'),casts=sum('trainingCasts')","casts=sum('trainingCasts')");
    s=replaceSection(s,"      row('전술 연계',","    ];\n    root.dataset.view='report'",String.raw`      row('예측 공격','예측 적중 '+predictions+'타',
        predictions?'다음 교전에서도 적이 들어올 빈칸을 먼저 노려 보세요':
        '적이 어느 길로 올지 불확실하면 배치로 접근을 맡겨 보세요'),
      row('실시간 대응','액션 중 스킬 '+casts+'회　·　필살기 '+(state.commanders[0].spent?'사용':'미사용'),
        casts?'에너지가 100이 되면 조건에 따라 스킬이 발동해요':
        '예고된 공격을 피하려면 액션 중 긴급 회피를 눌러 보세요')
`);
    s=one(s,"['공격과 순서','이동과 공격 순서를 바꿔 봐요']","['배치와 예측 공격','명령을 교체하고 자율 교전을 확인해요']");
    s=one(s,"['공격 판정','예측 공격과 사거리 이탈을 실험해요']","['공격 판정','적이 들어올 칸을 읽고 예측 적중에 도전해요']");
    s=one(s,"['병과와 스킬','여섯 병과의 전투를 보고 스킬을 써 봐요',['병과별 전투와 스킬','명령 ① ② ③','긴급 회피와 추격']]",
      "['병과와 스킬','패시브와 자동 액티브를 익히고 위험에서 벗어나요',['병과별 전투와 패시브','에너지와 자동 액티브','긴급 회피']]");
    s=one(s,'실전 연습 · 멈춤 없이 추격','실전 연습 · 멈춤 없이 회피');
    s=one(s,'이동과 공격, 경계, 채굴 규칙을 찾아보세요','배치와 예측 공격, 경계, 채굴 규칙을 찾아보세요');
    // Keep controls in the same order as the actual field. Previewing the
    // assigned skill opens information and must not reserve an order.
    s=replaceSection(s,'  const skill=(key,title,text)=>tap(', '  function choose(p,label,title,text,run,done){','');
    s=replaceSection(s,"  const dash=(title,text)=>choose(target,", "  const ready=()=>tap(", '');
    s=one(s,'①은 첫 번째 명령이에요','배치를 예약했어요');
    s=one(s,'양쪽 명령이 동시에 실행돼요','실전 액션은 30초예요. 양쪽이 동시에 움직여요');
    s=one(s,"done:()=>state.phase==='action'&&b.y===3&&state.time>=1.5","done:()=>state.phase==='action'&&a.y===front.y&&b.y===target.y");
    s=one(s,'다음 커맨드에서 이 거리를 이용해 볼게요','배치 후엔 적에게 다가가며 자동으로 공격해요');
    s=one(s,'다음 명령을 준비하세요','배치를 마쳤어요');
    s=one(s,'let a,b,injury,shots,escaped;','let a,b;');
    s=one(s,'다시 이동을 선택하세요','다시 배치를 선택하세요');
    s=one(s,"mode('move','이동을 누르세요','이동력 2로","mode('move','배치를 누르세요','이동력 2로");
    s=one(s,'이동을 다시 누르세요','배치를 다시 누르세요');
    s=one(s,"function contact(){\n    setup();lock();showCaptain(a);","function contact(){\n    setup();planGuard(b);lock();showCaptain(a);");
    s=one(s,'enter(){setup();lock()},focus:other','enter(){setup();planGuard(b);lock()},focus:other');
    s=one(s,"mode('attack','공격을 누르세요','공격할 수 있는 칸이 표시돼요')","mode('attack','예측 공격을 누르세요','노릴 수 있는 칸이 표시돼요')");
    s=replaceSection(s,"    {checkpoint:true,title:'이동과 공격을 이어 보세요',","  const passive='[data-info-elite",String.raw`    {checkpoint:true,title:'한 번에 명령 하나',text:'배치를 누르고 옆 칸을 정하세요\n이번에는 준비 전에 명령을 바꿔 볼게요',enter:contact,focus:'[data-mode="move"]',done:()=>a.mode==='move'},
    move(flank,'옆 칸에 배치하세요','옆 칸에 이동 잔상이 생겨요'),
    mode('attack','예측 공격을 누르세요','지금 있는 칸에서 노릴 수 있는 곳이 보여요'),
    fire('배치를 공격으로 바꾸세요','통뼈가 서 있는 칸을 누르세요'),
    {title:'예측 공격만 남았어요',text:'마테오는 옆 칸으로 이동하지 않아요\n지금 위치에서 선택한 칸을 계속 노려요',focus:'[data-mode="attack"]'},
    ready(),
    {title:'제자리에서 첫 타격',text:'다른 적이 다가와도 지정한 칸만 노려요',...firstHit},
    {checkpoint:true,title:'이번엔 배치를 유지하세요',text:'배치를 누르세요\n마테오가 이동한 뒤 직접 적을 찾을 거예요',enter:contact,focus:'[data-mode="move"]',done:()=>a.mode==='move'},
    move(flank,'같은 옆 칸에 배치하세요','예측 공격을 따로 예약할 필요가 없어요'),
    ready(),
    {title:'이동 후 자동 공격',text:'마테오가 도착한 뒤 사거리 안의 적을 스스로 공격해요',...firstHit},
    {title:'어디에 배치할까요?',text:'배치가 끝나면 이동력만큼 더 움직이며 싸워요\n적의 목적지가 보이면 예측 공격을 노려 보세요'}
  ];
`);
    s=replaceSection(s,"    {checkpoint:true,restore(){contact();b=h.spawn('U01',5,5)}","  // Append after the existing checkpoints",String.raw`    {checkpoint:true,title:'마테오의 자동 액티브',text:'스킬 이름을 눌러 발동 조건을 확인하세요\n명령은 예약되지 않아요',
      enter:contact,focus:'[data-energy-skill]',done:()=>eliteInfo==='active/'+CoriumEnergy.skill(a)},
    {title:'엘리트마다 자동 액티브 하나',text:'공통 또는 세력 전용 스킬을 하나씩 갖고 있어요\n에너지가 100이고 조건이 맞으면 스스로 사용해요'},
    {title:'전투에서 알아볼까요?',text:'세력과 병과 패시브는 그대로 적용돼요\n개인 패시브는 보유한 엘리트에게만 있어요'}
  ];
`);
    s=one(s,"back=h.spawn('B17',5,4,1);planAttack(a,b,b);","back=h.spawn('B17',5,4,1);state.ready[1]=false;planGuard(b);planGuard(back);lock();");
    s=one(s,'기본 공격으로 적을 처치하면 사거리와 시야 안의 다른 적에게 남은 타격을 이어 가요',
      '돌격 병과는 자율 교전 중 적을 쓰러뜨리면 곧바로 다음 적에게 남은 타격을 이어 가요');
    s=one(s,'      planMove(ally,{x:5,y:4});',"      planGuard(ally);");
    s=one(s,'enter(){hidePanels();phaseAction()},\n    done:()=>done()','enter(){hidePanels();if(state.phase===\'command\')phaseAction();if(a.id===\'U17\')state.time=CFG.action-1.25},\n    done:()=>done()');
    s=one(s,"    showCaptain(a);\n  }\n  const lesson=","    state.ready[1]=false;planGuard(b);planGuard(back);lock();showCaptain(a);\n  }\n  const lesson=");
    s=one(s,"mode('attack','공격을 누르세요','저격의 기본 공격","mode('attack','예측 공격을 누르세요','저격의 기본 공격");
    s=replaceSection(s,'  const queue=[\n    {checkpoint:true,title:\'세 명령을 이어 보세요\'',"  return {'03':deploy",String.raw`  function powerLesson(){
    drill('U05');
    b=h.spawn('B01',4,4,1);
    state.ready[1]=false;planAttack(b,a,a);lock();
    // Begin just short of the threshold. Damage and charge still go through
    // the live engine, including the stun and actual energy reset.
    a.energy=94;
    showCaptain(a);
  }
  const queue=[
    {checkpoint:true,title:'에너지가 94예요',text:'강타를 눌러 조건을 확인하세요\n이번 실습은 충전이 거의 끝난 상태로 시작해요',
      enter:powerLesson,focus:'[data-energy-skill="C01"]',done:()=>eliteInfo==='active/C01'},
    {title:'공격과 피격으로 충전',text:'액션 중에는 시간이 흘러도 에너지가 차요\n스킬을 예약하지 않고 전투를 시작해 보세요'},
    {...ready(),enter:hidePanels},
    {title:'강타 자동 발동',text:'에너지 100에서 가까운 적에게 강타를 써요\n적이 잠시 기절하는 모습을 보세요',play:true,hold:true,follow:.3,
      done:()=>a.energyPulse?.id==='C01'},
    {title:'에너지를 다시 모아요',text:'스킬을 쓰면 에너지를 소모해요\n남은 에너지는 다음 라운드로 이어져요',enter:()=>showCaptain(a),focus:'[data-energy-skill]'}
  ];
  function incoming(){
    setup(front,{x:4,y:4});planAttack(b,a,a);lock();phaseAction();showCaptain(a);
  }
  const dodge='[data-skills="C09"]';
  const escaped=()=>FieldAbilities.status(a,'C09').remaining>0;
  const evade=[
    {checkpoint:true,title:'통뼈가 이 칸을 노려요',text:'액션을 잠시 멈췄어요\n긴급 회피는 지휘관이 직접 사용해요',enter:incoming},
    tap('긴급 회피를 누르세요','주변 8칸 중 적 사거리 밖의 빈칸으로 우선 이동해요',dodge,escaped),
    {title:'노린 칸을 벗어났어요',text:'적의 예측 공격은 처음 정한 칸만 노려요\n자리를 옮긴 마테오를 따라가지 않아요',play:true,hold:true,speed:.5,done:()=>state.time>.65},
    {title:'다시 쓰려면 3라운드',text:'안전한 칸이 없으면 주변 빈칸 중 한 곳으로 이동해요\n빈칸이 없으면 발동하지 않아요'},
    {checkpoint:true,title:'다시 한 번 피하세요',text:'이번엔 설명을 기다리지 않고 직접 눌러 보세요',enter:incoming,focus:dodge,done:escaped},
    {title:'회피 성공',text:'자동 스킬과 별개로 긴급 회피를 쓸 수 있어요\n훈련 목록에서 멈춤 없이 연습해 보세요'}
  ];
  const timed=[
    {title:'실전 연습',text:'액션이 시작되면 3초 안에 긴급 회피를 누르세요',next:'도전 시작',enter:contact},
    {title:'지금 피하세요',text:'긴급 회피를 눌러 적이 노리는 칸을 벗어나세요',enter:incoming,play:true,focus:dodge,
      done(){if(escaped())return true;if(state.time>=3){h.goto(3);return false}return false}},
    {title:'회피 성공',text:'시간 안에 공격 범위를 벗어났어요',choices:[['훈련 완료',()=>{h.goto(4);return false}]]},
    {title:'다시 도전해 볼까요?',text:'액션이 시작되면 긴급 회피 아이콘이 나타나요',
      choices:[['재도전',()=>{h.goto(1);return false}]]}
  ];
`);
    // Attack never follows the unit from the original tile. The three
    // touch choices and prediction exercise checkpoint remain compatible.
    s=replaceSection(s,"    {title:'스침 · 50%',","    {checkpoint:true,title:'빈칸 옆에 적이 있어요'",String.raw`    {title:'떠난 적에게는 피해가 없어요',text:'사거리 안에 있어도 선택한 칸만 노려요\n다른 적이 들어오면 그 적이 맞아요',next:'근접 공격 보기'},
    {checkpoint:true,title:'이번에는 근접 공격이에요',text:'존 머서의 사거리는 한 칸이에요\n바로 앞의 통뼈가 한 칸 물러나요',
      enter(){field('U01');enemy('B01',gate,rear);planAttack(hero,gate)},
      tiles:[mark(gate,'공격'),mark(rear,'도착')],next:'공격 보기'},
    watch(1.15),
    {title:'머서는 제자리를 지켜요',text:'예측 공격은 지정한 칸에 적이 다시 들어오길 기다려요\n이동하며 싸우려면 배치를 선택하세요',next:'빈칸 공격 보기'},
`);
    s=one(s,'옆 칸에 있는 통뼈에게는 스침도 발생하지 않아요','옆 칸에 있는 통뼈에게는 피해를 주지 않아요');
    s=one(s,"enter(){field();enemy('B01',side);planAttack(hero,rear)}",
      "enter(){field();const u=enemy('B01',side);state.ready[1]=false;planGuard(u);state.ready[1]=true;planAttack(hero,rear)}");
    s=one(s,"enter(){field();enemy('B01',rear);planMove(h.spawn('U01',right.x,right.y),gate);planAttack(hero,rear)}",
      "enter(){field();const u=enemy('B01',rear);state.ready[1]=false;planGuard(u);state.ready[1]=true;planMove(h.spawn('U01',right.x,right.y),gate);planAttack(hero,rear)}");
    s=one(s,"...mode('attack','공격을 누르세요','통뼈가 표시된","...mode('attack','예측 공격을 누르세요','통뼈가 표시된");
    s=one(s,'공격을 눌러 적중에 도전하세요','예측 공격을 눌러 적중에 도전하세요');
    s=replaceSection(s,"    {title:()=>success()?'예측 성공","      get choices(){return success()",String.raw`    {title:()=>success()?'예측 성공 · 200%':hero.shotsFired?'현재 칸에만 타격':'불발',
      text:()=>success()?'통뼈의 이동을 정확히 읽었어요\n적이 들어올 빈칸을 노려 두 배의 피해를 줬어요':
        hero.shotsFired?'적이 떠난 뒤에는 그 칸에 피해를 줄 수 없어요\n이번엔 통뼈가 들어올 빈칸을 노려 보세요':
        '통뼈가 그 칸으로 가지 않았어요\n마테오와의 거리가 한 칸 가까워지는 곳을 찾아보세요',
`);
    s=one(s,'예약한 명령은 모두 취소돼요','이전에 예약한 명령이 경계로 바뀌어요');
    s=one(s,"...mode('move','먼저 이동을 누르세요','이동과 공격을 예약한 뒤 경계로 바꿔 볼게요')",
      "...mode('move','먼저 배치를 누르세요','옆 칸으로 이동을 예약한 뒤 경계로 바꿔 볼게요')");
    s=replaceSection(s,"    mode('attack','공격을 누르세요','이동 명령 뒤에","    closeUp('먼저 들어온 적을 공격해요'",String.raw`    stance(),
    {title:'경계만 남았어요',text:'배치 대신 현재 칸을 지킬 거예요\n인접한 여덟 칸에 적이 들어오면 공격해요',focus:'[data-mode="guard"]',next:'진입 막기'},
    ready(),
`);
    s=replaceSection(s,"    {title:'장다리의 체력이 줄었어요'", "  ];\n  return {'06':shots",String.raw`    {title:'통로를 지켰어요',text:'경계는 이번 액션에만 유지돼요\n다음 라운드에도 버티려면 경계를 다시 선택하세요'}
`);
    s=one(s,'let hero,first,second,last;','let hero,first,second;');
    s=replaceSection(s,"    {checkpoint:true,...mode('move','적 캐리어의 체력이 5 남았어요'", "    {left:true,title:'적 캐리어를 누르세요'",String.raw`    {checkpoint:true,...mode('attack','적 캐리어의 체력이 5 남았어요','지금 위치에서 선체까지 두 칸이에요\n예측 공격을 누르세요'),
      enter(){h.start();state.carrierHP[1]=5;hero=spawn('U10',firingLane);showCaptain(hero)}},
`);
    return one(s,"...mode('move','이번엔 기지 밖에 있어요','이동을 눌러 먼저 아군 기지로",
      "...mode('move','이번엔 기지 밖에 있어요','배치를 눌러 먼저 아군 기지로");
  });
}
