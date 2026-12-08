# CORIUM — 엘리트 아트 작업 인수인계

갱신: 2026-12-08 KST. 이 파일은 작업 재개를 위한 체크포인트이며 승인 또는 배포 증빙이 아니다. 최신 GitHub 브랜치와 Actions 결과를 먼저 확인한다.

## 현재 작업: U01 머서
- 작업 브랜치: `art/elite-artlist-pipeline`. 기존 플레이어 main과 분리.
- 원본 `source-assets/three/elites/U01.glb` (SHA-256 `c8d9f4fb3d8bb9101a513cc0b4ba514d3d06763890336b12e3019ee1ed465057`)를 덮어쓰지 않는다.
- 15관절, 공통 13클립: idle, walk, attack, guard, hit, dodge, critical, heal, death, deploy, retreat, cast, skill.
- 1차 WebGL 검수: [run 48003755993](https://github.com/parckchangyu/Corium-beta/actions/runs/48003755993). 원본 8방향 실루엣 IoU 1.0, 3개 맵 유지, 독립 스켈레톤, 13클립 구조 통과. 외형/모션 품질은 미승인.
- 2차 개선: [20e4002](https://github.com/parckchangyu/Corium-beta/commit/20e4002b47e1ace790a6916847243045ce3f1c8b). UV seam 정합을 유지하면서 welded triangle graph에서 30회 웨이트 확산, 무기/방패의 rigid hand core 1250 welded vertices 잠금. 원본 형상 및 모션 관절 각도 유지; 발 접지 보정은 재생성 시 재계산.
- 로컬 CPU 스키닝 비교 (동일 원본/클립, 클립당 13개 샘플, 기존 WebGL edge metric과 같은 0.002 길이 제외 기준): attack 10.54% → 5.33%, critical 12.84% → 6.23%, guard 9.56% → 4.16%, skill 12.13% → 5.69%, walk 4.19% → 1.98%. 이는 새로운 GLB의 WebGL/시각 승인 결과가 아니다.
- 2차 실제 WebGL 재검수: [run 48004942026](https://github.com/parckchangyu/Corium-beta/actions/runs/48004942026), 기록 시점 queued. 새 artifact의 rig-render-report.json 및 8방향/56px 스틸을 확인한다.

## 다음 작업
1. 2차 artifact 다운로드 및 13종 변형·접지·원본 parity·독립 스켈레톤·시각 QA. 공격/치명타 무기 결합과 갑옷 경계, guard/cast/skill 포함.
2. 통과 후 기존 승인/13클립 런타임 매핑 규격을 정리한다. 현재 6클립 호환 규격을 13클립 완성으로 혼동하지 않는다. 실제 전투와 스킬 도감에서 모든 이벤트 연결을 검증한다.
3. 사용자 외형/전투 적용 승인과 실제 모바일 검수 전까지 원본, approvals.json, main, BETA, PUBLIC을 교체하지 않는다.
4. 이후 U02 제작 후보를 진행할 때도 동일한 3.5등신 Artlist 2단계 표준을 사용한다. 개별 역할과 장비는 최신 roster 기준. U01 웨이트 마스크를 다른 유닛에 복사하지 않는다.

제작 규칙: [docs/ELITE_ARTLIST_PIPELINE.md](docs/ELITE_ARTLIST_PIPELINE.md), [AGENTS.md](AGENTS.md).

## 2차 WebGL 검수 완료 / 이벤트 연동 후보
- [run 48004942026](https://github.com/parckchangyu/Corium-beta/actions/runs/48004942026) 성공, 13종 WebGL 클립 검증, 8방향 rest IoU 1.0, 경고 및 브라우저 오류 0건. 후보 sha256 5dc7779bc28a84ed94b12f819d6ecd8e203365b3c392cdb463ef582481bdcd38, 5,105,996 bytes. Artifact 16143755120. 사용자 최종 승인/모바일 검수는 미완료.
- 13클립 선택기, output-only 전투 시각 cue 어댑터, 사망/철수 렌더 snapshot 및 schema 2 원본/리깅 분리 승인 게이트를 작업 브랜치에 준비. 원본 전투 소스는 변경하지 않음. 빈 승인 목록 유지. 새 코드의 CI와 실제 후보 게임 플레이 검수는 별도 확인 필요.

- 별도 인게임 검수: canonical build의 일반 회귀 검사와 기존 playable artifact 업로드 뒤, art 브랜치에서만 임시 복제 플레이어에 U01 후보를 로드. 실제 명령/스킬 및 제어된 예측·출격·사망 큐를 사용하여 13종 연결, 철수 시각 수명, 5×5 스킬 도감을 확인한다. 후보 플레이어는 업로드/배포하지 않는다. 실행 결과 확인 전 완료로 표기하지 않는다.

- 2026-12-08 16:15 KST: run 48008087596 reached skill-book check after all 13 field assertions succeeded; skill preview promotion timed out. Correct cross-realm ArrayBuffer copy in external loader (likely cause, awaiting rerun); persist field evidence and skill iframe diagnostics independently. No deployment or approval changes.

## v1.315 BETA release authorization
- Owner requested deployment after [all automated integration tests passed](https://github.com/parckchangyu/Corium-beta/actions/runs/48009370831). All 13 field events, C09 skill iframe, browser errors zero. Candidate SHA-256 5dc7779bc28a84ed94b12f819d6ecd8e203365b3c392cdb463ef582481bdcd38. User-supplied original GLB is the approved reference; 2D input and exact preset unverified. No PUBLIC release; physical iPhone QA pending. Main release CI must regenerate exact candidate, pass legacy compatibility and approved-player 13-motion QA, then verify actual HTTPS asset bytes. Do not report deployment complete before publish-beta succeeds.
