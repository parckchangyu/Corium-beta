#!/usr/bin/env bash
# Called inside the beta-github-pages concurrency group by both publishing paths.
set +x
set -euo pipefail
hook=${CORIUM_FRIENDS_DEPLOY_HOOK:-}
unset CORIUM_FRIENDS_DEPLOY_HOOK
: "${PAGES:?}"
here=$(cd "$(dirname "$0")" && pwd)
export PAGES=$(realpath -e "$PAGES")
[[ $(git -C "$PAGES" branch --show-current) == gh-pages && -d $PAGES/.git ]]
[[ $GITHUB_REPOSITORY == parckchangyu/Corium-beta && $GITHUB_REF == refs/heads/main ]]
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
u=$(jq -er .source "$PAGES/unity-beta/revision.json")
[[ "$u" =~ ^[0-9a-f]{40}$ ]]
# Use the converter that belongs to the verified binary, never a newer branch tip.
git -C "$PAGES" fetch -q --depth=1 --no-tags origin "$u"
for f in generate.mjs runtime.js missions.json; do
    git -C "$PAGES" show "$u:tools/unity-v2/$f" > "$scratch/$f"
done
export CORIUM_PLAYER="$PAGES" CORIUM_JS="$scratch/solo.js"
# A fresh campaign sync replaces the working release.json. Read the
# last published number from the branch inside the Pages publish lock.
git -C "$PAGES" show HEAD:release.json > "$scratch/previous.json"
export CORIUM_PREVIOUS_RELEASE="$scratch/previous.json" CORIUM_DELIVERY_SOURCE="$GITHUB_SHA"
node "$here/assemble.mjs" "$PAGES" "$scratch"
node --test "$here"/*.test.mjs
jq -e '(.version|test("^[1-9][0-9]*[.][0-9]{3}$")) and .interface=="account" and .renderer=="unity" and .friend.renderer=="unity" and .engine==.friend.engine' "$PAGES/release.json" >/dev/null
for file in online.js territos/v17/sound.js territos/battle-v15.js territos/v17/stage-renderer.js territos/v17/combat-art.js territos/v16/stage-view.js territos/v17/tactics.js territos/v17/skill-book.js territos/v17/skill-demo.js territos/v17/season.js territos/factions/actives.js territos/factions/abilities.js territos/v17/expedition.js assets/three/stage-action.js assets/three/stage-walk.js assets/three/stage-life.js assets/three/stage-objects.js assets/three/stage-deployment.js assets/three/stage-loader.js assets/three/stage-weather.js; do
    node --check "$PAGES/$file"
done
[[ $(find "$PAGES/territos/v17/tokens/regalia" -name '*.webp' -type f | wc -l) == 504 ]]
grep -Fq 'id="flipToken"' "$PAGES/territos/v17/tactics.js"
grep -Fq 'data-deploy=' "$PAGES/territos/v17/tactics.js"
# No game-auth tokens are used to validate this release.
CORIUM_FRIENDS_DEPLOY_HOOK="$hook" bash "$here/friend-gate.sh" "$PAGES"
