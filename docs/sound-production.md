# CORIUM 사운드 제작과 재생 검증

시즌 1 현행 BETA는 5곡의 완성 음원과 커맨드·액션 믹싱을 사용한다. [테리토스 OST 제작 및 검증 기록](research/ost-v165/README.md)

## 현재 베타 사운드

설정과 전장의 작전 도구에서 **효과음**과 **배경음**을 각각 제어한다. **탐사 배경음악**은 첫 방문에 켜져 있으며 모바일 브라우저의 첫 터치로 재생을 시작한다. 원형 음표 버튼으로 끄면 다음 방문에도 그 선택을 유지한다. 첫 터치에서 약 105 KiB의 효과음 MP3 한 파일을 읽는다. 22종의 사건을 30개 샘플 구간에 매핑한다. 배경음악이 켜져 있으면 현재 장면의 한 곡만 같은 사이트에서 스트리밍한다. 재생에는 외부 계정과 생성 API 비용이 들지 않는다.

| 용도 | 구현과 소리 |
| --- | --- |
| 메인·편성·설정 | 패널 열기와 닫기, 선택, 확인, 오류를 서로 다른 짧은 샘플로 구분한다. 한 터치에서 패널 두 개가 바뀌면 마지막 반응만 재생한다. |
| 세력 토큰 뒤집기 | 연합군 군번줄은 금속 잠금쇠, 블랙코멧 주화는 동전이 부딪히는 소리, 아스트라 잎은 가볍게 스치는 천 샘플을 사용한다. |
| 전투 | 출격 엔진, 철수, 스킬, 채굴, 충격, 근접 공격, 사격, 쓰러짐, 승리 신호에 효과음을 연결했다. 동시 재생을 16개로 제한하고 짧은 시간에 몰린 같은 종류의 전투음을 줄인다. |
| 광산 작업 | 타격은 쇠와 돌의 짧은 충돌, 수거는 가죽 마찰과 높은 결정음, 운반은 낮게 도는 기계와 밧줄 장력, 입고는 무게감 있는 착지와 두 음의 화물 확인 신호다. 사건별 세 믹스를 순환한다. 작업음 동시 재생은 최대 4개이며 입고에 우선권을 준다. |
| 메인과 해안 | 메인에는 *First Light over Territos*, 해안 1–3에는 *Violet Tide*가 흐른다. [해안곡 제작 기록](sound-violet-tide.md) |
| 채석장·수액림·보스 | 4–6은 *Oxide Freight*, 7–9는 *The Trees Remember*, 10은 *The Watcher Below*를 사용한다. [섹터 악보와 원장](sector-music.md) |
| 음악 믹스 | 출격·입고·승리에 맞춰 배경음량을 잠시 낮춘다. 화면을 세로로 돌리거나 게임을 일시 정지하거나 페이지를 떠나면 배경음도 멈춘다. |

## 소스 교체 및 재현

개발 도구는 Python 3.11 이상, FFmpeg, NumPy와 SciPy를 사용한다. 네 원본 ZIP의 SHA-256, 제작자, 제작자가 공개한 페이지, 파일 안의 라이선스 문서, 원본 오디오 경로, 용도, 샘플 길이와 게인은 [sound-sources.json](sound-sources.json)에 있다. 이번 베타 소스는 Kenney의 *Interface Sounds*, *50 RPG sound effects*, *Sci-Fi Sounds* 및 Cleyton Kauffman의 *Exploration Theme*다. 네 제작자 배포본의 내장 문서에서 CC0를 확인했다. 새 오리지널 악곡과 작업음에 쓴 VSCO 2 Community Edition 실연 샘플은 공식 저장소의 고정 커밋에서 확보했다. 녹음 파일 12개의 이름과 SHA-256, CC0 라이선스 파일, 12가지 작업음의 층별 시간·필터·게인·피치는 [채굴 음향 소스 기록](sound-coastal.json)에 있다. 원곡의 악보·강약·편곡과 잔향은 [오프라인 렌더러](../tools/sound/coastal.py)에 있다. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

