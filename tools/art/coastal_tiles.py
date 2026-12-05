"""Hand-directed coastal terrain tiles and small directional pixel sprites.
No runtime rasterization. All inputs and outputs have deterministic geometry.
Tile corner order: NW, NE, SE, SW in world coordinates (not screen compass).
"""
import json
import math
import random
from PIL import Image, ImageDraw, ImageFilter

TILE=192
GRAIN_SIZES=(4,6,8)
PAD=4
STRIDE=TILE+2*PAD
COLS=8
VARIANTS=4
VIEWS=32
HEADINGS_PER_PAGE=16
PAGES=VIEWS//HEADINGS_PER_PAGE
CELL=128
DETAIL_VARIANTS=3
KINDS=("stone","turf","sand","grass")
ANCHOR=(64,80)
DENSITY=4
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
    fine=periodic_noise(206,57)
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
            # A shallow turf relief field makes a grass-to-soil transition
            # look like a cut edge with a lit cap, not a painted color patch.
            # It is visual material only: the collision plane never moves.
            heights=[smooth((f-.57)/.105) for f in field]
            pixels=[]
            for index,(u,v,edge,a,b,n,gr) in enumerate(basis):
                x,y=index%TILE,index//TILE;f=field[index]
                # The low earth bank has a highlight on the lit side and a
                # narrow occlusion shadow below it. Direction is world-fixed.
                dx=field[y*TILE+min(TILE-1,x+4)]-field[y*TILE+max(0,x-4)]
                dy=field[min(TILE-1,y+4)*TILE+x]-field[max(0,y-4)*TILE+x]
                hx=heights[y*TILE+min(TILE-1,x+5)]-heights[y*TILE+max(0,x-5)]
                hy=heights[min(TILE-1,y+5)*TILE+x]-heights[max(0,y-5)*TILE+x]
                lit=clamp((hx+hy*.68)*1.9,-1,1)
                seamFade=smooth(edge*17)
                bankLight=clamp((dx+dy*.65)*8,-.85,.85)*seamFade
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
                # Dark earth lip beneath the grass and warm edge highlights.
                # Fade to zero at shared boundaries to retain exact seam texels.
                side=smooth((f-.53)/.045)*(1-smooth((f-.615)/.045))
                cap=smooth((f-.62)/.025)*(1-smooth((f-.69)/.04))
                if side>0 and seamFade>0:
                    earthLip=(104,82,52) if lit<.25 else (151,125,76)
                    color=rgb_mix(color,earthLip,side*seamFade*(.36+.22*abs(lit)))
                if cap>0 and seamFade>0:
                    capInk=(165,166,97) if lit>.03 else (74,92,43)
                    color=rgb_mix(color,capInk,cap*seamFade*(.24+.26*abs(lit)))
                pixels.append(color)
            tile=Image.new("RGB",(TILE,TILE));tile.putdata(pixels)
            d=ImageDraw.Draw(tile)
            rng=random.Random(3307+mask*709+variant*313)
            # Readable pixel clusters, not tiny single-pixel noise. Blades
            # have shaded bases and lit tips; sand has small flat grit.
            # Keep a twelve-pixel safe band so exact shared edges survive.
            for _ in range(108):
                x,y=rng.randrange(13,TILE-13),rng.randrange(13,TILE-13)
                f=field[y*TILE+x]
                c=tile.getpixel((x,y))
                if f>.65:
                    for k in range(rng.randrange(2,5)):
                        xx=x+rng.randrange(-3,4);yy=y+rng.randrange(-2,3)
                        rise=rng.randrange(3,8);bend=rng.randrange(-2,3)
                        d.line([(xx+1,yy+1),(xx+bend,yy-rise)],fill=rgb_mix(c,(46,66,34),.48),width=2)
                        d.line([(xx,yy),(xx+bend,yy-rise)],fill=rgb_mix(c,(175,182,101),.42),width=1)
                elif rng.random()<.24:
                    r=rng.randrange(2,5)
                    d.polygon([(x-r,y),(x-r+1,y-2),(x+r-1,y-2),(x+r,y),(x+r-2,y+2),(x-r+1,y+2)],fill=rgb_mix(c,(98,82,62),.43))
                    d.line([(x-r+1,y-2),(x+r-1,y-2)],fill=rgb_mix(c,(222,209,165),.51),width=1)
                else:
                    d.line([(x,y),(x+rng.randrange(1,4),y)],fill=rgb_mix(c,(99,85,57),.27),width=1)
            bank.append(tile.convert("RGBA"))
    verify_tile_edges(bank)
    return bank

