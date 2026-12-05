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

from PIL import Image, ImageDraw, ImageFont, ImageChops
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
        "coastal-diorama-v4", "regional-diorama-v4")]
    images += [ART / "regions" / (region + "-" + kind + ".webp")
               for region in REGIONS for kind in ("edge", "objects")]
    images += [DIST / "territos/v17/figures" / (name+".webp")
               for name in ("union-hulls","black_comet-hulls","astra-hulls","berths")]
    return text, [Path(__file__), DIST / "index.html", DIST / "assets/PretendardVariable.woff2",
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

def terrain(folder):
    regional = read(ART / "regional-materials-v2.webp")
    coastal = read(ART / "coastal-materials-v2.webp")
    inland = read(ART / "inland-environment-v3.webp")
    shore = read(ART / "coastal-diorama-v4.webp")
    boards = read(ART / "regional-diorama-v4.webp")
    assert regional.size == coastal.size == (384,384)
    assert inland.size == (1152,768) and shore.size == boards.size == (768,768)
    for idx, region in enumerate(REGIONS):
        original = read(ART / "regions" / (region + "-edge.webp"))
        assert original.width >= 512 and original.height >= 512
        old = skin(original)
        sprite_cells(original, 384, 1, old)
        edge = Image.new("RGBA", (512,512))
        if idx == 0:
            edge.paste(crop(coastal,192,0,192,192,(512,256)), (0,0))
            edge.paste(crop(coastal,192,192,192,192,(512,128)), (0,256))
            edge.paste(crop(old,0,384,512,128), (0,384))
            floor = crop(coastal,0,192,192,192,(512,512))
            wall = crop(shore,384,0,384,384)
            dock = crop(shore,384,384,384,384)
            sky = crop(shore,0,384,384,384)
            save(sky, folder, "quay-sky.webp")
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
        sprite_cells(objects,0,objects.height//128,baked)
        save(baked,folder,region+"-objects.webp")
        for i, (ox,oy,extent) in enumerate(VARIANTS):
            stage=idx*5+i+1
            x,y=(idx%2)*192,(idx//2)*192
            n=math.floor(192*extent)
            save(crop(coastal if idx==0 else regional,x+math.floor(ox*192),y+math.floor(oy*192),n,n,(896,896)),folder,f"ground-{stage:02}.webp")
            x,y=(idx%2)*384,(idx//2)*384
            ox,oy,n=BOARD_CROPS[i]
            save(crop(shore if idx==0 else boards,x+ox,y+oy,n,n),folder,f"board-{stage:02}.webp")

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
