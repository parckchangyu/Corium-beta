"""Verify output files independently of Blender with the standard library."""
from pathlib import Path
import hashlib
import json
import struct
import sys
p=Path(sys.argv[1])
m=json.loads((p/"manifest.json").read_text())
assert m["blender"].startswith("4.5.16"), m["blender"]
expected={"terrain-smoke.blend","terrain-smoke.glb",*(f"view-{i:02d}.png" for i in range(4))}
assert set(m["files"])==expected, m["files"]
for name,sha in m["files"].items():
    data=(p/name).read_bytes()
    assert hashlib.sha256(data).hexdigest()==sha, name
    assert len(data)>128, name
    if name.endswith(".png"):
        assert data[:8]==b"\x89PNG\r\n\x1a\n" and data[12:16]==b"IHDR", name
        assert struct.unpack(">IIBB",data[16:26])==(640,480,8,6), name
    elif name.endswith(".glb"):
        assert data[:4]==b"glTF" and struct.unpack("<II",data[4:12])==(2,len(data)),name
    # Blender's internal scene format changed in recent releases; verify
    # nonempty content and manifest hash without assuming a specific header.
assert m["mesh_count"]>=3
print("Verified:",m["blender"],len(expected),"files")
