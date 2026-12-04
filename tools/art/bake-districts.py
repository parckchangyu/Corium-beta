"""Build the four region kits and twenty deterministic top-down surface bakes from the terrain and object masters."""
import argparse
from pathlib import Path
import json
import math
import random
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'design/regions'
OUT = ROOT / 'dist/territos/v17/terrain/regions'
SIZE = 896
RESIZE = Image.Resampling.LANCZOS
REGIONS = json.loads((SOURCE / 'placements.json').read_text())
GROUND = Image.open(SOURCE / 'ground.webp').convert('RGB')
OBJECTS = Image.open(SOURCE / 'props.webp').convert('RGBA')
CLIFFS = Image.open(SOURCE / 'cliffs.webp').convert('RGB')
DEPTH = Image.open(SOURCE / 'surrounds.webp').convert('RGB')
LANDINGS = Image.open(SOURCE / 'landings.webp').convert('RGB')
SCENERY = Image.open(SOURCE / 'scenery.webp').convert('RGBA')


def quadrant(master, index):
    x, y = index % 2, index // 2
    w, h = master.width // 2, master.height // 2
    return master.crop((x*w+3, y*h+3, (x+1)*w-3, (y+1)*h-3))


def pack(images,cols,cell):
    sheet=Image.new(images[0].mode,(cols*cell,math.ceil(len(images)/cols)*cell))
    for i,img in enumerate(images):sheet.paste(img,(i%cols*cell,i//cols*cell))
    return sheet

def footprints():
    source=ROOT/'dist/territos/v17/season.js'
    script="const fs=require('fs'),vm=require('vm');console.log(JSON.stringify(vm.runInNewContext(fs.readFileSync(process.argv[1],'utf8')+';Array.from({length:20},(_,i)=>seasonMap(i+1))')))"
    return json.loads(subprocess.check_output(['node','-e',script,str(source)]))


def bake_board(source, stage, recipe, deployment):
    _,layout,detail=recipe
    orientation=[Image.Transpose.ROTATE_90,Image.Transpose.ROTATE_270,
                 Image.Transpose.ROTATE_180,Image.Transpose.FLIP_LEFT_RIGHT,Image.Transpose.FLIP_TOP_BOTTOM]
    region=source.transpose(orientation[(stage-1)%5]).resize((SIZE,SIZE),RESIZE)
    ref=np.asarray(region)
    y,x=np.indices((SIZE,SIZE),dtype=float)
    zones=Image.fromarray(np.array([list(map(int,row)) for row in layout.split('/')],dtype=np.uint8)*40)
    zones=np.asarray(zones.resize(region.size,Image.Resampling.BICUBIC))/200
    u=.035*SIZE+.92*x+SIZE*.014*np.sin(y/SIZE*5+stage)+(zones-.5)*detail
    v=.035*SIZE+.92*y+SIZE*.016*np.sin(x/SIZE*5-stage*.72)
    board=Image.fromarray(ref[v.astype(int).clip(0,SIZE-1),u.astype(int).clip(0,SIZE-1)])
    # The same registered surface covers -1.5 through 8.5 in both axes.
    wx=(x+.5)*10/SIZE-1.5;wy=(y+.5)*10/SIZE-1.5
    clearance=np.zeros_like(wx)
    for px,py in deployment['mines']+deployment['obstacles']:
        clearance=np.maximum(clearance,np.exp(-((wx-px)**2+(wy-py)**2)/.35))
    for t in range(2,6):
        for px,py in [(0,t),(7,t),(t,0),(t,7)]:
            clearance=np.maximum(clearance,.65*np.exp(-((wx-px)**2+(wy-py)**2)/.30))
    # Slightly reduce local contrast under playable props; keep individual mineral grains.
    calm=board.filter(ImageFilter.GaussianBlur(4))
    return Image.composite(calm,board,Image.fromarray(np.uint8(clearance*92)))


def sprite_cells(source, columns):
    cells={}
    w,h=source.width//columns,source.height//4
    for row in range(4):
        for col in range(columns):
            crop=source.crop((col*w,row*h,(col+1)*w,(row+1)*h))
            bounds=crop.getchannel('A').getbbox()
            if not bounds:raise ValueError(f'Empty sprite at {col}, {row}')
            crop=crop.crop(bounds)
            crop.thumbnail((116,121 if columns==5 and col==4 else 105),RESIZE)
            frame=Image.new('RGBA',(128,128))
            frame.paste(crop,((128-crop.width)//2,125-crop.height))
            cells[row,col]=frame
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
    deployments=footprints()
    sprites=sprite_cells(OBJECTS,5)
    accents=sprite_cells(SCENERY,4)
    for row,(region,recipes) in enumerate(REGIONS.items()):
        if args.region and args.region!=region:
            continue
        wall=quadrant(CLIFFS,row).resize((512,256),RESIZE)
        # Reuse a single region request. Upper half is the unwrapped rock face.
        edge=Image.new('RGBA',(512,512))
        edge.paste(wall,(0,0))
        landing=quadrant(LANDINGS,row).resize((512,512),RESIZE)
        edge.paste(landing.crop((0,192,512,320)),(0,256))
        for col in range(4):
            edge.paste(accents[row,col],(col*128,384))
        edge.save(OUT/(region+'-edge.webp'),quality=90,method=6)
        floor=quadrant(DEPTH,row).resize((512,512),RESIZE)
        floor=ImageEnhance.Brightness(floor).enhance(.87 if region!='quay' else .93)
        floor.save(OUT/(region+'-horizon.webp'),quality=85,method=6)
        objects=[sprites[row,col] for col in range(5)]
        if region=='quarry':
            for level in (1,2):
                objects.extend([damaged(sprites[row,col],col,level) for col in range(4)]+[Image.new('RGBA',(128,128))])
        pack(objects,5,128).save(OUT/(region+'-objects.webp'),quality=90,method=6)
        material=quadrant(GROUND,row)
        for index,recipe in enumerate(recipes):
            stage=row*5+index+1
            bake_board(material,stage,recipe,deployments[stage-1]).save(OUT/f'ground-{stage:02}.webp',quality=92,method=5)


if __name__=='__main__':
    main()
