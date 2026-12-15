#!/usr/bin/env bash
# Keep the report available even when an interactive client disconnects.
set -euo pipefail
cp tools/lab/four/report/{stats.py,impact.py,check.py,reportdata.py,lab.html,extract.mjs} .
for job in base-train:49428029614 base-valid:49428131961 reach:49428396830 trial-train:49429684246; do
  label="${job%:*}"
  run="${job#*:}"
  for attempt in 1 2 3; do
    if gh run download "$run" --repo "$GITHUB_REPOSITORY" --name "$label" --dir "$label"; then break; fi
    sleep 15
  done
  test -s "$label/$label.json"
done
mkdir -p trial-valid "$RUNNER_TEMP/review"
cp "$RUNNER_TEMP/report/trial-valid.json"* trial-valid/
cp -R trial final
node extract.mjs live
node extract.mjs final
python3 - <<'PY'
import json,os
json.dump({'base-train':49428029614,'base-valid':49428131961,'reach':49428396830,'trial-train':49429684246,'trial-valid':int(os.environ.get('VERIFIED_TRIAL_RUN',os.environ['GITHUB_RUN_ID'])),'qa':49435697220,'qa423':49433609978},open('ids.json','w'))
PY
python3 check.py base-train trial-train base-valid trial-valid
python3 impact.py
python3 reportdata.py "$RUNNER_TEMP/review/CORIUM-1424-Lab.html"
python3 - <<'PY' >> "$GITHUB_STEP_SUMMARY"
from stats import *
print('## 1.424 밸런스 연구소 100만 판 · 1.423 기준 전투 일치 확인')
for mode,title in [('standard','일반전'),('trio','3기 선출격전')]:
 print('\n###',title,'\n')
 print('|세력|기존|최종 후보|\n|---|---:|---:|')
 for key,label in zip(fs,names):
  r=[rate(read(path(k))['groups'][mode]['factions'][key]) for k in ('base-valid','trial-valid')]
  print('|%s|%.2f%%|%.2f%%|'%(label,*r))
print('\n1.423 기본 수치에서 한 유닛의 조건만 바꾼 대조 실험 12만 판을 포함합니다.\n')
print('|한 칸 차이|승률 차이|95% 근사 오차폭|\n|---|---:|---:|')
for k,v in [('move-high','이동 4·5칸'),('range3','사거리 3 대 2'),('straight','3직선 대 2직선'),('range4','사거리 4 대 3'),('interaction-both','이동·사거리 상호작용')]:
 row=read('effects.json')[k]
 print('|%s|%+.2f%%p|±%.2f%%p|'%(v,row[1],row[-1]))
PY
