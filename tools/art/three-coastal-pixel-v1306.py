"""CORIUM 1.306 — authored pixel-art materials for a continuous native 3D island.
64 texels per gameplay tile, explicit palette ramps, hard-edged clustered
pixel motifs, no pre-rendered camera, no baked grid, no random runtime paint.
"""
import sys,json,math,hashlib
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
plan_path,out=map(Path,sys.argv[1:3])
plan=json.loads(plan_path.read_text());rows=plan['rows'];presets=plan['presets']
assert plan['grid']==[8,8] and len(rows)==8 and len(presets)==27 and set(sum(rows,[]))==set(presets)
out.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(1304)
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def noise(N,k,seed):
    a=Image.fromarray(np.random.default_rng(seed).integers(0,256,(k,k),dtype=np.uint8))
    return np.asarray(a.resize((N,N),Image.Resampling.BICUBIC),dtype=np.float32)/255
def periodic(N,k,seed):
    a=np.random.default_rng(seed).random((k,k),dtype=np.float32)
    x,y=np.meshgrid(np.arange(N)*k/N,np.arange(N)*k/N)
    i=x.astype(np.int32);j=y.astype(np.int32)
    u=smooth(0,1,x-i);v=smooth(0,1,y-j)
    return (a[j%k,i%k]*(1-u)+a[j%k,(i+1)%k]*u)*(1-v)+(a[(j+1)%k,i%k]*(1-u)+a[(j+1)%k,(i+1)%k]*u)*v
def hexes(s):
    return np.array([[int(v[i:i+2],16) for i in (0,2,4)] for v in s.split()],dtype=np.uint8)
sand=hexes('9b7e54 b09666 c2a779 d1b784 dfc89a e9d5ae')
earth=hexes('715b40 87704d 9c8257 b09868 c1a878 d2b98b')
grass=hexes('455a37 596e3d 6c8143 81944d 97a45a afb46f')
rock=hexes('514b43 6b6155 857665 a0927e b9aa90 d3c3a7')
pal=np.stack([sand,earth,grass,rock])
N=512
# The immutable UV coordinates put world +Z at the top of the image.
X,Z=np.meshgrid(np.arange(N,dtype=np.float32)/64-.5,7.5-np.arange(N,dtype=np.float32)/64)
a,b,c,d=[noise(N,k,1304+i*31) for i,k in enumerate([9,27,86,220])]
u=np.clip(X+(b-.5)*.36+(c-.5)*.13,0,7);v=np.clip(Z+(a-.5)*.36+(c-.5)*.13,0,7)
ix=np.minimum(u.astype(np.int32),6);iz=np.minimum(v.astype(np.int32),6)
fu=smooth(0,1,u-ix);fv=smooth(0,1,v-iz)
W=np.array([[presets[k]['weights'] for k in row] for row in rows],dtype=np.float32)
weights=(W[iz,ix]*(1-fu[...,None])+W[iz,ix+1]*fu[...,None])*(1-fv[...,None])+(W[iz+1,ix]*(1-fu[...,None])+W[iz+1,ix+1]*fu[...,None])*fv[...,None]
# Coherent multi-pixel islands give transitions real silhouettes; don't scatter
# individual random colors. Pure sand / grass / stone remain legible.
jitter=np.stack([noise(N,62,1810+k*39) for k in range(4)],axis=2)
# Preserve the authored layout; modestly enrich turf and stone transitions.
family=np.argmax(weights*np.array([1.0,1.02,1.22,1.10],dtype=np.float32)+(jitter-.5)*.58,axis=2)
light=np.clip((.35*a+.27*b+.26*c+.12*d)*6.9-.40,0,5.999).astype(np.int32)
# Multi-pixel islands of light and dark, with a two-sided edge on material
# boundaries. This is directional relief painted in texels, not added noise.
edge_left=np.zeros_like(family,dtype=bool);edge_right=edge_left.copy()
edge_left[:,1:]=(family[:,1:]!=family[:,:-1])
edge_right[1:,:]=(family[1:,:]!=family[:-1,:])
light=np.clip(light+((family==2)&edge_left).astype(np.int32)-((family==2)&edge_right).astype(np.int32),0,5)
rgb=pal[family,light]
im=Image.fromarray(rgb,'RGB');draw=ImageDraw.Draw(im)
def pt(x,y):return tuple(map(int,(x,y)))
def color(p,k):return tuple(map(int,p[k]))
def pebble(x,y,r=3,slab=False):
    # Asymmetric, compact silhouettes and one directional edge light.
    h=max(2,int(r*.62));x=int(x);y=int(y)
    p=[(x-r,y),(x-r+1,y-h),(x+r-1,y-h-1),(x+r,y-1),(x+r-1,y+h),(x-r+2,y+h)]
    draw.polygon([(a+1,b+1) for a,b in p],fill=color(earth,1))
    draw.polygon(p,fill=color(rock,2+int(rng.integers(0,2))))
    draw.line(p[:3],fill=color(rock,5),width=1)
    draw.line(p[3:]+[p[0]],fill=color(rock,0),width=1)
    if r>=4:
        draw.line([(x-r+2,y-h+1),(x+1,y-h+1),(x+2,y-1)],fill=color(rock,4),width=1)
        draw.polygon([(x+1,y-1),(x+r-1,y-2),(x+r-1,y+h-1),(x+2,y+h-1)],fill=color(rock,1))
        draw.line([(x-r+2,y+h-1),(x,y+h-1)],fill=color(rock,2),width=1)
    if slab and r>4:
        draw.line([(x-r+2,y-1),(x,y-2),(x+1,y+h-1)],fill=color(rock,1),width=1)
        draw.line([(x+2,y-h),(x+2,y-2)],fill=color(rock,4),width=1)
