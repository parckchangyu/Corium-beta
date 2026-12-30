#!/usr/bin/env bash
# Run after extract.py and browser QA, using a separate gh-pages checkout.
set -euo pipefail

die() { printf 'Unity publication stopped: %s\n' "$*" >&2; exit 1; }
here=$(cd "$(dirname "$0")" && pwd)
repo=parckchangyu/Corium-beta
base=https://parckchangyu.github.io/Corium-beta/unity-beta
: "${GH_TOKEN:?}" "${PAGES:?}" "${SITE:?}" "${RUN:?}" "${SOURCE_SHA:?}" "${EDITOR:?}"
[[ ${GITHUB_REPOSITORY:-$repo} == "$repo" ]] || die "Unexpected repository"
[[ $SOURCE_SHA =~ ^[0-9a-f]{40}$ && $RUN =~ ^[1-9][0-9]*$ ]] || die "Invalid source or run"
[[ $EDITOR =~ ^[0-9]+\.[0-9]+\.[0-9]+[a-z][0-9]+$ ]] || die "Invalid editor"
[[ $PAGES == /* && $SITE == /* && -d $PAGES/.git && -s $SITE/index.html ]] || die "Invalid directories"
PAGES=$(realpath -e -- "$PAGES")
SITE=$(realpath -e -- "$SITE")
[[ $PAGES/ != "$SITE/"* && $SITE/ != "$PAGES/"* ]] || die "Overlapping directories"
cd "$PAGES"
[[ $(git rev-parse --show-toplevel) == "$PAGES" && $(git branch --show-current) == gh-pages ]] ||
    die "Expected gh-pages checkout"
[[ -z $(git status --porcelain) ]] || die "Dirty gh-pages checkout"
[[ ! -L unity-beta ]] || die "Linked target"
release="r-$SOURCE_SHA-$RUN"

require_current_source() {
    local head_sha
    head_sha=$(gh api "repos/$repo/git/ref/heads/unity-v2000" --jq '.object.sha')
    [[ $head_sha == "$SOURCE_SHA" ]] || die "unity-v2000 moved to $head_sha"
}

# The publish job checks out gh-pages inside the shared Pages lock. Two
# machines may build different bytes for one immutable source/run URL.
# Keep the first verified player, including its original editor attribution.
require_current_source
[[ $(git rev-parse HEAD) == "$(gh api "repos/$repo/git/ref/heads/gh-pages" --jq '.object.sha')" ]] ||
    die "Stale gh-pages checkout"
[[ ! -L release.json && ! -L unity-beta/revision.json ]] || die "Linked release metadata"
if [[ -e unity-beta/$release || -L unity-beta/$release ]] ||
   jq -e --arg source "$SOURCE_SHA" --argjson run "$RUN" \
       '.source==$source and .run==$run' unity-beta/revision.json >/dev/null; then
    [[ -z $(find unity-beta -type l -print -quit) ]] || die "Linked player file"
    jq -se --arg source "$SOURCE_SHA" --argjson run "$RUN" '
        length==2 and .[0].source==$source and .[0].run==$run and
        (.[1] | .unity==$source and .run==$run and .presentation=="unity-only" and
          .renderer=="unity" and .friend.renderer=="unity" and .engine==.friend.engine)
    ' unity-beta/revision.json release.json >/dev/null || die "Conflicting Unity release metadata"
    stamp=$(jq -er .release release.json)
    grep -Fq 'name="corium-native" content="1"' unity-beta/index.html &&
        grep -Fq "src=\"battle.js?rev=$stamp\"" unity-beta/index.html &&
        [[ -s unity-beta/$release/CoriumGame.js ]] || die "Incomplete Unity release"
    for ext in loader.js framework.js data wasm; do
        files=("unity-beta/$release/Build/"*."$ext")
        [[ ${#files[@]} == 1 && -s ${files[0]} ]] || die "Missing or duplicate Unity $ext file"
        path=${files[0]#unity-beta/}
        grep -Fq -e "'$path'" -e "\"$path\"" unity-beta/index.html || die "Invalid Unity $ext path"
    done
    [[ $(find "unity-beta/$release/StreamingAssets/Corium" -type f -name '*.glb' | wc -l) == 168 ]] ||
        die "Incomplete Unity models"
    version=$(jq -er .version release.json)
    echo "Reusing published Unity $release. Verifying live release and runtime files." |
        tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
else
    bash "$here/stage-player.sh"
    bash "$here/pack.sh"
    version=$(jq -er .version release.json)
    git add -A
    if ! git diff --cached --quiet; then
        git -c user.name='CORIUM BETA' -c user.email='corium-dev@users.noreply.github.com' \
            commit -q -m "CORIUM $version · Unity and friends from $SOURCE_SHA (run $RUN)"
    fi

    # Recheck after packaging. A concurrent Pages update must reject this
    # ordinary fast-forward push, preserving all other site entries.
    require_current_source
    git push origin HEAD:gh-pages
    gh api --method POST "repos/$repo/pages/builds" --silent
fi

bash "$here/confirm.sh"
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
cd unity-beta
for attempt in {1..90}; do
    query="?rev=$SOURCE_SHA&run=$RUN&attempt=$attempt"
    if curl -fsS --max-time 10 "$base/revision.json$query" -o "$scratch/revision" &&
       cmp -s "$scratch/revision" revision.json &&
       curl -fsS --max-time 10 "$base/$query" -o "$scratch/index" &&
       cmp -s "$scratch/index" index.html; then
        # Verify the published bytes for every runtime file, including all
        # models and the uncompressed WASM. Reuse successful downloads.
        if find "$release" -type f -print0 | xargs -0 -n1 -P6 bash -euc '
            file=$3
            local_copy="$2/$file"
            mkdir -p -- "$(dirname "$local_copy")"
            cmp -s "$file" "$local_copy" && exit 0
            curl -fsS --max-time 90 "$1/$file" -o "$local_copy"
            cmp "$file" "$local_copy"
        ' verify "$base" "$scratch"; then
            printf 'Verified CORIUM Unity %s at %s/ (run %s, source %s)\n' "$version" "$base" "$RUN" "$SOURCE_SHA" |
                tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
            exit 0
        fi
    fi
    sleep 5
done
gh api "repos/$repo/pages/builds/latest" --jq '{status,commit,error}' || true
die "Live Unity player did not match the staged build"
