# 테리토스 원정 OST · BETA v1.65

메인 메뉴는 영어 랩과 보컬을 요청한 100 BPM 얼터너티브 힙합이다. 해안 부두는 105 BPM 브레이크비트, 적철 채석장은 125 BPM 인더스트리얼 테크노, 수액림은 95 BPM 오가닉 일렉트로니카, 행성핵 분지는 115 BPM 실험적 베이스 음악으로 제작을 의뢰했다. 네 전장곡 모두 인스트루멘털 모델을 사용했다. BPM은 생성 지시값이다.

| 장면 | 곡명 | 배포 길이 | 파일 바이트 | 통합 LUFS | 게임 내 파일 |
| --- | --- | ---: | ---: | ---: | --- |
| 메인 메뉴 | Beyond the Unknown | 177.600초 | 2,932,984 | -20.07 | [beyond-the-unknown.m4a](../../../dist/assets/audio/beyond-the-unknown.m4a) |
| 해안 부두 01–05 | Violet Horizon | 171.884초 | 2,891,782 | -21.05 | [violet-horizon.m4a](../../../dist/assets/audio/violet-horizon.m4a) |
| 적철 채석장 06–10 | Red Machinery | 173.725초 | 2,892,447 | -21.03 | [red-machinery.m4a](../../../dist/assets/audio/red-machinery.m4a) |
| 수액림 11–15 | Living Resonance | 175.044초 | 2,878,517 | -21.04 | [living-resonance.m4a](../../../dist/assets/audio/living-resonance.m4a) |
| 행성핵 분지 16–20 | Beneath the Core | 175.304초 | 2,934,076 | -21.05 | [beneath-the-core.m4a](../../../dist/assets/audio/beneath-the-core.m4a) |

## 제작과 믹싱

다섯 곡은 Artlist Lyria 3 Pro에서 곡당 180초를 요청해 확보했다. 메인 모델은 2282, 전장 모델은 2285다. 성공한 생성은 다섯 번, 승인된 기존 구독 크레딧은 총 1,500이다. 채석장 최초 요청은 공급자가 미차감 실패로 반환해 한 번 재시도했다. 게임에서 제작 API를 호출하지 않는다. 생성 ID·프롬프트와 파일별 원본·배포 SHA-256을 보존한다. [생성 기록](generations.json) · [마스터 측정값](masters.json) · [Artlist 라이선스](https://help-center.artlist.io/privacy-terms/artlist-license)

28 Hz 아래 저음을 정리하고 시작·종료의 무음과 반복 경계를 편집했다. 원속도를 유지해 44.1 kHz 스테레오 AAC로 인코딩했다. True peak는 −7.02~−5.19 dBTP다. [마스터링 스크립트](../../../tools/sound/master-territos-ost.py)

재생 가능한 다음 곡이 준비되면 두 플레이어에서 1.4초 동안 교차한다. 같은 곡의 메뉴 탭·지역 내 스테이지·페이즈 전환은 재생 위치를 이어간다. 커맨드는 게인 88%, 125 Hz 저역 −1.4 dB, 액션은 100%, +0.7 dB다. 페이즈 전환과 작업 효과음의 덕킹 및 사용자 음량은 별도 노드에서 제어한다. 새 음원 로딩 실패 시 해당 장면의 이전 마스터를 요청한다. [재생 코드](../../../dist/territos/v17/sound.js) · [BETA·PUBLIC 빌드 파일 등록](../../../tools/release.mjs)

## 검증

모바일 Chromium과 WebKit에서 실제 AAC 재생·반복, 위상 전환 시 재생 위치와 EQ, 메뉴·네 전장곡, 작업음 12개 변형, 음악과 효과음 개별 음소거, 화면 회전과 전투 일시정지를 검사했다. 모바일 WebKit은 자동화 브라우저다. iPhone 실기 스피커 및 홈 화면 앱의 청감 평가는 별도 확인이 필요하다. [음악 회귀 검증](../../../tools/sound/check.py)

같은 빌드에서 엘리트 목록의 보유 상태, 탑승 명단 3열 2행, 편집 전후 스크롤 좌표, 초기화 취소·승인 후 재접속, 정지한 아군과의 자리 교환, 보스 피격을 가로 터치로 검증했다. [컬렉션 화면](collection.webp) · [탑승 명단 화면](boarding.webp) · [터치 검증 코드](../../../tools/lab/check-squad-touch.py)
