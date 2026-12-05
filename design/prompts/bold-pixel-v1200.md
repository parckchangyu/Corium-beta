# BETA v1.200 — BOLD PIXEL 지면 제작 (1차 개발 브랜치)

사용자 제공 P1 / BOLD PIXEL 레퍼런스 기준: 선명한 픽셀, 따뜻한 모래와 이끼, 붉은 철광석, 보라색 결정질 현무암. ImageGen의 2×2 원화 (1254×1254)를 사용했다. 각 사분면의 경계 3px 안쪽을 크롭, nearest-neighbor 96×96 샘플링, 24색 양자화(디더 없음), 192×192 재질 시트로 결합, WebP quality 48, method 6. 좌상 해안, 우상 적철, 좌하 수액림, 우하 행성핵.

생성 프롬프트 요지: crisp borderless 2×2 pixel-art tilesheet, flat top-down ground textures, limited retro palette, chunky sharp-edged clusters, no text/UI/characters. Sandy coastal soil; terracotta quarry rock; moss-covered woodland soil; slate basalt with violet veins.

원화와 사용자 제공 기준 이미지는 대화의 제작 원본이며, 저장소에는 가공된 게임용 WebP를 넣는다. Git blob 0ac40ae5063e14230936ab97908ad1497ddf4c42.

지면은 20개 기존 높이 메시 위에 월드 좌표로 매핑한다. 작전별 오프셋으로 변주하고 평면·릴리프가 같은 원화를 참조한다. 절벽·원경·장애물의 신규 원화는 아직 미제작으로 기존 아틀라스를 픽셀 재가공한다. 게임 규칙·높이 데이터·광산·장애물·정박지 좌표는 건드리지 않는다.
