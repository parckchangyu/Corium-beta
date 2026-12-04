# 테리토스 섹터 음악 제작 기록

네 곡의 공통 제작 프롬프트에 A–G–D 세 음을 탐사 신호로 지정했다. 기존 해안 부두의 *Violet Tide*는 [별도 제작 기록](sound-violet-tide.md)에 있다.

## 음악 연출

| 장면 | 배치 | 제작 브리프 |
| --- | --- | --- |
| 메인 | First Light over Territos | 펠트 피아노와 비브라폰으로 행성 발견을 알리고, 군악 호른·고철 타악·목관으로 세 원정대를 표현한다. |
| 1–3 해안 부두 | Violet Tide | 광맥을 연상시키는 금속 울림과 낮은 현악기가 채굴 작업 아래 흐른다. |
| 4–6 적철 채석장 | Oxide Freight | 5박자 저음 현악, 둔탁한 철판과 피스톤을 닮은 베이스로 채석장의 승강기를 표현한다. |
| 7–9 수액림 | The Trees Remember | 6/8박자에 목제 플루트와 하프 하모닉스가 신호를 주고받고, 속이 빈 나무 북이 박을 짚는다. |
| 10 핵 감시자 | The Watcher Below | 낮은 북의 3+3+2 강세와 호른의 뒤집힌 탐사 신호로 보스가 깨어나는 긴장을 만들었다. |

## 개발용 Artlist 프롬프트

Lyria 3 Pro Instrumental, cinematic, 곡당 60초. 관리자가 4회 생성을 승인했다. 2026년 12월 4일 공식 커넥터에서 각 곡을 한 번씩 생성하고 완성 원본을 다운로드했다. 실행 전후 확인된 총 차감은 기존 구독 1,200크레딧이다.

### 메인 · First Light over Territos

> First Light over Territos. At dawn three rival expeditions sight an uncharted violet planet from their hovering carriers. Begin with a lone felt piano signal in D Dorian and resonant vibraphone. Muted military horns answer in open fifths, brushed scrap metal answers the brass, breathing wooden flutes and bowed cello carry the final phrase. Introduce the memorable theme within the first five seconds. A wide, hopeful, slightly uneasy title theme at 80 BPM, shaped as two linked phrases that return to the opening. Original CORIUM score for a premium pixel-art tactical sci-fi game. A descending three-note crystal call: A, G, D. No vocals. Deliver a clean musical loop with a matching opening and closing pulse, generous space for tactical cues, no stock trailer hits.

### 적철 채석장 · Oxide Freight

> Oxide Freight. Ferric Quarry on Territos, a quarry descending in red terraces. A chain-driven lift lurches in a steady 5/4 at 100 BPM. Ensemble of damped iron plate, cello col legno, low bass clarinet, taut toms and short piston-like bass notes. Slip the crystal call into the third beat like a shift whistle. Dry, muscular and workmanlike, with an eight-bar passage hollowed out for loading cargo. Original CORIUM score for a premium pixel-art tactical sci-fi game. A descending three-note crystal call: A, G, D. No vocals. Deliver a clean musical loop with a matching opening and closing pulse, generous space for tactical cues, no stock trailer hits.

### 수액림 · The Trees Remember

> The Trees Remember. In the sapwood grove, luminous sap moves under the roots of antler-like living trees. A wooden bass flute trades a three-note signal with harp harmonics, pizzicato viola and hollow log drum. Rocking 6/8 at a dotted-quarter 60, suspended D Dorian harmony, hushed shimmering canopy and dark earthy bass. Slowly swap foreground and answering voices. Let the grove feel alert and alive. Original CORIUM score for a premium pixel-art tactical sci-fi game. A descending three-note crystal call: A, G, D. No vocals. Deliver a clean musical loop with a matching opening and closing pulse, generous space for tactical cues, no stock trailer hits.

### 행성핵 분지 · The Watcher Below

> The Watcher Below. An ancient guardian wakes beneath the violet core basin. At 112 BPM a heartbeat of low taiko and bass pizzicato carries offset 3+3+2 metallic strikes. Bass trombones and contrabass clarinet turn the expedition's crystal call upside down, high bowed vibraphone pulses answer across a wide stereo field. A second phrase ratchets up the stakes then returns to the opening ostinato; controlled tactical menace, audible rhythmic detail on a phone speaker. Original CORIUM score for a premium pixel-art tactical sci-fi game. A descending three-note crystal call: A, G, D. No vocals. Deliver a clean musical loop with a matching opening and closing pulse, generous space for tactical cues, no stock trailer hits.

## BETA 마스터

네 곡은 Artlist Lyria 3 Pro로 직접 생성한 AI 음악이다. 기존 상용 구독의 생성물 조건은 [Artlist 라이선스](https://help-center.artlist.io/privacy-terms/artlist-license)에 기록돼 있다. 게임은 사이트에 포함된 AAC를 재생한다.

원본의 음높이를 유지해 재생 길이를 맞추고, 뒤쪽 480ms의 잔향을 앞부분에 겹쳤다. 전체 음량을 해안곡과 맞춘 뒤 각 AAC를 다시 디코딩해 길이와 음량을 측정했다. 모든 파일은 60.000초, 스테레오 44.1kHz, AAC 112kb/s 목표다. 이전 샘플 편곡의 소스는 Git의 `cb5473e`에 있다.

| 배포 파일 | Artlist 생성 ID | 원본 길이 | 마스터 음량 | 트루 피크 |
| --- | --- | ---: | ---: | ---: |
| first-light.m4a | `01a23fbe-3e9b-7390-9b96-9a606348ffbf` | 59.847초 | -23.03 LUFS | -11.00 dBTP |
| oxide-freight.m4a | `01a23fbe-47b0-70b3-a5bb-e2b98c138eaf` | 58.697초 | -23.05 LUFS | -9.32 dBTP |
| sapwood-echo.m4a | `01a23fbe-4f48-7449-bae2-c2296c886ff0` | 57.130초 | -23.05 LUFS | -10.79 dBTP |
| core-watcher.m4a | `01a23fbe-5727-77f2-b60e-51dd2be3c023` | 57.260초 | -23.05 LUFS | -9.27 dBTP |

| 곡 | 다운로드 원본 SHA-256 | 배포 AAC SHA-256 |
| --- | --- | --- |
| First Light over Territos | `f96c3f8629278c7bea2da15f1efba1daf882f689dbd0aa0e75231cf135c5561f` | `eb79c0d9b837218843df0684875c8b35b2d2af660dffbdc71bff0b49eb7ebd46` |
| Oxide Freight | `bc1f7d5144096579e3bf1712faed43fa4ab04965a7d59dd29091f38152b30aa1` | `9ad0bdcb9893c0324ed955bdfa999d766e0bfe068e93a18e5793695e2a8a1713` |
| The Trees Remember | `6608e5045fa6621fb510fbc256372cae9ec3b7608d6f407eda3fcedb1ed11764` | `fb3900d69f6ad0e435dc2bdcd247a0aa3046081faafdbb6fc687b64e34ab3a41` |
| The Watcher Below | `737d39ce274411bd574f54421df05e7b62a761fc1d8867645c508372f4f0d1d5` | `760e57698c5181897fcc54ed56cdfdfe97cdc61665221bf8806dbc7318a804e0` |

같은 다운로드 원본으로 마스터를 다시 만들 수 있다.

```sh
python3 tools/sound/master_artlist.py <원본파일> <출력.m4a> "<곡명>"
```
