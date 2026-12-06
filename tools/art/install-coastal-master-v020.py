"""Install only verified v017/v018/v019 runtime assets into the preview branch.
No source terrain model, simulation code or public release is modified."""
from pathlib import Path
from PIL import Image
import numpy as np
import hashlib,json,sys,shutil
src,motion,wind,root=map(Path,sys.argv[1:5])
def verified(p,name):
    m=json.loads((p/name).read_text())
    for n,h in m["files"].items():
        assert Path(n).name==n
        assert hashlib.sha256((p/n).read_bytes()).hexdigest()==h,n
    return m
a=verified(src,"manifest.json");b=verified(motion,"motion-manifest.json");c=verified(wind,"wind-manifest.json")
assert a["kind"]=="coastal-master-floor-v017-review-only" and a["grid_contract"]["projection_checks"]==1024
assert b["source_run"]==47612069193 and c["source_run"]==47613427736
assert c["cells"]==64 and c["grid"]==[8,8] and c["rig"]["root_lock_verified"] and c["rig"]["geometry_before"]==c["rig"]["geometry_after"]
assert c["water_props_unchanged"] and all(v["protected_board_overlap_pixels"]==0 for v in c["views"])
assert b["terrain_and_props_unchanged"] and all(a["files"][n]==b["files"][n]==c["files"][n] for n in ["coastal-props.webp","corium-glow.webp","prop-atlas.json","grid-contract.json","stage-layouts.json","surface-profile.json"]+[f"terrain-{i:02d}.webp" for i in range(4)])
target=root/"dist/territos/v17/terrain/coastal-master-v020";target.mkdir(parents=True,exist_ok=True)
images={}
def put(key,name,srcpath,feather=False):
    out=target/name
    if feather:
        im=Image.open(srcpath).convert("RGBA");w,h=im.size
        yy,xx=np.indices((h,w));d=np.minimum.reduce([xx,yy,w-1-xx,h-1-yy])
        alpha=np.minimum(d/22,1);alpha=alpha*alpha*(3-2*alpha)
        im.putalpha(Image.fromarray(np.round(alpha*255).astype(np.uint8)))
        im.save(out,lossless=True,method=6)
    else:shutil.copy2(srcpath,out)
    w,h=Image.open(out).size;images[key]={"file":name,"width":w,"height":h,"sha256":hashlib.sha256(out.read_bytes()).hexdigest()}
for key,name in [("props","coastal-props.webp"),("glow","corium-glow.webp"),("waves","water-waves.webp")]:put(key,name,wind/name)
views=[];review=a["fixed_camera_review"];S=review["camera_scale"];CX,CY=review["camera_center"]
for i in range(4):
    q=next(v for v in c["views"] if v["turn"]==i)
    cam=next(v for v in review["views"] if v["rotation"]==i)
    assert cam["hull_scale"]==1 and cam["overlap_pixels"]==0 and cam["pair_checks"]==6
    assert len(q["frame_rects"])==12
    for key,name,feather in [(f"waterBase{i}",f"water-base-{i:02d}.webp",True),(f"land{i}",f"wind-clean-land-{i:02d}.webp",False),(f"wind{i}",f"wind-patches-{i:02d}.webp",False)]:put(key,name,wind/name,feather)
    anchors=[[0,0] for _ in range(4)]
    for p in cam["positions"]:
        x,y=p["anchor_css_px"];anchors["ABCD".index(p["site"])]=[(x-CX)/S,(y-CY)/S]
    views.append({"turn":i,"windFrames":q["frame_rects"],"carrierAnchors":anchors})
import math
m={"schema":1,"stage":1,"grid":[8,8],"heights":a["height_px"],"images":images,"views":views,"props":json.loads((wind/"prop-atlas.json").read_text()),
   "water":{"frames":24,"zNative":-1.03*42*math.sqrt(2)*math.cos(math.asin(23/42))},"wind":{"frames":12},"foam":b["foam"]["samples"],
   "source":{"terrain":{"run":47612069193,"commit":"48a82eed13a51cdd86f53807d5a81a8235479fad"},"water":{"run":47613427736,"commit":"97a3369a02c262a1a5e999978c6b439e9f630986"},"wind":{"run":47613892040,"commit":"4305632ccc659a7eda8d9e626604b26c10d7397b"}},
   "compressedBytes":sum((target/x["file"]).stat().st_size for x in images.values()),"scope":"v020 opt-in stage 1 fixed heading preview"}
(target/"runtime.json").write_text(json.dumps(m,indent=2)+"\n")
# Keep an accurate rights/provenance record for installed assets. No
# generated concept pixels were copied into the source. Inherited CC0
# material source attribution is the existing v010 Poly Haven manifest.
registry=root/"design/asset-provenance.json";reg=json.loads(registry.read_text())
id="coastal-master-v020"
reg["groups"]=[g for g in reg["groups"] if g["id"]!=id]
files=[str((target/x["file"]).relative_to(root)) for x in images.values()]
reg["groups"].append({"id":id,"files":files,"source":"CORIUM v017 illustrated terrain + v015 modular props + v018 water and v019 wind from pinned GitHub Actions artifacts; Blender source includes Poly Haven CC0 rock/soil/grass scans (v010 art-source-manifest.json).","rights":"CORIUM 자체 생성·가공 원화 및 Poly Haven CC0 재질","prompt":None,"use":"STAGE 1 v020 opt-in preview, nonblocking visual-only layers","sha256":{str((target/x["file"]).relative_to(root)):x["sha256"] for x in images.values()}})
registry.write_text(json.dumps(reg,ensure_ascii=False,indent=2)+"\n")
print("V020 assets:",len(images),"images;",m["compressedBytes"],"compressed bytes; verified upstream terrain, props and wind.")