1. 새 후보는 제작자가 게시한 페이지와 라이선스를 함께 확인한다. 게임 안에서의 재생, 상업적 배포, 편집에 허용되는 범위와 저작자 표시 조건을 확인한 후 소스 내역에 기록한다. 허용 범위가 불명확하면 기존 승인 소스를 유지한다.
2. CC0 효과음을 바꿀 때는 소스 내역의 원본 파일과 매핑을 변경한다. 아래 명령은 로컬 캐시를 재사용하고, 원본 해시와 내장 라이선스를 검증한 뒤 같은 이름의 베타 오디오 파일, 효과음 구간표, 공개용 크레디트를 다시 만든다. 출처 약관이 바뀌면 빌드에서 자동으로 수용하지 않고 새 배포본의 해시와 라이선스를 다시 확인한다.

   ```sh
   python3 -m pip install -r tools/sound/requirements.txt
   python3 tools/sound/build.py --cache /tmp/corium-audio
   ```

3. 효과음은 저역 정리, 앞뒤 무음 제거, 짧은 페이드와 큐별 레벨 조정 후 24 kHz 모노로 묶는다. 로비 곡은 목표 −25 LUFS로, *Tidemark Shift*는 −23 LUFS로 편집한다. 두 파일은 44.1 kHz 스테레오, 96 kb/s AAC로 인코딩한다. *Tidemark Shift* 최종 파일의 80.000초, −22.7 LUFS, true peak −7.1 dBFS를 FFprobe / EBU R128로 측정했다. 공개 빌드에는 적용한 가공 음원과 `assets/audio/CREDITS.txt`를 담는다. 이 CC0 렌더러는 독립 제작한 곡과 효과음을 재현한다. 별도 생성한 *Violet Tide*의 원본 제작 기록은 프로젝트 에셋 목록에서 추적한다. 원본 아카이브와 개인 라이선스 증빙은 개발 측에 보관한다.
4. 프로젝트 테스트와 아래 모바일 브라우저 테스트를 실행한다. 베타에서 토큰 뒤집기와 연속 교전의 소리를 비교한 뒤 공개 승인 절차를 따른다.

## Artlist 개발용 MCP

프로젝트 설정 파일은 `.codex/config.toml`이다. 저장소에서 실행하는 스크립트가 이 파일의 Artlist URL을 Codex CLI에 명시적으로 전달하며 사용자의 전역 설정은 바꾸지 않는다. 확인한 CLI에서 이름은 `Artlist`, 전송은 `streamable_http`, 서버 URL은 `https://mcp.artlist.io/mcp`다. 서버 주소와 별도로 인증 정보는 운영체제의 개발자 계정에 둔다.

```sh
tools/sound/artlist status
tools/sound/artlist login
tools/sound/artlist session
```

`status`는 CLI가 읽은 설정을 보여준다. Cloud CLI가 보낸 MCP 초기화 요청은 제공자 측 Cloudflare에서 HTTP 403, 코드 1010으로 종료됐다. 이번 v0.30 제작에서는 별도로 연결된 공식 Artlist 커넥터에 인증해 실제 음악·효과음 검색과 계정 플랜 조회에 성공했다. 허용된 개발 환경에서 CLI를 인증할 때는 원격 서버가 제공하는 OAuth 화면에서 기존 계정을 선택한다. 인증 정보는 Codex의 자격 증명 저장소에 두고 게임 파일과 저장소에는 배포하지 않는다.

