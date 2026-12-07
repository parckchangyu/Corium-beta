"""CORIUM v1.303 / art-only exterior surfaces.
Author tileable sandstone and beach color+height sheets; derive an actual
shore signed-distance texture from the original 3D island at sea level.
No modified board mesh, extra gameplay tiles, or baked tactical markings.
"""
import math, json, struct, sys, hashlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

src,out=map(Path,sys.argv[1:3])
out.mkdir(parents=True,exist_ok=True)
N=1024
X,Y=np.meshgrid(np.arange(N,dtype=np.float32)/N,np.arange(N,dtype=np.float32)/N)
rng=np.random.default_rng(1303)
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)
def noise(n,seed):
    r=np.random.default_rng(seed).random((n,n),dtype=np.float32)
    u=X*n;v=Y*n
    i=np.floor(u).astype(np.int32);j=np.floor(v).astype(np.int32)
    a=smooth(0,1,u-i);b=smooth(0,1,v-j)
    return (r[j%n,i%n]*(1-a)+r[j%n,(i+1)%n]*a)*(1-b)+(r[(j+1)%n,i%n]*(1-a)+r[(j+1)%n,(i+1)%n]*a)*b
def mix(a,b,t):
    return np.asarray(a,dtype=np.float32)*(1-t[...,None])+np.asarray(b,dtype=np.float32)*t[...,None]
def save_rgba(name,rgb,height):
    a=np.clip(height*255,0,255).astype(np.uint8)
    data=np.concatenate((np.clip(rgb,0,255).astype(np.uint8),a[...,None]),axis=2)
    Image.fromarray(data,"RGBA").save(out/name,compress_level=6)

a,b,c,d,e=[noise(n,1303+i*37) for i,n in enumerate([5,13,34,101,320])]
# Distinct bedding planes: broad compressed strata, jagged darker seams,
# mineral stains, and smaller weathered cracks. All periodic at sheet edges.
warped=(Y*12+1.8*(a-.5)+.58*(b-.5)+.10*np.sin(2*math.pi*X))
frac=np.mod(warped,1)
band=.5+.5*np.cos(2*math.pi*warped)
seam=(1-smooth(.025,.095,np.minimum(frac,1-frac)))*(.42+.58*smooth(.20,.72,c))
grain=.48*a+.27*b+.15*c+.10*d
rgb=mix([101,94,81],[191,174,143],smooth(.14,.85,grain))
rgb=mix(rgb,[180,158,119],.42*band*smooth(.22,.80,b))
# Thin irregular fracture networks across rather than along the strata.
def fracture(freq,seed):
    u=(X+(a-.5)*.10)*freq;v=(Y+(b-.5)*.11)*freq
    ix=np.floor(u).astype(np.int32);iy=np.floor(v).astype(np.int32)
    r=np.random.default_rng(seed).random((freq,freq,2),dtype=np.float32)
    first=np.full(X.shape,100,dtype=np.float32);second=first.copy()
    for dx in [-1,0,1]:
        for dy in [-1,0,1]:
            i=ix+dx;j=iy+dy;off=r[j%freq,i%freq]
            dist=(u-(i+.15+.70*off[...,0]))**2+(v-(j+.15+.70*off[...,1]))**2
            second=np.minimum(second,np.maximum(first,dist));first=np.minimum(first,dist)
    edge=np.sqrt(second)-np.sqrt(first)
    return (1-smooth(.012,.075,edge))*smooth(.32,.68,b)
