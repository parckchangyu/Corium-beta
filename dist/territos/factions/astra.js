FactionRegistry.register({
  "id": "astra",
  "n": "아스트라",
  "english": "Astra",
  "lore": "살아 있는 목재와 코리움의 공명을 사용하는 원정대.",
  "color": "#a4e69d",
  "obj": "나뭇잎",
  "kind": "leaf",
  "token": "수액 나뭇잎",
  "active": true,
  "released": true,
  "carrier": {
    "art": "astra"
  },
  "trooper": {
    "art": "astra"
  },
  "visuals": {
    "rig": "A",
    "back": "astra-back.webp",
    "hull": "astra-hulls.webp"
  },
  "audio": {
    "flip": "leaf",
    "passive": "leaf"
  },
  "passives": [
    "resonance"
  ],
  "ai": {
    "survival": 2
  },
  "balance": {
    "healRate": 0.04
  },
  elites: UNITS.filter(u=>u.faction==='astra').map(u=>u.id)
});
