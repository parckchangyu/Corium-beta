# CORIUM · 적철 채석장 V09 · 진입 연출

브랜치에서 사용하는 원본은 Blender 4.3.2용 생성 스크립트와 원화다. 게임 배포 경로는 변경하지 않는다. 지역 2의 첫 번째 스테이지를 기준으로 정투영 각도 하나를 검수한다. 스테이지 6~10의 배치 자료는 V09 작업 시점(7bfcfea)의 자료이므로 병합 전 최신 광산 좌표와 다시 대조한다.

## 재현

이 문서가 있는 폴더에서 실행한다. Python 3, NumPy, Pillow, SciPy, Blender, ImageMagick과 Node가 필요하다.

```sh
python source/tiles.py
SAVE=1 STAGE=1 blender -b --factory-startup --python-exit-code 1 -P source/build.py
blender -b Ferric-Quarry.blend --python-exit-code 1 -P launch/render.py
python launch/pack.py
node launch/check.cjs ../../../dist/territos/v16/world.js
```

check.cjs에는 저장소의 dist/territos/v16/world.js 경로를 전달한다. 미리 생성한 레이어로 확인할 때는 pack.py 대신 아래 명령을 사용한다.

```sh
python launch/pack.py --cached
```

생성된 launch/CORIUM-Quarry-Launch.html을 연다. 선택 사항으로 @napi-rs/canvas와 FFmpeg가 있으면 다음 명령으로 영상을 만든다.

```sh
node launch/record.cjs | ffmpeg -f rawvideo -pixel_format rgba -video_size 1280x720 -framerate 30 -i - -c:v libx264 -crf 16 -pix_fmt yuv420p launch.mp4
```

## 카메라와 병합

기준 커밋 261efa8569108cea1dc16d2ddb29fb6e88b3957a. camera.js는 독립 검수 화면 전용이다. world.js의 camera, presentationZoom, presentationCenter 및 feedback.js의 launch 시간을 사용한다. 0.55초 대기 후 2.35초에 1.42배, 화면 중심도 같이 이동한다. 모션 감소 시 바로 전투 시점으로 간다. 검수 캔버스는 1280×720, DPR 1이다. check.cjs는 실게임 envFor의 plane을 호출해 20개 스테이지와 6개 화면 크기, 시점 5곳에서 격자점을 대조한다. 지형 높이와 캐릭터, 실제 플레이 성능은 이 검증에 포함되지 않는다.

병합 시 공용 setCamera와 e.plane(3.5,3.5), 42×√2×e.scale을 유지한다. 지역의 외곽 크기에 맞춰 자동으로 카메라를 조절하지 않는다. 정투영 카메라에서는 회전이 고정된 동안 레이어를 같은 비율로 확대할 수 있다. mesa.webp는 검수용 광산이 들어간 고정 방향 이미지다. 전투용 지형은 Blender 원본에서 06 컬렉션을 제외해 별도로 베이크하고, 광산과 회전은 엔진에서 관리한다. 두 이미지 자체를 실시간 전투 지형으로 사용하지 않는다.

wind.js의 valleyWind는 산맥과 전장 사이, cliffDust는 화면 하단 외곽에서만 그린다. 좌표 원점은 전장 중앙이고 거리는 타일 단위다. 전투 구현에서는 월드 기준으로 깊이를 검사하고 캐리어와 전투 유닛보다 먼저 렌더한다. 움직임 감소 옵션을 존중한다. 원본에서 입자 애니메이션은 JS로 실행한다.
