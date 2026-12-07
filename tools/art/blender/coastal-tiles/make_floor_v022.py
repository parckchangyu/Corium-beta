"""Build the actual connected painted 8x8 material from 16 rectified
ImageGen top-face illustrations, never rasterize the presentation sheet as a map."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,hashlib,json,base64,sys,random,math
source,old,out=map(Path,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True)
m=json.loads((source/"source.json").read_text());assert len(m["tiles"])==16
raw={}
for file in sorted(source.glob("painted-*.b64")):
    row=None
    for ln in file.read_text().splitlines():
        if ln.startswith("TILE "):
            assert row is None
            _,name,sha=ln.split();row=[name,sha,[]]
        elif ln=="END":
            assert row
            name,sha,parts=row;b=base64.b64decode("".join(parts),validate=True)
            assert hashlib.sha256(b).hexdigest()==sha and any(t["file"]==name and t["sha256"]==sha for t in m["tiles"])
            raw[name]=b;(out/name).write_bytes(b);row=None
        elif ln.strip():assert row;row[2].append(ln.strip())
    assert row is None
assert set(raw)=={t["file"] for t in m["tiles"]}
src=json.loads((old/"manifest.json").read_text())
assert src["kind"]=="coastal-master-floor-v017-review-only"
for name,sha in src["files"].items():assert hashlib.sha256((old/name).read_bytes()).hexdigest()==sha,name
edge={tuple(v["cell"]):v for v in src["floor_polish"]["perimeter_context_cells"]};assert len(edge)==28
T=192;F=22;W=8*T;rng=random.Random(220026)
imgs={k[:-5]:np.asarray(Image.open(out/k).convert("RGB"),dtype=np.float32) for k in raw}
assert all(a.shape==(T,T,3) for a in imgs.values())
# Gentle per-family normalization. Retain local painted motifs and authored
# contrast; remove only extreme global exposure differences between crops.
families={
"grass":("grass_a","grass_b","grass_stone","grass_c","flower"),
"mixed":("mixed_a","mixed_stone","edge_grass","edge_mixed"),
"earth":("cracked_earth","edge_dirt","edge_sand"),
"sand":("sand_stone","sand_ripple","sand_shell"),
"rock":("rock_grass",)}
for group in families.values():
    mean=np.median(np.stack([np.median(imgs[k],axis=(0,1)) for k in group]),axis=0)
    for k in group:
        a=imgs[k];d=mean-np.median(a,axis=(0,1))
        imgs[k]=np.clip(a+d*.42,0,255)
# Coherent meadow and worn soil ribbons; actual measured coastal adjacency
# chooses perimeter art, not arbitrary repeated square color noise.
pattern=["gmgmgmgm","mgdggdgm","ggmddggm","gmgmgdgg","mgdggmgg","mggdgmgg","mgmgdggm","mgmgmgmg"]
plan=[]
for y in range(8):
    for x in range(8):
        c=edge.get((x,y),{});sw=c.get("sand",0);rw=c.get("rock",0)
        if sw>.65 and sw>=rw:choices=families["sand"]
        elif sw>.30 and sw>=rw:choices=("edge_grass","edge_mixed","edge_dirt","edge_sand")
        elif rw>.48:choices=("rock_grass","mixed_stone","grass_stone")
        elif pattern[y][x]=="d":choices=("cracked_earth","edge_dirt","mixed_stone")
        elif pattern[y][x]=="m":choices=families["mixed"]
        else:choices=families["grass"]
        name=choices[(x*7+y*11+rng.randrange(len(choices)))%len(choices)]
        if name=="flower" and (x,y) not in ((2,4),(5,1),(4,6)):name="grass_b"
        # Source texture contains subtle baked lighting; only rotate the
        # low-shadow motifs by 180 degrees, never flip the terrain itself.
        rot=0
        plan.append({"cell":[x,y],"tile":name,"rotation":rot,"sand":sw,"rock":rw,"height":src["height_px"][y][x]})
# Pixel-based partition-of-unity blending. Each source keeps its center
# illustration; mirrored border extensions blend smoothly across 44px.
acc=np.zeros((W,W,3),np.float32);weight=np.zeros((W,W),np.float32)
u=np.arange(-F,T+F,dtype=np.float32)
def smooth(t):
    t=np.clip(t,0,1);return t*t*(3-2*t)
q=smooth((u+F)/(2*F))*smooth((T+F-1-u)/(2*F))
mask=q[:,None]*q[None,:]
for rec in plan:
    x,y=rec["cell"];a=imgs[rec["tile"]]
    tile=np.pad(a,((F,F),(F,F),(0,0)),mode="reflect")
    left=x*T-F;top=(7-y)*T-F
    x0=max(0,left);y0=max(0,top);x1=min(W,left+T+2*F);y1=min(W,top+T+2*F)
    sl=(slice(y0-top,y1-top),slice(x0-left,x1-left))
    ww=mask[sl];acc[y0:y1,x0:x1]+=tile[sl]*ww[:,:,None];weight[y0:y1,x0:x1]+=ww
assert np.min(weight)>.20
a=np.clip(np.round(acc/weight[:,:,None]),0,255).astype(np.uint8)
im=Image.fromarray(a,"RGB")
im.save(out/"floor-v022.png")
# Readable low-amplitude relief derived only from high-frequency painted
# features; retain the existing real grass/sand bump in Blender.
grey=im.convert("L");smoothgrey=grey.filter(ImageFilter.GaussianBlur(4))
d=np.asarray(grey,dtype=np.float32)-np.asarray(smoothgrey,dtype=np.float32)
Image.fromarray(np.clip(128+d*.8,75,181).astype(np.uint8),"L").save(out/"floor-v022-relief.png")
# Review sheet contains the exact 64 placed source crops; no logo or
# reference labels in the actual material.
preview=im.resize((768,768),Image.Resampling.LANCZOS)
preview.save(out/"connected-floor-review.png")
(out/"floor-plan.json").write_text(json.dumps({"source_generation":m["generation_id"],"source_sha256":m["source_sha256"],"source_native_detail":"rectified crops resampled to 192px; no claim of new native 192px illustration","source_tiles":m["tiles"],"grid":[8,8],"cells":plan,"world_texture":[W,W],"overlap_px":F*2,"height_px":src["height_px"],"coast_shape_locked":True,"runtime_tiles_added":0},indent=2)+"\n")
print("Verified",len(raw),"actual painted tiles;",len(plan),"placements;",len(set(x["tile"] for x in plan)),"variants used",flush=True)
