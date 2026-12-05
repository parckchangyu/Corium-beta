"""Hand-directed coastal terrain tiles and small directional pixel sprites.
No runtime rasterization. All inputs and outputs have deterministic geometry.
Tile corner order: NW, NE, SE, SW in world coordinates (not screen compass).
"""
import json
import math
import random
from PIL import Image, ImageDraw, ImageFilter

TILE=100
PAD=2
STRIDE=TILE+2*PAD
COLS=8
VARIANTS=4
VIEWS=32
CELL=64
DETAIL_VARIANTS=3
KINDS=("stone","turf","sand","grass")
ANCHOR=(32,40)
DENSITY=2
# Art-directed, connected patches rather than random checkerboards.
# Nine shared corner samples per row, eight-by-eight terrain cells.
LAYOUTS=(
    ("000000000","001110000","011111000","011100110","001000110","000011110","011111100","011100000","000000000"),
    ("000000000","011100000","011110110","001110110","000000110","000111100","001111100","001110000","000000000"),
    ("000000000","000110000","011110000","011100110","001001110","001111110","000111100","000110000","000000000"),
    ("000000000","011100110","011100110","001000100","000111000","011111100","011001100","010000000","000000000"),
    ("000000000","001111100","011111100","001110000","000001110","011001110","011000110","000000000","000000000"),
)

def clamp(x,a=0,b=1):
    return min(b,max(a,x))

def smooth(x):
    x=clamp(x)
    return x*x*(3-2*x)

def mix(a,b,t):
    return a+(b-a)*t

def rgb_mix(a,b,t):
    return tuple(round(mix(x,y,t)) for x,y in zip(a,b))

def periodic_noise(seed,period):
    rng=random.Random(seed)
    values=[[rng.random()*2-1 for _ in range(period)] for _ in range(period)]
    def at(u,v):
        x=u*period;y=v*period
        i=math.floor(x);j=math.floor(y)
        a=smooth(x-i);b=smooth(y-j)
        return mix(mix(values[j%period][i%period],values[j%period][(i+1)%period],a),
                   mix(values[(j+1)%period][i%period],values[(j+1)%period][(i+1)%period],a),b)
    return at

# Bounded, deliberately stepped pixel colors. No airbrushed gradients,
# saturated checkerboard tiles, or high contrast noise under the actors.
SAND=((139,113,76),(159,132,91),(179,153,109),(197,172,126),(212,188,145))
EARTH=((112,96,62),(130,113,69),(148,129,80),(164,145,92),(179,159,107))
TURF=((66,82,46),(84,101,51),(101,118,61),(120,132,72),(139,147,87))

