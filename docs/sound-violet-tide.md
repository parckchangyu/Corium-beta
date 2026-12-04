# Violet Tide · 해안 교두보 제작 기록

2026년 12월 4일, 테리토스의 첫 해안 채굴 작전용으로 제작했다. 스테이지 1–3에서 탐사 배경음악을 켜면 재생된다. 반복되는 금속 음색과 낮은 현악기가 광맥의 분위기를 잡고, 채굴 타격과 화물 입고음을 들을 수 있도록 음량을 잡았다.

| 항목 | 제작 기록 |
| --- | --- |
| 제공자와 모델 | Artlist 공식 커넥터 · Lyria 3 Pro · Instrumental |
| 생성 | 60초 1회, 관리자가 승인한 기존 구독 300크레딧 차감 |
| 원본 | Artlist 프로젝트의 MCP Session, 생성 ID `01a23f6c-f354-78cd-93a3-f989dfe15c12`, 완성된 MP3 다운로드 |
| 원본 SHA-256 | `bd7f577d3553661a76c0ecc02e5616456926ed7efb1cf853bfab06e64186d114` |
| 배포 파일 | `dist/assets/audio/violet-tide.m4a`, AAC 112 kb/s, 44.1 kHz, 스테레오 |
| 최종 측정 | 60.000초, −22.9 LUFS, −10.7 dBTP, 855,305바이트 |
| 배포 파일 SHA-256 | `a300f7400eacc50981cb7c873d4c777fea103f7a960a57a9be0e2683fa46a446` |

## 생성 프롬프트

> An original seamlessly looping instrumental score for Territos, a coastal mining outpost on a newly discovered planet. 80 BPM in D Dorian. A three-note descending vibraphone and bowed-metal motif reflects violet corium, answered by restrained bass clarinet and low cello. Tidal swells below quiet brushed frame drum, short steel dock taps, distant engine tones. Slowly moving harmony with an undercurrent of military tension. Leave breathing room for pickaxe, cargo and command sounds. Intimate, premium tactical science-fiction game score. No vocals, big impacts, alarms or trailer crescendos. Return to the opening voicing and pulse at the end.

## 마스터 재현

개발 환경에서 보관한 다운로드 원본을 입력한다. 패키지에는 마스터 파일과 에셋 출처를 넣는다.

```sh
ffmpeg -i original.mp3 -vn -map_metadata -1 \
  -af 'volume=-11.05dB,afade=t=in:d=0.012,apad=whole_dur=60,atrim=duration=60' \
  -c:a aac -b:a 112k -ar 44100 -ac 2 -movflags +faststart violet-tide.m4a
```

상용 구독의 AI 생성물로 제작했다. 스톡 음악 검색 결과·이용 범위와 다른 사운드의 출처는 별도 제작 기록에서 확인할 수 있다. [Artlist 라이선스](https://help-center.artlist.io/privacy-terms/artlist-license) · [CORIUM 사운드 제작](sound-production.md)
