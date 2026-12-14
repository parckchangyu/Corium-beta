# CORIUM 시즌 1 전장 아트

시즌 1의 네 지역과 20개 스테이지에 적용한 Three.js BETA 전투 화면의 제작 기록이다. 시즌 진행도, 지형 판정, 난수, 채굴, 스킬 및 세력 코드는 그대로 유지한다.

| 전장 | 원본 | 3D 표현과 이벤트 |
| --- | --- | --- |
| 1–5 해안부두 | 기존 coastal.bytes와 pixel-v1306 재질 | 63,516개 삼각형 지형, 포말과 물러나는 파도. 기존 1–5 공용 경로를 유지한다. |
| 6–10 적철 채석장 | Ferric-Quarry.blend V09 | 산맥의 먼지, 착지점 표시, 낙하와 파편, 남은 내구도에 따른 균열 |
| 11–15 수액림 | CORIUM-Grove-V06.blend + V07 색보정 | 흙과 이끼가 이어지는 64칸, 바람에 흔들리는 풀과 양치식물, 두 광산의 공명 이동 |
| 16–20 행성핵 분지 | Core-Basin.blend V01 | 용암의 밝기 변화와 불티, 현무암 기둥, 위험 구역 모서리와 실제 범위의 방출 |

## 제작 및 런타임

기존 CORIUM용으로 제작한 Blender 4.3.2 장면 및 아트 타일을 재사용했다. 추가 외부 모델, 생성 프롬프트 또는 유료 에셋은 없다. 광산과 장애물은 게임 상태에서 읽는다. 원본의 06 검수 컬렉션을 렌더에서 제외하고 숲의 광산 발광도 비운다. 편집본은 기존 CORIUM-Quarry-V09-Blender.zip, CORIUM-Grove-V04-Blender.zip, CORIUM-Core-V01-Blender.zip에 있다.

수액림은 V04 원본 또는 바닥을 편집한 CORIUM-Grove-V06.blend에서 다시 구울 수 있다. 게임과 Blender가 같은 높이 정보를 읽는다. V07에서는 나무의 보랏빛을 줄이고 이끼 그늘과 잎 끝에 옅은 보랏빛을 더한다. 바람에 움직이는 풀은 게임에서 그린다.

편집본을 풀어 아래 명령에 각 blend 파일 경로를 지정한다. Blender, Node.js, ImageMagick의 convert 및 Pillow가 필요하다. 일반 게임 빌드는 이미 생성된 WebP를 복사하므로 이 작업은 장면을 바꿨을 때만 필요하다.

```sh
out="$PWD/source-assets/three/regions"
blender -b Ferric-Quarry.blend --python-exit-code 1 -P tools/art/bake-s1-regions.py -- quarry "$out"
blender -b Sapwood-Grove.blend --python-exit-code 1 -P tools/art/bake-s1-regions.py -- grove "$out"
blender -b Core-Basin.blend --python-exit-code 1 -P tools/art/bake-s1-regions.py -- core "$out"
python3 tools/art/pack-s1-views.py
node --test tests/s1-regions.test.mjs
```

- 내륙은 방향별로 조명과 외곽 경관을 미리 렌더한 2016×1296 텍스처를 연속된 Three.js 지형에 투영한다. 나무와 산맥은 개별 실시간 메시가 아니다. 회전 중에는 인접한 두 방향을 섞는다. opening.webp는 큰 텍스처가 준비될 때까지 쓰는 축소판이다.
- 플레이 영역은 칸당 12등분이다. 각 지역의 첫 스테이지 높이로 텍스처 좌표를 정하고 현재 스테이지 높이로 실제 지면과 발 위치를 계산한다. 42 대 23 정투영, 18개 그리드 선, 4개 접안 구간과 카메라는 전 지역 공통이다.
- 낙석은 게임이 위치를 확정할 때 표시한다. 0.32초는 낙하 연출 시간이다. 수액림은 활성 광산 번호 0도 허용한다. 행성핵의 경보와 방출은 환경 이벤트가 제공한 정사각형을 사용한다. 장식용 입자는 보드 외부에만 표시한다.

## 검증 범위

로컬 Chromium 141과 Three.js r180으로 960×540 전투 구도에서 20개 스테이지의 64칸을 대조했다. 보드 폭은 801.93 CSS 픽셀로 같았다. 844×390에서 네 방향, 회전 중간 각도, 동작 줄이기도 확인했다. 검수용 시나리오에는 연합과 아스트라의 대표 모델을 배치했다. 전체 캠페인 진행이나 실물 iPhone 검증은 포함하지 않는다. 배포 검증은 저장소 전체 테스트와 기존 Three.js BETA 검증 절차를 따른다.
