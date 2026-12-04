#!/usr/bin/env bash
# Activate an exact, tested commit on the dedicated BETA runner.
set -euo pipefail
umask 077
sha=${1:?Pass the tested Git commit}
archive=${2:?Pass the archive produced from that commit}
[[ $sha =~ ^[0-9a-f]{40}$ ]]
root=${CORIUM_DEPLOY_DIR:-"$HOME/corium-beta"}
mkdir -p "$root/releases" "$root/data"
exec 9>"$root/deploy.lock"
flock -x 9
expected=$(git rev-parse HEAD)
[[ $sha == "$expected" ]]
temp=$(mktemp -d "$root/releases/.install-XXXXXX")
trap 'rm -rf -- "$temp"' EXIT
git archive --format=tar.gz --output="$temp/expected.tgz" "$sha"
cmp -- "$archive" "$temp/expected.tgz"
mkdir "$temp/app"
tar -xzf "$archive" -C "$temp/app"
printf '%s\n' "$sha" > "$temp/app/infra-revision"
if [[ ! -d "$root/releases/$sha" ]]; then mv "$temp/app" "$root/releases/$sha"; fi
previous=$(readlink "$root/current" || true)
switch_to() {
  ln -s "$1" "$temp/next"
  mv -Tf "$temp/next" "$root/current"
}
port=${PORT:-3100}
health() {
  local body
  for _ in {1..30}; do
    if body=$(curl --noproxy '*' -fsS --max-time 2 "http://127.0.0.1:$port/healthz" 2>/dev/null) &&
      python3 -c 'import json,sys; d=json.load(sys.stdin); sys.exit(0 if d.get("ok") and d.get("revision")==sys.argv[1] else 1)' "$1" <<< "$body"; then return 0; fi
    sleep 1
  done
  return 1
}
# The kit is served from durable storage. Replace it only after a successful startup.
kit=$(python3 "$root/releases/$sha/tools/lab/kit.py" "$temp/studio.zip")
kitname=$(python3 -c 'import json,sys; print("CORIUM-v"+".".join(json.load(open(sys.argv[1]))["version"].split(".")[:2])+"-Studio.zip")' "$root/releases/$sha/package.json")
mkdir -p "$root/data/exports"
switch_to "$root/releases/$sha"
if systemctl --user restart corium-beta.service && health "$sha"; then
  mv -f "$temp/studio.zip" "$root/data/exports/$kitname"
  echo "BETA $sha active"
else
  if [[ -n "$previous" ]]; then
    switch_to "$previous"
    systemctl --user restart corium-beta.service && health "$(cat "$previous/infra-revision")"
  else
    systemctl --user stop corium-beta.service
    unlink "$root/current"
  fi
  exit 1
fi
