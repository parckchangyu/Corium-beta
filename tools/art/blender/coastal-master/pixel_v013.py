"""Lossless HD pixel pilot. Keep native camera bounds, never rescale gameplay coordinates."""
from pathlib import Path
import sys,json,hashlib,shutil
from PIL import Image,ImageOps,ImageDraw,ImageFilter
import numpy as np

def pixel(im,grain=2):
    im=im.convert("RGBA")
    w,h=im.size
    # Work in premultiplied color to prevent dark halos on transparent edges.
    small=im.resize((round(w/grain),round(h/grain)),Image.Resampling.BOX)
    a=small.getchannel("A")
    rgb=small.convert("RGB").filter(ImageFilter.UnsharpMask(radius=.65,percent=65,threshold=3))
    v=np.asarray(rgb,dtype=np.int16)
    # Restrained channel clustering instead of a forced tiny color palette.
    v=np.minimum(255,((v+3)//6)*6).astype(np.uint8)
    result=Image.fromarray(v,"RGB").convert("RGBA")
    result.putalpha(a)
    return result

def main():
    src,raw,out,prev=map(Path,sys.argv[1:5]);out.mkdir(parents=True,exist_ok=True)
    pm=json.loads((prev/"manifest.json").read_text())
    assert pm["kind"]=="coastal-master-beach-v012-review-only"
    for name,h in pm["files"].items():assert hashlib.sha256((prev/name).read_bytes()).hexdigest()==h,name
    m=json.loads((src/"manifest.json").read_text())
    assert m["kind"]=="coastal-master-environment-v010-review-only"
    source_digest=hashlib.sha256((src/"manifest.json").read_bytes()).hexdigest()
    source_files=m["files"]
    for name,h in source_files.items():
        assert hashlib.sha256((src/name).read_bytes()).hexdigest()==h,name
    for turn in range(4):
        im=Image.open(raw/("clean-%02d.png"%turn)).convert("RGBA")
        assert im.size==(1120,800)
        im=ImageOps.mirror(im)
        assert im.getchannel("A").getextrema()==(0,255)
        texture=pixel(im,2)
        assert texture.size==(560,400)
        assert texture.getchannel("A").getextrema()==(0,255)
        texture.save(out/("terrain-%02d.webp"%turn),lossless=True,method=6)
        im.save(out/("clean-source-%02d.png"%turn))
        # Review-only sea composite has its original grid; ships and actors
        # will be layered separately by the unchanged silhouette solver.
        name="sea-overview.png" if turn==0 else "sea-view-%02d.png"%turn
        original=Image.open(raw/("painted-%02d.png"%turn)).convert("RGBA")
        pixel(original,2).resize(original.size,Image.Resampling.NEAREST).save(out/name)
    before=Image.open(prev/"beach-overview.png").convert("RGB")
    after=Image.open(out/"sea-view-02.png").convert("RGB")
    after.save(out/"beach-overview.png")
    compare=Image.new("RGB",(1120,430),(23,35,43))
    d=ImageDraw.Draw(compare)
    for i,(label,im) in enumerate([("V012 - previous beaches and steps",before),("V013 - wider beaches and smooth relief",after)]):
        x=i*560;compare.paste(im.resize((560,400),Image.Resampling.LANCZOS),(x,30))
        d.text((x+12,10),label,fill=(241,244,238))
    compare.save(out/"pixel-comparison.jpg",quality=96)
    m["coast_remodel"]=json.loads((out/"coast-remodel.json").read_text())
    m["previous_review"]={"run_id":47603392954,"commit":"88a9583072a433a6b7bf6c206f1f80643132b3d0"}
    m["baseline_art_texture_pass"]=m.pop("art_texture_pass")
    m["upstream"]={"version":"v010","run_id":47598770393,"commit":"2d6d27972013061b0dd04f22867a60b940218e7e","manifest_sha256":source_digest}
    m["kind"]="coastal-master-beach-v013-review-only"
    m["pixel_assets"]={"grain_native_px":2,"texture_size":[560,400],"native_size":[1120,800],
        "anchor_native_px":[560,400],"texture_scale":2,"texture_filter":"nearest","mirrored_to_game_projection":True,
        "baked_review_grid":False,"continuous_visual_surface":True,"height_profile":"surface-profile.json","sea_baked_into_runtime_texture":False,"fixed_turns":[0,1,2,3],
        "limitations":"Four stationary headings only. Runtime grid must follow the new visual surface; movement interpolation, intermediate rotation, depth layers, animated water and mobile performance require integration."}
    m["files"]={}
    (out/"manifest.json").write_text(json.dumps(m,indent=2)+"\n")
if __name__=="__main__":main()
