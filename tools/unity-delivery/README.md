# CORIUM 통합 베타 배포

플레이 주소는 https://parckchangyu.github.io/Corium-beta/ 이다. 기존 PWA의 식별자와 범위를 유지한다. Unity 저장 경로는 unity-beta/로 고정한다. 게임 안의 친선전과 본부는 같은 출처의 계정 화면을 연다. 초대 링크는 기존 #friend= 형식을 사용한다.

## 단일 버전

- 기존 게임 콘텐츠는 main에서 검증한 캠페인 워커를 사용한다. Unity 빌드는 unity-v2000에서 Windows 편집기를 거쳐 전달한다. 배포는 두 경로 모두 beta-github-pages 동시성 그룹에서 실행한다.
- pack.sh는 검증한 Unity 바이너리의 커밋에서 변환기를 읽는다. 매 배포마다 최신 캠페인 워커로 로컬 전투와 온라인 화면에 쓰는 규칙을 다시 생성한다. 원본 바이너리, 원본 규칙 파일, 계정 데이터는 수정하지 않는다.
- friend-gate.sh는 검증한 워커가 변경되면 서버 브랜치 server/friends-1620의 워커만 갱신한다. 테스트 실패나 동시 수정 시 중단한다. 동일한 워커가 이미 실행 중이면 방을 유지하고 서버를 재시작하지 않는다.
- Render에서 해당 브랜치의 커밋 자동 배포를 사용한다. Git 제공자 연결이 없으면 저장소 Actions secret CORIUM_FRIENDS_DEPLOY_HOOK에 corium-friends 전용 배포 훅을 등록한다. 이 값은 브라우저, 소스, 스크린샷, 로그에 넣지 않는다. 자동 배포를 먼저 기다리고 계속 구버전으로 응답할 때만 등록된 훅을 한 번 호출한다.
- Render의 /healthz 응답 헤더 X-Corium-Engine과 배포 후보 campaign-study.js의 SHA-256이 일치해야 게시한다. 배포 후 confirm.sh가 기본 주소, 대기실, 게임 코드, PWA, 서버를 다시 확인한다. 현재 묶음은 release.json에 기록한다. 배포가 중단되면 실패 원인을 해결한 뒤 같은 작업을 재실행한다.

## 친선전 검사

로그인, 훈련 수료, 초대, 재접속과 결과는 기존 계정 로비가 관리한다. 온라인 전장은 서버가 좌석별로 보낸 정보만 표시한다. 로딩 중 기존 전장으로 조작 가능하며 준비되면 Unity로 전환한다. 명령은 서버에 보내 판정한다. 온라인 결과로 개인 캠페인에 승리를 기록하지 않는다.

- 셸 검사에는 python3 tools/unity-delivery/friend-gate-test.py를 사용한다.
- 매 배포 때 양쪽 좌석, 명령 중복, 재접속, 로컬 플레이 복원을 remote.test.mjs로 확인한다.
- 실제 브라우저 검사에는 Playwright와 Chromium, server/friends-1620 브랜치의 친구대전 서버와 ws가 필요하다. SITE에 통합 결과 경로, CORIUM_FRIEND_SERVER에 server.mjs 경로, CHROME_BIN에 Chromium 경로를 지정해 python3 tools/unity-delivery/check-online.py를 실행한다. 임시 프로필과 로컬 서버만 사용하며 사용자 계정과 통신하지 않는다.