def tile_bank(guide):
    # A high-resolution existing ImageGen source contributes grain and authored
    # material texture, rather than scaling up the previous 128px board.
    source=guide.convert("L").filter(ImageFilter.MedianFilter(3)).resize((TILE-1,TILE-1),Image.Resampling.BOX)
    grain=source.load()
    coarse=periodic_noise(605,5)
    medium=periodic_noise(130,13)
    fine=periodic_noise(206,35)
    # Shared texture noise and exact endpoint sampling guarantee matching seams.
    basis=[]
    for y in range(TILE):
        v=y/(TILE-1)
        for x in range(TILE):
            u=x/(TILE-1)
            edge=min(u,1-u,v,1-v)
            # Same samples at opposite edges; variants never affect outer pixels.
            grainValue=(grain[x%(TILE-1),y%(TILE-1)]-128)/128
            basis.append((u,v,edge,coarse(u,v),medium(u,v),fine(u,v),grainValue))
    bank=[]
    for mask in range(16):
        nw,ne,se,sw=[(mask>>i)&1 for i in range(4)]
        for variant in range(VARIANTS):
            variantNoise=periodic_noise(1206+variant*313,9)
            field=[]
            for u,v,edge,a,b,n,gr in basis:
                base=mix(mix(nw,ne,u),mix(sw,se,u),v)
                # Offset only the transition, not the uniform sand/grass cores.
                transition=math.sin(math.pi*clamp(base))
                field.append(clamp(base+transition*(.15*a+.085*b+.034*n+.12*variantNoise(u,v)*smooth(edge*6))))
            pixels=[]
            for index,(u,v,edge,a,b,n,gr) in enumerate(basis):
                x,y=index%TILE,index//TILE;f=field[index]
                # The low earth bank has a highlight on the lit side and a
                # narrow occlusion shadow below it. Direction is world-fixed.
                dx=field[y*TILE+min(TILE-1,x+2)]-field[y*TILE+max(0,x-2)]
                dy=field[min(TILE-1,y+2)*TILE+x]-field[max(0,y-2)*TILE+x]
                bankLight=clamp((dx+dy*.65)*8,-.85,.85)*smooth(edge*13)
                variation=variantNoise(u,v)*smooth(edge*8)
                shade=round(clamp(2+.82*a+.65*b+.42*n+.62*gr+.48*variation+bankLight,0,4))
                if f<.38:
                    color=SAND[shade]
                elif f<.48:
                    color=rgb_mix(SAND[shade],EARTH[shade],smooth((f-.38)/.10))
                elif f<.57:
                    color=EARTH[shade]
                elif f<.66:
                    color=rgb_mix(EARTH[shade],TURF[shade],smooth((f-.57)/.09))
                else:
                    color=TURF[shade]
                pixels.append(color)
            tile=Image.new("RGB",(TILE,TILE));tile.putdata(pixels)
            d=ImageDraw.Draw(tile)
            rng=random.Random(3307+mask*709+variant*313)
            # Small two-tone grit and turf blade clusters leave the outer eight
            # pixels untouched. These are ground texture, not blocking objects.
            for _ in range(42):
                x,y=rng.randrange(9,TILE-9),rng.randrange(9,TILE-9)
                f=field[y*TILE+x]
                c=tile.getpixel((x,y))
                if f>.66 and rng.random()<.48:
                    d.line([(x,y),(x+1,y-2),(x+1,y-3)],fill=rgb_mix(c,(59,76,42),.55))
                    d.point((x,y-2),fill=rgb_mix(c,(179,184,112),.40))
                else:
                    d.point((x,y),fill=rgb_mix(c,(82,70,53),.35))
                    d.point((x,y-1),fill=rgb_mix(c,(228,210,162),.34))
            bank.append(tile.convert("RGBA"))
    # Compare all possible matching edge endpoints, across all art variants.
    # The actual saved pixels, not just mask metadata, must match.
    horizontal={};vertical={}
    for idx,tile in enumerate(bank):
        mask=idx//VARIANTS
        a,b,c,d=[(mask>>i)&1 for i in range(4)]
        edges=(((a,b),tile.crop((0,0,TILE,1)),horizontal),
               ((d,c),tile.crop((0,TILE-1,TILE,TILE)),horizontal),
               ((a,d),tile.crop((0,0,1,TILE)),vertical),
               ((b,c),tile.crop((TILE-1,0,TILE,TILE)),vertical))
        for key,im,table in edges:
            raw=im.tobytes()
            if key in table and table[key]!=raw:
                raise ValueError("Coastal tile edge mismatch: "+str((idx,key)))
            table[key]=raw
    return bank

def extrude(target,im,x,y,pad):
    w,h=im.size
    target.paste(im,(x+pad,y+pad))
    target.paste(im.crop((0,0,w,1)).resize((w,pad),Image.Resampling.NEAREST),(x+pad,y))
    target.paste(im.crop((0,h-1,w,h)).resize((w,pad),Image.Resampling.NEAREST),(x+pad,y+h+pad))
    # The horizontal bands are included in the side extrusions.
    target.paste(target.crop((x+pad,y,x+pad+1,y+h+2*pad)).resize((pad,h+2*pad),Image.Resampling.NEAREST),(x,y))
    target.paste(target.crop((x+pad+w-1,y,x+pad+w,y+h+2*pad)).resize((pad,h+2*pad),Image.Resampling.NEAREST),(x+pad+w,y))

