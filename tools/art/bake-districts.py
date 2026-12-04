"""Build the four region kits and twenty deterministic top-down surface bakes from the two art masters."""
from pathlib import Path
import json
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'design/regions'
OUT = ROOT / 'dist/territos/v17/terrain/regions'
SIZE = 640
CELL = 80
RESIZE = Image.Resampling.LANCZOS
REGIONS = json.loads((SOURCE / 'placements.json').read_text())
GROUND = Image.open(SOURCE / 'ground.webp').convert('RGB')
OBJECTS = Image.open(SOURCE / 'props.webp').convert('RGBA')
# Columns 0–5 are ground, 6–9 are detail patches, 10–13 edge courses,
# and 14 is the landing plate. Crops deliberately select different structure at native scale.
CUTS = [(0,0,0,1),(1,0,0,1),(2,0,0,1),(0,.25,.25,.68),(1,.18,.12,.64),(2,.2,.18,.68),
        (2,.02,.08,.45),(0,.38,.10,.48),(1,.04,.40,.48),(2,.46,.42,.47),
        (0,.06,.20,.82),(1,.12,.05,.76),(2,.06,.32,.63),(1,.41,.45,.50),(3,0,0,1)]

def kit(row):
    n=GROUND.width/4
    plates=[]
    for col,x,y,span in CUTS:
        plate=GROUND.crop((round((col+x)*n)+2,round((row+y)*n)+2,
                           round((col+x+span)*n)-2,round((row+y+span)*n)-2))
        plates.append(plate.resize((160,160),RESIZE))
    return plates

