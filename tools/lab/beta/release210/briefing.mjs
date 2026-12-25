import assert from 'node:assert/strict';

// Only the second mission in each region teaches the convoy response.
// The flanking windows in the fifth missions have independent schedules.
export function installBriefing(read,write){
  const file='territos/v17/shell.js';
  let source=read(file);
  for(const [previous,current] of [
    ['7라운드부터 중앙을 비우면 적이 캐리어를 노립니다. 짐을 실은 아군 곁에서 경계하세요',
     '6라운드부터 짐을 실은 아군 곁에서 경계하세요. 9라운드부터 중앙이 비면 적이 캐리어를 노릴 수 있어요'],
    ['7라운드 전에 중앙을 지키세요. 경로를 바꾸면 채굴이 다시 시작되니 짐을 실은 뒤 바꾸세요',
     '6라운드부터 중앙 수송대를 지키세요. 짐을 실은 뒤 경로를 바꾸고 9라운드부터 기습에 대비하세요'],
    ['7라운드부터 중앙을 호위하고 짐을 실은 적이 지나갈 길목을 노리세요',
     '6라운드부터 중앙을 호위하며 적의 수송로를 끊으세요. 9라운드부터 기습에 대비하세요'],
    ['7라운드 전에 중앙을 엄호하세요. 예상 진입로가 위험하면 빈 정박지로 기지를 옮기세요',
     '6라운드부터 중앙을 엄호하세요. 9라운드부터 기습이 예상되면 빈 정박지로 이동하세요'],
    ['7라운드부터 중앙 채굴 칸 옆을 지켜 기습을 막으세요','6R 중앙 수송대 호위 · 9R 기습 대비'],
    ['낙석을 피해 7라운드 전까지 중앙 채굴 칸 옆을 지키세요','6R 낙석을 피해 중앙 호위 · 9R 기습 대비'],
    ['7라운드부터 공명이 옮겨 가도 중앙 수송대 곁을 지키세요','6R 공명이 옮겨 가도 중앙 호위 · 9R 기습 대비'],
    ['맥동을 피해 7라운드부터 중앙 수송대 곁을 지키세요','6R 맥동을 피해 중앙 호위 · 9R 기습 대비']
  ]){
    assert.equal(source.split(previous).length,2,'convoy briefing drift: '+previous);
    source=source.replace(previous,current);
  }
  write(file,source);
}
