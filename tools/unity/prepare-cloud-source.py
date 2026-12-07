"""Publish only verified original assets, no credentials or build artifacts."""
import hashlib,json,sys,zipfile
from pathlib import Path
source,project=map(Path,sys.argv[1:3])
commit=sys.argv[3]
report=json.loads((source/"package-report.json").read_text())
assert report["milestone"]=="U001" and report["source_commit"]=="31917d3c159c939d18ce5f3079c9c868c9d88529"
assert report["grid"]==[8,8] and report["units"]==60 and report["native_triangles"]==63516
assert report["parity"].startswith("PASS:")
expected={"coastal.bytes":"57542ef5e2170fb24867eb36a85294dffed448bf767e8adc85f1ba1fa859e398",
          "painted-floor.png":"ece78668d38752c9989f156de6278d679ea7609bd92ecf286fd60aa4b71bc849"}
dest=project/"Assets/Resources/Corium/Generated"
dest.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(source/"CORIUM-Unity-U001-source.zip") as z:
    for name in ("stage1.json","baseline.json","coastal.bytes","painted-floor.png"):
        data=z.read("Corium/Assets/Resources/Corium/Generated/"+name)
        digest=hashlib.sha256(data).hexdigest()
        assert digest==report["resources"][name]
        if name in expected: assert digest==expected[name]
        (dest/name).write_bytes(data)
(project/"CloudSource.json").write_text(json.dumps({"sourceRevision":commit,"baseline":report["source_commit"],"resources":report["resources"],"parity":report["parity"],"type":"cloud-ready source; not a built player"},indent=2)+"\n")
