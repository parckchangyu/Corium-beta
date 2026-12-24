import {readFile} from 'node:fs/promises';

// Only the player's display strings are changed. Combat identifiers, training
// anchors, save fields, full skill names and their targeting rules stay intact.
const phrases=[
 ['관측 이래 최초로 억 단위의 코리움이 발견됐다<br>테리토스의 해안에서 네 세력의 전쟁이 시작된다','하나의 광맥, 네 세력의 전쟁'],
 ['한 세력의 기본 엘리트 5기가 합류합니다','기본 엘리트 5기'],
 ['선택한 세력은 확정 후 바꿀 수 없어요','확정 후 변경 불가'],
 ['수료 보상 · 세력 선택 후 5기','수료 후 세력 선택 · 5기'],
 ['훈련용 대원은 임시 배치됩니다<br>전 과목 수료 후 전장과 친구대전이 열립니다','대원 대여 · 수료 후 전장·친선전 개방'],
 ['훈련 목록에서 첫 세력을 선택하세요','첫 세력을 선택하세요'],
 ['저장 상태를 확인한 뒤 다시 시도하세요','저장 실패 · 재시도'],
 ['훈련 기록을 저장하지 못했어요','훈련 저장 실패'],
 ['파란 이동 범위 안의 칸을 선택하세요','이동 범위 밖'],
 ['주황색 공격 범위에서 선택하세요','공격 범위 밖'],
 ['유효한 스킬 대상을 선택하세요','대상 지정 불가'],
 ['적 정박지 4칸 안에서만 캐리어를 공격할 수 있습니다','사거리·시야 밖'],
 ['V자 3칸이 들어가는 지점을 선택하세요','V자 3칸 필요'],
 ['다음 커맨드부터 출격할 수 있습니다','다음 라운드 출격'],
 ['준비를 취소한 뒤 출격하세요','준비 취소 후 출격'],
 ['수용량과 보유 코리움을 확인하세요','정원·비용 확인'],
 ['강화 비용과 레벨을 확인하세요','강화 비용·레벨 확인'],
 ['베이스를 벗어나면 공격할 수 있습니다','기지 밖에서 공격 가능'],
 ['아군과 사거리가 겹친 적 선택','공동 사거리 내 적 선택'],
 ['뒤 한 칸 확보 · 적 엘리트나 화물 선택','뒤 1칸 필요 · 적 또는 화물'],
 ['교체할 아군과 대기 대원을 선택하세요','교체할 두 대원 선택'],
 ['대기 대원이 없어요 · 출전할 캡틴을 바꿀 수 있어요','대기 없음 · 캡틴 변경 가능'],
 ['보유 엘리트 5명을 편성하세요','엘리트 5기 필요'],
 ['처음부터 다시 시작하시겠습니까?','다시 시작할까요?']
];
export async function installInterface(patch){
  const colors=(await Promise.all(['interface.css','field-glass.css','menu-glass.css'].map(name=>readFile(new URL(name,import.meta.url),'utf8')))).join('\n');
  const shorten=src=>phrases.reduce((s,[long,short])=>s.replaceAll(long,short),src);
  for(const f of ['beta-portal.js','territos/v17/tactics.js','territos/battle-v15.js','territos/v17/shell.js'])await patch(f,shorten);
  await patch('beta-portal.css',s=>s+'\n'+colors);
}
