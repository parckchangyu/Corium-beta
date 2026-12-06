"""Fixed-camera visual review using existing CORIUM carrier sprites, not proxy hulls.
No game edits. All coordinates are CSS pixels in the current 844x390 default view.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps, ImageFilter, ImageChops, ImageFont
from itertools import combinations
import hashlib,json,math,sys
import numpy as np

out=Path(sys.argv[1]);m=json.loads((out/"manifest.json").read_text())
root=Path("dist/territos/v17/figures")
atlas=Image.open(root/"berths.webp").convert("RGBA")
assert atlas.width>=1248 and atlas.height>=642
W,H=844,390
fit=max(.15,min((W-60-9)/960,(H-34-30)/520))
S=fit*1.42
CX=round(W*.5*2)/2
CY=round(((34+H-30)*.5-32*fit+min(22,H*.035))*2)/2
height=m["height_px"]
prop_atlas=Image.open(out/"coastal-props.webp").convert("RGBA")
prop_meta=json.loads((out/"prop-atlas.json").read_text())["assets"]
prop_stage=json.loads((out/"stage-layouts.json").read_text())["stages"][0]
glow_atlas=Image.open(out/"corium-glow.webp").convert("RGBA")
dirs=[(0,1),(1,0),(0,-1),(-1,0)]
resampling=Image.Resampling.LANCZOS

def project(x,y,z,turn):
    a=turn*math.pi/2;c,s=math.cos(a),math.sin(a)
    return (CX+42*S*(x*(c+s)+y*(s-c)),CY+S*(23*(x*(c-s)+y*(c+s))-z))

def masks(turn):
    field=Image.new("L",(W,H));d=ImageDraw.Draw(field)
    # Protect the complete rigid tile tops AND standing figures/HP indicators.
    # Conservative 48x60 native-pixel figure+HUD envelope at every cell.
    for y in range(8):
        for x in range(8):
            z=height[y][x];a=x-3.5;b=y-3.5
            d.polygon([project(a+dx,b+dy,0,turn) for dx,dy in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],fill=255)
            d.polygon([project(a+dx,b+dy,z,turn) for dx,dy in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],fill=255)
            px,py=project(a,b,z,turn)
            d.rectangle((px-24*S,py-60*S,px+24*S,py+5*S),fill=255)
    # Protect visible object silhouettes in addition to all 64 cells.
    for p,im,xy,kind,x,y in prop_positions(turn,prop_stage):
        a=im.getchannel("A").point(lambda q:255 if q>=12 else 0)
        mask=Image.new("L",(W,H));mask.paste(a,xy);field=ImageChops.lighter(field,mask)
    return field.filter(ImageFilter.MaxFilter(5))

def sprites(site,turn,factor):
    frame=(8-16*(site+turn))%64
    col=(frame-8)//16
    scale=S*factor
    imgs=[atlas.crop((col*312,row*214,(col+1)*312,(row+1)*214)).resize(
        (round(312*scale),round(214*scale)),resampling) for row in range(3)]
    merged=imgs[0].getchannel("A")
    for im in imgs[1:]:merged=ImageChops.lighter(merged,im.getchannel("A"))
    # Allow normal hover bob and slight roll without touching the safe zone.
    merged=merged.point(lambda v:255 if v>=12 else 0).filter(ImageFilter.MaxFilter(9))
    box=merged.getbbox();assert box
    return {"mask":np.asarray(merged.crop(box))>0,"images":[im.crop(box) for im in imgs],
            "origin":(156*scale-box[0],132*scale-box[1]),"frame":frame}

# Props and glow are independent. Same logical coordinate and visual
# standing height as the approved surface; never offset the cell itself.
def prop_sprite(x,y,kind,turn,index):
    name=kind+"-%02d"%(index%3)
    meta=prop_meta[name]["frames"][(2*turn)%8];rx,ry,rw,rh=meta["rect"]
    im=prop_atlas.crop((rx,ry,rx+rw,ry+rh))
    return im.resize((round(144*S),round(144*S)),Image.Resampling.NEAREST)
def prop_positions(turn,stage):
    values=[]
    for kind,key in (("mine","mines"),("obstacle","obstacles")):
        for index,(x,y) in enumerate(stage[key]):
            p=project(x-3.5,y-3.5,height[y][x],turn)
            im=prop_sprite(x,y,kind,turn,index)
            xy=(round(p[0]-72*S),round(p[1]-100*S))
            values.append((p,im,xy,kind,x,y))
    return sorted(values,key=lambda v:v[0][1])
def draw_props(bg,turn,stage):
    for p,im,xy,kind,x,y in prop_positions(turn,stage):
        if kind=="mine":
            gl=glow_atlas.crop((0,0,72,72)).resize(im.size,Image.Resampling.NEAREST)
            bg.alpha_composite(gl,xy)
        bg.alpha_composite(im,xy)
def candidates(protected,site,turn,factor):
    sp=sprites(site,turn,factor);sm=sp["mask"];sh,sw=sm.shape
    # Correlation gives the exact count of overlapping occupied pixels for
    # every valid translation. Numerical FFT error is rounded to integers.
    p=np.asarray(protected)>0
    shape=(H+sh-1,W+sw-1)
    con=np.fft.irfft2(np.fft.rfft2(p,shape,axes=(0,1))*np.fft.rfft2(sm[::-1,::-1],shape,axes=(0,1)),shape,axes=(0,1))
    overlap=np.rint(con[sh-1:H,sw-1:W]).astype(np.int32)
    yy,xx=np.indices(overlap.shape)
    ax=xx+sp["origin"][0];ay=yy+sp["origin"][1]
    dx,dy=dirs[site]
    g=m["hover_anchors"][site]["terrain_bound"]*42*math.sqrt(2)*math.cos(math.asin(23/42))
    ideal=project(dx*5.15,dy*5.15,g+16,turn)
    ground=project(dx*5.15,dy*5.15,0,turn)
    # Keep each carrier on its correct visible flank and near the original
    # nominal position. The same four anchors are used regardless of enemy site.
    valid=(overlap==0)&(xx>=3)&(yy>=3)&(xx+sw<=W-3)&(yy+sh<=H-3)
    valid &= ((ax-CX)*(ground[0]-CX)>0)&((ay-CY)*(ground[1]-CY)>-12*abs(ground[1]-CY))
    # Do not let a nominal site jump across the board to another flank.
    valid &= ((ax-CX)*(ground[0]-CX)+(ay-CY)*(ground[1]-CY)>.56*((ground[0]-CX)**2+(ground[1]-CY)**2))
    score=(ax-ideal[0])**2+(ay-ideal[1])**2
    # Prefer the original hover height and a small move over a drastic jump.
    score=np.where(valid,score,np.inf)
    best=[]
    for _ in range(70):
        k=int(np.argmin(score));y,x=divmod(k,score.shape[1]);value=float(score[y,x])
        if not math.isfinite(value):break
        best.append({"x":int(x),"y":int(y),"anchor":[float(ax[y,x]),float(ay[y,x])],
                     "score":value,"sp":sp,"site":site,"ideal":ideal})
        score[max(0,y-6):y+7,max(0,x-6):x+7]=np.inf
    return best

def collide(a,b):
    ma=a["sp"]["mask"];mb=b["sp"]["mask"]
    ha,wa=ma.shape;hb,wb=mb.shape
    l=max(a["x"],b["x"]);t=max(a["y"],b["y"])
    r=min(a["x"]+wa,b["x"]+wb);bt=min(a["y"]+ha,b["y"]+hb)
    if l>=r or t>=bt:return False
    return bool(np.any(ma[t-a["y"]:bt-a["y"],l-a["x"]:r-a["x"]]&mb[t-b["y"]:bt-b["y"],l-b["x"]:r-b["x"]]))

def solve(turn):
    protected=masks(turn)
    # Full hull scale first. If the whole silhouette cannot fit in the
    # fixed mobile camera, modest visual-only shrink is allowed in this
    # review candidate, never a logical rule change. Report the chosen value.
    for factor in [1,.96,.92,.88,.84,.80,.76,.72,.68]:
        options=[candidates(protected,site,turn,factor) for site in range(4)]
        if not all(options):continue
        order=sorted(range(4),key=lambda i:len(options[i]))
        nodes=0
        def choose(k,done):
            nonlocal nodes
            if k==4:return done
            for p in options[order[k]]:
                nodes+=1
                if nodes>25000:return None
                if all(not collide(p,q) for q in done):
                    r=choose(k+1,done+[p])
                    if r:return r
            return None
        r=choose(0,[])
        if r:
            r=sorted(r,key=lambda p:p["site"])
            safe=np.asarray(protected)>0
            for p in r:
                a=p["sp"]["mask"];h,w=a.shape
                assert not np.any(safe[p["y"]:p["y"]+h,p["x"]:p["x"]+w]&a)
            assert all(not collide(a,b) for a,b in combinations(r,2))
            return factor,r
    raise RuntimeError("No all-site safe placement for fixed view %s"%turn)

def terrain_image(turn):
    # Blender's right-handed camera has reversed screen X relative to the
    # game's affine basis. Reflect only the review image, not the model.
    im=ImageOps.mirror(Image.open(out/("sea-overview.png" if turn==0 else "sea-view-%02d.png"%turn)).convert("RGBA"))
    im=im.resize((round(1120*S),round(800*S)),Image.Resampling.NEAREST)
    bg=Image.new("RGBA",(W,H),(28,72,87,255))
    bg.alpha_composite(im,(round(CX-im.width/2),round(CY-im.height/2)))
    return bg

def font(size=12):
    try:return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",size)
    except OSError:return ImageFont.load_default()
# The existing full-body U01/B01 frames are shown on every site frontage in
# the approval composite (representative units, not a live battle).
unit_images=[]
for name in ("union","black_comet"):
    p=root/(name+".webp")
    if p.exists():
        im=Image.open(p).convert("RGBA");unit_images.append(im.crop((0,0,120,120)))
    else:unit_images.append(None)
def draw_unit(bg,x,y,turn,team):
    px,py=project(x-3.5,y-3.5,height[y][x],turn)
    d=ImageDraw.Draw(bg)
    d.ellipse((px-10*S,py-3*S,px+10*S,py+4*S),fill=(15,28,26,180))
    size=round(44*S)
    im=unit_images[team]
    if im is not None:bg.alpha_composite(im.resize((size,size),resampling),(round(px-size/2),round(py-size+S)))
    else:d.ellipse((px-6*S,py-19*S,px+6*S,py),fill=(80,192,209,255) if team==0 else (210,109,85,255))
    d=ImageDraw.Draw(bg)
    d.rectangle((px-9*S,py-48*S,px+9*S,py-45*S),fill=(25,33,35,255))
    d.rectangle((px-9*S,py-48*S,px+8*S,py-46*S),fill=(112,224,203,255) if team==0 else (239,150,110,255))

def site_cells(site):
    return [[(x,7) for x in range(2,6)],[(7,y) for y in range(2,6)],
            [(x,0) for x in range(2,6)],[(0,y) for y in range(2,6)]][site]

layouts=[]
for own in range(4):
    turn=(-own)%4
    factor,positions=solve(turn)
    enemy=(own+2)%4
    bg=terrain_image(turn)
    draw_props(bg,turn,prop_stage)
    # Carriers are actual existing faction art; verify no occlusion even if
    # painted after actors. Shadow/VFX not included in this static review.
    for x,y in sorted(set(site_cells(own)+site_cells(enemy)),key=lambda v:project(v[0]-3.5,v[1]-3.5,height[v[1]][v[0]],turn)[1]):
        draw_unit(bg,x,y,turn,0 if (x,y) in site_cells(own) else 1)
    for site,team in [(own,0),(enemy,1)]:
        p=positions[site];bg.alpha_composite(p["sp"]["images"][team],(p["x"],p["y"]))
    d=ImageDraw.Draw(bg)
    d.rounded_rectangle((8,8,240,31),radius=6,fill=(13,27,36,225))
    d.text((15,12),"FIXED VIEW "+ "ABCD"[own]+" / "+ "ABCD"[enemy]+"   |   "+str(round(factor*100))+"% HULL",font=font(12),fill=(235,239,239,255))
    fn="fixed-site-%s.png"%"ABCD"[own];bg.save(out/fn)
    layouts.append({"own_site":"ABCD"[own],"rotation":turn,"hull_scale":factor,
        "pair_checks":6,"unit_envelope_native_px":[48,65],"overlap_pixels":0,
        "positions":[{"site":"ABCD"[p["site"]],"anchor_css_px":[round(v,3) for v in p["anchor"]],
                      "offset_from_nominal_css_px":[round(p["anchor"][i]-p["ideal"][i],3) for i in range(2)],
                      "frame":p["sp"]["frame"]} for p in positions]})
    print("FIXED VIEW", "ABCD"[own], "scale",factor,"all six pairs and every tile clear",flush=True)

review={"viewport":[W,H],"default_zoom":1.42,"camera_scale":S,"camera_center":[CX,CY],
    "scope":"Static stage 1 object review, regular grid + original tile heights + mine/obstacle masks, actual three-faction carrier alpha. No runtime changes; markers not actual actors, transit not tested.",
    "views":layouts}
(out/"fixed-camera-layout.json").write_text(json.dumps(review,indent=2)+"\n")
m["fixed_camera_review"]=review
# All five stages reuse the same approved terrain in this art review.
# This is a placement comparison, not an assertion that live stage heights match.
for i,stage in enumerate(m["stage_layouts"]["stages"]):
    bg=terrain_image(0);draw_props(bg,0,stage)
    d=ImageDraw.Draw(bg);d.rounded_rectangle((8,8,190,31),radius=6,fill=(13,27,36,225));d.text((15,12),"STAGE %d | 8 x 8"%(i+1),font=font(12),fill=(235,239,239,255))
    bg.save(out/("stage-%02d.png"%(i+1)))
m["files"]={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(out.iterdir()) if p.is_file() and p.name!="manifest.json"}
(out/"manifest.json").write_text(json.dumps(m,indent=2)+"\n",encoding="utf-8")
