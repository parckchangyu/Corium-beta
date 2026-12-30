// Run after updateTraining. Retain the original drill numbers and checkpoints
// so an existing training save can resume on either side of a demonstration.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

export function lockedTraining(root){
  function patch(file,edits){
    const path=join(root,file),original=readFileSync(path,'utf8');
    let source=original;
    for(const [previous,to] of edits){
      // Accept the first stationary-combat guide as well as the original
      // package. Exactly one old variant or the finished copy may be present.
      const variants=Array.isArray(previous)?previous:[previous];
      const installed=source.split(to).length-1;
      const rest=source.replace(to,'');
      const matches=variants.reduce((n,from)=>n+rest.split(from).length-1,0);
      assert.equal(installed+matches,1,'Unexpected lesson anchor in '+file+' / '+variants[0].slice(0,55));
      if(!installed)source=source.replace(variants.find(from=>source.includes(from)),()=>to);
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
    // Keep 05's order replacement drill and the existing checkpoint offsets
    // of 06. Grade the last resolved result, not merely whether a shot fired.
    ['다른 적이 다가와도 지정한 칸만 노려요','다른 적이 그 칸에 들어오면 새로 들어온 적이 맞아요'],
    ['첫 타격 뒤 통뼈가 옆으로 빠져요','통뼈가 이동해도 마테오의 사거리 안에 있어요'],
    ["title:'떠난 적에게는 피해가 없어요'","title:'스침 · 50%'"],
    ['사거리 안에 있어도 선택한 칸만 노려요\\n다른 적이 들어오면 그 적이 맞아요',
     '노린 칸은 비었지만 통뼈는 사거리 안에 있어요\\n이때는 매 타격마다 절반의 피해를 줘요'],
    ["title:'머서는 제자리를 지켜요'","title:'회피 · 0%'"],
    [['공격은 지정한 칸에 적이 다시 들어오길 기다려요\\n이동하며 싸우려면 이동을 선택하세요',
      '공격은 지정한 칸에 적이 다시 들어오길 기다려요\\n다른 칸에서 싸우려면 이동을 선택하세요',
      '통뼈가 사거리 밖으로 물러났어요\\n머서는 제자리를 지키고 통뼈는 피해를 받지 않아요'],
     '통뼈가 사거리 밖으로 물러났어요\\n이제 머서의 공격을 피해요'],
    ['첫 타격 뒤 통뼈의 피해 표시를 지켜보세요','머서가 들어오면 마테오의 사격이 막혀요'],
    ["title:'차단 · 피해 중단'","title:'차단 · 0%'"],
    ['이렇게 이동을 예측해 맞히면 두 배의 피해를 줘요','그 칸에 있는 동안 매 타격마다 두 배의 피해를 줘요'],
    ["const success=()=>hero.order?.result==='predicted';",
     "const verdict=()=>hero.order?.result||'miss';\n  const success=()=>verdict()==='predicted';"],
    ["success()?'예측 성공 · 200%':hero.shotsFired?'현재 칸에만 타격':'불발'",
     "success()?'예측 성공 · 200%':({graze:'스침 · 50%',hit:'타격 · 100%',evade:'회피 · 0%',blocked:'차단 · 0%'})[verdict()]||'불발'"],
    ["hero.shotsFired?'적이 떠난 뒤에는 그 칸에 피해를 줄 수 없어요\\n이번엔 통뼈가 들어올 빈칸을 노려 보세요':",
     "verdict()==='graze'?'통뼈가 있던 칸을 노려서 절반만 맞았어요\\n이번엔 통뼈가 들어올 빈칸을 노려 보세요':\n        verdict()!=='miss'?'통뼈가 한 칸 다가와요. 도착할 빈칸을 미리 노려 보세요.':"],
    // 07 pauses after a simultaneous hit, then waits for another volley.
    ["closeUp('먼저 들어온 적을 공격해요','경계 범위 안에 들어온 적을 자동으로 공격해요\\n한 번에 기본 타격의 30%를 줘요',()=>!first.live)",
     "closeUp('두 적을 동시에 공격해요','주변 8칸 안의 모든 적을 함께 공격해요\\n한 명당 기본 타격의 30%를 줘요',()=>!first.live&&second.curhp<12)"],
    ['첫 번째 적이 쓰러졌어요','두 적이 함께 맞았어요'],
    ['오른쪽에 장다리가 남아 있어요\\n마테오가 다음에 누구를 노리는지 보세요',
     '한 명은 쓰러졌고 장다리도 체력이 줄었어요\\n다음 경계 공격을 지켜보세요'],
    ["closeUp('대상을 바꿨어요','경계는 상대가 사라지면 범위 안의 다른 적을 찾아요',()=>second.curhp<12)",
     "closeUp('남은 적을 또 공격해요','공격할 때마다 주변 8칸에 남은 적이 모두 맞아요',()=>hero.intercepts>=2)"],
    ['적의 공격은 처음 정한 칸만 노려요\\n자리를 옮긴 마테오를 따라가지 않아요',
     '긴급 회피에 성공했어요\\n사거리 안에 남아도 이번 공격을 피할 수 있어요'],
    ['공격하던 적이 멀어지면 추격을 눌러 보세요','추격을 누르면 이동력을 다 썼어도 이동력만큼 더 따라가요'],
    ['액션이 시작되면 긴급 회피 아이콘이 나타나요','액션이 시작되면 긴급 회피를 쓸 수 있어요']
  ]);
  patch('territos/v17/tactics.js',[
    ['이동 후 적에게 접근해 공격','도착한 칸에서 사거리 안의 적을 공격'],
    ['지정 칸만 공격 · 빈칸은 적 진입 대기','현재 위치에서 공격 · 빈칸은 적 진입 대기'],
    ['경계 · 인접 8칸 방어','경계 · 주변 8칸 동시 공격'],
    ['경계 중 방어력 적용 · 주변 8칸 · 기본 타격의 30% · 시작부터 인접한 적도 공격',
     '경계 중 방어력 적용 · 주변 8칸의 모든 적에게 각각 기본 타격의 30%'],
    ['경계 중에만 방어력 적용 · 이번 액션 종료까지 연속 경계 · 주변 8칸 · 기본 타격의 30% · 횟수 제한 없음',
     '경계 중에만 방어력 적용 · 액션 종료까지 주변 8칸의 모든 적에게 각각 30% · 횟수 제한 없음']
  ]);
  const verdictRows=guard=>`['타격','적이 있던 칸에 남은 적이나 그 자리를 대신한 적이 맞습니다. 빈칸에 들어온 트루퍼도 일반 피해를 받습니다.',pct('hit')],
        ['스침','지정한 칸이 비고 원래 노린 엘리트나 트루퍼가 사거리 안에 남으면 매번 절반의 피해를 줍니다.',pct('graze')],
        ['회피','원래 표적이 사거리 밖으로 나가거나 긴급 회피에 성공하면 피해를 주지 못합니다.','0%'],
        ['경계','${guard}',pct('intercept')],`;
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
    [['지금 위치에서 선택한 한 칸만 계속 노립니다. 적이 빠져나가면 그 칸을 지킵니다. 공격하던 적을 따라가려면 액션 중 추격을 누르세요.',
      '현재 위치에서 지정한 한 칸만 공격합니다. 빈칸에 적 엘리트가 들어오면 예측 적중, 아무도 없으면 불발입니다.'],
     '현재 위치에서 한 칸을 조준합니다. 적이 있는 칸과 빈칸 중 어디를 골랐는지에 따라 타격 판정이 달라집니다.'],
    [["['타격','적이 있던 칸에 타격 순간에도 적이 있습니다. 빈칸으로 들어온 트루퍼에게도 같은 위력을 적용합니다',pct('hit')],",
      verdictRows('주변 8칸에 있는 적을 제자리에서 공격합니다.')],
     verdictRows('주변 8칸의 모든 적에게 각각 적용됩니다.')],
    ['미리 노린 빈칸에 적 엘리트가 들어오면 예측 치명타가 터집니다',
     '미리 노린 빈칸에 들어온 적 엘리트에게는 그 칸에 있는 동안 매번 두 배의 피해를 줍니다.'],
    ['공격으로 노린 칸에 적이 들어오지 않으면 피해가 없습니다','미리 노린 빈칸에 적이 들어오지 않으면 피해를 주지 못합니다.'],
    ['한 번의 기본 위력이 20이면 방어 효과를 적용하기 전 일반 타격은 20, 예측 적중은 40입니다.',
     '한 번의 기본 위력이 20이면 방어 효과를 적용하기 전 경계는 6, 스침은 10, 타격은 20, 적중은 40입니다.'],
    ['적이 지금 서 있는 칸을 지정하면 적이 머무는 동안 일반 피해를 줍니다. 적이 떠나면 원래 칸을 지키거나 추격을 눌러 따라갈 수 있습니다.',
     '표적이 떠난 뒤 그 칸이 비면 사거리 안에서는 스침, 밖에서는 회피입니다. 다른 적이 그 칸에 들어오면 그 적을 타격합니다.'],
    ['적의 진입로를 읽고 빈칸을 지정하세요. 적 엘리트가 들어오면 예측 치명타를 줍니다.',
     '적 엘리트가 들어오면 적중합니다. 그 적이 떠나면 스침 없이 다음 진입을 기다립니다.'],
    ["['불발','적이 떠나면 지켜보던 칸은 비어 있음',3,6,[6]]",
     "['스침','원래 표적이 옆 칸으로 이동해도 사거리 안이면 절반 피해',3,6,[7]]"],
    ['미리 노린 빈칸에 적이 들어오면 두 배 피해','미리 노린 빈칸에 적 엘리트가 들어오면 두 배 피해'],
    [['제자리에서 방어력을 적용받고 이미 인접해 있거나 새로 접근하는 적을 공격합니다.',
      '제자리에서 방어력을 적용받습니다. 주변 8칸에 이미 있거나 새로 들어오는 적을 공격합니다.'],
     '제자리에서 방어력을 적용받습니다. 주변 8칸의 모든 적을 동시에 공격합니다.'],
    ["사거리와 관계없이 인접 8칸을 감시합니다. 적이 머무는 동안 공격 속도에 맞춰 일반 타격 위력의 '+pct('intercept')+'로 계속 공격합니다.",
     "사거리와 관계없이 대각선까지 주변 8칸을 지킵니다. 공격할 때마다 범위 안의 모든 적에게 각각 기본 타격의 '+pct('intercept')+'만큼 피해를 줍니다."],
    ["'표적 선택','자율 교전에서는 병과에 따라 표적을 고릅니다. 저격은 지원과 후열을, 수호는 가까운 아군을 위협하는 적을 우선합니다.'",
     "'동시 공격','처음부터 인접한 적과 새로 들어온 적이 함께 맞습니다. 적이 여럿이어도 한 명당 위력은 줄지 않습니다.'"],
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
