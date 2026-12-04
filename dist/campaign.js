// Season 1 scenarios use the same battlefield, unit stats and starting funds.
const missions = [
  ['미지의 신호', '테리토스 궤도에서 코리움 신호를 포착했다. 폐선 주변을 수색 중인 해적 정찰대보다 먼저 표본을 회수하라.', 'blackcomet', 1200],
  ['해안 상륙', '조수가 빠지자 해안에 광맥이 드러났다. 아스트라 순찰대가 길을 막기 전에 상륙 거점을 확보하라.', 'astra', 1500],
  ['끊어진 중계선', '절벽의 중계소에서 연합군 선발대가 독자적인 채굴을 시작했다. 수송로를 열어 본대에 보낼 물량을 확보하라.', 'union', 1800],
  ['붉은 채석장', '블랙코멧이 폐채석장 입구에 감시병을 세웠다. 사선을 피해 트루퍼를 광산으로 보내라.', 'blackcomet', 2200],
  ['뿌리 아래 광맥', '아스트라가 뿌리 숲을 통과하는 귀환로를 노린다. 광석을 실은 트루퍼가 무사히 돌아오도록 엄호하라.', 'astra', 2600],
  ['갈라진 전선', '연합군 파견대가 세 광산을 잇는 고개에서 대열을 재정비한다. 부상자를 철수시키는 틈에 광맥을 선점하라.', 'union', 3000],
  ['궤도 엘리베이터', '블랙코멧 주력대가 승강장을 장악했다. 세 갈래로 들어오는 캡틴을 막으며 반출 물량을 확보하라.', 'blackcomet', 3400],
  ['수정 협곡', '협곡을 지키는 아스트라가 약해진 캡틴을 집중 공격한다. 호위 대형을 유지하며 협곡을 건너라.', 'astra', 3900],
  ['이동 요새', '연합군 기동대가 캐리어를 옮겨 전선을 우회한다. 바뀐 하역 지점을 확인하고 수송로를 다시 지켜라.', 'union', 4400],
  ['테리토스 심장부', '블랙코멧의 행성 요새가 마지막 광맥을 틀어쥐었다. 수비대를 돌파하고 궤도 반출에 필요한 코리움 전량을 확보하라.', 'blackcomet', 5000],
];

export const STAGES = Object.freeze(missions.map(([name, description, enemyFaction, goal], index) => {
  const id = index + 1;
  return Object.freeze({
    id, name, description, enemyFaction, goal,
    ai: Object.freeze({
      captainCap: id < 3 ? 1 : id < 7 ? 2 : 3,
      upgradeCap: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5][index],
      upgradeReserve: 180 - 12 * index,
      economySeconds: 10 - 0.8 * index,
      planSeconds: 4 - 0.35 * index,
      focusMines: id >= 3,
      guard: id >= 4,
      interceptCargo: id >= 5,
      retreatRatio: id >= 6 ? 0.25 + 0.02 * (id - 6) : 0,
      assessTargets: id >= 8,
      relocateEvery: id >= 9 ? 12 - id : 0,
    }),
  });
}));

export function getStage(id) {
  return Number.isInteger(id) && id >= 1 && id <= STAGES.length ? STAGES[id - 1] : null;
}
