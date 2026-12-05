"""Verify source package before importing Blender. All prior geometry is immutable."""
from pathlib import Path
import hashlib,json,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["kind"]=="coastal-master-art-texture-v009-review-only"
assert m["playable_tiles"]==64 and m["mountain_count"]==28 and m["foothill_stones"]==48
for name,digest in m["files"].items():
    assert Path(name).name==name
    assert hashlib.sha256((p/name).read_bytes()).hexdigest()==digest,name
assert "coastal-master-v009.blend" in m["files"]
print("Exact v009 package verified:",len(m["files"]),"files",flush=True)
