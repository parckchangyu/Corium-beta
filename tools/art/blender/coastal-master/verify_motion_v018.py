from pathlib import Path
import sys,json,hashlib
from PIL import Image
p=Path(sys.argv[1]);m=json.loads((p/'motion-manifest.json').read_text())
assert m['cells']==64 and m['grid']==[8,8] and m['terrain_and_props_unchanged']
assert len(m['checks'])==4 and all(x['unique_frames']==24 and x['preserved_land_before_grid_and_fx'] for x in m['checks'])
assert set(m['files'])=={f.name for f in p.iterdir() if f.is_file() and f.name!='motion-manifest.json'}
for n,h in m['files'].items():assert hashlib.sha256((p/n).read_bytes()).hexdigest()==h,n
im=Image.open(p/'coastal-motion.gif')
assert im.n_frames==24 and im.size==(840,600) and im.info['loop']==0
assert sum(im.seek(i) or im.info['duration'] for i in range(im.n_frames))==4000
assert Image.open(p/'water-waves.webp').size==(1152,768)
for i in range(4):
    assert Image.open(p/f'visible-land-{i:02d}.webp').size==(560,400)
    assert Image.open(p/f'land-mask-{i:02d}.png').size==(560,400)
print('Verified all animation assets, 4 headings, unchanged input terrain/props and 4s loop.')
