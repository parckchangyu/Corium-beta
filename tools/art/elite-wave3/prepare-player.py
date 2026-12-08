"""Assemble exact wave 3 candidate assets only into a disposable player."""
import json,hashlib,sys,shutil
from pathlib import Path
site,candidates,source=map(Path,sys.argv[1:4])
assert site.name=="three-wave3-review"
root=site/"assets/three";p=root/"elite-glb-manifest.json";m=json.loads(p.read_text())
assert [x["id"] for x in m["models"]]==[f"U{i:02d}" for i in range(1,13)] or sorted(x["id"] for x in m["models"])==[f"U{i:02d}" for i in range(1,13)]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for i in range(13,21):
    u=f"U{i:02d}";d=candidates/u;f=d/"rigged.glb"
    r=json.loads((d/"rigged.json").read_text());qa=json.loads((d/"rig-render-report.json").read_text())
    assert qa["mechanicalPass"] and not qa["warnings"],(u,qa["warnings"])
    assert r["sha256"]==sha(f) and r["sourceSha256"]==sha(source/(u+".glb"))
    assert r["bones"]==15 and len(r["clips"])==13 and r["originalUVsAndMapsPreserved"] and not r["approved"]
    shutil.copyfile(f,root/"elites"/(u+".glb"));shutil.copyfile(d/"rigged.json",root/"elites"/(u+".json"))
    m["models"].append(dict(id=u,file=f"elites/{u}.glb",sha256=r["sha256"],height=r["height"],headBone="head",triangles=r["triangles"],bones=15,clips=[x["name"] for x in r["clips"]],bytes=f.stat().st_size,style="miniature-3.5"))
assert len(m["models"])==20
p.write_text(json.dumps(m,indent=2))
print("20 model isolated candidate manifest; no release changed")
