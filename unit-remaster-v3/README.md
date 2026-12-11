# CORIUM 유닛 3차 리뉴얼

제작 브랜치는 `art/unit-remaster-v3`이다. 기준 소스는 `2ae0b913e2b83f9a41ac8fd72387eb0f3628d3c9`, Three.js 베타 빌드는 v1.322다. 실제 표시 버전은 `tools/build-three-pages.mjs`에서 확인할 수 있다.

## 다음 작업을 찾는 법

- [60종 진행 현황](STATUS.md)은 원장을 사람이 읽을 수 있는 표로 표시한다. 상태를 바꾸면 `node unit-remaster-v3/tools/intake.mjs status > unit-remaster-v3/STATUS.md`로 갱신한다.
- [제작 원장](manifests/production.json)에서 유닛별 상태와 생성 ID, 승인, 비용, 모델 해시, 후속 공정을 확인한다. 작업을 재개할 때 먼저 Artlist의 기존 생성 ID를 조회한다.
- [디자인 매트릭스](manifests/design-matrix.json)는 60종의 최신 런타임 ID·이름·병과·스탯·스킬을 인물 설정, 장비, 현장 기록과 연결한다. `v3Design`은 원화 후보에서 확인할 디자인 제안이다. 연령이 명시되지 않은 경우 원문의 연령대 또는 null을 유지한다. 린 메이전의 외형은 최신 인물 설정의 35세를 사용한다.
- [첫 원화 요청](manifests/U01-request.json)에 존 머서의 원본 초상, Artlist 참조와 제작 설정을 기록했다. 기존 베타 초상은 인물 레퍼런스다. 첫 V3 승인 원화를 모든 세력의 4등신·렌더링 기준으로 지정한다.
- Artlist의 실제 프로젝트 안에 UNION, ASTRA, BLACKCOMET 세 폴더가 있다. 폴더 생성 연동은 최상위 이름만 받는다. 세력 폴더 안의 원화 시안·승인본·3D 결과는 원장에 기록한 생성 ID와 단계로 찾아간다.

## 연합군 헤어 디자인

U01–U20은 원화, GLB, 포트레이트, 토큰에서 모두 맨머리로 표현한다. 각 유닛의 `hairDesign`과 기존 인물 설정을 함께 읽고, 길이·가르마·컬·묶는 위치가 축소된 쿼터뷰에서도 구분되는지 확인한다. Artlist에 구형 초상을 참조할 때에는 얼굴과 팔레트만 가져오고, 머리를 가리는 장비는 빼도록 명시한다. 관측 렌즈·통신기처럼 역할을 알려주는 장비는 총기, 옷깃 또는 귀에 작게 배치할 수 있다.

## 제작 및 승인

1. 한 번에 유닛 한 명의 전신 1장을 제작한다. Nano Banana 3에서 기존 초상, 첫 V3 승인본, 같은 세력의 대표 승인본을 목적에 맞게 참조한다. 영수증에 표시된 비용과 완료·실패를 시도별로 기록한다. 견적은 결제와 구분한다.
2. 가벼운 A포즈, 거의 정면인 정투영, 균일광, 중립 배경에서 얼굴·관절·양발·장비 전체를 확인한다. 정수리·턱·발바닥 표식을 기준으로 전체 신장/머리 높이를 측정한다. 목표 4.0, 허용 범위 3.9–4.1. 헬멧·뿔·머리 볼륨·무기는 제외한다. 추정이 필요한 표식에는 근거를 남긴다. 공식 심볼을 원본과 비교하고 필요한 부분은 실제 심볼로 후처리한다.
3. 사용자에게 시안을 보여주면 CONCEPT_REVIEW다. 수정은 최신 시안의 generationId를 참조한다. 명시적으로 컨펌한 시점에 최종 generationId와 승인일을 기록하고 `01_Concept/<세력>/2D_<ID>_<표시이름>.<실제 확장자>`에 승인 원본을 보존한다. 게임의 ID, 진척도와 전투 판정은 유지한다.
4. 원화를 모은 뒤 승인 목록으로 Artlist Image-to-3D Medium을 요청한다. 최초 유닛으로 업로드 경로를 검증한 뒤 확대한다. 큐에 넣을 때 작업 ID를 기록하고, 서버가 반환한 generationId와 실제 사용한 원화 ID를 한 쌍으로 저장한다. 결과가 불명확하면 기존 ID부터 조회한다. 실패가 확인된 시도만 재작업한다.
5. 다운로드한 원본 GLB를 Three.js GLTFLoader에서 실제로 열고 회전·쿼터뷰·축소 상태를 확인한다. 얼굴, 머리, 키, 뿔, 심볼, 색상, 장비 분리, 손발, 원화 일치를 검수한다. 실제 GLB 렌더를 `07_QA/<세력>/`에 저장한다. 원장에 실제 QA 파일을 가리키는 `model.visualQA.evidencePath`, 원본 `sha256`, 검수 결과 `passed`, 실제 로더 검증 `gltfLoader`를 기록한다. `MODEL_QA_PASSED`가 업로드 입력이다.
6. GitHub 원본 수집 후 `03_Rigged_GLB`, `04_Animations`, `05_Portraits`, `06_Tokens` 순서로 유닛에 맞춰 제작한다. 모든 파일은 세력별로 분리한다. [후속 제작·배포 검수](docs/integration.md)를 따른다.

