#!/usr/bin/env bash
# Rebuild reports from the five result directories without playing any extra matches.
set -euo pipefail
scripts="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$scripts/../../../.." && pwd)"
dir="$(cd "${1:?pass an extracted result directory}" && pwd)"
dest="${2:-$dir/review}"
mkdir -p "$dest"
dest="$(cd "$dest" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
for k in base-train trial-train base-valid trial-valid reach; do ln -s "$dir/$k" "$k"; done
cp "$dir/ids.json" .
cp "$scripts"/{stats.py,impact.py,verify-exp.py,check.py,reportdata.py,lab.html,reportpdf.py,print.css,qa.py} .
mkdir live
git -C "$root" archive a227f59c1156d55d23dbf27ce9043b1ecaca36c1 index.html beta-build.json territos/captains.js territos/factions territos/battle-v15.js territos/v17/{season,environment,combat-art,tactics,skill-catalog}.js | tar -xf - -C live
node "$root/tools/lab/four/snapshot.mjs" live final
node "$root/tools/lab/four/rules.test.mjs" live final
node "$scripts/extract.mjs" live
node "$scripts/extract.mjs" final
python3 check.py base-train trial-train base-valid trial-valid
python3 verify-exp.py
python3 impact.py
python3 reportdata.py "$dest/CORIUM-1424-Lab.html"
if [[ "${LAB_PRINT:-0}" == 1 ]]; then
  python3 qa.py "$dest/CORIUM-1424-Lab.html"
  LAB_PDF="$dest/CORIUM-1424-Report.pdf" python3 reportpdf.py
fi
