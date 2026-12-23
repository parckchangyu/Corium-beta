// One source for the live roster, study worker, icons, codex and balance snapshot.
// id, holders, localized name, English name, effect, target, range, radius,
// power, seconds, windup, rounds, description, tip, audio, tags, glyph
const rows=[
  ['FU03',['U10','U12'],'교차 포화','Crossfire','crossfire','enemy',3,0,.85,0,.22,2,
   '다른 아군 엘리트도 기본 공격할 수 있는 적을 함께 조준합니다. 집중 사격 표식이 남아 있으면 위력이 1.5배가 됩니다',
   '먼저 아군의 사거리를 겹치고 표식을 남기세요','shot','공격 강화',
   'M3 4l7 5m4 6 7 5M3 20l7-5m4-6 7-5M12 7l5 5-5 5-5-5zM2 2v5m20 10v5M2 17v5M22 2v5'],
  ['FU04',['U01','U18'],'방패 결속','Shield Link','linkGuard','ally',2,0,.52,4,.15,3,
   '다른 아군 엘리트와 자신에게 각각 보호막을 씌웁니다. 기존 보호막과 겹치면 강한 쪽만 남습니다',
   '돌입할 동료를 지정하고 함께 전진하세요','shield','방어',
   'M2 5l5-2 5 2v7l-5 6-5-6ZM12 5l5-2 5 2v7l-5 6-5-6M5 10h4m6 0h4M7 21h10'],
  ['FB03',['B06','B15'],'반타작','Cut the Load','raid','enemy',2,0,.5,0,.2,3,
   '적 트루퍼가 실은 코리움의 절반을 즉시 빼앗습니다. 소수점 이하는 버리며 한 화물은 한 번만 털 수 있습니다',
   '광산에서 떠난 직후를 노리세요. 빈손이거나 정박 칸에 있는 트루퍼는 털 수 없습니다','haul','제어 약탈',
   'M3 8l6-4 6 4-6 4-6-4v8l6 4 3-2M9 12v8m4-7h9l-4-4m4 4-4 4'],
  ['FB04',['B05','B17'],'부품 뜯기','Salvage','strip','enemy',1,0,.68,4,.2,2,
   '적을 타격하기 전에 남은 보호막을 위력 한도까지 뜯어 자신의 보호막으로 사용합니다. 보호막이 없는 적도 타격합니다',
   '상대가 보호막을 두른 직후 접근하세요. 내 보호막이 더 강하면 그대로 유지됩니다','impact','공격 방어',
   'M3 4l7-2v7l-4 4 4 2v7l-7-8ZM21 4l-7-2v7l4 4-4 2v7l7-8ZM6 12h12'],
  ['FA03',['A08','A18'],'이슬 정화','Dewfall','bloom','ally',3,0,.56,0,.18,2,
   '자신 또는 아군 한 기의 속박과 집중 사격 표식을 지우고 체력을 회복합니다. 병과의 제압은 해제되지 않습니다',
   '속박된 선봉이나 운반병을 풀어 주세요. 부상만 입은 아군도 회복합니다','resonance','회복 방어',
   'M12 2Q8 9 5 12a7 7 0 1 0 14 0Q16 9 12 2ZM8 14h8m-4-4v8M3 3v4M1 5h4m14 0h4m-2-2v4'],
  ['FA04',['A03','A20'],'수액 나눔','Sap Exchange','sap','self',0,2,.68,0,.25,3,
   '자신의 최대 체력 10%를 써서 주변의 다른 아군 중 체력 비율이 낮은 두 기까지 회복합니다',
   '반경 안에 부상자가 있어야 합니다. 두 명이 다쳤을 때 효율이 높습니다','resonance','회복',
   'M12 21V9M12 9Q3 10 2 3q9-1 10 6ZM12 9q9 1 10-6-9-1-10 6ZM2 17h7M5.5 13.5v7M15 17h7m-3.5-3.5v7'],
  ['FM03',['M03','M20'],'계승 칙령','Royal Writ','relay','ally',3,0,0,0,.18,3,
   '다른 아군 모나크 엘리트 발밑에 왕실 표식을 새겨 이번 라운드의 계승 속도를 즉시 최대로 높입니다',
   '첫 타격 전에 전달하세요. 이미 발사한 공격의 횟수는 늘지 않습니다','recharge','이동 강화',
   'M3 4l5 4 4-6 4 6 5-4-2 9H5ZM6 16h12M6 20h9m-2-2 2 2-2 2'],
  ['FM04',['M09','M11'],'왕로 개척','Crown Trail','cleave','enemy',1,0,.76,0,.16,2,
   '적을 베고 그 칸에 다음 라운드의 기동 기록을 남깁니다. 자신이 계승으로 가속 중이면 위력이 1.5배가 됩니다',
   '먼저 계승을 받고 길을 여세요. 다음 라운드에 후속 기사가 빈칸을 이어 밟을 수 있습니다','slash','공격 이동',
   'M5 17 15 4l6-2-2 6L7 19ZM3 13l8 8M2 22l5-5m6 0h9l-3-3m3 3-3 3']
];
export const orders=rows.map(([id,holders,name,english,effect,target,range,radius,power,duration,castTime,cooldownRounds,description,policy,audio,tags,path])=>({
  id,holders,path,settings:{range,radius,power,duration,castTime,cooldownRounds},
  definition:[id,name,english,effect,target,range,radius,power,duration,castTime,cooldownRounds,description,policy,'skill-'+id,audio],
  catalog:{tags:tags.split(' '),revision:'1.570'}
}));
