# CORIUM 3D 엘리트 제작 표준 — Artlist miniature v1

2026-12-08 사용자 결정. 신규 3D 엘리트 제작에서 과거 bpy/MPFB2/도형 조립 인체·갑옷 모델링을 폐기한다. 기존 자산은 호환성과 롤백에만 사용한다.

## 아트 방향
- 3.5등신 heroic chibi 미니어처 워게임 피규어: 성숙한 얼굴, 큰 머리, 넓고 두툼한 베벨 장갑, 짧고 강한 팔다리, hand-painted PBR 및 무광 금속. 머리 높이는 뿔과 장식 제외.
- 연합국: 다크 네이비/건메탈, 시안 #59CCE9. 블랙코멧: 비대칭 고철/구리/붉은 천, #E97E70. 아스트라: 수피/목질/녹색 수액, #A4E69D. 공통 비율만 통일하고 세력 고유 재질은 보존.
- 현재 60개 ID/이름/역할/스킬은 최신 roster 기준. `source-assets/three/unit-art-v1313.json` 및 `design/CORIUM_design_data_v03.json`의 개별 장비와 아트 설정을 참조. 기존 초상과 토큰은 그대로 유지.

## 2단계 외부 생성 (한 명씩)
1. AI 작업자는 Artlist에 직접 기존 포트레이트, 승인된 3.5등신 방패병 스타일 이미지(확보된 경우), 개별 장비와 팔레트를 사용해 전신 이미지를 요청한다. 스타일 이미지가 없으면 명시적 3.5등신 텍스트 기준으로 후보 생성하고 그 사실을 기록한다. 검정 #000000 배경, 단일 정면 3/4 전신, 양발과 모든 장비, 중립 전투 준비 자세. 받침대·바닥·그림자·콜라주·글자 금지. 도트화하지 않는다. 검수한 전신 이미지 한 장을 고정한다.
2. 같은 이미지를 Artlist Tripo H3.1 Image-to-3D에 직접 전달한다. Low/Medium 중 텍스처 포함 프리셋 사용, 기본 Medium. 생성 결과가 unavailable이면 자동 재결제/재생성하지 않는다. 생성 ID와 비용을 기록한다. 사용자가 매번 프롬프트를 옮기거나 생성 도구를 조작하게 하지 않는다.

## 파일과 후처리
- 승인 원본과 수정본의 해시·제작 도구·권리·승인 기록을 분리한다. 원본 참고 이미지 `design/references/elite-fullbody/<ID>.png`, 통합 후보 `source-assets/three/elites/<ID>.glb`. 공개 저장소에는 이용/배포 권리가 확인된 파일만 넣는다. 임시 서명 URL/토큰을 커밋하지 않는다.
- bpy는 기존 GLB 원점·정렬·스케일·폴리곤/텍스처 경량화 및 기존 메시의 리깅/모션 후처리 전용. 인체·갑옷 신규 모델링이나 조형 재설계 금지. glTF 좌표 Y-up, +Z 전방, 발 원점. 정적 모델은 검수용만; 전투 모델에는 실제 스킨과 아래 공통 13클립 필요.
- 새 GLB는 빌드 인벤토리가 찾지만, 승인 목록에 넣기 전에는 플레이어에 복사하지 않는다. `source-assets/three/elites/approvals.json`의 승인 항목: id, sourceSha256(불변 원본), sha256(리깅 결과), provider=Artlist, model=Tripo H3.1, quality=low/medium, style=miniature-3.5, reference=design/references/elite-fullbody/<ID>.png, referenceSha256, rights=confirmed, approvedBy=owner, approvedAt(ISO date), height(월드 단위, 실제 GLB 높이), headBone(정확한 노드 이름). 파일과 참조 SHA-256 일치, 13 클립과 스킨, 내부 이미지/버퍼 검증이 필요하다. 사용자의 외형/전투 적용 승인 없는 항목은 추가하지 않는다.
- Three.js ID별 승인 GLB 로더는 지연 로드, URL+해시 캐시, 독립 스켈레톤 복제, 기존 전투 이벤트만 사용한다. 승인 모델에 오류가 생기면 기존 모델을 유지하고 상태에 오류를 표시한다. 1.314 머서 및 기존 59개 모델은 개별 교체까지 보존. 런타임에서 Artlist API 호출 금지.
- PBR roughness scalar .65~.75(기본 .70), 기존 baseColor/UV/roughness map 보존, 과도한 금속성 억제, NearestFilter. 이미 구워진 unlit은 강제 PBR 변환 금지. 기존 rim directional light 사용, 새 모델에 가벼운 접촉 그림자. 8x8 지형, 전투 로직, 캐리어, 트루퍼, 초상/토큰/저장 변경 금지.
- 실제 GLB 8방향 및 56px 도트, 발 접지/무기 결합, 복수 인스턴스, 실제 전장 및 스킬 도감, 로드/해제/성능을 QA. 미승인 후보로 main을 변경하거나 배포하지 않는다. 실제 iPhone 결과는 브라우저 테스트와 구분한다.

## 자동 프롬프트
`node tools/art/generate-artlist-prompts.mjs U01` 또는 `--all` (60명 JSON, 비용 없음).
첫 대상 U01 머서, 이후 B08 성깔/A01 아르바녹. 세 유닛 프롬프트는 `design/prompts/artlist-elites/`에 보관. 이전 Blender 모델링 실험 브랜치는 삭제 대신 보존하고 사용 중단.

