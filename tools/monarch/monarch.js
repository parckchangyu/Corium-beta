// Season 1 roster shared between the reference catalog and the BETA player.
// generation, callsign, class, HP, ATK, DEF%, SPD, MOV, RNG, cost, personal, common, royal, title, tactic, counter, silhouette, inherited memory
const MonarchRoster=(()=>{
  const data=[
    [7,'아르덴','수호',365,104,22,209,4,1,240,'screen','C07','SM01','교대 호위','앞선 기사의 경로를 밟아 후속대의 진입을 지킨다','지원 범위에서 멀어지면 호위할 수 없다','왕관형 가로 눈금과 왼팔의 접이식 문장판','일곱 번째 기체도 첫 호위 때 흠집 난 문장판을 물려받았다.'],
    [4,'로웬','수호',340,112,19,222,4,1,225,'brace','C04','FM01','선두 기수','다음 기사가 진입할 빈칸을 깃발로 지정한다','표시한 칸을 적이 차지하면 교대가 막힌다','비대칭 망토와 어깨의 짧은 쌍기','기수의 깃발은 대관식마다 한 줄씩 짧아진다.'],
    [9,'발테르','수호',410,97,24,198,3,1,260,'shell','C07',null,'행군 방벽','사격을 받아 내며 짧은 거리씩 전진한다','따로 전진한 돌격대를 따라잡기 어렵다','삼각 투구와 포개지는 날개형 장갑','이전 여덟 대의 이동 기록이 오른쪽 날개 안에 남아 있다.'],
    [2,'에크란','수호',310,117,18,232,4,1,195,'linked','C03',null,'측면 동행','측면으로 돌아 아군이 있는 길목에 합류한다','혼자 정면에 서면 연계가 끊어진다','낮은 이마선과 평행한 두 줄의 동력축','짝을 잃은 첫 원정의 귀환 경로를 매번 가장 먼저 계산한다.'],
    [6,'카이르','돌격',292,137,15,248,5,1,245,'charge','C01','FM02','선봉 기사','두 칸 이상 달려 적이 물러날 칸을 선점한다','진입로가 막히면 첫 공격 기회를 잃는다','앞으로 기운 뿔 하나와 뒤꿈치 가속기','여섯 대가 남긴 최고 기록은 모두 후발대를 기다린 시간이다.'],
    [3,'벨릭','돌격',269,129,13,257,5,1,210,'finish','C03',null,'교대 추격','앞선 기사가 다치게 한 적의 퇴로로 이동한다','온전한 적을 혼자 상대하기 어렵다','갈라진 턱받이와 짧은 등 지느러미','선대의 추격 명령서에는 늘 돌아올 길이 먼저 적혀 있다.'],
    [8,'이솔트','돌격',285,135,17,237,4,1,230,'linked','C08','FM02','후속 돌파','표식을 이용해 먼저 들어간 아군 옆에 붙는다','동료가 먼저 이탈하면 화력이 떨어진다','긴 은색 술과 양쪽 허리의 회전 노즐','동료와 같은 박자로 맞춘 관절음을 여덟 번째 몸에서도 지켰다.'],
    [5,'제른','돌격',246,131,12,246,5,1,185,'lone','C04',null,'독립 전위','옆길로 우회해 뒤따르는 적을 분리한다','장시간 고립되면 철수하기 어렵다','모서리를 깎은 면갑과 비스듬한 편측 견갑','사라진 선대가 보낸 마지막 좌표를 매 원정마다 경유한다.'],
    [17,'트리스','돌격',324,128,19,216,4,1,250,'brace','C01',null,'돌파 유지','첫 진입 뒤 다음 기사가 올 때까지 버틴다','먼 거리에서 체력을 잃으면 접근이 늦어진다','세로 홈이 난 금빛 면갑과 두꺼운 정강이 덮개','동력축 안쪽에는 선대 열여섯 기의 서명이 남아 있다. 트리스는 후속대가 모두 돌아온 뒤에야 자기 이름을 새긴다.'],
    [2,'레온','돌격',265,141,13,240,4,1,215,'drill','C08',null,'전열 분쇄','두꺼운 전열 한 곳에 집중해 틈을 낸다','빈칸으로 유인당하면 격노를 낭비한다','사자 갈기형 방열판과 금빛 턱선','두 번째 몸으로 깨어나 가장 먼저 닳은 선대의 방열판을 찾았다.'],
    [4,'오르트','돌격',238,121,12,264,5,1,170,'charge','C03',null,'선행 정찰','다음 라운드의 진입선을 먼저 긋고 이탈한다','속박에 걸리면 생존하기 어렵다','바람을 가르는 매끈한 반월형 정수리','가장 짧은 항로마다 뒤에 오는 기사를 위한 여백을 남긴다.'],
    [3,'헤리온','화력',267,126,14,223,4,3,245,'sight','C08','SM02','이동 관측','진입 지점 너머의 후열을 겨냥해 돌파를 돕는다','바로 옆에 적이 붙으면 거리 보정이 끊긴다','수평 관측창과 접히는 견갑 조준환','세 번째 관측창 아래로 첫 전장의 수평선을 새겼다.'],
    [3,'셀윈','화력',258,134,13,229,4,2,205,'linked','C04',null,'근접 화력 지원','돌격대에 붙어 짧은 사선을 확보한다','밀어낼 공간이 없으면 이탈이 느리다','둥근 겹투구와 옆을 향한 앰버 렌즈','선대가 쓰던 시야 보정값을 동료들의 눈높이에 맞춰 두었다.'],
    [5,'라비엔','제어',298,117,17,232,4,2,225,'linked','C05','FM01','진입로 지정','옆길을 막고 빈칸에 후속대를 위한 표식을 남긴다','길이 갈라진 곳에서는 한쪽만 묶을 수 있다','길게 늘인 한 줄 기와 손목 신호등','첫 깃발 끝자락에는 이제 없는 다리의 좌표가 박혀 있다.'],
    [5,'타렌','제어',305,118,16,218,4,1,220,'brace','C04','SM02','진형 분리','적을 한 칸 밀어낸 뒤 모여드는 지점을 예고한다','예고 구역을 벗어나는 적에게 약하다','양 어깨의 동심원 공진판과 짧은 턱가리개','기억을 넘길 때마다 울림의 길이가 한 박자씩 늘었다.'],
    [1,'니벨','제어',242,106,13,249,5,2,180,'lone','C05',null,'외곽 봉쇄','바깥길을 먼저 잡아 상대의 합류를 늦춘다','주력 부대와 같이 움직이면 장점이 줄어든다','흠집 없는 무광 은색 면갑과 가느다란 안테나','처음 깨어난 날, 계승 기록은 비어 있었다. 니벨이 직접 새긴 첫 경로는 동료들을 데리고 돌아온 길이다.'],
    [2,'가렌스','제어',280,122,15,230,4,1,200,'finish','C01',null,'빈틈 차단','후퇴가 예상되는 칸을 먼저 공격하도록 예약한다','상대가 자리를 지키면 예측이 빗나간다','비스듬한 삼중 차광판과 검은 무릎 고리','초대가 예측을 빗맞힌 칸만 따로 모아 매일 퇴로를 다시 계산한다.'],
    [3,'브레아','제어',259,116,14,241,4,2,195,'shell','C05',null,'후열 차단','예측 사격과 속박을 다른 시점에 써서 퇴로를 닫는다','기동력이 낮은 적에게는 실익이 작다','옆으로 열린 월계형 수신기와 가느다란 팔 덮개','이전 기체의 고장 난 수신기를 월계 장식으로 남겼다.'],
    [4,'엘리온','지원',291,98,17,229,4,2,225,'medic','C07','SM01','궤도 정비','부상한 선봉과 함께 이동하며 보호막으로 교대 시간을 번다','지원 대상을 앞질러 나가면 수리하지 못한다','짧은 장갑 치마와 등 뒤의 접이식 정비 팔','지난 세대가 끝내 고치지 못한 관절 하나를 늘 지니고 있다.'],
    [2,'밀렌','지원',247,102,14,238,4,2,180,'workshop','C03',null,'시종 호송','운반로로 빠르게 복귀해 시종과 후속대에 합류한다','혼자 길목을 지킬 화력이 부족하다','둥근 눈창 두 개와 등쪽의 공구 수납 날개','구출한 시종들의 호출음을 출격 신호로 쓴다.']
  ];
  return data.map(([generation,title,role,hp,atk,def,spd,mov,rng,cost,trait,common,royal,specialty,tactics,weakness,outline,memory],i)=>({
    id:'M'+String(i+1).padStart(2,'0'),name:(generation===1?'초대':'제'+generation+'대')+' '+title,
    faction:'monarch',role,attack_type:rng===1?'근접':'원거리',hp,atk,defense:def/100,spd,mov,rng,cost,
    personalPassives:[trait],activeSkills:['C09',common,...royal?[royal]:[]],growthModifiers:{},specialty,tactics,weakness,
    art:'날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. '+outline+' 모양을 강조한다.',
    memory
  }));
})();
UNITS.push(...MonarchRoster);
FactionRegistry.register({
  id:'monarch',n:'모나크',english:'Monarch',lore:'테리토스 외부에서 온 자율 지능 기계 기사단',
  archive:['왕실의 기사들은 기체가 바뀌어도 이름과 기동 기록을 물려받는다. 천공성채에서 출격한 시종은 코리움을 운반한다.','선봉의 이동을 기억해 후속 기사가 한발 앞서 진입한다. 길목이 막히면 교대가 끊어진다.'],
  color:'#e3cea0',obj:'인장',kind:'crown',token:'인장',active:false,released:false,recruitable:false,
  carrier:{art:'monarch'},trooper:{art:'monarch'},visuals:{rig:'M',heights:MonarchRoster.map(()=>49),back:'monarch-back.webp',hull:'monarch-hulls.webp'},
  audio:{flip:'metal',passive:'succession'},passives:['succession'],ai:{},balance:{stride:10,inherit:20},elites:MonarchRoster.map(u=>u.id)
});
// The catalog preview adds Monarch here. The BETA adapter registers it as a playable faction.
const reviewFactions=()=>[...FactionRegistry.active(),FactionRegistry.get('monarch')];
const Succession=(()=>{
  const same=(a,b)=>a.x===b.x&&a.y===b.y;
  const marks=()=>state.royalMarks??=[];
  // round is the first usable round, never an expiry. A record is local
  // to the issuing side, knight and square. Repeated passes do not stack.
  const eligible=(u,p,m)=>m.side===u.side&&m.owner!==u.id&&same(m,p)&&m.round<=state.round;
  const active=(u,p)=>marks().some(m=>eligible(u,p,m));
  function tint(u){
    if(u.royalTint!=null)return u.royalTint;
    // Fallback for isolated previews with no real deployment event.
    const peers=(state?.captains||[]).filter(v=>v.side===u.side&&v.live&&v.faction==='monarch');
    const used=peers.filter(v=>v.royalTint!=null).map(v=>v.royalTint);
    const free=[0,1,2].filter(i=>!used.includes(i));
    const i=peers.filter(v=>v.royalTint==null).indexOf(u);
    return free[Math.max(0,i)]??0;
  }
  function deployed(u){
    const used=new Set(state.captains.filter(v=>v!==u&&v.live&&v.side===u.side).map(v=>v.royalTint));
    const prior=marks().find(m=>m.side===u.side&&m.owner===u.id)?.tint;
    u.royalTint=prior!=null&&!used.has(prior)?prior:tint(u);
    // A returning knight may need a new slot. Keep their entire path
    // paired to the portrait without changing the identity check.
    for(const m of marks())if(m.owner===u.id&&m.side===u.side)m.tint=u.royalTint;
  }
  function mark(u,p,delay,kind='move'){
    const round=state.round+delay;
    const m=marks().find(m=>m.side===u.side&&m.owner===u.id&&same(m,p));
    if(m){
      m.round=Math.min(m.round,round);
      if(kind!=='move')m.kind=kind;
      return m;
    }
    const fresh={x:p.x,y:p.y,side:u.side,owner:u.id,round,kind,tint:tint(u)};
    marks().push(fresh);
    return fresh;
  }
  function speed(u){
    return state?.phase==='action'&&u.inheritedAt===state.round?u.inheritedSpeed||0:0;
  }
  function enter(u,steps,edict=false){
    if(state.phase!=='action'||!u.live||u.faction!=='monarch')return;
    const rules=FieldAbilities.settings(u),old=speed(u);
    // Consume on arrival even if a previous mark already granted max speed.
    // An edict applies directly to its recipient without stepping on the floor.
    const inherited=edict||active(u,u);
    if(inherited&&!edict)state.royalMarks=marks().filter(m=>!eligible(u,u,m));
    const gain=inherited?rules.inherit:steps>=2?rules.stride:0;
    if(gain<=old)return;
    u.inheritedAt=state.round;u.inheritedSpeed=gain;
    // One attack budget per order, fixed as soon as its first shot has fired.
    const order=u.order;
    if(order?.kind==='attack'&&!u.shotsFired&&!u.attackClosed)order.remaining=order.budget=attackCount(u);
    if(order?.kind==='guard'&&!u.intercepts)order.volleys=attackCount(u);
    FieldAbilities.cue('succession',u,gain-old);
  }
  function step(u){
    enter(u,u.motion.actual.length);
    mark(u,u,1);
  }
  return {active,mark,speed,enter,step,tint,deployed};
})();
FieldAbilities.registerPassive({
  id:'succession',name:'계승',english:'Succession',icon:'speed',
  catalog:{tags:['이동','강화'],tactic:'출격 초상화와 같은 색이 해당 기사의 표식입니다. 다른 아군 기사가 밟을 때까지 남습니다'},
  describe:s=>'일반 이동 2칸부터 속도 +'+s.stride+' · 다른 아군 표식을 밟으면 +'+s.inherit+'\n이동 표식은 다음 라운드부터 밟을 때까지 유지\n이번 액션에 가장 큰 효과만 적용',
  modify:(u,key)=>key==='spd'?Succession.speed(u):0,
  events:{acceptedStep:Succession.step,actionEnd(u){delete u.inheritedSpeed;delete u.inheritedAt}}
});