def tuft(x,y,flower=False):
    x=int(x);y=int(y)
    draw.line([(x-3,y+1),(x+3,y+1)],fill=color(grass,0),width=1)
    for j in range(int(rng.integers(3,6))):
        xx=x+int(rng.integers(-3,4));hh=int(rng.integers(2,6));lean=int(rng.integers(-2,3))
        draw.line([(xx,y),(xx,y-2),(xx+lean,y-hh)],fill=color(grass,1 if j%2 else 4),width=1)
        if j%2==0:draw.point((xx+lean,y-hh),fill=color(grass,5))
    if flower:
        for dx,dy in [(-2,-4),(2,-3),(0,-5)]:
            draw.line([(x+dx-1,y+dy),(x+dx+1,y+dy)],fill=(224,207,120))
            draw.point((x+dx,y+dy-1),fill=(239,225,162));draw.point((x+dx,y+dy+1),fill=(175,153,75))
def shell(x,y):
    x=int(x);y=int(y)
    draw.line([(x-2,y+1),(x+2,y+1)],fill=(139,117,85))
    draw.polygon([(x-2,y),(x-1,y-2),(x+1,y-2),(x+2,y),(x+1,y+1),(x-1,y+1)],fill=(215,196,160))
    draw.point((x,y-2),fill=(242,225,186));draw.point((x,y),fill=(166,142,111))
# Sample art patches based on continuous material; footprints are painted, not collision.
for _ in range(1320):
    x,y=map(int,rng.integers(7,N-7,2));f=family[y,x]
    if f==2 and rng.random()<.64:
        tuft(x,y,rng.random()<.16)
        if rng.random()<.22:tuft(x+int(rng.integers(-6,7)),y+int(rng.integers(3,7)),False)
    elif f==3 and rng.random()<.69:
        r=int(rng.integers(3,8));pebble(x,y,r,True)
    elif f==1 and rng.random()<.25:
        pebble(x,y,int(rng.integers(2,4)))
    elif f==0 and rng.random()<.14:
        if rng.random()<.28:shell(x,y)
        else:draw.line([(x-2,y),(x,y-1),(x+3,y-1)],fill=color(sand,2))
# Sparse larger motifs, deliberately readable when a tile is only ~35 px.
# No repeated stamps at every cell center; keep action area quiet.
for j,row in enumerate(rows):
    for i,k in enumerate(row):
        detail=presets[k]['detail'];w=presets[k]['weights']
        cx=i*64+32;cy=(7-j)*64+32
        if w[2]>.48:
            x=cx+int(rng.choice([-19,19]));y=cy+int(rng.choice([-17,17]))
            for dx,dy in [(0,0),(-5,3),(5,2),(2,-4)]:tuft(x+dx,y+dy,dx==0 and rng.random()<.45)
            if w[3]>.10:pebble(x-7,y+5,4)
        elif w[3]>.35:
            x=cx+int(rng.choice([-15,15]));y=cy+int(rng.choice([-16,16]))
            pebble(x,y,8,True);pebble(x+9,y+4,4,True);pebble(x-8,y+6,3)
