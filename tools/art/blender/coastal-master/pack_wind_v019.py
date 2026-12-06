"""Pack sparse rendered wind patches on separate static land, preserve v018 water.
Actual Blender render RGB patches, not independently shaded cutout sprites."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageOps,ImageFilter
import json,hashlib,math,sys,shutil
import numpy as np
src,motion,raw,out=map(Path,sys.argv[1:5])
a=json.loads((src/"manifest.json").read_text());b=json.loads((motion/"motion-manifest.json").read_text())
assert a["kind"]=="coastal-master-floor-v017-review-only" and b["source_run"]==47612069193
for p,m in ((src,a),(motion,b)):
    for n,h in m["files"].items():assert hashlib.sha256((p/n).read_bytes()).hexdigest()==h,n
assert a["grid_contract"]["cells"]==64 and b["terrain_and_props_unchanged"]
rig=json.loads((out/"wind-rig.json").read_text())
assert rig["geometry_before"]==rig["geometry_after"] and rig["root_lock_verified"]
W,H=560,400;N=12;TAU=math.tau
# Exact v018 independent assets stay byte-identical.
for name in b["files"]:
    if name=="coastal-motion.gif" or name.startswith("motion-view-"):continue
    shutil.copy2(motion/name,out/name)
meta=json.loads((out/"prop-atlas.json").read_text())["assets"];stage=a["stage_layouts"]["stages"][0]
props=Image.open(out/"coastal-props.webp").convert("RGBA");glow=Image.open(out/"corium-glow.webp").convert("RGBA")
waves=Image.open(out/"water-waves.webp").convert("RGBA")
wv=[np.asarray(waves.crop((i%6*192,i//6*192,(i%6+1)*192,(i//6+1)*192))) for i in range(24)]
YY,XX=np.indices((H,W),dtype=np.float32)
water_z=-1.03*42*math.sqrt(2)*math.cos(math.asin(23/42))
checks=[];previews=[];close=[]
for turn in range(4):
    angle=turn*TAU/4;c,s=math.cos(angle),math.sin(angle)
    def project(x,y,z=0):return (280+21*(x*(c+s)+y*(s-c)),200+11.5*(x*(c-s)+y*(c+s))-z/2)
    # Read projected actual animated meshes. Union rest and all phases,
    # with a two pixel antialias/contact fringe. This mask is conservative;
    # occlusion itself is resolved by the actual full Blender renders.
    data=np.load(raw/f"projected-{turn:02d}.npz")
    mask=Image.new("L",(W,H));d=ImageDraw.Draw(mask)
    for pp in data["points"]:
        start=0
        for n in data["face_sizes"]:
            ix=data["indices"][start:start+n];start+=n
            d.polygon([tuple(p) for p in pp[ix]],fill=255)
    mask=mask.filter(ImageFilter.MaxFilter(5))
    mask=np.asarray(mask)>0
    land=np.asarray(Image.open(out/f"land-mask-{turn:02d}.png").convert("L"))>0
    board=Image.new("L",(W,H));dr=ImageDraw.Draw(board)
    dr.polygon([project(x,y) for x,y in [(-4,-4),(4,-4),(4,4),(-4,4)]],fill=255)
    board=np.asarray(board.filter(ImageFilter.MaxFilter(5)))>0
    mask=mask&land&~board
    assert mask.sum()>10 and not np.any(mask&board)
    maskim=Image.fromarray((mask*255).astype(np.uint8));maskim.save(out/f"foliage-mask-{turn:02d}.png")
    bb=maskim.getbbox();assert bb
    l,t,r,bt=bb;w=r-l;h=bt-t
    assert w*4<=2240 and h*3<=1200
    base=Image.open(out/f"visible-land-{turn:02d}.webp").convert("RGBA")
    old=np.array(base);clean=np.array(ImageOps.mirror(Image.open(raw/f"no-foliage-{turn:02d}.png").convert("RGBA")))
    assert clean.shape==old.shape
    clean_base=old.copy();clean_base[mask,:3]=clean[mask,:3]
    assert np.array_equal(clean_base[~mask],old[~mask])
    clean_im=Image.fromarray(clean_base,"RGBA")
    clean_im.save(out/f"wind-clean-land-{turn:02d}.webp",lossless=True,method=6)
    frames=[];atlas=Image.new("RGBA",(w*4,h*3));fr=[]
    for i in range(N):
        im=ImageOps.mirror(Image.open(raw/f"wind-{turn:02d}-{i:02d}.png").convert("RGBA"))
        ar=np.array(im);ar[:,:,3]=np.where(mask,255,0).astype(np.uint8);ar[~mask,:3]=0
        piece=Image.fromarray(ar,"RGBA").crop(bb)
        xx=(i%4)*w;yy=(i//4)*h
        atlas.alpha_composite(piece,(xx,yy));frames.append(piece)
        fr.append({"rect":[xx,yy,w,h],"offset":[l,t]})
    atlas.save(out/f"wind-patches-{turn:02d}.webp",lossless=True,method=6)
    unique=len({hashlib.sha256(f.tobytes()).hexdigest() for f in frames})
    assert unique>=3,(turn,unique)
    # Preserve the exact v018 independent water/foam animation at the
    # same plane and same stage coords, then overlay wind patches.
    waterbase=np.array(Image.open(out/f"water-base-{turn:02d}.webp").convert("RGB"),dtype=np.float32)
    vx=(2*(XX+.5)-560)/42;vy=(2*(YY+.5)-400+water_z)/23
    x=((c+s)*vx+(c-s)*vy)/2;y=((s-c)*vx+(c+s)*vy)/2
    wx=np.floor(x/8*192).astype(int)%192;wy=np.floor(y/8*192).astype(int)%192
    shores=[]
    for site,(tt,dd) in {"A":(-x,y-4),"B":(y,x-4),"C":(x,-y-4),"D":(-y,-x-4)}.items():
        ts,ds=np.array(b["foam"]["samples"][site]).T
        d=dd-np.interp(tt,ts,ds);fade=np.clip(np.minimum(tt-ts[0],ts[-1]-tt)/.27,0,1)
        shores.append((tt,d,fade))
    overlay=Image.new("RGBA",(W,H));d=ImageDraw.Draw(overlay)
    for k in range(9):
        q=k-4;d.line([project(q,-4),project(q,4)],fill=(40,46,30,115),width=1);d.line([project(-4,q),project(4,q)],fill=(40,46,30,115),width=1)
    objects=[]
    for kind,key in (("mine","mines"),("obstacle","obstacles")):
        for j,(ix,iy) in enumerate(stage[key]):
            p=project(ix-3.5,iy-3.5,a["height_px"][iy][ix]);f=meta[f"{kind}-{j%3:02d}"]["frames"][2*turn%8]
            rx,ry,rw,rh=f["rect"];sprite=props.crop((rx,ry,rx+rw,ry+rh));objects.append((p,sprite,(round(p[0]-36),round(p[1]-50)),kind,j))
    objects.sort(key=lambda v:v[0][1])
    # Find most visibly moving region for the zoom review, independently
    # of water and mine animation.
    delta=np.max(np.stack([np.array(f)[:,:,:3] for f in frames]).astype(np.int16),axis=0)-np.min(np.stack([np.array(f)[:,:,:3] for f in frames]).astype(np.int16),axis=0)
    score=delta.mean(2)*(np.array(frames[0])[:,:,3]>0)
    py,px=np.unravel_index(np.argmax(score),score.shape)
    cx=min(W-44,max(44,l+px));cy=min(H-36,max(36,t+py))
    local=[]
    for i in range(24):
        q=wv[i][wy,wx];alpha=q[:,:,3:4]/255.;color=waterbase*(1-alpha)+q[:,:,:3]*alpha
        fo=np.zeros((H,W),np.float32)
        for tt,dd,fade in shores:
            for off in (0,.5):
                phase=(i/24+off)%1;pos=.45-.41*phase
                band=np.maximum(0,1-np.abs(dd-pos-.035*np.sin(tt*8+TAU*phase))/.060)
                broken=np.clip((np.sin(tt*17+TAU*phase)+.55*np.sin(tt*32-TAU*phase)+.45)*.7,0,1)
                fo=np.maximum(fo,band*fade*broken*math.sin(math.pi*phase)*.72*(dd>0))
        fo*=~land;fo=np.round(fo*12)/12
        color=color*(1-fo[:,:,None])+np.array([202,238,225])*fo[:,:,None]
        bg=Image.fromarray(np.clip(color,0,255).astype(np.uint8),"RGB").convert("RGBA")
        bg.alpha_composite(clean_im);bg.alpha_composite(frames[i//2],(l,t));bg.alpha_composite(overlay)
        for p,sprite,xy,kind,j in objects:
            if kind=="mine":
                k=(int(i*16/24)+j*2)%8;bg.alpha_composite(glow.crop((72*k,0,72*(k+1),72)),xy)
            bg.alpha_composite(sprite,xy)
        local.append(bg.convert("RGB"))
    local[0].resize((1120,800),Image.Resampling.NEAREST).save(out/f"wind-view-{turn:02d}.png")
    if turn==2:
        previews=local
        close=[im.crop((cx-44,cy-36,cx+44,cy+36)).resize((440,360),Image.Resampling.NEAREST) for im in local]
    checks.append({"turn":turn,"patch_pixels":int(mask.sum()),"unique_foliage_frames":unique,"protected_board_overlap_pixels":int(np.sum(mask&board)),"base_outside_patch_unchanged":True,"atlas":f"wind-patches-{turn:02d}.webp","atlas_size":[w*4,h*3],"frame_rects":fr,"visible_land_source":"v018"})
assert previews and close
def gif(seq,name,size):
    seq=[im.resize(size,Image.Resampling.NEAREST) for im in seq]
    seq[0].save(out/name,save_all=True,append_images=seq[1:],duration=[170 if i%3 else 160 for i in range(24)],loop=0,optimize=False,disposal=2)
gif(previews,"coastal-wind.gif",(840,600))
gif(close,"wind-detail.gif",(440,360))
for n in b["files"]:
    if n=="coastal-motion.gif" or n.startswith("motion-view-"):continue
    assert hashlib.sha256((out/n).read_bytes()).hexdigest()==b["files"][n]
report={"source_run":47613427736,"source_commit":"97a3369a02c262a1a5e999978c6b439e9f630986","grid":[8,8],"cells":64,"rig":rig,"frames":N,"loop_ms":4000,"water_props_unchanged":True,"views":checks,"scope":"actual animated Blender geometry rendered into local RGB patch atlases; water/land approximation from v018, 4 stationary headings; unchanged tactical cells; no runtime integration"}
report["files"]={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in out.iterdir() if p.is_file() and p.name!="wind-manifest.json"}
(out/"wind-manifest.json").write_text(json.dumps(report,indent=2)+"\n")
print("V019 verified local wind layers",[(v["turn"],v["patch_pixels"],v["unique_foliage_frames"]) for v in checks],flush=True)
