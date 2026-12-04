# CORIUM PUBLIC 배포 운영

## 현재 운영 대상

PUBLIC은 기존 `parckchangyu/Corium` 저장소의 `main` 루트를 사용한다. v0.30 테리토스 후보의 첫 공개 전환은 확인된 기존 커밋 `2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda`에서 시작한다. 그 시점의 HTML 주석은 v0.19.42, 제목은 v0.20.0, 변경 기록은 v0.20.1로 서로 달라 버전 비교에는 Git SHA를 사용한다. `tools/lab/public-baseline.json`에 원본 파일 해시와 이전 데이터의 호환 범위를 저장했다. [기존 PUBLIC](https://parckchangyu.github.io/Corium/)

## 운영 서버 설정

| 서버 환경 변수 | 기존 PUBLIC 값과 용도 |
| --- | --- |
| `CORIUM_PUBLIC_REMOTE` | `https://github.com/parckchangyu/Corium`. 서버의 기존 HTTPS credential helper 또는 SSH를 사용한다. |
| `CORIUM_PUBLIC_BRANCH` | `main`. 운영자는 GitHub Pages 설정의 브랜치와 배포 경로가 `main /`인지 확인한다. |
| `CORIUM_PUBLIC_URL` | `https://parckchangyu.github.io/Corium/` |
| `CORIUM_PUBLIC_BOOTSTRAP_HEAD` | 기존 저장소는 위의 확인된 최초 SHA를 기본 사용한다. 이후에는 마지막 성공 배포의 Git 커밋을 비교한다. |
| `CORIUM_GITHUB_PAGES_TOKEN` | 선택. Pages 설정 조회에 사용할 서버 측 자격 증명이다. 기존 `GH_TOKEN`, `GITHUB_TOKEN` 또는 서버 GitHub CLI 로그인도 사용할 수 있다. |

같은 GitHub 계정으로 `gh auth login` 및 `gh auth setup-git`을 설정해 둔 PC는 Pages 조회와 Git 인증에 기존 로그인을 재사용할 수 있다. 서버 Git에 운영자 명의 `user.name`과 `user.email`을 설정한다. 실제 푸시는 Git 자격 증명, Pages 조회는 GitHub API 인증을 사용한다. 비밀 값은 운영 서버의 자격 증명 관리자에 보관한다. REST 토큰이나 인증 URL을 배포 브랜치·브라우저·로그에 기록하지 않는다. GitHub Actions 기본 `GITHUB_TOKEN`으로 만든 커밋은 브랜치 기반 Pages 빌드를 시작하지 않을 수 있다. [GitHub Pages 배포 소스 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### 아트 출처

v0.30의 `territos/v16/outcrops.png`와 `territos/v17/terrain/minerals.png`는 자체 3D 픽셀 모델로 제작한 광물·장애물 아틀라스다. 빌더는 `tools/art/build-outcrops.py`, 배포 가능한 최신 해시는 `design/asset-provenance.json`의 `v030-first-party-outcrops`에 있다. 이 바이트를 배포할 때 추가 라이선스 설정은 필요 없다. Kenney 효과음과 Exploration Theme는 CC0이며 크레디트와 로컬 에셋이 함께 들어간다.

인수본의 구형 광물이나 향후 다른 원화로 바뀌면 해당 자산의 게임 배포권 또는 자체 제작 기록을 확인한다. 기록이 원장에 없는 버전을 공개해야 할 경우에만 서버에서 `CORIUM_PUBLIC_RIGHTS_FILE`을 실제 증빙 JSON의 절대 경로로 설정한다. 형식은 `{"schema":1,"evidence":{"territos/v16/outcrops.png":[{"sha256":"<해당 버전 SHA-256>","record":"<실제 증빙 위치>"}]}}`이다. 변경된 각 경로의 증빙을 같은 방식으로 추가한다. 기록의 범위와 내용은 관리자가 검토한다.

## 승인, 배포 및 복구

1. 모바일에서 해당 BETA 버전을 플레이하고 연구소에서 검증 완료를 표시한다. 승인 시 서버가 프로젝트 테스트를 실행하고 고정된 BETA 빌드와 60기 로스터로 PUBLIC 후보를 생성한다. 게임 파일의 SHA-256과 엔진·밸런스 버전을 후보 ID로 묶는다. BETA 코드나 밸런스가 바뀌면 다시 승인한다.
2. 연구소에서 승인한 후보를 공개 배포한다. 첫 배포는 알려진 구버전 커밋, GitHub Pages 설정, 실제 호스팅 중인 구버전 HTML 및 전투 엔진 해시를 확인한다. 그 SHA 이후 제3자가 `main`을 바꿨으면 작업을 중단한다. 후보 트리 전체로 다음 커밋을 만든다. 옛 사이트의 자산은 새 트리에서 제거되며 옛 커밋의 트리와 역사는 부모 커밋에 보존된다.
3. 배포기는 Git lease를 걸고 정확한 이전 헤드에서만 갱신한다. 채널 전용 아이콘·공개용 데이터·로컬 음원과 라이선스 표기만 포함한다. 관리자 링크·테스트 모드·무제한 재화·비밀 정보·연구소·압축 전달본은 제외한다. Pages에서 릴리스 표식과 정적 파일 본문 해시를 다시 확인해야 성공 처리한다.
4. 게시 확인에 실패하면 실행 직전 Git 커밋으로 조건부 복귀하고 Pages 응답을 다시 읽는다. GitHub CDN 게시에는 지연이 있어 실패한 후보가 잠시 표시될 수 있다. 제3자가 먼저 브랜치를 갱신했으면 자동 복구가 그 커밋을 덮어쓸 수 없다. 이 경우 실제 Git SHA·Pages 응답·연구소 이력에서 상태를 확인한다. GitHub 보호 규칙이 복구 푸시를 차단하는 경우에도 관리자 검토가 필요하다.
5. 서버가 푸시 도중 종료되면 연구소의 미완료 작업 복구가 `inspectLive`를 호출한다. 이 작업은 원격 Git과 Pages를 읽고 후보 ID·브랜치 부모·Git 트리 및 제공 중인 자산을 검사한다. 승인본 게시 또는 이전 상태가 확인될 때만 운영 기록을 정리한다.
6. 정상 배포 이후에는 연구소에서 이전에 등록한 안정 버전을 골라 롤백한다. 이전 후보 스냅샷을 새 커밋으로 게시하고 같은 검사를 거친다. 최초 전환 이전의 기존 게임까지 복구해야 한다면 공개 이력의 원본 SHA와 보존한 백업이 복구 기준이다. 기존 `main` 전체 트리를 해당 SHA에서 다시 적용하고 배포 상태를 확인하는 것은 시스템 계보 전환이므로 별도 관리자 승인 대상으로 다룬다.

개인 PC나 기존 서버에서 Node와 Git으로 수행한다. 운영 데이터의 `releases/<후보 ID>/site/`에 검증한 정적 파일이, 연구소 데이터베이스에 승인·성공·복구 이력이 보관된다. 호스트 이전 시 연구소 상태와 승인 후보 전체를 백업한다. 버전 관리, 검증, 배포에는 Codex나 유료 AI API 호출이 없다.

## 검증 범위

`node --test tests/release.test.mjs`는 실제 게임 에셋 전체의 패키징, 로스터 스냅샷, 채널 아이콘, 관리자 기능 제거, 변조 탐지를 검증한다. 별도의 임시 bare Git에 기존 게임 트리를 준비하고 고정 SHA가 다를 때 거부하는지, 승인판이 원본을 부모로 삼는지, 잘못된 Pages 소스・SHA 충돌・호스팅 파일 손상을 감지하는지, 자동 복구와 승인판 롤백 및 중단된 작업의 읽기 전용 재검사가 동작하는지 확인한다. 테스트 전송은 로컬 파일만 허용하며 실제 GitHub 게시와 독립적으로 실행된다.
