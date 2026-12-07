"""Deterministic 27-preset coastal material atlas, composited on one 8x8 world surface.
No grid is painted into the material. Logical tiles and terrain mesh are immutable.
The color map and micro-height map are rendered from the same material masks.
"""
import json, sys, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

original, plan_path, output = map(Path, sys.argv[1:4])
plan=json.loads(plan_path.read_text())
N=plan["textureSize"]
assert plan["grid"]==[8,8] and N==2048
rows=plan["rows"]; presets=plan["presets"]
assert len(rows)==8 and all(len(r)==8 for r in rows)
assert set(sum(rows,[]))==set(presets) and len(presets)==27
assert all(len(v["weights"])==4 and abs(sum(v["weights"])-1)<1e-6 for v in presets.values())
rng=np.random.default_rng(1302)
# World coordinates match the exported Blender floor UV: image top is +Z.
X,Z=np.meshgrid(np.linspace(-4,4,N,dtype=np.float32),np.linspace(4,-4,N,dtype=np.float32))
def noise(n,seed):
    r=np.random.default_rng(seed)
    return np.asarray(Image.fromarray(r.integers(0,256,(n,n),dtype=np.uint8)).resize((N,N),Image.Resampling.BICUBIC),dtype=np.float32)/255
def ease(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t):
    return np.asarray(a,dtype=np.float32)*(1-t[...,None])+np.asarray(b,dtype=np.float32)*t[...,None]
n0,n1,n2,n3,n4=[noise(n,1302+29*i) for i,n in enumerate([9,23,62,187,710])]
# Interpolate the authored tile centers with a gently irregular continuous transition.
u=np.clip(X+3.5+.20*(n1-.5)+.10*(n2-.5),0,7)
v=np.clip(Z+3.5+.20*(n0-.5)+.10*(n2-.5),0,7)
a=np.minimum(np.floor(u).astype(np.int16),6);b=np.minimum(np.floor(v).astype(np.int16),6)
fu=ease(0,1,u-a);fv=ease(0,1,v-b)
W=np.array([[presets[k]["weights"] for k in row] for row in rows],dtype=np.float32)
weights=(W[b,a]*(1-fu[...,None])+W[b,a+1]*fu[...,None])*(1-fv[...,None])+(W[b+1,a]*(1-fu[...,None])+W[b+1,a+1]*fu[...,None])*fv[...,None]
sand,earth,grass,stone=np.moveaxis(weights,2,0)
grass=np.clip(grass+(n2-.5)*.17*ease(.09,.5,grass),0,1)
stone=np.clip(stone+(n1-.5)*.20*ease(.09,.5,stone),0,1)
# Avoid neon greens, repetitive checkerboard and hard tile seams.
sand_rgb=mix([177,151,111],[221,201,163],.33*n0+.38*n1+.29*n3)
earth_rgb=mix([122,108,82],[177,149,113],.45*n1+.40*n2+.15*n3)
grass_rgb=mix([83,104,64],[153,162,105],.26*n0+.40*n1+.34*n3)
stone_rgb=mix([114,109,99],[185,173,147],.45*n0+.38*n2+.17*n3)
total=np.maximum(.001,sand+earth+grass+stone)
rgb=(sand_rgb*sand[...,None]+earth_rgb*earth[...,None]+grass_rgb*grass[...,None]+stone_rgb*stone[...,None])/total[...,None]
wind=np.sin(Z*75+X*11+5*n1+2*n2)
ripple=(.46+.54*ease(.2,.9,n1))*sand
micro=(n3-.5)*11+(n4-.5)*6+wind*ripple*2.8
rgb+=micro[...,None]
# Only low-amplitude source detail, never copy the old baked grid.
old=np.asarray(Image.open(original).convert("L").resize((N,N)),dtype=np.float32)
low=np.asarray(Image.fromarray(old.astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)),dtype=np.float32)
rgb+=np.clip(old-low,-15,15)[...,None]*.10
base=Image.fromarray(np.clip(rgb,0,255).astype(np.uint8),"RGB").convert("RGBA")
layer=Image.new("RGBA",base.size);d=ImageDraw.Draw(layer)
heights=np.clip(110+(n1-.5)*16+(n3-.5)*20+(n4-.5)*12+wind*ripple*4,0,255).astype(np.uint8)
bump=Image.fromarray(heights,"L");h=ImageDraw.Draw(bump)

def polygon(cx,cy,r,n=6,squash=.72):
    angle=float(rng.uniform(0,math.tau))
    return [(cx+math.cos(angle+j*math.tau/n)*r*float(rng.uniform(.74,1.12)),cy+math.sin(angle+j*math.tau/n)*r*squash*float(rng.uniform(.74,1.12))) for j in range(n)]
