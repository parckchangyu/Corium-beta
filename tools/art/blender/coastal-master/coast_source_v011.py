"""Verify the successful v010 source package before opening its native Blender scene."""
from pathlib import Path
import sys,hashlib,json
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["kind"]=="coastal-master-environment-v010-review-only" and m["playable_tiles"]==64
for name,sha in m["files"].items():
    assert Path(name).name==name
    assert hashlib.sha256((p/name).read_bytes()).hexdigest()==sha,name
assert "coastal-master-v010.blend" in m["files"]
assert all(v["pair_checks"]==6 and v["overlap_pixels"]==0 for v in m["fixed_camera_review"]["views"])
print("Verified source package",len(m["files"]),"files")
