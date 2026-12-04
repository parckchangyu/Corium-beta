# CORIUM 0.11 아트와 사운드

## 원본 에셋

- `dist/assets/captain-portraits-v11.png`: 이 프로젝트를 위해 imagegen의 generate 모드로 만든 5열×2행 캡틴 초상화 아틀라스. 외부 게임 캐릭터나 스크린샷을 잘라 사용하지 않았다. 런타임에서 10개 정사각 칸을 잘라 독태그와 캡틴 초상화에 사용한다.
- 생성 요청 요지: 산업용 바다 채굴 분대, 독창적인 3D 픽셀 미니어처, 닳은 금속·천·청록색 광원, 어두운 배경, 글자/로고 없는 10명, 정확한 5×2 배열. 순서: 세이지 중장갑, 청회색 돌격, 올리브 정찰, 바이올렛 저격, 청동 경비, 아이보리 추격, 틸 후드 지원, 주황 돌파, 슬레이트 거점 수비, 흑연색 침투.
- `dist/renderer.js`와 `dist/art.js`: 절차적 원본 캔버스 픽셀 아트. 현무암·모래·노후 금속·격자·운반 레일·포장·케이블·웅덩이, 다층 바다와 포말·후류, 캡틴 장비, 트루퍼 여섯 외형 변형을 그린다. 장식은 실제 지형 점유를 변경하지 않는다.
- `dist/audio.js`: 브라우저 내 Web Audio로 합성하는 원본 효과음. 노이즈·저음·금속성 잔향을 겹치며 외부 오디오 스트리밍이나 음원 파일을 사용하지 않는다. 음량과 최대 동시 재생 수를 제한한다.
- Pretendard는 로컬 파일로 제공하며 라이선스는 `dist/assets/Pretendard-LICENSE.txt`에 있다.

## 방향을 참고한 공식 자료

- Into the Breach: https://www.subsetgames.com/itb.html
- TFT의 전장 환경과 사운드 제작: https://teamfighttactics.leagueoflegends.com/en-au/news/dev/tft-reckoning-arenas-from-concept-to-life/
- Warhammer 40,000: Mechanicus의 환경 아트 제작: https://blog.playstation.com/2020/07/16/crafting-the-world-of-warhammer-40000-mechanicus-out-tomorrow-on-ps4/

참고한 부분은 전장의 읽기 쉬운 실루엣·표면 재질 변주·환경음의 층이다. 위 게임의 이름·캐릭터·이미지·음원·UI 파일은 게임 에셋으로 포함하지 않았다.