# Small layered accents, intentionally located away from busy cell centers.
# Strong readable clusters, not uniform noise, plus flower highlights.
for j,row in enumerate(rows):
    for i,k in enumerate(row):
        w=presets[k]['weights'];cx=i*64+32;cy=(7-j)*64+32
        if w[2]>.34 and (i+j)%3!=0:
            x=cx+int(rng.choice([-20,20]));y=cy+int(rng.choice([-19,19]))
            for dx,dy in [(0,0),(-3,3),(4,4),(-6,0)]:tuft(x+dx,y+dy,dx==0)
            if w[1]>.18:pebble(x+6,y+5,3)
        if w[3]>.24 and (i*3+j)%4==1:
            x=cx+int(rng.choice([-17,17]));y=cy+int(rng.choice([-18,18]))
            pebble(x,y,7,True);pebble(x+7,y-5,4,True)
        if w[0]>.73 and (i+j)%3==1:
            x=cx+int(rng.choice([-16,16]));y=cy+int(rng.choice([-18,18]))
            for dy in (0,4,8):
                draw.line([(x-7,y+dy),(x-4,y+dy-1),(x+2,y+dy-1),(x+6,y+dy)],fill=color(sand,4))
                draw.line([(x-5,y+dy+1),(x+3,y+dy+1)],fill=color(sand,2))
# Explicit variants add authored features on top of the connected field.
for j,row in enumerate(rows):
    for i,k in enumerate(row):
        cx=i*64+32;cy=(7-j)*64+32;kind=presets[k]['detail']
        def near():
            return cx+int(rng.integers(-23,24)),cy+int(rng.integers(-23,24))
        if kind in ('slab','stone'):
            for _ in range(3):pebble(*near(),int(rng.integers(4,8)),True)
        elif kind in ('grass','tuft'):
            for _ in range(5):tuft(*near(),rng.random()<.26)
        elif kind=='crack':
            for _ in range(4):
                x,y=near();p=[(x,y)]
                for _ in range(4):
                    x+=int(rng.integers(-4,5));y+=int(rng.integers(2,5));p.append((x,y))
                draw.line(p,fill=color(earth,0));draw.line([(x+1,y) for x,y in p],fill=color(earth,4))
        elif kind in ('ripple','damp','salt'):
            for _ in range(5):
                x,y=near();draw.line([(x-5,y),(x-2,y-1),(x+3,y-1),(x+6,y)],fill=color(sand,4 if kind!='damp' else 1))
        elif kind=='shell':
            for _ in range(3):shell(*near())
        elif kind=='trail':
            for side in [-1,1]:
                for step in range(4):
                    x=cx-14+step*9;y=cy+side*9+step*2
                    draw.line([(x-2,y),(x+2,y+1)],fill=color(earth,2),width=1)
        elif kind in ('wood','debris'):
            x,y=near();draw.line([(x-5,y+2),(x+5,y-3)],fill=(116,91,60),width=3);draw.line([(x-4,y+1),(x+4,y-3)],fill=(188,159,111),width=1)
im.save(out/'coastal-pixel-floor-v1306.png',compress_level=9)
# Tileable exterior material sheets with hard-edged strata. The dominant
# projection changes per rock face, but the texture itself repeats seamlessly.
N=256
a,b,c=[periodic(N,k,2304+i*61) for i,k in enumerate([7,19,78])]
xx,yy=np.meshgrid(np.arange(N)/N,np.arange(N)/N)
warped=yy*8+1.32*(a-.5)+.45*(b-.5)
f=np.mod(warped,1);seam=np.minimum(f,1-f)
idx=np.clip(np.floor(2.6+3.1*(a-.5)+2.5*(b-.5)+1.1*(c-.5)),0,5).astype(np.int32)
idx=np.where(seam<.075,np.maximum(0,idx-2),idx)
idx=np.where((f>=.075)&(f<.16),np.minimum(5,idx+2),idx)
# Angular cracks cross bedding layers; periodic Voronoi borders.
freq=9;u=(xx+(a-.5)*.08)*freq;v=(yy+(b-.5)*.07)*freq
ii=np.floor(u).astype(int);jj=np.floor(v).astype(int)
rand=np.random.default_rng(13041).random((freq,freq,2))
first=np.full(u.shape,99.);second=first.copy()
for dx in (-1,0,1):
    for dy in (-1,0,1):
        i=ii+dx;j=jj+dy;off=rand[j%freq,i%freq]
        dist=(u-i-.12-.76*off[...,0])**2+(v-j-.12-.76*off[...,1])**2
        second=np.minimum(second,np.maximum(first,dist));first=np.minimum(first,dist)
