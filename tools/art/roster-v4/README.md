# 시즌 1 5등신 모델 검수

Three.js BETA v1.324에서 분리한 작업이다. 실제 전투 규칙과 저장 형식은 그대로 유지한다. [캐릭터 목록과 제작 기준](../../../design/roster-v4/review.md)을 참고한다.

## 2026-12-13 작업 내역

연합군 U01–U20, 블랙코멧 B01–B20, 아스트라 A01–A18에 맞춰 Artlist Tripo H3.1 원본 58개의 관절 위치와 장비 고정 영역을 기록했다. A19 이오베나, A20 테라비온, 세 세력의 트루퍼는 원본 3D 모델을 입수한 뒤 개별 설정을 추가해야 한다. 배포 승인과 공개 사용 권리는 별도로 확인한다.

로컬 검수에서 각 모델의 15관절, 13개 모션, 포트레이트, 토큰과 8방향 렌더를 확인했다. Chromium 가로 화면에서 세력 간 12개 배치를 검사했고 npm test 439건이 통과했다. iPhone Safari와 홈 화면 설치 검증은 남아 있다. 트루퍼는 대기, 이동, 채굴, 운반 상태를 코드로 테스트했다. 실제 신규 트루퍼와 전원 동시 검증은 63종 수집 후 진행한다.

## 원본과 후보 확인

저장소 루트에서 Python 3, NumPy, SciPy, ImageMagick의 convert, Node.js를 사용한다. 원본의 파일명은 유닛 ID와 같아야 한다. 원본이 바뀌면 SHA-256과 관절 위치를 다시 확인한다. 아래 예시는 저장소와 나란히 originals와 candidate 디렉터리를 둔 경우다.

```sh
python3 tools/art/roster-v4/rig.py ../originals/U01.glb ../candidate/U01.glb
node tools/art/roster-v4/stage-review.mjs --check ../candidate
```

첫 명령은 한 명의 후보 GLB와 동명 JSON을 만든다. 두 번째 명령은 fit.json에 등록한 모든 후보의 해시, 뼈, 텍스처, 클립, 크기와 가중치를 확인한다. 원본 또는 후보가 중복되거나 누락되면 실패한다.

## 63종 수집 후 전체 검수

기존 승인 모델로 생성한 Three.js 빌드를 base-player에 준비한다. 전체 검수는 엘리트 60명과 트루퍼 3종을 모두 요구하고 저장소 밖에 새 디렉터리를 만든다. 렌더링에는 Python용 Playwright, Chromium과 Pillow가 필요하다. 영상 기록에는 ffmpeg도 필요하다.

```sh
node tools/art/roster-v4/stage-review.mjs ../base-player ../candidate ../review-player
python3 tools/art/elite-codex/render-identities.py ../review-player ../identities
python3 tools/art/roster-v4/motion.py ../review-player ../motion --film
```

검수용 플레이어의 reviewOnly 표시를 유지한다. 위 명령은 승인 목록과 BETA를 변경하지 않는다.
