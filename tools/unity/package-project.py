"""Package an import-ready Unity project only after exact C# parity and
native art provenance checks. This is source, NOT a Unity player build."""
import hashlib,json,shutil,sys,zipfile,struct
from pathlib import Path
project,baseline,art,out=map(Path,sys.argv[1:])
out.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
b=json.loads((baseline/"baseline.json").read_text());s=json.loads((baseline/"stage1.json").read_text())
a=json.loads((art/"coastal-export.json").read_text())
assert b["version"]=="1.241.0" and len(b["units"])==60 and len(b["stages"])==20
assert b["sourceCommit"]==s["sourceCommit"]=="31917d3c159c939d18ce5f3079c9c868c9d88529"
assert s["heights"]==b["stage1Heights"] and len(s["heights"])==64
assert s["mines"]==b["stages"][0]["mines"] and s["obstacles"]==b["stages"][0]["obstacles"]
assert (baseline/"parity.txt").read_text().strip().startswith("PASS:")
assert a["native_geometry"] and a["triangles"]==63516 and a["batches"]==56
assert sha(art/"coastal.bytes")==a["mesh_sha"]=="57542ef5e2170fb24867eb36a85294dffed448bf767e8adc85f1ba1fa859e398"
assert sha(art/"painted-floor.png")==a["floor_sha"]=="ece78668d38752c9989f156de6278d679ea7609bd92ecf286fd60aa4b71bc849"
with (art/"coastal.bytes").open("rb") as f:
    assert f.read(8)==b"CORIUM3D" and struct.unpack("<ii",f.read(8))==(1,56)
dst=out/"Corium";shutil.copytree(project,dst,ignore=shutil.ignore_patterns("Library","Temp","Logs","obj","Build*","UserSettings"))
resource=dst/"Assets/Resources/Corium/Generated";resource.mkdir(parents=True,exist_ok=True)
for name in ("stage1.json","baseline.json"):shutil.copy2(baseline/name,resource/name)
for name in ("coastal.bytes","painted-floor.png"):shutil.copy2(art/name,resource/name)
evidence=dst/"MigrationEvidence";evidence.mkdir()
for src in (baseline/"parity.txt",art/"coastal-export.json"):shutil.copy2(src,evidence/src.name)
record={"type":"Unity source project, not a built player","milestone":"U001","source_commit":b["sourceCommit"],"engine_sha256":b["engineSha256"],"grid":[8,8],"units":60,"stages":20,"native_triangles":a["triangles"],"editor_validated":False,"web_build_validated":False,"iphone_validated":False,"resources":{p.name:sha(p) for p in resource.iterdir() if p.is_file()},"parity":(baseline/"parity.txt").read_text().strip()}
(evidence/"package-report.json").write_text(json.dumps(record,indent=2)+"\n")
with zipfile.ZipFile(out/"CORIUM-Unity-U001-source.zip","w",zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for p in sorted(dst.rglob("*")):
        if p.is_file():z.write(p,Path("Corium")/p.relative_to(dst))
shutil.copy2(evidence/"package-report.json",out/"package-report.json")
shutil.rmtree(dst)
print(json.dumps(record,ensure_ascii=False))
