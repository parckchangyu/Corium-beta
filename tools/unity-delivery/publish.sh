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

# Keep the launch URL (and Unity's browser storage path) stable. Qualify all
# six asset URLs, including the base Unity appends each model filename to.
python3 - "$SITE" "$release" <<'PY'
from pathlib import Path
import shutil
import sys

site, version = Path(sys.argv[1]), sys.argv[2]
target = Path("unity-beta")
assets = target / version
for path in site.rglob("*"):
    if path.is_symlink() or path.name.startswith(".") or not (path.is_file() or path.is_dir()):
        raise SystemExit("Unexpected entry in staged player")
page = (site / "index.html").read_text(encoding="utf-8-sig")
references = ["CoriumGame.js", "StreamingAssets"]
for suffix in (".loader.js", ".framework.js", ".data", ".wasm"):
    item, = (site / "Build").glob("*" + suffix)
    references.append("Build/" + item.name)
for ref in references:
    if not (site / ref).exists() or page.count(ref) != 1:
        raise SystemExit("Unexpected Unity asset reference: " + ref)
    page = page.replace(ref, version + "/" + ref)
if len(list((site / "StreamingAssets/Corium").glob("*.glb"))) != 168:
    raise SystemExit("Missing Unity models")
if target.exists():
    shutil.rmtree(target)
assets.mkdir(parents=True)
for folder in ("Build", "StreamingAssets"):
    shutil.copytree(site / folder, assets / folder)
shutil.copyfile(site / "CoriumGame.js", assets / "CoriumGame.js")
(target / "index.html").write_text(page, encoding="utf-8")
PY
jq -n --arg source "$SOURCE_SHA" --argjson run "$RUN" --arg editor "$EDITOR" \
    '{version:"2.000", $source, $run, $editor}' > unity-beta/revision.json

bash "$here/pack.sh"
version=$(jq -er .version release.json)
git add -A
if ! git diff --cached --quiet; then
    git -c user.name='CORIUM BETA' -c user.email='corium-dev@users.noreply.github.com' \
        commit -q -m "CORIUM $version · Unity and friends from $SOURCE_SHA (run $RUN)"
fi

# Never push an obsolete build. A concurrent gh-pages update must reject
# the ordinary fast-forward push, preserving all other site entries.
head_sha=$(gh api "repos/$repo/git/ref/heads/unity-v2000" --jq '.object.sha')
[[ $head_sha == "$SOURCE_SHA" ]] || die "unity-v2000 moved to $head_sha"
git push origin HEAD:gh-pages
gh api --method POST "repos/$repo/pages/builds" --silent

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
