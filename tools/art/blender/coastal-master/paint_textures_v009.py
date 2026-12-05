"""Original art-directed raster swatches. Explicit painted-shape vocabulary.
Deterministic periodic drawing; no downloaded textures or third-party art.
"""
from PIL import Image, ImageDraw
from pathlib import Path
import random, math, sys
P=Path(sys.argv[1]); P.mkdir(parents=True,exist_ok=True)
N=768
rng=random.Random(90219)

def palette(c,v):
    return tuple(max(0,min(255,int(x+v))) for x in c)

class Paint:
    def __init__(self,base):
        self.im=Image.new("RGB",(N,N),base);self.d=ImageDraw.Draw(self.im)
    def poly(self,pts,c):
        for dx in (-N,0,N):
            for dy in (-N,0,N):
                p=[(round(x+dx),round(y+dy)) for x,y in pts]
                if max(x for x,y in p)<0 or min(x for x,y in p)>=N or max(y for x,y in p)<0 or min(y for x,y in p)>=N:continue
                self.d.polygon(p,fill=c)
    def stroke(self,pts,c,w=1):
        for dx in (-N,0,N):
            for dy in (-N,0,N):
                p=[(round(x+dx),round(y+dy)) for x,y in pts]
                if max(x for x,y in p)<-w or min(x for x,y in p)>=N+w or max(y for x,y in p)<-w or min(y for x,y in p)>=N+w:continue
                self.d.line(p,fill=c,width=w,joint="curve")
    def blob(self,x,y,rx,ry,c,k=9):
        pts=[]
        a=rng.uniform(0,math.tau)
        for i in range(k):
            th=a+i*math.tau/k;f=rng.uniform(.62,1.16)
            pts.append((x+rx*f*math.cos(th),y+ry*f*math.sin(th)))
        self.poly(pts,c)
    def save(self,name):self.im.save(P/name,optimize=True)

# Sandstone brushwork: irregular broken ledges, fractures, highlight chips
# and mineral clusters. Deliberate large dark/light shape groups, not a
# repeated evenly spaced horizontal stripe or photographic grain.
rock=Paint((148,133,111))
for _ in range(185):
    x,y=rng.uniform(0,N),rng.uniform(0,N)
    a,b=rng.uniform(28,116),rng.uniform(12,38)
    c=rng.choice([(128,117,100),(171,152,126),(185,166,141),(153,142,124),(112,106,96),(162,145,119)])
    pts=[(x-a,y-rng.uniform(0,8)),(x-a*.53,y-b*.6),(x+a*.18,y-b),(x+a,y-b*.25),(x+a*.82,y+b*.6),(x-a*.14,y+b),(x-a*.87,y+b*.56)]
    rock.poly(pts,c)
    if rng.random()<.77:
        rock.stroke(pts[:4],palette(c,19),rng.randint(2,6))
        rock.stroke(pts[3:]+pts[:1],palette(c,-22),rng.randint(2,5))
for _ in range(76):
    x,y=rng.uniform(0,N),rng.uniform(0,N)
    length=rng.uniform(19,85);lean=rng.uniform(-.55,.65)
    pts=[(x,y),(x+length*.22*lean,y+length*.22),(x+length*.54*lean+8,y+length*.54),(x+length*lean,y+length)]
    rock.stroke(pts,(100,93,82),rng.randint(2,4))
    rock.stroke([(a+3,b-1) for a,b in pts],(180,164,136),2)
for _ in range(1600):
    x,y=rng.randrange(N),rng.randrange(N);r=rng.choice([1,2,3,4,6])
    rock.blob(x,y,r*1.7,r*.70,rng.choice([(121,113,100),(175,158,134),(191,175,148),(139,128,111)]),5)
rock.save("art-rock.png")

# Ground: dry sand, compacted earth flecks, shallow wind-carved marks.
sand=Paint((178,155,114))
for _ in range(200):
    x,y=rng.uniform(0,N),rng.uniform(0,N)
    sand.blob(x,y,rng.uniform(22,94),rng.uniform(12,50),rng.choice([(166,143,103),(189,169,128),(161,139,100),(197,179,137),(182,162,122)]),10)
for _ in range(1100):
    x,y=rng.randrange(N),rng.randrange(N);r=rng.uniform(1.7,5.5)
    c=rng.choice([(144,123,88),(158,138,105),(211,190,149),(189,169,130)])
    sand.blob(x,y,r*1.4,r*.75,c,5)
for _ in range(90):
    x,y=rng.uniform(0,N),rng.uniform(0,N);w=rng.uniform(6,18);h=w*.45
    sand.poly([(x-w,y),(x-w*.5,y-h),(x+w*.4,y-h*.72),(x+w,y+h*.15),(x+w*.35,y+h),(x-w*.6,y+h)],(130,115,87))
    sand.poly([(x-w*.9,y),(x-w*.5,y-h),(x+w*.4,y-h*.72),(x+w*.7,y),(x,y+h*.36)],(193,178,145))
sand.save("art-sand.png")

# Olive grass mats with cool shadows and golden tips, painted as grouped
# flat color clusters; large blades are intentional for readable HD pixels.
grass=Paint((105,125,63))
for _ in range(260):
    x,y=rng.uniform(0,N),rng.uniform(0,N)
    grass.blob(x,y,rng.uniform(16,62),rng.uniform(13,45),rng.choice([(77,100,48),(87,113,50),(125,142,76),(143,151,87),(112,128,62),(96,117,56)]),9)
for _ in range(1400):
    x,y=rng.uniform(0,N),rng.uniform(0,N)
    h=rng.uniform(5,17);w=rng.uniform(2,5)
    c=rng.choice([(70,94,45),(91,117,51),(137,155,79),(163,164,94),(121,138,67)])
    grass.poly([(x-w,y),(x+rng.uniform(-h*.65,h*.65),y-h),(x+w,y-2)],c)
    if rng.random()<.36:grass.stroke([(x,y-2),(x+h*.28,y-h*.6)],(164,165,93),2)
grass.save("art-grass.png")

# Artist-controlled ragged patch mask. Repeat only across several world
# units, never one texture per tile. Edges have small clustered breakups.
mask=Paint((8,8,8))
for _ in range(42):
    x,y=rng.uniform(0,N),rng.uniform(0,N);rx=rng.uniform(52,138);ry=rng.uniform(36,96)
    mask.blob(x,y,rx,ry,(105,105,105),13)
    mask.blob(x,y,rx*.79,ry*.82,(231,231,231),14)
    for i in range(rng.randint(5,12)):
        a=rng.uniform(0,math.tau);f=rng.uniform(.69,1.16)
        mask.blob(x+rx*f*math.cos(a),y+ry*f*math.sin(a),rng.uniform(6,20),rng.uniform(5,15),(rng.choice([70,135,220]),)*3,7)
mask.save("art-cover.png")

# Wet basalt/sandstone base has subdued teal reflections and dark joints.
wet=Paint((63,78,78))
for _ in range(190):
    x,y=rng.uniform(0,N),rng.uniform(0,N);w=rng.uniform(24,105);h=rng.uniform(7,24)
    c=rng.choice([(44,59,61),(72,85,83),(87,96,89),(58,71,71),(99,107,98)])
    p=[(x-w,y),(x-w*.2,y-h),(x+w*.8,y-h*.7),(x+w,y+h*.15),(x+w*.32,y+h),(x-w*.65,y+h*.5)]
    wet.poly(p,c);wet.stroke(p[:4],palette(c,11),2)
wet.save("art-wet.png")
print("Created five original periodic painted raster textures",flush=True)