## 원본 수집 명령

저장소 체크아웃에서 실행한다. `origin`은 이 베타 저장소를 가리키며 제작 브랜치 쓰기 권한을 사용한다.

```sh
node unit-remaster-v3/tools/intake.mjs check
node unit-remaster-v3/tools/intake.mjs queue
node unit-remaster-v3/tools/intake.mjs upload U01 MODEL_GENERATION /tmp/approved-source.glb
```

마지막 인자를 `-`로 지정하면 표준입력에서 Artlist의 HTTPS 다운로드 주소를 읽는다. 서명 주소는 Git, 명령행 인자, 원장에 저장하지 않는다. 수집기는 완료·승인 ID 연결과 실제 검수 원본 해시를 검사하고, 바이너리와 원장을 한 커밋으로 업로드한다. 원격 브랜치에서 다시 읽은 바이너리의 SHA-256을 확인한다. 같은 ID와 해시가 이미 있으면 기존 업로드를 검증한다. 동시 푸시 충돌은 최신 원장으로 같은 명령을 다시 실행한다. 모니터링은 Artlist 세션에서 수행하며 큐 출력 자체는 생성·과금하지 않는다.

초기 원본은 제작용이다. 기준 시점 저장소 API가 보고한 크기는 406744 KB이다. 첫 실제 GLB 수령 후 원본·리깅본과 배포 패키지를 각각 재서 60종의 예상 크기를 산정한다. 일반 Git의 단일 파일 제한은 100 MiB, Pages의 게시 사이트 제한은 1 GB다. 한도를 넘기는 원본은 별도 대용량 보관소에 보존하고 배포에는 최적화본만 포함한다.

[GitHub 파일 크기 안내](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github) · [GitHub Pages 사용 한도](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## 원화 컨펌 카드

2026-12-11부터 V3 원화 생성·수정 비용은 사용자가 일괄 승인했다. 실제 과금은 각 시도별로 기록한다. 사용자에게 원화 한 장과 현재 베타의 ID·표시 이름·세력·병과·사거리·스탯·액티브·개인/병과/세력 패시브를 함께 제시한다. 기존 인물 설정과 원화에서 보이는 특징, 4등신 실측 또는 추정 여부도 표시한다. 사용자가 컨펌·수정·재제작을 결정한다.

[연구소 점수](manifests/lab-scores.json)는 v1.313 해안 부두 1의 100만 경기 원본 요약에서 추출했다. 편성 팀의 승리는 1점, 무승부는 0.5점으로 세어 100점으로 환산한다. 편성 횟수와 세력 내 순위를 함께 표기한다. 현재 베타 설정과 실측 빌드가 다르면 각각 표기하고, 더 최신의 검증된 유닛 연구 결과가 생기면 해당 결과를 우선한다.
