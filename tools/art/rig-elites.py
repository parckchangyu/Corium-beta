"""Separate the original, 120px Territos miniatures into pivoted, overlapping pixel layers."""
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import maximum_filter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'dist/territos/v17/figures'
# Neck X/Y, belt X/Y and each planted foot X, measured in the 120px portrait cell.
anchors = {
'U':[(78,36,76,76,54,92),(72,31,65,69,49,91),(77,29,69,69,48,92),(81,32,72,69,56,93),
     (74,32,69,73,47,96),(71,30,66,70,52,91),(55,33,58,72,35,79),(58,30,59,74,51,77),
     (60,32,55,72,40,79),(67,32,63,71,42,88),(62,33,60,72,46,88),(59,31,58,72,42,86),
     (70,31,61,74,52,82),(75,32,67,72,47,88),(79,34,66,74,44,84),(63,34,54,72,37,75),
     (73,32,66,73,54,84),(83,32,68,73,47,84),(81,34,65,72,48,87),(69,35,64,72,47,91)],
'B':[(68,33,62,69,45,81),(73,34,68,74,49,91),(87,43,73,77,54,90),(75,32,67,72,49,88),
     (58,30,61,72,43,87),(73,31,65,72,40,91),(64,29,63,70,41,86),(68,32,63,74,40,89),
     (70,33,66,71,52,91),(66,32,70,75,46,92),(68,35,65,72,50,88),(54,32,59,71,39,87),
     (55,37,58,72,47,80),(57,32,59,68,35,68),(69,35,65,75,45,90),(77,40,67,74,44,91),
     (61,39,64,74,50,82),(44,34,53,72,37,75),(76,35,65,70,45,85),(67,33,60,72,39,80)],
'A':[(58,38,61,77,38,78),(71,32,64,74,45,84),(82,37,70,75,52,84),(74,32,68,71,50,83),
     (81,35,70,74,46,86),(73,33,72,76,54,87),(66,34,66,72,44,88),(77,34,63,73,44,83),
     (65,36,65,73,47,83),(75,34,68,74,51,86),(68,34,65,73,49,85),(69,33,61,73,44,84),
     (75,36,64,73,48,86),(72,34,68,74,51,79),(77,37,67,73,50,84),(68,37,69,72,52,83),
     (70,37,66,72,55,75),(66,35,67,72,53,82),(63,34,61,72,48,79),(76,36,67,74,51,82)]}
# Hand-carried silhouettes that cross body regions get explicit outlines. Coordinates stay in source pixels.
equipment = {
'U01':[(77,66),(88,38),(98,31),(123,32),(124,112),(77,108),(73,97)],
'B03':[(61,44),(67,42),(74,48),(69,57),(62,78),(56,113),(48,115),(52,79)],
'A01':[(63,53),(73,37),(91,35),(110,45),(109,114),(64,116),(56,102)],
'U07':[(51,61),(86,26),(98,31),(84,48),(59,72)],'U08':[(70,112),(78,38),(78,21),(85,7),(91,25),(85,37),(77,113)],
'U09':[(53,47),(63,44),(116,69),(114,76),(60,55)],'U10':[(56,50),(110,48),(119,62),(111,69),(56,66)],
'U11':[(63,61),(73,35),(95,7),(108,13),(88,46),(74,67)],'U12':[(47,55),(109,35),(115,54),(66,73),(49,66)],
'U16':[(54,61),(61,59),(91,103),(112,104),(113,115),(52,115),(51,106),(82,98)],
'B07':[(36,49),(43,44),(96,66),(105,91),(96,85)],'A06':[(41,118),(37,31),(33,24),(40,6),(47,25),(43,34),(46,116)],
'A10':[(51,53),(99,34),(113,45),(112,62),(61,79)],'A11':[(57,62),(68,47),(89,44),(104,55),(101,76),(77,78)]}
# pelvis, chest, head, drapery, back arm/forearm/hand, front arm/forearm/hand, two articulated legs, weapon.
order = [3,4,5,6,13,14,15,10,11,12,0,1,2,7,8,9,16]
y,x=np.mgrid[:120,:120]

