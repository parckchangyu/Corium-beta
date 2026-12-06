from pathlib import Path
from PIL import Image
import json,hashlib,sys
p=Path(sys.argv[1]);m=json.loads((p/"wind-manifest.json").read_text())
assert m["grid"]==[8,8] and m["cells"]==64 and m["water_props_unchanged"]
assert m["rig"]["root_lock_verified"] and m["rig"]["geometry_before"]==m["rig"]["geometry_after"]
assert len(m["views"])==4 and all(v["protected_board_overlap_pixels"]==0 and v["unique_foliage_frames"]>=3 for v in m["views"])
assert set(m["files"])=={f.name for f in p.iterdir() if f.is_file() and f.name!="wind-manifest.json"}
for n,h in m["files"].items():assert hashlib.sha256((p/n).read_bytes()).hexdigest()==h,n
for v in m["views"]:
    assert Image.open(p/v["atlas"]).size==tuple(v["atlas_size"])
    assert len(v["frame_rects"])==12
for name in ("coastal-wind.gif","wind-detail.gif"):
    im=Image.open(p/name)
    assert im.n_frames>=12 and im.info["loop"]==0
    assert sum(im.seek(i) or im.info["duration"] for i in range(im.n_frames))==4000
print("Verified wind rig, 48 local frames, locked roots and 64-cell protection.")
