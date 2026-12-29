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
node "$here/assemble.mjs" "$PAGES" "$scratch"
node --test "$here/remote.test.mjs"
jq -e '.version=="2.000" and .friend.renderer=="unity" and .engine==.friend.engine' "$PAGES/release.json" >/dev/null
# No game-auth tokens are used to validate this release.
CORIUM_FRIENDS_DEPLOY_HOOK="$hook" bash "$here/friend-gate.sh" "$PAGES"