def layout_ids(stage):
    grid=LAYOUTS[stage-1]
    assert len(grid)==9 and all(len(row)==9 and set(row)<=set("01") for row in grid)
    rows=[]
    for y in range(8):
        for x in range(8):
            bits=[grid[y][x],grid[y][x+1],grid[y+1][x+1],grid[y+1][x]]
            mask=sum(int(b)<<i for i,b in enumerate(bits))
            variant=(x*17+y*31+stage*13+x*y*3)%VARIANTS
            rows.append(mask*VARIANTS+variant)
    return rows

def pixel_detail(kind,variant,heading):
    # Offline model of small natural details. Actual baked orthographic views,
    # with a fixed world-space key light and baked contact shadow.
    rng=random.Random(206000+KINDS.index(kind)*491+variant*73)
    rot=heading*2*math.pi/VIEWS
    co,si=math.cos(rot),math.sin(rot)
    im=Image.new("RGBA",(CELL,CELL),(0,0,0,0))
    def pt(v):
        x,y,z=v
        return (round(ANCHOR[0]+DENSITY*42*(x*(co+si)+y*(si-co))),
                round(ANCHOR[1]+DENSITY*(23*(x*(co-si)+y*(co+si))-z)))
    def depth(v):
        x,y,z=v
        return 23*(x*(co-si)+y*(co+si))+.62*z
    faces=[]
    def face(points,color):
        if len(points)>=3:
            faces.append((sum(depth(v) for v in points)/len(points),points,color))
    def shade(color,points):
        a,b,c=points[:3]
        u=[(b[i]-a[i])*(42 if i<2 else 1) for i in range(3)]
        v=[(c[i]-a[i])*(42 if i<2 else 1) for i in range(3)]
        n=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
        l=math.sqrt(sum(x*x for x in n)) or 1
        # Fixed light from the upper-left world side.
        t=clamp((-.46*n[0]-.32*n[1]+.82*n[2])/l,-1,1)
        factor=.85+.32*t
        return tuple(round(clamp(x*factor,0,255)) for x in color)+(255,)
    def pebble(x,y,r,h,color,seed):
        angles=[i*math.tau/7+seed for i in range(7)]
        base=[(x+math.cos(a)*r*(.77+.25*rng.random()),y+math.sin(a)*r*(.78+.24*rng.random()),0) for a in angles]
        upper=[(x+(u-x)*.7,y+(v-y)*.74,h*(.69+.28*rng.random())) for u,v,z in base]
        peak=(x-r*.1,y-r*.05,h)
        for i in range(7):
            j=(i+1)%7
            # Visible outward-facing side faces, then a faceted upper cap.
            if pt(base[j])[0]<pt(base[i])[0]:
                p=[base[i],base[j],upper[j],upper[i]]
                face(p,shade(color,p))
            p=[upper[i],upper[j],peak]
            face(p,shade(color,p))
    def blades(x,y,count,height,color):
        for i in range(count):
            bx=x+rng.uniform(-.035,.035);by=y+rng.uniform(-.035,.035)
            a=rng.random()*math.tau
            dx,dy=math.cos(a),math.sin(a)
            w=.012+rng.random()*.012
            h=height*(.60+rng.random()*.43)
            bend=.045+rng.random()*.030
            l=(bx-dy*w,by+dx*w,0)
            r=(bx+dy*w,by-dx*w,0)
            mid=(bx+dx*bend*.45,by+dy*bend*.45,h*.65)
            tip=(bx+dx*bend,by+dy*bend,h)
            face([l,r,mid],(*rgb_mix(color,(52,74,37),.27),255))
            face([l,mid,tip],(*rgb_mix(color,(194,193,117),.35),255))
            face([r,tip,mid],(*rgb_mix(color,(67,91,41),.18),255))
    # Layer the broad contact shadow under everything. Softened by two
    # different opaque pixel footprints, rather than a screen-space oval.
    shadow=Image.new("RGBA",im.size,(0,0,0,0));d=ImageDraw.Draw(shadow)
    for factor,alpha in [(1.2,30),(.86,52)]:
        points=[pt((.028+math.cos(a*math.tau/12)*.128*factor,.018+math.sin(a*math.tau/12)*.10*factor,0)) for a in range(12)]
        d.polygon(points,fill=(36,39,26,alpha))
    im.alpha_composite(shadow)
    if kind=="stone":
        pebble(-.025,-.02,.091,4.8+variant*.7,(165,151,132),.18+variant*.4)
        pebble(.076,.043,.040,2.3,(181,167,143),.3)
        pebble(-.079,.052,.028,1.6,(151,144,126),.67)
    elif kind=="turf":
        pebble(0,0,.116,2.5,(117,129,68),.25)
        blades(-.018,-.015,5,4.3,(119,143,66))
        blades(.042,.036,3,3.5,(138,151,75))
    elif kind=="sand":
        pebble(0,0,.122,1.9+variant*.3,(190,165,117),.19)
        pebble(-.064,.043,.036,1.2,(172,151,116),.55)
        pebble(.077,-.025,.025,.9,(186,165,122),.45)
    else:
        blades(-.035,-.014,7,6.4,(110,137,59))
        blades(.044,.036,5,4.8,(131,147,68))
    d=ImageDraw.Draw(im)
    for _,points,color in sorted(faces,key=lambda f:f[0]):
        d.polygon([pt(v) for v in points],fill=color)
    return im

