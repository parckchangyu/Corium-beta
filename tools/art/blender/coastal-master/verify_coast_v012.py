from pathlib import Path
from PIL import Image
import hashlib,json,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["kind"]=="coastal-master-beach-v012-review-only"
assert m["upstream"]["run_id"]==47598770393 and m["playable_tiles"]==64
assert m["pixel_assets"]["baked_review_grid"] is False
expected={"coastal-master-v012.blend","coast-remodel.json","beach-overview.png","sea-overview.png","pixel-comparison.jpg","fixed-camera-layout.json",*(f"sea-view-{i:02d}.png" for i in (1,2,3)),*(f"terrain-{i:02d}.webp" for i in range(4)),*(f"clean-source-{i:02d}.png" for i in range(4)),*(f"fixed-site-{i}.png" for i in "ABCD")}
assert set(m["files"])==expected,m["files"]
for name,sha in m["files"].items():assert hashlib.sha256((p/name).read_bytes()).hexdigest()==sha,name
for i in range(4):
    a=Image.open(p/f"terrain-{i:02d}.webp").convert("RGBA")
    b=Image.open(p/f"clean-source-{i:02d}.png").convert("RGBA")
    assert a.size==(560,400) and b.size==(1120,800)
    assert a.getchannel("A").getextrema()==(0,255)
    aa=a.getchannel("A").getbbox();bb=b.getchannel("A").getbbox()
    assert max(abs(x*2-y) for x,y in zip(aa,bb))<=2
assert len(m["fixed_camera_review"]["views"])==4
assert all(v["hull_scale"]==1 and v["overlap_pixels"]==0 and v["pair_checks"]==6 for v in m["fixed_camera_review"]["views"])
c=m["coast_remodel"]
assert c["protected_geometry_before"]==c["protected_geometry_after"]
assert c["protected_tiles"]==64 and c["untouched_A_B_shell_vertices_verified"]
assert c["changed_shell_vertices"]>150 and c["outside_playable"]
assert 30<=c["beach_shingle_count"]<=104 and c["metal_quay_parts"]==0 and c["dock_geometry_absent"] and c["sea_foam_segments"]>20
assert len(c["beach_transects"])==10 and .30<c["core_open_perimeter_fraction"]<.45
print("V012 genuine beach remodel verified: 10 beach transects, 64 original tiles and 24 fixed carrier checks")