공식 카탈로그에서 음악 *Decision Making* (Itai Argaman, ID 9838), 효과음 *Well Equipped – Pickaxe Hitting Rock* (109764) 및 *Ground Work – Mining, Hitting A Rock With Pickaxe* (94899)를 찾았다. 현재 구독은 Max Business다. 공식 라이선스 11조와 Max Business FAQ는 게임 및 최종 사용자용 스톡 음원에 개별 Enterprise 조건을 명시한다. 위 세 소스는 참고 후보로만 기록했으며 게임용 파일과 소스 패키지에는 포함하지 않았다. 라이선스 범위가 달라지면 트랙 ID, 발급 날짜, 허용 플랫폼, 조건과 증빙 위치를 비공개 제작 기록에 남긴다. [공식 라이선스 11조](https://help-center.artlist.io/privacy-terms/artlist-license) · [Max Business FAQ](https://help.artlist.io/hc/en-us/articles/29589453909149-Artlist-Max-Business-plan-explained) · [Artlist MCP](https://artlist.io/mcp)

CC0 실연 샘플 편집과 *Tidemark Shift* 작곡은 Artlist 크레딧 0개로 제작했다. 해안용 *Violet Tide*는 관리자가 별도로 1분 생성 1회, 300크레딧 사용을 승인했다. 스톡 라이선스와 AI 생성물의 권리는 각각의 약관을 따른다. 메인·채석장·수액림·보스 음악은 별도 승인으로 각 300, 총 1,200크레딧을 차감해 완성했다. [네 곡의 생성·편집 기록](sector-music.md)

추후 생성 시 기존 잔여량, 요청별 예상 차감과 승인 범위를 확인하고 실제 차감량, 모델, 프롬프트, 산출물과 적용 위치를 제작 기록에 남긴다. 추가 결제는 관리자 승인 후에만 진행한다. 환경음 후보로는 팩별 조건을 확인한 Sonniss GDC 자료도 사용할 수 있다. [Sonniss GDC 라이선스](https://sonniss.com/gdc-bundle-license/)

## QA

저장소 루트에서 실행한다. Python Playwright와 Chromium/WebKit이 설치되어 있어야 한다. 시스템 Chromium을 사용하려면 마지막에 `--executable /usr/bin/chromium`을 지정한다.

```sh
npm test
python3 tools/sound/check.py chromium
python3 tools/sound/check.py webkit
```

체크 스크립트는 임시 로컬 HTTP 서버에 모바일 가로 화면으로 접속해 실제 설정 버튼을 누른다. 첫 입력 전 BGM 다운로드 횟수, 효과음 샘플 재생, 출력 신호, AAC 재생 위치 증가, 세로 회전 후 일시 정지와 가로 복귀, 효과음 음소거 중 음악 재생, 개별 BGM 끄기와 작전 선택을 통한 로비와 네 섹터의 음악 전환을 확인한다. 스테이지 1의 트루퍼가 실제로 광물을 치고 수거해 부두에 입고하는 사이 네 종류의 샘플 재생을 감지한다. 이어 게임의 오디오 진입점에서 작업음 4종을 각각 한 프레임에 두 번 요청해 같은 소리의 중복 억제, 세 바퀴 순환에서 서로 다른 12개 구간의 디코드 재생을 확인한다. iPhone 실기에서는 내장 스피커, Safari 탭 복귀와 홈 화면 아이콘 실행 후에도 효과음과 BGM이 정상 복귀하는지 확인한다.

## 이후 제작 순서

1. 베타에서 스피커와 이어폰으로 아군 호출음과 피격음이 겹칠 때의 명료도를 확인하고, 세력 토큰 세 소리의 음량 차이를 조정한다.
2. 네 지역의 환경음과 보스 진입·패배의 짧은 신호음을 선정한다. 바닷바람과 크레인, 내륙 광산 기계음을 효과음 사이에 들리도록 믹싱한다.
3. 각 전투 페이즈의 BGM 전환 시점과 타격 강조 시점을 실제 플레이로 조정한다. 휴대폰 실측의 첫 조작 응답, 스트리밍 데이터 사용량, 장시간 발열을 기존 베타와 비교한다.
