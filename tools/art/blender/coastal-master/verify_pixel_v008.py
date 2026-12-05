from pathlib import Path
from PIL import Image
import hashlib,json,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["kind"]=="coastal-master-hd-pixel-v008-review-only"
assert m["upstream"]["run_id"]==47560926410 and m["playable_tiles"]==64
assert m["pixel_assets"]["baked_review_grid"] is False
expected={"sea-overview.png","pixel-comparison.jpg","fixed-camera-layout.json",*(f"sea-view-{i:02d}.png" for i in (1,2,3)),*(f"terrain-{i:02d}.webp" for i in range(4)),*(f"clean-source-{i:02d}.png" for i in range(4)),*(f"fixed-site-{i}.png" for i in "ABCD")}
assert set(m["files"])==expected,m["files"]
for name,sha in m["files"].items():
    assert hashlib.sha256((p/name).read_bytes()).hexdigest()==sha,name
for i in range(4):
    a=Image.open(p/f"terrain-{i:02d}.webp").convert("RGBA")
    b=Image.open(p/f"clean-source-{i:02d}.png").convert("RGBA")
    assert a.size==(560,400) and b.size==(1120,800)
    assert a.getchannel("A").getextrema()==(0,255)
    aa=a.getchannel("A").getbbox();bb=b.getchannel("A").getbbox()
    assert max(abs(x*2-y) for x,y in zip(aa,bb))<=2
assert len(m["fixed_camera_review"]["views"])==4
assert all(v["overlap_pixels"]==0 and v["pair_checks"]==6 for v in m["fixed_camera_review"]["views"])
print("HD pixel pilot verified: clean terrain, original camera scale and 24 fixed view checks")
