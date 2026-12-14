FactionRegistry.register({
  "id": "black_comet",
  "n": "블랙코멧",
  "english": "Black Comet",
  "lore": "개조한 캐리어로 수송로를 노리는 고철 해적",
  "archive": ["노획 장갑을 덧대고 용접한 해적선에는 같은 모양의 추진부가 드물다 대원들은 생김새와 버릇을 딴 별명으로 서로를 부른다", "테리토스에서는 광산과 캐리어 사이를 오가는 경쟁 원정대의 화물을 노린다"],
  "color": "#e97e70",
  "obj": "해적주화",
  "kind": "coin",
  "token": "고철 해적 주화",
  "active": true,
  "released": true,
  "carrier": {
    "art": "black_comet"
  },
  "trooper": {
    "art": "black_comet"
  },
  "visuals": {
    "rig": "B",
    "heights": [44,45,43,44,43,43,46,40,42,40,45,43,43,40,43,42,40,45,41,43],
    "back": "black_comet-back.webp",
    "hull": "black_comet-hulls.webp"
  },
  "audio": {
    "flip": "coin",
    "passive": "plunder"
  },
  "passives": [
    "plunder"
  ],
  "ai": {
    "cargo": 2.4
  },
  "balance": {
    "cargoRate": 0.8
  },
  elites: UNITS.filter(u=>u.faction==='black_comet').map(u=>u.id)
});
FieldAbilities.registerPassive({
  id:'plunder',name:'약탈',icon:'loot',
  describe:s=>'적 일반 트루퍼 처치 시 빈손이면 3코리움을 얻고, 운반 중이면 적재량의 '+Number((s.cargoRate*100).toFixed(2))+'%를 탈취합니다',
  events:{kill(killer,victim){
    if(victim.id||victim.side===killer.side||victim.foreman)return;
    const amount=victim.carry?victim.carry*FieldAbilities.settings(killer).cargoRate:3;
    if(!amount)return;
    state.corium[killer.side]+=amount;
    if(state.plundered)state.plundered[killer.side]+=amount;
    if(state.report&&!killer.side)state.report.loot+=amount;
    FieldAbilities.cue('plunder',killer,amount,victim);
  }}
});
