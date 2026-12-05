# BETA v1.200 — BOLD PIXEL 지면 제작 (1차 개발 브랜치)

사용자 제공 P1 / BOLD PIXEL 레퍼런스 기준: 선명한 픽셀, 따뜻한 모래와 이끼, 붉은 철광석, 보라색 결정질 현무암. ImageGen의 2×2 원화 (1254×1254)를 사용했다. 각 사분면의 경계 3px 안쪽을 크롭, nearest-neighbor 96×96 샘플링, 24색 양자화(디더 없음), 192×192 재질 시트로 결합, WebP quality 48, method 6. 좌상 해안, 우상 적철, 좌하 수액림, 우하 행성핵.

생성 프롬프트 요지: crisp borderless 2×2 pixel-art tilesheet, flat top-down ground textures, limited retro palette, chunky sharp-edged clusters, no text/UI/characters. Sandy coastal soil; terracotta quarry rock; moss-covered woodland soil; slate basalt with violet veins.

원화와 사용자 제공 기준 이미지는 대화의 제작 원본이며, 저장소에는 가공된 게임용 WebP를 넣는다. Git blob 0ac40ae5063e14230936ab97908ad1497ddf4c42.

지면은 20개 기존 높이 메시 위에 월드 좌표로 매핑한다. 작전별 오프셋으로 변주하고 평면·릴리프가 같은 원화를 참조한다. 절벽·원경·장애물의 신규 원화는 아직 미제작으로 기존 아틀라스를 픽셀 재가공한다. 게임 규칙·높이 데이터·광산·장애물·정박지 좌표는 건드리지 않는다.

## 2차 — 해안 재질·비반복 지면
- 해안 전용 원화: crisp borderless 2×2 pixel-art material atlas; top-left warm sandy soil with small stones and sparse yellow-green grass; top-right layered slate-brown vertical cliff with ochre sandstone bands and deep fissures; bottom-left dark teal sea with staggered turquoise wave streaks; bottom-right weathered horizontal dock planks with rivets. No text, UI, units or complete battlefield.
- 네 지역 원화는 1차 제작 시트의 더 높은 해상도 무손실 가공본을 사용한다. 각 사분면의 경계 4px 안쪽을 192×192로 리샘플링, 지역 [28,28,28,28]색, 해안 [28,24,12,24]색, 디더 없음, 384×384 무손실 WebP, method 6. 지면은 스테이지별 단일 연속 크롭으로 투영하며 반사 반복 제거.
- 해안 절벽과 목재·바다는 전용 원화. 기존 가장자리 장식과 광산/장애물은 유지 또는 픽셀 재가공. 다른 지역의 절벽과 원경은 신규 원화 미완료. 홍보용으로 잘못 생성된 이미지는 사용하지 않는다.

## 3차 원화 · 내륙 환경

1536×1024 ImageGen 3×2 원화. 경계 3px 크롭 후 패널당 192×192 최근접 샘플, 72색 양자화(디더 없음), 576×384 WebP quality 85, method 6. 상단 적철 암벽·수액림 뿌리/이끼 암벽·행성핵 현무암; 하단 깊은 적철 협곡·녹색 수관·보라색 결정 심연. 생성 프롬프트 요지: exact borderless 3×2 atlas, bold retro pixel art, upper-left light, crisp clusters, no text/UI/characters. 절벽은 기존 월드 메시에 매핑하고 먼 배경은 비충돌 단일 크롭으로 카메라 방향에 따라 이동. 기존 부두 및 테두리 소품 아틀라스 좌표와 장애물 상태 보존.
