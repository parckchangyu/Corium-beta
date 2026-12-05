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
    src,raw,out,maps=map(Path,sys.argv[1:5]);out.mkdir(parents=True,exist_ok=True)
    m=json.loads((src/"manifest.json").read_text())
    assert m["kind"]=="coastal-master-art-texture-v009-review-only"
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
    before=Image.open(src/"sea-overview.png").convert("RGB")
    after=Image.open(out/"sea-overview.png").convert("RGB")
    compare=Image.new("RGB",(1120,430),(23,35,43))
    d=ImageDraw.Draw(compare)
    for i,(label,im) in enumerate([("V009 - flat material pass",before),("V010 - environment art",after)]):
        x=i*560;compare.paste(im.resize((560,400),Image.Resampling.LANCZOS),(x,30))
        d.text((x+12,10),label,fill=(241,244,238))
    compare.save(out/"pixel-comparison.jpg",quality=96)
    atlas=Image.new("RGB",(1152,792),(23,35,43));draw=ImageDraw.Draw(atlas)
    for f in maps.glob("*.png"):shutil.copy2(f,out/f.name)
    shutil.copy2(maps/"art-source-manifest.json",out/"art-source-manifest.json")
    for i,key in enumerate(["rock","ledge","sand","grass","wet","cover"]):
        fn="art-"+key+".png"
        im=Image.open(maps/fn).convert("RGB").resize((384,384),Image.Resampling.LANCZOS)
        x=(i%3)*384;y=(i//3)*396
        atlas.paste(im,(x,y+12));draw.rectangle((x,y,x+383,y+18),fill=(23,35,43));draw.text((x+8,y+2),key.upper(),fill=(245,245,245))
    atlas.save(out/"art-texture-sheet.jpg",quality=95)
    m["art_texture_pass"]=json.loads((out/"art-application.json").read_text())
    m["upstream"]={"version":"v009","run_id":47562662819,"commit":"f0c20dbb36d18891d4fdf2206f9c3e1d0c0b97de","manifest_sha256":source_digest}
    m["kind"]="coastal-master-environment-v010-review-only"
    m["pixel_assets"]={"grain_native_px":2,"texture_size":[560,400],"native_size":[1120,800],
        "anchor_native_px":[560,400],"texture_scale":2,"texture_filter":"nearest","mirrored_to_game_projection":True,
        "baked_review_grid":False,"sea_baked_into_runtime_texture":False,"fixed_turns":[0,1,2,3],
        "limitations":"Four stationary headings only; intermediate rotation, depth layers, water animation and mobile performance not yet implemented."}
    m["files"]={}
    (out/"manifest.json").write_text(json.dumps(m,indent=2)+"\n")
if __name__=="__main__":main()
