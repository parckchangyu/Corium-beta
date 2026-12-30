#!/usr/bin/env bash
set -euo pipefail
: "${PAGES:?}"
cd "$PAGES"
site=https://parckchangyu.github.io/Corium-beta
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
stamp=$(jq -er .release release.json)
[[ $stamp =~ ^[0-9a-f]{18}$ ]]
art=$(jq -er .art release.json)
[[ $art =~ ^art-[0-9a-f]{12}$ ]]
matches() {
    curl -fsS --max-time 20 -H 'Cache-Control: no-cache' "$site/$1?release=$stamp&check=$pass" -o "$scratch/live" &&
      cmp -s "$2" "$scratch/live"
}
for pass in {1..80}; do
    if matches release.json release.json && matches '' index.html; then
        ready=true
        for f in command.html online.js territos/v17/sound.js terrain-{coast,quarry,grove,core}.webp territos/battle-v15.js territos/v17/stage-renderer.js territos/v17/combat-art.js territos/v16/stage-view.js territos/v17/tactics.js territos/v17/skill-book.js territos/v17/skill-demo.js territos/v17/season.js territos/factions/actives.js territos/factions/abilities.js territos/v17/expedition.js assets/three/stage-action.js assets/three/stage-walk.js assets/three/stage-life.js assets/three/stage-objects.js assets/three/stage-deployment.js assets/three/stage-loader.js assets/three/stage-weather.js beta-portal.js campaign-study.js beta-build.json three-build.json assets/identity/beta/manifest.webmanifest unity-beta/index.html unity-beta/battle.js unity-beta/revision.json unity-beta/"$art"/Corium/{U01,B01,A01,M01,union-mining-1,black_comet-fire-2,astra-rush-3,monarch-support-1}.glb; do
            if ! matches "$f" "$f"; then ready=false; break; fi
        done
        if [[ "$ready" == true ]] &&
           curl -fsS --max-time 18 -H 'Cache-Control: no-cache' -D "$scratch/headers" -o "$scratch/health" https://corium-friends.onrender.com/healthz &&
           jq -e '.ok and .game=="corium" and .protocol==1' "$scratch/health" >/dev/null &&
           [[ "$(awk 'tolower($1)=="x-corium-engine:" {gsub("\r","",$2);print $2}' "$scratch/headers")" == "$(jq -er .engine release.json)" ]]; then
            echo "Verified $site/ · $(jq -r .version release.json) · $stamp · Unity and friends" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
            exit 0
        fi
    fi
    sleep 5
done
echo "Published release or friend engine did not match $stamp" >&2
exit 1
