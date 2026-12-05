"""Verify the complete Blender and fixed-camera review output."""
from pathlib import Path
import hashlib,json,struct,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["blender"].startswith("4.5.16")
assert m["playable_tiles"]==64 and m["site_policy"]=="diamond-airborne-visibility"
assert {a["site"] for a in m["hover_anchors"]}==set("ABCD")
assert m["mountain_count"]==28 and m["foothill_stones"]==48
assert m["material_pass"]["geometry_baseline"]=="v005" and m["material_pass"]["runtime_bake_required"]
assert m["mountain_peak_range"][1]-m["mountain_peak_range"][0]>.35
relief=m["site_relief"]
assert relief["baseline"]=="v004"
assert relief["factors"]=={"A":.70,"B":.72,"C":.64,"D":.68}
for site,r in relief["site_samples"].items():
    assert r["count"]>0 and r["after"]>0
    assert abs(r["after"]/r["before"]-relief["factors"][site])<1e-8
assert relief["corner_samples"]["count"]>0
assert abs(relief["corner_samples"]["before"]-relief["corner_samples"]["after"])<1e-8
assert m["polish"]["geometry_baseline"]=="v006"
assert m["polish"]["scree_count"]>0 and m["polish"]["grass_tuft_count"]>0 and m["polish"]["dressing_outside_playable"]
expected={"coastal-master-v007.blend","coastal-master-v007.glb","sea-overview.png","sea-view-01.png","sea-view-02.png","sea-view-03.png","fixed-camera-layout.json",*(f"view-{i:02d}.png" for i in range(4)),*(f"fixed-site-{i}.png" for i in "ABCD")}
assert set(m["files"])==expected,m["files"]
for name,sha in m["files"].items():
    data=(p/name).read_bytes()
    assert hashlib.sha256(data).hexdigest()==sha and len(data)>128,name
    if name.endswith(".png"):
        assert data[:8]==b"\x89PNG\r\n\x1a\n" and data[12:16]==b"IHDR",name
        dims=(844,390,8,6) if name.startswith("fixed-site-") else (1120,800,8,6)
        assert struct.unpack(">IIBB",data[16:26])==dims,name
    elif name.endswith(".glb"):
        assert data[:4]==b"glTF" and struct.unpack("<II",data[4:12])==(2,len(data)),name
        size,kind=struct.unpack("<I4s",data[12:20]);assert kind==b"JSON"
        gltf=json.loads(data[20:20+size])
        names={n.get("name") for n in gltf["nodes"]}
        assert all("Tile_%d_%d"%(x,y) in names for y in range(8) for x in range(8))
        assert "Single eroded island shell" in names and "Sea context" not in names
        assert all("Massif_%02d"%i in names for i in range(28))
        assert all("Footstone_%02d"%i in names for i in range(48))
        assert "Review grid - 64 logical tops" not in names
        assert "Polish coastal scree" in names and "Polish sparse dry grasses" in names
r=json.loads((p/"fixed-camera-layout.json").read_text())
assert {v["own_site"] for v in r["views"]}==set("ABCD")
assert all(v["pair_checks"]==6 and v["overlap_pixels"]==0 and len(v["positions"])==4 for v in r["views"])
print("Verified v007:",len(expected),"files; 4 fixed views, 24 site pair checks")
