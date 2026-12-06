"""Original directed ground illustration, not a photograph/noise shader.
Paint shapes at tile-relative scale into one connected world-space canvas.
No screenshot pixels, no per-tile opaque border and no new collision objects.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
import math,random,json,sys,hashlib
prev,out=map(Path,sys.argv[1:3])
out.mkdir(parents=True,exist_ok=True)
m=json.loads((prev/"manifest.json").read_text())
assert m["kind"]=="coastal-master-floor-v016-review-only"
for name,h in m["files"].items():
    assert hashlib.sha256((prev/name).read_bytes()).hexdigest()==h,name
edge=m["floor_polish"]["perimeter_context_cells"]
assert len(edge)==28
bycell={tuple(c["cell"]):c for c in edge}
# 128 authored texels per world unit. In the native isometric rendering
# a .15-.30 unit feature spans several HD pixels, not a single dark speck.
T=128;N=T*8
rng=random.Random(170026)
# Composition authored as a meadow crossed by two soft erosion ribbons.
# Row 0 is the C (negative Y) edge. These are art families, NOT cell rules.
plan=[
    "smmmsmms",
    "mgdggdgm",
    "ggmddggm",
    "gmgmgdgg",
    "mgdggmgg",
    "mggdgmgg",
    "mgmgdggm",
    "rmmgmmmr",
]
assert len(plan)==8 and all(len(row)==8 for row in plan)
palette={
    "grass": [(68,83,36),(83,103,43),(101,122,50),(120,137,61),(145,156,79)],
    "dry": [(100,105,48),(121,127,60),(144,145,75),(163,156,87)],
    "earth":[(112,84,47),(139,108,64),(160,131,81),(183,155,101),(202,175,119)],
    "sand":[(148,118,72),(175,144,91),(197,164,111),(216,188,133),(230,203,150)],
    "stone":[(75,72,62),(103,98,81),(131,124,102),(162,150,122),(193,179,148)],
}
base_g={"g":.87,"m":.55,"d":.20,"s":.15,"r":.43}
base_colors={"g":(103,122,55),"m":(132,137,70),"d":(167,139,85),"s":(193,165,110),"r":(135,126,92)}
# Continuous hand-directed palette across tile boundaries: cubic
# interpolation only for composition, followed by crisp drawn shapes.
yy,xx=np.indices((N,N),dtype=np.float32)
wx=(xx+.5)/T;wy=8-(yy+.5)/T
def smooth(v):return np.clip(v,0,1)**2*(3-2*np.clip(v,0,1))
def sample_grid(a):
    x=np.clip(wx-.5,0,7);y=np.clip(wy-.5,0,7)
    i=x.astype(np.int32);j=y.astype(np.int32);i1=np.minimum(i+1,7);j1=np.minimum(j+1,7)
    u=smooth(x-i);v=smooth(y-j)
    if a.ndim==3:u=u[:,:,None];v=v[:,:,None]
    return (a[j,i]*(1-u)+a[j,i1]*u)*(1-v)+(a[j1,i]*(1-u)+a[j1,i1]*u)*v
gr=np.array([[base_g[k] for k in row] for row in plan],dtype=np.float32)
colors=np.array([[base_colors[k] for k in row] for row in plan],dtype=np.float32)
coverage=sample_grid(gr);base=sample_grid(colors)
# Use real measured v016 edge context with tangential interpolation and
# fade toward the inside. Keep sand/rock influence exactly at the coast.
sx=np.zeros((8,8),np.float32);rx=sx.copy()
for (x,y),e in bycell.items():sx[y,x]=e["sand"];rx[y,x]=e["rock"]
boundary=np.minimum.reduce([wx,wy,8-wx,8-wy])
fade=1-smooth((boundary-.10)/1.05)
sw=sample_grid(sx)*fade
rw=sample_grid(rx)*fade
sw=np.clip(sw*(1-rw*.42),0,1)
coverage=np.clip(coverage*(1-.85*sw)*(1-.52*rw),0,1)
base=base*(1-sw[:,:,None]*.83)+np.array([199,170,116])*sw[:,:,None]*.83
base=base*(1-rw[:,:,None]*.64)+np.array([137,127,97])*rw[:,:,None]*.64
# Very low-contrast broad color steps, not a fog of fine random noise.
# Quantized groups survive the final isometric sample.
broad=np.sin(wx*2.1+wy*.84)+.6*np.sin(wy*3.7-wx*1.6)
base=np.clip(np.round((base+broad[:,:,None]*3)/4)*4,0,255).astype(np.uint8)
im=Image.fromarray(base,"RGB")
height=Image.new("L",(N,N),96)
d=ImageDraw.Draw(im);h=ImageDraw.Draw(height)
def pt(x,y):return (int(round(x*T)),int(round((8-y)*T)))
def pp(x,y):return (int(round(x)),int(round(y)))
def world_at(p):
    x,y=p;return min(N-1,max(0,int(x))),min(N-1,max(0,int(y)))
def tone(c,f):return tuple(min(255,max(0,round(v*f))) for v in c)
def pick(p):
    x,y=world_at(p);return coverage[y,x],sw[y,x],rw[y,x]
def poly(pts,c,hv=None):
    pts=[pp(x,y) for x,y in pts];d.polygon(pts,fill=c)
    if hv is not None:h.polygon(pts,fill=hv)
def line(pts,c,w=1,hv=None):
    pts=[pp(x,y) for x,y in pts];d.line(pts,fill=c,width=w,joint="curve")
    if hv is not None:h.line(pts,fill=hv,width=w,joint="curve")
def blob(x,y,rx,ry,n=11):
    a=rng.random()*math.tau
    return [(x+rx*math.cos(a+i*math.tau/n)*rng.uniform(.75,1.17),y+ry*math.sin(a+i*math.tau/n)*rng.uniform(.75,1.17)) for i in range(n)]
# Interlocking colored turf/earth islands span boundaries. They do not
# follow square tile outlines, and each is large enough to read.
patches=0
for iy in range(8):
    for ix in range(8):
        for j in range(9):
            x,y=pt(ix+rng.uniform(.06,.94),iy+rng.uniform(.06,.94));g,s,r=pick((x,y))
            group="sand" if s>.48 else ("stone" if r>.57 and rng.random()<.48 else ("grass" if rng.random()<g else "earth"))
            pal=palette[group];idx=rng.randrange(1,len(pal)-1)
            rx0=rng.uniform(11,29);ry0=rng.uniform(8,22)
            pts=blob(x,y,rx0,ry0,11)
            # Shadow bank / main mass / broken highlight lip, with distinct
            # shape scale rather than a tiny speck or soft airbrush.
            poly([(a+1,b+2) for a,b in pts],pal[idx-1],92)
            poly(pts,pal[idx],100)
            if rng.random()<.69:
                lo=[p for p in pts if p[1]<y-ry0*.17]
                if len(lo)>=2:line(lo,pal[idx+1],rng.choice([2,3,4]),109)
            patches+=1
# Connected wear ribbons: deliberately asymmetrical discontinuous
# strokes tracing exposed dirt, not hard road borders.
ribbons=[[(.45,2.38),(1.55,2.08),(2.55,2.82),(3.24,3.17),(4.12,4.03),(5.38,4.03),(6.65,5.03),(7.55,5.17)],
         [(3.32,.62),(3.01,1.42),(3.70,2.08),(3.89,3.00),(4.12,4.03)]]
for j,path in enumerate(ribbons):
    for k,(a,b) in enumerate(zip(path,path[1:])):
        for l in range(12):
            t=l/12
            wx0=a[0]*(1-t)+b[0]*t+rng.uniform(-.095,.095)
            wy0=a[1]*(1-t)+b[1]*t+rng.uniform(-.095,.095)
            x,y=pt(wx0,wy0);g,s,r=pick((x,y))
            p=palette["sand"] if s>.55 else palette["earth"]
            q=blob(x,y,rng.uniform(10,23),rng.uniform(8,18),9)
            poly(q,p[rng.choice([1,2,2,3])],91)
            if l%3==0:line(q[:3],p[3],3,102)
# Deliberate illustration vocabulary: a bent grassy fan with contact
# shadow and lit blades; embedded angular stones with separate facets;
# grouped soil fissures with a highlighted bank; sandy ripple strokes.
def turf(cx,cy,size,dry=False):
    g,s,r=pick((cx,cy))
    p=palette["dry"] if dry else palette["grass"]
    # irregular connected sod silhouette instead of detached black dots
    shadow=blob(cx,cy+size*.16,size*.74,size*.33,9)
    poly(shadow,tone(p[0],.96),105)
    mass=blob(cx,cy,size*.70,size*.40,11)
    poly(mass,p[1],115)
    # A group of overlapping tapered blades. Width and length selected to
    # remain visible at native zoom, not 1-texel hatching.
    for k in range(8):
        x=cx+rng.uniform(-size*.50,size*.50);y=cy+rng.uniform(-size*.18,size*.22)
        length=rng.uniform(.43,.83)*size;w=rng.uniform(.10,.18)*size
        a=rng.uniform(-2.55,-.55);dx=math.cos(a);dy=math.sin(a)
        q=[(x-w*.5,y),(x+w*.5,y),(x+dx*length*.50+w*.22,y+dy*length*.54),(x+dx*length,y+dy*length)]
        poly(q,p[min(len(p)-1,rng.choice([1,2,2,3]))],rng.choice([125,136,149]))
        line([q[0],q[-1]],p[-1],max(2,round(w*.27)),153)
    line([(cx-size*.43,cy+size*.13),(cx-size*.13,cy+size*.22),(cx+size*.22,cy+size*.19)],p[0],3,103)
def stone(cx,cy,size):
    # One silhouette, three large connected facets and a warm highlight.
    w=size;hh=size*.59
    pts=[(cx-w*.55,cy+hh*.14),(cx-w*.28,cy-hh*.56),(cx+w*.25,cy-hh*.62),
         (cx+w*.55,cy-hh*.09),(cx+w*.38,cy+hh*.51),(cx-w*.20,cy+hh*.59)]
    pts=[(x+rng.uniform(-1.5,1.5),y+rng.uniform(-1.5,1.5)) for x,y in pts]
    a,b,c,e,f,g=pts
    poly([(x+size*.13,y+size*.16) for x,y in pts],(91,82,54),91)
    poly(pts,palette["stone"][1],129)
    ridge=(cx-w*.05,cy-hh*.06)
    poly([a,b,c,ridge],palette["stone"][3],157)
    poly([c,e,f,ridge],palette["stone"][2],145)
    poly([a,ridge,f,g],palette["stone"][0],122)
    line([a,b,c],palette["stone"][4],max(2,round(size*.095)),167)
    line([ridge,e],palette["stone"][1],2,137)
def fissure(cx,cy,size,sand=False):
    # Branching crack has a dark depression and a lighter exposed bank,
    # not a straight repeating tile seam.
    a=rng.uniform(-math.pi,math.pi);dx,dy=math.cos(a),math.sin(a)
    p=palette["sand"] if sand else palette["earth"]
    pts=[(cx,cy)]
    for k in range(4):
        x,y=pts[-1];length=size*rng.uniform(.22,.36)
        pts.append((x+dx*length-dy*rng.uniform(-size*.14,size*.14),y+dy*length+dx*rng.uniform(-size*.14,size*.14)))
    line([(x+1.8,y+2.0) for x,y in pts],p[-1],3,109)
    line(pts,p[0],3,76)
    x,y=pts[2];line([(x,y),(x-dy*size*.28,y+dx*size*.28),(x-dy*size*.45+dx*size*.12,y+dx*size*.45+dy*size*.12)],p[1],2,81)
def sandstroke(cx,cy,size):
    pts=[(cx-size*.50,cy+size*.10),(cx-size*.17,cy-size*.08),(cx+size*.19,cy-size*.13),(cx+size*.49,cy)]
    line([(x,y+2) for x,y in pts],(163,135,83),3,94)
    line(pts,(222,194,140),3,110)
def blossoms(cx,cy,size):
    # A compact cream cluster with its stems, not individual pepper spots.
    turf(cx,cy,size*.79)
    for k in range(3):
        a=2*math.pi*k/3+.25;x=cx+math.cos(a)*size*.26;y=cy-size*.24+math.sin(a)*size*.17
        poly([(x-3,y),(x,y-3),(x+4,y),(x,y+3)],(220,209,156),155)
        poly([(x,y-1),(x+2,y),(x,y+2),(x-2,y)],(175,143,58),156)
# Explicit placements give each tile a different miniature composition.
# Single grouped motif on most cells; leave many calm tiles entirely free
# of objects. All motifs are paintings/normal detail only.
motifs=[
    "tcfstcst","gt-dgtfg","gts-gtdg","c-gftg-c",
    "gdc-ggtg","t-gfcdgt","gtdg-tfg","sctgtscs",
]
assert len(motifs)==8 and all(len(row)==8 for row in motifs)
records=[];counts={"grass":0,"stone":0,"crack":0,"sand_stroke":0,"flowers":0}
reserved={tuple(p) for st in m["stage_layouts"]["stages"] for key in ("mines","obstacles") for p in st[key]}
for iy,row in enumerate(motifs):
    for ix,k in enumerate(row):
        c=bycell.get((ix,iy),{"sand":0,"rock":0})
        g,s,r=pick(pt(ix+.5,iy+.5))
        # Context takes precedence over authored family at the outer edge.
        if c["sand"]>.69:k="s" if k!="-" else "-"
        if c["rock"]>.67 and k not in "-s":k="t"
        if k=="g" and g<.33:k="d"
        if k=="f" and s>.36:k="s"
        rec={"cell":[ix,iy],"family":plan[iy][ix],"motif":k,"sand":c["sand"],"rock":c["rock"],"reserved":(ix,iy) in reserved}
        records.append(rec)
        # Shoulder placements maintain visually calm central foot space.
        a=(ix*3+iy*5)%8*math.pi/4+.29
        cx,cy=pt(ix+.5+.26*math.cos(a),iy+.5+.26*math.sin(a))
        size=rng.uniform(19,26)
        if k=="-":continue
        if k in "gc":
            turf(cx,cy,size,g<.48);counts["grass"]+=1
            if k=="c":
                stone(cx+size*.52,cy+size*.32,size*.61);counts["stone"]+=1
        elif k=="t":
            stone(cx,cy,size*1.08);counts["stone"]+=1
            if r>.28 or g>.42:
                turf(cx-size*.39,cy+size*.39,size*.73,g<.46);counts["grass"]+=1
        elif k=="d":
            fissure(cx,cy,size*1.19);counts["crack"]+=1
        elif k=="s":
            for j in range(3):sandstroke(cx+j*5,cy+j*7,size*(1-.12*j));counts["sand_stroke"]+=1
        elif k=="f":
            blossoms(cx,cy,size*.94);counts["flowers"]+=1
# Restrained surface strokes sit INSIDE coherent color masses. These
# describe grass texture or exposed sandy grain, not isolated objects.
for iy in range(8):
    for ix in range(8):
        for k in range(6):
            x,y=pt(ix+rng.uniform(.10,.90),iy+rng.uniform(.10,.90));g,s,r=pick((x,y))
            if g>.56 and s<.36:
                p=palette["grass"]
                for j in range(3):
                    xx=x+j*5;yy=y+rng.uniform(-3,3)
                    line([(xx,yy),(xx+rng.uniform(-3,3),yy-rng.uniform(6,10))],p[rng.choice([2,3,4])],2,110)
            elif s>.42:
                sandstroke(x,y,rng.uniform(10,17))
            elif rng.random()<.42:
                line([(x-5,y+1),(x,y-2),(x+7,y)],palette["earth"][3],3,104)
im.save(out/"floor-art-v017.png",optimize=True)
height.save(out/"floor-relief-v017.png",optimize=True)
# Exact tile art proof. Crop selected individual paintings and enlarge
# without blur, separate from the final composed view.
sheet=Image.new("RGB",(768,592),(24,34,38));sd=ImageDraw.Draw(sheet)
chosen=[(1,0),(0,2),(2,3),(3,1),(4,4),(5,2),(5,5),(7,6),(6,3),(3,4),(1,6),(7,7)]
for i,(x,y) in enumerate(chosen):
    crop=im.crop((x*T,(7-y)*T,(x+1)*T,(8-y)*T))
    tile=crop.resize((176,176),Image.Resampling.NEAREST)
    xx=(i%4)*192+8;yy=(i//4)*194+15
    sheet.paste(tile,(xx,yy))
    sd.text((xx,yy-12),f"TILE {x+1},{y+1}",fill=(230,235,224))
sheet.save(out/"tile-art-sheet.png")
report={"source_v016_context_run":47610024611,"world_canvas":[N,N],"pixels_per_cell":T,
        "logical_cells":64,"tile_art_records":records,"context_edge_cells":edge,
        "authored_composition":plan,"authored_motif_plan":motifs,"painted_color_patches":patches,
        "painted_motif_counts":counts,"geometry_objects_added":0,
        "method":"artist-directed deterministic layered polygon illustration; distinct facets, strokes, and painted relief; not a human hand-painted texture or copied concept pixels"}
assert len(records)==64 and patches==576
(out/"tile-art-plan.json").write_text(json.dumps(report,indent=2)+"\n")
print("Painted all 64 connected tiles:",counts,flush=True)
