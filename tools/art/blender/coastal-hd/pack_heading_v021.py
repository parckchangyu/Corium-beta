"""Package real HD renders as sparse, independent, bounded-size layers.
The 1120x800 native world canvas is unchanged; HD land has density 2."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFilter
from scipy.ndimage import distance_transform_edt
import numpy as np,json,hashlib,sys,math
raw,out=map(Path,sys.argv[1:3]);turn=int(sys.argv[3]);out.mkdir(parents=True,exist_ok=True)
W,H=2240,1600;N=12;angle=turn*math.pi/2;c,s=math.cos(angle),math.sin(angle)
report=json.loads((raw/"art-report.json").read_text())
assert report["heading"]==turn and report["resolution"]==[W,H] and report["geometry_before"]==report["geometry_after"]
def native(name):
    im=ImageOps.mirror(Image.open(raw/name).convert("RGBA"));assert im.size==(W,H),name
    return im
def crisp(im):
    # A real native render, not upsampling. Very restrained pixel-level
    # microcontrast only, on opaque interior pixels; preserve soft alpha.
    a=im.getchannel("A");rgb=im.convert("RGB")
    detail=rgb.filter(ImageFilter.UnsharpMask(radius=.7,percent=48,threshold=3))
    rgb.paste(detail,mask=a.point(lambda x:255 if x==255 else 0))
    rgb.putalpha(a);return rgb
base=crisp(native("land-00.png"))
alpha=np.asarray(base.getchannel("A"));land=alpha>=250
assert .15<land.mean()<.82,(turn,float(land.mean()))
def project(x,y,z=0):return (1120+84*(x*(c+s)+y*(s-c)),800+46*(x*(c-s)+y*(c+s))-2*z)
board=Image.new("L",(W,H));d=ImageDraw.Draw(board)
d.polygon([project(x,y) for x,y in [(-4,-4),(4,-4),(4,4),(-4,4)]],fill=255)
board=np.asarray(board.filter(ImageFilter.MaxFilter(9)))>0
assert float(land[board].mean())>.995,("board depth clip",turn)
# Sparse projected actual rig coverage. Ground below all 64 tiles remains
# immutable during motion. Include a few pixels of antialias margin.
data=np.load(raw/"wind-projected.npz")
maskim=Image.new("L",(W,H));d=ImageDraw.Draw(maskim)
for points in data["points"]:
    pos=0
    for n in data["face_sizes"]:
        d.polygon([tuple(x) for x in points[data["indices"][pos:pos+n]]],fill=255);pos+=n
mask=(np.asarray(maskim.filter(ImageFilter.MaxFilter(9)))>0)&land&~board
initial_mask_count=int(mask.sum())
for i in range(1,N):
    a=np.asarray(native(f"land-{i:02d}.png").getchannel("A"))
    mask&=a>=250
assert mask.sum()>100 and not np.any(mask&board)
# Crop small connected portions in a fixed grid. Trim each box to its
# real alpha extent, then pack with safe transparent two-pixel gutters.
tiles=[]
for y in range(0,H,64):
    for x in range(0,W,64):
        sub=mask[y:min(y+64,H),x:min(x+64,W)]
        if not sub.any():continue
        yy,xx=np.nonzero(sub)
        tiles.append((x+int(xx.min()),y+int(yy.min()),x+int(xx.max())+1,y+int(yy.max())+1))
assert len(tiles)<450,len(tiles)
# Atlas layout is shared across all phases. Try several deterministic
# shelf widths and choose the smallest actual allocated texture footprint.
items=[(i,k,(r-l)+4,(b-t)+4) for i in range(N) for k,(l,t,r,b) in enumerate(tiles)]
items.sort(key=lambda v:(-v[3],-v[2],v[0],v[1]))
def layout(width):
    slots={};x=y=h=0
    for i,k,w,hh in items:
        if x+w>width:y+=h;x=0;h=0
        slots[(i,k)]=(x+2,y+2);x+=w;h=max(h,hh)
    height=y+h
    return width,height,slots
choices=[layout(x) for x in (1024,1536,2048,2560,3072,4096)]
aw,ah,slots=min((v for v in choices if v[1]<=4096),key=lambda v:v[0]*v[1])
assert aw*ah<=5_000_000,("wind texture budget",aw,ah)
atlas=Image.new("RGBA",(aw,ah));frames=[];unique=set()
for i in range(N):
    im=base if i==0 else crisp(native(f"land-{i:02d}.png"))
    rects=[];digest=hashlib.sha256()
    for k,(l,t,r,b) in enumerate(tiles):
        ar=np.array(im.crop((l,t,r,b)))
        local=mask[t:b,l:r]
        assert np.all(ar[:,:,3][local]>=240),("wind border coverage",i,k)
        ar[:,:,3]=np.where(local,255,0).astype(np.uint8);ar[~local,:3]=0
        piece=Image.fromarray(ar,"RGBA");xx,yy=slots[(i,k)]
        atlas.paste(piece,(xx,yy))
        rects.append({"rect":[xx,yy,r-l,b-t],"offset":[l,t]})
        digest.update(ar.tobytes())
    unique.add(digest.hexdigest());frames.append(rects)
assert len(unique)>=6
base.save(out/f"wind-clean-land-{turn:02d}.webp",lossless=True,method=4)
atlas.save(out/f"wind-patches-{turn:02d}.webp",lossless=True,method=4)
# Preserve actual shallow-water beauty at a lighter 1120x800 resolution.
# Replace land RGB behind opaque mask so wave compositing cannot duplicate
# a shore silhouette. Use the real holdout, never infer water from RGB.
sea=native("sea.png").convert("RGB").resize((1120,800),Image.Resampling.LANCZOS)
ar=np.array(sea);lm=np.asarray(base.getchannel("A").resize((1120,800),Image.Resampling.BOX))>8
indices=distance_transform_edt(lm,return_distances=False,return_indices=True)
ar[lm]=ar[indices[0][lm],indices[1][lm]]
water=Image.fromarray(ar,"RGB").convert("RGBA")
yy,xx=np.indices((800,1120));d=np.minimum.reduce([xx,yy,1119-xx,799-yy]);a=np.minimum(d/44,1);a=a*a*(3-2*a)
water.putalpha(Image.fromarray(np.round(a*255).astype(np.uint8)))
water.save(out/f"water-base-{turn:02d}.webp",quality=91,method=4)
# Actual whole-scene proof at source resolution; grid is only a review overlay.
proof=native("sea.png");overlay=Image.new("RGBA",(W,H));d=ImageDraw.Draw(overlay)
for k in range(9):
    q=k-4;d.line([project(q,-4),project(q,4)],fill=(32,46,32,125),width=2);d.line([project(-4,q),project(4,q)],fill=(32,46,32,125),width=2)
proof.alpha_composite(overlay);proof.save(out/f"hd-view-{turn:02d}.png")
report.update({"land_density":2,"land_pixels":int(land.sum()),"protected_board_overlap_pixels":int((mask&board).sum()),"board_alpha_coverage":float(land[board].mean()),"patch_pixels":int(mask.sum()),"frozen_water_edge_pixels":initial_mask_count-int(mask.sum()),"wind_regions_per_frame":len(tiles),"unique_wind_frames":len(unique),"atlas_size":[aw,ah],"windFrames":frames})
if (raw/"coastal-hd-v021.blend").exists():
    import shutil
    shutil.copy2(raw/"coastal-hd-v021.blend",out/"coastal-hd-v021.blend")
report["files"]={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in out.iterdir() if p.is_file()}
(out/"heading.json").write_text(json.dumps(report,indent=2)+"\n")
print("HD packed",turn,"land",base.size,"wind",atlas.size,"regions",len(tiles),"unique phases",len(unique),flush=True)
