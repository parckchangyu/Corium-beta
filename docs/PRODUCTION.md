# CORIUM 제작 가이드

**최신 엘리트 3D 제작 규칙:** [Artlist miniature 표준](ELITE_ARTLIST_PIPELINE.md). 아래 구 엘리트 모델링/시트 베이크 절차는 이력 및 기존 자산 유지에만 적용한다. 신규 엘리트의 bpy/MPFB2 인체·갑옷 생성 및 60기 일괄 재생성 금지.

제작 도구는 개발 환경에서 실행한다. 게임은 저장소에 포함된 이미지, 폰트, 오디오와 공통 전투 엔진으로 동작한다. 관리자는 BALANCE LAB에서 시뮬레이션·수정·검증·배포를 진행한다. 이 작업에 이미지 생성, AI 크레딧, 코덱스 접속은 필요하지 않다.

[시그니처 스킬 아트·음향·시연 검수](research/signature-v1126/README.md)

## 분야별 작업 지점

| 분야 | 도구와 파일 | 확인할 결과 |
| --- | --- | --- |
| 게임 디자인 | 기획 원본 `design/CORIUM_design_data_v03.json`, 현재 엔진 및 LAB 시뮬레이터 | 안정 ID와 세력별 역할 보존. 실제 게임과 동일한 시나리오에서 시작 위치·선후공을 바꿔 결과 비교 |
| 아트 디렉션 | `CORIUM_DESIGN_BRIEF.md`, `design/references/README.md`, CORIUM Art Direction 스킬 | 테리토스의 청록색 바다·보라 광석, 세 재질, 상단 좌측 광원, 공중 캐리어의 그림자와 부양 간격 |
| 그래픽 | 개발 세션의 내장 ImageGen, Pillow, 로컬 WebP 및 PNG | 스케치·초상·전장상·토큰·배경·아이콘을 실제 표시 크기로 합성. 프롬프트와 가공 이력 등록 |
| UI/UX | 시맨틱 HTML, CSS 변형, Pointer Events, CORIUM Interface Motion 스킬 | 좌측 출격 빈칸을 탭한 경우에만 하단 손패를 표시. 토큰 앞면의 이름과 뒤집기 및 스킬 설명을 터치로 검증 |
| 사운드 | 개발자 환경의 Artlist MCP, 대체 소스인 Kenney 등의 사용 허가 리소스, FFmpeg, Web Audio | 단일 효과음 스프라이트와 지연 로드 BGM. 첫 터치, 무음 설정, 재진입 및 동시 타격 검증 |
| VFX | Canvas 2D, `dist/territos/v17/combat-art.js`와 전장 렌더러 | 투사체, 충격, 피해 수치, 잔해를 시뮬레이션 이벤트와 동기화. 유닛 표식과 HP를 가리지 않게 확인 |
| 모션 | CSS transform·opacity 및 Canvas 프레임 시간 | 출격·반격·사망과 메뉴 개폐의 시작·끝·중단 시점. 회전·일시정지에서 중복 재생 확인 |
| 엔지니어링 | 바닐라 JavaScript, Node 내장 테스트 및 파일 기반 운영 도구 | 브라우저 및 독립 워커가 승인된 엔진과 데이터 스냅샷을 읽는지 확인. 기존 진행과 편성 복구 |
| QA | Playwright, Node 테스트, 실제 iPhone Safari / 홈 화면 추가 | 첫 실행부터 스테이지, 배치, 토큰 뒤집기, 실제 교전 및 복귀를 구분해 기록 |
| 최적화 | 브라우저 Performance 및 Network, Pillow, FFprobe, FFmpeg | 캐시가 비어 있을 때 첫 전투 렌더까지 시간·전송량, 최대 교전 중 프레임 지연, 오디오 동시 재생·중단 기록 |

이 버전은 로컬 정적 웹 게임이다. WebGL 엔진, UI 프레임워크 및 별도 파티클 런타임을 추가하면 초기 로드와 전장 렌더 경로가 바뀐다. 새 라이브러리 도입은 현재 구현과 같은 장면에서 프레임 지연·로드 용량·조작성을 비교해 결정한다.

