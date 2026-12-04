"""Pack the commissioned transparent 4×4 prop master and animate layered, foot-anchored effects."""
import argparse
import math
from pathlib import Path
from PIL import Image

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("master", type=Path)
p.add_argument("output", type=Path)
args = p.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
src = Image.open(args.master).convert("RGBA")
size = 128
parts = []
atlas = Image.new("RGBA", (size*4, size*4))
for i in range(16):
    col, row = i%4, i//4
    tile = src.crop((src.width*col//4, src.height*row//4, src.width*(col+1)//4, src.height*(row+1)//4))
    tile = tile.crop(tile.getchannel("A").getbbox())
    tile.thumbnail((122,122), Image.Resampling.LANCZOS)
    parts.append(tile)
    atlas.alpha_composite(tile, (col*size+(size-tile.width)//2, row*size+(size-tile.height)//2))
atlas.save(args.output/"props.webp", quality=91, method=6)

def place(frame, idx, x, foot, width, height, alpha=1, angle=0):
    layer = parts[idx].resize((max(1,round(width)),max(1,round(height))), Image.Resampling.LANCZOS)
    if angle:
        layer = layer.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    if alpha < 1:
        layer.putalpha(layer.getchannel("A").point(lambda a: int(a*max(0,alpha))))
    frame.alpha_composite(layer, (round(x-layer.width/2), round(foot-layer.height)))

for name, count in (("eruption",32),("roots",32),("bloom",24)):
    sheet = Image.new("RGBA",(size*8,size*(count//8)))
    for i in range(count):
        t = i/(count-1)
        frame = Image.new("RGBA",(size,size))
        if name=="eruption":
            for j in range(3):
                q=max(0,t-.09*j)
                place(frame,7,58+j*6+(j-1)*q*23,120-27*q,12+69*q,9+85*q,min(1,q*4)*(1-.85*t),j*13)
            impulse=math.sin(min(1,t/.72)*math.pi)
            place(frame,6,64,122-10*t,20+90*impulse,16+103*impulse,max(0,1-(t-.32)*1.55))
        elif name=="roots":
            for j in range(5):
                q=max(0,min(1,t*1.5-j*.095))
                place(frame,11,27+j*18,118-(j%2)*4,8+21*q,6+(50+j%3*13)*q,1,(j-2)*(5+12*(1-q)))
            q=1-(1-t)**2
            place(frame,10,63+math.sin(t*8)*(1-t)*4,124,52+64*q,8+99*q,1)
        else:
            place(frame,8,63,124,16+24*(1-t),18+26*(1-t),1-.65*t)
            for j in range(3):
                q=max(0,min(1,t*1.5-.19*j))
                place(frame,9,64+(j-1)*20*q,123-(j%2)*4,10+(51 if j==1 else 29)*q,8+(91 if j==1 else 54)*q,q,(j-1)*(15-5*t))
        sheet.alpha_composite(frame, (i%8*size,i//8*size))
    sheet.save(args.output/(name+".webp"),quality=85,method=5)