## 신규 모션 제작 표준 (2026-12-08 확장)
- 신규 Artlist 엘리트의 후보 GLB는 공통 13 클립 `idle`, `walk`, `attack`, `guard`, `hit`, `dodge`, `critical`, `heal`, `death`, `deploy`, `retreat`, `cast`, `skill`을 제작한다. 병과·무기·스킬별 고유 모션은 이후 추가한다. 기존 v1.314의 6 클립은 구형 호환 규격이며 13 클립 인게임 연결 완료를 뜻하지 않는다.
- U01 업로드 원본은 `source-assets/three/elites/U01.glb`에서 절대 덮어쓰지 않는다. `tools/art/elite-intake/rig-u01.py`로 별도 후보 GLB를 생성하며 삼각형, UV, 3개 원본 텍스처와 원본 바이너리를 보존하고 +X 정면을 +Z로 보정한다. 15개 관절과 장비 웨이트는 U01의 실제 형상에 맞춘 초기 리깅이며 다른 유닛에 그대로 복제하지 않는다.
- `.github/workflows/elite-rig-review.yml`은 실제 GLB 13종 움직임·원본 대기 형태·독립 스켈레톤·지면 접촉·변형을 검수하고 결과물을 제공한다. 외형 승인 및 실제 13종 이벤트 연결, 캐릭터별 모션 검수, 모바일 성능 확인을 마치기 전에는 승인 목록/main/배포를 변경하지 않는다. 기존 원본은 `elites/<ID>.glb`, 승인 후보는 `elites/rigged/<ID>.glb`로 분리하며 schema 2 승인 목록은 원본/리깅/레퍼런스 각각의 SHA-256을 검증한다.

## U01 기존 사용자 제공 GLB의 BETA 승인 (2026-12-08)
- 사용자가 통합 QA 성공 보고 후 직접 BETA 배포를 지시했다. 최초 생성 입력 PNG와 정확한 프리셋은 미확보이므로 U01에 한하여 원본 GLB 해시를 외형 기준으로 하고 `owner-supplied-glb`, `quality: unverified`, `owner-authorized-beta`로 기록한다. Artlist의 [AI 출력 권리 안내](https://help.artlist.io/hc/en-us/articles/29490991524253-Understanding-Artlist-s-license) 확인; 사용자 직접 생성·제공 자료와 승인에 근거하며 원본 입력의 개별 권리 확인을 대신하지 않는다. 다른 유닛의 PNG/프리셋 요건에는 영향 없음. PUBLIC 승격 권한이 아님.
- 원본과 정확히 재현된 리깅 후보를 분리하고 빌드에서 승인된 SHA-256을 강제한다. 기존 6클립 모델/나머지 유닛/초상·토큰/게임판정 유지. 검수 성공 run 48009370831; 실기기 iPhone은 사용자 BETA 테스트 항목으로 남김. 배포 성공은 Pages HTTPS 파일 일치 확인 뒤 기록한다.

## v1.316 BETA — U02–U07
- Owner directed BETA integration after all six field reviews passed (48017956590); 2nd-pass WebGL rig evidence 48016427000. Exact source and rig SHA-256 pairs pinned in registry and approvals. No new Artlist generation or credit spend. Original 2D files/preset/individual generation rights evidence are not recovered; owner-authorized BETA scope only, no independently confirmed rights or PUBLIC promotion. Physical iPhone QA pending.
- Canonical Three.js release label v1.316 (legacy engine baseline and source package 1.241 unchanged). Rebuild exact rigged GLBs, retain original UV/maps and fallback. Six separate release player 13-motion checks gate Pages publish. Existing roster, portraits, tokens, terrain, profiles and battle rules unchanged.

## v1.317 BETA — wave 2 and deployment direction
- Original U01 retired to `source-assets/three/archive/elites/U01-v1316.glb`; redesigned U01 becomes the canonical `elites/U01.glb` without changing stable gameplay ID. U08–U12 newly added. The reviewed source and rig hashes are pinned, with source-image/preset/independent rights evidence pending, BETA scope only. Rig review 48033956988, field QA 48036002919. No extra Artlist spend. Physical iPhone QA pending.
- Renderer locks spawn yaw to the actual carrier world anchor-to-berth vector, preserves it across touchdown and queued commands, and releases it on executed movement/attack. All four random opposing dock pairings and both sides are tested; 96 deployments of U01–U12, 768 frame samples. The release build must pass the facing and motion QA jobs before Pages publication. No changes to random site selection, rules, deck/profile IDs, portraits or tokens.

## v1.318 BETA — complete Union, model-matched identity, dropship
- U13–U20 source and rig hashes pinned; all 20 Union models now have 15 joints and 13 common motion clips, per-weapon and per-role adaptations. Verified candidate rig run 48040085501 and field/facing run 48041506384. Original input PNGs/presets and independent rights evidence remain unrecovered; owner authorizes BETA only. Actual iPhone QA pending.
- The dossier uses the real approved field GLB (legacy fallback for unconverted factions), with independent orbit camera, drag, 360-degree controls and automatic rotation. Actual GLB busts generate matching 256px portraits and 448px token reliefs, preserving faction backs and non-Union identity art. Candidate menu QA 48043354584.
- Union carrier source GLB 315f1816f239cadd23ed7f4fc12c10426d571f4b3f27566d1924e1f99232e4b0 (18,066 triangles, three maps). Source +X front normalized to +Z by rigid rotation and uniform scale. Static fused mesh preserved. Procedural rigid flight/departure/bank/brake/settle, pooled thruster and assault-drop visuals. Original BETA carrier and other factions retained as fallbacks; actual hull controls clearance and hitbox. Carrier candidate QA 48044512726 (96 movement samples, eight real deployments). No game rules, site randomization, save keys or logical travel timing changed. Final packaged QA gates Pages publish.