## 원본, 배포본과 출처

| 경로 | 보관 자료 |
| --- | --- |
| `design/references/` | 시각 연구용 사용자 자료. 배포 패키지에서 제외 |
| `design/prompts/` 및 `docs/V13_ASSETS.json` | 제작 프롬프트 원문. 과거 요약만 남은 경우 원장에 그 사실을 표시 |
| `design/asset-provenance.json` | 원화·글꼴·음원·테스트 자료의 그룹, 원본, 권리 상태, 프롬프트, 용도 |
| `dist/territos/v17/{portraits,figures,tokens,terrain}/` | 캐릭터 ID별 초상과 토큰, 세력별 미니어처 아틀라스와 지역별 지형 |
| `dist/assets/identity/{beta,public}/` | 홈 화면 아이콘 세 크기와 채널별 매니페스트. BETA는 황동색과 글자 각인, PUBLIC은 청백색 |
| `docs/sound-sources.json`, `dist/assets/audio/` | 다운로드 원본의 해시·라이선스·큐 편집표, 배포 음원과 크레디트 |
| `tools/art/`, `tools/sound/` | 아이콘 재생성, 원장 감사, 사운드 패킹 및 제작용 연결 도구 |

신규 자료를 가져올 때는 용도와 결과물 이름, 실제 제작 도구, 입력 프롬프트 또는 원본 URL, 제작자, 파일에 적용되는 라이선스 및 편집값을 커밋에 담는다. 외부 샘플의 이용 허가는 게임 배포·플랫폼·노출 방식까지 확인한다. 공급자 원본과 인증 캐시는 비공개 제작 환경에 보관하고 게임에는 최종 파일과 필요한 크레디트만 넣는다. 기존 원장의 `null` 프롬프트에는 생성 기록 부재와 코드 제작 등 생성 프롬프트가 필요 없는 경우가 함께 있으므로 `source`와 `rights`를 같이 읽는다.

저장소 루트에서 아래 명령을 실행한다. 감사 도구는 `dist`와 참고 이미지에 있는 파일을 그룹과 대조하고 미등록·중복 등록이 있으면 실패한다. 파일 목록이 통과한 뒤에도 공개 대상에 사용되는 ‘권리 확인 필요’ 자산은 허가 근거를 기록하거나 허가된 에셋으로 교체한다.

```sh
python3 tools/art/audit-assets.py
python3 tools/art/audit-assets.py --json > /tmp/corium-asset-inventory.json
python3 tools/art/build-identity.py
python3 tools/art/build-outcrops.py
npm test
```

아이콘과 광맥·장애물 아틀라스 재생성에 필요한 추가 모듈은 Pillow다. 광맥 원본은 자체 렌더러의 좌표·재질·광원이며 배포 PNG 두 장의 SHA-256을 원장과 대조한다. 이 배치의 iOS 아이콘은 180×180 불투명 PNG이며 웹 매니페스트는 192×192, 512×512를 가리킨다. 베타 매니페스트의 시작 경로와 scope는 인증 서버의 루트다. 홈 화면으로 열면 서버가 현재 BETA 빌드·데이터 조합으로 연결한다. 공개용은 상대 경로를 유지해 GitHub Pages 저장소 경로에서도 설치할 수 있다. 홈 화면 설치 시 실제 표시되는 앱 이름과 마크도 채널별로 검토한다.

## 전장 모션 재제작과 검수

엘리트 원본과 세력별 3D 캐리어·트루퍼 모델은 저장소에서 읽는다. 엘리트 제작에는 Python과 Pillow, NumPy, SciPy가 필요하다. 트루퍼 및 선체 시트 베이크에는 Pillow, Python Playwright와 Chromium이 필요하다. 런타임은 배포된 파일과 Canvas를 사용한다.

```sh
python3 tools/art/rig-elites.py --prototype
python3 tools/art/rig-elites.py
python3 tools/art/bake-motion.py crew
python3 tools/art/bake-motion.py hulls
python3 tools/art/audit-assets.py
npm test
```

