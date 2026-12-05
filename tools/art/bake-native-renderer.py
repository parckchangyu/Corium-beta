"""Bake immutable game art and Korean bitmap glyphs before deployment, not in a browser.
Uses only existing CORIUM source textures and the licensed bundled Pretendard font.
"""
from pathlib import Path
import hashlib
import io
import json
import math
import re
import shutil
import tempfile
import unicodedata

from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageFilter
import coastal_tiles
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
DIST = ROOT / "dist"
ART = DIST / "territos/v17/terrain"
TARGET = DIST / "assets/native-renderer"
REGIONS = ("quay", "quarry", "grove", "core")
VARIANTS = ((0, 0, 1), (0, .17, .81), (.20, 0, .79), (.03, .23, .75), (.23, .22, .76))
BOARD_CROPS = ((0, 0, 384), (15, 21, 360), (24, 0, 360), (0, 33, 350), (34, 28, 350))
NEAREST = Image.Resampling.NEAREST
MEDIUM = Image.Resampling.BILINEAR

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def source_files():
    # Include text in all shipped scripts and game markup, but never generated assets.
    text = sorted(p for p in (DIST / "territos").rglob("*.js") if p.is_file())
    images = [ART / (name + ".webp") for name in (
        "regional-materials-v2", "coastal-materials-v2", "inland-environment-v3",
        "coastal-diorama-v4", "regional-diorama-v4", "coastal-materials-remaster-v1",
        "island-ground", "current")]
    images += [ART / "regions" / (region + "-" + kind + ".webp")
               for region in REGIONS for kind in ("edge", "objects")]
    images += [DIST / "territos/v17/figures" / (name+".webp")
               for name in ("union-hulls","black_comet-hulls","astra-hulls","berths")]
    return text, [Path(__file__), Path(coastal_tiles.__file__), DIST / "index.html", DIST / "assets/PretendardVariable.woff2",
                  DIST / "assets/Pretendard-LICENSE.txt", *text, *images]

def clamp(n):
    return max(0, min(255, n))

def quantize(n, step):
    return clamp(math.floor(n / step + .5) * step)

def crop(image, x, y, w, h, size=None):
    tile = image.crop((x, y, x + w, y + h))
    return tile.resize(size, NEAREST) if size else tile

def read(path):
    with Image.open(path) as image:
        return image.convert("RGBA")

def save(image, folder, name):
    image.save(folder / name, format="WEBP", lossless=True, method=4, exact=True)

