FactionRegistry.register({
  "id": "black_comet",
  "n": "블랙코멧",
  "english": "Black Comet",
  "lore": "개조한 캐리어로 수송로를 노리는 고철 해적.",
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
    "back": "black_comet-back.webp",
    "hull": "black_comet-hulls.webp"
  },
  "audio": {
    "flip": "coin",
    "passive": "coin"
  },
  "passives": [
    "plunder"
  ],
  "ai": {
    "cargo": 2.4
  },
  "balance": {
    "cargoRate": 1
  },
  elites: UNITS.filter(u=>u.faction==='black_comet').map(u=>u.id)
});
