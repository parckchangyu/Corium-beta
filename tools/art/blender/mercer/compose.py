from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import sys,json
p=Path(sys.argv[1]); report=json.loads((p/'report.json').read_text())
bg=(27,35,44);im=Image.new('RGB',(1120,800),bg);d=ImageDraw.Draw(im)
font=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
d.text((22,14),'CORIUM  /  U01 MERCER — ACTUAL GLB COMPARISON',font=font(24),fill='white')
d.text((22,50),'Fixed height, identical camera and light; 56 px nearest-neighbor game preview',font=font(14),fill=(169,187,201))
for j,label in enumerate(['FRONT','SIDE','REAR','QUARTER','PIXEL 56']):
 d.text((165+j*187,85),label,font=font(13),fill=(180,196,208))
for i,(prefix,label) in enumerate([('A-artlist','A / ARTLIST'),('B-blender','B / BLENDER')]):
 y=116+i*236;d.text((18,y+8),label,font=font(15),fill='white')
 for j,suffix in enumerate(['front','side','rear','quarter','pixel56']):
  a=Image.open(p/(prefix+'-'+suffix+'.png')).convert('RGBA')
  a=a.resize((176,176),Image.Resampling.NEAREST if suffix=='pixel56' else Image.Resampling.LANCZOS)
  im.paste(a,(154+j*187,y+14),a)
 d.line((18,y+213,1102,y+213),fill=(66,80,93))
for i,prefix in enumerate(['A-artlist','B-blender']):
 a=Image.open(p/(prefix+'-face.png')).convert('RGBA').resize((200,200))
 im.paste(a,(242+i*427,583),a);d.text((114+i*427,579),prefix,font=font(14),fill='white')
im.save(p/'comparison.png')
