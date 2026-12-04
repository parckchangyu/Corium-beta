export const FACTIONS = Object.freeze([
  { id: 'union', name: '연합군', color: '#72baff', description: '테리토스 탐사를 위해 파견된 연합 원정대.' },
  { id: 'blackcomet', name: '블랙코멧', color: '#f17e77', description: '난파선의 잔해로 함대를 만든 우주 해적단.' },
  { id: 'astra', name: '아스트라', color: '#8ed790', description: '나무와 교감하며 뿔과 숲의 문화를 간직한 신비로운 외계 종족.' },
]);

// Prototype balance is shared across factions until faction-specific tuning is approved.
const roles = [
  {id:'tank',role:'중장갑 수호자',hp:1000,def:50,atk:80,rng:1,mov:2,spd:60,cost:350,archetype:'tank',color:'#8dcab7'},
  {id:'assault',role:'돌격 캡틴',hp:600,def:20,atk:150,rng:2,mov:3,spd:100,cost:250,archetype:'assault',color:'#77bed9'},
  {id:'scout',role:'기동 정찰병',hp:400,def:10,atk:120,rng:2,mov:4,spd:140,cost:200,archetype:'scout',color:'#b9d877'},
  {id:'sniper',role:'원거리 저격수',hp:300,def:0,atk:250,rng:4,mov:2,spd:70,cost:300,archetype:'sniper',color:'#bca5df'},
  {id:'guard',role:'전선 방어병',hp:850,def:40,atk:110,rng:1,mov:2,spd:80,cost:300,archetype:'tank',color:'#d3b786'},
  {id:'hunter',role:'추격 캡틴',hp:500,def:15,atk:170,rng:2,mov:3,spd:120,cost:290,archetype:'assault',color:'#c8cebd'},
  {id:'ranger',role:'장거리 지원병',hp:450,def:10,atk:180,rng:3,mov:2,spd:90,cost:280,archetype:'sniper',color:'#90bfa8'},
  {id:'breacher',role:'중장갑 돌파병',hp:700,def:25,atk:190,rng:1,mov:3,spd:90,cost:320,archetype:'tank',color:'#dca884'},
  {id:'sentinel',role:'거점 수비병',hp:900,def:35,atk:100,rng:2,mov:2,spd:65,cost:340,archetype:'tank',color:'#92a9c6'},
  {id:'assassin',role:'고속 침투병',hp:350,def:10,atk:200,rng:1,mov:4,spd:160,cost:300,archetype:'scout',color:'#9dcbd1'},
];

// Provisional test names in portrait order.
const roster = {
  union: { prefix: '', names: ['존 스턴', '리암 워커', '이준서', '마야 싱', '마커스 콜', '알렉세이 볼코프', '소피아 레예스', '오마르 하산', '사토 켄지', '한서윤'] },
  blackcomet: { prefix: 'bc_', names: ['철턱', '붉은송곳', '쥐꼬리', '외눈매', '쇠주먹', '잿빛늑대', '갈고리', '갑판망치', '닻지기', '밤칼'] },
  astra: { prefix: 'as_', names: ['아르벨', '실바렌', '네이라', '에르실', '오르딘', '라위엔', '세릴라', '가르온', '엘누아', '이실렌'] },
};

export const CAPTAINS = Object.freeze(FACTIONS.flatMap(({ id: faction }) => {
  const { prefix, names } = roster[faction];
  return roles.map((role, portraitIndex) => Object.freeze({
    ...role, id: prefix + role.id, name: names[portraitIndex], faction, portraitIndex,
  }));
}));

export const factionCaptains = faction => CAPTAINS.filter(captain => captain.faction === faction);
