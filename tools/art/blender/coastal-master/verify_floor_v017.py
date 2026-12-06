from pathlib import Path
from PIL import Image
import hashlib,json,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["kind"]=="coastal-master-floor-v017-review-only" and m["playable_tiles"]==64 and m["props_byte_identical"]
assert m["grid_contract"]["projection_checks"]==1024 and m["grid_contract"]["cells"]==64
assert m["upstream"]["run_id"]==47608475626
assert len(m["stage_layouts"]["stages"])==5
assert all(len(s["mines"])==3 for s in m["stage_layouts"]["stages"])
a=json.loads((p/"prop-atlas.json").read_text())
assert len(a["assets"])==6 and a["heading_count"]==8
assert all(len(v["frames"])==8 and max(v["footprint_half_extents"])<=.49 for v in a["assets"].values())
assert Image.open(p/"coastal-props.webp").size==(576,432)
assert Image.open(p/"corium-glow.webp").size==(576,72)
assert all(v["pair_checks"]==6 and v["overlap_pixels"]==0 for v in m["fixed_camera_review"]["views"])
assert len(m["fixed_camera_review"]["views"])==4
for k in range(1,6):assert Image.open(p/f"stage-{k:02d}.png").size==(844,390)
for name,sha in m["files"].items():assert hashlib.sha256((p/name).read_bytes()).hexdigest()==sha,name
assert set(m["files"])=={x.name for x in p.iterdir() if x.is_file() and x.name!="manifest.json"}
f=m["floor_polish"]
assert f["geometry_before"]==f["geometry_after"] and f["coast_shape_locked"] and f["logical_height_locked"]
assert f["logical_cells"]==64 and len(f["tile_records"])==64 and len(f["perimeter_context_cells"])==28
assert f["new_details_nonblocking"] and f["added_ground_geometry"]==0
assert len(f["original_field_micro_detail_meshes_hidden"])==2
assert f["painted_color_patches"]==576 and f["painted_motif_counts"]["stone"]>0 and f["painted_motif_counts"]["grass"]>0
assert Image.open(p/"floor-art-v017.png").size==(1024,1024)
assert Image.open(p/"floor-relief-v017.png").size==(1024,1024)
assert Image.open(p/"tile-art-sheet.png").size==(768,592)
assert "coastal-master-v017.blend" in m["files"]
assert all(v["hull_scale"]==1 for v in m["fixed_camera_review"]["views"])
assert Image.open(p/"floor-detail.png").size==(1120,650)
print("V017 verified: original geometry, 28 contextual edges, 64 floor records, unchanged props/grid, 24 static carrier checks.")