def verify_tile_edges(bank):
    # Actual image edge texels must match for every compatible corner pair.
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

def grain_suffix(block):
    return "" if block==4 else f"-p{block}"

def block_color(color):
    # Same stepped palette for A/B/C; preserve the authored hue and value.
    return tuple(min(255,max(0,4*round(c/4))) for c in color[:3])

def pixel_blocks(tile,block,index):
    """Rebuild a material at its logical pixel grid, then export 192px.
    The comparison changes visual cluster size, not geometry or placement.
    """
    if block not in GRAIN_SIZES or TILE%block:
        raise ValueError("Invalid coastal grain")
    n=TILE//block
    im=tile.convert("RGB")
    small=im.resize((n,n),Image.Resampling.BOX)
    small.putdata([block_color(c) for c in small.getdata()])
    d=ImageDraw.Draw(small)
    rng=random.Random(208000+index*709)
    # Deliberate grass blades and grit clusters, readable in a 48/32/24
    # logical-pixel tile. Same normalized locations and palette in all modes.
    for _ in range(15):
        u,v=rng.uniform(.15,.85),rng.uniform(.15,.85)
        x,y=max(3,min(n-4,round(u*(n-1)))),max(3,min(n-4,round(v*(n-1))))
        c=block_color(im.getpixel((round(u*(TILE-1)),round(v*(TILE-1)))))
        turf=c[1]>c[0] and c[1]>c[2]+22
        if turf:
            shadow=block_color(rgb_mix(c,(46,66,34),.45))
            light=block_color(rgb_mix(c,(178,185,104),.48))
            d.point((x,y+1),fill=shadow)
            d.line([(x,y),(x-1,y-1)],fill=shadow)
            d.point((x+1,y-1),fill=light)
            if rng.random()<.4:d.point((x,y-2),fill=light)
        elif rng.random()<.36:
            d.point((x+1,y),fill=block_color(rgb_mix(c,(99,82,62),.43)))
            d.point((x,y-1),fill=block_color(rgb_mix(c,(224,208,164),.48)))
    # Average the exact shared source edge separately. Opposite edges with
    # matching corner codes therefore retain identical logical block rows.
    for y in (0,n-1):
        src=0 if y==0 else TILE-1
        strip=im.crop((0,src,TILE,src+1)).resize((n,1),Image.Resampling.BOX)
        for x in range(n):small.putpixel((x,y),block_color(strip.getpixel((x,0))))
    for x in (0,n-1):
        src=0 if x==0 else TILE-1
        strip=im.crop((src,0,src+1,TILE)).resize((1,n),Image.Resampling.BOX)
        for y in range(n):small.putpixel((x,y),block_color(strip.getpixel((0,y))))
    for x in (0,n-1):
        for y in (0,n-1):
            small.putpixel((x,y),block_color(im.getpixel((0 if x==0 else TILE-1,0 if y==0 else TILE-1))))
    result=small.convert("RGBA").resize((TILE,TILE),Image.Resampling.NEAREST)
    if result.resize((n,n),Image.Resampling.NEAREST).resize((TILE,TILE),Image.Resampling.NEAREST).tobytes()!=result.tobytes():
        raise ValueError("Grain is not an exact pixel block")
    return result

def grain_bank(bank,block):
    result=[pixel_blocks(tile,block,i) for i,tile in enumerate(bank)]
    verify_tile_edges(result)
    return result