def rig(code,n,im):
    hx,hy,bx,by,lf,rf=anchors[code][n]
    pivots=[(bx,by),(bx,by-9),(hx,hy),(hx-10,hy+5),(hx+6,hy+6),(bx+16,by-21),(bx+20,by-25),
            (hx-13,hy+7),(bx-20,by-20),(bx-3,by-15),(bx-8,by),(lf+5,by+18),(lf,108),
            (bx+8,by),(rf-4,by+16),(rf,104),(bx-3,by-15)]
    scores=[]
    for i,(px,py) in enumerate(pivots):
        width,height=[(16,8),(16,16),(12,18),(7,25),(8,10),(8,7),(7,6),(9,10),(9,6),(5,6),(8,11),(7,9),(8,5),(8,11),(7,9),(8,5),(13,7)][i]
        ox,oy=[(0,0),(0,-10),(0,-12),(-14,16),(4,5),(3,2),(2,1),(-2,6),(5,2),(1,0),(-3,8),(-2,9),(0,4),(3,8),(1,8),(2,5),(14,-1)][i]
        scores.append(((x-px-ox)/width)**2+((y-py-oy)/height)**2)
    labels=np.argmin(scores,axis=0); uid=f'{code}{n+1:02}'
    # Headgear follows the head; long cloth, packs and twigs lag at their shoulder attachment.
    labels[(y<hy-5)&(abs(x-hx)<(32 if code=='A' else 17))]=2
    if uid in equipment:
        mask=Image.new('1',(120,120));ImageDraw.Draw(mask).polygon(equipment[uid],fill=1)
        labels[np.asarray(mask)]=16
    data=np.asarray(im);alpha=data[:,:,3]>0;parts=[]
    for i in range(len(pivots)):
        mask=(labels==i)&alpha
        if not mask.any():parts.append(None);continue
        # Extend adjacent source pixels behind joints so rotating pieces do not expose thin holes.
        mask=maximum_filter(mask,7)&alpha
        if i!=16 and uid in equipment: mask &= labels!=16
        yy,xx=np.nonzero(mask);l,r,t,b=xx.min(),xx.max()+1,yy.min(),yy.max()+1
        crop=data[t:b,l:r].copy();crop[:,:,3]*=mask[t:b,l:r]
        parts.append((Image.fromarray(crop),int(l),int(t)))
    # A shield hides nearly half the stance. Reconstruct the covered trouser and torso
    # from the other side of the same miniature, under the shield layer only.
    if uid in ('U01','A01'):
        yy,xx=np.indices((120,120));mirror=np.clip(2*bx-xx-9,0,119)
        hidden=(labels==16)&alpha&(xx<bx+17)&(yy>hy+6)
        for j in (1,13,14,15):
            lo,hi={1:(hy+6,by+3),13:(by-1,by+19),14:(by+16,106),15:(104,116)}[j]
            keep=hidden&(yy>=lo)&(yy<=hi)
            if not keep.any() or parts[j] is None: continue
            covered=np.zeros_like(data);covered[keep]=data[yy[keep],mirror[keep]]
            patch=Image.fromarray(covered);layer,l,t=parts[j];patch.alpha_composite(layer,(l,t))
            box=patch.getbbox();parts[j]=(patch.crop(box),box[0],box[1])
    return pivots,parts

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--prototype',action='store_true');args=parser.parse_args()
    catalog={}
    for code in 'UBA':
        src=Image.open(OUT/(code+'.webp')).convert('RGBA')
        rows=[];px=py=rowh=0;width=640
        serials=({'U':[0],'B':[2],'A':[0]}[code] if args.prototype else range(20))
        for n in serials:
            left=n%4*120;top=n//4*120;im=src.crop((left,top,left+120,top+120))
            pivots,parts=rig(code,n,im);records=[]
            neutral=Image.new('RGBA',im.size)
            for index in order:
                if parts[index]:
                    layer,l,t=parts[index];neutral.paste(layer,(l,t),layer.getchannel('A').point(lambda a:255 if a else 0))
            assert np.max(abs(np.asarray(neutral)[:,:,3].astype(int)-np.asarray(im)[:,:,3].astype(int)))<=1
            for pivot,part in zip(pivots,parts):
                rec=list(pivot)
                if part:
                    layer,l,t=part;w,h=layer.size
                    if px+w+1>width:py+=rowh+1;px=rowh=0
                    rec += [px,py,w,h,l,t];rows.append((layer,px,py));px+=w+1;rowh=max(rowh,h)
                records.append(rec)
            catalog[f'{code}{n+1:02}']=records
        sheet=Image.new('RGBA',(width,py+rowh))
        for layer,l,t in rows:sheet.paste(layer,(l,t))
        sheet.save(OUT/(code+'-rig.webp'),lossless=True,method=3)
    (OUT/'rig.js').write_text('const EliteRigData='+json.dumps(catalog,separators=(',',':'))+';\n')
if __name__=='__main__': main()
