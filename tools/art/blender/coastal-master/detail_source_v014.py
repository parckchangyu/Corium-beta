from pathlib import Path
import hashlib,json,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["kind"]=="coastal-master-beach-v013-review-only" and m["playable_tiles"]==64
assert m["coast_remodel"]["dock_geometry_absent"]
for name,h in m["files"].items():
    assert Path(name).name==name
    assert hashlib.sha256((p/name).read_bytes()).hexdigest()==h,name
assert "coastal-master-v013.blend" in m["files"]
print("Approved v013 source verified",len(m["files"]),flush=True)
