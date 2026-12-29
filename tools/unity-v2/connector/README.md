# CORIUM Link · Windows 64비트

이 프로그램은 내 PC의 Unity로 테리토스 2.000을 자동 빌드합니다. 인터넷 연결, Unity Hub에 로그인한 Windows 사용자, Web Build Support가 설치된 6000.6.12f1 또는 6000.3.30f1이 필요합니다. 관리자 권한이나 별도 Git 설치는 필요 없습니다.

1. 압축을 풀고 `Corium-Link.exe`를 실행합니다. GitHub CLI 공식 배포본을 내려받아 SHA-256을 확인합니다. Windows용 연결 프로그램 자체에는 코드 서명이 없습니다. 출처를 확인한 사본만 실행하세요.
2. 처음 실행할 때 브라우저가 열리면 GitHub에서 `parckchangyu` 계정으로 로그인하고 GitHub CLI를 승인합니다. 실행 창에 인증 코드가 나오면 GitHub 화면에서 직접 입력하세요. Unity 암호나 라이선스 파일을 전송할 필요가 없습니다.
3. 창을 열어 두면 `parckchangyu/Corium-beta`의 `unity-v2000`을 60초마다 확인합니다. 소유자 계정이 푸시하고 소스 검사를 통과한 최신 프로젝트만 새 작업 폴더에 풀어 자동 실행합니다. Unity 프로젝트에는 실행 가능한 에디터 스크립트도 포함되므로 이 계정과 저장소의 쓰기 권한을 보호하세요. 개인 편집용 프로젝트는 변경하지 않습니다.
4. Unity Web 빌드가 성공하면 플레이어 ZIP만 저장소의 릴리스 초안에 잠시 올립니다. 검증된 파일을 가져온 후 초안을 지웁니다. 초안에는 저장소 쓰기 권한이 있는 사람도 접근할 수 있습니다. 검증 실패나 연결 오류로 남은 초안은 게시하지 마세요. GitHub가 두 가로 화면과 전장 진입을 확인한 뒤 [Unity 베타](https://parckchangyu.github.io/Corium-beta/unity-beta/)만 갱신합니다. 첫 성공 전에는 주소가 열리지 않습니다.
5. 결과는 [배포 기록](https://github.com/parckchangyu/Corium-beta/actions/workflows/unity-deploy.yml)에서 확인합니다. connected는 연결, build-failed는 PC 빌드 실패, deploy의 publish 성공은 실제 웹 배포 완료를 뜻합니다. PC의 로그 파일은 업로드하지 않습니다.

창을 닫으면 대기가 끝납니다. 이미 GitHub에 전달된 작업은 계속 실행될 수 있습니다. 재부팅 뒤에는 다시 실행합니다. PC가 꺼진 동안 쌓인 버전 중 최신 버전부터 처리합니다. 서비스나 시작 프로그램은 등록하지 않습니다. 같은 PC에서 창을 하나만 열어 주세요.

빌드 실패 시 `%LOCALAPPDATA%\CORIUM\Link\Unity-build.log`를 확인합니다. 같은 버전을 다시 시도하려면 창을 닫았다가 다시 실행합니다. 첫 빌드는 패키지 설치와 셰이더 컴파일로 오래 걸릴 수 있습니다. 연결을 끊으려면 프로그램을 종료하세요. GitHub CLI 로그인은 Windows 사용자 계정에 유지되므로, 다른 작업에 영향을 주지 않는 경우에만 GitHub 설정의 Applications에서 철회합니다.

소스는 [개발 브랜치](https://github.com/parckchangyu/Corium-beta/tree/unity-v2000/tools/unity-v2/connector)에 있습니다. Go 1.27.5에서 `go test ./...`와 `go build -trimpath -buildvcs=false -ldflags="-s -w" -o Corium-Link.exe .`로 확인할 수 있습니다.
