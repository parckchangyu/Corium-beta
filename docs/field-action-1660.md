# CORIUM BETA 1.660 · 전투 동작과 효과음

80기의 기본 공격과 방어, 액티브 35종, 필살기 4종에 적용한다. 전투 판정은 한 번만 처리한다. 아래 변경은 게임 화면과 효과음에 한정한다.

## 타격과 이동

- U10과 U14는 55ms 간격 3점사, U04와 U13, B19는 74ms 간격 2점사를 쓴다. 발사 간격을 반동, 예광탄, 탄피와 공유한다. 사격음은 한 클립에 묶어 기기별 타이머 차이를 피한다.
- 무거운 타격과 찌르기, 양손 무기, 활, 주문의 준비 자세와 복귀 속도를 구분한다. 피격 각도에 따라 먼저 물러나는 어깨가 바뀐다. 회피·스침·차단을 추가 명중으로 처리하지 않는다.
- 공격이 시작될 때 기록한 경로를 따른다. 지연 스킬은 실제 발동 위치에서 터지고 숨겨진 덫은 기존 공개 시점을 따른다. 연계 효과는 성공한 지점만 잇는다.
- 낮은 그래픽 품질과 입자 끄기, 동작 줄이기에서는 추가 궤적을 생략한다. 추가 궤적은 기존 그리기 묶음을 사용한다. 프레임당 기본 공격 최대 22줄, 스킬 최대 16줄과 발광 파편 4개다.

## 효과음

- 원본은 2026-12-24 OpenAI Sound로 이 프로젝트를 위해 생성한 비음악 효과음 4개다. 외부 녹음이나 음악을 추가하지 않았다. 사용자 계정에 적용되는 생성물 이용 조건을 따른다. 원본과 편집본의 SHA-256은 `tools/lab/beta/field-fx/engagement.json`에 기록한다. 생성 프롬프트는 아래에 보관한다.
- gun의 기계음과 power의 압력음, steel의 충격음을 잘라 발사 간격에 맞춰 겹쳤다. 원음에서 금속·둔탁한 타격·바람·파열 구간을 분리했다. 저역 정리, 피치 조정과 앞뒤 감쇄를 거쳐 28구간을 단일 MP3 파일로 편집했다. 32kHz 모노 96kbps, 258,380바이트다.
- 액션 중 720ms 안에 무기 소리가 이어지면 먼 교전음을 최대 2.42초에 한 번만 섞는다. 실제 거리와 화면 좌우, 효과음 설정, 우선순위와 음량 제한을 적용한다. 명령 단계나 스킬 시연에서는 먼 교전음을 새로 시작하지 않는다.
- 내부 오디오 믹서에서 최대 16개 동시 재생, 전체 24개 레이어를 유지한다. 직접 지정한 효과음에 우선권을 두고 새 파일이 준비되지 않으면 기존 효과음으로 재생한다. 음소거와 화면 이탈 때 잔향까지 중지한다.

## 재검증

- 조립된 플레이어를 대상으로 `CORIUM_PLAYER=/path/to/player node --test tools/lab/beta/field-fx/*.test.mjs`를 실행한다.
- `python3 tools/lab/beta/field-fx/check-audio.py /path/to/player`로 Chromium에서 효과음만 재생한다. 소리 7종의 좌우 출력, 연사 중 끊김, 동시 재생 상한, 화면 숨김, 음소거와 로드 실패 처리를 검사한다.
- 브라우저의 오디오 출력과 실물 스마트폰의 내장 스피커 검증은 구분한다. 수화부 방향 전환, 통화 뒤 복귀와 설치 앱의 저전력 모드는 실제 기기 확인이 남아 있다.

## 제작 프롬프트

### gun

A clean isolated field-recording sound effects reel for a military science-fiction game. Only dry, physical, mechanical firearm foley and open air reports. Silence between takes, close detailed transients, true grit, no clipping. No music, no melody, no speech, no voices.

- 0–1.8s · A single close, hard carbine crack followed by a short outdoor slapback and bolt clack, then silence.
- 1.8–3.5s · Short three-shot automatic rifle burst with three distinct sharp pressure cracks and metallic recoil, then silence.
- 3.5–5s · Another tight, fast burst of four shots, brass tinkling briefly then silence.
- 5–7s · One massive sharp marksman rifle report with deep punch and a decaying outdoor echo.

### steel

Dry isolated melee combat sound effects reel for a grounded sci-fi strategy game, close detailed high fidelity practical foley. Four distinct impacts with gaps of silence. Audible weight in the lower midrange, sharp transients, no music, no voices, no grunts.

- 0–1.6s · Fast blade air displacement into immediate sharp ringing steel sword parry, a short metallic tail then silence.
- 1.6–3.1s · Very fast heavy swoosh and a blunt strike into layered armor with a deep thud and rattle, then silence.
- 3.1–5s · Two fast crossed sabre swipes clashing, small metal shards ticking away, then silence.
- 5–7s · A huge sledgehammer strikes iron with a dense low impact and grit falling away.

### battle

Only a distant battlefield ambience for a tactical game, wide stereo, listening from behind cover in a windswept outdoor rock basin. Understated low continuous air pressure and sparse rolling distant artillery concussion; far left and right irregular muffled automatic fire volleys answering across the valley, soft dirt patter, a few very distant ricochets. Everything farther than a hundred meters; absolutely no close foreground impacts. Begin and end at the same quiet level of the air bed for a clean loop. No music, no rhythmic beat, no speech, no voices, no sirens.

### power

A dry, isolated professional sound effects library reel for powerful sci-fi combat abilities. Three separated, forceful non-tonal sound effects, physical high detail, no melody, music, speech or voices, no digital game beeps.

- 0–2.5s · An immediate close electromagnetic discharge, sharp electrical arc snapping through air with a gritty compressed bass pressure wave and short crackling tail, then silence.
- 2.5–5s · An organic pulse like a thick tree root snapping open, swishing foliage and granular crystal fragments quickly scattering, then silence.
- 5–8s · A concussive artillery explosion, sudden hard impact, thick thunderous outdoor low end rolling away and a brief scatter of gravel, naturally fading to quiet.
