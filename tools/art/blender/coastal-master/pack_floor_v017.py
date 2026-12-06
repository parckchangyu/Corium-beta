"""Combine new ground renders with verified v015 modular props.
Retain the exact regular planar 8x8 grid independently of surface heights."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageOps,ImageFilter
import sys,json,hashlib,shutil,math
import numpy as np
src,props,raw,out,prev=map(Path,sys.argv[1:6])
m=json.loads((props/"manifest.json").read_text())
base=json.loads((src/"manifest.json").read_text())
assert m["kind"]=="coastal-master-props-v015-review-only" and base["kind"]=="coastal-master-beach-v014-review-only"
for root,man in ((src,base),(props,m)):
    for name,h in man["files"].items():assert hashlib.sha256((root/name).read_bytes()).hexdigest()==h,name
for name in ("coastal-props.webp","corium-glow.webp","prop-atlas.json","prop-models.json","prop-sheet.png","coastal-props-v015.blend","stage-layouts.json","grid-contract.json","coast-remodel.json","surface-profile.json"):
    shutil.copy2(props/name,out/name)
# Native 2px cluster scale, sharper explicit channel clusters. This is
# a pixel-art rendering pipeline, not a single flat concept screenshot.
def pixel(im):
    small=im.convert("RGBA").resize((560,400),Image.Resampling.BOX);a=small.getchannel("A")
    rgb=small.convert("RGB").filter(ImageFilter.UnsharpMask(radius=.70,percent=48,threshold=3))
    v=np.asarray(rgb,dtype=np.int16)
    v=np.minimum(255,((v+3)//6)*6).astype(np.uint8)
    result=Image.fromarray(v,"RGB").convert("RGBA");result.putalpha(a);return result
def project(x,y,a):
    c,s=math.cos(a),math.sin(a)
    return (560+42*(x*(c+s)+y*(s-c)),400+23*(x*(c-s)+y*(c+s)))
for turn in range(4):
    im=ImageOps.mirror(Image.open(raw/f"clean-{turn:02d}.png").convert("RGBA"))
    assert im.size==(1120,800) and im.getchannel("A").getextrema()==(0,255)
    im.save(out/f"clean-source-{turn:02d}.png")
    texture=pixel(im);texture.save(out/f"terrain-{turn:02d}.webp",lossless=True,method=6)
    # Use the actual new sea/terrain render with old conformal grid hidden
    # by the renderer; draw a perfectly regular 8x8 planar review overlay.
    bg=ImageOps.mirror(pixel(Image.open(raw/f"painted-{turn:02d}.png")).resize((1120,800),Image.Resampling.NEAREST))
    overlay=Image.new("RGBA",bg.size);d=ImageDraw.Draw(overlay)
    a=turn*math.pi/2
    for k in range(9):
        q=-4+k
        d.line([project(q,-4,a),project(q,4,a)],fill=(36,42,25,135),width=1)
        d.line([project(-4,q,a),project(4,q,a)],fill=(36,42,25,135),width=1)
    bg.alpha_composite(overlay)
    ImageOps.mirror(bg).save(out/("sea-overview.png" if turn==0 else f"sea-view-{turn:02d}.png"))
# Native-size before/after and enlarged closeup preserve actual pixel detail.
old=Image.open(prev/"sea-view-02.png").convert("RGB")
new=Image.open(out/"sea-view-02.png").convert("RGB")
new.save(out/"beach-overview.png")
compare=Image.new("RGB",(1120,430),(22,33,37));d=ImageDraw.Draw(compare)
for i,(label,im) in enumerate([("V016 - scattered micro-detail",old),("V017 - illustrated ground",new)]):
    compare.paste(im.resize((560,400),Image.Resampling.LANCZOS),(560*i,30));d.text((560*i+12,10),label,fill=(240,244,234))
compare.save(out/"floor-comparison.jpg",quality=96)
zoom=Image.new("RGB",(1120,650),(22,33,37));d=ImageDraw.Draw(zoom)
for i,(label,im) in enumerate([("V016 floor / 2x detail",old),("V017 floor / 2x detail",new)]):
    crop=im.crop((420,245,700,555)).resize((560,620),Image.Resampling.NEAREST)
    zoom.paste(crop,(560*i,30));d.text((560*i+12,10),label,fill=(240,244,234))
zoom.save(out/"floor-detail.png")
m["kind"]="coastal-master-floor-v017-review-only"
m["upstream"]={"version":"v015","run_id":47608475626,"commit":"f38795b5686b98d0dc55940a7f23364ca7cec044","manifest_sha256":hashlib.sha256((props/"manifest.json").read_bytes()).hexdigest()}
m["floor_geometry_source"]={"version":"v014","run_id":47605694183,"commit":"9b9d88f31f4ec534a422ab071aaec26f1934f59f"}
m["floor_polish"]=json.loads((out/"floor-polish.json").read_text())
m["art_comparison_source"]={"run_id":47610024611,"commit":"ea1287d102a3c4753d8e458ddc61f680162ba652"}
m["terrain_byte_identical"]=False
m["props_byte_identical"]=all(hashlib.sha256((out/n).read_bytes()).hexdigest()==m["files"][n] for n in ("coastal-props.webp","corium-glow.webp","prop-atlas.json","stage-layouts.json","grid-contract.json"))
assert m["props_byte_identical"]
m["files"]={}
(out/"manifest.json").write_text(json.dumps(m,indent=2)+"\n")
