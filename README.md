# CORIUM v1.230 · 테리토스 원정

[시즌 1 전장 20개 · 캐리어 격침 · 엘리트 기지 보호](docs/SEASON_MAPS.md)

개발 기준은 GitHub `parckchangyu/Corium-beta`의 `main`이다. BETA 자동 배포와 장비 이전은 [독립 BETA 운영](docs/BETA_HOSTING.md)을 따른다.

[BETA 플레이](https://parckchangyu.github.io/Corium-beta/) · [PUBLIC 플레이](https://parckchangyu.github.io/Corium/) · [배포와 연구소 운영](docs/BETA_HOSTING.md)


가로 전용 싱글플레이 전술 게임이다. 테리토스의 코리움 광맥을 둘러싸고 연합군, 블랙코멧, 아스트라의 부양 캐리어와 엘리트가 교전한다. 기존 GitHub 초기 프로토타입은 개발 기준에서 폐기했다. 이 저장소의 게임 코드와 60명 엘리트 데이터가 현재 빌드의 기준이다.

## 관리자 시작

Node.js 24 이상을 설치한 PC에서 이 폴더를 열고 실행한다.

```sh
npm test
npm run lab
```

브라우저에서 <http://127.0.0.1:3100/lab/>에 접속한다. 첫 실행 때 서버가 출력한 경로의 비밀번호를 사용한다. 운영실의 **BETA 플레이**로 출격한다. 서버 설정과 PC 이전은 [운영 가이드](docs/OPERATIONS.md)를 참고한다.

| 문서 | 내용 |
| --- | --- |
| [엘리트 야전 교범](docs/research/elite-v100/roster.md) | 60기 운용·약점·실제 패시브와 출격 비용 |
| [밸런스 검증](docs/ELITE_V100.md) | 기준 경기, 재조정 및 독립 평가 |
| [시작 안내](START_HERE.md) | 출격, 편성, 세력 토큰, 저장 데이터 |
| [운영 가이드](docs/OPERATIONS.md) | 관리자 로그인, 시뮬레이션, 편집, 백업, 배포 |
| [개발 현황](docs/STATUS.md) | 단계별 검증 기록과 실제 기기 확인 항목 |
| [제작 가이드](docs/PRODUCTION.md) | 아트, UI, 모션, 에셋 출처, 최적화 |
| [사운드 제작](docs/sound-production.md) | Artlist, CC0 에셋, 믹싱과 실재생 테스트 |
| [공개 배포](docs/PUBLIC_RELEASE.md) | 기존 GitHub 주소에서 승인 빌드 공개 및 복원 |

게임의 브라우저 진입점은 `dist/index.html`이다. 관리자가 운영하는 BETA와 LAB은 `tools/lab/server.mjs`를 통해 연다. `npm` 패키지 설치 없이 내장 모듈로 실행된다.
