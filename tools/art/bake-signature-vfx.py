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

# Rebuild enlarged effects from the original 300px components, before the 128px prop reduction.
large = 224
for i in range(16):
    col, row = i%4, i//4
    tile = src.crop((src.width*col//4, src.height*row//4, src.width*(col+1)//4, src.height*(row+1)//4))
    parts[i] = tile.crop(tile.getchannel('A').getbbox())
detail = Image.new('RGBA',(large*4,large*4))
for i,tile in enumerate(parts):
    tile=tile.copy()
    tile.thumbnail((large-8,large-8),Image.Resampling.LANCZOS)
    detail.alpha_composite(tile,((i%4)*large+(large-tile.width)//2,(i//4)*large+(large-tile.height)//2))
detail.save(args.output/'props.webp',quality=92,method=5)
for name in ('eruption','roots','bloom','orbital'):
    sheet=Image.new('RGBA',(large*8,large*4))
    for i in range(32):
        t=i/31
        frame=Image.new('RGBA',(large,large))
        if name in ('eruption','orbital'):
            for j in range(7):
                k=min(1,max(0,(t-j*.038)*1.5))
                sway=(j-3)*19*k
                place(frame,7,112+sway,218-105*k-(j%3)*5,15+63*k,14+90*k,
                      math.sin(math.pi*k)**.65,(j-3)*11)
            for j in range(5):
                k=min(1,max(0,(t-j*.036)*1.7))
                heat=math.sin(math.pi*k)**.72
                place(frame,6,112+(j-2)*23*k,219-(2-abs(j-2))*6,7+(78-abs(j-2)*7)*heat,
                      9+(159-abs(j-2)*30)*heat,heat,(j-2)*13)
            if name=='orbital':
                k=min(1,t*2.3)
                place(frame,13,112,215,43+104*(1-k),220,1-k)
        elif name=='roots':
            for j in range(7):
                k=min(1,max(0,t*1.9-j*.105))
                place(frame,11,35+j*25,214-abs(j-3)*2,9+42*k,8+(112+j%3*24)*k,k,(j-3)*(6+12*(1-k)))
            k=1-(1-t)**3
            place(frame,10,112+math.sin(t*10)*(1-t)*7,220,44+125*k,9+164*k,1)
        else:
            place(frame,8,112,220,28+32*(1-t),29+36*(1-t),1-.8*t)
            for j in range(5):
                k=min(1,max(0,t*1.65-j*.12))
                place(frame,9,112+(j-2)*27*k,218-abs(j-2)*3,9+(92-16*abs(j-2))*k,
                      10+(159-25*abs(j-2))*k,k,(j-2)*(16-4*t))
        sheet.alpha_composite(frame,(i%8*large,i//8*large))
    sheet.save(args.output/(name+'.webp'),quality=87,method=5)
