# 독립 BETA 서버와 GitHub 배포

개발 저장소는 [parckchangyu/Corium-beta](https://github.com/parckchangyu/Corium-beta)이고 PUBLIC은 [parckchangyu/Corium](https://github.com/parckchangyu/Corium)이다. 다른 대화에서 비공개 소스를 읽으려면 같은 GitHub 계정의 연결에서 BETA 저장소 접근을 허용한다. 저장소 URL과 `main` 또는 커밋 SHA를 지정한다.

## 별도 장비 없이 BETA 플레이 주소 만들기

[Render에서 BETA 연결](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fparckchangyu%2FCorium-beta)을 열어 GitHub 계정으로 로그인하고 비공개 `Corium-beta` 하나에 접근을 허용한다. 화면에 Free 웹 서비스 하나가 표시되면 `CORIUM_PLAY_PASSWORD`에 직접 정한 12~256자 암호를 입력하고 배포한다. 완료 후 표시되는 HTTPS 주소가 플레이 주소다. 별도 도메인 구매가 필요하지 않다.

Render는 `main` 푸시마다 `npm test`를 수행하고 성공한 코드로 **플레이 서버**를 띄운다. 인증과 게임은 이 주소 안에서 처리된다. 홈 화면 설치와 진행 기록 이전을 지원한다. 무료 서비스는 유휴 후 잠들 수 있어서 첫 접속에는 시간이 걸릴 수 있다. 무료 한도를 유지하려면 결제 수단·유료 인스턴스·유료 디스크를 추가하지 않는다. [Render 무료 서비스 조건](https://render.com/docs/free)

무료 호스트의 디스크는 임시다. 플레이 서버에서는 연구소 수정·실험·PUBLIC 배포 경로를 제공하지 않는다. 플레이어의 데이터는 브라우저에, 연구소 원본과 백업은 기존 운영 환경에 유지한다. 게임은 `infra/beta/balance.json`에 지정된 BETA 데이터 해시를 검증하고 시작한다. 후속 밸런스 패치를 플레이 주소에 싣기 전에 운영 데이터 폴더를 `CORIUM_LAB_DIR`로 지정해 `node tools/lab/export-player.mjs`를 실행하고 변경된 스냅샷을 BETA에 커밋한다.

## 주소와 인증

PUBLIC은 기존 [GitHub Pages](https://parckchangyu.github.io/Corium/)에서 실행한다. 독립 BETA에는 전용 HTTPS 원점 하나를 할당한다. 관리자는 그 주소의 `/game`으로 플레이하고 `/lab/`에서 시뮬레이션을 운영한다. BETA 주소는 서버 연결 후 확정한다. GitHub Pages만으로 Node 워커·SQLite·서버 로그인은 운영할 수 없다.

서버가 처음 시작되면 데이터 볼륨의 `admin-password`에 운영 암호를 생성한다. 호스트 관리자만 이 파일을 읽는다. HTTPS 운영 환경의 로그인 쿠키는 Secure·HttpOnly·SameSite=Strict이고 12시간 후 또는 서버 재시작 시 만료된다. 앱 아이콘과 설치 메타데이터·상태 확인은 로그인 전에 제공한다. 게임 파일과 현재 데이터, 운영 API, 다운로드는 로그인 후 제공한다. 홈 화면의 **CORIUM BETA**는 `/game`으로 열린다. 오프라인 상태에서 실행하면 재연결 안내가 나타난다. PC 웹과 모바일 모두 전투와 연구소 접근에 서버 연결이 필요하다.

## 연구소까지 이전할 영구 호스트 연결 (선택)

기존 상시 Linux PC/서버, 영구 디스크, 해당 장비로 연결되는 HTTPS 도메인이 필요하다. 같은 장비에 Node.js 24 이상, npm, Git, Python 3, curl, flock, systemd 사용자 서비스와 HTTPS 역방향 프록시를 사용한다. GitHub Actions 러너와 앱은 이 저장소 전용 일반 OS 계정으로 운영한다.

1. 서비스 계정의 `~/.config/systemd/user/corium-beta.service`에 [서비스 파일](../infra/beta/corium-beta.service)을 복사한다. Node 실행 파일은 서비스의 PATH에 있어야 한다. 사용자 로그아웃 뒤에도 서비스를 유지하려면 시스템 관리자가 해당 계정의 linger를 활성화한다.
2. `~/.config/corium-beta/server.env`를 권한 0600으로 생성한다. `CORIUM_HTTPS_ORIGIN`에 외부 HTTPS 원점을 경로 없이 지정한다. 같은 장비에서 Caddy를 쓸 경우 [Caddyfile](../infra/beta/Caddyfile)의 `CORIUM_BETA_DOMAIN`에 호스트명을 설정한다. 기존 TLS 프록시를 쓸 때는 HTTPS 요청을 루프백 3100으로 전달한다. 도메인 DNS와 외부 443 연결을 확인한다.
3. 처음 기동하기 전에 기존 운영 백업을 `~/corium-beta/data/`에 복원한다. 백업의 `lab.sqlite`, `builds/`, `jobs/`, `releases/`, `engines.json`이 그 디렉터리에 바로 있어야 한다. 권한은 디렉터리 0700으로 유지한다. 서비스는 기존 관리자 인증과 별도로 새 운영 암호를 생성한다. 공개 배포를 이관할 때만 서버 측 PUBLIC Git 자격 증명과 `CORIUM_PUBLIC_REMOTE`, `CORIUM_PUBLIC_BRANCH`, `CORIUM_PUBLIC_URL`을 기존 운영 가이드에 따라 연결한다. BETA Actions 토큰에는 읽기 권한만 필요하다.
4. `systemctl --user daemon-reload`와 `systemctl --user enable corium-beta.service`를 실행한다. GitHub 저장소 Settings → Actions → Runners에서 이 호스트에 **저장소 전용 Linux self-hosted 러너**를 등록하고 `corium-beta` 레이블을 추가한다. 러너는 같은 서비스 계정으로 계속 실행한다. 계정 접근 토큰을 저장소에 쓰지 않는다. 신규 유료 호스팅 또는 GitHub 제공 유료 러너를 자동 생성하는 단계는 없다.
5. 저장소 Actions 변수 `CORIUM_SELF_HOSTED=true`를 설정하고 GitHub Actions의 **BETA build, test and deploy**에서 `main`을 한 번 실행한다. 이후 `main`에 푸시하면 러너가 정확한 SHA를 아카이브하고 그 파일에서 전체 테스트를 수행한다. 통과한 릴리스에 심볼릭 링크를 전환해 서버를 재시작하고 `/healthz`에서 SHA가 일치하는지 확인한다. 새 프로세스 기동 실패 시 기존 릴리스로 복귀한다. 데이터·작업·배포 내역은 릴리스 바깥의 `~/corium-beta/data`에 유지된다. 등록된 러너가 오프라인이면 작업은 대기한다.
6. 외부망 PC / iPhone Safari에서 로그인 전·후, 홈 화면 재실행, 스테이지 출격과 연구소 스냅샷을 확인한다. 연결된 기기에서 무인증으로 보호된 API에 접속할 때 401을 확인한다. 현재 GitHub SHA와 HTTPS `/healthz`의 revision이 맞아야 운영 주소로 공지한다.

## 기기 기록과 전환

서버 백업은 연구소와 밸런스 데이터, 실험, PUBLIC 승인 이력을 보존한다. 기기별 편성·진행도·크레딧은 브라우저의 출처별 로컬 저장소에 있다. 기존 게임을 플레이한 **같은 브라우저 또는 홈 화면 앱**에서 기존 운영 BETA의 `/playtest/transfer.html`을 열어 저장한다. 새 BETA에 로그인한 뒤 연구소 하단의 **기기 진행 기록 이전**에서 파일을 선택한다. 파일 내용은 기기 안에서 읽는다. 덱·해금·프리셋·음향 설정을 보내며 로그인 암호와 세션은 내보내지 않는다. 양쪽에 다른 기록이 있으면 게임이 가져오기 전에 확인한다. 홈 화면 저장 영역이 다른 경우 해당 설치에서 별도로 이전한다.

새 주소의 인증·실기 플레이와 데이터 대조가 끝난 뒤 기존 BETA를 종료한다. 전환 직전부터 기존 연구소 작업·편집을 멈추고 최종 백업을 다시 동기화해야 양쪽 운영 데이터가 갈라지지 않는다. PUBLIC 반영은 기존 관리자 승인 절차에서만 한다.

## 친구대전 상태

v0.32의 실제 게임 진입점은 기기에서 플레이어 대 AI 전투를 실행한다. 이 소스에는 초대방 생성·참가 API, 상대와의 연결, 두 기기의 명령 동기화 또는 친구대전 서버 설정이 없다. 별도 친구대전 서비스가 있다면 소스·주소·인증 방식을 확인한 뒤 두 기기로 접속을 검증해야 한다.