crack=fracture(8,7103)
rgb=mix(rgb,[74,70,60],np.clip(.53*seam+.45*crack,0,.82))
rim=smooth(.035,.075,np.minimum(frac,1-frac))*(1-smooth(.095,.16,np.minimum(frac,1-frac)))
rgb+=((d-.5)*11+(e-.5)*8+rim*7)[...,None]
h=np.clip(.51+.15*band+.17*(b-.5)+.09*(d-.5)-.22*seam-.17*crack,0,1)
save_rgba("coastal-cliff-v1303.png",rgb,h)
# Wind-combed sandy beaches, with soft ripple crests, small grains and
# sparse mineral pebbles. Shoreline wetness is applied in world-space.
p,q,r,s,t=[noise(n,2303+i*37) for i,n in enumerate([5,17,44,129,470])]
ripple=np.sin(2*math.pi*(Y*24+1.7*(p-.5)+.45*np.sin(2*math.pi*X)+.7*(q-.5)))
ripple=(.45+.55*smooth(.15,.80,q))*ripple
rgb=mix([177,151,115],[222,200,161],smooth(.12,.85,.45*p+.35*q+.20*r))
rgb+=((s-.5)*12+(t-.5)*7+ripple*5)[...,None]
h=np.clip(.48+.10*ripple+.13*(r-.5)+.09*(s-.5)+.05*(t-.5),0,1)
save_rgba("coastal-sand-v1303.png",rgb,h)

# Rasterize the above-water parts of the real immutable triangles; clipping
# happens against the exact water level, not a guessed oval or radial outline.
S=512;SPAN=16.0;SEA=-1.08
mask=Image.new("L",(S,S),0);draw=ImageDraw.Draw(mask)
def clip(poly):
    result=[]
    for i,a in enumerate(poly):
        b=poly[(i+1)%len(poly)];ina=a[1]>=SEA;inb=b[1]>=SEA
        if ina:result.append(a)
        if ina!=inb:
            t=(SEA-a[1])/(b[1]-a[1]);result.append(a+(b-a)*t)
    return result
def uv(p):
    return ((float(p[0])/SPAN+.5)*(S-1),(.5-float(p[2])/SPAN)*(S-1))
with src.open("rb") as f:
    assert f.read(8)==b"CORIUM3D"
    version,count=struct.unpack("<ii",f.read(8));assert version==1 and count==56
    total=0;selected=0
    for _ in range(count):
        n=struct.unpack("<i",f.read(4))[0];name=f.read(n).decode("utf8");f.read(12)
        painted,nv,ni=struct.unpack("<Bii",f.read(9))
        v=np.frombuffer(f.read(nv*32),dtype="<f4").reshape(-1,8)[:,:3]
        idx=np.frombuffer(f.read(ni*4),dtype="<i4").reshape(-1,3)
        total+=len(idx)
        if not(painted or name.startswith("Sandstone ") or "shore blend" in name or "rock kit " in name):continue
        selected+=len(idx)
        for tri in idx:
            pts=v[tri]
            if np.max(pts[:,1])<SEA:continue
            poly=clip(pts)
            if len(poly)>=3:draw.polygon([uv(p) for p in poly],fill=255)
    assert total==63516 and selected>25000
land=np.asarray(mask)>0
assert land[S//2,S//2] and not land[0,0] and not land[-1,-1]
assert .30<land.mean()<.85,land.mean()
unit=SPAN/(S-1)
distance=(distance_transform_edt(~land)-distance_transform_edt(land))*unit
# 8-bit, signed world distance spanning +/- 2; filtered in the shader.
Image.fromarray(np.clip((distance/4+.5)*255,0,255).astype(np.uint8),"L").save(out/"coastal-shore-v1303.png",compress_level=8)
report={"schema":1,"revision":"exterior-v1303","seaLevel":SEA,"span":SPAN,"distanceRange":2,"shoreSize":[S,S],"textureSize":[N,N],"sourceTriangles":total,"rasterizedTriangles":selected,"landFraction":float(land.mean()),"sourceSha256":hashlib.sha256(src.read_bytes()).hexdigest()}
for n in ["coastal-cliff-v1303.png","coastal-sand-v1303.png","coastal-shore-v1303.png"]:
    report[n]=hashlib.sha256((out/n).read_bytes()).hexdigest()
(out/"coastal-exterior-v1303.json").write_text(json.dumps(report,indent=2)+"\n")
print("CORIUM exterior v1.303:",json.dumps(report))
