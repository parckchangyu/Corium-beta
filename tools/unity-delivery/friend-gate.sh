#!/usr/bin/env bash
# Run on the main release job after rsync and before committing gh-pages.
# The Pages checkout supplies GitHub authentication. Never pass the optional
# service-specific Render hook to git, npm, Node, logs or process arguments.
set +x
set -euo pipefail
hook=${CORIUM_FRIENDS_DEPLOY_HOOK:-}
unset CORIUM_FRIENDS_DEPLOY_HOOK GH_TOKEN GITHUB_TOKEN
die() { printf 'Friendly release stopped: %s\n' "$*" >&2; exit 1; }
repo=parckchangyu/Corium-beta
ref=refs/heads/server/friends-1620
directory=tools/lab/beta/friends
worker=$directory/campaign-study.js
url=https://corium-friends.onrender.com/healthz
[[ $# == 1 && -d "$1/.git" ]] || die "Expected a gh-pages checkout"
[[ ${GITHUB_REPOSITORY:-} == "$repo" && ${GITHUB_REF:-} == refs/heads/main ]] ||
    die "Expected the CORIUM BETA main release job"
cd -- "$1"
[[ $(git rev-parse --show-toplevel) == "$PWD" && $(git branch --show-current) == gh-pages ]] ||
    die "Unexpected checkout or Pages branch"
check_remote() {
    local remote
    for remote in "$(git remote get-url --all origin)" "$(git remote get-url --push --all origin)"; do
        [[ $remote == "https://github.com/$repo" || $remote == "https://github.com/$repo.git" ]] ||
            die "Unexpected origin"
    done
}
check_remote
staged=$PWD/campaign-study.js
[[ -s $staged && -f $staged && ! -L $staged ]] || die "Missing regular staged battle worker"
digest=$(sha256sum < "$staged" | cut -d' ' -f1)
scratch=$(mktemp -d)
tree=$scratch/friends
cleanup() {
    if [[ -d $tree ]]; then git worktree remove --force "$tree" >/dev/null || true; fi
    rm -rf -- "$scratch"
}
trap cleanup EXIT

git fetch --quiet --no-tags --depth=1 origin "$ref"
head=$(git rev-parse --verify 'FETCH_HEAD^{commit}')
assert_head() {
    check_remote
    [[ $(git ls-remote --exit-code --refs origin "$ref") == "$head"$'\t'"$ref" ]] ||
        die "Server branch moved or became unavailable. Retry with the new head."
    [[ $(sha256sum < "$staged" | cut -d' ' -f1) == "$digest" ]] ||
        die "Staged battle worker changed"
}
[[ $(git ls-tree "$head" -- "$worker") == '100644 blob '* ]] || die "Unexpected server worker"
git cat-file blob "$head:$worker" > "$scratch/previous"

# The server matches /healthz literally. Use a GET without a query string,
# require HTTP 200 and accept just one digest from the final response.
health() {
    local status value
    status=$(curl --disable --silent --proto '=https' --connect-timeout 6 --max-time 12 \
        -H 'Cache-Control: no-cache' -D "$scratch/headers" -o /dev/null -w '%{http_code}' "$url") || return 1
    [[ $status == 200 ]] || return 1
    value=$(awk '
        /^HTTP\// {n=0; value=""}
        tolower($1)=="x-corium-engine:" {n++; value=$2; sub(/\r$/,"",value); if(NF!=2)n=2}
        END {if(n==1)print value}
    ' "$scratch/headers") || return 1
    [[ $value =~ ^[0-9a-f]{64}$ ]] || return 1
    printf '%s' "$value"
}
verified() {
    assert_head
    printf 'Verified live CORIUM friendly worker %s at %s\n' "$digest" "$head"
    exit 0
}
if cmp -s "$scratch/previous" "$staged" && [[ $(health) == "$digest" ]]; then
    verified
fi

# A detached worktree leaves both the Pages files and their index intact.
git worktree add --quiet --detach "$tree" "$head"
[[ $(realpath -e "$tree/$worker") == "$tree/$worker" ]] || die "Linked worker path"
cat "$staged" > "$tree/$worker"
(
    cd "$tree/$directory"
    npm ci --ignore-scripts --no-fund --no-audit
    CORIUM_PLAYER=. node --test engine.test.mjs view.test.mjs server.test.mjs squads.test.mjs
)
assert_head
cmp -s "$tree/$worker" "$staged" || die "Server tests changed the worker"
if ! cmp -s "$scratch/previous" "$staged"; then
    git -C "$tree" add -- "$worker"
    git -C "$tree" -c user.name='CORIUM BETA' -c user.email='corium-dev@users.noreply.github.com' \
        commit -q -m "Sync tested friendly battle worker $digest" -- "$worker"
    next=$(git -C "$tree" rev-parse HEAD)
    [[ $(git rev-parse "$next^") == "$head" &&
       $(git diff --name-only "$head" "$next") == "$worker" ]] || die "Unexpected changes"
    git cat-file blob "$next:$worker" | cmp -s - "$staged" || die "Committed bytes differ"
    assert_head
    git push --no-follow-tags origin "$next:$ref"
    head=$next
fi

# Allow cold starts and automatic Render deployments first. Never send the
# hook just because a server is asleep, unreachable or missing a header.
stale=0
for attempt in {1..34}; do
    live=$(health) || live=
    if [[ $live == "$digest" ]]; then verified; fi
    if [[ -n $live ]]; then stale=$((stale+1)); fi
    if [[ -n $hook && $attempt -ge 15 && -n $live && $stale -ge 2 ]]; then
        [[ $hook =~ ^https://api\.render\.com/deploy/srv-dcmdk6jl550s738c1fd0\?key=[a-zA-Z0-9_-]+$ ]] ||
            die "Invalid scoped Render hook"
        assert_head
        printf 'Live worker still differs. Requesting the scoped Render deployment once.\n'
        status=$(curl --disable --silent --proto '=https' --connect-timeout 8 --max-time 25 \
            -X POST -o /dev/null -w '%{http_code}' --config - <<<"url = \"$hook\"") || status=
        hook=
        if [[ $status != 2?? ]]; then printf 'Deploy hook unconfirmed. Continuing live verification.\n' >&2; fi
    fi
    if (( attempt < 34 )); then sleep 7; fi
done
die "Live X-Corium-Engine does not match $digest. Check Render Git auto-deploy or its scoped hook."
