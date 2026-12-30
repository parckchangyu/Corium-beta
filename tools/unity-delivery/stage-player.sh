#!/usr/bin/env bash
# Shared by the read-only browser job and the final Pages checkout.
set -euo pipefail
: "${PAGES:?}" "${SITE:?}" "${SOURCE_SHA:?}" "${RUN:?}" "${EDITOR:?}"
[[ $PAGES == /* && $SITE == /* && -f $SITE/index.html && -d $PAGES/.git ]]
[[ $SOURCE_SHA =~ ^[0-9a-f]{40}$ && $RUN =~ ^[1-9][0-9]*$ ]]
cd "$PAGES"
[[ $(git branch --show-current) == gh-pages && ! -L unity-beta ]]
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