def prepare(folder,guide,save):
    bank=tile_bank(guide)
    atlas=Image.new("RGBA",(COLS*STRIDE,COLS*STRIDE))
    for i,tile in enumerate(bank):
        extrude(atlas,tile,(i%COLS)*STRIDE,(i//COLS)*STRIDE,PAD)
    save(atlas,folder,"quay-tiles.webp")
    details=Image.new("RGBA",(VIEWS*CELL,len(KINDS)*DETAIL_VARIANTS*CELL))
    for k,kind in enumerate(KINDS):
        for variant in range(DETAIL_VARIANTS):
            for heading in range(VIEWS):
                sprite=pixel_detail(kind,variant,heading)
                # Reject clipping rather than quietly slicing off geometry.
                box=sprite.getbbox()
                if not box or box[0]<1 or box[1]<1 or box[2]>CELL-1 or box[3]>CELL-1:
                    raise ValueError("Clipped coastal detail "+str((kind,variant,heading,box)))
                details.paste(sprite,(heading*CELL,(k*DETAIL_VARIANTS+variant)*CELL))
    save(details,folder,"quay-detail.webp")
    layouts=[layout_ids(stage) for stage in range(1,6)]
    for stage,ids in enumerate(layouts,1):
        # The old top mesh now uses an edge-extended assembly of the SAME tiles
        # as its narrow natural rim. The actual playable cells use atlas UVs.
        playable=Image.new("RGBA",(8*TILE,8*TILE))
        for i,frame in enumerate(ids):
            playable.paste(bank[frame],(i%8*TILE,i//8*TILE))
        rim=60
        board=Image.new("RGBA",(8*TILE+2*rim,8*TILE+2*rim))
        extrude(board,playable,0,0,rim)
        save(board,folder,f"board-{stage:02}.webp")
        save(board.resize((896,896),Image.Resampling.NEAREST),folder,f"ground-{stage:02}.webp")
    catalog={"schema":1,"tile":{"size":TILE,"padding":PAD,"columns":COLS,"variants":VARIANTS,
            "width":atlas.width,"height":atlas.height,"layouts":layouts},
            "detail":{"cell":CELL,"views":VIEWS,"variants":DETAIL_VARIANTS,"kinds":KINDS,
                      "anchor":ANCHOR,"density":DENSITY,"width":details.width,"height":details.height}}
    (folder/"quay-tileset.json").write_text(json.dumps(catalog,separators=(",",":"))+"\n",encoding="utf-8")
    print("Coastal game art: 64 edge-validated tiles, 384 directional detail sprites, 5 layouts")
    return catalog
