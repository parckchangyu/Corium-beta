FactionRegistry.register({
  "id": "union",
  "n": "연합국",
  "english": "Union",
  "lore": "정규군 원정대의 조직적인 연계 전술.",
  "archive": ["군번줄과 청색 식별등은 같은 부대의 표식이다. 캐리어의 규격형 격납고와 전개 램프는 원정대를 한 편제로 움직이게 한다.", "테리토스에서는 인접한 엘리트들이 서로 엄호하며 경쟁 원정대로부터 수송로를 지킨다."],
  "color": "#59cce9",
  "obj": "군번줄",
  "kind": "tag",
  "token": "군번줄",
  "active": true,
  "released": true,
  "carrier": {
    "art": "union"
  },
  "trooper": {
    "art": "union"
  },
  "visuals": {
    "rig": "U",
    "heights": [44,42,41,44,44,38,40,46,42,44,41,44,42,44,40,40,39,44,42,44],
    "back": "union-back.webp",
    "hull": "union-hulls.webp"
  },
  "audio": {
    "flip": "tag",
    "passive": "confirm"
  },
  "passives": [
    "cooperation"
  ],
  "ai": {
    "formation": 1.25
  },
  "balance": {
    "perAlly": 0.18,
    "maxBonus": 0.36
  },
  elites: UNITS.filter(u=>u.faction==='union').map(u=>u.id)
});
function formationNeighbors(a,b){return Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))===1}
function cooperationBonus(u){
  const s=FieldAbilities.settings(u);
  let allies=0;
  for(const ally of state.captains)if(ally.live&&ally.side===u.side&&formationNeighbors(ally,u))allies++;
  return Math.min(allies*s.perAlly,s.maxBonus);
}
FieldAbilities.registerPassive({
  id:'cooperation',name:'협동',icon:'link',
  describe:s=>'주변 8칸의 아군 엘리트 1기당 공격력과 방어력이 '+Number((s.perAlly*100).toFixed(2))+'% 증가합니다. 최대 '+Number((s.maxBonus*100).toFixed(2))+'%까지 증가합니다.',
  modify(u,stat){
    if(!u.live||!state||(stat!=='atk'&&stat!=='defense'))return 0;
    return u[stat]*cooperationBonus(u);
  },
  events:{formation(u){
    const bonus=cooperationBonus(u);
    if(bonus>(u.teamBonus||0))FieldAbilities.cue('cooperation',u,bonus);
    u.teamBonus=bonus;
  }}
});
