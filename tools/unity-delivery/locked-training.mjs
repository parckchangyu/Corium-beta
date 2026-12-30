// Run after updateTraining. Retain the original drill numbers and checkpoints
// so an existing training save can resume on either side of a demonstration.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

export function lockedTraining(root){
  function patch(file,edits){
    const path=join(root,file),original=readFileSync(path,'utf8');
    let source=original;
    for(const [from,to] of edits){
      const installed=source.split(to).length-1;
      const missing=source.replace(to,'').split(from).length-1;
      assert.equal(installed+missing,1,'Unexpected lesson anchor in '+file+' / '+from.slice(0,55));
      if(!installed)source=source.replace(from,()=>to);
    }
    if(original!==source)writeFileSync(path,source);
  }

  patch('beta-portal.js',[
    // Mining, repairs and the convoy race used to play while planning. Give
    // them a full action clock, even on an empty field with no elite orders.
    ["state.energyCombat=['03','04','05','06','07','08A','08B','08C','09D'].includes(session.id);",
     "state.energyCombat=['02','03','04','05','06','07','08A','08B','08C','09A','09D','09E'].includes(session.id);"],
    [`    setPlayback(!!item.play);
    item.enter?.();
    if(s.current!==item)return;`,
     `    setPlayback(!!item.play);
    item.enter?.();
    if(s.current!==item)return;
    if(item.play&&['02','09A','09E'].includes(s.id)&&state.phase==='command')phaseAction();`],
    // Both sides of the ambush use move + in-range fire, not a chained order.
    ['planMove(hero,{x:4,y:8});planAttack(hero,enemy,enemy);','return planMove(hero,{x:4,y:8});'],
    ['planMove(enemy,crewFront);planAttack(enemy,worker,worker);state.ready[1]=true;',
     'planMove(enemy,crewFront);state.ready[1]=true;'],
    ['TrooperCorps.hurt(worker,worker.hp-6);','TrooperCorps.hurt(worker,worker.hp-1);'],
    ['분대가 채굴 칸에 도착하는 걸 지켜보세요.','액션이 시작되면 트루퍼도 움직여요. 채굴 칸을 지켜보세요.'],
    ['설명을 읽는 동안 훈련 시계는 멈춰 있어요','커맨드에는 엘리트와 트루퍼가 모두 멈춰요'],
    ['이동 후엔 적에게 다가가며 자동으로 공격해요','도착한 칸을 지키며 사거리 안의 적을 공격해요'],
    ['이동이 끝나면 이동력만큼 더 움직이며 싸워요','도착한 칸에서 병과에 맞게 공격 대상을 골라요'],
    ['이동하며 싸우려면 이동을 선택하세요','다른 칸에서 싸우려면 이동을 선택하세요'],
    ['공격하던 적이 멀어지면 추격을 눌러 보세요','추격을 누르면 이동력을 다 썼어도 이동력만큼 더 따라가요'],
    ['액션이 시작되면 긴급 회피 아이콘이 나타나요','액션이 시작되면 긴급 회피를 쓸 수 있어요']
  ]);
  patch('territos/v17/tactics.js',[
    ['이동 후 적에게 접근해 공격','도착한 칸에서 사거리 안의 적을 공격']
  ]);
  patch('territos/v17/expedition.js',[
    ["'이동 후 포격','적 정박지 네 칸 중 한 곳으로 이동을 예약하면 공격이 포격으로 바뀝니다. 포격을 누르면 이번 턴에 도착 후 적 캐리어를 공격합니다. 이동을 취소하면 포격도 취소됩니다.'",
     "'공격 위치','캐리어도 현재 위치에서 공격합니다. 사거리 밖이면 먼저 이동한 뒤 다음 커맨드에서 선체 공격을 지정하세요.'"],
    ['속도를 10으로 나눈 뒤 반올림한 횟수만큼 타격합니다. 공격력을 횟수로 나눈 값이 한 번의 기본 위력입니다.',
     '공속을 10으로 나누고 반올림한 뒤 1.5를 곱해 올림합니다. 공격력을 이 횟수로 나누면 한 번의 기본 위력이 됩니다.'],
    ['공격력 100, 속도 50이면 5회 공격합니다. 한 번의 기본 위력은 20입니다.',
     '공격력 100, 공속 50이면 최대 8회 공격합니다. 한 번의 기본 위력은 12.5입니다.'],
    ['30초 동안 명령을 수정할 수 있습니다. 시간이 끝나면 양쪽이 동시에 행동합니다.',
     '커맨드에는 모든 유닛이 멈춥니다. 이동과 교전, 채굴과 운반은 액션에서만 진행됩니다.'],
    ['30초 동안 엘리트가 명령에 따라 싸웁니다.',
     '30초 동안 엘리트가 명령을 수행하고 트루퍼가 임무를 이어갑니다.'],
    ['행동이 끝나면 다시 커맨드로 돌아갑니다. 트루퍼는 두 페이즈 모두 움직입니다.',
     '액션이 끝난 위치에서 다음 커맨드를 시작합니다. 트루퍼도 그 자리에서 다음 액션을 기다립니다.'],
    ['지정한 칸으로 이동한 뒤 스스로 적을 찾습니다. 교전을 시작할 때 이동력만큼 더 다가갈 수 있습니다.',
     '지정한 칸까지 이동합니다. 도착한 자리에서 병과에 맞게 사거리 안의 적을 골라 공격합니다.'],
    ['지금 위치에서 선택한 한 칸만 계속 노립니다. 적이 빠져나가면 그 칸을 지킵니다. 공격하던 적을 따라가려면 액션 중 추격을 누르세요.',
     '현재 위치에서 지정한 한 칸만 공격합니다. 빈칸에 적 엘리트가 들어오면 예측 적중, 아무도 없으면 불발입니다.'],
    ['제자리에서 방어력을 적용받고 이미 인접해 있거나 새로 접근하는 적을 공격합니다.',
     '제자리에서 방어력을 적용받습니다. 주변 8칸에 이미 있거나 새로 들어오는 적을 공격합니다.'],
    ["'아군 밀림','멀리서 이동해 아군의 칸에 들어가면 그 아군이 옆 빈칸으로 밀릴 수 있습니다.'",
     "'아군 위치','제자리를 지키는 아군은 밀려나지 않습니다. 이동할 때 비어 있는 길을 고르세요.'"],
    ["'위치 복귀','액션이 끝나면 명령한 이동의 마지막 도착 칸으로 돌아갑니다. 이동 명령이 없으면 처음 자리를 유지합니다.'",
     "'위치 유지','추격이나 긴급 회피로 자리를 옮겨도 자동으로 돌아가지 않습니다. 다음 커맨드에서 새 위치를 확인하세요.'"],
    ['이동 후에는 사거리 안의 적에게 기본 공격을 합니다. 공격하던 적이 사거리 밖으로 나가면 자동으로 쫓지 않습니다. 남은 이동력으로 따라가려면 추격을 누르세요. 이동력과 타격 횟수는 다음 액션에 다시 채워집니다.',
     '이동을 마치면 그 자리에서 교전합니다. 적이 사거리를 벗어나면 추격을 직접 명령하세요.'],
    ['공격하던 적을 남은 이동력만큼 따라갑니다.',
     '기존 이동력 소모와 관계없이 자신의 이동력만큼 추가로 이동해 공격하던 적을 따라갑니다.'],
    ['캐리어에 도착하면 코리움이 늘어납니다.','액션 중 캐리어에 짐을 내리면 코리움이 늘어납니다.']
  ]);
}