def reflect_rim(playable,rim):
    # Extend with a short reflected material strip rather than stretching a
    # one-pixel edge across the whole rim. Same world outline and UV span.
    w,h=playable.size
    board=Image.new("RGBA",(w+2*rim,h+2*rim))
    board.paste(playable,(rim,rim))
    board.paste(playable.crop((0,0,w,rim)).transpose(Image.Transpose.FLIP_TOP_BOTTOM),(rim,0))
    board.paste(playable.crop((0,h-rim,w,h)).transpose(Image.Transpose.FLIP_TOP_BOTTOM),(rim,rim+h))
    board.paste(board.crop((rim,0,2*rim,h+2*rim)).transpose(Image.Transpose.FLIP_LEFT_RIGHT),(0,0))
    board.paste(board.crop((w,0,w+rim,h+2*rim)).transpose(Image.Transpose.FLIP_LEFT_RIGHT),(w+rim,0))
    return board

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
    def turf_shelf():
        # A tiny irregular sod island, with a brown soil side and a green
        # upper surface. This geometry is rendered into all 32 sprite views.
        angles=[i*math.tau/9+.28 for i in range(9)]
        outline=[(math.cos(a)*(.125+rng.random()*.018),math.sin(a)*(.112+rng.random()*.021)) for a in angles]
        bottom=[(x,y,0) for x,y in outline]
        edge=[(x*.98,y*.98,2.4+rng.random()*.45) for x,y in outline]
        top=[(x*.86,y*.86,3.3+rng.random()*.35) for x,y in outline]
        for i in range(len(outline)):
            j=(i+1)%len(outline)
            if pt(bottom[j])[0]<pt(bottom[i])[0]:
                p=[bottom[i],bottom[j],edge[j],edge[i]]
                face(p,shade((125,96,65),p))
                p=[edge[i],edge[j],top[j],top[i]]
                face(p,shade((93,115,51),p))
            p=[top[i],top[j],(0,0,3.65)]
            face(p,shade((137,153,74),p))
        # Rim blades interrupt the straight cap silhouette and reveal volume.
        for i,(x,y) in enumerate(outline):
            if (i+variant)%2==0:blades(x*.68,y*.68,3,5.6,(120,147,65),base_z=2.7)
        blades(-.03,-.018,6,5.3,(144,157,76),base_z=3.0)
        blades(.05,.03,4,4.4,(125,147,65),base_z=2.8)

    def blades(x,y,count,height,color,base_z=0):
        for i in range(count):
            bx=x+rng.uniform(-.035,.035);by=y+rng.uniform(-.035,.035)
            a=rng.random()*math.tau
            dx,dy=math.cos(a),math.sin(a)
            w=.012+rng.random()*.012
            h=height*(.60+rng.random()*.43)
            bend=.045+rng.random()*.030
            l=(bx-dy*w,by+dx*w,base_z)
            r=(bx+dy*w,by-dx*w,base_z)
            mid=(bx+dx*bend*.45,by+dy*bend*.45,base_z+h*.65)
            tip=(bx+dx*bend,by+dy*bend,base_z+h)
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
        turf_shelf()
    elif kind=="sand":
        pebble(0,0,.122,1.9+variant*.3,(190,165,117),.19)
        pebble(-.064,.043,.036,1.2,(172,151,116),.55)
        pebble(.077,-.025,.025,.9,(186,165,122),.45)
    else:
        blades(-.044,-.018,9,7.6,(110,137,59))
        blades(.044,.036,7,5.8,(131,147,68))
        blades(.02,-.053,3,5.0,(148,161,78))
    d=ImageDraw.Draw(im)
    for _,points,color in sorted(faces,key=lambda f:f[0]):
        polygon=[pt(v) for v in points]
        d.polygon(polygon,fill=color)
        # Small hard-edged rock/soil grain is authored at the new density.
        # Confine it to the face mask so it cannot create stray alpha pixels.
        if kind in ("stone","sand","turf"):
            x0=max(1,min(p[0] for p in polygon));x1=min(CELL-2,max(p[0] for p in polygon))
            y0=max(1,min(p[1] for p in polygon));y1=min(CELL-2,max(p[1] for p in polygon))
            if x1-x0>=3 and y1-y0>=3:
                mask=Image.new("1",(x1-x0+1,y1-y0+1))
                ImageDraw.Draw(mask).polygon([(x-x0,y-y0) for x,y in polygon],fill=1)
                # Separate paint RNG: geometry remains the same at every heading.
                grain=random.Random(1207+variant*19+sum(color[:3])+round(sum(v[2] for v in points)*7))
                for _ in range(min(28,(x1-x0)*(y1-y0)//19)):
                    x=grain.randrange(x0,x1+1);y=grain.randrange(y0,y1+1)
                    if mask.getpixel((x-x0,y-y0)):
                        delta=grain.choice((-14,-9,8,12))
                        d.point((x,y),fill=tuple(int(clamp(v+delta,0,255)) for v in color[:3])+(255,))
    return im

def prepare(folder,guide,save):
    authored=tile_bank(guide)
    layouts=[layout_ids(stage) for stage in range(1,6)]
    rim=round(TILE*.6)
    for block in GRAIN_SIZES:
        suffix=grain_suffix(block)
        bank=grain_bank(authored,block)
        atlas=Image.new("RGBA",(COLS*STRIDE,COLS*STRIDE))
        for i,tile in enumerate(bank):
            extrude(atlas,tile,(i%COLS)*STRIDE,(i//COLS)*STRIDE,PAD)
        save(atlas,folder,f"quay-tiles{suffix}.webp")
        for stage,ids in enumerate(layouts,1):
            playable=Image.new("RGBA",(8*TILE,8*TILE))
            for i,frame in enumerate(ids):
                playable.paste(bank[frame],(i%8*TILE,i//8*TILE))
            board=reflect_rim(playable,rim)
            save(board,folder,f"board-{stage:02}{suffix}.webp")
            if block==4:
                # Canvas fallback remains on the default 4px comparison style.
                save(board.resize((896,896),Image.Resampling.NEAREST),folder,f"ground-{stage:02}.webp")
        print(f"Coastal pixel grain: {block}px, {TILE//block} logical samples per tile, 64 edge-validated tiles")
    details=[Image.new("RGBA",(HEADINGS_PER_PAGE*CELL,len(KINDS)*DETAIL_VARIANTS*CELL)) for _ in range(PAGES)]
    for k,kind in enumerate(KINDS):
        for variant in range(DETAIL_VARIANTS):
            for heading in range(VIEWS):
                sprite=pixel_detail(kind,variant,heading)
                box=sprite.getbbox()
                if not box or box[0]<1 or box[1]<1 or box[2]>CELL-1 or box[3]>CELL-1:
                    raise ValueError("Clipped coastal detail "+str((kind,variant,heading,box)))
                page,col=divmod(heading,HEADINGS_PER_PAGE)
                details[page].paste(sprite,(col*CELL,(k*DETAIL_VARIANTS+variant)*CELL))
    for page,image in enumerate(details):
        save(image,folder,"quay-detail"+("-b" if page else "")+".webp")
    catalog={"schema":3,"tile":{"size":TILE,"padding":PAD,"columns":COLS,"variants":VARIANTS,"grains":GRAIN_SIZES,
            "width":atlas.width,"height":atlas.height,"boardWidth":8*TILE+2*rim,"layouts":layouts},
            "detail":{"cell":CELL,"views":VIEWS,"variants":DETAIL_VARIANTS,"kinds":KINDS,
                      "anchor":ANCHOR,"density":DENSITY,"pages":PAGES,"headingsPerPage":HEADINGS_PER_PAGE,
                      "width":details[0].width,"height":details[0].height}}
    (folder/"quay-tileset.json").write_text(json.dumps(catalog,separators=(",",":"))+"\n",encoding="utf-8")
    print("Coastal game art: three 64-tile grain banks, 384 unchanged directional detail sprites, 5 layouts")
    return catalog
