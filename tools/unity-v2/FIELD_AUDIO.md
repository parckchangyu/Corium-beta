# 코리움 2.000 전장 효과음

`python3 tools/unity-v2/prepare.py`가 `Assets/Resources/Corium/Generated/Audio/`에 기존 WAV를 포함한 효과음 42개와 지역 루프 4개를 생성한다. 브라우저 코덱 의존성을 없애기 위해 샘플레이트 4바이트 뒤에 모노 PCM16을 붙여 `.bytes`로 담는다. 런타임에서 `AudioClip.Create`와 `SetData`로 읽는다. 기존 `Corium/Sfx`와 배경 음악은 그대로 둔다.

| 묶음 | 원본과 권리 기록 | Unity 파일 |
| --- | --- | --- |
| 전투 및 재질 30개 | `dist/assets/audio/sfx/field-foley.mp3` · 코리움 자체 합성 · `tools/sound/field_foley.py` | `body0`~`body3`, `plate0`~`plate2`, `cut0`~`cut2`, `crack0`~`crack2`, `cloth0`~`cloth1`, `sweep0`, `rise0`, `latch0`~`latch1`, `links0`, `rock0`~`rock1`, `bark0`, `leaves0`, `choir0`, `bronze0`, `jet0`, `engine0`, `blast0`, `rumble0` |
| 명령 및 전장 반응 9개 | `dist/assets/audio/corium-cues.mp3` · 기존 CC0 샘플 편집본 · `docs/sound-sources.json`, `tools/sound/build.py` | `select`, `confirm`, `error`, `deploy`, `win`, `shot`, `rifle`, `pickup`, `deposit` |
| 전환과 채굴 3개 | 기존 `Assets/Resources/Corium/Sfx` | `switch-command`, `switch-action`, `ring` |
| 지역 환경음 4개 | `dist/assets/audio/ambience/` · 코리움 자체 합성 · 같은 폴더의 README | `coastal-docks`, `ferric-quarry`, `sapwood-grove`, `core-basin` |

## 재현과 검사

1. 저장소 루트에서 `python3 tools/unity-v2/field_audio.py`를 실행한다. Python 표준 라이브러리로 묶음과 원본의 SHA-256, 정확한 파일 목록, 개별 PCM 형식·길이·피크·RMS를 검사한다. 통과한 파일만 고정된 대상 경로에 쓴다.
2. 원본 스프라이트를 의도적으로 교체한 경우에만 해시와 인덱스 변경을 검토하고, FFmpeg가 설치된 작업 환경에서 `python3 tools/unity-v2/field_audio.py --repack`을 실행한다. `dist/territos/v17/sound.js`의 `fieldIndex`는 밀리초, `sampleIndex`는 초 단위다. `pickup`과 `deposit`은 첫 번째 소리를 쓴다. 지연 보정이 되는 로컬 파일에서 전체 스프라이트를 모노 22,050 Hz PCM16으로 디코딩하고, 시작점과 길이를 각각 가장 가까운 샘플로 반올림한다. 별도 음량 보정은 하지 않는다.
3. 새 아카이브의 해시를 검토해 `PACK_SHA`에 반영하고 1단계를 반복한다. 준비 작업과 CI에서는 FFmpeg를 실행하지 않는다. 지역 환경음은 모노 16,000 Hz PCM16, 각 480,000샘플로 원본과 같은 바이트를 유지한다.

2026년 12월 검사에서 효과음 39개는 길이 0.0266~1.33초, 피크 −10.15~−2.41 dBFS, RMS −29.10~−15.83 dBFS였다. 30초 지역 환경음의 피크는 −3.49~−2.52 dBFS, RMS는 −17.08 dBFS였다. 수치는 개별 PCM 파일 기준이다. 실제 동시 재생 음량과 모바일 기기의 반복 경계는 플레이어에서 따로 확인한다.
