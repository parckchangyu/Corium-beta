"""Preserve exact v021 exterior and animation on fixed views; package true
intermediate views with their own projection and independent water base."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFilter
from scipy.ndimage import distance_transform_edt
import numpy as np,json,hashlib,sys,math,shutil
raw,old,out=map(Path,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True)
r=json.loads((raw/"render-report.json").read_text());assert r["geometry_before"]==r["geometry_after"] and r["grid"]==[8,8]
runtime=json.loads((old/"runtime.json").read_text());assert runtime["qualityRevision"]=="hd-v021"
for v in runtime["images"].values():assert hashlib.sha256((old/v["file"]).read_bytes()).hexdigest()==v["sha256"],v["file"]
views=[]
for i in r["views"]:
    folder=raw/f"view-{i:02d}"
    fresh=ImageOps.mirror(Image.open(folder/"land.png").convert("RGBA"));W,H=fresh.size
    assert (W,H)==((2240,1600) if i%4==0 else (1680,1200))
    geo=np.load(folder/"field.npz");mask=Image.new("L",(W,H));d=ImageDraw.Draw(mask)
    for tri in geo["triangles"]:d.polygon([tuple(v) for v in geo["points"][tri]],fill=255)
    maskarr=np.asarray(mask)>0
    assert np.asarray(fresh.getchannel("A"))[maskarr].mean()>254
    if i%4==0:
        name=f"wind-clean-land-{i//4:02d}.webp";base=Image.open(old/name).convert("RGBA")
        assert base.size==fresh.size
        # Preserve every exterior pixel, and never touch the old wind atlas.
        distance=distance_transform_edt(maskarr)
        a=np.clip(distance/5,0,1);a=a*a*(3-2*a)
        merged=Image.composite(fresh,base,Image.fromarray(np.round(a*255).astype(np.uint8)))
        ar=np.asarray(merged);orig=np.asarray(base);assert np.array_equal(ar[~maskarr],orig[~maskarr])
        changed=int(np.count_nonzero(np.any(ar!=orig,axis=2)))
        assert changed>maskarr.sum()*.35
        merged.save(out/name,lossless=True,method=4)
        # Actual board proof with same water. Runtime retains moving waves.
        water=Image.open(old/f"water-base-{i//4:02d}.webp").convert("RGBA").resize((W,H),Image.Resampling.LANCZOS)
        bg=Image.new("RGBA",(W,H),(11,65,86,255));bg.alpha_composite(water);bg.alpha_composite(merged)
        bg.save(out/f"tile-view-{i:02d}.png")
        views.append({"index":i,"land":name,"size":[W,H],"changed_pixels":changed,"field_pixels":int(maskarr.sum()),"exterior_preserved":True})
    else:
        name=f"orbit-land-{i:02d}.webp";fresh.save(out/name,quality=93,method=4)
        wname=f"orbit-water-{i:02d}.webp"
        sea=ImageOps.mirror(Image.open(folder/"sea.png").convert("RGB"));assert sea.size==(840,600)
        a=np.asarray(sea).copy();lm=np.asarray(fresh.getchannel("A").resize(sea.size,Image.Resampling.BOX))>8
        ids=distance_transform_edt(lm,return_distances=False,return_indices=True);a[lm]=a[ids[0][lm],ids[1][lm]]
        water=Image.fromarray(a,"RGB").convert("RGBA");yy,xx=np.indices((600,840));dd=np.minimum.reduce([xx,yy,839-xx,599-yy]);aa=np.minimum(dd/33,1);aa=aa*aa*(3-2*aa);water.putalpha(Image.fromarray(np.round(aa*255).astype(np.uint8)))
        water.save(out/wname,quality=89,method=4)
        views.append({"index":i,"land":name,"water":wname,"size":[W,H],"field_pixels":int(maskarr.sum()),"static_foliage_during_rotation":True})
if (raw/"coastal-tiles-v022.blend").exists():shutil.copy2(raw/"coastal-tiles-v022.blend",out/"coastal-tiles-v022.blend")
r["views"]=views;r["files"]={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in out.iterdir() if p.is_file()}
(out/"quarter.json").write_text(json.dumps(r,indent=2)+"\n")
print("Packed actual tile/orbit views",[(v["index"],v["size"]) for v in views],flush=True)