첫 번째 명령은 선택한 세 인물만 포함한 검토용 시트를 출력한다. 프로토타입에서 관절 주변의 빈 픽셀, 발 접지, 장비 실루엣을 확인하고 전체 빌드를 배포하기 전에 두 번째 명령으로 60기 전체를 재구성한다. 선체 원본 지오메트리를 바꿀 때 방향별 이미지와 영역 데이터는 같은 실행에서 생성해야 한다.

이전 빌드의 플레이어 디렉터리를 `PREVIOUS_PLAYER`로 지정하면 같은 병력·카메라에서 프레임 시간을 대조할 수 있다. 두 브라우저의 성능 측정은 차례로 실행한다. 고밀도 휴대폰 화면 비교에는 두 빌드에 같은 `--dpr 3`을 사용한다. `--capture`에 폴더를 지정하면 비교용 PNG 시퀀스를 저장하며 `--rate 0.25`로 슬로 모션을 재현할 수 있다.

```sh
python3 tools/lab/motion-review.py --before "$PREVIOUS_PLAYER" --after dist --engine chromium --executable /usr/bin/chromium --resources
python3 tools/lab/motion-review.py --before "$PREVIOUS_PLAYER" --after dist --engine webkit
python3 tools/lab/check-field-motion.py chromium --executable /usr/bin/chromium
python3 tools/lab/check-field-motion.py webkit
python3 tools/lab/parity.py --engine chromium --executable /usr/bin/chromium
```

터치 검수 도구의 `--source`에는 BETA 주소나 플레이어 빌드 경로를 넣을 수 있다. 브라우저 자체의 일시정지·모바일 실기 검증에서는 선회 중 세로로 돌렸다가 복귀하는 상황, 앱을 뒤로 보냈다가 돌아오는 상황, 홈 화면 설치 후 재접속을 각각 확인한다. [v0.52 측정 결과와 전후 영상](STATUS.md)

## 다음 제작 순서

1. 해안 교두보의 광원·그림자·기슭을 같은 플레이 카메라에서 맞춘다. 연합군의 표준화 장비·인식표, 블랙코멧의 비대칭 고철·압인 주화, 아스트라의 뿔·수피·잎맥을 각각 한 명의 엘리트, 한 척의 부양 캐리어, 한 개의 오브제에 일관되게 유지한다.
2. 같은 공격을 여러 번 실제 재생해 준비 동작, 타격 시점, 반격 및 사망 잔상을 조정한다. 아군과 적군의 팀 표식은 세력 색과 독립적으로 읽히고, 트루퍼 HP는 교전 중에도 보이게 한다.
3. 공격·출격·획득·메뉴 큐를 휴대폰 스피커와 이어폰으로 대조한다. BGM의 반복 구간과 알림 우선순위를 맞춘다. 신규 원본은 기존 Artlist의 인증·게임 권리가 확인된 리소스 또는 사용 허가가 확인된 게임용 무료 소스를 사용한다. 크레딧 또는 별도 비용이 필요한 단계는 소비 전에 승인받는다.
4. 대표 세 인물의 초상·전장상·출격 토큰이 작은 화면에서 연결되면 같은 검토표를 나머지 안정 ID에 적용한다. 스킬 아이콘, 결과 화면, 다음 광구 테마는 실제 플레이되는 순서대로 제작한다.
5. BETA의 모바일 재검증 결과와 LAB의 통계를 별도로 남긴다. 전자는 가독성과 조작감을, 후자는 전투 공정성을 확인한다. 관리자 승인은 해당 엔진·데이터·빌드 조합에만 부여한다. 다음 수정은 다시 BETA에서 검증한다.

현재 기술로 가능한 신규 에셋 편집·앱 아이콘 빌드·오디오 패킹·로컬 시뮬레이션에는 API 호출 요금이 없다. 실제 호스팅·전송료와 장기 Artlist 사용 권리는 선택한 계정 플랜과 배포 방식에 따른다.
