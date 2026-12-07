"""Install verified painted-floor and 16-view assets only; preserve all
v021 nonfloor layers, fixed carrier anchors and existing gameplay files."""
from pathlib import Path
from PIL import Image
import sys,json,hashlib,shutil
root,quarters,art,qa=map(Path,sys.argv[1:5]);qa.mkdir(parents=True,exist_ok=True)
target=root/"dist/territos/v17/terrain/coastal-master-v020"
old=json.loads((target/"runtime.json").read_text());assert old["qualityRevision"]=="hd-v021" and len(old["images"])==15
for v in old["images"].values():assert hashlib.sha256((target/v["file"]).read_bytes()).hexdigest()==v["sha256"],v["file"]
m=json.loads(json.dumps(old));m["qualityRevision"]="tiles-v022";m["orbitCount"]=16;m["orbitViews"]=[]
plan=json.loads((art/"floor-plan.json").read_text());assert plan["grid"]==[8,8] and len(plan["cells"])==64 and plan["height_px"]==old["heights"]
floor_sha=hashlib.sha256((art/"floor-v022.png").read_bytes()).hexdigest()
reports=[];seen=[]
def put(key,name,path):
    dst=target/name;shutil.copy2(path,dst)
    with Image.open(dst) as im:w,h=im.size
    assert 0<w<=4096 and 0<h<=4096
    m["images"][key]={"file":name,"width":w,"height":h,"sha256":hashlib.sha256(dst.read_bytes()).hexdigest()}
for q in range(4):
    folder=quarters/f"quarter-{q}";r=json.loads((folder/"quarter.json").read_text())
    for n,h in r["files"].items():assert Path(n).name==n and hashlib.sha256((folder/n).read_bytes()).hexdigest()==h,n
    assert r["quarter"]==q and r["grid"]==[8,8] and r["geometry_before"]==r["geometry_after"] and r["floor_sha256"]==floor_sha
    for v in r["views"]:
        i=v["index"];seen.append(i)
        if i%4==0:
            assert v["size"]==[2240,1600] and v["exterior_preserved"] and v["changed_pixels"]>v["field_pixels"]*.35
            put("land"+str(i//4),v["land"],folder/v["land"])
            shutil.copy2(folder/f"tile-view-{i:02d}.png",qa/f"tile-view-{i:02d}.png")
        else:
            assert v["size"]==[1680,1200]
            put("orbitLand"+str(i),v["land"],folder/v["land"])
            put("orbitWater"+str(i),v["water"],folder/v["water"])
            m["orbitViews"].append({"index":i,"turn":i/4,"land":"orbitLand"+str(i),"water":"orbitWater"+str(i),"staticFoliage":True})
    reports.append({k:v for k,v in r.items() if k!="files"})
assert sorted(seen)==list(range(16)) and len({r["geometry_before"] for r in reports})==1
assert len(m["images"])==39 and len(m["orbitViews"])==12
assert all(m["images"][k]==v for k,v in old["images"].items() if not k.startswith("land"))
assert m["views"]==old["views"] and m["heights"]==old["heights"] and m["foam"]==old["foam"] and m["props"]==old["props"]
m["source"]["tiles"]={"generation":plan["source_generation"],"floor_sha256":floor_sha,"connected_floor_size":plan["world_texture"],"source_crops":16,"source_hd_run":47730798739}
m["compressedBytes"]=sum((target/v["file"]).stat().st_size for v in m["images"].values())
def mem(keys):return sum(m["images"][k]["width"]*m["images"][k]["height"]*4 for k in keys)
shared=["props","glow","waves"]
m["maxActiveTextureBytes"]=max([mem(shared+["land"+str(i),"waterBase"+str(i),"wind"+str(i)]) for i in range(4)]+[mem(shared+["orbitLand"+str(i),"orbitWater"+str(i)]) for i in range(16) if i%4])
assert m["maxActiveTextureBytes"]<=48*1024*1024
m["scope"]="Connected painted tile material; four fixed HD views with rooted wind plus twelve genuine intermediate views with static foliage. No old map during loaded Stage 1 travel; 22.5-degree angle steps; preserve gameplay."
(target/"runtime.json").write_text(json.dumps(m,indent=2)+"\n")
registry=root/"design/asset-provenance.json";reg=json.loads(registry.read_text());group=next(g for g in reg["groups"] if g["id"]=="coastal-master-v020")
group["source"]="V021 native original Blender scene and CC0 packed scans; V022 floor uses sixteen rectified top-face paintings from ImageGen generation "+plan["source_generation"]+" (source hashes recorded in tools/art/blender/coastal-tiles/source/source.json). Source tiles are resampled crops, blended into continuous 1536px material; 16 actual native render headings. Existing HD exterior, water, props and wind preserved in fixed views."
group["files"]=[str((target/v["file"]).relative_to(root)) for v in m["images"].values()]
group["sha256"]={str((target/v["file"]).relative_to(root)):v["sha256"] for v in m["images"].values()}
registry.write_text(json.dumps(reg,ensure_ascii=False,indent=2)+"\n")
shutil.copy2(target/"runtime.json",qa/"runtime.json")
for n in ("floor-plan.json","connected-floor-review.png"):shutil.copy2(art/n,qa/n)
(qa/"tile-art-report.json").write_text(json.dumps({"views":reports,"geometryPreserved":True,"grid":m["grid"],"heightPreserved":True,"carrierAnchorsPreserved":True,"sourceTiles":16,"placements":64,"orbitCount":16,"fixedExteriorPreserved":True,"fixedWindPreserved":True,"compressedBytes":m["compressedBytes"],"maxActiveTextureBytes":m["maxActiveTextureBytes"]},indent=2)+"\n")
print("V022 verified",len(m["images"]),"textures",m["compressedBytes"],"compressed bytes",m["maxActiveTextureBytes"],"active decoded bytes",flush=True)
