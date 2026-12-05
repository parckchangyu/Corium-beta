"""Validate the exact upstream Blender artifact before opening its scene."""
from pathlib import Path
import hashlib,json,sys
p=Path(sys.argv[1])
m=json.loads((p/"manifest.json").read_text())
assert m["kind"]=="coastal-master-polish-v007-not-approved-game-art"
assert m["polish"]["geometry_baseline"]=="v006"
assert m["playable_tiles"]==64 and m["mountain_count"]==28 and m["foothill_stones"]==48
assert all(v["overlap_pixels"]==0 and v["pair_checks"]==6 for v in m["fixed_camera_review"]["views"])
for name,digest in m["files"].items():
    assert Path(name).name==name
    assert hashlib.sha256((p/name).read_bytes()).hexdigest()==digest,name
assert "coastal-master-v007.blend" in m["files"]
print("Verified v007 source",len(m["files"]),"files")
