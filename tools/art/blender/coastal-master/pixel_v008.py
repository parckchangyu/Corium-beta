"""Lossless HD pixel pilot. Keep native camera bounds, never rescale gameplay coordinates."""
from pathlib import Path
import sys,json,hashlib
from PIL import Image,ImageOps,ImageDraw,ImageFilter
import numpy as np

def pixel(im,grain=2):
    im=im.convert("RGBA")
    w,h=im.size
    # Work in premultiplied color to prevent dark halos on transparent edges.
    small=im.resize((round(w/grain),round(h/grain)),Image.Resampling.BOX)
    a=small.getchannel("A")
    rgb=small.convert("RGB").filter(ImageFilter.UnsharpMask(radius=.65,percent=45,threshold=4))
    v=np.asarray(rgb,dtype=np.int16)
    # Restrained channel clustering instead of a forced tiny color palette.
    v=np.minimum(255,((v+3)//6)*6).astype(np.uint8)
    result=Image.fromarray(v,"RGB").convert("RGBA")
    result.putalpha(a)
    return result

def main():
    src,raw,out=map(Path,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True)
    m=json.loads((src/"manifest.json").read_text())
    assert m["kind"]=="coastal-master-polish-v007-not-approved-game-art"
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
        original=Image.open(src/name).convert("RGBA")
        pixel(original,2).resize(original.size,Image.Resampling.NEAREST).save(out/name)
    original=Image.open(src/"sea-overview.png").convert("RGB")
    samples=Image.new("RGB",(1120,820),(23,35,43))
    d=ImageDraw.Draw(samples)
    # Comparison of actual same render and three grain settings at same size.
    for i,(label,grain) in enumerate([("Original",1),("HD pixel 2 px",2),("3 px test",3),("4 px test",4)]):
        sample=original if grain==1 else pixel(original,grain).resize(original.size,Image.Resampling.NEAREST).convert("RGB")
        sample=sample.resize((560,400),Image.Resampling.LANCZOS if grain==1 else Image.Resampling.NEAREST)
        x=(i%2)*560;y=(i//2)*410
        samples.paste(sample,(x,y));d.rectangle((x+7,y+7,x+145,y+27),fill=(20,30,35))
        d.text((x+13,y+11),label,fill=(245,245,245))
    samples.save(out/"pixel-comparison.jpg",quality=96)
    m["upstream"]={"version":"v007","run_id":47560926410,"commit":"19f038fdbaa86c26d99cef78daabcf94a35e7a2a","manifest_sha256":source_digest}
    m["kind"]="coastal-master-hd-pixel-v008-review-only"
    m["pixel_assets"]={"grain_native_px":2,"texture_size":[560,400],"native_size":[1120,800],
        "anchor_native_px":[560,400],"texture_scale":2,"texture_filter":"nearest","mirrored_to_game_projection":True,
        "baked_review_grid":False,"sea_baked_into_runtime_texture":False,"fixed_turns":[0,1,2,3],
        "limitations":"Four stationary headings only; intermediate rotation, depth layers, water animation and mobile performance not yet implemented."}
    m["files"]={}
    (out/"manifest.json").write_text(json.dumps(m,indent=2)+"\n")
if __name__=="__main__":main()
