"""Verify the complete Blender and fixed-camera review output."""
from pathlib import Path
import hashlib,json,struct,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["blender"].startswith("4.5.16")
assert m["playable_tiles"]==64 and m["site_policy"]=="diamond-airborne-visibility"
assert {a["site"] for a in m["hover_anchors"]}==set("ABCD")
expected={"coastal-master-v003.blend","coastal-master-v003.glb","sea-overview.png","fixed-camera-layout.json",*(f"view-{i:02d}.png" for i in range(4)),*(f"fixed-site-{i}.png" for i in "ABCD")}
assert set(m["files"])==expected,m["files"]
for name,sha in m["files"].items():
    data=(p/name).read_bytes()
    assert hashlib.sha256(data).hexdigest()==sha and len(data)>128,name
    if name.endswith(".png"):
        assert data[:8]==b"\x89PNG\r\n\x1a\n" and data[12:16]==b"IHDR",name
        dims=(844,390,8,6) if name.startswith("fixed-site-") else (960,720,8,6)
        assert struct.unpack(">IIBB",data[16:26])==dims,name
    elif name.endswith(".glb"):
        assert data[:4]==b"glTF" and struct.unpack("<II",data[4:12])==(2,len(data)),name
        size,kind=struct.unpack("<I4s",data[12:20]);assert kind==b"JSON"
        gltf=json.loads(data[20:20+size])
        names={n.get("name") for n in gltf["nodes"]}
        assert all("Tile_%d_%d"%(x,y) in names for y in range(8) for x in range(8))
        assert "Single eroded island shell" in names and "Sea context" not in names
        assert "Review grid - 64 logical tops" not in names
r=json.loads((p/"fixed-camera-layout.json").read_text())
assert {v["own_site"] for v in r["views"]}==set("ABCD")
assert all(v["pair_checks"]==6 and v["overlap_pixels"]==0 and len(v["positions"])==4 for v in r["views"])
print("Verified v003:",len(expected),"files; 4 fixed views, 24 site pair checks")