def draw_stone(cx,cy,r,slab=False):
    p=polygon(cx,cy,r,6 if slab else 5,float(rng.uniform(.48,.83)))
    d.polygon([(x+2,y+4) for x,y in p],fill=(61,54,42,100))
    c=int(rng.integers(121,178));d.polygon(p,fill=(c+9,c+4,c-9,220))
    d.line([p[0],p[1],p[2]],fill=(226,211,181,184),width=max(1,round(r*.10)))
    d.line([p[3],p[4],p[5]] if len(p)>5 else [p[3],p[4]],fill=(94,85,67,145),width=max(1,round(r*.09)))
    if slab:
        q=[(cx+(x-cx)*.82,cy+(y-cy)*.75) for x,y in p];d.line(q[1:4],fill=(183,167,141,92),width=2)
        if rng.random()<.5:d.line([p[0],(cx,cy),(cx+r*.25,cy+r*.2)],fill=(96,88,74,125),width=2)
    h.polygon(p,fill=int(139+min(r,25)))
def draw_grass(cx,cy,r):
    # Irregular clustered blade groups have a readable base, shadows and sunlit tips.
    d.ellipse((cx-r,cy-r*.42,cx+r,cy+r*.42),fill=(57,76,40,64))
    for j in range(int(rng.integers(5,10))):
        x=cx+float(rng.uniform(-r,r));y=cy+float(rng.uniform(-r*.45,r*.45))
        length=float(rng.uniform(r*.6,r*1.9));lean=float(rng.uniform(-.8,.9))
        width=max(1,float(rng.uniform(1.3,3.1)))
        tip=(x+lean*length,y-length)
        d.polygon([(x-width,y+2),(x+width,y+2),tip],fill=(65,88,45,152))
        d.line([(x,y),(x+lean*length*.56,y-length*.64),tip],fill=(174,179,106,184),width=1)
        h.line([(x,y),tip],fill=146,width=1)
def draw_shell(cx,cy,r):
    d.ellipse((cx-r,cy-r*.66,cx+r,cy+r*.66),fill=(213,196,160,215))
    for k in [-.5,0,.5]:
        d.line([(cx,cy+r*.55),(cx+k*r,cy-r*.55)],fill=(152,130,98,150),width=1)
    h.ellipse((cx-r,cy-r*.65,cx+r,cy+r*.65),fill=154)
# Actual material patches are much larger than speckle; no artificial paving or berth.
for _ in range(425):
    px,py=map(int,rng.integers(22,N-22,2))
    m=float(stone[py,px])
    if m<.16 or rng.random()>m*.83:continue
    r=float(rng.uniform(12,35) if m>.40 else rng.uniform(5,15))
    draw_stone(px,py,r,slab=r>13)
    if r>14 and rng.random()<.48:draw_stone(px+r*.8,py-r*.5,r*.42)
for _ in range(1800):
    px,py=map(int,rng.integers(18,N-18,2));g=float(grass[py,px])
    if g<.19 or rng.random()>g*.83:continue
    draw_grass(px,py,float(rng.uniform(4.0,11.0)))
for _ in range(520):
    px,py=map(int,rng.integers(12,N-12,2));m=float(grass[py,px])
    if rng.random()<m*.8:continue
    if sand[py,px]>.7 and rng.random()<.15:draw_shell(px,py,float(rng.uniform(2.4,5.1)))
    else:draw_stone(px,py,float(rng.uniform(2.2,7.0)))
# Preset-specific accent details; all positions are noninteractive paint.
for yy,row in enumerate(rows):
    for xx,code in enumerate(row):
        kind=presets[code]["detail"]
        cx=(xx+.5)*N/8;cy=(7.5-yy)*N/8
        if kind=="crack":
            for _ in range(9):
                px=cx+float(rng.uniform(-68,68));py=cy+float(rng.uniform(-68,68));ang=float(rng.uniform(0,math.tau));q=[(px,py)]
                for j in range(4):
                    ang+=float(rng.uniform(-.8,.8));r=float(rng.uniform(7,17));px+=math.cos(ang)*r;py+=math.sin(ang)*r;q.append((px,py))
                d.line(q,fill=(80,68,50,104),width=2);h.line(q,fill=91,width=2)
        if kind in ("ripple","salt","damp"):
            for _ in range(8):
                px=cx+float(rng.uniform(-78,78));py=cy+float(rng.uniform(-78,78));r=float(rng.uniform(18,43))
                q=[(px-r+j*r/5,py+math.sin(j*.37)*4) for j in range(11)]
                d.line(q,fill=(238,220,178,66 if kind!="damp" else 42),width=2)
        if kind=="trail":
            for side in [-1,1]:
                for k in range(6):
                    px=cx+k*17-43;py=cy+side*18+k*4
                    d.line([(px-6,py-3),(px+6,py+1)],fill=(107,93,71,64),width=3)
        if kind=="shell":
            for k in range(7):draw_shell(cx+float(rng.uniform(-75,75)),cy+float(rng.uniform(-75,75)),float(rng.uniform(3,7)))
output.mkdir(parents=True,exist_ok=True)
Image.alpha_composite(base,layer).convert("RGB").save(output/"coastal-floor-v1302.png",compress_level=7)
bump.filter(ImageFilter.GaussianBlur(.45)).resize((1024,1024),Image.Resampling.LANCZOS).save(output/"coastal-bump-v1302.png",compress_level=7)
print("CORIUM coastal v1.302:",N,"px, 27 material presets, 64 authored cells, 4 continuous material families, 1024px micro-height")
