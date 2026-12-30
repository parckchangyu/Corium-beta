#!/bin/bash
# Build once on Intel, then test the identical archive on both Mac architectures.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/corium-mac.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
folder=Corium-Link-1.3
out="$work/$folder"
zipfile="${RUNNER_TEMP:-$PWD}/Corium-Link-macOS.zip"
if [[ ${1:-} == --verify ]]; then
  cp "$2" "$work/app.zip"
else
  mkdir -p "$out/bin"
  for arch in arm64 amd64; do
    CGO_ENABLED=0 GOOS=darwin GOARCH="$arch" go build -trimpath -buildvcs=false -ldflags="-s -w" -o "$work/$arch" .
  done
  bin="$out/bin/Corium-Link"
  lipo -create "$work/arm64" "$work/amd64" -output "$bin"
  lipo "$bin" -verify_arch arm64 x86_64
  codesign --force --sign - --identifier com.corium.link "$bin"
  cp README.md Corium-Link.command "$out/"
  chmod 755 "$out/Corium-Link.command" "$bin"
  (cd "$work" && /usr/bin/zip -qr -X "$work/app.zip" "$folder")
fi
testdir="$work/테리토스 Link"
unzip -q "$work/app.zip" -d "$testdir"
app="$testdir/$folder"
test -x "$app/Corium-Link.command"
test -x "$app/bin/Corium-Link"
codesign --verify --strict --all-architectures "$app/bin/Corium-Link"
lipo -info "$app/bin/Corium-Link"
lipo "$app/bin/Corium-Link" -verify_arch arm64 x86_64
"$app/Corium-Link.command" --version | grep -F "darwin/$(go env GOARCH)"
export CORIUM_UNITY_EDITORS="$testdir/Unity Hub/Editor"
export HOME="$testdir/empty user"
mkdir -p "$HOME"
if "$app/Corium-Link.command" --check; then echo 'Missing Unity should fail'; exit 1; fi
base="$CORIUM_UNITY_EDITORS/6000.7.1f1"
mkdir -p "$base/Unity.app/Contents/MacOS"
cp /usr/bin/true "$base/Unity.app/Contents/MacOS/Unity"
if "$app/Corium-Link.command" --check > "$work/missing.log"; then echo 'Missing module should fail'; exit 1; fi
grep -F "Web Build Support" "$work/missing.log"
mkdir -p "$base/PlaybackEngines/WebGLSupport"
"$app/Corium-Link.command" --check | grep -F 'Unity 6000.7.1f1 · Web Build Support 확인'
/usr/bin/shasum -a 256 "$work/app.zip"
if [[ ${1:-} != --verify ]]; then
  mv "$work/app.zip" "$zipfile"
fi