def sprite_cells(image, source_y, rows, target):
    # Independent cells preserve alpha boundaries, damage rows, and sprite anchors.
    for row in range(rows):
        for col in range(image.width // 128):
            x, y = col * 128, source_y + row * 128
            small = crop(image, x, y, 128, 128).resize((64, 64), MEDIUM)
            p = list(small.getdata())
            mask = [a >= 104 for _, _, _, a in p]
            out = []
            for i, (r, g, b, a) in enumerate(p):
                if not mask[i]:
                    out.append((0, 0, 0, 0))
                    continue
                xx, yy = i % 64, i // 64
                lit = yy > 0 and not mask[i - 64]
                edge = ((xx > 0 and not mask[i-1]) or (xx < 63 and not mask[i+1])
                        or lit or (yy < 63 and not mask[i+64]))
                lum = .2126*r + .7152*g + .0722*b
                rgb = []
                for c, v in enumerate((r, g, b)):
                    value = (lum + (v-lum)*1.16 - 128)*1.09 + 128
                    if edge:
                        value = value*(.92 if lit else .74) + (7 if c == 2 else 2)
                    rgb.append(quantize(value, 12))
                out.append((*rgb, 255))
            small.putdata(out)
            target.paste(small.resize((128, 128), NEAREST), (x, y))

def skin(image):
    small = image.resize((max(1, round(image.width/4)), max(1, round(image.height/4))), MEDIUM)
    out = []
    for r, g, b, a in small.getdata():
        if not a:
            out.append((0,0,0,0))
            continue
        lum = .2126*r + .7152*g + .0722*b
        out.append((*[clamp(math.floor((lum+(v-lum)*1.14-128)*1.05/16+.5+8)*16) for v in (r,g,b)], a))
    small.putdata(out)
    return small.resize(image.size, NEAREST)

def seamless_water(source):
    # Blend only the small wrap seam, then snap colors to deliberate pixel clusters.
    # No mirrored quadrants or perspective horizon.
    image=source.copy().convert("RGB")
    w,h=image.size
    for axis in (0,1):
        original=image.copy()
        a=original.load();p=image.load();n=(w,h)[axis];other=(h,w)[axis]
        for i in range(5):
            t=(5-i)/10
            for k in range(other):
                l=(i,k) if axis==0 else (k,i)
                r=(n-1-i,k) if axis==0 else (k,n-1-i)
                p[l]=tuple(round(x*(1-t)+y*t) for x,y in zip(a[l],a[r]))
                p[r]=tuple(round(x*(1-t)+y*t) for x,y in zip(a[r],a[l]))
    return image.quantize(64,dither=Image.Dither.NONE).convert("RGBA")

def coastal_prop(col,level,decoration=False):
    # Pixel-rendered 3D-like sprite silhouettes, independent of the board.
    # The 42:23 world basis matches world.js, and the original foot anchor is
    # retained: 64px source x=32, y=62.5 -> the 128px atlas x=64, y=125.
    import random
    rng=random.Random(1701+col*127+level*39+(333 if decoration else 0))
    image=Image.new("RGBA",(64,64),(0,0,0,0))
    d=ImageDraw.Draw(image)
    def pt(u,v,z=0):
        return (round(32+(u-v)*21),round(55+(u+v)*11.5-z*21))
    def poly(vertices,color,outline=None):
        d.polygon([pt(*p) for p in vertices],fill=color,outline=outline)
    def rock(u,v,r,h,seed=0):
        angles=[i*math.pi/3+seed for i in range(6)]
        base=[(u+math.cos(a)*r,v+math.sin(a)*r,0) for a in angles]
        upper=[(u+math.cos(a)*r*.72,v+math.sin(a)*r*.72,h*(.76+.17*rng.random())) for a in angles]
        shades=["#a79c8b","#807a7b","#696674","#555768","#79717a","#b1a28e"]
        faces=[]
        for i in range(6):
            j=(i+1)%6
            if pt(*base[j])[0]<pt(*base[i])[0]:
                faces.append((sum(base[i][:2])+sum(base[j][:2]),[base[i],base[j],upper[j],upper[i]],shades[i]))
        for _,face,color in sorted(faces,key=lambda a:a[0]):
            poly(face,color,"#4f4c52")
        poly(upper,"#c2af91","#776f68")
        # Small plane facets and cracks stay within the rock silhouette.
        poly([upper[0],upper[1],(u,v,h*.81)],"#d6c0a0")
        poly([upper[3],upper[4],(u,v,h*.81)],"#928a81")
        p=pt(*upper[3]);q=pt(u,v,h*.81);d.line([p,q],fill="#756e6c",width=1)
    def crystal(u,v,r,h):
        angles=[i*math.pi/3+.27 for i in range(6)]
        base=[(u+math.cos(a)*r,v+math.sin(a)*r,.04) for a in angles]
        upper=[(u+math.cos(a)*r*.83,v+math.sin(a)*r*.83,h*.73) for a in angles]
        tip=(u-r*.19,v-r*.08,h)
        colors=["#9853dc","#642d9e","#4b276f","#7c42c6","#bc83fa","#b46ef1"]
        faces=[]
        for i in range(6):
            j=(i+1)%6
            if pt(*base[j])[0]<pt(*base[i])[0]:
                faces.append((sum(base[i][:2])+sum(base[j][:2]),i,j))
        for _,i,j in sorted(faces):
            poly([base[i],base[j],upper[j],upper[i]],colors[i],"#653786")
            poly([upper[i],upper[j],tip],["#e5b9ff","#ad72f1","#8051d8","#b473ef","#e0b4ff","#f2d4ff"][i])
        i=min(range(6),key=lambda k:pt(*upper[k])[0])
        d.line([pt(*base[i]),pt(*upper[i]),pt(*tip)],fill="#e9bfff",width=1)
        d.line([pt(*upper[(i+1)%6]),pt(*tip)],fill="#fff0ff",width=1)
    if decoration:
        if col%2==0:
            r=.31;h=.34
            b=[(-r,-r,0),(r,-r,0),(r,r,0),(-r,r,0)]
            t=[(x,y,h) for x,y,z in b]
            poly([b[1],b[2],t[2],t[1]],"#8b633b","#453a31")
            poly([b[2],b[3],t[3],t[2]],"#5f492d","#453a31")
            poly(t,"#cfaa69","#795b39")
            poly([(-.08,-r,h+.01),(.08,-r,h+.01),(.08,r,h+.01),(-.08,r,h+.01)],"#817b66")
        else:
            for k in range(7):
                u=rng.uniform(-.27,.2);v=rng.uniform(-.22,.25)
                a=pt(u,v);b=pt(u+rng.uniform(-.12,.12),v-.04,rng.uniform(.22,.42))
                d.line([a,b],fill=rng.choice(["#627435","#8c9b49","#a2a65b"]),width=2)
    elif col==4:
        rock(-.05,-.09,.64,.26,0.1)
        for u,v,r,h in [(-.29,-.18,.17,.84),(.25,-.22,.18,1.03),(-.18,.14,.22,1.60),(.35,.19,.13,.68),(.04,.37,.14,.57)]:
            crystal(u,v,r,h)
        for u,v,r,h in [(-.33,.32,.19,.20),(.39,.16,.15,.17),(.06,.40,.18,.20)]:
            rock(u,v,r,h)
    else:
        h=(.92+.08*col)*(1-.27*min(level,2))
        for u,v,r,rh in [(-.32,-.19,.29,h*.54),(.21,-.28,.26,h*.68),(-.03,.01,.52,h),(.32,.23,.24,h*.48),(-.25,.28,.22,h*.38)]:
            rock(u,v,r,rh,.18*col)
        # moss flecks near the foot, far below the obstruction silhouette
        for k in range(6):
            a=pt(rng.uniform(-.44,.44),rng.uniform(.14,.42),.07)
            d.point(a,fill=rng.choice(["#777e46","#92935b","#b5ad75"]))
    return image.resize((128,128),NEAREST)

# Rebuild crisp, higher-resolution pixel clusters using the approved material
# artwork as a coarse palette/layout guide. This is new texel detail, not a
# larger export of the former 128px (lossy WebP) patch.
def coastal_noise(rng,size,cells):
    image=Image.new("L",(cells,cells))
    image.putdata([rng.randrange(256) for _ in range(cells*cells)])
    return image.resize(size,Image.Resampling.BILINEAR)

def coastal_ground(source,stage):
    import random
    size=(512,512)
    rng=random.Random(120200+stage)
    guide=source.convert("RGB").filter(ImageFilter.MedianFilter(3)).resize((64,64),Image.Resampling.BOX).resize(size,Image.Resampling.BILINEAR)
    broad=coastal_noise(rng,size,15)
    patch=coastal_noise(rng,size,51)
    grain=coastal_noise(rng,size,171)
    palettes=(
        [(153,118,76),(167,132,85),(181,147,96),(195,161,107),(207,174,119)],
        [(126,108,67),(139,121,72),(153,134,79),(165,145,87),(177,155,95)],
        [(84,100,49),(96,112,54),(111,124,61),(126,137,69),(142,149,79)]
    )
    pixels=[]
    materials=bytearray()
    for (r,g,b),a,c,n in zip(guide.getdata(),broad.getdata(),patch.getdata(),grain.getdata()):
        boundary=r-g+(c-128)*.052+(n-128)*.018
        kind=2 if boundary<25 else 1 if boundary<35 else 0
        shade=2+(a-128)/69+(c-128)/85+(n-128)/155
        shade+=(r+g-(235 if kind==2 else 288 if kind==1 else 352))/95
        shade=max(0,min(4,round(shade)))
        pixels.append(palettes[kind][shade])
        materials.append(kind)
    image=Image.new("RGB",size)
    image.putdata(pixels)
    d=ImageDraw.Draw(image)
    # Very small environmental detail, never a fake collision obstacle.
    for _ in range(1450):
        x,y=rng.randrange(2,510),rng.randrange(2,510)
        kind=materials[y*512+x]
        if kind==2:
            if rng.random()<.20:
                d.line([(x,y),(x-1,y-2)],fill=(78,97,48))
                d.line([(x,y),(x+1,y-3)],fill=(153,158,86))
            else:
                d.point((x,y),fill=rng.choice([(92,107,52),(145,150,77),(120,132,66)]))
        else:
            d.point((x,y),fill=(128,101,70) if kind==0 else (112,99,61))
            if rng.random()<.34:
                d.point((x,y-1),fill=(212,185,135) if kind==0 else (175,158,100))
    # Add readable, low-profile ground clusters rather than single texels.
    # These details are baked material, never entities or obstacles.
    for gy in range(8):
        for gx in range(8):
            x=gx*64+rng.randrange(14,46)
            y=gy*64+rng.randrange(14,46)
            kind=materials[y*512+x]
            if kind==2:
                for k in range(rng.randrange(3,6)):
                    xx=x+rng.randrange(-8,9); yy=y+rng.randrange(-6,7)
                    for dx,dy in [(-4,-5),(-2,-8),(1,-9),(4,-6)]:
                        d.line([(xx,yy),(xx+dx,yy+dy)],fill=(79,91,45),width=2)
                        d.line([(xx,yy-1),(xx+dx,yy+dy)],fill=rng.choice([(143,151,76),(116,132,60),(157,158,83)]),width=1)
            else:
                if rng.random()<.72:
                    for k in range(rng.randrange(2,4)):
                        xx=x+rng.randrange(-9,10); yy=y+rng.randrange(-7,8)
                        rx=rng.randrange(3,7); ry=rng.randrange(2,5)
                        d.polygon([(xx-rx,yy),(xx-rx+2,yy-ry),(xx+rx-2,yy-ry),(xx+rx,yy),(xx+rx-2,yy+ry),(xx-rx+2,yy+ry)],fill=(119,100,78))
                        d.polygon([(xx-rx+1,yy-1),(xx-rx+3,yy-ry),(xx+rx-2,yy-ry),(xx+rx-1,yy),(xx,yy+ry-1)],fill=(156,142,119))
                        d.line([(xx-rx+2,yy-ry+1),(xx+rx-2,yy-ry+1)],fill=(193,177,145),width=1)
                else:
                    for k in range(3):
                        yy=y+4*k; length=rng.randrange(9,20)
                        d.line([(x-length//2,yy),(x,yy-2),(x+length//2,yy-1)],fill=(159,130,86),width=1)
                        d.line([(x-length//2+1,yy+1),(x,yy-1),(x+length//2,yy)],fill=(204,174,121),width=1)
    return image.convert("RGBA")

def coastal_grade(source,kind):
    # Preserve color/material detail and directional lighting in the original
    # art, with a restrained warm-earth / slate-shadow grade shared by actors.
    im=source.convert("RGBA")
    pixels=[]
    for r,g,b,a in im.getdata():
        if a<28:
            pixels.append((0,0,0,0));continue
        l=.2126*r+.7152*g+.0722*b
        if kind=="water":
            rgb=(l*.48+4,l*.91+12,l*1.12+17)
        elif kind=="ore" and r>g*1.28 and b>g*1.30:
            # Shift the authored magenta energy core into CORIUM violet.
            rgb=(r*.72+b*.12,g*.95+min(19,l*.17),b*.96+r*.12)
        elif kind=="rock":
            q=(l-118)*1.13+118
            rgb=(q*1.08+5,q*.99,q*.90-2)
        else:
            q=(l-120)*1.08+120
            rgb=(q+(r-l)*.72,q+(g-l)*.72,q+(b-l)*.72)
        pixels.append(tuple(round(clamp(v)) for v in rgb)+(a,))
    im.putdata(pixels)
    return im

def coastal_water(source):
    # Crop only the authored overhead sea material, not a scenic horizon.
    # Keep its actual wave crests and use the existing world-projected motion.
    w,h=source.size
    span=min(w,h,768)
    x=max(0,(w-span)//2);y=max(0,(h-span)//2)
    im=coastal_grade(crop(source,x,y,span,span,(768,768)),"water").convert("RGB")
    # Blend the wrap seam in a 24px band without replacing the wave forms.
    for axis in (0,1):
        old=im.copy();p=im.load();a=old.load()
        n=im.width if axis==0 else im.height
        other=im.height if axis==0 else im.width
        for i in range(24):
            t=(24-i)/48
            for k in range(other):
                l=(i,k) if axis==0 else (k,i)
                r=(n-1-i,k) if axis==0 else (k,n-1-i)
                p[l]=tuple(round(x*(1-t)+y*t) for x,y in zip(a[l],a[r]))
                p[r]=tuple(round(x*(1-t)+y*t) for x,y in zip(a[r],a[l]))
    return im.quantize(colors=160,dither=Image.Dither.NONE).convert("RGBA")

def coastal_wall(source):
    # The authored cliff strip already contains eroded strata, soil, and
    # shadowed crevices. Keep those details rather than substitute flat bands.
    original=coastal_grade(crop(source,0,0,512,256),"terrain")
    im=Image.new("RGBA",(1024,256))
    im.paste(original,(0,0))
    shift=173
    im.paste(original.crop((shift,0,512,256)),(512,0))
    im.paste(original.crop((0,0,shift,256)),(1024-shift,0))
    # Soften only the joins, leaving the layered rock and surface intact.
    for x in (512,1024-shift):
        for i in range(-6,6):
            for y in range(256):
                a=im.getpixel((x-7,y));b=im.getpixel((x+6,y))
                t=(i+7)/13
                im.putpixel((x+i,y),tuple(round(p*(1-t)+q*t) for p,q in zip(a,b)))
    return im

def fitted_coastal_sprite(source,kind,max_width=110,max_height=119):
    # Original alpha and details, with the established 128px cell and
    # bottom-center foot anchor. Never change an actor or tactical coordinate.
    im=coastal_grade(source,kind)
    alpha=im.getchannel("A")
    box=alpha.point(lambda a:255 if a>=40 else 0).getbbox()
    if not box:return Image.new("RGBA",(128,128))
    cut=im.crop(box)
    scale=min(max_width/cut.width,max_height/cut.height,1.15)
    cut=cut.resize((max(1,round(cut.width*scale)),max(1,round(cut.height*scale))),Image.Resampling.LANCZOS)
    out=Image.new("RGBA",(128,128))
    out.alpha_composite(cut,((128-cut.width)//2,125-cut.height))
    return out

def coastal_objects(shore_objects,rock_objects):
    rows=shore_objects.height//128
    out=Image.new("RGBA",shore_objects.size)
    for row in range(rows):
        for col in range(5):
            if col==4:
                source=crop(shore_objects,4*128,0,128,128)
                cell=fitted_coastal_sprite(source,"ore",110,119)
            else:
                # Reuse actual authored rock forms (not quay cargo/crates or
                # ruins), grade them to the coastal sandstone palette.
                source=crop(rock_objects,col*128,min(row,rock_objects.height//128-1)*128,128,128)
                cell=fitted_coastal_sprite(source,"rock",108,101)
            out.paste(cell,(col*128,row*128))
    return out

def ridge_material(source,ground,region):
    # Dedicated unplayable highland skin. Use region-specific rock/root
    # strata and independent silhouettes rather than mirrored board pixels.
    width,height=1024,256
    face=coastal_grade(crop(source,0,0,512,256),"terrain").convert("RGB")
    top=coastal_grade(ground,"terrain").convert("RGB")
    moss={"quay":.30,"quarry":.07,"grove":.55,"core":.12}[region]
    accents={"quay":(144,131,108),"quarry":(173,94,68),"grove":(111,135,75),"core":(113,83,144)}[region]
    seed={"quay":2,"quarry":5,"grove":9,"core":13}[region]
    pixels=[]
    for y in range(height):
        r=y/(height-1)
        for x in range(width):
            t=x/(width-1)
            # Periodic world-space strata, broken outcrops and rock creases.
            # First and last texels meet; no mirrored copy of the ground.
            p=2*math.pi*t
            fold=math.sin(7*p+9*r+seed)+.46*math.sin(19*p-5*r+seed)
            sx=(t+.038*math.sin(3*p+seed)+.016*math.sin(11*p+8*r))%1
            sy=(.12+.76*r+.055*fold)%1
            rock=face.getpixel((round(sx*511),round(sy*255)))
            gx=round(((t+.11*math.sin(2*p+seed))%1)*(top.width-1))
            gy=round(((r+.06*math.sin(5*p+seed))%1)*(top.height-1))
            cap=top.getpixel((gx,gy))
            moss_patch=.5+.5*math.sin(5*p-7*r+seed)*math.cos(13*p+3*r)
            cap_mix=max(.05,min(.75,moss*(.35+.95*moss_patch)+.14*(1-r)))
            crack=abs(math.sin(11*p+11*r+.7*fold))
            facet=(.83+.17*math.sin(3*p+4*r+seed))*(.68 if crack<.095 else 1)
            vein=.16 if region=="core" and .095<=crack<.18 else .05
            rgb=tuple(max(0,min(255,round(((a*(1-cap_mix)+b*cap_mix)*(1-vein)+k*vein)*facet))) for a,b,k in zip(rock,cap,accents))
            # The level frontage and a short blending strip stay natural.
            # Elevated portions are opaque dedicated highland material.
            mask=max(0,min(1,(abs(t-.5)-.28)/.12));mask=mask*mask*(3-2*mask)
            fade=min(1,r/.20);fade=fade*fade*(3-2*fade)
            alpha=round(255*mask*fade)
            pixels.append((*rgb,alpha))
    im=Image.new("RGBA",(width,height));im.putdata(pixels)
    return im

def region_light(region):
    # Restrained lighting grades follow the four material palettes.
    shadow,high={
        "quay":((49,54,45),(224,210,174)),
        "quarry":((63,39,38),(232,178,132)),
        "grove":((33,49,36),(200,210,150)),
        "core":((37,33,57),(196,172,218))
    }[region]
    light=Image.new("RGBA",(256,2))
    for x in range(256):
        t=x/255*2-1;color=shadow if t<0 else high
        alpha=round(abs(t)*(82 if t<0 else 53))
        for y in range(2):light.putpixel((x,y),(*color,alpha))
    return light

def terrain(folder):
    regional = read(ART / "regional-materials-v2.webp")
    coastal = read(ART / "coastal-materials-v2.webp")
    inland = read(ART / "inland-environment-v3.webp")
    shore = read(ART / "coastal-diorama-v4.webp")
    coastal_art = read(ART / "coastal-materials-remaster-v1.webp")
    assert coastal_art.size == (256,256)
    sand = crop(coastal_art,0,0,128,128)
    shore_edge = read(ART / "regions/quay-edge.webp")
    cliff = coastal_wall(shore_edge)
    ocean = coastal_water(read(ART / "current.webp"))
    timber = crop(coastal_art,128,128,128,128)
    boards = read(ART / "regional-diorama-v4.webp")
    coastal_tiles.prepare(folder,read(ART / "island-ground.webp"),save)
    assert regional.size == coastal.size == (384,384)
    assert inland.size == (1152,768) and shore.size == boards.size == (768,768)
    for idx, region in enumerate(REGIONS):
        original = read(ART / "regions" / (region + "-edge.webp"))
        assert original.width >= 512 and original.height >= 512
        ridge_ground=read(folder/"board-01.webp").resize((512,512),MEDIUM) if idx==0 else crop(boards,(idx%2)*384,(idx//2)*384,384,384)
        save(ridge_material(original,ridge_ground,region),folder,region+"-ridge.webp")
        save(region_light(region),folder,region+"-relief-light.webp")
        old = skin(original)
        sprite_cells(original, 384, 1, old)
        edge = Image.new("RGBA", (512,512))
        if idx == 0:
            edge.paste(cliff.resize((512,256),NEAREST), (0,0))
            edge.paste(timber.resize((512,128),NEAREST), (0,256))
            # Only authored low natural grass / shells, never mooring posts,
            # planks, crates or a permanent carrier landing platform.
            grass=crop(original,128,384,128,128)
            for i in range(4):
                item=fitted_coastal_sprite(grass.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if i%2 else grass,"terrain",100,99)
                edge.paste(item,(i*128,384))
            floor = ocean.resize((512,512),NEAREST)
            wall = cliff
            dock = timber
            save(ocean, folder, "quay-sky.webp")
        else:
            edge.paste(crop(inland,(idx-1)*384,0,384,384,(512,256)), (0,0))
            edge.paste(crop(old,0,256,512,256), (0,256))
            floor = crop(inland,(idx-1)*384,384,384,384,(768,768))
            wall = crop(edge,0,0,512,256)
            dock = crop(edge,0,256,512,128)
        save(edge, folder, region+"-edge.webp")
        save(floor, folder, region+"-floor.webp")
        save(wall, folder, region+"-wall.webp")
        save(dock, folder, region+"-dock.webp")
        objects = read(ART / "regions" / (region+"-objects.webp"))
        assert objects.width == 640 and objects.height in (128,256,384), region
        baked = Image.new("RGBA", objects.size)
        if idx==0:
            baked=coastal_objects(objects,read(ART / "regions/quarry-objects.webp"))
        else:
            sprite_cells(objects,0,objects.height//128,baked)
        save(baked,folder,region+"-objects.webp")
        for i, (ox,oy,extent) in enumerate(VARIANTS):
            stage=idx*5+i+1
            if idx==0:
                # Coastal tile compiler already wrote the matching atlas-based
                # stage board and legacy ground.
                continue
            x,y=(idx%2)*192,(idx//2)*192
            n=math.floor(192*extent)
            x,y=(idx%2)*384,(idx//2)*384
            ox,oy,n=BOARD_CROPS[i]
            surface=crop(boards,x+ox,y+oy,n,n)
            save(surface,folder,f"board-{stage:02}.webp")
            save(surface.resize((896,896),NEAREST),folder,f"ground-{stage:02}.webp")

# The previous Canvas renderer generated these damage holes in the browser.
# Precompute the same nine integrity levels and stable heading-specific anchors.
FLEETS = ("union", "black_comet", "astra")
BREAKS = ((34,12,12),(-26,-15,9),(9,20,6),(-43,10,11),(36,-16,8),(-15,19,3),(56,2,9),(1,-19,12),(-48,-9,8))
DAMAGE_PALETTE = {"union":("#172c44","#a9bab5"),"black_comet":("#452d33","#c29c79"),"astra":("#423929","#c4ad79")}
PATCHES = (((-6,-1),(-4,-4),(0,-2),(3,-5),(6,-1),(3,1),(4,4),(-2,2),(-5,3)),
           ((-5,1),(-1,0),(3,2),(6,0),(3,4),(-1,1)),
           ((-4,-1),(-1,-3),(1,-1),(4,-2),(2,1),(-1,2)))

def damage_tile(tile, stage, frame, faction, ox, oy):
    result=tile.copy()
    deep,edge=DAMAGE_PALETTE[faction]
    yaw=frame*2*math.pi/64
    a,b=math.sqrt(2)*math.cos(yaw),math.sqrt(2)*math.sin(yaw)
    # Source-atop color patches preserve the underlying alpha. The last polygon
    # subtracts alpha, matching the old destination-out damage holes.
    for n,(u,v,z) in enumerate(BREAKS[:stage]):
        x=math.floor(156+a*u-b*v-ox+.5)
        y=math.floor(132+(23/42)*(b*u+a*v)-z-oy+.5)
        sx,sy=1+(stage-n)*.065,1+(stage-n)*.055
        for patch,color in zip(PATCHES,(deep,edge,None)):
            points=[(math.floor(x+px*sx+.5),math.floor(y+py*sy+.5)) for px,py in patch]
            mask=Image.new("L",result.size,0)
            ImageDraw.Draw(mask).polygon(points,fill=255)
            alpha=result.getchannel("A")
            if color is None:
                result.putalpha(ImageChops.subtract(alpha,mask))
            else:
                rgb=Image.new("RGBA",result.size,color)
                rgb.putalpha(alpha)
                result=Image.composite(rgb,result,mask)
    return result

def carrier_damage(folder):
    base=DIST / "territos/v17/figures"
    source=(base/"hulls.js").read_text(encoding="utf-8")
    views=json.loads(source.split("const HullViews=",1)[1].strip().rstrip(";"))
    for faction in FLEETS:
        original=read(base/(faction+"-hulls.webp"))
        for stage in range(1,10):
            sheet=original.copy()
            for frame,(x,y,w,h,ox,oy) in enumerate(views[faction]):
                sheet.paste(damage_tile(crop(original,x,y,w,h),stage,frame,faction,ox,oy),(x,y))
            save(sheet,folder,f"hull-{faction}-damage-{stage}.webp")
    original=read(base/"berths.webp")
    assert original.width>=312*4 and original.height>=214*3
    for stage in range(1,10):
        sheet=original.copy()
        for row,faction in enumerate(FLEETS):
            for col in range(4):
                x,y=col*312,row*214
                sheet.paste(damage_tile(crop(original,x,y,312,214),stage,8+col*16,faction,0,0),(x,y))
        save(sheet,folder,f"berths-damage-{stage}.webp")

def font_atlas(folder,text_files):
    source = TTFont(DIST / "assets/PretendardVariable.woff2")
    if "fvar" in source:
        source = instantiateVariableFont(source, {"wght": 700}, inplace=True)
    cmap = source.getBestCmap()
    source.flavor = None
    data = io.BytesIO()
    source.save(data)
    size, stroke, limit = 36, 4, 2048
    font = ImageFont.truetype(io.BytesIO(data.getvalue()),size)
    chars = set(chr(i) for i in range(32,256))
    chars.update("×−±·…◇◆★☆→←↑↓↔%!?＋－정밀 타격희생반격")
    for path in [DIST / "index.html",*text_files]:
        text=path.read_text(encoding="utf-8")
        chars.update(text)
        for match in re.finditer(r"\\u([0-9a-fA-F]{4})", text):
            chars.add(chr(int(match.group(1),16)))
    chars=sorted(c for c in chars if ord(c) in cmap and unicodedata.category(c)[0] in "LNPSMZ")
    if "?" not in chars:
        raise RuntimeError("Missing replacement glyph")
    pages=[]
    glyphs={}
    page,x,y,row=0,1,1,0
    mask=Image.new("L",(limit,limit))
    outline=Image.new("L",(limit,limit))
    pen,edge=ImageDraw.Draw(mask),ImageDraw.Draw(outline)
    def finish():
        h=min(limit,max(8,y+row+1))
        for image,kind in [(mask,"fill"),(outline,"stroke")]:
            rgba=Image.new("RGBA",(limit,h),(255,255,255,0))
            rgba.putalpha(image.crop((0,0,limit,h)))
            save(rgba,folder,f"glyph-{page:02}-{kind}.webp")
        pages.append({"width":limit,"height":h})
    for char in chars:
        advance=round(font.getlength(char),4)
        if char.isspace():
            glyphs[str(ord(char))]=[0,0,0,0,0,0,0,advance]
            continue
        l,t,r,b=font.getbbox(char,anchor="ls",stroke_width=stroke)
        w,h=max(1,r-l),max(1,b-t)
        if w+2>limit or h+2>limit:
            raise RuntimeError("Glyph too large")
        if x+w+1>limit:
            x=1
            y+=row+1
            row=0
        if y+h+1>limit:
            finish()
            page+=1
            x=y=1
            row=0
            mask=Image.new("L",(limit,limit))
            outline=Image.new("L",(limit,limit))
            pen,edge=ImageDraw.Draw(mask),ImageDraw.Draw(outline)
        pos=(x-l,y-t)
        pen.text(pos,char,font=font,fill=255,anchor="ls")
        edge.text(pos,char,font=font,fill=255,stroke_fill=255,stroke_width=stroke,anchor="ls")
        glyphs[str(ord(char))]=[page,x,y,w,h,l,t,advance]
        x+=w+1
        row=max(row,h)
    finish()
    if len(pages)>4:
        raise RuntimeError("Glyph atlas page budget exceeded")
    ascent,descent=font.getmetrics()
    return {"size":size,"stroke":stroke,"ascent":ascent,"descent":descent,"pages":pages,"glyphs":glyphs}

def main():
    text,paths=source_files()
    inputs={p.relative_to(ROOT).as_posix():digest(p) for p in paths}
    manifest=TARGET/"manifest.json"
    if manifest.is_file():
        try:
            existing=json.loads(manifest.read_text())
            if existing["inputs"]==inputs and all((TARGET/name).is_file() and digest(TARGET/name)==sha for name,sha in existing["outputs"].items()):
                print("Native renderer assets verified from cache")
                return
        except (KeyError,ValueError,OSError):
            pass
    TARGET.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TARGET.parent,prefix=".native-art-") as tmp:
        folder=Path(tmp)
        terrain(folder)
        carrier_damage(folder)
        font=font_atlas(folder,text)
        (folder/"glyphs.json").write_text(json.dumps(font,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
        outputs={p.name:digest(p) for p in sorted(folder.iterdir())}
        (folder/"manifest.json").write_text(json.dumps({"schema":1,"inputs":inputs,"outputs":outputs},sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
        if TARGET.exists():
            shutil.rmtree(TARGET)
        shutil.copytree(folder,TARGET)
    print(f"Native renderer assets: {len(outputs)} files, {len(font['glyphs'])} glyphs, {len(font['pages'])} pages")

if __name__=="__main__":
    main()
