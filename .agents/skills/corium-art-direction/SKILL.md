---
name: corium-art-direction
description: CORIUM의 캐릭터·토큰·함선·배경·아이콘을 제작하거나 교체할 때 적용할 아트 디렉션과 파일 제작 절차
---

# CORIUM Art Direction & Graphics

1. `CORIUM_DESIGN_BRIEF.md`, `design/references/README.md`, `design/CORIUM_design_data_v03.json`과 현재 플레이 장면을 읽는다. 참고 이미지에서 광원, 광석 발광, 실루엣 등 변경할 관찰 항목을 하나 고른다.
2. 캐릭터는 안정 ID, 역할, 고유 장비와 세력 재질을 추출한다. 연합국은 규격 장갑과 금속 군번줄, 블랙코멧은 고철·주화의 양각, 아스트라는 갈라진 사슴뿔·살아 있는 수피와 잎맥을 연결한다. 같은 ID가 프로필, 전장상, 손패까지 한 인물로 식별되는지 나란히 놓고 확인한다.
3. 신규 그림은 사용 가능한 ImageGen으로 카메라 각도, 광원, 실루엣 크기, 배경·알파·여백을 명시해 제작한다. 아이콘·홈과 결과 화면은 실제 축소본과 HUD를 얹은 합성본을 보고 고른다. 고해상도 섬 지면은 격자 투영 후 이동 가능 타일, 장애물과 광산 좌표를 다시 확인한다.
4. 최종 이미지 경로는 `docs/PRODUCTION.md`의 분류를 따른다. 투명 WebP는 알파 프린지와 발 접지점, 4×5 전장상은 셀 순서를 확인한다. iOS 홈 배지는 `python3 tools/art/build-identity.py`로 만든다.
5. 원본 URL 또는 실제 프롬프트, 라이선스, 가공값, 용도를 원장에 기록하고 `python3 tools/art/audit-assets.py`를 실행한다. 기존 원본과 연결되지 않는 자산은 모르는 출처를 그대로 표시한다.
