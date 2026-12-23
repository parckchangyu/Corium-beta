// Campaign rosters are independent of the recruit and reward tables. Entry
// zero is the captain, never a guaranteed draw. Each menu uses the same
// opponent and five cards as its battle, including repeat attempts.
const CampaignMissions=(()=>{
  // Columns are regional STAGE 1–5, rows in campaign region order.
  const squads={
    union:[
      'U01 U06 U10 U16 U17','U06 U08 U11 U16 U17','U10 U01 U13 U18 U20','U08 U07 U09 U14 U17','U02 U05 U08 U10 U16',
      'U04 U05 U07 U16 U20','U07 U01 U03 U11 U15','U12 U02 U11 U16 U17','U05 U11 U13 U15 U18','U13 U03 U07 U09 U16',
      'U17 U01 U04 U15 U16','U16 U06 U07 U08 U17','U09 U01 U03 U06 U16','U11 U06 U14 U17 U19','U14 U03 U05 U09 U20',
      'U19 U04 U11 U14 U17','U18 U06 U13 U16 U19','U15 U02 U12 U13 U17','U20 U01 U10 U12 U15','U03 U02 U06 U10 U17',
    ],
    black_comet:[
      'B01 B06 B12 B15 B20','B06 B04 B07 B11 B14','B03 B01 B11 B15 B20','B15 B01 B05 B09 B20','B07 B04 B08 B12 B19',
      'B04 B02 B14 B19 B20','B05 B12 B13 B17 B20','B09 B04 B05 B13 B15','B10 B03 B06 B14 B18','B12 B01 B08 B09 B14',
      'B17 B03 B11 B16 B19','B16 B05 B10 B11 B19','B11 B02 B04 B09 B16','B18 B07 B11 B13 B17','B08 B01 B09 B10 B13',
      'B20 B04 B05 B13 B14','B13 B03 B10 B12 B17','B14 B03 B04 B06 B09','B19 B04 B06 B09 B20','B02 B04 B11 B14 B18',
    ],
    astra:[
      'A02 A07 A11 A15 A17','A07 A06 A11 A13 A14','A11 A02 A06 A18 A19','A15 A04 A05 A09 A14','A01 A03 A07 A10 A16',
      'A04 A11 A13 A17 A20','A05 A06 A08 A11 A20','A09 A01 A08 A13 A18','A06 A07 A11 A14 A15','A03 A05 A09 A13 A15',
      'A17 A05 A07 A16 A18','A16 A01 A07 A10 A18','A12 A02 A04 A06 A11','A14 A02 A07 A08 A10','A13 A07 A12 A15 A19',
      'A19 A01 A07 A11 A16','A08 A02 A05 A10 A13','A10 A07 A12 A13 A18','A18 A01 A09 A13 A14','A20 A03 A07 A10 A13',
    ],
    monarch:[
      'M02 M06 M13 M16 M20','M06 M02 M04 M13 M18','M13 M03 M05 M18 M19','M16 M04 M05 M12 M15','M07 M03 M09 M13 M19',
      'M04 M02 M08 M17 M19','M05 M10 M13 M15 M17','M12 M03 M07 M11 M16','M08 M07 M13 M15 M18','M03 M01 M07 M11 M12',
      'M19 M01 M08 M16 M20','M17 M03 M09 M13 M16','M14 M04 M11 M12 M15','M10 M13 M14 M17 M19','M09 M01 M10 M12 M15',
      'M20 M01 M08 M10 M19','M01 M07 M09 M13 M17','M15 M06 M09 M12 M20','M18 M01 M12 M15 M19','M11 M03 M13 M14 M17',
    ],
  };
  // A side objective records this sortie only. It never gates a win, payout,
  // first-clear record, equipment drop or access to the following mission.
  const objectives=[
    ['첫 수송선','중앙 입고 60','중앙 대형 광산에서 코리움 60을 운반하세요','캐리어에서 1번 광산 경로를 켜고 채굴 칸 옆에 엘리트를 세우세요',60,s=>s.richDeposits[0]],
    ['호송 작전','경계 타격 3회','경계로 적에게 3회 피해를 주세요','7라운드부터 중앙을 비우면 적이 캐리어를 노립니다. 짐을 실은 아군 곁에서 경계하세요',3,(_,m)=>m.guard],
    ['두 갈래 전선','전방 집결 2기','아군 엘리트 2기가 함께 기지 밖에서 액션을 마치세요','중앙 광산의 두 채굴 칸을 나눠 지키고 기지로 돌아갈 길을 남겨 두세요',2,(_,m)=>m.front],
    ['사선 돌파','적 선체 피해 120','적 캐리어에 피해 120을 누적하세요','저격수와 같은 줄을 벗어나 적 정박지에 진입한 뒤 선체를 공격하세요',120,s=>s.carrierMaxHP-s.carrierHP[1]],
    ['마지막 부두','선체 600 이상','전투가 끝날 때 아군 캐리어 체력을 600 이상 남기세요','7라운드부터 기습에 대비하세요. 적이 선체에 붙기 전에 기지 앞에서 길을 막으세요',600,s=>s.carrierHP[0]],

    ['낙석 지대','암석 1개 파괴','아군이 암석 1개를 직접 파괴하세요','3라운드마다 낙석이 생깁니다. 길을 막은 암석을 공격해 수송로를 여세요',1,(_,m)=>m.rocks],
    ['우회 수송','광산 2곳 입고','서로 다른 광산 2곳에서 캐리어까지 운반하세요','7라운드 전에 중앙을 지키세요. 경로를 바꾸면 채굴이 다시 시작되니 짐을 실은 뒤 바꾸세요',2,(_,m)=>m.origins.size],
    ['깨진 엄폐물','적 엘리트 1기 처치','적 엘리트 1기를 처치하세요','적 캡틴은 저격수입니다. 암석 뒤에서도 같은 가로줄과 세로줄은 피하세요',1,s=>kills(s)],
    ['골짜기 매복','적중 1회','적 엘리트의 이동을 예측해 적중 피해를 주세요','길이 좁아지는 곳을 찾고 적이 들어올 빈칸에 공격을 예약하세요',1,(_,m)=>m.predictions],
    ['채석장 돌파','필살기 1회','아군 캡틴의 필살기를 사용하세요','9라운드부터 기습에 대비하세요. 캡틴을 지켜 11라운드에 필살기로 받아치세요',1,s=>Number(!!s.commanders?.[0]?.spent)],

    ['공명의 시작','공명 채굴 2곳','서로 다른 광산 2곳에서 공명 중에 채굴을 마치세요','공명 광산은 더 빨리 캘 수 있습니다. 다음 공명 광산으로 이동할 시간을 계산하세요',2,(_,m)=>m.resonance.size],
    ['수송로 차단','적 수송 2회 차단','코리움을 운반 중인 적 트루퍼 2기를 처치하세요','7라운드부터 중앙을 호위하고 짐을 실은 적이 지나갈 길목을 노리세요',2,(_,m)=>m.convoy],
    ['숲의 눈','중앙 입고 240','중앙 대형 광산에서 코리움 240을 운반하세요','적 저격수는 장애물 너머를 노립니다. 중앙 두 채굴 칸 중 사선 밖에 있는 쪽을 엄호하세요',240,s=>s.richDeposits[0]],
    ['빈틈을 찾아','적 엘리트 2기 처치','적 엘리트 2기를 처치하세요','공명 광산에 적이 몰리기 전에 뒤처진 적 하나에 공격을 집중하세요',2,s=>kills(s)],
    ['세 갈래 광맥','광산 3곳 입고','세 광산에서 각각 한 번 이상 코리움을 운반하세요','10라운드부터 기습에 대비하세요. 공명 순서를 따라 수송로를 번갈아 여세요',3,(_,m)=>m.origins.size],

    ['맥동의 경계','맥동 대응 3회','전방에 아군을 두고 아군 엘리트 전원이 맥동을 피하는 라운드를 3회 만드세요','기지 밖에 엘리트가 한 기 이상 있어야 합니다. 경보가 울리면 액션 종료 전에 위험 칸을 벗어나세요',3,(_,m)=>m.safe],
    ['이동 기지','캐리어 이동 1회','캐리어를 다른 정박지로 한 번 이동하세요','7라운드 전에 중앙을 엄호하세요. 예상 진입로가 위험하면 빈 정박지로 기지를 옮기세요',1,(_,m)=>m.sails],
    ['삼각 포위','전방 집결 3기','아군 엘리트 3기가 함께 기지 밖에서 액션을 마치세요','저격 사선을 피해 서로 다른 줄로 진입하세요. 맥동 직후가 집결 기회입니다',3,(_,m)=>m.front],
    ['돌파구','적 선체 피해 400','적 캐리어에 피해 400을 누적하세요','적이 경보 지역을 우회할 때 측면으로 파고드세요. 선체는 정박지 네 칸에서만 공격할 수 있습니다',400,s=>s.carrierMaxHP-s.carrierHP[1]],
    ['핵심부 공방','적 캐리어 격침','적 캐리어를 격침하세요','7라운드부터 기습에 대비하세요. 기지를 지킬 한 기를 남기고 나머지 두 기로 적 선체를 공략하세요',1,s=>Number(s.carrierHP[1]<=0)]
  ];
  function kills(match){
    return match.captains.reduce((count,u)=>count+(u.side===0?u.eliteKills||0:0),0);
  }
  function plan(stage,enemy){
    const [title,short,goal,hint,required,read]=objectives[stage-1];
    return {title,short,goal,hint,required,read,deck:squads[enemy][stage-1].split(' ')};
  }
  // Keep field, review and settlement on the very same objective readers.
  // On STAGE 5 the hull threshold can still be lost, even after a full round.
  const labels=['중앙 입고','경계 타격','전방 집결','선체 공격','선체 유지',
    '암석 파괴','광산 입고','적 처치','예측 적중','필살기',
    '공명 채굴','수송 차단','중앙 입고','적 처치','광산 입고',
    '맥동 회피','기지 이동','전방 집결','선체 공격','적 격침'];
  function measure(match){
    if(!match?.missionStats||match.matchMode!=='campaign'||match.rival)return null;
    const row=objectives[match.stageId-1];
    if(!row)return null;
    const required=row[4],actual=Math.max(0,row[5](match,match.missionStats));
    return {value:Math.floor(actual+1e-8),required,done:actual+1e-8>=required};
  }
  function progress(match){
    const measured=measure(match);
    return measured&&{...plan(match.stageId,match.teams[1]),...measured};
  }
  function counter(match){
    const m=measure(match);
    if(!m)return null;
    const keep=match.stageId===5,met=m.done&&!keep;
    const label=labels[match.stageId-1],prefix=met?'✓ ':keep?'◇ ':'☆ ';
    const count=keep?m.value+(m.done?' ≥ ':' < ')+m.required:m.value+'/'+m.required;
    return {text:prefix+label+' '+count,met,goal:objectives[match.stageId-1][2]};
  }
  function result(match){
    const r=progress(match);
    if(!r)return '';
    return `<p class="missionOutcome" data-goal="${r.done?'done':'miss'}"><strong>선택 목표 ${r.done?'달성':'미달성'}</strong> · ${r.short}<span>${r.value} / ${r.required}</span></p>`;
  }
  return {plan,progress,result,counter};
})();
