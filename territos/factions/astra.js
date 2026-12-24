FactionRegistry.register({
  "id": "astra",
  "n": "아스트라",
  "english": "Astra",
  "lore": "살아 있는 목재와 코리움의 공명을 사용하는 원정대",
  "archive": ["사슴뿔과 수피 갑주, 수액빛 나뭇잎이 원정대의 표식이다 살아 있는 목재 방주의 가지 사이로 녹색 코어가 빛난다", "테리토스에서는 광맥 가까이에서 일어나는 공명을 이용해 채굴 지점을 지킨다"],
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
    "heights": [49,46,51,48,46,51,43,49,49,48,45,49,46,50,49,47,46,48,45,51],
    "back": "astra-back.webp",
    "hull": "astra-hulls.webp"
  },
  "audio": {
    "flip": "leaf",
    "passive": "resonance"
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
FieldAbilities.registerPassive({
  id:'resonance',name:'공명',icon:'sprout',
  describe:(s,u)=>'액션 페이즈가 끝날 때 최대 체력의 '+Number((s.healRate*(u?.healingReceived??1)*100).toFixed(2))+'%를 회복합니다',
  events:{actionEnd(u){
    if(!u.live||u.curhp<=0||u.lastResonance===state.round)return;
    u.lastResonance=state.round;
    const amount=FieldAbilities.recoveryAmount(u,u.hp*FieldAbilities.settings(u).healRate);
    if(amount>0){u.curhp+=amount;globalThis.CoriumVitals?.add(state,u,amount);u.healedAt=state.elapsed;FieldAbilities.cue('resonance',u,amount)}
  }}
});
