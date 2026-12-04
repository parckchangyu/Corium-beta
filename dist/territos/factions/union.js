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
