"""V1.301 continuous world-space coastal paint, no baked grid.
The approved Blender mesh and source painting remain immutable.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import sys

SIZE = 1536
source, out = map(Path, sys.argv[1:3])
rng = np.random.default_rng(1301)

def noise(n, seed):
    r = np.random.default_rng(seed)
    a = Image.fromarray(r.integers(0, 256, (n, n), dtype=np.uint8))
    return np.asarray(a.resize((SIZE, SIZE), Image.Resampling.BICUBIC), dtype=np.float32) / 255

def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)

def mix(a, b, t):
    return np.asarray(a, dtype=np.float32)*(1-t[..., None])+np.asarray(b, dtype=np.float32)*t[..., None]

x, y = np.meshgrid(np.linspace(-4, 4, SIZE, dtype=np.float32), np.linspace(-4, 4, SIZE, dtype=np.float32))
n0, n1, n2, n3, n4 = [noise(n, 1301+i*37) for i,n in enumerate((6, 15, 39, 122, 480))]
field = .62*n0 + .26*n1 + .12*n2
edge = 4-np.maximum(abs(x), abs(y))
interior = smooth(.08, .90, edge + (n1-.5)*.38)
meadow = smooth(.43, .65, field + .10*np.sin(x*.82-y*.51)) * interior
trail = abs(y-.36*x-.42*np.sin(x*1.3)-.25)
meadow *= .40 + .60*smooth(.23,.92,trail+(n2-.5)*.29)
damp = smooth(.30,.65,.53*n1+.47*n2)
sand = mix([181,164,130], [204,186,149], smooth(.16,.80, .62*n1+.38*n3))
soil = mix([155,140,106], [181,164,128], damp)
turf = mix([90,111,75], [138,153,96], smooth(.22,.76, .65*n1+.35*n3))
soil_mask = smooth(.30,.55,field)*interior*(1-meadow)*.68
color = mix(sand,soil,soil_mask)
color = mix(color,turf,meadow*.95)
old = np.asarray(Image.open(source).convert('RGB').resize((SIZE,SIZE)),dtype=np.float32)
luma = old @ np.array([.2126,.7152,.0722],dtype=np.float32)
low = np.asarray(Image.fromarray(luma.astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)),dtype=np.float32)
original_grain = np.clip(luma-low,-26,26)*.16
ripples = np.sin(y*51 + x*11 + 4*n1 + 2*n2)*(1-meadow)*1.25
fine = (n3-.5)*8 + (n4-.5)*5 + ripples + original_grain
color += fine[...,None]
base=Image.fromarray(np.clip(color,0,255).astype(np.uint8),'RGB').convert('RGBA')
art=Image.new('RGBA',base.size); d=ImageDraw.Draw(art)
# Sparse painted details are noninteractive and not stamped per cell.
for _ in range(1120):
    px,py = rng.integers(22,SIZE-22,2); m=float(meadow[py,px])
    if m<.24 or rng.random()>m*.83: continue
    scale=float(rng.uniform(.65,1.45)); spread=5*scale
    if rng.random()<.24: scale*=1.7
    for k in range(int(rng.integers(3,7))):
        dx=float(rng.uniform(-spread,spread)); dy=float(rng.uniform(-spread*.65,spread*.65))
        length=float(rng.uniform(6,18)*scale); lean=float(rng.uniform(-.8,.9))
        bx,by=px+dx,py+dy
        d.polygon([(bx-1.7*scale,by+1),(bx+1.7*scale,by+1),(bx+lean*length,by-length)], fill=(53,78,46,118))
        d.line([(bx,by),(bx+lean*length*.62,by-length*.72),(bx+lean*length,by-length)],fill=(153,171,105,165),width=max(1,round(scale*1.25)))
for _ in range(245):
    px,py = rng.integers(12,SIZE-12,2)
    if rng.random()<float(meadow[py,px])*.65: continue
    r=float(rng.uniform(1.7,5.5)); a=float(rng.uniform(0,6.28))
    if rng.random()<.07:r*=1.8
    d.ellipse((px-r,py-r*.6,px+r*1.45,py+r*.85),fill=(91,83,62,58))
    pts=[(px+r*np.cos(a+k*1.26)*rng.uniform(.73,1.12),py+r*.66*np.sin(a+k*1.26)) for k in range(5)]
    d.polygon(pts,fill=(152,147,129,178))
    d.line([pts[0],pts[1],pts[2]],fill=(221,207,176,155),width=max(1,round(r*.25)))
base=Image.alpha_composite(base,art).convert('RGB')
out.parent.mkdir(parents=True,exist_ok=True)
base.save(out,compress_level=7)
print('Coastal v1.301 continuous painted floor:',out,base.size)
