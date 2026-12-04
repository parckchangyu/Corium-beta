# 시즌 1 엘리트 경기 기록

[야전 교범](roster.md) · [설계·조정 보고서](../../ELITE_V100.md) · [전후 스탯과 유닛 실측](units.csv) · [3기 조합 성적](lineups.csv) · [전체 집계](results.json)

각 압축 파일은 줄마다 한 경기를 담은 JSONL이다. 마지막 숫자 0–3은 워커 번호다. `pair`와 `leg`가 같은 행을 후보 간 대조한다. 시드, 출발점, 양측 덱, 전투 엔진 지문, 체크포인트, 보스 여부, 진영별 납품, 조합이 유지된 라운드, 각 엘리트의 피해·처치·차단 화물·생존 시간과 패시브 발동량이 포함된다. `results.json`은 실험 묶음별 엔진 지문과 로스터·경제 스냅샷의 SHA-256을 함께 기록한다.

| 파일 이름의 앞부분 | 조건 |
|---|---|
| v090-train, draft-train, reserve-old-train, v100-train | 같은 60개 조정용 시나리오를 양 진영에서 재생. 순서대로 v0.90, 60기 첫 설계, 수치 재조정, 수치 재조정과 AI 저축이다. |
| v090-holdout, reserve-old-holdout | 첫 독립 180쌍. 고비용 유닛의 자연 출격 빈도를 진단한 자료다. |
| v090-confirm-holdout, pre-bank-confirm-holdout, v100-holdout | 진단 이후 처음 사용한 독립 180쌍. 기준판, AI 저축 직전, 출시안 순서다. |
| reserve-old-decks, v100-decks | 정해 둔 추천 덱 6개로 36쌍. 다른 평가와 합쳐 세력 승률을 계산하지 않는다. |

`units.csv`의 `old*` 열은 v0.90 수치다. 공속 열은 내부값이다. `abilities`는 효과별 발동 횟수와 누적 효과를, 나머지 평균 지표는 무료 보스를 제외한 출격 1회당 결과를 담는다. `lineups.csv`의 승패는 해당 조합이 등장한 진영·경기의 성적이다. 미러전에서는 양쪽을 따로 세고 한 경기에서 조합이 바뀌면 여러 조합에 기록될 수 있다. `results.json`의 `factions`는 보스를 뺀 대진별 표본 수, Wilson 구간, 짝을 완주한 시나리오의 평균 점수와 보수적인 95% 쌍 구간을 담는다.

## 재현

Node 24에서 이 릴리스의 작업 트리를 사용한다. 새 출력 디렉터리를 지정하면 동봉된 측정 자료를 보존할 수 있다. 아래 예시는 최종 검증의 양쪽 진영 360경기를 워커 한 개로 실행한다.

```sh
CORIUM_STUDY_SEED=271936 node tools/lab/elite-trials.mjs dist v100 holdout /tmp/corium-replay 180
```

기준판은 BETA 커밋 `46862f2c6b0ae2a8619cb05cd002e5dd7781fc79`의 `dist`다. 중간 후보는 v1.00의 `dist`를 임시 디렉터리에 복사한 뒤 복사본 안에서 `patch -p1`로 이 폴더의 `draft.patch` 또는 `reserve-old.patch`를 적용하면 복원된다. 실행기의 첫 인수를 해당 디렉터리로 바꾼다. 조정은 `train` 60쌍, 첫 독립 평가는 `holdout` 180쌍, 두 경우 모두 시드 417230이다. 확정 비교의 세 버전은 동일한 271936을 쓴다. 추천 덱은 `holdout OUT 36 0 1 docs/research/elite-v100/decks.json`을 인수로 주며 별도 시드 690182를 사용한다. 4개 워커로 나눌 때는 마지막 워커 번호와 개수를 `0 4`, `1 4`, `2 4`, `3 4`로 각각 지정한다.

전체 캠페인 집계는 `node tools/lab/elite-report.mjs docs/research/elite-v100 /path/to/v090/dist`로 재생성한다. 실행 중인 관리자 LAB에서도 신규 시뮬레이션 결과를 열면 엘리트별 실효 피해·받은 피해·보호·회복·처치·화물 차단과 약탈을 볼 수 있다.
