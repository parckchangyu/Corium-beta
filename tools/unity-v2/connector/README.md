# CORIUM Link 1.3 · macOS와 Windows

맥과 윈도우 중 한 대에서 실행하면 됩니다. Unity Hub에 로그인하고 **6000.7.1f1, 6000.6.12f1 또는 6000.3.30f1** 에디터와 해당 버전의 **Web Build Support**를 설치해 두세요. 여러 버전이 있으면 위 순서대로 Web 모듈이 있는 첫 에디터를 사용합니다. 인터넷 연결과 유효한 Unity 라이선스가 필요합니다.

## 처음 연결하기

1. [공식 저장소의 빌드 기록](https://github.com/parckchangyu/Corium-beta/actions/workflows/unity-v2000.yml)에서 성공한 최신 빌드를 선택합니다. 맥은 **Corium-Link-macOS.zip**, 윈도우는 **corium-link-windows**를 받고 폴더 전체를 풉니다.
2. 맥에서는 새 **Corium-Link-1.3** 폴더의 **Corium-Link.command**를 더블클릭합니다. M 시리즈와 인텔용 코드가 한 파일에 들어 있습니다. bin 폴더도 같은 위치에 두세요. 윈도우에서는 **Corium-Link.exe**를 실행합니다.
3. 프로그램이 해당 기종의 공식 GitHub CLI를 내려받고 SHA-256을 확인합니다. 브라우저가 열리면 GitHub에서 **parckchangyu** 계정으로 로그인하고 GitHub CLI를 승인합니다. 인증 코드는 GitHub 인증 화면에만 입력하세요. Unity 암호와 라이선스 파일은 전송하지 않습니다.
4. 창을 열어 두고 컴퓨터가 잠자기에 들어가지 않도록 합니다. 프로그램은 60초마다 최신 소스를 확인합니다. 종료하려면 **Ctrl+C**를 누릅니다. 재부팅 후에는 직접 다시 실행하세요. 시작 프로그램이나 서비스는 등록하지 않습니다.

맥용 실행 파일은 임시 서명되어 있으며 Apple 공증을 받지 않았습니다. 윈도우용 실행 파일도 배포자 인증서가 없습니다. 저장소와 출처를 확인하고, macOS에서 열기가 차단되면 경고 내용을 확인하세요. 보안 설정을 전역으로 해제할 필요는 없습니다. 관리자 권한이나 별도 Git 설치는 필요하지 않습니다.

## 연결이 느리거나 끊기는 경우

- 기존 Link가 실행 중이면 Ctrl+C로 닫고 한 개만 실행하세요. 기존 GitHub CLI 인증과 에디터 설정을 그대로 사용합니다.
- 소스가 동봉된 패키지는 폴더 전체를 함께 풀어 주세요. 현재 GitHub 검사 번호, 파일 크기, SHA-256이 일치할 때만 동봉된 소스를 사용합니다. 로그인, 새 버전 확인, 업로드에는 여전히 인터넷이 필요합니다.
- 다운로드가 끊기면 자동으로 재시도합니다. 반복해서 끊긴 경우 3분 뒤 최신 버전부터 다시 확인합니다. 컴파일이나 배포 자체가 실패하면 터미널 안내와 빌드 로그를 확인하세요.
- 맥에서는 다운로드와 빌드, 업로드 및 배포 확인 중에만 자동 잠자기를 일시적으로 막습니다. 덮개를 닫거나 직접 잠자기로 전환하면 작업이 중단될 수 있습니다.

## 설치 확인과 오류 해결

맥에서 압축을 푼 폴더의 터미널로 다음을 실행하면 로그인이나 빌드 없이 에디터 실행 경로와 모듈 폴더만 확인합니다.

```sh
./Corium-Link.command --check
```

기본 에디터 폴더는 맥의 `/Applications/Unity/Hub/Editor`, 윈도우의 `%ProgramFiles%\Unity\Hub\Editor`입니다. 다른 위치를 쓴다면 버전별 폴더들의 상위 경로를 지정하세요. 맥에서 외장 디스크를 사용하는 예입니다.

```sh
CORIUM_UNITY_EDITORS="/Volumes/Dev/Unity/Hub/Editor" ./Corium-Link.command
```

한 컴퓨터에서는 한 창만 실행하세요. 첫 빌드는 패키지 설치와 셰이더 컴파일로 오래 걸릴 수 있습니다. 실패하면 아래 로그를 확인하고 프로그램을 다시 실행해 같은 소스를 재시도하세요.

- 맥은 `~/Library/Application Support/CORIUM/Link/Unity-build.log`에 저장합니다.
- 윈도우는 `%LOCALAPPDATA%\CORIUM\Link\Unity-build.log`에 저장합니다.

## 자동화 범위

[개발 브랜치](https://github.com/parckchangyu/Corium-beta/tree/unity-v2000/tools/unity-v2/connector)에서 소유자 계정이 푸시하고 GitHub 검사를 통과한 최신 프로젝트만 새 작업 폴더에 풉니다. 에디터 스크립트도 실행하므로 이 계정과 저장소의 쓰기 권한을 보호하세요. 개인 편집용 프로젝트는 변경하지 않습니다. GitHub CLI 로그인은 사용자 계정에 유지됩니다.

Unity Web 빌드 성공 시 검증한 플레이어 ZIP만 릴리스 초안에 올립니다. 로그는 이 컴퓨터에만 남습니다. 저장소 쓰기 권한이 있는 사람은 초안을 볼 수 있습니다. 전달된 초안은 검증 후 삭제합니다. 연결 오류로 남은 초안은 게시하지 마세요.

[배포 기록](https://github.com/parckchangyu/Corium-beta/actions/workflows/unity-deploy.yml)에서 connected는 연결, build-failed는 로컬 빌드 실패, deploy의 publish 성공은 [베타](https://parckchangyu.github.io/Corium-beta/) 게시와 접속 검증 완료를 의미합니다. GitHub에 이미 전달한 작업은 창을 닫아도 계속될 수 있습니다. 두 컴퓨터가 같은 소스와 검사 번호로 빌드하면 먼저 게시된 결과를 유지합니다.