gap=np.sqrt(second)-np.sqrt(first)
cr=(gap<.052)&(b>.28)
idx=np.where(cr,np.maximum(idx-3,0),idx)
idx=np.where((gap>=.052)&(gap<.105)&(b>.28)&(a>.39),np.minimum(5,idx+2),idx)
# Weathered mineral freckles in clusters, not a uniform speckle field.
idx=np.where((c>.74)&(b>.55),np.minimum(5,idx+1),idx)
Image.fromarray(rock[idx],'RGB').save(out/'coastal-pixel-cliff-v1306.png',compress_level=9)
a,b,c=[periodic(N,k,3304+i*61) for i,k in enumerate([6,21,96])]
f=np.mod(yy*17+1.4*(a-.5)+.45*(b-.5),1)
idx=np.clip(np.floor(3+2.7*(a-.5)+1.9*(b-.5)+.8*(c-.5)),0,5).astype(np.int32)
idx=np.where(f<.085,np.minimum(5,idx+1),idx)
idx=np.where((f>.12)&(f<.22),np.maximum(0,idx-1),idx)
# Broken ripple bands and deposited darker grains follow broad wind patches.
idx=np.where((c>.72)&(b>.58),np.maximum(0,idx-1),idx)
beach_img=Image.fromarray(sand[idx],'RGB');bd=ImageDraw.Draw(beach_img)
# Subtle strand debris, wrapped at edges so the sheet remains tileable.
for k in range(28):
    x,y=map(int,rng.integers(0,N,2))
    rr=int(rng.integers(1,4))
    for ox in (-N,0,N):
        for oy in (-N,0,N):
            xx=x+ox;yy=y+oy
            bd.line([(xx-rr,yy+1),(xx+rr,yy+1)],fill=color(sand,1))
            bd.line([(xx-rr,yy),(xx,yy-1),(xx+rr,yy)],fill=color(sand,5))
beach_img.save(out/'coastal-pixel-sand-v1306.png',compress_level=9)
# Sea color variation is a small repeating pixel pattern, separate from
# signed shoreline geometry and animated foam.
N=128
a=periodic(N,8,4304);b=periodic(N,22,4305)
xx,yy=np.meshgrid(np.arange(N)/N,np.arange(N)/N)
r=np.sin(2*math.pi*(5*xx+9*yy+1.8*(a-.5)))
q=np.clip(np.floor((.41*a+.22*b+.37*(r*.5+.5))*6),0,5)
Image.fromarray(np.uint8(q*51),'L').save(out/'coastal-pixel-water-v1306.png',compress_level=9)
names=['coastal-pixel-floor-v1306.png','coastal-pixel-cliff-v1306.png','coastal-pixel-sand-v1306.png','coastal-pixel-water-v1306.png']
report={'schema':1,'revision':'pixel-v1306','grid':[8,8],'presets':27,'texelsPerTile':64,'filter':'nearest','lighting':'vertex-baked terrain light; native 3D geometry','detailPass':'larger flower and rock clusters, readable wind combs, stronger fractured cliff edge lights','files':{}}
for name in names:
    img=Image.open(out/name)
    report['files'][name]={'size':list(img.size),'sha256':hashlib.sha256((out/name).read_bytes()).hexdigest(),'colors':len(img.getcolors(1000000))}
assert report['files'][names[0]]['colors']>=24
(out/'coastal-pixel-v1306.json').write_text(json.dumps(report,indent=2)+'\n')
print('CORIUM pixel art:',json.dumps(report))
