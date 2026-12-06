from pathlib import Path
from PIL import Image
import hashlib,json,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["kind"]=="coastal-master-beach-v014-review-only"
assert m["upstream"]["run_id"]==47604902116 and m["playable_tiles"]==64
assert m["pixel_assets"]["baked_review_grid"] is False
expected={"coastal-master-v014.blend","coast-remodel.json","surface-profile.json","detail-polish.json","beach-overview.png","sea-overview.png","pixel-comparison.jpg","fixed-camera-layout.json",*(f"sea-view-{i:02d}.png" for i in (1,2,3)),*(f"terrain-{i:02d}.webp" for i in range(4)),*(f"clean-source-{i:02d}.png" for i in range(4)),*(f"fixed-site-{i}.png" for i in "ABCD")}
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
assert c["protected_tiles"]==64 and c["untouched_headlands_verified"]
assert c["changed_shell_vertices"]>350 and c["outside_playable"]
assert c["beach_shingle_count"]>=35 and c["metal_quay_parts"]==0 and c["dock_geometry_absent"] and c["sea_foam_segments"]>20
assert len(c["beach_transects"])==16 and .43<c["core_open_perimeter_fraction"]<.72
assert set(c["rock_outcrops_per_site"])==set("ABCD") and min(c["rock_outcrops_per_site"].values())>=4
assert all(t["waterline_outward_distance"]>1.85 for t in c["beach_transects"] if t["site"] in "CD")
s=json.loads((p/"surface-profile.json").read_text())
assert s["logical_tile_centers"]==64 and s["max_center_height_error"]<1e-6
assert s["original_tiles_and_risers_retained"] and s["logical_grid_xy_unchanged"] and s["visual_only"]
assert s["shared_surface_vertices"]==97*97 and s["maximum_sample_edge_height_delta"]<.06
pinfo=m["detail_polish"]
assert pinfo["geometry_before"]==pinfo["geometry_after"] and pinfo["coast_shape_locked"] and pinfo["logical_height_locked"]
assert pinfo["new_details_nonblocking"] and pinfo["rock_materials_polished"]>=10 and pinfo["sand_materials_polished"]>=5
assert pinfo["new_fern_clusters"]+pinfo["new_grass_clusters"]>=25 and pinfo["playfield_edge_grass_groups"]>=8
assert pinfo["drift_pieces"]>0 and pinfo["secondary_surf_segments"]>100
print("V014 verified: four rocky beaches, 16 transects, continuous visual relief, 64 exact logical centers and 24 static carrier checks")
