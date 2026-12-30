#!/usr/bin/env bash
# All inputs arrive as environment variables, never as inline shell code.
set -euo pipefail
repo=parckchangyu/Corium-beta
api="repos/$repo"
[[ $GITHUB_REPOSITORY == "$repo" && $GITHUB_ACTOR == parckchangyu && $GITHUB_REF == refs/heads/main ]]
[[ $SOURCE_SHA =~ ^[0-9a-f]{40}$ && $RUN =~ ^[1-9][0-9]{0,16}$ && $TICKET =~ ^[a-f0-9]{24}$ ]]
case "$EDITOR" in
  6000.7.1f1|6000.6.12f1|6000.3.30f1) ;;
  *) echo "::error::Unsupported CORIUM Unity editor" >&2; exit 1 ;;
esac
[[ $(gh api "$api/git/ref/heads/unity-v2000" --jq .object.sha) == "$SOURCE_SHA" ]]
gh api "$api/actions/runs/$RUN" | jq -e --arg sha "$SOURCE_SHA" --arg repo "$repo" '
  .actor.login=="parckchangyu" and .event=="push" and .conclusion=="success" and
  .head_repository.full_name==$repo and .head_branch=="unity-v2000" and
  .head_sha==$sha and .path==".github/workflows/unity-v2000.yml"' >/dev/null
printf 'CORIUM 2.000 — Unity %s, source %s, source workflow %s\n' "$EDITOR" "$SOURCE_SHA" "$RUN" >> "$GITHUB_STEP_SUMMARY"
case "$KIND" in
  connected) echo "CORIUM Link connected. Waiting for the local Unity build." >> "$GITHUB_STEP_SUMMARY"; exit 0;;
  build-failed) echo "::error::CORIUM Link reported a failed Unity build. Check Unity-build.log on the build machine."; exit 1;;
  deploy) [[ $DIGEST =~ ^[a-f0-9]{64}$ ]];;
  *) exit 1;;
esac
tag="corium-web-$TICKET"
# Draft releases require push access. Fetch them only in this job, without executing the player.
draft=$(gh api --paginate "$api/releases?per_page=100" | jq -sec --arg tag "$tag" --arg rev "$SOURCE_SHA" '
  [ .[][] | select(.draft == true and .author.login=="parckchangyu" and .tag_name==$tag
    and .name==$tag and .target_commitish==$rev and (.assets|length)==1
    and .assets[0].name=="corium-web.zip" and .assets[0].state=="uploaded"
    and .assets[0].size>0 and .assets[0].size<=585105408) ] |
    if length==1 then .[0] else error("staging draft not found") end')
rid=$(jq -r .id <<<"$draft")
aid=$(jq -r '.assets[0].id' <<<"$draft")
[[ $rid =~ ^[0-9]+$ && $aid =~ ^[0-9]+$ ]]
gh api "$api/releases/assets/$aid" -H 'Accept: application/octet-stream' > "$RUNNER_TEMP/player.zip"
gh run download "$RUN" --repo "$repo" -n corium-unity-2.000-source -D "$RUNNER_TEMP/input"
unzip -q "$RUNNER_TEMP/input/CORIUM-Unity-2.000.zip" -d "$RUNNER_TEMP/package"
python3 tools/unity-delivery/extract.py "$RUNNER_TEMP/player.zip" "$RUNNER_TEMP/player" "$DIGEST" "$RUNNER_TEMP/package/Corium"
printf 'DRAFT_ID=%s\n' "$rid" >> "$GITHUB_ENV"
