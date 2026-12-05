"""Independent artifact validation; not an aesthetic approval."""
from pathlib import Path
import hashlib,json,struct,sys
p=Path(sys.argv[1]);m=json.loads((p/"manifest.json").read_text())
assert m["blender"].startswith("4.5.16")
assert m["playable_tiles"]==64 and m["site_policy"]=="free-coast-airborne"
assert {a["site"] for a in m["hover_anchors"]}==set("ABCD")
assert all(a["hull_bottom"]>=a["terrain_bound"]+a["minimum_clearance"]-1e-8 for a in m["hover_anchors"])
assert max(a["terrain_bound"] for a in m["hover_anchors"])-min(a["terrain_bound"] for a in m["hover_anchors"])>.20
assert len(m["height_px"])==8 and all(len(r)==8 for r in m["height_px"])
expected={"coastal-master-v002.blend","coastal-master-v002.glb","sea-overview.png","hover-overview.png",*(f"view-{i:02d}.png" for i in range(4))}
assert set(m["files"])==expected,m["files"]
for name,sha in m["files"].items():
    data=(p/name).read_bytes()
    assert hashlib.sha256(data).hexdigest()==sha and len(data)>128,name
    if name.endswith(".png"):
        assert data[:8]==b"\x89PNG\r\n\x1a\n" and data[12:16]==b"IHDR",name
        assert struct.unpack(">IIBB",data[16:26])==(960,720,8,6),name
    elif name.endswith(".glb"):
        assert data[:4]==b"glTF" and struct.unpack("<II",data[4:12])==(2,len(data)),name
        size,kind=struct.unpack("<I4s",data[12:20]);assert kind==b"JSON"
        gltf=json.loads(data[20:20+size])
        names={n.get("name") for n in gltf["nodes"]}
        assert all("Tile_%d_%d"%(x,y) in names for y in range(8) for x in range(8))
        assert "Single eroded island shell" in names
        assert "Sea context" not in names and "Review grid - 64 logical tops" not in names
        assert not any(n and (n.startswith("Carrier proxy") or n.startswith("Hover anchor")) for n in names)
print("Verified coastal v002:",len(expected),"files, 64 tile objects, no review-only assets in GLB")
