"""Build the four region kits and twenty deterministic top-down surface bakes from the terrain and object masters."""
import argparse
from pathlib import Path
import json
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'design/regions'
OUT = ROOT / 'dist/territos/v17/terrain/regions'
SIZE = 640
RESIZE = Image.Resampling.LANCZOS
REGIONS = json.loads((SOURCE / 'placements.json').read_text())
GROUND = Image.open(SOURCE / 'ground.webp').convert('RGB')
OBJECTS = Image.open(SOURCE / 'props.webp').convert('RGBA')
CLIFFS = Image.open(SOURCE / 'cliffs.webp').convert('RGB')
DEPTH = Image.open(SOURCE / 'surrounds.webp').convert('RGB')


def quadrant(master, index):
    x, y = index % 2, index // 2
    w, h = master.width // 2, master.height // 2
    return master.crop((x*w+3, y*h+3, (x+1)*w-3, (y+1)*h-3))


def pack(images,cols,cell):
    sheet=Image.new(images[0].mode,(cols*cell,math.ceil(len(images)/cols)*cell))
    for i,img in enumerate(images):sheet.paste(img,(i%cols*cell,i//cols*cell))
    return sheet

def bake_board(source, stage, recipe):
    # Warp a single full-field painting. No tile mirroring or separately pasted border.
    _, layout, details = recipe
    index=(stage-1)%5
    ref=np.asarray(source.transpose([Image.Transpose.ROTATE_90, Image.Transpose.ROTATE_270,
        Image.Transpose.ROTATE_180, Image.Transpose.FLIP_LEFT_RIGHT, Image.Transpose.FLIP_TOP_BOTTOM][index]).resize((SIZE,SIZE),RESIZE))
    zones=np.asarray([list(map(int,row)) for row in layout.split('/')],dtype=np.uint8)
    broad=np.asarray(Image.fromarray(zones*40).resize((SIZE,SIZE),Image.Resampling.BICUBIC),dtype=float)/200
    y,x=np.indices((SIZE,SIZE),dtype=float)
    phase=stage*.82
    u=20+.91*x+(10+details*.55)*np.sin(y/132+phase)+(broad-.5)*24
    v=20+.91*y+15*np.sin(x/148-phase)
    board=Image.fromarray(ref[np.clip(v,0,SIZE-1).astype(int),np.clip(u,0,SIZE-1).astype(int)])
    return ImageEnhance.Contrast(ImageEnhance.Color(board).enhance(.86)).enhance(.84)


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
    parser=argparse.ArgumentParser()
    parser.add_argument('--region',choices=REGIONS)
    args=parser.parse_args()
    OUT.mkdir(exist_ok=True,parents=True)
    sprites=sprite_cells()
    for row,(region,recipes) in enumerate(REGIONS.items()):
        if args.region and args.region!=region:
            continue
        wall=quadrant(CLIFFS,row).resize((512,256),RESIZE)
        wall.save(OUT/(region+'-edge.webp'),quality=84,method=6)
        floor=quadrant(DEPTH,row).resize((512,512),RESIZE)
        floor=ImageEnhance.Brightness(floor).enhance(.78 if region!='quay' else .82)
        floor.save(OUT/(region+'-horizon.webp'),quality=78,method=6)
        objects=[sprites[row,col] for col in range(5)]
        if region=='quarry':
            for level in (1,2):
                objects.extend([damaged(sprites[row,col],col,level) for col in range(4)]+[Image.new('RGBA',(128,128))])
        pack(objects,5,128).save(OUT/(region+'-objects.webp'),quality=90,method=6)
        material=quadrant(GROUND,row)
        for index,recipe in enumerate(recipes):
            stage=row*5+index+1
            bake_board(material,stage,recipe).save(OUT/f'ground-{stage:02}.webp',quality=80,method=6)


if __name__=='__main__':
    main()