def pack(images,cols,cell):
    sheet=Image.new(images[0].mode,(cols*cell,math.ceil(len(images)/cols)*cell))
    for i,img in enumerate(images):sheet.paste(img,(i%cols*cell,i//cols*cell))
    return sheet

def field_material(image,scale,seed,natural):
    # Fold continuous coordinates at sample boundaries so neighboring patches share their border pixels.
    y,x=np.indices((SIZE,SIZE),dtype=float)
    if natural:
        x+=11*np.sin(y/91+seed)+4*np.sin((x+y)/53)
        y+=9*np.sin(x/107+seed)
    def fold(axis,offset):
        a=(axis*scale+offset).astype(int)%318
        return np.minimum(a,318-a)
    return np.asarray(image)[fold(y,seed*39),fold(x,seed*17)]

def bake_board(region,stage,recipe,plates):
    _,layout,detail_count=recipe
    zones=np.array([list(map(int,row)) for row in layout.split('/')])
    natural=region!='quay'
    y,x=np.indices((SIZE,SIZE))
    # Large, overlapping material fields break up the grid while keeping the artist's route layout.
    field=np.zeros((SIZE,SIZE,3),float)
    for i in range(6):
        mask=Image.fromarray(np.uint8(zones==i)*255).resize((SIZE,SIZE),Image.Resampling.BILINEAR if natural else Image.Resampling.NEAREST)
        if not natural:mask=mask.filter(ImageFilter.GaussianBlur(2))
        alpha=np.asarray(mask,dtype=float)/255
        field+=field_material(plates[i],(.57+.08*(i%3)) if natural else 1,stage+i,natural)*alpha[:,:,None]
    board=Image.fromarray(np.uint8(np.clip(field,0,255)))
    rng=random.Random(stage*3907); positions=rng.sample(range(64),detail_count)
    for k,cell in enumerate(positions):
        width=rng.randrange(42,83);height=rng.randrange(30,65)
        patch=plates[6+k%4].resize((width,height),RESIZE)
        yy,xx=np.indices((height,width))
        weight=np.maximum(0,1-((xx-width/2)/(width/2))**2-((yy-height/2)/(height/2))**2)
        mask=Image.fromarray(np.uint8(weight*(158 if natural else 196)))
        board.paste(patch,(cell%8*CELL+(CELL-width)//2,cell//8*CELL+(CELL-height)//2),mask)
    # Four independent edge materials create a free-standing rim. Mooring geometry is drawn in world space.
    for side in range(4):
        length=SIZE
        strip=Image.new('RGB',(length,12))
        piece=plates[10+side].crop((0,56,160,96)).resize((128,12),RESIZE)
        for j in range(5):strip.paste(ImageOps.mirror(piece) if j%2 else piece,(128*j,0))
        if side%2:strip=strip.transpose(Image.Transpose.ROTATE_90)
        board.paste(strip,[(0,0),(SIZE-12,0),(0,SIZE-12),(0,0)][side])
    if natural:
        board=ImageEnhance.Color(board).enhance(.86)
        board=ImageEnhance.Contrast(board).enhance(.83)
    # Fine survey ticks preserve orientation without outlining every square in black.
    marks=Image.new('RGBA',board.size);d=ImageDraw.Draw(marks)
    for i in range(1,8):
        d.line((i*CELL,0,i*CELL,SIZE),fill=(183,196,202,26))
        d.line((0,i*CELL,SIZE,i*CELL),fill=(28,33,37,32))
    for cy in range(1,8):
        for cx in range(1,8):
            px,py=cx*CELL,cy*CELL
            d.line([(px+5,py),(px,py),(px,py+5)],fill=(195,200,181,74),width=1)
    board.paste(marks,(0,0),marks)
    return board

def sprite_cells():
    a=np.asarray(OBJECTS)[:,:,3];ids,_=ndimage.label(a>105)
    counts=np.bincount(ids.ravel());cells={}
    for i,sl in enumerate(ndimage.find_objects(ids),1):
        if counts[i]<5000:continue
        ys,xs=sl
        midx=(xs.start+xs.stop)/2;midy=(ys.start+ys.stop)/2
        key=int(midy*4/OBJECTS.height),int(midx*5/OBJECTS.width)
        crop=OBJECTS.crop((xs.start-2,ys.start-2,xs.stop+2,ys.stop+2))
        crop.thumbnail((116,121) if key[1]==4 else (116,104),RESIZE)
        frame=Image.new('RGBA',(128,128));frame.paste(crop,((128-crop.width)//2,125-crop.height));cells[key]=frame
    assert len(cells)==20
    return cells

def damaged(frame,index,level):
    # Break and offset fragments of the actual ironstone sprite. Empty fissures respect its silhouette.
    rng=random.Random(901+index);array=np.asarray(frame).copy();yy,xx=np.indices((128,128))
    path=47+index*5+6*np.sin(yy*.11+index)+3*np.sin(yy*.31);right=xx>path
    array[:,:,3][np.abs(xx-path)<(1.1 if level==1 else 2.5)]=0
    array[:,:,:3]=np.uint8(array[:,:,:3]*(.91 if level==1 else .75))
    if level==2:
        array[:,:,3][(yy<42+9*np.sin(xx*.08+index))&(xx<79)]=0
        array[:,:,3][(np.abs(yy-(68+8*np.sin(xx*.15)))<1.4)&right]=0
    right_piece=array.copy();right_piece[:,:,3][~right]=0;array[:,:,3][right]=0
    result=Image.fromarray(array);result.alpha_composite(Image.fromarray(right_piece),(level*2,level+1))
    d=ImageDraw.Draw(result)
    for j in range(level*5):
        px=rng.randrange(19,112);py=rng.randrange(116,124)
        d.polygon([(px,py),(px+3,py-2),(px+6,py+1),(px+2,py+2)],fill=(120+rng.randrange(45),67,40,240))
    return result

def main():
    OUT.mkdir(exist_ok=True,parents=True);sprites=sprite_cells();stage=0
    outside=Image.open(SOURCE/'surrounds.webp').convert('RGB')
    for row,(region,recipes) in enumerate(REGIONS.items()):
        if row:
            band=outside.height//3
            background=outside.crop((0,(row-1)*band+2,outside.width,row*band-2))
            background=ImageEnhance.Color(background).enhance(.80)
            background=ImageEnhance.Brightness(background).enhance(.76)
            background.resize((960,480),RESIZE).save(OUT/(region+'-horizon.webp'),quality=79,method=6)
        plates=kit(row)
        # Only the four boundary strips and the mooring material are needed separately at runtime.
        pack([im.resize((96,96),RESIZE) for im in plates[10:15]],5,96).save(OUT/(region+'-edge.webp'),quality=85)
        objects=[sprites[row,col] for col in range(5)]
        if region=='quarry':
            for level in (1,2):objects.extend([damaged(sprites[row,col],col,level) for col in range(4)]+[Image.new('RGBA',(128,128))])
        pack(objects,5,128).save(OUT/(region+'-objects.webp'),quality=90,method=6)
        for recipe in recipes:
            stage+=1
            board=bake_board(region,stage,recipe,plates)
            board.save(OUT/f'ground-{stage:02}.webp',quality=81,method=6)

if __name__=='__main__':main()
