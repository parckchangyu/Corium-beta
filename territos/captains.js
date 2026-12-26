globalThis.CORIUM_RELEASE=Object.freeze({"economy":{"skills":{"C01":{"range":1,"radius":0,"power":1.2,"duration":0,"castTime":0.25,"cooldownRounds":3},"C03":{"range":2,"radius":0,"power":0,"duration":0,"castTime":0.1,"cooldownRounds":2},"C04":{"range":1,"radius":0,"power":0,"duration":0,"castTime":0.15,"cooldownRounds":2},"C05":{"range":3,"radius":0,"power":0,"duration":5,"castTime":0.15,"cooldownRounds":2},"C07":{"range":0,"radius":0,"power":0.85,"duration":4,"castTime":0.15,"cooldownRounds":2},"C08":{"range":0,"radius":0,"power":0.5,"duration":1,"castTime":0.15,"cooldownRounds":2},"FU01":{"range":3,"radius":0,"power":0.2,"duration":4,"castTime":0.25,"cooldownRounds":2},"FU02":{"range":0,"radius":1,"power":0.22,"duration":4,"castTime":0.15,"cooldownRounds":2},"FB01":{"range":3,"radius":0,"power":0,"duration":0,"castTime":0.25,"cooldownRounds":2},"FB02":{"range":3,"radius":1,"power":0.85,"duration":0.8,"castTime":0.2,"cooldownRounds":2},"FA01":{"range":3,"radius":1,"power":0.27,"duration":3,"castTime":0.25,"cooldownRounds":2},"FA02":{"range":3,"radius":0,"power":0,"duration":2,"castTime":0.25,"cooldownRounds":2},"SU01":{"range":5,"radius":1,"power":1.25,"duration":1.1,"castTime":0.35,"cooldownRounds":3},"SU02":{"range":3,"radius":0,"power":0,"duration":0,"castTime":0.3,"cooldownRounds":3},"SB01":{"range":0,"radius":0,"power":0.55,"duration":4,"castTime":0.15,"cooldownRounds":2},"SB02":{"range":2,"radius":0,"power":1.3,"duration":8,"castTime":0.25,"cooldownRounds":2},"SA01":{"range":2,"radius":0,"power":0.8,"duration":0,"castTime":0.25,"cooldownRounds":2},"SA02":{"range":3,"radius":0,"power":0,"duration":0,"castTime":0.2,"cooldownRounds":2},"C09":{"range":1,"radius":0,"power":0,"duration":0,"castTime":0,"cooldownRounds":3},"FU03":{"range":3,"radius":0,"power":0.85,"duration":0,"castTime":0.22,"cooldownRounds":2},"FU04":{"range":3,"radius":0,"power":0.54,"duration":3,"castTime":0.15,"cooldownRounds":3},"FB03":{"range":2,"radius":0,"power":0.5,"duration":0,"castTime":0.2,"cooldownRounds":3},"FB04":{"range":1,"radius":0,"power":0.68,"duration":4,"castTime":0.2,"cooldownRounds":2},"FA03":{"range":3,"radius":0,"power":0.56,"duration":0,"castTime":0.18,"cooldownRounds":2},"FA04":{"range":0,"radius":2,"power":0.68,"duration":0,"castTime":0.25,"cooldownRounds":3},"FM03":{"range":3,"radius":0,"power":0,"duration":0,"castTime":0.18,"cooldownRounds":3},"FM04":{"range":1,"radius":0,"power":0.76,"duration":0,"castTime":0.16,"cooldownRounds":2},"FU05":{"range":3,"radius":1,"power":0,"duration":0.6,"castTime":0.2,"cooldownRounds":3},"FB05":{"range":3,"radius":1,"power":0.6,"duration":1.5,"castTime":0.25,"cooldownRounds":3},"FA05":{"range":3,"radius":0,"power":0.65,"duration":8,"castTime":0.15,"cooldownRounds":3},"FM05":{"range":2,"radius":1,"power":0.55,"duration":0,"castTime":0.15,"cooldownRounds":3}},"recruitCost":50,"mineCrowdingPercent":10,"deliveryHealPercent":30,"trooperCombat":{"hpPerLevel":3,"contactDamage":16,"eliteDamageTakenPercent":100,"attackPercent":60},"rolePassives":{"sacrifice":1,"splash":0.25,"suppression":1,"aid":0.03},"tactics":{"hit":1,"predicted":2,"graze":0.5,"intercept":0.3,"evade":0,"guardRange":1,"guardUses":1,"steelwing":1},"capacity":[3,5,7,9,11,13,15,17,19,21],"expansionCost":[150,200,270,370,500,670,910,1230,1650],"factions":{"union":{"perAlly":0.3,"maxBonus":0.5},"black_comet":{"cargoRate":0.8},"astra":{"healRate":0.04},"monarch":{"stride":10,"inherit":20}},"strategies":{"union":{"formation":1.25},"black_comet":{"cargo":2.4},"astra":{"survival":2},"monarch":{}},"environment":{"rockfall":{"period":3,"count":1,"hits":1,"max":7},"vein":{"period":3,"multiplier":2},"pulse":{"period":3,"size":2,"damage":30}},"carrierHP":800},"engineVersion":"1.745","balanceVersion":"c5f1dd9c89d9eba168bce94a88c776c7296435fb95ec0de9051bd12613ae4b28"});
const UNITS = [
  {
    "id": "U01",
    "name": "존 머서",
    "faction": "union",
    "role": "수호",
    "attack_type": "근접",
    "hp": 440,
    "atk": 85,
    "rng": 1,
    "mov": 2,
    "spd": 124,
    "defense": 0.35,
    "cost": 190,
    "art": "짙은 파랑 규격 중장갑을 입은 48세의 거구 남성 병사. 밝고 따뜻한 피부, 회녹색 눈, 회갈색 짧은 머리와 수염을 가진 인물이며 헬멧의 좁은 창과 열린 턱 부분에서 얼굴 일부가 보인다. 대형 직사각 방패와 낮게 벌린 다리로 단단한 실루엣을 만들고, 배선과 식별 번호는 정돈된 군용 규격으로 표현한다.",
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FU04"
    ],
    "growthModifiers": {},
    "specialty": "방패 교두보",
    "tactics": "좁은 길을 먼저 점거해 뒤쪽 사수를 지킨다",
    "weakness": "먼 사격에 대응하기 어렵다"
  },
  {
    "id": "U02",
    "name": "아다 오코예",
    "faction": "union",
    "role": "수호",
    "attack_type": "근접",
    "hp": 410,
    "atk": 90,
    "rng": 1,
    "mov": 4,
    "spd": 152,
    "defense": 0.32,
    "cost": 195,
    "art": "파란 군용 장갑과 정돈된 검정 내피를 착용한 33세의 탄탄한 여성 병사. 깊은 갈색 피부와 짧은 검은 곱슬머리, 짙은 갈색 눈이 개방형 헬멧 사이로 드러난다. 넓은 전완 방호 투사기를 아군 쪽으로 겨누고 장비는 기능에 따라 배치한 정식 보급품으로 표현한다.",
    "personalPassives": [
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FU02"
    ],
    "growthModifiers": {},
    "specialty": "기동 호위",
    "tactics": "운반대와 같은 길로 전진해 엄호막을 씌운다",
    "weakness": "단독 공격력이 낮다"
  },
  {
    "id": "U03",
    "name": "서진혁",
    "faction": "union",
    "role": "수호",
    "attack_type": "근접",
    "hp": 435,
    "atk": 98,
    "rng": 1,
    "mov": 3,
    "spd": 164,
    "defense": 0.34,
    "cost": 185,
    "art": "두꺼운 파란 목 보호대와 사각 팔 장갑을 갖춘 55세의 한국 출신 남성 병사. 햇볕에 그을린 피부와 회색이 섞인 짧은 검은 머리, 짙은 갈색 눈을 가진 얼굴을 헬멧 없이 보여준다. 낮고 단단한 자세로 양손 제압봉을 들고 가슴과 허벅지에는 동일 규격의 군용 잠금장치를 반복한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "근접 순찰",
    "tactics": "초반에 제압봉을 광산 입구에 세워 반복 접촉을 받는다",
    "weakness": "후열에 개입하기 어렵다"
  },
  {
    "id": "U04",
    "name": "나디아 누르",
    "faction": "union",
    "role": "수호",
    "attack_type": "원거리",
    "hp": 450,
    "atk": 102,
    "rng": 2,
    "mov": 2,
    "spd": 136,
    "defense": 0.3,
    "cost": 195,
    "art": "파란색과 짙은 회색 방폭 장갑을 입은 키 큰 37세 여성 병사. 투명한 헬멧 앞면으로 밝은 올리브빛 피부와 짧은 검은 곱슬머리, 갈녹색 눈이 보인다. 등의 규격 방열판은 부채꼴 실루엣을 만들고 한 손의 방호 투사기를 바닥으로 향하게 한다.",
    "personalPassives": [
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FU02"
    ],
    "growthModifiers": {},
    "specialty": "방폭 전초",
    "tactics": "방열판을 앞세워 원거리 적과 광산 사이에 선다",
    "weakness": "근접 돌파에는 장갑 이점이 줄어든다"
  },
  {
    "id": "U05",
    "name": "루카스 리마",
    "faction": "union",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 270,
    "atk": 118,
    "rng": 1,
    "mov": 3,
    "spd": 215,
    "defense": 0.17,
    "cost": 195,
    "art": "파란 돌파 장갑을 입은 29세의 근육질 남성 병사. 따뜻한 갈색 피부와 짧은 검은 곱슬머리, 갈색 눈을 가진 인물로 부분 개방한 바이저에서 얼굴 일부가 드러난다. 오른쪽 전완의 긴 군용 충격 주먹과 반대손의 작은 방패를 앞으로 밀며 정식 보급 장비의 단단한 연결 구조를 보여준다.",
    "personalPassives": [
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "대장갑 돌파",
    "tactics": "충격 주먹으로 수호의 두꺼운 장갑을 공략한다",
    "weakness": "연약한 운반대에는 파쇄 보너스가 없다"
  },
  {
    "id": "U06",
    "name": "후지타 나오",
    "faction": "union",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 245,
    "atk": 130,
    "rng": 1,
    "mov": 4,
    "spd": 239,
    "defense": 0.12,
    "cost": 165,
    "art": "밝은 파란 장갑 조각을 경량 군복 위에 착용한 26세의 작은 여성 정찰 병사. 밝은 베이지색 피부와 짧은 검은 직모, 짙은 갈색 눈이 낮은 개방형 헬멧 아래 보인다. 몸 가까이 쌍날을 역수로 들고 표준 파우치와 매끈한 군용 연결부를 사용한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C03"
    ],
    "growthModifiers": {},
    "specialty": "쌍날 정찰",
    "tactics": "값싼 출격과 긴 이동으로 빈 광산을 선점한다",
    "weakness": "집중 공격을 버티기 어렵다"
  },
  {
    "id": "U07",
    "name": "아르준 메논",
    "faction": "union",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 285,
    "atk": 113,
    "rng": 1,
    "mov": 3,
    "spd": 170,
    "defense": 0.19,
    "cost": 205,
    "art": "작은 키와 단단한 하체를 가진 31세 남성이 파란 군용 추진 부츠와 무릎 장갑을 착용한다. 중간 갈색 피부, 짧은 검은 머리와 콧수염, 짙은 갈색 눈이 개방형 헬멧 아래 드러난다. 굵은 해머를 양손으로 들고 착지 직후의 낮은 자세를 취하며 하체 노즐은 규격 부품으로 정돈한다.",
    "personalPassives": [
      "charge"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "해머 돌입",
    "tactics": "두 칸 이상 달릴 통로를 잡고 사선 밖에서 돌입한다",
    "weakness": "제자리 교전에서 충격 보너스가 끊긴다"
  },
  {
    "id": "U08",
    "name": "잉가 달",
    "faction": "union",
    "role": "제어",
    "attack_type": "근접",
    "hp": 300,
    "atk": 108,
    "rng": 1,
    "mov": 3,
    "spd": 196,
    "defense": 0.18,
    "cost": 190,
    "art": "파란 흉부 장갑과 규격 다리 보호대를 착용한 34세의 장신 여성 군인. 주근깨가 있는 밝은 피부와 녹색 눈, 뒤로 단정하게 묶은 붉은 금발을 드러낸다. 긴 군용 장창을 몸 옆에 세우고 연결부와 손목 단말에 동일한 보급 규격을 반복한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FU05"
    ],
    "growthModifiers": {},
    "specialty": "장창 길목 봉쇄",
    "tactics": "속박으로 진입로 한쪽을 닫고 옆길로 들어올 엘리트를 예측 공격한다",
    "weakness": "아군과 멀어지면 교차 조준을 잃는다"
  },
  {
    "id": "U09",
    "name": "클라라 볼프",
    "faction": "union",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 212,
    "atk": 164,
    "rng": 3,
    "mov": 1,
    "spd": 146,
    "defense": 0.1,
    "cost": 220,
    "art": "몸에 맞는 파란 경량 장갑을 입은 32세의 마른 여성 사수. 밝고 따뜻한 피부와 짙은 갈색 머리, 회색 눈을 가진 얼굴에 작은 군용 관측 렌즈를 배치한다. 긴 정밀 소총을 낮게 견착하고 머리는 낮게 묶어 장비와 간섭하지 않게 하며 정밀 가공된 군용 지지대를 사용한다.",
    "personalPassives": [
      "sight"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "SU01"
    ],
    "growthModifiers": {},
    "specialty": "정밀 저격",
    "tactics": "수송로 건너편에서 긴 직선 총열의 사거리를 살린다",
    "weakness": "근접 교전에 취약하다"
  },
  {
    "id": "U10",
    "name": "마테오 레온",
    "faction": "union",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 300,
    "atk": 151,
    "rng": 2,
    "mov": 2,
    "spd": 219,
    "defense": 0.15,
    "cost": 200,
    "art": "넓은 어깨와 굵은 몸통을 가진 42세 남성이 파란 중화기 장갑을 입는다. 중간 밝기의 갈색 피부와 짧은 검은 곱슬머리, 단정한 수염을 가진 얼굴에 자신 있는 미소를 준다. 두꺼운 기관총을 수평으로 받치고 급탄 통로와 큰 허리 지지대는 덮개가 맞물리는 규격 장비로 표현한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C03",
      "FU03"
    ],
    "growthModifiers": {},
    "specialty": "기관총 호송",
    "tactics": "운반대 옆에서 빠른 반격으로 트루퍼 교전을 정리한다",
    "weakness": "장거리 저격을 맞받기 어렵다"
  },
  {
    "id": "U11",
    "name": "린 메이전",
    "faction": "union",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 260,
    "atk": 198,
    "rng": 2,
    "mov": 1,
    "spd": 122,
    "defense": 0.12,
    "cost": 210,
    "art": "작고 단단한 체형의 64세 여성 포격수가 파란 정규군 장비를 착용한다. 따뜻한 베이지색 피부와 짧은 회색 머리, 짙은 갈색 눈, 자연스러운 얼굴 주름을 드러낸다. 높은 단일 곡사포를 등 뒤에 배치하고 양손의 조준 단말과 정밀 군용 허리 프레임으로 장비를 제어한다.",
    "personalPassives": [
      "sight"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "고정 곡사포",
    "tactics": "광산에서 두 칸 떨어진 자리를 먼저 잡고 접근하는 적을 노린다",
    "weakness": "전선 이동을 따라가기 어렵다"
  },
  {
    "id": "U12",
    "name": "사미르 알리",
    "faction": "union",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 245,
    "atk": 180,
    "rng": 3,
    "mov": 2,
    "spd": 176,
    "defense": 0.11,
    "cost": 205,
    "art": "파란 표준 전투복과 얇은 흉부 장갑을 착용한 30세의 장신 남성 병사. 중간 밝기의 올리브빛 피부와 짧은 검은 곱슬머리, 짙은 갈색 눈이 투명 바이저 너머로 보인다. 세로형 밀폐 축전 배낭과 넓고 납작한 광학 총열을 대비시키고 청색 표시등과 정돈된 연결부를 반복한다.",
    "personalPassives": [
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "FU03"
    ],
    "growthModifiers": {},
    "specialty": "장갑 정밀 사격",
    "tactics": "전열 너머의 중장갑 엘리트를 우선 조준한다",
    "weakness": "빠른 경장병에게 효과가 줄어든다"
  },
  {
    "id": "U13",
    "name": "니아 키마니",
    "faction": "union",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 215,
    "atk": 137,
    "rng": 2,
    "mov": 3,
    "spd": 180,
    "defense": 0.12,
    "cost": 220,
    "art": "파란 관측 장비를 착용한 35세의 가는 체형 여성 병사. 깊고 따뜻한 갈색 피부와 가늘게 땋아 뒤로 모은 검은 머리를 보여주고 한쪽 눈에 큰 군용 관측 렌즈를 배치한다. 얇은 어깨 관측 장대와 앞으로 든 표적 지시기를 강조하고 케이블은 군용 장비 홈 안에 정돈한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "SU01"
    ],
    "growthModifiers": {},
    "specialty": "기동 포격 관측",
    "tactics": "돌진으로 사선을 잡고 밀집한 적을 직접 맞혀 확산 피해를 준다",
    "weakness": "흩어진 적에게는 확산과 위성 포격의 효율이 떨어진다"
  },
  {
    "id": "U14",
    "name": "파리드 아민",
    "faction": "union",
    "role": "수호",
    "attack_type": "원거리",
    "hp": 430,
    "atk": 109,
    "rng": 2,
    "mov": 2,
    "spd": 156,
    "defense": 0.28,
    "cost": 190,
    "art": "넓고 단단한 체형의 46세 남성이 두꺼운 파란 작업 장갑과 정규군 흉부 장갑을 입는다. 중간 밝기의 올리브빛 피부와 회색이 섞인 짧은 검은 머리 및 수염, 갈색 눈이 개방형 보호모 아래 드러난다. 어깨의 U자형 코일과 양손의 자기 소거기를 크게 배치하고 배선은 밀폐된 군용 덮개로 정리한다.",
    "personalPassives": [
      "drill",
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C07"
    ],
    "growthModifiers": {},
    "specialty": "장갑 전초",
    "tactics": "아군과 나란히 서서 보호막으로 후열에 향한 기본 공격을 대신 받는다",
    "weakness": "공격자의 시야에서 벗어나면 동료를 지킬 수 없다"
  },
  {
    "id": "U15",
    "name": "알마 세라노",
    "faction": "union",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 240,
    "atk": 98,
    "rng": 2,
    "mov": 3,
    "spd": 199,
    "defense": 0.12,
    "cost": 150,
    "art": "작은 체형의 25세 여성이 파란 전자전 병과 군복을 입는다. 따뜻한 중간 베이지색 피부와 짧은 검은 웨이브 머리, 갈색 눈을 보여주고 얇은 군용 헤드셋을 착용한다. 등에서 대각선으로 벌어지는 규격 안테나를 크게 배치하고 가슴 앞의 단말을 조작하는 자세로 표현한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C05",
      "FU05"
    ],
    "growthModifiers": {},
    "specialty": "통신 정찰",
    "tactics": "저비용으로 빈 전선의 사격 각을 확보한다",
    "weakness": "두 번째 집중 사격을 버티기 어렵다"
  },
  {
    "id": "U16",
    "name": "쩐 민득",
    "faction": "union",
    "role": "제어",
    "attack_type": "근접",
    "hp": 240,
    "atk": 92,
    "rng": 1,
    "mov": 3,
    "spd": 185,
    "defense": 0.16,
    "cost": 180,
    "art": "마른 체형의 28세 남성 공병이 파란 정규군 장비를 입고 낮게 몸을 숙인다. 햇볕에 그을린 따뜻한 피부와 짧은 검은 직모, 짙은 갈색 눈이 작은 개방형 헬멧 아래 보인다. 넓은 바닥 탐지기와 납작한 허리 장비함으로 하단 실루엣을 만들고 짧은 카빈을 몸 가까이 고정한다.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FU01"
    ],
    "growthModifiers": {},
    "specialty": "광산 공병",
    "tactics": "탐지기를 광산 가장자리에 놓고 채굴로를 엄호한다",
    "weakness": "광산을 벗어나면 화력이 내려간다"
  },
  {
    "id": "U17",
    "name": "노라 베넷",
    "faction": "union",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 320,
    "atk": 94,
    "rng": 2,
    "mov": 3,
    "spd": 178,
    "defense": 0.17,
    "cost": 160,
    "art": "작은 체형의 30세 여성 의무병이 파란 군용 장갑과 밝은 회색 의료 장비를 착용한다. 중간 정도의 짙은 갈색 피부와 촘촘한 검은 곱슬머리를 뒤로 묶은 모습, 갈색 눈을 맨얼굴로 보여준다. 의료 배낭과 전완 회복 도구를 크게 배치하고 무릎을 살짝 굽혀 아군에게 집중하는 자세를 취한다.",
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SU02"
    ],
    "growthModifiers": {},
    "specialty": "야전 의무",
    "tactics": "손상된 전열 옆에서 라운드를 마쳐 동료를 회복시킨다",
    "weakness": "단독 채굴로 습격에는 부적합하다"
  },
  {
    "id": "U18",
    "name": "엘리 아사레",
    "faction": "union",
    "role": "수호",
    "attack_type": "근접",
    "hp": 410,
    "atk": 101,
    "rng": 1,
    "mov": 2,
    "spd": 166,
    "defense": 0.29,
    "cost": 175,
    "art": "마른 체형의 45세 남성이 파란 정규군 기술 장갑을 착용한다. 깊고 짙은 갈색 피부와 촘촘한 짧은 검은 머리, 회색이 섞인 수염을 열린 헬멧 아래 보여준다. 높은 세로형 축전 배낭과 짧은 보호막 투사기를 대비시키고 전력 연결부는 굵지만 깔끔하게 밀폐된 군용 부품으로 정리한다.",
    "personalPassives": [
      "brace",
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FU04"
    ],
    "growthModifiers": {},
    "specialty": "반발 방벽",
    "tactics": "전열 옆에서 첫 타격을 대신 받고 넉백으로 적을 밀어낸다",
    "weakness": "상대 뒤에 빈칸이 없으면 간격을 벌리기 어렵다"
  },
  {
    "id": "U19",
    "name": "마르타 노박",
    "faction": "union",
    "role": "지원",
    "attack_type": "근접",
    "hp": 355,
    "atk": 96,
    "rng": 1,
    "mov": 3,
    "spd": 171,
    "defense": 0.21,
    "cost": 155,
    "art": "단단하고 넓은 체형의 51세 여성이 파란 군용 작업 장갑과 공구 허리띠를 착용한다. 밝고 따뜻한 피부와 짧은 회색 머리, 파란 눈을 맨얼굴로 드러낸다. 등의 접이식 작업 팔과 손의 진단 단말은 동일한 보급 체계의 규격 정비 장비로 표현한다.",
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "SU02"
    ],
    "growthModifiers": {},
    "specialty": "광산 정비",
    "tactics": "장비 팔의 정비 범위에 채굴 트루퍼가 남게 움직인다",
    "weakness": "엘리트의 상처는 정비할 수 없다"
  },
  {
    "id": "U20",
    "name": "뤼크 모렐",
    "faction": "union",
    "role": "지원",
    "attack_type": "근접",
    "hp": 305,
    "atk": 99,
    "rng": 1,
    "mov": 3,
    "spd": 195,
    "defense": 0.18,
    "cost": 175,
    "art": "곧은 자세의 54세 남성 장교가 파란 지휘 장갑 위에 짧고 각진 군용 코트를 입는다. 밝은 올리브빛 피부와 뒤로 정돈한 회갈색 머리, 회갈색 눈, 면도한 얼굴을 드러낸다. 한 손으로 지휘 단말을 확인하고 다른 손에 정밀 권총을 낮게 들며 독자적인 단순 군용 표식을 사용한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FU01"
    ],
    "growthModifiers": {},
    "specialty": "전방 지휘",
    "tactics": "전열과 한 칸 거리를 두고 사격하며 부상자를 돌본다",
    "weakness": "동료 없는 후방에서는 투자 대비 화력이 낮다"
  },
  {
    "id": "B01",
    "name": "통뼈",
    "faction": "black_comet",
    "role": "수호",
    "attack_type": "근접",
    "hp": 360,
    "atk": 102,
    "rng": 1,
    "mov": 3,
    "spd": 168,
    "defense": 0.28,
    "cost": 165,
    "art": "파손된 우주선 해치를 왼팔에 용접한 낮고 다부진 성인 남성 해적. 붉은 덧칠 아래 연합군 장비의 파란 도장이 드문드문 남아 있고 무릎 유압관이 노출되어 있다. 방패를 비스듬히 세운 채 곤봉을 뒤로 당긴 자세.",
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "해치 방패",
    "tactics": "초반 좁은 통로에 비스듬히 서서 근접 타격을 받아낸다",
    "weakness": "원거리 화력에 노출된다"
  },
  {
    "id": "B02",
    "name": "누더기",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 270,
    "atk": 122,
    "rng": 1,
    "mov": 4,
    "spd": 219,
    "defense": 0.14,
    "cost": 155,
    "art": "큰 체격의 중년 여성 해적이 크기도 형태도 다른 연합군 폐장갑을 겹겹이 묶어 입었다. 빨간 천과 끊어진 안전벨트가 틈을 묶고, 한쪽 어깨 뒤로 낡은 견인 릴이 솟아 있다. 기계 손으로 케이블을 쥔 호위 자세.",
    "personalPassives": [
      "cargo"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "SB01"
    ],
    "growthModifiers": {},
    "specialty": "화물 급습",
    "tactics": "돌진으로 귀환로에 붙어 적재 중인 트루퍼를 노리고 남는 타격을 잇는다",
    "weakness": "빈 운반로에서 과부하를 쓰면 체력만 낭비한다"
  },
  {
    "id": "B03",
    "name": "콧김",
    "faction": "black_comet",
    "role": "화력",
    "attack_type": "근접",
    "hp": 275,
    "atk": 150,
    "rng": 1,
    "mov": 3,
    "spd": 188,
    "defense": 0.12,
    "cost": 165,
    "art": "붉은 폐보일러를 등에 짊어진 구부정한 노년 해적, 한쪽 종아리는 난방 배관으로 개조되어 있다. 길이가 다른 배기관과 누런 보온재가 어설프게 튀어나오고 얼굴에는 낡은 용접 안경을 썼으며 목깃의 배기관에서 김이 샌다. 배관 지팡이를 짚으며 반대 손의 작은 패널을 펼치는 자세.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "FB05"
    ],
    "growthModifiers": {},
    "specialty": "보일러 방출",
    "tactics": "광산 옆에서 격노를 켜고 서로 붙은 운반대에 확산 피해를 준다",
    "weakness": "광산을 떠나거나 표적이 흩어지면 화력이 줄어든다"
  },
  {
    "id": "B04",
    "name": "큰입",
    "faction": "black_comet",
    "role": "수호",
    "attack_type": "근접",
    "hp": 365,
    "atk": 116,
    "rng": 1,
    "mov": 2,
    "spd": 199,
    "defense": 0.25,
    "cost": 155,
    "art": "넓은 턱 보조장치와 굵은 기계 목을 가진 성인 해적이 붉은 경고등을 단 확성기를 어깨에 멨다. 한쪽 팔은 노획한 군용 팔 장갑을 철사로 묶은 형태이며 장비 곳곳에 눌린 철판과 낙서가 보인다. 충격봉으로 바닥을 짚고 상체를 앞으로 내민 자세.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "충격봉 선봉",
    "tactics": "수송로 두 갈래 사이에서 공격을 받아내며 방향을 전환한다",
    "weakness": "사거리가 짧다"
  },
  {
    "id": "B05",
    "name": "왕손",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 230,
    "atk": 124,
    "rng": 1,
    "mov": 4,
    "spd": 229,
    "defense": 0.12,
    "cost": 190,
    "art": "굵은 리벳 기계를 오른팔에 붙인 건장한 여성 해적, 허리는 녹슨 보조 프레임으로 받쳐져 있다. 몸에는 작은 붉은 장갑판만 남기고 팔에는 노획한 연합군 부품의 각진 형상이 드러난다. 거대한 기계팔을 아래에서 들어 올리는 공격 준비 자세.",
    "personalPassives": [
      "drill",
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FB04"
    ],
    "growthModifiers": {},
    "specialty": "리벳 파쇄",
    "tactics": "장갑이 두꺼운 부상자를 골라 기계팔로 끝낸다",
    "weakness": "초반 경장 목표에 쓸 보너스가 적다"
  },
  {
    "id": "B06",
    "name": "히죽",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 207,
    "atk": 133,
    "rng": 1,
    "mov": 5,
    "spd": 272,
    "defense": 0.09,
    "cost": 165,
    "art": "팔다리가 길고 마른 성인 해적의 두 팔에 서로 다른 폐유압 가위가 붙어 있다. 붉은 테이프와 노출된 배선이 얇은 역관절 다리를 감싸고, 녹슨 가위 날에는 오래된 군용 일련번호 조각이 남았다. 한쪽 입꼬리를 올린 채 가위를 열어 X자 윤곽을 만드는 낮은 자세.",
    "personalPassives": [
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FB03"
    ],
    "growthModifiers": {},
    "specialty": "가위 기습",
    "tactics": "본대와 다른 길에서 혼자 경량 트루퍼를 노린다",
    "weakness": "퇴로가 막히면 생존이 어렵다"
  },
  {
    "id": "B07",
    "name": "장다리",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 220,
    "atk": 128,
    "rng": 1,
    "mov": 5,
    "spd": 240,
    "defense": 0.1,
    "cost": 170,
    "art": "폐착륙장치로 만든 길고 뾰족한 기계 다리를 가진 성인 여성 해적, 상체는 가벼운 붉은 천과 폐흉갑으로 감쌌다. 다리의 서로 다른 유압통과 덜렁이는 호스가 어설픈 개조 흔적을 드러낸다. 말뚝 다리를 넓게 벌리고 짧은 창을 낮춰 요격하는 자세.",
    "personalPassives": [
      "cargo"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FB01"
    ],
    "growthModifiers": {},
    "specialty": "말뚝 창 요격",
    "tactics": "적 운반대가 돌아오는 길목에 붙어 적재한 트루퍼를 노린다",
    "weakness": "적재하지 않은 적에게 추가 피해가 없다"
  },
  {
    "id": "B08",
    "name": "성깔",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 230,
    "atk": 122,
    "rng": 1,
    "mov": 4,
    "spd": 211,
    "defense": 0.11,
    "cost": 175,
    "art": "작은 체구의 성인 해적 양팔에 몸통만 한 폐엔진 피스톤이 붙었다. 붉은 방열 천과 임시 클램프가 금 간 엔진을 묶고, 검게 그을린 노즐의 크기가 제각각이다. 한쪽 주먹을 뒤로 크게 당겨 다음 일격을 준비하는 자세.",
    "personalPassives": [
      "rage",
      "charge"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "SB01"
    ],
    "growthModifiers": {},
    "specialty": "과부하 돌파",
    "tactics": "이동 뒤 강타로 고립된 적을 몰아붙이고 체력에 여유가 있을 때 과부하를 쓴다",
    "weakness": "접근에 실패하면 강타를 쓰기 어렵다"
  },
  {
    "id": "B09",
    "name": "돌부처",
    "faction": "black_comet",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 198,
    "atk": 204,
    "rng": 3,
    "mov": 2,
    "spd": 151,
    "defense": 0.06,
    "cost": 210,
    "art": "길게 용접한 장총을 오른팔 대신 단 마른 중년 해적이 낮은 기계 무릎 받침으로 몸을 지탱한다. 붉은 헝겊이 총열 중간을 감싸고 깨진 조준경에는 다른 기종의 렌즈가 덧붙어 있다. 한쪽 눈을 조준경에 붙인 비대칭 저격 자세.",
    "personalPassives": [
      "sight",
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "고철 장총",
    "tactics": "측면 먼 거리에 단독 저격 위치를 먼저 잡는다",
    "weakness": "전선이 바뀌면 위치를 옮기기 어렵다"
  },
  {
    "id": "B10",
    "name": "납작코",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "원거리",
    "hp": 203,
    "atk": 125,
    "rng": 2,
    "mov": 3,
    "spd": 236,
    "defense": 0.11,
    "cost": 190,
    "art": "낮고 넓은 체형에 납작한 콧등을 가진 성인 여성 해적이 짧은 산탄 장치를 양팔에 덧대었다. 빨간 방탄 조끼는 군용 조끼를 잘라 묶은 모양이며 팔꿈치 급탄통에는 못과 금속 조각이 가득하다. 발을 넓게 벌리고 두 총구를 앞쪽으로 모은 자세.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "밀착 산탄",
    "tactics": "짧은 총구 두 개로 전열 틈을 파고들어 반격한다",
    "weakness": "세 칸 밖에서 공격하는 적에게는 먼저 접근해야 한다"
  },
  {
    "id": "B11",
    "name": "뻥쟁이",
    "faction": "black_comet",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 216,
    "atk": 178,
    "rng": 2,
    "mov": 1,
    "spd": 138,
    "defense": 0.11,
    "cost": 185,
    "art": "통통한 체격의 중년 해적이 허리에 노획한 반동 프레임을 두르고 등에 짧고 굵은 폐함포를 얹었다. 빨간 깡통 탄통이 옆으로 매달리고, 접합부마다 철사와 용접 자국이 보인다. 기계 다리를 벌려 포격 반동을 버티는 자세.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C08",
      "FB02"
    ],
    "growthModifiers": {},
    "specialty": "폐함포 포대",
    "tactics": "긴 포격로가 열리는 위치에서 교전을 시작한다",
    "weakness": "운반대가 경로를 바꾸면 추격이 느리다"
  },
  {
    "id": "B12",
    "name": "까칠",
    "faction": "black_comet",
    "role": "화력",
    "attack_type": "근접",
    "hp": 185,
    "atk": 135,
    "rng": 1,
    "mov": 4,
    "spd": 230,
    "defense": 0.08,
    "cost": 215,
    "art": "한쪽 팔 전체가 폐발전기 코일로 바뀐 마른 성인 여성 해적. 척추를 따라 금 간 절연체가 삐죽 솟고, 붉은 전원 상자는 검은 테이프로 어설프게 고정되어 있다. 코일 팔을 들어 올리고 남은 손으로 떨리는 손목을 받치는 자세.",
    "personalPassives": [
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FB02"
    ],
    "growthModifiers": {},
    "specialty": "코일 방전",
    "tactics": "중장갑 적에게 바짝 붙어 코일 방전을 집중한다",
    "weakness": "근접 기습을 오래 버티지 못한다"
  },
  {
    "id": "B13",
    "name": "거머리",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "근접",
    "hp": 255,
    "atk": 108,
    "rng": 1,
    "mov": 3,
    "spd": 197,
    "defense": 0.13,
    "cost": 160,
    "art": "긴 크레인형 기계팔을 단 구부정한 해적이 짧은 군용 의족으로 균형을 잡는다. 팔꿈치의 붉은 견인 릴과 녹슨 갈고리에는 뜯겨 나온 화물 표식이 붙어 있다. 케이블을 느슨하게 늘어뜨린 채 갈고리를 앞으로 내미는 자세.",
    "personalPassives": [
      "cargo",
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FB01"
    ],
    "growthModifiers": {},
    "specialty": "견인 갈고리",
    "tactics": "갈고리 사거리 안으로 지나는 운반대를 노린다",
    "weakness": "광산 간 재배치가 느리다"
  },
  {
    "id": "B14",
    "name": "잔챙이",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "근접",
    "hp": 195,
    "atk": 101,
    "rng": 1,
    "mov": 5,
    "spd": 226,
    "defense": 0.1,
    "cost": 215,
    "art": "낮게 웅크린 성인 해적의 다리가 여러 번 접히는 낡은 기계식 지지대로 개조되었다. 허리에는 크기가 다른 붉은 스프링 덫과 깨진 경고등이 매달려 있다. 한 손으로 바닥에 덫을 내려놓고 다른 손에는 짧은 고철 발사기를 든 자세.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SB02"
    ],
    "growthModifiers": {},
    "specialty": "고물 덫 경계",
    "tactics": "먼저 광산 옆에 도착해 낮은 비용으로 교전을 연다",
    "weakness": "사격 대결에서 밀린다"
  },
  {
    "id": "B15",
    "name": "입방정",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "근접",
    "hp": 222,
    "atk": 103,
    "rng": 1,
    "mov": 4,
    "spd": 206,
    "defense": 0.11,
    "cost": 140,
    "art": "낡은 무전기를 가슴에 층층이 묶은 성인 여성 해적의 귀 뒤로 노출 배선이 연결되어 있다. 머리 뒤의 안테나는 길이가 제각각이고 붉은 송신기에는 깨진 다이얼과 테이프가 덕지덕지 붙었다. 손가락 개조 단자로 다이얼을 돌리는 자세.",
    "personalPassives": [
      "cargo"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FB03"
    ],
    "growthModifiers": {},
    "specialty": "도청 추격",
    "tactics": "기동하면서 수송로에 사격을 집중한다",
    "weakness": "장갑 엘리트와의 정면전이 약하다"
  },
  {
    "id": "B16",
    "name": "뺀질이",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "근접",
    "hp": 195,
    "atk": 114,
    "rng": 1,
    "mov": 3,
    "spd": 184,
    "defense": 0.08,
    "cost": 140,
    "art": "서로 다른 노획 조준경을 한쪽 눈 주변에 겹쳐 단 마른 노년 해적. 붉은 조사기와 긁힌 군용 렌즈는 철사로 묶였으며 어깨의 관측 거치대가 고개 위로 삐져나온다. 렌즈 머리를 기울이고 손목 사격 장치를 낮게 겨눈 자세.",
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SB02"
    ],
    "growthModifiers": {},
    "specialty": "약점 조준",
    "tactics": "아군이 체력을 깎은 적을 측면 조준경으로 정리한다",
    "weakness": "건강한 수호를 상대하기 어렵다"
  },
  {
    "id": "B17",
    "name": "잔소리",
    "faction": "black_comet",
    "role": "지원",
    "attack_type": "근접",
    "hp": 286,
    "atk": 91,
    "rng": 1,
    "mov": 3,
    "spd": 196,
    "defense": 0.16,
    "cost": 135,
    "art": "작은 체구의 노년 여성 해적이 등에 길이가 다른 폐정비 공구팔을 달았다. 붉은 작업 조끼에 응급 상자와 녹슨 볼트 통이 주렁주렁 매달리고 손목에는 직접 만든 못 발사기가 붙어 있다. 한 손으로 수리 토치를 들고 다른 손으로 붕대를 꺼내는 자세.",
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FB04"
    ],
    "growthModifiers": {},
    "specialty": "야전 수리",
    "tactics": "광산 뒤에서 공구팔로 살아 돌아온 트루퍼를 수리한다",
    "weakness": "호위할 트루퍼가 흩어지면 효율이 낮다"
  },
  {
    "id": "B18",
    "name": "약팔이",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 230,
    "atk": 102,
    "rng": 2,
    "mov": 3,
    "spd": 220,
    "defense": 0.11,
    "cost": 165,
    "art": "키가 큰 성인 해적의 등에 폐의무 수액 거치대와 산업 펌프가 비뚤게 결합되어 있다. 붉은 관은 기계 팔의 주입 단자에 연결되고 병과 펌프는 헝겊과 철사로 고정되어 있다. 한 손으로 다트 장치를 들고 다른 기계 손으로 관의 밸브를 조절하는 자세.",
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FB05"
    ],
    "growthModifiers": {},
    "specialty": "퇴로 교란",
    "tactics": "넉백으로 호위를 밀어내고 체력이 낮은 적의 퇴로를 예측해 막는다",
    "weakness": "상대가 물러날 빈칸이 없으면 호위를 떼기 어렵다"
  },
  {
    "id": "B19",
    "name": "딴죽",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 220,
    "atk": 102,
    "rng": 2,
    "mov": 3,
    "spd": 213,
    "defense": 0.1,
    "cost": 155,
    "art": "긴 개조 단자 손가락을 가진 성인 여성 해적이 깨진 군용 진단 단말기를 가슴 앞에 멨다. 붉은 낙서와 수리 테이프가 단말기를 덮고, 한쪽 팔에는 서로 다른 규격의 손목 부품이 이어져 있다. 화면을 비스듬히 들고 손가락 단자를 뻗는 자세.",
    "personalPassives": [
      "screen"
    ],
    "activeSkills": [
      "C09",
      "C05"
    ],
    "growthModifiers": {},
    "specialty": "단말 교란",
    "tactics": "속박으로 운반병을 세우고 호위 엘리트가 향할 칸을 예측 공격한다",
    "weakness": "아군과 떨어지면 엄호막을 살리기 어렵다"
  },
  {
    "id": "B20",
    "name": "짠돌이",
    "faction": "black_comet",
    "role": "지원",
    "attack_type": "근접",
    "hp": 260,
    "atk": 91,
    "rng": 1,
    "mov": 4,
    "spd": 184,
    "defense": 0.15,
    "cost": 140,
    "art": "마른 성인 해적의 허리 양쪽에 찌그러진 폐배터리가 달리고 한쪽 팔은 굵은 전원 집게로 바뀌었다. 붉은 케이블과 타버린 절연 테이프가 몸을 감싸고 배터리 덮개 아래 낡은 연합군 부품이 보인다. 몸을 기울여 무거운 배터리를 버티며 집게 팔을 들어 올린 자세.",
    "personalPassives": [
      "linked",
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C07"
    ],
    "growthModifiers": {},
    "specialty": "배터리 중계",
    "tactics": "보호막을 켜고 후퇴하는 아군과 트루퍼 곁에서 구호와 정비를 잇는다",
    "weakness": "아군이 흩어지면 회복 대상을 놓친다"
  },
  {
    "id": "A01",
    "name": "아르바녹",
    "faction": "astra",
    "role": "수호",
    "attack_type": "근접",
    "hp": 609,
    "atk": 115,
    "healingReceived": 0.8,
    "rng": 1,
    "mov": 2,
    "spd": 131,
    "defense": 0.32,
    "cost": 250,
    "art": "건장한 중년 남성 엘프형 외계인으로, 이마 앞부분에서 굵은 사슴가지형 뿔이 부채처럼 뻗는다. 두꺼운 흑갈색 수피판을 겹친 중장갑과 세로로 긴 목재 방패를 구조의 중심으로 삼고, 나무결과 틈의 녹색 수액빛을 선명하게 표현한다. 얼굴과 손의 피부는 드러내고 방패를 바닥에 댄 묵직한 자세를 취한다.",
    "personalPassives": [
      "root"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FA02"
    ],
    "growthModifiers": {},
    "specialty": "성채 착근",
    "tactics": "광산 입구에 방패를 뿌리내려 반복 교전을 받는다",
    "weakness": "자리를 비우면 추가 회복이 끊긴다"
  },
  {
    "id": "A02",
    "name": "베실리아",
    "faction": "astra",
    "role": "수호",
    "attack_type": "근접",
    "hp": 478,
    "atk": 97,
    "rng": 1,
    "mov": 3,
    "spd": 160,
    "defense": 0.28,
    "cost": 225,
    "art": "키가 작고 어깨와 팔이 단단한 여성 엘프형 외계인이다. 이마의 짧고 촘촘한 사슴가지형 뿔과 양팔의 넓은 반월형 목질 완갑을 강조하며, 밝은 수피가 여러 층으로 포개진 단면을 보여준다. 양손을 바깥으로 펴 녹색 장막을 펼치고 짙은 목질 섬유 하의를 입힌다.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "반월 호위",
    "tactics": "광산 옆에서 아군에게 향한 공격을 대신 받고 파고든 적에게 강타를 쓴다",
    "weakness": "광산 밖에서 원거리 공격을 받으면 강타로 대응하기 어렵다"
  },
  {
    "id": "A03",
    "name": "오르사네온",
    "faction": "astra",
    "role": "수호",
    "attack_type": "원거리",
    "hp": 566,
    "atk": 125,
    "rng": 2,
    "mov": 2,
    "spd": 140,
    "defense": 0.27,
    "cost": 250,
    "art": "매우 큰 키의 노년 남성 엘프형 외계인으로, 이마에서 위로 갈라지는 긴 사슴가지형 뿔을 갖는다. 세로 나무결이 드러난 목질 장갑과 등 뒤의 큰 나이테 환판으로 기둥 같은 실루엣을 만든다. 녹색 공명핵을 품은 가지형 방사기를 비스듬히 짚고, 긴 로브 대신 분할된 목질 섬유 패널을 착용한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C08",
      "FA04"
    ],
    "growthModifiers": {},
    "specialty": "수피 방사기",
    "tactics": "전선이 모이는 광산을 멀리서 지키며 공명을 누적한다",
    "weakness": "재배치가 매우 느리다"
  },
  {
    "id": "A04",
    "name": "세르카엘",
    "faction": "astra",
    "role": "수호",
    "attack_type": "근접",
    "hp": 492,
    "atk": 106,
    "rng": 1,
    "mov": 3,
    "spd": 180,
    "defense": 0.3,
    "cost": 240,
    "art": "넓고 단단한 어깨와 상체를 가진 성인 여성 엘프형 외계인이다. 이마의 사슴가지형 뿔은 옆으로 넓게 퍼지고 짙은 갈색 머리는 길게 땋는다. 아이보리와 딥그린 직물 위에 부분 방호 장갑을 착용하고, 오른손에 압축 심재 한손 전투망치를 낮게 든다. 왼팔에는 넓고 강화된 방호 완갑을 착용하며 허리의 목질 공명 고리에서 손목까지 이어지는 물리적 뿌리 연결선을 유지한다. 자연스럽고 안정적인 대기 자세, 아스트라 공통 심볼과 고체 녹색 공명 소재를 적용하며 투사 이펙트와 추가 무장은 넣지 않는다.",
    "personalPassives": [
      "medic"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "전투망치 호위",
    "tactics": "부상자가 있는 쪽으로 붙어 전투망치와 방호 완갑으로 전선을 유지한다",
    "weakness": "적 후열에 닿기 어렵다"
  },
  {
    "id": "A05",
    "name": "루네비르",
    "faction": "astra",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 248,
    "atk": 114,
    "rng": 1,
    "mov": 4,
    "spd": 244,
    "defense": 0.13,
    "cost": 265,
    "art": "가벼운 근육질의 젊은 여성 엘프형 외계인으로, 이마에서 뒤로 흐르는 날렵한 사슴가지형 뿔을 갖는다. 몸에 맞게 포갠 짙은 목질 섬유 경갑과 길이가 다른 단단한 가지 쌍검을 사용하고, 검의 결에서 녹색 광날이 흐르게 한다. 한쪽 무릎을 낮추고 허리를 비튼 결투 자세로 표현한다.",
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "SA01"
    ],
    "growthModifiers": {},
    "specialty": "잔향 결투",
    "tactics": "전선 밖으로 빠지는 부상자를 쌍날로 마무리한다",
    "weakness": "긴 집중 사격을 감당하기 어렵다"
  },
  {
    "id": "A06",
    "name": "타르마에스",
    "faction": "astra",
    "role": "제어",
    "attack_type": "근접",
    "hp": 365,
    "atk": 124,
    "rng": 1,
    "mov": 3,
    "spd": 196,
    "defense": 0.14,
    "cost": 255,
    "art": "매우 큰 키에 마른 근육을 가진 남성 엘프형 외계인이다. 이마의 사슴가지형 뿔을 세로로 길게 뻗게 하고, 밝은 심재 장창과 가지처럼 갈라진 창촉을 몸과 나란히 세운다. 드러난 어깨 아래에 목질 흉갑과 정강이판을 두고 창 끝에서 녹색 빛을 모아 긴 실루엣을 강조한다.",
    "personalPassives": [
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FA05"
    ],
    "growthModifiers": {},
    "specialty": "측면 차단",
    "tactics": "혼자 측면을 지키며 속박과 예측 공격으로 본대가 회복할 시간을 번다",
    "weakness": "아군과 붙어 싸우면 단독 습격의 이득이 사라진다"
  },
  {
    "id": "A07",
    "name": "이브락",
    "faction": "astra",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 378,
    "atk": 139,
    "rng": 1,
    "mov": 2,
    "spd": 170,
    "defense": 0.18,
    "cost": 240,
    "art": "키가 작고 몸통과 팔이 두꺼운 성인 남성 엘프형 외계인이다. 이마의 짧고 굵은 사슴가지형 뿔과 거대한 옹이 권갑을 강조하고, 권갑 안쪽에 꼬인 뿌리 완충층을 보이게 한다. 갈라진 수피 사이로 녹색 공명이 울리며 양발을 넓게 벌린 권투 자세를 취한다.",
    "personalPassives": [
      "rage"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "SA01"
    ],
    "growthModifiers": {},
    "specialty": "옹이 권갑",
    "tactics": "반격을 받으며 광산 근처의 근접전을 오래 지속한다",
    "weakness": "빠른 원거리 적을 쫓기 어렵다"
  },
  {
    "id": "A08",
    "name": "나이세라",
    "faction": "astra",
    "role": "지원",
    "attack_type": "근접",
    "hp": 426,
    "atk": 115,
    "rng": 1,
    "mov": 2,
    "spd": 213,
    "defense": 0.17,
    "cost": 230,
    "art": "어깨가 넓고 허리가 유연한 성인 여성 엘프형 외계인이다. 이마에서 비대칭으로 갈라지는 사슴가지형 뿔과 굽은 가지로 짠 대형 반월 장병기를 사용하며, 날틀 가장자리에 녹색 빛을 모은다. 수피 겹편 갑주와 짧은 목질 섬유 망토를 입고 장병기를 옆으로 휘두르기 직전의 자세를 취한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FA03"
    ],
    "growthModifiers": {},
    "specialty": "반월 엄호",
    "tactics": "아군 곁에서 근접한 적을 밀어내고 액션이 끝날 때 동료를 회복한다",
    "weakness": "대신 맞아 줄 수 없어 집중 공격을 받는 동료를 구하기 어렵다"
  },
  {
    "id": "A09",
    "name": "엘루미안",
    "faction": "astra",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 287,
    "atk": 190,
    "rng": 3,
    "mov": 2,
    "spd": 198,
    "defense": 0.1,
    "cost": 265,
    "art": "길고 곧은 팔다리의 성인 여성 엘프형 외계인이다. 이마에 좁고 길게 갈라지는 사슴뿔을 두고, 매끈한 가지를 여러 겹 휜 큰 활대와 한쪽 눈의 수액 조준막을 배치한다. 짙은 목질 섬유 전투복을 입힌 뒤 녹색 광시위를 당긴 옆선 자세로 표현한다.",
    "personalPassives": [
      "sight"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "광시위 사수",
    "tactics": "먼 길목을 지키며 전선을 넘어 운반대를 겨눈다",
    "weakness": "인접한 적에게 거리 보정이 없다"
  },
  {
    "id": "A10",
    "name": "바르카논",
    "faction": "astra",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 378,
    "atk": 211,
    "rng": 2,
    "mov": 1,
    "spd": 121,
    "defense": 0.14,
    "cost": 270,
    "art": "육중한 체격의 남성 엘프형 외계인으로, 이마에서 낮고 넓게 퍼지는 굵은 사슴가지형 뿔을 갖는다. 등에서 한쪽 어깨 위로 뻗는 거대한 중공 가지 포신과 수피 받침대를 장비 구조의 중심으로 삼고, 포신의 녹색 공명핵이 나무결을 따라 빛나게 한다. 몸의 중장갑도 두꺼운 수피판으로 구성해 큰 목재 병기를 짊어진 인상을 준다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C05"
    ],
    "growthModifiers": {},
    "specialty": "수피 중포",
    "tactics": "중장갑 포대를 길목에 미리 올리고 공명 회복을 받는다",
    "weakness": "바뀐 수송로 대응이 느리다"
  },
  {
    "id": "A11",
    "name": "시아레트",
    "faction": "astra",
    "role": "화력",
    "attack_type": "근접",
    "hp": 270,
    "atk": 149,
    "rng": 1,
    "mov": 3,
    "spd": 227,
    "defense": 0.13,
    "cost": 230,
    "art": "키가 작고 날렵한 젊은 남성 엘프형 외계인이다. 이마에 촘촘한 작은 사슴가지형 뿔을 두고, 양손 사이에 층상 수피 테두리를 가진 크고 작은 나이테 원반을 겹쳐 든다. 짧은 목질 섬유 재킷과 가벼운 하체 장비를 입히며, 원반 홈의 녹색 광륜을 통해 둥근 실루엣을 강조한다.",
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SA02"
    ],
    "growthModifiers": {},
    "specialty": "분광 원반",
    "tactics": "기동하면서 체력이 빠진 트루퍼를 연달아 노린다",
    "weakness": "건강한 중장갑에 약하다"
  },
  {
    "id": "A12",
    "name": "노르에실",
    "faction": "astra",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 304,
    "atk": 205,
    "rng": 3,
    "mov": 1,
    "spd": 156,
    "defense": 0.1,
    "cost": 255,
    "art": "긴 팔다리의 성인 여성 엘프형 외계인으로, 이마의 사슴가지형 뿔이 앞쪽으로 완만하게 굽는다. 가슴 높이로 든 긴 심재 투사창에 가지 마디가 여러 겹의 수액 렌즈를 붙잡도록 만들고, 렌즈마다 녹색 빛이 모이게 한다. 얇은 목질 어깨틀과 몸에 맞는 섬유 전투복으로 정밀 장비 사용자의 인상을 준다.",
    "personalPassives": [
      "lone",
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "심재 관통",
    "tactics": "전열과 떨어져 적의 중장갑 측면에 화력을 모은다",
    "weakness": "밀집 전열과 경장 상대에는 이점이 줄어든다"
  },
  {
    "id": "A13",
    "name": "메르바인",
    "faction": "astra",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 348,
    "atk": 113,
    "rng": 2,
    "mov": 2,
    "spd": 178,
    "defense": 0.15,
    "cost": 240,
    "art": "등을 약간 숙인 중년 엘프형 외계인으로, 이마에서 촘촘하게 얽힌 사슴가지형 뿔을 갖는다. 허리의 여러 뿌리 다발 끝에 녹색 수액을 품은 옹이추를 달고 손의 목질 매듭 제어구로 연결한다. 짧은 수피 상의와 넓은 섬유 바지로 낮고 복잡한 장비 실루엣을 만든다.",
    "personalPassives": [
      "mine",
      "root"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FA02"
    ],
    "growthModifiers": {},
    "specialty": "뿌리 광맥지기",
    "tactics": "광산 옆 타일을 지키며 피해와 회복을 함께 얻는다",
    "weakness": "광산 사이 공터에서는 두 효과가 사라진다"
  },
  {
    "id": "A14",
    "name": "에사리엘",
    "faction": "astra",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 335,
    "atk": 102,
    "rng": 2,
    "mov": 2,
    "spd": 204,
    "defense": 0.15,
    "cost": 220,
    "art": "곧고 긴 체형의 성인 여성 엘프형 외계인이다. 이마에서 높게 갈라지는 사슴가지형 뿔과 양팔의 얇은 반투명 목질판으로 날카로운 실루엣을 만들고, 판 단면에는 나무결 층을 드러낸다. 목재 손가락 고리와 굴절판 사이에 녹색 수액막을 펼치며 한 손을 정면으로 뻗는다.",
    "personalPassives": [
      "screen"
    ],
    "activeSkills": [
      "C09",
      "C03"
    ],
    "growthModifiers": {},
    "specialty": "굴절판 호위",
    "tactics": "돌진으로 부상한 아군 옆에 붙어 엄호막을 펼치고 액션 종료 시 구호를 잇는다",
    "weakness": "직선 경로가 막히면 동료에게 제때 닿기 어렵다"
  },
  {
    "id": "A15",
    "name": "카르에바",
    "faction": "astra",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 392,
    "atk": 116,
    "rng": 2,
    "mov": 2,
    "spd": 150,
    "defense": 0.18,
    "cost": 230,
    "art": "상체가 넓고 하체가 짧은 성인 남성 엘프형 외계인이다. 이마의 사슴가지형 뿔은 왕관처럼 여러 갈래로 갈라지고, 등에는 원목을 휘어 만든 한쪽이 열린 큰 고리를 고정한다. 나이테가 드러난 고리 안쪽에 녹색 빛을 흐르게 하고 짧은 가지 조율봉을 앞으로 내민다.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FA05"
    ],
    "growthModifiers": {},
    "specialty": "나이테 거점",
    "tactics": "광산 옆에서 조율봉으로 교전 지역을 압박한다",
    "weakness": "이동이 긴 전투에서 지연된다"
  },
  {
    "id": "A16",
    "name": "로에니크",
    "faction": "astra",
    "role": "제어",
    "attack_type": "근접",
    "hp": 265,
    "atk": 105,
    "rng": 1,
    "mov": 3,
    "spd": 218,
    "defense": 0.11,
    "cost": 205,
    "art": "가벼운 하체와 긴 상체를 가진 젊은 엘프형 외계인이다. 이마의 낮은 사슴가지형 뿔 아래에 얇은 수피 계측판을 두고, 결이 갈라진 공명봉 두 개를 사선으로 교차해 든다. 짧은 목질 갑주와 긴 허리 섬유 장비에 녹색 진동선을 더해 X자 실루엣을 강조한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C03",
      "SA02"
    ],
    "growthModifiers": {},
    "specialty": "계측 정찰",
    "tactics": "값싼 기동 사수로 전투 초반 가장 먼 노선을 선점한다",
    "weakness": "피해 교환이 길어지면 취약하다"
  },
  {
    "id": "A17",
    "name": "아일메라",
    "faction": "astra",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 370,
    "atk": 99,
    "rng": 2,
    "mov": 3,
    "spd": 172,
    "defense": 0.16,
    "cost": 215,
    "art": "둥글고 단단한 체형의 중년 여성 엘프형 외계인으로, 이마에서 균형 있게 갈라진 사슴가지형 뿔을 갖는다. 가슴 앞에서 씨방 모양 목질 껍질이 감싼 타원형 회복핵을 두 손으로 들고, 틈의 녹색 수액빛이 얼굴과 뿔에 은은하게 닿도록 한다. 짧은 목질 섬유 케이프와 실용적인 바지를 입힌다.",
    "personalPassives": [
      "root"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FA01"
    ],
    "growthModifiers": {},
    "specialty": "광맥 치료사",
    "tactics": "광산 옆에 부상한 전열을 두고 서로 회복 시간을 번다",
    "weakness": "광산이 없는 열린 길에서 본인 회복량이 줄어든다"
  },
  {
    "id": "A18",
    "name": "벨루가스",
    "faction": "astra",
    "role": "지원",
    "attack_type": "근접",
    "hp": 435,
    "atk": 98,
    "rng": 1,
    "mov": 2,
    "spd": 130,
    "defense": 0.2,
    "cost": 225,
    "art": "넓은 등과 굵은 팔을 가진 성인 남성 엘프형 외계인이다. 이마에서 여러 짧은 가지로 갈라지는 굵은 사슴뿔을 유지하고, 양손의 커다란 뿌리 격자 직조판을 좌우로 펼친다. 목질 섬유가 격자 사이를 잇고 그 위로 녹색 장막이 여러 겹 형성되며, 작업복처럼 정돈된 섬유 전투복을 입힌다.",
    "personalPassives": [
      "screen",
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FA03"
    ],
    "growthModifiers": {},
    "specialty": "수피 직조",
    "tactics": "장막과 트루퍼 회복으로 밀집 채굴대를 유지한다",
    "weakness": "직접 화력이 낮다"
  },
  {
    "id": "A19",
    "name": "이오베나",
    "faction": "astra",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 300,
    "atk": 91,
    "rng": 2,
    "mov": 3,
    "spd": 212,
    "defense": 0.14,
    "cost": 210,
    "art": "키가 작고 단정한 성인 여성 엘프형 외계인이다. 이마의 섬세한 사슴가지형 뿔이 앞쪽으로 갈라지고 한쪽 어깨에는 길이가 다른 속 빈 가지관을 묶어 단다. 목재 손목 조율구를 만지며 관의 마디 사이로 일정한 녹색 파장을 내보내고 짧은 섬유 상의와 분할 수피 하체 장비를 착용한다.",
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FA01"
    ],
    "growthModifiers": {},
    "specialty": "운반대 조율",
    "tactics": "채굴로를 따라 이동해 다친 트루퍼를 돌본다",
    "weakness": "엘리트 결투에는 기여하기 어렵다"
  },
  {
    "id": "A20",
    "name": "테라비온",
    "faction": "astra",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 396,
    "atk": 112,
    "rng": 2,
    "mov": 2,
    "spd": 180,
    "defense": 0.17,
    "cost": 235,
    "art": "긴 팔다리의 장년 남성 엘프형 외계인으로, 이마에서 높고 넓게 갈라지는 사슴가지형 뿔을 갖는다. 길이가 다른 목재 조율봉을 양손에 들고 허리 뒤에 부채처럼 벌어진 가지 증폭판을 배치한다. 정돈된 목질 섬유 전투복과 수피 견갑의 결에 녹색 빛이 흐르며 한 팔을 높게 든 지휘 자세를 취한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "FA04"
    ],
    "growthModifiers": {},
    "specialty": "합주 지휘",
    "tactics": "후열에 머물며 전열의 체력과 사격 리듬을 유지한다",
    "weakness": "전열이 빠르게 전진하면 연결이 끊긴다"
  },
  {
    "id": "M01",
    "name": "제7대 아르덴",
    "faction": "monarch",
    "role": "수호",
    "attack_type": "근접",
    "hp": 323,
    "atk": 91,
    "defense": 0.29,
    "spd": 209,
    "mov": 4,
    "rng": 1,
    "cost": 240,
    "personalPassives": [
      "screen"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SM01"
    ],
    "growthModifiers": {},
    "specialty": "교대 호위",
    "tactics": "앞선 기사의 경로를 밟아 후속대의 진입을 지킨다",
    "weakness": "지원 범위에서 멀어지면 호위할 수 없다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 왕관형 가로 눈금과 왼팔의 접이식 문장판 모양을 강조한다.",
    "memory": "일곱 번째 기체도 첫 호위 때 흠집 난 문장판을 물려받았다."
  },
  {
    "id": "M02",
    "name": "제4대 로웬",
    "faction": "monarch",
    "role": "수호",
    "attack_type": "근접",
    "hp": 320,
    "atk": 96,
    "defense": 0.28,
    "spd": 222,
    "mov": 4,
    "rng": 1,
    "cost": 225,
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FM01"
    ],
    "growthModifiers": {},
    "specialty": "선두 기수",
    "tactics": "다음 기사가 진입할 빈칸을 깃발로 지정한다",
    "weakness": "표시한 칸을 적이 차지하면 교대가 막힌다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 비대칭 망토와 어깨의 짧은 쌍기 모양을 강조한다.",
    "memory": "기수의 깃발은 대관식마다 한 줄씩 짧아진다."
  },
  {
    "id": "M03",
    "name": "제9대 발테르",
    "faction": "monarch",
    "role": "수호",
    "attack_type": "근접",
    "hp": 425,
    "atk": 103,
    "defense": 0.31,
    "spd": 198,
    "mov": 3,
    "rng": 1,
    "cost": 240,
    "personalPassives": [
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FM03"
    ],
    "growthModifiers": {},
    "specialty": "행군 방벽",
    "tactics": "사격을 받아 내며 짧은 거리씩 전진한다",
    "weakness": "따로 전진한 돌격대를 따라잡기 어렵다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 삼각 투구와 포개지는 날개형 장갑 모양을 강조한다.",
    "memory": "이전 여덟 대의 이동 기록이 오른쪽 날개 안에 남아 있다."
  },
  {
    "id": "M04",
    "name": "제2대 에크란",
    "faction": "monarch",
    "role": "수호",
    "attack_type": "근접",
    "hp": 300,
    "atk": 100,
    "defense": 0.26,
    "spd": 232,
    "mov": 4,
    "rng": 1,
    "cost": 210,
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C03"
    ],
    "growthModifiers": {},
    "specialty": "측면 동행",
    "tactics": "측면으로 돌아 아군이 있는 길목에 합류한다",
    "weakness": "혼자 정면에 서면 연계가 끊어진다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 낮은 이마선과 평행한 두 줄의 동력축 모양을 강조한다.",
    "memory": "짝을 잃은 첫 원정의 귀환 경로를 매번 가장 먼저 계산한다."
  },
  {
    "id": "M05",
    "name": "제6대 카이르",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 205,
    "atk": 107,
    "defense": 0.15,
    "spd": 248,
    "mov": 5,
    "rng": 1,
    "cost": 265,
    "personalPassives": [
      "charge"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FM02"
    ],
    "growthModifiers": {},
    "specialty": "선봉 기사",
    "tactics": "두 칸 이상 달려 적이 물러날 칸을 선점한다",
    "weakness": "진입로가 막히면 첫 공격 기회를 잃는다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 앞으로 기운 뿔 하나와 뒤꿈치 가속기 모양을 강조한다.",
    "memory": "여섯 대가 남긴 최고 기록은 모두 후발대를 기다린 시간이다."
  },
  {
    "id": "M06",
    "name": "제3대 벨릭",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 215,
    "atk": 113,
    "defense": 0.13,
    "spd": 257,
    "mov": 4,
    "rng": 1,
    "cost": 220,
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FM05"
    ],
    "growthModifiers": {},
    "specialty": "교대 추격",
    "tactics": "앞선 기사가 다치게 한 적의 퇴로로 이동한다",
    "weakness": "온전한 적을 혼자 상대하기 어렵다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 갈라진 턱받이와 짧은 등 지느러미 모양을 강조한다.",
    "memory": "선대의 추격 명령서에는 늘 돌아올 길이 먼저 적혀 있다."
  },
  {
    "id": "M07",
    "name": "제8대 이솔트",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 230,
    "atk": 115,
    "defense": 0.17,
    "spd": 237,
    "mov": 4,
    "rng": 1,
    "cost": 235,
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "FM02"
    ],
    "growthModifiers": {},
    "specialty": "후속 돌파",
    "tactics": "표식을 이용해 먼저 들어간 아군 옆에 붙는다",
    "weakness": "동료가 먼저 이탈하면 화력이 떨어진다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 긴 은색 술과 양쪽 허리의 회전 노즐 모양을 강조한다.",
    "memory": "동료와 같은 박자로 맞춘 관절음을 여덟 번째 몸에서도 지켰다."
  },
  {
    "id": "M08",
    "name": "제5대 제른",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 200,
    "atk": 113,
    "defense": 0.12,
    "spd": 246,
    "mov": 4,
    "rng": 1,
    "cost": 205,
    "personalPassives": [
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "독립 전위",
    "tactics": "옆길로 우회해 뒤따르는 적을 분리한다",
    "weakness": "장시간 고립되면 철수하기 어렵다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 모서리를 깎은 면갑과 비스듬한 편측 견갑 모양을 강조한다.",
    "memory": "사라진 선대가 보낸 마지막 좌표를 매 원정마다 경유한다."
  },
  {
    "id": "M09",
    "name": "제17대 트리스",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 250,
    "atk": 108,
    "defense": 0.19,
    "spd": 216,
    "mov": 3,
    "rng": 1,
    "cost": 245,
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FM04"
    ],
    "growthModifiers": {},
    "specialty": "돌파 유지",
    "tactics": "첫 진입 뒤 다음 기사가 올 때까지 버틴다",
    "weakness": "먼 거리에서 체력을 잃으면 접근이 늦어진다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 세로 홈이 난 금빛 면갑과 두꺼운 정강이 덮개 모양을 강조한다.",
    "memory": "동력축 안쪽에는 선대 열여섯 기의 서명이 남아 있다. 트리스는 후속대가 모두 돌아온 뒤에야 자기 이름을 새긴다."
  },
  {
    "id": "M10",
    "name": "제2대 레온",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 222,
    "atk": 125,
    "defense": 0.13,
    "spd": 240,
    "mov": 4,
    "rng": 1,
    "cost": 240,
    "personalPassives": [
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "전열 분쇄",
    "tactics": "두꺼운 전열 한 곳에 집중해 틈을 낸다",
    "weakness": "빈칸으로 유인당하면 격노를 낭비한다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 사자 갈기형 방열판과 금빛 턱선 모양을 강조한다.",
    "memory": "두 번째 몸으로 깨어나 가장 먼저 닳은 선대의 방열판을 찾았다."
  },
  {
    "id": "M11",
    "name": "제4대 오르트",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 195,
    "atk": 105,
    "defense": 0.12,
    "spd": 264,
    "mov": 4,
    "rng": 1,
    "cost": 190,
    "personalPassives": [
      "charge"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FM04"
    ],
    "growthModifiers": {},
    "specialty": "선행 정찰",
    "tactics": "다음 라운드의 진입선을 먼저 긋고 이탈한다",
    "weakness": "속박에 걸리면 생존하기 어렵다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 바람을 가르는 매끈한 반월형 정수리 모양을 강조한다.",
    "memory": "가장 짧은 항로마다 뒤에 오는 기사를 위한 여백을 남긴다."
  },
  {
    "id": "M12",
    "name": "제3대 헤리온",
    "faction": "monarch",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 190,
    "atk": 152,
    "defense": 0.1,
    "spd": 223,
    "mov": 2,
    "rng": 3,
    "cost": 265,
    "personalPassives": [
      "sight"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "SM02"
    ],
    "growthModifiers": {},
    "specialty": "이동 관측",
    "tactics": "진입 지점 너머의 후열을 겨냥해 돌파를 돕는다",
    "weakness": "바로 옆에 적이 붙으면 거리 보정이 끊긴다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 수평 관측창과 접히는 견갑 조준환 모양을 강조한다.",
    "memory": "세 번째 관측창 아래로 첫 전장의 수평선을 새겼다."
  },
  {
    "id": "M13",
    "name": "제3대 셀윈",
    "faction": "monarch",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 205,
    "atk": 144,
    "defense": 0.12,
    "spd": 229,
    "mov": 3,
    "rng": 2,
    "cost": 240,
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "근접 화력 지원",
    "tactics": "돌격대에 붙어 짧은 사선을 확보한다",
    "weakness": "밀어낼 공간이 없으면 이탈이 느리다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 둥근 겹투구와 옆을 향한 앰버 렌즈 모양을 강조한다.",
    "memory": "선대가 쓰던 시야 보정값을 동료들의 눈높이에 맞춰 두었다."
  },
  {
    "id": "M14",
    "name": "제5대 라비엔",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 250,
    "atk": 98,
    "defense": 0.17,
    "spd": 232,
    "mov": 4,
    "rng": 1,
    "cost": 230,
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FM01"
    ],
    "growthModifiers": {},
    "specialty": "진입로 지정",
    "tactics": "옆길을 막고 빈칸에 후속대를 위한 표식을 남긴다",
    "weakness": "길이 갈라진 곳에서는 한쪽만 묶을 수 있다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 길게 늘인 한 줄 기와 손목 신호등 모양을 강조한다.",
    "memory": "첫 깃발 끝자락에는 이제 없는 다리의 좌표가 박혀 있다."
  },
  {
    "id": "M15",
    "name": "제5대 타렌",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 245,
    "atk": 90,
    "defense": 0.16,
    "spd": 218,
    "mov": 3,
    "rng": 1,
    "cost": 235,
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "SM02"
    ],
    "growthModifiers": {},
    "specialty": "진형 분리",
    "tactics": "적을 한 칸 밀어낸 뒤 모여드는 지점을 예고한다",
    "weakness": "예고 구역을 벗어나는 적에게 약하다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 양 어깨의 동심원 공진판과 짧은 턱가리개 모양을 강조한다.",
    "memory": "기억을 넘길 때마다 울림의 길이가 한 박자씩 늘었다."
  },
  {
    "id": "M16",
    "name": "초대 니벨",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 210,
    "atk": 93,
    "defense": 0.13,
    "spd": 249,
    "mov": 5,
    "rng": 1,
    "cost": 215,
    "personalPassives": [
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FM05"
    ],
    "growthModifiers": {},
    "specialty": "외곽 봉쇄",
    "tactics": "바깥길을 먼저 잡아 상대의 합류를 늦춘다",
    "weakness": "주력 부대와 같이 움직이면 장점이 줄어든다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 흠집 없는 무광 은색 면갑과 가느다란 안테나 모양을 강조한다.",
    "memory": "처음 깨어난 날, 계승 기록은 비어 있었다. 니벨이 직접 새긴 첫 경로는 동료들을 데리고 돌아온 길이다."
  },
  {
    "id": "M17",
    "name": "제2대 가렌스",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 226,
    "atk": 96,
    "defense": 0.15,
    "spd": 230,
    "mov": 3,
    "rng": 1,
    "cost": 210,
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "빈틈 차단",
    "tactics": "후퇴가 예상되는 칸을 먼저 공격하도록 예약한다",
    "weakness": "상대가 자리를 지키면 예측이 빗나간다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 비스듬한 삼중 차광판과 검은 무릎 고리 모양을 강조한다.",
    "memory": "초대가 예측을 빗맞힌 칸만 따로 모아 매일 퇴로를 다시 계산한다."
  },
  {
    "id": "M18",
    "name": "제3대 브레아",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 235,
    "atk": 101,
    "defense": 0.14,
    "spd": 241,
    "mov": 4,
    "rng": 1,
    "cost": 210,
    "personalPassives": [
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C05"
    ],
    "growthModifiers": {},
    "specialty": "후열 차단",
    "tactics": "예측 사격과 속박을 다른 시점에 써서 퇴로를 닫는다",
    "weakness": "기동력이 낮은 적에게는 실익이 작다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 옆으로 열린 월계형 수신기와 가느다란 팔 덮개 모양을 강조한다.",
    "memory": "이전 기체의 고장 난 수신기를 월계 장식으로 남겼다."
  },
  {
    "id": "M19",
    "name": "제4대 엘리온",
    "faction": "monarch",
    "role": "지원",
    "attack_type": "근접",
    "hp": 270,
    "atk": 85,
    "defense": 0.18,
    "spd": 229,
    "mov": 4,
    "rng": 1,
    "cost": 220,
    "personalPassives": [
      "medic"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SM01"
    ],
    "growthModifiers": {},
    "specialty": "궤도 정비",
    "tactics": "부상한 선봉과 함께 이동하며 보호막으로 교대 시간을 번다",
    "weakness": "지원 대상을 앞질러 나가면 수리하지 못한다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 짧은 장갑 치마와 등 뒤의 접이식 정비 팔 모양을 강조한다.",
    "memory": "지난 세대가 끝내 고치지 못한 관절 하나를 늘 지니고 있다."
  },
  {
    "id": "M20",
    "name": "제2대 밀렌",
    "faction": "monarch",
    "role": "지원",
    "attack_type": "근접",
    "hp": 250,
    "atk": 90,
    "defense": 0.16,
    "spd": 238,
    "mov": 3,
    "rng": 1,
    "cost": 185,
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FM03"
    ],
    "growthModifiers": {},
    "specialty": "시종 호송",
    "tactics": "운반로로 빠르게 복귀해 시종과 후속대에 합류한다",
    "weakness": "혼자 길목을 지킬 화력이 부족하다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 둥근 눈창 두 개와 등쪽의 공구 수납 날개 모양을 강조한다.",
    "memory": "구출한 시종들의 호출음을 출격 신호로 쓴다."
  }
];
const ART = {
  "union": "./territos/union.jpg",
  "black_comet": "./territos/black_comet.jpg",
  "astra": "./territos/astra.jpg"
};
