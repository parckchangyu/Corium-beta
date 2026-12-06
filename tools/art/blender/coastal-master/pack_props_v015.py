"""Package independent lossless textures, eight-phase glow, exact 64-cell
orthographic preview and stage placement data. All source terrain bytes stay intact."""
from pathlib import Path
import sys,json,hashlib,shutil,math
from PIL import Image,ImageOps,ImageDraw,ImageFilter
import numpy as np
src,raw,out=map(Path,sys.argv[1:4])
m=json.loads((src/"manifest.json").read_text())
assert m["kind"]=="coastal-master-beach-v014-review-only"
for name,h in m["files"].items():assert hashlib.sha256((src/name).read_bytes()).hexdigest()==h,name
for i in range(4):
    for name in [f"terrain-{i:02d}.webp",f"clean-source-{i:02d}.png"]:shutil.copy2(src/name,out/name)
for name in ("coast-remodel.json","surface-profile.json"):shutil.copy2(src/name,out/name)
kit=json.loads((out/"prop-models.json").read_text())
rows=list(kit["assets"]);assert len(rows)==6
atlas=Image.new("RGBA",(8*72,6*72))
meta={}
sheet=Image.new("RGB",(6*144,178),(21,36,43));d=ImageDraw.Draw(sheet)
for j,name in enumerate(rows):
    frames=[]
    for i in range(8):
        im=ImageOps.mirror(Image.open(raw/f"{name}-{i:02d}.png").convert("RGBA")).resize((72,72),Image.Resampling.BOX)
        a=im.getchannel("A");assert a.getextrema()==(0,255)
        bb=a.getbbox();assert bb and bb[0]>1 and bb[1]>1 and bb[2]<71 and bb[3]<71,(name,i,bb)
        rgb=im.convert("RGB").filter(ImageFilter.UnsharpMask(radius=.65,percent=55,threshold=3))
        ar=np.asarray(rgb,dtype=np.int16);ar=np.minimum(255,((ar+2)//4)*4).astype(np.uint8)
        im=Image.fromarray(ar,"RGB").convert("RGBA");im.putalpha(a)
        atlas.alpha_composite(im,(i*72,j*72))
        frames.append({"rect":[i*72,j*72,72,72],"anchor":[36,50],"crown_native_px":2*bb[1]-100,"alpha_bounds":bb})
        if i==0:sheet.paste(im.resize((144,144),Image.Resampling.NEAREST),(j*144,18),im.resize((144,144),Image.Resampling.NEAREST))
    meta[name]={"frames":frames,**kit["assets"][name]}
    d.text((j*144+9,5),name,fill=(239,243,240))
atlas.save(out/"coastal-props.webp",lossless=True,method=6);sheet.save(out/"prop-sheet.png")
# Independent loopable light effect, no physical collision.
glow=Image.new("RGBA",(8*72,72))
yy,xx=np.indices((72,72));r=np.sqrt(((xx-36)/18)**2+((yy-50)/9)**2)
for i in range(8):
    phase=i*math.tau/8;alpha=np.clip(1-r,0,1)**1.8*(75+22*math.sin(phase))
    a=np.zeros((72,72,4),np.uint8);a[:,:,:3]=(185,76,245);a[:,:,3]=alpha.astype(np.uint8)
    glow.alpha_composite(Image.fromarray(a,"RGBA"),(i*72,0))
glow.save(out/"corium-glow.webp",lossless=True,method=6)
# Preserve exact terrain and draw a planar tactical grid separate from art.
# Fixed shape rule: every cell is one equal unit square, height-independent.
grid_report={"width":8,"height":8,"cells":64,"coordinate_domain":[0,7],"cell_world_size":[1,1],"height_affects_foot_anchor_only":True,"grid_plane_relative_native_z":0,"terrain_center_heights_px":m["height_px"],"tested_headings":16,"cells_per_heading":64}
def project(x,y,a,z=0):
    c,s=math.cos(a),math.sin(a)
    return (560+42*(x*(c+s)+y*(s-c)),400+23*(x*(c-s)+y*(c+s))-z)
for h in range(16):
    a=h*math.pi/8
    for y in range(8):
        for x in range(8):
            pts=[project(x-4+dx,y-4+dy,a) for dx,dy in ((0,0),(1,0),(1,1),(0,1))]
            area=abs(sum(pts[i][0]*pts[(i+1)%4][1]-pts[(i+1)%4][0]*pts[i][1] for i in range(4)))*.5
            assert abs(area-42*46)<1e-7
            # All centers round trip through the same uniform grid inverse,
            # irrespective of each physical foot height.
            px,py=project(x-3.5,y-3.5,a);vx=(px-560)/42;vy=(py-400)/23
            ix=((math.cos(a)+math.sin(a))*vx+(math.cos(a)-math.sin(a))*vy)/2+3.5
            iy=((math.sin(a)-math.cos(a))*vx+(math.cos(a)+math.sin(a))*vy)/2+3.5
            assert abs(ix-x)<1e-8 and abs(iy-y)<1e-8
grid_report["equal_area_native_px2"]=1932
grid_report["projection_checks"]=16*64
(out/"grid-contract.json").write_text(json.dumps(grid_report,indent=2)+"\n")
# Sea context from the exact v014 review with old grid covered by the
# clean, opaque terrain render. Do not modify or re-render the master.
for turn in range(4):
    name="sea-overview.png" if turn==0 else f"sea-view-{turn:02d}.png"
    bg=ImageOps.mirror(Image.open(src/name).convert("RGBA"))
    clean=Image.open(src/f"terrain-{turn:02d}.webp").convert("RGBA").resize((1120,800),Image.Resampling.NEAREST)
    bg.alpha_composite(clean)
    overlay=Image.new("RGBA",bg.size);draw=ImageDraw.Draw(overlay)
    a=turn*math.pi/2
    for k in range(9):
        q=-4+k
        draw.line([project(q,-4,a),project(q,4,a)],fill=(40,47,32,112),width=1)
        draw.line([project(-4,q,a),project(4,q,a)],fill=(40,47,32,112),width=1)
    bg.alpha_composite(overlay)
    # Existing fixed layout mirrors Blender orientation, so save it back
    # in that convention. These are review layers, not runtime textures.
    ImageOps.mirror(bg).save(out/name)
# Actual stage data independently extracted by Node from latest pinned main.
layout=json.loads((out/"stage-layouts.json").read_text())
assert layout["grid"]==[8,8] and len(layout["stages"])==5
(out/"prop-atlas.json").write_text(json.dumps({"image":"coastal-props.webp","texture_size":[576,432],"frame_size":[72,72],"native_scale":2,"heading_count":8,"assets":meta,"glow":{"image":"corium-glow.webp","frames":8,"frame_size":[72,72],"anchor":[36,50],"loop_seconds":2.4,"collision":False},"placement":"read current stage mine/obstacle positions, never baked into terrain","grid_contract":"grid-contract.json","runtime_integration_pending":True},indent=2)+"\n")
m["kind"]="coastal-master-props-v015-review-only"
m["upstream"]={"version":"v014","run_id":47605694183,"commit":"9b9d88f31f4ec534a422ab071aaec26f1934f59f","manifest_sha256":hashlib.sha256((src/"manifest.json").read_bytes()).hexdigest()}
m["grid_contract"]=grid_report;m["prop_models"]=kit;m["stage_layouts"]=layout
m["terrain_byte_identical"]=all(hashlib.sha256((out/f"terrain-{i:02d}.webp").read_bytes()).hexdigest()==m["files"][f"terrain-{i:02d}.webp"] for i in range(4))
assert m["terrain_byte_identical"]
m["files"]={}
(out/"manifest.json").write_text(json.dumps(m,indent=2)+"\n")
