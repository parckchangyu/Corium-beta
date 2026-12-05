from pathlib import Path
from PIL import Image
import hashlib,json,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["kind"]=="coastal-master-environment-v010-review-only"
assert m["upstream"]["run_id"]==47562662819 and m["playable_tiles"]==64
assert m["pixel_assets"]["baked_review_grid"] is False
expected={"coastal-master-v010.blend","art-application.json","art-source-manifest.json","art-texture-sheet.jpg",*(f"art-{s}.png" for s in ["rock","ledge","sand","grass","cover","wet"]),*(f"height-{s}.png" for s in ["rock","ledge","sand","grass"]),"sea-overview.png","pixel-comparison.jpg","fixed-camera-layout.json",*(f"sea-view-{i:02d}.png" for i in (1,2,3)),*(f"terrain-{i:02d}.webp" for i in range(4)),*(f"clean-source-{i:02d}.png" for i in range(4)),*(f"fixed-site-{i}.png" for i in "ABCD")}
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
art=m["art_texture_pass"]
assert art["geometry_sha256_before"]==art["geometry_sha256_after"]
assert art["packed_in_blend"] and len(art["mapped_materials"])>=9
assert all(Image.open(p/n).size==(1024,1024) for n in art["texture_images"])
assert all(v["hull_scale"]==1 for v in m["fixed_camera_review"]["views"])
assert art["new_cliff_blocks"]>=40 and art["new_ridge_blocks"]>=20
assert art["new_trees"]>=4 and art["new_field_props"]>=4
assert art["outside_playable"] and art["fixed_view_geometric_envelope"]
source=json.loads((p/"art-source-manifest.json").read_text())
assert len(source["sources"])==8 and all(s["license"]=="CC0" for s in source["sources"])
print("Environment art verified: clean terrain, original camera scale and 24 fixed view checks")
