FactionRegistry.register({
  "id": "union",
  "n": "연합국",
  "english": "Union",
  "lore": "정규군 원정대의 조직적인 연계 전술.",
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
    "perAlly": 0.05,
    "maxBonus": 0.1
  },
  elites: UNITS.filter(u=>u.faction==='union').map(u=>u.id)
});
FieldAbilities.registerPassive({
  id:'cooperation',name:'협동',icon:'link',
  describe:s=>'인접한 아군 엘리트 1기당 공격력과 방어력이 '+Number((s.perAlly*100).toFixed(2))+'% 증가합니다. 최대 '+Number((s.maxBonus*100).toFixed(2))+'%까지 증가합니다.',
  modify(u,stat){
    if(!u.live||!state||(stat!=='atk'&&stat!=='defense'))return 0;
    let adjacent=0;
    for(const ally of state.captains)if(ally!==u&&ally.live&&ally.side===u.side&&dist(ally,u)===1)adjacent++;
    const s=FieldAbilities.settings(u);
    return u[stat]*Math.min(adjacent*s.perAlly,s.maxBonus);
  },
  events:{formation(u){
    const bonus=FieldAbilities.stat(u,'atk')/u.atk-1;
    if(bonus>0&&bonus!==u.teamBonus)FieldAbilities.metric('cooperation',u,bonus);
    u.teamBonus=bonus;
  }}
});
