# 폐기한 GitHub 초기판의 전환 기록

이 파일은 첫 배포 직전 원격 브랜치와 복구 지점을 식별하는 기록이다. v0.30 게임 설계, 유닛, 밸런스 및 LAB의 기준은 현재 테리토스 소스다.

기존 공개 게임은 GitHub Pages의 `parckchangyu/Corium`에서 제공한다. 2026년 12월 4일 공개 URL에서 받은 `index.html`과 `js/core.js`의 SHA-256은 아래 커밋의 파일과 각각 일치했다. 공개 게임을 다시 조회할 때는 커밋과 파일 해시를 함께 확인한다. [PUBLIC 게임](https://parckchangyu.github.io/Corium/) · [확인한 소스](https://github.com/parckchangyu/Corium/tree/2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda)

| 식별 대상 | 확인한 값 |
| --- | --- |
| 소스 | `main@2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda` |
| 빌드 | `git-2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda` |
| 전투 엔진 | `legacy-core-8d1f24acd176` |
| 밸런스 데이터 | `legacy-units-0731d7b4f7cf` |
| HTML SHA-256 | `010b22ca06988639572a9eaae24d933dd61425d8f8052a3678dfda962a17b56c` |
| 전투 JS SHA-256 | `8d1f24acd176a39ed22e979b382808fef38d372364aebe1eab5bf1cadfd1c4f1` |
| 원문 unitDefs JSON SHA-256 | `39c20597e8fcc235efa10d8d4f55ab54cbdc3602deb5300c43b31fbab2ada36a` |
| 정규화한 unitDefs SHA-256 | `0731d7b4f7cffd3b3ff498852b0ae5c25ce81e34dca640c9c5dbb2df0ca2cbc3` |

엔진·밸런스 식별자는 이번 감사에서 부여했다. HTML 주석은 v0.19.42, 페이지 제목은 v0.20.0, 최신 변경 기록은 v0.20.1이다. v0.20.1 변경 기록은 메인 메뉴 개편을 명시한다. [HTML](https://github.com/parckchangyu/Corium/blob/2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda/index.html) · [변경 기록](https://github.com/parckchangyu/Corium/blob/2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda/CHANGELOG.md)

## 실제 규칙과 저장 범위

PUBLIC의 `index.html`이 `js/core.js`를 읽는다. 인간 1명과 로컬 AI 3명이 15×15 육각 좌표 전장에서 각자 코리움 5로 시작한다. 각 진영은 최대 30기를 생산한다. 명령을 마치면 이동, 전투, 지원, 채굴, 수입 순서로 처리한다. 본부가 파괴된 진영은 탈락하고, 최후 생존 또는 코리움 200 선점으로 승리한다. 이 다자전의 승률을 테리토스 1대1 실험에 합산하면 표본이 다른 게임을 나타내게 된다. [PUBLIC 전투 소스](https://github.com/parckchangyu/Corium/blob/2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda/js/core.js#L1014)

계정 키 `corium_account_v019_codex60`에 크레딧, 해금 분대, 파편과 레벨이 브라우저 로컬로 저장된다. 출격 능력치는 플레이어의 강화 수치에 따라 달라질 수 있다. 참조 자료의 능력치는 레벨 보정을 적용하기 전의 원본 선언값이다. 로컬 `corium_admin_mode_v1`과 브라우저에서 처리하는 관리자 화면은 인증된 BETA 사용자 세션과 별개다. 해당 커밋의 파일 목록과 실행 코드를 검사한 범위에서 초대형 온라인 1대1, 원격 전투 서버, 호스팅 계층의 관리자 인증 구현은 확인되지 않았다. [저장 로직](https://github.com/parckchangyu/Corium/blob/2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda/js/core.js#L53) · [출격 처리](https://github.com/parckchangyu/Corium/blob/2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda/js/core.js#L839)

## LAB 복제 판정

PUBLIC에는 세 세력의 분대가 각 20종, 테리토스에는 세 세력의 엘리트가 각 20명이다. 두 카탈로그를 전수 대조한 결과 같은 원본 ID와 같은 전체 이름은 각각 0개였다. PUBLIC의 `UF-101 Vanguard Squad`는 방패를 운용하는 5인 분대이고, 테리토스의 `U01 조너선 머서`는 고유 액티브·패시브가 있는 엘리트 개인이다. 배열 순서나 세력, 역할이 비슷하다는 이유로 둘 사이의 스탯을 복제할 근거가 없다. [감사 자료와 전체 미매핑 ID](../tools/lab/public-baseline.json) · [테리토스 엘리트 원본](../dist/territos/captains.js)

| 비교 항목 | 기존 PUBLIC 기본값 | 테리토스 BETA 기본값 |
| --- | --- | --- |
| HP | 70–335 | 480–1,155 |
| 공격 | 0–160 | 90–198 |
| 방어 | 6–45. 피해에 `100 / (100 + def)` 적용 | 0.12–0.42. 피해에 `1 - defense` 적용 |
| 속도 | 2–6 | 62–130 |
| 사거리 | 0–6 | 1–3 |
| 이동 | 2–4 | 2–3 |
| 출격 비용 | 2–30 | 250–350 |
| 전장 / 코리움 목표 | 15×15 / 200 | 8×8 / 5,000 |

현재 PUBLIC→LAB 매핑 목록은 비어 있다. 모바일 BETA에서 새 전투 계보를 확인하고 관리자가 그 버전을 공개 배포한 뒤에는 해당 릴리스의 공통 스키마 스냅샷으로 LAB 기준을 복제할 수 있다. 과거 일반 사용자 게임이나 계정 저장값을 테리토스 버전으로 옮기는 것은 별도의 마이그레이션 결정이다.

## 재검증

프로젝트 루트에서 아래 명령을 실행한다. 첫 번째 인자는 기존 PUBLIC Git 저장소의 로컬 사본 경로다. Python 표준 라이브러리와 Git만 사용한다.

```sh
python3 tools/lab/audit-public.py /path/to/Corium --check --live
```

`--live`는 실제 Pages의 HTML과 전투 JS까지 확인한다. 오프라인에서는 `--check`만 사용한다. 감사 도구는 명시된 커밋에서 Git 객체를 읽고 JSON 선언을 파싱한다. 체크아웃에 포함된 게임 코드는 실행하지 않는다. 데이터 해시는 원문 JSON과 UTF-8 정렬 키·무공백 JSON 두 방식으로 보관한다. 카탈로그의 신원이나 실제 배포본이 달라지면 검증이 실패하므로 새 버전을 별도로 감사한다. [재검증 도구](../tools/lab/audit-public.py)
